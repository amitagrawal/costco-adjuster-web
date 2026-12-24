export const POLICY_DOC_ID = "CU1491";
export const POLICY_VERSION_NUMBER = "v35.0";
export const POLICY_VERSION = "CU1491 v35.0";
export const POLICY_PUBLISHED_AT = "2026-12-21";
export const POLICY_FETCHED_AT = "2026-12-23T00:00:00.000Z";
export const POLICY_SOURCE_URL = "https://customerservice.costco.com/app/answers/detail/a_id/628/~/price-adjustment---costco.com-orders";
const CITE = POLICY_VERSION;
export const CU1491_RULES = [
    {
        code: "PRICE_DROP_WITHIN_WINDOW",
        title: "Price reduced within 30 days of purchase",
        summary: "Costco.com purchases by non-reseller members are eligible for a price match when the price is reduced within 30 days of the purchase date.",
        citation: CITE,
        kind: "include",
    },
    {
        code: "DATED_PROMO_DEADLINE",
        title: "Dated promotions must be submitted while active and within 30 days",
        summary: "For items with specific sale dates (e.g. Holiday Savings Promotions), a price match request must be submitted within both the active promotional dates and 30 days of the purchase date. Requests submitted after the promotion has ended may be denied.",
        citation: CITE,
        kind: "condition",
    },
    {
        code: "NON_RESELLER",
        title: "Non-reseller purchases only",
        summary: "Eligibility is limited to non-resale members and/or products. Resellers must purchase items during valid promotional dates to receive the promotional price; limits apply.",
        citation: CITE,
        kind: "condition",
    },
    {
        code: "PROMO_LIMIT_QTY",
        title: "Promotional item limits",
        summary: "Products that have promotional item limits are eligible up to the limit quantity.",
        citation: CITE,
        kind: "condition",
    },
    {
        code: "PRECIOUS_METALS_EXCLUDED",
        title: "Precious metals are not eligible",
        summary: "Precious metals are not eligible for a price match and/or any promotions.",
        citation: CITE,
        kind: "exclude",
    },
    {
        code: "NO_CROSS_RETAILER_MATCH",
        title: "No cross-retailer matching",
        summary: "Costco does not price match with other businesses or retailers.",
        citation: CITE,
        kind: "exclude",
    },
    {
        code: "NO_WAREHOUSE_ONLINE_MATCH",
        title: "No warehouse ↔ online matching",
        summary: "Costco does not price match Costco warehouse prices for Costco.com purchases, and online prices are not matched for warehouse purchases.",
        citation: CITE,
        kind: "exclude",
    },
    {
        code: "WAREHOUSE_HANDLED_IN_STORE",
        title: "Warehouse purchases are handled at the warehouse",
        summary: "Warehouse purchases must be requested at the Costco location where the purchase was made, generally within 30 days of purchase. Costco.com is unable to process price matches for in-warehouse purchases.",
        citation: CITE,
        kind: "exclude",
    },
    {
        code: "SPECIAL_ORDER_EXCLUDED",
        title: "Special Order Kiosk / Home Improvement excluded",
        summary: "Special Order Kiosk and Home Improvement Installed Products are dealer-handled. Promotions depend on qualifying products, the signed contract date and/or pre-tax price; exceptions are limited to the 14 days before and 14 days after the official promotion dates. Contact the Costco authorized dealer.",
        citation: CITE,
        kind: "exclude",
    },
    {
        code: "TIRES_INCLUDED",
        title: "Tires and wheels bought online are included",
        summary: "Tire and wheel purchases qualify for a price match if all other conditions are met. Online purchases use the same price-match request form; warehouse purchases are handled at the warehouse.",
        citation: CITE,
        kind: "include",
    },
    {
        code: "PROMO_ALREADY_APPLIED_CHECK",
        title: "Check whether a promotional price was already deducted",
        summary: "Check first whether a promotional price was already deducted from the order; this is a common denial reason.",
        citation: CITE,
        kind: "condition",
    },
    {
        code: "CREDIT_TIMING",
        title: "Credits post in 7–10 business days",
        summary: "Once approved, credits are typically issued within 7 to 10 business days to the original form of payment.",
        citation: CITE,
        kind: "condition",
    },
    {
        code: "COSTCO_DISCRETION",
        title: "Costco may deny at its sole discretion",
        summary: "Costco reserves the right to deny a price match request at its sole discretion and may restrict its price match policy in the future; restrictions are shown at the point of purchase.",
        citation: CITE,
        kind: "condition",
    },
];
export const CU1491_RAW_TEXT = `Requesting a Price Match

Version 35.0
Status Published
Published Date 12/21/2026

Please read the following to understand what purchases from Costco.com may be eligible for a price match:

- Items with specific sale dates (e.g., Holiday Savings Promotions): A price match request must be submitted within both the active promotional dates and 30 days of the purchase date. Requests submitted after the promotion has ended may be denied.
- Eligibility is limited to non-resale members and/or products. Resellers must purchase items during valid promotional dates in order to receive the promotional price. Limits apply.
- For members other than resellers, purchases that reduce in price within 30 days of the date of purchase are eligible for a price match. Products that have promotional item limits will be eligible up to the limit quantity.
- Costco does not price match with other businesses or retailers.
- Costco does not price match Costco warehouse prices for Costco.com purchases. Costco.com prices take into account shipping and handling fees not applicable to warehouse purchases. Please view this information to learn more about the difference between online and warehouse prices.
- We reserve the right to deny a price match request at our sole discretion.
- Costco may in the future restrict its price match policy. Restrictions will be shown at the point of purchase.

How to Request a Price Match

- Precious Metals: Precious metals are not eligible for a price match and/or any promotions.
- Costco.com purchases: Select the Request a Price Match button above and complete the form. Once approved, credits are typically issued within 7 to 10 business days to the original form of payment. Check if a promotional price was already deducted from your order
- Costco warehouse purchases: If you purchased the item at a Costco warehouse location, please inquire at the Costco location where you made the purchase. Price matches must generally be requested within 30 days of purchase. Costco.com is unable to process price matches for in-warehouse purchases.
- Special Order Kiosk and Home Improvement Installed Products: Promotions are based on qualifying products, the signed contract date and/or the pre-tax price. Exceptions to qualify for additional Costco Shop Card value are limited to the 14 days before and 14 days after the official promotion dates. Costco Shop Card promotions can not be combined with any other manufacturer consumer promotion or incentive. Please contact your Costco authorized dealer to determine if your project qualifies for past or current promotions.
- Tire and Wheel Promotions: Tire and wheel purchases qualify for a price match if all other conditions are met. If the purchase was made online, please submit a request using the button above. If the purchase was made at the warehouse, please visit the warehouse where your purchase was made to inquire about a possible price match.
- In the event of a return, any credits applied to the order will be deducted from the original purchase price.

For additional assistance, please select a Contact Us option from this page.

© 1998 — 2026 Costco Wholesale Corporation. All rights reserved.`;
export const CU1491_POLICY = {
    id: "policy-cu1491-v35",
    docId: POLICY_DOC_ID,
    version: POLICY_VERSION_NUMBER,
    publishedAt: POLICY_PUBLISHED_AT,
    fetchedAt: POLICY_FETCHED_AT,
    sourceUrl: POLICY_SOURCE_URL,
    rules: CU1491_RULES,
    rawText: CU1491_RAW_TEXT,
};
export function getPolicySnapshot() {
    return CU1491_POLICY;
}
const DAY_MS = 24 * 60 * 60 * 1000;
const CONFIDENCE_THRESHOLD = 0.8;
const WINDOW_DAYS = 30;
function parseIsoDate(date) {
    const [y, m, d] = date.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
}
function formatIsoDate(ms) {
    const d = new Date(ms);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}
export function addDays(date, days) {
    return formatIsoDate(parseIsoDate(date) + days * DAY_MS);
}
export function daysBetween(from, to) {
    return Math.round((parseIsoDate(to) - parseIsoDate(from)) / DAY_MS);
}
function money(n) {
    return Math.round(n * 100) / 100;
}
function clamp01(n) {
    if (!Number.isFinite(n))
        return 0;
    return Math.min(1, Math.max(0, n));
}
function usd(n) {
    return `$${n.toFixed(2)}`;
}
export function evaluateCase(input, policy = CU1491_POLICY) {
    const citation = `${policy.docId} ${policy.version}`;
    const confidence = clamp01(input.confidence ?? 1);
    const day30 = addDays(input.purchaseDate, WINDOW_DAYS);
    const promoEndsAt = input.promoEndsAt;
    const deadline = promoEndsAt !== undefined && promoEndsAt < day30 ? promoEndsAt : day30;
    const daysLeft = daysBetween(input.today, deadline);
    const reason = (code, label, detail) => ({
        code,
        label,
        detail,
        citation,
    });
    const finish = (verdict, reasons, estimatedCredit) => ({
        verdict,
        reasons,
        confidence,
        daysLeft,
        deadline,
        ...(promoEndsAt !== undefined ? { promoEndsAt } : {}),
        policyVersion: citation,
        evaluatedAt: new Date().toISOString(),
        ...(estimatedCredit !== undefined ? { estimatedCredit } : {}),
    });
    if (input.channel === "warehouse") {
        return finish("not_eligible", [
            reason("WAREHOUSE_PURCHASE", "Warehouse purchases are handled at the warehouse", "Costco.com is unable to process price matches for in-warehouse purchases; inquire at the Costco location where the purchase was made."),
        ]);
    }
    if (input.isPreciousMetal) {
        return finish("not_eligible", [
            reason("PRECIOUS_METALS_EXCLUDED", "Precious metals are not eligible", "Precious metals are not eligible for a price match and/or any promotions."),
        ]);
    }
    if (input.isSpecialOrder) {
        return finish("not_eligible", [
            reason("SPECIAL_ORDER_EXCLUDED", "Special Order Kiosk / Home Improvement excluded", "Special Order Kiosk and Home Improvement purchases are dealer-handled; contact the Costco authorized dealer about promotions, which are limited to the 14 days before and after the official promotion dates."),
        ]);
    }
    if (input.currentPrice === undefined || input.currentPrice === null) {
        return finish("pending", [
            reason("PRICE_MISSING", "Current price not available", "No current price has been captured yet, so the price drop cannot be evaluated."),
        ]);
    }
    const delta = money(input.paidPrice - input.currentPrice);
    if (delta <= 0) {
        return finish("not_eligible", [
            reason("NO_PRICE_DROP", "No price drop", `The current price (${usd(input.currentPrice)}) is not lower than the price paid (${usd(input.paidPrice)}).`),
        ]);
    }
    if (input.today > day30) {
        return finish("not_eligible", [
            reason("WINDOW_EXPIRED", "Outside the 30-day window", `The purchase was made on ${input.purchaseDate}; the 30-day price-match window closed on ${day30}.`),
        ]);
    }
    if (promoEndsAt !== undefined && input.today > promoEndsAt) {
        return finish("not_eligible", [
            reason("PROMO_ENDED", "Promotion ended", `The promotion ended on ${promoEndsAt}; Costco may deny requests submitted after the promotion ends.`),
        ]);
    }
    if (input.promoApplied) {
        return finish("not_eligible", [
            reason("PROMO_ALREADY_APPLIED", "Promotional price already applied", "A promotional price was already deducted from this order — a common reason Costco denies price-match requests."),
        ]);
    }
    if (input.promoAmbiguous) {
        return finish("needs_a_look", [
            reason("PROMO_DISCOUNT_AMBIGUOUS", "Needs a look: order discount may already include this item", "This order had an order-level discount that cannot be attributed to a single line item; confirm whether the promotional price was already applied before filing."),
        ]);
    }
    if (confidence < CONFIDENCE_THRESHOLD) {
        return finish("needs_a_look", [
            reason("LOW_CONFIDENCE", "Needs a look: low price confidence", `The current price was extracted with ${Math.round(confidence * 100)}% confidence, below the 80% threshold; verify the price before filing.`),
        ]);
    }
    const reasons = [
        reason("PRICE_DROP_WITHIN_WINDOW", "Price dropped within 30 days", `Paid ${usd(input.paidPrice)}; current price is ${usd(input.currentPrice)} — a ${usd(delta)} drop within 30 days of the ${input.purchaseDate} purchase.`),
    ];
    if (promoEndsAt !== undefined) {
        reasons.push(reason("DATED_PROMO_DEADLINE", "Dated promotion active", `The promotion ends on ${promoEndsAt}; submit by ${deadline}, the earlier of the promotion end and the 30-day window close on ${day30}.`));
    }
    let eligibleQty = input.quantity;
    if (input.promoLimitQty !== undefined &&
        input.quantity > input.promoLimitQty) {
        eligibleQty = input.promoLimitQty;
        reasons.push(reason("PROMO_LIMIT_QTY", "Promotional item limit", `Quantity ${input.quantity} exceeds the promotional limit of ${input.promoLimitQty}; eligible up to ${input.promoLimitQty} unit(s).`));
    }
    if (input.isTire) {
        reasons.push(reason("TIRES_INCLUDED", "Tires and wheels bought online are included", "Tire and wheel purchases qualify for a price match if all other conditions are met; online purchases use the same request form."));
    }
    return finish("eligible", reasons, money(delta * eligibleQty));
}
