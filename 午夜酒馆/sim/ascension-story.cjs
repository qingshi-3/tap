// node sim/ascension-story.cjs 2  # two common seeds per hero and level
// node sim/ascension-story.cjs summary  # only wholly complete paired grids
'use strict';
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const fs=require('node:fs'),out='scratch/asc-study/story';
const teams=[
 ['换牌','03','discard frost poison'],['毒','07','poison discard frost'],['盾','02','frost hand discard'],
 ['极寒','06','frost poison hand'],['留手','04','hand frost discard'],['献祭','05','summon hand blood'],
 ['燃血','11','blood summon discard'],['奇运','12','dice hand discard'],['连击','01','discard hand frost']
];
const old=[[1,1.15,1.18,1.26,1.32,1.35],[1,1,1,1.1,1.1,1.15]];
const B=[[1,1.15,1.25,1.4,1.6,1.9],[1,1,1.05,1.1,1.15,1.25]];
if (isMainThread && process.argv[2]==='summary') {
 const all=fs.readFileSync(out+'.jsonl','utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s));
 const seeds=[...new Set(all.map(r=>r.seed))].filter(seed=>teams.every(([name])=>[0,1,2,3,4,5].every(lv=>all.some(r=>r.name===name&&r.seed===seed&&r.lv===lv))));
 const rows=all.filter(r=>seeds.includes(r.seed));
 if(!rows.length)throw Error('No complete grid yet');
 function stats(pairs) {
  const n=pairs.length;
  const sum=(fn)=>pairs.reduce((s,r)=>s+Number(fn(r)),0);
  const mean=fn=>+(sum(fn)/n).toFixed(3);
  const res={n};
  for(const k of ['current','B']){
   res[k]={wins:sum(r=>r[k].won),meanChapters:mean(r=>r[k].depth),ring:sum(r=>r[k].ring),ringWins:sum(r=>r[k].ring&&r[k].won),lowFit:sum(r=>r[k].pieces<2),meanPieces:mean(r=>r[k].pieces)};
  }
  return {...res,more:sum(r=>r.B.depth>r.current.depth),less:sum(r=>r.B.depth<r.current.depth)};
 }
 const byLevel=Object.fromEntries([0,1,2,3,4,5].map(lv=>[lv,stats(rows.filter(r=>r.lv===lv))]));
 const byTeam=Object.fromEntries(teams.map(([name])=>[name,stats(rows.filter(r=>r.name===name))]));
 const grid=[['种子','主将','起始方向','进阶','现版过章','B过章','现版持环','B持环','现版相关组件','B相关组件']];
 for (const r of rows.sort((x,y)=>x.seed-y.seed||x.lv-y.lv||x.heroId.localeCompare(y.heroId))) {
  grid.push([r.seed,r.heroId,r.name,r.lv,r.current.depth,r.B.depth,+r.current.ring,+r.B.ring,r.current.pieces,r.B.pieces]);
 }
 fs.writeFileSync(out+'-paired.csv','\ufeff'+grid.map(row=>row.join(',')).join('\n')+'\n');
 const report={seeds,old,B,teams,byLevel,byTeam,all:stats(rows),changed:stats(rows.filter(r=>r.lv>=2)),notes:'三主题自然开局，非指定成型构筑。lowFit 为结算时非初始的相关单位和秘宝合计少于两件。盾和连击用说明关键词近似，其他按主题标签。环指结算时持有衔尾金环。0、1阶相同复用，2到5阶配对。'};
 fs.writeFileSync(out+'-summary.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({byLevel,all:report.all,changed:report.changed}));
} else if (!isMainThread) {
 const G=require('./lib/loadGame').loadGame({seed:1}),{SimRun}=require('./lib/flow'),{HeuristicAI}=require('./lib/ai');
 parentPort.on('message',({seed,lv,i})=>{
  const [name,h,t]=teams[i], themes=t.split(' '),heroId='hero_'+h;
  function play([hp,dmg]){
   G.reseed(seed);
   const sim=new SimRun(G,{_seed:seed,ascension:lv,themes,heroId,ads:false});
   sim.getAscension=l=>({lv:l,hpMult:hp[l],dmgMult:dmg[l],rerollCost:l<2?3:4,handDelta:0,discardDelta:0,curseCards:Math.max(0,l-3)});
   const r=sim.play(new HeuristicAI({topK:3,discardSamples:1}));
   const units=sim.run.roster,rels=sim.run.relics;
   const fits=x=>name==='盾'?/护盾|壁垒/.test(x.desc)||x.weaponRune==='w_iron':name==='连击'?/再动|额外出手|多行动|再出手|补砍/.test(x.desc):String(x.theme).split('+').includes(themes[0]);
   const pieces=units.filter(u=>!u.id.startsWith('st_')&&fits(u)).length+rels.filter(fits).length;
   return {won:r.won,depth:r.wavesCleared,death:r.deathWave,stage:r.waves.at(-1)?.stage,ring:r.relics.includes('r_loop_ring'),pieces,relics:r.relics,units:units.map(u=>u.id),evos:r.evos.map(e=>e.chosen)};
  }
  const current=play(old);
  parentPort.postMessage({name,seed,lv,themes,heroId,current,B:lv<2?current:play(B)});
 });
} else {
 const queue=[],rows=[],n=+(process.argv[2]||1),start=Date.now();
 if (!Number.isInteger(n)||n<1) throw Error('Expected positive number of seeds');
 fs.mkdirSync('scratch/asc-study',{recursive:true});
 for(let s=0;s<n;s++)for(const lv of [5,0,2,4,3,1])teams.forEach((_,i)=>queue.push({i,lv,seed:7123+s}));
 fs.writeFileSync(out+'.jsonl','');
 for(let j=0;j<3;j++){
  const worker=new Worker(__filename);
  const next=()=>queue.length?worker.postMessage(queue.shift()):worker.terminate();
  worker.on('message',r=>{rows.push(r);fs.appendFileSync(out+'.jsonl',JSON.stringify(r)+'\n');
   console.log(rows.length, r.name,r.lv,r.current.depth,r.B.depth,Math.round((Date.now()-start)/1000));next()});next();
 }
}
