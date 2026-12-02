// Step 5 — optional experiences, filtered by medical suitability for the chosen treatment and dates.
import { t, L, formatMoney, formatDate } from '../i18n.js';
import { store } from '../store.js';
import { db, getTreatment, getActivity, activityStatus, scheduleActivities, timeline, nights, travellerCount } from '../data.js';
import { stepShell } from '../components/stepShell.js';
import { TL_ICON } from '../components/calendar.js';
import { $, $$, icon, dur, esc, addDays, reducedMotion } from '../utils.js';

const INTENSITY_DOTS = { gentle: 1, moderate: 2, active: 3 };

function badge(st) {
  if (st.kind === 'no') return `<span class="abadge abadge--no">${icon('i-close', 12)}${t('activities.status.no')}</span>`;
  if (!st.fits) return `<span class="abadge abadge--no">${icon('i-calendar', 12)}${t('activities.status.noFit')}</span>`;
  if (st.kind === 'before') return `<span class="abadge abadge--before">${icon('i-clock', 12)}${t('activities.status.before')}</span>`;
  if (st.kind === 'after') return `<span class="abadge abadge--ok">${icon('i-check', 12)}${t('activities.status.after', { n: st.after })}</span>`;
  return `<span class="abadge abadge--ok">${icon('i-check', 12)}${t('activities.status.any')}</span>`;
}

function card(a, s, plan) {
  const st = activityStatus(a, s);
  const on = (s.activities || []).includes(a.id);
  const p = plan[a.id];
  const people = travellerCount(s);
  return `
  <article class="acard ${on ? 'is-on' : ''} ${st.fits ? '' : 'is-off'}" data-id="${a.id}" data-kind="${st.fits ? st.kind : 'off'}" style="--card-tint:${a.tint}">
    <div class="acard__art">
      ${a.photo ? `<img class="acard__photo" src="${esc(a.photo)}" alt="${esc(L(a.name))}" loading="lazy" decoding="async">` : `<svg class="acard__glyph" aria-hidden="true"><use href="#${a.icon}"/></svg>`}
      ${badge(st)}
      <span class="pcard__check">${icon('i-check', 16)}</span>
    </div>
    <div class="acard__body">
      <h2 class="acard__title">${L(a.name)}</h2>
      <p class="acard__meta">
        <span>${icon('i-clock', 14)}${L(a.duration)}</span>
        <span class="acard__int" title="${t('activities.intensity.' + a.intensity)}">${'<i></i>'.repeat(INTENSITY_DOTS[a.intensity] || 1)}${t('activities.intensity.' + a.intensity)}</span>
      </p>
      <p class="acard__desc">${L(a.desc)}</p>
      ${st.notes.length ? `<ul class="acard__notes">${st.notes.map((k) => `<li>${icon('i-info', 13)}<span>${L(db.activityNotes[k])}</span></li>`).join('')}</ul>` : ''}
      <div class="acard__foot">
        <p class="acard__price"><b>${formatMoney(a.priceFrom)}</b> <small>${t('activities.perPerson')}</small> <em class="demo-tag">DEMO</em>
          ${people > 1 ? `<small class="acard__total">× ${people} = ${formatMoney(a.priceFrom * people)}</small>` : ''}</p>
        ${st.fits ? `<button type="button" class="btn btn--sm ${on ? 'btn--ink' : 'btn--ghost'} acard__toggle" aria-pressed="${on}" data-toggle="${a.id}">
            ${on ? icon('i-check', 14) + t('activities.added') : icon('i-plus', 14) + t('activities.add')}</button>` : ''}
      </div>
      ${on && p ? `<p class="acard__plan">${icon('i-calendar', 14)}${t('activities.planned', { date: formatDate(p.date, { weekday: 'long', day: 'numeric', month: 'short' }) })}</p>` : ''}
    </div>
  </article>`;
}

function planStrip(s, plan) {
  const n = nights(s);
  const tl = timeline(s);
  const byDay = {};
  tl.forEach((x) => { (byDay[x.day] ||= { ms: [], acts: [] }).ms.push(x.key); });
  Object.entries(plan).forEach(([id, p]) => { (byDay[p.day] ||= { ms: [], acts: [] }).acts.push(getActivity(id)); });
  let cols = '';
  for (let d = 0; d <= n; d++) {
    const iso = addDays(s.dateIn, d);
    const cell = byDay[d] || { ms: [], acts: [] };
    const isOp = cell.ms.includes('operation');
    cols += `<li class="plan__day ${isOp ? 'is-op' : ''}">
      <p class="plan__date"><b>${formatDate(iso, { day: 'numeric' })}</b><span>${formatDate(iso, { weekday: 'short' })}</span></p>
      <div class="plan__items">
        ${cell.ms.filter((k) => k !== 'consultation' || !cell.ms.includes('operation')).map((k) => `<span class="plan__ms plan__ms--${k}" title="${t('dates.tl.' + k)}">${icon(TL_ICON[k], 13, k === 'departure' ? 'is-flip' : '')}<em>${t('dates.tl.' + k)}</em></span>`).join('')}
        ${cell.acts.map((a) => `<span class="plan__act" title="${esc(L(a.name))}">${icon(a.icon, 14)}<em>${esc(L(a.name))}</em></span>`).join('')}
      </div>
    </li>`;
  }
  return `<p class="side__h">${t('activities.plan')}</p><ol class="plan__days">${cols}</ol>`;
}

export function render(ctx) {
  // Drop selections that no longer fit (e.g. dates or treatment changed).
  const s0 = store.get();
  const valid = (s0.activities || []).filter((id) => { const a = getActivity(id); return a && activityStatus(a, s0).fits; });
  if (valid.length !== (s0.activities || []).length) store.set({ activities: valid });

  const s = store.get();
  const tr = getTreatment(s.treatment.id);
  let filter = 'all';

  const el = stepShell({
    step: 'activities',
    title: t('activities.title'),
    lead: t('activities.lead', { treatment: L(tr.name) }),
    body: `
      <p class="care-banner">${icon('i-shield', 18)}<span>${t('activities.disclaimer')}</span><em class="demo-tag">DEMO</em></p>
      <section class="plan card-surface" aria-live="polite"></section>
      <div class="afilters" role="tablist" aria-label="${t('activities.filterLabel')}">
        ${['all', 'fits', 'before'].map((f) => `<button type="button" role="tab" class="afilter ${f === filter ? 'is-on' : ''}" aria-selected="${f === filter}" data-filter="${f}">${t('activities.filter.' + f)}</button>`).join('')}
      </div>
      <div class="agrid"></div>`
  });

  function drawGrid() {
    const cur = store.get();
    const plan = scheduleActivities(cur);
    const list = db.activities
      .map((a) => ({ a, st: activityStatus(a, cur) }))
      .filter(({ st }) => filter === 'all' || (filter === 'fits' && st.fits) || (filter === 'before' && st.fits && st.kind === 'before'))
      // suitable first, then before-only, then unavailable
      .sort((x, y) => rank(x.st) - rank(y.st));
    $('.agrid', el).innerHTML = list.map(({ a }) => card(a, cur, plan)).join('');
    $('.plan', el).innerHTML = planStrip(cur, plan);
  }
  const rank = (st) => (!st.fits ? 3 : st.kind === 'before' ? 2 : 1);

  function updateNext() {
    const n = (store.get().activities || []).length;
    const btn = $('.step__next span', el);
    if (btn) btn.textContent = n ? t('activities.continueWith', { n }) : t('activities.skip');
    ctx.setNext(true, '');
    ctx.refreshMap();
  }

  el.addEventListener('click', (e) => {
    const f = e.target.closest('[data-filter]');
    if (f) {
      filter = f.dataset.filter;
      $$('.afilter', el).forEach((b) => { const on = b === f; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); });
      drawGrid();
      if (window.gsap && !reducedMotion()) gsap.fromTo($$('.acard', el), { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.04 });
      return;
    }
    const tg = e.target.closest('[data-toggle]');
    if (tg) {
      const id = tg.dataset.toggle;
      const list = new Set(store.get().activities || []);
      list.has(id) ? list.delete(id) : list.add(id);
      store.set({ activities: [...list] });
      drawGrid();
      updateNext();
      const cardEl = $(`.acard[data-id="${id}"]`, el);
      if (window.gsap && !reducedMotion() && cardEl?.classList.contains('is-on')) {
        gsap.fromTo($('.pcard__check', cardEl), { scale: 0, rotate: -90 }, { scale: 1, rotate: 0, duration: 0.45, ease: 'back.out(2.5)' });
        gsap.fromTo($$('.plan__act', el), { scale: 0.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.35, stagger: 0.03 });
      }
      $(`[data-toggle="${id}"]`, el)?.focus({ preventScroll: true });
    }
  });

  return {
    el,
    onNext() { store.set({ activitiesDone: true }); ctx.next(); },
    mounted() { drawGrid(); updateNext(); },
    enter() {
      if (!window.gsap) return;
      gsap.fromTo($$('.plan__day', el), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: dur(0.5), stagger: 0.04, delay: dur(0.2) });
      gsap.fromTo($$('.acard', el), { autoAlpha: 0, y: 50, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: dur(0.8), stagger: 0.06, ease: 'power3.out', delay: dur(0.25), clearProps: 'transform' });
    }
  };
}
