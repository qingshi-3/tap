// Usage: node tools/check-daily-ui.cjs <TapTap dist port> <Hupu dist port>.
// Each platform runs in its own new offline profile. Only localhost files are allowed.
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const out=process.env.UI_SHOTS;
if(out) fs.mkdirSync(out,{recursive:true});
async function check(browser, platform, port) {
  const hupu=platform==='hupu';
  const url='http://127.0.0.1:'+port+'/';
  const p=await browser.newPage({viewport:hupu?{width:390,height:844}:{width:844,height:390},
    isMobile:true, hasTouch:true, serviceWorkers:'block',deviceScaleFactor:1});
  const errors=[];
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.addInitScript(isHupu=>{
    const video=window.video={count:0};
    if(isHupu) window.ColorboxAI={getFullscreenSafeTop:()=>52,vatask:{
      getActivityTaskState:async()=>({code:200,data:{tasks:[]}}),
      completeRewardVideo(){video.count++;return new Promise(resolve=>{
        video.reply=ok=>resolve({code:200,data:{rewarded:ok}});
      })}
    }};
    else window.tap={createRewardedVideoAd:()=>({
      onLoad(){},onError(fn){video.fail=fn},onClose(fn){video.reply=ok=>fn({isEnded:ok})},
      load:async()=>{},show:async()=>{video.count++}
    })};
  },hupu);
  const ready=()=>p.waitForFunction(()=>window.MT?.app && document.querySelector('#boot-preloader.hidden'));
  const get=()=>p.evaluate(()=>{
    const d=MT.app.meta.data;
    return {checked:d.dailyCheckedIn,double:d.dailyCheckinDoubled,n:d.dailyCheckinBase,
      total:d.orbs*10+d.shards,ads:d.totalAdsWatched,shows:video.count};
  });
  const tap=id=>p.tap('#'+id);
  const shot=async name=>{if(out)await p.screenshot({path:path.join(out,platform+'-'+name+'.png')})};
  const open=async()=>{await tap('btn-title-daily');await p.waitForSelector('#daily-modal')};
  const request=async()=>{
    const before=await get();
    await tap('btn-daily-double');
    assert(await p.isDisabled('#btn-daily-double'));
    await p.evaluate(()=>document.querySelector('#btn-daily-double').click());
    await p.keyboard.press('Escape');
    assert(await p.isVisible('#daily-modal'));
    assert.deepEqual(await get(),{...before,shows:before.shows+1});
  };
  const reply=async ok=>{
    await p.evaluate(ok=>{video.reply(ok);video.reply(true)},ok);
    await p.waitForFunction(()=>!MT.app.tap.adBusy&&!MT.app.dailyPending);
    assert(await p.isVisible('#daily-modal'));
    return get();
  };
  const day=async()=>{
    const tomorrow=await p.evaluate(()=>new Date().setHours(36,0,0,0));
    await p.clock.setFixedTime(new Date(tomorrow));
    await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    assert.equal(await p.getAttribute('#btn-title-daily','data-daily'),'free');
  };
  try{
    await p.goto(url);
    await ready();
    await shot('home');
    for(const id of ['ach','board','hands','wiki']){
      await tap('btn-title-'+id);await p.waitForSelector('#roster-modal');await tap('rm-close-btn');
    }
    await tap('btn-title-themes');await tap('v18-ts-back');await p.waitForSelector('#btn-title-enter');
    const before=await get();
    await open();
    await shot('daily');
    assert.deepEqual(await get(),before);
    assert(await p.isEnabled('#btn-daily-free'));
    assert.match(await p.innerText('#btn-daily-double'),/看广告领双倍/);
    await request();
    assert.deepEqual(await reply(false),{...before,shows:1});
    assert(await p.isEnabled('#btn-daily-free'));
    await request();
    const twice=await reply(true);
    assert(twice.n>=5 && twice.n<=10 && twice.checked && twice.double);
    assert.equal(twice.total,before.total+2*twice.n);
    assert.equal(twice.ads,before.ads+1);
    await shot('double');
    await tap('btn-daily-done');await p.reload();await ready();
    assert.deepEqual(await get(),{...twice,shows:0});
    await open();
    assert(await p.isHidden('#btn-daily-double'));
    await tap('btn-daily-close');
    await day();
    await open();
    await tap('btn-daily-free');
    const first=await get();
    assert(first.checked && !first.double && first.total===twice.total+first.n && first.shows===0);
    await shot('free');
    await request();
    assert.deepEqual(await reply(false),{...first,shows:1});
    await request();
    const topup=await reply(true);
    assert(topup.double && topup.total===first.total+first.n && topup.ads===first.ads+1);
    await tap('btn-daily-close');
    await day();
    await open();
    await request();
    await day();
    const midnight=await reply(true);
    assert(!midnight.checked && !midnight.double && midnight.total===topup.total && midnight.ads===topup.ads);
    await tap('btn-daily-free');
    await request();
    await p.evaluate(()=>{const m=MT.app.meta;m.data=structuredClone(m.data)});
    const replacement=await get();
    assert.deepEqual(await reply(true),replacement);
    assert(await p.isEnabled('#btn-daily-double'));
    await request();
    await day();
    await p.evaluate(()=>MT.app.meta.claimDailyCheckin());
    const next=await get();
    assert.deepEqual(await reply(true),next);
    assert(!next.double);
    const currentTime=await p.evaluate(()=>Date.now());
    await p.clock.setFixedTime(new Date(await p.evaluate(()=>new Date().setHours(-12))));
    await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    assert.deepEqual(await get(),{...next,n:replacement.n});
    await p.clock.setFixedTime(new Date(currentTime));
    await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    assert.deepEqual(await get(),next);
    assert(await p.isDisabled('#btn-daily-free'));
    await tap('btn-daily-close');
    await open();
    await p.keyboard.press('Escape');
    await p.waitForSelector('#daily-modal',{state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log(platform,'首页入口、直接双倍、免费后同窗补领、取消重试、连点、重复回调、重载、跨日及换档通过');
  } catch(error) { await shot('failed');throw error; }
  finally{await p.close()}
}
(async()=>{
  const ports=process.argv.slice(2).map(Number);
  assert(ports.length===2&&ports.every(n=>n>0&&n<65536),'需要 TapTap 与虎扑的两个本机端口');
  const b=await chromium.launch({channel:'chrome'});
  try {await check(b,'tap',ports[0]); await check(b,'hupu',ports[1]);}
  finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
