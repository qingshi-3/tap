'use strict';
const {loadGame,mulberry32}=require('./loadGame'),{SimRun}=require('./flow'),{profiles}=require('./stage-builds.cjs'),{StagePlayer}=require('./stage-player.cjs');
const assert=require('node:assert/strict');
const spec={...require('./ceiling-left.cjs'),...require('./ceiling-right.cjs')};
const profile=i=>profiles[i%9];
function engine(){
 const G=loadGame();let draw;
 G.shuffle=arr=>G.RNG.shuffle(arr,draw);
 G.mainMethods.drawToHandSize=Function('D','E','shuffle','return ({'+G.mainMethods.drawToHandSize.toString()+'}).drawToHandSize')(G.D,G.E,G.shuffle);
 G.initDraw=seed=>{draw=mulberry32(seed)};
 return G;
}
function bosses(G,w,i){
 return G.D.BOSS_POOL.filter(x=>x.band===(w<4?1:w<7?2:3)).map((x,k)=>{
  const seq=G.D.rollEncounterSeq(8,mulberry32(73461+100*w+k),{themes:profile(i).themes,forceBoss:{[w]:x.id},newBossRules:true});
  const c=G.D.getStageEncounter(w,'boss',seq);assert.equal(c.id,x.id);return c;
 });
}
function play(s,i,mode){
 const b=s.battle,E=s.E,skill=E.heroSkillInfo(b),hit=b.intent.cat==='hit',n=b.slot3Locked?2:3;
 let cards=b.hand.filter(x=>x.uid!==b.disarmedUid);
 if(mode===0)return {slots:cards.slice(0,n)};
 if(skill?.enabled&&!b.skillArmed){
  if(skill.kind==='starDice'||skill.kind==='shieldBash'&&hit||skill.kind==='catalyze'&&!hit&&b.round===1&&b.wave>2)E.heroSkillClick(b);
  if(skill.kind==='goldRain'&&(hit||b.round===1))E.heroSkillClick(b,12);
 }
 const sort=cards.map(h=>{
  const hold=E.hasHoldBenefit(h),swap=s.G.FX.effectsOf(h).some(e=>e.trigger==='被弃');
  const score=h.isCurse?-500:h.atk+(h.weaponRune?25:0)+(h.soulSeal?30:0)
    +(h.kind==='starter'?3*h.baseLv:55)+(hit?s.D.unitDefOf(h,b)+(h.ui?.shield||0):0)
    -(hold?35:0)-(swap&&b.discardsLeft?70:0);
  return {h,score,swap,hold};
 }).sort((a,b)=>b.score-a.score);
 if(b.discardsLeft&&!b.discardSealed&&b.roundDiscardsCount<(i===3?2:1)){
  const spare=sort.filter(({h,swap,hold},j)=>h.isCurse||swap||j>=n&&!hold&&h.kind==='starter'&&mode===2);
  if(spare.length&&(spare.some(x=>x.swap||x.h.isCurse)||spare.length>=2))return {type:'discard',uids:spare.slice(0,4).map(x=>x.h.uid)};
 }
 let chosen=sort.slice(0,n).map(x=>x.h);
 if(mode===1)return {slots:chosen};
 // Prioritize the designated slots, including their replacements. No lookahead at the draw pile.
 const team=s.run.roster.slice(-3);
 const pos=s.cfg.order||(i===5?[2,0,1]:i===9?[1,2,0]:i===3?[2,0,1]:[0,1,2]);
 const slots=[null,null,null],solo=i===4;
 for(const j of pos){
  const x=team[j];if(!cards.includes(x))continue;
  if((i===0&&j===2)||(i===4&&j>0)||(i===3&&j<2)||(i===8&&j===2)||(i===9&&j===2&&b.discardsLeft))continue;
  const idx=pos.indexOf(j);if(idx<n)slots[idx]=x;
 }
 for(let j=0;j<(solo?1:n);j++)if(!slots[j]){
  let x=sort.find(a=>!slots.includes(a.h)&&!a.h.isCurse&&!a.hold);
  if(!x&&j===0)x=sort.find(a=>!slots.includes(a.h));
  slots[j]=x?.h||null;
 }
 if(skill?.kind==='echoPick')b.echoSlotIdx=i===5?1:0;
 if(b.bossCfg.middleTrap&&b.intent.kind==='siege'&&slots[0]&&!solo&&slots[1]?.kind==='starter')slots[1]=null;
 return {slots};
}
function fight(G,r,i,cfg,seed,mode,limit=99,track=false,proc=4711,order=null){
 const s=new SimRun(G,{...profile(i),keys:r.roster.slice(-3).map(x=>x.id),ads:false,order});s.run=r;
 s.D=Object.create(G.D);s.D.getStageEncounter=()=>cfg;
 s.finishBattle=x=>x?'win':'lose';
 G.initDraw(seed);G.reseed(proc);
 s.startWaveBattle(r.wave,r.stage);
 const b=s.battle,ai=mode===3?new StagePlayer():null;
 let status='continue',k=0,first=0,h3=null;
 const log=[];
 while(status==='continue'&&b.round<=limit){
  if(++k>65)throw Error('loop');
  const a=ai?ai.chooseBattleAction(s):play(s,i,mode);
  if(track)log.push([b.round,b.hand.map(x=>x.shortName),a.slots?a.slots.map(x=>x?.shortName||'-'):['换牌',...b.hand.filter(x=>a.uids.includes(x.uid)).map(x=>x.shortName)]]);
  const round=b.round;
  status=a.type==='discard'?s.discard(a.uids):s.strike(a.slots);
  if(round===1)first=b.bossMaxHp-b.bossHp;
  if(round<=3)h3=b.bossMaxHp-b.bossHp;
 }
 if(!Number.isFinite(b.squadHp+b.bossHp)||!b.round)throw Error('bad battle');
 return [+(status==='win'),b.round,Math.max(0,b.squadHp),Math.max(0,b.bossHp),b.hitsLanded,first,h3,log];
}
module.exports={engine,spec,profile,bosses,fight};
