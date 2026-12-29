// 虎扑版只接激励视频。沿用主游戏的内部接口，存档、成就和战绩保存在设备上。
(function () {
  'use strict';
  const MT = window.MT;
  const BOARD_KEY = 'hupu_queen_board_v1';
  const AD_BUTTONS = [
    '#btn-daily-double',
    '#btn-prep-trial', '#btn-prep-wish-th', '#v18-ts-action',
    '#btn-po-double-orbs', '#btn-po-revive', '#btn-shop-ad-reroll',
    '#btn-pack-ad-reroll', '.pr-btn[data-act="reroll"]'
  ].join(',');

  function messageOf(result, fallback) {
    const text = result?.message;
    return typeof text === 'string' && text.trim() ? text : fallback;
  }

  async function withTimeout(request, ms, message) {
    let timer;
    try {
      return await Promise.race([
        request,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(message)), ms);
        })
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  function setAdMute(muted) {
    try { MT.audio?.setExternalMute?.(muted); } catch (_) {}
  }

  function validScene(check) {
    try { return !check || Boolean(check()); } catch (_) { return false; }
  }

  class HupuBridge {
    constructor() {
      this.syncStatus = '已保存(本机)';
      this.adBusy = false;
      this.adSeq = 0;
      this.taskState = null;
      this.stateSeq = 0;
    }

    ready() {
      if (!this.initialState) this.initialState = this.refreshTaskState();
      return this.initialState;
    }

    async refreshTaskState() {
      if (typeof window.ColorboxAI?.vatask?.getActivityTaskState !== 'function') return;
      const seq = ++this.stateSeq;
      let result;
      try {
        result = await withTimeout(window.ColorboxAI.vatask.getActivityTaskState(),
          12000, '查询广告任务超时，请稍后再试');
      } catch (err) {
        result = { message: messageOf(err, '暂时无法查询广告任务，请稍后再试') };
      }
      // 初次查询可能晚于首次广告完成后的查询返回。
      if (seq !== this.stateSeq) return;
      if (result?.code === 200 && Array.isArray(result.data?.tasks)) {
        this.taskState = result.data;
      } else {
        this.taskState = null;
        MT.app?.toast?.(messageOf(result, '暂时无法查询广告任务，请稍后再试'));
      }
    }

    getStatusSummary() {
      const task = this.taskState?.tasks.find(t => t?.taskCode === 'reward');
      const canAds = typeof window.ColorboxAI?.vatask?.completeRewardVideo === 'function';
      return {
        adReady: canAds && !this.adBusy && task?.status !== 'completed',
        boardReady: false, cloudReady: false, syncStatus: this.syncStatus
      };
    }

    // 仅由游戏内的激励按钮调用。同步拉起 SDK，避免丢失用户点击上下文。
    async requestRewardedAd({ contextCheck, onGranted, onCancelled }) {
      const cancel = message => onCancelled?.(message);
      if (this.adBusy) return cancel('广告请求进行中，请稍候');
      if (!validScene(contextCheck)) return cancel('当前操作已失效，请重新选择');
      if (typeof window.ColorboxAI?.vatask?.completeRewardVideo !== 'function') {
        return cancel('请在虎扑 App 内观看激励视频');
      }
      const reqId = ++this.adSeq;
      const buttons = Array.from(document.querySelectorAll(AD_BUTTONS)).filter(b => !b.disabled);
      const wasMuted = Boolean(MT.audio?.externalMuted);
      this.adBusy = true;
      let result;
      try {
        for (const button of buttons) button.disabled = true;
        setAdMute(true);
        result = await withTimeout(window.ColorboxAI.vatask.completeRewardVideo(),
          120000, '等待广告结果超时，请稍后再试');
      } catch (err) {
        result = { message: messageOf(err, '暂时无法播放广告，请稍后再试') };
      } finally {
        this.adBusy = false;
        setAdMute(wasMuted);
        for (const button of buttons) button.disabled = false;
      }
      if (result?.code !== 200 || result.data?.rewarded !== true) {
        return cancel(messageOf(result, '未收到广告奖励确认，请稍后再试'));
      }
      void this.refreshTaskState();
      // 结算按钮的场景检查依赖 disabled，需先解除本次播放的临时禁用。
      if (!validScene(contextCheck)) return cancel('当前操作已失效，请重新选择');
      onGranted?.({ reqId, mode: 'hupu' });
    }

    scheduleCloudSync() {}
    pullCloudSave(_local, done) { done?.(null); }
    reportAchievement() { return false; }
    canRequestReview() { return false; }

    calcLeaderboardScore(kills, peakHit) {
      return Math.min(99, kills) * 10000 + Math.min(9999, peakHit);
    }

    getLocalBoard() {
      try {
        const list = JSON.parse(localStorage.getItem(BOARD_KEY) || '[]');
        return list.filter(x => Number.isSafeInteger(x?.kills) && Number.isSafeInteger(x.peakHit)
          && Number.isSafeInteger(x.score)).slice(0, 10);
      } catch (_) { return []; }
    }

    submitRunScore({ runId, heroName, kills, peakHit, themes }) {
      kills = Math.max(0, Math.trunc(kills || 0));
      peakHit = Math.max(0, Math.trunc(peakHit || 0));
      const score = this.calcLeaderboardScore(kills, peakHit);
      if (score > 0) {
        const list = this.getLocalBoard().filter(x => x.runId !== runId);
        list.push({ runId, heroName, kills, peakHit, score,
          themes: (themes || []).join('/'), date: new Date().toLocaleDateString() });
        list.sort((a, b) => b.score - a.score);
        try { localStorage.setItem(BOARD_KEY, JSON.stringify(list.slice(0, 10))); } catch (_) {}
      }
      if (kills>0) window.QueenWeekly?.event('submit',runId,kills,peakHit);
      return { score, remoteSubmitted: false };
    }

    openLeaderboard(show) {
      show?.(this.getLocalBoard());
      return false;
    }
  }

  MT.V14_TAP = { ACHIEVEMENTS: MT.HUPU_ACHIEVEMENTS, bridge: new HupuBridge() };
})();
