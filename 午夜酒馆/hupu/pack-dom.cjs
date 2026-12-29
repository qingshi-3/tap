// Hupu uses a small, closed vocabulary of elements for pack art and descriptions.
// Parse the game's own fragments as inert XML, then build a fresh DOM tree.
// No input element, event handler, arbitrary URL or style is adopted into the page.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

function packFace(markup) {
  const out = document.createDocumentFragment();
  const xml = String(markup || '').replace(/<img\b([^<>]*?)(?:\s*\/)?\s*>/g, '<img$1/>');
  if (/<[!?]/.test(xml)) return out;
  const parsed = new DOMParser().parseFromString('<face>' + xml + '</face>', 'application/xml');
  if (parsed.documentElement.localName !== 'face' || parsed.querySelector('parsererror')) return out;
  const color = /^(?:#[0-9a-f]{3,8}|rgba?\([\d.,\s]+\))$/i;
  const svgNS = 'http://www.w3.org/2000/svg';
  function copy(parent, source) {
    for (const node of source.childNodes) {
      if (node.nodeType === 3) {
        parent.appendChild(document.createTextNode(node.nodeValue));
        continue;
      }
      const tag = node.localName;
      if (node.nodeType !== 1 || node.namespaceURI ||
          !/^(?:div|span|b|i|img|canvas|svg|rect)$/.test(tag)) continue;
      const el = tag === 'svg' || tag === 'rect' ? document.createElementNS(svgNS, tag) : document.createElement(tag);
      for (const {name, value} of node.attributes) {
        if (name === 'style') {
          for (const pair of value.split(';')) {
            const [key, val] = pair.split(':').map(s => s.trim());
            if ((/^(?:--card-glow|--ins-col|color|background)$/.test(key) && color.test(val)) ||
                (key === 'image-rendering' && val === 'pixelated') || (key === 'object-fit' && val === 'contain')) {
              el.style.setProperty(key, val);
            }
          }
        } else if (name === 'src' && tag === 'img') {
          // Card backs and inscriptions come from this zip. Upgrade icons are local canvas PNGs.
          if (/^\.\/assets\/(?:icons|ui)\/[\w-]+\.png(?:\?v=\d+)?$/.test(value) ||
              /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(value)) el.src = value;
        } else if (/^(?:class|alt|title|aria-hidden|draggable|data-(?:unit|theme-id|fx|frost-id|frost-tier|look))$/.test(name) ||
                   (/^(?:width|height|x|y)$/.test(name) && /^\d{1,3}$/.test(value)) ||
                   (name === 'fill' && color.test(value)) ||
                   (name === 'shape-rendering' && value === 'crispEdges') ||
                   (name === 'viewBox' && /^[\d.\s-]+$/.test(value))) {
          el.setAttribute(name, value);
        }
      }
      copy(el, node);
      parent.appendChild(el);
    }
  }
  copy(out, parsed.documentElement);
  return out;
}

function makeCard(c, i, x, dx, dy, rot, back) {
  const tier = Object.hasOwn(TIER, c.tier) ? c.tier : 'B';
  const card = document.createElement('div');
  card.className = 'pr-card tier-' + tier + ' pr-in';
  card.dataset.i = String(i);
  card.style.left = x + 'px';
  card.style.top = CARD_TOP + 'px';
  card.style.setProperty('--arc', (-76 + 12 * Math.abs(rot / 9)) + 'px');
  card.style.setProperty('--delay', (-i * 1.06) + 's');
  card.style.setProperty('--dx', dx + 'px');
  card.style.setProperty('--dy', dy + 'px');
  card.style.setProperty('--r0', rot + 'deg');
  card.style.setProperty('--tc', tierOf(tier).col);
  function part(parent, name, decorative = false) {
    const el = document.createElement('div');
    el.className = name;
    if (decorative) el.setAttribute('aria-hidden', 'true');
    parent.appendChild(el);
    return el;
  }
  part(card, 'pr-card-glow', true);
  part(card, 'pr-card-rays', true);
  const inner = part(card, 'pr-inner');
  part(inner, 'pr-back').appendChild(packFace(window.MT.cardBackHtml(back)));
  part(inner, 'pr-front').appendChild(packFace(c.frontHtml));
  part(card, 'pr-stamp', true).textContent = c.label || tier;
  return card;
}

module.exports = function adaptPack(dir) {
  const file = path.join(dir, 'js', 'packReveal.js');
  let source = fs.readFileSync(file, 'utf8');
  const replace = (pattern, content) => {
    assert.equal([...source.matchAll(pattern)].length, 1, 'packReveal 模板结构变化 ' + pattern);
    source = source.replace(pattern, () => content);
  };
  replace(/  class PackReveal \{/g, packFace.toString() + '\n\n' + makeCard.toString() + '\n\n  class PackReveal {');
  replace(/wrap\.innerHTML = cards\.map\(\(c, i\) => \{/g, 'wrap.replaceChildren(...cards.map((c, i) => {');
  replace(/return `\s*<div class="pr-card tier-[\s\S]*?\}\)\.join\(''\);/g,
    'return makeCard(c, i, x, dx, dy, rot, back);\n      }));');
  replace(/foot\.innerHTML = `[\s\S]*?`;/g, `const flip = document.createElement('button');
      flip.type = 'button';
      flip.className = 'pr-btn';
      flip.dataset.act = 'all';
      flip.disabled = true;
      flip.textContent = '全部翻开';
      foot.replaceChildren(flip);
      if (o.onAbandon) {
        const abandon = document.createElement('button');
        abandon.type = 'button';
        abandon.className = 'pr-btn ghost';
        abandon.dataset.act = 'abandon';
        abandon.textContent = o.abandonLabel || '放弃本包';
        foot.appendChild(abandon);
      }`);
  fs.writeFileSync(file, source);
};
