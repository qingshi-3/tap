// Serve an isolated build on loopback. Run with node tools/check-acquisitions.cjs [port].
// Fresh WebKit context, touch controls and local-only progression fixtures.
'use strict';
const assert = require('node:assert/strict');
const { mkdtempSync } = require('node:fs');
const { webkit, devices } = require('playwright-core');
const base = 'http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/';
const shots = mkdtempSync('/tmp/wn-gains-');

async function check(browser) {
  const page = await browser.newPage({
    ...devices['iPhone 15 Pro landscape'], viewport: {width: 844, height: 390},
    deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block'
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
  page.setDefaultTimeout(9000);
  await page.goto(base);
  await page.waitForFunction(() => window.MT?.app);
  await page.waitForSelector('#boot-preloader', {state:'hidden'});
  await page.evaluate(() => {
    const app = MT.app;
    app.tap = null;
    app.meta.data.tutorialDone = true;
    app.meta.data.orbs = 999;
    app.updateTitleSavedSlot();
    window.cues = [];
    const original = app.audio.playAcquired.bind(app.audio);
    app.audio.playAcquired = (kind, tier) => {
      cues.push(kind);
      return original(kind, tier);
    };
    app.askPlayer = (_title, _body, _label, confirm) => confirm();
  });
  async function settle() {
    await page.waitForFunction(() => !MT.app.transition.active && !MT.perf.transitioning);
    await page.waitForTimeout(380);
  }
  async function expectNotice(kind, pattern, file = kind) {
    await settle();
    const result = await page.evaluate(() => {
      const toast = document.querySelector('#toast-banner.show');
      if (!toast) return null;
      return {
        kind: toast.dataset.gain, text: toast.innerText, cues: cues.splice(0),
        passThrough: getComputedStyle(toast).pointerEvents === 'none',
        fits: toast.scrollHeight <= toast.clientHeight + 1 && toast.scrollWidth <= toast.clientWidth + 1
      };
    });
    await page.screenshot({path: shots + '/' + file + '.png', scale:'css'});
    console.log(file, result);
    assert.equal(result?.kind, kind);
    assert.match(result.text, pattern);
    assert(result.passThrough && result.fits);
    assert.deepEqual(result.cues, kind === 'ascension' ? [] : [kind]);
  }

  await page.tap('#btn-title-enter');
  await settle();
  await page.evaluate(() => MT.app.selectMusterHero('hero_04', false));
  await settle();
  await page.tap('#btn-prep-buy');
  await expectNotice('unlock', /维奥拉/, 'hero');
  await page.evaluate(() => {
    MT.app.selectMusterHero('hero_01', false);
    MT.app.showTitleScreen();
  });
  await settle();
  assert(await page.evaluate(() => !MT.app.heroMusterStage.running && !MT.app._v17SlashTimer && !MT.app._v17ScrollRaf));
  await page.tap('#btn-title-themes');
  await settle();
  await page.evaluate(() => MT.app.focusThemeSanctum('blood', false));
  await settle();
  await page.tap('#v18-ts-action');
  await expectNotice('unlock', /红叶.*燃血[\s\S]*广纳英才、卡池拓展.*20 碎片/, 'bundle');

  await page.evaluate(() => MT.app.startNewRun('hero_01', false));
  await page.locator('#expedition-choice [data-expedition-id]').first().tap();
  await page.waitForFunction(() => MT.app.battle && !MT.app.busy);
  await settle();
  await page.evaluate(() => {
    const a = MT.app;
    a.battle.bossHp = 0;
    a.finishBattle(true);
  });
  await page.tap('#po-next-btn');
  await settle();
  await page.evaluate(() => {
    const a = MT.app, D = MT.V14_DATA;
    a.run.gold = 999;
    a.run.roster.push(D.makeHeroInstance(D.ALL_HERO_MAP.c_gold_broker));
    a.run.relics.push(D.makeRelicInstance(D.RELICS.find(r => r.id === 'r_spend_scale')));
    a.spendGold(4);
    cues.length = 0;
    const idx = a.shop.goodsOffers.findIndex(o => o.kind !== 'slot');
    a.buyGoodsOffer(idx);
    a.buyGoodsOffer(idx); // Already sold, no second grant.
    if (a.run.relics.length !== 2) throw Error('unexpected relic count');
  });
  await expectNotice('relic', /获得秘宝[\s\S]*行商金囊 全队.*金盾岚剑/);
  await page.evaluate(() => {
    MT.app.openPack('pack_hero');
    MT.app.packReveal.opts.onPick(0);
  });
  await expectNotice('recruit', /已入队/);
  await page.evaluate(() => {
    MT.app.openPack('pack_upgrade');
    MT.app.packReveal.opts.onPick(0);
  });
  await page.tap('#pack-target-stage [data-hidx="0"]');
  assert(await page.locator('#pack-target-preview').isVisible());
  assert(await page.evaluate(() => !!MT.app.activePackState && !cues.includes('upgrade')),
    '预览强化时应保留卡包并等待确认后再播放获得音效');
  await page.tap('#btn-pack-target-confirm');
  await expectNotice('upgrade', /本局强化/);
  await page.evaluate(() => MT.app.toast('金币不足'));
  assert(await page.locator('#toast-banner:not([data-gain])').isVisible());
  await page.evaluate(() => {
    const a = MT.app;
    a.startWaveBattle(8, 'boss');
    a.run.ascension = 1;
    a.meta.data.maxAscensionUnlocked = 1;
    a.battle.bossHp = 0;
    a.finishBattle(true);
  });
  await expectNotice('ascension', /克莱尔.*进阶 2/);
  await page.waitForFunction(() => cues.length > 0);
  assert.deepEqual(await page.evaluate(() => cues), ['ascension']);
  assert.deepEqual(errors, []);
}

(async () => {
  console.log('Screenshots:', shots);
  const browser = await webkit.launch();
  try { await check(browser); } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
