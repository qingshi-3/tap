'use strict';
const assert = require('node:assert/strict');

// Use an isolated local save. Keep the shop draw, input, animation and save paths intact.
module.exports = async function (page, measure, cycles = 2) {
  const action = await page.evaluate(() => navigator.maxTouchPoints > 0) ? 'tap' : 'click';
  const press = selector => page.locator(selector)[action]();
  const visible = selector => page.locator(selector).waitFor({ state: 'visible' });
  const hidden = selector => page.locator(selector).waitFor({ state: 'hidden' });
  const phase = expected => page.waitForFunction(p => MT.app.packReveal.phase === p, expected);
  const paint = () => page.evaluate(() => new Promise(done =>
    requestAnimationFrame(() => requestAnimationFrame(() => done()))));

  await page.evaluate(() => {
    const a = MT.app;
    Object.assign(a.meta.data, { tutorialDone: true, tipsOff: true });
    a.transition.play = (_, go) => go();
    a.startNewRun('hero_01', true);
    document.querySelector('[data-expedition-id]')?.click();
    MT.tips?.clear?.();
  });
  await page.waitForFunction(() => MT.app.battle && !MT.app.busy);
  const size = await page.evaluate(() => MT.app.run.roster.length);
  const afterResume = [];
  for (let i = 1; i <= cycles; i++) {
    const step = (name, fn) => measure('商店' + i + ' · ' + name, fn);
    await step('进店', async () => {
      await page.evaluate(size => {
        const a = MT.app;
        // Keep every pass at the same party size and chapter.
        a.run.roster.splice(size);
        Object.assign(a.run, { wave: 5, chapter: 5, stage: 'boss', lastClearedStage: 'outpost',
          gold: 99, squadHp: 42, savedShop: null, savedPack: null });
        a.openShop();
      }, size);
      await visible('#btn-shop-reroll');
      await paint();
    });
    await step('主将和商品详情', async () => {
      await press('#camp-hero-chip');
      await visible('#camp-hero-popover');
      await press('#camp-hero-chip');
      for (const index of [0, 1]) {
        await press('[data-buyg="' + index + '"]');
        await visible('#shop-detail-popover');
        await press('#sdp-btn-cancel');
        await hidden('#shop-detail-popover');
      }
    });
    // The next paid refresh redraws this fixed recruit offer along with the random shelf.
    await page.evaluate(() => {
      const ids = ['t_frz_lord', 'u_frz_iceguard', 'u_core_archer', 'u_core_twinblade'];
      MT.app.shop.packOffers[0] = { idx: 0, packId: 'pack_hero', sold: false, free: false,
        contents: { type: 'hero', instances: ids.map(id => MT.V14_DATA.makeHeroInstance(id)) } };
    });
    await step('连续刷新', async () => {
      const cost = await page.evaluate(() => MT.app.shop.rerollCost);
      await press('#btn-shop-reroll');
      await press('#btn-shop-reroll');
      await paint();
      assert.equal(await page.evaluate(() => MT.app.run.gold), 99 - 2 * cost - 1);
    });
    await step('购买和拆封', async () => {
      await press('[data-pack-idx="0"]');
      await press('#sdp-btn-confirm');
      await phase('sealed');
      await press('#pr-root .pr-pack');
      await phase('dealt');
    });
    await step('翻牌', async () => {
      await press('#pr-root [data-act="all"]');
      await phase('pick');
      assert.equal(await page.locator('#pr-root .pr-card.revealed').count(), 4);
    });
    await step('招募回店', async () => {
      await press('#pr-root .pr-card[data-i="0"]');
      await phase('idle');
      await paint();
      assert(await page.evaluate(n => {
        const a = MT.app, pr = a.packReveal;
        return a.run.roster.length === n + 1 && a.shop.packOffers[0].sold &&
          !a.activePackState && !a.run.savedPack && !pr.raf && !pr._timers.size;
      }, size), '招募、关包或动效清理异常');
    });
    await step('首页续局', async () => {
      await press('#btn-tavern-home');
      await press('#btn-title-resume');
      await visible('#btn-shop-reroll');
      await paint();
      assert(await page.evaluate(n => MT.app.run.phase === 'shop' &&
        MT.app.run.roster.length === n + 1 && MT.app.shop.packOffers[0].sold, size));
    });
    // Sample after the timed section so counting nodes cannot inflate the resume cost.
    afterResume.push(await page.evaluate(() => ({
      reducedMotion: MT.app.tavernShopStage.reducedMotion,
      sparkles: MT.app.tavernShopStage.sparkles.length,
      hiddenPackCanvases: document.querySelectorAll('#pr-root.hidden canvas').length,
      elements: document.getElementsByTagName('*').length
    })));
  }
  return { afterResume };
};
