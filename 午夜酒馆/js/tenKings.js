// The post-clear challenge has no classic endless floor or chest state.
(function(root) {
  'use strict';
  const common = typeof module !== 'undefined' && module.exports;
  const curve = common ? require('./endless') : root.MT.Endless;
  const clone = x => JSON.parse(JSON.stringify(x));
  const levels = [1,3,5,7,9,11,13,15,17,20];
  function lineup(D, random=Math.random) {
    function draw(band, n) {
      const ids=D.BOSS_POOL.filter(b=>b.band===band).map(b=>b.id);
      return Array.from({length:n},()=>ids.splice(Math.floor(random()*ids.length),1)[0]);
    }
    return [...draw(2,2), ...draw(3,8)].map((id,i)=>({id,level:levels[i]}));
  }
  function encounter(D, kings) {
    const {id,level}=kings.lineup[kings.index];
    const tpl=D.BOSS_POOL.find(b=>b.id===id);
    // As in initExpedition, siege cannot be both an action and a passive.
    const traits=(tpl?.traits||[]).filter(t=>t!=='siege'||!tpl.cycle.includes('siege'));
    const cfg=D.getStageEncounter(8,'boss',{boss:{7:id},bossTraits:{7:traits},bossRules:1,expedition:1});
    const {hp,attack}=curve.scale(level);
    for(const k of ['maxHp','breakThreshold','shieldGain','armor'])
      cfg[k]=Math.round(cfg[k]*hp*(level%5===0?1.12:1));
    for(const k of ['heavyDmg','ultDmg']) cfg[k]=Math.round(cfg[k]*attack);
    cfg.kingNumber=kings.index+1;
    cfg.reward=cfg.speedHits=0;
    return cfg;
  }
  function init(D,r,random) {
    const {roster,relics,slotLevels,slotMods,gold,contracts,heroEvolutions}=r;
    if(r.carryPoison>5000)r.carryPoison=5000;
    r.kings={index:0,lineup:lineup(D,random),locked:clone({roster,relics,slotLevels,slotMods,gold,contracts,heroEvolutions})};
    Object.assign(r,{phase:'battle',stage:'boss',savedShop:null,savedPack:null,waveScene:null,
      pendingBaseLevelUp:null,adReviveLeft:0,adShopRerollLeft:0,adPackRerollLeft:0});
  }
  function advance(D,E,r,b) {
    // Fight-local triggers may have edited the same objects as the roster.
    Object.assign(r,clone(r.kings.locked));
    r.waveScene=null;
    const pct=D.WAVE_CLEAR_HEAL_PCT+(r.hero.evoFx?.extraRestHealPct||0);
    r.squadHp=Math.min(b.squadMaxHp,Math.max(1,b.squadHp)+Math.round(b.squadMaxHp*pct));
    E.onHeroBattleWon(b,r);
    if(r.carryPoison>5000)r.carryPoison=5000;
    r.kings.index++;
  }
  function launch(game) {
    const cfg=encounter(root.MT.V14_DATA,game.run.kings);
    game.transition.play('boss',()=>game.startWaveBattle(8,'boss'),cfg);
  }
  function enter(game,track) {
    const r=game.run,next=clone(r);
    init(root.MT.V14_DATA,next);
    if(!game.meta.commitReward({activeRun:clone(next)})){
      game.toast('连战存档未写入，请重试');return false;
    }
    Object.assign(r,next);
    game._closePayoutModal();
    track('kings_start',r,{boss_order:r.kings.lineup.map(x=>x.id).join('|'),squad_hp:r.squadHp});
    launch(game);
    return true;
  }
  function finish(game,won,track) {
    const r=game.run,b=game.battle,k=r.kings,number=k.index+1;
    const D=root.MT.V14_DATA,more=won&&number<k.lineup.length;
    game._showBattleAchievements(b);
    game.busy=true;
    root.MT.RunClock?.stop();
    const next=more?clone(r):null;
    if(more)advance(D,root.MT.V14_ENGINE,next,b);
    const panel=document.createElement('div');
    panel.id='endless-result';
    const cfg=more?encounter(D,next.kings):null;
    const cleared=won?number:number-1;
    panel.innerHTML='<section><small>探索远征　◆　十王连战　'+number+' / 10</small>'+
      '<h2>'+(more?'击破 · '+b.bossCfg.name:won?'十王尽破':'止步 · '+b.bossCfg.name)+'</h2>'+
      '<p>已击破 '+cleared+' 位首领　·　八章奖励已保留</p>'+
      (more?'<p>生命 '+b.squadHp+' → '+next.squadHp+' / '+b.squadMaxHp+'</p>'+
        '<p>下一战 · '+cfg.name+'　'+cfg.traits.map(t=>D.ENEMY_TRAITS[t]?.name).filter(Boolean).join(' · ')+'</p>'+
        '<small>沿用通关阵容与金币 · 途中没有商店</small>':
        '<p>'+(won?'远征圆满结束':b.squadHp>0?'回合耗尽':'队伍力竭')+'</p>')+
      '<footer></footer></section>';
    document.getElementById('stage').append(panel);
    const footer=panel.querySelector('footer');
    function button(id,text,fn){
      const el=document.createElement('button');el.id=id;el.textContent=text;el.onclick=fn;footer.append(el);
    }
    function checkpoint(){
      if(game.run!==r||!panel.isConnected)return;
      footer.replaceChildren();
      if(!game.meta.commitReward({activeRun:clone(next)})){
        button('kings-retry','保存失败 · 重试',checkpoint);return;
      }
      track('kings_result',r,{boss_id:b.bossCfg.id,result:won?'win':'loss',kings_cleared:cleared,
        squad_hp:b.squadHp,squad_max_hp:b.squadMaxHp,round:b.round,curve_floor:k.lineup[k.index].level});
      if(more)Object.assign(r,next);
      const home=()=>{panel.remove();game.showTitleScreen()};
      if(more)button('endless-pause','存档回首页',home);
      button('endless-next',more?'挑战第 '+(number+1)+' 王':'返回首页',more?()=>{panel.remove();launch(game)}:home);
    }
    checkpoint();
  }
  const api={lineup,encounter,init,advance,enter,finish};
  if(common)module.exports=api;else root.MT.TenKings=api;
})(globalThis);
