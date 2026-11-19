// Step 2 — specialist carousel (filtered by treatment), profile modal and "seal" confirmation.
import { t, L } from '../i18n.js';
import { store } from '../store.js';
import { getTreatment, getSub, doctorsFor, getDoctor } from '../data.js';
import { stepShell } from '../components/stepShell.js';
import { carouselMarkup, initCarousel } from '../components/carousel.js';
import { openModal } from '../components/modal.js';
import { flag, langName } from '../components/flags.js';
import { $, $$, icon, dur, esc, reducedMotion } from '../utils.js';

const TINTS = ['#ece3d4', '#e3ebe6', '#efe5dc', '#e6e9ec', '#f0e8de', '#e8e4dc'];

/** Anonymous classical line-portrait — deliberately not a real person. */
function portrait(seed) {
  const tint = TINTS[seed % TINTS.length];
  const flip = seed % 2 ? 'scale(-1,1) translate(-200,0)' : '';
  return `<svg class="dportrait" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="--tint:${tint}">
    <rect width="200" height="200" fill="${tint}"/>
    <circle cx="100" cy="88" r="70" fill="#fffaf2" opacity=".55"/>
    <g transform="${flip}" fill="none" stroke="#9c7a42" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M78 64c0-18 12-30 26-30 16 0 26 12 26 28 0 6-1 10-3 14 2 4 3 8 1 12-2 3-4 4-6 4-2 10-8 18-16 21-10 3-20-2-25-10"/>
      <path d="M78 64c-3 2-4 7-2 11 2 3 4 4 6 4"/>
      <path d="M86 112c0 6-1 10-4 14M114 110c0 7 1 12 4 16"/>
      <path d="M40 200c4-30 22-46 44-54 8 8 24 8 32 0 22 8 40 24 44 54"/>
      <path d="M84 146l16 22 16-22" opacity=".7"/>
    </g>
  </svg>`;
}

function flags(langs) { return `<span class="flags">${langs.map((l) => flag(l)).join('')}</span>`; }

function card(d, i, selectedId) {
  const sel = d.id === selectedId;
  return `
  <div class="swiper-slide dslide" data-id="${d.id}">
    <article class="pcard dcard ${sel ? 'is-selected' : ''}" aria-label="${esc(d.name)}">
      <div class="dcard__portrait">
        ${portrait(i)}
        <em class="demo-tag dcard__demo">DEMO · ${d.code}</em>
        <span class="pcard__check">${icon('i-check', 16)}</span>
        ${sel ? sealSvg() : ''}
      </div>
      <div class="pcard__body">
        <p class="dcard__spec">${L(d.specialty)}</p>
        <h2 class="pcard__title">${esc(d.name)}</h2>
        <ul class="dcard__facts">
          <li>${icon('i-award', 16)}${t('doctor.years', { n: d.years })}</li>
          <li>${icon('i-globe', 16)}${flags(d.languages)}</li>
          <li>${icon('i-seal', 16)}${t('doctor.certificates')}: ${d.certificates.length} <em class="demo-tag">DEMO</em></li>
        </ul>
        <p class="pcard__desc dcard__bio">${esc(L(d.bio))}</p>
        <div class="pcard__foot">
          <button type="button" class="btn btn--text dcard__profile" data-no-select data-profile="${d.id}">${t('doctor.viewProfile')}</button>
          <button type="button" class="btn btn--sm ${sel ? 'btn--ink' : 'btn--ghost'} pcard__cta" data-select>
            ${sel ? icon('i-check', 14) + t('doctor.selected') : t('doctor.select')}
          </button>
        </div>
      </div>
    </article>
  </div>`;
}

let sealId = 0;
function sealSvg() {
  const id = 'seal-arc-' + (++sealId);
  const txt = t('doctor.seal');
  return `<svg class="seal" viewBox="0 0 120 120" aria-hidden="true">
    <defs><path id="${id}" d="M60 60 m-42 0 a42 42 0 1 1 84 0 a42 42 0 1 1 -84 0"/></defs>
    <circle cx="60" cy="60" r="56" class="seal__disc"/>
    <circle cx="60" cy="60" r="50" class="seal__ring"/>
    <circle cx="60" cy="60" r="33" class="seal__ring"/>
    <text class="seal__text"><textPath href="#${id}" startOffset="0">${txt} · ${txt} ·</textPath></text>
    <g class="seal__laurel" transform="translate(60 62)">
      <path d="M-14 10c-6-6-8-14-6-22M14 10c6-6 8-14 6-22"/>
      <path d="M-18 2c-4 0-7-2-8-5 4-1 7 1 8 5zM-19-6c-4-1-6-4-6-7 4 0 6 3 6 7zM18 2c4 0 7-2 8-5-4-1-7 1-8 5zM19-6c4-1 6-4 6-7-4 0-6 3-6 7z"/>
      <path d="M-7 0l5 5 10-11" class="seal__tick"/>
    </g>
  </svg>`;
}

function stampSeal(article) {
  const host = $('.dcard__portrait', article);
  $('.seal', host)?.remove();
  host.insertAdjacentHTML('beforeend', sealSvg());
  const seal = $('.seal', host);
  if (!window.gsap || reducedMotion()) return;
  gsap.timeline()
    .fromTo(seal, { scale: 2.6, rotate: -40, autoAlpha: 0 }, { scale: 1, rotate: -12, autoAlpha: 1, duration: 0.55, ease: 'power4.in' })
    .to(article, { y: 3, duration: 0.07, yoyo: true, repeat: 1, ease: 'power1.inOut' })
    .fromTo(host, { '--ripple': 0 }, { '--ripple': 1, duration: 0.8, ease: 'power2.out' }, '<');
}

function profileHtml(d, tr) {
  const focus = d.focus.map((f) => L(getSub(tr, f)?.name)).filter(Boolean);
  return `
  <div class="profile">
    <div class="profile__side">
      <div class="profile__portrait">${portrait(Number(d.code.slice(2)) - 1)}<em class="demo-tag dcard__demo">DEMO · ${d.code}</em></div>
      <ul class="profile__facts">
        <li>${icon('i-award', 16)}${t('doctor.years', { n: d.years })}</li>
        <li>${icon('i-globe', 16)}<span>${d.languages.map((l) => `${flag(l)} ${langName(l)}`).join('<br>')}</span></li>
      </ul>
    </div>
    <div class="profile__main">
      <p class="dcard__spec">${L(d.specialty)}</p>
      <h3 class="profile__name">${esc(d.name)}</h3>
      <h4 class="profile__h">${t('doctor.bio')}</h4>
      <p>${esc(L(d.bio))}</p>
      ${focus.length ? `<h4 class="profile__h">${t('doctor.focus')}</h4><p class="profile__chips">${focus.map((f) => `<span>${f}</span>`).join('')}</p>` : ''}
      <h4 class="profile__h">${t('doctor.education')} <em class="demo-tag">DEMO</em></h4>
      <ul class="profile__list">${d.education.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <h4 class="profile__h">${t('doctor.certificates')} <em class="demo-tag">DEMO</em></h4>
      <ul class="profile__list">${d.certificates.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <p class="profile__info">${icon('i-info', 16)}<span>${t('doctor.infoOnly')}</span></p>
    </div>
  </div>`;
}

export function render(ctx) {
  const s = store.get();
  const tr = getTreatment(s.treatment.id);
  const list = doctorsFor(tr.id);
  const initial = Math.max(0, list.findIndex((d) => d.id === s.doctor));

  const el = stepShell({
    step: 'doctor',
    title: t('doctor.title'),
    lead: t('doctor.lead', { treatment: L(tr.name).toLowerCase() }),
    body: `<p class="demo-banner">${icon('i-info', 16)}<span>${t('doctor.demoBanner')}</span><em class="demo-tag">DEMO</em></p>
           ${carouselMarkup(list.map((d, i) => card(d, i, s.doctor)).join(''), 'carousel--doctor')}`
  });
  let swiper;

  const updateNext = () => {
    const ok = !!getDoctor(store.get().doctor);
    ctx.setNext(ok, ok ? '' : t('doctor.hint'));
  };

  function choose(id) {
    if (store.get().doctor === id) return;
    store.set({ doctor: id });
    $$('.dslide', el).forEach((slide) => {
      const art = $('.dcard', slide);
      const on = slide.dataset.id === id;
      art.classList.toggle('is-selected', on);
      const btn = $('.pcard__cta', art);
      btn.className = `btn btn--sm ${on ? 'btn--ink' : 'btn--ghost'} pcard__cta`;
      btn.innerHTML = on ? icon('i-check', 14) + t('doctor.selected') : t('doctor.select');
      if (on) stampSeal(art); else $('.seal', art)?.remove();
    });
    ctx.refreshMap();
    updateNext();
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-profile]');
    if (!b) return;
    const d = getDoctor(b.dataset.profile);
    openModal({
      wide: true,
      label: d.name,
      html: profileHtml(d, tr),
      footer: `<button class="btn btn--ghost" data-close>${t('common.close')}</button>
               <button class="btn btn--gold" data-choose="${d.id}">${t('doctor.select')}</button>`,
      onMount: (m) => m.panel.addEventListener('click', (ev) => {
        const c = ev.target.closest('[data-choose]');
        if (!c) return;
        m.close();
        const idx = list.findIndex((x) => x.id === c.dataset.choose);
        swiper.slideTo(idx);
        setTimeout(() => choose(c.dataset.choose), dur(0.4) * 1000);
      })
    });
  });

  return {
    el,
    mounted() {
      swiper = initCarousel($('.carousel', el), { initial, onSelect: (i, slide) => choose(slide.dataset.id) });
      updateNext();
    },
    enter() {
      if (!window.gsap) return;
      gsap.fromTo($$('.dslide .pcard', el),
        { autoAlpha: 0, y: 60, rotateY: -10, transformPerspective: 1000 },
        { autoAlpha: 1, y: 0, rotateY: 0, duration: dur(1), ease: 'power3.out', stagger: 0.09, delay: dur(0.15), clearProps: 'transform' });
    },
    destroy() { swiper?.destroy(true, true); }
  };
}
