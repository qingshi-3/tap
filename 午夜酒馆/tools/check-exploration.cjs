// Chrome touch test. Script victories for navigation, keeping real shops, map,
// settlements, evolutions, storage and reloads. Never contact a live backend.
'use strict';
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const legacy=process.argv.includes('--legacy');
const url='http://127.0.0.1:'+Number(process.argv[2]||18467)+'/';
const out=process.argv[3]||'scratch/explore/flow';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const ctx=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const p=await ctx.newPage(),errors=[],logs=[];
 p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
 p.setDefaultTimeout(5500);
 const shot=async name=>{await p.waitForTimeout(320);await p.screenshot({path:out+'/'+name+'.png'})};
 const tap=selector=>p.locator(selector).first().tap();
 const boot=async resume=>{
   await p.goto(url);
   await p.waitForFunction(()=>window.MT?.app?.meta);
   await p.waitForSelector('#boot-preloader',{state:'hidden'});
   await p.evaluate(resume=>{
     window.a=MT.app; window.D=MT.V14_DATA;
     a.transition.play=(_,go)=>go();
     a.playDnfAwakeningCutIn=async()=>{};
     a.meta.data.tipsOff=true;
     MT.V14_ANALYTICS={track:(event,props)=>window.record({event,...props})};
     if(resume)a.resumeSavedRun();
   },resume);
 };
 const win=()=>p.evaluate(()=>{
   MT.tips?.clear();const b=a.battle;b.bossHp=0;
   a.finishBattle(true);
   const saved=JSON.stringify(a.meta.data.activeRun);
   a.finishBattle(true);
   if(saved!==JSON.stringify(a.meta.data.activeRun))throw Error('duplicate payout');
 });
 const shop=async()=>p.evaluate(async()=>{
   document.getElementById('po-next-btn').click();
   if(a.run.pendingHeroEvoStage)await document.querySelector('[data-evo-idx="0"]').onclick();
 });
 const next=()=>p.evaluate(()=>a.startNextWaveBattle());
 const status=()=>p.evaluate(()=>[a.run.wave,a.run.stage,a.run.phase]);
 try{
   await p.exposeFunction('record',e=>logs.push(e));
   await boot(false);
   await tap('#btn-title-news');await shot('news');await tap('#player-confirm-cancel');
   await p.evaluate(()=>a.openPrepHall());
   await shot('mode');
   await tap('#mode-explore');await shot('help');await tap('#player-confirm-ok');
   await tap('#btn-prep-start');
   await tap('#expedition-choice button[data-expedition-id]');
   assert.equal(await p.evaluate(()=>a.run.explore.version),2);
   await p.evaluate(legacy=>{
     const r=a.run;
     if(!legacy){MT.Exploration.init(r,71);a.meta.saveActiveRun(r);return}
     // Find a valid path through every story/camp, including both removals.
     for(let seed=0;seed<20000;seed++){
       MT.Exploration.init(r,seed,1);
       const cols=r.explore.columns;
       if(cols.slice(1,-1).every((c,i)=>c.at(-1).next.includes((i+3)+'s'))){
         a.meta.saveActiveRun(r);return;
       }
     }throw Error('no path');
   },legacy);
   for(let w=1;w<=8;w++){
     if(w>1){
       const boss=await p.evaluate(()=>D.getStageEncounter(a.run.wave,'boss',a.run.encounterSeq));
       const panel=await p.locator('#boss-bounty-panel').innerText();
       assert.ok(panel.includes('本章首领') && panel.includes(boss.name));
       assert.equal(await p.evaluate(()=>a.tavernShopStage.campBoss.unitId),boss.unitId);
       if(w===2){
         await shot('planning');
         await tap('#boss-bounty-panel');
         assert.ok((await p.locator('#shop-detail-popover').innerText()).includes(boss.name));
         await tap('#boss-bounty-panel');
       }
       if(!legacy){
         const [lead,id,kind]=await p.evaluate(w=>{
           const m=a.run.explore;
           const support=m.supports[w-1].find(n=>n.next.includes(w+'s'));
           const lead=m.approaches[w-1].find(n=>n.next.includes(support.id));
           return [lead.id,support.id,support.kind];
         },w);
         const pick=async id=>{await tap('[data-node-id="'+id+'"]');await tap('#explore-confirm')};
         await next();
         if(w===2){
           await shot('route');
           await tap('[data-act="3"]');await shot('future');
           await tap('.xj-home');
           const before=await p.locator('.xj-viewport').evaluate(el=>el.scrollLeft);
           await p.mouse.move(580,185);await p.mouse.down();await p.mouse.move(340,185,{steps:10});await p.mouse.up();
           assert.ok(await p.locator('.xj-viewport').evaluate(el=>el.scrollLeft)>before);
           await tap('.xj-home');
           await p.evaluate(()=>{
             const m=MT.Exploration.view(a.run),root=document.querySelector('#explore-map');
             for(const c of m.steps)for(const n of c.nodes){
               if(c.wave<2||c.wave===2&&n.kind==='boss')continue;
               if(n.enemy||n.foe||n.event)throw Error('map spoiler '+n.id);
               const el=root.querySelector('[data-node-id="'+n.id+'"]');
               el.click();
               if(n.kind==='story'&&!root.querySelector('.xm-copy').textContent.includes('未知奇遇'))throw Error('mystery');
               if(root.innerText.includes('undefined'))throw Error('bad label');
             }
           });
           await tap('.xj-home');await tap('#explore-help');await tap('#player-confirm-cancel');
           await tap('#explore-close');await next();
           await p.evaluate(()=>{a.commit=a.meta.commitReward;a.meta.commitReward=()=>false});
           await pick(lead);assert.deepEqual(await status(),[2,'outpost','shop']);
           await p.evaluate(()=>{a.meta.commitReward=a.commit});
         }
         await pick(lead);assert.deepEqual(await status(),[w,'approach','battle']);
         if(w===2)await boot(true);
         const gold=await p.evaluate(()=>a.battle.gold+a.battle.bossCfg.reward);
         await win();assert.equal(await p.evaluate(()=>a.run.gold),gold);
         await shop();assert.deepEqual(await status(),[w,'approach','shop']);
         if(w===2){
           await shot('support');await tap('#explore-close');await tap('#btn-title-resume');
           await boot(true);assert.deepEqual(await status(),[w,'approach','shop']);
         }
         await pick(id);assert.deepEqual(await status(),[w,'support','battle']);
         if(w===2)await boot(true);
         await win();await shop();
         if(w===2){await boot(true);await shot('draft')}
         const budget=await p.evaluate(()=>a.run.gold);
         if(w<5){
           await tap('.xe-option');
           if(kind==='relay')await tap('.xe-member:enabled');
           await tap('.xe-confirm');
         }else await tap('.xe-back');
         assert.equal(await p.evaluate(()=>a.run.gold),budget-(w<5?(kind==='relay'?3:2):0));
         if(w===2){await boot(true);await shot('branch')}
         assert.deepEqual(await status(),[w,'support','shop']);
         await pick(w+'s');
       }else{
       await next();await tap('[data-node-id="'+w+'s"]');
       if(w===3)assert.match(await p.locator('#explore-confirm').innerText(),/送别营/);
       if(w===2){
         await shot('route');
         await p.evaluate(()=>{
           const m=MT.Exploration.view(a.run),root=document.querySelector('#explore-map');
           for(const c of m.columns){
             const header=root.querySelector('[data-boss-wave="'+c.wave+'"]');
             if(c.wave>2 && (c.boss||!header.disabled||header.querySelector('.xm-boss-name')))throw Error('future boss');
             for(const node of c.nodes){
               if(c.wave<2)continue;
               const el=root.querySelector('[data-node-id="'+node.id+'"]');
               el.click();
               if(!el.textContent.trim()||root.innerText.includes('undefined'))throw Error('missing label '+node.id);
               if(node.enemy || node.key!=null || root.querySelector('.xm-art'))throw Error('enemy leaked');
               if(node.kind==='story'){
                 const info=root.querySelector('.xm-copy').textContent;
                 if(!info.includes('未知奇遇')||/刻印|消耗|治疗|招募|委托|援军|交易|最多/.test(info))throw Error(info);
               }
             }
           }
         });
         await tap('[data-node-id="2e"]');await shot('elite');
         await tap('#explore-help');await tap('#player-confirm-cancel');
         await tap('#explore-close');await next();await tap('[data-node-id="2s"]');
         await p.evaluate(()=>{a.commit=a.meta.commitReward;a.meta.commitReward=()=>false});
         await tap('#explore-confirm');
         assert.equal(await p.evaluate(()=>a.run.explore.chosen.length),1);
         await p.evaluate(()=>{a.meta.commitReward=a.commit});
       }
       await tap('#explore-confirm');
       }
     }
     if((await status())[1]==='outpost'){
       assert.deepEqual(await status(),[w,'outpost','battle']);
       await win();await shop();
     }
     assert.deepEqual(await status(),[w,'boss','shop']);
     if(w===1){
       await shot('shop');await tap('#btn-explore-map');await shot('overview');await tap('#explore-close');
       // Add two purchases to the fixture for the removal paths.
       await p.evaluate(()=>{
         a.run.roster.push(...['st_blade','st_blade'].map(id=>D.makeHeroInstance(id)));a._saveShopState();
       });
     }else{
       const event=await p.evaluate(()=>MT.Exploration.current(a.run).event);
       console.log('chapter',w,event);
       if(w===2||w===6){
         const state=await p.evaluate(()=>[a.run.gold,a.run.squadHp,a.run.explore]);
         await boot(true);assert.deepEqual(await p.evaluate(()=>[a.run.gold,a.run.squadHp,a.run.explore]),state);
         await shot('event'+w);
       }
       if(w===3||w===6){
         const [size,gold]=await p.evaluate(()=>[a.run.roster.length,a.run.gold]);
         await tap('.xe-option');await tap('.xe-member:enabled');await shot('remove'+w);await tap('.xe-confirm');
         assert.deepEqual(await p.evaluate(()=>[a.run.roster.length,a.run.gold]),[size-1,gold+(w===3?-2:2)]);
       }else if(['messenger','caravan'].includes(event)){
         await tap('.xe-option');
         if(w===2){
           await p.evaluate(()=>{a.commit=a.meta.commitReward;a.meta.commitReward=()=>false});
           await tap('.xe-confirm');
           assert.equal(await p.evaluate(()=>!!a.run.explore.resolved[2]),false);
           await p.evaluate(()=>{a.meta.commitReward=a.commit});
         }
         await tap('.xe-confirm');
       }else await tap('.xe-back');
       assert.equal(await p.locator('#explore-event').count(),0);
       if(w===3||w===7){
         const saved=await p.evaluate(()=>[a.run.gold,a.run.roster.map(h=>h.uid),a.run.explore]);
         await boot(true);
         assert.deepEqual(await p.evaluate(()=>[a.run.gold,a.run.roster.map(h=>h.uid),a.run.explore]),saved);
         assert.equal(await p.locator('#explore-event').count(),0);
       }
     }
     await next();
     assert.deepEqual(await status(),[w,'boss','battle']);
     await win();if(w<8)await shop();
   }
   assert.deepEqual(await p.evaluate(()=>[a.run.totalKills,a.run.chaptersCleared,a.meta.data.activeRun,Object.keys(a.run.explore.flags)]),[legacy?14:28,8,null,[]]);
   await shot('clear');await tap('#btn-endless-enter');
   const baseline=await p.evaluate(()=>[a.meta.data.shards,a.meta.data.endlessBest,a.meta.data.endlessChest,a.meta.data.endlessRecords]);
   const seen=new Set();
   for(let i=1;i<=10;i++){
     const [index,id]=await p.evaluate(()=>[a.run.kings.index,a.battle.bossCfg.id]);
     assert.equal(index,i-1);seen.add(id);
     if(i===1)await shot('kings');
     if(i===10){
       await p.evaluate(()=>{window.tenth=JSON.stringify(a.meta.data.activeRun)});
     }
     if(i===3){
       await boot(true);assert.equal(await p.evaluate(()=>a.battle.bossCfg.id),id);
     }
     await p.evaluate(()=>{a.battle.squadHp=35;a.run.roster[0].atk=999999;a.run.gold+=999;a.battle.gold+=999});
     await win();
     if(i===1||i===10)await shot('king'+i);
     if(i<10){
       assert.ok(await p.evaluate(()=>a.run.gold===a.run.kings.locked.gold&&a.run.roster[0].atk!==999999&&a.run.squadHp>35));
       if(i===2){
         await tap('#endless-pause');await shot('resume');
         await tap('#btn-title-resume');
       }else await tap('#endless-next');
     }
   }
   assert.equal(seen.size,10);
   assert.equal(await p.evaluate(()=>a.meta.data.activeRun),null);
   assert.deepEqual(await p.evaluate(()=>[a.meta.data.shards,a.meta.data.endlessBest,a.meta.data.endlessChest,a.meta.data.endlessRecords]),baseline);
   await tap('#endless-next');
   await p.evaluate(()=>a.openPrepHall());
   assert.equal(await p.locator('#mode-classic').getAttribute('aria-pressed'),'true');
   for(const [event,n] of Object.entries({shop_enter:15,shop_exit:15,event_pick:7,event_arrival:2,kings_result:10,chapter_result:legacy?14:28,run_end:1,route_pick:legacy?7:21,support_pick:legacy?0:7})){
     assert.equal(logs.filter(l=>l.event===event&&l.run_mode==='explore').length,n,event);
   }
   await p.evaluate(()=>{
     a.meta.saveActiveRun(JSON.parse(window.tenth));
     a.showTitleScreen();a.resumeSavedRun();a.battle.squadHp=0;a.finishBattle(false);
   });
   assert.equal(await p.evaluate(()=>a.meta.data.activeRun),null);
   assert.match(await p.locator('#endless-result').innerText(),/已击破 9/);
   await tap('#endless-next');
   await p.evaluate(()=>{a.startNewRun('hero_01')});
   assert.equal(await p.evaluate(()=>a.run.explore),undefined);
   await tap('#expedition-choice button[data-expedition-id]');
   await p.evaluate(()=>{a.showTitleScreen();a.openPrepHall()});
   await tap('#mode-explore');await tap('#player-confirm-ok');await tap('#btn-prep-start');
   assert.match(await p.locator('#player-confirm').innerText(),/经典/);
   await tap('#player-confirm-cancel');
   assert.equal(await p.evaluate(()=>a.meta.data.activeRun.explore),undefined);
   assert.deepEqual(errors,[]);
   console.log('PASS map, shop x15, camp x2, events x7, removal x2, deliveries x2, reload, failed writes, 10 different kings, no growth, telemetry and classic default');
 }catch(e){await shot('error');throw e}
 finally{fs.writeFileSync(out+'/events.json',JSON.stringify(logs));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
