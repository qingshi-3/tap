// The two previews are read-only. Only the second, explicit confirmation can
// authorize a change. Never keep a preview across attempts, including errors.
(() => {
  'use strict';
  const MT=window.MT=window.MT||{};
  const $=id=>document.getElementById(id);
  const messages={
    busy:'存档正在同步，请稍后刷新。', unavailable:'当前平台暂未提供云存档。',
    timeout:'云端响应超时，请刷新核对最新进度。', cloud_error:'读取云档失败，请检查网络后刷新。',
    slot_count:'发现多个云端存档，已暂停操作，请联系游戏客服。',
    slot_changed:'云档来源发生变化，请核对登录账号后重新进入游戏。',
    slot_missing:'暂时找不到原云档，请核对账号和网络后刷新。',
    remote_changed:'云端进度已变化，请刷新后重新比较。', local_changed:'本机存档已变化，请重新进入游戏再核对。',
    invalid_cloud:'云档校验失败，请保留本机数据，稍后刷新。', unsupported_remote:'云档来自其他版本，请更新游戏再试。',
    invalid_local:'本机存档处于保护状态，请保留数据并重新进入游戏。',
    owner_changed:'登录账号已变化，请核对账号后重新进入游戏。',
    pending_ad:'还有广告奖励待保存，请回到原页面重试领取。',
    pending_reward:'还有奖励待保存，请先在签到或远征宝箱中重试。',
    rate_limited:'云端操作过于频繁，请稍后刷新。',
    upload_pending:'上次上传仍在确认中，请两分钟后刷新核对。',
    upload_failed:'尚未确认上传结果，请刷新后核对两份存档。',
    storage_error:'本机存储不可用，请检查空间和权限后再试。',
    backup_failed:'原存档备份失败，操作已停止。请释放设备空间后重试。'
  };
  function time(ms) {
    const t=new Date(ms);
    if (!(ms>0) || !Number.isFinite(+t)) return '未记录时间';
    const two=v=>String(v).padStart(2,'0');
    return t.getFullYear()+'-'+two(t.getMonth()+1)+'-'+two(t.getDate())+'  '+[t.getHours(),t.getMinutes(),t.getSeconds()].map(two).join(':');
  }
  function progress(d) {
    const r=d?.activeRun;
    if (!r) return '暂无续局';
    const name=MT.V14_META.ALL_HEROES_META.find(h=>h.id===r.hero?.id)?.name || '主将';
    const where=r.kings?'十王 · '+(r.kings.index+1)+'/10':r.explore?'探索 · 第 '+r.wave+' 章':r.endless?'无尽 '+r.endless.floor+' 层':'第 '+r.wave+' 章';
    return name+' · '+where+(r.pendingDefeat?' · 待复活':r.phase==='shop'?' · 商店':'');
  }
  const icon=cloud=>'<svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">'+
    (cloud?'<path d="M6 19a5 5 0 0 1-1-9.9A7 7 0 0 1 18.6 10a4.5 4.5 0 0 1-.1 9Z"/>':'<path d="M4 3h13l4 4v14H3V3Z M8 3v6h8V3 M7 21v-8h10v8"/>')+'</svg>';
  function bind(app) {
    const b=app.tap, m=app.meta;
    if(!b?.caps?.canCloud || !b.inspectCloud) return;
    const entry=document.createElement('button');
    entry.id='btn-title-save';
    entry.className='title-util-btn';
    entry.type='button';
    entry.setAttribute('aria-haspopup','dialog');
    $('btn-title-settings').before(entry);
    entry.onclick=()=>app.openSaveManager();
    const badge=$('meta-sync-badge');
    if (badge) {
      badge.setAttribute('role','button'); badge.tabIndex=0; badge.title='存档管理';
      badge.onclick=entry.onclick;
      badge.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){e.preventDefault();entry.click();} };
    }
    function status() {
      const text=(b.cloudFrozen||b.cloudUncertain)?'存档待处理':'存档管理';
      if(entry.textContent!==text)entry.textContent=text;
      entry.classList.toggle('requires-choice',!!(b.cloudFrozen||b.cloudUncertain));
    }
    status();
    function open() {
      if ($('save-manager')) return;
      if (!app.canChooseSave()) return app.toast('请在返回首页后管理存档');
      const origin=document.activeElement;
      const box=document.createElement('div');
      box.id='save-manager'; box.tabIndex=-1;
      box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
      box.setAttribute('aria-labelledby','save-heading');
      box.innerHTML=`<section>
        <header><h2 id="save-heading">存档管理</h2><span id="save-state"></span>
          <button id="save-refresh">刷新存档</button><button id="save-close" aria-label="关闭存档管理">×</button></header>
        <div class="save-pair">${['local','cloud'].map((side,i)=>`<article id="save-${side}">
          <h3>${icon(i)}${i?'云端存档':'本机存档'}</h3>
          <div class="save-date"></div><time></time>
          <dl>${['当前进度','无尽最高','已解锁主将','宝珠和碎片'].map(label=>'<div><dt>'+label+'</dt><dd></dd></div>').join('')}</dl>
          <button id="choose-${side}">保留${i?'云端':'本机'}存档</button>
        </article>`).join('')}</div>
        <p id="save-note" role="status"></p>
        <footer><button id="save-cancel">稍后处理</button><button id="save-confirm" hidden></button></footer>
      </section>`;
      app.stage.append(box);
      const note=$('save-note'), state=$('save-state'), back=$('save-cancel'), confirm=$('save-confirm');
      const refresh=$('save-refresh'), close=$('save-close');
      const left=$('choose-local'), right=$('choose-cloud');
      let generation=0, writing=false, local, snapshot, side='', repairOffer;
      function dismiss() {
        if(writing)return;
        generation++;
        window.removeEventListener('keydown',keys,true);
        box.remove();
        if(origin?.isConnected && origin.getClientRects().length)origin.focus({preventScroll:true});
        else entry.focus({preventScroll:true});
        app.checkAchievementGrants?.();
      }
      function keys(e) {
        if(e.key==='Escape'){e.preventDefault();back.click();}
        if(e.key==='Tab'){
          e.preventDefault();
          const list=[...box.querySelectorAll('button:not(:disabled):not([hidden])')];
          const i=list.indexOf(document.activeElement);
          list[(i+(e.shiftKey?-1:1)+list.length)%list.length]?.focus();
        }
        if(!box.contains(e.target)||e.key==='Escape'||e.key==='Tab')e.stopImmediatePropagation();
      }
      window.addEventListener('keydown',keys,true);
      box.onkeydown=e=>e.stopPropagation();
      function card(key,d,ts,label,empty) {
        const el=$('save-'+key);
        el.querySelector('.save-date').textContent=label;
        el.querySelector('time').textContent=d?time(ts):empty;
        const rows=d?[progress(d), (d.endlessBest||0)+' 层', (d.unlockedHeroes?.length||0)+' 位',
          (d.orbs||0)+' 宝珠 · '+(d.shards||0)+' 碎片']:[];
        el.querySelectorAll('dd').forEach((dd,i)=>dd.textContent=rows[i]||'—');
      }
      function pendingGrant(){
        for (const item of app._rewardRetries?.values() || []) {
          if(item.data===m.data && item.run===app.run && item.token===app._battleToken &&
              item.day===m.data.dailyDate && item.valid()) return true;
        }
        return false;
      }
      function localCard(){
        local=m.getLocalSaveSnapshot();
        const empty = local.reason==='missing_local' || (local.fresh && local.reason==='pending_reward');
        card('local',local.meta,local.savedAt,'最后保存 · 设备时间',empty?'暂无本机存档':'暂时无法读取');
      }
      function render(error='') {
        if(pendingGrant())error='pending_ad';
        side='';
        box.dataset.choice='';
        back.textContent='关闭';confirm.hidden=true;
        refresh.disabled=false;
        left.hidden=right.hidden=true;
        const remote=snapshot?.remote;
        const same=remote && b.sameSave(local,remote);
        if(!error && local.reason==='pending_reward' && m.canRepairFreeCheckin?.()){
          repairOffer=m._retry.daily;
          side='repair';
          state.textContent='签到待保存';
          note.textContent='今日免费签到的 '+repairOffer.base+' 碎片尚未到账。可回签到页重试，或修复存档后重新签到。';
          confirm.textContent='修复并重置签到';confirm.hidden=false;
        }else if(error || (!local.ok && local.reason!=='missing_local')){
          state.textContent='暂停处理';
          note.textContent=messages[error||local.reason]||'存档状态待核对，请稍后刷新。';
        }else if(same){
          state.textContent='进度一致';
          note.textContent='两份进度一致，可以重新核对并补传成绩。';
          side='same';confirm.textContent='核对并补传';confirm.hidden=false;
        }else if(!remote && !local.meta){
          state.textContent='暂无进度';note.textContent='有游戏进度后，可在这里查看存档。';
        }else{
          state.textContent=remote && local.meta?'进度不同':'仅有一份存档';
          left.hidden=!local.meta;right.hidden=!remote;
          left.textContent=remote?'保留本机存档':'上传到云端';
          right.textContent=local.meta?'保留云端存档':'恢复到本机';
          note.textContent=remote&&local.meta?'请核对时间和进度。选定前会再次确认，关闭可暂不处理。':'请核对进度后再操作。';
          back.textContent='稍后处理';
        }
      }
      async function load() {
        const current=++generation;
        snapshot=null;side='';repairOffer=null;
        left.hidden=right.hidden=confirm.hidden=true;refresh.disabled=true;
        box.dataset.choice='';
        back.textContent='关闭';state.textContent='正在读取';
        note.textContent='正在核对两份存档…';
        localCard();card('cloud',null,0,'最后更新 · 设备时间','读取中…');
        try{
          // Only wait for an already running startup read while this dialog is open.
          for(let i=0;i<30 && b.syncInFlight && current===generation;i++)await new Promise(r=>setTimeout(r,150));
          if(current!==generation)return;
          const result=await b.inspectCloud();
          if(current!==generation)return;
          snapshot=result;
          localCard();
          card('cloud',result.remote?.meta,result.updatedAt||result.remote?.savedAt,
            result.updatedAt?'云端最后更新 · 设备时间':'存档内保存时间 · 平台更新时间未知','尚无云档');
          render();
        }catch(e){
          if(current!==generation)return;
          card('cloud',null,0,'云端最后更新','读取未完成');render(e.message||'cloud_error');
        }
      }
      function choose(key){
        if(writing||!snapshot||side)return;
        side=key;box.dataset.choice=key;
        const here=side==='local', both=local.meta&&snapshot.remote;
        state.textContent='请再次确认';
        left.hidden=right.hidden=true;
        const name=here?'本机':'云端';
        note.textContent=both?'将用'+name+'进度替换'+(here?'云端':'本机')+'进度。两份原档会先备份到本机，奖励和续局不会合并。':
          here?'确认将本机进度上传到云端？':'确认将这份云档恢复到本机？';
        back.textContent='返回比较';confirm.hidden=false;
        confirm.textContent=both?'确认保留'+name:here?'确认上传':'确认恢复';
        back.focus({preventScroll:true});
      }
      confirm.onclick=async()=>{
        if(writing||!snapshot||!side||!app.canChooseSave())return;
        if(pendingGrant())return render('pending_ad');
        if(side==='repair'){
          side='reset';
          state.textContent='重置今日签到？';
          note.textContent='放弃这次未到账的 '+repairOffer.base+' 碎片，重新领取今日免费签到。已有宝珠、游戏进度和云档都会保留。';
          back.textContent='取消';confirm.textContent='确认重置';back.focus({preventScroll:true});
          return;
        }
        writing=true;const chosen=side;
        for(const el of [back,confirm,refresh,close])el.disabled=true;
        state.textContent='处理中'; note.textContent='正在复核存档，请保持游戏开启。';
        if(chosen==='reset'){
          const before=local, original=snapshot;
          let result;
          try {
            const latest=await b.inspectCloud();
            const changed=latest.uuid!==original.uuid || JSON.stringify(latest.remote)!==JSON.stringify(original.remote);
            if(changed) result={reason:'remote_changed'};
            else if(!app.canChooseSave() || pendingGrant() || m._retry?.daily!==repairOffer)
              result={reason:'local_changed'};
            else result=m.repairFreeCheckin(before,latest);
          } catch(e){ result={reason:e.message || 'cloud_error'}; }
          writing=false;
          for(const el of [back,confirm,refresh,close])el.disabled=false;
          snapshot=null;side='';repairOffer=null;confirm.hidden=true;back.textContent='关闭';
          if(!result.ok){
            state.textContent='修复未完成';
            note.textContent=({quota:'本机存储额度不足，签到仍保留。请截图反馈（S01）。',
              storage_error:'本机写入仍未成功，签到仍保留。请截图反馈（S02）。',
              invalid_local:'本机存档校验异常，已保留原档。请截图反馈（S03）。'})[result.reason] ||
              messages[result.reason] || messages.cloud_error;
            refresh.focus({preventScroll:true});
            return;
          }
          localCard();status();app.updateTitleSavedSlot();
          state.textContent='今日签到已重置';
          note.textContent=original.remote?'请先刷新存档，核对本机和云端进度后再签到。':
            (result.reason==='alternate'?'已启用备用存储。':'本机写入已恢复。')+'关闭后可重新领取今日免费签到。';
          back.focus({preventScroll:true});
          return;
        }
        MT.health?.('save','choice','start',chosen);
        let failure;
        try{await b.resolveCloud(snapshot,chosen,local);}
        catch(e){failure=e.message||'cloud_error';}
        writing=false;
        for(const el of [back,confirm,refresh,close])el.disabled=false;
        if(failure){snapshot=null;render(failure);return;}
        if(chosen==='cloud'){
          app.run=null;app.battle=null;app.shop=null;app.activePackState=null;
          app._battleToken=(app._battleToken||0)+1;
          app.previewHeroId=m.data.selectedHeroId;
          app._rewardRetries?.clear();
        }
        side='';snapshot=null;
        left.hidden=right.hidden=confirm.hidden=true;
        box.dataset.choice='';
        box.classList.add('resolved');
        state.textContent='已处理';back.textContent='完成';
        note.textContent=(chosen==='same'?'两份进度已核对':chosen==='local'?'已保留本机进度并上传':'本机已采用云端进度')+'，已请求补传可用成绩。';
        refresh.hidden=true;back.focus({preventScroll:true});
        status();
        MT.HonorSync?.saveResolved?.();
        MT.AchievementSync?.schedule?.();
        app.updateTitleSavedSlot();
        if(chosen==='cloud'&&!$('deck-select-modal').classList.contains('hidden'))app.showTitleScreen();
      };
      close.onclick=dismiss;
      back.onclick=()=>side && !['same','repair'].includes(side)?render():dismiss();
      refresh.onclick=load;
      left.onclick=()=>choose('local');right.onclick=()=>choose('cloud');
      box.focus({preventScroll:true});load();
    }
    return {status,open};
  }
  MT.SaveManager={bind};
})();
