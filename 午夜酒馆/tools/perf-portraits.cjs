// RC3: keep the active battle intact across gallery pressure and re-decoding.
'use strict';
const assert = require('node:assert/strict');
module.exports = async function portraits(p) {
 const rows=[];
 const c=await p.context().newCDPSession(p);
 await p.evaluate(()=>{
   window.a=MT.app;window.lib=a.sprites;window.kit=lib.initKit();
   Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true});a.transition.play=(_,fn)=>fn();a.playDnfAwakeningCutIn=async()=>{};
   MT.tips?.clear?.();a.startNewRun('hero_01');document.querySelector('[data-expedition-id]').click();
   window.uid=a.run.runId;
   window.sheet=(id,anim)=>new Promise((res,rej)=>{const timeout=setTimeout(()=>rej(Error('image failed '+id)),4000);const done=r=>{clearTimeout(timeout);if(r?.img?.naturalWidth)res(r);else rej(Error('empty '+id+':'+anim))};const dc=lib.getDuelystClip(id,anim,done);if(dc)done(dc)});
   window.galleryReady=()=>!!document.querySelector('#frost-gallery canvas[data-frost-ready]')&&document.querySelector('#frost-gallery [data-play]')?.textContent.includes('开始演武');
   window.handReady=()=>{const cards=[...document.querySelectorAll('#bt-cards-row canvas[data-frost-id]')];return cards.length>0&&cards.every(cv=>cv.dataset.frostReady)};
 });
 await p.waitForFunction(()=>!a.busy&&handReady());
 await p.evaluate(async()=>{
   window.boss=a.battle.bossCfg.unitId;
   await sheet(boss,'idle');await sheet(boss,'attack');
   window.list=[...new Set(MT.V14_DATA.SHOP_HEROES.map(h=>h.unitId))].filter(id=>id&&id!==boss&&kit.unit(id,'attack')&&kit.unit(id,'idle')).sort().slice(0,60);
 });
 const sample=async phase=>{
   await c.send('HeapProfiler.collectGarbage');
   const rec=await p.evaluate(phase=>{
     const map=lib.duelystImages;
     return {phase,keys:map.size,rgbaMiB:+([...new Set(map.values())].reduce((s,i)=>s+i.naturalWidth*i.naturalHeight,0)/262144).toFixed(2),
       bossReady:map.has(boss+':idle')&&map.has(boss+':attack'),handReady:handReady(),roster:list.length,
       sameRun:uid===a.run.runId&&uid===a.meta.data.activeRun.runId,warning:!!a.meta._checkpointPending};
   },phase); rows.push(rec);
   if(phase==='120-sheets') assert(rec.keys<120 && rec.rgbaMiB>0, 'character cache not trimmed');
   assert(rec.handReady&&rec.sameRun&&rec.bossReady&&!rec.warning&&rec.roster===60);
 };
 await sample('battle');
 await p.tap('#btn-bt-hands');await p.waitForSelector('[data-frost-entry]');
 await p.locator('[data-frost-entry]').first().click();await p.waitForFunction(()=>galleryReady());
 for(let i=0;i<16;i++){
   await p.evaluate(()=>document.querySelector('#frost-gallery [data-next]').click());
   await p.waitForFunction(()=>galleryReady());
 }
 await p.tap('#frost-gallery [data-play]');
 await p.waitForFunction(()=>document.querySelector('#frost-gallery [data-log]')?.textContent.includes('合计'),null,{timeout:16000});
 await p.keyboard.press('Escape');await p.tap('#rm-close-btn');
 await p.waitForFunction(()=>!MT.FrostGallery.isOpen()&&handReady());
 await sample('gallery-return');
 for(let j=0;j<60;j+=6)await p.evaluate(async j=>{
   await Promise.all(list.slice(j,j+6).flatMap(id=>['idle','attack'].map(k=>sheet(id,k))));
 },j);
 await sample('120-sheets');
 await p.evaluate(async()=>{
   const first=await sheet(list[0],'attack');
   if(!first.img?.naturalWidth)throw Error('missing reloaded attack');
   a.syncBattleUI();
 });await p.waitForFunction(()=>handReady());
 await sample('return');
 await p.evaluate(()=>a.deployCardToSlot(a.battle.hand[0].uid,0));
 await p.waitForFunction(()=>a.battle.slots[0]&&!a.busy);
 await p.tap('#btn-bt-strike');await p.waitForFunction(()=>a.battle.round>=2&&!a.busy,null,{timeout:20000});
 await p.waitForFunction(()=>handReady());await sample('round2');
 return rows;
};
