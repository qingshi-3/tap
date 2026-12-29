// The gallery never borrows the current run. Only the focused card and its
// three-person demonstration animate, including when opened during combat.
(function(MT){
  'use strict';
  const visualFrame = window.MT.perf?.requestVisualFrame || (fn => requestAnimationFrame(fn));
  const cancelVisual = window.MT.perf?.cancelVisualFrame || (id => cancelAnimationFrame(id));
  const D=MT.V14_DATA,art=MT.FrostArt;
  const {dot,line,star,glow,crystal}=MT.FrostScene;
  const {themeFor,accent,landscape,motes}=MT.AtlasScene;
  const {round:R,sin,cos,PI}=Math;
  const unit=id=>D.SHOP_HEROES.find(h=>h.id===id);
  const tree='t_frz_shard',wolf='u_frz_iceguard',rock='u_frz_chisel';
  const sampleIds=[tree,wolf,rock];
  const examples={
    t_frz_shatter:[[tree,rock,'t_frz_shatter'],3],
    t_frz_lord:[[tree,wolf,'t_frz_lord']],
    t_frz_bridge:[['t_frz_bridge',tree,rock]],
    u_frz_whisper:[[tree,rock,'u_frz_whisper'],3],
    u_frz_lancer:[[tree,wolf,'u_frz_lancer']],
    u_frz_wisp:[[tree,'t_frz_shatter',rock]],
    u_frz_warden:[['u_frz_warden',tree,rock]],
    u_frz_avalanche:[[tree,rock,'u_frz_avalanche'],3],
    u_frz_queen:[[tree,rock,'u_frz_queen']]
  };
  const note={
    t_frz_lord:'放在叠冰队友之后，用掉冰霜换取更高伤害。',
    t_frz_shatter:'冰冻持续到下一手结束。趁敌人冰冻，让巨犀出手增伤并成长。',
    t_frz_bridge:'放在最右侧 1 号位，先拿护盾再叠冰。',
    u_frz_lancer:'让队友先叠冰，最后出手就能吃到更多加攻。',
    u_frz_queen:'冰剑姬在场，第一次冰冻只需 4 层冰霜。',
    u_frz_avalanche:'岩魔冰冻首领时，女巫立即打出自身攻击力 4 倍的真实伤害。',
    u_frz_wisp:'白翼霜龙留在手中，每次队友命中多叠 1 层。',
    u_frz_whisper:'让岩魔先冰冻，冰小鬼再出手。',
    r_frz_scale:'观察后续队友的伤害，每次施加冰霜都会加攻。',
    r_frz_mult:'先叠冰再出手，观察全队增伤。',
    r_frz_keep:'演武后对比装备前后在回合末保留的冰霜层数。',
    r_frz_armor:'首领将发动 100 点重击，演武后对比装备前后的掉血量。',
    r_frz_nova:'岩魔触发冰冻的这一击就能获得加成，观察它的伤害变化。',
    r_frz_retrig:'冰冻后，让巨岩卫的再动获得增伤。',
    r_duo_iceknife:'观察飞刀命中时额外叠加的冰霜。',
    r_duo_frostvenom:'让短鳄先挂毒，触发冰冻时立刻结算剧毒。',
    r_snow_mirror:'雪狼先加盾再叠冰，观察雪镜额外提供的护盾。',
    r_ice_pick:'树妖和雪狼叠冰，魔将在 3 号位清空冰霜。',
    r_snow_globe:'首领已有 8 层冰霜，直接出击，让巨犀攻击冰冻中的首领。',
    r_thaw_lamp:'手中留一名霜角巨犀，岩魔冰冻后等它追打。',
    r_blood_ice:'首领已有 2 层冰霜，噬蟹和武僧各扣一次血，再让岩魔冰冻。'
  };
  let order=[];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let root=null,opener=null,active=null;
  const find=sel=>root.querySelector(sel);

  // Draw stepped filigree and faceted stones at half resolution. Only the
  // metal reflects light, leaving the ability copy outside the sheen.
  function arrangement(h){
    if(!art.isFrost(h.id))return MT.AtlasDemo.example(h.id);
    if(!h.unitId)return MT.FrostDemo.example(h.id);
    const [ids,initialFrost=0]=examples[h.id]||[sampleIds];
    return {ids,initialFrost};
  }
  const slotX=[174,106,38],target=280,foot=83;
  function verdict(s,st){
    if(s.report.verdict)return s.report.verdict;
    const id=s.h.id;
    const lead='合计 '+s.report.damage+' 伤害　';
    const steps=s.report.steps;
    if(s.report.endText)return lead+'装备前后　'+s.report.endText;
    if(id==='r_ice_pick')return lead+(steps[2].bonusDamage?'清空冰霜造成 '+steps[2].bonusDamage+' 点真伤。':'3 号位命中时冰霜不足。');
    if(id==='r_snow_mirror')return lead+'连同雪镜的护盾，现有 '+st.shield+' 盾。';
    if(id==='u_frz_wisp'&&st.frozen)return lead+'霜龙留手追加冰霜，冰冻成功。';
    if(id==='t_frz_lord'){
      const i=s.ids.indexOf(id);
      return lead+(i&&steps[i-1].frost?'巨剑骑消耗了 '+steps[i-1].frost+' 层冰霜。':'巨剑骑出手前缺少冰霜。');
    }
    if(st.frozen){
      const extra=steps.reduce((n,e)=>n+e.bonusDamage,0);
      return lead+(extra?'已冰冻，含 '+extra+' 点附伤。':'首领跳过本回合行动。冰冻持续到下一手结束。');
    }
    if(!s.ids.includes(rock))return lead+'剩余 '+st.frost+' 层冰霜，配合冰冻卡可控场。';
    return lead+(st.frost>=st.threshold?'岩魔出手太早，试试把它放到 3 号位。':'岩魔出手时冰霜不足，换个顺序试试。');
  }
  function describeStep(step){
    if(!step)return '从右侧 1 号位开始出手';
    if(step.text)return step.text;
    if(step.skipped)return '此位未出手';
    const extra=step.poisonDamage?'毒爆 '+step.poisonDamage:step.bonusDamage?'附伤 '+step.bonusDamage:
      step.knives?'飞刀 '+step.knifeDamage:step.retriggers?'再动 '+step.retriggerDamage:'';
    return unit(step.id).shortName+'　'+step.damage+' 伤害'+(extra?'（含'+extra+'）':'');
  }
  function renderStage(s,time){
    if(active!==s)return;
    if(!root.isConnected||document.querySelector('#roster-modal.hidden'))return close();
    const playing=s.started!=null;
    if(!playing&&reduced.matches&&s.ready&&s.drawn)return;
    s.raf=visualFrame(t=>renderStage(s,t),root);
    if(MT.perf?.visualBlocked?.(root))return;
    if(time-s.last<(playing?30:65))return;
    s.last=time;
    const g=s.g,t=reduced.matches?0:time/1000;
    g.imageSmoothingEnabled=false;
    landscape(g,s.theme,s.frost?'u_frz_iceguard':s.h.id,t);
    dot(g,0,0,'#0b163467',320,100);
    const q=playing?(time-s.started)/1360:-1;
    const idx=q<0?-1:Math.floor(q),f=q<0?0:q-idx;
    const acting=s.timeline[idx];
    const act=acting!=null&&s.ready;
    if(playing&&q>=s.timeline.length){
      s.started=null;
      s.buttons.forEach(b=>b.disabled=false);
      find('[data-play]').textContent='▶　再演一次';
      find('[data-play]').disabled=false;
      s.finished=true;
      if(s.changed){
        const delta=s.report.damage-s.originalDamage;
        find('[data-compare]').textContent='原阵 '+s.originalDamage+'　·　换位后 '+s.report.damage+
          (delta?'（'+(delta>0?'+':'')+delta+'）':'（伤害相同）');
      }
    }
    const progress=s.finished?2:act?acting-(f<.48?1:0):-1;
    const st=progress<0?s.report.initial:s.report.steps[progress];
    const hit=act&&f>=.48&&f<.68;
    const draw=(dc,x,y,w,h,flip,attack,p)=>{
      dot(g,x-24,y-1,'#040e2566',48,3);dot(g,x-19,y,'#040d21b0',38,2);
      art.drawActor(g,dc,t,x,y,w,h,flip,attack,p);
    };
    draw(s.enemy,target+(hit&&!reduced.matches?R(sin(f*92)*3):0),foot,65,61,true);
    if(st.frozen){
      glow(g,target,foot-22,42,'#4fffffbf');
      for(let i=-3;i<=3;i++)crystal(g,target+i*7,foot+1,29+R(16*cos(i*4)),4,i<0?-1:1);
    }
    for(let i=2;i>=0;i--){
      const id=s.ids[i],x=slotX[i],h=unit(id);
      if(!h||s.report.steps[i].skipped&&progress>=i)continue;
      const playingNow=act&&acting===i;
      const form=MT.AttackMotion.profile(h.unitId,h.vfx,false,h.id);
      const p=Math.min(1,f/.96);
      let xx=x;
      if(playingNow&&!reduced.matches){
        const lunge=sin(PI*Math.max(0,Math.min(1,(p-.09)/.82)));
        xx+=form.ranged?lunge*6:lunge*lunge*(target-43-x);
      }
      if(s.pending===i||playingNow)glow(g,x,foot-2,30,'#fff6a2c9');
      draw(s.idles?.[i],xx,foot,54,50,false,playingNow&&!reduced.matches?s.attacks[i]:null,p);
      if(playingNow&&!reduced.matches){
        g.save();g.scale(.25,.25);
        MT.AttackMotion.draw(g,form,p,x*4,228,target*4,212);g.restore();
      }
    }
    if(act&&f>.47&&s.report.steps[acting].damage){
      g.font='bold 14px monospace';g.textAlign='center';
      const y=R(42-15*(f-.47));
      const dmg='-'+s.report.steps[acting].damage;
      g.fillStyle='#151024';g.fillText(dmg,target,y+1);
      g.fillStyle='#fff0a4';g.fillText(dmg,target,y);
    }
    motes(g,s.theme,s.h.id,t,22);
    if(s.shown!==progress||s.current!==idx){
      s.current=idx;s.shown=progress;
      if(st.stats){
        const fields=['护盾 '+st.shield,...st.stats,'首领 '+st.hp+' / 1000'];
        find('[data-state]').replaceChildren(...fields.map(text=>{
          const span=document.createElement('span');span.textContent=text;return span;
        }));
      }else find('[data-state]').innerHTML='<span>护盾 '+st.shield+'</span><span>冰霜 '+st.frost+' / '+st.threshold+'</span>'+(s.h.id==='r_duo_frostvenom'?'<span>剧毒 '+st.poison+'</span>':'')+'<b>'+(st.frozen?'已冰冻':st.frost>=st.threshold?'冰霜达标':'未冰冻')+'</b><span>首领 '+st.hp+' / 1000</span>';
      const step=s.report.steps[progress];
      find('[data-log]').textContent=s.finished?verdict(s,st):act?describeStep(step):
        s.note||note[s.h.id]||'叠满冰霜后，让冰晶岩魔出手触发冰冻。';
      s.buttons.forEach((b,i)=>b.classList.toggle('is-acting',acting===i));
    }
    s.drawn=s.ready;
  }

  async function restart(s){
    const serial=++s.serial;
    s.pending=null;s.started=null;s.ready=false;s.drawn=false;s.finished=false;
    s.current=null;s.shown=null;s.last=-Infinity;
    s.report=s.frost?MT.FrostDemo.run(s.ids,s.h.unitId?null:s.h.id,s.ice,s.heldId)
      :MT.AtlasDemo.run(s.h.id,s.ids);
    s.originalDamage ??= s.report.damage;
    s.changed=s.ids.some((id,i)=>id!==s.original[i]);
    find('[data-compare]').textContent=s.changed?'原阵 '+s.originalDamage+' 伤害　·　演武后比较':
      (s.theme==='dice'?'固定判定顺序':'右侧 1 号位先手')+'　·　点两个位置换位';
    s.timeline=s.report.steps.flatMap((step,i)=>step.skipped?[]:[i]);
    const play=find('[data-play]');
    play.disabled=true;play.textContent='准备中';
    s.buttons.forEach((b,i)=>{
      b.disabled=false;b.className='';b.setAttribute('aria-pressed','false');
      b.innerHTML='<em>'+(i+1)+'</em>'+(unit(s.ids[i])?.shortName||'空位');
    });
    cancelVisual(s.raf);
    s.idles=null;s.attacks=null;
    renderStage(s,performance.now());
    try{
      const [idles,attacks,enemy]=await Promise.all([
        Promise.all(s.ids.map(id=>id&&art.load(unit(id).unitId,'idle',true))),
        Promise.all(s.ids.map(id=>id&&art.load(unit(id).unitId,'attack',true))),
        art.load('boss_antiswarm','idle',true)
      ]);
      if(active!==s||s.serial!==serial)return;
      Object.assign(s,{ready:true,idles,attacks,enemy});
      play.disabled=false;play.textContent='▶　开始演武';
    }catch(err){
      if(active!==s||s.serial!==serial)return;
      play.textContent='重新载入';play.disabled=false;
      find('[data-log]').textContent='演武资源载入失败，请重试。';
    }
  }
  function swap(s,i){
    if(s.started!=null)return;
    if(s.pending!==null&&s.pending!==i){
      const j=s.pending;
      [s.ids[i],s.ids[j]]=[s.ids[j],s.ids[i]];
      restart(s);
      return;
    }
    s.pending=s.pending===i?null:i;
    s.buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(s.pending===k)));
    find('[data-log]').textContent=s.pending===null?'已取消换位':'选中'+(unit(s.ids[i])?.shortName||'空位')+'，再点一名队员交换位置。';
  }
  function show(id){
    const h=art.cards.get(id);
    if(active)cancelVisual(active.raf);
    const spec=arrangement(h),index=order.indexOf(id);
    const theme=themeFor(h),ink=accent(theme);
    const s=active={h,theme,original:spec.ids,frost:art.isFrost(id),note:spec.note,ids:spec.ids.slice(),ice:spec.initialFrost||0,
      heldId:id==='u_frz_wisp'?id:spec.heldId||null,serial:0};
    root.style.setProperty('--ink',ink);
    const title=h.theme.split('+').map(key=>D.themeOf(key).short).join(' × ')+'典藏';
    root.setAttribute('aria-label',title+' · '+h.shortName);
    const rare=D.unitTierLabel(h.tier);
    const stat=h.unitId?'攻击　'+h.atk:'售价　'+h.cost+' G';
    const label=h.unitId?h.tag:'星界秘宝';
    const description=h.desc.replace(/Boss/g,'首领').replace(/冰霜|冰冻|护盾|剧毒|留手|再动|退场|换牌|飞刀|运势|厄运|[+×−]?\d+(?:\.\d+)?%?/g,v=>'<mark>'+v+'</mark>');
    root.innerHTML=`
      <header class="fg-nav">
        <button data-back>←　返回图鉴</button>
        <span>◆　${title}　/　${h.unitId?'流派队员':'星界秘宝'}</span>
        <div><button data-prev aria-label="上一张">◀</button><b>${String(index+1).padStart(2,'0')}　/　${order.length}</b><button data-next aria-label="下一张">▶</button></div>
      </header>
      <div class="fg-layout">
        <div class="fg-rail">
          <button class="fg-card tier-${h.tier}" aria-label="${h.shortName}，${h.unitId?'播放攻击':'播放特效'}" data-replay>
            <canvas width="204" height="260" data-frost-id="${id}" data-look="hero"></canvas>
            <span class="fg-glass"></span>
            <canvas width="216" height="274" class="fg-trim"></canvas>
            <canvas class="fg-shatter" width="276" height="314" aria-hidden="true"></canvas>
            <span class="fg-rarity">◆　${h.unitId?rare:h.tier+' 阶秘宝'}　◆</span>
            <span class="fg-plate"><strong>${h.shortName}</strong><span>▶　${h.unitId?'点击卡面演示攻击':'点击卡面演示特效'}</span></span>
          </button>
        </div>
        <div class="fg-right">
          <section class="fg-intro">
            <div class="fg-topic">◆　${label}</div>
            <div class="fg-title"><h1>${h.shortName}</h1><b>${stat}</b></div>
            <p>${description}</p>
          </section>
          <div class="fg-demo-head"><strong>搭配演武</strong><span data-compare></span></div>
          <div class="fg-theatre">
            <canvas width="320" height="100" aria-hidden="true"></canvas>
            <div data-state></div>
            <div class="fg-order">
              <button data-slot="2"></button><button data-slot="1"></button><button data-slot="0"></button>
              <button data-reset>还原站位</button>
            </div>
          </div>
          <div class="fg-bar"><span aria-live="polite" data-log></span><button data-play>开始演武</button></div>
        </div>
      </div>`;
    s.g=find('.fg-theatre canvas').getContext('2d');
    s.buttons=[0,1,2].map(i=>find('[data-slot="'+i+'"]'));
    s.buttons.forEach((b,i)=>b.onclick=()=>swap(s,i));
    find('[data-reset]').onclick=()=>{s.ids=spec.ids.slice();restart(s)};
    find('[data-play]').onclick=()=>{
      if(!s.ready)return restart(s);
      s.pending=null;s.finished=false;s.started=performance.now();
      s.buttons.forEach(b=>{b.disabled=true;b.setAttribute('aria-pressed','false')});
      find('[data-play]').disabled=true;
      find('[data-play]').textContent='演武中…';
      cancelVisual(s.raf);s.drawn=false;s.last=-Infinity;
      renderStage(s,s.started);
    };
    find('[data-back]').onclick=close;
    find('[data-prev]').onclick=()=>turn(-1);
    find('[data-next]').onclick=()=>turn(1);
    const card=find('[data-replay]');
    card.onclick=async()=>{
      const ok=await art.replay(find('[data-frost-id]'));
      if(!ok&&active===s)find('[data-log]').textContent='未能载入动作，请再点一次卡面。';
    };
    card.onpointermove=e=>{
      if(reduced.matches)return;
      const r=card.getBoundingClientRect();
      const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
      card.style.setProperty('--fg-pan',R(x*100)+'%');
      card.style.transform='perspective(950px) rotateY('+((x-.5)*10)+'deg) rotateX('+((.5-y)*9)+'deg)';
    };
    card.onpointerleave=card.onpointercancel=()=>{card.style.transform='';card.style.removeProperty('--fg-pan')};
    art.mount(root);
    restart(s);
  }
  function turn(dir){
    const id=order[(order.indexOf(active.h.id)+dir+order.length)%order.length];
    show(id);
    find(dir>0?'[data-next]':'[data-prev]').focus({preventScroll:true});
  }
  function onKey(e){
    if(!root)return;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close()}
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turn(e.key==='ArrowLeft'?-1:1)}
    else if(e.key==='Tab'){
      const list=[...root.querySelectorAll('button:enabled')];
      const pos=list.indexOf(document.activeElement);
      e.preventDefault();
      const next=pos<0?(e.shiftKey?list.length-1:0):(pos+(e.shiftKey?-1:1)+list.length)%list.length;
      list[next].focus({preventScroll:true});
    }
  }
  function open(id,button,filtered){
    if(!art.has(id))return;
    order=filtered?.includes(id)?filtered:[...art.cards.keys()];
    if(!root){
      root=document.createElement('div');root.id='frost-gallery';
      root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
      opener=button;
      document.getElementById('stage').append(root);
      window.addEventListener('keydown',onKey,true);
    }
    show(id);
    find('[data-back]').focus({preventScroll:true});
  }
  function close(){
    if(!root)return;
    cancelVisual(active.raf);active=null;
    window.removeEventListener('keydown',onKey,true);
    root.remove();root=null;order=[];
    if(opener?.isConnected)opener.focus({preventScroll:true});
    opener=null;
    art.mount(document.getElementById('rm-body'));
  }
  MT.FrostGallery={open,close,isOpen:()=>!!root};
})(window.MT);
