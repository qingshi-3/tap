// The temporary campaign is independent of the ordinary daily check-in and its ad bonus.
(() => {
  'use strict';
  const mt = window.MT, sign = mt.expeditionSign, cfg = mt.expeditionConfig;
  const $ = id => document.getElementById(id);
  const home = $('title-screen-view'), nav = home.querySelector('.title-launchers');
  const seenKey = 'mt:expedition:shown:' + cfg.id;
  const gem = `<svg aria-hidden="true" viewBox="0 0 24 24" shape-rendering="crispEdges">
    <path fill="#122241" d="M9 1h6v2h3v2h2v3h2v8h-2v3h-2v2h-3v2H9v-2H6v-2H4v-3H2V8h2V5h2V3h3Z"/>
    <path fill="#3174db" d="M9 2h6v2h3v2h1v3h2v6h-2v3h-2v2h-3v2h-4v-2H7v-2H5v-3H3V9h2V6h2V4h2Z"/>
    <path fill="#20bafa" d="M9 2h6v2h2v2h2v3h2v5h-4v3h-3v2h-4v-2H7v-2H5v-2H3V9h2V6h2V4h2Z"/>
    <path fill="#77efff" d="M9 2h6v2h2v2h2v3h-4v3h-3v2H7v-2H3V9h2V6h2V4h2Z"/>
    <path fill="#d2fdff" d="M9 2h6v2h-5v2H7V4h2ZM5 6h2v3H5ZM3 9h2v3H3ZM15 16h2v2h-2ZM17 14h2v2h-2Z"/>
    <path fill="white" d="M10 5h2v2h2v2h-2v2h-2V9H8V7h2ZM19 1h1v2h2v1h-2v2h-1V4h-2V3h2ZM3 17h1v2h2v1H4v2H3v-2H1v-1h2Z"/></svg>`;
  const entry = document.createElement('button');
  entry.id='btn-expedition-sign';
  entry.type='button';
  entry.setAttribute('aria-haspopup','dialog');
  entry.setAttribute('aria-controls','exp-sign');
  entry.innerHTML=gem+'<span>新年签到</span>';
  const panel=document.createElement('dialog');
  panel.id='exp-sign';
  panel.setAttribute('aria-labelledby','exp-heading');
  panel.innerHTML=`
    <header>
      <div class="exp-painting"></div>
      <div class="exp-title">
        <div class="exp-season">元旦限定</div>
        <h2 id="exp-heading">新年签到</h2>
        <p>1 月 1 日 — 1 月 16 日</p>
      </div>
      <div class="exp-total">
        <div>${gem}合计 <b>30</b> 颗宝珠</div>
        <p>游戏内 20 颗 + TapTap 10 颗</p>
      </div>
    </header>
    <section>
      <div class="exp-summary">
        <div>游戏内签到 <b id="exp-counter"></b></div>
        <span id="exp-gaps"></span>
        <button id="exp-close" aria-label="关闭新年签到">×</button>
      </div>
      <ol>${sign.rewards.map((amount,i)=>`<li class="${amount>1?'milestone':''}"><span></span><div>${gem}<b>×${amount}</b></div><i aria-hidden="true"></i></li>`).join('')}</ol>
      <div class="exp-action">
        <div class="exp-feedback" role="status"><span id="exp-info"></span><span id="exp-rule"></span></div>
        <button id="exp-claim"></button>
        <button id="exp-makeup" type="button" aria-describedby="exp-rule" hidden></button>
      </div>
      <footer>
        <div><strong>TapTap 签到领码</strong><span id="exp-tap-state"></span>
          <p>累计签 1、7、14 天，分别换 2、3、5 颗宝珠。</p></div>
        <a id="exp-visit" target="_blank" rel="noopener noreferrer">去签到</a>
        <button id="exp-code">用码兑换</button>
      </footer>
    </section>`;
  const el = id => panel.querySelector('#exp-'+id);
  const claim=el('claim'), info=el('info'), cells=panel.querySelectorAll('li');
  el('visit').href=cfg.tapUrl;
  let timer, shown='', lastView='', flash='';
  const makeup=el('makeup'), rule=el('rule');
  let inFlight=false, retry=null, displayed='';
  const placement='expedition_makeup';
  function adGate(){
    const m=mt.V14_META.manager,d=m.data;
    // A completed first battle and a minute of play precede any optional
    // video. Preserve eligibility when a finished run leaves the active slot.
    const pastFirst=d.dailyFirstRunDone || d.unlockedAchievements?.includes('ach_first_w1') ||
      d.giftReceipts?.some(r=>typeof r==='string' && r.startsWith('expedition-makeup:'+cfg.id+':')) ||
      (!d.activeRun?.isTutorial && d.activeRun?.totalKills>0) ||
      mt.AchievementRecords?.progress(d)?.ach_first_w1>0;
    const played=(d.playtimeSec||0)+Math.max(0,(Date.now()-m.sessionStartTs)/1000);
    if(!pastFirst || !(played>=60))return '打完第一场、玩满 1 分钟，就能看广告补签了。';
    if(!mt.app?.tap?.getStatusSummary?.().adReady)return '请在 TapTap 客户端里打开游戏，再试试补签。';
    return '';
  }
  function retryReady(s){
    const app=mt.app;
    return retry && retry.key===s.makeupKey && retry.data===app.meta.data &&
      retry.run===app.run && retry.token===app._battleToken && retry.day===app.meta.data.dailyDate &&
      app._rewardRetries?.get(placement)?.rewardKey===retry.key;
  }
  const open=()=>panel.hasAttribute('open');
  function draw(s) {
    const receipts=mt.V14_META.manager.data?.giftReceipts || [];
    const redeemed=[1,7,14].filter(day=>Array.isArray(receipts) && receipts.includes('tap:'+cfg.id+':'+day)).length;
    el('tap-state').textContent=redeemed ? '已兑 '+redeemed+' 份' : '';
    el('counter').textContent=s.claimed+' / 14 天';
    el('gaps').textContent=s.missed ? '可补 '+s.missed+' 天 · 每日补签不限次' :
      s.claimed===14 ? '签到完成' : '补签不限次 · 北京时间 0 点刷新';
    const unlocked=s.claimed+s.missed+Number(s.canClaim);
    cells.forEach((cell,i)=>{
      const current=s.canClaim && i===s.claimed;
      const available=s.canMakeup && i===s.claimed;
      const received=i<s.claimed, locked=i>=unlocked;
      cell.classList.toggle('makeup-next',available);
      cell.classList.toggle('current',current);
      cell.classList.toggle('received',received);
      cell.classList.toggle('locked',locked);
      cell.firstElementChild.textContent=current?'今日可领':available?'补第 '+(i+1)+' 天':'第 '+(i+1)+' 天';
      cell.lastElementChild.textContent=received?'✓':'';
      const status=received?'已领取':current?'今日可领':available?'可补签':locked?'未开放':'待依次领取';
      cell.setAttribute('aria-label','第'+(i+1)+'天，'+sign.rewards[i]+'宝珠，'+status);
    });
    claim.hidden=s.canMakeup;
    claim.disabled=inFlight || !s.canClaim;
    el('code').disabled=inFlight;
    el('visit').toggleAttribute('inert',inFlight);
    makeup.hidden=!s.canMakeup;
    displayed=s.makeupKey;
    rule.textContent='';
    const next=sign.rewards[s.claimed];
    claim.textContent=s.canClaim?'免费领 '+next+' 颗宝珠':s.claimed===14?'游戏内已领满':s.today?'今日已领取':'暂不可领';
    if(s.claimed===14){
      info.textContent=flash || '游戏内 20 颗已领齐。';
      rule.textContent=redeemed===3?'30 颗宝珠都到手了！':'别忘了去 TapTap 签到领码。';
    }else if(s.canClaim){
      info.textContent=flash || (s.daysLeft===1?'最后一天，别忘了签到！':
        !s.claimed?'新年好！来领宝珠吧。':
        next>1?'签到第 '+(s.claimed+1)+' 天，今天有 '+next+' 颗宝珠！':'今天还没签到哦。');
      rule.textContent=s.missed?'先领今天这份，再看广告攒券补签。':s.claimed===13?'领完这份，游戏内就签满了。':'漏两天也能领满，想补签可以看广告攒券。';
      if(s.tickets && s.missed)rule.textContent='先领今天这份，再用攒下的 '+s.tickets+' 张券补签。';
    }else if(s.canMakeup){
      const direct=s.tickets>=s.cost, rewatchFree=retryReady(s);
      const block=direct || rewatchFree?'':adGate();
      info.textContent=flash || (s.tickets?'你手里有 '+s.tickets+' 张补签券。':'接下来可以补第 '+(s.claimed+1)+' 天了。');
      rule.textContent=block || (rewatchFree?'广告已经看完了，点一下重新保存就好。':direct?
        '用 '+s.cost+' 张券就能补上第 '+(s.claimed+1)+' 天，领 '+next+' 颗宝珠。':
        '还差 '+(s.cost-s.tickets)+' 张券，凑齐就能拿到 '+next+' 颗宝珠。');
      makeup.textContent=inFlight?'等待广告结果…':rewatchFree?'重试保存':direct?'用券补签':'▷ 看广告得 1 张券';
      makeup.disabled=inFlight || !!block;
    }else if(s.today && !s.missed){
      info.textContent=flash || '今天已经签过了。';
      rule.textContent='明天再来，还有 '+next+' 颗宝珠等你。';
    }else{
      info.textContent=s.reason;
      if(s.tickets)rule.textContent='你的 '+s.tickets+' 张补签券还在。';
    }
  }
  function close() {
    if(open()) panel.close ? panel.close() : panel.removeAttribute('open');
    flash='';
    lastView='';
    if(entry.isConnected && !home.classList.contains('hidden')) entry.focus({preventScroll:true});
  }
  function show() {
    const s=sign.state();
    if(!s.active || open())return;
    shown=s.dayKey;
    try{localStorage.setItem(seenKey,shown)}catch(_){}
    flash='';
    draw(s);
    if(panel.showModal)panel.showModal();else panel.setAttribute('open','');
    (s.canClaim?claim:s.canMakeup && !makeup.disabled?makeup:el('close')).focus({preventScroll:true});
  }
  function refresh() {
    clearTimeout(timer);
    if(document.hidden)return;
    const s=sign.state();
    if(!s.active){
      if(open())close();
      entry.remove();panel.remove();
      if(Date.now()<cfg.start)timer=setTimeout(refresh,Math.min(2147483647,Math.max(100,cfg.start-Date.now()+30)));
      return;
    }
    if(!entry.isConnected){nav.append(entry);document.body.append(panel)}
    entry.classList.toggle('available',s.canClaim);
    if(open()){
      const key=[s.makeupKey,s.reason,inFlight,s.canMakeup && adGate(),!!retryReady(s)].join('/');
      if(lastView!==key){if(shown!==s.dayKey){flash='';shown=s.dayKey}lastView=key;draw(s)}
    }else if(s.canClaim && shown!==s.dayKey && !$('portrait-guard')?.getClientRects().length && $('boot-preloader')?.classList.contains('hidden') &&
      !home.classList.contains('hidden') && !mt.app?.transition?.active && !mt.app?.tap?.adBusy &&
      !$('player-confirm') && !$('save-manager') && !mt.app?.previewStudio?.isOpen &&
      ![...document.querySelectorAll('dialog[open], [role="dialog"]:not(.hidden),.modal-backdrop:not(.hidden)')].some(n=>n.getClientRects().length)){
      try{shown=localStorage.getItem(seenKey)||''}catch(_){}
      if(shown!==s.dayKey)show();
    }
    const midnight=86400000-(Date.now()+28800000)%86400000;
    const wait=home.classList.contains('hidden') || (!open() && (shown===s.dayKey || s.today || s.claimed===14)) ? midnight+20 : open()?1500:850;
    timer=setTimeout(refresh,Math.min(midnight+20,wait));
  }
  entry.onclick=()=>{show();refresh()};
  el('close').onclick=close;
  el('code').onclick=()=>{close();$('btn-title-gift').click()};
  el('visit').onclick=e=>{if(inFlight){e.preventDefault();return}info.textContent='也可以去 TapTap 游戏页的「活动与公告」签到。'};
  panel.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();close()}
    if(e.repeat && (e.key==='Enter'||e.key===' '))e.preventDefault();
  };
  panel.oncancel=e=>{e.preventDefault();close()};
  panel.onclick=e=>{
    if(e.target!==panel)return;
    const r=panel.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)close();
  };
  makeup.onclick=()=>{
    const app=mt.app,s=sign.state();
    if(inFlight || app.tap?.adBusy || !open())return;
    if(!s.canMakeup || s.makeupKey!==displayed){flash='';draw(s);refresh();return}
    const expected=s.makeupKey;
    const settle=result=>{
      inFlight=false;
      flash=!result.ok?result.message:result.amount?
        '补上第 '+(s.claimed+1)+' 天了，拿到 '+result.amount+' 颗宝珠。':'拿到 1 张补签券了！';
      if(result.ok && result.amount)app.renderDaily();
      draw(sign.state());
      refresh();
    };
    if(s.tickets>=s.cost)return settle(sign.applyMakeup(expected,false));
    if(!retryReady(s) && adGate())return draw(s);
    const profile=app.meta.data, owner=app.meta._loadedOwner;
    const valid=()=>{
      const now=sign.state();
      return profile===app.meta.data && owner===app.meta._loadedOwner &&
        now.canMakeup && now.makeupKey===expected;
    };
    inFlight=true;
    flash='';draw(s);
    const cancel=()=>{
      if(!inFlight)return;
      settle({message:valid()?(s.tickets?'这次没拿到券，之前攒的还在。':'这次没拿到券，稍后再试试吧。'):'签到进度有变化，看看现在能领什么吧。'});
    };
    try{
      app.playRewardedAd({placement,rewardKey:expected,title:'看完获得 1 张补签券'},()=>{
        if(!valid()){cancel();return}
        const result=sign.applyMakeup(expected,true);
        retry=result.retryable?{key:expected,data:profile,run:app.run,token:app._battleToken,day:profile.dailyDate}:null;
        if(retry){
          // playRewardedAd registers the no-replay retry after a false return.
          inFlight=false;
          queueMicrotask(()=>settle(result));
          return false;
        }
        settle(result);
      },valid,cancel);
    }catch(_){cancel()}
  };
  claim.onclick=()=>{
    if(inFlight)return;
    const result=sign.claim();
    flash=result.ok?'今天的 '+result.amount+' 颗宝珠到手了。':result.message;
    if(result.ok)mt.app.renderDaily();
    draw(sign.state());
    refresh();
  };
  new MutationObserver(refresh).observe(home,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',refresh);
  window.addEventListener('storage',e=>{if(e.key===seenKey||e.key==='mt_v14_2_meta_v1')refresh()});
  refresh();
})();
