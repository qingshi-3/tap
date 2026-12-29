(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  function amount(shards) {
    const per = window.MT.V14_META.ECONOMY.SHARDS_PER_ORB;
    const orbs = Math.floor(shards/per), rest = shards%per;
    return [orbs && orbs+' 宝珠',rest && rest+' 碎片'].filter(Boolean).join(' + ');
  }
  function bind(app) {
    const launcher = document.createElement('button');
    launcher.type = 'button';
    launcher.id = 'btn-title-chest';
    launcher.setAttribute('aria-haspopup','dialog');
    launcher.innerHTML = `<svg viewBox="0 0 20 20" shape-rendering="crispEdges" aria-hidden="true">
      <path fill="#703629" d="M1 6h2V4h14v2h2v12H1z"/>
      <path fill="#b24538" d="M2 7h16v9H2z"/><path fill="#ec7353" d="M3 5h14v4H3z"/>
      <path fill="#ffc85c" d="M3 4h14v2H3zM1 9h18v2H1zM1 16h18v2H1zM3 6h2v10H3zM15 6h2v10h-2z"/>
      <path fill="#ffe99e" d="M7 8h6v5H7z"/><path fill="#32dafa" d="M9 8h2v1h1v3h-1v1H9v-1H8V9h1z"/>
    </svg><span>远征宝箱</span>`;
    document.querySelector('.title-launchers').append(launcher);
    const box = document.createElement('div');
    box.id = 'endless-chest';
    box.className = 'hidden';
    box.setAttribute('role','dialog');
    box.setAttribute('aria-modal','true');
    box.setAttribute('aria-labelledby','chest-heading');
    box.innerHTML = `<section>
      <small>永夜远征　◆　每日一次</small>
      <h2 id="chest-heading">远征宝箱</h2>
      <b id="chest-value" aria-live="polite"></b>
      <p id="chest-next"></p>
      <p id="chest-rule">每天按最高档领一次，领取后当天不再升级。<br>零点重置，跨天续玩需打过新的奖励层。</p>
      <div id="chest-actions"><button id="chest-free"></button><button id="chest-ad"></button></div>
      <button id="chest-close">稍后再领</button>
    </section>`;
    $('stage').append(box);
    const free=$('chest-free'), ad=$('chest-ad'), back=$('chest-close');
    let origin, pending=null, displayed;
    const open = () => !box.classList.contains('hidden');
    const read = () => app.meta.endlessChestStatus();
    function refresh() {
      const c=read(), ready=!!c.base && !c.paid && !c.locked;
      launcher.classList.toggle('available',ready);
      const entry=$('endless-chest-entry');
      if(entry) {
        const goal = c.next ? '第 '+c.next+' 层解锁' : '新一局可挑战';
        entry.textContent = c.paid ? '远征宝箱 · 今日已领' : '远征宝箱 · '+(ready ? amount(c.base) : goal)+'　›';
        entry.classList.toggle('available',ready);
      }
      if (!open()) return;
      displayed=c;
      $('chest-heading').textContent = c.tier ? '远征宝箱 · 第 '+c.tier+' 层' : '远征宝箱';
      $('chest-value').textContent = c.locked ? '请检查设备日期' : c.paid ? '今日已领 '+amount(c.paid) :
        ready ? amount(c.base) : '今天还未解锁宝箱';
      $('chest-next').textContent = c.paid ? '明天再来挑战吧' :
        c.tier===50 ? '已达最高档' : !c.next ? '本局已过 50 层，开新一局挑战吧' :
        (c.passed>=10 && !ready ? '本局续玩，' : '')+'打过第 '+c.next+' 层可领 '+amount(c.nextBase);
      $('chest-actions').hidden = !ready;
      free.textContent = '领取 '+amount(c.base);
      ad.textContent = pending ? '正在播放广告…' : '看广告领 '+amount(2*c.base);
      const retry=ready && app.meta.pendingChestReward(c);
      if(retry) ad.textContent='重试保存 · 无需广告';
      ad.disabled=back.disabled=!!pending;
      free.disabled=!!pending || !!retry;
      back.textContent = ready ? '稍后再领' : '返回';
    }
    function show(ev) {
      if (app.tap?.adBusy || pending) return;
      origin=ev.currentTarget;
      box.classList.remove('hidden');
      refresh();
      back.focus({preventScroll:true});
    }
    function close() {
      if (pending) return;
      box.classList.add('hidden');
      origin?.focus({preventScroll:true});
    }
    function claim(double) {
      if (!open() || pending || app.tap?.adBusy) return;
      const offer=displayed, data=app.meta.data;
      const valid=()=>{
        const c=read();
        return open() && data===app.meta.data && c.day===offer.day && c.tier===offer.tier &&
          !!c.base && !c.paid && !c.locked;
      };
      if (!valid()) return refresh();
      const finish=(granted,countAd=false)=>{
        if (pending!==offer) return;
        pending=null;
        const failed = granted && valid() && !app.meta.claimEndlessChest(offer,double,countAd);
        app.renderDaily();
        if (failed) $('chest-next').textContent='保存失败，请稍后重试';
        if (read().paid) app.audio?.playPickup();
        back.focus({preventScroll:true});
      };
      pending=offer;
      if (app.meta.pendingChestReward(offer)) { double=true; return finish(true); }
      if (!double) return finish(true);
      refresh();
      app.playRewardedAd({placement:'endless_chest',title:'远征宝箱 · 双倍领取'},
        (countAd=false)=>finish(true,countAd),()=>pending===offer && valid(),()=>finish(false));
    }
    launcher.onclick=show;
    free.onclick=()=>claim(false);
    ad.onclick=()=>claim(true);
    back.onclick=close;
    box.onclick=e=>{if(e.target===box)close()};
    box.onkeydown=e=>{
      e.stopPropagation();
      if (e.key==='Escape') close();
      if (e.key==='Tab') {
        e.preventDefault();
        const list=$('chest-actions').hidden ? [back] : [free,ad,back];
        list[(list.indexOf(document.activeElement)+(e.shiftKey?-1:1)+list.length)%list.length].focus();
      }
    };
    return {refresh,show,open};
  }
  window.MT.bindEndlessChest=bind;
})();
