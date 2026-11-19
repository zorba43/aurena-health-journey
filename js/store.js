// Journey state — one object persisted in localStorage under "healthJourney".
const KEY = 'healthJourney';
const listeners = new Set();

const defaults = () => ({
  lang: null,
  treatment: null,      // { id, sub }
  doctor: null,         // doctor id
  dateIn: null,         // 'YYYY-MM-DD'
  dateOut: null,        // 'YYYY-MM-DD'
  secondVisit: false,   // plan a second visit (two-stage treatments)
  hotel: null,          // hotel id
  room: null,           // room id
  transfer: true,       // VIP transfer airport ↔ hotel ↔ clinic
  activities: [],       // optional experience ids
  activitiesDone: false,
  travellers: { patients: 1, companions: 0 },
  contact: { name: '', email: '', phone: '', country: '', message: '' },
  lastStep: null
});

function safeRead() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const parsed = JSON.parse(raw);
    const base = defaults();
    return {
      ...base,
      ...parsed,
      travellers: { ...base.travellers, ...(parsed.travellers || {}) },
      contact: { ...base.contact, ...(parsed.contact || {}) }
    };
  } catch {
    return defaults();
  }
}

let state = safeRead();

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage unavailable */ }
}

export const store = {
  get: () => state,
  set(patch) {
    state = { ...state, ...patch };
    persist();
    listeners.forEach((fn) => fn(state, patch));
  },
  reset() {
    const lang = state.lang;
    state = { ...defaults(), lang };
    persist();
    listeners.forEach((fn) => fn(state, {}));
  },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
};

// Small persistent flags that are not part of the journey itself.
export const flags = {
  get(name) { try { return localStorage.getItem('aurena:' + name); } catch { return null; } },
  set(name, value) { try { localStorage.setItem('aurena:' + name, value); } catch { /* noop */ } }
};
