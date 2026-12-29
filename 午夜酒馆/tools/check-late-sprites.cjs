// node tools/check-late-sprites.cjs <unpacked dist>
// Real Chrome, isolated file:// game and storage, delayed sheets, no external requests.
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(require('node:path').resolve(process.argv[2],'index.html')).href;
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const reduced of [true,false]){
   const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,
     reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block'});
   p.setDefaultTimeout(8000);
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   let fail=true;
   await p.route('**/*',async r=>{
    const u=r.request().url();
    if(!u.startsWith('file:'))return r.abort();
    if(u.includes('/units/')&&u.endsWith('_idle.png')){
      if(fail){fail=false;return r.abort()}
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    return r.continue();
   });
   await p.goto(url);
   await p.waitForFunction(()=>window.MT?.app?.titleRain.warband.length===3);
   assert(!fail);
   await p.evaluate(()=>{
     const a=MT.app;
     a.titleRain.stop();
     window.testBoss=MT.V14_DATA.getStageEncounter(1,'boss');
     window.drawn=[];
     const draw=CanvasRenderingContext2D.prototype.drawImage;
     CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
       if(img.src?.includes('/units/') && (this.canvas===a.tavernShopStage.campScene ||
           this.canvas===a.transition.canvas))drawn.push(img.src);
       return draw.call(this,img,...args);
     };
   });
   if(reduced){
    await p.evaluate(()=>{
      const stage=MT.app.tavernShopStage;
      const ally=MT.V14_DATA.SHOP_HEROES.find(h=>!MT.sprites.duelystImages.has(h.unitId+':idle'));
      stage.setScene({bossUnitId:testBoss.unitId,mapId:MT.BATTLE_MAPS[0].id,roster:[ally]});
      stage.start();
    });
    await p.waitForFunction(()=>new Set(drawn).size===2 && !MT.app.tavernShopStage.rafId);
    const count=await p.evaluate(()=>drawn.length);
    await p.waitForTimeout(300);
    assert.equal(await p.evaluate(()=>drawn.length),count);
   }else{
    await p.evaluate(()=>MT.app.transition.warm('boss'));
    await p.waitForFunction(()=>MT.app.transition.next.ready);
    await p.evaluate(()=>MT.app.transition.play('boss',()=>{window.entered=true},testBoss));
    await p.waitForFunction(()=>window.entered && !MT.app.transition.active);
    assert(await p.evaluate(()=>drawn.length>0));
   }
   assert.deepEqual(errors,[]);
   console.log('PASS failed guest replacement,',reduced?'delayed static camp paints both units then sleeps':'late boss visible during transition');
   await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
