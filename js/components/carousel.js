// Swiper wrapper shared by the treatment, doctor and hotel steps.
// Centered, focus-on-active carousel: swipe on touch, drag/arrow keys/buttons on desktop.
import { icon, reducedMotion } from '../utils.js';
import { t } from '../i18n.js';

export function carouselMarkup(slidesHtml, cls = '') {
  return `
    <div class="carousel ${cls}">
      <div class="swiper">
        <div class="swiper-wrapper">${slidesHtml}</div>
      </div>
      <div class="carousel__nav">
        <button type="button" class="carousel__arrow carousel__prev" aria-label="${t('common.prev')}">${icon('i-chevron-left', 20)}</button>
        <p class="carousel__count" aria-hidden="true"><b>01</b><span class="carousel__sep"></span><span class="carousel__total">01</span></p>
        <button type="button" class="carousel__arrow carousel__next" aria-label="${t('common.next')}">${icon('i-chevron-right', 20)}</button>
      </div>
      <p class="carousel__hint">${t('common.swipe')}</p>
    </div>`;
}

/**
 * @param {HTMLElement} root  element containing the carousel markup
 * @param {object} opts { initial, onSelect(index, slideEl), onChange(index, slideEl) }
 */
export function initCarousel(root, { initial = 0, onSelect, onChange } = {}) {
  const el = root.querySelector('.swiper');
  const slides = [...el.querySelectorAll('.swiper-slide')];
  const count = root.querySelector('.carousel__count');
  const pad = (n) => String(n).padStart(2, '0');
  count.querySelector('.carousel__total').textContent = pad(slides.length);

  const swiper = new Swiper(el, {
    slidesPerView: 'auto',
    centeredSlides: true,
    initialSlide: initial,
    speed: reducedMotion() ? 0 : 700,
    grabCursor: true,
    keyboard: { enabled: true, onlyInViewport: true },
    mousewheel: { forceToAxis: true, thresholdDelta: 25 },
    watchSlidesProgress: true,
    a11y: { enabled: true, slideRole: 'group' },
    navigation: { prevEl: root.querySelector('.carousel__prev'), nextEl: root.querySelector('.carousel__next') },
    on: {
      slideChange(s) {
        count.querySelector('b').textContent = pad(s.activeIndex + 1);
        onChange?.(s.activeIndex, s.slides[s.activeIndex]);
      }
    }
  });
  count.querySelector('b').textContent = pad(swiper.activeIndex + 1);

  // Click: a side card is brought into focus; on the focused card, [data-select] selects.
  el.addEventListener('click', (e) => {
    const slide = e.target.closest('.swiper-slide');
    if (!slide || e.target.closest('[data-no-select]')) return;
    const idx = slides.indexOf(slide);
    if (idx !== swiper.activeIndex) { swiper.slideTo(idx); return; }
    if (e.target.closest('[data-select]')) onSelect?.(idx, slide, e);
  });

  // Hover parallax on the focused card artwork.
  if (!reducedMotion() && window.matchMedia('(hover: hover)').matches) {
    el.addEventListener('pointermove', (e) => {
      const card = e.target.closest('.swiper-slide-active .pcard');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      card.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    });
    el.addEventListener('pointerleave', () => slides.forEach((s) => {
      const c = s.querySelector('.pcard');
      c?.style.setProperty('--px', 0); c?.style.setProperty('--py', 0);
    }));
  }

  return swiper;
}
