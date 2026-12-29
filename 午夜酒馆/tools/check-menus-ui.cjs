// Local browser regression. Each viewport gets a blank profile, including storage.
'use strict';
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const url = 'http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/';

async function check(browser, width, height, touch) {
  const page = await browser.newPage({
    viewport: { width, height }, isMobile: touch, hasTouch: touch,
    deviceScaleFactor: touch ? 2 : 1, serviceWorkers: 'block'
  });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', r => {
    if (r.url().startsWith(url+'assets/') && r.status() >= 400) errors.push(r.status()+' '+r.url());
  });
  page.setDefaultTimeout(8000);
  await page.route('**/*', r => {
    const target = new URL(r.request().url());
    return target.origin === new URL(url).origin && !target.pathname.startsWith('/api/') ? r.continue() : r.abort();
  });
  const shot = async name => {
    if (!process.env.UI_SHOTS) return;
    fs.mkdirSync(process.env.UI_SHOTS, { recursive: true });
    await page.screenshot({ path: `${process.env.UI_SHOTS}/${width}-menus-${name}.png` });
  };
  const click = sel => page.locator(sel)[touch ? 'tap' : 'click']();
  const visible = sel => page.locator(sel).waitFor({ state: 'visible' });
  const hidden = sel => page.locator(sel).waitFor({ state: 'hidden' });
  const data = () => page.evaluate(() => MT.app.meta.data);
  const id = () => page.evaluate(() => MT.app.previewHeroId);
  const attrs = attr => page.locator('[' + attr + ']').evaluateAll((els, key) => els.map(el => el.getAttribute(key)), attr);
  const menu = async key => { await click('#v17-corner-menu'); await click('#v17-m-' + key); };
  const localScores = async () => {
    await click('button[data-group="3"]:visible');
    await click('button[data-detail]:visible');
    await visible('#roster-modal .v16-board-stats');
  };
  const ready = async () => { await page.waitForFunction(() => window.MT?.app); await hidden('#boot-preloader'); };
  const ad = async () => { await visible('#ad-sim-modal'); await hidden('#ad-sim-modal'); };
  const settle = () => page.waitForTimeout(490);
  const choose = async hero => {
    await visible('#muster-stage-root');
    await hidden('#scene-transition.playing');
    await page.evaluate(h => MT.app.selectMusterHero(h, false), hero);
    await page.waitForFunction(() => {
      const active = document.querySelector('.v17-hero-slice.is-active');
      return !MT.app._v17ScrollRaf && active.offsetWidth === 536 &&
        getComputedStyle(active.querySelector('.v17-sl-expanded-hud')).opacity === '1';
    });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  };
  const starter = () => page.locator('#expedition-choice [data-expedition-id]').first()[touch ? 'tap' : 'click']();
  const home = async () => {
    await page.waitForFunction(() => MT.app.battle && !MT.app.busy);
    await click('#btn-bt-home');
    await click('#player-confirm-ok');
    await visible('#btn-title-resume');
  };
  // Check the visible interactive areas against clipping, including by slanted slices.
  const controls = async selector => {
    const bad = await page.locator(selector).evaluateAll(els => els.flatMap(el => {
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) return [];
      const hits = [.10, .50, .90].every(x => el.contains(document.elementFromPoint(b.left + b.width * x, b.top + b.height / 2)));
      if (!hits || el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) {
        return [[el.id || el.className, el.textContent.trim(), hits, el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth]];
      }
      return [];
    }));
    assert.deepEqual(bad, [], selector + ' ' + JSON.stringify(bad));
  };
  try {
    await page.goto(url);
    await ready();
    await page.evaluate(() => { const a = MT.app; a.meta.data.tutorialDone = true; a.meta.save(true); a.updateTitleSavedSlot(); });
    await shot('title');
    await controls('.title-top-utils button');
    await click('#btn-title-settings');
    await click('#btn-title-mute');
    assert.match(await page.innerText('#btn-title-mute'), /关/);
    await click('#deploy-settings [data-close]');
    for (const key of ['age', 'credits']) {
      if (key === 'credits') await click('#btn-title-settings');
      await click('#btn-title-' + key);
      await visible('#rm-close-btn');
      await shot(key);
      await click('#rm-close-btn');
    }
    await click('#btn-title-ach');
    await page.locator('#achievement-hall .tiles article').first().waitFor({ state: 'visible' });
    await click('#achievement-hall [data-back]');
    await click('#btn-title-board');
    await localScores();
    await click('#rm-close-btn');
    await click('#btn-title-hands');
    await click('#rm-tab-wiki');
    await visible('#roster-modal #rm-tab-wiki.active');
    await click('#rm-close-btn');
    await visible('#btn-title-enter');
    await click('#btn-title-themes');
    await visible('#v18-ts-back');
    await click('#v18-ts-back');
    await visible('#btn-title-enter');
    await hidden('#deck-select-modal');
    await click('#btn-title-daily');
    await visible('#daily-modal');
    assert.equal((await data()).dailyCheckedIn, false);
    await shot('daily');
    await click('#btn-daily-free');
    await visible('#daily-modal');
    assert.equal((await data()).dailyCheckedIn, true);
    assert.equal((await data()).dailyCheckinDoubled, false);
    await visible('#btn-daily-double');
    assert(await page.isEnabled('#btn-daily-double'));
    await click('#btn-daily-close');
    await hidden('#daily-modal');
    await click('#btn-title-hands');
    const theme = t => '[data-codex-theme="' + t + '"]';
    const kind = k => '[data-codex-kind="' + k + '"]';
    const themes = await attrs('data-codex-theme');
    assert.equal(themes.length, 9);
    assert(!themes.includes('shield'));
    const cards = page.locator('#rm-body .v16-codex-card');
    const total = await cards.count();
    assert(total >= 200);
    await controls('#roster-modal button:not(:disabled)');
    await shot('codex');
    for (const t of themes) {
      await click(theme(t));
      assert(await cards.count() > 0, t);
    }
    await click(theme('poison'));
    await click(kind('relics'));
    assert.match(await page.innerText('#rm-body'), /淬毒苦无/);
    for (const k of ['inscriptions', 'contracts', 'heroes', 'all']) {
      await click(kind(k));
      const displayed = Number((await page.innerText(kind(k))).match(/\d+/)[0]);
      assert.equal(await cards.count(), displayed, k);
    }
    await page.locator('#rm-body').evaluate(el => { el.scrollTop = el.scrollHeight; });
    await click('#rm-tab-wiki');
    assert.equal(await page.locator('#rm-body').evaluate(el => el.scrollTop), 0);
    await shot('wiki');
    for (const section of await attrs('data-wiki-sec')) {
      await click('[data-wiki-sec="' + section + '"]');
      assert(await page.locator('.v21-wiki-card').count() > 0);
    }
    assert.equal((await attrs('data-wiki-jump-theme')).length, 7);
    for (const t of await attrs('data-wiki-jump-theme')) {
      await click('[data-wiki-jump-theme="' + t + '"]');
      await visible(theme(t) + '.active');
      await click('#rm-tab-wiki');
    }
    await page.keyboard.press('Escape');
    await hidden('#roster-modal');
    console.log(width, '首页、图鉴', total, '项与百科筛选通过');
    await click('#btn-title-enter');
    await visible('#v17-corner-menu');
    await settle();
    await shot('prep');
    await click('#v17-corner-menu');
    await click('#v17-corner-back');
    await hidden('#v17-menu-popover');
    await visible('#v17-corner-back');
    await menu('mute');
    assert.equal(await page.evaluate(() => MT.audio.muted), false);
    const before = (await data()).tipsOff;
    await menu('tips');
    assert.equal((await data()).tipsOff, !before);
    await menu('ach');
    await shot('ach');
    assert(await page.locator('#achievement-hall .tiles article').count() > 0);
    await click('#achievement-hall [data-back]');
    await menu('board');
    await localScores();
    await shot('board');
    await click('#btn-board-go-play');
    await page.evaluate(() => localStorage.setItem('mt_v14_local_leaderboard_v1', JSON.stringify(
      Array.from({ length: 10 }, (_, i) => ({
        heroName: '露西娅', kills: 8, peakHit: 100000 - i, score: 180000 - i, themes: '换牌/剧毒/极寒'
      }))
    )));
    await menu('board');
    await localScores();
    assert.equal(await page.locator('.v16-board-row').count(), 10);
    await shot('scores');
    await click('#rm-close-btn');
    await menu('codex');
    const old = await id();
    await page.keyboard.press('ArrowRight');
    assert.equal(await id(), old);
    await click('#rm-close-btn');
    await hidden('#v17-menu-popover');
    assert(await page.isHidden('#v17-menu-dot'));
    await click('#v17-m-daily');
    await visible('#daily-modal');
    await click('#btn-daily-double');
    await ad();
    await visible('#daily-modal');
    assert.equal((await data()).dailyCheckinDoubled, true);
    assert(await page.isHidden('#btn-daily-double') || await page.isDisabled('#btn-daily-double'));
    await shot('daily-doubled');
    await click('#btn-daily-close');
    await hidden('#daily-modal');
    await click('#v17-m-daily');
    await visible('#daily-modal');
    assert(await page.isHidden('#btn-daily-double') || await page.isDisabled('#btn-daily-double'));
    await click('#btn-daily-close');
    await hidden('#daily-modal');
    await click('#btn-prep-goto-th');
    await click('#v18-ts-back');
    await visible('#v17-corner-themes');
    await click('#v17-corner-themes');
    await click('#v18-ts-menu');
    await click('#v18-m-codex');
    await click('#rm-close-btn');
    assert(await page.evaluate(() => MT.app.themeSanctumStage.running));
    await click('#v18-ts-back');
    await click('#btn-v17-next');
    assert.notEqual(await id(), old);
    await click('#btn-v17-prev');
    assert.equal(await id(), old);
    console.log(width, '菜单、音效、提示、签到翻倍、殿堂、左右切换通过');

    await settle();
    await click('[data-pick-hero=hero_02]');
    await settle();
    assert.equal(await id(), 'hero_02');
    if (touch) {
      const client = await page.context().newCDPSession(page);
      for (let x = 680; x >= 230; x -= 30) {
        await client.send('Input.dispatchTouchEvent', {
          type: x === 680 ? 'touchStart' : 'touchMove', touchPoints: [{ x, y: 144 }]
        });
      }
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await client.detach();
    } else {
      await page.mouse.move(930, 210);
      await page.mouse.down();
      await page.mouse.move(380, 210, { steps: 12 });
      await page.mouse.up();
    }
    assert.equal(await id(), 'hero_02');
    assert(await page.locator('#v17-ribbon-viewport').evaluate(el => el.scrollLeft > 300));
    const heroes = await attrs('data-pick-hero');
    for (const h of heroes) {
      await choose(h);
      await controls('.v17-hero-slice.is-active button, .v17-hero-slice.is-active .v17-ex-sub');
      if (['hero_10','hero_11','hero_02'].includes(h)) await shot(h);
    }
    assert(await page.isDisabled('#btn-prep-preview-locked'));
    await choose('hero_04');
    assert(await page.isDisabled('#btn-prep-buy'));
    await page.evaluate(() => { MT.app.meta.data.orbs = 200; MT.app.updateMusterFolio(); });
    for (const h of ['hero_04', 'hero_11']) {
      await choose(h);
      const amount = (await data()).orbs;
      const price = await page.evaluate(h => MT.app.meta.getHeroUnlockInfo(h).cost, h);
      await click('#btn-prep-buy');
      await click('#player-confirm-cancel');
      assert.equal((await data()).orbs, amount);
      await click('#btn-prep-buy');
      await click('#player-confirm-ok');
      // The bundle also completes the first-pack and third-hero achievements (10 shards each).
      assert.equal((await data()).orbs, amount - price + (h === 'hero_11' ? 2 : 0));
      assert((await data()).unlockedHeroes.includes(h));
    }
    assert((await data()).unlockedThemes.includes('blood'));
    await choose('hero_01');
    await page.evaluate(() => { MT.app.meta.data.maxAscensionUnlocked = 5; MT.app.updateMusterFolio(); });
    for (const lv of [1,2,3,4,5,0]) {
      await click('[data-asc="' + lv + '"]');
      assert.equal((await data()).selectedAscension, lv);
    }
    await click('#btn-prep-reroll-th');
    await settle();
    assert((await data()).dailyFreeThemeRerollUsed);
    assert(await page.isHidden('#btn-prep-reroll-th'));
    await controls('.v17-hero-slice.is-active button');
    const beforeWish = (await data()).totalAdsWatched;
    await click('#btn-prep-wish-th');
    await ad();
    assert((await data()).prepWishUnlocked);
    await page.locator('[data-wish-theme]').first().waitFor({state:'visible'});
    await click('#player-confirm-cancel');
    assert.equal((await attrs('data-wish-theme')).length, 0);
    await click('#btn-prep-wish-th');
    await controls('[data-wish-theme]');
    await shot('wish');
    const wished = (await attrs('data-wish-theme'))[0];
    await click('[data-wish-theme="' + wished + '"]');
    assert.equal((await data()).prepWishTheme, wished);
    assert.equal((await data()).totalAdsWatched, beforeWish + 1);
    console.log(width, '核对', heroes.length, '名主将，单购、同捆、难度和换池通过');
    for (const [hero, stage] of [['hero_04',2], ['hero_10',3]]) {
      await page.evaluate(([h,t]) => MT.app.previewHeroEvolutionModal(h,t), [hero, stage]);
      await controls('#hero-evo-modal button');
      await shot('evo-' + hero);
      await click('#evo-preview-close');
    }
    await click('#btn-prep-start');
    await visible('#expedition-choice');
    const shielded = await page.evaluate(() => {
      const r = document.querySelector('#expedition-choice [data-expedition-id]').getBoundingClientRect();
      return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('#scene-transition.playing');
    });
    assert(shielded, '出征动画播放时仍可触发初始队员选择');
    await starter();
    await home();
    assert((await data()).activeRun.activeThemes.includes(wished));
    assert(!(await data()).prepWishUnlocked);
    assert(!(await data()).prepWishTheme);
    await shot('resume');
    await click('#btn-title-hands');
    assert(await page.isDisabled('#rm-tab-roster'));
    await click('#rm-close-btn');
    const saved = (await data()).activeRun.runId;
    await click('#btn-title-discard');
    await page.keyboard.press('Escape');
    assert.equal((await data()).activeRun.runId, saved);
    await click('#btn-title-resume');
    await home();
    await click('#btn-title-enter');
    await click('#btn-prep-start');
    await click('#player-confirm-cancel');
    assert.equal((await data()).activeRun.runId, saved);
    await choose('hero_10');
    const beforeTrial = (await data()).totalAdsWatched;
    await click('#btn-prep-trial');
    await click('#player-confirm-ok');
    assert(await page.isHidden('#ad-sim-modal'));
    await starter();
    await visible('#hero-evo-modal');
    assert.equal((await data()).totalAdsWatched,beforeTrial);
    await page.reload();
    await ready();
    await click('#btn-title-resume');
    await visible('#hero-evo-modal');
    await shot('contract');
    await controls('.v20-evo-card');
    assert(!((await page.innerText('#v20-evo-cards')).includes('<br>')));
    await click('[data-evo-idx="0"]');
    await home();
    assert.equal((await data()).activeRun.hero.id, 'hero_10');
    assert.equal((await data()).activeRun.heroEvolutions.length, 1);
    assert.equal((await data()).activeRun.phase, 'battle');
    await click('#btn-title-discard');
    await click('#player-confirm-ok');
    assert(!(await data()).activeRun);
    await hidden('#btn-title-resume');
    for (const h of ['hero_06','hero_07']) {
      await click('#btn-title-enter');
      await choose(h);
      assert.match(await page.innerText('#btn-prep-trial'),/广告|视频/);
      await click('#btn-prep-trial');
      await ad();
      await starter();
      await home();
      assert.equal((await data()).activeRun.hero.id,h);
      assert((await data()).activeRun.isTrial);
      assert(!await page.evaluate(id=>MT.app.meta.canTrialHero(id),h));
      await click('#btn-title-discard');
      await click('#player-confirm-ok');
    }
    assert.equal((await data()).totalAdsWatched,beforeTrial+2);
    assert.equal(await page.evaluate(()=>MT.app.meta.heroTrialStatus('hero_08')),'limit');
    await click('#btn-title-enter');
    await choose('hero_01');
    await click('#btn-prep-rand-hero');
    await starter();
    await home();
    assert((await data()).activeRun.randomHeroSortie);
    assert.deepEqual(errors, []);
    console.log(width, '出征、继续、取消、覆盖、试用、开局签约跨刷新、删除通过');
  } catch (e) {
    console.error(width, errors);
    await shot('failed');
    throw e;
  } finally {
    await page.close();
  }
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const [w,h,touch] of [[1280,720,false],[844,390,true]]) await check(browser,w,h,touch);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
