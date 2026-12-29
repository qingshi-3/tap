'use strict';
// node tools/check-checkpoint-retry.cjs <directory containing index.html>
// Private browser context, virtual local origin, all external requests denied.
const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(process.argv[2] || '.');
const base = 'http://127.0.0.1:29468/';
assert(fs.existsSync(path.join(root,'index.html')));
(async()=>{
  const browser = await chromium.launch({channel:'chrome',headless:true});
  const errors=[];
  try {
    const ctx=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    await ctx.route('**/*',route=>{
      const url = route.request().url();
      if(!url.startsWith(base))return route.abort();
      const file=path.resolve(root,decodeURIComponent(new URL(url).pathname.slice(1))||'index.html');
      return file.startsWith(root+path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
        ? route.fulfill({path:file}) : route.fulfill({status:404,body:'missing'});
    });
    let page;
    const boot=async(fresh=false)=>{
      if(page)await page.close({runBeforeUnload:false});
      page=await ctx.newPage();
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(10000);
      await page.goto(base);
      await page.waitForSelector('#boot-preloader',{state:'hidden'});
      await page.evaluate(fresh=>{
        window.a=MT.app;
        const key='mt_v14_2_meta_v1',write=Storage.prototype.setItem;
        window.disk=()=>JSON.parse(localStorage.getItem(key));
        window.full=false;
        Storage.prototype.setItem=function(k,v){
          if(full && k===key)throw new DOMException('full','QuotaExceededError');
          return write.call(this,k,v);
        };
        a.transition.play=(_,go)=>go();
        a.playDnfAwakeningCutIn=async()=>{};
        Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true});
        MT.tips?.clear?.();
        if(fresh){
          a.startNewRun('hero_01');
          document.querySelector('[data-expedition-id]').click();
        }else a.resumeSavedRun();
      },fresh);
    };
    const fixture=w=>page.evaluate(w=>{
      const r=a.run;
      Object.assign(r,{wave:w,chapter:w,chaptersCleared:w-1,gold:100,squadHp:58,squadMaxHp:100,
        stage:'outpost',lastClearedStage:'boss',phase:'shop',savedShop:null,savedPack:null});
      r.encounterSeq.elites[w-1]=0;
      r.encounterSeq.routeChoices[w-1]=null;
      delete r.journey.rewards[w];
      delete r.journey.receipts[w];
      a.openShop();MT.tips?.clear?.();
    },w);
    const retry=async()=>{
      const button=page.locator('#save-retry-confirm');
      await button.click();
      assert.equal(await page.evaluate(()=>!!a.meta._checkpointPending && document.getElementById('stage').inert),true);
      await page.evaluate(()=>{full=false});
      await button.click();
      assert.equal(await page.locator('#save-retry').count(),0);
      assert.equal(await page.evaluate(()=>!!a.meta._checkpointPending || !!a.meta._writeFailed),false);
    };
    await boot(true);
    await fixture(2);
    const purchase=await page.evaluate(()=>{
      let i=a.shop.goodsOffers.findIndex(x=>!x.sold && x.kind==='relic');
      if(i<0)i=a.shop.goodsOffers.findIndex(x=>!x.sold);
      const cost=a.getGoodsOfferCost(a.shop.goodsOffers[i]);
      full=true;
      a.buyGoodsOffer(i);a.buyGoodsOffer(i);a.startNextWaveBattle();
      return {i,cost,balances:[a.run.gold,a.meta.data.activeRun.gold,disk().activeRun.gold],sold:a.shop.goodsOffers[i].sold};
    });
    assert.deepEqual(purchase.balances,[100,100,100]);
    assert.equal(purchase.sold,false);
    await retry();
    await boot();
    assert.deepEqual(await page.evaluate(i=>[a.run.gold,a.shop.goodsOffers[i].sold],purchase.i),[100-purchase.cost,true]);
    console.log('PASS buy twice, storage full twice, retry, restart');
    await page.evaluate(()=>{
      a.startNextWaveBattle();full=true;
      document.querySelector('[data-expedition-id="post"]').click();
    });
    assert.deepEqual(await page.evaluate(()=>[a.run.phase,a.run.squadHp,disk().activeRun.squadHp]),['shop',58,58]);
    await retry();
    await boot();
    assert.deepEqual(await page.evaluate(()=>[a.run.phase,a.run.squadHp,disk().activeRun.squadHp]),['battle',83,83]);
    console.log('PASS route and heal exactly once');
    await fixture(3);
    await page.evaluate(()=>{
      a.startNextWaveBattle();
      document.querySelector('[data-expedition-id="elite"]').click();
      a.battle.bossHp=0;a.finishBattle(true);
    });
    await boot();
    const old=await page.evaluate(()=>{
      const n=a.run.roster.length;
      full=true;
      const el=document.querySelector('.exp-bonus .exp-card');
      el.click();el.click();
      return [n,a.run.roster.length,disk().activeRun.roster.length];
    });
    assert.deepEqual(old,[old[0],old[0],old[0]]);
    await retry();
    await boot();
    assert.deepEqual(await page.evaluate(()=>[a.run.roster.length,!!a.run.journey.receipts[3].bonusIds]),[old[0]+1,false]);
    console.log('PASS elite bonus duplicate click, retry, restart');
    const amount=await page.evaluate(()=>{
      full=true;
      window.applied=window.reported=0;
      const before=a.meta.data.orbs;
      a.meta.data.dailyFirstRunDone=false;
      const apply=()=>{applied++;a.meta.data.orbs++;a.meta.clearActiveRun();a._metaSettleRows()};
      const report=()=>{reported++};
      a.meta.commitSettlement(apply,report);a.meta.commitSettlement(apply,report);
      return [before,applied,a.meta.data.orbs,disk().orbs,!!disk().activeRun,reported];
    });
    assert.deepEqual(amount,[amount[0],1,amount[0],amount[0],true,0]);
    await retry();
    const daily=await page.evaluate(()=>[applied,reported,a.meta.data.orbs,disk().orbs,!!disk().activeRun,disk().dailyFirstRunDone]);
    assert.deepEqual(daily,[1,1,amount[0]+2,amount[0]+2,false,true]);
    await boot(true);
    assert.deepEqual(await page.evaluate(()=>{
      a.updateTitleSavedSlot();
      a.askPlayer=(_title,_message,_label,yes)=>yes();
      full=true;
      document.getElementById('btn-title-discard').click();
      return [!!disk().activeRun,!!a.meta.data.activeRun];
    }),[true,true]);
    await retry();
    assert.deepEqual(await page.evaluate(()=>[!!disk().activeRun,!!document.getElementById('btn-title-discard')]),[false,false]);
    assert.deepEqual(await page.evaluate(()=>{
      const m=a.meta;
      m.data.orbs=300;
      m.save();
      window.wallet=m.data;
      window.unlocked=0;
      full=true;
      m.claimDailyCheckin(true,true);
      const ok=m.buyHero('hero_12',()=>unlocked++);
      return [ok,unlocked,m.data===wallet,m.data.orbs,m.isHeroUnlocked('hero_12'),!!m.pendingDailyReward()];
    }),[false,0,true,300,false,true]);
    await retry();
    assert.deepEqual(await page.evaluate(()=>{
      const m=a.meta,d=disk();
      return [unlocked,m.data===wallet,d.selectedHeroId,d.unlockedThemes.includes('dice'),
        d.unlockedHeroes.includes('hero_12'),d.guaranteedNextThemes[0],d.unlockedAchievements.includes('ach_pack_unlock'),
        !!m.retryDailyReward(),!!m.retryDailyReward(),m.buyHero('hero_12')];
    }),[1,true,'hero_12',true,true,'dice',true,true,false,false]);
    console.log('PASS discard, bundle, achievement, pending ad receipt and stable wallet');
    assert.deepEqual(errors,[]);
    console.log('PASS settlement retry pays once, zero page errors');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
