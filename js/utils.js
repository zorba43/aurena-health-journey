// Shared helpers.
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Duration helper — shortens every animation when reduced motion is requested. */
export const dur = (s) => (reducedMotion() ? 0.01 : s);

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const icon = (id, size = 18, cls = '') =>
  `<svg class="${cls}" width="${size}" height="${size}" aria-hidden="true"><use href="#${id}"/></svg>`;

// Date helpers on plain 'YYYY-MM-DD' strings (timezone safe).
export const toISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (iso, n) => { const d = fromISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
export const diffDays = (a, b) => Math.round((fromISO(b) - fromISO(a)) / 86400000);
export const todayISO = () => toISO(new Date());

let toastTimer;
export function toast(msg, ms = 2600) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), ms);
}

/** Tiny deterministic PRNG for generated artwork. */
export function seeded(seed) {
  let s = 0;
  for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/**
 * Scroll so that `el` sits fully between the sticky header/journey map and the sticky action bar.
 * Prefers showing the element's top when it is taller than the free area.
 */
export function revealSafely(el) {
  if (!el) return;
  const top = (document.querySelector('.jmap')?.getBoundingClientRect().bottom || 64) + 12;
  const bottom = window.innerHeight - (document.querySelector('.step__bar')?.offsetHeight || 80) - 12;
  const r = el.getBoundingClientRect();
  let delta = 0;
  if (r.height > bottom - top || r.top < top) delta = r.top - top;
  else if (r.bottom > bottom) delta = r.bottom - bottom;
  if (Math.abs(delta) > 2) window.scrollBy({ top: delta, behavior: reducedMotion() ? 'auto' : 'smooth' });
}
