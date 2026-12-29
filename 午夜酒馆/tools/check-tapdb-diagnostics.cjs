const vm = require('node:vm'), assert = require('node:assert/strict');
const src = require('node:fs').readFileSync(require.resolve('../js/v14TapDB.js'),'utf8');
const good = { initialize:o=>o.success({errno:0}), logEvent:o=>o.success({errno:0}) };
let attempts = 0;
for (const [getter, expected] of [
  [undefined,'D1'], [()=>null,'D2'], [()=>Promise.resolve(good),'D3'],
  [()=>({initialize(){}}),'D4 缺少 logEvent'], [()=>({logEvent(){}}),'D4 缺少 initialize'],
  [()=>{throw new TypeError()},'D5'], [()=>({...good,initialize:o=>o.fail({errno:'1002'})}),'D6'],
  [()=>({...good,initialize:o=>o.fail({errCode:1003})}),'D7 初始化失败 1003'],
  [()=>++attempts===6?good:null,'成功 1 · app_launch']
]) {
  const badge={style:{}}, timers=new Set();
  const ctx={document:{createElement:()=>badge,body:{appendChild(){}}},performance,
    setTimeout:f=>{timers.add(f);return f},clearTimeout:f=>timers.delete(f),
    tap:{getTapDBDataAnalysisManager:getter,getAppBaseInfo:()=>({version:'1.2.3'})}};
  ctx.window=ctx;
  vm.runInNewContext(src,ctx);
  ctx.MT.V14_ANALYTICS.launch();
  for (const f of timers) f();
  console.log(badge.textContent.split('\n')[0]);
  assert(badge.textContent.includes(expected));
}
