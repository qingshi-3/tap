// V4 真实无头 Chrome 浏览器全链路 DOM/UI 点击与防死锁验收脚本（零控制台改档）
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright'
);
const base = process.env.BASE_URL ?? 'http://127.0.0.1:5188';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(18000);
page.on('pageerror', (e) => {
  errors.push(e.message);
  console.error('PAGEERROR:', e.stack);
});

const $ = (s) => page.locator(s);
const btn = (name) => page.getByRole('button', { name, exact: true });
const click = (s) => $(s).first().click();

try {
  // 1. 标题页与 V4 图鉴（84 卡 / 26 饰品 / 28 遗物 / 12 流派路线）
  await page.goto(base);
  await $('.title-new').waitFor();
  await btn('图鉴').click();
  assert.equal(await $('.cx-tile').count(), 84, 'V4 单位图鉴应渲染 84 张卡');
  await btn('饰品').click();
  assert.equal(await $('.cx-tile').count(), 26, 'V4 饰品图鉴应渲染 26 件大小饰品');
  await btn('遗物').click();
  assert.equal(await $('.cx-tile').count(), 28, 'V4 遗物图鉴应渲染 28 件遗物');
  await btn('流派').click();
  assert.equal(await $('.cx-tile').count(), 12, 'V4 流派路线图鉴应渲染 12 条路线');
  await click('.cx-back');

  // 2. 开启三幕远征，检查地图顶栏战区与开放/休战流派气泡
  await btn('三幕远征').click().catch(() => {});
  await click('.title-new');
  assert.equal(await $('.hc-slot').count(), 3, '指挥官营地应显示 3 位英雄');
  await btn('疾风骑将').click();
  await btn('开始远征').click();
  await $('.exp-region').waitFor();
  const regionText = await $('.exp-region').innerText();
  assert.equal(regionText.split('/').length, 4, '地图顶栏应显示本局开放的 4 大流派：' + regionText);
  await click('.exp-region');
  await $('.tip .tip-text').first().waitFor();
  const tipText = await $('.tip').innerText();
  assert(tipText.includes('开放') && tipText.includes('休战'), '战区气泡应明示开放 4 派与休战 2 派');

  // 3. 进入第一层战斗整备，检查买牌、点击面板、开战与临场英雄号令预演标签
  await click('.map-node.can');
  await click('.map-go');
  await $('.ep-prep .fight').waitFor();

  // 点击货架第 0 张牌并招募
  await click('.cards .card[data-idx="0"]');
  await click('.ep-acts button.primary');

  // 点击开战进入战场
  await click('.fight');
  await $('.eb-controls button.primary:enabled').last().waitFor({ timeout: 30000 });
  const skillBtn = $('.eb-skill:enabled').first();
  if (await skillBtn.count()) {
    await skillBtn.click();
    const validTargets = await $('.target-valid[data-uid]').count();
    assert(validTargets > 0, '点击英雄技能应高亮至少 1 个合法目标');
    // 再次点击取消选中
    await $('.eb-skill[aria-pressed="true"]').click();
  }

  // 自动打完首战，打开战报弹窗检查排版不溢出，然后点继续回地图
  await btn('自动').click();
  for (let i = 0; i < 200 && !(await btn('继续').count()); i++) {
    const skip = $('.bb-btns .btn:last-child:enabled');
    if (await skip.count()) await skip.click({ timeout: 400 }).catch(() => {});
    await page.waitForTimeout(120);
  }
  await btn('继续').waitFor();
  await btn('战报').click();
  await $('.eb-report').waitFor();
  const bounds = await $('.eb-report > section').boundingBox();
  assert(bounds.y + bounds.height <= 720, '战报弹窗高度不应超出 720p 视口');
  await btn('返回战场').click();
  await btn('继续').click();

  // 4. 进入第二层战斗节点，测试训练升星 -> 【升星引荐】弹窗 -> 页面刷新读档无损恢复 -> 选择引荐上架
  await $('.map-node.can').first().waitFor();
  // 优先选一个战斗节点以便进整备测试训练与引荐
  const canNodes = $('.map-node.can');
  await canNodes.first().click();
  await click('.map-go');

  // 若进了奖励/营火/事件则先点完再进下一个战斗整备
  for (let guard = 0; guard < 5 && !(await $('.ep-prep .fight').count()); guard++) {
    if (await $('.rl-card').count()) {
      await $('.rl-card').first().click();
      await click('.rl-take');
      await page.waitForTimeout(250);
    }
    if (await $('.map-node.can').count()) {
      await $('.map-node.can').first().click();
      await click('.map-go');
      await page.waitForTimeout(250);
    }
  }

  await $('.ep-prep .fight').waitFor();
  await click('.ep-training');
  await click('.ep-acts button.primary');
  await $('.ep-modal[aria-label="升星引荐"]').waitFor();
  assert.equal(await $('.ep-choice').count(), 2, '升星引荐弹窗应提供 2 名候选新伙伴');

  // 弹窗开启状态下直接刷新浏览器（F5），再点「继续远征」，验证零死锁无损恢复！
  await page.reload();
  await click('.title-continue');
  await $('.ep-modal[aria-label="升星引荐"]').waitFor();
  assert.equal(await $('.ep-choice').count(), 2, 'F5 刷新重进后引荐弹窗应原样恢复且可点击');
  await $('.ep-choice').first().click();
  await $('.ep-prep .fight:enabled').waitFor();

  assert.equal(errors.length, 0, '全程零页面 JS 异常：' + errors.join('; '));
  console.log('V4 真实 Chrome 浏览器 DOM 全链路验收通过（图鉴84/26/28/12 · 地图流派气泡 · 整备招募 · 战场号令与战报 · 升星引荐弹窗 F5 刷新重进 · 0 JS 报错）！');
} finally {
  await browser.close();
}
