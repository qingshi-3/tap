'use strict';
// node tools/check-relic-expansion.cjs 只运行沙箱内的战斗结算
const assert=require('node:assert/strict');
const {loadGame}=require('../sim/lib/loadGame');
const {SimRun}=require('../sim/lib/flow');
const G=loadGame({seed:176}),{D,E}=G;
const blade='st_blade', plain='st_app_discard', full=[blade,blade,blade], devour=[blade,'t_sac_devour',blade];
const make=id=>id&&D.makeHeroInstance(id), tested=new Set();
function setup(keys=[], ids=full, held=[], opts={}) {
  const sim=new SimRun(G,{themes:['discard','frost','poison'],heroId:'hero_02',noAffix:true});
  sim.startNewRun();
  sim.run.relics=keys.map(key=>{
    const r=D.RELICS.find(r=>r.id==='r_'+key);
    assert(r,key);
    tested.add(key);
    return D.makeRelicInstance(r);
  });
  sim.startWaveBattle(1);
  const b=sim.battle, hand=held.map(make);
  Object.assign(b,{
    round:1, squadHp:70, squadMaxHp:100, squadShield:0,
    bossHp:50000,bossMaxHp:50000,bossShield:0,bossPoison:0,bossFrost:0,
    bossCfg:{...b.bossCfg,traits:[],armor:0,bulwarkPct:0,hitMult:1,heavyDmg:50},
    intent:{kind:'heavy',cat:'hit',dmg:50}, slots:ids.map(make),
    drawPile:[],discardPile:[],exhaustPile:[],gold:12,
    ...opts
  });
  b.hand=[...b.slots.filter(Boolean),...hand];
  const roster=sim.run.roster=b.hand.slice();
  function play(luck) {
    const before=JSON.stringify([b,roster]);
    const fc=E.forecast(b,b.slots,hand,luck?{luck}:{});
    assert.equal(JSON.stringify([b,roster]),before,'预估修改了队员、计数或牌堆');
    const result=E.executeStrike(b,b.slots,hand,roster);
    assert.equal(fc.directDmg,result.directDmg,'预估伤害');
    assert.equal(fc.shieldTotal,result.shieldTotal,'预估护盾');
    assert.equal(fc.beforeHitHp,b.squadHp,'预估生命');
    return result.events.filter(e=>e.type==='strike');
  }
  const end=()=>E.onBossActAndRoundEnd(b,b.slots,hand,b.intent,roster);
  const next=()=>{b.round++;return E.onRoundStart(b,roster)};
  function swap(n) {
    const out=Array.from({length:n},()=>make(blade));
    roster.push(...out);
    b.discardsLeft--;
    E.placeDiscards(b,out,E.onDiscard(b,out,hand,roster));
    return out;
  }
  return {b,hand,play,end,next,swap,roster};
}
const failed=[];
let cases=0;
function check(label,fn){
  cases++;
  try{fn()}catch(e){failed.push(label+' '+e.stack.split('\n').slice(0,7).join('\n'))}
}
const dmg=hits=>Array.from(hits,h=>h.dmg);
const ghosts=hits=>Array.from(hits.filter(h=>h.isGhost),h=>h.heroUid);
const eq=assert.equal, same=assert.deepEqual;
check('缺月长弓',()=>{
  same(dmg(setup(['gap_bow'],[blade,null,blade]).play()),[40,80]);
  same(dmg(setup(['gap_bow']).play()),[40,40,40]);
});
check('独奏战鼓',()=>{
  const {play,b}=setup(['solo_drum'],[null,blade,null]);
  same(dmg(play()),[40,40]);
  eq(b.squadShield-b.roundDefTotal,35);
  eq(setup(['solo_drum']).play().length,3);
});
check('接力短杖',()=>{
  same(dmg(setup(['relay_baton']).play()),[40,54,58]);
  same(dmg(setup(['relay_baton'],[null,blade,blade]).play()),[40,40]);
});
check('铸盾砧',()=>{
  const {b,play}=setup(['shield_anvil'],full,[],{squadShield:20});
  eq(play()[2].dmg,40+14*3);
  eq(b.squadShield,15);
  const rich=setup(['shield_anvil'],full,[],{squadShield:120});
  eq(rich.play()[2].dmg,160);eq(rich.b.squadShield,89);
});
for(const gold of [5,6]) check('漏底钱袋 '+gold,()=>{
  const {b,play}=setup(['coin_purse'],full,[],{gold});
  eq(play()[1].dmg,gold<6?56:40);
  eq(b.squadShield-b.roundDefTotal,gold<6?20:0);
});
check('棘轮盾',()=>{
  const {play,b,end}=setup(['counter_spike']);
  play();
  const hp=b.bossHp;
  const atk=end().find(e=>e.type==='boss_attack');
  assert(atk.blocked>0);
  eq(hp-b.bossHp,atk.blocked*4);
});
check('静风旗',()=>{
  const {play,b}=setup(['rest_banner']);
  same(dmg(play()),[60,40,40]);eq(b.squadShield-b.roundDefTotal,35);
  const swapped=setup(['rest_banner']);swapped.swap(1);
  same(dmg(swapped.play()),[40,40,40]);
});
check('殿后银枪',()=>{
  eq(setup(['last_lance']).play().length,3);
  const hits=setup(['last_lance'],[null,blade,blade]).play();
  same(Array.from(hits,h=>h.slotIdx),[1,2,2]);
});
check('雌雄双刃',()=>{
  same(dmg(setup(['twin_blade'],[blade,plain,blade]).play()),[40,70,56]);
  same(dmg(setup(['twin_blade']).play()),[40,40,40]);
});
check('新兵战典',()=>{
  const {b,play}=setup(['book'],[plain,plain,blade],[blade]);
  b.slots[0].atk=39;play();
  same(b.slots.map(h=>h.atk),[43,30,40]);eq(b.squadShield-b.roundDefTotal,24);
});
check('穿云针同回合限次和下回合重置',()=>{
  const {b,swap,next}=setup(['needle']);
  const n=b.discardsLeft;
  swap(1);swap(1);eq(b.discardsLeft,n-1);eq(b.squadShield,12);
  next();swap(1);eq(b.discardsLeft,n-1);eq(b.squadShield,24);
});
for(const count of [1,2,3]) check('飞羽扇与星火燧石 '+count,()=>{
  const {swap,play,hand}=setup(['fan_blade','discard_flint'],full,[blade]);
  swap(count);const hits=play();
  eq(hits.filter(h=>h.slotIdx===1).length,count===2?2:1);
  same(ghosts(hits),count===3?[hand[0].uid]:[]);
});
check('回旋钩',()=>{
  const {b,swap,play}=setup(['return_hook']);
  const out=swap(2);
  out[1].atk=72;play();
  eq(b.hand.at(-1).uid,out[1].uid);eq(b.discardPile.length,1);
});
for(const poison of [12,100]) check('蛇吞盏 '+poison,()=>{
  const {b,play}=setup(['asp'],full,[],{bossPoison:poison});
  const spent=Math.min(15,Math.floor(poison/2));
  eq(play()[2].dmg,40+spent*10);eq(b.bossPoison,poison-spent);
});
check('疫铃',()=>{
  const {play,b}=setup(['venom_bell'],Array(3).fill('u_poi_dart'));
  play();eq(b.squadShield-b.roundDefTotal,32);
});
check('药筛下回合生效',()=>{
  const {b,play,end,next}=setup(['toxin_sieve'],full,[],{bossPoison:32});
  play();const tick=end().find(e=>e.type==='poison_tick');
  const expected=Math.min(60,4*Math.floor(tick.dmg/20));
  assert(expected>0);eq(b.nextRoundTeamAtk,expected);
  next();eq(b.roundTeamAtkBonus,expected);eq(b.nextRoundTeamAtk,0);
});
for(const poison of [9,11]) check('青蝰矛 '+poison,()=>{
  const {play,b}=setup(['viper_spear'],full,[],{bossPoison:poison});
  play();eq(b.bossPoison,poison<10?poison:5);eq(50000-b.bossHp,120+(poison<10?0:poison*E.getPoisonPerStack(b.relics)));
});
check('雪镜',()=>{
  const {play,b}=setup(['snow_mirror'],Array(3).fill('st_app_frost'));
  play();eq(b.squadShield-b.roundDefTotal,18);
});
for(const frost of [5,6]) check('碎霜镐 '+frost,()=>{
  const {b,play}=setup(['ice_pick'],full,[],{bossFrost:frost});
  play();eq(b.bossFrost,frost>=6?0:frost);eq(50000-b.bossHp,120+(frost>=6?35*frost:0));
});
check('雪境球与解冻灯',()=>{
  const {b,play,hand}=setup(['snow_globe','thaw_lamp'],full,[blade],{bossFrost:20});
  same(ghosts(play()),[hand[0].uid]);assert(b.bossFrozen);
  const low=setup(['snow_globe']);low.play();eq(low.b.bossFrost,4);
  const swapped=setup(['snow_globe']);swapped.swap(1);swapped.play();eq(swapped.b.bossFrost,0);
});
check('金页书签',()=>{
  const {hand,play,b}=setup(['page'],full,[blade,plain]);
  play();eq(hand[0].atk,44);eq(b.nextRoundTeamAtk,24);
  const no=setup(['page'],full,[plain,blade]);no.play();eq(no.hand[0].atk,30);
});
check('旧箭囊',()=>{
  const {hand,play}=setup(['quiver'],full,[blade,plain,blade]);
  hand[0].heldRounds=1;hand[2].heldRounds=2;
  eq(play()[2].dmg,84);
});
check('后阵角',()=>{
  const {hand,play}=setup(['bench_horn'],[blade,blade,null],[blade,plain]);
  same(ghosts(play()),[hand[0].uid]);eq(hand[0].atk,46);
  eq(ghosts(setup(['bench_horn'],full,[blade,plain]).play()).length,0);
});
check('青莲蓬',()=>{
  const {b,play}=setup(['kept_seed'],full,['st_app_hand','st_app_hand',plain]);
  play();eq(b.squadShield-b.roundDefTotal,28);
});
check('骨笛、送葬面具、缚魂钩、腐骨獠牙与吞噬',()=>{
  const {b,play,next}=setup(['bone_flute','funeral_mask','wraith_hook','poison_fang'],devour);
  const hits=play();
  eq(b.roundExitCount,1);eq(b.bossPoison,8);eq(b.squadShield-b.roundDefTotal,40);
  same(Array.from(hits,h=>h.slotIdx),[1,1,2]);
  next();eq(b.roundTeamAtkBonus,20);
});
check('灰烬瓮仅取一次',()=>{
  const {b,next}=setup(['ash_urn']);
  const target=make(blade);
  b.exhaustPile.push(make(plain),target);
  next();eq(b.hand.at(-1).uid,target.uid);eq(b.exhaustPile.length,1);
  next();eq(b.exhaustPile.length,1);
});
check('刺脉刀、血痕戒、银缝线、赤衡、赤冰锥',()=>{
  const {play,b}=setup(['vein_knife','scar_ring','suture','red_scale','blood_ice']);
  eq(play()[0].dmg,72);eq(b.squadShield-b.roundDefTotal,18);eq(b.squadHp,73);
  eq(b.roundTeamAtkBonus,36);eq(b.bossFrost,3);
  const low=setup(['vein_knife','suture'],full,[],{squadHp:50});
  eq(low.play()[0].dmg,40);eq(low.b.squadHp,50);
});
check('赤冰锥与赤墨瓶每回合上限',()=>{
  const {b,play,hand}=setup(['blood_ice','ink_vial'],Array(3).fill('st_app_blood'),[blade]);
  same(ghosts(play()),[hand[0].uid]);eq(hand[0].atk,46);eq(b.bossFrost,6);
});
for(const win of [true,false]) check('铅心骰、逆面铜钱、逆运签囊 '+win,()=>{
  const {b,play}=setup(['lead_die','tails','luck_bag'],full,[],{demoRng:{chance:()=>win}});
  const hits=play(win?'win':'lose');
  eq(b.squadShield-b.roundDefTotal,win?0:28);eq(!!b.bossVuln,!win);
  eq(hits[2].finalBaseAtk,win?40:60);
  if(win) eq(hits[1].dmg,68);
});
for(const win of [true,false]) check('招魂钱 '+win,()=>{
  const {b,play,next}=setup(['ghost_coin'],devour,[],{demoRng:{chance:()=>win}});
  play(win?'win':'lose');eq(b.roundTeamAtkBonus,0);eq(b.squadShield-b.roundDefTotal,win?0:30);
  next();eq(b.roundTeamAtkBonus,win?40:0);
});
check('招魂钱手末两人退场只判定一次，正面留至下回合',()=>{
  let rolls=0;
  const {b,play,next}=setup(['ghost_coin'],['st_app_summon','st_app_summon',blade],[],{
    demoRng:{chance:()=>{rolls++;return true}}
  });
  play('win');eq(rolls,1);eq(b.roundExitCount,2);eq(b.roundTeamAtkBonus,0);
  next();eq(b.roundTeamAtkBonus,40);
});
check('预见之眼',()=>{
  const {b,play}=setup(['oracle_eye'],['t_dic_coin',blade,blade],[],{waveBadLuck:9});
  play();eq(b.roundTeamAtkBonus,45);eq(b.waveBadLuck,0);
});
check('手牌追打与成长跳过厄咒',()=>{
  const {b,hand,play}=setup(['vein_knife','ink_vial','bench_horn','page'],[blade,blade,null],['curse_ascension',blade,plain]);
  same(ghosts(play()),[hand[1].uid,hand[1].uid]);
  eq(hand[0].atk,0);eq(hand[1].atk,56);eq(b.nextRoundTeamAtk,24);
  const only=setup(['vein_knife','ink_vial','page'],full,['curse_ascension']);
  same(ghosts(only.play()),[]);eq(only.hand[0].atk,0);
});
check('厄咒不充当后排人数',()=>{
  const {play}=setup(['bench_horn'],[null,blade,blade],['curse_ascension',blade]);
  same(ghosts(play()),[]);
});
check('受击致命时不反杀，反击封顶240',()=>{
  const dead=setup(['counter_spike'],full,[],{squadHp:1});
  dead.play();const hp=dead.b.bossHp;
  dead.end();eq(dead.b.squadHp,0);eq(dead.b.bossHp,hp);
  const safe=setup(['counter_spike'],full,[],{squadShield:300,intent:{kind:'heavy',cat:'hit',dmg:200}});
  safe.play();const old=safe.b.bossHp;
  safe.end();eq(old-safe.b.bossHp,240);
});
check('两件中位再动与尾位再动不会互相无限触发',()=>{
  const {play,swap}=setup(['wraith_hook','last_lance','discard_flint'],devour);
  swap(2);const hits=play();
  eq(hits.length,5);
  eq(hits.filter(h=>h.slotIdx===1).length,3);
});
check('手末退场能留下下回合加攻，召回跳过临时牌及厄咒',()=>{
  const {b,play,next}=setup(['bone_flute','ash_urn'],['st_app_summon',null,null]);
  b.exhaustPile.push({...make(blade),isTemporary:true},make('curse_ascension'));
  play();eq(b.nextRoundTeamAtk,13);
  b.exhaustPile.push(...b.hand);b.slots=[null,null,null];b.hand=[];
  next();eq(b.hand[0].id,'st_app_summon');eq(b.roundTeamAtkBonus,13);
});
check('同名秘宝独立记次，不污染下场与模板',()=>{
  const {b,play}=setup(['rest_banner','rest_banner']);
  const template=D.RELICS.find(r=>r.id==='r_rest_banner');
  const before=JSON.stringify(template);
  eq(play()[0].dmg,80);
  eq(b.squadShield-b.roundDefTotal,70);
  assert.notEqual(b.relics[0].state,b.relics[1].state);
  eq(JSON.stringify(template),before);
  const nextBattle=setup([]);
  nextBattle.b.relics=b.relics;
  eq(nextBattle.play()[0].dmg,80);
});
if(failed.length) throw new Error(failed.join('\n'));
eq(tested.size,42);
console.log('✓ '+tested.size+' 件秘宝，'+cases+' 组真实战斗结算、搭配和预估隔离');
