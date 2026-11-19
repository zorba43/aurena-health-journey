// Minimal inline SVG flags (emoji flags do not render on Windows).
const F = {
  tr: '<rect width="30" height="20" fill="#E30A17"/><circle cx="11" cy="10" r="5" fill="#fff"/><circle cx="12.3" cy="10" r="4" fill="#E30A17"/><path fill="#fff" d="M16.2 10l3.6-1.2-2.2 3.1V8.1l2.2 3.1z"/>',
  en: '<rect width="30" height="20" fill="#012169"/><path d="M0 0l30 20M30 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0l30 20M30 0L0 20" stroke="#C8102E" stroke-width="1.6"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6"/><path d="M15 0v20M0 10h30" stroke="#C8102E" stroke-width="3.4"/>',
  de: '<rect width="30" height="20" fill="#FFCE00"/><rect width="30" height="13.33" fill="#DD0000"/><rect width="30" height="6.67" fill="#000"/>',
  ru: '<rect width="30" height="20" fill="#D52B1E"/><rect width="30" height="13.33" fill="#0039A6"/><rect width="30" height="6.67" fill="#fff"/>',
  fr: '<rect width="30" height="20" fill="#EF4135"/><rect width="20" height="20" fill="#fff"/><rect width="10" height="20" fill="#0055A4"/>',
  ar: '<rect width="30" height="20" fill="#006C35"/><path d="M8 8.5h14M8 11h14" stroke="#fff" stroke-width=".9"/><path d="M9 14h12" stroke="#fff" stroke-width=".7"/>'
};
const NAMES = { tr: 'Türkçe', en: 'English', de: 'Deutsch', ru: 'Русский', fr: 'Français', ar: 'العربية' };

export function flag(code, size = 20) {
  return `<span class="flag" title="${NAMES[code] || code}"><svg width="${size}" height="${Math.round(size * 2 / 3)}" viewBox="0 0 30 20" role="img" aria-label="${NAMES[code] || code}">${F[code] || ''}</svg></span>`;
}
export const langName = (c) => NAMES[c] || c;
