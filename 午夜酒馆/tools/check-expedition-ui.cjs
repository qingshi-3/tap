'use strict';
// Offline interaction test, using disposable browser storage and an injected Beijing clock.
// node tools/check-expedition-ui.cjs path/to/unpacked/dist [screenshot-directory]
const {chromium}=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),url=require('node:url'),assert=require('node:assert/strict');
const game=url.pathToFileURL(path.resolve(process.argv[2]||'.','index.html')).href;
const out=process.argv[3];
if(out)fs.mkdirSync(out,{recursive:true});
const vault=path.join(require('node:os').homedir(),'Library','Application Support','Tower-expedition-2027-a');
const code=(day,i)=>fs.readFileSync(path.join(vault,'tap-day-'+day+'.csv'),'utf8').split(/\r?\n/)[i];
const errors=[];
(async()=>{
 const b=await chromium.launch({channel:'chrome'});
 try{
 const mobile=async(width,height,day)=>{
  const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,timezoneId:'America/New_York'});
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort());
  await p.addInitScript(d=>{
   window.signTestDate=Number(sessionStorage.getItem('testTime')) || Date.parse('2027-01-01T00:00:00+08:00')+(d-1)*86400000;
   const Native=Date;
   window.Date=class extends Native {
    constructor(...args){super(...(args.length?args:[window.signTestDate]))}
    static now(){return window.signTestDate}
   };
  },day);
  await p.goto(game);
  await p.waitForSelector('#boot-preloader.hidden',{state:'attached'});
  return p;
 };
 async function shot(p,tag){
  if(out)await p.screenshot({path:path.join(out,tag+'.png')});
 }
 const modal='#exp-sign[open]',entry='#btn-expedition-sign';
 const clock=async(p,d)=>p.evaluate(d=>{window.signTestDate=MT.expeditionConfig.start+(d-1)*86400000;sessionStorage.setItem('testTime',String(window.signTestDate));document.dispatchEvent(new Event('visibilitychange'))},d);
 const orbs=p=>p.evaluate(()=>MT.app.meta.data.orbs);
 const checkFit=async p=>{
  await p.waitForSelector(modal);
  const fit=await p.evaluate(()=>{
   const n=document.querySelector('#exp-sign');
   const total=n.querySelector('.exp-total');
   if(total.querySelector('b').textContent!=='30' || total.querySelector('p').textContent!=='游戏内 20 颗 + TapTap 10 颗')throw Error('Unexpected campaign total');
   return [n.scrollWidth-n.clientWidth,n.scrollHeight-n.clientHeight,...[...n.querySelectorAll('li,button,a,footer')].map(t=>t.scrollWidth-t.clientWidth)];
  });
  assert.ok(fit.every(n=>n<=1),JSON.stringify(fit));
 };
 const p=await mobile(844,390,0);
 assert.equal(await p.locator(entry).count(),0);
 await clock(p,1);await checkFit(p);
 assert.equal(await p.textContent('#exp-heading'),'新年签到');
 assert.equal(await p.textContent(entry+' span'),'新年签到');
 assert.equal(await p.getAttribute('#exp-close','aria-label'),'关闭新年签到');
 assert.match(await p.innerText('#exp-rule'),/漏两天也能领满.*补签.*看广告攒券/);
 assert.match(await p.innerText('#exp-gaps'),/补签不限次/);
 await shot(p,'01-首日补给');
 const initial=await orbs(p);
 assert.equal(await p.locator('#exp-visit').getAttribute('href'),'https://www.taptap.cn/events/game-sign/p1tj6lq8');
 await p.tap('#exp-claim');
 assert.equal(await orbs(p),initial+1);
 assert.ok(await p.isDisabled('#exp-claim'));
 assert.equal(await p.locator('#title-orbs').innerText(),String(initial+1));
 await p.tap('#exp-close');
 await shot(p,'02-独立入口');
 await p.reload();await p.waitForSelector('#boot-preloader.hidden',{state:'attached'});await p.waitForTimeout(1300);
 assert.equal(await p.locator(modal).count(),0);
 assert.equal(await orbs(p),initial+1);
 assert.equal(await p.locator(entry).count(),1);
 assert.equal(await p.evaluate(()=>MT.expeditionSign.state().today),true);
 await p.tap('#btn-title-daily');await p.tap('#btn-daily-free');
 assert.equal(await p.evaluate(()=>MT.app.meta.data.dailyCheckedIn),true);
 await p.tap('#btn-daily-close');
 const afterDaily=await orbs(p);
 async function redeem(day,i,ok){
  await p.tap('#btn-title-gift');
  await p.fill('#gift-code',code(day,i));
  await p.tap('#gift-submit');
  await p.waitForSelector('#gift-message[data-state="success"], #gift-message[data-state="error"]');
  assert.equal(await p.getAttribute('#gift-message','data-state'),ok?'success':'error',await p.innerText('#gift-message'));
  await p.tap('#gift-close');
 }
 await redeem(1,0,true);await redeem(1,1,false);await redeem(7,0,false);
 assert.equal(await orbs(p),afterDaily+2);
 for(const day of [2,3,5,6,7,8,9,10,11,12,13,15,16]){
  await clock(p,day);await checkFit(p);
  if(day===8)await shot(p,'03-第七次签到');
  if(day===16)await shot(p,'04-最后一档');
  await p.tap('#exp-claim');
  assert.ok(await p.isDisabled('#exp-claim'));
  if(day===16){
   assert.equal(await p.innerText('#exp-claim'),'游戏内已领满');
   assert.match(await p.innerText('#exp-rule'),/TapTap/);
   await shot(p,'05-游戏内领满');
  }
  await p.tap('#exp-close');
 }
 assert.equal(await orbs(p),afterDaily+21);
 await p.tap(entry);await p.tap('#exp-code');await p.waitForSelector('#gift-modal[open]');await p.tap('#gift-close');
 const savedReceipts=await p.evaluate(()=>MT.app.meta.data.giftReceipts.slice());
 await p.evaluate(()=>{
  const d=MT.app.meta.data,tag='tap:'+MT.expeditionConfig.id+':';
  d.giftReceipts.push(tag+7,tag+14);
 });
 await p.tap(entry);await checkFit(p);
 assert.equal(await p.innerText('#exp-rule'),'30 颗宝珠都到手了！');
 await shot(p,'09-两边领满');await p.tap('#exp-close');
 await p.evaluate(old=>{MT.app.meta.data.giftReceipts=old},savedReceipts);
 await clock(p,17);assert.equal(await p.locator(entry).count(),0);
 await redeem(7,0,true);
 await clock(p,23);await redeem(14,0,true);
 await clock(p,24);await redeem(14,1,false);
 assert.match(await p.innerText('#gift-message').catch(()=>''),/已结束/);
 assert.equal(await orbs(p),afterDaily+29);
 await p.close();
 for(const [w,h] of [[390,844],[667,375],[1280,720],[1280,550],[1366,1024],[740,360]]){
  const view=await mobile(w,h,5);
  if(w<h){
   await view.waitForTimeout(1200);assert.equal(await view.locator(modal).count(),0);
   await view.tap('#btn-pg-dismiss');
  }
  await checkFit(view);
  assert.match(await view.innerText('#exp-rule'),/先领今天这份，再看广告攒券补签/);
  assert.match(await view.innerText('#exp-gaps'),/可补 4 天.*不限次/);
  if(w===1280 && h===720)await shot(view,'06-电脑预览');
  if(w===667)await shot(view,'07-漏签提示');
  if(w<h){await clock(view,1);await checkFit(view);await shot(view,'08-竖屏首日')}

  await view.keyboard.press('Escape');await view.waitForSelector(modal,{state:'detached'});
  await view.tap(entry);await view.tap('#exp-close');
  await view.close();
 }
 assert.deepEqual(errors,[]);
 console.log('PASS: seven viewports, portrait guard, first open, real taps, daily coexistence, reload, 2 skips, 14 claims, redemptions + duplicate and cutoff checks, +30 orbs.');
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,320),e.stack?.split('\n').slice(-3),errors);process.exitCode=1});
