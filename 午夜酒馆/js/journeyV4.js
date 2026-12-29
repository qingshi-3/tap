// Exploration v4. A stop is one committed choice. Its rewards, stock and
// pending follow-ups live in the same snapshot as the path that led to it.
(function(MT){
  'use strict';
  const clone=x=>JSON.parse(JSON.stringify(x));
  const active=r=>r?.explore?.version===4 && !r.kings;
  const here=r=>MT.JourneyRun.here(r);
  const peaceful=n=>['tavern','camp','story'].includes(n.kind);
  const stage=n=>n.kind==='boss'?'boss':n.kind==='post'?'outpost':'approach';
  const road=n=>!peaceful(n)&&n.kind!=='boss';
  const actOf=w=>w<4?1:w<7?2:3;
  const info={
    post:['前哨','击败敌人，选择第一位援军。'],
    elite:['精英','强敌守卫着两件秘宝，胜后任选一件。'],
    raid:['强敌','生命和伤害提高 18%。'],
    patrol:['巡逻队','战胜巡逻队，继续远征。'],
    tavern:['酒馆','明码招募 · 购买秘宝与用品 · 送别队员'],
    story:['奇遇','抵达后揭晓，可以参与或离开。'],
    camp:['营地','疗伤最多 30 点，或训练一名队员。'],
    boss:['首领','抵达本章后揭晓。']
  };
  const coin=n=>n.kind==='boss'?4:['elite','raid'].includes(n.kind)?3:2;
  function generate(seed){
    let state=seed>>>0;
    const roll=n=>Math.floor((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296*n);
    const steps=[];
    // Nested arrays form parallel itineraries with distinct destinations.
    // Rows can merge or branch but cannot cross. Later choices depend on the
    // road taken, including when to risk a fight before resting or shopping.
    function leg(wave,...paths){
      for(let i=paths.length-1;i>0;i--){
        const j=roll(i+1);
        [paths[i],paths[j]]=[paths[j],paths[i]];
      }
      for(let pos=0;pos<paths[0].length;pos++){
        const prev=steps.at(-1),i=steps.length;
        const nodes=paths.map((path,j)=>{
          const kind=path[pos], n={kind,id:'v'+i+'_'+j,next:[]};
          if(kind==='boss'&&[3,6].includes(wave))n.event=wave===3?'sendoff':'relief';
          if(kind==='camp')n.event='camp';
          return n;
        });
        steps.push({wave,act:actOf(wave),kind:nodes[0].kind==='boss'?'boss':'road',nodes});
        if(!prev)continue;
        // Each boundary may branch in one direction, never both. A story
        // always leaves at least one road fight before the chapter boss.
        const curves=nodes.map(()=>roll(2));
        prev.nodes.forEach((n,j)=>{
          n.next=nodes.filter((to,k)=>{
            if(nodes.length===1||prev.nodes.length===1)return true;
            if(pos===0)return j===1||k===(j===0?0:1);
            if(n.kind==='story'&&to.kind==='story')return false;
            return j===k||Math.abs(j-k)===1&&curves[Math.min(j,k)]===Number(k>j);
          }).map(x=>x.id);
        });
      }
    }
    const single=(w,k)=>leg(w,[k]);
    const fork=(w,...kinds)=>leg(w,...kinds.map(k=>[k]));
    const boss=w=>single(w,'boss');
    single(1,'post');fork(1,'story','raid');boss(1);
    single(2,'tavern');
    leg(2,['patrol','story'],['story','raid'],['elite','patrol']);
    fork(2,'patrol','raid');boss(2);
    leg(3,['story','elite'],['patrol','story'],['raid','patrol']);
    single(3,'camp');boss(3);
    leg(4,['patrol','story'],['story','elite'],['raid','patrol']);
    single(4,'tavern');boss(4);
    leg(5,['elite','story'],['patrol','raid'],['story','patrol']);
    single(5,'camp');boss(5);
    leg(6,['story','raid'],['patrol','story'],['elite','patrol']);
    single(6,'tavern');boss(6);
    leg(7,['elite','story'],['patrol','raid'],['story','patrol']);
    single(7,'tavern');boss(7);
    leg(8,['patrol','story'],['story','elite'],['raid','patrol']);
    single(8,'tavern');single(8,'camp');boss(8);
    return steps;
  }
  function init(r,seed){
    const D=MT.V14_DATA,steps=generate(seed);
    const pools={};let s=seed>>>0;
    for(const {nodes,wave,act} of steps)for(const n of nodes){
      if(!['patrol','raid'].includes(n.kind))continue;
      const pool=pools[act]??=[];
      if(!pool.length)pool.push(...D.EXPEDITION_OUTPOSTS.filter(x=>x.band===act).map(x=>x.id));
      const j=(s=(Math.imul(s,22695477)+1)>>>0)%pool.length;
      n.foe=pool.splice(j,1)[0];
    }
    r.explore={version:4,seed,steps,trail:[steps[0].nodes[0].id],resolved:{},flags:{},
      departed:[],supply:null,loot:null,tavern:null,paidFarewells:0,skippedRecruits:[]};
    r.gold=r.hero.startGold||0;
    r.adShopRerollLeft=r.adPackRerollLeft=0;
    r.earlyRecruitAvailable=false;
    MT.JourneyCamp.sync(r);
  }
  const storyId=/^story(0[1-9]|[1-5][0-9]|60)$/;
  function valid(r){
    const m=r.explore;
    if(!Number.isInteger(m.seed)||r.endless||r.isTutorial||r.encounterSeq?.expedition!==1||
      !['battle','shop'].includes(r.phase)||!Array.isArray(m.steps)||m.steps.length!==33||
      !Array.isArray(m.trail)||!m.trail.length||m.trail.length>33||
      !m.resolved||!m.flags||!Array.isArray(m.departed)||!Array.isArray(m.skippedRecruits)||
      ![null,'shield','swap'].includes(m.supply)||r.savedShop||r.savedPack)return false;
    let prev,receipts=0,chapter=1;
    const seen=[];
    for(const [i,step] of m.steps.entries()){
      if(step?.wave!==chapter||step.act!==actOf(chapter)||!Array.isArray(step.nodes)||!step.nodes.length||step.nodes.length>3)return false;
      for(const [j,n] of step.nodes.entries()){
        const next=m.steps[i+1]?.nodes;
        if(!n||n.id!=='v'+i+'_'+j||!Object.hasOwn(info,n.kind)||!Array.isArray(n.next)||
          (n.kind==='boss')!==(step.kind==='boss')||!!n.next.length!==(i!==32)||
          n.next.some(id=>!Array.isArray(next)||!next.some(k=>k?.id===id)))return false;
        if(['patrol','raid'].includes(n.kind)&&!/^o_/.test(n.foe))return false;
      }
      if(step.kind==='boss')chapter++;
      if(i>=m.trail.length)continue;
      const n=step.nodes.find(a=>a.id===m.trail[i]);
      if(!n||prev&&!prev.next.includes(n.id))return false;
      const done=i<m.trail.length-1;
      if(n.kind==='story'){
        if(!storyId.test(n.event))return false;
        seen.push(n.event);
      }else{
        const event=n.kind==='camp'?'camp':n.kind==='boss'?({3:'sendoff',6:'relief'})[step.wave]:undefined;
        if(n.event!==event)return false;
      }
      if(m.resolved[n.id]){
        if(!n.event||m.resolved[n.id].id!==n.event||!done&&r.phase==='battle')return false;
        receipts++;
      }else if(done&&n.event)return false;
      prev=n;
    }
    if(chapter!==9||receipts!==Object.keys(m.resolved).length)return false;
    const w=m.steps[m.trail.length-1].wave;
    const s=m.stories;
    if(seen.length&&!s)return false;
    if(m.recentStories!=null&&!Array.isArray(m.recentStories))return false;
    if(s&&(!['seen','history','next','pending','original'].every(k=>Array.isArray(s[k]))||
      s.history.some(h=>!storyId.test(h?.id)||typeof h.text!=='string')||
      s.chain&&(![44,45,46].includes(s.chain.n)||!Number.isInteger(s.chain.due))||
      s.next.some(f=>!Array.isArray(f?.u))||new Set(s.seen).size!==s.seen.length||
      s.seen.length!==seen.length||s.seen.some((id,i)=>id!==seen[i])))return false;
    const offer=x=>typeof x?.id==='string'&&Number.isInteger(x.price)&&x.price>=0;
    const shelf=xs=>Array.isArray(xs)&&xs.every(offer);
    if(m.tavern&&(prev.kind!=='tavern'||m.tavern.node!==prev.id||
       !shelf(m.tavern.units)||!shelf(m.tavern.relics)||!offer(m.tavern.farewell)||!offer(m.tavern.supply)||
       !['shield','swap'].includes(m.tavern.supply.id)||m.tavern.farewell.id!=='farewell'))return false;
    const groups=['units','relics','runes'];
    if(m.loot&&(peaceful(prev)||m.loot.wave!==w||!groups.every(k=>shelf(m.loot[k]))||
      !groups.some(k=>m.loot[k].length)))return false;
    if(r.phase==='battle')return !peaceful(prev)&&!m.loot&&r.stage===stage(prev)&&r.wave===w&&(!r.kings||m.trail.length===33);
    const settledStage=prev.kind==='post'?'boss':prev.kind==='boss'?'outpost':'approach';
    return !r.kings&&r.stage===settledStage&&r.wave===w+Number(prev.kind==='boss')&&r.wave<=8;
  }
  // The original late chapters assume repeated shop upgrades. Keep attack
  // and encounter patterns intact under the three-act progression.
  function durability(e,wave){
    const scale=[1,1,1,.82,.60,.43,.37,.34][wave-1];
    for(const key of ['maxHp','breakThreshold','armor','shieldGain'])if(e[key])e[key]=Math.round(e[key]*scale);
    return e;
  }
  function enemy(r,n=here(r),wave=r.wave){
    const D=MT.V14_DATA;
    if(n.kind==='boss')return durability({...MT.Exploration.chapterBoss(r,wave),reward:wave===8?0:4,speedHits:0},wave);
    const e=n.foe?D.getRouteEncounter(wave,{expedition:1,outpost:{[wave-1]:n.foe}},'post')
      :D.getRouteEncounter(wave,r.encounterSeq,n.kind==='elite'?'elite':'post');
    if(n.kind==='raid')for(const k of ['maxHp','armor','breakThreshold','heavyDmg','ultDmg'])e[k]=Math.round(e[k]*1.18);
    return durability({...e,roadKind:n.kind,stage:stage(n),reward:coin(n),speedHits:0},wave);
  }
  function recruitAt(r,wave,through){
    const m=r.explore;
    let count=0;
    for(let i=0;i<through;i++)if(m.steps[i].wave===wave&&road(m.steps[i].nodes.find(n=>n.id===m.trail[i])))count++;
    return count<([2,3].includes(wave)?2:1);
  }
  function view(r){
    const m=r.explore, available=here(r).next;
    const steps=m.steps.map(({wave,act,kind,nodes},i)=>({wave,act,kind,nodes:nodes.map(n=>{
      const shown=wave<=r.wave, [title,hint]=info[n.kind],out={...n,title,hint,reward:''};
      if(n.kind==='story'){
        if(m.resolved[n.id])Object.assign(out,MT.JourneyStories.describe(n.event));
        else if(available.includes(n.id)){
          // Preview the same seeded story on a disposable copy. Scouting
          // must not draw a second event or write to the player's history.
          const copy=clone(r);
          copy.explore.trail.push(n.id);
          const clue=MT.JourneyStories.describe(MT.JourneyStories.pick(copy,n));
          out.hint=clue.hint;out.title=clue.title;out.unknown=true;
          out.reward='抵达后可参与或离开';
        }else out.unknown=true;
      }else if(!peaceful(n)){
        if(shown){
          out.enemy=enemy(r,n,wave);out.title=out.enemy.name;
        }
        const canRecruit=available.includes(n.id)&&road(n)&&recruitAt(r,wave,m.trail.length);
        out.reward=n.kind==='boss'?(wave===8?'击败后可挑战十王':n.event?'胜后可整编，生命延续至下幕':'胜后继续远征，生命延续至下章')
          :[n.kind==='elite'?'秘宝二选一':'',canRecruit?'免费招募三选一':''].filter(Boolean).join(' · ');
      }
      return out;
    })}));
    return {steps,chosen:m.trail.slice(),available,selecting:true,forced:true};
  }
  function reward(r,b){
    const m=r.explore,n=here(r),w=b.wave;
    const note=MT.JourneyStories.afterBattle(r,b);
    if(w!==8||n.kind!=='boss')MT.JourneyTavern.reward(r,{wave:w,
      recruit:road(n)&&recruitAt(r,w,m.trail.length-1),elite:n.kind==='elite',
      weave:n.kind==='boss'&&[3,6].includes(w)&&!!r.hero.evoFx?.bossEngravePack});
    return note;
  }
  function close(){
    MT.JourneyStories?.close();MT.JourneyCamp?.close();MT.JourneyTavern?.close();
    MT.ExploreEvents?.close();
  }
  // Carry only the IDs from the last two expeditions into the next draw.
  // Other modes and opening a fork preview never consume a story.
  function recent(meta){
    const list=meta.data.exploreStories;
    return Array.isArray(list)?list.filter(x=>x&&Array.isArray(x.seen)).slice(0,2):[];
  }
  function journal(game){
    if(document.getElementById('player-confirm'))return;
    const r=game.run,m=r.explore,s=m.stories;
    game.askPlayer('远征手记　·　第 '+m.trail.length+' / 33 站','','',null,[],'返回地图');
    const root=document.getElementById('player-confirm');
    root.classList.add('explore-mode-help','journey-log');
    const body=root.querySelector('#player-confirm-desc');
    function line(label,content){
      const row=document.createElement('span'),title=document.createElement('strong');
      title.textContent=label;row.append(title,document.createTextNode(content));body.append(row);
    }
    const name=h=>(h.shortName||h.name)+(h.journeyTrained?'★':'');
    const next=(s?.next||[]).map(f=>(f.boss?'首领战':'下战')+' · '+f.title);
    if(s?.chain)next.push('第 '+s.chain.due+' 章 · '+MT.JourneyStories.describe(MT.JourneyStories.ids[s.chain.n-1]).title);
    if(s?.offer)next.push('下家酒馆有约定');
    if(s?.ad)next.push('下次招募有额外人选');
    if(next.length)line('待办',next.join('　'));
    line('队员 '+r.roster.length,r.roster.map(name).join('、'));
    line('秘宝与用品',[...r.relics.map(name),{shield:'护卫旗',swap:'备用军令'}[m.supply]].filter(Boolean).join('、')||'暂无');
    for(const h of (s?.history||[]).slice().reverse()){
      line('第 '+h.wave+' 章',MT.JourneyStories.describe(h.id).title+'　'+h.text);
    }
  }
  function save(game,r,next){
    MT.JourneyCamp.sync(next);
    const patch={activeRun:clone(next)};
    if(next.explore.trail.length>r.explore.trail.length&&here(next).kind==='story'){
      patch.exploreStories=[{runId:r.runId,seen:next.explore.stories.seen.slice()},
        ...recent(game.meta).filter(x=>x.runId!==r.runId)].slice(0,2);
    }
    if(!valid(next)||!game.meta.commitReward(patch)){
      game.toast('进度未保存，请重试');return false;
    }
    Object.assign(r,next);return true;
  }
  function pending(game,track){
    const r=game.run,m=r.explore,n=here(r);
    if(r.phase!=='shop')return false;
    // Never let an old dialog overwrite a later receipt, even on double tap.
    function commit(fn){
      if(game.run!==r||r.explore!==m||r.phase!=='shop'||game.meta.data.activeRun?.runId!==r.runId)return false;
      const next=clone(r),message=fn(next);
      if(message==null){game.toast('条件已改变，请重新选择');return false}
      if(!save(game,r,next))return false;
      track('event_pick',r,{node_id:n.id,chapter:r.wave,route:n.kind,event_id:n.event||n.kind,
        gold_delta:r.gold-priorGold,hp_delta:r.squadHp-priorHp,deck_delta:r.roster.length-priorSize});
      close();game.openShop();
      if(message)game.toast(message);
      return true;
    }
    const priorGold=r.gold,priorHp=r.squadHp,priorSize=r.roster.length;
    if(MT.JourneyStories.pending(game,commit))return true;
    if(MT.JourneyTavern.pending(game,commit))return true;
    if(!n.event||m.resolved[n.id])return false;
    const resolve=fn=>commit(next=>{
      const msg=fn(next);
      if(msg!=null)next.explore.resolved[n.id]={id:n.event};
      return msg;
    });
    if(n.kind==='camp')MT.JourneyCamp.open(game,n,resolve);
    else if(n.kind==='story')MT.JourneyStories.open(game,n,resolve);
    else MT.ExploreEvents.open(game,n.event,(index,uid)=>resolve(next=>{
      const lost=next.roster.find(h=>h.uid===uid);
      const msg=MT.ExploreEvents.apply(next,n.event,index,uid);
      if(msg!=null&&lost&&!next.roster.includes(lost))next.explore.departed.push(lost);
      return msg;
    }));
    return true;
  }
  function open(game,track){
    game._stopBattleStage();
    game.tavernShopStage?.stop();
    game.closeShopInspector();
    game.shop=null;
    game.busy=false;
    MT.tips?.clear?.();
    for(const id of ['battle-view','tavern-view','deck-select-modal','top-hud'])document.getElementById(id)?.classList.add('hidden');
    MT.JourneyCamp.sync(game.run);
    if(pending(game,track))return;
    const r=game.run, m=r.explore;
    MT.ExploreMap.open(game,{...view(r),onHelp:()=>MT.ExploreModeUI.help(game),
      onClose:()=>{MT.ExploreMap.close();game.showTitleScreen()},
      onPick:id=>{
        if(game.run!==r||r.explore!==m||r.phase!=='shop'||!here(r).next.includes(id))return;
        const next=clone(r),t=next.explore,n=t.steps[t.trail.length].nodes.find(x=>x.id===id);
        t.trail.push(id);
        next.phase=peaceful(n)?'shop':'battle';
        next.stage=stage(n);
        next.savedShop=next.savedPack=null;
        if(n.kind==='story')n.event=MT.JourneyStories.pick(next,n);
        if(n.kind==='tavern')MT.JourneyTavern.prepare(next,n);
        if(road(n)&&next.wave>1)next.encounterSeq.routeChoices[next.wave-1]=n.kind==='elite'?'elite':'post';
        if(!save(game,r,next))return;
        track('route_pick',r,{node_id:id,stage:r.stage,route:n.kind,squad_hp:r.squadHp,unknown:n.kind==='story',next_choices:n.next.join('|')});
        MT.ExploreMap.close();
        if(peaceful(n))return game.openShop();
        game.transition.play(n.kind==='boss'?'boss':'battle',()=>game.startWaveBattle(r.wave,r.stage),n.kind==='boss'?enemy(r):null);
      }});
  }
  // The existing checkpoint predates this battle. Like draws and damage,
  // spending a supply is committed with the battle result.
  function supply(game){
    const r=game.run,b=game.battle;
    let btn=document.getElementById('journey-supply');
    const item=active(r)&&r.explore.supply;
    if(!item){btn?.remove();return}
    if(!btn){
      btn=document.createElement('button');
      btn.type='button';btn.id='journey-supply';
      btn.className='steel-btn hud-mini-btn';
      document.getElementById('btn-bt-roster').before(btn);
    }
    btn.textContent=item==='shield'?'旗 +30盾':'军令 +1换';
    btn.title='点击使用 · 仅此一次';
    btn.disabled=item==='swap'&&b.discardSealed;
    btn.onclick=()=>{
      if(r!==game.run||b!==game.battle||game.busy||r.phase!=='battle'||r.explore.supply!==item)return;
      if(item==='swap'){
        if(b.discardSealed)return;
        b.discardsLeft++;b.maxDiscards++;
      }else b.squadShield+=30;
      r.explore.supply=null;
      game.toast(item==='swap'?'备用军令 · 换牌次数 +1':'护卫旗 · 护盾 +30');
      game.audio?.playPickup();game.syncBattleUI();
    };
  }
  MT.JourneyV4={active,generate,init,valid,enemy,view,reward,close,open,supply,recent,journal};
})(window.MT=window.MT||{});
