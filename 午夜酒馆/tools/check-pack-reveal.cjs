#!/usr/bin/env node
// 启动本地静态服务后，PACK_SHOTS=/tmp/pack node tools/check-pack-reveal.cjs [端口]
// 固定招募内容，使用真实开包和入队流程。每个设备独立存档，隔离外部请求和对局上报。
'use strict';
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { chromium } = require('playwright-core');
const base = 'http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/';
const shots = process.env.PACK_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

async function test(browser, touch) {
  const device = touch ? 'touch' : 'desktop';
  const ctx = await browser.newContext({
    serviceWorkers: 'block', hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1,
    viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 }
  });
  await ctx.route('**/*', route => {
    const url = route.request().url();
    return url.startsWith(base) && !url.includes('/api/') ? route.continue() : route.abort();
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on('pageerror', err => errors.push(err.message));
  p.on('response', res => {
    if (res.status() >= 400 && /\.(png|webp|svg|js|css|ogg|mp3)(\?|$)/i.test(res.url()))
      errors.push(res.status() + ' ' + res.url());
  });
  const shot = async name => {
    if (shots) await p.screenshot({path: shots + '/' + device + '-' + name + '.png', scale: 'css'});
  };
  const card = i => '.pr-card[data-i="' + i + '"]';
  const press = selector => p.locator('#pr-root ' + selector)[touch ? 'tap' : 'click']();
  const phase = name => p.waitForFunction(name => MT.app.packReveal.phase === name, name);
  const roster = () => p.evaluate(() => MT.app.run.roster.map(h => h.uid));
  const open = async (deluxe, skipSeal = false) => {
    const uid = await p.evaluate(({deluxe, skipSeal}) => {
      const a = MT.app, D = MT.V14_DATA;
      const ids = ['u_core_twinblade', 'u_core_archer', 'u_core_tactician', 'u_core_recruit'];
      // 传说放在缩放行的左缘，检查特效跟位与压轴顺序。
      if (deluxe) ids.unshift('t_frz_lord', 'c_grand_drummer');
      const pack = D.PACKS.find(x => x.id === (deluxe ? 'pack_hero_deluxe' : 'pack_hero'));
      const instances = ids.map(id => D.makeHeroInstance(id));
      a.activePackState = {type: 'hero', instances, packId: pack.id, cost: pack.cost, pack};
      a._openPackReveal(skipSeal);
      return instances[0].uid;
    }, {deluxe, skipSeal});
    if (!skipSeal) {
      await phase('sealed');
      assert(await p.locator('#pr-root [data-act=all]').isDisabled());
      if (shots) await p.waitForTimeout(800);
      await shot(deluxe ? '06-sealed' : '01-sealed');
      await press('.pr-pack');
      if (shots) {
        await phase('burst');
        await p.waitForTimeout(130);
        await shot(deluxe ? '07-burst' : '02-burst');
      }
    }
    await phase('dealt');
    assert(await p.locator('#pr-root [data-act=all]').isEnabled());
    const backs = p.locator('#pr-root .pr-back-art');
    assert.equal(await backs.count(), deluxe ? 6 : 4);
    await backs.evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())));
    const issues = await p.locator('#pr-root .pr-card').evaluateAll(cards => cards.flatMap(el => {
      const r = el.getBoundingClientRect();
      const target = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ||
        !el.contains(target) || el.classList.contains('flipped') ? [el.dataset.i] : [];
    }));
    assert.deepEqual(issues, [], '未翻开的卡牌越界或被遮挡');
    await shot(skipSeal ? '11-reroll' : deluxe ? '08-dealt' : '03-dealt');
    return uid;
  };
  const closed = async () => {
    await phase('idle');
    assert(await p.evaluate(() => {
      const a = MT.app, pr = a.packReveal;
      return !a.activePackState && !pr.opts && !pr.raf && !pr._timers.size &&
        pr.root.classList.contains('hidden') && !document.querySelector('#tavern-view.under-overlay');
    }), '关包后未清理动画或酒馆遮罩');
  };
  const hold = async (i, dragOff) => {
    const box = await p.locator('#pr-root ' + card(i)).boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const cdp = touch && await ctx.newCDPSession(p);
    const finger = (type, dx = 0) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: type === 'touchEnd' ? [] : [{x: x + dx, y}]
    });
    if (touch) await finger('touchStart');
    else { await p.mouse.move(x, y); await p.mouse.down(); }
    await p.waitForSelector('#pr-root ' + card(i) + '.pressing');
    if (dragOff) {
      if (touch) await finger('touchMove', 35);
      else await p.mouse.move(x + 35, y);
    } else {
      await p.waitForTimeout(350);
      await shot('04-press');
    }
    if (touch) { await finger('touchEnd'); await cdp.detach(); }
    else await p.mouse.up();
    assert.equal(await p.locator('#pr-root .pressing').count(), 0);
  };
  try {
    await p.goto(base);
    await p.waitForFunction(() => window.MT?.app);
    await p.waitForSelector('#boot-preloader', {state:'hidden'});
    await p.evaluate(() => Promise.all(MT.CARD_BACKS.map(back => {
      const img = new Image();
      img.src = back.src;
      return img.decode();
    })));
    await p.evaluate(() => MT.app.startNewRun('hero_01', true));
    await p.locator('#expedition-choice [data-expedition-id]').first()[touch ? 'tap' : 'click']();
    await p.waitForFunction(() => MT.app.battle && !MT.app.busy);
    await p.waitForSelector('#hero-sortie-veil', {state: 'hidden'});
    await p.evaluate(() => {
      const a = MT.app;
      Object.assign(a.run, {wave: 5, stage: 'boss', gold: 17, squadHp: 48, savedShop: null});
      a.openShop();
      MT.tips.clear();
    });
    const before = await roster();
    const gold = await p.evaluate(() => MT.app.run.gold);
    await open(false);
    await hold(1, true);
    assert(await p.evaluate(() => !MT.app.packReveal.flipped.some(Boolean)), '拖出误翻');
    await hold(1, false);
    await p.waitForSelector('#pr-root ' + card(1) + '.revealed');
    assert.equal(await p.locator('#pr-root .revealed.pr-card').count(), 1);
    await shot('05-single');
    // 批量动画未完成即离开，下一包不应继承计时器、选牌或揭晓状态。
    await press('[data-act=all]');
    await press('[data-act=abandon]');
    await closed();
    assert.deepEqual(await roster(), before);
    assert.equal(await p.evaluate(() => MT.app.run.gold), gold + 2);

    const legend = await open(true);
    assert(legend);
    await press(card(3));
    await p.waitForSelector('#pr-root ' + card(3) + '.revealed');
    await press('[data-act=all]');
    await p.waitForSelector('#pr-root ' + card(0) + '.tier-SSS.revealed');
    await shot('09-legend');
    assert.equal(await p.locator('#pr-root .pr-card.revealed').count(), 6, '传说应最后揭晓');
    await phase('pick');
    assert(await p.locator('#pr-root [data-act=all]').isDisabled());
    if (shots) await p.waitForTimeout(650);
    await shot('10-pick');
    await press(card(0));
    await closed();
    assert.deepEqual(await roster(), [...before, legend], '选择传说应只招募该队员一次');

    // 重抽直接发牌，在传说单翻尚未完成时关包，检查延迟回调。
    await open(true, true);
    await press(card(0));
    await press('[data-act=abandon]');
    await closed();
    await p.waitForTimeout(1000);
    await closed();
    assert.deepEqual(await roster(), [...before, legend]);
    assert.deepEqual(errors, []);
    console.log(device, 'OK · 开包、拖出、按住翻牌、部分翻开后全翻、传说压轴、招募、放弃与清理');
  } catch (e) {
    await shot('error').catch(() => {});
    console.error(device, errors);
    throw e;
  } finally { await ctx.close(); }
}

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    await test(browser, false);
    await test(browser, true);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
