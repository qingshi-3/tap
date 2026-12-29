'use strict'
// 测试进程里的内存存档和视频回调。工程配置、实际广告接口与用户存档均不参与。
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {createCanvas,GlobalFonts}=require('@napi-rs/canvas')
const create=require('./project/app'),config=require('./project/config')
const tools=require('./project/ui'),draw=require('./project/screens')
const player={music(){},effect(){}},store=new Map(),timers=new Map()
const oldConfig=config.adUnitId,NativeDate=Date
const timeout=setTimeout,clear=clearTimeout
let close,error,shows=0,day=12,a,u
const canvas=createCanvas(1280,720),ctx=canvas.getContext('2d')
GlobalFonts.registerFromPath(path.join(__dirname,'project/world/expedition.ttf'),'ExpeditionPixel')
const wx={
  getStorageSync:k=>store.get(k),setStorageSync:(k,v)=>store.set(k,v),
  createImage:()=>({}),createCanvas:()=>createCanvas(1,1),
  createRewardedVideoAd:()=>({
    onClose(cb){close=cb},offClose(){},onError(cb){error=cb},offError(){},
    load:()=>Promise.resolve(),show(){shows++;return Promise.resolve()}
  })
}
function load(){
  a=create(wx,player);u=tools(wx,ctx,a.G,'ExpeditionPixel')
}
function amount(){return a.meta.data.orbs*10+a.meta.data.shards}
function tap(x,y){
  u.begin(8000);a.drawDaily(u,8000)
  u.input('start',x,y);u.input('end',x,y)
}
function snap(name){
  fs.mkdirSync(path.join(__dirname,'qa'),{recursive:true})
  ctx.fillStyle='#121726';ctx.fillRect(0,0,1280,720)
  u.begin(8000);a.drawDaily(u,8000)
  fs.writeFileSync(path.join(__dirname,'qa','mock-'+name+'.png'),canvas.toBuffer('image/png'))
}
const shown=()=>new Promise(resolve=>setImmediate(resolve))
function end(ok){close({isEnded:ok});assert.equal(a.adBusy,false)}
function expire(ms){
  const item=Array.from(timers).find(([,duration])=>duration===ms)
  assert.ok(item);item[0]();assert.ok(!a.adBusy)
}
async function test(){
  global.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[2026,11,day,12]))}}
  global.setTimeout=(fn,ms)=>{timers.set(fn,ms);return fn}
  global.clearTimeout=fn=>timers.delete(fn)
  config.adUnitId='in-memory'
  load();a.openDaily()
  const start=amount()
  assert.ok(!a.meta.data.dailyCheckedIn)
  tap(779,483);await shown();end(false)
  assert.equal(amount(),start);assert.ok(!a.meta.data.dailyCheckedIn)
  tap(779,483);error();await shown()
  assert.equal(amount(),start);assert.ok(!a.adBusy)
  tap(779,483);expire(15000)
  const late=close
  tap(779,483);late({isEnded:true});close({isEnded:true})
  assert.ok(a.adBusy);assert.equal(amount(),start)
  await shown();expire(180000)
  tap(501,483);const base=a.meta.data.dailyCheckinBase
  assert.ok(base>=5&&base<=10);assert.equal(amount(),start+base)
  tap(501,483);assert.equal(amount(),start+base)
  load();a.openDaily()
  assert.equal(a.dailyLabel(),'签到翻倍')
  snap('supplement');tap(779,483);await shown();end(true);end(true)
  assert.equal(amount(),start+2*base)
  assert.equal(a.meta.data.totalAdsWatched,1)
  snap('double')
  load();assert.equal(a.dailyLabel(),'已签到')
  day++;a.openDaily()
  const prev=amount()
  tap(779,483);await shown();day++;end(true)
  assert.equal(amount(),prev);assert.ok(!a.meta.data.dailyCheckedIn)
  tap(779,483);await shown();a.go('camp');end(true)
  assert.equal(amount(),prev)
  a.openDaily();tap(779,483);await shown();end(true)
  const extra=a.meta.data.dailyCheckinBase
  assert.equal(amount(),prev+extra*2);assert.equal(a.meta.data.totalAdsWatched,2)
  day=12;load();assert.equal(a.dailyLabel(),'已签到')
  a.openDaily();tap(501,483)
  assert.equal(amount(),prev+extra*2)
  console.log('签到免费、双倍、补领、重启、跨日及日期回拨、过期回调、加载与播放超时通过')
  store.clear();load()
  const cfg=(heroId,isTrial=false)=>({heroId,isTrial,themes:a.meta.resolveRunThemes(heroId).themes,ascension:0})
  a.start(cfg('hero_01'))
  const original=a.sim
  original.run.chaptersCleared=2
  a.state.pending=original.finishBattle(false);a.afterAction()
  const paid=a.state.paid,prior=amount()
  assert.ok(paid.daily>0&&paid.base>0&&a.canDoubleRun())
  a.doubleRun();await shown();end(false)
  assert.ok(a.canDoubleRun());assert.equal(amount(),prior)
  a.doubleRun();await shown();end(true);end(true)
  assert.equal(amount(),prior+paid.base);assert.ok(!a.canDoubleRun())
  load();a.resume();a.doubleRun();assert.ok(!a.adBusy)
  assert.equal(amount(),prior+paid.base);assert.equal(a.state.board.length,1)
  a.next();a.start(cfg('hero_01'))
  const run=a.sim.run;run.wave=3;run.chaptersCleared=2
  a.launch()
  const fail=()=>{a.state.pending=a.sim.finishBattle(false);a.afterAction()}
  fail();assert.ok(a.canRevive())
  a.revive();await shown();end(false)
  assert.ok(a.canRevive())
  a.next();assert.ok(a.state.paid.declinedRevive&&!a.canDoubleRun())
  a.next();a.start(cfg('hero_01'))
  a.sim.run.wave=3;a.launch();fail();a.revive();await shown();end(true)
  assert.equal(a.scene,'battle');assert.equal(a.state.revive,false)
  assert.equal(a.sim.battle.squadHp,Math.round(a.sim.battle.squadMaxHp*a.G.D.REVIVE_HP_PCT))
  a.go('camp')
  const count=shows
  assert.ok(a.meta.markHeroTrialed('hero_02'))
  a.start(cfg('hero_03',true));await shown();assert.equal(shows,count)
  const confirm=a.modal.fn;a.modal=null;confirm();await shown()
  assert.equal(shows,count+1);end(false);assert.equal(a.meta.data.dailyAdTrials,0)
  a.start(cfg('hero_03',true));a.modal.fn();await shown();end(true)
  assert.equal(a.meta.data.dailyAdTrials,1);assert.equal(a.sim.run.hero.id,'hero_03')
  assert.equal(timers.size,0)
  console.log('失败再领仅计基础碎片、放弃复活、复活重试、试用前保护旧局通过')
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
  global.Date=NativeDate;global.setTimeout=timeout;global.clearTimeout=clear
  config.adUnitId=oldConfig
})
