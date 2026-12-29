// Exploration v4. Roll on arrival / victory only. A pending screen reads the
// saved offers, and submits one transaction against the map owner's run copy.
(function (MT) {
  'use strict';
  const D=MT.V14_DATA, RNG=MT.V14_RNG;
  const unitPrice={B:4,A:6,S:9,SSS:12}, relicPrice={B:9,A:9,S:12,SSS:15};
  const supply={
    swap:{name:'备用军令',short:'准备时额外换牌 1 次',desc:'在准备阶段额外换牌 1 次。禁换时无法使用。用后消耗。',icon:'./assets/gear/eq_shadow_cloak.png'},
    shield:{name:'护卫旗',short:'本次出击获得 30 盾',desc:'在出击前使用，本次出击获得 30 点护盾。用后消耗。',icon:'./assets/gear/eq_aegis_seal.png'},
    farewell:{name:'送别队员',short:'移除 1 人，至少留下 8 人',desc:'每店限一次。离队者带走训练、永久成长和铭文。下次付费送别涨 2 金。',icon:'./assets/gear/eq_oak_charm.png'}
  };
  const title=x=>x.shortName||(x.slot&&x.short)||x.name;
  const unit=id=>D.ALL_HERO_MAP[id], relic=id=>D.RELICS.find(t=>t.id===id);
  const count=(r,h)=>r.roster.filter(x=>x.tplId===h.id).length;
  const full=r=>r.relics.length>=(r.maxRelicSlots||5);
  const groups=['units','relics','runes'];
  const names={units:'招募',relics:'秘宝',runes:'铭文'};
  const active=r=>r?.explore?.version===4;
  // Dual-purpose cards with two active routes make good fifth offers.
  const pairs={u_poi_plaguerat:'poison discard',u_frz_warden:'frost discard',
    u_poi_apothecary:'poison hand',u_frz_wisp:'frost hand',u_sac_fodder:'summon discard',
    u_hnd_bard:'summon hand',u_dic_luckycat:'dice hand'};
  function shopUnits(r){
    const pool=D.getActiveShopHeroes(r.activeThemes), picked=[];
    function take(choices){
      const [h]=D.weightedPick(choices,1,new Set(picked.map(t=>t.id)));
      if(h)picked.push(h);
    }
    for(const theme of [...r.activeThemes.slice(0,3),'core'])take(pool.filter(x=>x.theme===theme));
    const both=h=>pairs[h.id]?.split(' ').every(t=>r.activeThemes.includes(t));
    take(pool.filter(h=>both(h)||count(r,h)>0));
    if(picked.length<5)picked.push(...D.weightedPick(pool,5-picked.length,new Set(picked.map(t=>t.id))));
    const sale=RNG.pickOne(picked);
    return picked.map(h=>h===sale?{id:h.id,price:Math.ceil(unitPrice[h.tier]/2),half:true}:{id:h.id,price:unitPrice[h.tier]});
  }
  function roles(h){
    const tags=new Set();
    for(const e of h.effects){
      if(e.trigger==='被弃')tags.add('被换');
      else if(e.trigger==='自身退场')tags.add('退场');
      else if(e.trigger==='过波'||e.trigger==='商店花费')tags.add('随队');
      else if(/\bin_hand\b/.test(e.cond)){
        tags.add('留手');
        if(e.cond.includes('slot>0'))tags.add('上阵');
      }else tags.add('上阵');
    }
    if(h.desc.includes('在场或在手')){tags.add('上阵');tags.add('留手')}
    return [...tags];
  }
  function starter(h){
    return h.effects.some(e=>({
      discard:e.trigger==='被弃',poison:e.action==='挂毒'&&!e.cond,frost:e.action==='叠冰',
      hand:e.cond.includes('in_hand')&&e.action!=='修正',blood:['扣血','回血'].includes(e.action),
      summon:['献祭','吞噬','生成','退场'].includes(e.action),dice:['抛币','连抛','掷骰','掷运势'].includes(e.action)
    })[h.theme]);
  }
  // 只看原生模板。训练解锁的培养能力、战内加攻和其他队员给的成长不影响入池。
  function growsAcrossBattles(h){
    return h.effects.some(e=>e.action==='成长'||e.action==='吞噬'||
      (e.action==='计数'&&(e.param==='刀'||e.param==='毒')));
  }
  function recruits(r,wave){
    // 只限制新生成的常规三选一。奇遇可在此后追加人选，酒馆独立抽取。
    const pool=D.getActiveShopHeroes(r.activeThemes).filter(h=>!growsAcrossBattles(h)||!count(r,h));
    const picked=[], used=new Set(), seenThemes=new Set();
    const newRole=h=>roles(h).some(x=>!used.has(x));
    while(picked.length<3){
      const rest=pool.filter(h=>!picked.includes(h));
      const opening=!picked.length&&wave<=3;
      const fits=rest.filter(opening?starter:newRole);
      // 沿用旧候选池的品阶分布，再按主题抽取，避免动作标签稀有的主题占满候选。
      const [roll]=RNG.pickByTier(fits.length?fits:rest,{B:48,A:40,S:7,SSS:3});
      if(!roll)break;
      const options=(opening&&fits.length?fits:rest).filter(h=>h.tier===roll.tier);
      const themes=[...new Set(options.map(h=>h.theme))];
      const [theme]=RNG.pickWeighted(themes,t=>(t==='core'?3:2)*(seenThemes.has(t)?0.5:1));
      const group=options.filter(h=>h.theme===theme);
      const preferred=group.filter(newRole);
      const h=RNG.pickOne(preferred.length?preferred:group);
      picked.push(h);
      seenThemes.add(theme);
      roles(h).forEach(x=>used.add(x));
    }
    return RNG.shuffle(picked).map(h=>({id:h.id,price:0}));
  }
  function relics(r,free){
    const pool=D.getActiveRelics(r.activeThemes,r).filter(x=>!/利息|刷新|锁货|卡包|货架/.test(x.desc));
    const allowCopies=!free&&r.hero?.evoFx?.allowDupRelics;
    return D.weightedPick(pool,2,new Set(allowCopies?[]:r.relics.map(x=>x.id)))
      .map(h=>({id:h.id,price:free?0:relicPrice[h.tier]}));
  }
  function prepare(r,node){
    if(!active(r)||r.explore.tavern)return;
    const t=r.explore.tavern={node:node.id,units:shopUnits(r),relics:relics(r,false),
      supply:{id:RNG.pickOne(['swap','shield']),price:3},farewell:{id:'farewell',price:6+2*(r.explore.paidFarewells||0)}};
    MT.JourneyStories?.shop?.(r,t);
    return t;
  }
  function reward(r,{wave,recruit,elite,weave}){
    if(!active(r)||r.explore.loot||!(recruit||elite||weave))return;
    const l=r.explore.loot={wave,units:recruit?recruits(r,wave):[],relics:elite?relics(r,true):[],runes:[]};
    if(weave){
      const choices=D.INSCRIPTIONS.filter(x=>!x.legacy&&x.slot!=='scroll'&&r.roster.some(h=>!D.inscriptionBlockReason(h,x)));
      l.runes=RNG.pickByTier(choices,'inscriptionNormal',3+(r.hero.evoFx?.bonusInscripOption||0)).map(x=>({id:x.id,price:0}));
    }
    if(recruit)MT.JourneyStories?.recruit?.(r,l);
    if(!groups.some(k=>l[k].length))r.explore.loot=null;
    return r.explore.loot;
  }
  const offers=(p,k)=>groups.includes(k)?p[k]||[]:k==='farewell'||k==='supply'?[p[k]]:[];
  const template=(k,id)=>k==='units'?unit(id):k==='relics'?relic(id):k==='runes'?D.getInscription(id):supply[id];
  function price(r,p,k,o){
    if(k==='relics'&&p===r.explore.tavern&&!p.relics.some(x=>x.sold)&&r.hero?.firstRelicDiscount&&!r.hero.firstRelicBossShopOnly)
      return Math.max(1,o.price-r.hero.firstRelicDiscount);
    return o.price;
  }
  function finish(r,k){
    const l=r.explore.loot;
    if(!l)return;
    l[k]=[];
    if(k==='units')delete l.pair;
    if(!groups.some(g=>l[g].length))r.explore.loot=null;
  }
  function slotInfo(r,s,i){
    const key=s.slot==='weapon'?'w':'s',cap=r.hero?.evoFx?.slotEngrave;
    const runes=r.slotRunes?.[i]||{},old=cap===1?runes.w||runes.s:runes[key];
    const inactive=!cap||![0,1,2].includes(i)||['w_hone','s_double','s_exit','s_phantom','s_tactic','s_temper','s_volley'].includes(s.id)
      ||(s.id==='s_vanguard'&&i!==0);
    return {key,old,reason:inactive?'此站位无效':old===s.id?'已刻此铭文':''};
  }
  // Called only on a private deep clone. Resolve templates, prices, ownership
  // and targets again here, including both halves of a recruit + dismissal.
  function apply(r,a){
    if(!active(r)||r.phase!=='shop')return null;
    const m=r.explore,l=m.loot,t=m.tavern,p=l||t;
    if(!p)return null;
    const {kind:k,index:i=0,target,op}=a;
    if(op==='leave'&&!l){m.tavern=null;return '已离开酒馆'}
    if(op==='move'&&!l){
      const from=r.relics.findIndex(x=>x.uid===target),to=from+a.step;
      if(from<0||![-1,1].includes(a.step)||!r.relics[to])return null;
      [r.relics[from],r.relics[to]]=[r.relics[to],r.relics[from]];
      return '已调整秘宝顺序';
    }
    if(op==='skip'&&l&&groups.includes(k)&&l[k].length){
      if(k==='units')(m.skippedRecruits??=[]).push(l.units.map(x=>x.id));
      finish(r,k);
      return '已跳过'+names[k];
    }
    if(!l&&op==='crate'&&t.crate&&['swap','shield'].includes(target)&&!m.supply){
      delete t.crate;m.supply=target;r.gold+=2;
      return '领取'+supply[target].name+' · +2 金';
    }
    if(!Number.isInteger(i)||i<0)return null;
    const o=offers(p,k)[i];
    if(!o||o.sold||a.id!==o.id)return null;
    if(!l&&k==='units'&&op==='coupon'&&t.crate&&o.price>0){
      delete t.crate;o.price=Math.max(0,o.price-5);o.coupon=true;
      return '已为'+title(unit(o.id))+'减价';
    }
    if(!l&&k==='units'&&op==='exchange'&&t.chest?.i===i&&unit(t.chest.id)?.kind==='shop'&&!t.units.some(x=>x.id===t.chest.id)){
      o.id=t.chest.id;delete t.chest;
      return '换货成功 · '+title(unit(o.id));
    }
    if(op!=='take')return null;
    const x=template(k,o.id);
    if(!x)return null;
    const member=r.roster.find(h=>h.uid===target);
    let cost=price(r,p,k,o),remove=null,partner=null,pos=-1;
    if(k==='units'){
      if(x.kind!=='shop')return null;
      if(a.pair){
        if(!l?.pair?.includes(o.id))return null;
        partner=unit(l.pair.find(id=>id!==o.id&&l.units.some(v=>v.id===id)));
        if(partner?.kind!=='shop')return null;
        cost+=4;
      }
      if(target!=null){
        if(l||!member||t.farewell.sold)return null;
        remove=member;cost+=t.farewell.price;
      }
    }else if(k==='farewell'){
      if(l||!member||r.roster.length<=D.MIN_DECK)return null;
      remove=member;
    }else if(k==='supply'){
      if(l||m.supply||!['shield','swap'].includes(o.id))return null;
    }else if(k==='relics'){
      if((l||!r.hero?.evoFx?.allowDupRelics)&&r.relics.some(v=>v.id===o.id))return null;
      if(full(r)){
        pos=r.relics.findIndex(z=>z.uid===target);
        if(pos<0)return null;
      }else if(target!=null)return null;
    }else if(k==='runes'){
      if(!l||!['weapon','soul'].includes(x.slot))return null;
      if(member?D.inscriptionBlockReason(member,x):slotInfo(r,x,target).reason)return null;
    }else return null;
    if(!Number.isSafeInteger(cost)||cost<0||cost>0&&r.gold<cost)return null;
    let gain='';
    if(cost){
      r.gold-=cost;
      if(!l)gain=MT.V14_ENGINE.onShopSpend(r.relics,r.roster,cost).join(' · ');
      MT.runLogger?.onGoldSpent(r,cost);
    }
    const notes=[];
    if(remove){
      r.roster.splice(r.roster.indexOf(remove),1);
      (m.departed??=[]).push(remove);
      m.paidFarewells=(m.paidFarewells||0)+1;
      t.farewell.sold=true;
      notes.push('送别'+title(remove));
    }
    if(k==='units'){
      for(const h of partner?[x,partner]:[x]){
        r.roster.push(D.makeHeroInstance(h));notes.push(title(h)+'入队');
      }
      if(!l&&t.chest?.i===i)delete t.chest;
    }else if(k==='relics'){
      const inst=D.makeRelicInstance(x);
      if(pos<0)r.relics.push(inst);
      else r.relics[pos]=inst;
      notes.push('装备'+title(x));
    }else if(k==='runes'){
      if(member)D.equipInscriptionOnHero(member,x);
      else {
        const {key}=slotInfo(r,x,target);
        r.slotRunes??=[{},{},{}];
        r.slotRunes[target]={...(r.hero.evoFx.slotEngrave>1?r.slotRunes[target]:{}),[key]:x.id};
      }
      notes.push((member?title(member):target+1+' 号位')+'刻入'+title(x));
    }else if(k==='supply'){m.supply=o.id;notes.push('获得'+title(x))}
    if(l)finish(r,k);else o.sold=true;
    if(gain)notes.push(gain);
    return notes.join(' · ');
  }

  const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const art=(h,look='mini')=>MT.FrostArt?.portrait(h.tplId||h.id,look,h.tier)||'';
  const gear=x=>'<img alt="" src="'+x.icon+'">';
  const money=n=>n?n+' 金':'免费';
  const insName=id=>D.getInscription(id)?.short;
  function short(game,h){
    if(!h.journeyTrained&&h.id==='u_hnd_purse')return '回合末在手，每战首次 +1 金';
    if(!h.journeyTrained&&h.id==='u_dic_luckycat')return '留手抛币，每战首次正面 +2 金';
    return MT.JourneyCamp?.shortPerk?.(h)||game.getShortPerk?.(h)||h.short||h.desc;
  }
  function stats(r,h){
    return [h.baseLv&&'Lv.'+h.baseLv,h.journeyTrained&&'已训练',h.atk+' 攻',D.unitDefOf(h,r)+' 守'].filter(Boolean).join(' · ');
  }
  function growth(h){
    const atk=h.atk-h.baseAtk;
    const more=Object.entries(h.fx||{}).filter(([k,v])=>!k.startsWith('@')&&!k.includes('#')&&Number(v)>0)
      .map(([k,v])=>k+' +'+v);
    return [atk>0&&'攻击 +'+atk,...more,insName(h.weaponRune),insName(h.soulSeal)].filter(Boolean).join(' · ');
  }
  function detail(r,h){
    const notes=[];
    const text=D.unitDescMarked(h).replace(/[\uE000\uE001]/g,'');
    const tpl=(h.journeyTrained&&MT.JourneyCamp?.trainedTemplate(h))||unit(h.tplId||h.id);
    for(const [mod,actions] of [['负面翻倍',['挂毒','叠冰']],['护盾翻倍',['护盾']]]){
      const source=r.relics.find(x=>relic(x.id)?.effects.some(e=>e.action==='修正'&&e.param===mod));
      if(!source&&!r.hero?.evoFx?.mods?.[mod])continue;
      const gains=tpl.effects.filter(e=>actions.includes(e.action)).map(e=>{
        const label=({'自身命中':'命中','被弃':'被换','自身出手':'出手','任意命中':'命中','手末':'回合末'})[e.trigger]||e.trigger;
        const n=Number(e.value);
        return label+e.action+(n>0?' '+n+' → '+n*2:'量翻倍');
      });
      if(gains.length)notes.push((source?title(source):'主将加成')+' · '+gains.join('，'));
    }
    if(r.relics.some(x=>x.id==='r_disc_double')&&roles(tpl).includes('被换'))notes.push('双韵音叉 · 被换效果额外触发 1 次');
    if(!h.journeyGoldOnce&&['u_hnd_purse','u_dic_luckycat'].includes(h.id))notes.push('本战仅首次成功时获得金币');
    return '<p>'+esc(text)+'</p>'+notes.map(x=>'<p class="jt-bonus">'+esc(x)+'</p>').join('');
  }
  let current;
  function close(){
    current?.remove();current=null;
    MT.FrostArt?.prune?.();
  }
  function pending(game,commit){
    const r=game.run;
    if(!active(r)||r.phase!=='shop')return false;
    const m=r.explore,l=m.loot,t=m.tavern,p=l||t;
    if(!p)return false;
    if(current?.isConnected&&current._journey===p)return true;
    close();
    game._stopBattleStage?.();game.tavernShopStage?.stop();MT.tips?.clear?.();
    const root=current=document.createElement('section');
    root.id='journey-tavern';root._journey=p;root.tabIndex=-1;
    root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
    game.stage.appendChild(root);
    if(l){
      const bg=MT.BATTLE_MAPS?.[l.wave-1]?.src;
      if(bg)root.style.setProperty('--jt-back','url("'+new URL(bg,document.baseURI).href+'")');
    }
    let callbacks=[],busy=false,mode='shelf',kind,index,target,previous;
    const live=()=>root===current&&r===game.run&&r.explore===m&&p===(m.loot||m.tavern);
    function send(a){
      if(busy||!live())return;
      busy=true;
      try{commit(next=>apply(next,a))}
      finally{busy=false}
    }
    function btn(html,fn,cls='',disabled=false){
      return '<button type="button" class="jt-btn '+cls+'" data-act="'+(callbacks.push(fn)-1)+'"'+(disabled?' disabled':'')+'>'+html+'</button>';
    }
    for(const type of ['pointerdown','pointerup','touchstart','touchend','click']){
      root.addEventListener(type,e=>e.stopPropagation(),{passive:true});
    }
    root.onkeydown=e=>{
      e.stopPropagation();
      if(e.key==='Escape'&&mode!=='shelf'){back();return}
      if(e.key!=='Tab')return;
      e.preventDefault();
      const items=Array.from(root.querySelectorAll('button:enabled'));
      const i=items.indexOf(document.activeElement);
      items[(i+(e.shiftKey?-1:1)+items.length)%items.length]?.focus();
    };
    root.onclick=e=>{
      const b=e.target.closest('button[data-act]');
      if(b&&root.contains(b)&&live()&&!b.disabled)callbacks[b.dataset.act]?.();
    };
    function show(next,k,i){
      mode=next;kind=k;index=i;target=undefined;draw();
    }
    const shelf=()=>show('shelf');
    function back(){
      if(mode==='roster'&&previous){({mode,kind,index,target}=previous);previous=null;draw()}
      else if(mode==='swap'||mode==='exchange')show('inspect',kind,index);
      else shelf();
    }
    const backButton=()=>btn('← 返回',back);
    function inspect(k,i){show('inspect',k,i)}
    function displayPrice(k,o,i){
      if(o.sold)return '售罄';
      const tag=t?.chest?.i===i&&k==='units'?'可换货':o.coupon?'已抵扣':o.half&&o.price?'半价':'';
      const n=price(r,p,k,o);
      return (tag?'<em>'+tag+'</em> ':'')+'<strong class="'+(n>r.gold&&n?'jt-short':'')+'">'+money(n)+'</strong>';
    }
    function shelfCard(k,o,i){
      const x=template(k,o.id),isUnit=k==='units',isRune=k==='runes';
      const sub=isUnit?short(game,x):isRune?x.desc:x.short;
      const duplicate=isUnit?count(r,x):0;
      const emblem=isRune?D.renderInscriptionSvg(x):x.icon&&supply[o.id]?gear(x):art(x);
      const label=isUnit?D.themeOf(x.theme).short+' · '+D.unitTierLabel(x.tier):
        isRune?D.INSCRIPTION_SLOTS[x.slot].name:k==='relics'?'秘宝 · '+x.tier:k==='supply'?'战术用品':'服务';
      const copy=k==='relics'&&!l&&r.relics.some(v=>v.id===o.id);
      const tag=copy?'典藏仿品':duplicate?'队内 '+duplicate+' 人':l?.pair?.includes(o.id)?'飞书搭档':'';
      const dense=k==='units'&&p.units.length>5;
      const body='<span class="jt-art">'+emblem+'</span><span class="jt-tag">'+esc(label)+'</span><b>'+esc(title(x))+'</b>'+
        '<span class="jt-summary">'+esc(sub)+'</span><span class="jt-price">'+(tag?'<small>'+tag+'</small>':'')+displayPrice(k,o,i)+'</span>';
      return btn(body,()=>inspect(k,i),'jt-card jt-'+k+' jt-'+(x.tier||'service')+(dense?' jt-dense':'')+(o.sold?' jt-sold':''),!!o.sold);
    }
    function row(k){
      return '<div class="jt-row jt-row-'+k+'">'+p[k].map((o,i)=>shelfCard(k,o,i)).join('')+'</div>';
    }
    function stock(){
      if(!l){
        const bottom=p.relics.map((o,i)=>shelfCard('relics',o,i)).join('')+shelfCard('supply',p.supply,0)+shelfCard('farewell',p.farewell,0);
        const special=t.crate?btn('归还货箱',()=>show('crate'),'jt-yes'):'';
        return ['<div class="jt-shop">'+row('units')+'<div class="jt-row jt-row-other">'+bottom+'</div></div>',
          '<span class="jt-hint">点选查看效果与余款 · 本店不补货'+(m.supply?'　携带 '+supply[m.supply].name:'')+'</span>'+special+btn('离开酒馆 →',()=>send({op:'leave'}),'jt-yes')];
      }
      const keys=groups.filter(k=>p[k].length);
      const grid=keys.map(k=>'<div class="jt-prize"><div class="jt-caption">'+names[k]+' · '+p[k].length+' 选 1</div>'+row(k)+'</div>').join('');
      const actions=keys.map(k=>btn('跳过'+names[k],()=>send({op:'skip',kind:k}))).join('');
      return ['<div class="jt-prizes jt-count-'+keys.length+'">'+grid+'</div>','<span class="jt-hint">'+
        (l.pair?'飞书搭档可单招，或付 4 金两人同行':keys.length>1?'每组可各选 1 件奖励':'点选查看详情，确认后领取')+'</span>'+actions];
    }
    function preview(k,x,o){
      const member=k==='units',f=member?count(r,x):0;
      const emblem=k==='runes'?D.renderInscriptionSvg(x):supply[o.id]?gear(x):art(x,'pack');
      const category=member?D.themeOf(x.theme).short+' · '+D.unitTierLabel(x.tier):k==='runes'?D.INSCRIPTION_SLOTS[x.slot].name:k==='relics'?'秘宝 · '+x.tier:'酒馆';
      const ctx=member?'<p class="jt-gold">'+esc(stats(r,x))+'　·　队内 '+f+' 人</p>':'';
      const hint=member&&f?'<p class="jt-bonus">同名队员独立入队，成长与铭文分别计算。</p>':
        member&&growsAcrossBattles(x)?'<p class="jt-bonus">在队期间，常规战后招募会跳过同名队员。酒馆和奇遇仍可招募。</p>':'';
      return '<article class="jt-preview"><div class="jt-banner"><span class="jt-art">'+emblem+'</span><div><div class="jt-tag">'+category+'</div><b>'+esc(title(x))+'</b>'+
        (member?'<span class="jt-roles">'+roles(x).join(' / ')+'</span>':'')+'</div></div>'+ctx+(member?detail(r,x):'<p>'+esc(x.desc)+'</p>')+hint+'</article>';
    }
    function choose(value){
      const pos=root.querySelector('.jt-options')?.scrollTop||0;
      target=value;draw();
      const list=root.querySelector('.jt-options');
      if(list)list.scrollTop=pos;
    }
    function roster(ins){
      const slot=ins?.slot==='weapon'?'weaponRune':'soulSeal';
      const slots=ins&&r.hero?.evoFx?.slotEngrave?[2,1,0].map(i=>{
        const {old,reason}=slotInfo(r,ins,i);
        const hint=game._slotEngraveEffect?.(ins,i)?.hint||'队员同槽为空时生效';
        return btn('<b>'+(i+1)+' 号出战位</b><span>'+esc(hint)+'</span><span class="jt-gold">'+(reason||(old?'覆盖 '+insName(old):'空刻位'))+'</span>',
          ()=>choose(i),'jt-option'+(target===i?' jt-picked':''),!!reason);
      }).join(''):'';
      const members=r.roster.map((h,i)=>{
        const reason=ins&&D.inscriptionBlockReason(h,ins);
        const prev=insName(h[slot]);
        const note=ins?reason||(prev?'覆盖 '+prev:'空'+D.INSCRIPTION_SLOTS[ins.slot].name+'槽'):growth(h);
        return btn('<b>'+(i+1)+' · '+esc(title(h))+'</b><span>'+esc(stats(r,h))+'</span><span class="jt-gold">'+esc(note||short(game,h))+'</span>',
          ()=>choose(h.uid),'jt-option'+(target===h.uid?' jt-picked':''),!!reason);
      }).join('');
      return '<div class="jt-options">'+slots+members+'</div>';
    }
    function owned(replace){
      const rows=r.relics.map((x,i)=>{
        const extra=MT.RelicHud?.readShop?.(x,r)?.text;
        return btn('<b>'+(i+1)+' · '+esc(title(x))+'</b><span>'+esc(x.desc)+'</span>'+(extra?'<span class="jt-gold">'+esc(extra)+'</span>':''),
          ()=>choose(x.uid),'jt-option'+(target===x.uid?' jt-picked':''));
      }).join('');
      return '<div class="jt-options jt-owned">'+(rows||(replace?'':'尚未获得秘宝'))+'</div>';
    }
    const panel=(title,body)=>'<div class="jt-panel"><div class="jt-caption">'+title+'</div>'+body+'</div>';
    function team(){
      const h=r.roster.find(h=>h.uid===target)||r.roster[0];
      if(!target)target=h.uid;
      const info='<article class="jt-preview"><div class="jt-banner">'+art(h,'pack')+'<div><b>'+esc(title(h))+'</b><span class="jt-roles">'+esc(stats(r,h))+'</span></div></div>'+
        '<p class="jt-gold">'+esc(short(game,h))+'</p>'+detail(r,h)+'<p>'+esc(growth(h))+'</p></article>';
      return ['<div class="jt-split">'+info+panel('随行队员 · '+r.roster.length+' 人',roster())+'</div>',backButton()+'<span class="jt-hint">战术用品 · '+(supply[m.supply]?.name||'空')+'</span>'+btn('查看秘宝',()=>{mode='owned';draw()})];
    }
    function inspectPage(){
      const k=kind,i=index,o=offers(p,k)[i],x=template(k,o.id),cost=price(r,p,k,o);
      const action={op:'take',kind:k,index:i,id:o.id,target};
      const removing=mode==='swap'||k==='farewell', engraving=k==='runes', replacing=k==='relics'&&full(r);
      const total=cost+(mode==='swap'?t.farewell.price:0);
      let right,extra='',reason='',verb={units:'招募',relics:'装备',supply:'购买',farewell:'送别',runes:'刻入'}[k];
      const member=r.roster.find(h=>h.uid===target);
      if(removing||engraving){
        right=panel(engraving?'选择刻入对象':'选择离队者 · 训练、成长和铭文一并失去',roster(engraving?x:null));
        if(!engraving&&k==='farewell'&&r.roster.length<=D.MIN_DECK)reason='至少保留 8 人，可在招募时一进一出';
        else if(target==null)reason=engraving?'请先选择刻入对象':'请先选择离队者';
        if(mode==='swap')verb='招募并送别';
      }else if(replacing){
        right=panel('秘宝已满 · 选择一件替换，原效果消失',owned(true));
        if(target==null)reason='请选择被替换的秘宝';
        verb='替换';
      }else if(mode==='exchange'){
        const alt=unit(t.chest.id);
        right=preview(k,alt,{id:alt.id});
        verb='换成'+title(alt);action.op='exchange';
      }else{
        const list=offers(p,k).map((item,j)=>{
          const e=template(k,item.id);
          return btn('<b>'+esc(title(e))+'　'+displayPrice(k,item,j)+'</b><span>'+esc(k==='units'?short(game,e):e.desc)+'</span>',
            ()=>inspect(k,j),'jt-option'+(i===j?' jt-picked':''),!!item.sold);
        }).join('');
        right=panel(k==='supply'?'随身限一件':k==='units'?'招募人选 · 点选切换':'本次'+names[k],'<div class="jt-options jt-compare">'+list+'</div>');
        if(k==='supply'&&m.supply)reason='已携带'+supply[m.supply].name;
        if(k==='units'&&!l){
          if(t.chest?.i===i)extra+=btn('宝箱换货',()=>show('exchange',k,i));
          if(t.crate&&cost>0)extra+=btn('交箱减 5 金',()=>send({...action,op:'coupon'}));
          if(!t.farewell.sold)extra+=btn('招募并送别 '+(cost+t.farewell.price)+' 金',()=>show('swap',k,i));
        }
        if(k==='units'&&l?.pair?.includes(o.id)){
          const other=unit(l.pair.find(id=>id!==o.id));
          if(other)extra+=btn('与'+esc(title(other))+'同行 4 金',()=>send({...action,pair:true}),'',r.gold<4);
        }
      }
      if(total>0&&total>r.gold&&mode!=='exchange')reason='还差 '+(total-r.gold)+' 金';
      const to=member?title(member):engraving&&target!=null?(target+1)+' 号位':replacing&&target?title(r.relics.find(h=>h.uid===target)):'';
      const hint=mode==='exchange'?'仅更换货架人选 · 保持原价':reason||[to&&'已选 '+to,total?'余 '+(r.gold-total)+' 金':'免费'].filter(Boolean).join(' · ');
      const yes=btn(esc(verb)+(total&&mode!=='exchange'?' '+money(total):''),()=>send(action),'jt-yes',!!reason);
      return ['<div class="jt-split">'+preview(k,x,o)+right+'</div>',backButton()+'<span class="jt-hint">'+esc(hint)+'</span>'+extra+yes];
    }
    function crate(){
      const items=['swap','shield'].map(id=>btn(gear(supply[id])+'<b>'+supply[id].name+' · +2 金</b><span>'+supply[id].desc+'</span>',
        ()=>send({op:'crate',target:id}),'jt-option',!!m.supply)).join('');
      return [panel('末班渡船 · 交箱换取一件用品和 2 金','<div class="jt-crate">'+items+'</div>'),backButton()+
        '<span class="jt-hint">'+(m.supply?'已携带用品。':'')+'也可返回货架，点选一位队员交箱减 5 金。</span>'];
    }
    function rack(){
      const i=r.relics.findIndex(x=>x.uid===target);
      const move=step=>send({op:'move',target,step});
      const tools=l||r.relics.length<2?'':'<span class="jt-hint">点选秘宝调整顺序</span>'+
        btn('左移',()=>move(-1),'',i<=0)+btn('右移',()=>move(1),'',i<0||i>=r.relics.length-1);
      return [owned(false),btn('← 队伍',()=>{mode='roster';target=undefined;draw()})+tools];
    }
    function draw(){
      callbacks=[];
      const heading=mode==='roster'?'队伍一览':mode==='owned'?'随身秘宝':mode==='exchange'?'宝箱换货':!l?'午夜酒馆':l.runes.length?'星纹织礼':l.relics.length?'精英战果':'战后招募';
      const teamBtn=mode==='roster'||mode==='owned'?'':btn('查看队伍',()=>{previous={mode,kind,index,target};show('roster')});
      const head='<header><span class="jt-chapter">第 '+(l?.wave||r.wave)+' 章</span><h2>'+heading+'</h2><span>生命 '+r.squadHp+' / '+r.squadMaxHp+'</span><span>队员 '+r.roster.length+'</span><span>秘宝 '+r.relics.length+' / '+r.maxRelicSlots+'</span><strong>'+r.gold+' 金</strong>'+teamBtn+'</header>';
      const [body,foot]=mode==='shelf'?stock():mode==='roster'?team():mode==='owned'?rack():mode==='crate'?crate():inspectPage();
      root.setAttribute('aria-label',heading);
      root.innerHTML=head+'<div class="jt-body">'+body+'</div><footer>'+foot+'</footer>';
      MT.FrostArt?.mount?.(root);
      root.focus({preventScroll:true});
    }
    draw();
    return true;
  }
  MT.JourneyTavern={prepare,reward,pending,close,apply};
})(window.MT=window.MT||{});
