// 独立 Chrome 上下文。运行方式与 check-tutorial.cjs 一致，PLAYER_SHOTS 可指定截图目录。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright-core');

async function check(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const out = process.env.PLAYER_SHOTS;
  if (out) fs.mkdirSync(out, { recursive: true });
  async function shot(name) {
    if (out) {
      await page.waitForTimeout(570);
      await page.screenshot({ path: out + '/' + name + '.png' });
    }
  }
  await page.route('**/api/**', route => route.abort());
  await page.goto('http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/');
  await page.waitForFunction(() => window.MT?.app);
  await page.evaluate(() => MT.app.startNewRun('hero_01', true));
  await page.waitForFunction(() => MT.app.battle && !MT.app.busy);
  await page.waitForSelector('#hero-sortie-veil', {state:'hidden'});
  await page.evaluate(() => {
    const a = MT.app, b = a.battle, D = MT.V14_DATA;
    MT.tips.clear();
    Object.assign(b, { bossHp:2300, bossMaxHp:2300, bossBreakThreshold:300, round:1, squadHp:14, bossPoison:12 });
    Object.assign(b.bossCfg, { cycle:['weak','heavy'], heavyDmg:35, armor:0, traits:[], bulwarkPct:0 });
    b.hand = ['st_scout','st_blade','st_guard','st_drummer','st_blade','st_app_frost'].map(id => D.makeHeroInstance(id));
    b.slots = b.hand.slice(0, 3);
    a.prepareBossIntent();
    a.syncBattleUI();
  });
  const metrics = page.locator('.v14-fc-metrics');
  assert.match(await metrics.innerText(), /反击/);
  assert.doesNotMatch(await page.evaluate(() => MT.app.battle.intent.label), /不攻击/);
  await shot('反击预估');
  // 故意留下缺口，验证最终受到的伤害、战败原因和直接结算按钮。
  await page.evaluate(() => {
    const a = MT.app, b = a.battle;
    b.squadHp = 5;
    b.round = MT.V14_DATA.HARD_ROUND_CAP;
    b.bossCfg.cycle = ['multi'];
    b.bossCfg.heavyDmg = 80;
    b.hitCount = 0;
    a.prepareBossIntent();
    a.syncBattleUI();
    a.battleStage.setSpeed(5);
  });
  assert.match(await page.locator('#bt-round-text').innerText(), /最后一回合/);
  assert.match(await metrics.innerText(), /致命/);
  const incoming = await page.evaluate(() => MT.app.battleStage.bossIntent.dmg);
  assert((await metrics.innerText()).includes('来袭 ' + incoming));
  await page.click('#btn-bt-strike');
  const review = page.locator('#payout-modal .po-loss-review');
  await review.waitFor();
  assert((await review.innerText()).includes('连斩 ' + incoming));
  assert.match(await review.innerText(), /剩 5 血/);
  await shot('战败复盘');
  assert(await page.locator('#po-next-btn').isVisible());
  await page.evaluate(() => {
    const a = MT.app, D = MT.V14_DATA;
    a._closePayoutModal();
    Object.assign(a.run,{wave:5, stage:'boss', gold:17, squadHp:48, savedShop:null});
    a.openShop();
    a.shop.goodsOffers[0] = { kind:'relic', tpl:D.RELICS.find(r=>r.id==='r_duo_venomknife'), sold:false };
    a.renderShop();
  });
  await page.click('#boss-bounty-panel');
  const pop = page.locator('#shop-detail-popover');
  assert.match(await pop.innerText(), /循环/);
  assert.match(await pop.innerText(), /首击基数/);
  await shot('商店情报');
  await page.click('[data-buyg="0"]');
  assert.match(await pop.innerText(), /没有飞刀/);
  await page.evaluate(() => {
    MT.app.closeShopInspector();
    MT.app.run.roster.push(MT.V14_DATA.makeHeroInstance('t_disc_knife'));
  });
  await page.click('[data-buyg="0"]');
  assert.match(await pop.innerText(), /青刃绯披风/);
  await shot('秘宝搭配');
  const details = await page.evaluate(() => {
    const a = MT.app, D = MT.V14_DATA;
    a.closeShopInspector();
    const instances = ['u_poi_miasma','t_sac_devour','u_core_executioner','t_frz_lord','c_grand_drummer','t_hnd_steel'].map(id => D.makeHeroInstance(id));
    a.activePackState = { type:'hero', instances, packId:'pack_hero_deluxe', cost:6, pack:{name:'精选招募包'} };
    a._openPackReveal(true);
    return D.SHOP_HEROES.map(x => a._recruitNote(D.makeHeroInstance(x.id)));
  });
  assert(details.length > 90 && details.every(x => !/undefined|NaN|null/.test(x)));
  const flip = page.locator('.pr-foot [data-act=all]');
  await page.waitForFunction(() => MT.app.packReveal.phase === 'dealt');
  await flip.click();
  await page.waitForFunction(() => MT.app.packReveal.phase === 'pick');
  await page.waitForTimeout(1050);
  const notes = await page.locator('.pr-build-note').allTextContents();
  assert.equal(notes.length, 6);
  ['挂毒','右边','易伤','清冰','中间','留在手里'].forEach((t,i) => assert(notes[i].includes(t)));
  await shot('选牌搭配');
  // 在同一个开包容器里测所有队员的实际文字排版，包含行内关键字、号位牌和铭文徽章。
  const clipped = await page.evaluate(() => {
    const a = MT.app, D = MT.V14_DATA;
    a.packReveal.close();
    const cards = D.SHOP_HEROES.flatMap(x => [
      D.makeHeroInstance(x.id),
      D.makeHeroInstance(x.id, {weaponRune:'w_solar'}),
      D.makeHeroInstance(x.id, {soulSeal:'s_resonance'})
    ]);
    // 使用真实开包排版，让长描述触发立绘与名字同行。
    a.packReveal.open({kind:'hero',cards:cards.map(h => ({tier:D.unitTierCls(h.tier),frontHtml:a._prHeroFront(h)}))});
    const faces = [...document.querySelectorAll('#pr-root .pr-front .v14-card-perk')];
    if (faces.length !== cards.length) throw Error('实际开包数量有误');
    const ids = faces.flatMap((el, i) => {
      const flow = el.querySelector('.v14-perk-flow');
      return (flow.offsetHeight > el.clientHeight || flow.scrollWidth > el.clientWidth) ? [[cards[i].tplId,cards[i].weaponRune || cards[i].soulSeal,flow.offsetHeight,el.clientHeight]] : [];
    });
    a.packReveal.close();
    return ids;
  });
  assert.deepEqual(clipped, []);
  assert.deepEqual(errors, []);
  console.log('✓ 反击与连斩预估、回合上限、战败复盘、首领招式、秘宝搭配、招募选牌', details.length, '张 × 原卡、曜金刃、共鸣印');
}
(async () => {
  const browser = await chromium.launch({headless:true, channel:'chrome'});
  try { await check(await browser.newPage({viewport:{width:1280,height:720}})); }
  finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
