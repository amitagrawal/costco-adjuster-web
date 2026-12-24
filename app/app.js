import { evaluateCase, POLICY_VERSION, POLICY_PUBLISHED_AT } from '../rules/rules.js';
import { buildRequestText } from '../rules/request.js';

/* ---------- helpers ---------- */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const round2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const money = n => '$' + Number(n || 0).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const todayStart = () => startOfDay(new Date());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const iso = d => d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
const parseISO = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||'')); return m ? new Date(+m[1], +m[2]-1, +m[3]) : null; };
const fmtLong = d => d ? d.toLocaleDateString('en-US', {month:'long', day:'numeric', year:'numeric'}) : '';
const fmtShort = d => d ? d.toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'}) : '';
const fmtShortNoYear = d => d ? d.toLocaleDateString('en-US', {month:'short', day:'numeric'}) : '';
const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const ICONS = {
  vacuum: '<svg class="ic" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h9"/><path d="M8 20v-6a4 4 0 0 1 4-4h1"/><path d="M13 10V6a2 2 0 0 1 2-2h3"/><circle cx="18" cy="6" r="1.4"/><path d="M6 20v-3"/></svg>',
  pot: '<svg class="ic" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h16v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V9Z"/><path d="M2 9h20"/><path d="M8 6c0-1.2 1-1.5 1-2.5"/><path d="M12 6c0-1.2 1-1.5 1-2.5"/><path d="M16 6c0-1.2 1-1.5 1-2.5"/></svg>',
  coffee: '<svg class="ic" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h12v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V8Z"/><path d="M17 9h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 4c0 1 1 1 1 2"/><path d="M12 4c0 1 1 1 1 2"/></svg>',
  earbuds: '<svg class="ic" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 9a3 3 0 0 1 3 3v3a3 3 0 1 1-6 0v-3a3 3 0 0 1 3-3Z"/><path d="M17 9a3 3 0 0 1 3 3v3a3 3 0 1 1-6 0v-3a3 3 0 0 1 3-3Z"/><path d="M7 9V7a2 2 0 0 1 2-2"/><path d="M17 9V7a2 2 0 0 0-2-2"/></svg>',
  blender: '<svg class="ic" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10l-1.5 9h-7L7 4Z"/><path d="M9 13v3h6v-3"/><path d="M8 16h8v4H8z"/><path d="M10 8h4"/></svg>',
  check: '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
  checkBig: '<svg class="ic" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
  warn: '<svg class="ic" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 3 20h18L12 4Z"/><path d="M12 10v4"/><path d="M12 17h.01"/></svg>',
  clock: '<svg class="ic" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  lock: '<svg class="ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  x: '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  chev: '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  arrow: '<svg class="ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>',
  browser: '<svg class="ic" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/></svg>',
  info: '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/></svg>',
  shield: '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>',
  copy: '<svg class="ic" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
  trash: '<svg class="ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M6 7l1 13h10l1-13"/></svg>',
  sun: '<svg class="ic" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  minus: '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>'
};

/* ---------- toast ---------- */
let toastTimer = null;
function toast(msg, rootSel){
  const root = $(rootSel || '#toast-root');
  if (!root) return;
  root.innerHTML = '<div class="toast" role="status">' + esc(msg) + '</div>';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { root.innerHTML = ''; }, 3200);
}
function clearToast(){
  clearTimeout(toastTimer);
  $$('.toast').forEach(t => t.remove());
}

/* ---------- copy ---------- */
function copyText(text, btn, doneLabel){
  const done = () => {
    if (!btn) return;
    const old = btn.dataset.label || btn.textContent;
    btn.dataset.label = old;
    btn.textContent = doneLabel || 'Copied';
    setTimeout(() => { btn.textContent = old; }, 1600);
  };
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly',''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch(e) {}
    document.body.removeChild(ta);
    done();
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(fallback);
  } else fallback();
}

/* =========================================================
   APP (simulated, sample data)
   ========================================================= */
const SAMPLE_ITEMS = [
  { id:'dyson', name:'Dyson V15 Detect Absolute Cordless Vacuum', itemNumber:'4000157', orderNumber:'14827365022', purchaseDate:'2026-12-14', pricePaid:749.99, currentPrice:649.99, qty:1, promoEnd:'2026-12-25', status:'eligible', daysLeft:2, icon:'vacuum', thumb:'blue', note:'Promo ends Dec 25', noteClass:'red', noteIcon:'clock', promoApplied:false, where:'costco.com', category:'general', promoLimit:null },
  { id:'lecreuset', name:'Le Creuset 5.5 qt. Round Dutch Oven', itemNumber:'1723458', orderNumber:'14827365019', purchaseDate:'2026-12-03', pricePaid:419.95, currentPrice:379.95, qty:1, promoEnd:null, status:'look', daysLeft:10, icon:'pot', thumb:'red', note:'Low confidence — confirm the price', noteClass:'sun', noteIcon:'warn', promoApplied:false, where:'costco.com', category:'general', promoLimit:null },
  { id:'coffee', name:'Kirkland Signature Organic Coffee, Whole Bean, 2 lb, 2-Pack', itemNumber:'1298255', orderNumber:'14827365008', purchaseDate:'2026-12-05', pricePaid:34.99, currentPrice:29.99, qty:1, promoEnd:null, status:'eligible', daysLeft:18, icon:'coffee', thumb:'green', note:null, noteClass:'', noteIcon:'', promoApplied:false, where:'costco.com', category:'general', promoLimit:null },
  { id:'airpods', name:'Apple AirPods Pro 2', itemNumber:'1645201', orderNumber:'14827364991', purchaseDate:'2026-12-18', pricePaid:249.00, currentPrice:219.00, qty:1, promoEnd:null, status:'filed', daysLeft:0, icon:'earbuds', thumb:'sunk', note:'Submitted Dec 20', noteClass:'blue', noteIcon:'check', filedStage:'Submitted Dec 20, 2026 · credit expected by Dec 31, 2026', promoApplied:false, where:'costco.com', category:'general', promoLimit:null },
  { id:'ninja', name:'Ninja CREAMi Deluxe 11-in-1', itemNumber:'1589320', orderNumber:'14827364977', purchaseDate:'2026-12-12', pricePaid:199.99, currentPrice:179.99, qty:1, promoEnd:null, status:'filed', daysLeft:0, icon:'blender', thumb:'sunk', note:'Approved Dec 21', noteClass:'blue', noteIcon:'check', filedStage:'Approved Dec 21, 2026 · credit expected by Dec 30, 2026', promoApplied:false, where:'costco.com', category:'general', promoLimit:null }
];
const NOT_ELIGIBLE = [
  { name:'Torriden DIVE-IN Low-Molecular Hyaluronic Acid Serum Set', reason:'No price drop' },
  { name:'Kirkland Signature Bath Tissue, 30 Rolls', reason:'No price drop' },
  { name:'Duracell Optimum AA Batteries, 24-Pack', reason:'No price drop' },
  { name:'Bose SoundLink Flex Bluetooth Speaker', reason:'Promo already applied' },
  { name:'Vitamix Explorian Blender', reason:'Outside 30-day window' },
  { name:'Samsung 65" Class OLED TV', reason:'Outside 30-day window' },
  { name:'1 oz Gold Bar (PAMP Suisse)', reason:'Precious metals' },
  { name:'Michelin Defender Tires, Set of 4', reason:'No price drop' },
  { name:'Gorilla Ladders 22 ft. Reach Step Ladder', reason:'No price drop' },
  { name:'Suncast 8 ft. x 10 ft. Resin Shed', reason:'Special Order Kiosk' },
  { name:'Sealy Posturepedic Mattress, Queen', reason:'No price drop' }
];

const app = {
  screen: 'onboarding',
  filter: 'all',
  checking: false,
  checkDone: false,
  items: SAMPLE_ITEMS.map(x => Object.assign({}, x)),
  drawer: null,
  review: null,
  confirm: null,
  checkTimer: null,
  checkStart: 0,
  checkStep: -1,
  heroAnimated: false
};

function itemAdj(it){ return round2(Math.max(0, it.pricePaid - it.currentPrice) * it.qty); }
function openItems(){ return app.items.filter(i => i.status === 'eligible' || i.status === 'look'); }
function owedTotal(){ return round2(openItems().reduce((s, i) => s + itemAdj(i), 0)); }
function expiringCount(){ return app.items.filter(i => i.status === 'eligible' && i.daysLeft <= 7).length; }
function nextToReview(){ const list = app.items.filter(i => i.status === 'eligible').sort((a,b) => a.daysLeft - b.daysLeft); return list[0] || app.items.find(i => i.status === 'look') || null; }
function counts(){
  return {
    all: app.items.length,
    eligible: app.items.filter(i => i.status === 'eligible').length,
    look: app.items.filter(i => i.status === 'look').length,
    filed: app.items.filter(i => i.status === 'filed').length
  };
}

function wheelHTML(it, opts){
  const o = opts || {};
  const r = 24, c = 2 * Math.PI * r;
  let frac = 0, color = 'var(--green)', num = '', cap = '', capClass = 'green';
  if (it.status === 'eligible') {
    frac = Math.max(0.06, Math.min(1, it.daysLeft / 30));
    color = it.daysLeft <= 7 ? 'var(--red)' : 'var(--green)';
    num = it.daysLeft + 'd'; cap = 'Eligible'; capClass = 'green';
  } else if (it.status === 'look') {
    frac = Math.max(0.06, Math.min(1, it.daysLeft / 30));
    color = 'var(--sun)'; num = it.daysLeft + 'd'; cap = 'Needs a look'; capClass = 'sun';
  } else {
    frac = 1; color = 'var(--blue)'; num = ICONS.check; cap = 'Filed'; capClass = 'blue';
  }
  const off = c * (1 - frac);
  return '<div class="wheel-wrap" data-wheel="' + it.id + '">' +
    '<div class="wheel" role="img" aria-label="' + esc(cap + (it.status === 'filed' ? '' : ', ' + it.daysLeft + ' days left')) + '">' +
      '<svg viewBox="0 0 58 58" aria-hidden="true"><circle class="track" cx="29" cy="29" r="' + r + '"></circle>' +
      '<circle class="arc" cx="29" cy="29" r="' + r + '" stroke="' + color + '" stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + (o.initial ? c.toFixed(2) : off.toFixed(2)) + '" data-off="' + off.toFixed(2) + '" data-c="' + c.toFixed(2) + '"></circle></svg>' +
      '<span class="wheel-num">' + num + '</span>' +
    '</div>' +
    '<span class="wheel-cap ' + capClass + '">' + cap + '</span>' +
  '</div>';
}

function cardHTML(it, idx){
  const adj = itemAdj(it);
  const deltaClass = it.status === 'eligible' ? 'green' : it.status === 'look' ? 'sun' : 'blue';
  const note = it.note ? '<div class="card-note ' + it.noteClass + '">' + (ICONS[it.noteIcon] || '') + esc(it.note) + '</div>' : '';
  return '<button type="button" class="card-item" data-open-case="' + it.id + '" style="--i:' + idx + '" aria-label="Open case: ' + esc(it.name) + '">' +
    '<span class="thumb ' + it.thumb + '">' + ICONS[it.icon] + '</span>' +
    '<span class="card-body">' +
      '<span class="card-name" style="display:block">' + esc(it.name) + '</span>' +
      '<span class="card-meta" style="display:block">Item ' + esc(it.itemNumber) + ' · Purchased ' + fmtShort(parseISO(it.purchaseDate)) + '</span>' +
      '<span class="card-prices">Paid ' + money(it.pricePaid) + ' <span aria-hidden="true">→</span> <b>Now ' + money(it.currentPrice) + '</b> <span class="delta ' + deltaClass + '">−' + money(adj) + '</span></span>' +
      note +
    '</span>' +
    wheelHTML(it) +
  '</button>';
}

function livePanelHTML(mode, empty){
  if (mode === 'running') {
    return '<div class="live-panel running" id="live-panel" aria-live="polite">' +
      '<div class="live-top"><span class="live-dot" aria-hidden="true"></span><div><div class="live-title">Running browser in the background…</div><div class="live-sub" id="live-sub">checking 1 of 6 · Dyson V15 Detect</div></div><span class="live-pct" id="live-pct">0%</span></div>' +
      '<div class="live-bar"><i id="live-bar-fill"></i></div>' +
      '<div class="live-log" id="live-log"></div>' +
    '</div>';
  }
  const done = mode === 'done';
  const sub = empty
    ? (done ? 'Last checked just now · 11 items watched' : 'Last checked today, 1:00 PM · 11 items watched')
    : ((done ? 'Last checked just now' : 'Last checked today, 8:15 AM') + ' · 6 items watched');
  const checks = empty
    ? '<div class="live-check">' + ICONS.check + ' Browser ready</div><div class="live-check">' + ICONS.check + ' Checked 11 items</div><div class="live-check">' + ICONS.check + ' Nothing to claim right now</div>'
    : '<div class="live-check">' + ICONS.check + ' Browser ready</div><div class="live-check">' + ICONS.check + ' Checked 6 items</div><div class="live-check">' + ICONS.check + ' ' + counts().eligible + ' eligible · ' + counts().look + ' needs a look · ' + counts().filed + ' filed</div>';
  return '<div class="live-panel' + (done ? ' done' : '') + '" id="live-panel">' +
    '<div class="live-top"><span class="live-dot" aria-hidden="true"></span><div><div class="live-title">Background browser ready</div><div class="live-sub">' + sub + '</div></div>' +
      '<button type="button" class="btn btn-blue btn-sm live-run" data-action="run-check">' + ICONS.browser + ' Run check</button></div>' +
    '<div class="live-checks">' + checks + '</div>' +
  '</div>';
}

function onboardingHTML(){
  return '<section class="onboard">' +
    '<div class="mark mark-lg" aria-hidden="true">A</div>' +
    '<p class="eyebrow" style="margin-top:16px">COSTCO PRICE ADJUSTMENTS, HANDLED</p>' +
    '<h1>See how it works — with sample data.</h1>' +
    '<p class="lede">This in-browser preview runs on sample orders. Nothing connects to Costco, and nothing is sent.</p>' +
    '<div class="steps-card">' +
      '<div class="step-row"><span class="step-num red">1</span><div><h3>Preview the dashboard.</h3><p>See what’s owed, what expires soon, and what’s already filed.</p></div></div>' +
      '<div class="step-row"><span class="step-num blue">2</span><div><h3>Watch a simulated check.</h3><p>The live panel shows the background browser checking each item, one by one.</p></div></div>' +
      '<div class="step-row"><span class="step-num sun">3</span><div><h3>Review a request.</h3><p>Every number comes from a saved snapshot. You approve each request.</p></div></div>' +
    '</div>' +
    '<p class="lock-line">' + ICONS.shield + ' We never see or store your password.</p>' +
    '<button type="button" class="btn btn-red btn-lg btn-block" data-action="start-preview">Preview with sample data ' + ICONS.arrow + '</button>' +
    '<div class="onboard-alt"><a class="link" href="#checker">Check your own order</a><span aria-hidden="true">·</span><a class="link" href="#real">Run it for real on this Mac</a></div>' +
  '</section>';
}

function dashboardHTML(){
  const owed = owedTotal();
  const open = openItems();
  const exp = expiringCount();
  const next = nextToReview();
  const c = counts();
  const filter = app.filter;
  let list = app.items;
  if (filter === 'eligible') list = app.items.filter(i => i.status === 'eligible');
  else if (filter === 'look') list = app.items.filter(i => i.status === 'look');
  else if (filter === 'filed') list = app.items.filter(i => i.status === 'filed');
  const tabs = [['all','All',c.all],['eligible','Eligible',c.eligible],['look','Needs a look',c.look],['filed','Filed',c.filed]];
  const tabsHTML = tabs.map(([k, label, n]) =>
    '<button type="button" class="tab" role="tab" aria-selected="' + (filter === k ? 'true' : 'false') + '" data-filter="' + k + '">' + label + ' <span class="count">' + n + '</span></button>'
  ).join('');
  const lookNote = filter === 'look' ? '<div class="look-note">' + ICONS.warn + '<span><b>1 item needs a look.</b> The price page showed a sale price we couldn’t confirm. Open the case, check the product page, then decide whether to file.</span></div>' : '';
  const cards = list.length ? list.map(cardHTML).join('') : '<div class="empty-list">Nothing in this tab.</div>';
  const neRows = NOT_ELIGIBLE.map(n => '<div class="ne-row"><span class="ne-name">' + esc(n.name) + '</span><span class="ne-reason">' + esc(n.reason) + '</span></div>').join('');
  return '<section class="dash">' +
    '<div class="dash-hero">' +
      '<div><p class="eyebrow red"><span class="live-dot" style="background:var(--red);margin-top:0"></span> FOUND MONEY · DEC 23</p>' +
        '<p class="hero-title">You’re owed</p>' +
        '<div class="hero-num" id="hero-num">' + money(owed) + '</div>' +
        '<p class="hero-sub">' + open.length + ' adjustment' + (open.length === 1 ? '' : 's') + ' · ' + (exp ? '<strong>' + exp + ' expires this week</strong>' : 'none expire this week') + '</p></div>' +
      '<div class="hero-cta"><button type="button" class="btn btn-red btn-lg" data-action="review-next">Review &amp; file ' + ICONS.arrow + '</button>' + (next ? '<p class="hero-next">Next: ' + esc(next.name.split(' ').slice(0,3).join(' ')) + '</p>' : '') + '</div>' +
    '</div>' +
    livePanelHTML(app.checking ? 'running' : app.checkDone ? 'done' : 'ready') +
    '<div class="tabs" role="tablist" aria-label="Filter cases">' + tabsHTML + '</div>' +
    lookNote +
    '<div class="cards" id="cards">' + cards + '</div>' +
    '<details class="not-eligible"><summary>' + ICONS.info + ' Not eligible (' + NOT_ELIGIBLE.length + ') <span class="muted">Grouped separately — nothing to file</span><span class="chev">' + ICONS.chev + '</span></summary>' + neRows + '</details>' +
  '</section>';
}

function emptyHTML(){
  return '<section class="dash">' +
    livePanelHTML(app.checking ? 'running' : app.checkDone ? 'done' : 'ready', true) +
    '<div class="empty-card">' +
      '<div class="empty-art">' + ICONS.sun + '</div>' +
      '<h2>Nothing to claim right now — we’ll keep watching until Jan 17.</h2>' +
      '<p>We checked 11 items from your last 30 days this morning. No new price drops since the last check.</p>' +
      '<button type="button" class="btn btn-red" data-action="run-check">Run check</button>' +
      '<p class="last-checked">Last checked today, 1:00 PM</p>' +
    '</div>' +
    '<details class="not-eligible"><summary>' + ICONS.info + ' Not eligible (' + NOT_ELIGIBLE.length + ') <span class="muted">Grouped separately — nothing to file</span><span class="chev">' + ICONS.chev + '</span></summary>' + NOT_ELIGIBLE.map(n => '<div class="ne-row"><span class="ne-name">' + esc(n.name) + '</span><span class="ne-reason">' + esc(n.reason) + '</span></div>').join('') + '</details>' +
  '</section>';
}

function renderApp(){
  const main = $('#app-main');
  if (!main) return;
  if (app.screen === 'onboarding') { main.innerHTML = onboardingHTML(); return; }
  if (app.screen === 'empty') { main.innerHTML = emptyHTML(); return; }
  main.innerHTML = dashboardHTML();
  if (app.screen === 'dashboard' && !app.checking) {
    if (!app.heroAnimated) { app.heroAnimated = true; animateHero(); }
    else { const el = $('#hero-num'); if (el) el.textContent = money(owedTotal()); }
  }
}

let heroRaf = null;
function animateHero(){
  const el = $('#hero-num');
  if (!el) return;
  const target = owedTotal();
  if (reducedMotion()) { el.textContent = money(target); return; }
  const t0 = performance.now(), dur = 900;
  cancelAnimationFrame(heroRaf);
  function tick(now){
    const p = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = money(target * e);
    if (p < 1) heroRaf = requestAnimationFrame(tick);
    else el.textContent = money(target);
  }
  heroRaf = requestAnimationFrame(tick);
}

function renderDrawer(){
  const root = $('#drawer-root');
  if (!root) return;
  if (!app.drawer) { root.innerHTML = ''; return; }
  const it = app.items.find(x => x.id === app.drawer);
  if (!it) { app.drawer = null; root.innerHTML = ''; return; }
  const adj = itemAdj(it);
  let statusClass = 'eligible', statusTitle = 'Eligible · ' + money(adj) + ' back', statusSub = it.promoEnd ? 'Promo ends ' + fmtShortNoYear(parseISO(it.promoEnd)) : 'Within the 30-day window';
  if (it.status === 'look') { statusClass = 'look'; statusTitle = 'Needs a look · ' + money(adj) + ' if confirmed'; statusSub = 'Low confidence — confirm the price'; }
  if (it.status === 'filed') { statusClass = 'filed'; statusTitle = 'Filed · ' + money(adj) + ' requested'; statusSub = it.filedStage || 'Submitted'; }
  const tl = [];
  tl.push({ cls: 'done', title: 'Purchased', sub: fmtShort(parseISO(it.purchaseDate)) });
  tl.push({ cls: 'done', title: 'Price dropped', sub: 'Dec 23, 2026' });
  if (it.status === 'eligible') tl.push({ cls: 'done', title: 'Eligible', sub: 'Dec 23, 2026' });
  if (it.status === 'look') tl.push({ cls: 'look', title: 'Needs a look', sub: 'Dec 23, 2026' });
  if (it.status === 'filed') tl.push({ cls: 'filed', title: 'Submitted', sub: it.filedStage || 'Submitted' });
  if (it.status !== 'filed') tl.push({ cls: '', title: 'Submitted', sub: 'After you review' });
  tl.push({ cls: '', title: 'Credit expected by', sub: '7–10 business days after submission' });
  const timeline = tl.map(r => '<div class="tl-row ' + r.cls + '"><span class="tl-dot">' + (r.cls ? ICONS.check : '') + '</span><div><div class="tl-title">' + esc(r.title) + '</div><div class="tl-sub">' + esc(r.sub) + '</div></div></div>').join('');
  const evidence = it.status === 'look'
    ? '<div class="evidence"><div class="evidence-head">' + ICONS.lock + ' costco.com/p/' + esc(it.itemNumber) + '<span class="time">Today, 8:15 AM ET</span></div><div class="evidence-body"><div class="evidence-price">' + money(it.currentPrice) + '<small>was ' + money(it.pricePaid) + '</small></div><p class="evidence-note">The price page showed a sale price we couldn’t confirm. Check the product page before filing — low confidence never goes straight to a request.</p></div><div class="evidence-foot">Snapshot saved as evidence. Confirm the price on costco.com before you file.</div></div>'
    : '<div class="evidence"><div class="evidence-head">' + ICONS.lock + ' costco.com/p/' + esc(it.itemNumber) + '<span class="time">Today, 8:15 AM ET</span></div><div class="evidence-body"><div class="evidence-price">' + money(it.currentPrice) + '<small>was ' + money(it.pricePaid) + '</small></div><p class="evidence-note">' + (it.promoEnd ? 'Promo price valid through ' + fmtLong(parseISO(it.promoEnd)) + '.' : 'Regular price, no dated promotion.') + '</p></div><div class="evidence-foot">Snapshot saved as evidence. Every number in the request comes from this page.</div></div>';
  const cites = it.status === 'look'
    ? '<div class="cite-row look">' + ICONS.warn + '<span>Low confidence on the current price — confirm on the product page before filing.</span></div><div class="cite-row look">' + ICONS.warn + '<span>Price reduced within 30 days of purchase — day 21 of 30.</span></div>'
    : '<div class="cite-row">' + ICONS.check + '<span>Price reduced within 30 days of purchase — day 10 of 30.</span></div><div class="cite-row">' + ICONS.check + '<span>Dated promotion: submit while active — promo ends ' + (it.promoEnd ? fmtShort(parseISO(it.promoEnd)) : '—') + '.</span></div><div class="cite-row">' + ICONS.check + '<span>Promotional price not already applied to this order.</span></div>';
  const foot = it.status === 'filed'
    ? '<button type="button" class="btn btn-ghost" data-action="close-drawer" style="flex:1">Close</button>'
    : '<button type="button" class="btn btn-red" data-action="drawer-review" data-id="' + it.id + '">' + (it.status === 'look' ? 'Review &amp; file anyway' : 'Review &amp; file') + ' ' + ICONS.arrow + '</button><button type="button" class="btn btn-ghost" data-action="close-drawer">Close</button>';
  root.innerHTML = '<div class="scrim" data-action="close-drawer"></div>' +
    '<aside class="drawer" role="dialog" aria-modal="true" aria-label="Case: ' + esc(it.name) + '">' +
      '<div class="drawer-head"><span class="thumb ' + it.thumb + '">' + ICONS[it.icon] + '</span><div style="min-width:0"><div class="drawer-eyebrow">CASE · ITEM ' + esc(it.itemNumber) + ' · ORDER ' + esc(it.orderNumber) + '</div><h2 class="drawer-title">' + esc(it.name) + '</h2></div><button type="button" class="icon-btn" data-action="close-drawer" aria-label="Close case">' + ICONS.x + '</button></div>' +
      '<div class="drawer-body">' +
        '<div class="status-card ' + statusClass + '"><div class="status-top">' + wheelHTML(it) + '<div><div class="status-title">' + esc(statusTitle) + '</div><div class="status-sub">' + esc(statusSub) + '</div></div></div>' +
          '<div class="status-prices">Paid ' + money(it.pricePaid) + ' <span aria-hidden="true">→</span> Now <b>' + money(it.currentPrice) + '</b><span class="delta ' + (it.status === 'eligible' ? 'green' : it.status === 'look' ? 'sun' : 'blue') + '">−' + money(adj) + '</span></div></div>' +
        '<div class="drawer-sec"><h4>Timeline</h4><div class="timeline">' + timeline + '</div></div>' +
        '<div class="drawer-sec"><h4>Evidence snapshot</h4>' + evidence + '</div>' +
        '<div class="drawer-sec"><h4>Why ' + (it.status === 'look' ? 'it needs a look' : it.status === 'filed' ? 'it was filed' : 'it’s eligible') + '</h4><div class="cite-list">' + cites + '</div><p class="cite-src">Rules: Costco Customer Service CU1491, v35.0 (published Dec 21, 2026).</p></div>' +
      '</div>' +
      '<div class="drawer-foot">' + foot + '</div>' +
    '</aside>';
}

function reviewNote(it){
  const d = parseISO(it.purchaseDate);
  const promo = it.promoEnd ? ', and the promotional price ends ' + fmtLong(parseISO(it.promoEnd)) : '';
  return 'Hi Costco — I purchased this item on ' + fmtLong(d) + ' for ' + money(it.pricePaid) + ' (order ' + it.orderNumber + '). It’s now listed at ' + money(it.currentPrice) + promo + '. Could you please process a price adjustment of ' + money(itemAdj(it)) + '? Thank you.';
}

function renderModal(){
  const root = $('#modal-root');
  if (!root) return;
  if (app.confirm) {
    const it = app.items.find(x => x.id === app.confirm.id);
    const adj = itemAdj(it);
    root.innerHTML = '<div class="modal-scrim" data-action="close-confirm"><div class="modal" role="dialog" aria-modal="true" aria-label="Request submitted" style="width:min(520px,100%)"><div class="confirm">' +
      '<div class="check-pop">' + ICONS.checkBig + '</div>' +
      '<p class="eyebrow green" style="justify-content:center">REQUEST SUBMITTED</p>' +
      '<h2 style="margin-top:8px">Request submitted.</h2>' +
      '<p>We’ll watch for the credit. It typically posts in 7–10 business days to the original payment.</p>' +
      '<div class="confirm-card"><div class="cc-row"><span>Item</span><b>' + esc(it.name) + '</b></div><div class="cc-row"><span>Order</span><b>' + esc(it.orderNumber) + '</b></div><div class="cc-row"><span>Adjustment</span><b>' + money(adj) + '</b></div><div class="cc-row"><span>Reference</span><b>' + esc(app.confirm.ref) + '</b></div></div>' +
      '<p class="confirm-sim">Simulated in this web preview — nothing was sent to Costco.</p>' +
      '<button type="button" class="btn btn-red btn-lg" data-action="confirm-done">Done</button>' +
    '</div></div></div>';
    return;
  }
  if (!app.review) { root.innerHTML = ''; return; }
  const it = app.items.find(x => x.id === app.review);
  if (!it) { app.review = null; root.innerHTML = ''; return; }
  const adj = itemAdj(it);
  root.innerHTML = '<div class="modal-scrim" data-action="close-review"><div class="modal" role="dialog" aria-modal="true" aria-label="Review and file">' +
    '<div class="modal-head"><div><p class="eyebrow">REVIEW &amp; SUBMIT</p><h2>Review &amp; file</h2><p>This is exactly what we’ll send to Costco. Edit any field before you commit.</p></div><button type="button" class="icon-btn" data-action="close-review" aria-label="Close review">' + ICONS.x + '</button></div>' +
    '<div class="modal-body">' +
      '<div class="review-item"><span class="thumb ' + it.thumb + '">' + ICONS[it.icon] + '</span><div><div class="ri-name">' + esc(it.name) + '</div><div class="ri-meta">Item ' + esc(it.itemNumber) + ' · Order ' + esc(it.orderNumber) + '</div></div><span class="delta ' + (it.status === 'look' ? 'sun' : 'green') + '">−' + money(adj) + '</span></div>' +
      '<div class="field-grid">' +
        '<div class="field"><label for="r-order">Order number</label><input id="r-order" type="text" value="' + esc(it.orderNumber) + '"></div>' +
        '<div class="field"><label for="r-item">Item number</label><input id="r-item" type="text" value="' + esc(it.itemNumber) + '"></div>' +
        '<div class="field full"><label for="r-name">Item name</label><input id="r-name" type="text" value="' + esc(it.name) + '"></div>' +
        '<div class="field"><label for="r-date">Purchase date</label><input id="r-date" type="date" value="' + esc(it.purchaseDate) + '"></div>' +
        '<div class="field"><label for="r-qty">Quantity</label><input id="r-qty" type="number" min="1" step="1" value="' + esc(it.qty) + '"></div>' +
        '<div class="field"><label for="r-paid">Price paid</label><input id="r-paid" type="number" min="0" step="0.01" value="' + Number(it.pricePaid).toFixed(2) + '"></div>' +
        '<div class="field"><label for="r-now">Current price</label><input id="r-now" type="number" min="0" step="0.01" value="' + Number(it.currentPrice).toFixed(2) + '"></div>' +
      '</div>' +
      '<div class="adjust-bar"><div><div class="ab-label">Adjustment requested</div><div class="ab-val" id="r-adj">' + money(adj) + '</div></div><div class="ab-note">credited to the original payment</div></div>' +
      '<div class="field"><label for="r-note">Note to Costco</label><textarea id="r-note" rows="4">' + esc(reviewNote(it)) + '</textarea></div>' +
    '</div>' +
    '<div class="modal-foot"><p class="foot-note"><b>One approval.</b> Nothing is sent until you press Submit request.</p><button type="button" class="btn btn-ghost" data-action="close-review">Cancel</button><button type="button" class="btn btn-red" data-action="submit-review">Submit request ' + ICONS.arrow + '</button></div>' +
  '</div></div>';
  const paid = $('#r-paid'), now = $('#r-now'), qty = $('#r-qty'), adjEl = $('#r-adj');
  function recalc(){
    const p = parseFloat(paid.value) || 0, n = parseFloat(now.value) || 0, q = Math.max(1, parseInt(qty.value, 10) || 1);
    adjEl.textContent = money(round2(Math.max(0, p - n) * q));
  }
  [paid, now, qty].forEach(el => el && el.addEventListener('input', recalc));
}

function submitReview(){
  const it = app.items.find(x => x.id === app.review);
  if (!it) return;
  const paid = parseFloat(($('#r-paid') || {}).value);
  const now = parseFloat(($('#r-now') || {}).value);
  const qty = Math.max(1, parseInt(($('#r-qty') || {}).value, 10) || it.qty);
  if (isFinite(paid)) it.pricePaid = round2(paid);
  if (isFinite(now)) it.currentPrice = round2(now);
  it.qty = qty;
  it.orderNumber = (($('#r-order') || {}).value || it.orderNumber).trim();
  it.itemNumber = (($('#r-item') || {}).value || it.itemNumber).trim();
  it.name = (($('#r-name') || {}).value || it.name).trim();
  it.status = 'filed';
  it.filedStage = 'Submitted just now · credit expected in 7–10 business days';
  it.note = 'Submitted just now';
  it.noteClass = 'blue';
  it.noteIcon = 'check';
  it.thumb = 'sunk';
  app.review = null;
  app.confirm = { id: it.id, ref: 'CA-' + Math.random().toString(36).slice(2, 7).toUpperCase() };
  renderModal();
}

function closeModal(){
  app.review = null;
  app.confirm = null;
  renderModal();
}

/* ---------- simulated check run ---------- */
const CHECK_STEPS = [
  'Dyson V15 Detect Absolute Cordless Vacuum',
  'Le Creuset 5.5 qt. Round Dutch Oven',
  'Kirkland Signature Organic Coffee, Whole Bean, 2 lb, 2-Pack',
  'Apple AirPods Pro 2',
  'Ninja CREAMi Deluxe 11-in-1',
  'Price history for 6 items'
];
function stopCheck(){
  if (app.checkTimer) { clearInterval(app.checkTimer); app.checkTimer = null; }
  app.checking = false;
}
function startCheck(){
  if (app.checking) return;
  if (app.screen === 'onboarding') app.screen = 'dashboard';
  app.checking = true;
  app.checkDone = false;
  app.checkStep = -1;
  renderApp();
  const panel = $('#live-panel');
  if (!panel) { app.checking = false; return; }
  const log = $('#live-log'), bar = $('#live-bar-fill'), pct = $('#live-pct'), sub = $('#live-sub');
  const logs = [];
  function addLog(text, done){
    logs.push({ text, done: !!done });
    if (logs.length > 6) logs.shift();
    log.innerHTML = logs.map(l => '<div class="log-line' + (l.done ? ' done' : '') + '">' + (l.done ? ICONS.check : ICONS.arrow) + '<span>' + esc(l.text) + '</span></div>').join('');
  }
  addLog('Running browser in the background — checking 6 items…');
  addLog('Browser ready', true);
  const wheels = $$('.wheel-wrap', $('#cards') || document);
  wheels.forEach(w => {
    const arc = $('.arc', w), num = $('.wheel-num', w), cap = $('.wheel-cap', w);
    if (arc) { arc.setAttribute('stroke', 'var(--sun)'); }
    if (num) num.innerHTML = '';
    if (cap) { cap.textContent = 'Checking'; cap.className = 'wheel-cap sun'; }
  });
  const dur = 6000, t0 = performance.now();
  app.checkStart = t0;
  app.checkTimer = setInterval(() => {
    const p = Math.min(1, (performance.now() - t0) / dur);
    if (bar) bar.style.transform = 'scaleX(' + p.toFixed(3) + ')';
    if (pct) pct.textContent = Math.round(p * 100) + '%';
    const step = Math.min(CHECK_STEPS.length - 1, Math.floor(p * CHECK_STEPS.length));
    if (step !== app.checkStep) {
      app.checkStep = step;
      const label = CHECK_STEPS[step];
      addLog('Checking ' + label + ' (' + (step + 1) + ' of ' + CHECK_STEPS.length + ')');
      if (sub) sub.textContent = 'checking ' + (step + 1) + ' of ' + CHECK_STEPS.length + ' · ' + label.replace('Price history for 6 items', 'price history');
      wheels.forEach((w, i) => {
        const arc = $('.arc', w), num = $('.wheel-num', w), cap = $('.wheel-cap', w);
        if (i < step) {
          if (arc) { arc.setAttribute('stroke', 'var(--green)'); arc.style.strokeDashoffset = '0'; }
          if (num) num.innerHTML = ICONS.check;
          if (cap) { cap.textContent = 'Checked'; cap.className = 'wheel-cap green'; }
        } else if (i === step) {
          if (arc) { arc.setAttribute('stroke', 'var(--sun)'); arc.style.strokeDashoffset = (parseFloat(arc.dataset.c) * 0.55).toFixed(2); }
        }
      });
    }
    if (p >= 1) {
      clearInterval(app.checkTimer); app.checkTimer = null;
      app.checking = false;
      app.checkDone = true;
      addLog('Done — ' + counts().eligible + ' eligible · ' + counts().look + ' needs a look · ' + counts().filed + ' filed', true);
      setTimeout(() => {
        if (app.checking) return;
        renderApp();
        toast('Check complete — ' + counts().eligible + ' eligible, ' + counts().look + ' needs a look.');
      }, 420);
    }
  }, 100);
}

/* ---------- app events ---------- */
function initApp(){
  const view = $('#view-app');
  view.addEventListener('click', e => {
    const t = e.target.closest('[data-action],[data-open-case],[data-filter]');
    if (!t) return;
    if (t.dataset.filter) {
      app.filter = t.dataset.filter;
      renderApp();
      return;
    }
    if (t.dataset.openCase) {
      clearToast();
      app.drawer = t.dataset.openCase;
      renderDrawer();
      return;
    }
    const action = t.dataset.action;
    if (action === 'start-preview') { app.screen = 'dashboard'; app.filter = 'all'; app.heroAnimated = false; renderApp(); }
    else if (action === 'run-check') { startCheck(); }
    else if (action === 'review-next') {
      const next = nextToReview();
      if (!next) { toast('Nothing to review right now.'); return; }
      clearToast();
      app.drawer = null; renderDrawer();
      app.review = next.id; renderModal();
    }
    else if (action === 'close-drawer') { app.drawer = null; renderDrawer(); }
    else if (action === 'drawer-review') { clearToast(); app.drawer = null; renderDrawer(); app.review = t.dataset.id; renderModal(); }
    else if (action === 'close-review') { closeModal(); }
    else if (action === 'submit-review') { submitReview(); }
    else if (action === 'confirm-done') {
      app.confirm = null; renderModal(); renderApp();
      toast('Request filed (simulated) — nothing was sent to Costco.');
    }
  });
  const demoBtn = $('#demo-btn'), demoMenu = $('#demo-menu');
  demoBtn.addEventListener('click', e => {
    e.stopPropagation();
    const open = demoMenu.hidden;
    demoMenu.hidden = !open;
    demoBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  document.addEventListener('click', e => {
    if (!demoMenu.hidden && !e.target.closest('.demo-wrap')) {
      demoMenu.hidden = true; demoBtn.setAttribute('aria-expanded', 'false');
    }
  });
  demoMenu.addEventListener('click', () => { demoMenu.hidden = true; demoBtn.setAttribute('aria-expanded', 'false'); });
}

/* =========================================================
   CHECKER — wired to the real CU1491 v35.0 engine (../rules/)
   ========================================================= */
const checker = { items: [], results: null, nextId: 1 };

const REASON_TAGS = {
  PRICE_DROP_WITHIN_WINDOW: '30-day window',
  DATED_PROMO_DEADLINE: 'Dated promotion',
  PROMO_LIMIT_QTY: 'Promotional limit',
  TIRES_INCLUDED: 'Tires & wheels',
  PROMO_ALREADY_APPLIED: 'Promo already applied',
  PROMO_DISCOUNT_AMBIGUOUS: 'Order discount',
  LOW_CONFIDENCE: 'Low confidence',
  WINDOW_EXPIRED: '30-day window',
  NO_PRICE_DROP: 'Price drop',
  PROMO_ENDED: 'Dated promotion',
  PRECIOUS_METALS_EXCLUDED: 'Precious metals',
  WAREHOUSE_PURCHASE: 'Warehouse purchase',
  SPECIAL_ORDER_EXCLUDED: 'Special Order / Home Improvement',
  PRICE_MISSING: 'Current price'
};
const NO_ACTIONS = {
  WINDOW_EXPIRED: 'Nothing to file — the 30-day window has closed.',
  NO_PRICE_DROP: 'Nothing to file — the price hasn’t dropped.',
  PROMO_ENDED: 'Nothing to file — the promo deadline has passed.',
  PRECIOUS_METALS_EXCLUDED: 'Nothing to file.',
  WAREHOUSE_PURCHASE: 'Take your receipt to the warehouse service desk.',
  SPECIAL_ORDER_EXCLUDED: 'Contact the dealer or the warehouse for help.',
  PROMO_ALREADY_APPLIED: 'Nothing to file — a promotional price was already applied to this order.',
  PRICE_MISSING: 'Add today’s price to check this item.'
};

function parseFlexibleDate(s){
  s = String(s || '').trim();
  if (!s) return null;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) { const d = new Date(+m[1], +m[2]-1, +m[3]); return isNaN(d) ? null : d; }
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(s);
  if (m) { let y = +m[3]; if (y < 100) y += 2000; const d = new Date(y, +m[1]-1, +m[2]); return isNaN(d) ? null : d; }
  return null;
}
function normalizeWhere(v){
  const s = String(v || '').trim().toLowerCase();
  if (!s) return 'costco.com';
  if (s.includes('warehouse') || s.includes('store')) return 'warehouse';
  if (s.includes('special') || s.includes('kiosk') || s.includes('home')) return 'special';
  return 'costco.com';
}
function normalizeCategory(v){
  const s = String(v || '').trim().toLowerCase();
  if (!s) return 'general';
  if (s.includes('metal') || s.includes('gold') || s.includes('silver') || s.includes('platinum')) return 'metals';
  if (s.includes('tire') || s.includes('wheel')) return 'tires';
  if (s.includes('home')) return 'home';
  if (s.includes('special') || s.includes('kiosk')) return 'special';
  return 'general';
}
function normalizeBool(v){
  const s = String(v || '').trim().toLowerCase();
  return s === 'yes' || s === 'y' || s === 'true' || s === '1' || s === 'applied';
}

function validateItem(raw){
  const errs = {};
  const name = String(raw.name || '').trim();
  if (!name) errs.name = 'Enter the item name.';
  const pd = raw.purchaseDate instanceof Date ? raw.purchaseDate : parseFlexibleDate(raw.purchaseDate);
  if (!pd) errs.purchaseDate = 'Enter the purchase date.';
  else if (pd > todayStart()) errs.purchaseDate = 'Purchase date can’t be in the future.';
  const paid = Number(raw.pricePaid);
  if (raw.pricePaid === '' || raw.pricePaid == null || !isFinite(paid) || paid <= 0) errs.pricePaid = 'Enter what you paid per unit.';
  const now = Number(raw.currentPrice);
  if (raw.currentPrice === '' || raw.currentPrice == null || !isFinite(now) || now <= 0) errs.currentPrice = 'Enter today’s price per unit.';
  const qty = Number(raw.quantity);
  if (!isFinite(qty) || qty < 1 || Math.floor(qty) !== qty) errs.quantity = 'Quantity must be a whole number, 1 or more.';
  let promo = null;
  if (raw.promoEnd) {
    promo = raw.promoEnd instanceof Date ? raw.promoEnd : parseFlexibleDate(raw.promoEnd);
    if (!promo) errs.promoEnd = 'Use a valid date, or leave it blank.';
    else if (pd && promo < pd) errs.promoEnd = 'Promo end can’t be before the purchase date.';
  }
  let limit = null;
  if (raw.promoLimit !== '' && raw.promoLimit != null) {
    limit = Number(raw.promoLimit);
    if (!isFinite(limit) || limit < 1 || Math.floor(limit) !== limit) errs.promoLimit = 'Limit must be a whole number, 1 or more.';
  }
  return errs;
}

function toCaseInput(item, today){
  const input = {
    purchaseDate: item.purchaseDate,
    channel: item.where === 'warehouse' ? 'warehouse' : 'online',
    paidPrice: item.pricePaid,
    currentPrice: item.currentPrice,
    quantity: item.quantity,
    today,
    confidence: 1
  };
  if (item.where === 'special' || item.category === 'special' || item.category === 'home') input.isSpecialOrder = true;
  if (item.category === 'metals') input.isPreciousMetal = true;
  if (item.category === 'tires') input.isTire = true;
  if (item.promoEnd) input.promoEndsAt = item.promoEnd;
  if (item.promoLimit) input.promoLimitQty = item.promoLimit;
  if (item.promoApplied) input.promoApplied = true;
  if (item.promoAmbiguous) input.promoAmbiguous = true;
  return input;
}

function eligibleQtyOf(item){
  return item.promoLimit ? Math.min(item.quantity, item.promoLimit) : item.quantity;
}
function potentialCredit(item){
  return round2(Math.max(0, item.pricePaid - item.currentPrice) * eligibleQtyOf(item));
}

function requestFor(item, ev){
  if (ev.verdict !== 'eligible' && ev.verdict !== 'needs_a_look') return { text: null, missing: false };
  if (!item.orderNumber || !item.itemNumber) return { text: null, missing: true };
  const text = buildRequestText({
    orderNumber: item.orderNumber,
    itemNumber: item.itemNumber,
    itemName: item.name,
    purchaseDate: item.purchaseDate,
    pricePaid: item.pricePaid,
    currentPrice: item.currentPrice,
    quantity: eligibleQtyOf(item),
    promoEndsAt: item.promoEnd || undefined
  });
  return { text, missing: false };
}

function requestNoteFor(item, ev){
  if (ev.verdict === 'needs_a_look') {
    const code = ev.reasons[0] ? ev.reasons[0].code : '';
    if (code === 'PROMO_DISCOUNT_AMBIGUOUS') return 'This order had an order-level discount — confirm whether this item’s promotional price was already applied before sending.';
    if (code === 'LOW_CONFIDENCE') return 'Confirm the current price on costco.com before sending.';
    return 'Confirm the promotional price wasn’t already applied to your order before sending.';
  }
  if (item.promoLimit && item.quantity > item.promoLimit) {
    return 'Promotional limit is ' + item.promoLimit + ' units — the request covers ' + eligibleQtyOf(item) + ' of ' + item.quantity + '.';
  }
  return '';
}

function daysLeftText(d){
  if (d <= 0) return 'Last day — submit today';
  return d + ' day' + (d === 1 ? '' : 's') + ' left';
}

function deadlineChipHTML(ev){
  const code = ev.reasons[0] ? ev.reasons[0].code : '';
  if (ev.verdict === 'eligible') {
    const urgent = ev.daysLeft <= 7;
    return '<span class="deadline-chip ' + (urgent ? 'urgent' : 'ok') + '">' + ICONS.clock + ' Deadline ' + fmtShort(parseISO(ev.deadline)) + ' · ' + daysLeftText(ev.daysLeft) + '</span>';
  }
  if (ev.verdict === 'needs_a_look') {
    return '<span class="deadline-chip look">' + ICONS.clock + ' Deadline ' + fmtShort(parseISO(ev.deadline)) + ' · ' + daysLeftText(ev.daysLeft) + '</span>';
  }
  let text = 'No deadline';
  if (code === 'WINDOW_EXPIRED') text = 'Window closed ' + fmtShort(parseISO(ev.deadline));
  else if (code === 'PROMO_ENDED') text = 'Promo ended ' + fmtShort(parseISO(ev.promoEndsAt || ev.deadline));
  else if (code === 'WAREHOUSE_PURCHASE' || code === 'SPECIAL_ORDER_EXCLUDED') text = 'No online deadline';
  return '<span class="deadline-chip closed">' + esc(text) + '</span>';
}

function renderCheckerList(){
  const list = $('#item-list'), count = $('#item-count'), run = $('#run-checker');
  if (!list) return;
  count.textContent = checker.items.length;
  if (!checker.items.length) {
    list.innerHTML = '<div class="empty-list">No items yet. Add one above, paste an order, or load the sample order.</div>';
  } else {
    list.innerHTML = checker.items.map((it, i) => {
      const meta = [];
      if (it.itemNumber) meta.push('Item ' + esc(it.itemNumber));
      meta.push('Purchased ' + fmtShort(parseISO(it.purchaseDate)));
      meta.push('Qty ' + it.quantity);
      meta.push('Paid ' + money(it.pricePaid) + ' → Now ' + money(it.currentPrice));
      if (it.promoEnd) meta.push('Promo ends ' + fmtShort(parseISO(it.promoEnd)));
      if (it.promoApplied) meta.push('Promo already applied');
      if (it.promoAmbiguous) meta.push('Order discount — needs a look');
      if (it.where !== 'costco.com') meta.push(it.where === 'warehouse' ? 'Warehouse' : 'Special Order / Home Improvement');
      if (it.category === 'metals') meta.push('Precious metals');
      if (it.category === 'tires') meta.push('Tires & wheels');
      if (it.promoLimit) meta.push('Limit ' + it.promoLimit);
      return '<div class="item-row"><div class="ir-body"><div class="ir-name">' + esc(it.name) + '</div><div class="ir-meta">' + meta.join(' · ') + '</div></div><button type="button" class="ir-remove" data-remove-item="' + i + '" aria-label="Remove ' + esc(it.name) + '">' + ICONS.trash + '</button></div>';
    }).join('');
  }
  run.disabled = checker.items.length === 0;
}

function clearFieldErrors(){
  $$('#item-form .err').forEach(e => { e.hidden = true; e.textContent = ''; });
  $$('#item-form [aria-invalid]').forEach(e => e.removeAttribute('aria-invalid'));
}
function showFieldErrors(errs){
  const map = { name: 'e-name', purchaseDate: 'e-date', quantity: 'e-qty', pricePaid: 'e-paid', currentPrice: 'e-now', promoEnd: 'e-promo', promoLimit: 'e-limit' };
  let first = null;
  Object.keys(errs).forEach(k => {
    const el = document.getElementById(map[k]);
    if (el) { el.textContent = errs[k]; el.hidden = false; }
    const input = document.getElementById('f-' + ({ name:'name', purchaseDate:'date', quantity:'qty', pricePaid:'paid', currentPrice:'now', promoEnd:'promo', promoLimit:'limit' }[k]));
    if (input) { input.setAttribute('aria-invalid', 'true'); if (!first) first = input; }
  });
  if (first) first.focus();
}

function readForm(){
  return {
    name: $('#f-name').value,
    itemNumber: $('#f-item').value.trim(),
    orderNumber: $('#f-order').value.trim(),
    purchaseDate: $('#f-date').value,
    quantity: $('#f-qty').value,
    pricePaid: $('#f-paid').value,
    currentPrice: $('#f-now').value,
    promoEnd: $('#f-promo').value,
    promoApplied: $('#f-applied').checked,
    promoAmbiguous: $('#f-ambiguous').checked,
    where: $('#f-where').value,
    category: $('#f-cat').value,
    promoLimit: $('#f-limit').value
  };
}
function resetForm(){
  const form = $('#item-form');
  form.reset();
  $('#f-qty').value = '1';
  clearFieldErrors();
}

function addCheckerItem(raw, fromPaste){
  const errs = validateItem(raw);
  if (Object.keys(errs).length) return errs;
  const pd = raw.purchaseDate instanceof Date ? raw.purchaseDate : parseFlexibleDate(raw.purchaseDate);
  const promo = raw.promoEnd ? (raw.promoEnd instanceof Date ? raw.promoEnd : parseFlexibleDate(raw.promoEnd)) : null;
  const item = {
    id: checker.nextId++,
    name: String(raw.name).trim(),
    itemNumber: String(raw.itemNumber || '').trim(),
    orderNumber: String(raw.orderNumber || '').trim(),
    purchaseDate: iso(pd),
    quantity: Number(raw.quantity),
    pricePaid: round2(Number(raw.pricePaid)),
    currentPrice: round2(Number(raw.currentPrice)),
    promoEnd: promo ? iso(promo) : null,
    promoApplied: !!raw.promoApplied,
    promoAmbiguous: !!raw.promoAmbiguous,
    where: raw.where || 'costco.com',
    category: raw.category || 'general',
    promoLimit: raw.promoLimit ? Number(raw.promoLimit) : null
  };
  checker.items.push(item);
  return null;
}

function hideResults(){
  checker.results = null;
  const r = $('#results');
  if (r) { r.hidden = true; r.innerHTML = ''; }
}

function renderResults(){
  const results = checker.results;
  const root = $('#results');
  if (!results) { root.hidden = true; return; }
  const eligible = results.filter(r => r.ev.verdict === 'eligible');
  const look = results.filter(r => r.ev.verdict === 'needs_a_look' || r.ev.verdict === 'pending');
  const no = results.filter(r => r.ev.verdict === 'not_eligible');
  const claimNow = round2(eligible.reduce((s, r) => s + (r.ev.estimatedCredit || 0), 0));
  const upTo = round2(claimNow + look.reduce((s, r) => s + potentialCredit(r.item), 0));
  const order = { eligible: 0, needs_a_look: 1, pending: 1, not_eligible: 2 };
  const sorted = results.slice().sort((a, b) => order[a.ev.verdict] - order[b.ev.verdict] || (a.ev.daysLeft == null ? 999 : a.ev.daysLeft) - (b.ev.daysLeft == null ? 999 : b.ev.daysLeft));
  const parts = [];
  parts.push(eligible.length + ' eligible');
  parts.push(look.length + ' needs a look');
  parts.push(no.length + ' not eligible');
  const summary = parts.join(' · ');
  const sub = claimNow > 0
    ? money(claimNow) + ' to claim now' + (look.length ? ' · up to ' + money(upTo) + ' if the needs-a-look item' + (look.length === 1 ? '' : 's') + ' check' + (look.length === 1 ? 's' : '') + ' out' : '')
    : (look.length ? 'Up to ' + money(upTo) + ' if the needs-a-look item' + (look.length === 1 ? '' : 's') + ' check' + (look.length === 1 ? 's' : '') + ' out' : 'Nothing to claim right now.');

  const cards = sorted.map((r, idx) => {
    const it = r.item, ev = r.ev;
    const cls = ev.verdict === 'eligible' ? 'eligible' : (ev.verdict === 'needs_a_look' || ev.verdict === 'pending') ? 'look' : 'no';
    const pill = ev.verdict === 'eligible' ? 'Eligible' : (ev.verdict === 'needs_a_look' || ev.verdict === 'pending') ? 'Needs a look' : 'Not eligible';
    const amount = ev.verdict === 'eligible' ? '−' + money(ev.estimatedCredit || 0) : (ev.verdict === 'needs_a_look' || ev.verdict === 'pending') ? 'Up to ' + money(potentialCredit(it)) : 'Nothing to file';
    const icon = ev.verdict === 'eligible' ? ICONS.check : (ev.verdict === 'needs_a_look' || ev.verdict === 'pending') ? ICONS.warn : ICONS.minus;
    const deadlineChip = deadlineChipHTML(ev);
    const reasons = ev.reasons.map(x => '<li><span class="rule-tag">' + esc(REASON_TAGS[x.code] || x.label) + '</span><span>' + esc(x.detail) + '</span></li>').join('');
    const metaBits = [];
    if (it.itemNumber) metaBits.push('Item ' + esc(it.itemNumber));
    if (it.orderNumber) metaBits.push('Order ' + esc(it.orderNumber));
    metaBits.push('Purchased ' + fmtShort(parseISO(it.purchaseDate)));
    metaBits.push('Qty ' + it.quantity);
    metaBits.push('Paid ' + money(it.pricePaid) + ' → Now ' + money(it.currentPrice));
    let requestBox = '';
    if (ev.verdict === 'eligible' || ev.verdict === 'needs_a_look') {
      const note = requestNoteFor(it, ev);
      const noteHTML = note ? '<div class="request-note">' + esc(note) + '</div>' : '';
      if (r.request && r.request.text) {
        requestBox = '<div class="request-box">' + noteHTML +
          '<div class="request-head"><span>' + (ev.verdict === 'needs_a_look' ? 'Ready-to-copy request — confirm first' : 'Ready-to-copy request') + '</span><button type="button" class="btn btn-ghost btn-sm" data-copy-result="' + idx + '">' + ICONS.copy + ' Copy request</button></div>' +
          '<pre class="request-text">' + esc(r.request.text) + '</pre>' +
        '</div>';
      } else {
        requestBox = '<div class="request-box">' + noteHTML +
          '<div class="request-head"><span>Ready-to-copy request</span></div>' +
          '<p class="request-missing">Add an order number and item number to generate the request text.</p>' +
        '</div>';
      }
    }
    const firstCode = ev.reasons[0] ? ev.reasons[0].code : '';
    const actionLine = ev.verdict === 'not_eligible' ? '<p class="checker-note" style="margin-top:10px"><b>What to do:</b> ' + esc(NO_ACTIONS[firstCode] || 'Nothing to file.') + '</p>' : '';
    return '<article class="verdict verdict--' + cls + '" style="--i:' + idx + '">' +
      '<div class="verdict-head"><span class="verdict-icon">' + icon + '</span><div class="verdict-title"><h3>' + esc(it.name) + '</h3><p class="verdict-meta">' + metaBits.join(' · ') + '</p></div><div class="verdict-side"><span class="pill pill--' + cls + '">' + pill + '</span><span class="verdict-amount">' + amount + '</span></div></div>' +
      '<div class="deadline-row">' + deadlineChip + '<span class="cite-chip">' + esc(ev.policyVersion) + '</span></div>' +
      '<ul class="reasons">' + reasons + '</ul>' + actionLine + requestBox +
    '</article>';
  }).join('');

  const copyAllCount = eligible.length + look.length;
  const published = fmtShort(parseISO(POLICY_PUBLISHED_AT));
  root.innerHTML = '<div class="results-head"><div><p class="eyebrow">RESULTS</p><h2>' + esc(summary) + '</h2><p class="results-sub">' + esc(sub) + '</p></div>' +
    (copyAllCount > 1 ? '<button type="button" class="btn btn-ghost btn-sm" data-action="copy-all">' + ICONS.copy + ' Copy all requests (' + copyAllCount + ')</button>' : '') +
    '</div><div class="verdict-list">' + cards + '</div>' +
    '<p class="citation"><b>Rules:</b> Costco Customer Service ' + esc(POLICY_VERSION.replace(' ', ', ')) + ' (published ' + esc(published) + '). Credits typically post in 7–10 business days to the original payment. Costco can deny at its discretion. This checker is a guide, not a guarantee.</p>';
  root.hidden = false;
  checker.results = sorted;
  if (!reducedMotion()) {
    setTimeout(() => { try { root.scrollIntoView({behavior:'smooth', block:'start'}); } catch(e) { root.scrollIntoView(); } }, 60);
  }
}

function runChecker(){
  if (!checker.items.length) return;
  const today = iso(new Date());
  const results = checker.items.map(item => {
    const ev = evaluateCase(toCaseInput(item, today));
    return { item, ev, request: requestFor(item, ev) };
  });
  checker.results = results;
  renderResults();
}

function sampleOrder(){
  const t = todayStart();
  return [
    { name:'Dyson V15 Detect Absolute Cordless Vacuum', itemNumber:'4000157', orderNumber:'14827365022', purchaseDate: iso(addDays(t, -10)), pricePaid: 749.99, quantity: 1, currentPrice: 649.99, promoEnd: iso(addDays(t, 1)), promoApplied: false, promoAmbiguous: false, where: 'costco.com', category: 'general', promoLimit: '' },
    { name:'Le Creuset 5.5 qt. Round Dutch Oven', itemNumber:'1723458', orderNumber:'14827365019', purchaseDate: iso(addDays(t, -21)), pricePaid: 419.95, quantity: 1, currentPrice: 379.95, promoEnd: '', promoApplied: false, promoAmbiguous: true, where: 'costco.com', category: 'general', promoLimit: '' },
    { name:'Kirkland Signature Organic Coffee, Whole Bean, 2 lb, 2-Pack', itemNumber:'1298255', orderNumber:'14827365008', purchaseDate: iso(addDays(t, -12)), pricePaid: 34.99, quantity: 3, currentPrice: 29.99, promoEnd: '', promoApplied: false, promoAmbiguous: false, where: 'costco.com', category: 'general', promoLimit: '2' },
    { name:'Apple AirPods Pro 2', itemNumber:'1645201', orderNumber:'14827364991', purchaseDate: iso(addDays(t, -34)), pricePaid: 249.00, quantity: 1, currentPrice: 219.00, promoEnd: '', promoApplied: false, promoAmbiguous: false, where: 'costco.com', category: 'general', promoLimit: '' },
    { name:'1 oz Gold Bar (PAMP Suisse)', itemNumber:'1477210', orderNumber:'14827364980', purchaseDate: iso(addDays(t, -6)), pricePaid: 2799.99, quantity: 1, currentPrice: 2699.99, promoEnd: '', promoApplied: false, promoAmbiguous: false, where: 'costco.com', category: 'metals', promoLimit: '' }
  ];
}

function parsePasted(text){
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) return { items: [], errors: ['Paste at least one line.'] };
  const items = [], errors = [];
  lines.forEach((line, idx) => {
    const sep = line.includes('\t') ? '\t' : line.includes('|') ? '|' : ',';
    const parts = line.split(sep).map(s => s.trim());
    if (idx === 0 && /^name$/i.test(parts[0])) return;
    if (parts.length < 6) { errors.push('Line ' + (idx + 1) + ': need at least name, item number, purchase date, price paid, quantity, current price.'); return; }
    const raw = {
      name: parts[0], itemNumber: parts[1] || '', purchaseDate: parts[2] || '', pricePaid: parts[3] || '', quantity: parts[4] || '1', currentPrice: parts[5] || '',
      promoEnd: parts[6] || '', promoApplied: normalizeBool(parts[7]), where: normalizeWhere(parts[8]), category: normalizeCategory(parts[9]), promoLimit: parts[10] || '', promoAmbiguous: normalizeBool(parts[11])
    };
    const errs = validateItem(raw);
    if (Object.keys(errs).length) { errors.push('Line ' + (idx + 1) + ': ' + Object.values(errs)[0]); return; }
    items.push(raw);
  });
  return { items, errors };
}

/* ---------- optional AI assist (../ai/ai.js, BYOK; built-in parser when no key) ---------- */
let aiModule = null;
async function loadAi(){
  if (aiModule) return aiModule;
  aiModule = await import('../ai/ai.js');
  return aiModule;
}
function renderAiStatus(){
  const el = $('#ai-status');
  if (!el || !aiModule) return;
  const info = aiModule.getAiInfo();
  el.textContent = info.live
    ? 'AI on: ' + info.provider + ' (' + info.model + ') — key stored only in this browser'
    : 'AI off: no key set — using the built-in parser';
  el.className = 'ai-status' + (info.live ? ' live' : '');
}
function parsedToRaw(row){
  return {
    name: row.itemName || '',
    itemNumber: row.itemNumber || '',
    orderNumber: row.orderNumber || '',
    purchaseDate: row.purchaseDate || '',
    quantity: row.quantity != null ? String(row.quantity) : '1',
    pricePaid: row.pricePaid != null ? String(row.pricePaid) : '',
    currentPrice: row.currentPrice != null ? String(row.currentPrice) : '',
    promoEnd: '', promoApplied: false, promoAmbiguous: false, where: 'costco.com', category: 'general', promoLimit: ''
  };
}
function prefillForm(raw){
  $('#f-name').value = raw.name || '';
  $('#f-item').value = raw.itemNumber || '';
  $('#f-order').value = raw.orderNumber || '';
  $('#f-date').value = raw.purchaseDate || '';
  $('#f-qty').value = raw.quantity || '1';
  $('#f-paid').value = raw.pricePaid || '';
  $('#f-now').value = raw.currentPrice || '';
  $('#f-promo').value = raw.promoEnd || '';
  $('#f-limit').value = raw.promoLimit || '';
  $('#f-applied').checked = !!raw.promoApplied;
  $('#f-ambiguous').checked = !!raw.promoAmbiguous;
  $('#f-where').value = raw.where || 'costco.com';
  $('#f-cat').value = raw.category || 'general';
  clearFieldErrors();
}
async function handleAiParse(btn){
  const msgEl = $('#ai-error');
  const show = (msg, isErr) => { msgEl.textContent = msg; msgEl.hidden = false; msgEl.className = isErr ? 'paste-error' : 'ai-info'; };
  const text = $('#paste-input').value;
  if (!text.trim()) { show('Paste some order text first.', true); return; }
  let mod;
  try { mod = await loadAi(); } catch (e) { show('AI assist is not available on this page.', true); return; }
  const oldLabel = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Parsing…';
  try {
    const rows = await mod.parseOrderText(text);
    if (!rows.length) { show('No order items found in the pasted text.', true); return; }
    let added = 0;
    let firstIncomplete = null;
    rows.forEach(row => {
      const raw = parsedToRaw(row);
      const errs = validateItem(raw);
      if (!row.needsReview && !Object.keys(errs).length) {
        addCheckerItem(raw);
        added++;
      } else if (!firstIncomplete) {
        firstIncomplete = { raw, errs, row };
      }
    });
    if (added) { hideResults(); renderCheckerList(); }
    if (firstIncomplete) {
      prefillForm(firstIncomplete.raw);
      const errs = firstIncomplete.errs;
      const reason = Object.keys(errs).length
        ? Object.values(errs)[0]
        : (firstIncomplete.row.warnings && firstIncomplete.row.warnings[0]) || 'Review the parsed fields.';
      show('Parsed ' + rows.length + ' item' + (rows.length === 1 ? '' : 's') + ': ' + added + ' added. Filled the form with “' + (firstIncomplete.raw.name || 'the next item') + '” — ' + reason + ' Review it, then press Add item.', false);
      const focusId = errs.currentPrice ? 'f-now' : errs.pricePaid ? 'f-paid' : errs.purchaseDate ? 'f-date' : errs.name ? 'f-name' : 'f-now';
      const el = document.getElementById(focusId);
      if (el) el.focus();
    } else {
      show('Parsed ' + rows.length + ' item' + (rows.length === 1 ? '' : 's') + ' and added ' + added + ' to the list.', false);
    }
    $('#paste-input').value = '';
    toast(added ? added + ' item' + (added === 1 ? '' : 's') + ' added.' : 'Parsed — review the form.');
  } catch (e) {
    show(e && e.message ? e.message : 'Could not parse the pasted text.', true);
  } finally {
    btn.disabled = false;
    btn.textContent = oldLabel;
  }
}
async function initAi(){
  try {
    const mod = await loadAi();
    const block = $('#ai-assist');
    if (block) block.hidden = false;
    const sel = $('#ai-provider');
    const settings = mod.getAiSettings();
    if (sel && settings && settings.provider && Array.from(sel.options).some(o => o.value === settings.provider)) sel.value = settings.provider;
    renderAiStatus();
  } catch (e) {
    const block = $('#ai-assist');
    if (block) block.hidden = true;
  }
}

function initChecker(){
  const form = $('#item-form');
  if (!form) return;
  form.addEventListener('submit', e => {
    e.preventDefault();
    clearFieldErrors();
    const raw = readForm();
    const errs = validateItem(raw);
    if (Object.keys(errs).length) { showFieldErrors(errs); return; }
    addCheckerItem(raw);
    resetForm();
    hideResults();
    renderCheckerList();
    toast('Item added.');
  });
  $('#view-checker').addEventListener('click', e => {
    const rm = e.target.closest('[data-remove-item]');
    if (rm) {
      checker.items.splice(Number(rm.dataset.removeItem), 1);
      hideResults();
      renderCheckerList();
      return;
    }
    const cp = e.target.closest('[data-copy-result]');
    if (cp) {
      const r = checker.results && checker.results[Number(cp.dataset.copyResult)];
      if (r && r.request && r.request.text) copyText(r.request.text, cp, 'Copied');
      return;
    }
    const t = e.target.closest('[data-action]');
    if (!t) return;
    const action = t.dataset.action;
    if (action === 'load-sample') {
      checker.items = [];
      sampleOrder().forEach(raw => addCheckerItem(raw));
      hideResults();
      renderCheckerList();
      runChecker();
      toast('Sample order loaded — 5 items checked.');
    } else if (action === 'add-pasted') {
      const pe = $('#paste-error');
      const res = parsePasted($('#paste-input').value);
      if (res.errors.length) {
        pe.textContent = res.errors.slice(0, 4).join(' ') + (res.errors.length > 4 ? ' (+' + (res.errors.length - 4) + ' more)' : '');
        pe.hidden = false;
        if (!res.items.length) return;
      } else { pe.hidden = true; pe.textContent = ''; }
      res.items.forEach(raw => addCheckerItem(raw));
      $('#paste-input').value = '';
      hideResults();
      renderCheckerList();
      toast(res.items.length + ' item' + (res.items.length === 1 ? '' : 's') + ' added.');
    } else if (action === 'run-checker') {
      runChecker();
    } else if (action === 'copy-all') {
      const reqs = (checker.results || []).filter(r => r.request && r.request.text).map(r => r.request.text);
      if (reqs.length) copyText(reqs.join('\n\n'), t, 'Copied all');
    } else if (action === 'ai-settings-toggle') {
      const box = $('#ai-settings');
      const open = box.hidden;
      box.hidden = !open;
      t.setAttribute('aria-expanded', open ? 'true' : 'false');
    } else if (action === 'ai-save') {
      const msgEl = $('#ai-error');
      const key = $('#ai-key').value.trim();
      if (!key) { msgEl.textContent = 'Enter an API key, or use the built-in parser.'; msgEl.hidden = false; msgEl.className = 'paste-error'; return; }
      loadAi().then(mod => {
        mod.saveAiSettings({ provider: $('#ai-provider').value, apiKey: key });
        $('#ai-key').value = '';
        renderAiStatus();
        msgEl.textContent = 'Key saved in this browser only.';
        msgEl.hidden = false;
        msgEl.className = 'ai-info';
      }).catch(() => {
        msgEl.textContent = 'AI assist is not available on this page.';
        msgEl.hidden = false;
        msgEl.className = 'paste-error';
      });
    } else if (action === 'ai-forget') {
      loadAi().then(mod => {
        mod.forgetAiKey();
        renderAiStatus();
        const msgEl = $('#ai-error');
        msgEl.textContent = 'Key forgotten — using the built-in parser.';
        msgEl.hidden = false;
        msgEl.className = 'ai-info';
      }).catch(() => {});
    } else if (action === 'ai-parse') {
      handleAiParse(t);
    }
  });
  renderCheckerList();
}

/* =========================================================
   ROUTER
   ========================================================= */
const views = { app: null, checker: null, real: null };
function showView(name){
  Object.keys(views).forEach(k => { if (views[k]) views[k].hidden = k !== name; });
}
function route(){
  const raw = (location.hash || '').replace(/^#/, '');
  const [head, sub] = raw.split('/');
  if (head === 'checker') {
    stopCheck();
    clearToast();
    showView('checker');
    window.scrollTo(0, 0);
    return;
  }
  if (head === 'real') {
    stopCheck();
    clearToast();
    showView('real');
    window.scrollTo(0, 0);
    return;
  }
  stopCheck();
  clearToast();
  showView('app');
  app.drawer = null; app.review = null; app.confirm = null;
  renderDrawer(); renderModal();
  const screen = head === 'app' ? (sub || 'onboarding') : 'onboarding';
  app.heroAnimated = false;
  if (screen === 'dashboard') { app.screen = 'dashboard'; app.filter = 'all'; app.checkDone = false; renderApp(); }
  else if (screen === 'checking') { app.screen = 'dashboard'; app.filter = 'all'; app.checkDone = false; renderApp(); startCheck(); }
  else if (screen === 'look') { app.screen = 'dashboard'; app.filter = 'look'; app.checkDone = false; renderApp(); }
  else if (screen === 'empty') { app.screen = 'empty'; app.checkDone = false; renderApp(); }
  else { app.screen = 'onboarding'; renderApp(); }
  window.scrollTo(0, 0);
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (app.confirm || app.review) { closeModal(); return; }
    if (app.drawer) { app.drawer = null; renderDrawer(); return; }
    const dm = $('#demo-menu'), db = $('#demo-btn');
    if (dm && !dm.hidden) { dm.hidden = true; db.setAttribute('aria-expanded', 'false'); }
  }
});

function initReal(){
  $$('[data-copy-cmd]').forEach(btn => {
    btn.addEventListener('click', () => copyText('cd ~/costco-adjuster && npm run dev', btn, 'Copied'));
  });
}

function boot(){
  views.app = $('#view-app');
  views.checker = $('#view-checker');
  views.real = $('#view-real');
  initApp();
  initChecker();
  initReal();
  initAi();
  window.addEventListener('hashchange', route);
  route();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
