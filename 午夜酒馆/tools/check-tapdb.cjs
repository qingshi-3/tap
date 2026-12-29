// Local package only. Each scenario has a fresh storage context and no external routes.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const base = 'http://127.0.0.1:' + Number(process.argv[2] || 8091);

async function check(browser, mode) {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true,
    deviceScaleFactor: 2, serviceWorkers: 'block'
  });
  try {
    const errors = [];
    page.setDefaultTimeout(12000);
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', r => r.request().url().startsWith(base + '/') ? r.continue() : r.abort());
    await page.addInitScript(scenario => {
      const db = window.probe = { init: 0, ready: false, events: [], shows: 0 };
      if (scenario === 'absent') return;
      const manager = {
        initialize(opts) {
          db.init++;
          setTimeout(() => {
            db.ready = scenario === 'success';
            if (db.ready) opts.success({ errno: 0 });
            else opts.fail({ errno: 1003 });
          }, 10);
        },
        logEvent(opts) {
          const fields = opts.properties || {};
          db.events.push({
            name: opts.eventName.replace(/^#/, ''), ready: db.ready,
            placement: fields.placement ?? fields['#placement']
          });
          queueMicrotask(() => opts.success({ errno: 0 }));
        }
      };
      window.tap = {
        getTapDBDataAnalysisManager: () => manager,
        createRewardedVideoAd: () => ({
          onLoad() {}, onError(cb) { db.error = cb; }, onClose(cb) { db.close = cb; },
          load() { return Promise.resolve(); },
          show() { db.shows++; return Promise.resolve(); }
        })
      };
    }, mode);
    await page.goto(base);
    await page.waitForFunction(() => window.MT?.app);
    await page.waitForSelector('#boot-preloader', { state: 'hidden' });
    // Check the boot hook before explicit repeat calls could mask a missing launch.
    if (mode === 'success') {
      await page.waitForFunction(() => probe.events.some(e => e.name === 'app_launch'));
      if (process.env.UI_SHOTS) await page.screenshot({path:process.env.UI_SHOTS + '/launch.png'});
      await page.evaluate(() => { MT.V14_ANALYTICS.launch(); MT.V14_ANALYTICS.launch(); });
    }
    await page.evaluate(() => {
      window.a = MT.app;
      Object.assign(a.meta.data, { tutorialDone: true, tipsOff: true });
      a.startNewRun('hero_01', false);
    });
    await page.waitForFunction(() => a.battle && !a.busy && !a.transition?.active);
    await page.waitForSelector('#hero-sortie-veil', { state: 'hidden' });
    await page.evaluate(() => MT.tips.clear());
    assert(await page.evaluate(() => !a.run.isTutorial && a.run.phase === 'battle'));
    if (mode === 'success') {
      if (process.env.UI_SHOTS) await page.screenshot({path:process.env.UI_SHOTS + '/battle.png'});
      for (const outcome of ['cancel', 'fail', 'complete']) {
        await page.tap('#bt-speed-btn');
        await page.tap('#player-confirm-ok');
        await page.waitForFunction(() => a.tap.adBusy);
        await page.evaluate(result => {
          if (result === 'fail') probe.error({ errCode: 1004 });
          else {
            probe.close({ isEnded: result === 'complete' });
            probe.close({ isEnded: true }); // stale close must not grant or emit twice
          }
        }, outcome);
        await page.waitForFunction(() => !a.tap.adBusy && !a._speedRequest);
        assert.equal(await page.evaluate(() => a.speed), outcome === 'complete' ? 2 : 1);
      }
      await page.waitForFunction(() => probe.events.some(e => e.name === 'ad_complete'));
      await page.evaluate(() => { a.battle.squadHp = 0; a.finishBattle(false); });
      await page.waitForFunction(() => probe.events.some(e => e.name === 'run_end'));
      assert.deepEqual(await page.evaluate(() => probe.events.slice(-2).map(e=>e.name)), ['chapter_result','run_end']);
    }
    const { init, ready, events, shows } = await page.evaluate(() => {
      const { init, ready, events, shows } = probe;
      return { init, ready, events, shows };
    });
    assert.deepEqual(errors, [], mode);
    assert.equal(init, mode === 'absent' ? 0 : 1, mode);
    assert.equal(ready, mode === 'success');
    if (mode === 'success') {
      assert.equal(shows, 3);
      assert(events.every(e => e.ready), 'logEvent called before initialization');
      const expected = ['app_launch', 'run_start', 'chapter_enter',
        'ad_request', 'ad_cancel', 'ad_request', 'ad_fail', 'ad_request', 'ad_complete'];
      assert.deepEqual(events.map(e => e.name).filter(n => expected.includes(n)), expected);
      for (const event of events.filter(e => e.name.startsWith('ad_'))) {
        assert.equal(event.placement, 'speed', event.name);
      }
    } else assert.deepEqual(events, [], mode);
    console.log('PASS TapDB', mode, events.map(e => e.name).join(' '));
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const mode of ['absent', 'failure', 'success']) await check(browser, mode);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
