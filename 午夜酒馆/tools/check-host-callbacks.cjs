// 用内存文件、模拟时钟和回调检查宿主桥，不读写真实账号或发起请求。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
let now = 100000, timer = 0;
const timers = new Map();
function advance(ms) {
  const end = now + ms;
  for (;;) {
    const first = [...timers.entries()].sort((a,b)=>a[1].at-b[1].at)[0];
    if (!first || first[1].at>end) break;
    timers.delete(first[0]);
    now = first[1].at;
    first[1].cb();
  }
  now=end;
}
const writes=[], requests=[], downloads=[], disk=new Map();
let remote;
function receive(opts) {
  const file=JSON.parse(disk.get(opts.archiveFilePath));
  requests.push({...opts, success(res){remote=file; opts.success(res);}});
}
const ad = {onLoad(){}, onError(fn){this.error=fn;}, onClose(fn){this.close=fn;}, show:()=>Promise.resolve()};
const cloud = {
  createArchive(opts){receive(opts);},
  updateArchive(opts){receive(opts);},
  getArchiveList(opts){opts.success({saves:remote?[{name:'main_save',uuid:'local',fileId:1}]:[]});},
  getArchiveData(opts){
    disk.set(opts.targetFilePath,JSON.stringify(remote));
    downloads.push({path:opts.targetFilePath,revision:remote.revision});
    opts.success({filePath:opts.targetFilePath});
  }
};
const files = {
  writeFile(opts){disk.set(opts.filePath,opts.data);writes.push(JSON.parse(opts.data));opts.success();},
  readFile(opts){opts.success({data:disk.get(opts.filePath)});},
  unlink(opts){disk.delete(opts.filePath);opts.success?.({});}
};
const storage=new Map();
const ctx=vm.createContext({
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},
  tap:{env:{USER_DATA_PATH:'/mock'},getFileSystemManager:()=>files,getCloudSaveManager:()=>cloud,createRewardedVideoAd:()=>ad},
  Date:class extends Date {static now(){return now;}},
  setTimeout(cb,delay){timers.set(++timer,{at:now+delay,cb});return timer;},
  clearTimeout(id){timers.delete(id);}
});
ctx.window=ctx;
vm.runInContext(fs.readFileSync(path.resolve(__dirname,'..',process.argv[2]||'.','js/v14TapBridge.js'),'utf8'),ctx);
const bridge=ctx.MT.V14_TAP.bridge;
let grants=0, cancels=0;
const play = (valid=true)=>bridge.requestRewardedAd({
  contextCheck:()=>valid,onGranted:()=>grants++,onCancelled:()=>cancels++
});
play(); ad.close({isEnded:false});
play(false); ad.close({isEnded:true});
play(); ad.error({errCode:1});
play(); ad.close({isEnded:true}); ad.close({isEnded:true});
assert.deepEqual([grants,cancels,bridge.adBusy],[1,3,false]);
console.log('激励广告取消、上下文失效、错误和重复完成回调通过');
const envelope=revision=>({schemaVersion:2,revision,savedAt:100+revision,
  meta:{revision,savedAt:100+revision,orbs:revision,unlockedHeroes:['hero_01'],activeRun:null}});
const save=revision=>bridge.scheduleCloudSync(envelope(revision));
bridge.pullCloudSave(envelope(1),()=>{});
save(1);advance(400);
assert.equal(requests.length,1);
save(2);save(3);advance(1500);
assert.equal(requests.length,1);
requests[0].success({uuid:'local'});
assert.equal(downloads.at(-1)?.revision,1,'创建成功后应读取服务端实际文件');
advance(61999);
assert.equal(requests.length,1);
advance(1);
assert.equal(requests.length,2,'首次慢上传期间积累的新存档应在间隔后自动续传');
assert.deepEqual(writes.map(w=>w.revision),[1,3]);
assert.equal(requests[1].archiveUUID,'local');
requests[1].success({});
assert.equal(downloads.at(-1)?.revision,3,'更新成功后应读取服务端实际文件');
const paths=[...requests.map(o=>o.archiveFilePath),...downloads.map(o=>o.path)];
assert.equal(new Set(paths).size,paths.length,'每次读写使用单独的临时文件');
assert.equal(disk.size,0,'宿主支持删除时，已完成的临时文件应释放');
assert.equal(bridge.pendingSyncPayload,null);
assert.equal(bridge.syncStatus,'已同步云端');
assert.equal(timers.size,0);
let result;
bridge.pullCloudSave({...envelope(1),fresh:true},r=>result=r);
assert.equal(result?.revision,3);
bridge.pullCloudSave(envelope(4),r=>result=r);
assert.equal(result,null);
console.log('慢上传期间保留最新进度、限频、更新原档和云端版本比较通过');
