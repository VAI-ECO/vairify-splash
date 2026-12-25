// Support widget. Same-origin, no storage, no analytics, no remote assets. All text is set with
// textContent / DOM APIs only. Submitted text lives in the input field of the current page only.
const BASE = new URL('.', import.meta.url);
const CONFIG_URL = new URL('config', BASE);
const ANSWER_URL = new URL('answer', BASE);
const CSS_URL = new URL('widget.css', BASE);
const REQUEST_TIMEOUT_MS = 10000;
const CSS_TIMEOUT_MS = 4000;
const KINDS = new Set(['answer', 'fallback', 'sensitive']);
const PRODUCTS = new Set(['chainpass', 'vairify']);
const MOUNTED = Symbol.for('support-chat.mounted');
// Used only when the installing markup names its product but gives no label; same labels the services publish.
const BRAND_LABELS = { chainpass: 'ChainPass Support', vairify: 'VAIRIFY Support' };
const CONFIG_ERROR = 'Support topics couldn’t be loaded.';
const EMAIL_RE = /^[A-Za-z0-9._+-]{1,64}@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;
const validEmail = (v) => typeof v === 'string' && v.length <= 120 && EMAIL_RE.test(v);
const SVG_NS = 'http://www.w3.org/2000/svg';

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...children.filter(Boolean));
  return el;
}

function icon(pathD) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const p = document.createElementNS(SVG_NS, 'path');
  p.setAttribute('d', pathD);
  svg.append(p);
  return svg;
}
const CHAT_ICON = 'M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z';
const CLOSE_ICON = 'M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4z';

function markup() {
  const container = document.querySelector('[data-support-chat]');
  const self = [...document.querySelectorAll('script[type="module"][src]')].find((s) => {
    try { return new URL(s.src, document.baseURI).pathname === new URL(import.meta.url).pathname; } catch { return false; }
  });
  const src = container || self;
  const product = (src?.dataset.product || '').trim().toLowerCase();
  const knownProduct = PRODUCTS.has(product) ? product : '';
  const label = (src?.dataset.label || '').trim().slice(0, 40) || BRAND_LABELS[knownProduct] || '';
  const email = (src?.dataset.supportEmail || '').trim();
  return { label, product: knownProduct, email: validEmail(email) ? email : '', container };
}

function safeUrl(value) {
  if (typeof value !== 'string') return null;
  try {
    const u = new URL(value, location.href);
    if (u.protocol === 'https:' || (u.protocol === 'http:' && u.origin === location.origin)) return u.href;
  } catch { /* ignore */ }
  return null;
}

async function fetchJson(url, init, outer) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, REQUEST_TIMEOUT_MS);
  const onOuter = () => controller.abort();
  outer?.addEventListener('abort', onOuter);
  try {
    const res = await fetch(url, { credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error', ...init, signal: controller.signal });
    let data = null;
    try { data = await res.json(); } catch { /* handled below */ }
    if (!res.ok) { const e = new Error('http'); e.status = res.status; throw e; }
    if (!data || typeof data !== 'object') throw new Error('shape');
    return data;
  } catch (e) {
    if (timedOut) { const t = new Error('timeout'); t.timeout = true; throw t; }
    throw e;
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', onOuter);
  }
}

const validTopics = (items) => Array.isArray(items) &&
  items.every((item) => item && typeof item.id === 'string' && typeof item.title === 'string');
function validConfig(c) {
  return c && typeof c.label === 'string' && c.label && typeof c.welcome === 'string' &&
    validTopics(c.suggestions) && (c.topics === undefined || validTopics(c.topics)) &&
    (c.contact === null || (c.contact && validEmail(c.contact.email)));
}
// Fetches and validates the public configuration. When the markup names its product, the service must report that
// same product; anything else is treated as unavailable and is never rendered.
async function loadConfig(expectedProduct, outer) {
  const c = await fetchJson(CONFIG_URL, { method: 'GET' }, outer);
  if (!validConfig(c) || (expectedProduct && c.product !== expectedProduct)) throw new Error('shape');
  return c;
}
function validAnswer(a) {
  return a && KINDS.has(a.kind) && typeof a.answer === 'string' && a.answer.length <= 5000 &&
    (a.title === null || typeof a.title === 'string') && (a.url === null || a.url === undefined || typeof a.url === 'string');
}

function keepInVisibleViewport(host) {
  const viewport = window.visualViewport;
  if (!viewport) return;
  const fit = () => {
    const { width, height, offsetLeft, offsetTop } = viewport;
    const right = Math.max(0, window.innerWidth - width - offsetLeft);
    const bottom = Math.max(0, window.innerHeight - height - offsetTop);
    host.style.setProperty('--cpsc-view-width', `${width}px`);
    host.style.setProperty('--cpsc-view-height', `${height}px`);
    host.style.setProperty('--cpsc-view-right', `${right}px`);
    host.style.setProperty('--cpsc-view-bottom', `${bottom}px`);
    host.toggleAttribute('data-short-viewport', height <= 520);
  };
  window.addEventListener('resize', fit, { passive: true });
  viewport.addEventListener('resize', fit, { passive: true });
  viewport.addEventListener('scroll', fit, { passive: true });
  fit();
}

export async function mountSupportChat() {
  if (globalThis[MOUNTED] || typeof document === 'undefined') return;
  globalThis[MOUNTED] = true;
  const markupInfo = markup();

  const host = h('div', { 'data-support-chat-host': true });
  const shadow = host.attachShadow({ mode: 'open' });
  const link = h('link', { rel: 'stylesheet', href: CSS_URL.href });
  shadow.append(link);
  const cssReady = new Promise((resolve) => {
    link.addEventListener('load', () => resolve(true));
    link.addEventListener('error', () => resolve(false));
    setTimeout(() => resolve(true), CSS_TIMEOUT_MS);
  });
  (markupInfo.container || document.body).append(host);

  let config = null;
  const configPromise = loadConfig(markupInfo.product).then((c) => { config = c; }).catch(() => { /* config stays null: outage state */ });
  const [cssOk] = await Promise.all([cssReady, configPromise]);
  if (!cssOk) { host.remove(); globalThis[MOUNTED] = false; return; } // never show an unstyled widget
  keepInVisibleViewport(host);

  const uid = `cpsc-${Math.random().toString(36).slice(2, 8)}`;
  // During an outage the markup's own brand is shown; a rejected (wrong-product) config is never used.
  let product = (config && PRODUCTS.has(config.product) && config.product) || markupInfo.product;
  let label = (config && config.label) || markupInfo.label || 'Support';
  let isOpen = false, busy = false, seq = 0, controller = null;
  let retryTopic = null;        // topic id only (never question text); cleared on success, sensitive result and close
  let answerError = false;      // the log currently shows an answer (not configuration) error

  const root = h('div', { class: 'cpsc', 'data-product': product });
  const title = h('h2', { class: 'cpsc-title', id: `${uid}-title` });
  const closeBtn = h('button', { type: 'button', class: 'cpsc-close', 'aria-label': 'Close support chat' }, icon(CLOSE_ICON));
  const log = h('div', { class: 'cpsc-log', role: 'log', 'aria-live': 'polite', 'aria-label': 'Answers' });
  const suggest = h('div', { class: 'cpsc-suggest', role: 'group', 'aria-label': 'Common topics', hidden: true });
  const otherTopics = h('div', { class: 'cpsc-suggest', role: 'group', 'aria-label': 'More topics' });
  const browse = h('details', { class: 'cpsc-browse', hidden: true },
    h('summary', { text: 'More topics' }), otherTopics);
  const contact = h('div', { class: 'cpsc-contact', hidden: true });
  const body = h('div', { class: 'cpsc-body', role: 'region', tabindex: '0', 'aria-label': 'Answers and support topics' }, log, suggest, browse, contact);
  const input = h('input', { class: 'cpsc-input', id: `${uid}-q`, type: 'text', maxlength: 300, autocomplete: 'off', autocapitalize: 'off', enterkeyhint: 'send', 'aria-describedby': `${uid}-notice` });
  const send = h('button', { type: 'submit', class: 'cpsc-send', text: 'Send' });
  const notice = h('p', { class: 'cpsc-notice', id: `${uid}-notice`, text: 'Don’t enter passwords, codes, ID numbers or other personal details. This chat does not save your messages.' });
  const form = h('form', { class: 'cpsc-form', novalidate: true },
    h('label', { class: 'cpsc-label', for: `${uid}-q`, text: 'Ask a question' }),
    h('div', { class: 'cpsc-row' }, input, send), notice);
  const panel = h('section', { class: 'cpsc-panel', id: `${uid}-panel`, role: 'dialog', 'aria-labelledby': `${uid}-title`, hidden: true },
    h('header', { class: 'cpsc-head' }, title, closeBtn), body, form);
  const launcherText = h('span', { class: 'cpsc-launcher-text' });
  const launcher = h('button', { type: 'button', class: 'cpsc-launcher', 'aria-expanded': 'false', 'aria-controls': `${uid}-panel` }, icon(CHAT_ICON), launcherText);
  root.append(panel, launcher);
  shadow.append(root);

  // The input is read-only while a request is in flight (nothing typed can be lost or sent late) and disabled
  // while configuration is unavailable, so no answer request can be made without a validated, same-brand config.
  function syncControls() {
    const locked = busy || !config;
    input.readOnly = busy;
    input.disabled = !config;
    root.toggleAttribute('data-busy', busy);
    log.setAttribute('aria-busy', String(busy));
    for (const b of [send, ...body.querySelectorAll('.cpsc-chip')]) b.setAttribute('aria-disabled', String(locked));
  }
  function setBusy(v) { busy = v; syncControls(); }
  function clearLog() { log.replaceChildren(); }
  function showText(text, cls) { clearLog(); log.append(h('p', { class: cls || 'cpsc-text', text })); }

  function renderChrome() {
    launcherText.textContent = label;
    title.textContent = label;
    root.dataset.product = product;
    if (Number.isInteger(config?.maxQuestionLength) && config.maxQuestionLength > 0) input.maxLength = config.maxQuestionLength;
    contact.replaceChildren();
    contact.hidden = true;
    // Outage: only the address the installing markup published for this same brand; never another product's config.
    const email = config ? config.contact?.email : markupInfo.email;
    if (email) {
      contact.hidden = false;
      contact.append('Prefer email? ', h('a', { href: `mailto:${email}`, text: email }),
        h('span', { class: 'cpsc-contact-note', text: ' Messages you write there are separate from this chat.' }));
    }
    const items = config?.suggestions.slice(0, 5) || [];
    const commonIds = new Set(items.map(({ id }) => id));
    const more = config?.topics?.filter(({ id }) => !commonIds.has(id)) || [];
    const topicButton = (s) => {
      const b = h('button', { type: 'button', class: 'cpsc-chip', text: s.title });
      b.addEventListener('click', () => { if (!busy) run({ topic: s.id }); });
      return b;
    };
    suggest.hidden = items.length === 0;
    browse.hidden = more.length === 0;
    suggest.replaceChildren(...items.map(topicButton));
    otherTopics.replaceChildren(...more.map(topicButton));
    syncControls();
  }

  function showWelcome() {
    answerError = false;
    if (config) showText(config.welcome);
    else showError(CONFIG_ERROR, () => reloadConfig());
  }

  function focusRetry() {
    const retry = log.querySelector('.cpsc-retry');
    if (!retry) return false;
    retry.focus({ preventScroll: true });
    retry.scrollIntoView({ block: 'nearest', inline: 'nearest' }); // instant: no animation to suppress for reduced motion
    return true;
  }

  function showError(message, onRetry) {
    clearLog();
    const retry = h('button', { type: 'button', class: 'cpsc-retry', text: 'Try again' });
    retry.addEventListener('click', onRetry);
    log.append(h('p', { class: 'cpsc-error', role: 'alert', text: message }), retry);
    if (isOpen) focusRetry();
  }

  // Quiet state shown when the panel closes: nothing sensitive retained; configuration retry stays usable.
  function restingState() {
    answerError = false;
    if (config) showText(config.welcome);
    else showError(CONFIG_ERROR, () => reloadConfig());
  }

  function showResult(r) {
    clearLog();
    const card = h('article', { class: `cpsc-card cpsc-${r.kind}` });
    if (r.title) card.append(h('h3', { class: 'cpsc-card-title', text: r.title }));
    card.append(h('p', { class: 'cpsc-text', text: r.answer }));
    const href = safeUrl(r.url);
    if (href) card.append(h('a', { class: 'cpsc-more', href, target: '_blank', rel: 'noopener noreferrer', text: 'Learn more' }));
    log.append(card);
    body.scrollTop = 0;
  }

  async function reloadConfig() {
    if (busy) return;
    const mine = ++seq;
    controller = new AbortController();
    const mineController = controller;
    setBusy(true);
    showText('Loading…', 'cpsc-status');
    try {
      const c = await loadConfig(markupInfo.product, mineController.signal); // same brand check as the initial fetch
      if (mine !== seq) return;
      config = c; product = PRODUCTS.has(c.product) ? c.product : product; label = c.label;
      controller = null;
      setBusy(false);
      renderChrome();
      showWelcome();
      if (isOpen) input.focus();
    } catch {
      if (mine !== seq) return;
      controller = null;
      setBusy(false);
      showError(CONFIG_ERROR, () => reloadConfig());
    }
  }

  async function run(payload) {
    if (busy || !config) return; // never request an answer without a validated configuration
    const mine = ++seq;
    controller = new AbortController();
    const mineController = controller;
    const isQuestion = payload.question !== undefined;
    retryTopic = isQuestion ? null : payload.topic;
    answerError = false;
    setBusy(true);
    showText('Looking that up…', 'cpsc-status');
    try {
      const data = await fetchJson(ANSWER_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }, mineController.signal);
      if (mine !== seq) return; // closed or superseded while in flight
      if (!validAnswer(data)) throw new Error('shape');
      controller = null;
      retryTopic = null;
      setBusy(false);
      if (isQuestion && input.value.trim() === payload.question) input.value = ''; // only the text that was sent
      showResult(data);
    } catch (e) {
      if (mine !== seq) return;
      controller = null;
      setBusy(false);
      answerError = true;
      const msg = e.status === 429 ? 'Too many requests right now. Please wait a moment and try again.'
        : e.status === 400 && isQuestion ? 'That question couldn’t be sent. Shorten it and try again.'
        : 'We couldn’t get an answer right now.';
      // A failed question is retried from the draft still in the input; a topic from its stored id.
      showError(msg, () => { if (busy) return; if (retryTopic) run({ topic: retryTopic }); else submitDraft(); });
    }
  }

  function submitDraft() {
    if (busy || !config) return;
    const q = input.value.trim();
    if (!q) { input.focus(); return; }
    run({ question: q });
  }

  function focusPrimary() {
    if (!config && focusRetry()) return;
    input.focus();
  }

  function open() {
    if (isOpen) { focusPrimary(); return; }
    isOpen = true;
    panel.hidden = false;
    launcher.setAttribute('aria-expanded', 'true');
    root.setAttribute('data-open', '');
    if (!log.childElementCount) showWelcome();
    focusPrimary();
  }
  function close(returnFocus = true) {
    if (!isOpen) return;
    const hadFocus = panel.contains(shadow.activeElement); // before the log is rebuilt, or focus return is lost
    isOpen = false;
    if (busy) {
      seq++; controller?.abort(); controller = null;
      setBusy(false);
      restingState();
    } else if (answerError) {
      restingState();
    }
    retryTopic = null;
    input.value = '';
    panel.hidden = true;
    root.removeAttribute('data-open');
    launcher.setAttribute('aria-expanded', 'false');
    if (returnFocus && hadFocus) launcher.focus();
  }

  launcher.addEventListener('click', () => (isOpen ? close() : open()));
  closeBtn.addEventListener('click', () => close());
  form.addEventListener('submit', (e) => { e.preventDefault(); if (!busy && config) submitDraft(); });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen) { e.stopPropagation(); close(); } });

  renderChrome();
  showWelcome(); // shows the configuration error with a retry action when config is unavailable
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mountSupportChat(), { once: true });
  else mountSupportChat();
}
