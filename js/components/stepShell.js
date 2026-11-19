// Common frame for every step: heading, trust ribbon, body slot and sticky action bar.
import { t } from '../i18n.js';
import { icon } from '../utils.js';
import { STEPS } from '../router.js';

export function trustRibbon() {
  return `<div class="trust-ribbon">
    <span>${icon('i-chat')}${t('trust.freeConsult')}</span>
    <span>${icon('i-scale')}${t('trust.transparent')}</span>
    <span>${icon('i-headset')}${t('trust.interpreter')}</span>
  </div>`;
}

export function stepShell({ step, title, lead = '', body = '', nextLabel, nextDisabled = true, hideNext = false }) {
  const idx = STEPS.indexOf(step);
  const el = document.createElement('section');
  el.className = `step step--${step}`;
  el.dataset.step = step;
  el.setAttribute('aria-labelledby', `h-${step}`);
  el.innerHTML = `
    <header class="step__head">
      <p class="eyebrow">${t('common.stepOf', { n: idx + 1, total: STEPS.length })}</p>
      <h1 class="h-display" id="h-${step}">${title}</h1>
      ${lead ? `<p class="lead">${lead}</p>` : ''}
      ${trustRibbon()}
    </header>
    <div class="step__body">${body}</div>
    <div class="step__bar">
      <div class="step__bar-inner">
        <button type="button" class="btn btn--text step__back">${icon('i-arrow-left', 16)}<span>${t('common.back')}</span></button>
        <p class="step__hint" aria-live="polite"></p>
        ${hideNext ? '' : `<button type="button" class="btn btn--gold step__next" ${nextDisabled ? 'disabled' : ''}>
          <span>${nextLabel || t('common.continue')}</span>${icon('i-arrow', 18)}</button>`}
      </div>
    </div>`;
  return el;
}
