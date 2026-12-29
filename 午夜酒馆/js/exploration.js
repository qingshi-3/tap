// Persist the graph, not rendered encounters. All callbacks are scoped to a run and shop.
(() => {
  'use strict';
  const MT=window.MT, D=MT.V14_DATA, X=MT.Expedition, events=MT.ExploreEvents;
  const clone=x=>JSON.parse(JSON.stringify(x));
  const byId=id=>document.getElementById(id);
  function init(run, seed=Math.floor(Math.random()*4294967296), version=2) {
    if(version===4)return MT.JourneyV4.init(run,seed);
    if(version===3)return MT.JourneyRun.init(run,seed);
    let s=seed;
    const roll=n=>Math.floor(((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)*n);
    const pool=events.stories.slice();
    const rest=roll(2)?4:8, quiet=[4,5,7][roll(3)];
    const delayed=rest===4?5:roll(2)?4:5;
    const first=roll(2);
    const ids={2:events.chains[first],3:'sendoff',6:'relief',[rest]:'rest',[delayed]:events.chains[1-first]};
    const columns=[];
    for(let w=1;w<=8;w++){
      const nodes=[];
      const add=(kind,id,extra={})=>nodes.push({kind,id:w+id,next:[],...extra});
      add('post','p');
      if(w>1){
        if(version===2||w!==quiet)add('elite','e');
        const event=ids[w]||pool.splice(roll(pool.length),1)[0];
        add([rest,6].includes(w)?'camp':'story','s',{event,unknown:!['sendoff','relief','rest'].includes(event)});
      }
      columns.push(nodes);
    }
    if(version===2){
      const approaches=[[]], supports=[[]], used=new Set();
      for(let w=2;w<=8;w++){
        // Every edge runs to the same or an adjacent lane. Both wings can
        // reach the middle, including the two guaranteed removal stops.
        const [post,elite,side]=columns[w-1];
        const routes=[elite,...([3,6].includes(w)?[side,post]:[post,side])];
        if(roll(2))routes.reverse();
        columns[w-1]=routes;
        const pool=D.EXPEDITION_OUTPOSTS.filter(t=>t.band===act(w)&&t.id!==run.encounterSeq.outpost[w-1]);
        const draw=()=>{
          const fresh=pool.filter(t=>!used.has(t.id));
          const choices=fresh.length?fresh:pool;
          const id=choices[roll(choices.length)].id;
          pool.splice(pool.findIndex(x=>x.id===id),1);
          used.add(id);
          return id;
        };
        const middle=[rest===4?5:4,7].includes(w)?'bypass':'skirmish';
        const wing=['rescue',middle,'relay'];
        if(roll(2))wing.reverse();
        const support=wing.map((kind,j)=>({kind,id:w+'u'+j,foe:kind==='bypass'?null:draw(),
          next:(j===0?routes.slice(0,2):j===1?[routes[1]]:routes.slice(1)).map(n=>n.id)}));
        supports.push(support);
        const order=roll(2)?['patrol','raid']:['raid','patrol'];
        approaches.push(order.map((kind,j)=>({id:w+(kind==='raid'?'r':'a'),foe:draw(),kind,
          next:support.slice(j,j+2).map(n=>n.id)})));
      }
      columns.forEach((col,i)=>col.forEach(n=>n.next=[i+1+'b']));
      run.explore={version,seed,columns,approaches,supports,trail:[],supportTrail:[],drafts:{},chosen:['1p'],resolved:{},flags:{}};
      return;
    }
    for(let i=0;i<7;i++){
      const left=columns[i], right=columns[i+1];
      // Every path keeps the safe fight and both removal opportunities. The
      // other edges rotate: a profitable detour can cost next chapter's elite.
      const start=roll(left.length);
      left.forEach((node,j)=>{
        node.next=right.filter((to,t)=>!t||!i||right.length===2||([3,6].includes(i+2)&&t===2)||
          (j+start+t)%left.length!==0).map(x=>x.id);
      });
    }
    run.explore={version:1,seed,columns,chosen:['1p'],resolved:{},flags:{}};
  }
  function current(r) {
    if(r.explore?.version>=3)return MT.JourneyRun.here(r);
    const m=r.explore;
    return m?.columns[r.wave-1]?.find(x=>x.id===m.chosen[r.wave-1]);
  }
  // Only routes with a completed encounter can display a combatant.
  // v1 saves used 'unknown' on some random stories only. Use the actual
  // category and receipt so old maps follow the same reveal rules.
  function describe(r,n,w) {
    const m=r.explore;
    const visited=m.chosen[w-1]===n.id && (w<r.wave || (w===r.wave && r.stage==='boss'));
    const sendoff=n.event==='sendoff';
    const kind=sendoff?'sendoff':n.kind;
    const mystery=kind==='story' && !m.resolved[w];
    const base={id:n.id,kind,next:n.next};
    if(mystery)return {...base,unknown:true,title:'未知奇遇',
      hint:'击败前哨后揭晓，届时可选择参与或离开。',reward:'保留赏金和利息 · 放弃速胜金'};
    if(kind==='camp'||sendoff)return {...base,...events.describe(n.event)};
    if(!visited){
      if(kind==='elite')return {...base,title:'挑战精英',hint:'对手更强，确认路线后揭晓。',
        reward:'胜利可获一份精英奖励'};
      return {...base,title:'普通前哨',hint:'确认路线后揭晓对手。',
        reward:'胜利获得赏金和利息 · 速胜额外 +2 金'};
    }
    const enemy=D.getRouteEncounter(w,r.encounterSeq,kind==='elite'?'elite':'post');
    if(kind==='story')return {...base,enemy,...events.describe(n.event)};
    if(kind==='elite'){
      const key=r.journey.rewards[w]??enemy.elite;
      return {...base,enemy,title:enemy.name,hint:enemy.eliteHint,reward:X.rewardLabel(key)};
    }
    return {...base,enemy,title:enemy.name,hint:enemy.routeHint};
  }
  const act=w=>w<=3?1:w<=6?2:3;
  const clearShards=(meta,lv,mult=1)=>meta.calcRunShards(8,true,mult*1.7,lv);
  const specialStage=stage=>stage==='approach'||stage==='support';
  const roadInfo={
    patrol:['巡逻队','常规战斗，战后继续选路。','无赏金、利息和速胜金'],
    raid:['强敌','敌人生命与伤害提高 18%，战后继续选路。','胜利 +2 金'],
    rescue:['救援战','击退围兵，可从两名队员中招募一名。',events.describe('rescue').reward+' · 可放弃'],
    relay:['轮换战','护送援军，可选一名新队员替换现有队员。',events.describe('relay').reward+' · 可放弃'],
    skirmish:['遭遇战','击退敌军，沿中路前进。','胜利 +2 金'],
    bypass:['捷径','绕开支援战，沿中路前进。','免战 · 放弃本次支援奖励']
  };
  function roadNode(m,w,stage){
    const support=stage==='support';
    const id=(support?m.supportTrail:m.trail)[w-2];
    return (support?m.supports:m.approaches)[w-1].find(n=>n.id===id);
  }
  // Shops, the map, transitions and combat all use the same base stats.
  // Ascension is applied by the caller after this chapter adjustment.
  function chapterBoss(r,w=r.wave){
    const boss=D.getStageEncounter(w,'boss',r.encounterSeq);
    if(r.explore?.version>=2&&w>1){
      const mult=w<=3?1.05:w<=6?1.12:1.18;
      for(const k of ['maxHp','breakThreshold','shieldGain','armor','heavyDmg','ultDmg'])boss[k]=Math.round(boss[k]*mult);
    }
    return boss;
  }
  function approachBoss(r,w=r.wave,stage=r.stage) {
    if(r.explore.version===4)return MT.JourneyV4.enemy(r);
    if(r.explore.version===3)return MT.JourneyRun.enemy(r);
    const n=roadNode(r.explore,w,stage);
    const enemy=D.getRouteEncounter(w,{expedition:1,outpost:{[w-1]:n.foe}},'post');
    if(n.kind==='raid'){
      for(const k of ['maxHp','breakThreshold','armor','heavyDmg','ultDmg'])enemy[k]=Math.round(enemy[k]*1.18);
    }
    return {...enemy,stage,speedHits:0,reward:['raid','skirmish'].includes(n.kind)?2:0,roadKind:n.kind};
  }
  function actsView(r){
    const m=r.explore, steps=[], chosen=[...m.chosen,...m.trail,...m.supportTrail];
    const forced=specialStage(r.stage)&&r.phase==='shop';
    const selecting=forced||(r.stage==='outpost'&&r.phase==='shop'&&r.wave>1&&!current(r));
    let available=[];
    for(let w=1;w<=8;w++){
      const add=(kind,nodes)=>steps.push({wave:w,act:act(w),kind,nodes});
      if(w>1){
        for(const [stage,road] of [['approach',m.approaches],['support',m.supports]]){
          add(stage,road[w-1].map(n=>{
            const done=chosen.includes(n.id)&&n.foe&&(w<r.wave||r.stage!==stage||forced);
            const [title,hint,reward]=roadInfo[n.kind];
            const short=forced&&w===r.wave&&r.stage==='approach'&&events.supportCost[n.kind]>r.gold;
            return {kind:n.kind,id:n.id,next:n.next,title,hint,reward:reward+(short?' · 当前金币不足':''),
              ...(done?{enemy:approachBoss(r,w,stage)}:{})};
          }));
        }
        if(w===r.wave&&selecting)available=forced?roadNode(m,w,r.stage).next:m.approaches[w-1].map(n=>n.id);
      }
      add('route',m.columns[w-1].map(n=>describe(r,n,w)));
      const enemy=w<=r.wave?chapterBoss(r,w):null;
      const id=w+'b';
      if(w<r.wave||r.kings)chosen.push(id);
      if(w===r.wave&&r.stage==='boss')available=[id];
      add('boss',[{id,kind:'boss',title:enemy?.name||'未知首领',hint:enemy?'在商店整备后挑战。':'进入本章后揭晓。',
        reward:w===8?'通关后可挑战十王':'胜利后恢复生命，进入下一章',next:m.approaches[w]?.map(n=>n.id)||[],...(enemy?{enemy}:{})}]);
    }
    return {steps,chosen,available,selecting,forced};
  }
  function view(r) {
    if(r.explore.version===4)return MT.JourneyV4.view(r);
    if(r.explore.version===3)return MT.JourneyRun.view(r);
    if(r.explore.version===2)return actsView(r);
    const m=r.explore;
    return {columns:m.columns.map((nodes,i)=>({wave:i+1,boss:i<r.wave?D.getStageEncounter(i+1,'boss',r.encounterSeq):null,
        nodes:nodes.map(n=>describe(r,n,i+1))})),chosen:m.chosen.slice(),
      available:current(r)?.next||m.columns[r.wave-2]?.find(x=>x.id===m.chosen[r.wave-2])?.next||[],
      selecting:r.stage==='outpost'&&r.wave>1&&!current(r)};
  }
  function commit(game,r,next) {
    if(game.run!==r||game.meta.data.activeRun?.runId!==r.runId)return false;
    if(!game.meta.commitReward({activeRun:clone(next)})){
      game.toast('进度未保存，请重试');return false;
    }
    Object.assign(r,next);
    return true;
  }
  function resume(game){
    game.tavernShopStage?.start();
    game.startCardFxLoop();
  }
  function draft(game,track){
    const r=game.run, m=r.explore, w=r.wave;
    if(r.stage!=='support'||r.phase!=='shop'||m.drafts[w])return false;
    const id=roadNode(m,w,'support').kind;
    if(!['rescue','relay'].includes(id))return false;
    if(byId('explore-event'))return true;
    events.open(game,id,(index,uid)=>{
      if(game.run!==r||r.wave!==w||r.stage!=='support'||r.phase!=='shop'||r.explore.drafts[w]||!byId('explore-event'))return;
      const next=clone(r);
      const outcome=events.apply(next,id,index,uid);
      if(outcome==null){game.toast('条件已改变，请重新选择');return}
      next.explore.drafts[w]={id,index};
      const cost=r.gold-next.gold;
      const added=next.roster.find(h=>!r.roster.some(x=>x.uid===h.uid));
      const lost=r.roster.find(h=>h.uid===uid);
      if(!commit(game,r,next))return;
      track('support_pick',r,{route:id,option:index,gold_delta:-cost,roster_added:added?.id||'none',unit_id:lost?.id||'none',...shopData(r)});
      events.close();
      map(game,track);
      if(index!==2)game.toast(outcome);
    });
    return true;
  }
  function map(game,track) {
    const r=game.run,shop=game.shop,w=r.wave;
    if(r.phase!=='shop'||game.activePackState||byId('expedition-loot')||byId('explore-event')||byId('explore-map'))return;
    if(r.explore.version===4)return MT.JourneyV4.open(game,track);
    byId('toast-banner')?.classList.remove('show');
    const linked=r.explore.version===3;
    if(linked?MT.JourneyRun.pending(game,track):draft(game,track))return;
    const model=view(r);
    MT.tips?.clear?.();
    game.closeShopInspector();
    game.tavernShopStage?.stop();
    MT.ExploreMap.open(game,{...model,onHelp:()=>MT.ExploreModeUI.help(game),
      onClose(){MT.ExploreMap.close();if(model.forced)game.showTitleScreen();else resume(game)},
      onPick(id){
        if(!model.selecting||r.phase!=='shop'||game.run!==r||game.shop!==shop||r.wave!==w||
          (!linked&&current(r))||!model.available.includes(id)||!byId('explore-map'))return;
        if(linked)return MT.JourneyRun.depart(game,track,id);
        const support=r.stage==='approach';
        const lead=(support?r.explore.supports:r.explore.approaches)?.[w-1].find(x=>x.id===id);
        if(lead){
          const next=clone(r);
          (support?next.explore.supportTrail:next.explore.trail).push(id);
          next.stage=support?'support':'approach';
          next.phase=lead.kind==='bypass'?'shop':'battle';
          next.savedPack=next.savedShop=null;
          if(!commit(game,r,next))return;
          if(!support)track('shop_exit',r,{...shopData(r),stage:'outpost'});
          track('route_pick',r,{stage:r.stage,route:lead.kind,node_id:id,choices:model.available.join('|'),
            enemy_id:lead.foe||'none',squad_hp:r.squadHp,next_choices:lead.next.join('|')});
          MT.ExploreMap.close();
          if(lead.kind==='bypass')map(game,track);
          else game.transition.play('battle',()=>game.startWaveBattle(w,next.stage));
          return;
        }
        const n=r.explore.columns[w-1].find(x=>x.id===id);
        if(!n)return;
        const next=clone(r);
        next.stage='outpost';
        next.explore.chosen.push(id);
        next.encounterSeq.routeChoices[w-1]=n.kind==='elite'?'elite':'post';
        const enemy=n.kind==='camp'?null:D.getRouteEncounter(w,next.encounterSeq,next.encounterSeq.routeChoices[w-1]);
        if(n.kind==='elite')next.journey.rewards[w]??=X.rewardKey(r,enemy.elite);
        next.savedPack=next.savedShop=null;
        const camp=n.kind==='camp';
        let interest=0,grant=0;
        if(camp){
          next.stage='boss';next.lastClearedStage='camp';
          interest=D.interestOf(next.gold,next.hero,game.hasContract('c_compound_ledger')).amount;
          if(w!==6)grant=Math.ceil(D.getRouteEncounter(w,next.encounterSeq,'post').reward/2);
          next.explore.campIncome={wave:w,grant,interest};
          next.gold+=grant+interest;
        }else next.phase='battle';
        const before=shopData(r);
        if(!commit(game,r,next))return;
        if(!model.forced)track('shop_exit',r,{...before,stage:'outpost'});
        track('route_pick',r,{stage:'outpost',route:n.kind,node_id:id,choices:model.available.join('|'),
          enemy_id:enemy?.id||'none',unknown:n.kind==='story'&&n.event!=='sendoff',gold_income:grant+interest,gold_interest:interest,
          squad_hp:r.squadHp,next_choices:n.next.join('|')});
        MT.ExploreMap.close();
        if(camp)game.openShop();
        else game.transition.play('battle',()=>game.startWaveBattle(w,'outpost'));
      }
    });
  }
  function shopData(r) {
    const slots=r.slotLevels||{};
    return {squad_hp:r.squadHp,gold_balance:r.gold,deck_size:r.roster.length,
      relic_count:r.relics.length,hand_level:slots.hand,slot_levels:[slots.slot1,slots.slot2,slots.slot3].join('|'),
      inscriptions:r.roster.reduce((s,h)=>s+Number(!!h.weaponRune)+Number(!!h.soulSeal),0)};
  }
  // Called only for a newly generated shop. The grant and the shop are saved together.
  function prepare(game,track) {
    const r=game.run;
    if(r.isTutorial||r.endless)return;
    if(r.explore&&r.stage==='boss'){
      const payoff=events.arrive(r,r.wave);
      if(payoff){
        r.explore.arrival={wave:r.wave,text:payoff};
        if(r.explore.version===3||!current(r)?.event)game.shop.triggeredTagNames.push(payoff);
        track('event_arrival',r,shopData(r));
      }

    }
    track('shop_enter',r,{...shopData(r),offers:game.shop.packOffers.map(p=>p.packId).join('|')});
  }
  function pending(game,track) {
    const r=game.run,shop=game.shop,w=r.wave;
    if(r.explore?.version===3)return MT.JourneyRun.pending(game,track);
    if(!r.explore||r.stage!=='boss'||r.phase!=='shop'||r.savedPack||r.explore.resolved[w])return false;
    const n=current(r);
    if(!n?.event)return false;
    if(byId('explore-event'))return true;
    MT.tips?.clear?.();
    game.tavernShopStage?.stop();
    events.open(game,n.event,(index,uid)=>{
      if(game.run!==r||game.shop!==shop||r.phase!=='shop'||r.wave!==w||r.explore.resolved[w]||!byId('explore-event'))return;
      const next=clone(r);
      const outcome=events.apply(next,n.event,index,uid);
      if(outcome==null){game.toast('条件已改变，请重新选择');return}
      next.explore.resolved[w]={id:n.event,index};
      const delta={roster_added:next.roster.filter(h=>!r.roster.some(x=>x.uid===h.uid)).map(h=>h.id).join('|')||'none',
        gold_delta:next.gold-r.gold,hp_delta:next.squadHp-r.squadHp,
        deck_delta:next.roster.length-r.roster.length,unit_id:r.roster.find(x=>x.uid===uid)?.id||'none'};
      if(!commit(game,r,next))return;
      track('event_pick',r,{event_id:n.event,option:index,...delta,...shopData(r)});
      events.close();
      game.tavernShopStage?.setState({wave:w,roster:r.roster});
      game.renderShop();
      resume(game);
      game.toast(outcome);
    });
    return true;
  }
  MT.Exploration={init,current,view,map,prepare,pending,shopData,chapterBoss,approachBoss,clearShards,specialStage};
})();
