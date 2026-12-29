// Serve the project (or a test build) on loopback, then run
// node tools/check-scene-transitions.cjs [port]. Uses fresh storage for every scenario.
'use strict';
const assert = require('node:assert/strict');
const { mkdtempSync } = require('node:fs');
const { chromium } = require('playwright-core');
const base = 'http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/';
const dir = mkdtempSync('/tmp/wn-scenes-');
console.log('Screenshots:', dir);

async function check(browser, mode) {
  const normal = mode === 'normal';
  const portrait = process.env.SCENE_VIEW === 'portrait';
  const touch = portrait || process.env.SCENE_VIEW === 'landscape';
  const page = await browser.newPage({
    viewport: portrait ? {width:390,height:844} : touch ? {width:844,height:390} : {width:1280,height:720},
    hasTouch:touch, isMobile:touch, serviceWorkers: 'block',
    reducedMotion: mode === 'reduce' ? 'reduce' : 'no-preference'
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  let blocked = 0;
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const url = route.request().url();
    if (!url.startsWith(base) || url.includes('/api/')) return route.abort();
    if (mode === 'missing' && url.includes('/assets/vfx/transitions/')) {
      blocked++;
      return route.abort();
    }
    return route.continue();
  });
  const shot = name => page.screenshot({ path: dir + '/' + mode + '-' + name + '.png' });
  try {
    await page.goto(base + (touch ? '?perf=low' : ''));
    await page.waitForFunction(() => window.MT?.app);
    await page.waitForSelector('#boot-preloader', { state:'hidden' });
    await page.evaluate(tutorial => {
      const app = MT.app;
      app.tap = null;
      app.meta.data.tutorialDone = !tutorial;
      app.updateTitleSavedSlot();
      // Capture short transitions even if the second click lands after the midpoint.
      window.sceneLog = [];
      let active;
      const ctx = document.getElementById('scene-transition').getContext('2d');
      const draw = ctx.drawImage.bind(ctx);
      ctx.drawImage = (...args) => {
        if (active && args[0]?.src?.includes('vfx/transitions/')) active.frames++;
        return draw(...args);
      };
      new MutationObserver(() => {
        const layer = document.querySelector('#scene-transition');
        if (!layer?.classList.contains('playing')) {
          if (active) active.ms = Math.round(performance.now() - active.start);
          active = null;
          return;
        }
        if (!active) {
          active = { frames: 0, kind: layer.dataset.kind, start: performance.now() };
          window.sceneLog.push(active);
        }
        const name = document.querySelector('#transition-boss-name')?.textContent.trim();
        if (name) { active.name = name; active.title = layer.textContent.replace(/\s/g,''); }
      }).observe(document.querySelector('#scene-transition') || document.body,
        { attributes:true, attributeFilter:['class'], childList:true, subtree:true });
    }, mode === 'tutorial');

    await shot('title');
    if (mode === 'interrupt') {
      await page.waitForFunction(() => MT.app.transition.next?.ready);
      const result = await page.evaluate(() => {
        const app = MT.app;
        let calls = 0;
        const enter = app.openPrepHall.bind(app);
        app.openPrepHall = () => { calls++; enter(); };
        document.getElementById('btn-title-enter').click();
        const wasPlaying = app.transition.active;
        window.dispatchEvent(new Event('pagehide'));
        window.dispatchEvent(new Event('pagehide'));
        return [wasPlaying, calls, app.transition.active, document.getElementById('deck-select-modal').classList.contains('hidden')];
      });
      assert.deepEqual(result,[true,1,false,false]);
      assert.deepEqual(errors,[]);
      console.log(mode, 'OK');
      return;
    }
    let count = 0;
    async function move(button, kind, target, chapter) {
      // Let the current view finish entering and asynchronously preloading its next atlas.
      await page.locator(button).waitFor();
      await page.waitForTimeout(normal ? 1150 : 450);
      if (touch) await page.locator(button).tap();
      else await page.locator(button).click({ clickCount: normal ? 2 : 1, delay: 15 });
      if (normal) {
        await page.waitForFunction(n => window.sceneLog.length > n, count, { timeout: 2500 });
        await page.waitForTimeout({iris:110, sortie:90, shop:70, boss:325, battle:60}[kind]);
        await shot(++count + '-' + kind);
      }
      await page.locator(target).waitFor();
      await page.waitForSelector('#scene-transition:visible, #hero-sortie-veil:visible', { state:'hidden' });
      if (chapter) {
        await page.waitForFunction(([wave, stage]) => {
          const { battle, busy, run } = MT.app;
          return run.phase === 'battle' && battle?.wave === wave && battle.stage === stage && !busy;
        }, [chapter, kind === 'boss' || kind === 'tutorial' ? 'boss' : 'outpost']);
      }
      const log = await page.evaluate(() => window.sceneLog);
      assert.equal(log.length, count, mode + ' ' + kind + ' ' + JSON.stringify(log));
      assert.equal(await page.locator('#scene-transition.playing, #hero-sortie-veil.playing').count(), 0);
      if (chapter) assert(await page.evaluate(() => !MT.app.transition.next), 'Atlas retained in battle');
      if (!normal) return;
      const entry = log.at(-1);
      console.log(count, kind, entry.ms, 'ms', entry.frames, 'atlas draws', entry.name || '');
      assert(entry.frames > 0 && entry.frames <= (kind === 'boss' ? 32 : kind === 'shop' ? 16 : 20));

      assert.equal(entry.kind, kind);
      assert(entry.ms > 0 && entry.ms < 2500, 'Transition failed to finish in time');
      if (kind === 'boss') {
        assert.equal(entry.name, await page.evaluate(() => MT.app.battle.bossCfg.name));
        assert(entry.title.includes(chapter === 1 ? '第一章' : '第二章'), entry.title);
      }
    }
    if (mode === 'tutorial') {
      await move('#btn-title-training', 'tutorial', '.tut-btn', 1);
    } else {
      await move('#btn-title-enter', 'iris', '#btn-prep-start');
      await move('#btn-prep-start', 'sortie', '#battle-view', 1);
      if (mode === 'missing') assert(blocked > 0, 'No transition requests intercepted');
      if (normal) {
        for (const [kind, chapter] of [['boss',1], ['battle',2], ['boss',2]]) {
          // Skip combat in this temporary profile only. Keep the real payout and shop handlers.
          await page.evaluate(() => { MT.app.battle.bossHp = 0; MT.app.finishBattle(true); });
          await move('#po-next-btn', 'shop', '#btn-shop-next');
          await move('#btn-shop-next', kind, '#battle-view', chapter);
        }
      }
    }
    await shot('end');
    assert.deepEqual(errors, []);
    console.log(mode, 'OK');
  } catch (error) {
    await shot('failure').catch(() => {});
    console.error(mode, errors, await page.evaluate(() => window.sceneLog).catch(() => null));
    throw error;
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const mode of ['normal', 'missing', 'reduce', 'tutorial', 'interrupt']) await check(browser, mode);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
