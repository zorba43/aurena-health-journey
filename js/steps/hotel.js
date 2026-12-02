// Step 4 — partner hotel carousel, in-card room selection, nights calculation, VIP transfer.
import { t, L, formatMoney, formatDate } from '../i18n.js';
import { store } from '../store.js';
import { db, getHotel, getRoom, nights, hotelNights, hospitalNights, roomsNeeded } from '../data.js';
import { stepShell } from '../components/stepShell.js';
import { carouselMarkup, initCarousel } from '../components/carousel.js';
import { $, $$, icon, dur, esc, seeded, revealSafely } from '../utils.js';

const FEATURE_ICON = {
  quietRoom: 'i-moon', roomService: 'i-clock', nurseOnCall: 'i-shield', elevator: 'i-arrow', blackout: 'i-moon',
  dietMenu: 'i-check', walkToClinic: 'i-pin', accessible: 'i-check', laundry: 'i-check', seaView: 'i-globe', adultsOnly: 'i-users'
};

/** Placeholder rates are flagged until the hotel's contracted rates are in. */
const rateTag = (h) => (h.demo ? '<em class="demo-tag">DEMO</em>' : h.ratesConfirmed === false ? `<em class="demo-tag">${t('hotel.rateTbc')}</em>` : '');

/** Generated vector "postcard" for each hotel — calm Antalya coast, no stock photos. */
function scene(h) {
  const c = h.scene;
  const r = seeded(h.id);
  const builds = {
    tower: `<rect x="190" y="70" width="46" height="110" rx="3"/><rect x="242" y="96" width="34" height="84" rx="3"/>${[...Array(8)].map((_, i) => `<rect class="win" x="${197 + (i % 3) * 13}" y="${82 + Math.floor(i / 3) * 22}" width="6" height="10"/>`).join('')}`,
    old: `<path d="M170 180v-60l26-20 26 20v60z"/><path d="M226 180v-44h44v44z"/><path d="M238 136a10 10 0 0 1 20 0"/><rect x="246" y="64" width="8" height="72"/><path d="M243 64h14l-7-14z"/>`,
    modern: `<rect x="180" y="90" width="100" height="90" rx="6"/><path d="M180 112h100M180 134h100M180 156h100" class="line"/><rect x="214" y="70" width="32" height="20" rx="3"/>`,
    mountain: `<path d="M0 150 L70 70 L120 120 L170 50 L260 140 L320 90 L400 150 Z" class="mnt"/><rect x="230" y="110" width="60" height="70" rx="3"/><path d="M230 128h60M230 146h60" class="line"/>`,
    villa: `<path d="M180 180v-40l34-24 34 24v40z"/><path d="M256 180v-30l24-16 24 16v30z"/><path d="M150 180c0-30 6-50 10-60 4 10 10 30 10 60z" class="tree"/><path d="M318 180c0-36 8-56 12-68 4 12 12 32 12 68z" class="tree"/>`,
    city: `<rect x="150" y="100" width="40" height="80" rx="2"/><rect x="196" y="76" width="44" height="104" rx="2"/><rect x="246" y="112" width="36" height="68" rx="2"/><rect x="288" y="92" width="30" height="88" rx="2"/>`
  };
  const sunX = 60 + r() * 60;
  return `<svg class="hscene" viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="sky-${h.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf2"/><stop offset="1" stop-color="${c.sky}"/></linearGradient>
      <linearGradient id="sea-${h.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.sea}"/><stop offset="1" stop-color="#f7f2ea"/></linearGradient>
    </defs>
    <rect width="400" height="220" fill="url(#sky-${h.id})"/>
    <circle class="hscene__sun" cx="${sunX}" cy="78" r="26" fill="${c.sun}" opacity=".75"/>
    <g class="hscene__build">${builds[c.build] || builds.modern}</g>
    <rect y="178" width="400" height="42" fill="url(#sea-${h.id})"/>
    <path class="hscene__wave" d="M0 190 Q 25 186 50 190 T 100 190 T 150 190 T 200 190 T 250 190 T 300 190 T 350 190 T 400 190"/>
    <path class="hscene__wave" d="M0 202 Q 25 198 50 202 T 100 202 T 150 202 T 200 202 T 250 202 T 300 202 T 350 202 T 400 202" opacity=".6"/>
  </svg>`;
}

function stars(n) { return n ? `<span class="stars" aria-label="${n}★">${icon('i-star', 13).repeat(n)}</span>` : ''; }

function roomRow(h, room, sel, n, rooms) {
  const total = room.pricePerNight * Math.max(1, n) * rooms;
  return `<li class="room ${sel ? 'is-on' : ''} ${room.photo ? 'has-photo' : ''}" data-room="${room.id}">
    ${room.photo ? `<img class="room__photo" src="${esc(room.photo)}" alt="${esc(L(room.name))}" loading="lazy" decoding="async">` : ''}
    <div class="room__main">
      <p class="room__name">${L(room.name)}</p>
      ${room.size || room.beds ? `<p class="room__meta">${[room.size ? `${room.size} m²` : '', L(room.beds)].filter(Boolean).join(' · ')}</p>` : ''}
    </div>
    <div class="room__price">
      <p><b>${formatMoney(room.pricePerNight)}</b> <small>${t('hotel.perNight')}</small> ${rateTag(h)}</p>
      <p class="room__total">${t('hotel.stayFor', { n, r: rooms })} · ${formatMoney(total)}</p>
    </div>
    <button type="button" class="btn btn--sm ${sel ? 'btn--ink' : 'btn--ghost'}" data-pick-room="${room.id}" data-no-select>
      ${sel ? icon('i-check', 14) + t('hotel.roomSelected') : t('hotel.selectRoom')}
    </button>
  </li>`;
}

function card(h, s) {
  const sel = h.id === s.hotel;
  const n = hotelNights(s);
  const rooms = roomsNeeded(s);
  return `
  <div class="swiper-slide hslide" data-id="${h.id}">
    <article class="pcard hcard ${sel ? 'is-selected' : ''}" aria-label="${esc(h.name)}">
      <div class="hcard__art">
        ${h.photos?.length ? `<img class="hcard__photo" src="${esc(h.photos[0])}" alt="${esc(h.name)}" loading="lazy" decoding="async">` : scene(h)}
        ${h.demo ? '<em class="demo-tag hcard__demo">DEMO</em>' : ''}
        ${h.minutesToClinic ? `<span class="hcard__dist">${icon('i-car', 14)}${t('hotel.minutes', { n: h.minutesToClinic })}</span>` : ''}
        <span class="pcard__check">${icon('i-check', 16)}</span>
      </div>
      <div class="pcard__body">
        <div class="hcard__top">${stars(h.stars)}<span class="hcard__area">${icon('i-pin', 13)}${esc(h.area)}</span></div>
        <h2 class="pcard__title">${esc(h.name)}</h2>
        <p class="pcard__desc">${esc(L(h.desc))}</p>
        <ul class="hcard__feats">
          ${h.features.map((f) => `<li>${icon(FEATURE_ICON[f] || 'i-check', 14)}${t('features.' + f)}</li>`).join('')}
        </ul>
        ${h.warnings.map((w) => `<p class="hcard__warn">${icon('i-warn', 14)}<span>${t('features.' + w)}</span></p>`).join('')}
        <div class="pcard__foot">
          <p class="hcard__from"><small>${t('common.from')}</small> <b>${formatMoney(Math.min(...h.rooms.map((r) => r.pricePerNight)))}</b> <small>${t('hotel.perNight')}</small> ${rateTag(h)}</p>
          <button type="button" class="btn btn--sm ${sel ? 'btn--ink' : 'btn--gold'}" data-select>${t('hotel.chooseRoom')}</button>
        </div>
      </div>
      <div class="hcard__rooms" aria-hidden="true">
        <div class="hcard__rooms-head">
          <p class="side__h">${t('hotel.rooms')}</p>
          <button type="button" class="hcard__rooms-close" data-close-rooms data-no-select aria-label="${t('common.close')}">${icon('i-close', 16)}</button>
        </div>
        <p class="hcard__rooms-name">${esc(h.name)}</p>
        <ul class="rooms">${h.rooms.map((r) => roomRow(h, r, sel && r.id === s.room, n, rooms)).join('')}</ul>
      </div>
    </article>
  </div>`;
}

export function render(ctx) {
  const s = store.get();
  const n = nights(s);
  const hn = hotelNights(s);
  const hosp = hospitalNights(s)[1];
  const initial = Math.max(0, db.hotels.findIndex((h) => h.id === s.hotel));

  const el = stepShell({
    step: 'hotel',
    title: t('hotel.title'),
    lead: t('hotel.lead'),
    body: `
      <div class="stay-badge">
        ${icon('i-moon', 16)}<b>${t('hotel.nightsBadge', { n })}</b>
        <span>${formatDate(s.dateIn, { day: 'numeric', month: 'short' })} – ${formatDate(s.dateOut, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        <span>· ${t('summary.patientsShort', { n: s.travellers.patients })}${s.travellers.companions ? ' + ' + t('summary.companionsShort', { n: s.travellers.companions }) : ''}</span>
      </div>
      ${hosp && hn < n ? `<p class="stay-note">${icon('i-clinic', 16)}<span>${t('hotel.hospitalNote', { h: n - hn, o: hn })}</span></p>` : ''}
      ${carouselMarkup(db.hotels.map((h) => card(h, s)).join(''), 'carousel--hotel')}
      <label class="card-surface toggle-row transfer">
        <span class="transfer__icon">${icon('i-car', 26)}</span>
        <span class="transfer__text">
          <span class="side__h">${t('hotel.transfer')}</span>
          <span class="toggle-row__hint">${t('hotel.transferDesc')}</span>
        </span>
        <span class="transfer__price">${formatMoney(window.AURENA_CONFIG.transferPrice)} <em class="demo-tag">DEMO</em></span>
        <input type="checkbox" class="switch" data-transfer ${s.transfer ? 'checked' : ''}>
      </label>`
  });
  let swiper;

  const updateNext = () => {
    const cur = store.get();
    const ok = !!getRoom(getHotel(cur.hotel), cur.room);
    ctx.setNext(ok, ok ? '' : t('hotel.hint'));
  };

  function openRooms(slide, open = true) {
    $$('.hcard.is-rooms', el).forEach((c) => { if (c !== slide.querySelector('.hcard')) closeRooms(c); });
    const c = $('.hcard', slide);
    const panel = $('.hcard__rooms', c);
    c.classList.toggle('is-rooms', open);
    panel.setAttribute('aria-hidden', String(!open));
    if (open && window.gsap) {
      gsap.fromTo(panel, { yPercent: 100 }, { yPercent: 0, duration: dur(0.6), ease: 'power3.out' });
      gsap.fromTo($$('.room', panel), { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: dur(0.4), stagger: 0.07, delay: dur(0.2) });
    }
    if (open) { revealSafely(c); setTimeout(() => $('[data-pick-room]', panel)?.focus({ preventScroll: true }), 50); }
  }
  function closeRooms(c) {
    const panel = $('.hcard__rooms', c);
    const done = () => { c.classList.remove('is-rooms'); panel.setAttribute('aria-hidden', 'true'); window.gsap?.set(panel, { clearProps: 'transform' }); };
    if (window.gsap) gsap.to(panel, { yPercent: 100, duration: dur(0.4), ease: 'power2.in', onComplete: done }); else done();
  }

  function pickRoom(hotelId, roomId) {
    store.set({ hotel: hotelId, room: roomId });
    $$('.hslide', el).forEach((slide) => {
      const on = slide.dataset.id === hotelId;
      const c = $('.hcard', slide);
      c.classList.toggle('is-selected', on);
      const cta = $('.pcard__foot [data-select]', c);
      cta.className = `btn btn--sm ${on ? 'btn--ink' : 'btn--gold'}`;
      $$('.room', c).forEach((li) => {
        const rOn = on && li.dataset.room === roomId;
        li.classList.toggle('is-on', rOn);
        const b = $('[data-pick-room]', li);
        b.className = `btn btn--sm ${rOn ? 'btn--ink' : 'btn--ghost'}`;
        b.innerHTML = rOn ? icon('i-check', 14) + t('hotel.roomSelected') : t('hotel.selectRoom');
      });
    });
    ctx.refreshMap();
    updateNext();
    const c = $(`.hslide[data-id="${hotelId}"] .hcard`, el);
    setTimeout(() => closeRooms(c), dur(0.5) * 1000);
  }

  el.addEventListener('click', (e) => {
    const close = e.target.closest('[data-close-rooms]');
    if (close) { closeRooms(close.closest('.hcard')); return; }
    const pick = e.target.closest('[data-pick-room]');
    if (pick) { pickRoom(pick.closest('.hslide').dataset.id, pick.dataset.pickRoom); }
  });
  $('[data-transfer]', el).addEventListener('change', (e) => store.set({ transfer: e.target.checked }));

  return {
    el,
    mounted() {
      swiper = initCarousel($('.carousel', el), { initial, onSelect: (i, slide) => openRooms(slide) });
      swiper.on('slideChange', () => $$('.hcard.is-rooms', el).forEach(closeRooms));
      updateNext();
    },
    enter() {
      if (!window.gsap) return;
      gsap.fromTo($$('.hslide .pcard', el),
        { autoAlpha: 0, y: 70, scale: 0.9 },
        { autoAlpha: 1, y: 0, scale: 1, duration: dur(1), ease: 'power3.out', stagger: 0.08, delay: dur(0.15), clearProps: 'transform' });
      gsap.fromTo($$('.hscene__sun', el), { attr: { cy: 120 } }, { attr: { cy: 78 }, duration: dur(1.6), ease: 'power2.out', delay: dur(0.3) });
    },
    destroy() { swiper?.destroy(true, true); }
  };
}
