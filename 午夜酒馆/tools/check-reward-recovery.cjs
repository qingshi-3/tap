// node tools/check-reward-recovery.cjs <local port>
// Isolated wallet and a fake SDK. Refuse both primary writes, then retry in place.
// Forced shop/pack and result fixtures exercise the production grant handlers.
'use strict';
const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict');
const url = 'http://127.0.0.1:' + process.argv[2] + '/';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await b.newPage({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
    });
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.log('error', e.message);
    });
    await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    await p.addInitScript(() => {
      window.video = {};
      window.tap = {
        onHide(fn) {
          video.hide = fn;
        },
        onShow(fn) {
          video.show = fn;
        },
        createRewardedVideoAd: () => ({
          onLoad() {},
          onError(fn) {
            video.fail = fn;
          },
          onClose(fn) {
            video.close = fn;
          },
          load: async () => {},
          show: async () => (video.n = (video.n || 0) + 1),
        }),
      };
    });
    const ready = async () => {
      await p.waitForSelector('#btn-title-enter');
      await p.waitForSelector('#boot-preloader', { state: 'hidden', timeout: 15000 });
      await p.evaluate(() => {
        window.a = MT.app;
        Object.assign(a.meta.data, { tutorialDone: true, tipsOff: true });
      });
    };
    const tap = (s) => p.locator(s).first().click();
    const live = async () => {
      await p.waitForFunction(() => a.battle && !a.busy && !MT.perf.transitioning && a.battleStage.running);
      await p.waitForTimeout(400);
    };
    await p.goto(url + '?perf=high');
    await ready();
    await p.evaluate(() => a.startNewRun('hero_01'));
    await tap('[data-expedition-id]');
    await live();
    const id = await p.evaluate(() => a.run.runId);
    await p.evaluate(() => {
      const write = Storage.prototype.setItem;
      window.disk = () => JSON.parse(localStorage.getItem('mt_v14_2_meta_v1'));
      Storage.prototype.setItem = function (k, v) {
        if (
          window.reject &&
          k === 'mt_v14_2_meta_v1' &&
          JSON.parse(v).totalAdsWatched > disk().totalAdsWatched
        )
          throw new DOMException('full', 'QuotaExceededError');
        return write.apply(this, arguments);
      };
    });
    async function attempt(n, click, read) {
      await click();
      await p.waitForFunction((n) => video.n === n, n);
      const before = await p.evaluate(read);
      await p.evaluate(() => {
        window.reject = true;
        video.close({ isEnded: true });
        video.close({ isEnded: true });
        window.reject = false;
      });
      assert.deepEqual(await p.evaluate(read), before);
      assert.deepEqual(
        await p.evaluate(() => [a.meta.data.totalAdsWatched, disk().totalAdsWatched, a.tap.adBusy]),
        [n - 1, n - 1, false],
      );
      await click();
      assert.deepEqual(
        await p.evaluate(() => [a.meta.data.totalAdsWatched, disk().totalAdsWatched, video.n]),
        [n, n, n],
      );
      assert.notDeepEqual(await p.evaluate(read), before);
      console.log('retry PASS', n);
    }
    await attempt(
      1,
      async () => {
        await tap('#bt-speed-btn');
        await tap('#player-confirm-ok');
      },
      () => [a.speed, disk().activeRun.speedUnlocked],
    );
    await attempt(
      2,
      async () => {
        await tap('#bt-speed4-btn');
        await tap('#player-confirm-ok');
      },
      () => [a.speed, disk().activeRun.speed4Unlocked],
    );
    assert.equal(await p.evaluate(() => a.battleStage.speed), 4);
    await p.evaluate(() => {
      a.run.wave = 3;
      a.run.chapter = 3;
      a.run.adReviveLeft = 1;
      a.battle.wave = 3;
      a.battle.squadHp = 0;
      a.finishBattle(false);
    });
    await attempt(
      3,
      () => tap('#btn-po-revive'),
      () => [a.run.adReviveLeft, disk().activeRun.pendingDefeat],
    );
    await live();
    assert.deepEqual(await p.evaluate(() => [a.battleStage.speed, disk().activeRun.speed4Unlocked]), [4,true]);
    await p.evaluate(() => {
      a.run.gold = 99;
      a.openShop();
    });
    const allowances = () => p.evaluate(() =>
      [a.run, disk().activeRun].map(r => [r.adShopRerollLeft, r.adPackRerollLeft]));
    assert.deepEqual(await allowances(), [[1, 1], [1, 1]]);
    await attempt(
      4,
      () => p.evaluate(() => a.handleShopAdReroll()),
      () => [a.run.adShopRerollLeft, a.run.adPackRerollLeft, a._serializeShopState(), disk().activeRun.savedShop],
    );
    assert.deepEqual(await allowances(), [[0, 1], [0, 1]]);
    await p.evaluate(() => {
      a.openPack(0, false);
      if (a.packReveal) {
        a.packReveal.phase = 'pick';
        a.packReveal.busy = false;
      }
    });
    await attempt(
      5,
      () => p.evaluate(() => a.handlePackAdReroll()),
      () => [a.run.adShopRerollLeft, a.run.adPackRerollLeft, a._serializePackState(), disk().activeRun.savedPack],
    );
    assert.deepEqual(await allowances(), [[0, 0], [0, 0]]);
    assert.deepEqual(
      await p.evaluate(() => [
        disk().activeRun.runId,
        !!disk().activeRun.savedPack,
      ]),
      [id, true],
    );
    await p.evaluate(() => {
      a.activePackState = null;
      a.run.endless = { floor: 15, seed: 7, risk: true };
      Object.assign(a.run, { wave: 8, chapter: 8 });
      a.startWaveBattle(8, 'boss');
    });
    await live();
    await p.evaluate(() => {
      a.battle.bossHp = 0;
      a.finishBattle(true);
    });
    assert.deepEqual(await allowances(), [[1, 1], [1, 1]], '通关无尽第 15 层后货架与卡包各恢复一次');
    const gold = await p.evaluate(() => a.run.gold);
    await attempt(
      6,
      () => p.evaluate(() => document.querySelector('#endless-double').click()),
      () => [a.run.gold, disk().activeRun.gold],
    );
    assert.deepEqual(
      await p.evaluate(() => [a.run.gold, disk().activeRun.gold, disk().activeRun.endless.floor]),
      [gold + 8, gold + 8, 16],
    );
    await p.evaluate(() => document.querySelector('#endless-chest-entry').click());
    await attempt(
      7,
      () => p.evaluate(() => document.querySelector('#chest-ad').click()),
      () => [a.meta.data.endlessChest.paid, disk().endlessChest.paid],
    );
    assert(await p.evaluate(() => disk().endlessChest.paid === 2 * a.meta.endlessChestStatus().base));
    await p.evaluate(() => {
      document.querySelector('#chest-close').click();
      document.querySelector('#endless-result').remove();
      document.querySelector('#payout-modal').classList.remove('hidden');
      a._offerShardBonus(13, 'win');
    });
    const wallet = () => disk().orbs * 10 + disk().shards;
    const amount = await p.evaluate(wallet);
    await attempt(8, () => p.evaluate(() => document.querySelector('#btn-po-double-orbs').click()), wallet);
    assert.equal(await p.evaluate(wallet), amount + 13);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
