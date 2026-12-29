// Isolated Chrome storage, localhost only. Combat outcomes are injected, transitions and saves are real.
'use strict';
const {chromium}=require('playwright-core'), assert=require('node:assert/strict'), fs=require('node:fs');
const url='http://127.0.0.1:'+Number(process.argv[2]||18391)+'/';
const out=process.argv[3]||'scratch/expedition-check';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const ctx=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 await ctx.route('**/*',r=>r.request().url().startsWith(url) && !r.request().url().includes('/api/') ? r.continue() : r.abort());
 const p=await ctx.newPage(), errors=[];
 p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
 p.setDefaultTimeout(8000);
 const shot=async name=>{await p.waitForTimeout(350);await p.screenshot({path:out+'/'+name+'.png'})};
 const boot=async resume=>{
   await p.goto(url);
   await p.waitForFunction(()=>window.MT?.app?.meta);
   await p.waitForSelector('#boot-preloader',{state:'hidden'});
   await p.evaluate(resume=>{
     window.a=MT.app; window.D=MT.V14_DATA;
     a.transition.play=(_,go)=>go();
     a.playDnfAwakeningCutIn=async()=>{};
     if(resume) a.resumeSavedRun();
   },resume);
 };
 const pick=async id=>p.locator('#expedition-choice button[data-expedition-id="'+id+'"]').tap();
 const win=()=>p.evaluate(()=>{
   MT.tips?.clear();const b=a.battle;b.bossHp=0;
   a.finishBattle(true);
   const snapshot=JSON.stringify([a.run.gold,a.run.totalKills,a.run.wave,a.meta.data.shards]);
   a.finishBattle(true);
   if(snapshot!==JSON.stringify([a.run.gold,a.run.totalKills,a.run.wave,a.meta.data.shards]))throw Error('duplicate payout');
 });
 const shop=async()=>p.evaluate(async()=>{
   document.getElementById('po-next-btn').click();
   if(a.run.pendingHeroEvoStage)await document.querySelector('[data-evo-idx="0"]').onclick();
 });
 const next=()=>p.evaluate(()=>a.startNextWaveBattle());
 const starter=()=>p.evaluate(()=>a.run.journey.choices);
 try{
   await boot(false);
   await p.evaluate(()=>{a.meta.data.giftReceipts=['check-gift'];a.startNewRun('hero_01')});
   const ids=await starter();
   assert.equal(new Set(ids).size,3);
   assert.equal(await p.evaluate(()=>new Set(a.run.journey.choices.map(id=>D.ALL_HERO_MAP[id]).filter(t=>t.tier==='B').map(t=>t.theme)).size),3);
   await shot('starter');
   await boot(true);assert.deepEqual(await starter(),ids);
   await pick(ids[1]);
   const deck=()=>p.evaluate(()=>a.run.roster.map(h=>h.id));
   const cards=await deck();
   assert.equal(cards.length,8);assert.ok(cards.includes(ids[1]));
   assert.equal(cards.filter(id=>id==='st_blade').length,1);
   await boot(true);assert.deepEqual(await deck(),cards);
   assert.equal(await p.locator('#expedition-choice').count(),0);
   await win();await shop();await next();
   assert.equal(await p.evaluate(()=>a.battle.stage),'boss');
   await win();await shop();
   assert.equal(await p.locator('#btn-shop-skip').isVisible(),false);
   await next();await shot('route');
   const route=()=>p.locator('#expedition-choice').innerText();
   const txt=await route();await boot(true);assert.equal(await route(),txt);
   await pick('post');await boot(true);
   assert.equal(await p.evaluate(()=>a.run.encounterSeq.routeChoices[1]),'post');
   console.log('starter, shop, route, reload, duplicate payout OK');
   for(let n=3;n<=16;n++){
     await win();
     if(n===16)break;
     await shop();await next();
     if(n%2===0)await pick('post');
   }
   assert.deepEqual(await p.evaluate(()=>[a.run.totalKills,a.run.chaptersCleared,a.meta.data.activeRun,a.meta.data.giftReceipts]),[16,8,null,['check-gift']]);
   console.log('16 battles, 15 shops, 2 evolutions, final payout OK');
   await boot(false);
   await p.evaluate(()=>a.startNewRun('hero_01'));
   await pick((await starter())[0]);
   const packInfo=()=>p.evaluate(()=>{const x=a.activePackState;return [x.packId,x.cost,(x.instances||x.picks).map(c=>c.id)]});
   for(let e=0;e<12;e++){
     const w=e<3?2:e===3?3:e<8?4:7;
     await p.evaluate(([e,w])=>{
       const r=a.run,q=r.encounterSeq;
       Object.assign(r,{wave:w,chapter:w,gold:60,stage:'outpost',lastClearedStage:'boss',phase:'shop',savedShop:null,savedPack:null});
       q.elites[w-1]=e;q.routeChoices[w-1]=null;
       delete r.journey.rewards[w];delete r.journey.receipts[w];
       a.openShop();MT.tips?.clear();a.startNextWaveBattle();
     },[e,w]);
     assert.equal(await p.locator('.exp-bonus-label').count(),w<=4?1:0);
     if(e===2)await shot('elite-route');
     await pick('elite');
     assert.equal(await p.evaluate(()=>a.battle.bossCfg.elite),e);
     if(e===11){await boot(true);assert.equal(await p.evaluate(()=>a.battle.bossCfg.elite),11)}
     await win();
     assert.equal(await p.evaluate(()=>a.meta.data.activeRun.journey.receipts[a.run.wave].elite),e);
     const ids=await p.evaluate(()=>a.meta.data.activeRun.journey.receipts[a.run.wave].bonusIds);
     const before=await deck(),gold=await p.evaluate(()=>a.run.gold);
     if(e===0){await p.waitForTimeout(1450);await shot('elite-win')}
     if(e===2) await boot(true);else await shop();
     if(w<=4){
       assert.equal(new Set(ids).size,3);
       assert.deepEqual(await p.evaluate(ids=>ids.map(id=>D.ALL_HERO_MAP[id].tier),ids),['B','B','A']);
       const shown=()=>p.locator('.exp-bonus .exp-card').evaluateAll(cs=>cs.map(c=>c.dataset.expeditionId));
       assert.deepEqual(await shown(),ids);
       await next();assert.equal(await p.evaluate(()=>a.run.phase),'shop');
       if(e===0||e===3||e===5){
         await boot(true);assert.deepEqual(await shown(),ids);
         if(e===3)await shot('elite-recruit');
       }
       const skip=e%2===1;
       await pick(skip?'skip':ids[2]);
       assert.deepEqual(await deck(),skip?before:before.concat(ids[2]));
       assert.equal(await p.evaluate(()=>a.run.gold),gold);
       assert.equal(await p.evaluate(()=>a.meta.data.activeRun.journey.receipts[a.run.wave].bonusIds),undefined);
       assert.equal(await p.locator('.exp-bonus').count(),0);
       if(e===0||e===7){
         await boot(true);
         assert.deepEqual(await deck(),skip?before:before.concat(ids[2]));
         assert.equal(await p.locator('.exp-bonus').count(),0);
       }
     }else{
       assert.equal(ids,undefined);
       assert.equal(await p.locator('.exp-bonus').count(),0);
     }
     if(e===11){await shot('choose');await p.locator('#expedition-loot section div button').first().tap()}
     if([1,3,4,5,9,11].includes(e)){
       const info=await packInfo();
       assert.equal(info[1],0);
       assert.equal(info[2].length,({1:3,3:4,4:3,5:6,9:4,11:6})[e]);
       if(e===1 || e===11){await boot(true);assert.deepEqual(await packInfo(),info)}
       await p.evaluate(()=>a.packReveal.opts.onAbandon());
       assert.equal(await p.evaluate(()=>a.meta.data.activeRun.savedPack),null);
     }else if([2,7,8].includes(e)){
       if(e===2)await shot('shop');
       await p.locator('#btn-shop-skip').tap();
       if(e===2)await shot('voucher');
       const levels=await p.evaluate(()=>({...a.run.slotLevels}));
       await p.locator('#expedition-loot section div button').first().tap();
       const key=e===7?'hand':'slot1';
       assert.equal(await p.evaluate(key=>a.run.slotLevels[key],key),levels[key]+1);
       if(e===7){await boot(true);assert.equal(await p.evaluate(()=>a.run.slotLevels.hand),levels.hand+1)}
     }else if(e===6){
       const rolls=await p.evaluate(()=>a.shop.freeRerollLeft);
       assert(rolls>=2);
       await p.evaluate(()=>a.rerollShop());
       await boot(true);assert.equal(await p.evaluate(()=>a.shop.freeRerollLeft),rolls-1);
     }else if(e===10){
       const delta=await p.evaluate(()=>{
         const i=a.shop.goodsOffers.findIndex(o=>o.kind==='relic');
         const o=a.shop.goodsOffers[i], price=a._originalGoodsCost(o), g=a.run.gold;
         a.buyGoodsOffer(i);return [price,g-a.run.gold];
       });
       assert.equal(delta[1],Math.max(0,delta[0]-6));
     }
     assert.equal(await p.evaluate(()=>a.meta.data.activeRun.journey.receipts[a.run.wave].used),true);
     await next();assert.equal(await p.evaluate(()=>a.battle.stage),'boss');
     console.log('elite',e,'OK');
   }
   // Pre-update run fixture, including pending tag, rolled stock and opened pack.
   const legacy=await p.evaluate(()=>{
     const r=a.run;delete r.journey;
     Object.assign(r,{wave:5,chapter:5,stage:'outpost',phase:'shop',lastClearedStage:'boss',savedShop:null,savedPack:null,
       encounterSeq:D.rollEncounterSeq(8,Math.random,{themes:r.activeThemes}),nextSkipTagId:'tag_cash',gold:50});
     a.openShop();a.openPack(0);return JSON.parse(JSON.stringify(a.meta.data.activeRun));
   });
   const last=await packInfo();
   await boot(true);
   assert.deepEqual(await packInfo(),last);
   assert.deepEqual(await p.evaluate(()=>a.run.encounterSeq),legacy.encounterSeq);
   assert.deepEqual(await p.evaluate(()=>a.run.savedShop),legacy.savedShop);
   assert.equal(await p.evaluate(()=>a.run.gold),legacy.gold);
   await p.evaluate(()=>a.packReveal.opts.onAbandon());
   assert.equal(await p.locator('#btn-shop-skip').isVisible(),true);
   assert.equal(await p.evaluate(()=>a.run.nextSkipTagId),'tag_cash');
   assert.deepEqual(await p.evaluate(()=>a.meta.data.giftReceipts),['check-gift']);
   console.log('legacy save, gold, stock, opened pack, skip tag, gift OK');
   await boot(false);
   await p.evaluate(()=>a.startNewRun('hero_10',true));
   await pick((await starter())[0]);
   const contract=()=>p.evaluate(()=>a.run.pendingHeroEvoPack.options.map(e=>e.id));
   const opts=await contract();await boot(true);assert.deepEqual(await contract(),opts);
   await p.evaluate(async()=>document.querySelector('[data-evo-idx="0"]').onclick());
   assert.equal(await p.evaluate(()=>a.battle.wave),1);
   assert.equal((await deck()).filter(id=>id==='st_blade').length,1);
   await p.evaluate(()=>{
     const r=a.run;
     r.wave=r.chapter=4;r.stage='boss';r.phase='shop';r.lastClearedStage='outpost';
     r.journey.receipts[4]={key:7,elite:7,used:false,mods:[{slot:'hand',mod:'sm_atk'}]};
     a.openShop();a.startNextWaveBattle();
   });
   await boot(true);
   assert.equal(await p.evaluate(()=>a.run.journey.receipts[4].expired),true);
   assert.equal(await p.evaluate(()=>MT.Expedition.discount(a.run,{kind:'slot',slotId:'hand'})),0);
   console.log('contract start, pending contract reload, voucher expiry OK');
   assert.deepEqual(errors,[]);
 }catch(e){await shot('failure');throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
