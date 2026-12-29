// UI_SHOTS=/tmp/hand node tools/check-hand-legibility.cjs 8091
// Temporary browser profile, localhost only. Exercise the actual battle renderer.
'use strict';
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = 'http://127.0.0.1:' + Number(process.argv[2] || 8091);
const out = process.env.UI_SHOTS;

async function deal(ids) {
  const app = MT.app;
  app.battle.hand = ids.map(id => MT.V14_DATA.makeHeroInstance(id));
  app.syncBattleUI();
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

function inspect() {
  const cards = [...document.querySelectorAll('#bt-cards-row .v14-card')];
  const issues = [], fonts = [];
  const overlap = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const rect = el => el.getBoundingClientRect();
  for (const [i, card] of cards.entries()) {
    const h = MT.app.battle.hand[i];
    const tag = cards.length + '/' + h.id + ' ' + h.shortName + ' ' + MT.app.getShortPerk(h);
    const name = card.querySelector('.v14-card-name'), perk = card.querySelector('.v14-card-perk');
    const box = rect(perk), title = rect(name);
    const right = Math.min(rect(card).right, cards[i+1] ? rect(cards[i+1]).left : Infinity);
    const problems = new Set();
    if (name.scrollWidth > name.clientWidth + 1 || title.right > right + 1) problems.add('name clipped');
    if (overlap(title, box)) problems.add('name/description overlap');
    const stats = [...card.querySelectorAll('.v14-card-atk, .v14-card-def')].map(rect);
    if (stats.some(r => r.right > right + 1 || overlap(r, title) || overlap(r, box))) problems.add('stat overlap');
    if (stats.length === 2 && overlap(...stats)) problems.add('atk/def overlap');
    const nums = text => (text.match(/\d+(?:\.\d+)?%?/g) || []).join(',');
    if (nums(perk.textContent) !== nums(MT.app.getShortPerk(h))) problems.add('numeric content changed');
    // Measure rendered glyph runs, not shadows, ornamental borders or offscreen canvas size.
    const walker = document.createTreeWalker(perk, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let minFont = Infinity;
    while (walker.nextNode()) {
      const text = walker.currentNode;
      if (!text.data.trim()) continue;
      minFont = Math.min(minFont, parseFloat(getComputedStyle(text.parentElement).fontSize));
      range.selectNodeContents(text);
      for (const r of range.getClientRects()) {
        if (r.left < box.left - 1 || r.right > Math.min(box.right, right) + 1 ||
            r.top < box.top - 1 || r.bottom > box.bottom + 1) problems.add('text outside perk');
        if (overlap(r, title)) problems.add('text/name collision');
      }
    }
    if (!Number.isFinite(minFont)) problems.add('missing description');
    fonts.push(minFont);
    if (problems.size) issues.push(tag + ' — ' + [...problems].join(', '));
  }
  return { issues, fonts };
}

(async () => {
  if (out) fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const errors = [], issues = new Set();
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', r => r.request().url().startsWith(base + '/') ? r.continue() : r.abort());
    await page.goto(base);
    await page.waitForFunction(() => window.MT?.app);
    await page.waitForSelector('#boot-preloader', { state: 'hidden' });
    await page.evaluate(() => {
      Object.assign(MT.app.meta.data, { tutorialDone: true, tipsOff: true });
      MT.app.startNewRun('hero_02', true);
    });
    await page.waitForFunction(() => MT.app.battle && !MT.app.busy && !MT.app.transition?.active);
    await page.waitForSelector('#hero-sortie-veil', { state: 'hidden' });
    const { ids, long } = await page.evaluate(async () => {
      MT.tips.clear();
      await document.fonts.ready;
      const templates = Object.values(MT.V14_DATA.ALL_HERO_MAP).filter(h => h.enabled);
      return { ids: templates.map(h => h.id), long: templates.filter(h => h.short?.length > 14).slice(0,2).map(h => h.id) };
    });
    assert(ids.length > 0 && long.length === 2);
    const sample = ['st_blade', 'st_guard', 'st_drummer', 'st_app_frost', ...long, 'st_scout', 'st_app_discard'];
    for (const n of [6,7,8]) {
      await page.evaluate(deal, sample.slice(0,n));
      await page.waitForTimeout(950);
      const first = await page.evaluate(inspect);
      first.issues.forEach(x => issues.add(x));
      console.log(n, 'sample min px per card', first.fonts);
      if (first.fonts.slice(0,3).some(v => v < 16)) issues.add(n + ' starter card font below 16');
      if (out) await page.screenshot({ path: path.join(out, 'hand-' + n + '.png') });
      await page.evaluate(async () => {
        for (const h of MT.app.battle.hand) Object.assign(h, { weaponRune:'w_iron', soulSeal:'s_double' });
        MT.app.syncBattleUI();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      assert.equal(await page.locator('#bt-cards-row .v14-inscrip-pill').count(), 2*n);
      (await page.evaluate(inspect)).issues.forEach(x => issues.add('inscribed ' + x));
      if (out) await page.screenshot({ path: path.join(out, 'badges-' + n + '.png') });
      // The last card is unobstructed. Always include each template in a covered slot.
      const stride = n > 6 ? n - 1 : n;
      for (let start = 0; start < ids.length; start += stride) {
        const batch = Array.from({ length:n }, (_, i) => ids[(start+i) % ids.length]);
        await page.evaluate(deal, batch);
        const result = await page.evaluate(inspect);
        assert.equal(result.fonts.length, n);
        result.issues.forEach(x => issues.add(x));
      }
      console.log(n, 'cards, enabled templates checked', ids.length);
    }
    if (out) fs.writeFileSync(path.join(out, 'hand-report.json'), JSON.stringify({ errors, issues: [...issues] }, null, 2));
    assert.deepEqual(errors, []);
    assert.equal(issues.size, 0, [...issues].slice(0,12).join('\n'));
    console.log('PASS battle hand layout');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
