'use strict'
const assert=require('node:assert/strict')
const fs=require('fs'),path=require('path')
const {mulberry32,loadGame}=require('../sim/lib/loadGame')
const {SimRun}=require('../sim/lib/flow')
const {HeuristicAI}=require('../sim/lib/ai')
const create=require('./project/app'),media=require('./project/media')
const player={music(){},effect(){}}
let maxBytes=0
function session(seed){
  const data=new Map(),rnd=mulberry32(seed)
  const wx={getStorageSync:k=>data.get(k),setStorageSync(k,v){
    maxBytes=Math.max(maxBytes,Buffer.byteLength(v));data.set(k,v)
  }}
  let a=create(wx,player,rnd)
  function reload(){
    a=create(wx,player,rnd);a.resume()
    return a
  }
  return {wx,reload,data,get a(){return a}}
}
function start(a,heroId='hero_01',ascension=0){
  if(!a.meta.data.unlockedHeroes.includes(heroId))a.meta.data.unlockedHeroes.push(heroId)
  a.start({heroId,ascension,themes:a.meta.resolveRunThemes(heroId).themes})
}
function verify(){
  const game=session(1)
  assert.equal(game.a.hasAd(),false)
  assert.equal(game.a.G.HEROES.length,12)
  for(const h of game.a.G.HEROES){
    assert.ok(media.units[h.unitId])
    for(const p of [h.portrait,h.cutout])assert.ok(media.paths[p.replace(/^\.\//,'').split('?')[0]],p)
  }
  const D=game.a.G.D
  for(const e of D.BOSS_POOL.concat(D.OUTPOST_POOL))assert.ok(media.units[e.unitId]||media.units[e.stand],e.name)
  for(const p of Object.values(media.paths))assert.ok(fs.existsSync(path.join(__dirname,'project',p)))
  for(const file of fs.readdirSync(path.join(__dirname,'project')).filter(f=>f.endsWith('.js'))){
    const s=fs.readFileSync(path.join(__dirname,'project',file),'utf8')
    assert.doesNotMatch(s,/\beval\s*\(|new Function\(|\bdocument\.|wx\.(request|login|uploadFile|downloadFile)\(|\btap\./)
  }
  // 相同种子下比较原项目模拟器与微信包的开局、换牌和出击。
  for(const h of game.a.G.HEROES){
    const seed=100+Number(h.id.slice(-2)),orig=loadGame({seed})
    const port=require('./project/core')({getItem(){},setItem(){}},mulberry32(seed))
    const cfg={heroId:h.id,themes:orig.META.manager.resolveRunThemes(h.id).themes,noEvo:true,ads:false}
    port.META.manager.resolveRunThemes(h.id)
    function play(s){
      s.waveStats=[];s.startNewRun();s.startWaveBattle(1)
      const b=s.battle,hand=()=>b.hand.map(c=>c.id).join('/')
      const one=hand()
      s.discard([b.hand[0].uid])
      const two=hand()
      const status=s.strike(b.hand.slice(0,3))
      return [one,two,status,b.round,b.bossHp,b.squadHp,b.gold,hand(),b.bossCfg.name]
    }
    assert.deepEqual(play(new port.SimRun(port,cfg)),play(new SimRun(orig,cfg)),h.id)
  }
  console.log('资源路径、网络依赖与 12 位主将首回合对照通过')
}
function traverse(){
  let fights=0,shops=0
  for(const h of session(0).a.G.HEROES){
    const test=session(611)
    let a=test.a
    start(a,h.id)
    for(let k=0;k<70;k++){
      a=test.reload()
      if(a.scene==='evolution'){a.evolve(a.state.evolution.options[0]);continue}
      if(a.scene==='shop'){shops++;a.launch();continue}
      if(a.scene==='summary'){
        if(a.state.result==='cleared')break
        assert.equal(a.state.result,'win');a.next();continue
      }
      assert.equal(a.scene,'battle')
      const b=a.sim.battle
      for(const c of b.hand)if(a.sim.run.roster.some(h=>h.uid===c.uid))assert.ok(a.sim.run.roster.includes(c),h.id+" "+b.wave+" "+c.id+" "+c.uid)
      // 仅遍历测试降低敌方生命，下一项完整对局使用实际数值。
      b.bossHp=1;b.bossShield=0;b.squadHp=100
      const r=a.strike(b.hand.slice(0,3))
      assert.ok(r.status==='win'||r.status==='cleared',h.id+' '+r.status)
      fights++
    }
    assert.equal(a.state.result,'cleared')
    assert.equal(a.state.records.length,1)
    const payout=JSON.stringify(a.state.paid)
    assert.equal(JSON.stringify(test.reload().state.paid),payout)
    assert.equal(test.a.state.records.length,1)
    test.a.next();assert.equal(test.a.sim,null)
  }
  console.log('降低敌方生命的存档遍历通过',{fights,shops})
}
function playNormal(seed){
  const test=session(seed),ai=new HeuristicAI()
  start(test.a)
  let actions=0
  while(actions++<750){
    const a=test.a,s=a.sim
    if(a.scene==='battle'){
      const act=ai.chooseBattleAction(s)
      if(act.type==='discard')a.discard(act.uids)
      else {
        if(act.skillOpt)Object.assign(s.battle,act.skillOpt)
        a.strike(act.slots)
      }
      if(actions%3===0)test.reload()
      else a.afterAction()
    }else if(a.scene==='pick')a.pick(s.battle.hand.find(c=>a.state.pick.includes(c.uid)))
    else if(a.scene==='evolution')a.evolve(ai.chooseEvolution(s,a.state.evolution.options,a.state.evolution.stage)||a.state.evolution.options[0])
    else if(a.scene==='summary'){
      if(a.state.paid){
        assert.equal(a.state.records.length,1)
        console.log('原数值对局',{seed,actions,result:a.state.result,chapter:s.run.wave,kills:s.run.totalKills})
        return
      }
      a.next()
    }else if(a.scene==='shop'){
      ai.doShop(s);a.save();test.reload().launch()
    }else throw Error(a.scene)
  }
  throw Error('对局未结束')
}
async function ads(){
  const test=session(10),a=test.a,config=require('./project/config')
  const orig=config.adUnitId
  let close,fail,count=0
  test.wx.createRewardedVideoAd=()=>({
    onClose(cb){close=cb},offClose(){},onError(cb){fail=cb},offError(){},
    load(){return Promise.resolve()},show(){return Promise.resolve()}
  })
  a.reward(()=>count++);assert.equal(count,0)
  config.adUnitId='test'
  a.reward(()=>count++);await Promise.resolve();close({isEnded:false});assert.equal(count,0)
  a.reward(()=>count++);fail();assert.equal(count,0)
  a.reward(()=>count++);await Promise.resolve()
  a.reward(()=>count++);close({isEnded:true});close({isEnded:true});assert.equal(count,1)
  config.adUnitId=orig
  console.log('模拟广告未配置、提前关闭、失败、并发和重复完成通过')
}
async function run(){
  verify();traverse();playNormal(502);playNormal(810);await ads()
  assert.ok(maxBytes<1024*1024);console.log('最大单次存档字节数',maxBytes)
}
run().catch(e=>{console.error(e);process.exitCode=1})
