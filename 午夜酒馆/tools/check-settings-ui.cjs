// Run against a local static server, with a fresh profile for each viewport.
'use strict';
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const origin = 'http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/';
const out = process.env.UI_SHOTS;
if (out) fs.mkdirSync(out,{recursive:true});

async function run(browser, width, height, touch) {
  const p = await browser.newPage({ viewport:{width,height}, isMobile:touch, hasTouch:touch, serviceWorkers:'block' });
  const errors = [];
  let loads = 0;
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(8000);
  await p.route('**/*',r=>{
    const url = r.request().url();
    if (url.includes('combat-hits.wav')) ++loads;
    return url.startsWith(origin) && !url.includes('/api/') ? r.continue() : r.abort();
  });
  const press = sel=>p.locator(sel)[touch?'tap':'click']();
  const panel = '#deploy-settings';
  const close = ()=>press(panel+' [data-close]');
  const settings = ()=>press('#btn-title-settings');
  const boot = async()=>{
    await p.goto(origin);
    await p.waitForSelector('#boot-preloader',{state:'hidden',timeout:20000});
    await p.waitForFunction(()=>window.MT?.app?.meta?.data);
  };
  const shot = async name=>{
    if (out) await p.screenshot({path:out+'/'+width+'-'+name+'.png'});
  };
  const traceSounds = ()=>p.evaluate(()=>{
      window.heard=[];
      for(const key of ['playBattleHit','playDaggerThrow','playDaggerHit']){
        const fn=MT.audio[key];
        MT.audio[key]=function(...args){heard.push([this.impactMode,key]);return fn.apply(this,args)};
      }
    });
  const mode = name=>press('[data-impact="'+name+'"]');
  try {
    await boot();
    await p.evaluate(()=>{
      const a=MT.app;
      Object.assign(a.meta.data,{tutorialDone:true,tutorialRewarded:true,tipsOff:false});
      a.meta.save(true); a.updateTitleSavedSlot();
    });
    await shot('home');
    await settings();
    await shot('classic');
    await press('#ds-guide');
    await shot('guide');
    assert(await p.isVisible('#ds-instructions'));
    assert(!await p.isVisible('#ds-main'));
    await press('#ds-back');
    assert(await p.isVisible('#ds-main'));
    assert.equal(await p.locator('[data-impact="classic"]').getAttribute('aria-pressed'),'true');
    assert.equal(await p.locator('.title-top-utils [id="btn-title-credits"],.title-top-utils [id="btn-title-mute"]').count(),0);
    const layout=await p.locator(panel).evaluate(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
    assert.deepEqual(layout,[0,0]);
    assert.equal(loads,0);
    await traceSounds();
    for (const style of ['classic','heavy']) {
      await mode(style);
      await p.evaluate(()=>{heard.length=0});
      await press('#ds-listen');
      await p.waitForSelector('#ds-listen.playing',{state:'hidden'});
      const heard=await p.evaluate(()=>window.heard);
      assert.deepEqual(heard.map(x=>x[1]),['playBattleHit',...Array(3).fill(['playDaggerThrow','playDaggerHit']).flat(),'playBattleHit']);
      assert(heard.every(x=>x[0]===style));
    }
    assert.equal(loads,1);
    await p.waitForFunction(()=>!!MT.audio._impacts);
    await press('#ds-music');
    await press('#ds-tips');
    await press('[data-mode="card"]');
    await press('#btn-title-mute');
    assert(await p.isDisabled('#ds-listen'));
    await close();
    await boot();
    await traceSounds();
    await settings();
    assert.deepEqual(await p.evaluate(()=>[MT.audio.impactMode,MT.audio.muted,MT.audio.bgmMuted,MT.app.meta.data.tipsOff,MT.deploySettings.getMode()]),['heavy',true,true,true,'card']);
    await press('#btn-title-mute');
    await p.waitForFunction(()=>MT.audio._unlocked && MT.audio.ctx.state==='running');
    await press('#ds-music');
    await shot('heavy');
    await press('#btn-title-display');
    await press('#display-fit [data-mode=manual]');
    await press('#display-fit [data-apply]');
    await press('#display-fit [data-undo]');
    await p.waitForSelector(panel+'[open]');
    await press('#btn-title-display');
    await press('#display-fit [data-mode=fill]');
    await press('#display-fit [data-apply]');
    await press('#display-fit [data-save]');
    assert.match(await p.innerText('#btn-title-display'),/等比放大/);
    await press('#btn-title-credits');
    await p.waitForSelector('#rm-close-btn');
    await press('#rm-close-btn');
    await settings();
    await press('#ds-listen');
    await close();
    const stopped=await p.evaluate(()=>heard.length);
    await p.waitForTimeout(1100);
    assert.equal(await p.evaluate(()=>heard.length),stopped);
    await p.evaluate(()=>{MT.app.tap=null;MT.app.startNewRun('hero_03',true)});
    await p.locator('[data-expedition-id]').first().click();
    await p.waitForFunction(()=>MT.app.battle&&!MT.app.busy);
    await p.waitForSelector('#hero-sortie-veil',{state:'hidden'});
    await press('#btn-bt-deploy');
    assert(!await p.isVisible('#btn-title-credits'));
    assert(!await p.isVisible('#btn-title-tutorial'));
    assert.equal(await p.getAttribute('[data-impact="heavy"]','aria-pressed'),'true');
    await shot('battle');
    await press('#ds-listen');
    await press('#ds-guide');
    const paused=await p.evaluate(()=>heard.length);
    await p.waitForTimeout(1100);
    assert.equal(await p.evaluate(()=>heard.length),paused);
    await p.keyboard.press('Escape');
    assert(await p.isVisible('#ds-main'));
    assert(!await p.isVisible('#btn-title-credits'));
    assert(!await p.isVisible('#btn-title-tutorial'));
    assert.equal(await p.getAttribute('[data-mode="card"]','aria-pressed'),'true');
    assert.equal(await p.getAttribute('[data-impact="heavy"]','aria-pressed'),'true');
    await mode('classic');
    await p.keyboard.press('Escape');
    await p.waitForSelector(panel,{state:'hidden'});
    await boot();
    assert.equal(await p.evaluate(()=>MT.audio.impactMode),'classic');
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,touch?'touch':'mouse','settings, sound, reload, viewport, credits, battle, escape');
  } catch(err) { await shot('error'); throw err; }
  finally { await p.close(); }
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for(const args of [[1280,720,false],[844,390,true],[667,320,true]]) await run(browser,...args);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
