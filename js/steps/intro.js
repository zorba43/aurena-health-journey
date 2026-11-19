// Cinematic opening (~4.5 s). Plays once; afterwards the welcome hero renders in its final state.
import { flags } from '../store.js';
import { $, $$, reducedMotion } from '../utils.js';

let breathing;

function splitWords(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.innerHTML = words.map((w) => `<span class="w">${w} </span>`).join('');
  return $$('.w', el);
}

function startBreathing() {
  if (reducedMotion() || breathing) return;
  breathing = gsap.to('.intro__logo', { scale: 1.015, duration: 4.2, ease: 'sine.inOut', yoyo: true, repeat: -1 });
}

function prepareCoast() {
  const line = $('.coast__line');
  const flight = $('.coast__flight');
  [line, flight].forEach((p) => {
    const len = p.getTotalLength();
    p.style.strokeDasharray = p === flight ? '3 5' : `${len}`;
    p.dataset.len = len;
  });
  return { line, flight };
}

export function playIntro({ force = false } = {}) {
  const intro = $('#intro');
  const seen = flags.get('introSeen') === '1';
  const record = new URLSearchParams(location.search).has('record');
  if (!record && (!window.gsap || reducedMotion() || (seen && !force))) {
    flags.set('introSeen', '1');
    startBreathing();
    return;
  }

  intro.classList.add('intro--play');
  const { line } = prepareCoast();
  const len = Number(line.dataset.len);
  const words = splitWords($('.intro__tagline'));

  const tl = gsap.timeline({
    defaults: { ease: 'power3.out' },
    onComplete: finish
  });

  gsap.set('.site-header', { autoAlpha: 0, y: -12 });
  gsap.set('.intro__logo', { autoAlpha: 0, scale: 0.9, filter: 'blur(10px)' });
  gsap.set(line, { strokeDashoffset: len });
  gsap.set(['.coast__sea', '.coast__flight', '.coast__cities g'], { autoAlpha: 0 });
  gsap.set(words, { autoAlpha: 0, yPercent: 60 });
  gsap.set(['.intro__lead', '.intro__cta', '.trust-strip li'], { autoAlpha: 0, y: 18 });

  tl.to('.intro__veil', { autoAlpha: 0, duration: 1.4, ease: 'power2.inOut' }, 0)
    .to('.intro__logo', { autoAlpha: 1, scale: 1.03, filter: 'blur(0px)', duration: 1.5 }, 0.15)
    .to('.intro__logo', { scale: 1, duration: 1.1, ease: 'sine.inOut' }, 1.65)
    .fromTo('.intro__shine', { autoAlpha: 1, backgroundPosition: '130% 0' }, { backgroundPosition: '-30% 0', duration: 1.4, ease: 'power2.inOut' }, 1.1)
    .to('.intro__shine', { autoAlpha: 0, duration: .3 }, 2.4)
    .to('.site-header', { autoAlpha: 1, y: 0, duration: .8 }, 0.6)
    .to(line, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut' }, 1.5)
    .to('.coast__sea', { autoAlpha: 1, duration: 1.2 }, 2.2)
    .to('.coast__cities g', { autoAlpha: 1, duration: .4, stagger: .12 }, 2.1)
    .to('.coast__flight', { autoAlpha: .8, duration: .6 }, 2.8)
    .to(words, { autoAlpha: 1, yPercent: 0, duration: .9, stagger: .06 }, 2.5)
    .to('.intro__lead', { autoAlpha: 1, y: 0, duration: .8 }, 3.3)
    .to('.intro__cta', { autoAlpha: 1, y: 0, duration: .8 }, 3.5)
    .to('.trust-strip li', { autoAlpha: 1, y: 0, duration: .7, stagger: .08 }, 3.7);

  // ?record — paused, externally seekable timeline for rendering the intro to video.
  if (new URLSearchParams(location.search).has('record')) {
    document.body.classList.add('is-record');
    tl.pause(0);
    window.__introTL = tl;
  }

  const skip = $('#intro-skip');
  const onSkip = () => tl.progress(1);
  skip.addEventListener('click', onSkip, { once: true });
  document.addEventListener('keydown', function esc(e) {
    if (e.key === 'Escape') { onSkip(); document.removeEventListener('keydown', esc); }
  });

  function finish() {
    intro.classList.remove('intro--play');
    flags.set('introSeen', '1');
    gsap.set(['.intro__logo', '.coast__line', '.site-header'], { clearProps: 'filter,transform' });
    startBreathing();
    $('#cta-begin')?.focus({ preventScroll: true });
  }
}
