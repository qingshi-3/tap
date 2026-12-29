// Isolated mobile profile. Simulate one broken part, recover, and check all other heroes.
// Run against the same static root as check-skin-battle.cjs.
'use strict';
const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await browser.newPage({
      viewport: { width: 844, height: 390 },
      hasTouch: true,
      isMobile: true,
    });
    const errors = [],
      files = [],
      base = 'http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/';
    const tap = (sel) => p.tap(sel),
      shot = (name) =>
        process.env.SKIN_SHOTS && p.screenshot({ path: process.env.SKIN_SHOTS + '/' + name + '.png' });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 240));
    });
    let corrupt = true;
    await p.route('**/*', (r) => {
      const url = r.request().url();
      if (!url.startsWith(base) || url.includes('/api/')) return r.abort();
      if (url.includes('/skins/')) files.push(url);
      if (corrupt && url.includes('rice_tier_3.png'))
        return r.fulfill({ status: 200, contentType: 'image/png', body: 'corrupt' });
      return r.continue();
    });
    p.setDefaultTimeout(8500);
    await p.goto(base);
    await p.waitForSelector('#boot-preloader', { state: 'hidden' });
    await p.evaluate(() => {
      localStorage.setItem('mt_skin_v1_hero_01', 'hero_01_whale');
    });
    await p.reload();
    await p.waitForSelector('#boot-preloader', { state: 'hidden' });
    await p.evaluate(() => {
      window.a = MT.app;
      a.meta.data.tutorialDone = true;
      MT.tips.clear();
    });
    async function start(id) {
      await p.evaluate((id) => a.startNewRun(id, true), id);
      await p.locator('#expedition-choice button[data-expedition-id]').first().tap();
      if (id === 'hero_10') await tap('#v20-evo-cards [data-evo-idx="0"]');
      await p.waitForFunction((id) => a.battle?.heroPassive?.id === id && !a.busy, id);
      await p.waitForSelector('#hero-sortie-veil', { state: 'hidden' });
      await p.evaluate(() => {
        MT.tips.clear();
        const b = a.battle,
          D = MT.V14_DATA;
        b.bossHp = b.bossMaxHp = 9999;
        b.bossCfg.armor = 0;
        b.bossCfg.traits = [];
        b.bossCfg.bulwarkPct = 0;
        b.intent = { kind: 'prep', cat: 'prep', dmg: 0 };
        b.relics = [];
        b.hand = ['st_guard', 'st_blade', 'st_scout'].map((id) => D.makeHeroInstance(id));
        b.slots = b.hand.slice();
        a.syncBattleUI();
        a.battleStage.speed = 2;
      });
    }
    await start('hero_01');
    assert(
      await p.evaluate(
        () => !a.battleStage.skinBattle.equipped && MT.Skins.resolve('hero_01').id === 'hero_01_default',
      ),
    );
    await p.evaluate(() => {
      const s = a.battleStage,
        f = s.playSakuraSlash;
      window.slashes = 0;
      s.playSakuraSlash = function (...args) {
        window.slashes++;
        return f.apply(this, args);
      };
    });
    await tap('#btn-bt-strike');
    await p.waitForFunction(() => window.slashes === 1 && !a.busy);
    console.log('PASS corrupt PNG original slash played, boss hp', await p.evaluate(() => a.battle.bossHp));
    corrupt = false;
    await p.evaluate(() => {
      a.openPrepHall();
      MT.tips.clear();
    });
    await tap('.is-active [data-open-skins]');
    await p.waitForSelector('#skin-wardrobe[data-skin="hero_01_whale"]');
    await p.waitForTimeout(400);
    await shot('触屏衣橱');
    await tap('#skin-zoom');
    await tap('#skin-wardrobe [data-level="2"]');
    await p.waitForTimeout(600);
    await shot('衣橱飞米');
    await tap('#skin-close');
    await tap('#skin-portrait');
    await tap('#skin-close');
    await tap('[data-skin-id="hero_01_default"]');
    await tap('#skin-equip');
    await tap('#skin-back');
    assert.equal(await p.evaluate(() => MT.Skins.selected('hero_01')), 'hero_01_default');
    await tap('.is-active [data-open-skins]');
    await tap('[data-skin-id="hero_01_whale"]');
    await tap('#skin-equip');
    await tap('#skin-back');
    const count = files.length;
    const lifecycle = await p.evaluate(async () => {
      let created = 0,
        retired = 0;
      const old = MT.SkinPreview.create;
      MT.SkinPreview.create = (...args) => {
        const x = old(...args);
        created++;
        const d = x.destroy;
        x.destroy = () => {
          retired++;
          d();
        };
        return x;
      };
      for (let i = 0; i < 12; i++) {
        document.querySelector('.is-active [data-open-skins]').click();
        await new Promise(requestAnimationFrame);
        document.querySelector('#skin-wardrobe [data-level="3"]').click();
        document.querySelector('#skin-back').click();
      }
      return [created, retired, document.querySelectorAll('#skin-wardrobe').length];
    });
    assert.deepEqual(lifecycle, [12, 12, 0]);
    assert.equal(files.length, count);
    console.log('PASS retry, zoom, wear both, 12 create/close cycles, no additional skin requests');
    for (const id of await p.evaluate(() =>
      MT.V14_META.HEROES_META.map((h) => h.id).filter((id) => id !== 'hero_01'),
    )) {
      await start(id);
      const state = await p.evaluate(() => [
        a.battleStage.skinBattle === null,
        a.battle.heroPassive.id,
        document.querySelector('#bt-hero-avatar').getAttribute('src'),
        a.battleStage.choreo?.id || 'aegis',
      ]);
      assert(state[0]);
      assert.equal(state[1], id);
      assert.equal(state[2], await p.evaluate((id) => a.meta.getHero(id).portrait, id));
      if (id === 'hero_02' || id === 'hero_04') await tap('#btn-hero-burst');
      if (id === 'hero_04') await tap('#player-confirm [data-wish-theme="4"]');
      await tap('#btn-bt-strike');
      await p.waitForFunction(() => a.battle.bossHp < 9999 && !a.busy, null, { timeout: 20000 });
      console.log('PASS strike', state, await p.evaluate(() => a.battle.bossHp));
    }
    for (const route of ['A', 'B']) {
      await start('hero_01');
      await p.evaluate((route) => {
        const M = MT.V14_META,
          D = MT.V14_DATA,
          b = a.battle;
        const cfg = M.HERO_EVOLUTIONS.hero_01;
        b.heroPassive = M.buildEffectiveHero(a.meta.getHero('hero_01'), [
          cfg.w3,
          cfg.w6.find((e) => e.route === route),
        ]);
        if (route === 'B') {
          b.hand = ['st_blade', 'st_drummer', 'st_drummer'].map((id) => D.makeHeroInstance(id));
          b.slots = b.hand.slice();
          b.relics = [D.makeRelicInstance(D.RELICS.find((r) => r.id === 'r_loop_ring'))];
        }
        a.syncBattleUI();
        const meter = a._bladeGaugeUi,
          start = meter.start;
        window.fills = [0];
        meter.start = function () {
          if (fills.at(-1) !== meter.opts.count) fills.push(meter.opts.count);
          return start.call(this);
        };
      }, route);
      await tap('#btn-bt-strike');
      await p.waitForFunction(() => window.fills.length > 1 && !a.busy, null, { timeout: 30000 });
      const stats = await p.evaluate(() => [a._bladeGaugeUi.opts.every, window.fills, a.battle.bladeCount]);
      console.log('evolution', route, JSON.stringify(stats));
      assert.equal(stats[0], route === 'A' ? 2 : 3);
      assert.equal(stats[1].at(-1), stats[2]);
      if (route === 'A') assert.deepEqual(stats[1], [0, 1, 2, 0, 1]);
      else {
        assert(Math.max(...stats[1]) > 3);
        assert.equal(stats[1].at(-1), 0);
      }
    }
    await start('hero_01');
    const more = await p.evaluate(async () => {
      const s = a.battleStage,
        b = a.battle;
      b.bladeCount = 2;
      b.bladePower = 20;
      a.syncBattleUI();
      await new Promise((resolve) => setTimeout(resolve, 700));
      const tier = s.skinBattle.rig.getPose().riceTier;
      const seen = [];
      for (const id of ['hero_01_default', 'hero_01_whale']) {
        await MT.Skins.equip('hero_01', id);
        seen.push([
          s.skinBattle.equipped,
          document.querySelector('#bt-hero-avatar').getAttribute('src'),
          document.querySelector('#bt-blade-gauge').dataset.charge,
          a._bladeGaugeUi.opts.count,
        ]);
      }
      a.previewHeroEvolutionModal('hero_01', 2);
      const evo = document.querySelector('#v20-evo-portrait').getAttribute('src');
      const card = document.createElement('div');
      document.body.append(card);
      a.renderClearScene(card, []);
      const reward = card.querySelector('.ace-companion img').getAttribute('src');
      const cut = MT.Skins.view(a.run.hero).cutout;
      return { tier, seen, evo, reward, cut };
    });
    console.log(more);
    assert.equal(more.tier, 2);
    assert.deepEqual(
      more.seen.map((x) => x[0]),
      [false, true],
    );
    assert.deepEqual(
      more.seen.map((x) => x.slice(2)),
      [
        ['blade', 2],
        ['rice-gauge', 2],
      ],
    );
    assert([more.evo, more.reward, more.cut].every((url) => url.includes('hero_01_whale')));
    assert.deepEqual(errors, []);
    console.log('PASS isolated profile, all checks, 0 console or page errors');
  } finally {
    await browser.close();
  }
})();
