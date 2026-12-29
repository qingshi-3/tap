'use strict';
// Chrome, offline saves, controllable clock and deterministic TapTap video callbacks.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright-core');
const game=require('node:url').pathToFileURL(path.resolve(process.argv[2] || '.','index.html')).href;
const out=process.argv[3];
if(out)fs.mkdirSync(out,{recursive:true});
const modal='#exp-sign[open]',button='#exp-makeup',errors=[];
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 async function boot(day,width=844,height=390,eligible=true){
  const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,timezoneId:'America/New_York'});
  p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
  await p.addInitScript(d=>{
   const Real=Date;
   window.testTime=Date.parse('2027-01-01T00:00:00+08:00')+86400000*(d-1)+30000;
   window.Date=class extends Real{constructor(...a){super(...(a.length?a:[testTime]))}static now(){return testTime}};
   const video=window.video={shows:0};
   window.tap={createRewardedVideoAd:()=>({
    onLoad(){},onError(f){video.error=f},onClose(f){video.reply=f},
    load:async()=>{},show:async()=>{video.shows++}
   })};
  },day);
  await p.goto(game);
  await p.waitForSelector('#boot-preloader.hidden',{state:'attached'});
  if(width<height)await p.tap('#btn-pg-dismiss');
  await p.waitForSelector(modal);
  if(eligible)await veteran(p);
  return p;
 }
 async function veteran(p){
  await p.evaluate(()=>{
   const d=MT.app.meta.data;d.tutorialDone=true;d.playtimeSec=120;
   d.unlockedAchievements.push('ach_first_w1');MT.app.meta.save();
   document.dispatchEvent(new Event('visibilitychange'));
  });
 }
 async function shot(p,name){
  const bounds=await p.evaluate(()=>[...document.querySelectorAll('#exp-sign, #exp-sign button, #exp-sign .exp-action, #exp-sign .exp-feedback')].map(e=>[e.id||e.className,e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]));
  assert.ok(bounds.every(([,x,y])=>x<=1 && y<=1),name+JSON.stringify(bounds));
  if(out)await p.screenshot({path:path.join(out,name+'.png')});
 }
 const state=p=>p.evaluate(()=>{const d=MT.app.meta.data,s=MT.expeditionSign.state();return [s.claimed,s.remaining,s.tickets,d.orbs,d.totalAdsWatched,video.shows]});
 const reply=async(p,ok=true)=>{
  await p.evaluate(pass=>{const cb=video.reply;cb({isEnded:pass});cb({isEnded:true})},ok);
  await p.waitForFunction(()=>!MT.app.tap.adBusy);
 };
 const watch=async p=>{await p.tap(button);await reply(p)};
 const checkOffer=async (p,day,need,orbs,gaps)=>{
  assert.ok(await p.isHidden('#exp-claim'));
  assert.equal(await p.innerText(button),'▷ 看广告得 1 张券');
  assert.equal(await p.innerText('#exp-gaps'),'可补 '+gaps+' 天 · 每日补签不限次');
  assert.equal(await p.innerText('#exp-rule'),'还差 '+need+' 张券，凑齐就能拿到 '+orbs+' 颗宝珠。');
  assert.equal(await p.locator('.makeup-next span').innerText(),'补第 '+day+' 天');
 };
 const p=await boot(16);
 assert.ok(await p.isHidden(button));
 await p.tap('#exp-claim');assert.deepEqual(await state(p),[1,13,0,11,0,0]);
 await checkOffer(p,2,1,1,13);
 await shot(p,'01-最后一天首次参加');
 await p.tap(button);await p.evaluate(()=>document.querySelector('#exp-makeup').click());
 await p.keyboard.press('Escape');assert.ok(await p.isHidden(modal));
 await p.tap('#btn-expedition-sign');assert.ok(await p.isVisible(modal));assert.ok(await p.isDisabled(button));
 await reply(p,false);assert.deepEqual(await state(p),[1,13,0,11,0,1]);
 await p.tap(button);await p.evaluate(()=>video.error({errCode:2004}));
 assert.deepEqual(await state(p),[1,13,0,11,0,2]);
 for(let i=0;i<5;i++)await watch(p);
 assert.deepEqual(await state(p),[6,8,0,16,5,7]);
 await checkOffer(p,7,2,3,8);
 await shot(p,'02-补签三宝珠');
 await watch(p);assert.deepEqual(await state(p),[6,8,1,16,6,8]);
 await checkOffer(p,7,1,3,8);
 await shot(p,'03-已得一张券');
 await p.reload();await p.waitForSelector('#boot-preloader.hidden',{state:'attached'});await p.tap('#btn-expedition-sign');
 assert.deepEqual(await state(p),[6,8,1,16,6,0]);
 await checkOffer(p,7,1,3,8);
 await watch(p);assert.deepEqual(await state(p),[7,7,0,19,7,1]);
 for(let i=0;i<6;i++)await watch(p);
 assert.deepEqual(await state(p),[13,1,0,25,13,7]);
 await watch(p);assert.deepEqual(await state(p),[13,1,1,25,14,8]);
 await checkOffer(p,14,1,5,1);
 await shot(p,'04-补签五宝珠');
 await watch(p);assert.deepEqual(await state(p),[14,0,0,30,15,9]);
 assert.ok(await p.isHidden(button));await shot(p,'05-领满二十宝珠');await p.close();
 const q=await boot(5,667,375,false);await q.tap('#exp-claim');assert.ok(await q.isDisabled(button));
 await q.evaluate(()=>{MT.app.meta.data.tutorialDone=true;MT.app.meta.data.playtimeSec=122;document.dispatchEvent(new Event('visibilitychange'))});
 assert.ok(await q.isDisabled(button));
 await q.tap('#exp-close');await q.waitForTimeout(1650);await q.tap('#btn-expedition-sign');
 await q.evaluate(()=>{MT.app.meta.data.unlockedAchievements.push('ach_first_w1');MT.app.meta.data.playtimeSec=58});
 await q.waitForTimeout(1600);assert.ok(await q.isDisabled(button));
 await q.evaluate(()=>{testTime+=3000});
 await q.waitForFunction(()=>!document.getElementById('exp-makeup').disabled);
 await q.evaluate(()=>{MT.app.tap.cloudFrozen=true;document.dispatchEvent(new Event('visibilitychange'))});
 assert.ok(await q.isHidden(button));assert.match(await q.innerText('#exp-info'),/云存档/);
 await q.evaluate(()=>{MT.app.tap.cloudFrozen=false;document.dispatchEvent(new Event('visibilitychange'))});
 await q.evaluate(()=>{const m=MT.app.meta,fn=m.commitReward;m.commitReward=function(...a){m.commitReward=fn;return false}});
 await watch(q);await q.waitForFunction(()=>document.querySelector('#exp-makeup').textContent==='重试保存');
 assert.deepEqual(await state(q),[1,4,0,11,0,1]);await q.tap(button);
 assert.deepEqual(await state(q),[2,3,0,12,1,1]);
 for(let i=0;i<3;i++)await watch(q);
 assert.deepEqual(await state(q),[5,0,0,15,4,4]);assert.ok(await q.isHidden(button));
 assert.equal(await q.locator('#exp-sign li.locked').count(),9);
 await shot(q,'06-第五天不能提前领');await q.close();
 const z=await boot(10,1280,720);
 await z.tap('#exp-claim');
 for(let i=0;i<6;i++)await watch(z);
 assert.deepEqual(await state(z),[6,4,1,16,6,6]);
 await z.evaluate(()=>{window.testTime+=86400000;document.dispatchEvent(new Event('visibilitychange'))});
 assert.ok(await z.isHidden(button));await z.tap('#exp-claim');
 assert.equal(await z.innerText(button),'用券补签');await shot(z,'07-跨日用券');
 await z.tap(button);assert.deepEqual(await state(z),[8,3,0,20,6,6]);
 await z.tap(button);await z.evaluate(()=>{window.testTime+=86400000});await reply(z);
 assert.deepEqual(await state(z),[8,3,0,20,6,7]);await z.close();
 const r=await boot(16,390,844);await r.tap('#exp-claim');await shot(r,'08-竖屏适配');
 await r.tap(button);await r.evaluate(()=>{window.testTime+=86400000;document.dispatchEvent(new Event('visibilitychange'))});await reply(r);
 assert.ok(await r.isHidden('#btn-expedition-sign'));assert.equal((await state(r))[3],11);
 await r.close();
 assert.deepEqual(errors,[]);
 console.log('PASS: final-day 13 makeups / 15 confirmed videos, day-5 cap, double callbacks, cancel, error, save retry, reload, carryover, date/expiry, first-session guard, layouts.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e,errors);process.exitCode=1});
