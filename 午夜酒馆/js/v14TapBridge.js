// v14.2 TapTap H5 Host Capability Bridge (Ads, Cloud Save, Leaderboard, Achievements)
// Strictly follows TapTap H5 SOP:
// - Per-capability feature detection on globalThis.tap (never bare `if (tap)`).
// - Zero hardcoded private tokens or fake IDs; public business IDs injected from live MCP query.
// - Rewarded ads grant ONLY on result?.isEnded === true with valid request context.
// - Cloud Save writes local first, then throttled serial sync (<= 1/min) to tap.env.USER_DATA_PATH.
(function () {
  window.MT = window.MT || {};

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
  const CLOUD_FILE_NAME = 'mt_v14_save.json';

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
      canAchievements: Boolean(t && typeof t.getAchievementManager === 'function')
    };
  }

  // === 12 Built-in Achievements (with one-time Orb Shard rewards + optional Host sync) ===
  const ACHIEVEMENTS = [
    { id: 'ach_first_w1',    name: '初战告捷',   shards: 5,  desc: '首次击败第 1 章首领。' },
    { id: 'ach_clear_w4',    name: '半程破阵',   shards: 8,  desc: '单局击败第 4 章首领。' },
    { id: 'ach_clear_w8',    name: '八章制霸',   shards: 20, desc: '首次完整通关全部 8 章！' },
    { id: 'ach_hit_1k',      name: '千伤初现',   shards: 5,  desc: '单手直伤达到 1,000 以上。' },
    { id: 'ach_hit_5k',      name: '五千裂空',   shards: 10, desc: '单手直伤达到 5,000 以上。' },
    { id: 'ach_hit_20k',     name: '两万绝杀',   shards: 15, desc: '单手直伤达到 20,000 以上。' },
    { id: 'ach_shield_100',  name: '不动如山',   shards: 8,  desc: '单回合小队蓝盾累计达到 100 以上。' },
    { id: 'ach_poison_kill', name: '蚀骨绝命',   shards: 8,  desc: '通过回合末【剧毒】结算击杀任意首领。' },
    { id: 'ach_freeze_boss', name: '绝对零度',   shards: 8,  desc: '通过【极寒】冻结或碎冰重创首领。' },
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

      // Cloud Save sync state
      this.syncStatus = this.caps.canCloud ? '待同步' : '已保存(本机)';
      this.cloudArchiveUUID = null;
      this.syncInFlight = false;
      this.pendingSyncPayload = null;
      this.lastUploadTs = 0;
      this.syncTimer = null;
      this.onSyncStatusChange = null;

      if (this.caps.canAds && this.config.rewardedAdUnitId) {
        this._initRewardedVideo();
      }
    }

    _initRewardedVideo() {
      if (this.rewardedVideoAd || !this.caps.canAds || !this.config.rewardedAdUnitId) return;
      try {
        const ad = globalThis.tap.createRewardedVideoAd({ adUnitId: this.config.rewardedAdUnitId });
        ad.onLoad(() => {});
        ad.onError((err) => {
          const cb = this._activeAdCallbacks;
          if (cb && cb.onError) cb.onError(err);
        });
        ad.onClose((res) => {
          const cb = this._activeAdCallbacks;
          if (cb && cb.onClose) cb.onClose(res);
        });
        if (typeof ad.load === 'function') {
          const p = ad.load();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
        this.rewardedVideoAd = ad;
      } catch (_) {
        this.rewardedVideoAd = null;
      }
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

    // ─── 1. Rewarded Video Ad (TapTap official singleton + callback + one-time retry) ───
    requestRewardedAd({ title, contextCheck, onGranted, onCancelled, onMockShow }) {
      if (this.adBusy) {
        if (onCancelled) onCancelled('广告请求进行中，请稍候');
        return;
      }
      const reqId = ++this.adSeq;
      let settled = false;
      const setAudioAdMute = (flag) => {
        try {
          if (window.MT && window.MT.audio && typeof window.MT.audio.setExternalMute === 'function') {
            window.MT.audio.setExternalMute(flag);
          }
        } catch (_) {}
      };
      const finishOnce = (granted, reason = '') => {
        if (settled) return;
        settled = true;
        this.adBusy = false;
        this._activeAdCallbacks = null;
        setAudioAdMute(false);
        if (granted) {
          if (typeof contextCheck === 'function' && !contextCheck()) {
            if (onCancelled) onCancelled('上下文已失效，未发放奖励');
            return;
          }
          if (onGranted) onGranted({ reqId, mode: this.caps.canAds && this.config.rewardedAdUnitId ? 'taptap' : 'local_mock' });
        } else {
          if (onCancelled) onCancelled(reason || '未看完广告，不发放奖励');
        }
      };

      // Real TapTap Host Path
      if (this.caps.canAds && this.config.rewardedAdUnitId) {
        if (!this.rewardedVideoAd) this._initRewardedVideo();
        const ad = this.rewardedVideoAd;
        if (!ad) {
          finishOnce(false, '创建广告实例失败');
          return;
        }
        this.adBusy = true;
        let retrying = false;
        setAudioAdMute(true);
        this._activeAdCallbacks = {
          onError: (err) => {
            if (retrying) return;
            finishOnce(false, `广告加载失败(${(err && (err.errCode || err.errMsg)) || 'err'})`);
          },
          onClose: (res) => {
            const ended = Boolean(res && res.isEnded === true);
            finishOnce(ended, ended ? '' : '中途关闭广告，未发放奖励');
          }
        };
        try {
          ad.show().catch(() => {
            retrying = true;
            return ad.load()
              .then(() => {
                retrying = false;
                return ad.show();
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
        onMockShow(title, (completed) => finishOnce(Boolean(completed), completed ? '' : '已取消模拟广告'));
      } else {
        finishOnce(false, '当前非 TapTap 宿主环境，暂不支持激励视频');
      }
    }

    // ─── 2. Cloud Save (SOP Section 7: Local-first + Throttled Serial Cloud Sync) ───
    setSyncStatus(txt) {
      this.syncStatus = txt;
      if (typeof this.onSyncStatusChange === 'function') this.onSyncStatusChange(txt);
    }

    scheduleCloudSync(envelope) {
      if (!this.caps.canCloud) {
        this.setSyncStatus('已保存(本机)');
        return;
      }
      this.pendingSyncPayload = envelope;
      this.setSyncStatus('待同步');
      const elapsed = Date.now() - this.lastUploadTs;
      const delay = Math.max(200, 62000 - elapsed); // Respect <= 1 upload / minute limit
      if (this.syncTimer) clearTimeout(this.syncTimer);
      this.syncTimer = setTimeout(() => this.flushCloudSync(), this.lastUploadTs === 0 ? 400 : delay);
    }

    flushCloudSync() {
      if (!this.caps.canCloud || this.syncInFlight || !this.pendingSyncPayload) return;
      const payload = this.pendingSyncPayload;
      this.pendingSyncPayload = null;
      this.syncInFlight = true;
      this.setSyncStatus('同步中...');

      try {
        const fs = globalThis.tap.getFileSystemManager();
        const cloud = globalThis.tap.getCloudSaveManager();
        const filePath = `${globalThis.tap.env.USER_DATA_PATH}/${CLOUD_FILE_NAME}`;
        const jsonStr = JSON.stringify(payload);

        fs.writeFile({
          filePath,
          data: jsonStr,
          encoding: 'utf8',
          success: () => {
            const meta = {
              name: 'main_save',
              summary: `宝珠${(payload.meta && payload.meta.orbs) || 0}·R${payload.revision || 1}`,
              playtime: Math.max(0, Math.round(payload.playtimeSec || 0))
            };
            const onDone = (ok, res) => {
              this.syncInFlight = false;
              if (ok) {
                this.lastUploadTs = Date.now();
                if (res && res.uuid) this.cloudArchiveUUID = res.uuid;
                // 上传期间新存档的定时器可能已经触发。按刚完成的上传时间重新限频。
                if (this.pendingSyncPayload) this.scheduleCloudSync(this.pendingSyncPayload);
                else this.setSyncStatus('已同步云端');
              } else {
                this.pendingSyncPayload = this.pendingSyncPayload || payload;
                this.setSyncStatus('已保存(待同步)');
              }
            };
            if (this.cloudArchiveUUID && typeof cloud.updateArchive === 'function') {
              cloud.updateArchive({
                archiveUUID: this.cloudArchiveUUID,
                archiveMetaData: meta,
                archiveFilePath: filePath,
                success: (res) => onDone(true, res),
                fail: () => onDone(false)
              });
            } else {
              cloud.createArchive({
                archiveMetaData: meta,
                archiveFilePath: filePath,
                success: (res) => onDone(true, res),
                fail: () => onDone(false)
              });
            }
          },
          fail: () => {
            this.syncInFlight = false;
            this.pendingSyncPayload = this.pendingSyncPayload || payload;
            this.setSyncStatus('已保存(待同步)');
          }
        });
      } catch (_) {
        this.syncInFlight = false;
        this.setSyncStatus('已保存(待同步)');
      }
    }

    pullCloudSave(localEnvelope, onResolved) {
      if (!this.caps.canCloud) {
        if (onResolved) onResolved(null);
        return;
      }
      try {
        const cloud = globalThis.tap.getCloudSaveManager();
        const fs = globalThis.tap.getFileSystemManager();
        cloud.getArchiveList({
          success: (listRes) => {
            const items = (listRes && (listRes.saves || listRes.archives || listRes.list || listRes.data)) || [];
            if (!items.length) { if (onResolved) onResolved(null); return; }
            const latest = items.find((s) => s && s.name === 'main_save') || items[0];
            this.cloudArchiveUUID = latest.uuid || latest.archiveUUID || null;
            if (!this.cloudArchiveUUID) { if (onResolved) onResolved(null); return; }
            const dlPath = `${globalThis.tap.env.USER_DATA_PATH}/mt_v14_cloud_dl.json`;
            cloud.getArchiveData({
              archiveUUID: this.cloudArchiveUUID,
              archiveFileId: latest.fileId || latest.archiveFileId,
              targetFilePath: dlPath,
              success: (dataRes) => {
                const targetPath = (dataRes && (dataRes.filePath || dataRes.archiveFilePath)) || dlPath;
                if (!targetPath) { if (onResolved) onResolved(null); return; }
                fs.readFile({
                  filePath: targetPath,
                  encoding: 'utf8',
                  success: (rf) => {
                    try {
                      const remote = JSON.parse(rf.data);
                      const localRev = (localEnvelope && localEnvelope.revision) || 0;
                      const remoteRev = (remote && remote.revision) || 0;
                      if (remote && remoteRev > localRev) {
                        this.setSyncStatus('已同步云端');
                        if (onResolved) onResolved(remote);
                      } else {
                        this.setSyncStatus('已同步云端');
                        if (onResolved) onResolved(null);
                      }
                    } catch (_) {
                      if (onResolved) onResolved(null);
                    }
                  },
                  fail: () => { if (onResolved) onResolved(null); }
                });
              },
              fail: () => { if (onResolved) onResolved(null); }
            });
          },
          fail: () => { if (onResolved) onResolved(null); }
        });
      } catch (_) {
        if (onResolved) onResolved(null);
      }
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

    // ─── 4. Achievements Host Sync Hook ───
    reportAchievement(achId) {
      if (!this.caps.canAchievements) return false;
      try {
        const mgr = globalThis.tap.getAchievementManager();
        if (mgr && typeof mgr.reach === 'function') {
          mgr.reach({ achievementId: achId });
          return true;
        }
      } catch (_) {}
      return false;
    }
  }

  window.MT.V14_TAP = {
    ACHIEVEMENTS,
    bridge: new TapBridge()
  };
})();
