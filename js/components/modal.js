// Accessible modal dialog with focus trap, ESC to close and GSAP entrance.
import { icon, dur } from '../utils.js';
import { t } from '../i18n.js';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

export function openModal({ title = '', html = '', wide = false, footer = '', onMount, onClose, label } = {}) {
  const root = document.getElementById('modal-root');
  const prevFocus = document.activeElement;
  const id = 'm' + Math.random().toString(36).slice(2, 8);
  const wrap = document.createElement('div');
  wrap.className = 'modal';
  wrap.innerHTML = `
    <div class="modal__backdrop" data-close></div>
    <div class="modal__panel ${wide ? 'modal__panel--wide' : ''}" role="dialog" aria-modal="true" ${title ? `aria-labelledby="${id}"` : `aria-label="${label || ''}"`}>
      <button class="modal__close" type="button" data-close aria-label="${t('common.close')}">${icon('i-close', 18)}</button>
      ${title ? `<h2 class="modal__title" id="${id}">${title}</h2>` : ''}
      <div class="modal__body">${html}</div>
      ${footer ? `<div class="modal__footer">${footer}</div>` : ''}
    </div>`;
  root.appendChild(wrap);
  document.body.classList.add('has-modal');
  const panel = wrap.querySelector('.modal__panel');

  if (window.gsap) {
    gsap.fromTo(wrap.querySelector('.modal__backdrop'), { opacity: 0 }, { opacity: 1, duration: dur(0.3) });
    gsap.fromTo(panel, { opacity: 0, y: 24, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: dur(0.5), ease: 'power3.out' });
  }

  let closed = false;
  function close(result) {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    const done = () => {
      wrap.remove();
      if (!root.children.length) document.body.classList.remove('has-modal');
      prevFocus?.focus?.({ preventScroll: true });
      onClose?.(result);
    };
    if (window.gsap) {
      gsap.to(panel, { opacity: 0, y: 16, scale: 0.98, duration: dur(0.25) });
      gsap.to(wrap.querySelector('.modal__backdrop'), { opacity: 0, duration: dur(0.25), onComplete: done });
    } else done();
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'Tab') {
      const f = [...panel.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });

  const api = { el: wrap, panel, body: wrap.querySelector('.modal__body'), close };
  onMount?.(api);
  setTimeout(() => (panel.querySelector('[autofocus]') || panel.querySelector('.modal__close')).focus(), 30);
  return api;
}
