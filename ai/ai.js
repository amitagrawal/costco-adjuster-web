import { buildRequestText } from "../rules/request.js";

export const STORAGE_KEY = "costco-adjuster.ai.v1";
export const CONFIDENCE_THRESHOLD = 0.8;
export const REQUEST_TIMEOUT_MS = 30000;
export const MAX_INPUT_CHARS = 50000;

export const PROVIDERS = Object.freeze({
  openai: {
    label: "OpenAI",
    endpoint: "https://api.openai.com/v1/chat/completions",
    defaultModel: "gpt-4o-mini",
  },
  anthropic: {
    label: "Anthropic",
    endpoint: "https://api.anthropic.com/v1/messages",
    defaultModel: "claude-sonnet-4-5",
  },
  gemini: {
    label: "Google Gemini",
    endpoint: "https://generativelanguage.googleapis.com/v1beta/models",
    defaultModel: "gemini-2.5-flash",
  },
  openrouter: {
    label: "OpenRouter",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    defaultModel: "openai/gpt-4o-mini",
  },
});

export const PROVIDER_NAMES = Object.freeze(Object.keys(PROVIDERS));

export class AiError extends Error {
  constructor(code, message, provider) {
    super(message);
    this.name = "AiError";
    this.code = code;
    this.provider = provider ?? "mock";
  }
}

export const PARSE_ORDER_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  required: ["items"],
  properties: {
    items: {
      type: "array",
      description: "Purchased line items found in the order text.",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "itemName",
          "itemNumber",
          "purchaseDate",
          "pricePaid",
          "quantity",
          "currentPrice",
          "confidence",
          "note",
        ],
        properties: {
          itemName: {
            type: "string",
            description: "Product name exactly as written in the order text.",
          },
          itemNumber: {
            type: ["string", "null"],
            description: "Costco item number as written, or null when not stated.",
          },
          purchaseDate: {
            type: ["string", "null"],
            description: "Purchase date as YYYY-MM-DD, or null when not stated.",
          },
          pricePaid: {
            type: ["number", "null"],
            description:
              "Per-unit price paid in USD as stated in the text, or null. Never estimate.",
          },
          quantity: {
            type: ["integer", "null"],
            description: "Quantity as stated in the text, or null.",
          },
          currentPrice: {
            type: ["number", "null"],
            description:
              "Current price in USD only when the text explicitly states one; otherwise null. Never infer from pricePaid.",
          },
          confidence: {
            type: "number",
            description:
              "Extraction confidence from 0 to 1. Use below 0.8 when any field is ambiguous or missing.",
          },
          note: {
            type: ["string", "null"],
            description: "Short note about any ambiguity or missing field, or null.",
          },
        },
      },
    },
  },
});

const PARSE_SYSTEM_PROMPT =
  "You extract structured line items from pasted Costco.com order confirmation text. Return only JSON matching the requested schema. Never invent prices, item numbers, dates, or quantities.";

const DRAFT_SYSTEM_PROMPT =
  "You write short, polite Costco.com price-adjustment request messages. Use only the order, item, date, and price values provided in the case data. Never invent or change a price, date, or number. Plain text only, no markdown, no placeholders, under 150 words. Sign off with \"Thank you,\" and no name.";

/* -------------------------------------------------------------------------- */
/* Small helpers                                                              */
/* -------------------------------------------------------------------------- */

function round2(n) {
  return Math.round(n * 100) / 100;
}

function redact(text, secret) {
  if (!secret) return text;
  return String(text).split(secret).join("[redacted]");
}

function optionalString(value) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

function parseAmount(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? round2(value) : undefined;
  }
  if (typeof value !== "string") return undefined;
  const s = value.trim().replace(/^\$\s*/, "").replace(/,/g, "");
  if (!/^\d+(?:\.\d{1,2})?$/.test(s)) return undefined;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? round2(n) : undefined;
}

function parseMoneyToken(value) {
  if (typeof value === "number") return parseAmount(value);
  if (typeof value !== "string") return undefined;
  const s = value.trim();
  if (!/^\$?\s*\d[\d,]*(?:\.\d{1,2})?$/.test(s)) return undefined;
  if (!s.includes("$") && !s.includes(".")) return undefined;
  return parseAmount(s);
}

function optionalMoney(value) {
  if (value == null || value === "") return undefined;
  return parseAmount(value);
}

function optionalQuantity(value) {
  if (value == null || value === "") return undefined;
  const n = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isInteger(n) || n < 1) return undefined;
  return n;
}

function extractMoneyTokens(text) {
  const out = [];
  const re = /\$\s*([\d,]+(?:\.\d{1,2})?)/g;
  let m;
  while ((m = re.exec(String(text))) !== null) {
    const v = parseAmount(m[1]);
    if (v !== undefined) out.push(v);
  }
  return out;
}

function textContainsAmount(text, amount) {
  const fixed = round2(amount).toFixed(2);
  const candidates = new Set([fixed, fixed.replace(/\B(?=(\d{3})+(?!\d))/g, ",")]);
  if (Number.isInteger(amount)) {
    const whole = String(amount);
    candidates.add(whole);
    candidates.add(whole.replace(/\B(?=(\d{3})+(?!\d))/g, ","));
  }
  const haystack = String(text ?? "");
  for (const candidate of candidates) {
    const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(^|[^\\d.])${escaped}(?![\\d])`);
    if (re.test(haystack)) return true;
  }
  return false;
}

function extractJsonText(text) {
  const trimmed = String(text ?? "").trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  if (candidate.startsWith("{") || candidate.startsWith("[")) return candidate;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start >= 0 && end > start) return candidate.slice(start, end + 1);
  return candidate;
}

/* -------------------------------------------------------------------------- */
/* Schema validation (no dependencies)                                        */
/* -------------------------------------------------------------------------- */

function typeOfValue(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

function matchesType(value, expected) {
  const actual = typeOfValue(value);
  if (expected === "number") return actual === "number" || actual === "integer";
  return actual === expected;
}

export function validateAgainstSchema(value, schema, path = "root") {
  const errors = [];
  if (!schema || typeof schema !== "object") return errors;
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((t) => matchesType(value, t))) {
      errors.push(`${path}: expected ${types.join(" or ")}, got ${typeOfValue(value)}`);
      return errors;
    }
  }
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) {
    errors.push(`${path}: expected one of ${schema.enum.join(", ")}`);
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const props = schema.properties ?? {};
    if (Array.isArray(schema.required)) {
      for (const key of schema.required) {
        if (!(key in value)) errors.push(`${path}.${key}: missing required property`);
      }
    }
    for (const [key, entry] of Object.entries(value)) {
      if (props[key]) {
        errors.push(...validateAgainstSchema(entry, props[key], `${path}.${key}`));
      } else if (schema.additionalProperties === false) {
        errors.push(`${path}.${key}: unexpected property`);
      }
    }
  }
  if (Array.isArray(value) && schema.items) {
    value.forEach((entry, index) => {
      errors.push(...validateAgainstSchema(entry, schema.items, `${path}[${index}]`));
    });
  }
  return errors;
}

function toGeminiSchema(schema) {
  if (!schema || typeof schema !== "object") return schema;
  const out = {};
  let type = schema.type;
  let nullable = false;
  if (Array.isArray(type)) {
    if (type.includes("null")) nullable = true;
    type = type.find((t) => t !== "null") ?? "string";
  }
  if (type) out.type = String(type).toUpperCase();
  if (nullable) out.nullable = true;
  if (schema.description) out.description = schema.description;
  if (Array.isArray(schema.enum)) out.enum = schema.enum.map(String);
  if (schema.properties) {
    out.properties = {};
    for (const [key, value] of Object.entries(schema.properties)) {
      out.properties[key] = toGeminiSchema(value);
    }
  }
  if (Array.isArray(schema.required)) out.required = schema.required;
  if (schema.items) out.items = toGeminiSchema(schema.items);
  return out;
}

/* -------------------------------------------------------------------------- */
/* Settings (localStorage)                                                    */
/* -------------------------------------------------------------------------- */

function defaultStorage() {
  try {
    if (typeof globalThis !== "undefined" && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // localStorage can throw in private mode or sandboxed frames.
  }
  return null;
}

export function getAiSettings(storage = defaultStorage()) {
  const fallback = { provider: "openai", apiKey: "", model: "" };
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return fallback;
    const provider =
      parsed.provider === "mock" || PROVIDER_NAMES.includes(parsed.provider)
        ? parsed.provider
        : "openai";
    const apiKey = typeof parsed.apiKey === "string" ? parsed.apiKey.trim() : "";
    const model = typeof parsed.model === "string" ? parsed.model.trim() : "";
    return { provider, apiKey, model };
  } catch {
    return fallback;
  }
}

export function saveAiSettings(settings, storage = defaultStorage()) {
  const provider = settings?.provider ?? "openai";
  if (provider !== "mock" && !PROVIDER_NAMES.includes(provider)) {
    throw new AiError("UNKNOWN_PROVIDER", `Unknown AI provider: ${provider}`, provider);
  }
  const apiKey = typeof settings?.apiKey === "string" ? settings.apiKey.trim() : "";
  const model = typeof settings?.model === "string" ? settings.model.trim() : "";
  const value = { provider, apiKey, model };
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch {
      // Ignore quota or privacy-mode failures; the caller still gets the value.
    }
  }
  return value;
}

export function forgetAiKey(storage = defaultStorage()) {
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}

function resolveSettings(options = {}) {
  if (options.config) {
    const config = options.config;
    return {
      provider: config.provider ?? "openai",
      apiKey: typeof config.apiKey === "string" ? config.apiKey.trim() : "",
      model: typeof config.model === "string" ? config.model.trim() : "",
    };
  }
  return getAiSettings(options.storage);
}

export function getAiInfo(options = {}) {
  const settings = resolveSettings(options);
  const live = Boolean(settings.apiKey) && settings.provider !== "mock";
  const provider = live ? settings.provider : "mock";
  const model = live
    ? settings.model || PROVIDERS[settings.provider]?.defaultModel || ""
    : "mock-deterministic";
  return {
    provider,
    configuredProvider: settings.provider,
    model,
    live,
    hasKey: Boolean(settings.apiKey),
    providers: [...PROVIDER_NAMES],
  };
}

/* -------------------------------------------------------------------------- */
/* Providers                                                                  */
/* -------------------------------------------------------------------------- */

export function createMockProvider() {
  return {
    name: "mock",
    model: "mock-deterministic",
    live: false,
    async completeText(_prompt, opts) {
      if (!opts?.mock) {
        throw new AiError(
          "MOCK_NO_RESPONDER",
          "Mock provider needs a mock responder for completeText",
          "mock",
        );
      }
      const value = opts.mock();
      if (typeof value !== "string") {
        throw new AiError(
          "MOCK_BAD_RESPONDER",
          "Mock text responder must return a string",
          "mock",
        );
      }
      return value;
    },
    async completeJson(_prompt, schema, opts) {
      if (!opts?.mock) {
        throw new AiError(
          "MOCK_NO_RESPONDER",
          "Mock provider needs a mock responder for completeJson",
          "mock",
        );
      }
      const value = opts.mock();
      const errors = validateAgainstSchema(value, schema, "root");
      if (errors.length) {
        throw new AiError(
          "SCHEMA_VALIDATION",
          `Mock output failed schema validation: ${errors.join("; ")}`,
          "mock",
        );
      }
      return value;
    },
  };
}

function buildRequest(name, model, prompt, opts, json, schema) {
  const system = opts?.system ?? "";
  const maxTokens = opts?.maxTokens ?? (json ? 1024 : 700);

  if (name === "openai" || name === "openrouter") {
    const messages = [];
    if (system) messages.push({ role: "system", content: system });
    messages.push({ role: "user", content: prompt });
    const body = { model, messages };
    if (name === "openai") body.max_completion_tokens = maxTokens;
    else body.max_tokens = maxTokens;
    if (opts?.temperature !== undefined) body.temperature = opts.temperature;
    if (json && schema) {
      body.response_format = {
        type: "json_schema",
        json_schema: { name: "result", strict: true, schema },
      };
    }
    const headers = {
      "content-type": "application/json",
      authorization: `Bearer ${opts?.apiKey ?? ""}`,
    };
    if (name === "openrouter") headers["x-title"] = "Costco Adjuster Web";
    return { url: PROVIDERS[name].endpoint, headers, body };
  }

  if (name === "anthropic") {
    const body = {
      model,
      max_tokens: maxTokens,
      messages: [{ role: "user", content: prompt }],
    };
    if (system) body.system = system;
    if (opts?.temperature !== undefined) body.temperature = opts.temperature;
    const headers = {
      "content-type": "application/json",
      "x-api-key": opts?.apiKey ?? "",
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    };
    return { url: PROVIDERS.anthropic.endpoint, headers, body };
  }

  if (name === "gemini") {
    const generationConfig = { maxOutputTokens: maxTokens };
    if (opts?.temperature !== undefined) generationConfig.temperature = opts.temperature;
    if (json && schema) {
      generationConfig.responseMimeType = "application/json";
      generationConfig.responseSchema = toGeminiSchema(schema);
    }
    const body = {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig,
    };
    if (system) body.systemInstruction = { parts: [{ text: system }] };
    const url = `${PROVIDERS.gemini.endpoint}/${encodeURIComponent(model)}:generateContent`;
    const headers = {
      "content-type": "application/json",
      "x-goog-api-key": opts?.apiKey ?? "",
    };
    return { url, headers, body };
  }

  throw new AiError("UNKNOWN_PROVIDER", `Unknown AI provider: ${name}`, name);
}

function extractResponseText(name, data) {
  if (name === "openai" || name === "openrouter") {
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content === "string") return content.trim();
    if (Array.isArray(content)) {
      return content
        .map((part) => (typeof part?.text === "string" ? part.text : ""))
        .join("")
        .trim();
    }
    return "";
  }
  if (name === "anthropic") {
    return (data?.content ?? [])
      .filter((block) => block?.type === "text" && typeof block.text === "string")
      .map((block) => block.text)
      .join("\n")
      .trim();
  }
  if (name === "gemini") {
    const parts = data?.candidates?.[0]?.content?.parts ?? [];
    return parts
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("")
      .trim();
  }
  return "";
}

function createLiveProvider(name, apiKey, model, fetchImpl) {
  const label = PROVIDERS[name].label;

  async function call(prompt, opts, json, schema) {
    const fullPrompt =
      json && schema
        ? `${prompt}\n\nReturn only a JSON object matching this JSON Schema:\n${JSON.stringify(schema)}`
        : prompt;
    const { url, headers, body } = buildRequest(
      name,
      model,
      fullPrompt,
      { ...opts, apiKey },
      json,
      schema,
    );
    const signal =
      opts?.signal ??
      (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
        ? AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        : undefined);
    let res;
    try {
      res = await fetchImpl(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal,
      });
    } catch (err) {
      const message = err && err.message ? String(err.message) : String(err);
      throw new AiError(
        "NETWORK_ERROR",
        `${label} request failed: ${redact(message, apiKey)}`,
        name,
      );
    }
    if (!res || typeof res.ok !== "boolean") {
      throw new AiError("NETWORK_ERROR", `${label} returned no response`, name);
    }
    if (!res.ok) {
      let detail = "";
      try {
        detail = (await res.text()).trim().slice(0, 200);
      } catch {
        detail = "";
      }
      detail = redact(detail, apiKey);
      throw new AiError(
        "HTTP_ERROR",
        `${label} request failed (${res.status})${detail ? `: ${detail}` : ""}`,
        name,
      );
    }
    let data;
    try {
      data = await res.json();
    } catch {
      throw new AiError("INVALID_RESPONSE", `${label} returned a non-JSON response`, name);
    }
    const text = extractResponseText(name, data);
    if (!text) {
      throw new AiError("EMPTY_RESPONSE", `${label} returned no text`, name);
    }
    return text;
  }

  return {
    name,
    model,
    live: true,
    completeText: (prompt, opts) => call(prompt, opts, false),
    async completeJson(prompt, schema, opts) {
      const text = await call(prompt, opts, true, schema);
      let raw;
      try {
        raw = JSON.parse(extractJsonText(text));
      } catch {
        throw new AiError("INVALID_JSON", `${label} returned invalid JSON`, name);
      }
      const errors = validateAgainstSchema(raw, schema, "root");
      if (errors.length) {
        throw new AiError(
          "SCHEMA_VALIDATION",
          `${label} output failed schema validation: ${errors.join("; ")}`,
          name,
        );
      }
      return raw;
    },
  };
}

export function createProvider(options = {}) {
  const settings = resolveSettings(options);
  const providerName = settings.provider;
  if (providerName === "mock" || !settings.apiKey) return createMockProvider();
  if (!PROVIDER_NAMES.includes(providerName)) {
    throw new AiError("UNKNOWN_PROVIDER", `Unknown AI provider: ${providerName}`, providerName);
  }
  const fetchImpl =
    options.fetchImpl ??
    (typeof globalThis.fetch === "function" ? globalThis.fetch.bind(globalThis) : null);
  if (!fetchImpl) {
    throw new AiError("NO_FETCH", "No fetch implementation available", providerName);
  }
  const model = settings.model || PROVIDERS[providerName].defaultModel;
  return createLiveProvider(providerName, settings.apiKey, model, fetchImpl);
}

export function getProvider(options = {}) {
  return createProvider(options);
}

function resolveProvider(options = {}) {
  if (options.provider) return options.provider;
  return createProvider(options);
}

/* -------------------------------------------------------------------------- */
/* Deterministic mock parser                                                  */
/* -------------------------------------------------------------------------- */

const MONTHS = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

function isoDate(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return undefined;
  }
  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) {
    return undefined;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return undefined;
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseDateFromText(value) {
  if (value == null) return undefined;
  const text = String(value);
  let m = text.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (m) return isoDate(Number(m[1]), Number(m[2]), Number(m[3]));
  m = text.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/);
  if (m) {
    let year = Number(m[3]);
    if (year < 100) year += 2000;
    return isoDate(year, Number(m[1]), Number(m[2]));
  }
  m = text.match(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/);
  if (m) {
    const month = MONTHS[m[1].toLowerCase()];
    if (month) return isoDate(Number(m[3]), month, Number(m[2]));
  }
  m = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})\b/);
  if (m) {
    const month = MONTHS[m[2].toLowerCase()];
    if (month) return isoDate(Number(m[3]), month, Number(m[1]));
  }
  return undefined;
}

function normalizeDate(value) {
  if (value == null) return undefined;
  const s = String(value).trim();
  if (!s) return undefined;
  return parseDateFromText(s);
}

const ALWAYS_SKIP_RE =
  /^(?:thank you|thanks|costco\.com|costco wholesale|questions|contact us|need help|view order|track (?:your )?order|order summary|order details)\b/i;

const SUMMARY_RE =
  /^(?:subtotal|sub-total|order total|grand total|estimated total|total|shipping(?: & handling)?|handling|delivery|sales tax|tax|discounts?|savings|you saved|promo(?:tion)?(?: discount| savings)?|coupon|payment|billing|shipping address|billing address)\b/i;

function isSummaryLine(line) {
  if (ALWAYS_SKIP_RE.test(line)) return true;
  const m = line.match(SUMMARY_RE);
  if (!m) return false;
  const rest = line.slice(m[0].length).trim();
  if (!rest) return true;
  if (/^[:$]/.test(rest)) return true;
  if (/^[-–—]?\s*\$?\s*[\d,]+(?:\.\d{2})?$/.test(rest)) return true;
  if (/^(?:& handling|and handling)\b/i.test(rest)) return true;
  return false;
}

function cleanName(value) {
  return String(value ?? "")
    .replace(/[\s\-–—,:;(]+$/g, "")
    .replace(/^[\s\-–—,:;]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function looksLikeProductName(line) {
  if (line.length < 3) return false;
  if (!/[A-Za-z]{2,}/.test(line)) return false;
  if (/^https?:\/\//i.test(line) || /^www\./i.test(line)) return false;
  if (/^[A-Za-z][A-Za-z ]{0,24}:\s/.test(line)) return false;
  if (
    /^(?:if you|please|for questions|this email|we hope|your order|you can|need to|have questions|to view|to track)\b/i.test(
      line,
    )
  ) {
    return false;
  }
  return true;
}

function parseDelimitedLine(line) {
  const parts = line.split(/\s*[|\t]\s*/).map((part) => part.trim());
  if (parts.length < 2) return null;
  const name = cleanName(parts[0]);
  if (!name || /^name$/i.test(name) || isSummaryLine(name)) return null;
  const item = {
    itemName: name,
    itemNumber: null,
    purchaseDate: null,
    pricePaid: null,
    quantity: null,
    currentPrice: null,
    confidence: 0.9,
    note: null,
  };
  let moneyCount = 0;
  for (let i = 1; i < parts.length; i++) {
    const part = parts[i];
    if (!part) continue;
    const itemLabel = part.match(
      /^(?:item|item\s*#|item\s*number|item\s*no\.?|sku)\s*[:#]?\s*(\d{5,10})$/i,
    );
    if (itemLabel) {
      if (!item.itemNumber) item.itemNumber = itemLabel[1];
      continue;
    }
    if (/^\d{5,10}$/.test(part)) {
      if (!item.itemNumber) item.itemNumber = part;
      continue;
    }
    if (/^(?:qty|quantity)\s*[:x]?\s*\d+$/i.test(part)) {
      if (item.quantity == null) item.quantity = parseInt(part.replace(/\D/g, ""), 10);
      continue;
    }
    if (/^\d{1,3}$/.test(part)) {
      if (item.quantity == null) item.quantity = parseInt(part, 10);
      continue;
    }
    if (
      /^(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2}\/\d{2,4}|[A-Za-z]{3,9}\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4})$/.test(
        part,
      )
    ) {
      const date = parseDateFromText(part);
      if (date && !item.purchaseDate) item.purchaseDate = date;
      continue;
    }
    const money = parseMoneyToken(part);
    if (money !== undefined) {
      if (moneyCount === 0) item.pricePaid = money;
      else if (moneyCount === 1) item.currentPrice = money;
      moneyCount++;
      continue;
    }
  }
  if (!item.itemNumber && item.pricePaid == null && item.quantity == null) return null;
  return item;
}

function applyInlineDetails(item, rest) {
  const text = String(rest ?? "");
  const currentMatch = text.match(
    /\b(?:current price|now|today'?s price)\s*[:]?\s*\$\s*([\d,]+(?:\.\d{1,2})?)/i,
  );
  if (currentMatch) {
    const value = parseAmount(currentMatch[1]);
    if (value !== undefined) item.currentPrice = value;
  }
  const paidMatch = text.match(
    /\b(?:price paid|paid|price)\s*[:]?\s*\$\s*([\d,]+(?:\.\d{1,2})?)/i,
  );
  if (paidMatch) {
    const value = parseAmount(paidMatch[1]);
    if (value !== undefined) item.pricePaid = value;
  } else {
    const money = extractMoneyTokens(text);
    if (money.length) item.pricePaid = money[0];
  }
  if (item.currentPrice != null && item.pricePaid === item.currentPrice) {
    const other = extractMoneyTokens(text).find((value) => value !== item.currentPrice);
    item.pricePaid = other ?? null;
  }
  const qtyMatch =
    text.match(/\b(?:qty|quantity)\s*[:x]?\s*(\d+)\b/i) || text.match(/\bx\s*(\d+)\b/i);
  if (qtyMatch) item.quantity = parseInt(qtyMatch[1], 10);
  const date = parseDateFromText(text);
  if (date) item.purchaseDate = date;
}

function scoreMockItem(item) {
  let confidence = 0.95;
  if (!item.itemNumber) confidence -= 0.15;
  if (!item.purchaseDate) confidence -= 0.25;
  if (item.pricePaid == null) confidence -= 0.35;
  if (item.quantity == null) confidence -= 0.1;
  if (/\b(varies|assorted|unknown|misc)\b/i.test(item.itemName)) {
    confidence = Math.min(confidence, 0.6);
  }
  return Math.max(0, Math.min(1, round2(confidence)));
}

export function mockParseOrderTextRaw(text) {
  const source = String(text ?? "").replace(/\r\n?/g, "\n");
  const lines = source
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim());
  let orderNumber;
  let orderDate;
  const items = [];
  let current = null;

  const flush = () => {
    if (
      current &&
      current.itemName &&
      (current.itemNumber || current.pricePaid != null || current.quantity != null)
    ) {
      items.push(current);
    }
    current = null;
  };
  const start = (name) => {
    flush();
    current = {
      itemName: name || "",
      itemNumber: null,
      purchaseDate: null,
      pricePaid: null,
      quantity: null,
      currentPrice: null,
      confidence: 0.9,
      note: null,
    };
  };
  const ensure = () => {
    if (!current) start("");
    return current;
  };

  for (const line of lines) {
    if (!line) continue;

    if (!orderNumber) {
      const m = line.match(/\border\s*(?:number|no\.?|#|id)\s*[:#]?\s*([A-Z0-9-]{5,})\b/i);
      if (m) orderNumber = m[1];
    }
    if (!orderDate) {
      const m =
        line.match(/\border\s*date\s*[:#]?\s*(.+)$/i) ||
        line.match(/\b(?:placed|ordered)\s+(?:on\s+)?(.+)$/i);
      if (m) orderDate = parseDateFromText(m[1]);
    }

    if (line.includes("|") || line.includes("\t")) {
      const parsed = parseDelimitedLine(line);
      if (parsed) {
        flush();
        items.push(parsed);
        continue;
      }
    }

    if (isSummaryLine(line)) {
      flush();
      continue;
    }

    if (
      /^(?:order\s*(?:number|no\.?|#|id|date|summary|confirmation|details)|thank you|thanks|costco\.com|costco wholesale|placed|ordered)\b/i.test(
        line,
      )
    ) {
      flush();
      continue;
    }

    let m = line.match(/^(?:item|item\s*#|item\s*number|item\s*no\.?|sku)\s*[:#]?\s*(\d{5,10})\b/i);
    if (m) {
      if (current && current.itemNumber) flush();
      ensure().itemNumber = m[1];
      continue;
    }

    m = line.match(/^(?:qty|quantity)\s*[:x]?\s*(\d+)\b/i);
    if (m) {
      ensure().quantity = parseInt(m[1], 10);
      continue;
    }

    m = line.match(/^(?:current price|now|today'?s price)\s*[:]?\s*\$?\s*([\d,]+(?:\.\d{1,2})?)/i);
    if (m) {
      const value = parseAmount(m[1]);
      if (value !== undefined) ensure().currentPrice = value;
      continue;
    }

    m = line.match(
      /^(?:price paid|price|unit price|item price|sale price|each|amount)\s*[:]?\s*\$?\s*([\d,]+(?:\.\d{1,2})?)/i,
    );
    if (m) {
      const value = parseAmount(m[1]);
      if (value !== undefined) {
        const item = ensure();
        if (item.pricePaid == null) item.pricePaid = value;
        else if (item.currentPrice == null) item.currentPrice = value;
      }
      continue;
    }

    m = line.match(/^(?:purchase date|ordered on|order date|date)\s*[:]?\s*(.+)$/i);
    if (m) {
      const date = parseDateFromText(m[1]);
      if (date) {
        if (current) current.purchaseDate = date;
        else orderDate = orderDate ?? date;
      }
      continue;
    }

    m = line.match(
      /^(.*?)[\s(\-–—,:]*(?:item|item\s*#|item\s*number|item\s*no\.?|sku)\s*[:#]?\s*(\d{5,10})\b(.*)$/i,
    );
    if (m && /\$|\b(?:qty|quantity|paid|price)\b/i.test(m[3])) {
      const name = cleanName(m[1]);
      if (name) {
        start(name);
        current.itemNumber = m[2];
        applyInlineDetails(current, m[3]);
        continue;
      }
    }

    const detailMatch = line.match(
      /^(.*?)\s*[-–—|]\s*(?=(?:paid|price|qty|quantity|purchased|now|current price)\b)(.+)$/i,
    );
    if (detailMatch && cleanName(detailMatch[1])) {
      start(cleanName(detailMatch[1]));
      applyInlineDetails(current, detailMatch[2]);
      continue;
    }

    if (looksLikeProductName(line)) {
      let name = line;
      let inlinePrice;
      const priceTail = name.match(/^(.*?)\s*[-–—]?\s*\$\s*([\d,]+(?:\.\d{1,2})?)\s*$/);
      if (priceTail && cleanName(priceTail[1])) {
        name = cleanName(priceTail[1]);
        inlinePrice = parseAmount(priceTail[2]);
      }
      if (
        current &&
        current.itemName &&
        !current.itemNumber &&
        current.pricePaid == null &&
        current.quantity == null &&
        !current.purchaseDate
      ) {
        current.itemName = `${current.itemName} ${name}`.replace(/\s+/g, " ").trim();
      } else {
        start(name);
      }
      if (inlinePrice !== undefined && current && current.pricePaid == null) {
        current.pricePaid = inlinePrice;
      }
      continue;
    }
  }
  flush();

  for (const item of items) {
    if (!item.purchaseDate && orderDate) item.purchaseDate = orderDate;
    item.confidence = scoreMockItem(item);
  }
  return { items };
}

/* -------------------------------------------------------------------------- */
/* Task 1: parseOrderText                                                     */
/* -------------------------------------------------------------------------- */

function extractOrderNumber(text) {
  const m = String(text ?? "").match(/\border\s*(?:number|no\.?|#|id)\s*[:#]?\s*([A-Z0-9-]{5,})/i);
  return m ? m[1] : undefined;
}

function normalizeParsedItem(raw, sourceText, orderNumber) {
  const warnings = [];
  const itemName =
    typeof raw?.itemName === "string" ? raw.itemName.replace(/\s+/g, " ").trim() : "";
  let itemNumber = optionalString(raw?.itemNumber);
  if (itemNumber) itemNumber = itemNumber.replace(/^#\s*/, "").replace(/\s+/g, "");
  const purchaseDate = normalizeDate(raw?.purchaseDate);
  if (
    raw?.purchaseDate != null &&
    String(raw.purchaseDate).trim() !== "" &&
    !purchaseDate
  ) {
    warnings.push("Purchase date was not a valid date.");
  }
  const pricePaid = optionalMoney(raw?.pricePaid);
  const quantity = optionalQuantity(raw?.quantity);
  const currentPrice = optionalMoney(raw?.currentPrice);

  let confidence = Number(raw?.confidence);
  if (!Number.isFinite(confidence)) confidence = 0;
  confidence = Math.max(0, Math.min(1, confidence));

  if (!itemName) warnings.push("Item name is missing.");
  if (!itemNumber) warnings.push("Item number was not found.");
  if (pricePaid === undefined) {
    warnings.push("Price paid was not found — enter it before checking.");
  }
  if (purchaseDate === undefined) {
    warnings.push("Purchase date was not found — enter it before checking.");
  }
  if (quantity === undefined) {
    warnings.push("Quantity was not found — confirm it before checking.");
  }

  if (pricePaid !== undefined && sourceText && !textContainsAmount(sourceText, pricePaid)) {
    warnings.push(
      `Price paid $${pricePaid.toFixed(2)} was not found in the pasted text — verify before filing.`,
    );
    confidence = Math.min(confidence, 0.5);
  }
  if (
    currentPrice !== undefined &&
    sourceText &&
    !textContainsAmount(sourceText, currentPrice)
  ) {
    warnings.push(
      `Current price $${currentPrice.toFixed(2)} was not found in the pasted text — verify before filing.`,
    );
    confidence = Math.min(confidence, 0.5);
  }

  confidence = round2(confidence);
  const needsReview =
    confidence < CONFIDENCE_THRESHOLD ||
    !itemName ||
    pricePaid === undefined ||
    purchaseDate === undefined;

  const item = { itemName };
  if (itemNumber) item.itemNumber = itemNumber;
  if (purchaseDate) item.purchaseDate = purchaseDate;
  if (pricePaid !== undefined) item.pricePaid = pricePaid;
  if (quantity !== undefined) item.quantity = quantity;
  if (currentPrice !== undefined) item.currentPrice = currentPrice;
  if (orderNumber) item.orderNumber = orderNumber;
  item.confidence = confidence;
  item.needsReview = needsReview;
  item.warnings = warnings;
  const note = optionalString(raw?.note);
  if (note) item.note = note;
  return item;
}

function buildParsePrompt(text) {
  return [
    "Extract the purchased line items from this pasted Costco.com order confirmation text.",
    "",
    "Rules:",
    "- Return one entry per purchased item. Skip subtotals, shipping, tax, discounts, promo lines, and order totals.",
    "- Use only values stated in the text. Never invent or estimate a price, item number, date, or quantity; use null when the text does not state it.",
    "- pricePaid is the per-unit price paid in USD as stated.",
    "- currentPrice is only the current price if the text explicitly states one (for example \"current price\", \"now\", \"today's price\"); otherwise null. Never infer it from pricePaid.",
    "- purchaseDate is YYYY-MM-DD. Convert dates stated in the text; use the order date only when the item has no date of its own.",
    "- confidence is 0 to 1. Use below 0.8 when any field is ambiguous or missing.",
    "",
    "Order text:",
    '"""',
    text,
    '"""',
  ].join("\n");
}

export async function parseOrderText(text, options = {}) {
  const source = typeof text === "string" ? text : "";
  if (!source.trim()) {
    throw new AiError("EMPTY_INPUT", "parseOrderText: paste some order text first", "mock");
  }
  if (source.length > MAX_INPUT_CHARS) {
    throw new AiError(
      "INPUT_TOO_LONG",
      `parseOrderText: order text is too long (${source.length} characters; max ${MAX_INPUT_CHARS})`,
      "mock",
    );
  }
  const provider = resolveProvider(options);
  const prompt = buildParsePrompt(source);
  const raw = await provider.completeJson(prompt, PARSE_ORDER_SCHEMA, {
    system: PARSE_SYSTEM_PROMPT,
    maxTokens: 1500,
    signal: options.signal,
    mock: () => mockParseOrderTextRaw(source),
  });
  const orderNumber = extractOrderNumber(source);
  const rawItems = Array.isArray(raw?.items) ? raw.items : [];
  return rawItems.map((item) => normalizeParsedItem(item, source, orderNumber));
}

/* -------------------------------------------------------------------------- */
/* Task 2: draftRequestMessage                                                */
/* -------------------------------------------------------------------------- */

function validateCaseData(caseData, providerName) {
  if (!caseData || typeof caseData !== "object") {
    throw new AiError("MISSING_FIELD", "draftRequestMessage: caseData is required", providerName);
  }
  for (const field of ["orderNumber", "itemNumber", "purchaseDate"]) {
    if (typeof caseData[field] !== "string" || !caseData[field].trim()) {
      throw new AiError(
        "MISSING_FIELD",
        `draftRequestMessage: ${field} is required`,
        providerName,
      );
    }
  }
  for (const field of ["pricePaid", "currentPrice"]) {
    if (typeof caseData[field] !== "number" || !Number.isFinite(caseData[field])) {
      throw new AiError(
        "MISSING_FIELD",
        `draftRequestMessage: ${field} must be a finite number`,
        providerName,
      );
    }
  }
  if (
    caseData.quantity !== undefined &&
    (typeof caseData.quantity !== "number" ||
      !Number.isFinite(caseData.quantity) ||
      caseData.quantity < 1)
  ) {
    throw new AiError(
      "MISSING_FIELD",
      "draftRequestMessage: quantity must be at least 1",
      providerName,
    );
  }
}

function buildDraftPrompt(caseData) {
  const data = {
    orderNumber: caseData.orderNumber,
    itemNumber: caseData.itemNumber,
    purchaseDate: caseData.purchaseDate,
    quantity: caseData.quantity ?? 1,
    pricePaid: caseData.pricePaid,
    currentPrice: caseData.currentPrice,
  };
  if (caseData.itemName) data.itemName = caseData.itemName;
  if (caseData.promoEndsAt) data.promoEndsAt = caseData.promoEndsAt;
  return [
    "Write a short, polite Costco.com price-adjustment request message.",
    "",
    "Case data:",
    JSON.stringify(data, null, 2),
    "",
    "Rules:",
    "- Use only the order number, item number, item name, purchase date, quantity, prices, and promo end date in the case data. Never invent or change a price, date, or number.",
    "- Include the order number, item number, purchase date, price paid, current price, and the price difference.",
    "- Mention the promotional end date only when promoEndsAt is provided.",
    "- Ask Costco to apply the price adjustment to the original payment method.",
    "- Plain text only: no markdown, no bullet points, no placeholders like [Name].",
    "- Under 150 words. Sign off with \"Thank you,\" and no name.",
  ].join("\n");
}

function allowedAmounts(caseData) {
  const quantity = caseData.quantity ?? 1;
  const perUnit = round2(caseData.pricePaid - caseData.currentPrice);
  const total = round2(perUnit * quantity);
  return [caseData.pricePaid, caseData.currentPrice, perUnit, total].map(round2);
}

function extractDollarAmounts(text) {
  const out = [];
  const re = /\$\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/g;
  let m;
  while ((m = re.exec(String(text))) !== null) {
    const value = Number(m[1].replace(/,/g, ""));
    if (Number.isFinite(value)) out.push(round2(value));
  }
  return out;
}

function draftIsSafe(text, caseData) {
  if (typeof text !== "string") return false;
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (/```|`|\*\*|__/.test(trimmed)) return false;
  if (/^\s*(?:#|[-*])\s/m.test(trimmed)) return false;
  if (/\[[^\]]+\]/.test(trimmed)) return false;
  const words = trimmed.split(/\s+/).length;
  if (words > 180) return false;
  const orderNumber = String(caseData.orderNumber).trim();
  const itemNumber = String(caseData.itemNumber).trim();
  if (!trimmed.includes(orderNumber) || !trimmed.includes(itemNumber)) return false;
  const allowed = allowedAmounts(caseData);
  const amounts = extractDollarAmounts(trimmed);
  for (const amount of amounts) {
    if (!allowed.some((value) => Math.abs(value - amount) < 0.005)) return false;
  }
  if (!amounts.some((value) => Math.abs(value - caseData.pricePaid) < 0.005)) return false;
  if (!amounts.some((value) => Math.abs(value - caseData.currentPrice) < 0.005)) return false;
  const isoDates = trimmed.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [];
  const allowedDates = new Set(
    [caseData.purchaseDate, caseData.promoEndsAt].filter(Boolean).map(String),
  );
  for (const date of isoDates) {
    if (!allowedDates.has(date)) return false;
  }
  return true;
}

export async function draftRequestMessage(caseData, options = {}) {
  const provider = resolveProvider(options);
  validateCaseData(caseData, provider.name);
  const fallback = () => buildRequestText(caseData);
  const prompt = buildDraftPrompt(caseData);
  const text = await provider.completeText(prompt, {
    system: DRAFT_SYSTEM_PROMPT,
    maxTokens: 400,
    signal: options.signal,
    mock: fallback,
  });
  const trimmed = String(text ?? "").trim();
  if (!draftIsSafe(trimmed, caseData)) return fallback();
  return trimmed;
}
