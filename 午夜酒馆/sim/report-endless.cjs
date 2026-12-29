// node sim/report-endless.cjs scratch/endless
const fs=require('fs'), assert=require('node:assert/strict'),path=require('path');
const G=require('./lib/loadGame').loadGame({seed:1}),{D}=G;
const builds=[...require('./lib/endless-defense.cjs'),...require('./lib/endless-other.cjs')];
const dir=process.argv[2]||'scratch/endless';
const read=(...names)=>names.flatMap(n=>fs.readFileSync(path.join(dir,n),'utf8').trim().split('\n').map(s=>JSON.parse(s)));
const order=a=>a.sort((x,y)=>x.seed-y.seed);
const select=(data,id)=>{const rows=order(data.filter(r=>r.id===id));assert.deepEqual(rows.map(x=>x.seed),[1,2,3,4,5,6,7,8]);return rows};
const original=read('orig','orig2').filter(r=>r.id!=='poison_carry').concat(read('olddeep'));
const tuned=read('tuned','tuned2').filter(r=>r.id!=='poison_carry').concat(read('deep'));
const median=values=>{const a=[...values].sort((a,b)=>a-b);return (a[3]+a[4])/2};
const mean=values=>(values.reduce((a,b)=>a+b,0)/values.length).toFixed(2);
const stat=rows=>median(rows.map(r=>r.cleared));
const table=(headers,rows)=>'<div><table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const bars=n=>'<span style="--w:'+2*n+'%">'+n+'</span>';
const summary=builds.map(b=>{
 const a=select(original,b.id),t=select(tuned,b.id);
 const last=t.map(x=>x.battles.at(-1));
 const caps=last.filter(x=>x.hpOut>0&&x.round===16).length;
 const early=t.flatMap(x=>x.battles.filter(y=>y.f<=10));
 const numbers=t.map(x=>x.cleared);
 const row=[b.name,stat(a),stat(t),Math.min(...numbers)+' – '+Math.max(...numbers),mean(early.map(x=>x.round)),caps+'/8',numbers.join(' · ')];
 console.log(row.join(' '));row[2]=bars(row[2]);return row;
}).sort((x,y)=>y[1]-x[1]);
const story=read('story','storyvariants','story80');
const test=(power,route,skip)=>{
 const runs=story.filter(x=>x.power===power&&x.route===route&&x.skip===skip);
 assert.equal(runs.length,8);
 const fights=runs.flatMap(x=>x.battles.filter(y=>y.stage==='boss'&&y.wave>=7));
 return [fights.filter(y=>y.win&&y.round===1).length+'/'+fights.length,mean(fights.map(y=>y.round)),runs.filter(x=>x.win).length+'/8'];
};
const routeNames={A:'蔓延 50%',B:'淬炼',off:'关闭三阶',quarter:'蔓延 25%',cap:'最多带 200 层',soft:'超出 200 的部分保留两成',cap80:'最多带 80 层'};
const tests=Object.entries(routeNames).map(([key,name])=>{
 const rows=key==='A'?select(tuned,'poison_carry'):['B','off'].includes(key)?null:select(read(key),'poison_carry');
 const row=[name,...test('carry',key,true),...test('lean',key,true).slice(0,2),rows?stat(rows):'—'];
 console.log(row.join(' '));return row;
});
const normal=['carry','temper','lean'].flatMap((power,i)=>[false,true].map(skip=>[['引爆','转攻','精简'][i],skip?'跳过':'照打',...['A','B','off'].flatMap(route=>test(power,route,skip).slice(0,2))]));
console.log(normal);
const roster=builds.map(b=>[b.name,G.HEROES.find(x=>x.id===b.hero).name+' '+b.route,b.deck.map((id,i)=>D.ALL_HERO_MAP[id].name.split('· ').at(-1)+(b.seals[i]?'〔'+D.getInscription(b.seals[i]).name+'〕':'')).join('、'),b.relics.map(id=>D.RELICS.find(r=>r.id===id).name.split('· ').at(-1)).join('、'),b.mods.map(id=>D.SLOT_MOD_MAP[id].name).join('、')]);
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>王女远征队 · 无尽与蔓延测试</title><style>
body{background:#15141e;color:#eee7da;font:16px/1.65 system-ui;margin:auto;max-width:1160px;padding:4vw}h1,h2{color:#ffd88b}h2{margin:42px 0 10px}p{color:#ccc4ca;max-width:950px}div{overflow:auto}table{border-collapse:collapse;width:100%;background:#1e1b27;font-size:15px}th,td{text-align:left;white-space:nowrap;padding:10px 12px;border-bottom:1px solid #42394a}th{color:#eabf7d;background:#322635}td:first-child{color:#ffe9b9}tr:hover{background:#322e3d}span{display:block;min-width:130px;background:linear-gradient(to right,#25615c var(--w),transparent var(--w));padding:1px 6px}div:last-child td:nth-child(n+3){white-space:normal;min-width:175px}div:last-child td:nth-child(3){min-width:320px}strong{color:#9ad6ce}</style>
王女远征队　/　战斗模拟　·　标准难度<h1>无尽层数与蔓延强度</h1>
<p>同一批 8 个种子，保持敌人顺序和每层初始随机种子一致。每套 8 名队员、5 件秘宝、4 枚铭文，三阵位各有 1 条强化。满血、10 金、无广告复活、起始无上场遗留毒。每次进店假设可按价格买一次随机阵位强化，依次强化三个位置，固定卡组和秘宝，不接额外悬赏。用于比较成型后的战力，未模拟抽齐概率和自由购物。</p>
<h2>01　每套阵容能打过多少层</h2><p>按已击败的无尽首领数统计。中位数取第 4、5 名平均，每行最右按种子 1–8 列出。超时为第 16 回合仍存活但未击杀。前十层只统计实际出战场次。</p>
${table(['成型阵容','原案中位','调整后中位','调整后范围','前十层均回合','超时','调整后各次成绩'],summary)}
<p>第三档首领每八层洗牌一次，使用其自身特性。每五层额外加 12% 生命及对应防御参数。两版保留主线攻击逐次增长与战后 30% 基础休整。下表为每层复合增幅。</p>
${table(['层数','原生命','调整后生命','原攻击','调整后攻击'],[['1–5','10%','8%','3%','3%'],['6–10','16%','12%','5%','4%'],['11–15','22%','19%','6%','6%'],['16–20','22%','26%','6%','8%'],['21–25','28%','36%','8%','10%'],['26–30','28%','46%','8%','12%'],['31+','32%','46%','10%','12%']])}
<h2>02　主线有没有超标</h2><p>直接从第 6 章以指定阵容、满血开始，固定卡牌与装备，选择连续跳过或连续挑战前哨。第 6 章胜利后产生第一次继承。第 7、8 章合计 16 场首领战，比较首回合击杀和平均回合数。三种配置分别为下方的蔓延队、淬炼队、蔓延队用剑客、斥候、盾卫替换三张毒牌并只留前两件秘宝和两枚铭文。</p>
${table(['配置','前哨','蔓延首杀','均回合','淬炼首杀','均回合','无三阶首杀','均回合'],normal)}
<h2>03　只改继承，保留单场叠毒</h2><p>主线均跳过前哨。无尽仅测试引爆队，继承上限只作用于下一场额外带入的层数，薇洛自带的 8 层另计。所有变体仅在模拟器比较。</p>
${table(['规则','引爆首回合击杀','均回合','打通末三章','精简首回合击杀','均回合','引爆无尽中位'],tests)}
<h2>04　成型阵容明细</h2>${table(['阵容','主将','队员与铭文','秘宝','阵位强化'],roster)}</html>`;
fs.writeFileSync(path.join(dir,'report.html'),html);
