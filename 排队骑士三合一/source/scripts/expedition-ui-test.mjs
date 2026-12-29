import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright'
);
const base = process.env.BASE_URL ?? 'http://127.0.0.1:5186';
const output = process.env.SHOT_DIR ?? 'output/expedition/ui';
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
const page = await browser.newPage({ reducedMotion: process.env.MOTION ? 'no-preference' : 'reduce' });
page.setDefaultTimeout(18000);
page.on('pageerror', (e) => {
  errors.push(e.message);
  console.error(e.stack);
});
const $ = (s) => page.locator(s);
const btn = (name) => page.getByRole('button', { name, exact: true });
const click = (s) => $(s).first().click();
const shot = async (name) => {
  await page.waitForTimeout(350);
  await page.screenshot({ path: output + '/' + name + '.png' });
  console.log(name);
};
const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('pdqs3_expedition')));
const resume = async () => {
  await page.reload();
  await click('.title-continue');
};
async function sizes(name) {
  for (const [width, height] of [
    [844, 390],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height });
    await shot(name + '-' + width);
  }
}
async function smoke() {
  await page.goto(base);
  await $('.title-new').waitFor();
  await shot('title');
  await btn('图鉴').click();
  assert.equal(await $('.cx-tile').count(), 52);
  await shot('codex');
  await btn('搭配').click();
  assert.equal(await $('.cx-tile').count(), 46);
  await click('[data-key="吞噬反击"]');
  assert((await $('.cx-dt').innerText()).includes('吞二星以上新兵'));
  await sizes('cross');
  await btn('流派').click();
  assert.equal(await $('.cx-tile').count(), 8);
  await click('[data-key="ambush"]');
  assert((await $('.cx-dt').innerText()).includes('狐火穿甲'));
  assert((await $('.cx-formation').innerText()).includes('灯笼狐'));
  await sizes('foxfire');
  await click('[data-key="pack"]');
  assert((await $('.cx-dt').innerText()).includes('留一格给灵狼'));
  await sizes('paths');
  assert.equal(await $('.cx-path-space').count(), 1);
  await click('[data-key="overflow"]');
  assert.equal(await $('.cx-path-space').count(), 0);
  await click('.cx-path-unit');
  assert.equal(await $('.cx-tile').count(), 52);
  await btn('遗物').click();
  assert.equal(await $('.cx-tile').count(), 26);
  await click('.cx-back');
  await btn('玩法指南').click();
  await click('.cx-back');
  await btn('经典模式').click();
  await click('.title-new');
  assert.equal(await $('.hc-slot').count(), 6);
  await click('.hc-back');
  await btn('三幕远征').click();
  await click('.title-new');
  assert.equal(await $('.hc-slot').count(), 3);
  for (const name of ['筑垒工匠', '血契督军', '疾风骑将']) await btn(name).click();
  await sizes('camp');
  await btn('开始远征').click();
  await click('.exp-region');
  await $('.tip .tip-text').first().waitFor();
  await shot('region-info');
  await click('.map-node.can');
  await sizes('map');
  await click('.map-go');
  await $('.ep-prep .fight').waitFor();
  await sizes('prep');
  const before = await save();
  assert.equal(before.c.edition, 35);
  assert.deepEqual(
    before.c.run.team.map((u) => u.xp),
    [1, 1],
  );
  await click('.hud-menu');
  await btn('流派图鉴').click();
  await $('.cx-formation').waitFor();
  await click('.cx-back');
  await resume();
  await $('.fight').waitFor();
  assert.deepEqual((await save()).c, before.c);
  const team = before.c.run.team;
  await drag(team[0].uid, team[1].uid);
  assert.equal((await save()).c.run.team[0].uid, team[1].uid);
  const index = Math.max(
    0,
    before.c.run.shop.findIndex((o) => !team.some((u) => u.id === o.id)),
  );
  await click('.cards .card[data-idx="' + index + '"]');
  await click('.ep-acts button.primary');
  const bought = await save();
  assert.equal(bought.c.run.gold, before.c.run.gold - before.c.run.shop[index].price);
  if (bought.c.pending) await click('.ep-choice');
  await shot('purchase');
  await click('.fight');
  await idle();
  const skill = $('.eb-skill:enabled').first();
  const waiting = await save();
  await skill.click();
  const targets = await $('.target-valid[data-uid]').count();
  assert(targets > 0);
  assert.equal(await $('.target-valid .eb-order').count(), targets);
  await sizes('decision');
  await $('.eb-skill[aria-pressed="true"]').click();
  assert.equal(await $('.eb-order').count(), 0);
  assert.deepEqual((await save()).game, waiting.game);
  await btn('关键轮').click();
  assert.equal(await $('.eb-key-rounds').getAttribute('aria-pressed'), 'true');
  await sizes('battle');
  await btn('关键轮').click();
  assert.equal((await save()).c.run.phase, 'battle');
}
const idle = () => $('.eb-controls button.primary:enabled').last().waitFor({ timeout: 30000 });
async function openFixture(s) {
  await page.evaluate((session) => localStorage.setItem('pdqs3_expedition', JSON.stringify(session)), s);
  await resume();
}
async function skipPlayback() {
  const skip = $('.bb-btns .btn:last-child:enabled');
  if (await skip.count()) await skip.click({ timeout: 450 }).catch(() => {});
}
async function waitForOrders() {
  const ready = $('.eb-controls button.primary:enabled');
  for (let i = 0; i < 120; i++) {
    if (await ready.count()) return;
    await skipPlayback();
    await page.waitForTimeout(110);
  }
  throw Error('战斗未回到指令窗口');
}
async function drag(from, to) {
  const box = (uid) => $('[data-oid="' + uid + '"]').boundingBox();
  const a = await box(from),
    b = await box(to);
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
}
async function autoBattle() {
  await btn('自动').click();
  for (let i = 0; i < 200 && !(await btn('继续').count()); i++) {
    await skipPlayback();
    await page.waitForTimeout(130);
  }
  await btn('继续').waitFor();
}
async function retryBoss(s) {
  await openFixture(s);
  await $('.fight').waitFor();
  const team = s.c.run.team;
  await drag(team[1].uid, team[2].uid);
  assert.equal((await save()).c.run.team[1].id, 'juggernaut');
  await click('.prep-preview-btn');
  await click('.fight');
  await waitForOrders();
  await autoBattle();
  assert.equal((await save()).game.s.result, 'lose');
  assert((await $('.eb-headline').innerText()).includes('再战首领'));
  assert((await $('.eb-headline').innerText()).includes('换位线索'));
  await shot('loss');
  await btn('继续').click();
  const retry = await save();
  assert.equal(retry.c.run.lives, s.c.run.lives - 2);
  assert.equal(retry.c.run.phase, 'prep');
  await resume();
  await $('.fight').waitFor();
  assert.deepEqual((await save()).c, retry.c);
  assert((await save()).lastTip.includes('换位线索'));
  await shot('retry');
  await click('.fight');
  await waitForOrders();
  await autoBattle();
  await btn('继续').click();
  await $('.end.defeat').waitFor();
  await shot('defeat');
  await btn('再来一局').click();
  await btn('筑垒工匠').click();
  await btn('开始远征').click();
  await $('.map-node.can').first().waitFor();
  assert.equal((await save()).c.hero, 1);
  assert.equal((await save()).c.run.layer, -1);
}
async function testBoss(session, manual) {
  await openFixture(session);
  if (manual) await sizes('boss');
  await click('.prep-preview-btn');
  if (manual) {
    assert.equal((await save()).plannedSupply, true);
    await resume();
    assert.equal(await $('.prep-preview-btn').getAttribute('aria-pressed'), 'true');
  }
  await click('.fight');
  await waitForOrders();
  assert.equal((await save()).c.run.regroup, 0);
  assert.equal((await save()).game.s.regroup, 0);
  assert.equal((await save()).plannedSupply, undefined);
  if (manual) {
    await sizes('relay');
    await click('.expedition-battle [data-uid]');
    await $('.tip .expedition-tip').waitFor();
    await shot('inspect');
    await click('.eb-headline');
    for (let i = 0; i < 2; i++) {
      await btn('等一轮').click();
      await waitForOrders();
    }
    const round2 = await save();
    assert.equal(round2.game.s.round, 2);
    await resume();
    await waitForOrders();
    assert.deepEqual((await save()).game, round2.game);
    await click('.eb-skill:nth-of-type(2)');
    assert.equal(await $('.eb-order').count(), 0);
    await shot('blood');
    await click('.target-valid[data-uid="' + round2.game.s.lines[0][0] + '"]');
    await waitForOrders();
    assert.equal((await save()).game.stock, 2);
  }
  await autoBattle();
  assert((await $('.eb-controls').innerText()).includes(manual ? '第 3 轮' : '第 4 轮'));
  const result = await save();
  assert.equal(result.game.s.result, 'win');
  assert.equal(result.game.s.round, manual ? 8 : 10);
  await btn('战报').click();
  const text = await $('.eb-list').innerText();
  assert.equal(text.match(/传功/g)?.length, 4);
  assert(text.includes(manual ? '吞噬巨兽接力 → 机甲底盘' : '吞噬巨兽接力 → 机甲剑臂'));
  const bounds = await $('.eb-report > section').boundingBox();
  assert(bounds.y + bounds.height <= 720);
  await $('.eb-list').getByText('吞噬巨兽接力 →', { exact: false }).scrollIntoViewIfNeeded();
  await shot(manual ? 'report-8' : 'report-10');
  await btn('返回战场').click();
  await btn('继续').click();
  await $('.end.victory').waitFor();
  assert.equal(await save(), null);
  await shot('victory');
  await btn('再来一局').click();
  assert.equal(await $('.hc-slot').count(), 3);
  await click('.hc-back');
}
async function progression() {
  await page.goto(base);
  const points = await page.evaluate(async () => {
    const f = await import('/scripts/expedition-fixtures.ts');
    return { ...f.checkpoints(), mentor: f.mentor() };
  });
  const training = await page.evaluate(async () => {
    const { newSession, startFight, finishFight } = await import('/src/expedition/session.ts');
    const { enter } = await import('/src/expedition/rules.ts');
    const { selectableNodeIds } = await import('/src/core/v2/run.ts');
    const { step } = await import('/src/trial/game.ts');
    const s = newSession(410, 0, 0);
    enter(s.c, [...selectableNodeIds(s.c.run)][0]);
    startFight(s, false);
    while (!s.game.s.result) step(s.game);
    finishFight(s);
    const next = s.c.run.nodes.find((n) => selectableNodeIds(s.c.run).has(n.id) && n.kind === 'battle');
    enter(s.c, next.id);
    return s;
  });
  const medal = structuredClone(points.boss1);
  medal.c.edition = 31;
  const rr = medal.c.run;
  rr.team = ['squire', 'whistler', 'fox', 'beetle', 'snowchaser'].map((id, i) => ({ uid: i + 1, id, lvl: 2, xp: 0 }));
  rr.team[0].guard = 1;
  rr.nextUid = 6;
  rr.gold = 4;
  rr.hand = [];
  rr.shop = ['lion', 'seeker', 'sunriser', 'templar', 'fox'].map((id) => ({ id, price: 3 }));
  medal.c.invitationSlot = -1;
  medal.c.invitedId = '';
  const route = structuredClone(points.rewardBoss0);
  route.c.edition = 35;
  await openFixture(route);
  for (let i = 0; i < 6 && (await save()).c.run.phase === 'reward'; i++) {
    await click('.rl-card');
    await click('.rl-take');
  }
  await $('.expedition-reward[aria-label="第二幕 · 选择战法"]').waitFor();
  const offered = await $('.rl-name').allTextContents();
  assert.equal(new Set(offered).size, 3);
  await sizes('doctrine');
  await resume();
  await $('.rl-card').first().waitFor();
  assert.deepEqual(await $('.rl-name').allTextContents(), offered);
  await $('.rl-card').first().click();
  await click('.rl-take');
  await $('.map-node.can').first().waitFor();
  assert.equal((await save()).c.drill.rank, 0);
  const duo = structuredClone(medal);
  duo.c.edition = 33;
  duo.c.drill = { id: 'feast', rank: 1 };
  duo.c.run.relics = [];
  duo.c.run.team = ['whistler', 'fox', 'recruit', 'beetle', 'ninemoons'].map((id, i) => ({
    id,
    uid: i + 1,
    lvl: 2,
    xp: 0,
  }));
  await openFixture(duo);
  await page.setViewportSize({ width: 844, height: 390 });
  await click('.ep-drill');
  await shot('drill-info');
  await page.mouse.click(625, 320);
  await click('[data-oid="5"]');
  await btn('排首位吞新兵').waitFor();
  await shot('pair-action');
  await btn('排首位吞新兵').click();
  await resume();
  await $('.ep-drill').waitFor();
  assert.deepEqual(
    (await save()).c.run.team.slice(0, 2).map((u) => u.id),
    ['ninemoons', 'recruit'],
  );
  assert((await $('.ep-empty').innerText()).includes('吞噬反击'));
  await shot('pair-prep');
  await click('.fight');
  await waitForOrders();
  const liveDuo = await save();
  assert(liveDuo.game.s.drill.used);
  assert.equal(liveDuo.c.drill.rank, 1);
  await resume();
  await waitForOrders();
  assert.deepEqual((await save()).game.s.drill, liveDuo.game.s.drill);
  await autoBattle();
  await btn('战报').click();
  assert((await $('.eb-list').innerText()).includes('吞噬反击'));
  assert((await $('.eb-list').innerText()).includes('薪火'));
  await shot('duo-log');
  await btn('返回战场').click();
  await btn('继续').click();
  assert.equal((await save()).c.drill.rank, 2);
  await shot('duo-settled');
  const ice = structuredClone(duo);
  ice.c.run.team[0].id = 'vanguard';
  ice.c.run.team[4].id = 'sunriser';
  ice.c.drill = { id: 'ward', rank: 2 };
  await openFixture(ice);
  await click('[data-oid="4"]');
  await btn('先锋跟甲虫').click();
  assert((await $('.ep-empty').innerText()).includes('反冻续战'));
  await shot('ice-prep');
  const third = structuredClone(points.map2);
  third.c.edition = 35;
  third.c.drill = { id: 'ward', rank: 2 };
  const team = third.c.run;
  team.hand = [];
  team.team = ['squire', 'stepper', 'recruit', 'beetle'].map((id, i) => ({ id, uid: i + 1, lvl: 2, xp: 0 }));
  team.nextUid = 5;
  team.shopLocked = false;
  await openFixture(third);
  const late = '.expedition-reward[aria-label="第三幕 · 留任或转型"]';
  await $(late).waitFor();
  const offers = await $('.rl-card').allTextContents();
  assert.equal(new Set(offers).size, 3);
  await sizes('final-route');
  await resume();
  await $(late).waitFor();
  assert.deepEqual(await $('.rl-card').allTextContents(), offers);
  await $('.rl-card').nth(1).click();
  await page.setViewportSize({ width: 844, height: 390 });
  await shot('pivot-hint');
  await click('.rl-take');
  await $('.map-node.can').first().waitFor();
  const pivot = (await save()).c;
  assert.equal(pivot.drill.rank, 2);
  assert.notEqual(pivot.drill.id, 'ward');
  assert.equal(pivot.drill.id, pivot.finalRoute);
  assert(pivot.run.hand[0].lvl >= 2);
  await resume();
  await click('.map-node.can');
  await click('.map-go');
  await $('.ep-drill').waitFor();
  assert.equal((await save()).c.run.shop[0].route, pivot.drill.id);
  await shot('pivot-prep');
  await openFixture(third);
  await click('.rl-card');
  await click('.rl-take');
  await $('.map-node.can').first().waitFor();
  assert((await save()).c.run.team.some((u) => u.lvl === 3));
  const pack = structuredClone(duo);
  pack.c.edition = 35;
  pack.c.drill = { id: 'pack', rank: 1 };
  pack.c.run.team = ['ninemoons', 'recruit', 'whistler', 'fox', 'beetle'].map((id, i) => ({
    id,
    uid: i + 1,
    lvl: 2,
    xp: 0,
  }));
  await openFixture(pack);
  await page.setViewportSize({ width: 844, height: 390 });
  await $('.ep-drill').waitFor();
  await click('.ep-drill');
  await shot('pack-info');
  await page.mouse.click(625, 320);
  await click('.fight');
  await waitForOrders();
  assert((await save()).game.s.log.some((e) => e.t === 'packReserve'));
  const trained = await page.evaluate(async (s) => {
    const { routeShelf } = await import('/src/expedition/routes.ts');
    const { specialist } = await import('/src/expedition/regions.ts');
    const c = s.c,
      r = c.run;
    c.drill = { id: 'ward', rank: 2 };
    const id = specialist(c, 'ward');
    r.team = ['squire', 'recruit', id === 'drake' ? 'fox' : 'drake', 'beetle'].map((id, i) => ({
      uid: i + 1,
      id,
      lvl: 2,
      xp: 0,
    }));
    r.hand = [];
    r.nextUid = 5;
    r.gold = 8;
    r.tavernTier = 5;
    c.attempt = 0;
    c.rolls = 0;
    routeShelf(c);
    if (r.shop[0].id !== id) throw Error('首格缺少专长');
    return s;
  }, structuredClone(pack));
  await openFixture(trained);
  await $('.ep-drill').waitFor();
  await shot('specialist');
  await click('.cards [data-idx="0"]');
  await click('.ep-acts button.primary');
  const trainedId = trained.c.run.shop[0].id;
  assert.equal((await save()).c.run.team.find((u) => u.id === trainedId).lvl, 2);
  await click('.fight');
  await waitForOrders();
  const start = await save();
  assert.equal(start.game.s.coreId, trainedId);
  assert(start.game.s.log.some((e) => e.t === 'specialty'));
  await resume();
  await waitForOrders();
  await click('.eb-skill:enabled');
  const badges = $('.target-valid .eb-order');
  const boxes = await badges.evaluateAll((all) =>
    all.map((el) => {
      const b = el.getBoundingClientRect();
      return [b.left, b.right, b.top, b.bottom];
    }),
  );
  assert(boxes.length >= 2);
  for (const [i, [l, r, t, b]] of boxes.entries()) {
    assert(l >= 0 && r <= 844 && t >= 0 && b <= 390);
    assert(
      boxes.slice(i + 1).every(([x, y]) => x >= r || y <= l),
      '预演标签重叠',
    );
  }
  await shot('full-decision');
  assert.deepEqual((await save()).game, start.game);
  await click('.target-valid[data-uid]');
  await waitForOrders();
  assert.equal((await save()).game.stock, start.game.stock - 1);
  if (process.env.DRILL_ONLY) return;
  const mixed = structuredClone(medal);
  mixed.c.inviteAct = -1;
  mixed.c.pending = 1;
  mixed.c.run.team = [mixed.c.run.team[0], { id: 'recruit', lvl: 1, uid: 2, xp: 0 }];
  mixed.c.run.tavernTier = 3;
  await openFixture(mixed);
  await $('.ep-choices').waitFor();
  assert((await $('.ep-choices').innerText()).includes('混搭'));
  await sizes('mixed');
  const vanguard = structuredClone(medal);
  vanguard.c.run.shop[0] = { id: 'vanguard', price: 3 };
  vanguard.c.edition = 32;
  await openFixture(vanguard);
  await click('.cards [data-idx="0"]');
  await btn('试阵').click();
  assert(!(await $('.et-back button[aria-pressed="true"]').innerText()).includes('冰晶甲虫'));
  await $('.et-back button').filter({ hasText: '冰晶甲虫' }).click();
  assert((await $('.et-note:last-child').innerText()).includes('将缺少「反冻续战」搭档'));
  await $('.et-back button').filter({ hasText: '鸣镝射手' }).click();
  assert((await $('.et-note:last-child').innerText()).includes('冰晶甲虫 → 银鬃先锋'));
  await shot('vanguard');
  await btn('取消试阵').click();
  const starMix = structuredClone(mixed);
  starMix.c.edition = 32;
  starMix.c.run.team = [
    { id: 'fanblade', uid: 1, xp: 0, lvl: 2 },
    { id: 'fox', uid: 2, xp: 0, lvl: 2 },
  ];
  await openFixture(starMix);
  const teacher = $('.ep-choice').filter({ hasText: '传功连击' });
  await teacher.waitFor();
  assert((await teacher.innerText()).includes('二星老兵'));
  await sizes('veteran-mix');
  await teacher.click();
  const reserved = (await save()).c;
  assert.equal(reserved.veteranInvite, 'bloodmoon');
  await click('.cards [data-idx="' + reserved.invitationSlot + '"]');
  await btn('试阵').click();
  assert((await $('.et-new').innerText()).includes('★★'));
  await click('.et-end .primary');
  await resume();
  await $('.fight').waitFor();
  const active = (await save()).c;
  assert.equal(active.veteranInvite, undefined);
  assert.equal(active.run.team[0].id, 'bloodmoon');
  assert.equal(active.run.team[0].lvl, 2);
  const fire = structuredClone(starMix);
  delete fire.c.pending;
  fire.c.run.team[0].id = 'stepper';
  await openFixture(fire);
  assert((await $('.ep-empty').innerText()).includes('狐火 5 点'));
  await sizes('fox-prep');
  await openFixture(medal);
  await page.setViewportSize({ width: 844, height: 390 });
  await shot('honor-entry');
  await click('.eh-open');
  await sizes('honor');
  await $('.eh-new button').nth(1).click();
  assert((await $('.eh-summary').innerText()).includes('失去历练'));
  assert((await $('.eh-summary').innerText()).includes('搭档'));
  await $('.eh-old button').nth(1).click();
  assert((await $('.eh-compare').innerText()).includes('鸣镝射手'));
  await $('.eh-new button').nth(1).click();
  await shot('successor');
  assert((await $('.eh-summary').innerText()).includes('鸣镝射手永久离队'));
  await click('.eh-cancel');
  assert.deepEqual((await save()).c.run.team, rr.team);
  await click('.eh-open');
  await click('.eh-confirm');
  await resume();
  await $('.eh-open:disabled').waitFor();
  await shot('honor-result');
  assert.equal((await save()).c.run.team[0].lvl, 3);
  assert.equal((await save()).c.run.team[0].guard, 1);
  assert.equal((await save()).c.run.gold, 1);
  await openFixture(medal);
  await click('.eh-open');
  await click('.eh-new button');
  await click('.eh-confirm');
  const used = (await save()).c;
  assert.deepEqual(used.run.team[0], { id: 'lion', lvl: 2, uid: 6, xp: 0 });
  assert(used.run.shop[0].sold && used.run.gold === 1 && used.honorAct === 1);
  const full = structuredClone(medal);
  full.c.run.gold = 1;
  full.c.run.team = ['stepper', 'gloomchaser', 'whistler', 'snowchaser', 'nightsorrow', 'beetle'].map((id, i) => ({
    uid: i + 1,
    id,
    lvl: 2,
    xp: 2,
  }));
  full.c.run.nextUid = 7;
  full.c.run.relics = ['r_drum', 'r_shelf'];
  full.c.run.shop = ['lion', 'seeker', 'sunriser', 'stormkage', 'shadowdancer', 'bloodmoon', 'daemongate'].map(
    (id) => ({ id, price: 3 }),
  );
  await openFixture(full);
  await page.setViewportSize({ width: 844, height: 390 });
  await click('.eh-open');
  await $('.eh-confirm:disabled').waitFor();
  await shot('honor-full');
  const bounds = await $('.eh section').boundingBox();
  assert(
    bounds.y >= 0 && bounds.y + bounds.height <= 390 && bounds.x >= 0 && bounds.x + bounds.width <= 844,
    JSON.stringify(bounds),
  );
  await page.keyboard.press('Escape');
  await $('.eh').waitFor({ state: 'detached' });
  if (process.env.HONOR_ONLY) return;
  const split = structuredClone(training);
  const starter = split.c.run;
  starter.team = ['snowchaser', 'sworn'].map((id, i) => ({ uid: i + 1, id, lvl: 1, xp: 1 }));
  starter.nextUid = 3;
  starter.xp = 1;
  await openFixture(split);
  await page.setViewportSize({ width: 844, height: 390 });
  await click('.ep-training');
  assert((await $('.tip .expedition-tip').innerText()).includes('雪原追猎者 → 风之声 / 冰晶甲虫'));
  await shot('invitation-plan');
  await click('.ep-acts .primary');
  await $('.ep-choice').first().waitFor();
  const forkText = await $('.ep-choices').innerText();
  assert(forkText.includes('留位召狼') && forkText.includes('满阵反冻'), forkText);
  await sizes('forks');
  await $('.ep-choice').nth(1).click();
  assert.equal((await save()).c.invitedId, 'beetle');
  const invitationSlot = (await save()).c.invitationSlot;
  await click('.cards [data-idx="' + invitationSlot + '"]');
  await btn('试阵').click();
  assert((await $('.et-new').innerText()).includes('★★'));
  await btn('取消试阵').click();
  const cover = structuredClone(training);
  const row = cover.c.run;
  row.team = ['sworn', 'recruit', 'wall', 'whistler'].map((id, i) => ({ id, uid: i + 1, lvl: 1, xp: 0 }));
  row.nextUid = 5;
  row.shop[0] = { id: 'squire', price: 3 };
  await openFixture(cover);
  await page.setViewportSize({ width: 844, height: 390 });
  await click('.cards [data-idx="0"]');
  await btn('试阵').click();
  await btn('移至2号位').click();
  const preview = await $('.et-note:last-child').innerText();
  assert(preview.includes('援击') && preview.includes('射手充能') && preview.includes('盾墙卫士'), preview);
  await shot('shield-preview');
  await btn('取消试阵').click();
  const ranged = structuredClone(cover);
  ranged.c.run.team = [
    { id: 'squire', uid: 1, lvl: 1, xp: 0 },
    { id: 'whistler', uid: 2, lvl: 1, xp: 0 },
  ];
  await openFixture(ranged);
  await click('.hud-menu');
  await btn('流派图鉴').click();
  assert((await $('.cx-dt').innerText()).includes('坚守狙击'));
  await click('.cx-back');
  for (const full of [false, true]) {
    const s = structuredClone(training);
    const ids = full
      ? ['snowchaser', 'beetle', 'fox', 'drake', 'siren']
      : ['fenrir', 'snowchaser', 'voice', 'wolfraven'];
    s.c.run.team = ids.map((id, i) => ({ uid: i + 1, id, lvl: id === 'snowchaser' ? 2 : 1, xp: 0 }));
    s.c.run.nextUid = ids.length + 1;
    await openFixture(s);
    const text = await $('.ep-empty').innerText();
    assert(text.includes(full ? '塞壬施法' : '4 攻 4 血'), text);
    if (full) assert(text.includes('霜龙移到追猎者前可追加冰爆'), text);
    await shot(full ? 'frost-full' : 'frost-space');
  }
  const near = structuredClone(training);
  near.c.run.tavernTier = 4;
  near.c.run.team = ['snowchaser', 'beetle', 'fox', 'drake'].map((id, i) => ({ uid: i + 1, id, lvl: 1, xp: 0 }));
  near.c.run.nextUid = 5;
  near.c.run.shop[0] = { id: 'siren', price: 3 };
  await openFixture(near);
  await page.setViewportSize({ width: 844, height: 390 });
  assert.equal(await $('.cards [data-idx="0"] .card-badge.stack').innerText(), '满阵冰爆');
  await click('.cards [data-idx="0"]');
  assert((await $('.tip .expedition-tip').innerText()).includes('五格全部上满'));
  await shot('shop-branch');
  await btn('试阵').click();
  assert((await $('.et-note:last-child').innerText()).includes('霜龙移到追猎者前可追加冰爆'));
  await btn('取消试阵').click();
  await click('.cards [data-idx="0"]');
  await click('.ep-acts .primary');
  assert((await $('.ep-empty').innerText()).includes('塞壬施法'));
  const trial = structuredClone(training);
  const tr = trial.c.run;
  tr.team = ['sworn', 'bloodmoon', 'fanblade', 'wolfraven', 'fox'].map((id, i) => ({
    id,
    uid: i + 1,
    lvl: i === 1 || i === 4 ? 2 : 1,
    xp: i === 4 ? 1 : 0,
  }));
  tr.nextUid = 6;
  tr.shop[0] = { id: 'ninemoons', price: 3 };
  tr.tavernTier = 4;
  await openFixture(trial);
  const original = await save();
  const startTry = async () => {
    await click('.cards [data-idx="0"]');
    await btn('试阵').click();
    await btn('5号 灯笼狐').click();
    await btn('移至2号位').click();
    assert((await $('.et-note:last-child').innerText()).includes('九月收割者吞噬血月祭司'));
  };
  await startTry();
  await sizes('tryout');
  await btn('取消试阵').click();
  assert.deepEqual(await save(), original);
  await startTry();
  await click('.et-end .primary');
  const shifted = (await save()).c.run;
  assert.deepEqual(shifted.hand, [tr.team[4]]);
  assert.equal(shifted.team[1].id, 'ninemoons');
  assert.equal(shifted.gold, tr.gold - 3);
  await resume();
  await $('.fight').waitFor();
  assert.deepEqual((await save()).c.run, shifted);
  const huge = structuredClone(trial);
  huge.c.run.team.push({ id: 'squire', uid: 6, lvl: 2, xp: 0 });
  huge.c.run.relics = ['r_drum'];
  huge.c.run.nextUid = 7;
  huge.c.run.shop[0] = { id: 'seismic', price: 3 };
  await page.setViewportSize({ width: 844, height: 390 });
  await openFixture(huge);
  await click('.cards [data-idx="0"]');
  await btn('试阵').click();
  assert.equal(await $('.et-back button').count(), 15);
  const modal = await $('.et section').boundingBox();
  assert(modal.y >= 0 && modal.y + modal.height <= 390, JSON.stringify(modal));
  await shot('tryout-giant');
  await btn('取消试阵').click();
  await openFixture(training);
  await $('.ep-training.ep-ready').waitFor();
  await sizes('training');
  await click('.ep-training');
  await click('.ep-acts .primary');
  await $('.ep-choice').first().waitFor();
  const choices = await $('.ep-choices').innerText();
  await resume();
  assert.equal(await $('.ep-choices').innerText(), choices);
  await shot('new-invite');
  await click('.ep-choice');
  await $('.ep-assignment').first().waitFor();
  await openFixture(points.mentor);
  await $('.ep-choice').first().waitFor();
  await sizes('invitation');
  await click('.ep-choice');
  const invited = await save();
  assert(invited.c.invitedId);
  await resume();
  await $('.fight').waitFor();
  assert.deepEqual((await save()).c, invited.c);
  await openFixture(points.rewardBoss0);
  for (let i = 0; i < 4 && (await save()).c.run.phase === 'reward'; i++) {
    await $('.rl-card').first().waitFor();
    await shot('reward' + i);
    await click('.rl-card');
    await click('.rl-take');
  }
  assert.equal((await save()).c.run.act, 1);
  await $('.map-node.can').first().waitFor();
  await shot('act2');
  await testBoss(points.boss2, true);
  await testBoss(points.boss2, false);
  await btn('战绩').click();
  assert.equal(await $('.records-achievement-row').count(), 2);
  await shot('records');
  await click('.records-back');
  await retryBoss(points.boss2);
  await page.evaluate(async () => {
    const classic = await import('/src/core/run.ts');
    classic.save(classic.newRun(777, { diff: 0, hero: 'vet', lite: false }));
  });
  const exp = await save();
  await page.reload();
  await btn('经典模式').click();
  await click('.title-continue');
  await $('.map-ov').first().waitFor();
  assert.deepEqual(await save(), exp);
  await shot('legacy');
  console.log('三幕与经典存档共存');
}
try {
  if (!process.env.FIXTURES_ONLY) await smoke();
  if (!process.env.SMOKE_ONLY) await progression();
  assert.deepEqual(errors, []);
} catch (e) {
  await shot('FAIL');
  throw e;
} finally {
  await browser.close();
}
