// AURENA — application bootstrap: i18n, data, routing, transitions, global UI.
import { store, flags } from './store.js';
import { initI18n, setLang, t, lang, LANG_NAMES, L } from './i18n.js';
import { loadData, getTreatment, getSub, getDoctor, getHotel, getRoom, nights, getActivity } from './data.js';
import { STEPS, currentView, canEnter, firstIncomplete, go, nextStep, prevStep, isComplete } from './router.js';
import { mountJourneyMap, updateJourneyMap } from './components/journeyMap.js';
import { openModal } from './components/modal.js';
import { $, $$, dur, reducedMotion } from './utils.js';
import { playIntro } from './steps/intro.js';
import * as treatmentStep from './steps/treatment.js';
import * as doctorStep from './steps/doctor.js';
import * as datesStep from './steps/dates.js';
import * as hotelStep from './steps/hotel.js';
import * as activitiesStep from './steps/activities.js';
import * as summaryStep from './steps/summary.js';

const cfg = window.AURENA_CONFIG;
const MODULES = { treatment: treatmentStep, doctor: doctorStep, dates: datesStep, hotel: hotelStep, activities: activitiesStep, summary: summaryStep };
const stage = document.getElementById('stage');
let active = null; // { view, el, api }

/* ------------------------------------------------------------------ */
/* Tint — the ambient background follows the selected treatment.       */
/* ------------------------------------------------------------------ */
export function applyTint() {
  const tr = getTreatment(store.get().treatment?.id);
  document.documentElement.style.setProperty('--tint', tr?.tint || '#f3eadf');
}

/* ------------------------------------------------------------------ */
/* Rendering & transitions                                              */
/* ------------------------------------------------------------------ */
function makeCtx(view) {
  return {
    view,
    next() { const n = nextStep(view); if (n) go(n); },
    back() { go(prevStep(view)); },
    go,
    setNext(enabled, hint = '') {
      const el = active?.el;
      if (!el) return;
      const btn = $('.step__next', el);
      if (btn) btn.disabled = !enabled;
      const h = $('.step__hint', el);
      if (h) h.textContent = hint;
    },
    refreshMap: () => updateJourneyMap(view)
  };
}

function renderView(view) {
  document.body.dataset.view = view;
  updateJourneyMap(view);
  applyTint();

  if (view === 'welcome') {
    const leaving = active;
    active = null;
    if (leaving) { leaving.api?.destroy?.(); leaving.el.remove(); }
    $('#cta-continue').hidden = !store.get().treatment;
    $('#cta-continue').href = `#${store.get().lastStep || firstIncomplete()}`;
    window.scrollTo(0, 0);
    return;
  }

  store.set({ lastStep: view });
  const mod = MODULES[view];
  const ctx = makeCtx(view);
  const api = mod.render(ctx);
  const el = api.el;
  const leaving = active;
  active = { view, el, api };

  $('.step__back', el)?.addEventListener('click', () => ctx.back());
  $('.step__next', el)?.addEventListener('click', () => (api.onNext ? api.onNext() : ctx.next()));

  const goingForward = leaving ? STEPS.indexOf(view) > STEPS.indexOf(leaving.view) : true;
  const enterNew = () => {
    stage.appendChild(el);
    window.scrollTo({ top: 0, behavior: 'auto' });
    api.mounted?.();
    if (window.gsap) {
      gsap.fromTo(el.querySelector('.step__head'),
        { autoAlpha: 0, y: 24 },
        { autoAlpha: 1, y: 0, duration: dur(0.8), ease: 'power3.out' });
      gsap.fromTo(el.querySelector('.step__body'),
        { autoAlpha: 0, scale: goingForward ? 0.94 : 1.04, filter: 'blur(6px)', transformPerspective: 1200 },
        { autoAlpha: 1, scale: 1, filter: 'blur(0px)', duration: dur(0.9), ease: 'power3.out', delay: dur(0.1),
          clearProps: 'filter,transform' });
    }
    api.enter?.();
    stage.focus({ preventScroll: true });
  };

  if (leaving && window.gsap && !reducedMotion()) {
    leaving.api?.destroy?.();
    gsap.to(leaving.el, {
      autoAlpha: 0, scale: goingForward ? 1.03 : 0.97, filter: 'blur(6px)', duration: 0.35, ease: 'power2.in',
      onComplete: () => { leaving.el.remove(); enterNew(); }
    });
  } else {
    if (leaving) { leaving.api?.destroy?.(); leaving.el.remove(); }
    enterNew();
  }
}

function onRoute() {
  const view = currentView();
  if (view !== 'welcome' && !canEnter(view)) {
    go(firstIncomplete(), { replace: true });
    return;
  }
  renderView(view);
}

/* ------------------------------------------------------------------ */
/* Global UI                                                            */
/* ------------------------------------------------------------------ */
function setupLangSwitcher() {
  const btn = $('#lang-btn');
  const menu = $('#lang-menu');
  const draw = () => {
    $('.lang__current', btn).textContent = lang().toUpperCase();
    menu.innerHTML = cfg.languages.map((l) =>
      `<li><button type="button" role="option" data-lang="${l}" aria-selected="${l === lang()}">${LANG_NAMES[l] || l}<small>${l.toUpperCase()}</small></button></li>`).join('');
  };
  draw();
  const toggle = (open) => { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); toggle(menu.hidden); });
  document.addEventListener('click', () => toggle(false));
  menu.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-lang]');
    if (!b) return;
    toggle(false);
    await setLang(b.dataset.lang);
    draw();
  });
  document.addEventListener('langchange', () => {
    draw();
    updateFooter();
    updateWhatsApp();
    // Re-render the current step in the new language.
    if (active) { const v = active.view; active.api?.destroy?.(); active.el.remove(); active = null; renderView(v); }
    else updateJourneyMap(currentView());
  });
}

export function whatsappSummary() {
  const s = store.get();
  const tr = getTreatment(s.treatment?.id);
  const lines = [t('wa.greeting')];
  if (tr) lines.push(`• ${t('map.treatment')}: ${L(tr.name)}${getSub(tr, s.treatment.sub) ? ' — ' + L(getSub(tr, s.treatment.sub).name) : ''}`);
  const d = getDoctor(s.doctor);
  if (d) lines.push(`• ${t('map.doctor')}: ${d.name} (demo)`);
  if (s.dateIn && s.dateOut) lines.push(`• ${t('map.dates')}: ${s.dateIn} → ${s.dateOut} (${t('map.nightsShort', { n: nights(s) })})`);
  const h = getHotel(s.hotel);
  const r = getRoom(h, s.room);
  if (h) lines.push(`• ${t('map.hotel')}: ${h.name}${r ? ' — ' + L(r.name) : ''}`);
  if (s.treatment) lines.push(`• ${t('dates.travellers')}: ${s.travellers.patients} + ${s.travellers.companions}`);
  if (s.treatment) lines.push(`• ${t('hotel.transfer')}: ${s.transfer ? t('common.yes') : t('common.no')}`);
  const acts = (s.activities || []).map(getActivity).filter(Boolean);
  if (acts.length) lines.push(`• ${t('map.activities')}: ${acts.map((a) => L(a.name)).join(', ')}`);
  return lines.join('\n');
}

export function waLink(text) {
  return `https://wa.me/${cfg.whatsappNumber}?text=${encodeURIComponent(text)}`;
}

function updateWhatsApp() {
  const a = $('#wa-fab');
  a.href = waLink(store.get().treatment ? whatsappSummary() : t('wa.greeting'));
  a.setAttribute('aria-label', t('wa.fab'));
}

function updateFooter() {
  $('#footer-license').textContent = cfg.legal.healthTourismLicenseNo;
  $('#footer-company').textContent = `${cfg.legal.companyName} · ${cfg.legal.address}`;
  $('#year').textContent = new Date().getFullYear();
}

function setupLegal() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-legal]');
    if (!b) return;
    const key = b.dataset.legal;
    const paras = t(`legal.${key}.body`);
    openModal({
      title: t(`legal.${key}.title`),
      html: `<p><em class="demo-tag">DEMO</em> ${t('legal.placeholderNote')}</p>${(Array.isArray(paras) ? paras : [paras]).map((p) => `<p>${p}</p>`).join('')}`
    });
  });
}

function setupCookies() {
  const box = $('#cookie');
  const show = () => { box.hidden = false; if (window.gsap) gsap.fromTo(box, { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: dur(0.5) }); };
  if (!flags.get('cookieConsent')) setTimeout(show, flags.get('introSeen') ? 600 : 5200);
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cookie]');
    if (!b) return;
    flags.set('cookieConsent', b.dataset.cookie);
    box.hidden = true;
  });
  $('#cookie-reopen').addEventListener('click', show);
}

function hintWhatsApp() {
  // Briefly reveal the coordinator bubble once per session to make the help visible.
  try { if (sessionStorage.getItem('aurena:waHint')) return; sessionStorage.setItem('aurena:waHint', '1'); } catch { return; }
  const fab = $('#wa-fab');
  setTimeout(() => { fab.classList.add('is-hinting'); setTimeout(() => fab.classList.remove('is-hinting'), 4200); }, 7000);
}

/* ------------------------------------------------------------------ */
/* Boot                                                                 */
/* ------------------------------------------------------------------ */
async function boot() {
  await Promise.all([initI18n(), loadData()]);
  updateFooter();
  setupLangSwitcher();
  setupLegal();
  setupCookies();
  mountJourneyMap($('#journey-map'), (step) => go(step));
  store.subscribe(() => { updateWhatsApp(); });
  updateWhatsApp();
  hintWhatsApp();

  window.addEventListener('hashchange', onRoute);
  onRoute();
  document.body.classList.remove('is-loading');
  if (currentView() === 'welcome') playIntro();
  else flags.set('introSeen', '1');
}

function whenLibs() {
  // gsap/swiper are deferred classic scripts; modules run after them, but guard anyway.
  return new Promise((res) => {
    if (window.gsap && window.Swiper) return res();
    window.addEventListener('DOMContentLoaded', () => res(), { once: true });
    setTimeout(res, 1500);
  });
}

whenLibs().then(boot).catch((err) => {
  console.error(err);
  document.body.classList.remove('is-loading');
  $('#stage').innerHTML = `<p style="padding:120px 24px;text-align:center">Sorry — the page could not load. Please refresh.</p><!-- ${String(err && err.stack || err).replace(/--/g, "")} -->`;
});

export { isComplete };
