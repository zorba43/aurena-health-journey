// Content loader — every piece of content comes from /data/*.json.
import { store } from './store.js';
import { diffDays, addDays } from './utils.js';

export const db = { treatments: [], doctors: [], hotels: [] };

export async function loadData() {
  const get = (f) => fetch(`data/${f}.json`).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
  const [t, d, h] = await Promise.all([get('treatments'), get('doctors'), get('hotels')]);
  db.treatments = t.treatments;
  db.doctors = d.doctors;
  db.hotels = h.hotels;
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
  const n = nights(s);
  if (r && n) parts.push({ key: 'hotel', amount: r.pricePerNight * n * roomsNeeded(s), shown: true });
  if (s.transfer && t) parts.push({ key: 'transfer', amount: cfg.transferPrice, shown: true });
  if (!parts.length) return null;
  const low = parts.reduce((a, p) => a + p.amount, 0);
  return { low, high: Math.round((low * cfg.estimateSpread) / 50) * 50, parts, hidden: parts.some((p) => !p.shown) };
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
