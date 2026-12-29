// node sim/stage-report.cjs [reference directory] [growth directory] [output directory]
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {D}=require('./lib/loadGame').loadGame(),{profiles}=require('./lib/stage-builds.cjs');
const [main='scratch/stage-v2',alt='scratch/stage-growth',out='sim/reports/分章单战']=process.argv.slice(2);
const read=folder=>fs.readFileSync(path.join(folder,'results.jsonl'),'utf8').trim().split('\n').map(s=>JSON.parse(s));
const id=({t})=>[t.lv,t.wave,t.profile,t.g,t.rep].join('-'),a=read(main).sort((x,y)=>id(x).localeCompare(id(y))),b=read(alt),g=new Map(b.map(x=>[id(x),x]));
fs.mkdirSync(out,{recursive:true});
const labels=['偏缺','常规','顺手'];
const names={};for(const x of [...D.INSCRIPTIONS,...D.UNIT_UPGRADES,...Object.values(D.SLOT_MOD_MAP),...D.RELICS,...Object.values(D.ALL_HERO_MAP)])names[x.id]=x.shortName||x.name;
const name=x=>names[x]||x;
const pretty=s=>s.split('@').map(name).join(' → ');
const buys=l=>l.map(x=>x.shop+'店 '+x.buys.map(([kind,k,cost])=>pretty(String(k))+'('+cost+')').join('、')).join(' / ');
const trait=t=>t.map(x=>D.ENEMY_TRAITS[x].name).join('、');
const data=[],csv=[['难度','章','流派','主将','进化','运气','组内编号','商店种子','商店数','购物花费','当前金币','牌库','含替补在内的招募牌','秘宝','命中核心','铭文','成长投资等级','购买顺序与花费','敌人','类型','词缀与被动','胜负','回合','开局生命','剩余生命','敌方生命','剩余敌方生命','换牌次数','首次冻结回合','蜕皮清毒层','成长估算后胜负']];
const seen=new Set(),paired=new Map(),ranked=new Map();
function summary(s){return [s.deck,s.relics,s.spent,s.gold,s.units,s.relicNames,s.keyNames,s.marks.map(x=>x.split('/').map(name).join(' · ')),s.evo,s.rain,s.cards.slice(1,8),s.steps,s.log.flatMap(l=>l.buys.filter(y=>['slot','upgrade'].includes(y[0])).map(y=>pretty(y[1])))];}
for(const x of a){
 const {t,rows:r,before:f,after:z}=x, y=g.get(id(x));
 assert(!seen.has(id(x)));seen.add(id(x));assert.equal(r.length,7);
 assert.equal(t.steps,2*(t.wave-1));assert.equal(z.steps,t.steps+1);
 assert.equal(f.cards.filter(v=>v==='追风剑客').length,1);
 assert.equal(f.deck,7+f.units.length);assert(f.relics<=5);
 for(const s of [f,z]){
   let cash=s.start;
   for(const l of s.log){assert.equal(cash,l.entry);cash+=l.base+l.bonus+l.interest+l.extra-l.rainSpent-l.spent;assert.equal(cash,l.left);assert(cash>=0)}
   assert.equal(cash,s.gold);
 }
 if(y){assert.deepEqual(y.t,t);assert.deepEqual(y.before.log,f.log);assert.deepEqual(y.after.log,z.log);assert.deepEqual(y.rows.map(o=>o.enemy),r.map(o=>o.enemy))}
 const k=[t.wave,t.profile,t.rep,t.lv].join('/'), opponents=JSON.stringify(r.map(o=>[o.enemy,o.traits]));
 if(paired.has(k))assert.equal(paired.get(k),opponents);paired.set(k,opponents);
 const key=[t.profile,t.wave,t.lv].join('/');if(!ranked.has(key))ranked.set(key,new Set());const ranks=ranked.get(key);assert(!ranks.has(t.seed));ranks.add(t.seed);
 const mm=[];
 r.forEach((e,j)=>{
   const s=j===6?z:f;
   assert([0,1].includes(e.win)&&e.start===80&&e.round>=1&&e.round<=16);
   if(e.enemy==='金盾禁卫')assert(!e.freezeT||e.freezeT>=3);
   const label=trait(e.traits);
   csv.push([t.lv,t.wave,x.team,s.hero,s.evo.join('、'),t.g,t.rep+1,t.seed,s.steps,s.spent,s.gold,s.deck,s.units.join('、'),s.relicNames.join('、'),s.keyNames.join('、'),s.marks.join('、'),s.rain,buys(s.log),e.enemy,e.kind,label,e.win,e.round,e.start,e.end,e.bossHP,e.left,e.swaps,e.freezeT,e.shed,y?.rows[j].win??'']);
   mm.push([e.enemy,e.win,e.round,e.end,Math.round(100*e.left/e.bossHP),label,e.swaps,e.freezes,e.shed]);
 });
 data.push([t.lv,t.wave,t.profile,labels.indexOf(t.g),t.rep,t.seed,summary(f),summary(z),mm,y?.rows.map(e=>e.win)??null]);
}
if(!process.env.PARTIAL){assert.equal(a.length,5040);assert.equal(b.length,720);assert.equal(data.filter(x=>x[9]).length,720);assert.equal(ranked.size,126);for(const v of ranked.values())assert.equal(v.size,40)}
const toCSV=rows=>'\ufeff'+rows.map(r=>r.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n');
fs.writeFileSync(path.join(out,'单战与购买记录.csv'),toCSV(csv));
const meta=profiles.map((p,i)=>[i===8?'金币雨':p.name,a.find(x=>x.t.profile===i)?.before.hero,p.keys.map(name)]);
const view=fs.readFileSync(path.join(__dirname,'lib/stage-report.html'),'utf8').replace('/*DATA*/',()=>JSON.stringify(data)).replace('/*TEAMS*/',()=>JSON.stringify(meta));
fs.writeFileSync(path.join(out,'分章强度对照.html'),view);
console.log(a.length,b.length,seen.size,paired.size,ranked.size);
const avg=(r,f)=>r.reduce((s,x)=>s+f(x),0)/r.length;
const rate=(r,cols)=>avg(r,x=>avg(cols,k=>x.rows[k].win)*100).toFixed(1);
const middle=l=>{l=l.slice().sort((a,b)=>a-b);return (l[Math.floor((l.length-1)/2)]+l[Math.floor(l.length/2)])/2};
const elites=[2,3,4,5],sets=[[0],[1],elites,[6]];
const byWave=[['难度','章','档位','阵容数','商店数','累计花费中位数','牌库中位数','秘宝中位数','余额中位数','原前哨胜率%','新前哨胜率%','精英胜率%','首领胜率%','普通平均净掉血','精英平均净掉血']];
const byBuild=[['难度','章','档位','流派','阵容数','原前哨胜率%','新前哨胜率%','精英胜率%','首领胜率%','养成后精英胜率%','养成后首领胜率%']];
const byEnemy=[['难度','章','档位','敌人','战斗数','胜率%','净掉血','回合数','三回合内胜%']];
for(const level of [0,5])for(let w=2;w<=8;w++)for(const band of labels){
 const rows=a.filter(x=>x.t.wave===w&&x.t.lv===level&&x.t.g===band);if(!rows.length)continue;
 const head=[level,w,band];
 byWave.push([...head,rows.length,2*w-2,...['spent','deck','relics','gold'].map(k=>middle(rows.map(o=>o.t[k]))),...sets.map(c=>rate(rows,c)),...[[1],elites].map(ids=>avg(rows,x=>avg(ids,i=>x.rows[i].loss)).toFixed(1))]);
 for(let j=0;j<profiles.length;j++){
  const r=rows.filter(o=>o.t.profile===j);if(!r.length)continue;
  const u=r.map(x=>g.get(id(x))).filter(Boolean);
  byBuild.push([...head,meta[j][0],r.length,...sets.map(c=>rate(r,c)),...(u.length===r.length?[rate(u,elites),rate(u,[6])]:['',''])]);
 }
 for(const index of elites)byEnemy.push([...head,rows[0].rows[index].enemy,rows.length,rate(rows,[index]),avg(rows,o=>o.rows[index].loss).toFixed(1),avg(rows,o=>o.rows[index].round).toFixed(1),avg(rows,o=>o.rows[index].round<=3?100*o.rows[index].win:0).toFixed(1)]);
}
for(const [file,rows] of [['章节与预算',byWave],['九种阵容',byBuild],['精英强度',byEnemy]])fs.writeFileSync(path.join(out,file+'.csv'),toCSV(rows));
