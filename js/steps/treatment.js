// Step 1 — treatment carousel + procedure (sub-treatment) panel.
import { t, L, formatMoney } from '../i18n.js';
import { store } from '../store.js';
import { db, getTreatment, getDoctor } from '../data.js';
import { stepShell } from '../components/stepShell.js';
import { carouselMarkup, initCarousel } from '../components/carousel.js';
import { $, $$, icon, dur, esc, revealSafely } from '../utils.js';
import { applyTint } from '../app.js';

const veins = `<svg class="pcard__veins" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">
  <path d="M-10 220 C 80 190, 120 240, 200 200 S 330 140, 410 160"/><path d="M40 -10 C 70 60, 160 80, 190 140 S 300 210, 420 260" opacity=".6"/>
  <path d="M260 -10 C 250 40, 300 70, 330 120" opacity=".5"/></svg>`;

function priceLine(tr) {
  if (!tr.showPrice) return `<p class="tcard__price is-muted">${t('treatment.priceOnRequest')}</p>`;
  return `<p class="tcard__price"><span>${t('treatment.priceFrom')}</span> <b>${formatMoney(tr.priceFrom)}</b>${tr.demo ? ' <em class="demo-tag">DEMO</em>' : ''}</p>`;
}

/** "1–2 nights in hospital + 5 in hotel" — only for treatments with a hospital stay. */
function stayBreakdown(tr) {
  const [lo, hi] = Array.isArray(tr.hospitalNights) ? tr.hospitalNights : [tr.hospitalNights || 0, tr.hospitalNights || 0];
  if (!hi) return '';
  const hospital = lo && lo !== hi ? `${lo}–${hi}` : String(hi);
  return `<p class="tcard__note tcard__note--stay">${icon('i-clinic', 14)}${t('treatment.stayBreakdown', { hospital, h: hi, o: tr.hotelNights ?? (tr.recommendedStayNights - hi) })}</p>`;
}

const unitLabel = (s) => (s.unit === 'tooth' ? ` <small>${t('treatment.perTooth')}</small>` : '');

function card(tr, i, selectedId) {
  const sel = tr.id === selectedId;
  return `
  <div class="swiper-slide tslide" data-id="${tr.id}">
    <article class="pcard tcard ${sel ? 'is-selected' : ''}" style="--card-tint:${tr.tint}" data-select aria-label="${esc(L(tr.name))}">
      <div class="pcard__art">
        ${veins}
        <span class="pcard__index">${String(i + 1).padStart(2, '0')}</span>
        <svg class="pcard__glyph" aria-hidden="true"><use href="#${tr.icon}"/></svg>
        <span class="pcard__check">${icon('i-check', 16)}</span>
      </div>
      <div class="pcard__body">
        <h2 class="pcard__title">${L(tr.name)}</h2>
        <p class="pcard__desc">${L(tr.desc)}</p>
        <dl class="tcard__meta">
          <div>${icon('i-clock', 16)}<dt>${t('treatment.duration')}</dt><dd>${L(tr.duration)}</dd></div>
          <div>${icon('i-moon', 16)}<dt>${t('treatment.stay')}</dt><dd>${t('common.nights', { n: tr.recommendedStayNights })}</dd></div>
        </dl>
        ${stayBreakdown(tr)}
        ${tr.twoVisits ? `<p class="tcard__note">${icon('i-calendar', 14)}${tr.visitNote ? L(tr.visitNote) : t('treatment.twoVisits')}</p>` : ''}
        ${tr.perk ? `<p class="tcard__note tcard__note--perk">${icon('i-award', 14)}${L(tr.perk)}</p>` : ''}
        <div class="pcard__foot">
          ${priceLine(tr)}
          <button type="button" class="btn btn--sm ${sel ? 'btn--ink' : 'btn--ghost'} pcard__cta" data-select>
            ${sel ? icon('i-check', 14) + t('treatment.selected') : t('treatment.select')}
          </button>
        </div>
      </div>
    </article>
  </div>`;
}

function subPanel(tr, subId) {
  if (!tr) return '';
  return `
    <div class="subpanel__inner">
      <div class="subpanel__head">
        <svg class="subpanel__glyph" aria-hidden="true"><use href="#${tr.icon}"/></svg>
        <div>
          <p class="eyebrow">${L(tr.name)}</p>
          <h2 class="subpanel__title">${t('treatment.chooseVariant')}</h2>
        </div>
      </div>
      <div class="subpanel__options" role="radiogroup" aria-label="${t('treatment.chooseVariant')}">
        ${tr.subs.map((s) => `
          <button type="button" role="radio" class="chip-card ${s.id === subId ? 'is-on' : ''}" aria-checked="${s.id === subId}" data-sub="${s.id}">
            <span class="chip-card__radio"></span>
            <span class="chip-card__name">${L(s.name)}</span>
            ${tr.showPrice ? `<span class="chip-card__price">${t('common.from')} ${formatMoney(s.priceFrom)}${unitLabel(s)}</span>` : ''}
          </button>`).join('')}
      </div>
      <p class="subpanel__hint">${icon('i-info', 16)}${t('treatment.variantHint')}</p>
    </div>`;
}

export function render(ctx) {
  const s = store.get();
  const selectedId = s.treatment?.id;
  const initial = Math.max(0, db.treatments.findIndex((x) => x.id === selectedId));

  const el = stepShell({
    step: 'treatment',
    title: t('treatment.title'),
    lead: t('treatment.lead'),
    body: `${carouselMarkup(db.treatments.map((tr, i) => card(tr, i, selectedId)).join(''), 'carousel--treatment')}
           <section class="subpanel" aria-live="polite">${subPanel(getTreatment(selectedId), s.treatment?.sub)}</section>`
  });

  const panel = $('.subpanel', el);
  let swiper;

  function updateNext() {
    const cur = store.get().treatment;
    const tr = getTreatment(cur?.id);
    const ok = !!tr && !!tr.subs.find((x) => x.id === cur.sub);
    ctx.setNext(ok, ok ? '' : tr ? t('treatment.subHint') : t('treatment.hint'));
  }

  function markSelected(id) {
    $$('.tcard', el).forEach((c) => {
      const on = c.closest('.tslide').dataset.id === id;
      c.classList.toggle('is-selected', on);
      const btn = $('.pcard__cta', c);
      btn.className = `btn btn--sm ${on ? 'btn--ink' : 'btn--ghost'} pcard__cta`;
      btn.innerHTML = on ? icon('i-check', 14) + t('treatment.selected') : t('treatment.select');
    });
  }

  function choose(id) {
    const prev = store.get().treatment;
    if (prev?.id === id) { revealPanel(); return; }
    const tr = getTreatment(id);
    const patch = { treatment: { id, sub: tr.subs.length === 1 ? tr.subs[0].id : null } };
    // A specialist only fits their own field — drop it when the field changes.
    const doc = getDoctor(store.get().doctor);
    if (doc && !doc.treatments.includes(id)) patch.doctor = null;
    store.set(patch);
    applyTint();
    markSelected(id);
    panel.innerHTML = subPanel(tr, patch.treatment.sub);
    revealPanel(true);
    ctx.refreshMap();
    updateNext();
  }

  function revealPanel(animate) {
    if (window.gsap && animate) {
      gsap.fromTo(panel.firstElementChild, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: dur(0.7), ease: 'power3.out' });
      gsap.fromTo($$('.chip-card', panel), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: dur(0.5), stagger: 0.07, delay: dur(0.15) });
    }
    // Bring the whole panel above the sticky action bar (important on phones).
    revealSafely(panel.firstElementChild);
  }

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sub]');
    if (!b) return;
    const cur = store.get().treatment;
    store.set({ treatment: { ...cur, sub: b.dataset.sub } });
    $$('.chip-card', panel).forEach((c) => {
      const on = c === b;
      c.classList.toggle('is-on', on);
      c.setAttribute('aria-checked', String(on));
    });
    ctx.refreshMap();
    updateNext();
  });

  return {
    el,
    mounted() {
      swiper = initCarousel($('.carousel', el), {
        initial,
        onSelect: (i, slide) => choose(slide.dataset.id)
      });
      updateNext();
    },
    enter() {
      if (!window.gsap) return;
      gsap.fromTo($$('.tslide .pcard', el),
        { autoAlpha: 0, y: 60, rotateX: 8, transformPerspective: 1000 },
        { autoAlpha: 1, y: 0, rotateX: 0, duration: dur(1), ease: 'power3.out', stagger: 0.07, delay: dur(0.15), clearProps: 'transform' });
    },
    destroy() { swiper?.destroy(true, true); }
  };
}
