#!/usr/bin/env node
// node tools/check-inlay-confirm.cjs <dist 目录>，需要 playwright-core 和本机 Chrome。
'use strict';
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const entry = pathToFileURL(resolve(process.argv[2] || 'dist', 'index.html'));
const grid = '#pack-target-grid';
const confirm = '#btn-pack-target-confirm';
const preview = '#pack-target-preview';
const card = '#pr-root .pr-card[data-i="0"]';
const target = i => `${grid} [data-hidx="${i}"]`;

async function test(browser, touch, kind) {
  const device = touch ? 'touch' : 'desktop';
  const ctx = await browser.newContext({
    isMobile: touch, hasTouch: touch, serviceWorkers: 'block', deviceScaleFactor: touch ? 2 : 1,
    viewport: touch ? {width: 844, height: 390} : {width: 1280, height: 720}
  });
  const errors = [];
  try {
    await ctx.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(e.message));
    p.setDefaultTimeout(12000);
    if (touch) {
      const cdp = await ctx.newCDPSession(p);
      await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
    }
    const press = selector => p.locator(selector)[touch ? 'tap' : 'click']();
    const phase = name => p.waitForFunction(name => MT.app.packReveal.phase === name, name);
    const state = () => p.evaluate(() => ({
      open: Boolean(MT.app.activePackState), applied: window.inlay.applied,
      roster: MT.app.run.roster.map(h => [h.uid, h.atk, h.weaponRune, h.soulSeal, h.unitMods || []])
    }));
    const picked = () => p.locator(grid + ' [data-hidx].is-picked')
      .evaluateAll(cards => cards.map(c => Number(c.dataset.hidx)));
    const unselected = async () => {
      await p.locator(confirm).waitFor({state:'visible'});
      assert(await p.locator(confirm).isDisabled(), '未选队员就允许确认');
      assert.deepEqual(await picked(), [], '重选时残留目标');
    };
    await p.goto(entry.href + (touch ? '?perf=low' : ''));
    await p.waitForSelector('#boot-preloader.hidden', {state:'attached'});
    const fixture = await p.evaluate(kind => {
      const a = MT.app, D = MT.V14_DATA, rune = kind === 'inscription';
      a.tap = null;
      Object.assign(a.meta.data, {tutorialDone:true, tipsOff:true});
      a.startNewRun('hero_01');
      document.querySelector('.exp-card').click();
      a.run.roster = D.SHOP_HEROES.slice(0, 20).map(h => D.makeHeroInstance(h.id));
      Object.assign(a.run, {stage:'boss', lastClearedStage:'outpost', gold:99});
      a.openShop();
      const pack = D.PACKS.find(x => x.id === 'pack_' + kind);
      const choices = rune ? D.INSCRIPTIONS : D.UNIT_UPGRADES;
      const first = choices.find(x => x.id === (rune ? 'w_hone' : 'uu_atk'));
      const picks = [first, ...choices.filter(x => x !== first).slice(0, 2)];
      const old = D.getInscription('w_iron');
      if (rune) D.equipInscriptionOnHero(a.run.roster[5], old);
      const data = window.inlay = {applied:[], timings:[], warmed:[], initialized:[]};
      const load = MT.FrostArt.load;
      MT.FrostArt.load = function (id, ...args) {
        if (!data.start) data.warmed.push(id);
        return load.call(this, id, ...args);
      };
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (...args) {
        const target = this.closest('#pack-target-grid [data-hidx]');
        if (target) data.initialized.push(Number(target.dataset.hidx));
        return getContext.apply(this, args);
      };
      const action = rune ? 'equipInscriptionOnHero' : 'applyUnitUpgradeToHero';
      const apply = D[action];
      D[action] = function (h, ...args) {
        // 强化预览会在副本上计算数值，仅统计对真实队员的写入。
        const index = a.run.roster.indexOf(h);
        if (index >= 0) data.applied.push(index);
        return apply.call(this, h, ...args);
      };
      a.activePackState = {type:kind, packId:pack.id, pack, cost:pack.cost, picks};
      a._openPackReveal(true);
      const pick = a.packReveal._pick;
      a.packReveal._pick = function (...args) {
        data.start = performance.now();
        return pick.apply(this, args);
      };
      const method = rune ? 'selectInscriptionTarget' : 'selectUnitUpgradeTarget';
      const build = a[method];
      a[method] = function (...args) {
        const start = data.start, t = performance.now();
        const result = build.apply(this, args);
        const buildMs = performance.now() - t;
        requestAnimationFrame(() => requestAnimationFrame(() => data.timings.push({
          buildMs: +buildMs.toFixed(1), pickToTwoFramesMs: +(performance.now() - start).toFixed(1)
        })));
        return result;
      };
      return {old:old.short, delta:rune ? D.INS_NUM.honeAtk : first.fx.atk, id:first.id};
    }, kind);
    const before = await state();
    assert.equal(before.roster.length, 20);
    if (kind === 'inscription') assert.equal(before.roster[5][2], 'w_iron');
    await phase('dealt');
    await press('#pr-root [data-act=all]');
    await phase('pick');
    // 记录开包卡的实际点击位置，切页后在同一坐标再点一次，复现手滑。
    await p.locator(card).click({trial:true});
    const box = await p.locator(card).boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const hit = () => touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y);
    await hit();
    await p.waitForFunction(() => inlay.timings.length === 1);
    await unselected();
    const art = await p.evaluate(() => ({warmed:inlay.warmed, initialized:inlay.initialized}));
    assert(art.warmed.length <= 8, '预热超出首两行');
    assert(!art.initialized.includes(19), '屏外卡片过早初始化');
    const under = await p.evaluate(([x, y]) =>
      document.elementFromPoint(x, y)?.closest('[data-hidx]')?.dataset.hidx ?? null, [x, y]);
    await hit();
    assert.deepEqual(await state(), before, '原位置连点误消耗了卡包');
    const choose = async i => {
      await press(target(i));
      assert.deepEqual(await picked(), [i], '预览应只高亮当前目标');
      assert(await p.locator(confirm).isEnabled());
      const name = await p.locator(target(i) + ' .v14-card-name').innerText();
      const text = await p.locator(preview).innerText();
      assert(text.includes(name), `预览未显示当前队员 ${name}，实际为 ${text}`);
      if (kind === 'inscription' && i === 5) assert(text.includes(fixture.old), '预览未注明将被覆盖的铭文');
      assert.deepEqual(await state(), before, '预览阶段写入了队员或消耗卡包');
    };
    await choose(under === '0' ? 1 : 0);
    await choose(5);
    await press('#btn-pack-target-back');
    await p.locator(card).waitFor({state:'visible'});
    assert.deepEqual(await state(), before, '返回重选后状态变化');
    await press(card);
    await p.waitForFunction(() => inlay.timings.length === 2);
    await unselected();
    const scrolled = await p.locator(grid).evaluate(el => {
      el.scrollTop = el.scrollHeight;
      return el.scrollTop;
    });
    assert(scrolled > 0, '未覆盖长列表滚动场景');
    await p.locator(target(19) + ' canvas[data-frost-ready="1"]').waitFor({state:'visible'});
    assert(await p.evaluate(() => inlay.initialized.includes(19)), '屏外队员滚入后没有挂载');
    await choose(19);
    await choose(5);
    const center = await p.locator(confirm).boundingBox();
    const cx = center.x + center.width / 2, cy = center.y + center.height / 2;
    const confirmAtPoint = () => touch ? p.touchscreen.tap(cx, cy) : p.mouse.click(cx, cy);
    await confirmAtPoint();
    await p.waitForFunction(() => !MT.app.activePackState);
    const stage = await p.evaluate(() => [MT.app.run.stage, MT.app.run.gold, MT.app.run.wave]);
    await confirmAtPoint();
    assert.deepEqual(await p.evaluate(() => [MT.app.run.stage, MT.app.run.gold, MT.app.run.wave]), stage);
    assert(await p.locator('#market-main-stage').isVisible(), '确认后连点误入下一关');
    // 重复触发原确认控件，检查已关闭的卡包没有残留生效回调。
    await p.locator(confirm).evaluate(btn => btn.click());
    const expected = structuredClone(before);
    expected.open = false;
    expected.applied.push(5);
    expected.roster[5][1] += fixture.delta;
    if (kind === 'inscription') expected.roster[5][2] = fixture.id;
    else expected.roster[5][4].push(fixture.id);
    assert.deepEqual(await state(), expected, '只允许给最终选中的队员生效一次');
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({device, kind, repeatedTapTarget:under, warmed:art.warmed.length, ok:true,
      timings:await p.evaluate(() => inlay.timings)}));
  } catch (err) {
    console.error(device, kind, errors);
    throw err;
  } finally {
    await ctx.close();
  }
}

(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    for (const touch of [true, false]) {
      for (const kind of ['inscription', 'upgrade']) await test(browser, touch, kind);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
