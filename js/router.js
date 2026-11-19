// Hash router: #welcome, #treatment, #doctor, #dates, #hotel, #activities, #summary.
// Browser back/forward work natively through hashchange.
import { store } from './store.js';
import { getTreatment, getDoctor, getHotel, getRoom } from './data.js';

export const STEPS = ['treatment', 'doctor', 'dates', 'hotel', 'activities', 'summary'];
export const VIEWS = ['welcome', ...STEPS];

export function isComplete(step, s = store.get()) {
  switch (step) {
    case 'treatment': {
      const tr = getTreatment(s.treatment?.id);
      return !!tr && (!tr.subs.length || !!tr.subs.find((x) => x.id === s.treatment.sub));
    }
    case 'doctor': {
      const d = getDoctor(s.doctor);
      return !!d && d.treatments.includes(s.treatment?.id);
    }
    case 'dates': return !!(s.dateIn && s.dateOut && s.dateOut > s.dateIn);
    case 'hotel': return !!getRoom(getHotel(s.hotel), s.room);
    case 'activities': return !!s.activitiesDone; // optional step — complete once passed
    case 'summary': return false;
  }
  return false;
}

export function canEnter(step) {
  const i = STEPS.indexOf(step);
  if (i <= 0) return true;
  return STEPS.slice(0, i).every((p) => isComplete(p));
}

export function firstIncomplete() {
  return STEPS.find((s) => !isComplete(s)) || 'summary';
}

export function currentView() {
  const h = location.hash.replace('#', '');
  return VIEWS.includes(h) ? h : 'welcome';
}

export function go(view, { replace = false } = {}) {
  const url = `#${view}`;
  if (replace) history.replaceState(null, '', url);
  else if (location.hash !== url) location.hash = url;
  else window.dispatchEvent(new HashChangeEvent('hashchange'));
  if (replace) window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export function nextStep(step) { return STEPS[STEPS.indexOf(step) + 1]; }
export function prevStep(step) { return STEPS[STEPS.indexOf(step) - 1] || 'welcome'; }
