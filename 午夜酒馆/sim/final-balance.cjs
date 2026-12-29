// Independent encounters from saved, adaptive shop histories. No combat-based selection.
'use strict';
const fs=require('fs'),assert=require('assert/strict'),zlib=require('zlib');
const {engine,spec}=require('./lib/fixed-combat.cjs'),{mulberry32}=require('./lib/loadGame'),{SimRun}=require('./lib/flow');
const {install,configure}=require('./lib/stage-elite.cjs'),{StagePlayer}=require('./lib/stage-player.cjs');
const {run}=require('./market-run.cjs'),{judge,breakdown}=require('./lib/market-criteria.cjs');
const out='scratch/final-balance/',copy=x=>JSON.parse(JSON.stringify(x));
function matches(u,r){return Object.values(spec).some(x=>x.units.every(t=>u.includes(t))&&x.relics.every(t=>r.includes(t)))}
function select(){
 const q={},pools={},first=mulberry32(8142);
 const order=Array.from({length:800},(_,i)=>i);
 for(let j=799;j>0;j--){const k=Math.floor(first()*(j+1));[order[j],order[k]]=[order[k],order[j]]}
 const selected=new Set(order.slice(0,8));
 function add(d,key){
  const t=q[d.i]??={i:d.i,shops:d.shops,labels:[]};
  t.labels.push(key);
 }
 for(let n=0;n<9600;n+=1200){
  const file='scratch/market/v3/'+n+'.jsonl.gz';
  for(const line of zlib.gunzipSync(fs.readFileSync(file)).toString().trim().split('\n')){
   const d=JSON.parse(line).flex;
   if(selected.has(Math.floor(d.i/12)))add(d,'main');
   for(const w of [6,8]){
    const {u,r}=d.shops[w*2-2],a=judge(u,r);
    const tags=new Set(a.goals.map(x=>x[0]));
    for(const [i,k] of ['换牌三件','换牌加星链','剧毒四件','冰毒五件','燃血六件'].entries())if(a.flags[i])tags.add(k);
    if(matches(u,r))tags.add('完整三人五宝');
    for(const tag of tags)(pools[w+'-'+tag]??=[]).push(d);
   }
  }
 }
 for(const [key,p] of Object.entries(pools)){
  for(let j=p.length-1;j>0;j--){const k=Math.floor(first()*(j+1));[p[j],p[k]]=[p[k],p[j]]}
  for(const d of p.slice(0,16))add(d,key);
 }
 const tasks=Object.values(q).sort((a,b)=>b.labels.includes('main')-a.labels.includes('main'));
 for(let j=0;j<8;j++)fs.writeFileSync(out+j+'.json',JSON.stringify(tasks.filter((t,k)=>k%8===j)));
 console.log(tasks.length,tasks.filter(t=>t.labels.includes('main')).length);
}
if(process.argv[2]==='select'){select();process.exit()}
const G=engine(),D=G.D;
install(G,src=>{
 const a='h.fightAtkPenalty = (h.fightAtkPenalty || 0) + pen;';
 const c='let finalDmg = Math.max(1, Math.round(sk.dmg * sk.mult * (1 + (sk.pct || 0))));';
 assert.equal(src.split(a).length,3);assert.equal(src.split(c).length,2);
 return src.replaceAll(a,'h.pressCount=(h.pressCount||0)+1;').replace(c,
 'if(hero.pressCount && !isKnife && !ctx.isHeroSlash && !ctx.isHeroUnit)sk.dmg*=1-Math.min(.45,.15*hero.pressCount);'+c);
});
const ring=G.FX.effectsOf({id:'r_loop_ring'});
if(ring.length===1)ring.push({...ring[0],cond:'s1 && s2 && s3',param:'2号'});
assert.equal(ring[1].param,'2号');
function config(r,kind,k,seed){
 const w=r.wave,band=w<=3?1:w<=6?2:3,boss=kind==='boss'?D.BOSS_POOL.filter(x=>x.band===band)[k]:null;
 const seq=D.rollEncounterSeq(8,mulberry32(seed),{newBossRules:true,themes:r.activeThemes,forceBoss:boss?{[w]:boss.id}:null});
 if(kind==='post'&&w===1){
  const unit=D.OUTPOST_POOL[[0,4,5][Math.floor(seed/2311)%3]];
  seq.outpost[0]=unit.id;seq.outpostTraits[0]=unit.traits.slice();
 }
 const cfg=D.getStageEncounter(w,boss?'boss':'outpost',seq);
 if(boss){assert.equal(cfg.id,boss.id);return cfg}
 const stub={D};
 if(kind==='elite'){
  const ref=D.WAVE_CONFIG[w-1].outpost;
  Object.assign(cfg,{maxHp:ref.hp,heavyDmg:ref.heavyDmg,ultDmg:ref.heavyDmg,reward:ref.baseReward,hitMult:D.RHYTHM.outpostHitMult});
 }else k=D.OUTPOST_POOL.findIndex(t=>t.id===cfg.id);
 configure(stub,cfg,kind,k,true);
 return cfg;
}
function fight(state,cfg,lv,seed,proc,limit=99){
 const r=copy(state),s=new SimRun(G,{heroId:r.hero.id,themes:r.activeThemes,ascension:lv,ads:false,keys:r.roster.filter(h=>h.kind!=='starter').map(h=>h.id)});
 r.ascension=lv;s.run=r;s.D=Object.create(D);s.D.getStageEncounter=()=>copy(cfg);s.finishBattle=x=>x?'win':'lose';
 s.refreshEffectiveHero();r.squadHp=Math.round(.8*r.squadMaxHp);
 G.initDraw(seed);G.reseed(proc);s.startWaveBattle(r.wave,r.stage);
 const b=s.battle,ai=new StagePlayer();let st='continue',n=0;
 while(st==='continue'&&b.round<=limit){
  assert(++n<65);const a=ai.chooseBattleAction(s);
  st=a.type==='discard'?s.discard(a.uids):s.strike(a.slots);
 }
 assert(Number.isFinite(b.squadHp+b.bossHp));assert(limit<99||st!=='continue');
 return {r,b,won:st==='win'};
}
const recipes=breakdown.map(a=>a.slice(1).map(x=>x.split(' ')));
function partial(u,r){
 return recipes.some(([a,b,c,d])=>{
  const has=(x,z)=>z.some(y=>x.includes(y));
  const pair=(x,y,z)=>z.some((a,j)=>x.includes(a)&&z.some((b,k)=>k!==j&&y.includes(b)&&(a!==b||a==='t_disc_knife')));
  return pair(a,b,u)&&(has(c,r)||has(d,r))||pair(c,d,r)&&(has(a,u)||has(b,u));
 });
}
function classify(r){
 const u=r.roster.map(x=>x.id),a=r.relics.map(x=>x.id),{goals,flags}=judge(u,a);
 return matches(u,a)?'完整模板':flags.some(Boolean)?'指定核心':goals.length?'基本联动':partial(u,a)?'三件配合':'零散';
}
function tackle({i,shops,labels}){
 const raw=[],d=run(i,'flex',1,5,(j,r)=>raw[j]=r);
 assert.deepEqual(copy(d.shops),shops);
 const main=labels.includes('main'),rows=[],growth={},snaps=[];
 function key(h){return h.uid+'-'+h.id}
 function delta(ob,now,acc){for(const [k,v]of Object.entries(now||{}))if(Number.isFinite(v)&&!k.startsWith('@')&&v!==(ob?.[k]||0))acc[k]=(acc[k]||0)+v-(ob?.[k]||0)}
 for(let pos=0;pos<16;pos++){
  const r=raw[pos],w=r.wave,boss=pos%2===1,stage=r.stage;
  assert.equal(stage,boss?'boss':'outpost');
  const all=[...r.roster,...r.relics];
  for(const h of all){
   const x=growth[key(h)]??={atk:0,fx:{}};
   if(h.kind)h.atk+=x.atk;
   const fx=h.fx||h.state;
   for(const [k,v]of Object.entries(x.fx))fx[k]=(fx[k]||0)+v;
  }
  const draw=17737+i*2311+pos*131;
  if(main||boss&&labels.some(x=>x.startsWith(w+'-'))){
   const group=classify(r),tag=labels.filter(t=>t.startsWith(w+'-')).map(x=>x.slice(2));
   const snapshot={i,w,stage,main,group,tag,h:r.hero.name,g:r.gold,units:r.roster.map(x=>[x.shortName,x.atk,x.weaponRune,x.soulSeal,x.fx]),relics:r.relics.map(x=>[x.shortName,x.state]),evo:r.heroEvolutions.map(x=>x.name),slots:r.slotLevels};
   snaps.push(snapshot);
   const test=(kind,k,reps)=>{
    const cfg=config(r,kind,k,draw+117*k);
    for(const lv of [0,5]){
     const counts=[0,0,0,0];
     for(let j=0;j<reps;j++){
      const {won,b}=fight(r,cfg,lv,draw+727*j,draw+321+k);
      counts[0]+=+won;counts[1]+=b.round;counts[2]+=Math.max(0,b.squadHp);counts[3]+=+(won&&b.round<=2);
     }
     rows.push([pos,lv,kind,cfg.name,reps,...counts]);
    }
   };
   if(boss)for(let k=0;k<8;k++)test('boss',k,labels.includes(w+'-完整三人五宝')?6:2);
   else{
    test('post',0,2);
    if(w>=2)for(let k=0;k<4;k++)test('elite',k+(w<=3?0:w<=6?4:8),1);
   }
  }
  if(pos===15||process.argv[2]==='opening')break;
  // Independent short probes only carry permanent gains. Leave the recorded shop path intact.
  const cfg=D.getStageEncounter(w,stage,r.encounterSeq);
  const {r:after}=fight(r,cfg,5,draw+35791,draw+9947,3);
  const dest=new Map([...after.roster,...after.relics].map(h=>[key(h),h]));
  for(const h of all){
   const x=growth[key(h)],t=dest.get(key(h));assert(t);
   if(h.kind)x.atk+=t.atk-h.atk;
   delta(h.fx||h.state,t.fx||t.state,x.fx);
  }
 }
 return {i,rows,snaps};
}
if(process.argv[2]==='opening'){
 const results=[];
 for(let j=0;j<8;j++)for(const job of JSON.parse(fs.readFileSync(out+j+'.json')))if(job.labels.includes('main'))results.push(tackle(job));
 fs.writeFileSync(out+'opening.json',JSON.stringify(results));process.exit();
}
const j=process.argv[2],jobs=JSON.parse(fs.readFileSync(out+j+'.json')),dest=out+j+'.jsonl';
const t=Date.now();let count=0;
fs.writeFileSync(dest,'');
for(const job of jobs.slice(0,+process.argv[3]||jobs.length)){
 const data=tackle(job);count+=data.rows.reduce((n,r)=>n+r[4],0);
 fs.appendFileSync(dest,JSON.stringify(data)+'\n');console.log(job.i,count,(Date.now()-t)/1000);
}
