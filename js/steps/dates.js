// Step 3 — travel dates (custom calendar), treatment timeline, travellers, optional second visit.
import { t, L, formatDate } from '../i18n.js';
import { store } from '../store.js';
import { getTreatment, nights, timeline, isTwoVisit } from '../data.js';
import { stepShell } from '../components/stepShell.js';
import { createCalendar, TL_ICON } from '../components/calendar.js';
import { $, $$, icon, dur, addDays, todayISO, fromISO, toISO, reducedMotion } from '../utils.js';

const fmtLong = (iso) => formatDate(iso, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });

function stepper(key, label, value, min, max, hint = '') {
  return `<div class="stepper" data-key="${key}">
    <div><p class="stepper__label">${label}</p>${hint ? `<p class="stepper__hint">${hint}</p>` : ''}</div>
    <div class="stepper__ctrl">
      <button type="button" data-dir="-1" aria-label="− ${label}" ${value <= min ? 'disabled' : ''}>${icon('i-minus', 16)}</button>
      <output aria-live="polite">${value}</output>
      <button type="button" data-dir="1" aria-label="+ ${label}" ${value >= max ? 'disabled' : ''}>${icon('i-plus', 16)}</button>
    </div>
  </div>`;
}

export function render(ctx) {
  const s = store.get();
  const tr = getTreatment(s.treatment.id);
  const rec = tr.recommendedStayNights;
  const minDate = addDays(todayISO(), 3);
  let mode = s.dateIn ? 'end' : 'start';

  const el = stepShell({
    step: 'dates',
    title: t('dates.title'),
    lead: t('dates.lead'),
    body: `
      <div class="dates">
        <div class="dates__cal card-surface"></div>
        <aside class="dates__side">
          <div class="card-surface dates__range">
            <div class="range">
              <button type="button" class="range__box" data-mode="start">
                <span class="range__k">${icon('i-plane', 14)}${t('dates.arrival')}</span>
                <span class="range__v" data-v="in"></span>
              </button>
              <span class="range__nights" data-v="nights"></span>
              <button type="button" class="range__box" data-mode="end">
                <span class="range__k">${icon('i-plane', 14, 'is-flip')}${t('dates.departure')}</span>
                <span class="range__v" data-v="out"></span>
              </button>
            </div>
            <p class="dates__suggest">${icon('i-info', 16)}<span>${t('dates.suggested', { n: rec, treatment: L(tr.name) })}</span></p>
            <p class="dates__warn" hidden>${icon('i-warn', 16)}<span>${t('dates.tooShort', { n: rec })}</span></p>
            <button type="button" class="btn btn--text dates__reset" hidden>${t('dates.reset')}</button>
          </div>
          <div class="card-surface">
            <p class="side__h">${t('dates.travellers')}</p>
            ${stepper('patients', t('dates.patients'), s.travellers.patients, 1, 4)}
            ${stepper('companions', t('dates.companions'), s.travellers.companions, 0, 6, t('dates.companionsHint'))}
          </div>
          ${isTwoVisit() ? `
          <label class="card-surface toggle-row">
            <span>
              <span class="side__h">${t('dates.secondVisit')}</span>
              <span class="toggle-row__hint">${t('dates.secondVisitHint', { treatment: L(tr.name), months: tr.secondVisitAfterMonths || 3 })}</span>
              <span class="toggle-row__date" data-v="second"></span>
            </span>
            <input type="checkbox" class="switch" data-second ${s.secondVisit ? 'checked' : ''}>
          </label>` : ''}
        </aside>
      </div>
      <section class="tline card-surface" aria-label="${t('dates.timeline')}">
        <p class="side__h">${t('dates.timeline')} <span class="tline__tr">· ${L(tr.name)}</span></p>
        <ol class="tline__track"></ol>
      </section>`
  });

  const cal = createCalendar($('.dates__cal', el), {
    start: s.dateIn, end: s.dateOut, minDate,
    months: () => (window.innerWidth >= 900 ? 2 : 1),
    markers: () => timeline(),
    onPick(iso) {
      const cur = store.get();
      if (!cur.dateIn || mode === 'start' || iso <= cur.dateIn) {
        store.set({ dateIn: iso, dateOut: addDays(iso, rec) });
        mode = 'end';
      } else {
        store.set({ dateOut: iso });
      }
      sync(true);
      el.querySelector(`[data-date="${iso}"]`)?.focus({ preventScroll: true });
    }
  });

  /** Same-day milestones share one node (e.g. consultation + procedure on day 1). */
  function groupByDay(items) {
    const out = [];
    items.forEach((x) => {
      const last = out[out.length - 1];
      if (last && last.day === x.day) last.keys.push(x.key);
      else out.push({ day: x.day, date: x.date, keys: [x.key] });
    });
    return out;
  }

  /**
   * Horizontal positions (0–1): proportional to the stay day, but never closer than one
   * label width, so long stays (arrival/consultation on adjacent days) don't collide.
   */
  function positions(nodes, n, width) {
    if (nodes.length < 2) return nodes.map(() => 0.5);
    const even = 1 / (nodes.length - 1);
    const gap = width ? Math.min(even, 122 / width) : even;
    const p = nodes.map((x) => x.day / n);
    for (let i = 1; i < p.length; i++) p[i] = Math.max(p[i], p[i - 1] + gap);
    p[p.length - 1] = 1;
    for (let i = p.length - 2; i >= 0; i--) p[i] = Math.min(p[i], p[i + 1] - gap);
    return p.map((v) => Math.max(0, v));
  }

  let resizeT;
  const onResize = () => { clearTimeout(resizeT); resizeT = setTimeout(() => syncTimeline(false), 150); };

  function syncTimeline(animate) {
    const items = timeline();
    const track = $('.tline__track', el);
    if (!items.length) {
      track.innerHTML = `<li class="tline__empty">${t('dates.pickArrival')}</li>`;
      return;
    }
    const n = Math.max(1, nights());
    const nodes = groupByDay(items);
    const pos = positions(nodes, n, track.clientWidth);
    track.innerHTML = `<span class="tline__rail"><span class="tline__fill"></span></span>` + nodes.map((x, i) => {
      // The procedure is the milestone that matters most, so a shared node shows its icon and style.
      const main = x.keys.includes('operation') ? 'operation' : x.keys[0];
      return `
      <li class="tline__node tline__node--${main}" style="--pos:${pos[i] * 100}%">
        <span class="tline__dot">${icon(TL_ICON[main], 16, main === 'departure' ? 'is-flip' : '')}</span>
        <span class="tline__label">${x.keys.map((k) => t('dates.tl.' + k)).join(' · ')}</span>
        <span class="tline__date">${formatDate(x.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
      </li>`;
    }).join('');
    if (animate && window.gsap && !reducedMotion()) {
      gsap.fromTo($('.tline__fill', track), { scaleX: 0 }, { scaleX: 1, duration: 1.1, ease: 'power2.inOut' });
      gsap.fromTo($$('.tline__node', track), { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.12, delay: 0.2 });
    }
  }

  function sync(animate = false) {
    const cur = store.get();
    cal.set(cur.dateIn, cur.dateOut);
    $('[data-v="in"]', el).textContent = cur.dateIn ? fmtLong(cur.dateIn) : t('dates.pickArrival');
    $('[data-v="out"]', el).textContent = cur.dateOut ? fmtLong(cur.dateOut) : '—';
    const n = nights(cur);
    $('[data-v="nights"]', el).innerHTML = n ? `${icon('i-moon', 14)}${t('common.nights', { n })}` : '';
    $$('.range__box', el).forEach((b) => b.classList.toggle('is-active', b.dataset.mode === mode));
    $('.dates__warn', el).hidden = !(n && n < rec);
    $('.dates__reset', el).hidden = !cur.dateIn;
    const sv = $('[data-v="second"]', el);
    if (sv) {
      const months = tr.secondVisitAfterMonths || 3;
      const d = cur.dateOut ? fromISO(cur.dateOut) : null;
      if (d) d.setMonth(d.getMonth() + months);
      sv.textContent = cur.secondVisit && d ? t('dates.secondVisitOn', { date: formatDate(toISO(d), { month: 'long', year: 'numeric' }) }) : '';
    }
    syncTimeline(animate);
    const ok = !!(cur.dateIn && cur.dateOut && cur.dateOut > cur.dateIn);
    ctx.setNext(ok, ok ? '' : (cur.dateIn ? t('dates.pickDeparture') : t('dates.hint')));
    ctx.refreshMap();
  }

  el.addEventListener('click', (e) => {
    const box = e.target.closest('.range__box');
    if (box) {
      mode = box.dataset.mode;
      sync();
      const iso = mode === 'start' ? store.get().dateIn : store.get().dateOut;
      if (iso) cal.focusDate(iso);
      $(`.cal__day${mode === 'start' ? '.is-start' : '.is-end'}`, el)?.focus();
      return;
    }
    if (e.target.closest('.dates__reset')) {
      store.set({ dateIn: null, dateOut: null });
      mode = 'start';
      sync();
      return;
    }
    const b = e.target.closest('.stepper [data-dir]');
    if (b) {
      const wrap = b.closest('.stepper');
      const key = wrap.dataset.key;
      const [min, max] = key === 'patients' ? [1, 4] : [0, 6];
      const tv = { ...store.get().travellers };
      tv[key] = Math.min(max, Math.max(min, tv[key] + Number(b.dataset.dir)));
      store.set({ travellers: tv });
      $('output', wrap).textContent = tv[key];
      const [minus, plus] = $$('[data-dir]', wrap);
      minus.disabled = tv[key] <= min;
      plus.disabled = tv[key] >= max;
      if (window.gsap) gsap.fromTo($('output', wrap), { scale: 1.35 }, { scale: 1, duration: dur(0.35), ease: 'back.out(3)' });
    }
  });
  $('[data-second]', el)?.addEventListener('change', (e) => { store.set({ secondVisit: e.target.checked }); sync(); });

  return {
    el,
    mounted() { sync(); },
    enter() {
      if (!window.gsap) return;
      gsap.fromTo($$('.dates .card-surface', el), { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: dur(0.8), stagger: 0.1, ease: 'power3.out', delay: dur(0.1) });
      syncTimeline(true);
      window.addEventListener('resize', onResize);
    },
    destroy() { cal.destroy(); window.removeEventListener('resize', onResize); clearTimeout(resizeT); }
  };
}
