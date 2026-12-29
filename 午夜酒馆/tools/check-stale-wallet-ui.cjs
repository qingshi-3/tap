// Offline reproduction of a background tab retaining an older wallet.
// node tools/check-stale-wallet-ui.cjs <port>
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const url='http://127.0.0.1:'+Number(process.argv[2])+'/';
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
    await context.addInitScript(()=>{
      const key='mt_v14_2_meta_v1',today=new Date();
      const initial={schemaVersion:3,revision:12,achievementCatalog:1,orbs:20,shards:5,
        savedAt:Date.now()-86400000,tutorialDone:true,unlockedHeroes:['hero_01'],
        dailyDate:[today.getFullYear(),today.getMonth()+1,today.getDate()].join('-'),
        activeRun:{hero:{id:'hero_01'},wave:2,gold:8,roster:[],runId:'first'}};
      if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(initial));
      window.disk=()=>JSON.parse(localStorage.getItem(key));
      const cloud={getArchiveList(o){
        if(location.search==='?older' && disk().orbs===20)window.respond=()=>o.success({saves:[]});
        else o.success({saves:[]});
      }};
      window.tap={env:{USER_DATA_PATH:'/mock'},getFileSystemManager:()=>({}),getCloudSaveManager:()=>cloud};
    });
    const page=await context.newPage();
    const ready=async p=>{
      await p.waitForSelector('#boot-preloader',{state:'hidden',timeout:17500});
      await p.waitForFunction(()=>window.MT?.app?.meta?.data);
    };
    const shot=async label=>{if(process.env.UI_SHOTS)await page.screenshot({path:process.env.UI_SHOTS+'/'+label+'.png'})};
    await page.goto(url+'?older');await ready(page);
    await page.waitForFunction(()=>window.respond);
    const other=await context.newPage();
    await other.goto(url);await ready(other);
    assert(await other.evaluate(()=>{
      const m=MT.app.meta;
      Object.assign(m.data,{orbs:48,dailyCheckedIn:true,dailyCheckinBase:5});
      return m.save(true);
    }));
    await other.close();
    await page.bringToFront();
    await page.evaluate(()=>{window.respond();window.dispatchEvent(new Event('pageshow'))});
    await page.waitForFunction(()=>MT.app.tap.cloudFrozen,{},{timeout:4500});
    await page.locator('#btn-title-daily').tap();
    const old=await page.evaluate(()=>[MT.app.tap.cloudConflict,document.querySelector('#title-orbs').innerText,
      document.querySelector('#btn-title-save').innerText,disk().orbs,MT.app.meta.getLocalSaveSnapshot().reason,
      MT.app.meta.data.activeRun?.wave,document.querySelector('#btn-daily-free').innerText]);
    console.log('old page',old);
    assert.deepEqual(old,['other_window','20','存档待处理',48,'local_changed',2,'免费领取']);
    await shot('stale-20');
    await page.reload();await ready(page);
    await page.locator('#btn-title-daily').tap();
    const current=await page.evaluate(()=>[document.querySelector('#title-orbs').innerText,
      MT.app.meta.data.dailyCheckedIn,disk().orbs]);
    console.log('after reload',current);
    assert.deepEqual(current,['48',true,48]);
    await shot('reloaded-48');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
