'use strict';
const {HeuristicAI}=require('./ai');
// Limited permutations. Only visible cards, the active intent and skill panel inform decisions.
class StagePlayer extends HeuristicAI {
 chooseBattleAction(s){
   const b=s.battle, slots=b.slot3Locked?2:3,hit=b.intent?.cat==='hit', cfg=b.bossCfg;
   const skill=s.E.heroSkillInfo(b);
   if(skill?.kind==='starDice'&&skill.enabled)s.E.heroSkillClick(b);
   let hand=b.hand.filter(h=>h.uid!==b.disarmedUid);
   const val=h=>h.isCurse?-500:this.cardWorth(h)+Number(s.cfg.keys.includes(h.id))*28
      +(hit?s.D.unitDefOf(h,b):0)+(h.kind==='starter'?(h.baseLv||1)*3:0)
      +(hit&&h.ui?.shield?20:0)+(h.uid===b.hunted?-40:0);
   const pack=hand.map(h=>({h,v:val(h)})).sort((a,b)=>b.v-a.v).map(x=>x.h);
   // Try alternate leads and finishers, opening with a shield unit if needed.
   let best=null;const seen=new Set();
   function remember(a,self){
     let arr=a.map(i=>pack[i]||null); if(slots===2)arr[2]=null;
     if(!arr.some(Boolean))return;
     const tag=arr.map(h=>h?.uid).join('/');if(seen.has(tag))return;seen.add(tag);
     const left=hand.filter(h=>!arr.includes(h)).concat(b.hand.filter(h=>h.uid===b.disarmedUid));
     const orig=b.echoSlotIdx;
     for(const echoSlotIdx of (skill?.kind==='echoPick'&&skill.enabled?[0,1]:[orig])){
       b.echoSlotIdx=echoSlotIdx;
       const q=self.quickScore(s,b,arr,left);
       if(cfg.middleTrap&&b.intent.kind==='siege'&&arr[1]&&!q.kill&&!q.fc.enemySkip)
         q.score-=s.D.enemyHitBase(cfg,b.chapter,(b.hitCount||0)+1)*.25;
       if(!best||q.score>best.score)best={slots:arr,echoSlotIdx,...q};
     }
     b.echoSlotIdx=orig;
   }
   for(const a of [[0,1,2],[0,2,1],[1,0,2],[2,1,0],[0,1,3],[0,2,4],[1,2,3],[0,3,5],[4,3,0],[5,1,0],[3,2,1],[1,0,4]])remember(a,this);
   if(cfg.middleTrap&&b.intent.kind==='siege'){
     for(const a of [[0,-1,1],[1,-1,0],[0,-1,2],[2,-1,0],[1,-1,2]])remember(a,this);
   }
   if(s.cfg.heroId==='hero_05'||s.cfg.themes[0]==='summon'){
     for(const a of [[0,1,-1],[1,-1,0],[0,-1,-1],[1,-1,-1],[2,-1,-1],[3,-1,-1]])remember(a,this)
   }
   if(!best)throw Error('No legal play');
   const unused=b.hand.filter(h=>!best.slots.includes(h));
   if(b.discardsLeft&&!b.discardSealed&&!best.kill&&(b.drawPile.length||b.discardPile.length)&&(cfg.elite!==6||!b.swapActions)&&b.roundDiscardsCount<(s.cfg.heroId==='hero_03'?2:1)){
     const spare=unused.filter(h=>h.isCurse||s.G.FX.effectsOf(h).some(x=>x.trigger==='被弃')||
       (h.kind==='starter'&&!s.E.hasHoldBenefit(h)&&h.id!=='st_app_'+s.cfg.themes[0]));
     if(spare.length&&(hit||spare.length>=2||spare.some(h=>h.isCurse)||s.cfg.heroId==='hero_03'))
       return {type:'discard',uids:spare.slice(0,4).map(h=>h.uid)};
   }
   if(skill?.enabled){
     if(skill.kind==='shieldBash'&&hit&&best.fc.incomingLost>0&&!best.kill)s.E.heroSkillClick(b);
     if(skill.kind==='goldRain'&&!best.kill&&(hit||b.round===1))s.E.heroSkillClick(b,12);
     if(skill.kind==='catalyze'&&!hit&&!best.kill&&b.bossPoison<20&&b.round===1&&b.wave>2)s.E.heroSkillClick(b);
     if(skill.kind==="echoPick")b.echoSlotIdx=best.echoSlotIdx;
   }
   this.dmgMemo=best.fc.directDmg+best.fc.poisonEndDmg;
   this.shieldMemo=best.fc.shieldTotal;
   return {type:'strike',slots:best.slots};
 }
}
module.exports={StagePlayer};
