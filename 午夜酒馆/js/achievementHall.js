// Achievement gallery shares the 1280 × 720 stage and the honor hall artwork.
(() => {
  'use strict';
  const titles=['初征纪事','进阶挑战','主将荣耀','无尽深渊','远征大师','隐藏成就'];
  const paintings=['quest tile0','quest tile1','arena tile2','arena tile0','quest tile2','quest tile3'];
  const paths=[
    'M5 21V3m0 1c5-4 9 4 15 0v11c-6 4-10-4-15 0',
    'm3 14 9-8 9 8M3 21l9-8 9 8M9 4l3-2 3 2',
    'm3 6 5 5 4-8 4 8 5-5-2 12H5ZM6 21h12',
    'M4 21h16M6 20l2-11 4-7 4 7 2 11M6 10h12M12 14v6',
    'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM8 12l3 3 5-6',
    'M2 12Q12-3 22 12 12 27 2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
    'M15 4l-8 8 8 8','m9 4 8 8-8 8','M5 12l5 5 9-10',
    'M6 10h12v11H6ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v3'
  ];
  const icon=i=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[i]}"/></svg>`;
  const reward=a=>a.orbs?`<i class="orb"></i>${a.orbs} 宝珠`:`<i class="shard"></i>${a.shards} 碎片`;
  window.addEventListener('DOMContentLoaded',()=>{
    const {app,AchievementRecords:records,AchievementBadge:badge}=MT;
    const all=MT.V14_TAP?.ACHIEVEMENTS;
    if (!app || !records || !badge || !all?.length) return;
    const groups=titles.map((_,i)=>all.filter(a=>a.group===i));
    const host=document.createElement('div');
    host.id='achievement-hall';
    host.style.cssText='position:absolute;inset:0;z-index:2147483601;pointer-events:auto';
    host.hidden=true;
    app.stage.append(host);
    const root=host.attachShadow({mode:'open'});
    root.innerHTML='<link rel="stylesheet" href="./css/honor.css?v=1"><link rel="stylesheet" href="./css/achievementHall.css?v=2"><section role="dialog" aria-modal="true" aria-label="荣耀成就"></section>';
    const screen=root.querySelector('section');
    let group=0, page=0, filter=0, before, grants=[], view='';
    function enter(){
      if (host.hidden) before=document.activeElement;
      host.hidden=false;
      app.titleRain?.cover?.(host,true);
    }
    function close(){
      host.hidden=true;
      app.titleRain?.cover?.(host,false);
      view='';
      screen.replaceChildren();
      before?.focus?.({preventScroll:true});
    }
    function platform(){
      if(view!=='gallery')return;
      const status=MT.AchievementSync?.state();
      if(!status)return;
      const footer=screen.querySelector('footer');
      footer.innerHTML='<span>奖励自动发放 · 10 碎片合成 1 宝珠</span><div class="sync-actions"><button data-sync></button><button data-native>TapTap 成就 ›</button></div>';
      const sync=footer.querySelector('[data-sync]');
      sync.hidden=!status.text;
      sync.disabled=status.disabled;
      sync.textContent=status.text;
    }
    if(MT.AchievementSync)MT.AchievementSync.onChange=platform;
    function gallery(){
      enter();
      view='gallery';
      const data=app.meta.data;
      const earned=new Set(data.unlockedAchievements);
      const done=a=>earned.has(a.id);
      const count=all.filter(done).length;
      const points=all.reduce((n,a)=>n+(done(a)?a.shards:0),0);
      const progress=records.progress(data,app.tap?.getLocalBoard?.()||[]);
      const list=groups[group].filter(a=>!filter || done(a)===(filter===2));
      const pages=Math.max(1,Math.ceil(list.length/6));
      page=Math.max(0,Math.min(page,pages-1));
      const visible=list.slice(page*6,page*6+6);
      function tile(a){
        const won=done(a), secret=a.hidden&&!won;
        const value=Number(progress[a.id])||0;
        // Personal peak damage and chapters may have fallen out of the local top ten.
        const meter=!won && (a.group===3 || a.group===4 || a.id==='ach_hero_3') &&
          progress[a.id]!=null;
        return `<article class="${won?'won':''} ${secret?'secret':''}">
          <div class="badge">${badge(a,won)}</div>
          <div class="info"><div class="name">${secret?'？？？':a.name}</div>
          <div class="desc">${secret?a.hint:a.desc}</div>
          <div class="bene"><span>${reward(a)}</span>
          ${meter?`<small>${Math.min(value,a.target)} / ${a.target}</small>`:''}</div></div>
          <div class="state" aria-label="${won?'已达成':'未达成'}">${icon(won?8:9)}</div></article>`;
      }
      screen.innerHTML=`<div class="scene"><div class="painting ${paintings[group]}"></div></div>
        <header><button data-back aria-label="返回游戏">${icon(6)}</button><strong>荣耀成就</strong>
        <nav>${titles.map((t,i)=>`<button data-tab="${i}" class="${group===i?'on':''}" aria-pressed="${group===i}">${icon(i)}${t.slice(0,2)}</button>`).join('')}</nav></header>
        <aside><div class="orn">${icon(group)}</div><h1>${titles[group]}</h1>
          <div class="cat">本章达成　${groups[group].filter(done).length} / ${groups[group].length}</div>
          <div class="total"><div>总完成度 <b>${count} <span>/ ${all.length}</span></b></div>
          <div class="track"><i style="width:${count*100/all.length}%"></i></div>
          <div class="earned">累计获得<span><i class="orb"></i>${Math.floor(points/10)} 宝珠</span><span><i class="shard"></i>${points%10} 碎片</span></div></div></aside>
        <main><div class="bar">${['全部','未达成','已达成'].map((t,i)=>`<button data-filter="${i}" aria-pressed="${filter===i}" class="${filter===i?'on':''}">${t}</button>`).join('')}
        ${pages>1?`<div class="pager"><button aria-label="上一页" data-step="-1" ${!page?'disabled':''}>${icon(6)}</button>${page+1} / ${pages}<button aria-label="下一页" data-step="1" ${page===pages-1?'disabled':''}>${icon(7)}</button></div>`:''}</div>
        <div class="tiles size-${visible.length}">${visible.map(tile).join('')||`<div class="empty">${icon(group)}${filter===1?'本章成就已全部达成':'本章暂无已达成的成就'}</div>`}</div>
        <footer>达成后自动发放奖励<span>每 10 碎片合成 1 宝珠</span></footer></main>`;
      platform();
    }
    function showGrants(){
      enter();
      view='receipt';
      const total=grants.reduce((s,a)=>s+a.shards,0);
      const rewards=[Math.floor(total/10)&&reward({orbs:Math.floor(total/10)}),total%10&&reward({shards:total%10})].filter(Boolean);
      screen.innerHTML=`<div class="receipt"><div class="orn">${icon(4)}</div><h1>往日荣光</h1>
        <p>根据过往战绩，已补发 ${grants.length} 项成就奖励</p>
        <div class="payout">${rewards.map(t=>'<span>'+t+'</span>').join('')}</div>
        <div class="granted">${grants.map(a=>`<div>${badge(a,true)}${a.name}</div>`).join('')}</div>
        <div class="actions"><button data-back>返回游戏</button><button data-gallery>查看成就</button></div></div>`;
    }
    function open(){
      group=page=filter=0;
      gallery();
    }
    app.openAchievementsModal=open;
    root.addEventListener('click',e=>{
      const btn=e.target.closest('button');
      if (!btn || btn.disabled) return;
      const d=btn.dataset;
      if ('native' in d) {
        if(!MT.AchievementSync.open())btn.textContent='暂时无法打开';
        return;
      }
      if ('sync' in d) {
        screen.insertAdjacentHTML('beforeend',`<div class="consent"><div role="dialog" aria-modal="true"><strong>同步至 TapTap</strong>
          <p>请确认本机成就属于当前 TapTap 账号。奖励已在游戏内发放。${MT.HonorSync.hasOwner()?'本次确认后，新成就将自动同步。':'本次仅同步已达成的成就。关联排行榜后，可在这里开启自动同步。'}</p>
          <button data-cancel>暂不同步</button><button data-confirm>确认同步</button></div></div>`);
        return;
      }
      if ('cancel' in d || 'confirm' in d) {
        screen.querySelector('.consent')?.remove();
        if('confirm' in d)MT.AchievementSync.confirm();
        return;
      }
      if ('back' in d) return close();
      if ('gallery' in d) return open();
      if ('tab' in d){group=+d.tab;page=filter=0;}
      if ('filter' in d){filter=+d.filter;page=0;}
      if ('step' in d) page+=Number(d.step);
      gallery();
    });
    window.addEventListener('keydown',e=>{
      if(host.hidden)return;
      e.stopImmediatePropagation();
      if(e.key==='Escape')close();
      if(e.key==='Tab'){
        const buttons=[...root.querySelectorAll('button:not(:disabled)')];
        const i=buttons.indexOf(root.activeElement);
        e.preventDefault();
        buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length]?.focus();
      }
    },true);

    // Notify only after local commit. Wait for the initial cloud decision and
    // avoid replacing an active run or opening a reward sheet over a battle.
    let ready=false, checking=false, settled=false;
    function check(){
      const b=app.tap;
      if (!ready || checking || settled || app.run || b?.localWriteFailed || document.getElementById('save-manager') ||
          b?.cloudFrozen || (b?.caps.canCloud && (!b.cloudBase || b.initialRead))) return;
      checking=true;
      try {
        grants=app.meta.grantLegacyAchievements();
        settled=!b?.localWriteFailed;
        if (grants.length) {
          app.renderDaily();
          showGrants();
        }
      } catch(err){console.warn('成就补发待重试',err);}
      finally {checking=false;}
    }
    app.checkAchievementGrants=()=>{ready=true;check();};
    if (app.tap) {
      const onSync=app.tap.onSyncStatusChange;
      app.tap.onSyncStatusChange=function(...args){
        onSync?.apply(this,args);
        if (ready&&!settled&&!checking) Promise.resolve().then(check);
      };
    }
  });
})();
