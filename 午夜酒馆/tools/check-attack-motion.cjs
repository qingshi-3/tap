#!/usr/bin/env node
'use strict';
// node tools/check-attack-motion.cjs。读实际图集清单（含替身），不依赖浏览器或写入存档。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {loadGame, GAME_ROOT} = require('../sim/lib/loadGame');
const {D, sandbox} = loadGame({seed:1});
for (const file of ['assets/duelyst/assets/manifest.js', 'js/attackMotion.js']) {
  vm.runInContext(fs.readFileSync(path.join(GAME_ROOT,file),'utf8'),sandbox,{filename:file});
}
const motion=sandbox.MT.AttackMotion;
const units=sandbox.MT.CONTENT.units.filter(t=>t.enabled!==false).map(t=>D.ALL_HERO_MAP[t.id]);
const enemies=(stage,pool)=>pool.map(t=>D.getStageEncounter(1,stage,{[stage]:[t.id]}));
const groups=[['队员',units],['前哨',enemies('outpost',D.OUTPOST_POOL)],['首领',enemies('boss',D.BOSS_POOL)]];
const forms=new Map();
for (const [label,group] of groups) {
  const used=new Set(), silhouettes=new Set();
  let ranged=0, support=0;
  for (const row of group) {
    const form=motion.profile(row.unitId,row.vfx,group!==units,row.id);
    assert.ok(!form.fallback && form.label, row.id+' '+row.unitId+' 尚无专门的攻击动作');
    assert.equal(typeof form.ranged,'boolean');
    if(row.ui?.noAttack) support++;
    else if(form.ranged) ranged++;
    if(label==='前哨') {
      const silhouette=row.unitId+'/'+form.kind;
      assert.ok(!silhouettes.has(silhouette),row.id+' 重复了同模型前哨的出手动作');
      silhouettes.add(silhouette);
    }
    if(!row.ui?.noAttack) used.add(form.kind);
    forms.set(row.id,form);
  }
  console.log(label+' '+group.length+' 项，'+used.size+' 种动作，远程 '+ranged+'，近战 '+(group.length-ranged-support)+'，辅助 '+support);
}
for(const [id,kind,distance] of [
  ['st_blade','cut',false],['st_guard','bash',false],['st_scout','breach',false],
  ['st_drummer','crush',false],['u_core_marker','arrow',true],['u_core_executioner','cleave',false],
  ['u_core_tactician','arrow',true],['u_dic_chaser','arrow',true],
  ['u_core_peddler','gun',true],['u_bld_medic','cannon',true],['u_hnd_mentor','fire',true],
  ['u_sac_acolyte','spin',false],['u_dic_astro','cross',false],['u_dic_stargazer','cross',false],
  ['u_poi_apothecary','spin',false],['u_frz_warden','cleave',false],['t_sac_lord','cleave',false],
  ['u_bld_martyr','reap',false],['t_poi_blood','pulse',true],['o_lizardvet','pulse',true],
  ['o_blighter','flurry',false],['o_kolossus','pulse',true],['b_umbra','bolt',true],['b_wraith','punch',false],
  ['b_chaosknight','column',true],['b_sandpanther','gun',true],['b_emp','column',true],
  ['o_spellblade','arrow',true],['o_sparrow','comet',true],['o_towershield','bash',false],
  ['o_rook','beam',true],['o_mechcannon','cannon',true],['b_invader','bolt',true]
]){
  assert.equal(forms.get(id).kind,kind,id);
  assert.equal(forms.get(id).ranged,distance,id);
}
for(const [id,stroke] of [
  ['u_sac_acolyte','low'],['u_dic_astro','return'],['u_dic_stargazer','return'],
  ['u_poi_apothecary','tail'],['u_frz_warden','sweep'],['t_sac_lord','plunge']
]){
  assert.equal(forms.get(id).stroke,stroke,id);
}

// 同一前哨模型可换动作；同动作、同色的不同模型，也要按图集的发力方向检查造型。
// 以绘制指令检验轮廓，不把换一个字段名或换色计为新的动作。
const direct=[...forms].filter(([id])=>!D.ALL_HERO_MAP[id]?.ui?.noAttack);
const kinds=new Set(direct.map(([,f])=>f.kind));
const styles=new Set(direct.map(([,f])=>[f.kind,f.stroke].join('/')));
const looks=new Set(direct.map(([,f])=>[f.kind,f.stroke,f.hue].join('/')));
console.log('共 '+forms.size+' 个模板，直接攻击者 '+direct.length+' 个，'+kinds.size+' 种动作，'+styles.size+' 种分支，含材质 '+looks.size+' 种。');

function context() {
  const stack=[];
  const calls=[];
  function record(type,...values) {
    if(!values.every(Number.isFinite)) throw Error(type+' 坐标无效 '+JSON.stringify(values));
    calls.push([type,...values]);
  }
  return {
    calls,globalAlpha:1,depth:()=>stack.length,
    save(){stack.push(this.globalAlpha);},
    restore(){assert.ok(stack.length,'重复 restore');this.globalAlpha=stack.pop();},
    createRadialGradient(...v){ record('glow',...v);return {addColorStop(){}}; },
    clearRect(...v){record('clear',...v);},
    translate(...v){record('move',...v);},scale(...v){record('scale',...v);},
    rotate(...v){record('rotate',...v);},lineTo(...v){record('line',...v);},
    fillRect(...v){record('rect',...v);},beginPath(){},closePath(){},fill(){},
    drawImage(layer,...v){record('composite',this.globalAlpha,...v);}
  };
}
const out=context(),brush=context(), layer={getContext:()=>brush};
sandbox.document={createElement(tag){assert.equal(tag,'canvas');return layer;}};
function draw(f,p) {
  out.calls.length=brush.calls.length=0;
  // 采用舞台 1 号位及首领坐标，分别覆盖左右两个绘制方向。
  const e=f.isEnemy, x=e?(f.ranged?941:733):(f.ranged?597:814);
  motion.draw(out,f,p,x,e?333:360,e?585:955,e?352:334);
  assert.equal(out.depth()+brush.depth(),0,'画布状态泄漏');
  assert.equal(out.globalAlpha,1);
  if(p<=0||p>=1) {
    assert.equal(out.calls.length+brush.calls.length,0,'首尾必须全空');
    return;
  }
  assert.equal(brush.calls[0][0],'clear');
  assert.deepEqual(brush.calls[2],['scale',e?-1:1,1]);
  assert.equal(out.calls.length,1);
  if(p===.5) {
    assert.ok(brush.calls.length>4,'命中帧缺少图形 '+f.label);
    assert.equal(out.calls[0][1],1);
  }
}

for (const [,form] of direct) {
  for (const p of [0,.17,.344,.461,.5,.604,.77,.966,1]) draw(form,p);
  draw({...form,muted:true},.61);
  assert.ok(out.calls[0][1]<.2,'主将覆盖时普攻需要淡出');
}
function geometry(id) {
  const form=forms.get(id);
  assert.ok(form,id);
  return [.41,.56,.643].map(p=>{
    draw(form,p);
    return JSON.stringify(brush.calls);
  }).join('|');
}
const pairs=[
  ['st_blade','u_dic_bitter'],['st_guard','u_core_heart'],['st_drummer','u_core_twinblade'],
  ['c_lone_wolf','u_hnd_hiddenking'],['u_sac_imp','u_hnd_hiddenking'],
  ['t_bld_slash','t_bld_leech'],['b_skurge','st_app_discard'],['u_bld_pact','st_app_summon'],
  ['st_app_hand','t_hnd_bridge'],['t_disc_scav','u_sac_lantern'],['u_core_echo','u_dic_rebound']
];
for(const [a,b] of pairs){
  assert.equal(forms.get(a).hue,forms.get(b).hue);
  assert.equal(forms.get(a).kind,forms.get(b).kind);
  const first=geometry(a);
  assert.ok(first!==geometry(b),a+' / '+b+' 同色同类需要不同笔势');
  assert.ok(first===geometry(a),a+' 暂停、重复采样须一致');
}
console.log('首尾、方向、主将覆盖、命中帧绘制通过，'+pairs.length+' 组同色同类对照通过。');

// 可选离线像素检查。独立载入同一绘制文件，避免测到上面的指令记录器。
// 依赖安装到临时目录即可；默认检查、游戏和构建都只用现有依赖。
if(process.argv.includes('--raster')) {
  const {createCanvas}=require('@napi-rs/canvas');
  const test={window:{MT:{}},document:{createElement:()=>createCanvas(640,208)}};
  vm.runInNewContext(fs.readFileSync(path.join(GAME_ROOT,'js/attackMotion.js'),'utf8'),test);
  const canvas=createCanvas(1280,416),ctx=canvas.getContext('2d'),rows=new Map();
  let sampled=0;
  for(const [id,form] of direct) {
    const e=form.isEnemy, tx=e?585:955, ty=e?352:334;
    const x=e?(form.ranged?941:733):(form.ranged?597:814);
    const result=rows.get(form.kind)||{label:form.label,peak:0,late:0};
    for(let i=0;i<=24;i++) {
      const p=i/24;
      ctx.clearRect(0,0,1280,416);
      test.window.MT.AttackMotion.draw(ctx,form,p,x,e?333:360,tx,ty);
      const bytes=ctx.getImageData(tx-62,ty-62,124,124).data;
      let total=0,opaque=0,hit=0;
      for(let j=0;j<124*124;j++) {
        const a=bytes[j*4+3];
        if(a) total++;
        if(a<=128) continue;
        opaque++;
        if(Math.abs(j%124-62)<8 && Math.abs(Math.floor(j/124)-62)<8) hit++;
      }
      if(i===12) assert.ok(hit>0,id+' 命中时中心缺少清晰像素');
      if(i===0||i===24) assert.equal(total,0,id+' 首尾残留');
      const coverage=opaque/(124*124);
      result.peak=Math.max(coverage,result.peak);
      if(i>=20) result.late=Math.max(coverage,result.late);
      sampled++;
    }
    rows.set(form.kind,result);
  }
  const percent=k=>(100*k).toFixed(1)+'%';
  console.log(sampled+' 次离线像素采样，命中中心与首尾检查通过。');
  for(const r of [...rows.values()].sort((a,b)=>b.peak-a.peak))
    console.log(r.label+' 峰值 '+percent(r.peak)+'，收尾 '+percent(r.late));
}
