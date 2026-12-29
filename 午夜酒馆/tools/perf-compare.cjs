// Compare matched foreground windows. Input pairs: baseline.json candidate.json [baseline.json candidate.json ...].
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const files=process.argv.slice(2);
assert(files.length>=2 && files.length%2===0);
const groups=[[],[]];
let config;
files.forEach((file,i)=>{
  const d=JSON.parse(fs.readFileSync(file,'utf8'));
  const s=d.summary;
  assert(['focus','idle','packs','combat','peak','frost'].includes(d.name) && s.ms===d.extra.windowMs && s.ms>=10000);
  assert(s.foreground && s.frames>0 && !d.errors.length && d.begin[2]==='visible' && d.end[2]==='visible');
  assert(d.vis.every(x=>x[1]==='visible'));
  if(d.hupu)assert(d.marks.length===1 && d.marks[0]<=d.begin[0]);
  for(const t of [d.end,...d.sections.flatMap(x=>[x.start,x.end])])assert.equal(t[1],d.begin[1]);
  const settings=[d.hupu,d.name,d.chrome,d.rate,d.quality,d.begin[1],s.ms,d.sections.map(x=>x.label)];
  if(d.name==='combat'||d.name==='frost'){
    assert(d.extra.rows.length===d.cycles*(d.name==='frost'?1:3));
    const slot=s.ms/d.extra.rows.length;
    d.sections.forEach((section,index)=>{
      assert(Math.abs(section.start[0]-d.extra.origin-index*slot)<120,'错过战斗开始时间');
      assert(section.end[0]<=d.extra.origin+(index+1)*slot,'战斗超出对照窗口');
    });
    settings.push(d.extra.rows.map(r=>[r.name,r.bossHp,r.squadHp,r.round,r.phase,r.events,r.frost,r.retrigger,r.ghost,r.exhausted]));
    s.hudMs=+d.extra.rows.reduce((n,r)=>n+r.hudMs,0).toFixed(1);
    s.cards=d.extra.rows.reduce((n,r)=>n+r.cardsCreated,0);
    s.progress=d.extra.rows.reduce((n,r)=>n+r.writes['bt-wave-pips'],0);
  }
  if(d.name==='peak'){
    const r=d.extra;
    settings.push([r.events,r.strikeEvents,r.hp,r.hpText,r.poison,r.frost,r.shield]);
    s.hudMs=+r.hudMs.toFixed(1);
    s.progress=r.progress;
  }
  if(!config)config=settings;
  assert.deepEqual(settings,config,'场景、浏览器、画质、时长或输入不一致');
  groups[i%2].push(s);
});
function median(a){
  a.sort((x,y)=>x-y);
  return (a[(a.length-1)>>1]+a[a.length>>1])/2;
}
const [before,after]=groups.map(g=>Object.fromEntries(['long','excess','blocking','hudMs','cards','progress'].filter(k=>k in g[0]).map(k=>[k,median(g.map(s=>s[k]))])));
const warnings=['excess','blocking'].filter(k=>after[k]-before[k]>Math.max(50,before[k]*.15));
console.log(JSON.stringify({config,pairs:groups[0].length,before,after,warnings},null,2));
if(warnings.length)process.exitCode=1;
