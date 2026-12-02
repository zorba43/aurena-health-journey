// Content loader — every piece of content comes from /data/*.json.
import { store } from './store.js';
import { diffDays, addDays } from './utils.js';

export const db = { treatments: [], doctors: [], hotels: [], activities: [], activityNotes: {} };

export async function loadData() {
  const get = (f) => fetch(`data/${f}.json`).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
  const [t, d, h, a] = await Promise.all([get('treatments'), get('doctors'), get('hotels'), get('activities')]);
  db.treatments = t.treatments;
  db.doctors = d.doctors;
  db.hotels = h.hotels;
  db.activities = a.activities;
  db.activityNotes = a.notes;
  pruneStale();
}

/** Drops saved selections that no longer exist (e.g. a returning visitor after the content was replaced). */
function pruneStale() {
  const s = store.get();
  const patch = {};
  const tr = getTreatment(s.treatment?.id);
  if (s.treatment && (!tr || (s.treatment.sub && !getSub(tr, s.treatment.sub)))) patch.treatment = tr ? { id: tr.id, sub: null } : null;
  const d = getDoctor(s.doctor);
  if (s.doctor && (!d || !tr || !d.treatments.includes(tr.id))) patch.doctor = null;
  const h = getHotel(s.hotel);
  if (s.hotel && (!h || !getRoom(h, s.room))) { patch.hotel = null; patch.room = null; }
  const acts = (s.activities || []).filter((id) => getActivity(id));
  if (acts.length !== (s.activities || []).length) patch.activities = acts;
  if (Object.keys(patch).length) store.set(patch);
}

export const getTreatment = (id) => db.treatments.find((x) => x.id === id);
export const getSub = (t, subId) => t?.subs.find((s) => s.id === subId);
export const getDoctor = (id) => db.doctors.find((x) => x.id === id);
export const getHotel = (id) => db.hotels.find((x) => x.id === id);
export const getRoom = (h, id) => h?.rooms.find((r) => r.id === id);
export const doctorsFor = (treatmentId) => db.doctors.filter((d) => d.treatments.includes(treatmentId));

export function nights(s = store.get()) {
  return s.dateIn && s.dateOut ? Math.max(0, diffDays(s.dateIn, s.dateOut)) : 0;
}

/** Hospital nights of the chosen treatment as [min, max] (included in the treatment price). */
export function hospitalNights(s = store.get()) {
  const h = getTreatment(s.treatment?.id)?.hospitalNights;
  return Array.isArray(h) ? h : [h || 0, h || 0];
}

/**
 * Nights the hotel room is needed. A patient travelling alone sleeps in hospital for the
 * clinical nights (max of the range, as planned by the clinic); with companions the room is kept.
 */
export function hotelNights(s = store.get()) {
  const n = nights(s);
  if (!n) return 0;
  if ((s.travellers?.companions || 0) > 0) return n;
  return Math.max(1, n - hospitalNights(s)[1]);
}

/** Hotel rooms are priced per room per night; one room per two travellers. */
export function roomsNeeded(s = store.get()) {
  const people = (s.travellers?.patients || 1) + (s.travellers?.companions || 0);
  return Math.max(1, Math.ceil(people / 2));
}

/** Estimated package (demo). Returns { low, high, parts[] } or null if nothing priced yet. */
export function estimate(s = store.get()) {
  const cfg = window.AURENA_CONFIG;
  const parts = [];
  const t = getTreatment(s.treatment?.id);
  const sub = getSub(t, s.treatment?.sub);
  if (t) {
    const price = sub?.priceFrom ?? t.priceFrom;
    parts.push({ key: 'treatment', amount: price * (s.travellers?.patients || 1), shown: t.showPrice });
  }
  const h = getHotel(s.hotel);
  const r = getRoom(h, s.room);
  const n = hotelNights(s);
  if (r && n) parts.push({ key: 'hotel', amount: r.pricePerNight * n * roomsNeeded(s), shown: true });
  if (s.transfer && t) parts.push({ key: 'transfer', amount: cfg.transferPrice, shown: true });
  const planned = scheduleActivities(s); // only activities that fit the current plan
  const acts = (s.activities || []).map(getActivity).filter((a) => a && planned[a.id]);
  if (acts.length) parts.push({ key: 'activities', amount: acts.reduce((a, x) => a + x.priceFrom, 0) * travellerCount(s), shown: true });
  if (!parts.length) return null;
  const total = parts.filter((p) => p.shown).reduce((a, p) => a + p.amount, 0);
  return { total, parts, hidden: parts.some((p) => !p.shown) };
}

/** Treatment timeline milestones for the chosen dates: [{ key, date }]. */
export function timeline(s = store.get()) {
  const t = getTreatment(s.treatment?.id);
  if (!t || !s.dateIn || !s.dateOut) return [];
  const n = nights(s);
  const op = Math.min(t.operationDay ?? 1, Math.max(0, n - 1));
  const items = [
    { key: 'arrival', day: 0 },
    { key: 'consultation', day: Math.min(1, n) },
    { key: 'operation', day: op },
    { key: 'checkup', day: Math.max(op, n - 1) },
    { key: 'departure', day: n }
  ];
  return items.map((x) => ({ ...x, date: addDays(s.dateIn, x.day) }));
}

/** Whether the current selection is a two-visit plan (sub-level flag overrides treatment). */
export function isTwoVisit(s = store.get()) {
  const t = getTreatment(s.treatment?.id);
  const sub = getSub(t, s.treatment?.sub);
  return !!(sub && 'twoVisits' in sub ? sub.twoVisits : t?.twoVisits);
}

/* ------------------------------------------------------------------ */
/* Activities                                                          */
/* ------------------------------------------------------------------ */
export const getActivity = (id) => db.activities.find((x) => x.id === id);
export const travellerCount = (s = store.get()) => (s.travellers?.patients || 1) + (s.travellers?.companions || 0);

/**
 * Medical suitability of an activity for the chosen treatment and dates.
 * Returns { kind: 'any'|'before'|'after'|'no', after, days: [dayIndex…], fits, notes: [key…] }.
 * Days are stay-day indexes (0 = arrival). The procedure day and departure day are never offered.
 */
export function activityStatus(a, s = store.get()) {
  const tid = s.treatment?.id;
  const rule = a.rules?.[tid] ?? 'any';
  const notes = a.notes?.[tid] || [];
  const tl = timeline(s);
  const n = nights(s);
  const op = tl.find((x) => x.key === 'operation')?.day ?? 1;
  let kind, after = 0, days = [];
  if (rule === 'no') kind = 'no';
  else if (rule === 'before' || rule.before !== undefined) {
    kind = 'before';
    const gap = Math.max(1, rule.before || 1); // minimum days between activity and procedure
    for (let d = 0; d <= op - gap; d++) days.push(d);
  }
  else if (rule === 'any') { kind = 'any'; for (let d = 1; d < n; d++) if (d !== op) days.push(d); }
  else { kind = 'after'; after = rule.after; for (let d = op + after; d < n; d++) days.push(d); }
  return { kind, after, days, fits: kind !== 'no' && days.length > 0, notes };
}

/** Assigns each selected activity to a stay day (fewest activities per day, earliest first). */
export function scheduleActivities(s = store.get()) {
  const load = {};
  const plan = {};
  (s.activities || []).map(getActivity).filter(Boolean).forEach((a) => {
    const st = activityStatus(a, s);
    if (!st.fits) return;
    const day = st.days.slice().sort((x, y) => (load[x] || 0) - (load[y] || 0) || x - y)[0];
    load[day] = (load[day] || 0) + 1;
    plan[a.id] = { day, date: addDays(s.dateIn, day) };
  });
  return plan;
}
