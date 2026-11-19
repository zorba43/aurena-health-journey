// "Journey map" — a dashed route from Antalya airport (AYT) to the clinic.
// The plane glides along the route to the active stop; completed stops are clickable.
import { t, L, formatDate } from '../i18n.js';
import { store } from '../store.js';
import { getTreatment, getSub, getDoctor, getHotel, getRoom, nights } from '../data.js';
import { $, $$, icon, dur } from '../utils.js';

const formatShort = (iso) => formatDate(iso, { day: 'numeric', month: 'short' });
import { STEPS, canEnter, isComplete } from '../router.js';

const VB_W = 1000;
const VB_H = 60;
const START = { x: 26, y: 34 };
const END = { x: 974, y: 30 };
const STOPS_X = [140, 284, 428, 572, 716, 860];
const STOPS_Y = [24, 40, 24, 40, 24, 40];

let root, pathEl, trailEl, planeEl, stopLengths = [], currentLen = 0, totalLen = 0;

function buildPath() {
  const pts = [START, ...STOPS_X.map((x, i) => ({ x, y: STOPS_Y[i] })), END];
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 1], p1 = pts[i];
    const mx = (p1.x - p0.x) / 2;
    d += ` C ${p0.x + mx} ${p0.y}, ${p1.x - mx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

function lengthAtX(x) {
  // Binary search along the path for the length whose point.x ≈ x.
  let lo = 0, hi = totalLen;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (pathEl.getPointAtLength(mid).x < x) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

function placePlane(len) {
  const p = pathEl.getPointAtLength(len);
  const p2 = pathEl.getPointAtLength(Math.min(totalLen, len + 1));
  // The SVG is stretched (preserveAspectRatio=none): convert to % of the box and correct the angle.
  const box = pathEl.ownerSVGElement.getBoundingClientRect();
  const sx = box.width / VB_W, sy = box.height / VB_H;
  const angle = Math.atan2((p2.y - p.y) * sy, (p2.x - p.x) * sx) * 180 / Math.PI;
  planeEl.style.left = `${(p.x / VB_W) * 100}%`;
  planeEl.style.top = `${(p.y / VB_H) * 100}%`;
  planeEl.style.setProperty('--angle', `${angle + 90}deg`);
  trailEl.style.strokeDashoffset = `${totalLen - len}`;
  currentLen = len;
}

export function mountJourneyMap(el, onNavigate) {
  root = el;
  root.innerHTML = `
    <div class="jmap__scroller">
      <div class="jmap__track">
        <svg class="jmap__svg" viewBox="0 0 ${VB_W} ${VB_H}" preserveAspectRatio="none" aria-hidden="true">
          <path class="jmap__route" d="${buildPath()}" vector-effect="non-scaling-stroke"/>
          <path class="jmap__trail" d="${buildPath()}" vector-effect="non-scaling-stroke"/>
        </svg>
        <span class="jmap__end jmap__end--start" style="left:${START.x / 10}%;top:${(START.y / VB_H) * 100}%">${icon('i-plane', 14)}<small>AYT</small></span>
        <span class="jmap__end jmap__end--finish" style="left:${END.x / 10}%;top:${(END.y / VB_H) * 100}%">${icon('i-clinic', 16)}<small data-i18n="map.clinic">${t('map.clinic')}</small></span>
        <span class="jmap__plane" aria-hidden="true">${icon('i-plane', 22)}</span>
        <ol class="jmap__stops">
          ${STEPS.map((s, i) => `
            <li class="jstop" style="left:${STOPS_X[i] / 10}%;--y:${(STOPS_Y[i] / VB_H) * 100}%" data-step="${s}">
              <button type="button" class="jstop__btn" data-step="${s}">
                <span class="jstop__dot"><span class="jstop__num">${i + 1}</span>${icon('i-check', 12, 'jstop__check')}</span>
                <span class="jstop__label"></span>
                <span class="jstop__value"></span>
              </button>
            </li>`).join('')}
        </ol>
      </div>
    </div>`;

  pathEl = $('.jmap__route', root);
  trailEl = $('.jmap__trail', root);
  planeEl = $('.jmap__plane', root);
  totalLen = pathEl.getTotalLength();
  trailEl.style.strokeDasharray = `${totalLen}`;
  stopLengths = STOPS_X.map(lengthAtX);
  placePlane(lengthAtX(START.x + 1));

  root.addEventListener('click', (e) => {
    const btn = e.target.closest('.jstop__btn');
    if (!btn || btn.disabled) return;
    onNavigate(btn.dataset.step);
  });

  window.addEventListener('resize', () => placePlane(currentLen));
}

function stopValue(step, s) {
  const tr = getTreatment(s.treatment?.id);
  switch (step) {
    case 'treatment': {
      if (!tr) return '';
      const sub = getSub(tr, s.treatment.sub);
      return sub ? `${L(tr.short || tr.name)} · ${L(sub.name)}` : L(tr.name);
    }
    case 'doctor': return getDoctor(s.doctor)?.name || '';
    case 'dates': return s.dateIn && s.dateOut ? `${formatShort(s.dateIn)} – ${formatShort(s.dateOut)}` : '';
    case 'hotel': {
      const h = getHotel(s.hotel);
      if (!h) return '';
      const r = getRoom(h, s.room);
      return `${h.name}${r ? ' · ' + t('map.nightsShort', { n: nights(s) }) : ''}`;
    }
    case 'activities': {
      const n = (s.activities || []).length;
      return s.activitiesDone || n ? (n ? t('activities.count', { n }) : t('activities.none')) : '';
    }
    case 'summary': return '';
  }
  return '';
}

export function updateJourneyMap(view) {
  if (!root) return;
  const s = store.get();
  const activeIdx = STEPS.indexOf(view);
  $$('.jstop', root).forEach((li, i) => {
    const step = STEPS[i];
    const done = isComplete(step) && i !== activeIdx;
    const reachable = canEnter(step);
    li.classList.toggle('is-active', i === activeIdx);
    li.classList.toggle('is-done', done);
    li.classList.toggle('is-locked', !reachable);
    const btn = $('.jstop__btn', li);
    btn.disabled = !reachable || i === activeIdx;
    if (i === activeIdx) btn.setAttribute('aria-current', 'step'); else btn.removeAttribute('aria-current');
    $('.jstop__label', li).textContent = t(`map.${step}`);
    const v = stopValue(step, s);
    const valEl = $('.jstop__value', li);
    valEl.textContent = v;
    valEl.title = v;
    btn.setAttribute('aria-label', `${i + 1}. ${t(`map.${step}`)}${v ? ' — ' + v : ''}`);
  });

  const target = activeIdx >= 0 ? stopLengths[activeIdx] : 0;
  if (window.gsap && Math.abs(target - currentLen) > 0.5) {
    const o = { len: currentLen };
    gsap.to(o, { len: target, duration: dur(1.1), ease: 'power2.inOut', onUpdate: () => placePlane(o.len) });
  } else {
    placePlane(target);
  }

  // Keep the active stop visible on the compact (scrollable) mobile map.
  const active = $('.jstop.is-active', root);
  const scroller = $('.jmap__scroller', root);
  if (active && scroller.scrollWidth > scroller.clientWidth) {
    const left = active.offsetLeft - scroller.clientWidth / 2;
    scroller.scrollTo({ left, behavior: dur(1) > 0.1 ? 'smooth' : 'auto' });
  }
}
