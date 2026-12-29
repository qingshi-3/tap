#!/usr/bin/env node
// node tools/check-endless.cjs [本地静态服务端口]。模拟战斗胜负，实跑结算、商店和续局。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright-core');
const url = 'http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/';
const out = process.argv[3] || 'scratch/endless';
async function check(browser) {
  fs.mkdirSync(out, {recursive:true});
  const ctx = await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,
    deviceScaleFactor:2,serviceWorkers:'block'});
  await ctx.route('**/*', r => r.request().url().startsWith(url) ? r.continue() : r.abort());
  const probe = () => {
    window.MT.V14_ANALYTICS = { track(event,props) {
      const log = JSON.parse(sessionStorage.getItem('probe') || '[]');
      log.push({event,...props});
      sessionStorage.setItem('probe',JSON.stringify(log));
    } };
  };
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(15000);
  const shot = async name => {
    await p.waitForTimeout(560);
    await p.screenshot({path:out+'/endless-'+name+'.png'});
  };
  const home = async () => {
    await p.goto(url);
    await p.waitForSelector('#btn-title-enter');
    await p.waitForSelector('#boot-preloader',{state:'hidden'});
    await p.waitForTimeout(900);
    await p.evaluate(probe);
  };
  const rewards = () => p.evaluate(()=>{
    const d = MT.app.meta.data;
    return {orbs:d.orbs,shards:d.shards,cleared:d.clearedAscensions,invites:d.reviewGuide?.clears,
      cap:d.maxAscensionUnlocked};
  });
  const settle = won => p.evaluate(win=>{
    const a=MT.app;
    MT.tips?.clear();
    if(win) a.battle.bossHp=0;
    else a.battle.squadHp=0;
    a.finishBattle(win);
  },won);
  const waitStage = async (floor,phase) => {
    await p.waitForFunction(([f,ph])=>{
      const a=MT.app;
      return a.run?.endless?.floor===f && a.run.phase===ph &&
        (ph==='shop' ? !!a.shop : a.battle && !a.busy && a.battle.stage==='boss' && a.battle.bossHp>0);
    },[floor,phase]);
    await p.waitForSelector(phase==='shop'?'#tavern-view':'#battle-view');
    await p.waitForSelector('#scene-transition:visible',{state:'hidden'});
    await p.waitForSelector('#hero-sortie-veil',{state:'hidden'});
    assert.equal(await p.evaluate(()=>MT.app.run.maxRelicSlots),5);
    console.log('floor',floor,phase);
  };
  const sortie = async floor => {
    await p.evaluate(()=>MT.app.startNextWaveBattle());
    await waitStage(floor,'battle');
  };
  const win = async floor => {
    await settle(true);
    await p.waitForSelector('#endless-next');
    if(floor===1) await shot('first-win');
    await p.tap('#endless-next');
    await waitStage(floor+1,floor%2===0?'shop':'battle');
  };
  try {
    await home();
    await p.evaluate(()=>MT.app.startNewRun('hero_01'));
    await p.locator('#expedition-choice [data-expedition-id]').first().click();
    await p.waitForFunction(()=>MT.app.battle && !MT.app.busy);
    await p.waitForSelector('#hero-sortie-veil',{state:'hidden'});
    await p.evaluate(()=>{
      const a=MT.app;
      Object.assign(a.run,{wave:8,chapter:8,chaptersCleared:7,adReviveLeft:0});
      a.startWaveBattle(8,'boss');
    });
    await p.waitForFunction(()=>MT.app.battle.wave===8 && !MT.app.busy);
    const before=await rewards();
    await settle(true);
    await p.waitForSelector('#btn-endless-enter');
    const earned=await rewards();
    assert(earned.cleared.includes(0) && earned.cap>=1);
    assert(earned.orbs*10+earned.shards>before.orbs*10+before.shards);
    await shot('clear');
    await p.tap('#btn-endless-enter');
    await waitStage(1,'shop');
    await shot('shop');
    await sortie(1);
    await shot('battle');
    await win(1);
    await win(2);
    const snapshot = ()=>p.evaluate(()=>{
      const r=MT.app.meta.data.activeRun;
      return {id:r.runId,gold:r.gold,shop:r.savedShop,relics:r.relics.map(h=>h.id),slots:r.maxRelicSlots};
    });
    const saved=await snapshot();
    assert(saved.shop && saved.slots===5);
    await home();
    await p.tap('#btn-title-resume');
    await waitStage(3,'shop');
    assert.deepEqual(await snapshot(),saved);
    await shot('resume');
    await sortie(3);
    await win(3);
    await win(4);
    const cfg = () => p.evaluate(()=>MT.app.endlessBoss());
    const normal = await cfg();
    const checkBountyLayout = async pressed => {
      const button = p.locator('.camp-vs #endless-risk');
      assert.equal(await button.getAttribute('aria-pressed'),String(pressed));
      assert.equal(await p.locator('.camp-group.contract #endless-risk').count(),0);
      assert.equal(await p.locator('.endless-contracts img').count(),
        await p.evaluate(()=>MT.app.run.contracts?.length || 0));
      const box = await button.boundingBox();
      for (const selector of ['#boss-bounty-panel','#btn-shop-next','.endless-contracts']) {
        const other = await p.locator(selector).boundingBox();
        assert(box.x+box.width<=other.x || box.y+box.height<=other.y,selector);
      }
    };
    await checkBountyLayout(false);
    const shelfItem = await p.locator('.camp-shelf-row .camp-relic').first().elementHandle();
    await p.tap('#endless-risk');
    await p.waitForFunction(()=>MT.app.run.endless.risk===true);
    await checkBountyLayout(true);
    assert(await shelfItem.evaluate(el=>el.isConnected),'bounty must preserve the shelf artwork');
    const risk = await cfg();
    assert.equal(risk.maxHp,Math.round(normal.maxHp*1.25));
    assert.equal(risk.armor,normal.armor);
    assert.equal(risk.shieldGain,normal.shieldGain);
    assert.equal(risk.reward,normal.reward+8);
    await shot('risk');
    await home();
    await p.tap('#btn-title-resume');
    await waitStage(5,'shop');
    assert.deepEqual(await cfg(),risk);
    await sortie(5);
    assert.equal(await p.evaluate(()=>MT.app.battle.bossMaxHp),risk.maxHp);
    await settle(false);
    await p.waitForFunction(()=>!MT.app.meta.data.activeRun && MT.app.meta.data.endlessBest===4);
    await shot('loss');
    assert.deepEqual(await rewards(),earned);
    await home();
    assert(await p.evaluate(()=>!MT.app.meta.data.activeRun && MT.app.meta.data.endlessBest===4));
    assert.deepEqual(await rewards(),earned);
    await p.tap('#btn-title-board');
    if (await p.locator('[data-group="3"]').isVisible()) {
      await p.tap('[data-group="3"]');
      await p.tap('[data-detail]');
    }
    await p.tap('#board-mode');
    await p.waitForSelector('.v16-board-row');
    assert.equal(await p.locator('.v16-br-score b').first().innerText(),'4');
    await shot('records');
    const log = await p.evaluate(()=>JSON.parse(sessionStorage.getItem('probe')));
    const results = log.filter(e=>e.event==='endless_result');
    assert.deepEqual(results.map(e=>e.endless_floor),[1,2,3,4,5]);
    assert.equal(results[4].endless_best,4);
    assert.equal(results[4].endless_risk,true);
    assert.equal(results[4].result,'loss');
    assert.equal(log.filter(e=>e.event==='run_end').length,1);
    for (const row of results) {
      const same = log.filter(e=>e.run_id===row.run_id && e.endless_floor===row.endless_floor);
      assert.equal(same.filter(e=>e.event==='battle_summary').length,1);
      assert(row.part_total>0);
      assert.equal(same.filter(e=>e.event==='endless_build').length,row.part_total);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS endless: clear, shop, resume, risk, loss, best, rewards');
  } catch(e) {
    console.error(errors);
    await shot('error').catch(()=>{});
    throw e;
  } finally { await ctx.close(); }
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try { await check(browser); } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
