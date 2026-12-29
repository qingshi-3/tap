// Group by completion time. Keep whole observations and count each at most once.
'use strict';
const assert = require('node:assert/strict');
const d = JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8'));
const {origin,windowMs,rows} = d.extra;
const until=origin+windowMs;
assert.equal(d.name,'soak');
assert.equal(d.errors.length,0);
assert.equal(rows.length,d.sections.length);
assert(d.end[0]>=until && d.summary.foreground && d.vis.every(x=>x[1]==='visible'));
assert([d.begin,d.end,...d.sections.flatMap(s=>[s.start,s.end])].every(t=>t[1]===d.begin[1] && t[2]==='visible'));
if(d.hupu)assert(d.marks.length===1 && d.marks[0]<=d.begin[0]);
const ranges = ns => ns.length ? [Math.min(...ns),Math.max(...ns)] : null;
const median = ns => {
  if(!ns.length)return null;
  ns.sort((a,b)=>a-b);
  return Math.round((ns[(ns.length-1)>>1]+ns[ns.length>>1])/2);
};
const bins=[];
for(let a=origin;a<until;a+=300000){
  const b=Math.min(until,a+300000);
  const inSlot=t=>a<t && t<=b;
  const completed=rows.filter(r=>inSlot(origin+r.ms));
  const samples=completed.flatMap(r=>r.sample?[r.sample]:[]);
  const elapsed={};
  for(const name of ['summon','chain','status']){
    elapsed[name]=median(d.sections.flatMap((s,i)=>inSlot(origin+rows[i].ms)&&rows[i].name===name?[s.end[0]-s.start[0]]:[]));
  }
  const gaps=d.frames.filter(([x,y])=>x>=origin&&inSlot(y)&&y-x>50);
  const blocks=d.tasks.filter(([x,v])=>x>=origin&&inSlot(x+v));
  bins.push({endSeconds:Math.round((b-origin)/1000),completed:completed.length,elapsed,
    long:gaps.length,excess:Math.round(gaps.reduce((n,[x,y])=>n+y-x-50,0)),
    blocking:Math.round(blocks.reduce((n,[,v])=>n+Math.max(v-50,0),0)),
    samples:samples.length,heapMiB:ranges(samples.map(s=>+(s.usedSize/1048576).toFixed(1))),
    live:ranges(samples.map(s=>s.live)),listeners:ranges(samples.map(s=>s.jsEventListeners))});
}
assert.equal(bins.reduce((n,b)=>n+b.long,0),d.summary.long);
console.log(JSON.stringify({chrome:d.chrome,rate:d.rate,quality:d.quality,summary:d.summary,
  completed:rows.filter(r=>r.ms<=windowMs).length,includingLast:rows.length,bins},null,2));
