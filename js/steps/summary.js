// Step 5 — "Treatment Passport" summary, estimated package, edit modals and request form.
import { t, L, formatMoney, formatDate } from '../i18n.js';
import { store } from '../store.js';
import { db, getTreatment, getSub, getDoctor, doctorsFor, getHotel, getRoom, nights, hotelNights, estimate, timeline, isTwoVisit, getActivity, activityStatus, scheduleActivities } from '../data.js';
import { stepShell } from '../components/stepShell.js';
import { openModal } from '../components/modal.js';
import { createCalendar } from '../components/calendar.js';
import { $, $$, icon, dur, esc, seeded, addDays, todayISO, reducedMotion, toast } from '../utils.js';
import { whatsappSummary, waLink, applyTint } from '../app.js';
import { isComplete } from '../router.js';

const cfg = window.AURENA_CONFIG;
const fmt = (iso, o = { day: 'numeric', month: 'short', year: 'numeric' }) => formatDate(iso, o);

function ensureRef() {
  let ref = store.get().ref;
  if (!ref) {
    ref = 'AUR-' + Math.random().toString(36).slice(2, 8).toUpperCase();
    store.set({ ref });
  }
  return ref;
}

/** Decorative barcode for the passport stub (not machine readable). */
function barcode(seed) {
  const r = seeded(seed);
  let x = 0, bars = '';
  while (x < 200) { const w = 1 + Math.floor(r() * 3.2); if (r() > 0.35) bars += `<rect x="${x}" y="0" width="${w}" height="40"/>`; x += w + 1; }
  return `<svg class="pp__barcode" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
}

function field(key, label, value, sub = '', editKey = key) {
  return `<div class="pp__field pp__field--${key}">
    <p class="pp__label">${label}</p>
    <p class="pp__value">${value}</p>
    ${sub ? `<p class="pp__sub">${sub}</p>` : ''}
    <button type="button" class="pp__edit" data-edit="${editKey}" aria-label="${t('summary.edit' + editKey[0].toUpperCase() + editKey.slice(1))}">${icon('i-edit', 14)}<span>${t('common.edit')}</span></button>
  </div>`;
}

function activitiesField(s) {
  const plan = scheduleActivities(s);
  const acts = (s.activities || []).map(getActivity).filter((a) => a && plan[a.id]);
  const value = acts.length ? acts.map((a) => L(a.name)).join(' · ') : t('summary.activitiesNone');
  const sub = acts.map((a) => fmt(plan[a.id].date, { weekday: 'short', day: 'numeric', month: 'short' })).join(' · ');
  return field('activities', t('map.activities'), `<span class="pp__acts">${value}</span>`, sub);
}

/** "Room · ★★★★ · 12 min to clinic · area" — only the facts we actually have. */
function hotelSub(h, r, withSize) {
  return [r && L(r.name), h.stars ? '★'.repeat(h.stars) : '', h.minutesToClinic ? t('hotel.minutes', { n: h.minutesToClinic }) : h.area,
    withSize && r?.size ? `${r.size} m²` : ''].filter(Boolean).join(' · ');
}

function passportHtml() {
  const s = store.get();
  const tr = getTreatment(s.treatment.id);
  const sub = getSub(tr, s.treatment.sub);
  const d = getDoctor(s.doctor);
  const h = getHotel(s.hotel);
  const r = getRoom(h, s.room);
  const n = nights(s);
  const ref = ensureRef();
  const op = timeline().find((x) => x.key === 'operation');
  const people = `${t('summary.patientsShort', { n: s.travellers.patients })}${s.travellers.companions ? ' + ' + t('summary.companionsShort', { n: s.travellers.companions }) : ''}`;

  return `
  <article class="pp" aria-label="${t('summary.passport')}">
    <div class="pp__main">
      <header class="pp__head">
        <img src="assets/brand/emblem-128.png" width="46" height="46" alt="">
        <div>
          <p class="pp__brand">AURENA</p>
          <p class="pp__kind">${t('summary.passport')}</p>
        </div>
        <div class="pp__ref"><span>${t('summary.passportNo')}</span><b>${ref}</b></div>
      </header>

      <div class="pp__route">
        <div><p class="pp__label">${t('summary.from')}</p><p class="pp__code">AYT</p><p class="pp__sub">${fmt(s.dateIn, { weekday: 'short', day: 'numeric', month: 'short' })}</p></div>
        <div class="pp__path"><span></span>${icon('i-plane', 22)}<span></span></div>
        <div class="pp__to"><p class="pp__label">${t('summary.to')}</p><p class="pp__code">AURENA</p><p class="pp__sub">Antalya · ${t('map.clinic')}</p></div>
      </div>

      <div class="pp__grid">
        ${field('treatment', t('map.treatment'), `${L(tr.name)}`, sub ? L(sub.name) + (op ? ` · ${t('dates.tl.operation')} ${fmt(op.date, { day: 'numeric', month: 'short' })}` : '') : '')}
        ${field('doctor', t('map.doctor'), `${esc(L(d.name))}${d.demo ? ' <em class="demo-tag">DEMO</em>' : ''}`, L(d.specialty))}
        ${field('dates', t('map.dates'), `${fmt(s.dateIn, { day: 'numeric', month: 'short' })} – ${fmt(s.dateOut)}`, `${t('common.nights', { n })} · ${people}${s.secondVisit && isTwoVisit() ? ' · ' + t('dates.secondVisit') : ''}`)}
        ${field('hotel', t('map.hotel'), `${esc(h.name)}${h.demo ? ' <em class="demo-tag">DEMO</em>' : ''}`, hotelSub(h, r))}
        ${field('transfer', t('hotel.transfer'), s.transfer ? t('common.yes') : t('common.no'), s.transfer ? t('hotel.transferDesc') : '', 'hotel')}
        ${activitiesField(s)}
      </div>
    </div>

    <div class="pp__perf" aria-hidden="true"></div>

    <aside class="pp__stub">
      <p class="pp__label">${t('summary.boarding')}</p>
      <p class="pp__stub-big">${n}<small>${t('common.nights', { n }).replace(/^\d+\s*/, '')}</small></p>
      <p class="pp__sub">${fmt(s.dateIn, { day: 'numeric', month: 'short' })} → ${fmt(s.dateOut, { day: 'numeric', month: 'short' })}</p>
      ${barcode(ref)}
      <p class="pp__stub-ref">${ref}</p>
    </aside>

    <svg class="pp__stamp" viewBox="0 0 140 140" aria-hidden="true">
      <defs><path id="pp-arc" d="M70 70 m-50 0 a50 50 0 1 1 100 0 a50 50 0 1 1 -100 0"/></defs>
      <circle cx="70" cy="70" r="64" class="pp__stamp-ring"/>
      <circle cx="70" cy="70" r="58" class="pp__stamp-ring thin"/>
      <text class="pp__stamp-text"><textPath href="#pp-arc">ANTALYA · AURENA · ${new Date().getFullYear()} · ANTALYA · AURENA ·</textPath></text>
      <text x="70" y="66" text-anchor="middle" class="pp__stamp-big">${t('summary.issued').toUpperCase()}</text>
      <text x="70" y="86" text-anchor="middle" class="pp__stamp-date">${fmt(todayISO(), { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()}</text>
    </svg>
    <span class="pp__shine" aria-hidden="true"></span>
  </article>`;
}

function estimateHtml() {
  const e = estimate();
  if (!e) return '';
  return `
    <p class="side__h">${t('summary.estimate')} <em class="demo-tag">DEMO</em></p>
    <p class="est__total">${formatMoney(e.total)}</p>
    <ul class="est__parts">
      ${e.parts.map((p) => `<li><span>${t('summary.part.' + p.key)}</span><b>${p.shown ? formatMoney(p.amount) : t('treatment.priceOnRequest')}</b></li>`).join('')}
    </ul>
    ${e.hidden ? `<p class="est__note est__note--warn">${icon('i-info', 14)}${t('summary.estimateHidden')}</p>` : ''}
    <p class="est__note">${icon('i-shield', 14)}${t('summary.estimateNote')}</p>`;
}

function formHtml() {
  const c = store.get().contact;
  const countries = t('summary.countries');
  return `
  <form class="rform" novalidate>
    <p class="side__h">${t('summary.requestTitle')}</p>
    <p class="rform__lead">${t('summary.requestLead')}</p>
    <div class="rform__grid">
      <label class="fld"><span>${t('summary.name')} *</span><input name="name" autocomplete="name" required value="${esc(c.name)}"><em class="fld__err"></em></label>
      <label class="fld"><span>${t('summary.email')} *</span><input name="email" type="email" autocomplete="email" required value="${esc(c.email)}"><em class="fld__err"></em></label>
      <label class="fld"><span>${t('summary.phone')} *</span><input name="phone" type="tel" autocomplete="tel" required value="${esc(c.phone)}" placeholder="+44 …"><em class="fld__err"></em></label>
      <label class="fld"><span>${t('summary.country')} *</span>
        <select name="country" required>
          <option value="">${t('summary.chooseCountry')}</option>
          ${countries.map((x) => `<option ${x === c.country ? 'selected' : ''}>${esc(x)}</option>`).join('')}
        </select><em class="fld__err"></em></label>
      <label class="fld fld--full"><span>${t('summary.message')}</span><textarea name="message" rows="3">${esc(c.message)}</textarea></label>
      <div class="fld fld--full">
        <span>${t('summary.upload')}</span>
        <label class="drop">
          <input type="file" name="files" accept="image/*,.pdf" multiple>
          ${icon('i-upload', 22)}
          <span class="drop__cta">${t('summary.uploadCta')}</span>
          <span class="drop__hint">${t('summary.uploadHint')}</span>
          <span class="drop__list">${t('summary.noFiles')}</span>
        </label>
      </div>
      <label class="consent fld--full">
        <input type="checkbox" name="consent" required>
        <span>${t('summary.consent')} <button type="button" class="link" data-legal="privacy">${t('summary.privacyLink')}</button></span>
        <em class="fld__err"></em>
      </label>
    </div>
    <div class="rform__actions">
      <button type="submit" class="btn btn--gold btn--lg">${t('summary.submit')}${icon('i-arrow', 18)}</button>
      <span class="rform__or">${t('summary.or')}</span>
      <a class="btn btn--wa btn--lg" data-wa target="_blank" rel="noopener">${icon('i-whatsapp', 20)}${t('summary.whatsapp')}</a>
    </div>
  </form>`;
}

/* ------------------------------------------------------------------ */
/* Edit modals                                                         */
/* ------------------------------------------------------------------ */
function optionList(name, items, current) {
  return `<div class="opt-list" role="radiogroup">${items.map((it) => `
    <label class="opt ${it.id === current ? 'is-on' : ''}">
      <input type="radio" name="${name}" value="${it.id}" ${it.id === current ? 'checked' : ''}>
      <span class="opt__main"><b>${it.title}</b>${it.sub ? `<small>${it.sub}</small>` : ''}</span>
      ${it.aside ? `<span class="opt__aside">${it.aside}</span>` : ''}
    </label>`).join('')}</div>`;
}

function bindOptStyles(root) {
  root.addEventListener('change', (e) => {
    if (e.target.type !== 'radio') return;
    $$(`input[name="${e.target.name}"]`, root).forEach((i) => i.closest('.opt').classList.toggle('is-on', i.checked));
  });
}

function editTreatment(done, ctx) {
  const s = store.get();
  let tid = s.treatment.id;
  const subsHtml = (id, cur) => optionList('sub', getTreatment(id).subs.map((x) => ({ id: x.id, title: L(x.name) })), cur);
  openModal({
    title: t('summary.editTreatment'), wide: true,
    html: `${optionList('treatment', db.treatments.map((x) => ({ id: x.id, title: L(x.name), sub: L(x.duration) })), tid)}
           <p class="side__h" style="margin-top:20px">${t('treatment.chooseVariant')}</p><div data-subs>${subsHtml(tid, s.treatment.sub)}</div>`,
    footer: `<button class="btn btn--ghost" data-close>${t('common.cancel')}</button><button class="btn btn--gold" data-save>${t('common.save')}</button>`,
    onMount(m) {
      bindOptStyles(m.panel);
      m.panel.addEventListener('change', (e) => {
        if (e.target.name === 'treatment') { tid = e.target.value; $('[data-subs]', m.panel).innerHTML = subsHtml(tid, null); }
      });
      $('[data-save]', m.panel).addEventListener('click', () => {
        const sub = $('input[name="sub"]:checked', m.panel)?.value;
        if (!sub) { toast(t('treatment.subHint')); return; }
        const patch = { treatment: { id: tid, sub } };
        const doc = getDoctor(store.get().doctor);
        const changedField = doc && !doc.treatments.includes(tid);
        if (changedField) patch.doctor = null;
        store.set(patch);
        applyTint();
        m.close();
        if (changedField) { toast(t('doctor.hint')); ctx.go('doctor'); } else done();
      });
    }
  });
}

function editDoctor(done) {
  const s = store.get();
  const list = doctorsFor(s.treatment.id);
  openModal({
    title: t('summary.editDoctor'), wide: true,
    html: `${list.some((d) => d.demo) ? `<p class="demo-banner">${icon('i-info', 16)}<span>${t('doctor.demoBanner')}</span></p>` : ''}
           ${optionList('doctor', list.map((d) => ({ id: d.id, title: esc(L(d.name)), sub: L(d.specialty), aside: d.years ? t('doctor.years', { n: d.years }) : '' })), s.doctor)}`,
    footer: `<button class="btn btn--ghost" data-close>${t('common.cancel')}</button><button class="btn btn--gold" data-save>${t('common.save')}</button>`,
    onMount(m) {
      bindOptStyles(m.panel);
      $('[data-save]', m.panel).addEventListener('click', () => {
        const v = $('input[name="doctor"]:checked', m.panel)?.value;
        if (v) store.set({ doctor: v });
        m.close(); done();
      });
    }
  });
}

function editDates(done) {
  const s = store.get();
  const tr = getTreatment(s.treatment.id);
  let draft = { dateIn: s.dateIn, dateOut: s.dateOut, travellers: { ...s.travellers } };
  let mode = 'start';
  openModal({
    title: t('summary.editDates'), wide: true,
    html: `<p class="modal__hint" data-hint></p><div data-cal></div>
      <div class="modal-travellers">
        ${['patients', 'companions'].map((k) => `<div class="stepper" data-key="${k}"><p class="stepper__label">${t('dates.' + k)}</p>
          <div class="stepper__ctrl"><button type="button" data-dir="-1">${icon('i-minus', 16)}</button><output>${draft.travellers[k]}</output><button type="button" data-dir="1">${icon('i-plus', 16)}</button></div></div>`).join('')}
      </div>`,
    footer: `<button class="btn btn--ghost" data-close>${t('common.cancel')}</button><button class="btn btn--gold" data-save>${t('common.save')}</button>`,
    onMount(m) {
      const hint = $('[data-hint]', m.panel);
      const setHint = () => { hint.textContent = mode === 'start' ? t('dates.pickArrival') : t('dates.pickDeparture') + ` · ${fmt(draft.dateIn)} – ${fmt(draft.dateOut)}`; };
      const cal = createCalendar($('[data-cal]', m.panel), {
        start: draft.dateIn, end: draft.dateOut, minDate: addDays(todayISO(), 3),
        months: () => (window.innerWidth >= 900 ? 2 : 1),
        markers: () => timeline({ ...store.get(), ...draft }),
        onPick(iso) {
          if (mode === 'start' || iso <= draft.dateIn) { draft.dateIn = iso; draft.dateOut = addDays(iso, tr.recommendedStayNights); mode = 'end'; }
          else draft.dateOut = iso;
          cal.set(draft.dateIn, draft.dateOut); setHint();
        }
      });
      setHint();
      m.panel.addEventListener('click', (e) => {
        const b = e.target.closest('[data-dir]');
        if (!b) return;
        const wrap = b.closest('.stepper'); const k = wrap.dataset.key;
        const [min, max] = k === 'patients' ? [1, 4] : [0, 6];
        draft.travellers[k] = Math.min(max, Math.max(min, draft.travellers[k] + Number(b.dataset.dir)));
        $('output', wrap).textContent = draft.travellers[k];
      });
      $('[data-save]', m.panel).addEventListener('click', () => { store.set(draft); cal.destroy(); m.close(); done(); });
    }
  });
}

function editHotel(done) {
  const s = store.get();
  const n = hotelNights(s);
  const items = db.hotels.flatMap((h) => h.rooms.map((r) => ({
    id: `${h.id}|${r.id}`, title: `${esc(h.name)} — ${L(r.name)}`,
    sub: hotelSub(h, null, false) + (r.size ? ` · ${r.size} m²` : ''),
    aside: `${formatMoney(r.pricePerNight)} <small>${t('hotel.perNight')}</small><br><small>${t('common.nights', { n })}: ${formatMoney(r.pricePerNight * n)}</small>`
  })));
  openModal({
    title: t('summary.editHotel'), wide: true,
    html: `<label class="card-surface toggle-row" style="margin-bottom:16px"><span><span class="side__h">${t('hotel.transfer')}</span><span class="toggle-row__hint">${t('hotel.transferDesc')}</span></span>
             <input type="checkbox" class="switch" data-transfer ${s.transfer ? 'checked' : ''}></label>
           ${optionList('hotelroom', items, `${s.hotel}|${s.room}`)}`,
    footer: `<button class="btn btn--ghost" data-close>${t('common.cancel')}</button><button class="btn btn--gold" data-save>${t('common.save')}</button>`,
    onMount(m) {
      bindOptStyles(m.panel);
      $('[data-save]', m.panel).addEventListener('click', () => {
        const v = $('input[name="hotelroom"]:checked', m.panel)?.value;
        const [hotel, room] = (v || '').split('|');
        store.set({ ...(hotel ? { hotel, room } : {}), transfer: $('[data-transfer]', m.panel).checked });
        m.close(); done();
      });
    }
  });
}

function editActivities(done) {
  const s = store.get();
  const items = db.activities.map((a) => ({ a, st: activityStatus(a, s) }));
  openModal({
    title: t('summary.editActivities'), wide: true,
    html: `<p class="care-banner">${icon('i-shield', 18)}<span>${t('activities.disclaimer')}</span></p>
      <div class="opt-list">${items.map(({ a, st }) => `
        <label class="opt ${(s.activities || []).includes(a.id) ? 'is-on' : ''} ${st.fits ? '' : 'is-disabled'}">
          <input type="checkbox" name="act" value="${a.id}" ${(s.activities || []).includes(a.id) ? 'checked' : ''} ${st.fits ? '' : 'disabled'}>
          <span class="opt__main"><b>${L(a.name)}</b><small>${st.kind === 'no' ? t('activities.status.no') : !st.fits ? t('activities.status.noFit') : st.kind === 'before' ? t('activities.status.before') : st.kind === 'after' ? t('activities.status.after', { n: st.after }) : t('activities.status.any')}</small></span>
          <span class="opt__aside">${formatMoney(a.priceFrom)} <small>${t('activities.perPerson')}</small></span>
        </label>`).join('')}</div>`,
    footer: `<button class="btn btn--ghost" data-close>${t('common.cancel')}</button><button class="btn btn--gold" data-save>${t('common.save')}</button>`,
    onMount(m) {
      m.panel.addEventListener('change', (e) => { if (e.target.name === 'act') e.target.closest('.opt').classList.toggle('is-on', e.target.checked); });
      $('[data-save]', m.panel).addEventListener('click', () => {
        store.set({ activities: $$('input[name="act"]:checked', m.panel).map((i) => i.value) });
        m.close(); done();
      });
    }
  });
}

/* ------------------------------------------------------------------ */
export function render(ctx) {
  const el = stepShell({
    step: 'summary',
    title: t('summary.title'),
    lead: t('summary.lead'),
    hideNext: true,
    body: `
      <div class="pp-wrap">${passportHtml()}</div>
      <div class="sum-grid">
        <div class="card-surface est">${estimateHtml()}</div>
        <div class="card-surface rform-wrap">${formHtml()}</div>
      </div>`
  });

  function refresh() {
    $('.pp-wrap', el).innerHTML = passportHtml();
    $('.est', el).innerHTML = estimateHtml();
    ctx.refreshMap();
    updateWa();
    if (window.gsap && !reducedMotion()) gsap.fromTo($('.pp', el), { scale: 0.98, autoAlpha: 0.6 }, { scale: 1, autoAlpha: 1, duration: 0.5, ease: 'power2.out' });
  }

  function updateWa() {
    const form = $('.rform', el);
    const a = $('[data-wa]', el);
    if (!a || !form) return;
    const name = form.name?.value?.trim();
    const est = estimate();
    let msg = whatsappSummary() + `\n• ${t('summary.passportNo')}: ${store.get().ref}`;
    if (est) msg += `\n• ${t('summary.estimate')}: ${$('.est__total', el)?.textContent.replace(/\s+/g, ' ').trim()}`;
    if (name) msg += `\n\n${name}`;
    a.href = waLink(msg);
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-edit]');
    if (!b) return;
    const k = b.dataset.edit;
    ({ treatment: editTreatment, doctor: editDoctor, dates: editDates, hotel: editHotel, activities: editActivities })[k]?.(refresh, ctx);
  });

  // ----- Form -----
  const form = $('.rform', el);
  const persist = () => {
    const f = new FormData(form);
    store.set({ contact: { name: f.get('name') || '', email: f.get('email') || '', phone: f.get('phone') || '', country: f.get('country') || '', message: f.get('message') || '' } });
    updateWa();
  };
  form.addEventListener('input', persist);
  form.addEventListener('change', (e) => {
    if (e.target.type === 'file') {
      const files = [...e.target.files];
      const tooBig = files.filter((f) => f.size > 10 * 1024 * 1024);
      if (tooBig.length) { toast(t('summary.uploadHint')); e.target.value = ''; }
      $('.drop__list', form).textContent = e.target.files.length
        ? t('summary.filesSelected', { n: e.target.files.length }) + ': ' + [...e.target.files].map((f) => f.name).join(', ')
        : t('summary.noFiles');
    }
  });

  function validate() {
    let ok = true;
    const setErr = (input, msg) => {
      const err = input.closest('.fld, .consent').querySelector('.fld__err');
      err.textContent = msg || '';
      input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (msg && ok) { input.focus(); ok = false; }
    };
    ['name', 'email', 'phone', 'country'].forEach((n) => {
      const i = form.elements[n];
      let msg = i.value.trim() ? '' : t('summary.required');
      if (!msg && n === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(i.value.trim())) msg = t('summary.invalidEmail');
      setErr(i, msg);
    });
    setErr(form.elements.consent, form.elements.consent.checked ? '' : t('summary.consentRequired'));
    return ok;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validate()) return;
    const btn = $('[type="submit"]', form);
    btn.disabled = true;
    btn.innerHTML = t('summary.sending');
    const s = store.get();
    const fd = new FormData(form);
    fd.append('reference', s.ref);
    fd.append('summary', whatsappSummary());
    fd.append('journey', JSON.stringify({ ...s, contact: undefined }));
    fd.append('language', s.lang);
    let demo = false;
    try {
      if (!cfg.formEndpoint) { demo = true; await new Promise((r) => setTimeout(r, 900)); }
      else {
        const res = await fetch(cfg.formEndpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(res.status);
      }
      success(demo);
    } catch (err) {
      console.error(err);
      toast(t('summary.error'), 4000);
      btn.disabled = false;
      btn.innerHTML = `${t('summary.submit')}${icon('i-arrow', 18)}`;
    }
  });

  function success(demo) {
    const wrap = $('.rform-wrap', el);
    wrap.innerHTML = `<div class="done">
      <svg class="done__seal" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="36"/><path d="M24 41l11 11 21-23"/></svg>
      <h2 class="done__title">${t('summary.successTitle')}</h2>
      <p>${t('summary.successText')}</p>
      <p class="done__ref">${t('summary.passportNo')} <b>${store.get().ref}</b></p>
      ${demo ? `<p class="dates__warn">${icon('i-info', 16)}<span>${t('summary.demoMode')}</span></p>` : ''}
      <button type="button" class="btn btn--ghost" data-restart>${t('summary.startOver')}</button>
    </div>`;
    if (window.gsap && !reducedMotion()) {
      gsap.fromTo($('.done__seal path', wrap), { strokeDasharray: 60, strokeDashoffset: 60 }, { strokeDashoffset: 0, duration: 0.8, delay: 0.2 });
      gsap.fromTo($('.done', wrap), { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.6 });
    }
    $('[data-restart]', wrap).addEventListener('click', () => { store.reset(); applyTint(); ctx.go('welcome'); });
  }

  return {
    el,
    mounted() { updateWa(); },
    enter() {
      if (!window.gsap || reducedMotion()) return;
      const pp = $('.pp', el);
      gsap.timeline({ delay: 0.15 })
        .fromTo(pp, { y: 80, rotateX: 18, autoAlpha: 0, transformPerspective: 1200 }, { y: 0, rotateX: 0, autoAlpha: 1, duration: 1.1, ease: 'power3.out' })
        .fromTo($$('.pp__field', pp), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.07 }, '-=0.5')
        .fromTo($('.pp__stamp', pp), { scale: 2.4, rotate: -30, autoAlpha: 0 }, { scale: 1, rotate: -14, autoAlpha: 0.9, duration: 0.5, ease: 'power4.in' }, '-=0.2')
        .fromTo(pp, { x: 0 }, { x: 2, duration: 0.05, yoyo: true, repeat: 3 })
        .fromTo($('.pp__shine', pp), { xPercent: -120 }, { xPercent: 120, duration: 1.4, ease: 'power2.inOut' }, '-=0.1')
        .fromTo($$('.sum-grid > *', el), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.12 }, '-=1.2');
    }
  };
}
