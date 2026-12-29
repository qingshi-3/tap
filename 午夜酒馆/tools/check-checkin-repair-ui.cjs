// Run with a localhost server. Isolated mobile profile, fake platform, no external requests.
'use strict';
const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
const url = 'http://127.0.0.1:'+Number(process.argv[2]||8091)+'/';
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for(const mode of ['normal','alternate','native','denied','conflict','two-saves','changed']){
      const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
      p.setDefaultTimeout(8500);
      const errors=[];
      p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
      await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
      await p.addInitScript(mode=>{
        const key='mt_v14_2_meta_v1';
        const raw=Storage.prototype.setItem;
        const hasCloud=mode==='two-saves' || mode==='changed';
        const t=new Date(),dailyDate=[t.getFullYear(),t.getMonth()+1,t.getDate()].join('-');
        const local={schemaVersion:3,revision:10,achievementCatalog:1,tutorialDone:true,orbs:20,shards:5,
          savedAt:Date.now()-5000,dailyDate,unlockedHeroes:['hero_01']};
        const meta={...local,revision:20,orbs:48,savedAt:Date.now(),dailyCheckedIn:true,dailyCheckinBase:5};
        if(hasCloud && !localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(local));
        window.failWrite=true;
        Storage.prototype.setItem=function(k,v){
          if (this===localStorage && window.failWrite && (k===key || (mode==='native' && v.length>512) || mode==='denied'))
            throw new DOMException('Denied','SecurityError');
          return raw.call(this,k,v);
        };
        let reads=0;
        const cloud={getArchiveList(o){
          reads++;
          if(mode==='conflict' && reads>2) return o.fail({errno:400001});
          o.success({saves:hasCloud?[{name:'main_save',uuid:'sandbox',fileId:5}]:[]});
        },getArchiveData(o){
          if(mode==='changed' && reads>=5)meta.orbs=77;
          o.success({filePath:o.targetFilePath});
        },createArchive(){window.uploads++},updateArchive(){window.uploads++}};
        window.uploads=0;
        window.tap={env:{USER_DATA_PATH:'/mock'},getFileSystemManager:()=>({
          readFile:o=>o.success({data:JSON.stringify({schemaVersion:2,revision:meta.revision,savedAt:meta.savedAt,meta})})
        }),getCloudSaveManager:()=>cloud};
        if(mode==='native')Object.assign(window.tap,{
          getStorageSync:k=>sessionStorage.getItem(k)||'',
          setStorageSync:(k,v)=>sessionStorage.setItem(k,v),
          removeStorageSync:k=>sessionStorage.removeItem(k)
        });
      },mode);
      const tap=id=>p.locator('#'+id).tap();
      const shot=async key=>{if(process.env.UI_SHOTS)await p.screenshot({path:process.env.UI_SHOTS+'/'+mode+'-'+key+'.png'})};
      const ready=async()=>{
        await p.waitForSelector('#boot-preloader',{state:'hidden',timeout:20000});
        await p.waitForFunction(()=>window.MT?.app?.tap?.emptyVerified || window.MT?.app?.tap?.cloudFrozen);
      };
      try {
        await p.goto(url);await ready();
        await p.evaluate(()=>{MT.V14_RNG.rollInt=()=>5});
        await tap('btn-title-daily');await tap('btn-daily-free');
        assert.match(await p.innerText('#daily-amount'),/待保存 5/);
        await tap('btn-daily-close');await tap('btn-title-save');
        await p.waitForSelector('#save-confirm');
        assert.match(await p.innerText('#save-confirm'),/重置签到/);
        await shot('pending');
        await tap('save-confirm');await shot('confirm');
        await tap('save-cancel');
        assert.equal(await p.evaluate(()=>MT.app.meta.pendingDailyReward().base),5);
        await tap('save-confirm');
        if(['normal','changed','two-saves'].includes(mode))await p.evaluate(()=>{window.failWrite=false});
        await tap('save-confirm');
        await p.waitForFunction(()=>!document.querySelector('#save-refresh').disabled);
        await shot('result');
        const text=await p.innerText('#save-state');
        console.log(mode,text,await p.innerText('#save-note'));
        assert.equal(await p.evaluate(()=>window.uploads),0);
        if(mode==='two-saves'){
          assert.equal(text,'今日签到已重置');
          await tap('save-refresh');await p.waitForSelector('#choose-cloud');
          assert.match(await p.innerText('#save-local'),/20 宝珠/);
          assert.match(await p.innerText('#save-cloud'),/48 宝珠/);
          await tap('choose-cloud');await tap('save-confirm');
          await p.waitForSelector('#save-manager.resolved');
          assert.deepEqual(await p.evaluate(()=>[MT.app.meta.data.orbs,MT.app.meta.data.dailyCheckedIn,window.uploads]),[48,true,0]);
        }else if(['denied','conflict','changed'].includes(mode)){
          if(mode==='changed')assert.match(await p.innerText('#save-note'),/云端进度已变化/);
          assert.equal(text,'修复未完成');assert.equal(await p.evaluate(()=>MT.app.meta.pendingDailyReward().base),5);
        }else{
          assert.equal(text,'今日签到已重置');
          await tap('save-refresh');await p.waitForSelector('#choose-local');
          assert(await p.isHidden('#save-confirm'));
          await tap('save-close');await tap('btn-title-daily');await tap('btn-daily-free');
          assert.equal(await p.evaluate(()=>MT.app.meta.data.shards),5);
          assert(await p.isDisabled('#btn-daily-free'));
          await p.reload();await ready();
          assert.deepEqual(await p.evaluate(()=>[MT.app.meta.data.shards,MT.app.meta.data.dailyCheckedIn,!!MT.app.meta.pendingDailyReward()]),[5,true,false]);
        }
        assert.deepEqual(errors,[]);
      } catch(e){
        console.log(await p.evaluate(()=>[document.querySelector('#save-manager')?.innerText,window.MT?.app?.meta?.getLocalSaveSnapshot()?.reason,window.MT?.app?.tap?.syncStatus]));
        await shot('error');throw e;
      }finally{await p.close()}
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
