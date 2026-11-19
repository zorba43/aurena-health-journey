/**
 * AURENA — site configuration.
 * Edit these values without touching the application code.
 */
window.AURENA_CONFIG = {
  brand: 'AURENA',
  tagline: 'International Beauty and Medical',

  // Form submission endpoint (Formspree, Make/Zapier webhook, own API …).
  // Leave empty to run in demo mode (the request is only shown, never sent).
  formEndpoint: '',

  // Patient coordinator WhatsApp number in international format, digits only.
  // PLACEHOLDER — replace with the real number.
  whatsappNumber: '900000000000',

  // Currency used for the estimated package.
  currency: 'EUR',

  // Flat demo price for VIP transfers (airport ↔ hotel ↔ clinic, full stay).
  transferPrice: 180,

  // Estimated package range multiplier (lower bound × this = upper bound).
  estimateSpread: 1.25,

  // Supported languages. Add 'ar' (RTL) here once data/i18n/ar.json and content translations exist.
  languages: ['en', 'de', 'tr', 'ru'],
  rtlLanguages: ['ar'],
  defaultLanguage: 'en',

  // Legal placeholders — replace with real data.
  legal: {
    companyName: '[Company legal name]',
    healthTourismLicenseNo: '[Ministry of Health — Health Tourism Authorization No. ______]',
    address: '[Address, Antalya, Türkiye]'
  }
};
