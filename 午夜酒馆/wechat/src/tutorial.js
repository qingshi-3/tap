'use strict';

// 复用原两战演练的题面。练习只替换 SimRun 和界面状态，正式远征保留原对象与引用。
const RECRUITS = ['u_core_twinblade','u_core_archer','u_core_tactician','u_core_recruit'];
const ARROW = 'r_vuln_mult';
const SCOUT = 'st_scout';


function firstDraw(roster) {
  const rest=roster.slice(), first=[];
  const apprentice=rest.find(h=>h.id.startsWith('st_app_'));
  for(const id of ['st_blade','st_drummer',SCOUT,'st_guard','st_blade',apprentice.id]){
    const i=rest.findIndex(h=>h.id===id);
    if(i>=0)first.push(rest.splice(i,1)[0]);
  }
  return rest.concat(first);
}

function rematchDraw(roster,limit) {
  const scout=roster.find(h=>h.id===SCOUT);
  if(!scout)return roster.slice(); // 自由逛店时可能用驱逐卷或传功卷让斥候离队。
  const rest=roster.filter(h=>h!==scout);
  const open=rest.filter(h=>h.kind!=='starter').concat(rest.filter(h=>h.kind==='starter')).slice(0,limit);
  // drawToHandSize 从末尾取牌。保留招募的新人，换一张即可摸到斥候。
  return rest.filter(h=>!open.includes(h)).concat(scout,open.reverse());
}

function fixedOpening(s) {
  const b=s.battle,c=b.bossCfg;
  c.traits=[]; c.baseTraits=[]; c.trait='';
  c.pattern=c.cycle=['prep','heavy'];
  if(b.wave===1) b.drawPile=firstDraw(s.run.roster);
  else {
    b.drawPile=rematchDraw(s.run.roster,b.handLimit);
    b.bossHp=b.bossMaxHp=c.maxHp=s.waveStat.bossHp=240;
  }
}

function trainingShop(a) {
  const s=a.sim,D=s.D,r=s.run;
  s.openShop();
  s.battle=null;
  const shop=s.shop;
  const arrow=D.RELICS.find(z=>z.id===ARROW);
  const first={kind:'relic',tpl:arrow,sold:false,halfPrice:false};
  const others=shop.goodsOffers.filter(o=>o.kind!=='relic'||o.tpl.id!==ARROW);
  shop.relicOffers=shop.goodsOffers=[first,...others.slice(0,2)];
  shop.contractOffer=null;
  const instances=RECRUITS.map(id=>D.makeHeroInstance(id));
  shop.packOffers[0]={idx:0,packId:'pack_hero',sold:false,free:false,contents:{type:'hero',instances}};
  r.gold=Math.max(10,r.gold);
  a.go('shop');
}

module.exports=function installTutorial(a) {
  let prior=null;

  function finish(won,lost=false) {
    if(!prior)return;
    const first=prior.first;
    a.sim=prior.sim;
    a.state=prior.state;
    prior=null;
    a.notice=null;
    const bonus=won&&!a.meta.data.tutorialRewarded?a.meta.completeTutorial(10):null;
    if(first&&!won)a.meta.skipTutorial();
    a.go(first?'camp':'home');
    if(won){
      const pay=bonus&&bonus.shards?'首次完成获得 10 碎片，自动合成 1 颗宝珠。':'首次奖励已领取，可随时回来练习。';
      a.info('教学演练完成',pay+'\n\n正式远征有八章。看清敌人何时攻击，留住关键队员，再用换牌找搭档。每过一章，基础队员都会升级。');
    }else if(lost){
      a.info('本次演练结束','下次遇到重击，先派盾卫，再补两名队员。看看出击前的来袭伤害和护盾预估，优先保护小队。\n\n可从首页重新演练，正式远征进度已保留。');
    }
  }

  a.tutorialStart=(first=false)=>{
    if(prior||a.scene!=='home'||a.adBusy)return;
    const s=new a.G.SimRun(a.G,{heroId:'hero_01',themes:['discard','frost','poison'],ascension:0,ads:false});
    s.waveStats=[];
    s.startNewRun();
    Object.assign(s.run,{isTutorial:true,stage:'boss',encounterSeq:null,adRerollLeft:0,adReviveLeft:0});
    // 在引擎准备敌人意图和触发抽牌效果前固定首手，仅作用于这一局的实例。
    const begin=s.beginRound;
    s.beginRound=function(){
      if(this.battle.round===1)fixedOpening(this);
      begin.call(this);
    };
    prior={sim:a.sim,state:a.state,first};
    a.sim=s;
    a.state={sound:prior.state.sound,fastBattle:prior.state.fastBattle,guide:true,records:[],pack:null,pending:null};
    a.notice=null;
    a.launch();
  };

  a.tutorialExit=()=>finish(false);

  a.tutorialLaunched=()=>{
    a.tmp.startSwaps=a.sim.battle.discardsLeft;
  };

  a.tutorialAfter=status=>{
    if(!prior)return;
    const b=a.sim.battle;
    if(status==='lose')return finish(false,true);
    if(status==='win'||status==='cleared'){
      if(b.wave===2)return finish(true);
      return trainingShop(a);
    }
    if(b.wave===1&&b.round===3&&a.tmp.swapsAtThird==null)a.tmp.swapsAtThird=b.discardsLeft;
  };
};
