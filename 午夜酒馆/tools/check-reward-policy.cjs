// 在本地发行包内模拟宿主的未看完、加载错误及重复结束通知。串行运行，不连接平台。
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const url = new URL('http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/');
const out = process.env.UI_SHOTS;
if (out) fs.mkdirSync(out, {recursive:true});

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const p = await browser.newPage({viewport:{width:844,height:390}, isMobile:true, hasTouch:true});
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*', route => new URL(route.request().url()).origin === url.origin ? route.continue() : route.abort());
    await p.addInitScript(()=>{
      const video = window.video = {shows:0};
      window.tap = {createRewardedVideoAd:()=>({
        onLoad(){}, onError(fn){video.fail=fn}, onClose(fn){video.close=fn},
        load:()=>Promise.resolve(), show(){video.shows++;return Promise.resolve()}
      })};
    });
    const ready = async () => {
      await p.waitForFunction(()=>window.MT?.app);
      await p.waitForSelector('#boot-preloader',{state:'hidden'});
      await p.evaluate(()=>{
        window.a=MT.app;
        a.meta.skipTutorial();
        a.meta.data.tipsOff=true;
        MT.tips.clear();
      });
    };
    const shot = async name => {
      if (!out) return;
      await p.waitForTimeout(340);
      await p.screenshot({path:path.join(out, name+'.png')});
    };
    const finish = async (button, result) => {
      const [before, shows] = await p.evaluate(()=>[a.meta.data.totalAdsWatched,video.shows]);
      await p.tap(button);
      assert.equal(await p.evaluate(()=>video.shows),shows+1,button);
      await p.evaluate(result=>{
        if (result === 'error') video.fail({errMsg:'test-no-fill'});
        else video.close({isEnded:result});
        video.close({isEnded:true});
      },result);
      assert.equal(await p.evaluate(()=>a.meta.data.totalAdsWatched),before+Number(result===true));
      assert.equal(await p.evaluate(()=>a.tap.adBusy),false);
    };
    await p.goto(url.href);
    await ready();
    await p.evaluate(()=>{
      a.meta.data.unlockedThemes = MT.V14_META.THEME_PACKS_META.filter(t=>t.live).map(t=>t.id);
      a.meta.save();
      a.openPrepHall();
      a.selectMusterHero('hero_01',false);
    });
    await shot('prepare');
    await finish('#btn-prep-wish-th',false);
    assert(!await p.evaluate(()=>a.meta.data.prepWishUnlocked));
    await finish('#btn-prep-wish-th',true);
    await shot('choose');
    await p.tap('[data-wish-theme="blood"]');
    await p.reload();
    await ready();
    assert.equal(await p.evaluate(()=>a.meta.data.prepWishTheme),'blood');
    await p.evaluate(()=>a.startNewRun('hero_01'));
    await p.locator('#expedition-choice [data-expedition-id]').first().click();
    await p.waitForFunction(()=>a.battle&&!a.busy);
    await p.waitForSelector('#hero-sortie-veil',{state:'hidden'});
    assert(await p.evaluate(()=>a.run.activeThemes.includes('blood')&&!a.meta.data.prepWishUnlocked));
    await p.evaluate(()=>{Object.assign(a.run,{wave:5,chapter:5,gold:99});a.openShop();});
    assert.match(await p.innerText('#btn-shop-ad-reroll'),/换一批商品/);
    await shot('shop');
    const allowances = ()=>p.evaluate(()=>[a.run,a.meta.data.activeRun].map(r=>[r.adShopRerollLeft,r.adPackRerollLeft]));
    const shopSnapshot = ()=>p.evaluate(()=>JSON.stringify([a.run.adShopRerollLeft,a.run.adPackRerollLeft,a.run.gold,a.run.savedShop]));
    assert.deepEqual(await allowances(),[[1,1],[1,1]]);
    const beforeShop = await shopSnapshot();
    await p.waitForFunction(()=>performance.now() >= a._shopAdGuardUntil);
    await finish('#btn-shop-ad-reroll','error');
    assert.equal(await shopSnapshot(),beforeShop);
    assert.deepEqual(await allowances(),[[1,1],[1,1]]);
    await p.evaluate(()=>a.openPack('pack_hero'));
    await p.waitForFunction(()=>a.packReveal.phase==='sealed');
    await p.tap('.pr-pack');
    await p.waitForFunction(()=>a.packReveal.phase==='dealt');
    await p.tap('[data-act="all"]');
    await p.waitForFunction(()=>a.packReveal.phase==='pick');
    assert.match(await p.innerText('[data-act="reroll"]'),/换一批队员/);
    await p.waitForSelector('#toast-banner.show',{state:'hidden'});
    await shot('pack');
    const beforePack=await shopSnapshot();
    const picks=()=>p.evaluate(()=>a.activePackState.instances.map(h=>h.tplId));
    const first=await picks();
    await finish('[data-act="reroll"]',false);
    assert.deepEqual(await picks(),first);
    assert.equal(await shopSnapshot(),beforePack);
    assert.deepEqual(await allowances(),[[1,1],[1,1]]);
    await finish('[data-act="reroll"]',true);
    await p.waitForFunction(()=>a.packReveal.phase==='dealt');
    assert((await picks()).every(id=>!first.includes(id)));
    assert.deepEqual(await allowances(),[[1,0],[1,0]]);
    await p.tap('[data-act="abandon"]');
    await p.waitForFunction(()=>!a.activePackState);
    await p.waitForFunction(()=>performance.now() >= a._shopAdGuardUntil);
    await finish('#btn-shop-ad-reroll',true);
    assert.deepEqual(await allowances(),[[0,0],[0,0]]);
    assert(await p.isHidden('#btn-shop-ad-reroll'));
    await p.evaluate(()=>a.startWaveBattle(5,'boss'));
    await p.waitForFunction(()=>a.battle&&!a.busy);
    await p.evaluate(()=>{
      a.battle.squadHp=0;
      a.finishBattle(false);
    });
    await finish('#btn-po-revive','error');
    assert(await p.evaluate(()=>a.meta.data.activeRun.adReviveLeft===1 && a.meta.data.activeRun.pendingDefeat));
    await finish('#btn-po-revive',true);
    assert.equal(await p.evaluate(()=>a.meta.data.activeRun.adReviveLeft),0);
    await p.waitForFunction(()=>!a.busy);
    await p.evaluate(()=>{
      Object.assign(a.run,{chaptersCleared:4,shardBonusMult:1,ascension:0});
      a.meta.data.dailyFirstRunDone=true;
      a.meta.data.orbs=a.meta.nextUnlock().cost-1;
      a.meta.data.shards=0;
      a.finishBattle(false);
    });
    const balance = ()=>p.evaluate(()=>10*a.meta.data.orbs+a.meta.data.shards);
    const base = await balance();
    await shot('reward');
    assert.match(await p.innerText('#btn-po-double-orbs'),/可解锁/);
    await finish('#btn-po-double-orbs',false);
    assert.equal(await balance(),base);
    await finish('#btn-po-double-orbs',true);
    assert.equal(await balance(),base+8);
    assert(await p.isDisabled('#btn-po-double-orbs'));
    assert.match(await p.innerText('[data-next-unlock]'),/可以解锁/);
    assert.deepEqual(errors,[]);
    console.log('reward policy OK: cancel, error, replay, reload, pack, revive, threshold');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
