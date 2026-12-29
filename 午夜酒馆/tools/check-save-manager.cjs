// Playwright / temporary profile only. Cloud, scores and device storage stay offline.
'use strict';
const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict');
const url = 'http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/';
const out = process.env.UI_SHOTS;
(async () => {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'],
  });
  try {
    for (const side of ['cloud', 'local']) {
      const p = await browser.newPage({
        viewport: side === 'cloud' ? { width: 844, height: 390 } : { width: 1280, height: 720 },
        isMobile: true,
        hasTouch: true,
        serviceWorkers: 'block',
      });
      const errors = [];
      p.on('pageerror', (e) => {
        errors.push(e.message);
        console.log('ERR', e.message);
      });
      p.setDefaultTimeout(9500);
      await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
      await p.addInitScript(() => {
        const k = 'mt_v14_2_meta_v1',
          cloudKey = 'test-cloud';
        const fixture = (revision, orbs, floor) => ({
          schemaVersion: 3,
          achievementCatalog: 1,
          revision,
          orbs,
          shards: 3,
          tutorialDone: true,
          tipsOff: true,
          unlockedHeroes: ['hero_01'],
          savedAt: new Date(2026, 11, 23, 14, 0, revision).getTime(),
          endlessBest: floor,
          endlessRecords: [{ id: 'ok', heroName: '露西娅', floor, asc: 5 }],
          activeRun: null,
        });
        if (!localStorage.getItem(cloudKey)) {
          localStorage.setItem(k, JSON.stringify(fixture(12, 113, 35)));
          const meta = fixture(18, 78, 44);
          localStorage.setItem(
            cloudKey,
            JSON.stringify({ meta, revision: 18, schemaVersion: 2, savedAt: meta.savedAt }),
          );
        }
        window.read = () => JSON.parse(localStorage.getItem(k));
        window.remote = () => JSON.parse(localStorage.getItem(cloudKey));
        const files = {},
          sent = (window.sent = []),
          user = { openid: 'sandbox', name: 'test' };
        const store = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, v) {
          if (window.denied && key.startsWith(k + '_choice_'))
            throw new DOMException('quota', 'QuotaExceededError');
          return store.apply(this, arguments);
        };
        const fs = {
          writeFile(o) {
            files[o.filePath] = o.data;
            o.success({});
          },
          readFile(o) {
            o.success({ data: files[o.filePath] });
          },
        };
        const cloud = {
          getArchiveList(o) {
            o.success({
              saves: [
                {
                  name: 'main_save',
                  uuid: 'sandbox',
                  fileId: 4,
                  modifiedTime: new Date(2026, 11, 23, 17, 19, 33).getTime() / 1000,
                },
              ],
            });
          },
          getArchiveData(o) {
            files[o.targetFilePath] = JSON.stringify(remote());
            o.success({ filePath: o.targetFilePath });
          },
          updateArchive(o) {
            localStorage.setItem(cloudKey, files[o.archiveFilePath]);
            o.success({ uuid: 'sandbox' });
          },
        };
        const boards = {
          loadCurrentPlayerLeaderboardScore(o) {
            o.callback.onSuccess({ currentUserScore: { user, score: 0 } });
          },
          loadLeaderboardScores(o) {
            o.callback.onSuccess({ scores: [] });
          },
          submitScores(o) {
            sent.push(...o.scores);
            o.callback.onSuccess({
              results: o.scores.map(({ leaderboardId, score }) => ({
                leaderboardId,
                openid: user.openid,
                scoreResult: { rawScore: String(score) },
              })),
            });
          },
        };
        window.tap = {
          env: { USER_DATA_PATH: '/fake' },
          getFileSystemManager: () => fs,
          getCloudSaveManager: () => cloud,
          getLeaderboardManager: () => boards,
        };
      });
      const shot = async (n) => {
        if (out) await p.screenshot({ path: out + '/' + side + '-' + n + '.png' });
      };
      const ready = async () => {
        await p.waitForSelector('#btn-title-save');
        await p.waitForSelector('#boot-preloader', { state: 'hidden', timeout: 19000 });
        await p.evaluate(() => (window.a = MT.app));
      };
      const click = (s) => p.locator(s).first().tap();
      const open = async () => {
        await click('#btn-title-save');
        await p.waitForSelector('#choose-local');
      };
      const pair = () => p.evaluate(() => [read().orbs, remote().meta.orbs]);
      await p.goto(url);
      await ready();
      assert(!(await p.evaluate(() => !!window.MT.tapDBWeb)));
      await p.waitForFunction(() => a.tap.cloudFrozen);
      console.log(
        side,
        'initial',
        await p.evaluate(() => [a.tap.cloudConflict, a.canChooseSave(), a.tap.syncStatus]),
      );
      await shot('title');
      assert.deepEqual(await pair(), [113, 78]);
      if (side === 'cloud') {
        await click('#btn-title-board');
        await click('[data-group="1"]');
        await shot('board');
        await click('[data-resolve-save]');
        await p.waitForSelector('#choose-cloud');
      } else await open();
      await shot('view');
      assert.match(await p.innerText('#save-local time'), /2026-12-23\s+14:00:12/);
      assert.match(await p.innerText('#save-cloud time'), /2026-12-23\s+17:19:33/);
      await click('#choose-' + side);
      await shot('confirm');
      await click('#save-cancel');
      await click('#save-close');
      assert.deepEqual(await pair(), [113, 78]);
      assert.equal(await p.evaluate(() => sent.length), 0);
      await open();
      await click('#choose-' + side);
      await p.evaluate(() => (window.denied = true));
      await click('#save-confirm');
      await p.waitForFunction(() => document.querySelector('#save-note').textContent.includes('备份失败'));
      assert.deepEqual(await pair(), [113, 78]);
      await p.evaluate(() => (window.denied = false));
      await click('#save-refresh');
      await click('#choose-' + side);
      await p.evaluate(() => {
        const r = remote();
        r.meta.shards = 4;
        localStorage.setItem('test-cloud', JSON.stringify(r));
      });
      await click('#save-confirm');
      await p.waitForFunction(() =>
        document.querySelector('#save-note').textContent.includes('云端进度已变化'),
      );
      assert.deepEqual(await pair(), [113, 78]);
      await click('#save-refresh');
      await click('#choose-' + side);
      await click('#save-confirm');
      await p.waitForSelector('#save-manager.resolved');
      await shot('done');
      await click('#save-cancel');
      const chosen = side === 'cloud' ? 78 : 113;
      assert.deepEqual(await pair(), [chosen, chosen]);
      assert(
        await p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('_choice_')).length >= 2),
      );
      await p.waitForFunction(() =>
        sent.some((s) => s.leaderboardId === MT.HONOR_BOARD_IDS['hero_01.all']),
      );
      const score = await p.evaluate(
        () => sent.find((s) => s.leaderboardId === MT.HONOR_BOARD_IDS['hero_01.all']).score,
      );
      assert.equal(Number(score), side === 'cloud' ? 44 : 35);
      for (let i = 0; i < 3; i++) {
        await p.reload();
        await ready();
        console.log(
          'restart',
          i,
          await p.evaluate(() => [a.tap.cloudFrozen, a.tap.cloudConflict, read().orbs, remote().meta.orbs]),
        );
        assert.deepEqual(await pair(), [chosen, chosen]);
        assert(!(await p.evaluate(() => a.tap.cloudFrozen)));
      }
      // Emulate storage corruption while the old rolling backup is still present.
      await p.evaluate(() => localStorage.setItem('mt_v14_2_meta_v1', '{broken-primary'));
      await p.reload();
      await ready();
      assert.deepEqual(await pair(), [chosen, chosen]);
      assert(await p.evaluate(() => Object.keys(localStorage)
        .filter((k) => k.startsWith('mt_v14_2_meta_v1_choice_'))
        .some((k) => JSON.parse(localStorage.getItem(k)).raw === '{broken-primary')));
      assert(!(await p.evaluate(() => a.tap.cloudFrozen)));
      await click('#btn-title-save');
      await p.waitForSelector('#save-confirm');
      assert.equal(await p.innerText('#save-state'), '进度一致');
      await click('#save-confirm');
      await p.waitForSelector('#save-manager.resolved');
      assert.deepEqual(errors, []);
      console.log(
        'PASS',
        side,
        'timestamps, cancel, backup failure, stale preview, selection, hero backfill, 3 restarts, damaged primary recovery, same',
      );
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
