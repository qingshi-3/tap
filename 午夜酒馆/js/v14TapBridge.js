// v14.2 TapTap H5 Host Capability Bridge (Ads, Cloud Save, Leaderboard, Achievements)
// Strictly follows TapTap H5 SOP:
// - Per-capability feature detection on globalThis.tap (never bare `if (tap)`).
// - Zero hardcoded private tokens or fake IDs; public business IDs injected from live MCP query.
// - Rewarded ads grant ONLY on result?.isEnded === true with valid request context.
// - Cloud Save writes local first, then throttled serial sync (<= 1/min) to tap.env.USER_DATA_PATH.
(function () {
  window.MT = window.MT || {};

  function reportCloud(stage,result,reason,attempt,err,elapsed) {
    try {
      const code=Number(err?.errno ?? err?.errCode ?? err?.code ?? err);
      window.MT.health?.('save',stage,result,reason,{
        attempt,elapsed_ms:elapsed,code:Number.isSafeInteger(code) && Math.abs(code)<10000000 ? code : undefined
      });
    } catch (_) { /* Diagnostics must never change the save result. */ }
  }

  // Public business IDs populated ONLY from verified live MCP queries for appId 1109595
  const IS_LOCAL_DEV = typeof location !== 'undefined' && (
    location.hostname === 'localhost' ||
    location.hostname === '127.0.0.1' ||
    location.protocol === 'file:'
  );
  const PUBLIC_CONFIG = {
    developerId: '488823',
    appId: '1109595',
    rewardedAdUnitId: '1065044', // Verified active landscape space_id from check_ads_status
    leaderboardId: '',           // Populated when list_leaderboards / create_leaderboard returns public ID
    allowLocalPreviewMock: IS_LOCAL_DEV // Strictly local dev only; NEVER active on production hosts
  };

  const LOCAL_BOARD_KEY = 'mt_v14_local_leaderboard_v1';
  // A timed-out host operation can still write to disk. Never reuse a path.
  let fileSeq=0;
  function tempFile(dir,kind) {
    return dir+'/mt_v14_'+kind+'_'+Date.now().toString(36)+'_'+(++fileSeq)+'_'+Math.random().toString(36).slice(2)+'.json';
  }
  function discard(fs,filePath) {
    try { fs.unlink?.({filePath,success(){},fail(){}}); } catch (_) {}
  }
  function ownerStamp() {
    const api=window.MT.V14_META;
    return api?.choiceOwner ? api.choiceOwner() : localStorage.getItem('mt_honor_owner_v1') || '';
  }
  function ownsPrimary() {
    const m=window.MT.V14_META?.manager;
    return !m || !('_loadedPrimary' in m || m._lastGood) ||
      ((m._lastGood ?? m._loadedPrimary)===(window.MT.SaveStorage || localStorage).getItem('mt_v14_2_meta_v1') &&
       (!('_selection' in m) || m._selection===localStorage.getItem('mt_v14_2_meta_v1_selected')));
  }
  function validUpload(p) {
    return p?.schemaVersion===2 && Number.isSafeInteger(p.revision) && p.revision>0 &&
      p.revision===p.meta?.revision && Number.isFinite(p.savedAt) && p.savedAt===p.meta.savedAt &&
      (!window.MT.V14_META?.validMeta || window.MT.V14_META.validMeta(p.meta));
  }

  // A host update can commit after our callback timeout or process death.
  // Until the expected data is visible only re-read, never replay over it.
  const OUTSTANDING='mt_cloud_update_pending_v1';
  function beginUpdate(uuid,payload,parent) {
    if (!uuid) return null; // Creation has its own durable pending slot.
    if (localStorage.getItem(OUTSTANDING)!=null) throw Error('busy');
    const record=JSON.stringify({time:Date.now(),nonce:Math.random().toString(36).slice(2),
      target:cloudIdentity(uuid,payload),parent});
    localStorage.setItem(OUTSTANDING,record);
    if (localStorage.getItem(OUTSTANDING)!==record) throw Error('storage_error');
    return record;
  }
  function endUpdate(record) {
    if (record && localStorage.getItem(OUTSTANDING)===record)
      localStorage.removeItem(OUTSTANDING);
  }

  const CREATE_INTENT='mt_cloud_create_intent_v1';
  const SLOT_KEY='mt_cloud_slot_v1', SEEN_KEY='mt_cloud_seen_v1';

  function sameData(a,b) {
    if (a===b) return true;
    if (!a || !b || typeof a!=='object' || typeof b!=='object' || Array.isArray(a)!==Array.isArray(b)) return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length &&
      keys.every(k=>Object.prototype.hasOwnProperty.call(b,k) && sameData(a[k],b[k]));
  }

  function platformTime(slot) {
    const v=slot.modifiedTime ?? slot.updateTime ?? slot.updatedTime ?? slot.updatedAt ??
      slot.updated_at ?? slot.lastModifiedTime ?? slot.modifiedAt ?? slot.lastModified;
    const t=Number(v) || (typeof v==='string' ? Date.parse(v) : 0);
    return Number.isFinite(t) && t>0 ? (t<1e11 ? t*1000 : t) : 0;
  }

  // Compact provenance only, never a duplicate copy of the player's data.
  function cloudIdentity(uuid,cloud,owner=ownerStamp()) {
    // Include the content, not just the two clocks. A different device can
    // produce the same revision and timestamp while expending different items.
    const raw=JSON.stringify(cloud.meta);
    let a=0,b=1;
    for (let i=0;i<raw.length;i++) {
      a=Math.imul(a,31)+raw.charCodeAt(i)|0;
      b=Math.imul(b^raw.charCodeAt(i),16777619);
    }
    return JSON.stringify([uuid,cloud.revision,cloud.savedAt,cloud.selection || '',raw.length,a,b,owner]);
  }

  function matchesAncestor(stamp,uuid,cloud) {
    if (!stamp) return false;
    let saved;
    try { saved=JSON.parse(stamp); } catch (_) { return false; }
    if (!Array.isArray(saved) || saved.length!==8) return false;
    const prior=saved[7], now=ownerStamp();
    if (prior!==now && (prior!=='' || window.MT.V14_META?.manager?._loadedOwner!==now)) return false;
    return stamp===cloudIdentity(uuid,cloud,prior);
  }

  function uploadOptions(uuid,filePath,payload) {
    return {
      ...(uuid ? {archiveUUID:uuid} : {}),
      archiveFilePath:filePath,
      archiveMetaData:{name:'main_save',summary:'宝珠'+payload.meta.orbs+'·R'+payload.revision,
        playtime:Math.max(0,Math.round(payload.playtimeSec || 0))}
    };
  }

  function requestHost(obj,method,opts,upload=false) {
    return new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('timeout')),15000);
      const fail=e=>{
        clearTimeout(timeout);
        const rate=Number(e?.errno ?? e?.errCode)===400001;
        reject(Error(rate?'rate_limited':upload?'upload_failed':'cloud_error'));
      };
      try { obj[method]({...opts,success:r=>{clearTimeout(timeout);resolve(r);},fail}); }
      catch (_) { fail(); }
    });
  }

  function detectCapabilities() {
    const t = globalThis.tap;
    return {
      hasTapHost: Boolean(t && typeof t === 'object'),
      canRequest: Boolean(t && typeof t.request === 'function'),
      canReportScene: Boolean(t && typeof t.reportScene === 'function'),
      canAds: Boolean(t && typeof t.createRewardedVideoAd === 'function'),
      canBoards: Boolean(t && typeof t.getLeaderboardManager === 'function'),
      canCloud: Boolean(t && typeof t.getCloudSaveManager === 'function' && typeof t.getFileSystemManager === 'function'),
      canShare: Boolean(t && typeof t.showShareboard === 'function'),
      canDesktop: Boolean(t && typeof t.createHomeScreenWidget === 'function'),
      canAchievements: Boolean(t && typeof t.createAchievementManager === 'function')
    };
  }

  // === Base achievements (extended by achievementRecords.js) (with one-time Orb Shard rewards + optional Host sync) ===
  const ACHIEVEMENTS = [
    { id: 'ach_first_w1',    name: '初战告捷',   shards: 5,  desc: '首次击败第 1 章首领。' },
    { id: 'ach_clear_w4',    name: '半程破阵',   shards: 8,  desc: '单局击败第 4 章首领。' },
    { id: 'ach_clear_w8',    name: '八章制霸',   shards: 20, desc: '首次完整通关全部 8 章！' },
    { id: 'ach_hit_1k',      name: '千伤初现',   shards: 5,  desc: '单手直伤达到 1,000 以上。' },
    { id: 'ach_hit_5k',      name: '五千裂空',   shards: 10, desc: '单手直伤达到 5,000 以上。' },
    { id: 'ach_hit_20k',     name: '两万绝杀',   shards: 15, desc: '单手直伤达到 20,000 以上。' },
    { id: 'ach_shield_100',  name: '不动如山',   shards: 8,  desc: '单回合小队蓝盾累计达到 100 以上。' },
    { id: 'ach_poison_kill', name: '蚀骨绝命',   shards: 8,  desc: '通过回合末【剧毒】结算击杀任意首领。' },
    { id: 'ach_freeze_boss', name: '绝对零度',   shards: 8,  desc: '通过【极寒】使首领陷入冰冻或清空冰霜。' },
    { id: 'ach_sac_eat',     name: '吞噬进化',   shards: 8,  desc: '触发【献祭】吞噬队友继承永久战力。' },
    { id: 'ach_hero_3',      name: '广纳英才',   shards: 10, desc: '累计解锁 3 位开局主将。' },
    { id: 'ach_pack_unlock', name: '卡池拓展',   shards: 10, desc: '使用宝珠解锁任意 1 个拓展主题包。' }
  ];

  class TapBridge {
    constructor() {
      this.caps = detectCapabilities();
      this.config = { ...PUBLIC_CONFIG };
      this.adBusy = false;
      this.reviewRequested = false;
      this.adSeq = 0;
      this.rewardedVideoAd = null;
      this._activeAdCallbacks = null;
      this._adSlots = new WeakMap();
      this._lastAdCancel = null;

      // Cloud Save sync state
      this.syncStatus = this.caps.canCloud ? '待同步' : '已保存(本机)';
      this.cloudArchiveUUID = null;
      this.syncInFlight = false;
      this.pendingSyncPayload = null;
      this.lastUploadTs = 0;
      this.syncTimer = null;
      this.onSyncStatusChange = null;
      this.choiceBusy = false;
      this.cloudConflict = '';

      if (this.caps.canAds && this.config.rewardedAdUnitId) {
        this._initRewardedVideo();
      }
    }

    _initRewardedVideo(preload = true) {
      if (this.rewardedVideoAd || !this.caps.canAds || !this.config.rewardedAdUnitId) return;
      const host = globalThis.tap;
      const adUnitId = this.config.rewardedAdUnitId;
      let ad;
      try {
        // Prefer a separate native instance for each request. Older SDKs may
        // reject multiton or return the same object regardless of this option.
        try { ad = host.createRewardedVideoAd({ adUnitId, multiton: true }); } catch (_) {}
        if (!ad) ad = host.createRewardedVideoAd({ adUnitId });
        const slot = this._adSlots.get(ad) || {active:null};
        this._adSlots.set(ad, slot);
        if (!slot.close) {
          const close = result => { if (slot.close === close) slot.active?.onClose(result); };
          ad.onClose(close);
          slot.close = close;
        }
        if (!slot.error) {
          const error = err => { if (slot.error === error) slot.active?.onError(err); };
          ad.onError(error);
          slot.error = error;
        }
        this.rewardedVideoAd = ad;
        if (preload && typeof ad.load === 'function') {
          try { Promise.resolve(ad.load()).catch(() => {}); } catch (_) {}
        }
      } catch (_) {
        this.rewardedVideoAd = null;
      }
    }

    _releaseRewardedVideo(ad) {
      const slot = this._adSlots.get(ad);
      if (!slot) return;
      slot.active = null;
      if (this.rewardedVideoAd === ad) this.rewardedVideoAd = null;
      // Late callbacks captured by an old instance must never find a new
      // request. Legacy singletons without off* keep a single listener pair.
      if (typeof ad.offClose === 'function') {
        try { ad.offClose(slot.close); slot.close = null; } catch (_) {}
      }
      if (typeof ad.offError === 'function') {
        try { ad.offError(slot.error); slot.error = null; } catch (_) {}
      }
      if (typeof ad.destroy === 'function') {
        try {
          Promise.resolve(ad.destroy()).catch(() => {});
          this._adSlots.delete(ad);
        } catch (_) {}
      }
    }

    recoverAdView(trusted = false) {
      this._activeAdCallbacks?.recover?.(trusted);
    }

    suspendAdView() {
      this._activeAdCallbacks?.suspend?.();
    }

    setPublicIds(ids = {}) {
      if (ids.rewardedAdUnitId !== undefined) {
        this.config.rewardedAdUnitId = ids.rewardedAdUnitId;
        if (!this.rewardedVideoAd && this.caps.canAds && this.config.rewardedAdUnitId) {
          this._initRewardedVideo();
        }
      }
      if (ids.leaderboardId !== undefined) this.config.leaderboardId = ids.leaderboardId;
    }

    getStatusSummary() {
      return {
        caps: this.caps,
        adReady: Boolean(this.caps.canAds && this.config.rewardedAdUnitId),
        boardReady: Boolean(this.caps.canBoards && this.config.leaderboardId),
        cloudReady: Boolean(this.caps.canCloud),
        syncStatus: this.syncStatus
      };
    }

    // ─── 1. Rewarded Video Ad (per-request listeners + one-time retry) ───
    requestRewardedAd({ title, contextCheck, onGranted, onCancelled, onMockShow }) {
      if (this.adBusy) {
        if (onCancelled) onCancelled('广告请求进行中，请稍候');
        return;
      }
      const reqId = ++this.adSeq;
      let settled = false;
      let ownsCover = false;
      let disposeAd;
      const inBackground = () => {
        try { if (window.MT.perf?.lifecycleHidden?.()) return true; } catch (_) {}
        return !!window.document?.hidden;
      };
      const coverAd = (active) => {
        ownsCover = active;
        try { window.MT.perf?.coverVisuals?.('rewarded', active); }
        catch (_) { /* Visual listeners must not interrupt platform callbacks. */ }
      };
      const setAudioAdMute = (flag) => {
        try {
          if (window.MT && window.MT.audio && typeof window.MT.audio.setExternalMute === 'function') {
            window.MT.audio.setExternalMute(flag);
          }
        } catch (_) {}
      };
      const finishOnce = (granted, reason = '', cancelled = false) => {
        if (settled) return;
        settled = true;
        disposeAd?.();
        this.adBusy = false;
        this._activeAdCallbacks = null;
        if (ownsCover) coverAd(false);
        setAudioAdMute(false);
        if (granted) {
          let valid = true;
          if (typeof contextCheck === 'function') {
            try { valid = !!contextCheck(); } catch (_) { valid = false; }
          }
          if (!valid) {
            if (onCancelled) onCancelled('上下文已失效，未发放奖励');
            return;
          }
          if (onGranted) onGranted({ reqId, mode: this.caps.canAds && this.config.rewardedAdUnitId ? 'taptap' : 'local_mock' });
        } else {
          if (onCancelled) onCancelled(reason || '未看完广告，不发放奖励', cancelled);
        }
      };

      // Real TapTap Host Path
      if (this.caps.canAds && this.config.rewardedAdUnitId) {
        if (!this.rewardedVideoAd) this._initRewardedVideo(false);
        const ad = this.rewardedVideoAd;
        if (!ad) {
          finishOnce(false, '创建广告实例失败');
          return;
        }
        this.adBusy = true;
        let retrying = false;
        const slot = this._adSlots.get(ad);
        const previousCancel = this._lastAdCancel;
        this._lastAdCancel = null;
        let releaseTimer, finishTimer, hardTimer, cancelTimer;
        let pendingCancel = false, cancelBatch = false, suspended = false, shown = false;
        const later = (fn, ms) => typeof setTimeout === 'function' ? setTimeout(fn, ms) : null;
        const stop = timer => { if (timer != null) clearTimeout(timer); };
        const releaseView = () => {
          releaseTimer = null;
          if (!settled && ownsCover && !inBackground()) coverAd(false);
        };
        const cancelAd = () => {
          if (settled) return;
          this._lastAdCancel = Date.now();
          finishOnce(false, '中途关闭广告，未发放奖励', true);
        };
        const expire = () => {
          finishTimer = null;
          if (settled || inBackground()) return;
          if (pendingCancel) return cancelAd();
          finishOnce(false, '未收到广告完成确认，请重试');
        };
        const recover = trusted => {
          if (settled || inBackground()) return;
          if (pendingCancel && cancelTimer == null) {
            cancelTimer = later(() => {
              cancelTimer = null;
              if (!inBackground()) cancelAd();
            }, 800);
          }
          // Resume the view independently of reward confirmation. An active
          // player can use the game immediately. Keep listening for late close.
          if (trusted) {
            stop(releaseTimer);
            releaseView();
          } else if (ownsCover && releaseTimer == null) {
            releaseTimer = later(releaseView, 1200);
          }
          // Input while show/load is still pending isn't evidence of a return.
          // Never shorten an existing close grace period on subsequent taps.
          if ((suspended || shown) && finishTimer == null) {
            finishTimer = later(expire, 12000);
          }
        };
        // A frozen WebView can deliver overdue timers before the SDK close.
        // Start a fresh grace period for each return to the game.
        const suspend = () => {
          stop(releaseTimer);
          stop(finishTimer);
          stop(hardTimer);
          stop(cancelTimer);
          releaseTimer = finishTimer = hardTimer = cancelTimer = null;
          suspended = true;
        };
        disposeAd = () => {
          suspend();
          this._releaseRewardedVideo(ad);
        };
        setAudioAdMute(true);
        this._activeAdCallbacks = {
          recover,
          suspend,
          onError: (err) => {
            if (retrying || settled) return;
            finishOnce(false, `广告加载失败(${(err && (err.errCode || err.errMsg)) || 'err'})`);
          },
          onClose: (res) => {
            if (settled) return;
            if (res?.isEnded === true) {
              if (cancelBatch && inBackground()) return;
              return finishOnce(true);
            }
            // Some legacy bridges route a duplicate cancel through the latest
            // listener. Only defer it on an immediate retry while hidden.
            if (!ad.offClose && !ad.destroy && previousCancel != null &&
                Date.now() - previousCancel < 10000 && inBackground()) {
              pendingCancel = true;
              // Ignore a contradictory result in the same callback batch.
              // A later completion can precede the host's foreground event.
              cancelBatch = true;
              Promise.resolve().then(() => { cancelBatch = false; });
              return;
            }
            cancelAd();
          }
        };
        if (slot) slot.active = this._activeAdCallbacks;
        // Last resort for hosts that report neither lifecycle nor terminal
        // events. A timeout never grants a reward.
        hardTimer = later(expire, 180000);
        // Acquire before show (some hosts close synchronously), keep through retry.
        coverAd(true);
        try {
          Promise.resolve(ad.show()).then(() => { shown = true; }).catch(() => {
            if (settled || reqId !== this.adSeq) return;
            retrying = true;
            return Promise.resolve().then(() => !settled && ad.load())
              .then(() => {
                if (settled || reqId !== this.adSeq) return;
                if (typeof contextCheck === 'function' && !contextCheck()) {
                  return finishOnce(false, '上下文已失效，已取消广告');
                }
                retrying = false;
                if (!ownsCover) coverAd(true);
                return Promise.resolve(ad.show()).then(() => { shown = true; });
              })
              .catch((retryErr) => {
                retrying = false;
                finishOnce(false, `广告暂无填充，请稍后重试(${(retryErr && retryErr.errCode) || 'retry'})`);
              });
          });
        } catch (_) {
          finishOnce(false, '拉起广告失败');
        }
        return;
      }

      // TapTap host exists but adUnitId not configured yet -> NEVER fake reward!
      if (this.caps.hasTapHost) {
        finishOnce(false, '广告位尚未在开发者后台生效');
        return;
      }

      // Local browser playtest fallback (clearly labeled as local mock, not real TapTap ad)
      if (this.config.allowLocalPreviewMock && typeof onMockShow === 'function') {
        this.adBusy = true;
        onMockShow(title, (completed) => finishOnce(Boolean(completed), completed ? '' : '已取消模拟广告', !completed));
      } else {
        finishOnce(false, '当前非 TapTap 宿主环境，暂不支持激励视频');
      }
    }

    // ─── 2. Cloud Save (SOP Section 7: Local-first + Throttled Serial Cloud Sync) ───
    setSyncStatus(txt) {
      this.syncStatus = this.localWriteFailed ? '本机保存失败' : txt;
      try { this.onSyncStatusChange?.(this.syncStatus); } catch (_) {}
      try { window.MT?.HonorSync?.storageChanged?.(); } catch (_) {}
    }

    // A revision is a per-device counter. Equal counters or wall times alone
    // never prove that two independently played saves are identical.
    sameSave(local, remote) {
      const a=local?.meta, b=remote?.meta;
      if (!a || !b || a.revision!==b.revision || a.savedAt!==b.savedAt) return false;
      if (sameData(a,b)) return true;
      const compare=window.MT.V14_META?.comparable;
      if (!compare) return false;
      try {
        const left=compare(a,b), right=compare(b,a);
        return !!left && !!right && sameData(left,right);
      }
      catch (_) { return false; }
    }

    _cloudBaseOf({revision,savedAt,fresh,meta={}}) {
      // Freeze a copy before the first asynchronous host call. Gameplay mutates
      // meta in place, including during startup migrations and slow uploads.
      return {revision,savedAt,fresh,meta:JSON.parse(JSON.stringify(meta))};
    }

    // A confirmed parent or interrupted first upload may predate this window.
    // Older clients did not store an owner in these markers.
    savedOwner() {
      for (const key of [SEEN_KEY,CREATE_INTENT]) {
        const raw=localStorage.getItem(key);
        if (!raw) continue;
        let stamp;
        try { stamp=JSON.parse(raw); } catch (_) { continue; }
        if (Array.isArray(stamp) && stamp.length===8 && typeof stamp[7]==='string' && stamp[7])
          return stamp[7];
      }
      return '';
    }

    _markSlot(id) {
      try {
        localStorage.setItem(SLOT_KEY,id);
        if (localStorage.getItem(SLOT_KEY)!==id) throw Error('Unconfirmed slot');
        this.slotGuard=id;
        return true;
      } catch (_) {
        reportCloud('cloud_slot','failed','marker_write');
        return false;
      }
    }

    // A previously verified ancestor is no longer valid after a fork. In
    // particular, playing an old backup past the remote revision must not lift
    // a conflict on next launch. Never invalidate a newer window's baseline.
    invalidateCloudBase(expected) {
      try {
        const last=window.MT.V14_META?.manager?._lastGood;
        if (last && (window.MT.SaveStorage || localStorage).getItem('mt_v14_2_meta_v1')!==last) return;
        if (expected!==undefined && localStorage.getItem(SEEN_KEY)!==expected) return;
        localStorage.removeItem(SEEN_KEY);
        this._seenCloud=null;
      } catch (_) { reportCloud('cloud_slot','failed','marker_write'); }
    }

    _rememberCloud(uuid, envelope) {
      this.cloudArchiveUUID=uuid;
      this.emptyVerified=false;
      this.cloudUncertain=false;
      try { localStorage.removeItem(CREATE_INTENT); } catch (_) {}
      this._markSlot(uuid);
      this._seenCloud=cloudIdentity(uuid,envelope);
      try { localStorage.setItem(SEEN_KEY,this._seenCloud); }
      catch (_) { reportCloud('cloud_slot','failed','marker_write'); }
    }

    // Shared reader for automatic synchronization and player-initiated inspection.
    // Inspection does not write a slot marker, create a missing file, or import data.
    _readCloud(host,call,done,reject,automatic=false) {
      const {cloud,fs,dir}=host;
      call(cloud,'getArchiveList',{},res=>{
        const list=res?.saves ?? res?.archives ?? res?.list ?? res?.data;
        if (!Array.isArray(list)) return reject('list_invalid');
        let persisted;
        try { persisted=localStorage.getItem(SLOT_KEY); }
        catch (_) { return reject('marker_read'); }
        const guard=this.slotGuard || this.cloudArchiveUUID;
        if (!list.length) {
          if (guard || persisted) return reject('slot_missing');
          return done({uuid:null,fileId:null,updatedAt:0,remote:null});
        }
        const slots=list.filter(s=>s?.name==='main_save');
        if (slots.length!==1) return reject('slot_count');
        const slot=slots[0], uuid=slot.uuid || slot.archiveUUID, fileId=slot.fileId ?? slot.archiveFileId;
        if (typeof uuid!=='string' || !uuid.trim() || !fileId) return reject('slot_invalid');
        if ([guard,persisted].some(key=>key && key!=='pending' && key!==uuid)) return reject('slot_changed');
        if (automatic) {
          if (!automatic()) return;
          this.slotGuard=uuid;
          if (persisted!==uuid) this._markSlot(uuid);
        }
        const updatedAt=platformTime(slot);
        const targetFilePath=host.download=tempFile(dir,'download');
        call(cloud,'getArchiveData',{archiveUUID:uuid,archiveFileId:fileId,targetFilePath},data=>{
          call(fs,'readFile',{filePath:data?.filePath || data?.archiveFilePath || targetFilePath,encoding:'utf8'},file=>{
            discard(fs,targetFilePath);
            host.download=null;
            let remote;
            try { remote=JSON.parse(file.data); } catch (_) { return reject('parse'); }
            const m=remote?.meta;
            if (remote?.schemaVersion>2 || m?.schemaVersion>3 || m?.achievementCatalog>1 ||
                (m?.honorRecords!=null && window.MT.HonorRecords?.readable && !window.MT.HonorRecords.readable(m.honorRecords)))
              return reject('unsupported_remote');
            if (remote?.schemaVersion!==2 || !Number.isSafeInteger(remote.revision) || remote.revision<1 ||
                !Number.isSafeInteger(m?.revision) || m.revision<remote.revision ||
                !Number.isFinite(m.savedAt) || !Number.isFinite(m.orbs) || !Array.isArray(m.unlockedHeroes) ||
                (window.MT.V14_META?.validMeta && !window.MT.V14_META.validMeta(m))) return reject('invalid_remote');
            // Some early clients advanced the meta copy after queuing the envelope.
            const result={uuid,fileId,updatedAt,exact:remote.revision===m.revision && remote.savedAt===m.savedAt,
              remote:{...remote,revision:m.revision,savedAt:m.savedAt}};
            // Check that the file we downloaded is still the current slot.
            call(cloud,'getArchiveList',{},latest=>{
              const rows=latest?.saves ?? latest?.archives ?? latest?.list ?? latest?.data;
              if (!Array.isArray(rows)) return reject('list_invalid');
              const current=rows.filter(item=>item?.name==='main_save');
              const item=current[0];
              if (current.length!==1 || (item.uuid || item.archiveUUID)!==uuid ||
                  (item.fileId ?? item.archiveFileId)!==fileId || platformTime(item)!==updatedAt)
                return reject('remote_changed');
              done(result);
            });
          });
        });
      });
    }

    _cloudHost() {
      try {
        const cloud=globalThis.tap.getCloudSaveManager(), fs=globalThis.tap.getFileSystemManager();
        const dir=globalThis.tap.env?.USER_DATA_PATH;
        if (cloud && fs && dir) return {cloud,fs,dir};
      } catch (_) { /* Never include SDK diagnostics or paths in player messages. */ }
      throw Error('unavailable');
    }

    _inspect(host) {
      return new Promise((resolve,reject)=>{
        this._readCloud(host,(obj,method,opts,next)=>{
          requestHost(obj,method,opts).then(next).catch(reject);
        },resolve,reason=>reject(Error(({parse:'invalid_cloud',invalid_remote:'invalid_cloud',
          slot_invalid:'invalid_cloud',marker_read:'storage_error',list_invalid:'cloud_error'})[reason] || reason)));
      }).finally(()=>{
        if (host.download) discard(host.fs,host.download);
        host.download=null;
      });
    }

    async inspectCloud() {
      if (!this.caps.canCloud) throw Error('unavailable');
      if (this.choiceBusy || this.syncInFlight) throw Error('busy');
      this.choiceBusy=true;
      try {
        const snapshot=await this._inspect(this._cloudHost());
        reportCloud('cloud_inspect','ok',snapshot.remote?'existing':'empty');
        return snapshot;
      } catch (e) {
        reportCloud('cloud_inspect','failed',e.message);
        throw e;
      } finally {
        this.choiceBusy=false;
        if (!this.cloudFrozen && (this.initialRead || this.pendingSyncPayload)) this._queueCloud();
      }
    }

    async resolveCloud(snapshot,side,local) {
      if (!this.caps.canCloud) throw Error('unavailable');
      if (this.choiceBusy || this.syncInFlight || this.adBusy || (window.MT.app?.run && !window.MT.app.canChooseSave?.())) throw Error('busy');
      if (!snapshot || !['same','local','cloud'].includes(side) || (!snapshot.remote && side!=='local'))
        throw Error('invalid_cloud');
      const manager=window.MT.V14_META.manager;
      let seen;
      try { seen=localStorage.getItem(SEEN_KEY); }
      catch (_) { throw Error('storage_error'); }
      this.choiceBusy=true;
      clearTimeout(this.syncTimer);
      this.syncTimer=null;
      try {
        const host=this._cloudHost();
        const verify=async()=>{
          const now=await this._inspect(host);
          if (localStorage.getItem(SEEN_KEY)!==seen) throw Error('local_changed');
          if (!sameData(now,snapshot)) throw Error('remote_changed');
          if (this.adBusy || (window.MT.app?.run && !window.MT.app.canChooseSave?.())) throw Error('busy');
          return now;
        };
        const {remote,uuid,exact}=await verify();
        const outstanding=localStorage.getItem(OUTSTANDING);
        if (outstanding) {
          const pending=JSON.parse(outstanding);
          // A player can explicitly resolve an unconfirmed write after the
          // host cooldown. Automatic sync never uses elapsed time as proof.
          if (!(exact && matchesAncestor(pending.target,uuid,remote)) &&
              Date.now()-pending.time<120000) throw Error('upload_pending');
          endUpdate(outstanding);
          this.attemptedCloud=null;
        }
        let id=uuid, selected=remote;
        if (side==='same') {
          const current=manager.getLocalSaveSnapshot();
          if (!current.ok || current.raw!==local?.raw || !this.sameSave(current,remote))
            throw Error('local_changed');
        } else {
          if (side==='local' && typeof host.cloud[uuid?'updateArchive':'createArchive']!=='function')
            throw Error('unavailable');
          if (side==='local' && this.lastUploadTs && Date.now()-this.lastUploadTs<62000)
            throw Error('rate_limited');
          const tx=manager.prepareSaveChoice(local,remote,side);
          if (!tx.ok) throw Error(tx.reason);
          if (!tx.valid()) throw Error('local_changed');
          if (side==='cloud') {
            if (!tx.apply()) throw Error('storage_error');
          } else {
            // New lineage even when the player elected a lower revision. Other
            // devices must not replace this decision using an old higher counter.
            selected={...tx.envelope,selection:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)};
            if (!validUpload(selected)) throw Error('invalid_local');
            const filePath=tempFile(host.dir,'choice');
            try {
              await requestHost(host.fs,'writeFile',{filePath,data:JSON.stringify(selected),encoding:'utf8'});
              await verify();
              if (!tx.valid()) throw Error('local_changed');
              if (!uuid && !this._markSlot('pending')) throw Error('storage_error');
              this.lastUploadTs=Date.now();
              const record=beginUpdate(uuid,selected,seen);
              let response;
              try {
                response=await requestHost(host.cloud,uuid?'updateArchive':'createArchive',
                  uploadOptions(uuid,filePath,selected),true);
              } catch (err) {
                if (err.message==='rate_limited') endUpdate(record);
                if (!uuid && err.message==='rate_limited' && localStorage.getItem(SLOT_KEY)==='pending' &&
                    localStorage.getItem(SEEN_KEY)===seen && tx.valid()) this._markSlot('');
                throw err;
              }
              id=uuid || response?.uuid || response?.archiveUUID;
              if (typeof id!=='string' || !id.trim()) throw Error('upload_failed');
              const confirmed=await this._inspect(host);
              if (!confirmed.exact || confirmed.uuid!==id || !sameData(confirmed.remote,selected)) throw Error('remote_changed');
              if (localStorage.getItem(SEEN_KEY)!==seen || !tx.valid()) throw Error('local_changed');
              endUpdate(record);
              if (!tx.commitLocal()) throw Error('storage_error');
            } finally { discard(host.fs,filePath); }
          }
        }
        this.cloudOwner=ownerStamp();
        this._rememberCloud(id,selected);
        this.cloudBase=this._cloudBaseOf(selected);
        this.cloudConflict='';
        this.cloudFrozen=false;
        this.initialRead=false;
        this.cloudResolve=null;
        this.pendingSyncPayload=this.attemptedCloud=null;
        this.cloudRetries=this.cloudDelay=0;
        reportCloud('choice','recovered',side);
      } catch (err) {
        this.cloudFrozen=true;
        this.cloudConflict=err.message;
        if (['remote_changed','slot_changed','upload_failed','timeout'].includes(err.message))
          this.invalidateCloudBase(seen);
        reportCloud('choice','failed',err.message);
        throw err;
      } finally {
        this.choiceBusy=false;
        this.setSyncStatus(this.cloudFrozen?'云档冲突·已暂停':'已同步云端');
      }
    }

    // No raw upload path. Startup and every write verify the current server slot.
    pullCloudSave(local, resolve) {
      if (!this.caps.canCloud) reportCloud('cloud_read','blocked','unavailable');
      if (!this.caps.canCloud || this.syncInFlight || this.choiceBusy || this.cloudFrozen) return resolve?.(null);
      clearTimeout(this.syncTimer);
      this.syncTimer = null;
      try { this.cloudOwner=ownerStamp(); }
      catch (_) {
        this.cloudFrozen=true;
        this.cloudConflict='owner_changed';
        this.setSyncStatus('云档冲突·已暂停');
        return resolve?.(null);
      }
      this.cloudBase = this._cloudBaseOf(local);
      this.cloudResolve = resolve;
      this.initialRead = true;
      this.flushCloudSync();
    }

    scheduleCloudSync(envelope) {
      if (!this.caps.canCloud) return this.setSyncStatus('已保存(本机)');
      if (this.cloudFrozen) return;
      // Save() mutates its meta object in place, including during slow filesystem calls.
      try { this.pendingSyncPayload = JSON.parse(JSON.stringify(envelope)); }
      catch (_) { reportCloud('cloud_queue','failed','serialize'); this.pendingSyncPayload = null; return this.setSyncStatus('同步数据异常'); }
      if (this.emptyVerified) this._rememberCreate();
      if (!this.syncInFlight && this.cloudBase) this._queueCloud();
    }

    // A restart may interrupt the first queued save before createArchive.
    // Record only its identity. Never infer permission from an empty list alone.
    _rememberCreate() {
      try {
        const p=this.pendingSyncPayload;
        if (validUpload(p) && !this.localWriteFailed && ownsPrimary() &&
            !localStorage.getItem(SLOT_KEY) && !localStorage.getItem(SEEN_KEY) &&
            ownerStamp()===this.cloudOwner)
          localStorage.setItem(CREATE_INTENT,cloudIdentity('',p));
      } catch (_) { reportCloud('cloud_queue','failed','marker_write'); }
    }

    _queueCloud(delay = 0) {
      if (this.cloudFrozen || this.choiceBusy || this.syncTimer != null) return;
      const wait = Math.max(delay, this.lastUploadTs ? this.lastUploadTs + 62000 - Date.now() : 400);
      this.setSyncStatus(this.cloudUncertain ? '上传待确认' : delay ? '待重试' : '待同步');
      this.syncTimer = setTimeout(() => { this.syncTimer = null; this.flushCloudSync(); }, wait);
    }

    flushCloudSync() {
      if (!this.caps.canCloud || this.cloudFrozen || this.choiceBusy || this.syncInFlight || !this.cloudBase) return;
      if (!this.initialRead && (!this.pendingSyncPayload || this.syncTimer != null)) return;
      this.syncInFlight = true;
      this.setSyncStatus('同步中...');
      const phase=this.initialRead?'cloud_read':'cloud_write';
      const started=Date.now();
      const attempt=(this.cloudRetries||0)+1;
      let stage=phase, seen, owner, host, uploadPath;
      const cleanup=()=>{
        if (host?.download) discard(host.fs,host.download);
        if (uploadPath) discard(host.fs,uploadPath);
        uploadPath=null;
      };
      const retry = (err,reason='api') => {
        cleanup();
        this.cloudRetries=attempt;
        reportCloud(stage,'retry',reason,attempt,err,Date.now()-started);
        this.syncInFlight = false;
        this.cloudDelay = Math.min(120000,(this.cloudDelay || 5000)*2);
        this._queueCloud(this.cloudDelay);
      };
      const freeze = reason => {
        cleanup();
        reportCloud(phase,'blocked',reason,attempt,undefined,Date.now()-started);
        if (seen!==undefined && reason!=='other_window' && reason!=='owner_changed') this.invalidateCloudBase(seen);
        this.cloudConflict = reason;
        this.cloudFrozen = true;
        this.syncInFlight = false;
        this.setSyncStatus('云档冲突·已暂停');
      };
      // Ignore late or duplicate host callbacks, including a success following a timeout.
      const call = (obj, method, opts, next, fail = retry) => {
        if (this.cloudFrozen) { this.syncInFlight=false; return; }
        stage=({getArchiveList:'cloud_list',getArchiveData:'cloud_download',readFile:'cloud_file_read',
          writeFile:'cloud_file_write',createArchive:'cloud_create',updateArchive:'cloud_update'})[method] || phase;
        let done = false;
        const finish = (fn, value) => {
          if (done) return;
          done = true;
          clearTimeout(timeout);
          if (this.cloudFrozen) { this.syncInFlight=false; return; }
          try { fn(value); } catch (err) { retry(err,'callback'); }
        };
        const timeout = setTimeout(() => finish(()=>retry(undefined,'timeout')),15000);
        try { obj[method]({ ...opts, success:r=>finish(next,r), fail:e=>finish(fail,e) }); }
        catch (_) { finish(fail); }
      };
      const complete = status => {
        cleanup();
        reportCloud(phase,attempt>1?'recovered':'ok',phase==='cloud_read'?
          (this.cloudArchiveUUID?'existing':'empty'):'uploaded',attempt,undefined,Date.now()-started);
        this.cloudRetries=0;
        this.syncInFlight = false;
        this.cloudDelay = 0;
        if (this.pendingSyncPayload) this._queueCloud();
        else this.setSyncStatus(status);
      };

      // Every asynchronous phase may outlive the window or account that started it.
      const current=()=>{
        const now=ownerStamp();
        if (now!==owner) {
          // The first verified leaderboard binding can finish during an upload.
          if (!owner && now && window.MT.V14_META?.manager?._loadedOwner===now)
            this.cloudOwner=owner=now;
          else { freeze('owner_changed');return false; }
        }
        if (!ownsPrimary() || seen!==localStorage.getItem(SEEN_KEY)) {
          freeze('other_window');return false;
        }
        return true;
      };
      const readFailure=reason=>{
        if (['slot_count','slot_changed','unsupported_remote','remote_changed'].includes(reason)) freeze(reason);
        else retry(undefined,reason);
      };
      const rewardRegression = window.MT.V14_META?.rewardRegression;
      const upload = snapshot => {
        const {uuid,remote}=snapshot;
        const {cloud,fs,dir}=host;
        const payload = this.pendingSyncPayload;
        if (!validUpload(payload)) return freeze('payload_invalid');
        const conflict = rewardRegression?.(this.cloudBase.meta,payload.meta);
        if (conflict) return freeze(conflict);
        const method = uuid ? 'updateArchive' : 'createArchive';
        if (typeof cloud[method] !== 'function') return retry(undefined,'missing_method');
        if (remote?.selection) payload.selection=remote.selection;
        const filePath = uploadPath = tempFile(dir,'upload');
        const commit = checked=>{
          if (!current()) return;
          if (!sameData(snapshot,checked)) return freeze('remote_changed');
          // A later successful save during the verification supersedes this file.
          if (this.pendingSyncPayload!==payload) return complete('待同步');
          // Another window may have accepted a different save while this file
          // was being written. Neither the old snapshot nor its marker may win.
          if (this.localWriteFailed) return freeze('local_write');
          if (uuid ? uuid!==localStorage.getItem(SLOT_KEY) : localStorage.getItem(SLOT_KEY))
            return freeze('slot_changed');
          const record=beginUpdate(uuid,payload,seen);
          this.lastUploadTs = Date.now();
          this.attemptedCloud = payload;
          // A timed-out create may already have committed. Reconcile by reading, never add again.
          if (!uuid && !this._markSlot('pending')) {
            this.attemptedCloud=null;
            this.slotGuard='';
            return retry(undefined,'marker_write');
          }
          call(cloud,method,uploadOptions(uuid,filePath,payload),res=>{
            const id = uuid || res?.uuid || res?.archiveUUID;
            if (typeof id !== 'string' || !id.trim()) return retry(undefined,'missing_uuid');
            if (!current()) return;
            this._readCloud(host,call,confirmed=>{
              if (!current()) return;
              if (localStorage.getItem(SLOT_KEY)!==(uuid || 'pending')) return freeze('other_window');
              if (!confirmed.exact || confirmed.uuid!==id || !sameData(confirmed.remote,payload)) return freeze('remote_changed');
              endUpdate(record);
              this._rememberCloud(id,payload);
              this.lastUploadTs = Date.now();
              this.cloudBase = this._cloudBaseOf(payload);
              this.attemptedCloud = null;
              if (this.pendingSyncPayload === payload) this.pendingSyncPayload = null;
              complete('已同步云端');
            },readFailure);
          },err=>{
            if (Number(err?.errno ?? err?.errCode)===400001) endUpdate(record);
            // An explicit rate-limit rejection made no new slot. Query again after cooldown.
            if (!current()) return;
            if (!uuid && Number(err?.errno ?? err?.errCode) === 400001 &&
                localStorage.getItem(SLOT_KEY)==='pending') this._markSlot('');
            retry(err);
          });
        };
        // Writing the temporary file can take long enough for another device
        // to advance the cloud slot. Re-download before invoking update/create.
        call(fs,'writeFile',{filePath,data:JSON.stringify(payload),encoding:'utf8'},
          ()=>this._readCloud(host,call,commit,readFailure));
      };
      const verified = snapshot => {
        const {uuid,remote}=snapshot;
        if (!current()) return;
        const base = this.cloudBase;
        const outstanding=localStorage.getItem(OUTSTANDING);
        let recoveredParent=false;
        if (outstanding) {
          const pending=JSON.parse(outstanding);
          if (!snapshot.exact || !matchesAncestor(pending.target,uuid,remote)) {
            if (remote && pending.parent && !matchesAncestor(pending.parent,uuid,remote))
              return freeze('remote_changed');
            this.cloudUncertain=true;
            return retry(undefined,'upload_pending');
          }
          recoveredParent=!!seen && pending.parent===seen;
          endUpdate(outstanding);
        }
        if (remote) {
          // Preserve claims from both sides even if one device advanced more revisions.
          const receipts = remote.meta.giftReceipts ?? [];
          const local = this.pendingSyncPayload?.meta.giftReceipts ?? base.meta.giftReceipts ?? [];
          if (!Array.isArray(receipts) || !Array.isArray(local)) return freeze('receipt_format');
          if (remote.revision > base.revision && !base.fresh && remote.savedAt < base.savedAt) return freeze('revision_time');
          const ours = this.attemptedCloud && snapshot.exact && sameData(remote,this.attemptedCloud);
          if (!ours && !this.initialRead && this._seenCloud &&
              !matchesAncestor(this._seenCloud,uuid,remote)) return freeze('remote_changed');
          if (rewardRegression) {
            const localRewards = this.pendingSyncPayload?.meta ?? base.meta;
            const restoring = !ours && (base.fresh || remote.revision > base.revision);
            const conflict = restoring ? rewardRegression(localRewards,remote.meta) : rewardRegression(remote.meta,localRewards);
            if (conflict) return freeze(conflict);
          }
          // An achievement ID is also the receipt for its currency payout.
          const earned = remote.meta.unlockedAchievements ?? [];
          const held = this.pendingSyncPayload?.meta.unlockedAchievements ?? base.meta.unlockedAchievements ?? [];
          if (!Array.isArray(earned) || !Array.isArray(held)) return freeze('achievement_format');
          if (!ours && (base.fresh || remote.revision > base.revision)) {
            if (held.some(id=>!earned.includes(id))) return freeze('achievement_missing');
          } else if (earned.some(id=>!held.includes(id))) return freeze('achievement_cloud_only');
          if (!ours && (base.fresh || remote.revision > base.revision)) {
            if (local.some(id=>!receipts.includes(id))) return freeze('receipt_missing');
          } else if (receipts.some(id=>!local.includes(id))) return freeze('receipt_cloud_only');
          if (ours) {
            this.cloudBase = this._cloudBaseOf(remote);
            if (this.pendingSyncPayload===this.attemptedCloud) this.pendingSyncPayload=null;
            this.attemptedCloud = null;
          } else if (base.fresh || remote.revision > base.revision) {
            if (!base.fresh || !this.initialRead || this.pendingSyncPayload || !this.cloudResolve) return freeze('newer_remote');
            let applied;
            try { applied = this.cloudResolve(remote); } catch (_) { return freeze('restore_error'); }
            if (applied === false) return freeze('restore_refused');
            this.cloudResolve = null;
            this.cloudBase = this._cloudBaseOf(remote);
          } else if (remote.revision===base.revision) {
            if (!this.sameSave(base,remote)) return freeze('revision_conflict');
          } else {
            // A higher local counter is not proof of ancestry. Allow automatic
            // catch-up only if this is the same snapshot we previously verified.
            if (remote.savedAt>base.savedAt) return freeze('revision_conflict');
            if (!recoveredParent && !matchesAncestor(seen,uuid,remote)) return freeze('unknown_branch');
          }
          if (!current()) return;
          this._rememberCloud(uuid,remote);
          seen=this._seenCloud;
        }
        if (this.initialRead) {
          this.emptyVerified=!remote && !seen;
          // Rebuild the queue only for the verified ancestor above or an exact
          // interrupted first-create intent. Never upload the in-memory preview.
          if (!base.fresh && !this.pendingSyncPayload && !this.localWriteFailed &&
              (remote ? remote.revision<base.revision : this.emptyVerified)) {
            const m=window.MT.V14_META?.manager;
            if (m?._lastGood && !m.saveWarning && !m._writeFailed) {
              const meta=JSON.parse(m._lastGood);
              const p={schemaVersion:2,revision:meta.revision,savedAt:meta.savedAt,meta};
              if (meta.playtimeSec!==undefined) p.playtimeSec=meta.playtimeSec;
              if (validUpload(p) && this.sameSave(p,base) &&
                  (remote || matchesAncestor(localStorage.getItem(CREATE_INTENT),'',p)))
                this.pendingSyncPayload=p;
            }
          }
          if (this.emptyVerified && this.pendingSyncPayload) this._rememberCreate();
          this.initialRead = false;
          this.cloudResolve?.(null);
          this.cloudResolve = null;
          return complete(remote && this.sameSave(remote,this.cloudBase) ? '已同步云端' : '已保存(本机)');
        }
        if (!this.pendingSyncPayload) return complete('已同步云端');
        upload(snapshot);
      };
      try {
        host=this._cloudHost();
        seen=localStorage.getItem(SEEN_KEY);
        owner=ownerStamp();
        const bound=window.MT.V14_META?.manager?._loadedOwner;
        if ((this.cloudOwner && this.cloudOwner!==owner) || (bound && bound!==owner))
          return freeze('owner_changed');
        this.cloudOwner=owner;
        if (!current()) return;
        this._readCloud(host,call,verified,readFailure,current);
      } catch (err) { retry(err,'host_error'); }
    }

    // ─── 3. Leaderboard (SOP Section 5: Score Contract = kills*10000 + min(9999, peakHit), desc/best) ───
    calcLeaderboardScore(kills, peakHit) {
      const k = Math.max(0, Math.min(99, Math.floor(kills || 0)));
      const p = Math.max(0, Math.min(9999, Math.floor(peakHit || 0)));
      return k * 10000 + p;
    }

    getLocalBoard() {
      try {
        return JSON.parse(localStorage.getItem(LOCAL_BOARD_KEY) || '[]');
      } catch (_) {
        return [];
      }
    }

    submitRunScore({ runId, heroName, kills, peakHit, themes }) {
      const score = this.calcLeaderboardScore(kills, peakHit);
      if (score <= 0) return { score: 0, remoteSubmitted: false };

      // Save locally (dedup by runId)
      const list = this.getLocalBoard().filter((x) => x.runId !== runId);
      list.push({
        runId,
        heroName,
        kills,
        peakHit,
        score,
        themes: (themes || []).join('/'),
        date: new Date().toLocaleDateString()
      });
      list.sort((a, b) => b.score - a.score);
      try {
        localStorage.setItem(LOCAL_BOARD_KEY, JSON.stringify(list.slice(0, 10)));
      } catch (_) {}

      // Submit to TapTap Host Leaderboard if available & configured
      if (this.caps.canBoards && this.config.leaderboardId) {
        try {
          const mgr = globalThis.tap.getLeaderboardManager();
          mgr.submitScores({
            scores: [{ leaderboardId: this.config.leaderboardId, score }],
            callback: { onSuccess: () => {}, onFailure: () => {} }
          });
          return { score, remoteSubmitted: true };
        } catch (_) {}
      }
      return { score, remoteSubmitted: false };
    }

    openLeaderboard(onFallbackLocal) {
      if (this.caps.canBoards && this.config.leaderboardId) {
        try {
          const mgr = globalThis.tap.getLeaderboardManager();
          mgr.openLeaderboard({
            leaderboardId: this.config.leaderboardId,
            collection: 'public',
            callback: {
              onSuccess: () => {},
              onFailure: () => { if (onFallbackLocal) onFallbackLocal(this.getLocalBoard()); }
            }
          });
          return true;
        } catch (_) {}
      }
      if (onFallbackLocal) onFallbackLocal(this.getLocalBoard());
      return false;
    }

    canRequestReview() {
      return !this.reviewRequested && !this.adBusy && typeof globalThis.tap?.requestReview === 'function';
    }

    // 每次启动最多尝试一次，旧宿主或网络失败时静默返回，不叠加自制弹窗。
    requestReview(onUnavailable) {
      this.reviewRequested = true;
      let settled = false;
      const success = () => { settled = true; };
      const fail = err => {
        if (settled) return;
        settled = true;
        onUnavailable(err?.code === 'REVIEW_ALREADY_EXISTS' ||
          err?.errno === 1100001 || err?.errno === 1100007);
      };
      try {
        const result = globalThis.tap.requestReview({ success, fail });
        if (typeof result?.then === 'function') result.then(success, fail);
      } catch (err) {
        fail(err);
      }
    }

  }

  window.MT.V14_TAP = {
    ACHIEVEMENTS,
    // Other platform builds replace this bridge and retain their existing speed control.
    requestSpeedReward(app, grant, valid, cancel, target = 2) {
      const placement = target === 4 ? 'speed4' : 'speed';
      app.playRewardedAd({ placement, title: `本局解锁 ${target} 倍速` }, grant, valid, cancel);
    },
    bridge: new TapBridge()
  };
})();
