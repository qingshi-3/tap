// 以本地只读游戏包作为场景来源，输出转场样板用的八张 1280×720 截图。
// python3 -m http.server 18322 --directory pv/王女远征队-1213/dist --bind 127.0.0.1
// node tools/capture-transition-scenes.cjs 18322
'use strict';
const { chromium } = require('playwright-core');
const { mkdirSync } = require('node:fs');
const path = require('node:path');
const only = process.argv.slice(3);
const base = 'http://127.0.0.1:' + Number(process.argv[2] || 18322) + '/';
const output = path.resolve(__dirname, '../scratch/transition-scenes');
mkdirSync(output, { recursive: true });

async function capture(browser) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, serviceWorkers: 'block'
  });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route('**/*', r => {
    const url = r.request().url();
    return url.startsWith(base) && !url.includes('/api/') ? r.continue() : r.abort();
  });
  const shot = async (name, wait = 1350) => {
    if (only.length && !only.includes(name)) return;
    await page.mouse.move(1, 719);
    await page.evaluate(async () => { await document.fonts.ready; MT.tips?.clear(); });
    await page.waitForTimeout(wait);
    await page.waitForSelector('#toast-banner.show', { state: 'hidden' });
    await page.waitForTimeout(330);
    await page.screenshot({ path: path.join(output, name + '.png') });
    console.log(name, await page.evaluate(() => MT.app.battle?.bossCfg.name ?? ''));
  };
  await page.goto(base);
  await page.waitForFunction(() => window.MT?.app);
  await page.waitForSelector('#boot-preloader', { state:'hidden' });
  await page.evaluate(() => {
    const a = MT.app;
    a.tap = null;
    // 固定第一章的巡逻弓手、碎甲盾卫及第二章金翼缚法者，保持转场前后关卡信息一致。
    const data = MT.V14_DATA;
    const roll = data.rollEncounterSeq;
    data.rollEncounterSeq = (count, _rng, options) => {
      let seed = 377;
      const seq = roll(count, () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), options);
      if (seq.boss[0] !== 'b_wolfpunch' || seq.outpost[0] !== 'o_spellblade' || seq.outpost[1] !== 'o_allomancer') {
        throw new Error('关卡数据已变，请更新取景种子');
      }
      return seq;
    };
    const pickScene = MT.pickWaveScene;
    MT.pickWaveScene = (wave, ...rest) => wave === 2
      ? { wave, mapId: 'frost_pine', mapName: '极光雪松桥', biome: 'ice', weather: 'snow' }
      : pickScene(wave, ...rest);
    a.meta.data.tutorialDone = true;
    a.updateTitleSavedSlot();
  });
  await shot('title');
  await page.click('#btn-title-enter');
  await page.waitForSelector('#btn-prep-start');
  await shot('muster');
  await page.click('#btn-prep-start');
  await page.waitForFunction(() => MT.app.battle && !MT.app.busy);
  await page.waitForSelector('#scene-transition.playing, #hero-sortie-veil.playing', { state:'hidden' });
  await shot('battle');
  // 仅在临时浏览器上下文中加速进入第一章战后结算。
  await page.evaluate(() => {
    const a = MT.app;
    a.battle.bossHp = 0;
    a.finishBattle(true);
  });
  await page.waitForSelector('#po-next-btn');
  await shot('win', 2400);
  await page.click('#po-next-btn');
  await page.waitForSelector('#btn-shop-next');
  await shot('shop', 1800);
  await page.click('#btn-shop-next');
  await page.waitForFunction(() => MT.app.battle?.stage === 'boss' && !MT.app.busy);
  await shot('boss', 3600);
  await page.evaluate(() => {
    const a = MT.app;
    a.battle.bossHp = 0;
    a.finishBattle(true);
  });
  await page.waitForSelector('#po-next-btn');
  await page.click('#po-next-btn');
  await page.waitForSelector('#btn-shop-next');
  await shot('camp', 2400);
  await page.click('#btn-shop-next');
  await page.waitForFunction(() => MT.app.battle?.stage === 'outpost' && MT.app.battle.wave === 2 && !MT.app.busy);
  await shot('outpost', 3300);
  if (errors.length) throw new Error(errors.join('\n'));
}

(async () => {
  const browser = await chromium.launch({ channel:'chrome', headless:true });
  try { await capture(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
