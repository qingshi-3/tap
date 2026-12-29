// node tools/check-visual-lifecycle.cjs <loopback port> [high|low]
// Keep browser RAF available even when simulating hidden WebViews.
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:'+Number(process.argv[2]||8091)+'/';
const quality=process.argv[3]==='low'?'low':'high';
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    await p.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
    p.setDefaultTimeout(8000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{
      window.host={};
      window.wx={onHide(fn){host.hide=fn},onShow(fn){host.show=fn}};
      window.stats={};
      for(const method of ['clearRect','fillRect','drawImage','putImageData']){
        const proto=CanvasRenderingContext2D.prototype,draw=proto[method];
        proto[method]=function(...args){
          const el=this.canvas;
          if(el.isConnected){
            const key=el.id||el.closest('#battle-view,#tavern-view,#roster-modal,#frost-gallery,#pr-root,#expedition-choice')?.id||'other';
            stats[key]=(stats[key]||0)+1;
          }
          return draw.apply(this,args);
        };
      }
      window.visible=show=>{
        for(const [key,value] of [['hidden',!show],['visibilityState',show?'visible':'hidden']]){
          Object.defineProperty(document,key,{configurable:true,value});
        }
        document.dispatchEvent(new Event('visibilitychange'));
      };
    });
    const tap=selector=>p.locator(selector).first().click();
    const sample=async()=>{
      await p.waitForTimeout(130);
      await p.evaluate(()=>window.stats={});
      await p.waitForTimeout(330);
      return p.evaluate(()=>stats);
    };
    const stopped=async()=>assert.deepEqual(await sample(),{});
    const live=async key=>{const s=await sample();assert(s[key]>0,JSON.stringify({key,s}))};
    const covered=async name=>{
      const s=await sample();
      for(const key of ['title-fx-canvas','battle-view','battle-canvas','battle-overlay-canvas','tavern-view','altar-bg-canvas'])assert(!s[key],name+' '+key);
    };
    await p.goto(base+'?perf='+quality);
    await p.waitForSelector('#btn-title-enter');
    await p.waitForSelector('#boot-preloader',{state:'hidden',timeout:20000});
    await p.evaluate(()=>{window.a=MT.app;Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true})});
    await live('title-fx-canvas');
    for(const [key,close] of [['daily','#btn-daily-close'],['gift','#gift-close'],['chest','#chest-close'],['ach','[data-back]:visible'],['board','[data-back]:visible']]){
      await tap('#btn-title-'+key);await covered(key);await tap(close);await live('title-fx-canvas');
    }
    console.log('PASS overlays and title wake');
    await p.evaluate(()=>a.startNewRun('hero_01',true));
    await tap('[data-expedition-id]');
    await p.waitForFunction(()=>a.battle&&!a.busy&&!MT.perf.transitioning);
    await live('battle-canvas');
    await p.evaluate(()=>{
      window.reward=0;window.cancel=0;window.done=0;
      window.runId=a.run.runId;
      a.tap.caps.canAds=true;a.tap.config={...a.tap.config,rewardedAdUnitId:'local'};
      a.tap.rewardedVideoAd={show:()=>Promise.resolve()};
      window.ad=()=>a.playRewardedAd({title:'test',placement:'speed'},()=>reward++,()=>true,()=>cancel++);
      ad();window.cb=a.tap._activeAdCallbacks;
    });
    await stopped();
    await p.evaluate(()=>{
      visible(false);host.hide();host.hide();
      dispatchEvent(new Event('pagehide'));document.dispatchEvent(new Event('freeze'));
      cb.onClose({isEnded:true});cb.onClose({isEnded:true});
      document.dispatchEvent(new Event('resume'));visible(true);
      a.battleStage.waitSec(.15).then(()=>done++);
      const id=MT.perf.requestVisualFrame(()=>done+=10);
      MT.perf.cancelVisualFrame(id);
    });
    await stopped();
    await p.evaluate(()=>dispatchEvent(new Event('pageshow')));
    await stopped();
    assert.deepEqual(await p.evaluate(()=>[reward,cancel,done]),[1,0,0]);
    await p.evaluate(()=>{host.show();host.show()});
    await live('battle-canvas');
    await p.waitForFunction(()=>done===1);
    await p.evaluate(()=>{ad();visible(false);visible(true)});
    await stopped();
    await p.evaluate(()=>a.tap._activeAdCallbacks.onClose({isEnded:false}));
    await live('battle-canvas');
    assert.deepEqual(await p.evaluate(()=>[reward,cancel,done,a.run.runId===runId]),[1,1,1,true]);
    console.log('PASS overlapping lifecycle, one reward, one cancel, waiter and cancellation');
    await tap('#btn-bt-hands');await covered('atlas');
    await tap('[data-frost-entry]');await covered('gallery');await live('frost-gallery');
    await p.evaluate(()=>host.hide());await stopped();
    await p.evaluate(()=>host.show());await live('frost-gallery');
    await p.keyboard.press('Escape');await covered('gallery closed');
    await tap('#rm-close-btn');await live('battle-canvas');
    await p.evaluate(()=>{a.battle.squadHp=0;a.finishBattle(false)});
    await covered('loss');await live('po-fx-canvas');
    await p.evaluate(()=>{for(let i=0;i<8;i++){visible(false);visible(true)}host.hide()});
    await stopped();
    await p.evaluate(()=>host.show());await covered('resumed loss');await live('po-fx-canvas');
    assert.deepEqual(errors,[]);
    console.log('PASS',quality,'gallery, settlement, rapid switches');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
