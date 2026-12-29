// Public campaign vouchers. Store a receipt and its reward in the same save.
// Only SHA-256 digests ship. Offline profiles do not share a global redemption ledger.
(() => {
  'use strict';
  const awards = new Map([
    ['e95eacfe73e62d7f9897c6091cc4cab7aa3afe9e97dd6e0b41ea533f3e8bcf5e', 10],
    ['770bb2a262386dd86ce73ca37084cd31fb5566ac669400b3b7c0c7c3184a4142', 10],
    ['25d1095b7b1e0da5af46e2713c8726b886a6857a737fc34133dceed5592fa55c', 10],
    ['5843aeeb8b8d19c363835d61164a3226ab2183b0f6e74ba30e6e58574e644831', 30],
    ['3650f72d8a2f8e81b51bcbc055b346fab3cb91e86b65b91bd4e684d5bad3bb12', 30],
    ['6a6f8e4eedc6bd20c7f942589b1447bbbf907433f820a7fc775cf75086bfa0f8', 30],
    ['dbada71bfe550de00e6ca6867dd0770ba9c83ad62c2fc46af85d39f13c36b4c3', 50],
    ['5291265e6a209f0db96460fe7f5a8ec10c318471fac6088402a0f5221ad186a9', 50],
    ['afff889fc2d76a91d1fda32d7e1494a250732444b84f273bbfdf1f460117d87c', 50],
    ['31c8280298c7dcca0a9ff2345a5c182c35df713103c13f565b36cb1f39470def', 100],
    ['a45c81c16d1e2290cafd0bdbb8155f5af66f77d2497cfbaf39a6298e1010eba4', 100],
    ['57dbc2ba0ba9edb30f945ca10b399ffb3429f634ced274800a851ac03dc522d4', 100],
  ]);
  const mt = window.MT, manager = mt.V14_META.manager;
  const tiers = new Map([[1,2],[7,3],[14,5]]);
  const beijingDay = ms => Math.floor((ms + 8*3600000) / 86400000);
  manager.redeemGift = async function(input) {
    const fail = message => ({ok:false, message});
    const invalid = () => fail('兑换码有误，请核对后重试');
    const code = String(input || '').normalize('NFKC').replace(/[\s-]/g,'').toUpperCase();
    if (!code) return fail('请先输入兑换码');
    const campaign = /^TPE[A-HJ-NP-Z2-9]{16}$/.test(code);
    if (!campaign && !/^WNE[A-Z0-9]{16}$/.test(code)) return invalid();
    const profile = this.data, owner = this._loadedOwner;
    let digest;
    try {
      const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code));
      digest = Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,'0')).join('');
    } catch (_) { return fail('校验服务不可用，请在 TapTap 内打开游戏'); }
    let amount = awards.get(digest), receipt = digest;
    if (campaign) {
      const day = [...tiers.keys()].find(d => mt.expeditionCodes?.[d]?.includes(digest));
      if (!day) return invalid();
      const {id,start,end,redeemEnd} = mt.expeditionConfig || {};
      if (id !== 'expedition-2027-a' || ![start,end,redeemEnd].every(Number.isSafeInteger) ||
          start <= 0 || end <= start || redeemEnd < end || beijingDay(end-1) - beijingDay(start) + 1 < day)
        return fail('活动配置暂不可用，请稍后再试');
      const now = Date.now();
      if (now < start || beijingDay(now) - beijingDay(start) + 1 < day)
        return fail('尚未到第 ' + day + ' 天奖励的兑换时间');
      if (now >= redeemEnd) return fail('本期活动兑换已结束');
      amount = tiers.get(day);
      receipt = 'tap:' + id + ':' + day;
    }
    if (!amount) return invalid();
    // A cloud restore can replace the profile during digest(). For another
    // reward on this same profile, read the latest wallet and receipts below.
    if (profile !== this.data || owner !== this._loadedOwner || this !== mt.V14_META.manager)
      return fail('存档已发生变化，请重新确认后兑换');
    const bridge = mt.V14_TAP?.bridge;
    if (bridge?.cloudFrozen || bridge?.choiceBusy || bridge?.cloudUncertain ||
        (bridge?.caps?.canCloud && (bridge.initialRead || !bridge.cloudBase)))
      return fail('请先完成云存档同步，再重新兑换');
    if (this._settling || this._unsupportedRun || this._unsupportedSave || this.saveWarning)
      return fail(this.saveWarning || '存档处理中，请稍后再试');
    const current = this.data;
    const receipts = current.giftReceipts === undefined ? [] : current.giftReceipts;
    if (!Array.isArray(receipts)) return fail('领取记录异常，请联系开发者');
    if (receipts.includes(receipt)) return fail('这份奖励已经领取过了');
    try {
      if ((window.MT.SaveStorage || localStorage).getItem('mt_v14_2_meta_v1') !== (this._lastGood ?? null))
        return fail('存档已发生变化，请重新进入游戏');
    } catch (_) { return fail('本机存储不可用，请稍后再试'); }
    if (!Number.isSafeInteger(current.orbs) || current.orbs < 0 || !Number.isSafeInteger(current.orbs+amount))
      return fail('宝珠记录异常，请联系开发者');
    if (!this.commitReward({orbs:current.orbs+amount,giftReceipts:[...receipts,receipt]}))
      return fail(this.saveWarning || '保存失败，请检查剩余空间后重试');
    return {ok:true,amount,message:'兑换成功，获得 '+amount+' 宝珠'};
  };
})();
