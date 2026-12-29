'use strict';
const fs=require('fs'),zlib=require('zlib'),path=require('path'),assert=require('node:assert/strict');
const {judge,breakdown}=require('./lib/market-criteria.cjs');
const variants=Object.values({...require('./lib/ceiling-left.cjs'),...require('./lib/ceiling-right.cjs')});
const {D,HEROES}=require('./lib/loadGame').loadGame();
const db=Object.fromEntries([...D.SHOP_HEROES,...D.RELICS,...D.CONTRACTS,...D.INSCRIPTIONS,...D.UNIT_UPGRADES,...HEROES].map(x=>[x.id,x]));
const name=id=>db[id]?.shortName||db[id]?.name||id;
const themes={discard:'换牌',poison:'剧毒',frost:'冰霜',hand:'留手',summon:'献祭',dice:'奇运',blood:'燃血'};
const need={剧毒:'poison',换牌:'discard',冰盾:'frost',冻结:'frost',留手:'hand',献祭:'summon',燃血:'blood',奇运:'dice',追击:'',冰毒:'frost poison',毒刀:'poison discard',冰刀:'frost discard',盾阵再动:'frost',高攻再动:''};
const modes={thin:'优先精简牌组',pivot:'主动找第二套',hold:'第三章起强追',flat:'取消单品偏好',fixed:'开局强追一派',lock:'两章后强追',flex:'全程看货',save:'蓄息再花',soft:'两章后偏好一派',low:'无速胜金',high:'满速胜金',normal:'标准难度'};
const flags=['换牌三件','三件加四芒星链','剧毒四件','冰毒五件','燃血六件','第3章前持有追击牌且末章带战狂印','完整三人五宝','飞刀早到且末章持有换牌三件','早刀且末章三件加四芒星链'];
const where=process.argv[2]||'scratch/market/v3',out=process.argv[3]||'sim/reports/独立经营实测';
fs.mkdirSync(out,{recursive:true});
const write=(file,x)=>fs.writeFileSync(path.join(out,file),x);
const csv=(file,rows)=>write(file,'\ufeff'+rows.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n');
const pct=(x,n)=>n?(100*x/n).toFixed(2)+'%':'—';
const count=(a,k,n=1)=>a[k]=(a[k]||0)+n;
const totals={},pairs={},byGoal={},byHero={},special={},shifts={},seen=new Set(),trajectory=[],allRows=[],templates={};
let example;
const slices={},deckCuts={},freq={};
const route=x=>x==='r_disc_double'?'discard':db[x]?.theme;
function directions(s){
 const u=s.u.map(route),r=s.r.map(route);
 return Object.keys(themes).filter(t=>u.includes(t)&&r.includes(t));
}
function pivot(d,gs){
 const a=d.shops[3],b=d.shops[4],last=d.shops.at(-1);
 const dirs=directions(b);
 if(dirs.length!==1||!directions(a).includes(dirs[0]))return;
 const from=dirs[0];
 const c=gs.filter(x=>need[x[0]]).map(x=>[need[x[0]].split(' '),x]);
 const kept=c.some(([ts])=>ts.includes(from));
 const hit=c.find(([ts,[,x,y,...rs]])=>!ts.includes(from)&&[x,y].some(h=>!b.u.includes(h))&&rs.some(t=>!b.r.includes(t)));
 const sold=d.shops.slice(5).some(s=>s.log.some(l=>l.startsWith('-')&&route(l.slice(1))===from&&b.r.includes(l.slice(1))));
 return {from,kept,to:hit?.[1][0],sold,lost:!directions(last).includes(from)};
}
function record(d,mode){
 const last=d.shops[14],summary=[];
 let interest=0,spent=0,bought=0,sales=0,rolls=0;
 const firstKnife=d.shops.findIndex(s=>s.u.includes('t_disc_knife'));
 for(const [j,s] of d.shops.entries()){
  interest+=s.interest;spent+=s.spent;bought+=s.bought;sales+=s.sales;rolls+=s.rolls;
  if(j%2)continue;
  const chapter=1+j/2,t=(totals[mode]??=Array.from({length:8},()=>({})))[chapter-1];
  const {goals,flags:f}=judge(s.u,s.r);
  const titles=[...new Set(goals.map(x=>x[0]))],hit=Number(!!titles.length);
  const compact=Number(s.deck<=12&&goals.some(([,a,b])=>s.ins.includes(a)||s.ins.includes(b)));
  summary.push(hit);
  const single=Number(titles.some(x=>/^[a-z]+$/.test(need[x])));
  const mix=Number(titles.some(x=>need[x].includes(' ')));
  const general=Number(titles.some(x=>!need[x]));
  for(const [k,v] of Object.entries({n:1,hit,compact,single,mix,general,deck:s.deck,relic:s.r.length,units:s.u.length,interest,spent,rolls,sales,bought,gold:s.g}))count(t,k,v);
  if(mode==='flex'){
   for(const [key,cond] of Object.entries(need)){
    if(cond&&!cond.split(' ').every(x=>d.themes.includes(x))){assert(!titles.includes(key),key);continue}
    const a=byGoal[key]??={n:0,h:Array(8).fill(0)};
    if(j===14)a.n++;
    if(titles.includes(key))a.h[chapter-1]++;
   }
   const h=byHero[d.heroId]??={n:0,h:Array(8).fill(0),knife:0,chain:0};
   if(j===14){h.n++;h.knife+=f[0];h.chain+=f[1]}
   h.h[chapter-1]+=hit;
  }
  if(j===14){
   const splits=deckCuts[mode]??={};
   for(const n of [9,10,11,12,13,14,20]){
    const a=splits[n]??={n:0,hit:0};
    if(s.deck<=n){a.n++;a.hit+=hit}
   }
   const f0=freq[mode]??={};
   for(const [key,cond] of Object.entries(need)){
    if(cond&&!cond.split(' ').every(x=>d.themes.includes(x)))continue;
    const a=f0[key]??={n:0,v:0};
    a.n++;a.v+=Number(titles.includes(key));
   }
   const early=firstKnife>=0&&firstKnife<4;
   const exact=variants.filter(x=>x.units.every(y=>s.u.includes(y))&&x.relics.every(y=>s.r.includes(y)));
   if(mode==='flex')for(const v of exact)count(templates,v.title);
   const stats=[...f,Number(d.shops[3].u.includes('c_shadow_follow')&&s.frenzy),Number(!!exact.length),Number(early&&f[0]),Number(early&&f[1])];
   const conditions=['discard','discard','poison','frost poison','blood','','','discard','discard'];
   stats.forEach((v,i)=>{
    const a=(special[mode]??={})[flags[i]]??={n:0,v:0};
    if(!conditions[i]||conditions[i].split(' ').every(x=>d.themes.includes(x))){a.n++;a.v+=v}else assert(!v);
   });
   const p=pivot(d,goals),a=shifts[mode]??={n:0,kept:0,change:0,sold:0,parallel:0,other:0,lost:0};
   if(p){
    a.n++;
    if(p.to&&!p.kept){a.change++;if(p.sold)a.sold++;if(p.lost)a.lost++}
    else if(p.kept&&p.to)a.parallel++;
    else if(p.kept)a.kept++;
    else a.other++;
   }
   if(mode==='flex'){
    if(p?.to&&p.sold&&p.lost&&!p.kept&&titles.length===1&&need[p.to].length&&!need[p.to].includes(' ')&&!example&&d.heroId!=='hero_10')example={d,p};
    allRows.push([d.i,name(d.heroId),d.themes.map(t=>themes[t]).join('、'),...summary,titles.join('、'),p?themes[p.from]:'',p?.to&&!p.kept?p.to:'',p?.sold?'是':'',s.deck,s.u.map(name).join('、'),s.r.map(name).join('、'),interest,sales,rolls,s.g]);
   }
  }
 }
 return summary;
}
for(const file of fs.readdirSync(where).filter(f=>f.endsWith('.jsonl.gz')).sort()){
 const lines=zlib.gunzipSync(fs.readFileSync(path.join(where,file))).toString().trim().split('\n');
 for(const line of lines){
  const data=JSON.parse(line),i=data.flex.i;
  assert(!seen.has(i));seen.add(i);
  const results={};
  for(const [mode,d] of Object.entries(data)){
   assert.equal(d.i,i);assert.equal(d.shops.length,15);
   results[mode]=record(d,mode);
  }
  const early=pivot(data.flex,[]);
  const slice=early?'已有同向队员和秘宝':'其余';
  for(const [m,list] of Object.entries(results))if(m!=='flex'){
   const bin=(slices[slice]??={})[m]??=[0,0,0,0];
   bin[2*results.flex[7]+list[7]]++;
   const a=pairs[m]??=Array.from({length:8},()=>[0,0,0,0]);
   list.forEach((v,j)=>a[j][2*results.flex[j]+v]++);
  }
 }
}
for(let i=0;i<seen.size;i++)assert(seen.has(i));
const result={deckCuts,slices,freq,totals,pairs,byGoal,byHero,special,shifts,templates,example};
write('统计.json',JSON.stringify(result,null,2));
csv('转型对照.csv',[['策略','前期有方向','原方向满足','原方向和新方向同时满足','转到新方向','其中卖掉旧方向秘宝','其中旧联动拆散','其余'],...Object.entries(shifts).map(([m,a])=>[modes[m],a.n,a.kept,a.parallel,a.change,a.sold,a.lost,a.other])]);
csv('路线偏好敏感性.csv',[['策略','方向','适用局数','集齐局数','末章占比'],...Object.entries(freq).flatMap(([m,a])=>Object.entries(a).map(([k,x])=>[modes[m],k,x.n,x.v,pct(x.v,x.n)]))]);
csv('分章经营.csv',[['策略','首领前','样本数','满足','成型率','含单主题','含混搭','含通用','至多12张且关键队员带铭文','人数','非初始队员','秘宝','累计利息','余额','累计招募包','累计刷新','累计刷新费','累计售宝'],...Object.entries(totals).flatMap(([m,list])=>list.map((t,i)=>[modes[m],i+1,t.n,t.hit,...['hit','single','mix','general','compact'].map(k=>pct(t[k],t.n)),...['deck','units','relic','interest','gold','bought','rolls','spent','sales'].map(k=>(t[k]/t.n).toFixed(2))]))]);
const ch=Array.from({length:8},(_,i)=>'第'+(i+1)+'章');
csv('流派与主将.csv',[['类型','名称','合资格局数',...ch,'末章局数','换牌三件','再加四芒星链'],...[byGoal,byHero].flatMap((table,j)=>Object.entries(table).map(([key,a])=>[j?'主将':'路线',name(key),a.n,...a.h.map(x=>pct(x,a.n)),a.h[7],a.knife??'',a.chain??'']))]);
csv('指定组件.csv',[['策略','组件','集齐','可出现','按池','全局'],...Object.entries(special).flatMap(([m,table])=>Object.entries(table).map(([key,a])=>[modes[m],key,a.v,a.n,pct(a.v,a.n),pct(a.v,totals[m][7].n)]))]);
csv('全程看货逐局.csv',[['样本','主将','主题池',...ch,'末章路线','第三章已投入','改走','卖出早期同派秘宝','牌组总张数','最终非初始队员','最终秘宝','总利息','售宝次数','刷新次数','余额'],...allRows]);
csv('配对.csv',[['对照','章','均未满足','仅对照','仅全程看货','均满足','看货减对照百分点','95%区间下界','上界'],...Object.entries(pairs).flatMap(([m,list])=>list.map((row,j)=>{
 const n=row.reduce((a,b)=>a+b),delta=(row[2]-row[1])/n,err=1.96*Math.sqrt(((row[1]+row[2])/n-delta**2)/(n-1));
 return [modes[m],j+1,...row,...[delta,delta-err,delta+err].map(x=>(100*x).toFixed(2))];
}))]);
csv('配方.csv',[['路线','队员一','队员二','秘宝一','秘宝二','额外要求'],...breakdown.map(([k,...xs])=>[k,...xs.map(s=>s.split(' ').map(name).join('／')),'']),['冰毒',...['u_frz_chisel','u_poi_corroder','r_l2_deepchill','r_poi_spread','r_poi_keep'].map(name)]]);
if(example)csv('转型实例.csv',[['样本','商店序号','进店金币','离店金币','购入及操作（负号为售出）','当前非初始队员','当前秘宝'],...example.d.shops.map((s,j)=>[example.d.i,j+1,s.enter,s.g,s.log.map(x=>x.startsWith('-')?'-'+name(x.slice(1)):x==='pass'?'弃包':name(x)).join('、'),s.u.map(name).join('、'),s.r.map(name).join('、')])]);
console.log('N',seen.size,example?.d.i,templates);
for(const [key,list] of Object.entries(totals))console.log(key,list.map(t=>pct(t.hit,t.n)).join(' '),shifts[key].change);
