// Local-only control-flow test. Victory is injected; never use this as a balance sample.
// Serve the checkout with an HTTP server and pass its loopback port as argument.
'use strict';
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const url='http://127.0.0.1:'+Number(process.argv[2]||18764)+'/';
const out=process.argv[3];
if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 try{
 for(const [hero,mode] of [['hero_01','adventure'],['hero_08','battle'],['hero_04','adventure']]){
 const p=await browser.newPage({viewport:process.env.LARGE?{width:1280,height:720}:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'});
 const errors=[];
 await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 p.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
 p.on('response',r=>{if(r.status()===404&&r.url().includes('journey'))errors.push(r.url())});
 const load=async resume=>{
   await p.goto(url);await p.waitForFunction(()=>window.MT?.app?.meta&&document.querySelector('#boot-preloader.hidden'));
   await p.evaluate(({hero,resume})=>{
    const a=MT.app;
    a.transition.play=(_,cb)=>cb();a.playDnfAwakeningCutIn=async()=>{};
    a.meta.data.tipsOff=true;a.meta.data.tutorialDone=true;
    if(resume){a.resumeSavedRun();return}
    a._exploreNext=true;a.startNewRun(hero,hero!=='hero_01');
    document.querySelector('#expedition-choice [data-expedition-id]').click();
   },{hero,resume});
 };
 await load(false);
 const screens={},seen=new Set();let done=false;
 for(let step=0;step<160;step++){
   const state=await p.evaluate(()=>{
    const a=MT.app,r=a.run,m=r.explore;
    if(m.version!==4||a.meta.saveWarning||!MT.V14_META.validMeta(a.meta.data))throw Error('bad save '+[m.version,r.wave,r.phase,a.meta.saveWarning]);
    const sel=q=>document.querySelector(q);
    const screen=sel('#journey-story')?'story':sel('#journey-camp')?'camp':sel('#explore-event')?'reform':
     sel('#journey-tavern')?m.loot?'loot':'shop':sel('#explore-map')?'map':sel('#hero-evo-modal:not(.hidden)')?'evo':
     sel('#payout-modal:not(.hidden)')?'result':r.kings?'kings':r.phase==='battle'?'battle':'stuck';
    return {screen,w:r.wave,node:MT.JourneyRun.here(r).kind,i:m.trail.length,hp:r.squadHp,gold:r.gold,roster:r.roster.length,
      trained:r.roster.filter(h=>h.journeyTrained).length,kills:r.totalKills,stock:JSON.stringify([m.loot,m.tavern,m.stories?.seen]),error:screen==='stuck'?document.body.innerText.slice(-230):''};
   });
   const {screen,w}=state;
   screens[screen]=(screens[screen]||0)+1;
   if(screen==='stuck')throw Error(JSON.stringify(state));
   if(screen==='kings'){assert.equal(state.i,33);assert.equal(state.trained,2);done=true;break}
   if(screen==='camp'){
     const overflow=await p.locator('.jc-stats').evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.textContent));
     assert.deepEqual(overflow,[]);
   }
   if(hero==='hero_01'&&screen==='result'&&state.i===33){
     assert.match(await p.locator('#po-rows').innerText(),/末班渡船/);
     if(out){await p.waitForTimeout(2200);await p.screenshot({path:path.join(out,'clear.png')})}
   }
   if(hero==='hero_01'&&screen==='map'&&state.i===1&&!seen.has('ferry')){
     // Pick a seed with the ferry encounter. Its actual options and future
     // callback must survive the map, story and camp restoration checks.
     seen.add('ferry');
     await p.evaluate(()=>{
       const a=MT.app,r=a.run,m=r.explore,n=m.steps[1].nodes.find(n=>n.kind==='story');
       for(let seed=0;seed<1000;seed++){
         const copy=structuredClone(r);
         copy.explore.seed=seed;copy.explore.trail.push(n.id);
         if(MT.JourneyStories.pick(copy,n)==='story44'){
           m.seed=seed;a.meta.saveActiveRun(r);MT.ExploreMap.close();a.openShop();return;
         }
       }
       throw Error('no ferry');
     });
   }
   if(hero==='hero_01'&&screen==='map'&&state.i===2&&!seen.has('journal')){
     seen.add('journal');
     await p.locator('.xm-journal').tap();
     const note=await p.locator('#player-confirm-desc').innerText();
     assert.match(note,/末班渡船/);assert.match(note,/带鼓手过河/);assert.match(note,/第 4 章/);
     if(out){await p.waitForTimeout(2700);await p.screenshot({path:path.join(out,'journal.png')})}
     await p.locator('#player-confirm-cancel').tap();
   }
   if(out&&hero==='hero_01'&&['shop','camp','loot','story','map'].includes(screen)&&!seen.has('img'+screen)){
     seen.add('img'+screen);
     if(screen==='camp')await p.locator('.jc-member:enabled').first().click();
     if(screen==='map')await p.locator('.xm-node[data-state=available][data-kind=story]').tap();
     await p.waitForSelector('#toast-banner.show',{state:'hidden'});
     await p.waitForTimeout(320);await p.screenshot({path:path.join(out,screen+'.png')});
   }
   if(hero==='hero_01'&&['camp','shop','loot','story','map','reform'].includes(screen)&&!seen.has(screen)){
     seen.add(screen);await load(true);
     const after=await p.evaluate(()=>{const m=MT.app.run.explore;return JSON.stringify([m.loot,m.tavern,m.stories?.seen])});
     assert.equal(after,state.stock,'restored offers '+screen);
     continue;
   }
   await p.evaluate(async({screen,mode,w})=>{
    const a=MT.app,r=a.run,m=r.explore;
    const $=s=>document.querySelector(s),click=el=>{if(typeof el==='string')el=$(el);if(!el||el.disabled)throw Error('unavailable '+screen+' '+document.body.innerText.slice(-260));el.click()};
    switch(screen){
      case 'battle':{
        const b=a.battle,n=MT.JourneyRun.here(r);
        if(b.bossCfg.journeyKind!==n.kind)throw Error('wrong battle');
        if(b.wave===1&&n.kind==='post')b.squadHp=67;
        if($('#journey-supply:enabled')&&!a.busy)click('#journey-supply');
        const before=b.squadHp; b.bossHp=0;a.finishBattle(true);
        if(r.squadHp!==before)throw Error('healed on win');
        if(!b.isOutpost&&b.wave!==8&&r.roster.some(h=>h.kind==='starter'&&h.baseLv!==(r.wave<4?1:r.wave<7?3:5)+(h.journeyTrained?3:0)))throw Error('bad level');
        break;
      }
      case 'result':click($('#btn-endless-enter')||$('#po-next-btn'));break;
      case 'evo':click('#hero-evo-modal [data-evo-idx]');break;
      case 'loot':{
        const k=['relics','units','runes'].find(k=>m.loot[k]?.length);
        if(k==='runes'||k==='units'&&r.roster.length>=11||k==='relics'&&r.relics.length>=r.maxRelicSlots){
          const name={units:'招募',relics:'秘宝',runes:'铭文'}[k];
          click([...document.querySelectorAll('#journey-tavern footer button')].find(x=>x.textContent==='跳过'+name));break;
        }
        click('.jt-card.jt-'+k);click('footer .jt-yes');break;
      }
      case 'camp':click(w===5?'.jc-heal':'.jc-member:enabled');click('.jc-confirm');break;
      case 'map':{
        const nodes=[...document.querySelectorAll('.xm-node[data-state=available]')];
        const rank=mode==='adventure'?['story','elite','patrol','raid']:['elite','raid','patrol','story'];
        nodes.sort((x,y)=>rank.indexOf(x.dataset.kind)-rank.indexOf(y.dataset.kind));
        click(nodes[0]);click('#explore-confirm');break;
      }
      case 'reform':click('.xe-back');break;
      case 'story':{
        const ferry=[...document.querySelectorAll('.jys-action')].find(el=>/带鼓手过河|沿街卖艺/.test(el.textContent));
        if(ferry){click(ferry);click('.jys-ok')}
        else click('.jys-back');
        break;
      }
      case 'shop':
        if(r.gold>=3&&!m.tavern.supply.sold&&!m.supply){click('.jt-supply');click('footer .jt-yes')}
        else click([...document.querySelectorAll('#journey-tavern footer button')].find(x=>x.textContent.includes('离开酒馆')));break;
    }
   },{screen,mode,w});
 }
 assert.ok(done);assert.equal(screens.camp>=3,true);assert.equal(screens.reform>=2,true);
 if(hero==='hero_01'){
   const history=await p.evaluate(()=>MT.app.run.explore.stories.history.filter(h=>h.id==='story44'));
   assert.equal(history.length,2);assert.equal(history[1].follow,'song');assert.equal(history[1].wave,4);
   assert.match(history[1].text,/沿街卖艺/);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS',hero,mode,screens);await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
