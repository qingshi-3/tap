// Pure shop rules shared by the client and seeded balance runs.
(function () {
  const floor = r => !r?.isTutorial && !r?.explore && !r?.kings ? r?.endless?.floor || 0 : 0;
  const firstFloor = 11, secondFloor = 21;
  function premium(D, run, offers, previous = []) {
    if (floor(run) < firstFloor) return null;
    const old = previous.find(o => o.premium);
    if (old?.locked || old?.sold) return old;
    const choices = D.SLOT_UPGRADES.filter(u => !offers.some(o => o.slotId === u.id));
    const pool = choices.length > 1 ? choices.filter(u => u.id !== old?.slotId) : choices;
    const tpl = pool[Math.floor(Math.random() * pool.length)];
    if (!tpl) return null;
    return {kind:'slot', premium:true, slotId:tpl.id, modId:D.rollSlotMod(tpl.id).id, tpl, sold:false};
  }
  function dismissal(D, run, shop) {
    const n = floor(run), paid = run.dismissalsPaid || 0;
    const unlocked = Number(n >= firstFloor) + Number(n >= secondFloor);
    const cost = paid ? 100 : 50;
    const reason = paid >= 2 ? '次数已用完' : paid >= unlocked ? (paid ? '21层开放' : '第11层开放')
      : shop.dismissed ? '本店已删卡' : run.roster.length <= D.MIN_DECK ? '至少保留' + D.MIN_DECK + '张'
      : run.gold < cost ? '还差' + (cost - run.gold) + 'G' : '';
    return {cost, available:!reason, reason, unlocked, paid};
  }
  function canLock(run, offer) {
    return !run.isTutorial && !run.kings && !(run.explore && run.wave === 8 && run.stage === 'boss')
      && offer && !offer.sold && !offer.free && (!offer.carried || offer.locked);
  }
  function locked(shop) {
    return [...shop.goodsOffers, ...shop.packOffers].find(o => o.locked && !o.sold);
  }
  function toggle(run, shop, type, idx) {
    const offer = (type === 'goods' ? shop.goodsOffers : type === 'pack' ? shop.packOffers : [])[idx];
    if (!canLock(run, offer)) return false;
    const old = locked(shop);
    if (old) old.locked = false;
    offer.locked = old !== offer;
    reserve(run, shop);
    return true;
  }
  // Prices, coupons and free gifts are local to a shop. Only the item travels.
  function reserve(run, shop) {
    const o = locked(shop);
    if (!o || o.carried) { delete run.shopReservation; return; }
    run.shopReservation = o.packId
      ? {idx:shop.packOffers.indexOf(o), packId:o.packId, contents:o.contents}
      : {idx:shop.goodsOffers.indexOf(o), kind:o.kind, id:o.tpl.id, modId:o.modId, premium:!!o.premium};
  }
  function deliver(D, run, shop) {
    const r = run.shopReservation;
    if (!r) return;
    delete run.shopReservation;
    const flags = {locked:true, carried:true, sold:false};
    if (r.packId) {
      const packs = shop.packOffers;
      const idx = packs[r.idx] && !packs[r.idx].free ? r.idx : packs.findIndex(p => !p.free);
      const pack = D.PACKS.find(p => p.id === r.packId);
      if (idx >= 0 && pack) {
        // 塞拉跨店进化时补足新增的铭文候选，已锁的选项不重抽。
        if (r.contents?.type === 'inscription') {
          const ids = r.contents.pickIds;
          const count = pack.count + Number(!!run.contracts?.includes('c_thick_pack')) + (run.hero?.evoFx?.bonusInscripOption || 0);
          if (count > ids.length) ids.push(...D.rollInscriptionPackIds(run.roster, run.activeThemes, count - ids.length, false, ids, run));
        }
        packs[idx] = {...flags, idx, packId:r.packId, contents:r.contents, free:false};
      }
      return;
    }
    const slot = r.kind === 'slot';
    const tpl = (slot ? D.SLOT_UPGRADES : D.RELICS).find(t => t.id === r.id);
    if (!tpl || (!slot && !run.hero?.evoFx?.allowDupRelics && run.relics.some(o => o.id === r.id))) return;
    shop.goodsOffers.push({...flags, kind:r.kind, tpl, reservedIndex:r.idx,
      ...(slot ? {slotId:r.id, modId:r.modId, premium:r.premium} : {halfPrice:false})});
  }
  window.MT.ShopServices = {premium, surcharge:20, dismissal, canLock, locked, toggle, reserve, deliver};
})();
