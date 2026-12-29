#!/usr/bin/env node
// 本地静态站。UI_SHOTS 可选截图目录，ATLAS_SMOKE=1 两端只抽检每派队员和秘宝。
'use strict';
const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = 'http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/';
const shots = process.env.UI_SHOTS;
if (shots) fs.mkdirSync(shots, {recursive: true});

async function check(browser, touch) {
  const device = touch ? 'touch' : 'desktop';
  const context = await browser.newContext({
    serviceWorkers: 'block', isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1,
    viewport: touch ? {width: 667, height: 375} : {width: 1280, height: 720}
  });
  await context.route('**/*', route => {
    const url = route.request().url();
    return url.startsWith(base) && !url.includes('/api/') ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  const errors = [], overflow = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  page.setDefaultTimeout(11000);
  const click = sel => page.locator(sel)[touch ? 'tap' : 'click']();
  const shot = async name => {
    if (shots) await page.screenshot({path: path.join(shots, device + '-' + name + '.png'), scale: 'css'});
  };
  const gallery = '#frost-gallery ';
  const card = id => '#rm-body [data-frost-entry="' + id + '"]';
  const ids = () => page.locator('#rm-body [data-frost-entry]').evaluateAll(els => els.map(e => e.dataset.frostEntry).sort());
  const save = () => page.evaluate(() => JSON.stringify([MT.app.run, MT.app.battle?.hand, localStorage]));
  let current;
  try {
    await page.goto(base);
    // 可单独验证静音构建，不改变玩家偏好。
    if (process.env.ATLAS_MUTE === '1') {
      await page.waitForFunction(() => window.MT?.app?.audio);
      await page.evaluate(() => { MT.app.audio.bgmMuted = true; });
    }
    await click('#btn-title-hands');
    await page.waitForSelector('[data-atlas-collection]');
    const groups = await page.evaluate(() => {
      const D = MT.V14_DATA;
      return Object.keys(D.THEMES).map(theme => ({
        theme,
        units: D.SHOP_HEROES.filter(h => h.theme === theme).map(h => h.id),
        relics: D.RELICS.filter(r => (r.theme || 'core').split('+').includes(theme)).map(r => r.id)
      }));
    });
    const covers = await page.locator('[data-atlas-collection]').evaluateAll(els => els.map(e => e.dataset.atlasCollection));
    assert.deepEqual(covers.sort(), groups.map(g => g.theme).sort(), '典藏封面与流派数据不符');
    const unique = [...new Set(groups.flatMap(g => [...g.units, ...g.relics]))].sort();
    assert.deepEqual(await ids(), unique, '总览应能进入每名队员、每件秘宝，双流派秘宝仅列一次');
    const before = await save();
    if (shots) { await page.waitForTimeout(530); await shot('overview'); }
    const checked = new Set();
    for (const {theme, units, relics} of groups) {
      current = theme;
      await click('[data-atlas-collection="' + theme + '"]');
      await page.waitForSelector('[data-codex-theme="' + theme + '"].active');
      const expected = [...units, ...relics];
      assert.deepEqual(await ids(), expected.slice().sort(), theme + ' 队员、秘宝或双流派归属不符');
      // 每派至少真实操作一名队员和末行秘宝。桌面额外逐张遍历，双流派从两侧都进一次。
      const first = units[0], last = relics.at(-1);
      const sample = touch || process.env.ATLAS_SMOKE === '1' ? [first, last] : expected;
      for (const id of sample) {
        current = theme + '/' + id;
        const physical = id === first || id === last;
        if (physical) await click(card(id));
        else await page.locator(card(id)).evaluate(e => e.click());
        await page.waitForFunction(id => {
          const g = document.querySelector('#frost-gallery');
          const play = g?.querySelector('[data-play]');
          if (/重新载入|重试/.test(play?.textContent)) throw Error(id + ' 演武资源载入失败');
          return g?.querySelector('[data-frost-ready="1"]')?.dataset.frostId === id && play && !play.disabled;
        }, id);
        const inspect = () => page.evaluate(() => {
          const g = document.querySelector('#frost-gallery');
          const problems = [];
          const rim = g.querySelector('.fg-shatter');
          if (rim && getComputedStyle(rim).pointerEvents !== 'none') problems.push('破框层拦截点击');
          const targets = 'button,.fg-nav,.fg-plate,.fg-rarity,.fg-intro,.fg-title,.fg-demo-head,.fg-bar,[data-log],[data-state]';
          for (const el of g.querySelectorAll(targets)) {
            if (!el.getClientRects().length) continue;
            const r = el.getBoundingClientRect();
            // 卡牌特效画布有意越出卡框。
            if (r.left < -1 || r.top < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1 ||
                (!el.matches('[data-replay]') && (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2))) {
              problems.push((el.className || el.tagName) + ' ' + el.textContent.trim().slice(0, 70));
            }
          }
          if (/undefined|NaN|载入失败/.test(g.textContent)) problems.push('详情出现无效值');
          return {problems, scroll: document.querySelector('#rm-body').scrollTop};
        });
        const info = await inspect();
        if (info.problems.length) overflow.push([current, ...info.problems]);
        if (id === first) {
          await click(gallery + '[data-replay]');
          if (shots) { await page.waitForTimeout(410); await shot(theme); }
          await click(gallery + '[data-play]');
          await page.waitForFunction(() => {
            const btn = document.querySelector('#frost-gallery [data-play]');
            return btn && !btn.disabled && btn.textContent.includes('再演一次');
          });
          assert((await page.innerText(gallery + '[data-log]')).trim(), current + ' 演武缺少结算');
          const final = await inspect();
          if (final.problems.length) overflow.push([current + ' 结算', ...final.problems]);
        }
        if (touch) await click(gallery + '[data-back]');
        else await page.keyboard.press('Escape');
        await page.waitForSelector('#frost-gallery', {state: 'detached'});
        assert.equal(await page.locator('#rm-body').evaluate(el => el.scrollTop), info.scroll, current + ' 返回丢失滚动位置');
        checked.add(id);
      }
      await click('[data-codex-theme="all"]');
      await page.waitForSelector('[data-atlas-collection]');
      console.log(device, theme, units.length, '队员', relics.length, '秘宝，检查', sample.length, '张及演武');
    }
    if (!touch && process.env.ATLAS_SMOKE !== '1') assert.equal(checked.size, unique.length);
    await click('[data-codex-kind="heroes"]');
    assert.deepEqual(await ids(), groups.flatMap(g => g.units).sort());
    await click('[data-codex-kind="relics"]');
    assert.deepEqual(await ids(), [...new Set(groups.flatMap(g => g.relics))].sort());
    for (const kind of ['inscriptions', 'contracts']) {
      await click('[data-codex-kind="' + kind + '"]');
      assert.deepEqual(await ids(), [], kind + ' 串入了队员或秘宝');
    }
    await click('#rm-close-btn');
    assert.ok(await save() === before, '鉴赏影响了对局或本地存档');
    assert.deepEqual(errors, []);
    assert.deepEqual(overflow, [], '排版异常 ' + JSON.stringify(overflow));
    console.log(device, checked.size, '个独立条目，全部流派、演武、筛选与返回通过');
  } catch (e) {
    console.error(device, current, errors, overflow);
    await shot('failure').catch(() => {});
    throw e;
  } finally { await context.close(); }
}
(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    const results = await Promise.allSettled([check(browser, false), check(browser, true)]);
    for (const r of results) if (r.status === 'rejected') throw r.reason;
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
