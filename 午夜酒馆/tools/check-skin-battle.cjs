// Run with a local static server, e.g. node tools/check-skin-battle.cjs 8091.
// Uses a fresh browser profile. The fixture changes cards and target HP, never passive rules.
'use strict';
const { chromium } = require('playwright-core');
const fs = require('node:fs'),
  assert = require('node:assert/strict');
const base = 'http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/';
const out = process.env.SKIN_SHOTS;
if (out) fs.mkdirSync(out, { recursive: true });

async function run(browser, skin) {
  const video = skin && process.env.SKIN_VIDEO;
  const size = { width: 1280, height: 720 };
  const p = await browser.newPage({
    viewport: size,
    hasTouch: true,
    recordVideo: video ? { dir: video, size } : undefined,
  });
  const errors = [],
    files = [];
  const photo = (name) => out && p.screenshot({ path: out + '/' + name + '.png' });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });
  await p.route('**/*', (r) => {
    const url = r.request().url();
    if (!url.startsWith(base) || url.includes('/api/')) return r.abort();
    if (url.includes('/skins/')) files.push(url);
    return r.continue();
  });
  const boot = async () => {
    await p.goto(base);
    await p.waitForFunction(() => window.MT?.app);
    await p.waitForSelector('#boot-preloader', { state: 'hidden' });
    await p.evaluate(() => {
      window.a = MT.app;
      a.meta.data.tutorialDone = true;
      a.openPrepHall();
      MT.tips.clear();
    });
    await p.waitForSelector('.is-active [data-open-skins]');
  };
  await boot();
  assert.equal(files.length, 0, 'unexpected skin request before opening the wardrobe');
  if (skin) {
    await p.waitForTimeout(680);
    await p.tap('.is-active [data-open-skins]');
    await p.tap('[data-skin-id=hero_01_whale]');
    await p.waitForSelector('#skin-wardrobe[data-skin=hero_01_whale]');
    assert.equal(await p.evaluate(() => MT.Skins.selected('hero_01')), 'hero_01_default');
    await p.waitForTimeout(250);
    await photo('鲸鱼衣橱');
    await p.tap('#skin-equip');
    await p.waitForSelector('.worn[data-skin-id=hero_01_whale]');
    await p.tap('#skin-back');
    assert.equal(files.filter((u) => u.includes('/hd_parts/')).length, 27);
    await boot();
    await p.waitForFunction(() => MT.Skins.resolve('hero_01').id === 'hero_01_whale');
    await p.waitForSelector('.is-active img[src*="hero_01_whale"]');
    await p.waitForTimeout(620);
    await photo('点将鲸鱼');
  }
  await p.evaluate(() => a.startNewRun('hero_01', true));
  await p.locator('#expedition-choice button[data-expedition-id]').first().tap();
  await p.waitForFunction(() => a.battle && !a.busy);
  await p.waitForSelector('#hero-sortie-veil', { state: 'hidden' });
  const result = await p.evaluate((skin) => {
    MT.tips.clear();
    const b = a.battle,
      s = a.battleStage,
      driver = s.skinBattle,
      D = MT.V14_DATA;
    if (!!driver.equipped !== skin) throw Error('skin not active');
    Object.assign(b, {
      bossHp: 9999,
      bossMaxHp: 9999,
      bossShield: 0,
      bladeCount: 0,
      bladePower: 0,
      intent: { kind: 'prep', cat: 'prep', dmg: 0 },
      slotMods: {},
      bossBreakThreshold: 0,
    });
    Object.assign(b.bossCfg, { traits: [], armor: 0, bulwarkPct: 0 });
    b.hand = ['st_blade', 'st_drummer', 'st_drummer', 't_hnd_bridge'].map((id) => D.makeHeroInstance(id));
    b.slots = b.hand.slice(0, 3);
    b.relics = [D.makeRelicInstance(D.RELICS.find((r) => r.id === 'r_loop_ring'))];
    a.run.roster = b.hand.slice();
    a.run.relics = b.relics;
    a.syncBattleUI();
    const log = (window.log = { events: [], contact: [], sequence: [], tiers: [], numbers: [], sakura: 0 });
    window.done = false;
    const wrap = (obj, name, fn) => {
      const prev = obj[name];
      obj[name] = function (...args) {
        fn(...args);
        return prev.apply(this, args);
      };
    };
    wrap(s, 'playEvents', (events) => {
      for (const e of events)
        if (['strike', 'hero_slash'].includes(e.type))
          log.events.push([e.type, e.idx || 0, e.dmg, e.esc || 0, e.bladeCountAfter]);
    });
    log.meter = document.querySelector('#bt-blade-gauge').dataset.charge;
    log.flights = [];
    log.bowls = [0];
    const originalCharge = s.spawnBladeCharge;
    s.spawnBladeCharge = function (...args) {
      originalCharge.apply(this, args);
      const orb = this.bladeChargeOrbs.at(-1);
      log.flights.push([!!orb.fx, Math.round(orb.tx), Math.round(orb.ty)]);
    };
    const gauge = a._bladeGaugeUi;
    wrap(gauge, 'start', () => {
      if (log.bowls.at(-1) !== gauge.opts.count) log.bowls.push(gauge.opts.count);
    });
    wrap(s, 'playSakuraSlash', () => log.sakura++);
    let contact = 0;
    wrap(MT.DamageNumbers, 'spawn', (stage, dmg) => {
      if (stage === s) log.numbers.push([dmg, contact]);
    });
    if (skin) {
      const rig = driver.rig,
        fx = driver.vfx;
      log.size = [fx.pxW, fx.pxH];
      const inspect = (name) => {
        const t = rig.active;
        log.sequence.push([name, t?.level, t?.p, rig.getPose().riceTier]);
      };
      wrap(fx, 'triggerEatSparkles', () => {
        inspect('eat');
        if (gauge.opts.count !== 0) log.lateConsume = true;
      });
      wrap(fx, 'triggerSmallWhale', () => inspect('small'));
      wrap(fx, 'triggerBigWhale', () => inspect('big'));
      wrap(fx, 'triggerMegaWhale', () => inspect('mega'));
      const old = driver.impact;
      driver.impact = function () {
        contact = driver.shot?.level;
        inspect('contact');
        try {
          return old.call(driver);
        } finally {
          log.contact.push([contact, s.boss.flash, s.hitstop, s.shakeTime]);
          contact = 0;
        }
      };
      wrap(driver, 'drawActor', () => {
        const pose = rig.getPose(),
          tier = pose.riceTier;
        if (!rig.active && log.tiers.at(-1) !== tier) log.tiers.push(tier);
      });
    }
    s.speed = skin ? 1 : 2;
    return {
      hero: b.heroPassive.id,
      fx: b.heroPassive.evoFx,
      avatar: document.querySelector('#bt-hero-avatar').getAttribute('src'),
    };
  }, skin);
  console.log(result);
  if (skin) await photo('战场待机');
  await p.tap('#btn-bt-strike');
  await p.waitForFunction(() => window.log.events.length > 0);
  if (out && skin) {
    for (const [name, condition] of [
      [
        '米粒入碗',
        'a.battleStage.bladeChargeOrbs.some(o=>o.fx && !o.arrived && o.t>.13 && o.t<.29) && a._bladeGaugeUi.opts.count===1',
      ],
      ['捧饭', 'd.rig.energy===66'],
      ['三碗蓄满', 'a._bladeGaugeUi.opts.count===3'],
      ['吃饭', 'd.shot?.level===1 && d.rig.active?.p>.16'],
      ['小鲸跃击', 'd.shot?.level===1 && d.shot.fired'],
      ['大鲸横冲', 'd.shot?.level===2 && d.shot.fired && d.rig.active?.p>.69'],
      ['巨鲸海啸', 'd.shot?.level===3 && d.shot.fired && d.rig.active?.p>.72'],
    ]) {
      await p.waitForFunction(
        '(()=>{const d=a.battleStage.skinBattle;return (' + condition + ')||!a.busy})()',
      );
      await photo(name);
    }
  }
  await p.waitForFunction(() => !a.busy, null, { timeout: 75000 });
  const log = await p.evaluate(() => ({
    ...window.log,
    hp: a.battle.bossHp,
    energy: a.battleStage.skinBattle.rig?.energy,
  }));
  if (out)
    fs.writeFileSync(
      out + '/' + (skin ? 'whale' : 'default') + '.json',
      JSON.stringify({ result, log, errors }, null, 2),
    );
  console.log(JSON.stringify(log));
  assert.deepEqual(errors, []);
  assert.equal(log.meter, skin ? 'rice-gauge' : 'blade');
  assert.equal(log.flights.length, 9);
  assert(log.flights.every(([custom]) => custom === skin));
  assert.equal(log.sakura, skin ? 0 : 3);
  const slashes = log.events.filter((e) => e[0] === 'hero_slash');
  assert.deepEqual(
    slashes.map((e) => e[3]),
    [1, 1.5, 2],
  );
  if (skin) {
    assert(!log.lateConsume);
    assert.deepEqual(log.bowls, [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0]);
    const xs = log.flights.map((f) => f[1]);
    assert(xs[0] < xs[1] && xs[1] < xs[2]);
    assert.deepEqual(xs, Array(3).fill(xs.slice(0, 3)).flat());
    assert.deepEqual(log.size, [580, 145]);
    assert.deepEqual(
      log.sequence.map((e) => e[0]),
      ['eat', 'small', 'contact', 'eat', 'big', 'contact', 'eat', 'mega', 'contact'],
    );
    for (const [name, , p, tier] of log.sequence) {
      assert.equal(tier, 0);
      if (name === 'eat') assert(p >= 0.4 && p < 0.42);
      else if (name !== 'contact') assert(p >= 0.64 && p < 0.66);
    }
    assert.equal(log.energy, 0);
    assert([0, 1, 2, 3].every((n) => log.tiers.includes(n)));
    assert.deepEqual(
      log.numbers.filter((n) => n[1]),
      slashes.map((e) => [e[2], e[1]]),
    );
    assert(log.contact.every((e) => e.slice(1).every((v) => v > 0)));
  }
  await p.close();
  if (video) console.log(await p.video().path());
  return { events: log.events, hp: log.hp, fx: result.fx };
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const whale = await run(browser, true),
      classic = await run(browser, false);
    assert.deepEqual(whale, classic);
    console.log('PASS same order, damage, HP, passive and three contact callbacks');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
