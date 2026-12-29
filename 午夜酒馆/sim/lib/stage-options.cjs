'use strict';
const assert = require('node:assert/strict');
const { SimRun } = require('./flow');
const { inventory, profiles } = require('./stage-builds.cjs');
const clone = x => JSON.parse(JSON.stringify(x));

// The purchase history has already paid for the previous shops. Capture the
// first shelf of the last shop before investment, sorting pack picks or rerolls.
// Only the SimRun used for this inventory gets the hook.
function options(G, i, lv, w, atPost, seed) {
  const { D } = G;
  const shopNo = 2 * w - (atPost ? 2 : 1);
  let entry, shelf;
  const methods = { ...G.mainMethods, rollShopOffers(...args) {
    const result = G.mainMethods.rollShopOffers.apply(this, args);
    if (this.run.totalKills === shopNo && !entry) {
      entry = clone(this.run);
      shelf = clone(this.shop);
      // The templates contain factory functions not included in JSON.
      shelf.goodsOffers.forEach((o,k) => { o.tpl = this.shop.goodsOffers[k].tpl; });
    }
    return result;
  }};
  const history = inventory({ ...G, mainMethods: methods }, i, lv, seed, w, !!atPost);
  const spent = history.snapshots.at(-1).spent;
  const rows = [{ run: history.run, label: shopNo ? '默认采购' : '开局选卡', spent }];
  if (!shopNo) return rows;
  const last = history.log.at(-1);
  assert.equal(last.shop, shopNo);
  assert.equal(entry.gold, last.left + last.spent);
  const prior = spent - last.spent;
  const cfg = { ...profiles[i], ascension: lv, ads: false };
  const source = new SimRun(G, cfg);
  source.run = entry;
  source.shop = shelf;
  // Pick by displayed price before looking at recruits. Each branch opens the
  // same sealed pack and chooses exactly one instance with its own inscriptions.
  const packs = shelf.packOffers.flatMap((o,k) => {
    const pk = D.PACKS.find(p => p.id === o.packId);
    return !o.sold && pk.kind === 'hero'
      ? [{ k, name: pk.name, cost: source.getPackCost(pk,o) }] : [];
  });
  const pack = packs.sort((a,b) => a.cost - b.cost)[0];
  const goods = shelf.goodsOffers.flatMap((o,k) => !o.sold && o.kind === 'relic'
    ? [{ k, name: o.tpl.shortName, cost: source.getGoodsOfferCost(o) }] : []);
  const sales = entry.relics.length === entry.maxRelicSlots ? entry.relics : [null];
  const positions = pack ? shelf.packOffers[pack.k].contents.instances.map((_,k) => k) : [];

  function add(pos, good, sale) {
    let price = (pos === null ? 0 : pack.cost) + (good?.cost || 0);
    const refund = sale ? Math.max(2, Math.floor(sale.cost / 2)) : 0;
    if (pos !== null && entry.gold + refund < pack.cost) return;
    const sim = new SimRun(G, cfg);
    sim.run = clone(entry);
    // Purchase methods set sold flags on offers; never share these flags.
    sim.shop = { ...shelf, packOffers: shelf.packOffers.map(o => ({...o})),
      goodsOffers: shelf.goodsOffers.map(o => ({...o})) };
    sim.shop.relicOffers = sim.shop.goodsOffers;
    const parts = [];
    if (sale) {
      assert(sim.sellRelic(sale.uid));
      parts.push('卖' + sale.shortName + '回收' + refund + '金');
    }
    if (pos !== null) {
      const opened = sim.openPack(pack.k);
      assert(opened?.instances[pos]);
      const unit = clone(opened.instances[pos]);
      D.refreshHeroFromTpl(unit);
      const bonus = sim.pickPackHero(unit);
      price -= bonus;
      parts.push(pack.name + '选' + unit.shortName + '（' + pack.cost + '金' + (bonus ? '返' + bonus + '金' : '') + '）');
    }
    if (good) {
      if (sim.run.gold < good.cost) return;
      assert(sim.buyGoodsOffer(good.k));
      parts.push('买' + good.name + '（' + good.cost + '金）');
    }
    const run = sim.run;
    assert.equal(run.gold, entry.gold + refund - price);
    assert(run.gold >= 0 && run.relics.length <= run.maxRelicSlots);
    rows.push({run, label: parts.join('，') || '本店留金', spent: prior + price - refund});
  }
  for (const pos of [null, ...positions]) {
    add(pos, null, null);
    for (const good of goods) for (const sale of sales) add(pos, good, sale);
  }
  return rows;
}
module.exports = { options };
