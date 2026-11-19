// Custom two-month range calendar with treatment-timeline markers.
import { t, locale } from '../i18n.js';
import { icon, toISO, fromISO, addDays } from '../utils.js';

const TL_ICON = { arrival: 'i-plane', consultation: 'i-chat', operation: 'i-clinic', checkup: 'i-shield', departure: 'i-plane' };
export { TL_ICON };

/**
 * @param {HTMLElement} host
 * @param {object} o { start, end, minDate, months, onPick(iso), markers: () => [{key,date}] }
 */
export function createCalendar(host, o) {
  const state = {
    start: o.start, end: o.end,
    view: fromISO(o.start || o.minDate)
  };
  state.view.setDate(1);

  const monthsToShow = () => (o.months ? o.months() : 2);
  const weekdayNames = () => {
    const base = new Date(2024, 0, 1); // a Monday
    return [...Array(7)].map((_, i) => new Intl.DateTimeFormat(locale(), { weekday: 'short' }).format(new Date(base.getFullYear(), 0, 1 + i)));
  };

  function monthHtml(y, m) {
    const first = new Date(y, m, 1);
    const lead = (first.getDay() + 6) % 7; // Monday-first
    const days = new Date(y, m + 1, 0).getDate();
    const markers = Object.fromEntries((o.markers?.() || []).map((x) => [x.date, x.key]));
    const today = toISO(new Date());
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<span class="cal__pad"></span>';
    for (let d = 1; d <= days; d++) {
      const iso = toISO(new Date(y, m, d));
      const disabled = iso < o.minDate;
      const cls = ['cal__day'];
      if (iso === state.start) cls.push('is-start');
      if (iso === state.end) cls.push('is-end');
      if (state.start && state.end && iso > state.start && iso < state.end) cls.push('is-range');
      if (iso === today) cls.push('is-today');
      const mk = markers[iso];
      const label = new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(y, m, d));
      cells += `<button type="button" class="${cls.join(' ')}" data-date="${iso}" ${disabled ? 'disabled' : ''}
        aria-pressed="${iso === state.start || iso === state.end}" aria-label="${label}${mk ? ' — ' + t('dates.tl.' + mk) : ''}">
        <span class="cal__num">${d}</span>${mk ? `<span class="cal__mk cal__mk--${mk}" title="${t('dates.tl.' + mk)}"></span>` : ''}
      </button>`;
    }
    const title = new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).format(first);
    return `<div class="cal__month">
      <p class="cal__title">${title}</p>
      <div class="cal__grid cal__grid--head">${weekdayNames().map((w) => `<span>${w}</span>`).join('')}</div>
      <div class="cal__grid">${cells}</div>
    </div>`;
  }

  function draw() {
    const n = monthsToShow();
    const v = state.view;
    const minView = fromISO(o.minDate); minView.setDate(1);
    const canPrev = v > minView;
    let months = '';
    for (let i = 0; i < n; i++) {
      const d = new Date(v.getFullYear(), v.getMonth() + i, 1);
      months += monthHtml(d.getFullYear(), d.getMonth());
    }
    host.innerHTML = `
      <div class="cal" data-months="${n}">
        <button type="button" class="cal__nav cal__nav--prev" ${canPrev ? '' : 'disabled'} aria-label="${t('dates.prevMonth')}">${icon('i-chevron-left', 18)}</button>
        <button type="button" class="cal__nav cal__nav--next" aria-label="${t('dates.nextMonth')}">${icon('i-chevron-right', 18)}</button>
        <div class="cal__months">${months}</div>
        <p class="cal__legend">
          <span><i></i>${t('dates.tl.arrival')} · ${t('dates.tl.consultation')} · ${t('dates.tl.checkup')} · ${t('dates.tl.departure')}</span>
          <span><i class="op"></i>${t('dates.tl.operation')}</span>
        </p>
      </div>`;
  }

  host.addEventListener('click', (e) => {
    if (e.target.closest('.cal__nav--prev')) { state.view.setMonth(state.view.getMonth() - 1); draw(); return; }
    if (e.target.closest('.cal__nav--next')) { state.view.setMonth(state.view.getMonth() + 1); draw(); return; }
    const b = e.target.closest('[data-date]');
    if (b && !b.disabled) o.onPick(b.dataset.date);
  });

  // Arrow-key navigation between days.
  host.addEventListener('keydown', (e) => {
    const b = e.target.closest('[data-date]');
    if (!b) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = addDays(b.dataset.date, document.documentElement.dir === 'rtl' && Math.abs(step) === 1 ? -step : step);
    let target = host.querySelector(`[data-date="${next}"]`);
    if (!target) {
      state.view.setMonth(state.view.getMonth() + (step > 0 ? 1 : -1));
      draw();
      target = host.querySelector(`[data-date="${next}"]`);
    }
    target?.focus();
  });

  let lastN = monthsToShow();
  const onResize = () => { const n = monthsToShow(); if (n !== lastN) { lastN = n; draw(); } };
  window.addEventListener('resize', onResize);

  draw();
  return {
    set(start, end) { state.start = start; state.end = end; draw(); },
    redraw: draw,
    focusDate(iso) { const d = fromISO(iso); d.setDate(1); state.view = d; draw(); },
    destroy() { window.removeEventListener('resize', onResize); }
  };
}
