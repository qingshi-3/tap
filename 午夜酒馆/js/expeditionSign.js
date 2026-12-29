// Attendance and makeups share the same 14 reward tiers, in order of collection.
(() => {
  'use strict';
  const mt = window.MT = window.MT || {};
  const rewards = Object.freeze([1, 1, 1, 1, 1, 1, 3, 1, 1, 1, 1, 1, 1, 5]);
  const ticketCost = index => index === rewards.length ? 0 : rewards[index] > 1 ? 2 : 1;
  const DAY = 86400000, OFFSET = 8 * 3600000;
  const day = ms => Math.floor((ms + OFFSET) / DAY);
  const key = ms => new Date(ms + OFFSET).toISOString().slice(0, 10);
  const prefix = id => 'expedition-sign:' + id + ':';
  const makeupPrefix = 'expedition-makeup:';
  const offerKey = (id, date, claimed, tickets, used) => [id, date, claimed, tickets, used].join(':');

  function state() {
    const now = Date.now(), dayKey = key(now);
    const {id, start, end} = mt.expeditionConfig || {};
    const configured = typeof id === 'string' && /^[\w-]+$/.test(id) &&
      Number.isSafeInteger(start) && Number.isSafeInteger(end) && start > 0 && end > start;
    const active = configured && now >= start && now < end;
    const daysLeft = active ? day(end - 1) - day(now) + 1 : 0;
    const manager = mt.V14_META?.manager, bridge = mt.V14_TAP?.bridge;
    const data = manager?.data;
    const receipts = data?.giftReceipts === undefined ? [] : data.giftReceipts;
    const tag = prefix(id), makeupTag = makeupPrefix + id + ':';
    let last = '', claimed = 0, tickets = 0, used = 0, elapsed = 0;

    function result(blocked) {
      const today = last === dayKey;
      const reason = blocked || (today ? '今日已签到' : '');
      // Reserve today's free tier before computing the number of past gaps.
      const missed = active ? Math.max(0, Math.min(rewards.length, day(now) - day(start) + 1)
        - claimed - (today ? 0 : 1)) : 0;
      const remaining = missed;
      const makeupReason = blocked || (!today ? '请先签到，再补签。' : !missed ? '暂无漏签' : '');
      return {active, dayKey, claimed, today, canClaim: !reason, daysLeft, reason,
        missed, remaining, tickets, cost: ticketCost(claimed), canMakeup: !makeupReason,
        makeupReason, makeupKey: offerKey(id, dayKey, claimed, tickets, today ? used : 0)};
    }
    if (!configured) return result('活动暂未开放');
    const invalid = () => result('签到记录异常，请联系开发者');
    if (!Array.isArray(receipts)) return invalid();

    // Replay only this campaign's append-only receipts. The original free
    // receipt format stays unchanged. Each ad/use is bound to its exact offer.
    for (const receipt of receipts) {
      if (typeof receipt !== 'string') continue;
      if (receipt.startsWith(tag)) {
        const date = receipt.slice(tag.length);
        const ms = Date.parse(date + 'T00:00:00+08:00');
        if (!Number.isFinite(ms) || key(ms) !== date || date <= last ||
            day(ms) < day(start) || ms >= end || claimed >= rewards.length) return invalid();
        last = date;
        elapsed = day(ms) - day(start) + 1;
        used = 0;
        claimed++;
      } else if (receipt.startsWith(makeupTag)) {
        if (!last || claimed >= Math.min(elapsed, rewards.length)) return invalid();
        const cost = ticketCost(claimed), watch = tickets < cost;
        const expected = offerKey(id, last, claimed, tickets, used);
        if (receipt !== makeupPrefix + expected + (watch ? ':ad' : ':use')) return invalid();
        if (watch) tickets++;
        if (tickets >= cost) {
          tickets -= cost;
          claimed++;
          used++;
        }
      }
    }
    if (!active) return result(now < start ? '活动尚未开始' : '活动已结束');
    if (!data || manager._settling || manager._unsupportedSave || manager._unsupportedRun) return result('存档处理中，请稍后再试');
    if (!Number.isSafeInteger(data.orbs) || data.orbs<0 || !Number.isSafeInteger(data.orbs+5)) return result('宝珠记录异常，请联系开发者');
    if (manager.saveWarning) return result(manager.saveWarning);
    if (bridge?.cloudFrozen || bridge?.choiceBusy || bridge?.cloudUncertain ||
        (bridge?.caps?.canCloud && (bridge.initialRead || !bridge.cloudBase)))
      return result('请先完成云存档同步，再重新签到');
    if (last > dayKey) return result('设备日期早于上次签到，请检查系统时间');
    if (claimed === rewards.length) return result('全部奖励已领完');
    return result('');
  }

  function commit(receipt, amount, watched) {
    const manager = mt.V14_META.manager, data = manager.data;
    return manager.commitReward({orbs: data.orbs + amount,
      giftReceipts: [...(data.giftReceipts || []), receipt]}, watched);
  }

  function claim() {
    const s = state();
    const fail = message => ({ok: false, amount: 0, message});
    if (!s.canClaim) return fail(s.reason);
    const amount = rewards[s.claimed];
    if (!commit(prefix(mt.expeditionConfig.id) + s.dayKey, amount, false))
      return fail(mt.V14_META.manager.saveWarning || '保存失败，请检查剩余空间后重试');
    return {ok: true, amount, message: '签到成功，获得 ' + amount + ' 宝珠'};
  }

  function applyMakeup(expectedKey, watched) {
    const s = state();
    const fail = (message, retryable = false) => ({ok: false, amount: 0, message, retryable});
    if (!s.canMakeup) return fail(s.makeupReason);
    if (expectedKey !== s.makeupKey) return fail('签到进度已更新，请重试');
    if (watched !== (s.tickets < s.cost)) return fail(watched ? '请直接使用补签券' : '补签券不足');
    const receipt = makeupPrefix + s.makeupKey + (watched ? ':ad' : ':use');
    const balance = s.tickets + (watched ? 1 : 0);
    const amount = balance >= s.cost ? rewards[s.claimed] : 0;
    if (!commit(receipt, amount, watched)) {
      const warning = mt.V14_META.manager.saveWarning;
      return fail(warning || '保存失败，请检查剩余空间后重试', !warning);
    }
    const message = amount ? '补签成功，获得 ' + amount + ' 宝珠' : '获得 1 张补签券，还差 1 张';
    return {ok: true, amount, message, retryable: false};
  }

  mt.expeditionSign = Object.freeze({rewards, state, claim, applyMakeup});
})();
