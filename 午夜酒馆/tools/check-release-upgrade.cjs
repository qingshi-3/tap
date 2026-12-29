// Two real archives, one isolated origin. Restart twice on the candidate.
'use strict';
const {chromium} = require('playwright-core');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const [oldDir, newDir] = process.argv.slice(2);
const origin = 'http://127.0.0.1:29668/';
(async function () {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const ctx = await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const errors = [];
    let root;
    await ctx.route('**/*', route => {
      const url = route.request().url();
      if (!url.startsWith(origin)) return route.abort();
      const file = path.resolve(root, decodeURIComponent(new URL(url).pathname.slice(1)) || 'index.html');
      if (!file.startsWith(root+path.sep) || !fs.statSync(file,{throwIfNoEntry:false})?.isFile())
        return route.fulfill({status:404,body:'missing'});
      return route.fulfill({path:file});
    });
    async function boot(dir, resume) {
      root = path.resolve(dir);
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(10000);
      await page.goto(origin);
      await page.waitForSelector('#boot-preloader.hidden',{state:'attached'});
      await page.evaluate(resume => {
        const a = MT.app;
        a.transition.play = (_,go) => go();
        Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true});
        MT.tips?.clear?.();
        if (resume) a.resumeSavedRun();
        else {
          a.meta.data.orbs = 73;
          a.meta.data.giftReceipts = ['qa-receipt'];
          a.startNewRun('hero_01');
          document.querySelector('[data-expedition-id]').click();
        }
      }, resume);
      await page.waitForFunction(() => MT.app.run?.runId && !MT.app.busy);
      if (!resume) await page.evaluate(() => {
        const a = MT.app;
        Object.assign(a.run,{gold:87,squadHp:58,phase:'shop',savedShop:null,savedPack:null});
        if ('adShopRerollLeft' in a.run) a.run.adShopRerollLeft = 0;
        else a.run.adRerollLeft = 0;
        a.openShop();
      });
      await page.waitForFunction(() => MT.app.run.phase === 'shop' && MT.app.run.savedShop);
      const snapshot = await page.evaluate(() => {
        const {run:r,meta:m} = MT.app;
        const disk = JSON.parse(localStorage.getItem('mt_v14_2_meta_v1'));
        if (m._writeFailed || m._checkpointPending || disk?.activeRun?.runId!==r.runId ||
            disk.orbs!==73 || m.data.orbs!==73 || !m.data.giftReceipts.includes('qa-receipt') ||
            !disk.giftReceipts?.includes('qa-receipt')) throw Error('missing checkpoint or receipt');
        const state = run => ({
          id:run.runId, roster:run.roster.map(h=>h.uid), gold:run.gold, hp:run.squadHp,
          wave:run.wave, offers:run.savedShop.packOffers.map(x=>x.packId), shop:run.adShopRerollLeft??run.adRerollLeft, pack:run.adPackRerollLeft??run.adRerollLeft,
          heal:MT.Expedition.restHeal(run,{wave:1,squadMaxHp:100})
        });
        return {memory:state(r),saved:state(disk.activeRun),orbs:disk.orbs};
      });
      assert(snapshot.memory.roster.length && snapshot.memory.roster.every(Boolean));
      assert.deepEqual(snapshot.memory,snapshot.saved);
      await page.close();
      return snapshot;
    }
    const original = await boot(oldDir,false);
    assert.equal(original.memory.shop,0);
    for(let n=0;n<2;n++) assert.deepEqual(await boot(newDir,true),original);
    assert.deepEqual(errors,[]);
    console.log('PASS old run, upgrade, restart, party, wallet, HP, rerolls, heal and receipt');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
