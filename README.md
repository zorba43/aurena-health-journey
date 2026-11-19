# AURENA — Health Journeys to Antalya

A static, build-free booking flow for international patients (UK, DE, RU first): choose a treatment, specialist, dates, recovery hotel and optional experiences, then send a **Treatment Passport** as a free pre-consultation request.

> **Demo content.** Doctors, hotels, prices, activities, suitability rules and trust figures are placeholders and are marked `DEMO` in the UI and `"demo": true` in the data. Replace them with real, approved content before going live.

## Run locally

```bash
npx serve -l 4321 .
# open http://localhost:4321
```

Any static host works (GitHub Pages, Netlify, Vercel, S3…). There is no build step.

## Structure

```
index.html            SPA shell (intro, journey map, stage, footer, icon sprite)
config.js             form endpoint, WhatsApp number, currency, languages, legal placeholders
css/                  tokens, base, intro, map, steps, dates, hotel, activities, summary
js/app.js             bootstrap, routing, transitions, global UI
js/router.js          hash routing (#treatment … #summary) + step guards
js/store.js           localStorage state "healthJourney"
js/i18n.js            EN/DE/TR/RU, CLDR plurals, RTL-ready
js/data.js            JSON loader, estimate, timeline, activity suitability & scheduling
js/components/        journey map, carousel (Swiper), calendar, modal, flags, step shell
js/steps/             intro, treatment, doctor, dates, hotel, activities, summary
data/*.json           treatments, doctors, hotels, activities
data/i18n/*.json      UI strings per language
```

## Configuration

Edit `config.js`:

- `formEndpoint` — Formspree / webhook URL. Empty = demo mode (nothing is sent).
- `whatsappNumber` — coordinator number, digits only.
- `languages` — add `'ar'` once `data/i18n/ar.json` and content translations exist (RTL is handled automatically).
- `legal` — company name, health-tourism authorization number, address.

## Content

- **Treatments** — `data/treatments.json`. `showPrice: false` hides the starting price; `recommendedStayNights` drives the suggested departure; `operationDay` positions the procedure in the timeline.
- **Activities** — `data/activities.json`. Per-treatment `rules`: `"any"`, `"before"` / `{ "before": N }` (at least N days before the procedure), `{ "after": N }`, `"no"`. **These rules must be reviewed by the clinic's physicians.**

## Intro video

`?record` opens the intro with a paused, seekable GSAP timeline (`window.__introTL`) for frame-by-frame rendering to MP4.
