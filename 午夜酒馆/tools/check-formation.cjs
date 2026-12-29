#!/usr/bin/env node
'use strict';
// node tools/check-formation.cjs。只在内存中检查桥面坐标、教程和实战结算，不写存档或报告。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadGame, GAME_ROOT } = require('../sim/lib/loadGame');
const { SimRun } = require('../sim/lib/flow');

const game = loadGame({ seed: 1 });
const { sandbox, D, E } = game;
// 仅暴露控制器原型。跳过启动流程，DOM 桩只为舞台和手牌提供矩形。
const el = {
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
  querySelector: () => el,
  classList: { add() {}, remove() {}, replace() {} }
};
sandbox.document = { getElementById: () => el, querySelector: () => el };
sandbox.addEventListener = () => {};
for (const file of ['damageNumbers.js', 'v14Battle.js', 'tutorial.js', 'v14Main.js']) {
  const src = fs.readFileSync(path.join(GAME_ROOT, 'js', file), 'utf8');
  vm.runInContext(src.replace('class V14App {', 'window.TestApp = class V14App {'), sandbox, { filename: file });
}
const app = Object.create(sandbox.TestApp.prototype);
const stage = app.battleStage = Object.create(sandbox.MT.V14BattleStage.prototype);
stage.slotUnits = [];
const xs = Array.from(D.SLOT_X);
assert.ok(xs[0] > xs[1] && xs[1] > xs[2], '1 号应在最右侧');

// 旧存档只刷新模板文案，保留当局成长、等级和铭文。
const saved = { ...D.makeHeroInstance('st_drummer'), short: '左侧再动', desc: '让左侧队员再出手',
  atk: 71, baseLv: 4, weaponRune: 'w_vuln' };
assert.ok(D.refreshHeroFromTpl(saved));
assert.match(saved.desc, /右/);
assert.match(app.getShortPerk(saved), /右/);
assert.deepEqual([saved.atk, saved.baseLv, saved.weaponRune], [71, 4, 'w_vuln']);

function arrange(ids, intent = { kind: 'prep', dmg: 0 }) {
  const sim = new SimRun(game, { themes: ['discard', 'poison', 'frost'], noAffix: true });
  sim.startNewRun();
  sim.startWaveBattle(1);
  app.run = sim.run;
  const b = app.battle = sim.battle;
  b.bossCfg.traits = [];
  b.bossHp = b.bossMaxHp = 10000;
  b.intent = intent;
  b.slots = ids.map(id => id ? D.makeHeroInstance(id) : null);
  b.hand = b.slots.filter(Boolean);
  stage.syncSlots(b.slots);
  return b;
}

function play() {
  const b = app.battle;
  const fc = E.forecast(b, b.slots, []);
  const result = E.executeStrike(b, b.slots, [], app.run.roster);
  assert.equal(result.directDmg, fc.directDmg);
  assert.equal(result.shieldTotal, fc.shieldTotal);
  return Array.from(result.events);
}
const strikes = events => events.filter(e => e.type === 'strike');

// One prescribed unit and slot per placement. Both starter copies are legal.
const opening = ['st_scout', 'st_blade', 'st_drummer'];
const b = arrange([null, null, null]);
b.hand = [...opening, 'st_guard', 'st_blade'].map(id => D.makeHeroInstance(id));
const tutorial = new sandbox.MT.TutorialDirector(app);
assert.equal(tutorial.steps.length,10);
let guardHint;
const savedQuery = sandbox.document.querySelector;
sandbox.document.querySelector = sel => sel.startsWith('#v14-card-tip') ? null : sel;
for (const [step,slot,id] of [
  [3,0,'st_scout'],[4,1,'st_blade'],[5,2,'st_drummer'],
  [7,2,'st_guard'],[8,0,'st_blade'],[9,0,'st_blade'],[9,1,'st_blade']
]) {
  if (step===7) { b.slots.fill(null);b.round=2; }
  if (step===9 && slot===0) { b.slots.fill(null);b.round=3;b.bossHp=80; }
  const s=tutorial.steps[step], x=xs[slot];
  assert.equal(s.canStrike(),false);
  const legal=Array.from(s.allowCards());
  assert.deepEqual(legal, Array.from(app.getRemainingHand().filter(h=>h.id===id),h=>h.uid));
  const uid=legal[0];
  const h=app.getRemainingHand().find(h=>h.uid===uid);
  assert.equal(h.id,id);
  assert.equal(s.next().slot,slot);
  if (step===7) guardHint = s.text();
  if (step===9) {
    assert.equal(legal.length,2-slot);
    assert.match(s.text(),slot===0 ? /80/ : /40/);
  }
  assert.equal(s.finger().tap, `[data-deploy-slot="${slot}"]`);
  app._tapSlot=slot;
  assert.equal(s.finger().tap, `#bt-cards-row .v14-card[data-uid="${uid}"]`);
  app._tapSlot=null;
  sandbox.MT.deploySettings={getMode:()=> 'card'};
  assert.equal(s.finger().tap, `#bt-cards-row .v14-card[data-uid="${uid}"]`);
  delete sandbox.MT.deploySettings;
  const box=s.target()[0];
  assert.equal(box.x+box.w/2,x);
  assert.deepEqual(xs.map(p=>p>=box.x && p<=box.x+box.w),xs.map(p=>p===x));
  b.slots[slot]=h;
  if (step===5) assert(s.canStrike());
  if (step===8) {
    assert.equal(b.slots[1],null);
    assert.deepEqual(Array.from(s.allowCards()),[]);
    assert(s.canStrike());
  }
}
assert.equal(b.slots[2],null);
assert.notEqual(b.slots[0].uid,b.slots[1].uid);
const finish = tutorial.steps[9];
assert.deepEqual(Array.from(finish.allowCards()),[]);
assert(finish.canStrike());
assert.match(finish.text(),/80.*斩杀/);
sandbox.document.querySelector = savedQuery;

// 正常出手、相邻再动、辅助增幅和吞噬，检验真实舞台、连携箭头和卡面的一致性。
const lineup = arrange(opening).slots;
assert.deepEqual(stage.slotUnits.map(u => u.homeX), xs);
assert.match(app.getShortPerk(lineup[2]), /右/);
const drum = app.buildUnitRelationArrows(2).arrows.find(a => a.toSlot === 1);
assert.deepEqual([drum.fromX, drum.toX], [xs[2], xs[1]]);
const first = play();
assert.deepEqual(strikes(first).map(e => e.slotIdx), [0, 1, 2, 1]);
assert.equal(first.filter(e => e.type === 'hero_slash').length, 1);

arrange(['c_amp_mage', 'st_blade', null]);
const amp = app.buildUnitRelationArrows(0).arrows.find(a => a.toSlot === 1);
assert.deepEqual([amp.fromX, amp.toX], [xs[0], xs[1]]);
assert.equal(strikes(play())[0].dmg, D.ALL_HERO_MAP.st_blade.atk * 2);
arrange(['st_scout', 'u_sac_glutton', null]);
assert.deepEqual(strikes(play()).map(e => e.slotIdx), [1]);
arrange(['u_core_echo', 'st_blade', null]);
assert.deepEqual(strikes(play()).map(e => e.slotIdx), [0, 1, 1]);

// 点名跳过、盾卫的额外护盾、扰阵仅翻转出手阵容，保留玩家原始部署。
const defense = ['st_scout', 'st_blade', 'st_guard'];
arrange(defense, { kind: 'mark', markIdx: 1, dmg: 50, cat: 'hit' });
const marked = play();
assert.deepEqual(strikes(marked).map(e => e.slotIdx), [0, 2]);
const shield = marked.find(e => e.type === 'shield_gain' && e.label === D.ALL_HERO_MAP.st_guard.shortName);
assert.equal(shield.amount, 13);
assert.ok(guardHint.includes(shield.amount + ' 盾'));
app.run.hero = { evoFx: { slotEngrave: 2 } };
const engrave = app._slotEngraveTargetsHtml({ slot: 'weapon' });
assert.deepEqual(Array.from(engrave.matchAll(/data-slotidx="(\d)"/g), m => Number(m[1])), [2, 1, 0]);

// 走实战出击入口，在舞台即将消费事件时检查每次出手的演员。
async function checkMirror() {
  const mirrored = arrange(defense, { kind: 'mirror', dmg: 0 });
  const original = mirrored.slots.map(h => h.uid);
  app._battleToken = 1;
  app.renderHeroBurstButton = app.syncBattleHudOnly = app.makePlayEventHooks = () => {};
  stage.beginScoringTally = stage.endScoringTally = null;
  let performed;
  stage.playEvents = events => {
    performed = strikes(Array.from(events));
    app._battleToken++; // 在回合收尾前结束本次测试。
  };
  await app.handleStrikeButton();
  assert.deepEqual(performed.map(e => e.heroUid), original.slice().reverse());
  for (const e of performed) assert.equal(stage.slotUnits[e.slotIdx].uid, e.heroUid);
  assert.deepEqual(mirrored.slots.map(h => h.uid), original);
}
checkMirror().then(() => {
  console.log('✓ 旧卡刷新、桥面、教程拖放与高亮、再动、增幅、吞噬、点名、守值、扰阵、刻位顺序检查通过');
}).catch(err => {
  console.error(err);
  process.exitCode = 1;
});
