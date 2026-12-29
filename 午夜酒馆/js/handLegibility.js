// Preserve richText's badges, trigger labels and stat colours. Only decorate
// plain text and use the short description's spaces as phrase boundaries.
(() => {
  'use strict';
  const layouts = new WeakMap();

  function groupPerk(flow) {
    const parts = [];
    let part;
    function add(node) {
      if (!part) {
        part = document.createElement('span');
        part.className = 'perk-part';
        parts.push(part);
      }
      part.append(node);
    }
    for (const node of [...flow.childNodes]) {
      if (node.nodeType !== Node.TEXT_NODE) {
        add(node);
        continue;
      }
      const tokens = node.data.split(/(\s+|[+−-]?\d+(?:\.\d+)?%?(?:冰霜|冰|次|刀|层|盾)?)/);
      for (const token of tokens) {
        if (!token) continue;
        if (!token.trim()) { part = null; continue; }
        if (!/\d/.test(token)) { add(token); continue; }
        const number = document.createElement('span');
        const tone = /[≤≥]$/.test(part?.textContent || '') ? '' :
          token.includes('冰') ? 'hand-ice' : token.endsWith('盾') ? 'is-shd' : 'hand-value';
        number.className = 'rt-num ' + tone;
        number.textContent = token;
        add(number);
      }
    }
    flow.classList.toggle('perk-pair', parts.length === 2);
    flow.replaceChildren(...parts.flatMap((el, i) => i ? [' ', el] : [el]));
  }

  window.MT = window.MT || {};
  window.MT.handLegibility = row => {
    if (!row) return;
    const fanned = row.classList.contains('fanned-hand');
    const gap = fanned && row.querySelector('.selected-card:not(:last-child)') ? '--hand-focus-gap' : '--hand-gap';
    const widthKey = row.style.getPropertyValue(gap);
    const compact = row.closest('#stage')?.classList.contains('mobile-compact');
    let pending = [];
    for (const flow of row.querySelectorAll('.v14-perk-flow')) {
      const card = flow.closest('.v14-card');
      const key = (compact ? 'compact:' : 'wide:') + (fanned && !card.matches('.selected-card,:last-child') ? widthKey : 'full');
      if (layouts.get(flow) === key) continue;
      if (!flow.querySelector('.perk-part')) groupPerk(flow);
      flow.style.removeProperty('--perk-size');
      pending.push({flow, key});
    }
    // Batch layout reads across the hand. Reused cards need no measurement
    // until their available width changes. Never cache a hidden battle view.
    for (let size = 18; pending.length && size >= 11; size--) {
      pending = pending.filter(({flow, key}) => {
        const box = flow.parentElement;
        if (!box.clientWidth) return false;
        if (size > 11 && (flow.scrollWidth > box.clientWidth || flow.offsetHeight > box.clientHeight - 5)) return true;
        layouts.set(flow, key);
        return false;
      });
      for (const {flow} of pending) flow.style.setProperty('--perk-size', (size - 1) + 'px');
    }
  };
})();
