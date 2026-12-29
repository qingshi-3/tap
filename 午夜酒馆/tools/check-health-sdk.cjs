// Production Web SDK in an isolated VM. All HTTP records are captured in memory.
'use strict';
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const archive=require.resolve('../vendor/tapdb-tapdb-analytics-1.0.0.tgz');
const source=execFileSync('tar',['-xOf',archive,'package/dist/index.cjs'],{encoding:'utf8'});
const records=[];
const context=vm.createContext({
  module:{exports:{}},tap:{},crypto:require("node:crypto").webcrypto,console, setTimeout,clearTimeout,TextEncoder,
  location:{hostname:'localhost',pathname:'/',href:'http://localhost/'},performance:{now:()=>500},
  navigator:{userAgent:'Test'},document:{title:'Test',addEventListener(){}},addEventListener(){},
  async fetch(url,request){
    records.push(JSON.parse(request.body));
    return {status:200,text:async()=>'1'};
  }
});
context.window=context;
vm.runInContext(source,context);
const sdk=context.module.exports.default;
context.MT={tapDBWeb:sdk};
for(const file of ['honorIds','v14TapWeb'])
  vm.runInContext(fs.readFileSync(require.resolve('../js/'+file+'.js'),'utf8'),context);
const {health,V14_ANALYTICS}=context.MT;
(async()=>{
  health('save','cloud_read','blocked','revision_conflict',{elapsed_ms:32});
  health('honor','gate','blocked','cloud_frozen',{total:5});
  V14_ANALYTICS.launch();
  await new Promise(resolve=>setImmediate(resolve));
  health('save','choice','recovered','cloud',{raw:'private'});
  health('honor','score','ok','backfill',{board:'hero_01.all',openid:'private'});
  await new Promise(resolve=>setImmediate(resolve));
  await sdk.flush();
  assert.deepEqual(records.map(e=>e.name),['app_launch','save_health','honor_health','save_health','honor_health']);
  assert.deepEqual(records.slice(1).map(e=>e.properties.reason),['revision_conflict','cloud_frozen','cloud','backfill']);
  assert.equal(records[1].properties.elapsed_ms,32);
  assert.equal(records[2].properties.total,5);
  assert.equal(records[4].properties.board,'hero_01.all');
  assert(records.every(e=>e.properties.test_build==='h5_web_1228_recovery'));
  assert(!JSON.stringify(records).includes('private'));
  console.log('PASS vendor TapDB Web SDK emitted one launch, cloud conflict, hold, choice, hero backfill. Network mocked.');
})().catch(e=>{console.error(e);process.exitCode=1});
