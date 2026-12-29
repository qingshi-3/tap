// node tools/check-settlement-freeze.cjs <loopback port> [high|low]
'use strict';
const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
const url = 'http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/';
const quality = process.argv[3] === 'low' ? 'low' : 'high';
(async()=>{
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const p = await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(9000);
    await p.addInitScript(()=>{
      window.counts={};
      const proto=CanvasRenderingContext2D.prototype;
      for(const method of ['clearRect','drawImage','fillRect']){
        const draw=proto[method];
        proto[method]=function(...args){
          const id=this.canvas.id;
          // HUD, hand illustrations and foils each own an independent canvas.
          if(this.canvas.closest('#battle-view'))counts.battleTree=(counts.battleTree||0)+1;
          if(id==='battle-canvas'||id==='battle-overlay-canvas'||id==='po-fx-canvas'){
            counts[id]=(counts[id]||0)+1;
          }
          return draw.apply(this,args);
        };
      }
    });
    const tap=s=>p.locator(s).first().click();
    const ready=async()=>{
      await p.waitForSelector('#btn-title-enter');
      await p.waitForSelector('#boot-preloader',{state:'hidden'});
      await p.evaluate(()=>{window.a=MT.app;Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true})});
    };
    async function check(name,endless=false){
      await p.waitForSelector(endless?'#endless-result':'#payout-modal:not(.hidden)');
      await p.waitForFunction(()=>!MT.perf.transitioning);
      await p.evaluate(()=>{
        const s=a.battleStage;
        if(s.running||s.rafId||a._cardFxRaf||a._bladeGaugeUi?.rafId)throw Error('active battle ticker');
        if(!counts['battle-canvas'])throw Error('missing battle frame');
        window.counts={};
      });
      await p.waitForTimeout(1150);
      const c=await p.evaluate(()=>counts);
      console.log(quality,name,c);
      assert.equal(c.battleTree||0,0);
      assert.equal(c['battle-canvas']||0,0);
      assert.equal(c['battle-overlay-canvas']||0,0);
      if(!endless)assert(c['po-fx-canvas']>0);
    }
    async function live(){
      await p.waitForFunction(()=>a.battle&&!a.busy&&!MT.perf.transitioning&&a.battleStage.running&&
        !document.querySelector('#battle-view').classList.contains('battle-frozen'));
      await p.evaluate(()=>window.counts={});
      await p.waitForFunction(()=>counts['battle-overlay-canvas']>=4);
      assert(await p.evaluate(()=>!a._poFxRaf));
    }
    await p.goto(url+'?perf='+quality);
    await ready();
    await p.evaluate(()=>a.startNewRun('hero_01'));
    await tap('[data-expedition-id]');
    await live();
    await p.evaluate(()=>{a.run.adReviveLeft=1;a.startWaveBattle(3,'boss')});
    await live();
    await p.evaluate(()=>{a.battle.squadHp=0;a.finishBattle(false)});
    await check('loss');
    const snapshot=()=>p.evaluate(()=>a.meta.data.activeRun);
    const pending=await snapshot();
    assert(pending.pendingDefeat);
    await p.reload();
    await ready();
    await tap('#btn-title-resume');
    await check('restored loss');
    assert.deepEqual((await snapshot()).pendingDefeat,pending.pendingDefeat);
    await p.evaluate(()=>a.playRewardedAd=()=>{});
    await tap('#btn-po-revive');
    assert.equal(await p.evaluate(()=>a.run.adReviveLeft),1);
    await p.evaluate(()=>a.playRewardedAd=(_,paid)=>paid());
    await tap('#btn-po-revive');
    await live();
    assert(await p.evaluate(()=>a.run.adReviveLeft===0&&a.battle.squadHp>0&&!a.meta.data.activeRun.pendingDefeat));
    await p.evaluate(()=>{a.battle.bossHp=0;a.finishBattle(true)});
    await check('win');
    await p.evaluate(()=>{a._closePayoutModal();Object.assign(a.run,{wave:8,chapter:8,endless:{floor:15,seed:7,risk:false}});a.startWaveBattle(8,'boss')});
    await live();
    await p.evaluate(()=>{a.battle.bossHp=0;a.finishBattle(true)});
    await check('endless win',true);
    assert.equal((await snapshot()).endless.floor,16);
    await tap('#endless-next');
    await live();
    await p.evaluate(()=>{a.battle.squadHp=0;a.finishBattle(false)});
    await check('endless loss',true);
    assert.equal(await snapshot(),null);
    await tap('#endless-next');
    await p.waitForSelector('#btn-title-enter');
    assert.deepEqual(errors,[]);
    console.log('PASS',quality);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
