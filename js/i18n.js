// Internationalisation: UI strings from data/i18n/{lang}.json, content fields as { en, de, tr } objects.
// RTL-ready: languages listed in config.rtlLanguages switch <html dir="rtl">.
import { store } from './store.js';

const cfg = window.AURENA_CONFIG;
const cache = {};
let dict = {};
let fallback = {};
let current = cfg.defaultLanguage;

export const LANG_NAMES = { en: 'English', de: 'Deutsch', tr: 'Türkçe', ru: 'Русский', ar: 'العربية' };
export const LOCALES = { en: 'en-GB', de: 'de-DE', tr: 'tr-TR', ru: 'ru-RU', ar: 'ar' };

async function load(lang) {
  if (cache[lang]) return cache[lang];
  const res = await fetch(`data/i18n/${lang}.json`);
  if (!res.ok) throw new Error('i18n load failed: ' + lang);
  cache[lang] = await res.json();
  return cache[lang];
}

function lookup(obj, key) {
  return key.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), obj);
}

/** Translate a UI key. Supports {var} interpolation and {n|one|other} plurals. */
export function t(key, vars = {}) {
  let s = lookup(dict, key);
  if (s === undefined) s = lookup(fallback, key);
  if (s === undefined) return key;
  if (typeof s !== 'string') return s;
  // Plurals: {n|one|other} or, for Slavic languages, {n|one|few|many} (CLDR categories via Intl.PluralRules).
  const rules = new Intl.PluralRules(LOCALES[current] || 'en');
  return s
    .replace(/\{(\w+)\|([^}]*)\}/g, (_, v, forms) => {
      const f = forms.split('|');
      const cat = rules.select(Number(vars[v]));
      if (f.length >= 3) return cat === 'one' ? f[0] : cat === 'few' ? f[1] : f[2];
      return cat === 'one' ? f[0] : f[1];
    })
    .replace(/\{(\w+)\}/g, (_, v) => (vars[v] !== undefined ? vars[v] : `{${v}}`));
}

/** Pick the current language from a content field like { en, de, tr }. */
export function L(field) {
  if (field == null) return '';
  if (typeof field === 'string') return field;
  return field[current] ?? field.en ?? Object.values(field)[0] ?? '';
}

export const lang = () => current;
export const locale = () => LOCALES[current] || 'en-GB';

export function formatMoney(v) {
  return new Intl.NumberFormat(locale(), { style: 'currency', currency: cfg.currency, maximumFractionDigits: 0 }).format(v);
}
export function formatDate(iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(locale(), opts).format(new Date(y, m - 1, d));
}

export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    el.dataset.i18nAttr.split(';').forEach((pair) => {
      const [attr, key] = pair.split(':');
      if (attr && key) el.setAttribute(attr.trim(), t(key.trim()));
    });
  });
}

function detect() {
  const saved = store.get().lang;
  if (saved && cfg.languages.includes(saved)) return saved;
  const nav = (navigator.languages || [navigator.language || 'en']).map((l) => l.slice(0, 2).toLowerCase());
  return nav.find((l) => cfg.languages.includes(l)) || cfg.defaultLanguage;
}

export async function initI18n() {
  fallback = await load(cfg.defaultLanguage);
  await setLang(detect(), { silent: true });
}

export async function setLang(next, { silent = false } = {}) {
  if (!cfg.languages.includes(next)) next = cfg.defaultLanguage;
  try {
    dict = await load(next);
  } catch (err) {
    console.warn(err);
    next = cfg.defaultLanguage;
    dict = fallback;
  }
  current = next;
  const html = document.documentElement;
  html.lang = next;
  html.dir = cfg.rtlLanguages.includes(next) ? 'rtl' : 'ltr';
  applyStatic();
  if (store.get().lang !== next) store.set({ lang: next });
  if (!silent) document.dispatchEvent(new CustomEvent('langchange', { detail: next }));
}
