/// <reference types="vite/client" />
// App language. The app is written in English; other languages are applied on top of the
// rendered page: every visible text (and placeholder / tooltip) is looked up in a ready-made
// dictionary (src/i18n/<lang>.json, made by tools/i18n/build.cjs), and anything not in it
// (news, recaps, new text) is translated with Google Translate's public endpoint and cached.
// The dictionaries are written with context (where the text is shown and what it means), not word
// for word. Keys may hold placeholders ({0}, {1}...) for numbers, dates and names, so sentences
// built from values are looked up whole. A run of text pieces inside one element ("Put up to ",
// "4", " products side by side.") is joined and looked up as one sentence first.
// Brand, product, chip and architecture names are never translated (see keepCatalogNames).
// Elements with translate="no" or class "notranslate" are left alone.
import { api } from './platform';
import { setUiLocale } from './locale';

/** Languages, most spoken first (total speakers, Ethnologue 2025). English is the default. */
export const LANGS: { code: string; name: string; english: string }[] = [
  { code: 'en', name: 'English', english: 'English' },
  { code: 'zh-CN', name: '中文 (简体)', english: 'Chinese' },
  { code: 'hi', name: 'हिन्दी', english: 'Hindi' },
  { code: 'es', name: 'Español', english: 'Spanish' },
  { code: 'fr', name: 'Français', english: 'French' },
  { code: 'pt', name: 'Português', english: 'Portuguese' },
  { code: 'ru', name: 'Русский', english: 'Russian' },
  { code: 'id', name: 'Bahasa Indonesia', english: 'Indonesian' },
  { code: 'de', name: 'Deutsch', english: 'German' },
  { code: 'ja', name: '日本語', english: 'Japanese' },
  { code: 'tr', name: 'Türkçe', english: 'Turkish' },
  { code: 'vi', name: 'Tiếng Việt', english: 'Vietnamese' },
  { code: 'ko', name: '한국어', english: 'Korean' },
  { code: 'it', name: 'Italiano', english: 'Italian' },
  { code: 'pl', name: 'Polski', english: 'Polish' },
  { code: 'uk', name: 'Українська', english: 'Ukrainian' },
  { code: 'nl', name: 'Nederlands', english: 'Dutch' },
  { code: 'bg', name: 'Български', english: 'Bulgarian' },
];

const dictionaries = import.meta.glob<{ default: Record<string, string> }>('../i18n/*.json');

const ATTRS = ['placeholder', 'title', 'aria-label'];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'NOSCRIPT', 'svg', 'SVG']);
const PHONE = typeof window !== 'undefined' ? window.matchMedia('(max-width: 760px)') : null;

/** Names that stay as they are in every language: makers, chips, architectures, sources. */
const keep = new Set<string>();
const NAME_KEYS = ['maker', 'generation', 'architecture', 'family', 'series', 'brand', 'memory_type', 'socket', 'chipset'];
/** Remember a catalog category's names so they are never sent to the translator. */
export function keepCatalogNames(cat: { items?: Record<string, unknown>[] }) {
  for (const i of cat.items ?? []) {
    if (typeof i.name === 'string') keep.add(i.name);
    for (const k of NAME_KEYS) if (typeof i[k] === 'string') keep.add(i[k] as string);
  }
}

/** Text worth translating: has words, and isn't just a product name, model number or value. */
export function translatable(s: string): boolean {
  const t = s.trim();
  if (t.length < 2 || !/\p{L}{2}/u.test(t)) return false;
  if (keep.has(t)) return false;
  if (/^https?:\/\//.test(t)) return false;
  // "GeForce RTX 5070 Laptop GPU", "DDR5-6000 2x16GB", "Ryzen 7 9800X3D": every word capitalised or a number.
  if (/\d/.test(t) && t.split(/\s+/).every((w) => /^[^\p{Ll}]/u.test(w) || /\d/.test(w))) return false;
  return true;
}

let lang = 'en';
let dict: Record<string, string> = {};
let cache: Record<string, string> = {};
const orig = new WeakMap<Node, string>(); // text node -> its English text
const applied = new WeakMap<Node, string>(); // text node -> what we wrote into it
const attrOrig = new WeakMap<Element, Record<string, string>>();
const attrApplied = new WeakMap<Element, Record<string, string>>();
let observer: MutationObserver | null = null;
const pending = new Set<string>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

// v2: the old cache held word-for-word machine translations of interface texts; start fresh.
const cacheKey = (l: string) => `hwt-i18n2-${l}`;
function loadCache(l: string) {
  try {
    return JSON.parse(localStorage.getItem(cacheKey(l)) || '{}');
  } catch {
    return {};
  }
}
function saveCache() {
  try {
    const keys = Object.keys(cache);
    if (keys.length > 4000) cache = Object.fromEntries(keys.slice(-3000).map((k) => [k, cache[k]]));
    localStorage.setItem(cacheKey(lang), JSON.stringify(cache));
  } catch {
    /* storage full */
  }
}

/** Phones show "Laptop" where wider screens say "Laptop GPU". */
const shorten = (s: string) => (PHONE?.matches ? s.replace(/\bLaptop GPU\b/g, 'Laptop') : s);

/** Dictionary keys with placeholders, compiled to patterns: "in {0} days" -> /^in (.+?) days$/. */
let templates: { re: RegExp; key: string }[] = [];
function compileTemplates() {
  const esc = (x: string) => x.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  templates = Object.keys(dict)
    .filter((k) => /\{\d\}/.test(k))
    .map((key) => ({ key, re: new RegExp('^' + key.split(/(\{\d\})/).map((p) => (/^\{\d\}$/.test(p) ? '(.+?)' : esc(p))).join('') + '$', 's') }))
    .sort((a, b) => b.key.length - a.key.length); // most specific first
}
/** A value inside a sentence: translate it too when the dictionary knows it (e.g. a country). */
const inner = (v: string): string => dict[v.trim()] ?? (v.trim() ? fromTemplate(v.trim()) : undefined) ?? v;
function fromTemplate(core: string): string | undefined {
  for (const t of templates) {
    const m = core.match(t.re);
    if (!m) continue;
    const order = [...t.key.matchAll(/\{(\d)\}/g)].map((x) => +x[1]);
    const vals: Record<number, string> = {};
    order.forEach((n, i) => (vals[n] = inner(m[i + 1])));
    return dict[t.key].replace(/\{(\d)\}/g, (_, n) => vals[+n] ?? '');
  }
  return undefined;
}

function lookup(text: string): string | null {
  const core = text.trim();
  if (lang === 'en' || !translatable(core)) return null;
  const hit = dict[core] ?? fromTemplate(core) ?? cache[core];
  if (hit === undefined) {
    if (core.length <= 4000) {
      pending.add(core);
      scheduleFlush();
    }
    return null;
  }
  const lead = text.match(/^\s*/)![0];
  const tail = text.match(/\s*$/)![0];
  return lead + hit + tail;
}

function skipped(el: Element | null): boolean {
  for (let e = el; e; e = e.parentElement) {
    if (SKIP_TAGS.has(e.tagName)) return true;
    if (e.getAttribute('translate') === 'no' || e.classList.contains('notranslate')) return true;
  }
  return false;
}

/** The run of text nodes next to each other that this node belongs to (React splits "a {n} b"). */
function textRun(node: Text): Text[] {
  let a: ChildNode = node;
  while (a.previousSibling?.nodeType === Node.TEXT_NODE) a = a.previousSibling;
  const run: Text[] = [];
  for (let n: ChildNode | null = a; n?.nodeType === Node.TEXT_NODE; n = n.nextSibling) run.push(n as Text);
  return run;
}
const englishOf = (n: Text) => (applied.get(n) === n.nodeValue ? orig.get(n) : n.nodeValue) ?? '';

/** Translate a split sentence as a whole: the first piece gets the sentence, the rest are emptied. */
function doRun(run: Text[]): boolean {
  if (lang === 'en') return false;
  const whole = run.map(englishOf).join('');
  const core = whole.trim();
  if (!translatable(core)) return false;
  const hit = dict[core] ?? fromTemplate(core) ?? cache[core];
  if (hit === undefined) {
    // Not known yet: have the whole sentence translated (never the loose pieces); English until then.
    if (core.length <= 4000) {
      pending.add(core);
      scheduleFlush();
    }
    return true;
  }
  const lead = whole.match(/^\s*/)![0];
  const tail = whole.match(/\s*$/)![0];
  run.forEach((n, i) => {
    if (!orig.has(n) || applied.get(n) !== n.nodeValue) orig.set(n, n.nodeValue ?? '');
    const v = i === 0 ? shorten(lead + hit + tail) : '';
    applied.set(n, v);
    n.nodeValue = v;
  });
  return true;
}

function doText(node: Text) {
  const cur = node.nodeValue ?? '';
  if (applied.get(node) === cur) return; // our own write
  orig.set(node, cur);
  if (skipped(node.parentElement)) return;
  const run = textRun(node);
  if (run.length > 1 && doRun(run)) return;
  const out = shorten(lookup(cur) ?? cur);
  if (out !== cur) {
    applied.set(node, out);
    node.nodeValue = out;
  } else applied.delete(node);
}

function doAttrs(el: Element) {
  if (skipped(el)) return;
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v === null) continue;
    const ap = attrApplied.get(el) ?? {};
    if (ap[a] === v) continue;
    const o = attrOrig.get(el) ?? {};
    o[a] = v;
    attrOrig.set(el, o);
    const out = lookup(v);
    if (out !== null && out !== v) {
      ap[a] = out;
      attrApplied.set(el, ap);
      el.setAttribute(a, out);
    }
  }
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return doText(root as Text);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const el = root as Element;
  if (SKIP_TAGS.has(el.tagName)) return;
  doAttrs(el);
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) doText(n as Text);
    else doAttrs(n as Element);
  }
}

/** Put every node back to its English text. */
function restore() {
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) {
      const o = orig.get(n);
      if (o !== undefined && applied.get(n) === n.nodeValue) {
        applied.delete(n);
        n.nodeValue = o;
      }
    } else {
      const el = n as Element;
      const o = attrOrig.get(el);
      const ap = attrApplied.get(el);
      if (o && ap) for (const a of Object.keys(ap)) if (el.getAttribute(a) === ap[a]) el.setAttribute(a, o[a]);
      attrApplied.delete(el);
    }
  }
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(flush, 250);
}

/**
 * Hardware terms Google Translate gets wrong without context ("wafer supply" -> waffles, "fab" ->
 * fabulous, "CPU cooler" -> "colder"). Before a text goes to the translator each term becomes a
 * placeholder, and afterwards the placeholder becomes the right word for the language. `keep` terms
 * stay in English in every language, as tech press writes them (chiplet, tape-out, binning).
 * Words with an everyday meaning (die, cooler) are only matched next to a hardware word.
 */
type Term = { re: RegExp; t?: Record<string, string>; keep?: boolean };
const L = (bg: string, ru: string, uk: string, pl: string, de: string, fr: string, es: string, it: string, nl: string, pt: string, ja: string, zh: string, ko: string, tr: string, vi: string, id: string, hi: string) =>
  ({ bg, ru, uk, pl, de, fr, es, it, nl, pt, ja, 'zh-CN': zh, ko, tr, vi, id, hi });
const HW = String.raw`(?:CPU|GPU|APU|NPU|SoC|I\/O|IO|compute|base|graphics|memory|cache|silicon|HBM|logic)`;
const COOL = String.raw`(?:CPU|AIO|air|liquid|water|tower|stock|boxed|low-profile|single-tower|dual-tower)`;
const GLOSSARY: Term[] = [
  { re: /\bwafers\b/gi, t: L('силициеви пластини', 'кремниевые пластины', 'кремнієві пластини', 'wafle krzemowe', 'Wafer', 'wafers', 'obleas', 'wafer', 'wafers', 'wafers', 'ウェハー', '晶圆', '웨이퍼', 'yonga plakaları', 'tấm wafer', 'wafer', 'वेफर') },
  { re: /\bwafer\b/gi, t: L('силициеви пластини', 'кремниевых пластин', 'кремнієвих пластин', 'wafli krzemowych', 'Wafer', 'wafers', 'obleas', 'wafer', 'wafer', 'wafers', 'ウェハー', '晶圆', '웨이퍼', 'yonga plakası', 'tấm wafer', 'wafer', 'वेफर') },
  { re: /\bfabs\b/gi, t: L('фабрики', 'фабрики', 'фабрики', 'fabryki', 'Fabs', 'usines', 'fábricas', 'fabbriche', 'fabs', 'fábricas', '工場', '晶圆厂', '팹', 'fabrikalar', 'nhà máy', 'pabrik', 'फ़ैब') },
  { re: /\bfab\b(?![-\w])/gi, t: L('фабрика', 'фабрика', 'фабрика', 'fabryka', 'Fab', 'usine', 'fábrica', 'fabbrica', 'fab', 'fábrica', '工場', '晶圆厂', '팹', 'fabrika', 'nhà máy', 'pabrik', 'फ़ैब') },
  { re: new RegExp(String.raw`(?<=\b${HW}[- ])dies\b|\bdies(?=[- ](?:sizes?|shots?|areas?)\b)`, 'gi'), t: L('кристали', 'кристаллы', 'кристали', 'die', 'Dies', 'dies', 'dies', 'die', 'dies', 'dies', 'ダイ', '芯片裸片', '다이', 'die', 'die', 'die', 'डाई') },
  { re: new RegExp(String.raw`(?<=\b${HW}[- ])die\b|\bdie(?=[- ](?:sizes?|shots?|areas?)\b)`, 'gi'), t: L('кристал', 'кристалл', 'кристал', 'die', 'Die', 'die', 'die', 'die', 'die', 'die', 'ダイ', '芯片裸片', '다이', 'die', 'die', 'die', 'डाई') },
  { re: new RegExp(String.raw`(?<=\b${COOL}[- ])coolers\b`, 'gi'), t: L('охладители', 'кулеры', 'кулери', 'chłodzenia', 'Kühler', 'refroidisseurs', 'disipadores', 'dissipatori', 'koelers', 'coolers', 'クーラー', '散热器', '쿨러', 'soğutucular', 'tản nhiệt', 'pendingin', 'कूलर') },
  { re: new RegExp(String.raw`(?<=\b${COOL}[- ])cooler\b`, 'gi'), t: L('охладител', 'кулер', 'кулер', 'chłodzenie', 'Kühler', 'refroidisseur', 'disipador', 'dissipatore', 'koeler', 'cooler', 'クーラー', '散热器', '쿨러', 'soğutucu', 'tản nhiệt', 'pendingin', 'कूलर') },
  { re: /\bchiplets?\b/gi, keep: true },
  { re: /\btap(?:e|ed|es|ing)[- ]outs?\b|\btape[- ]?outs?\b/gi, keep: true },
  { re: /\bbinning\b|\bbinned\b/gi, keep: true },
];

async function gt(text: string, to: string): Promise<string> {
  const subs: string[] = [];
  let q = text;
  for (const g of GLOSSARY) {
    const word = g.t?.[to];
    if (!word && !g.keep) continue;
    q = q.replace(g.re, (m) => `ZQX${subs.push(word ?? m) - 1}Q`);
  }
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${to}&dt=t&q=${encodeURIComponent(q)}`;
  const j = JSON.parse(await api.fetchText(url));
  const out = (j[0] as [string][]).map((p) => p[0]).join('');
  return subs.length ? out.replace(/ZQX\s*(\d+)\s*Q/gi, (m, n) => subs[Number(n)] ?? m) : out;
}

/** Translate the queued texts in batches (one line each) and re-apply them to the page. */
async function flush() {
  flushTimer = null;
  const to = lang;
  const items = [...pending].filter((s) => !(s in cache) && !(s in dict));
  pending.clear();
  if (!items.length || to === 'en') return;
  const batches: string[][] = [];
  let cur: string[] = [];
  let len = 0;
  for (const s of items) {
    if (cur.length && (len + s.length > 1500 || cur.length >= 40)) {
      batches.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(s);
    len += s.length + 1;
  }
  if (cur.length) batches.push(cur);
  for (const b of batches) {
    if (lang !== to) return;
    try {
      const multi = b.some((s) => s.includes('\n'));
      let out: string[] | null = null;
      if (!multi && b.length > 1) {
        const lines = (await gt(b.join('\n'), to)).split('\n');
        if (lines.length === b.length) out = lines;
      }
      if (!out) out = await Promise.all(b.map((s) => gt(s, to)));
      const cap = (src: string, t: string) => (/^\p{Lu}/u.test(src) && /^\p{Ll}/u.test(t) ? t[0].toUpperCase() + t.slice(1) : t);
      b.forEach((s, i) => (cache[s] = cap(s, out![i].trim()) || s));
    } catch {
      b.forEach((s) => (cache[s] = cache[s] ?? s)); // offline or rate-limited: keep English for now
      setTimeout(() => b.forEach((s) => delete cache[s]), 60_000);
    }
  }
  if (lang !== to) return;
  saveCache();
  walk(document.body);
}

function observe() {
  observer?.disconnect();
  observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') doText(r.target as Text);
      else if (r.type === 'attributes') doAttrs(r.target as Element);
      else r.addedNodes.forEach(walk);
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

/** Switch the whole app to a language ('en' = English, no translation). */
export async function setLanguage(code: string) {
  const next = LANGS.some((l) => l.code === code) ? code : 'en';
  if (next === lang && observer) return;
  restore();
  lang = next;
  setUiLocale(next);
  document.documentElement.lang = next;
  try {
    localStorage.setItem('hwt-lang', next);
  } catch {
    /* ignore */
  }
  dict = {};
  cache = next === 'en' ? {} : loadCache(next);
  if (next !== 'en') {
    const load = dictionaries[`../i18n/${next}.json`];
    if (load) dict = (await load().catch(() => ({ default: {} }))).default;
  }
  compileTemplates();
  if (lang !== next) return;
  walk(document.body);
  observe();
  listeners.forEach((f) => f());
}

export const currentLanguage = () => lang;
export function onLanguage(f: () => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}

// Phones: re-apply the "Laptop" short form when the screen size changes.
PHONE?.addEventListener('change', () => {
  restore();
  walk(document.body);
});
