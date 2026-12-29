// node tools/check-mobile-foil.cjs 8241   (local development server, isolated save)
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const origin='http://127.0.0.1:'+Number(process.argv[2]||8091);
const ids=['u_frz_iceguard','t_frz_shatter','u_frz_queen','t_disc_reaper','t_sac_bridge','u_poi_venomlord','u_frz_avalanche'];

async function check(p) {
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(12000);
  await p.route('**/*',r=>r.request().url().startsWith(origin+'/')&&!r.request().url().includes('/api/')?r.continue():r.abort());
  await p.goto(origin+'/?perf=low&preview=pack&cards='+ids.join(','));
  await p.waitForSelector('#boot-preloader',{state:'hidden'});
  await p.tap('.pr-pack');
  await p.tap('.pr-root [data-act="all"]:enabled');
  await p.waitForFunction(n=>MT.app.packReveal.phase==='pick'&&!MT.app.packReveal.busy&&
    document.querySelectorAll('#pr-root [data-frost-ready]').length===n,ids.length);
  await p.waitForTimeout(800);
  const trims=p.locator('#pr-root .collector-trim');
  const separate=await trims.evaluateAll(els=>els.every((el,i)=>{
    const r=el.getBoundingClientRect(),next=els[i+1]?.getBoundingClientRect();
    return r.left>=0 && r.width>=50 && r.right<(next?.left??innerWidth);
  }));
  assert(separate,'七连卡之间需要留白');
  // Use the upper rim. Whole-canvas comparisons could pass from an idle
  // character moving on the foreground canvas even with foil disabled.
  const rim=()=>trims.evaluateAll(els=>els.map(el=>{
    const strip=document.createElement('canvas');
    strip.width=100;strip.height=4;
    strip.getContext('2d').drawImage(el,el.width/2-50,0,100,4,0,0,100,4);
    return strip.toDataURL();
  }));
  const first=await rim();
  await p.waitForTimeout(500);
  assert.deepEqual(await rim(),first,'减少动态效果时边框应静止');
  await p.emulateMedia({reducedMotion:'no-preference'});
  const moving=ids.map(()=>false);
  for(let i=0;i<36;i++){
    await p.waitForTimeout(175);
    (await rim()).forEach((s,j)=>{if(s!==first[j])moving[j]=true;});
    if(moving.slice(1).every(Boolean))break;
  }
  assert.deepEqual(moving,[false,true,true,true,true,true,true]);
  await p.tap('.pr-card[data-i="2"]');
  await p.waitForSelector('#ps-btn-frost-pack');
  assert.deepEqual(errors,[]);
  console.log('844×390 七连卡间距、减少动态效果、低功耗边缘流光及选牌通过');
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    await check(await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,
      deviceScaleFactor:2,reducedMotion:'reduce',serviceWorkers:'block'}));
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
