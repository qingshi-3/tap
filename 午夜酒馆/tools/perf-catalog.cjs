// Run with perf-run.cjs on both builds. Compare the returned geometry hashes.
'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');

module.exports = async (page, measure) => {
  const results = [];
  for (const [width, height] of [[844,390],[667,375],[1280,720]]) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(250);
    await page.tap('#btn-title-hands');
    await page.waitForSelector('.fc-grid');
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.waitForTimeout(350);
    const sample = await measure('全图鉴滚动 ' + width, () => page.evaluate(async () => {
      const body = document.querySelector('#rm-body');
      const cards = Array.from(body.querySelectorAll('.v16-codex-card'));
      const geometry = () => [body.scrollHeight, ...cards.map(c => [c.offsetTop, c.offsetLeft, c.offsetWidth, c.offsetHeight])];
      const initial = geometry(), nodes = body.querySelectorAll('*').length;
      const paint = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      for (let i = 0; i < cards.length; i += 3) {
        cards[i].scrollIntoView({block:'center',behavior:'instant'});
        await paint();
      }
      body.scrollTop = 0;
      await paint();
      const final = geometry();
      const D = MT.V14_DATA;
      const entries = [...D.SHOP_HEROES, ...D.RELICS];
      const arts = [...body.querySelectorAll('[data-frost-entry]')];
      const problems = [];
      for (const [i,item] of entries.entries()) {
        const card = arts[i];
        const expected = item.unitId ? String(item.atk) : item.cost+'G';
        if (!card || card.dataset.frostEntry !== item.id ||
            card.querySelectorAll('[data-frost-id]').length !== 1 ||
            card.querySelector('[data-frost-id]').dataset.frostId !== item.id ||
            card.querySelector('.v16-cc-stat')?.textContent !== expected ||
            card.querySelectorAll('.v16-cc-theme').length !== 1) problems.push(item.id);
      }
      if (body.querySelectorAll('.v16-cc-ins-svg').length !== D.INSCRIPTIONS.length) problems.push('inscriptions');
      if (JSON.stringify(initial) !== JSON.stringify(final)) problems.push('scroll geometry changed');
      return {total:cards.length, entries:arts.length, nodes, final, problems,
        text: cards.map(c=>c.textContent.replace(/\s/g,''))};
    }));
    assert.deepEqual(sample.problems,[]);
    const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
    results.push({width,height,total:sample.total,entries:sample.entries,nodes:sample.nodes,
      scrollHeight:sample.final[0],geometry:hash(sample.final),text:hash(sample.text)});
    const last = page.locator('[data-frost-entry]').last();
    await last.focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector('#frost-gallery [data-frost-ready="1"]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#frost-gallery',{state:'detached'});
    assert(await last.evaluate(c=>document.activeElement===c));
    await page.tap('#rm-close-btn');
    if (!process.env.PERF_BASELINE) {
      assert.equal(await page.locator('#rm-body .fc-grid').count(),0,'关闭后图鉴网格仍被保留');
    }
  }
  return results;
};
