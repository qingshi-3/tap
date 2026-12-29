// Exploration v3. The ordered trail stores the entrance to every gate, including
// those with the same boss. A pending choice belongs to that exact node.
(function(MT){
  'use strict';
  const clone=x=>JSON.parse(JSON.stringify(x));
  const active=r=>r?.explore?.version===3;
  const here=r=>{
    const m=r.explore, i=m.trail.length-1;
    return m.steps[i].nodes.find(n=>n.id===m.trail[i]);
  };
  const service=n=>n.kind==='rescue'||n.kind==='relay';
  const free=n=>n.kind==='camp'||n.kind==='story';
  const stageFor=n=>n.kind==='boss'?'boss':n.market?'outpost':service(n)?'support':'approach';
  const choices=r=>here(r).next;
  const atBoss=r=>active(r)&&r.phase==='shop'&&r.explore.steps[r.explore.trail.length]?.kind==='boss';
  const checkPoint=r=>r.explore.steps[r.explore.trail.length-1];
  function init(r,seed){
    const D=MT.V14_DATA, events=MT.ExploreEvents;
    const steps=MT.JourneyGraph.generate(seed);
    let s=seed>>>0;
    const roll=n=>Math.floor(((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)*n);
    const stories=events.stories.slice(), chains=events.chains.slice(), seen=new Set();
    const pools={};
    for(const {wave:w,act,nodes} of steps){
      for(const n of nodes){
        if(n.kind==='story'){
          const pool=w<=6&&chains.length?chains:stories;
          if(!pool.length)pool.push(...events.stories);
          n.event=pool.splice(roll(pool.length),1)[0];
        }else if(n.kind==='camp')n.event='rest';
        else if(service(n))n.event=n.kind;
        else if(n.kind==='boss'){
          if(w===3)n.event='sendoff';
          if(w===6)n.event='relief';
        }
        if(n.market||free(n)||n.kind==='boss')continue;
        if(!pools[w]?.length)pools[w]=D.EXPEDITION_OUTPOSTS.filter(t=>t.band===act&&t.id!==r.encounterSeq.outpost[w-1]);
        const pool=pools[w];
        const fresh=pool.filter(t=>!seen.has(t.id)), options=fresh.length?fresh:pool;
        const tpl=options[roll(options.length)];
        n.foe=tpl.id; seen.add(tpl.id); pool.splice(pool.indexOf(tpl),1);
      }
    }
    r.explore={version:3,seed,steps,trail:[steps[0].nodes[0].id],resolved:{},flags:{}};
  }
  // Invoked from save validation even before the game data scripts are loaded.
  function valid(r,storyIds){
    const {explore:m,wave,stage,phase}=r;
    if(!Number.isInteger(m.seed)||r.endless||r.isTutorial||r.encounterSeq?.expedition!==1||
       !['battle','shop'].includes(phase)||!Number.isInteger(wave)||wave<1||wave>8||
       !m.flags||typeof m.flags!=='object'||Array.isArray(m.flags)||
       !m.resolved||typeof m.resolved!=='object'||Array.isArray(m.resolved)||
       !Array.isArray(m.trail)||!m.trail.length||m.trail.length>30||!MT.JourneyGraph.valid(m.steps))return false;
    for(const step of m.steps)for(const n of step.nodes){
      const ev=n.event;
      if(n.kind==='story'){
        if(!storyIds.has(ev)||ev==='sendoff'||step.wave>6&&['messenger','caravan'].includes(ev))return false;
      }else{
        const expected=service(n)?n.kind:n.kind==='camp'?'rest':n.kind==='boss'?
          ({3:'sendoff',6:'relief'})[step.wave]:undefined;
        if(ev!==expected)return false;
      }
      if(!free(n)&&!n.market&&n.kind!=='boss'&&(typeof n.foe!=='string'||!n.foe.startsWith('o_')))return false;
    }
    let prev,receipts=0;
    for(const [i,id] of m.trail.entries()){
      const step=m.steps[i],n=step.nodes.find(t=>t.id===id);
      if(!n||prev&&!prev.next.includes(id))return false;
      const done=i<m.trail.length-1||phase==='shop'||!!r.kings;
      if(n.market&&r.encounterSeq.routeChoices[step.wave-1]!== (n.kind==='elite'?'elite':'post'))return false;
      if(Object.prototype.hasOwnProperty.call(m.resolved,id)){
        const entry=m.resolved[id];
        if(!done||!n.event||entry?.id!==n.event||![0,1,2].includes(entry.index))return false;
        receipts++;
      }else if(n.event&&(i<m.trail.length-1||r.savedShop||r.savedPack))return false;
      prev=n;
    }
    if(receipts!==Object.keys(m.resolved).length)return false;
    const w=checkPoint(r).wave,boss=prev.kind==='boss';
    if(phase==='battle')return !free(prev)&&stage===stageFor(prev)&&wave===w&&(!r.kings||boss&&w===8);
    if(boss)return wave===w+1&&stage==='outpost';
    if(wave!==w)return false;
    if(prev.market)return stage==='boss';
    return !r.savedShop&&!r.savedPack&&stage===stageFor(prev);
  }
  function enemy(r,n=here(r),wave=r.wave){
    const D=MT.V14_DATA;
    if(n.kind==='boss')return MT.Exploration.chapterBoss(r,wave);
    if(n.market)return D.getRouteEncounter(wave,r.encounterSeq,n.kind==='elite'?'elite':'post');
    const e=D.getRouteEncounter(wave,{expedition:1,outpost:{[wave-1]:n.foe}},'post');
    if(n.kind==='raid'){
      for(const k of ['maxHp','armor','breakThreshold','heavyDmg','ultDmg'])e[k]=Math.round(e[k]*1.18);
    }
    return {...e,stage:stageFor(n),roadKind:n.kind,speedHits:0,reward:['skirmish','raid'].includes(n.kind)?2:0};
  }
  function view(r){
    const m=r.explore,ev=MT.ExploreEvents;
    const info={
      post:['普通前哨','选择路线后揭晓对手。','胜利获得赏金和利息，可争取速胜金'],
      elite:['挑战精英','选择路线后揭晓对手。','胜利获得精英奖励，战后可在本店领取'],
      raid:['强敌','敌人生命和伤害提高 18%。','胜利 +2 金'],
      patrol:['巡逻队','击败巡逻队，沿连线继续前进。','无赏金、利息与速胜金'],
      skirmish:['遭遇战','击退拦路的敌军。','胜利 +2 金'],
      camp:['休整营地','免战，可选择治疗或为队员刻印。','可放弃'],
      story:['未知奇遇','抵达后揭晓，可选择参与或离开。','免战'],
      relay:['轮换战','胜利后可用一名新队员替换现有队员。','3 金换人 · 可放弃'],
      rescue:['救援战','胜利后可从两名队员中招募一名。','2 金招募 · 可放弃']
    };
    const steps=m.steps.map(({wave,act,kind,nodes},i)=>({wave,act,kind,nodes:nodes.map(n=>{
      const boss=n.kind==='boss',done=m.trail[i]===n.id&&(i<m.trail.length-1||r.phase==='shop'||r.kings);
      const out={id:n.id,next:n.next,kind:n.kind,market:boss?wave<8:n.market};
      if(boss){
        if(wave<=r.wave)out.enemy=enemy(r,n,wave);
        return {...out,title:out.enemy?.name||'未知首领',hint:'抵达本章后揭晓。',
          reward:wave===8?'通关后可挑战十王':n.event?'战后可删牌，进入下一幕':nodes.length>1?'各路挑战同一首领，胜后沿原路继续':'战后进入下一章'};
      }
      if(n.kind==='story'&&m.resolved[n.id])return {...out,...ev.describe(n.event)};
      const [title,hint,reward]=info[n.kind];
      if(done&&!free(n))out.enemy=enemy(r,n,wave);
      const short=!done&&!n.market&&service(n)&&choices(r).includes(n.id)&&ev.supportCost[n.kind]>r.gold;
      const price=short?reward+' · 金币不足，本战无赏金':reward;
      return {...out,title:out.enemy?.name||title,hint,reward:price,unknown:n.kind==='story'};
    })}));
    return {steps,chosen:m.trail.slice(),available:choices(r),selecting:r.phase==='shop',
      forced:MT.Exploration.specialStage(r.stage)};
  }
  function save(game,r,next){
    if(game.run!==r||game.meta.data.activeRun?.runId!==r.runId)return false;
    if(!game.meta.commitReward({activeRun:clone(next)})){
      game.toast('进度未保存，请重试');return false;
    }
    Object.assign(r,next);return true;
  }
  // An event, its payment, and its receipt are committed before opening the
  // store or map. A reload before the commit must offer the same choice.
  function pending(game,track){
    const r=game.run,m=r.explore,n=here(r);
    if(r.phase!=='shop'||!n.event||m.resolved[n.id])return false;
    if(document.getElementById('explore-event'))return true;
    const ev=MT.ExploreEvents;
    game._stopBattleStage();
    game.tavernShopStage?.stop();
    MT.tips?.clear?.();
    ev.open(game,n.event,(index,uid)=>{
      if(game.run!==r||r.explore!==m||m.resolved[n.id]||r.phase!=='shop'||!document.getElementById('explore-event'))return;
      const next=clone(r),msg=ev.apply(next,n.event,index,uid);
      if(msg==null){game.toast('条件已改变，请重新选择');return}
      next.explore.resolved[n.id]={id:n.event,index};
      const delta={node_id:n.id,chapter:checkPoint(r).wave,route:n.kind,event_id:n.event,option:index,
        gold_delta:next.gold-r.gold,hp_delta:next.squadHp-r.squadHp,deck_delta:next.roster.length-r.roster.length,
        roster_added:next.roster.find(h=>!r.roster.some(t=>t.uid===h.uid))?.id||'none',
        unit_id:r.roster.find(h=>h.uid===uid)?.id||'none'};
      if(!save(game,r,next))return;
      track(service(n)?'support_pick':'event_pick',r,{...MT.Exploration.shopData(r),...delta});
      ev.close();game.openShop();
      if(index!==2)game.toast(msg);
    });
    return true;
  }
  function depart(game,track,id){
    const r=game.run,m=r.explore,Z=MT.Exploration,X=MT.Expedition;
    if(r.phase!=='shop'||!choices(r).includes(id)||pending(game,track))return;
    const step=m.steps[m.trail.length],n=step.nodes.find(t=>t.id===id);
    if(!n||r.wave!==step.wave)return;
    const next=clone(r),w=r.wave,prevStage=r.stage,exiting=!Z.specialStage(prevStage);
    if(X.receipt(r)){
      const receipt=next.journey.receipts[w];receipt.expired=true;
      delete receipt.packs;delete receipt.mods;
    }
    next.explore.trail.push(id);
    next.savedPack=next.savedShop=null;
    next.stage=stageFor(n);
    next.phase=free(n)?'shop':'battle';
    if(n.market)next.encounterSeq.routeChoices[w-1]=n.kind==='elite'?'elite':'post';
    const foe=free(n)?null:enemy(next,n);
    if(n.kind==='elite')next.journey.rewards[w]??=X.rewardKey(next,foe.elite);
    if(!save(game,r,next))return;
    if(exiting)track('shop_exit',r,{...Z.shopData(r),stage:prevStage});
    track('route_pick',r,{node_id:id,stage:r.stage,route:n.kind,choices:m.steps[m.trail.length-1].nodes.find(t=>t.id===m.trail.at(-1)).next.join('|'),
      enemy_id:foe?.id||'none',squad_hp:r.squadHp,unknown:n.kind==='story',next_choices:n.next.join('|')});
    MT.ExploreMap.close();
    if(free(n))game.openShop();
    else game.transition.play(n.kind==='boss'?'boss':'battle',()=>game.startWaveBattle(w,next.stage),n.kind==='boss'?foe:null);
  }
  MT.JourneyRun={init,valid,active,here,atBoss,view,enemy,pending,depart};
})(window.MT=window.MT||{});
