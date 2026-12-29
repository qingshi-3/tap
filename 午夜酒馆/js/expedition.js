// New journeys carry their own rules and receipts. Never infer eligibility from chapter alone.
(() => {
  'use strict';
  const MT = window.MT, D = MT.V14_DATA;
  const rewards = [
    {label:'额外 4 金',gold:4},
    {label:'普通铭文匣 · 3 选 1',pack:'pack_inscription'},
    {label:'阵位或手牌升级减 4 金',slot:'any',amount:4},
    {label:'普通招募 · 4 选 1',pack:'pack_hero'},
    {label:'强化包 · 3 选 1',pack:'pack_upgrade'},
    {label:'精选招募 · 6 选 1',pack:'pack_hero_deluxe'},
    {label:'免费刷新货架 2 次',rolls:2},
    {label:'手牌区升级减 5 金',slot:'hand',amount:5},
    {label:'阵位或手牌升级减 6 金',slot:'any',amount:6},
    {label:'大铭文匣 · 高阶保底',pack:'pack_inscription_big'},
    {label:'秘宝抵用 6 金',relic:true,amount:6},
    {label:'精选招募或大铭文匣',choose:['pack_hero_deluxe','pack_inscription_big']}
  ];
  function active(r) {
    return !!(r?.encounterSeq?.expedition === 1 && r.journey && !r.isTutorial && !r.endless);
  }
  // Only new classic runs have this ledger. A save keeps its original rest rules.
  function recovery(r) {
    if (!active(r) || r.explore || r.kings) return;
    const ledger=r.journey.recoveryV1;
    if (ledger && typeof ledger==='object' && !Array.isArray(ledger)) return ledger;
  }
  function restHeal(r,b) {
    if(r.explore?.version===4&&!r.kings)return 0;
    const extra=r.hero.evoFx?.extraRestHealPct || 0;
    if(recovery(r) && b.wave<r.maxWaves) return 8 + Math.round(b.squadMaxHp*extra);
    // Includes the handoff from the final boss to endless mode.
    return Math.round(b.squadMaxHp*(D.WAVE_CLEAR_HEAL_PCT+extra));
  }
  function supply(r) {
    const before=r.squadHp, max=r.squadMaxHp, limit=25;
    const after=Math.min(max,before+limit);
    return {before,after,amount:after-before,limit,max};
  }
  function init(r) {
    D.initExpedition(r.encounterSeq, r.activeThemes, Math.random);
    const pool = D.getActiveShopHeroes(r.activeThemes);
    const choices = r.activeThemes.map(t=>D.weightedPick(pool.filter(h=>h.theme===t && h.tier==='B'),1)[0]?.id).filter(Boolean);
    r.journey = {choices,starter:null,receipts:{},rewards:{},routePending:false};
    r.encounterSeq.routeChoices[0]='post';
  }
  function commitChoice(game,r,finish) {
    const confirmed=game.meta.data?.activeRun;
    if(game.meta.saveActiveRun(r,()=>{game.run=r;finish()})===false) {
      if(confirmed && confirmed.runId===r.runId)game.run=JSON.parse(JSON.stringify(confirmed));
      return;
    }
    finish();
  }
  function starter(game, done) {
    const r=game.run;
    if(!active(r)||r.journey.starter||r.wave!==1||r.totalKills) return false;
    const options=r.journey.choices.map(id=>D.ALL_HERO_MAP[id]).filter(Boolean).map(tpl=>({
      id:tpl.id,tpl,title:tpl.shortName,hint:tpl.desc,reward:D.THEMES[tpl.theme].short
    }));
    const index=r.roster.findIndex(h=>h.id==='st_blade');
    if(!options.length||index<0)return false;
    MT.ExpeditionUI.open(game,{type:'starter',wave:1,options,onPick(id){
      if(game.run!==r||r.journey.starter||!options.some(x=>x.id===id))return;
      r.roster[index]=D.makeHeroInstance(id);
      r.journey.starter=id;
      if(r.hero.evoFx?.contracts)r.pendingHeroEvoStage=2;
      commitChoice(game,r,()=>{
        MT.ExpeditionUI.close();
        done(id);
      });
    }});
    return true;
  }
  function rewardKey(r,key){
    if(rewards[key].relic&&!D.getActiveRelics(r.activeThemes,r).some(x=>r.hero.evoFx?.allowDupRelics||!r.relics.some(h=>h.id===x.id)))return 4;
    return key;
  }
  function hasExtraRecruit(r,w){
    return active(r) && !r.explore && !r.kings && w>=2 && w<=4;
  }
  function route(game, done) {
    const r=game.run, seq=r.encounterSeq, w=r.wave;
    if(!active(r)||w<2||r.stage!=='outpost'||seq.routeChoices[w-1])return false;
    const j=r.journey;
    const normal=D.getRouteEncounter(w,seq,'post'),elite=D.getRouteEncounter(w,seq,'elite');
    const key=rewardKey(r,j.rewards[w] ?? elite.elite);
    j.rewards[w]=key;
    j.routePending=true;
    game._saveShopState();
    const options=[normal,elite].map((tpl,i)=>({
      id:i?'elite':'post',tpl,title:tpl.name,hint:tpl.routeHint||tpl.eliteHint,
      reward:i?rewards[key].label:'速胜额外 2 金',
      extraRecruit:i===1 && hasExtraRecruit(r,w),
      extra:[Math.max(1,tpl.reward+(r.hero.rewardDelta||0))+' 金赏金',...(tpl.traits||[]).map(t=>D.ENEMY_TRAITS[t]?.name)].filter(Boolean).join(' · ')
    }));
    const ledger=recovery(r);
    if(ledger) options[0].heal=supply(r);
    MT.ExpeditionUI.open(game,{type:'route',wave:w,options,onPick(id,takeHeal=true){
      if(game.run!==r||r.wave!==w||r.phase!=='shop'||seq.routeChoices[w-1]||!options.some(o=>o.id===id))return;
      seq.routeChoices[w-1]=id;
      j.routePending=false;
      // Commit the choice and the heal in the same save, before the transition.
      if(ledger){
        const {before,max,after,amount}=supply(r);
        const choice=id==='elite'?'elite':!amount?'full':takeHeal?'heal':'skip';
        if(choice==='heal') r.squadHp=after;
        ledger[w]={before,max,gained:r.squadHp-before,choice};
      }
      r.phase='battle';r.savedPack=r.savedShop=null;
      commitChoice(game,r,()=>{
        MT.ExpeditionUI.close();
        done(id,id==='elite'?elite:normal,ledger?.[w]);
      });
    }});
    return true;
  }
  // Persist the result together with the transition to the boss shop.
  function award(r,b){
    const e=b.bossCfg.elite,w=b.wave;
    if(!active(r)||!b.isOutpost||e==null||r.journey.receipts[w])return null;
    const key=r.journey.rewards[w]??e, reward=rewards[key];
    const receipt=r.journey.receipts[w]={key,elite:e,used:!!reward.gold};
    // Draw once at victory. The original reward can be spent independently.
    if(hasExtraRecruit(r,w))receipt.bonusIds=D.rollEliteRecruits(r).map(h=>h.id);
    if(reward.slot)receipt.mods=D.SLOT_UPGRADES.filter(x=>reward.slot==='any'||reward.slot===x.id)
      .map(x=>({slot:x.id,mod:D.rollSlotMod(x.id).id}));
    return {label:reward.label,cash:reward.gold||0,refund:e===0?b.escrow||0:0,key,extraRecruit:!!receipt.bonusIds};
  }
  function shopReward(r){
    if(!active(r)||r.stage!=='boss'||r.phase!=='shop'||r.lastClearedStage!=='outpost')return null;
    const x=r.journey.receipts[r.wave];
    return x&&!x.expired?x:null;
  }
  function receipt(r){
    const x=shopReward(r);
    return x&&!x.used?x:null;
  }
  function offerBonus(game,done){
    const r=game.run, x=shopReward(r), ids=x?.bonusIds;
    if(!ids || game.activePackState || r.savedPack)return false;
    const options=ids.map(id=>D.ALL_HERO_MAP[id]).filter(Boolean).map(tpl=>({
      id:tpl.id,tpl,title:tpl.shortName,hint:tpl.desc,
      reward:D.THEMES[tpl.theme].short+' · '+D.unitTierLabel(tpl.tier)
    }));
    MT.ExpeditionUI.open(game,{type:'bonus',wave:r.wave,options,onPick(id){
      if(game.run!==r || shopReward(r)!==x || x.bonusIds!==ids)return;
      const chosen=options.find(o=>o.id===id)?.tpl;
      if(!chosen && id!=='skip')return;
      if(chosen)D.recruitPackHero(r,D.makeHeroInstance(chosen),0);
      delete x.bonusIds;
      const finish=()=>{
        MT.ExpeditionUI.close();
        done(chosen,ids);
      };
      if(game._saveShopState(finish)!==false)finish();
    }});
    return true;
  }
  function prepareShop(game){
    const x=receipt(game.run);
    if(!x)return;
    const reward=rewards[x.key];
    if(reward.rolls){game.shop.freeRerollLeft+=reward.rolls;x.used=true}
    if(reward.pack||reward.choose){
      x.packs=(reward.choose||[reward.pack]).map(packId=>({
        packId,free:true,sold:false,contents:game._rollPackContents(packId,game.hasContract('c_thick_pack')?1:0)
      }));
    }
    game.shop.triggeredTagNames.push('精英奖励 · '+reward.label);
  }
  function discount(r,o){
    const x=receipt(r);
    if(!x||!o||o.sold)return 0;
    const a=rewards[x.key];
    if(o.kind==='relic'&&a.relic)return a.amount;
    if(o.kind==='slot'&&(a.slot==='any'||a.slot===o.slotId))return a.amount;
    return 0;
  }
  function use(r,o,log,price){
    const x=receipt(r),amount=discount(r,o);
    if(!amount)return;
    x.used=true;
    log('elite_discount',r,{elite_id:'elite_'+x.elite,item:o.slotId||o.tpl.id,discount:Math.min(amount,price)});
  }
  function close(){document.getElementById('expedition-loot')?.remove()}
  function prompt(game,log){
    const r=game.run,x=receipt(r);
    if(!x||game.activePackState||document.getElementById('expedition-loot'))return;
    const prize=rewards[x.key];
    if(prize.relic)return;
    const open=pack=>{
      if(game.run!==r||receipt(r)!==x||!x.packs?.includes(pack)||game.activePackState)return;
      close();
      game.openPack(pack.packId,false,pack);
    };
    if(x.packs?.length===1){open(x.packs[0]);return}
    const panel=document.createElement('div');
    panel.id='expedition-loot';
    panel.innerHTML='<section role="dialog" aria-label="精英奖励"><small>精英奖励</small><h2></h2><div></div><button type="button" class="later">稍后再选</button></section>';
    panel.querySelector('h2').textContent=prize.slot?prize.label:'选择一份战利品';
    const list=panel.querySelector('div');
    const option=(title,text,button,action,enabled=true)=>{
      const b=document.createElement('button');b.type='button';
      for(const [name,s] of [['b',title],['span',text],['strong',button]]){
        const node=document.createElement(name);node.textContent=s;b.append(node);
      }
      b.disabled=!enabled;b.onclick=action;list.append(b);
    };
    for(const pack of x.packs||[]){
      const p=D.PACKS.find(t=>t.id===pack.packId);
      option(p.name,p.subtitle,'免费开启',()=>open(pack));
    }
    for(const {slot,mod} of x.mods||[]){
      const tpl=D.SLOT_UPGRADES.find(t=>t.id===slot),m=D.getSlotModById(mod);
      const o={kind:'slot',slotId:slot,modId:mod,tpl,sold:false};
      const cost=game.getGoodsOfferCost(o);
      option(tpl.name,m.name+' · '+m.short,cost?cost+' 金强化':'免费强化',()=>{
        if(game.run!==r||receipt(r)!==x||game.activePackState)return;
        close();game.buyGoodsOffer(-1,o);
      },r.gold>=cost);
    }
    panel.querySelector('.later').onclick=close;
    document.getElementById('stage').append(panel);
  }
  function render(game,btn,log){
    const x=receipt(game.run);
    if(!x||!btn)return;
    const reward=rewards[x.key];
    btn.classList.remove('hidden');
    btn.style.setProperty('--tag-col','#ffe195');
    btn.innerHTML='<span class="camp-skip-top"></span><span class="camp-skip-sub"></span>';
    btn.firstChild.textContent=reward.label;
    btn.lastChild.textContent=reward.relic?'购买时自动抵扣 · 限本店':reward.slot?'选择强化 · 限本店':'点击领取 · 限本店';
    btn.onclick=()=>reward.relic?game.toast('购买一件秘宝时自动减 6 金，货架已显示优惠价'):prompt(game,log);
  }
  MT.Expedition={rewardKey,rewardLabel:key=>rewards[key].label,active,recovery,restHeal,init,starter,route,award,receipt,offerBonus,prepareShop,discount,use,render,prompt,close};
})();
