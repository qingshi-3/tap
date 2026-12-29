// node tools/check-shop-services.cjs [本地静态服务端口] [可选报告目录]
// 固定章节、阵容、余额和战斗胜负，实际运行商店、局内存档、跨层结算和消费逻辑。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const url = 'http://127.0.0.1:' + Number(process.argv[2] || 29376) + '/';
const out = process.argv[3];
const log = [];
function pass(test, data = {}) {
  log.push({test, ...data});
  console.log('PASS', test, JSON.stringify(data));
}

async function check(browser) {
  const ctx = await browser.newContext({viewport:{width:844,height:390}, isMobile:true,
    hasTouch:true, deviceScaleFactor:2, serviceWorkers:'block'});
  await ctx.route('**/*', r => r.request().url().startsWith(url) ? r.continue() : r.abort());
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(15000);
  async function home() {
    await p.goto(url);
    await p.waitForSelector('#btn-title-enter');
    await p.waitForSelector('#boot-preloader', {state:'hidden'});
    await p.evaluate(() => {
      window.a = MT.app;
      window.D = MT.V14_DATA;
      window.goods = () => a.shop.goodsOffers;
      window.packs = () => a.shop.packOffers;
      window.locks = () => [...goods(), ...packs()].filter(o => o.locked);
      window.check = (condition, msg) => { if (!condition) throw Error(msg); };
      window.team = () => a.run.roster.map(h=>h.uid);
      window.setTeam = n => {
        while (team().length < n) a.run.roster.push(D.makeHeroInstance('st_guard'));
        a.run.roster.length = n;
      };
    });
  }
  const goShop = floor => p.evaluate(floor => {
    MT.tips.clear();
    Object.assign(a.run, {wave:floor ? 8 : 4, chapter:floor ? 8 : 4, chaptersCleared:floor ? 8 : 3,
      stage:floor ? 'boss' : 'outpost', lastClearedStage:'boss', gold:500, savedShop:null, savedPack:null,
      endless:floor ? {floor, seed:889123, risk:false} : null});
    setTeam(10);
    if (floor) a.prepareEndlessFloor();
    a.openShop();
  }, floor);
  const stage = async (floor, phase) => {
    await p.waitForFunction(([f, ph])=> a.run?.endless?.floor === f && a.run.phase === ph &&
      (ph === 'shop' ? a.shop : a.battle && !a.busy && a.battle.bossHp > 0), [floor, phase]);
    await p.waitForSelector(phase === 'shop' ? '#tavern-view' : '#battle-view');
    await p.waitForSelector('#scene-transition:visible', {state:'hidden'});
    await p.waitForSelector('#hero-sortie-veil', {state:'hidden'});
  };
  async function nextShop(floor) {
    await p.evaluate(()=>a.startNextWaveBattle());
    await stage(floor,'battle');
    for (let i = floor; i <= floor + 1; i++) {
      await p.evaluate(()=>{ MT.tips.clear(); a.battle.bossHp = 0; a.finishBattle(true); });
      await p.tap('#endless-next');
      await stage(i + 1, i === floor ? 'battle' : 'shop');
    }
  }
  const snapshot = () => p.evaluate(()=>({
    gold:a.run.gold, roster:team(), paid:a.run.dismissalsPaid || 0,
    dismissed:!!a.shop.dismissed, saved:a._serializeShopState(), reservation:a.run.shopReservation
  }));
  async function reload(floor) {
    const before = await snapshot();
    await home();
    await p.tap('#btn-title-resume');
    await stage(floor,'shop');
    assert.deepEqual(await snapshot(), before, '续局还原储存的货架和财产');
  }
  async function touchShop(width, height) {
    await p.setViewportSize({width, height});
    await p.evaluate(()=>{ a.run.contracts = ['c_extra_shelf']; delete a.run.dismissalsPaid; });
    await goShop(11);
    await p.evaluate(()=>document.fonts.ready);
    await p.waitForTimeout(560);
    const shot = async name => {
      if (!out) return;
      await p.waitForTimeout(300);
      await p.screenshot({path:path.join(out,width+'-'+name+'.png')});
    };
    const bounds = async selector => {
      const box = await p.locator(selector).boundingBox();
      assert(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= width + .5 &&
        box.y + box.height <= height + .5, selector+' 超出视口 '+JSON.stringify(box));
      return box;
    };
    const lock = async (selector, expected) => {
      await bounds(selector);
      await p.tap(selector);
      const btn = p.locator('#shop-detail-popover .shop-lock-btn');
      await btn.waitFor({state:'visible'});
      assert.equal(await btn.innerText(), expected);
      await bounds('#shop-detail-popover');
      await bounds('#shop-detail-popover .shop-lock-btn');
      if (expected === '锁到下店' && width === 667) await shot('第五格详情');
      await btn.tap();
      await btn.waitFor({state:'hidden'});
    };
    const fifth = '[data-buyg="4"].is-premium', pack = '[data-pack-idx="0"]';
    const box = await bounds(fifth);
    const edge = Math.round(box.x + box.width);
    assert.equal(await p.locator('[data-buyg]').count(), 5);
    await lock(fifth,'锁到下店');
    assert.equal(await p.locator(fifth+'.shop-held').count(),1);
    assert.equal(await p.evaluate(()=>locks().length === 1 && locks()[0].premium),true);
    const chain = await p.locator(fifth+'.shop-held canvas.shop-chain').count();
    assert.equal(chain, 2);
    assert.equal(await p.locator('#shop-lock-hint').evaluate(el=>el.scrollWidth <= el.clientWidth), true, '锁定提示截断');
    await p.waitForTimeout(360);
    await shot('高价锁定');
    await lock(pack,'换锁此件');
    assert.equal(await p.locator(pack+'.shop-held').count(),1);
    assert.equal(await p.locator('.shop-held').count(),1);
    assert.equal(await p.evaluate(()=>locks().length === 1 && locks()[0] === packs()[0]), true);
    await p.waitForTimeout(600);
    assert.equal(await p.locator(pack+'.shop-held canvas.shop-chain').count(),2);
    assert.equal(await p.locator('canvas.shop-chain').count(),2);
    if (width === 844) await shot('换锁卡包');
    await lock(pack,'解除锁定');
    assert.equal(await p.locator('.shop-held').count(),0);
    await p.waitForTimeout(600);
    const remaining = await p.locator('canvas.shop-chain').count();
    assert.equal(remaining,0);
    assert.equal(await p.evaluate(()=>!locks().length && a.run.gold === 500 && !a.activePackState), true);
    const uid = await p.evaluate(()=>team()[1]);
    const choose = async () => {
      await bounds('#shop-dismiss');
      await p.tap('#shop-dismiss');
      await bounds('#dismiss-dialog section');
      assert.equal(await p.isDisabled('#dismiss-confirm'),true);
      await p.tap('[data-dismiss-index="1"]');
      assert.equal(await p.getAttribute('[data-dismiss-index="1"]', 'aria-pressed'), 'true');
      assert.equal(await p.isEnabled('#dismiss-confirm'),true);
      await bounds('#dismiss-cancel');
      await bounds('#dismiss-confirm');
    };
    await choose();
    await p.tap('#dismiss-cancel');
    assert.equal(await p.evaluate(uid=>team()[1] === uid && team().length === 10 && a.run.gold === 500 && !a.shop.dismissed,uid), true);
    await choose();
    await shot('删卡确认');
    await p.tap('#dismiss-confirm');
    assert.equal(await p.locator('#dismiss-dialog').count(),0);
    assert.equal(await p.isDisabled('#shop-dismiss'),true);
    assert.equal(await p.evaluate(uid=>!team().includes(uid) && team().length === 9 && a.run.gold === 450 &&
      a.run.dismissalsPaid === 1 && a.shop.dismissed,uid),true);
    pass('触屏第5格强化锁定、换锁卡包、解锁检查锁链，选第2张取消及确认删卡', {width,height,edge,chain,remaining,gold:450,team:9});
  }
  try {
    await home();
    await p.evaluate(() => {
      a.meta.skipTutorial();
      a.meta.data.tipsOff = true;
      a.startNewRun('hero_01', true);
    });
    await p.locator('#expedition-choice [data-expedition-id]').first().tap();
    await p.waitForFunction(()=>a.battle && !a.busy);
    await p.waitForSelector('#hero-sortie-veil', {state:'hidden'});
    for (const [w,h] of [[667,375],[1024,768],[844,390]]) await touchShop(w,h);
    await p.evaluate(()=>{
      a.run.contracts = [];
      delete a.run.dismissalsPaid;
      a.run.pendingSkipTags = ['tag_big_pack'];
    });
    await goShop(0);
    const noServices = async () => {
      assert.equal(await p.locator('#shop-dismiss:visible').count(), 0);
      await p.evaluate(()=>{
        check(goods().length === 3 && !goods().some(o=>o.premium), '提前出现高价强化');
        a.dismissForGold(team()[0]);
        check(team().length === 10 && a.run.gold === 500, '提前付费删卡');
      });
    };
    await noServices();
    pass('主线未开放无尽服务，秘宝及付费包换锁、解锁、刷新、实购，赠包和已售品拒锁', await p.evaluate(()=>{
      check(packs()[0].free, '大包券未生效');
      a.toggleShopLock('pack', 0);
      check(!locks().length, '免费包可被锁定');
      const idx = goods().findIndex(o=>o.kind === 'relic');
      const relic = goods()[idx];
      a.toggleShopLock('goods', idx);
      check(locks().length === 1 && relic.locked, '秘宝锁定失败');
      a.toggleShopLock('pack', 1);
      check(locks().length === 1 && packs()[1].locked && !relic.locked, '卡包换锁失败');
      a.toggleShopLock('pack', 1);
      check(!locks().length && a.run.gold === 500, '解锁失败或锁定扣费');
      a.toggleShopLock('goods', idx);
      const refresh = a.shop.rerollCost;
      a.shop.freeRerollLeft = 0;
      a.rerollShop();
      const pos = goods().findIndex(o=>o.locked);
      check(goods()[pos]?.tpl.id === relic.tpl.id && goods().length === 3, '刷新丢失锁定秘宝');
      check(goods().filter(o=>o.tpl.id === relic.tpl.id).length === 1, '刷新重复出现锁定秘宝');
      const price = a.getGoodsOfferCost(goods()[pos]);
      a.buyGoodsOffer(pos);
      a.toggleShopLock('goods', pos);
      check(!locks().length && !a.run.shopReservation && goods()[pos].sold && a.run.relics.some(r=>r.id === relic.tpl.id), '已售秘宝仍可锁');
      check(a.run.gold === 500 - refresh - price, '秘宝或刷新价格有误');
      return {relic:relic.tpl.id, refresh, price, gold:a.run.gold};
    }));

    pass('主线0G可锁半价秘宝，支付失败保留，下店恢复原价并占原货架一格', await p.evaluate(()=>{
      const idx = goods().findIndex(o=>o.kind === 'relic' && !o.sold);
      const relic = goods()[idx];
      const price = a.relicCost(relic.tpl);
      relic.halfPrice = true;
      a.run.gold = 0;
      a.toggleShopLock('goods', idx);
      a.buyGoodsOffer(idx);
      check(relic.locked && !relic.sold && a.run.gold === 0, '0G锁定或余额不足保留失败');
      Object.assign(a.run, {stage:'boss', lastClearedStage:'outpost', savedShop:null});
      a.openShop();
      const held = locks()[0];
      check(goods().length === 3 && held?.carried && held.tpl.id === relic.tpl.id && !held.halfPrice &&
        a.getGoodsOfferCost(held) === price, '半价秘宝跨店原价及占格失效');
      return {relic:held.tpl.id, price, gold:a.run.gold};
    }));
    await goShop(9);
    await noServices();
    assert.equal(await p.evaluate(()=>goods().some(o=>o.carried)), false, '到期秘宝错误跨店');
    const ordinary = await p.evaluate(()=>{
      const tpl = D.SLOT_UPGRADES[0], modId = D.rollSlotMod(tpl.id).id;
      goods()[0] = {kind:'slot', slotId:tpl.id, modId, tpl, sold:false};
      a.toggleShopLock('goods', 0);
      check(goods()[0].locked, '普通强化锁定失败');
      const base = a.getGoodsOfferCost(goods()[0]);
      a.run.slotLevels[tpl.id] = (a.run.slotLevels[tpl.id] || 1) + 1;
      a._saveShopState();
      return {slot:tpl.id, modId, base};
    });
    await reload(9);
    assert.equal(await p.evaluate(()=>locks()[0]?.modId), ordinary.modId);
    await nextShop(9);
    pass('无尽9→11层，普通强化跨店、按购买时等级定价', await p.evaluate(({slot, modId, base})=>{
      const idx = goods().findIndex(o=>o.carried);
      const old = goods()[idx];
      check(old?.locked && !old.premium && old.modId === modId && old.slotId === slot, '普通强化跨店内容变更');
      check(goods().length === 4 && goods().at(-1).premium, '普通锁定占格有误');
      check(a.getGoodsOfferCost(old) === base + 1, '锁定的强化未按当前等级定价');
      a.toggleShopLock('goods', idx);
      check(!locks().length, '跨店锁定无法主动放弃');
      a.toggleShopLock('goods', idx);
      check(!locks().length, '跨店到期物被再次锁定');
      return {slot, modId, base, now:a.getGoodsOfferCost(old)};
    }, ordinary));
    const premium = await p.evaluate(()=>{
      const first = goods().at(-1);
      a.rerollShop();
      const next = goods().at(-1);
      check(next.premium && next.kind === 'slot' && next.slotId !== first.slotId, '高价强化未随货架换新');
      a.toggleShopLock('goods', goods().length - 1);
      a.rerollShop();
      check(goods().at(-1) === next && next.locked, '刷新丢失高价锁定');
      const oldPlay = a.playRewardedAd, oldCommit = a._commitReroll;
      try {
        a.playRewardedAd = (opts, grant)=>grant(false);
        const old = goods();
        a._commitReroll = ()=>false;
        a.handleShopAdReroll();
        check(old === goods() && a.run.adShopRerollLeft === 1, '广告提交失败未回滚');
        a._commitReroll = oldCommit;
        a.handleShopAdReroll();
        check(old !== goods() && a.run.adShopRerollLeft === 0 && goods().at(-1) === next, '广告换货后高价锁丢失');
      } finally {
        a.playRewardedAd = oldPlay;
        a._commitReroll = oldCommit;
      }
      return {first:first.slotId, slot:next.slotId, modId:next.modId};
    });
    pass('无尽11层高价强化的金币刷新、锁定和广告回滚、提交', premium);
    pass('无尽11层首次付费删卡、余额及8人下限、同店限次、行商金囊', await p.evaluate(()=>{
      const r = a.run;
      setTeam(8);
      a.dismissForGold(team()[0]);
      check(team().length === 8 && !r.dismissalsPaid, '突破8人下限');
      setTeam(10);
      const keep = team().slice(0,-1), target = team().at(-1);
      r.gold = 49;
      a.dismissForGold(target);
      check(r.gold === 49 && team().length === 10 && !r.dismissalsPaid, '不足50仍扣费');
      r.gold = 50;
      a.dismissForGold('missing_uid');
      check(r.gold === 50 && team().length === 10, '无效目标消耗余额');
      r.relics = [D.makeRelicInstance(D.RELICS.find(t=>t.id === 'r_spend_scale'))];
      a.dismissForGold(target);
      check(team().join() === keep.join() && r.gold === 0 && r.dismissalsPaid === 1 && a.shop.dismissed, '首次删卡扣款、对象或次数错误');
      const atk = r.relics[0].state['攻'];
      check(atk === 40, '未按正常消费结算行商金囊');
      r.gold = 500;
      a.dismissForGold(team()[0]);
      check(r.gold === 500 && r.dismissalsPaid === 1 && team().length === 9, '同店重复消费');
      a._saveShopState();
      return {spent:50, count:r.dismissalsPaid, team:team().length, atk};
    }));
    await reload(11);
    assert.deepEqual(await p.evaluate(()=>[a.shop.dismissed, locks()[0]?.modId]), [true, premium.modId]);
    await nextShop(11);
    await reload(13);
    pass('无尽13层到期件刷新保留，按原价+20购买，扣款下限及限购', await p.evaluate(({slot, modId})=>{
      const r = a.run, before = r.gold;
      a.dismissForGold(team()[0]);
      check(r.gold === before && !a.shop.dismissed && r.dismissalsPaid === 1 && team().length === 9, '第二次删卡提前开放');
      a.rerollShop();
      const extra = goods().at(-1), idx = goods().length - 1;
      check(goods().length === 4 && extra.premium && extra.slotId === slot && extra.modId === modId &&
        extra.carried && extra.locked && !r.shopReservation, '跨店锁定的高价强化内容或占格有误');
      const lv = r.slotLevels[slot] || 1, price = a.getGoodsOfferCost(extra);
      check(price === D.getSlotUpgradeCost(slot, lv) + 20, '高价强化溢价错误');
      r.gold = price - 1;
      a.buyGoodsOffer(idx);
      check(!extra.sold && extra.locked && r.gold === price - 1, '差1G购买仍成功');
      r.gold = price;
      a.buyGoodsOffer(idx);
      check(r.gold === 0 && extra.sold && !locks().length && r.slotLevels[slot] === lv + 1 &&
        r.slotMods[slot].at(-1) === modId, '高价强化交易出错');
      r.gold = 200;
      a.buyGoodsOffer(idx);
      check(r.gold === 200 && r.slotLevels[slot] === lv + 1, '已售强化重复购买');
      a.rerollShop();
      check(!goods().some(o=>o.premium && !o.sold), '刷新绕过高价强化限购');
      return {slot, modId, price, level:r.slotLevels[slot]};
    }, premium));
    await reload(13);
    const pack = await p.evaluate(()=>{
      a.rerollShop();
      check(!goods().some(o=>o.premium && !o.sold), '读档刷新绕过限购');
      const p = {packId:'pack_hero', idx:0, sold:false, free:false, contents:a._rollPackContents('pack_hero')};
      packs()[0] = p;
      a.toggleShopLock('pack', 0);
      check(p.locked && !a.activePackState, '锁定导致提前开包');
      return p.contents;
    });
    await nextShop(13);
    await reload(15);
    const carried = await p.evaluate(()=>packs().find(o=>o.carried));
    assert.deepEqual(carried.contents, pack, '存档或跨店重抽卡包');
    pass('无尽13→15层锁定卡包内容保留，实付开包、重复点击和失效', await p.evaluate(()=>{
      check(packs().length === 3 && goods().length === 4 && !goods().at(-1).sold, '跨店卡包或高价强化格数错误');
      const idx = packs().findIndex(o=>o.carried), pack = packs()[idx];
      check(pack.locked && !pack.free && pack.idx === idx && pack.packId === 'pack_hero', '卡包状态未保留');
      const price = a.getPackCost(D.PACKS.find(o=>o.id === pack.packId), pack), gold = a.run.gold;
      a.openPack(idx);
      a.openPack(idx);
      a.toggleShopLock('pack', idx);
      check(pack.sold && !locks().length && a.run.gold === gold - price && !a.run.shopReservation, '锁定卡包重复扣款或继续保留');
      check(a.activePackState.instances.map(h=>h.uid).join() === pack.contents.instances.map(h=>h.uid).join(), '开包时重抽内容');
      a._closePackRevealToShop();
      a._saveShopState();
      return {id:pack.packId, price, cards:pack.contents.instances.length};
    }));
    await goShop(21);
    pass('无尽21层第二次删卡100G及8人下限', await p.evaluate(()=>{
      setTeam(9);
      const r = a.run, uid = team()[1];
      r.gold = 99;
      a.dismissForGold(uid);
      check(r.gold === 99 && team().length === 9 && r.dismissalsPaid === 1, '第二次不足100仍扣费');
      r.gold = 100;
      a.dismissForGold(uid);
      check(r.gold === 0 && team().length === 8 && !team().includes(uid) && r.dismissalsPaid === 2, '第二次价格或删卡对象错误');
      return {paid:r.dismissalsPaid, gold:r.gold, team:team().length};
    }));
    await reload(21);
    await goShop(23);
    await p.evaluate(()=>{
      a.dismissForGold(team()[1]);
      check(team().length === 10 && a.run.gold === 500 && a.run.dismissalsPaid === 2, '第三次删卡未限制');
      // 另设一条至第21层尚未消费的存档，同时覆盖扩容货架及赠包冲突。
      delete a.run.dismissalsPaid;
      a.run.contracts = ['c_extra_shelf'];
    });
    await goShop(21);
    await p.evaluate(()=>{
      check(goods().length === 5 && goods().at(-1).premium, '扩充货架格数错误');
      a.dismissForGold(team()[0]);
      a.dismissForGold(team()[0]);
      check(a.run.gold === 450 && a.run.dismissalsPaid === 1 && team().length === 9, '囤积后一次扣两次或首次扣100');
      a.toggleShopLock('pack', 0);
      a.run.pendingSkipTags = ['tag_big_pack'];
    });
    await goShop(23);
    await p.evaluate(()=>{
      check(packs().length === 3 && packs()[0].free && packs().some(o=>o.carried && !o.free), '保留包覆盖了赠包');
      a.dismissForGold(team()[0]);
      check(a.run.gold === 400 && a.run.dismissalsPaid === 2 && team().length === 9, '存下的第二次删卡无法消费');
    });
    await goShop(25);
    assert.equal(await p.evaluate(()=>[...goods(), ...packs()].some(o=>o.carried || o.locked)), false);
    pass('第三次拒绝，未用次数可存，每店限一次，扩充货架、免费赠包和自然到期');
    // 旧版本无尽存档没有高价位，且可能已经付钱开包、尚未选完。
    const oldPack = await p.evaluate(()=>{
      delete a.run.dismissalsPaid;
      packs()[0] = {idx:0, packId:'pack_hero', free:false, sold:false, contents:a._rollPackContents('pack_hero')};
      a.openPack(0);
      const saved = a.run.savedShop;
      saved.goodsOffers = saved.goodsOffers.filter(o=>!o.premium);
      delete saved.dismissed;
      for (const o of [...saved.goodsOffers, ...saved.packOffers]) {
        delete o.premium;
        delete o.carried;
        delete o.locked;
      }
      a.meta.saveActiveRun(a.run);
      return {gold:a.run.gold, ids:a.run.savedPack.instances.map(h=>h.uid), slots:saved.goodsOffers.length};
    });
    await home();
    await p.tap('#btn-title-resume');
    // 恢复开包界面时商店位于遮罩下，等待局内状态即可。
    await p.waitForFunction(()=>a.run?.endless?.floor === 25 && a.run.phase === 'shop' && a.shop);
    pass('旧无尽档补高价位，保留已付费待选卡包，开包期间禁止删卡或换锁', await p.evaluate(({gold, ids, slots})=>{
      check(goods().length === slots + 1 && goods().at(-1).premium, '旧档未补高价位');
      check(a.run.savedPack && a.activePackState?.instances?.map(h=>h.uid).join() === ids.join(), '旧档补货时丢失已支付的待选卡包');
      const n = team().length;
      a.dismissForGold(team()[0]);
      a.toggleShopLock('goods', 0);
      check(!locks().length && a.run.gold === gold && team().length === n, '开包期间可删卡或换锁');
      return {gold, slots:goods().length, cards:ids.length};
    }, oldPack));
    assert.deepEqual(errors, [], '页面出现脚本错误');
    pass('浏览器脚本无异常');
  } catch (e) {
    if (out) await p.screenshot({path:path.join(out, 'failure.png'), scale:'css'});
    throw e;
  } finally {
    if (errors.length) console.error(errors);
    await ctx.close();
  }
}
(async () => {
  if (out) fs.mkdirSync(out, {recursive:true});
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    await check(browser);
    if (out) {
      fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(log, null, 2)+'\n');
    }
  } finally {
    await browser.close();
  }
})().catch(e=>{ console.error(e); process.exitCode = 1; });
