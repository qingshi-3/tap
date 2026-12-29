// IDs are TapTap leaderboard open IDs. All boards MUST use best (speed ascending
// in ms, others descending). A cumulative score is an absolute total, never a delta.
(() => {
  'use strict';
  const MT = window.MT = window.MT || {};
  const ids = Object.freeze({ ...MT.HONOR_BOARD_IDS });
  const confirmed = new Map();
  let pending = [], timer, running = false, retry = 0;
  function health(stage,result,reason,fields) {
    try { MT.health?.('honor',stage,result,reason,fields); } catch (_) {}
  }
  let blockedAt=null, origin='settlement', resumeAfterFlush=false, choiceGeneration=0;
  function request(method, params) {
    return new Promise((resolve, reject) => {
      const stage=method==='submitScores'?'submit':method==='loadLeaderboardScores'?'list':'identity';
      const board=Object.keys(ids).find(k=>ids[k]===params.leaderboardId);
      let finished=false;
      function fail(err,reason) {
        if (finished) return;
        finished=true;
        clearTimeout(guard);
        const code=Number(err?.code ?? err?.errCode ?? err);
        for (const item of params.scores || [{}]) {
          health(stage,'failed',reason,{board:board || Object.keys(ids).find(k=>ids[k]===item.leaderboardId),
            code:Number.isSafeInteger(code) && Math.abs(code)<10000000 ? code : undefined});
        }
        reject(err);
      }
      const guard = setTimeout(() => fail(new Error('排行榜请求超时'),'timeout'), 12000);
      const finish = v => { finished=true; clearTimeout(guard); resolve(v); };
      try {
        const api = window.tap.getLeaderboardManager();
        api[method]({...params, callback:{onSuccess:finish, onFailure:err=>fail(err,'api')}});
      } catch (err) { fail(err,'exception'); }
    });
  }
  const storageKey = 'mt_honor_owner_v1';
  const available = () => typeof window.tap?.getLeaderboardManager === 'function';
  const primary='mt_v14_2_meta_v1';
  let source, epoch=0, candidate='', anonymousEpoch;
  const singles=new Set(), settled=new Set();
  function blocked() {
    const b=MT.V14_TAP?.bridge, m=MT.V14_META?.manager;
    if (m?.saveWarning || m?._unsupportedRun || m?._unsupportedSave) return '存档保护中';
    if (b?.localWriteFailed) return '本机保存失败';
    if (b?.choiceBusy) return '正在核对存档…';
    if (b?.cloudFrozen) return '云档冲突，已暂停';
    if (b?.initialRead || (b?.caps?.canCloud && !b.cloudBase))
      return b.syncStatus==='待重试' ? '云档读取失败，自动重连中' : '正在读取云档…';
    if (m && m._lastGood && (window.MT.SaveStorage || window.localStorage).getItem(primary)!==m._lastGood) return '存档已变更，请重进';
    return '';
  }
  function safe() {
    const m=MT.V14_META?.manager;
    return !blocked() && !window.document?.hidden &&
      (!m || (!!source && source===m._lastGood && !m._settling));
  }
  function owner() {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === null) return null;
    const link = JSON.parse(raw);
    if (!link?.openid || typeof link.openid !== 'string' || !Object.values(ids).includes(link.id))
      throw Error('Invalid leaderboard owner');
    return link;
  }
  const query = (leaderboardId,periodToken='') => ({leaderboardId,collection:'public',periodToken});
  const selfScore = res => res?.currentUserScore || res?.leaderboard?.score;
  let message='', linkedId;
  function state() {
    if (!available()) return '';
    try {
      const reason=blocked();
      if (reason) return reason;
      owner();
      return running ? '正在同步…' : message;
    } catch { return '本机同步暂停'; }
  }
  function schedule(data,fromResume=false,committedRaw) {
    if (fromResume) origin='backfill';
    const manager=MT.V14_META?.manager;
    source=manager?._lastGood;
    // An async install may have replaced the save after the caller queued
    // this work. Never associate stale scores with a newer primary revision.
    if (manager && data && (!source || committedRaw!==source)) {
      try { data=source ? JSON.parse(source) : null; }
      catch { data=null; }
    }
    if (!available() || !data || !MT.HonorRecords ||
        (data.honorRecords!=null && !MT.HonorRecords.readable(data.honorRecords))) {
      source=null;
      pending=[];
      return;
    }
    const now = Date.now();
    pending = Object.entries(MT.HonorRecords.backfill(data, now))
      .filter(([key,score]) => key!=='endless.week' && ids[key] && Number.isSafeInteger(score) && score > 0)
      .map(([key,score]) => ({key, score, leaderboardId:ids[key], cycle:MT.HonorRecords.period(key,now)}))
      .sort((a,b)=>Number(b.cycle==='all')-Number(a.cycle==='all'));
    try {
      owner();
      if (!running && !pending.some(due)) message='';
      if (!running && !timer && pending.some(due)) timer=setTimeout(flush,450);
    } catch { /* The game save remains independent of leaderboard storage. */ }
  }
  function due(r) {
    const best=confirmed.get(r.key);
    return MT.HonorRecords.period(r.key) === r.cycle &&
      !(best?.cycle===r.cycle && accepted(r,best.score));
  }
  function accepted(r,value) {
    if (typeof value==='string' && /^[0-9]+$/.test(value)) value=Number(value);
    return Number.isSafeInteger(value) && value>0 && (r.key==='speed.all'?value<=r.score:value>=r.score);
  }
  const active=r=>due(r) && pending.some(p=>p.key===r.key && p.cycle===r.cycle && p.score===r.score);
  const idOf=score=>typeof score?.user?.openid==='string' ? score.user.openid : '';
  function unverifiable(score) {
    const n=score?.score;
    if (n==null || n===0 || n==='0') return false;
    if (!idOf(score) || (typeof n!=='number' && !(typeof n==='string' && /^[0-9]+$/.test(n)))) return true;
    return !Number.isSafeInteger(Number(n)) || Number(n)<0;
  }
  function checkAccount(id) {
    const prior=JSON.parse(window.localStorage.getItem('mt_achievement_sync_v1') || 'null');
    if (prior && (!prior.owner || prior.owner!==id)) throw Error('account');
  }
  function confirm(r,score=r.score) {
    confirmed.set(r.key,{cycle:r.cycle,score:Number(score),choiceGeneration});
    singles.delete(r.key);
    settled.add(r.key);
    health('score','ok',origin,{board:r.key});
  }
  // Only use the platform's current-player field. Public rows may belong to someone else.
  async function lookup(id,token='') {
    let res;
    try {
      res=await request('loadCurrentPlayerLeaderboardScore',query(id,token));
    } catch (err) {
      if (token && Number(err?.code ?? err)===500000) return lookup(id);
      res=await request('loadLeaderboardScores',{...query(id,token),maxSize:1});
      if (!idOf(selfScore(res))) throw err;
    }
    let score=selfScore(res);
    if (!idOf(score) && (score || candidate || owner() || window.localStorage.getItem('mt_achievement_sync_v1'))) {
      const page=await request('loadLeaderboardScores',{...query(id,token),maxSize:1});
      if (idOf(selfScore(page))) score=selfScore(page);
    }
    return score;
  }
  const submit = batch => request('submitScores',{
    scores:batch.map(({leaderboardId,score})=>({leaderboardId,score}))
  });
  // An unranked player may receive their first game-scoped ID in the receipt.
  async function bind(first,session,requireIdentity=false) {
    // A first request with no known player and no receipt cannot be reassigned
    // across a background/account transition.
    if (anonymousEpoch!=null && anonymousEpoch!==session) throw Error('unverified');
    const before=await lookup(first.leaderboardId);
    let id=idOf(before), token='';
    let best=before?.score;
    if (unverifiable(before)) throw Error('identity pending');
    if ((candidate || requireIdentity) && !id) throw Error('identity pending');
    if (candidate && candidate!==id) throw Error('account');
    checkAccount(id);
    const ready=()=>epoch===session && safe() && !owner() && active(first);
    if (!ready()) return false;
    // A previous version may have submitted the score but lost the receipt.
    if (!id || !accepted(first,before?.score)) {
      if (id) candidate=id;
      else anonymousEpoch=session;
      const res=await submit([first]);
      const ack=res?.results?.find?.(x=>x?.leaderboardId===first.leaderboardId);
      best=ack?.scoreResult?.rawScore;
      const received=typeof ack?.openid==='string' ? ack.openid : '';
      if (id && received && id!==received) throw Error('account');
      id=id || received;
      if (id) { candidate=id; anonymousEpoch=undefined; }
      if (!ready()) return false;
      if (!received || !accepted(first,ack?.scoreResult?.rawScore)) {
        health('receipt','failed',!ack?'missing':!received?'no_owner':'invalid_score',{board:first.key});
        const after=await lookup(first.leaderboardId);
        if (id && idOf(after) && id!==idOf(after)) throw Error('account');
        if (!idOf(after) || !accepted(first,after.score)) throw Error('receipt');
        id=idOf(after);
        best=after.score;
      }
      if (first.cycle!=='all') token=ack?.periodToken || '';
    }
    if (!ready()) return false;
    checkAccount(id);
    window.localStorage.setItem(storageKey,JSON.stringify({openid:id,id:first.leaderboardId,periodToken:token}));
    if (owner()?.openid!==id) throw Error('account');
    try { MT.V14_META?.manager?.onFirstOwnerBound?.(); }
    catch { health('identity','failed','local_link'); }
    health('identity','ok','bound',{board:first.key});
    linkedId=id;
    candidate='';
    anonymousEpoch=undefined;
    confirm(first,best);
    return true;
  }
  async function verifiedOwner() {
    const link=owner();
    if (!link) return null;
    // An expired monthly link or a temporarily empty board can still be
    // verified against the same player's permanent best. Never use a public row.
    const alternate=link.id===ids['wins.all'] ? ids['endless.all'] : ids['wins.all'];
    let current;
    try { current=idOf(await lookup(link.id,link.periodToken)); }
    catch (err) { if (!alternate) throw err; }
    if (!current && alternate) current=idOf(await lookup(alternate));
    if (!current) throw Error('identity pending');
    return current===link.openid && owner()?.openid===link.openid ? link.openid : false;
  }
  async function flush() {
    clearTimeout(timer);
    timer=null;
    if (running || !available()) return;
    running=true;
    settled.clear();
    const attempted=new Set(), session=epoch;
    const started=Date.now(), total=pending.filter(due).length, attempt=retry+1;
    let retryable=true, began=false;
    try {
      message='';
      if (!total) return;
      if (!safe()) {
        const b=MT.V14_TAP?.bridge;
        const reason=b?.localWriteFailed?'local_write':b?.choiceBusy?'save_choice':b?.cloudFrozen?'cloud_frozen':
          b?.initialRead || (b?.caps?.canCloud && !b.cloudBase)?'cloud_read':window.document?.hidden?'background':'save_state';
        if (blockedAt===null) blockedAt=started;
        health('gate','blocked',reason,{total,attempt,blocked_ms:started-blockedAt});
        return;
      }
      if (blockedAt!==null) {
        health('gate','recovered','ready',{blocked_ms:started-blockedAt});
        blockedAt=null;
      }
      began=true;
      health('sync','start',origin,{total,attempt});
      let link=owner();
      if (!link && !linkedId) {
        const eligible=pending.filter(due);
        // Retry a missing response on the same board first. If that board remains
        // unavailable, another board may bootstrap only with a verified player ID.
        const index=retry<2 ? 0 : (retry-1)%eligible.length;
        if (!await bind(eligible[index],session,index!==0)) return;
        link=owner();
      }
      if (!link || (linkedId && link.openid!==linkedId)) throw Error('account');
      linkedId=link.openid;
      const ready=()=>session===epoch && safe() && owner()?.openid===link.openid;
      while (pending.some(r=>due(r) && !attempted.has(r.key))) {
        if (!ready()) break;
        checkAccount(link.openid);
        if (await verifiedOwner()!==link.openid) throw Error('account');
        if (!ready()) break;
        checkAccount(link.openid);
        const rest=pending.filter(r=>due(r) && !attempted.has(r.key));
        if (!rest.length) break;
        const single=singles.has(rest[0].key);
        let batch=single ? [rest[0]] : rest.filter(r=>!singles.has(r.key)).slice(0,5);
        batch.forEach(r=>attempted.add(r.key));
        // Cloud players can restart immediately after choosing an older save.
        // Read each unconfirmed board's current-player best once per cycle.
        // A missing score on a successful lookup is normal for a first entry.
        if (choiceGeneration || MT.V14_TAP?.bridge?.caps?.canCloud) {
          const candidates=[];
          for (const r of batch) {
            if (!ready()) return;
            if (!active(r)) continue;
            const known=confirmed.get(r.key);
            if (known?.cycle!==r.cycle || known.choiceGeneration!==choiceGeneration) {
              let best;
              try { best=await lookup(r.leaderboardId); }
              catch { continue; }
              if (!ready()) return;
              if (!active(r)) continue;
              if (idOf(best) && idOf(best)!==link.openid) throw Error('account');
              if (unverifiable(best)) continue;
              if (accepted(r,best?.score)) { confirm(r,best.score); continue; }
            }
            candidates.push(r);
          }
          checkAccount(link.openid);
          batch=candidates.filter(active);
          if (!batch.length) continue;
        }
        let result;
        try { result=await submit(batch); }
        catch (err) {
          const code=Number(err?.code ?? err);
          message=Number.isSafeInteger(code) && code>0 ? '上报失败 '+code+' · 重试' : '上报失败 · 重试';
        }
        if (!ready()) break;
        for (const r of batch) {
          if (!active(r)) continue;
          const ack=result?.results?.find?.(x=>x?.leaderboardId===r.leaderboardId);
          let best=ack?.scoreResult?.rawScore;
          if (ack?.openid && ack.openid!==link.openid) throw Error('account');
          if (!ack?.openid || !accepted(r,ack.scoreResult?.rawScore)) {
            // Isolate failed items on retry. A missing receipt can be recovered by reading the best.
            if (result) health('receipt','failed',!ack?'missing':!ack.openid?'no_owner':'invalid_score',{board:r.key});
            singles.add(r.key);
            if (!single || !result) continue;
            let saved;
            try { saved=await lookup(r.leaderboardId); } catch { continue; }
            if (idOf(saved) && idOf(saved)!==link.openid) throw Error('account');
            if (!ready() || !active(r) || !idOf(saved) || !accepted(r,saved.score)) continue;
            best=saved.score;
          }
          confirm(r,best);
          if (link.id===ids['boss.month'] &&
              (r.cycle==='all' || (r.leaderboardId===link.id && ack?.periodToken))) {
            link.id=r.leaderboardId;
            link.periodToken=r.cycle==='all'?'':ack.periodToken;
            window.localStorage.setItem(storageKey,JSON.stringify(link));
          }
        }
      }
    } catch (err) {
      if (['account','identity pending','unverified'].includes(err?.message))
        health('identity','blocked',err.message==='account'?'mismatch':'missing',{attempt});
      if (err?.message==='account') {
        retryable=false;
        message='请切回原账号后重试';
      } else if (err?.message==='unverified') {
        retryable=false;
        message='请用原账号重进游戏';
      } else if (err?.message==='identity pending') message='等待账号核验 · 重试';
      else if (err?.message==='receipt') message='核对成绩中 · 重试';
      else message='同步中断 · 重试';
    } finally {
      running=false;
      // Discard the stale batch, including its retry policy. A resolution
      // may have arrived while an old identity query or upload was in flight.
      if (resumeAfterFlush) {
        resumeAfterFlush=false;
        resumeCommitted();
        MT.HonorSync.onSettled?.();
        return;
      }
      if (began) {
        const failed=pending.filter(due).length;
        health('sync',failed?'failed':attempt>1?'recovered':'done',origin,
          {attempt,total,done:settled.size,failed,elapsed_ms:Date.now()-started});
        if (!failed) origin='settlement';
      }
      if (retryable && pending.some(due)) {
        if (!message) message='待同步 · 点击重试';
        timer=setTimeout(flush,Math.min(120000,4000*2**Math.min(retry++,5)));
      } else {
        retry=0;
        if (retryable) message='';
      }
      MT.HonorSync.onSettled?.(new Set(settled));
    }
  }
  async function read(key) {
    if (!ids[key] || !window.tap?.getLeaderboardManager) return null;
    // The SDK may become available after DOMContentLoaded, with no further
    // save or foreground notification before the player opens the board.
    if (MT.V14_META?.manager?._lastGood!==source) resumeCommitted();
    const params={leaderboardId:ids[key],collection:'public',periodToken:''};
    const [page, self] = await Promise.all([
      request('loadLeaderboardScores',{...params,maxSize:100}),
      request('loadCurrentPlayerLeaderboardScore',params).catch(()=>null)
    ]);
    if (!Array.isArray(page?.scores)) throw new Error('排行榜数据异常');
    return {rows:page.scores, me:selfScore(self) || selfScore(page)};
  }
  function resumeCommitted() {
    const manager=MT.V14_META?.manager;
    if (!available() || !manager?._lastGood || MT.V14_TAP?.bridge?.localWriteFailed) return;
    try {
      if ((window.MT.SaveStorage || window.localStorage).getItem(primary)!==manager._lastGood) return;
      schedule(manager.data || {},true);
    } catch { /* Never repair or replace the player's save here. */ }
  }
  function saveResolved() {
    epoch++;
    choiceGeneration++;
    clearTimeout(timer);
    timer=null;
    source=null;
    pending=[];
    retry=0;
    message='';
    singles.clear();
    // Preserve the account binding and confirmed bests across the choice.
    if (running) resumeAfterFlush=true;
    else resumeCommitted();
    health('gate','recovered','save_resolved');
    MT.HonorSync.onSettled?.();
  }
  MT.HonorSync={schedule,read,state,retry:flush,saveResolved,verifiedOwner,hasOwner:()=>Boolean(owner())};
  window.addEventListener('DOMContentLoaded',()=>{
    const bridge=MT.V14_TAP?.bridge, resume=resumeCommitted;
    if (bridge) {
      let reason=blockedStatus();
      function blockedStatus(){try { return blocked(); } catch { return '本机同步暂停'; }}
      MT.HonorSync.storageChanged=()=>{
        Promise.resolve().then(()=>{
          const next=blockedStatus();
          if (reason===next) return;
          reason=next;
          if (!reason) {
            clearTimeout(timer);
            timer=null;
            retry=0;
            resume();
          }
          MT.HonorSync.onSettled?.();
        });
      };
    }
    resume();
    window.addEventListener('pageshow',resume);
    window.addEventListener('focus',resume);
    window.document?.addEventListener?.('visibilitychange',()=>{
      epoch++;
      if (!window.document.hidden) resume();
    });
    window.addEventListener('online',()=>{resume();if(pending.length) flush();});
  });
})();
