// node sim/ascension-full.cjs 16 1 6 > scratch/asc-study/full.jsonl
'use strict';
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const {loadGame}=require('./lib/loadGame'),{SimRun}=require('./lib/flow'),{HeuristicAI}=require('./lib/ai');
const [n='12',first='1',cpu='6',curve='B']=process.argv.slice(2);
const stats={old:[[1,1.15,1.18,1.26,1.32,1.35],[1,1,1,1.10,1.10,1.15]],B:[[1,1.15,1.25,1.4,1.6,1.9],[1,1,1.05,1.1,1.15,1.25]]};
const presets=[...require('./lib/endless-defense.cjs'),...require('./lib/endless-other.cjs')].filter(p=>!['poison_temper','shield_combo'].includes(p.id));
class Fast extends HeuristicAI{
 constructor(p){super({topK:1,discardSamples:1});this.preset=p}
 relicValue(sim,x){return super.relicValue(sim,x)*(this.preset.relics.includes(x.id)?2.3:1)}
 heroValue(sim,h){return super.heroValue(sim,h)*(this.preset.deck.includes(h.id||h.tplId)?2.3:1)}
 chooseEvolution(sim,options,stage){
  const p=this.preset;
  return options.find(x=>x.kind==='exclusive'&&(stage===2||x.route===p.route))||super.chooseEvolution(sim,options,stage)
 }
 chooseBattleAction(sim){
  const b=sim.battle, p=this.preset;
  if(sim.E.heroSkillInfo(b)?.kind==='starDice'&&sim.E.heroSkillInfo(b).enabled)sim.E.heroSkillClick(b);
  const score=h=>h.isCurse?-1e5:(h.atk||0)+(h.def||0)*(b.intent?.cat==='hit'?4:0)+(p.deck.includes(h.id)?80:0)+(h.id==='st_scout'?45:0)+(h.id==='st_drummer'?45:0);
  const hand=b.hand.filter(x=>x.uid!==b.disarmedUid).sort((x,y)=>score(y)-score(x));
  if(!b.discardSealed&&b.discardsLeft>0&&!b.roundUsedDiscard&&b.drawPile.length&&hand.length>3){
    return {type:'discard',uids:hand.slice(3,7).map(h=>h.uid)};
  }
  const forms=[[0,1,2],[1,0,2],[2,0,1],[0,2,1],[0,1,3],[1,2,3],[0,3,1],[0,1,4]];
  if(p.id==='hand')forms.push([0],[0,1],[1,0]);
  let top=-Infinity,slots;
  for(const f of forms){
   const s=[0,1,2].map(i=>(i===2&&b.slot3Locked)?null:hand[f[i]]||null);
   if(!s.some(Boolean))continue;
   const q=this.quickScore(sim,b,s,b.hand.filter(x=>!s.includes(x)));
   const v=q.score+0.00001*q.fc.directDmg;
   if(v>top){slots=s;top=v}
  }
  return {type:'strike',slots:slots||[null,null,null]};
 }
}
function play(G,p,lv,seed,key){
 const theme=p.id.split('_')[0];
 const themes=[...new Set([{combo:'discard',shield:'frost'}[theme]||theme,'poison','frost','discard'])].slice(0,3);
 G.reseed(seed);
 const sim=new SimRun(G,{_seed:seed,themes,heroId:p.hero,ascension:lv,ads:false});
 const [hp,dmg]=stats[key]||stats.B;
 if(key!=='ramp')sim.getAscension=l=>({...G.META.ASCENSIONS[l],hpMult:hp[l],dmgMult:dmg[l]});
 const r=sim.play(new Fast(p));
 return {win:r.won,depth:r.wavesCleared,ring:r.relics.includes('r_loop_ring'),core:sim.run.roster.filter(h=>p.deck.includes(h.id)).length+r.relics.filter(x=>p.relics.includes(x)).length};
}
if(isMainThread){
 const todo=[];
 for(let seed=+first;seed<+first + +n;seed++)for(const lv of [5,0,2,4,1,3])for(const p of presets)todo.push({p,seed,lv});
 for(let j=0;j<+cpu;j++){
   const w=new Worker(__filename,{argv:process.argv.slice(2)});
   const next=()=>todo.length?w.postMessage(todo.shift()):w.terminate();
   w.on('message',v=>{console.log(JSON.stringify(v));next()});next()
 }
}else{
 const G=loadGame({seed:1});
 parentPort.on('message',({p,seed,lv})=>{
  const old=play(G,p,lv,seed,'old');
  parentPort.postMessage({id:p.id,lv,seed,old,ramp:lv<2?old:play(G,p,lv,seed,'ramp'),[curve]:lv<2?old:play(G,p,lv,seed,curve)});
 });
}
