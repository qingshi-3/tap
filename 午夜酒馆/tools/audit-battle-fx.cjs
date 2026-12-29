#!/usr/bin/env node
// 在午夜酒馆目录运行 node tools/audit-battle-fx.cjs > docs/战斗表现盘点-20261212.md
// 仅输出 Markdown。在隔离环境执行工坊示例并读取图集清单，不加载图片或写入存档。
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const exists = file => fs.existsSync(path.join(root, file));
const context = vm.createContext({ URL, document: { baseURI: 'https://local.invalid/' } });
context.window = context;
const battle = 'js/v14Battle.js', engine = 'js/v14Engine.js', main = 'js/v14Main.js';
const meta = 'js/v14Meta.js', preview = 'js/v16PreviewStudio.js', data = 'js/v14Data.js';
const player = 'js/vfxPlayer.js', motion = 'js/attackMotion.js';
const sources = new Map([battle, engine, main, meta, preview, data, player, motion].map(f => [f, read(f)]));
for (const file of [
  'assets/duelyst/duelyst-h5.js', 'assets/duelyst/assets/manifest.js',
  'js/pixelfxBundle.js', player, 'js/v14Rng.js', meta, 'js/v14Effects.js',
  'js/content.gen.js', data, engine, motion, preview
]) {
  let source = sources.get(file) || read(file);
  // 仅在内存副本暴露工坊的实际点播表，避免另抄一份配置。
  if (file === preview) source = source.replace(/const HERO_SKILL_FX\s*=/, 'window.previewScene = makeScene; const HERO_SKILL_FX = window.previewTable =');
  vm.runInContext(source, context, { filename: file });
}
const { CONTENT, V14_DATA: D, V14_META: M, vfx, AttackMotion, PreviewStudio } = context.MT;
const previews = context.previewTable;
assert(previews, '预览表入口已变化，请核查 HERO_SKILL_FX');
const here = (file, text, label) => {
  const source = sources.get(file);
  const at = source.indexOf(text);
  if (at < 0) return `[${label}（定位待复核）](../${file})`;
  return `[${label}](../${file}#L${source.slice(0, at).split('\n').length})`;
};
const code = s => '\x60' + s + '\x60';
const unique = xs => [...new Set(xs.filter(Boolean))];
const count = (rows, key) => unique(rows.map(r => r[key])).length;
const group = (rows, key) => {
  const groups = new Map();
  for (const row of rows) {
    if (!row[key]) continue;
    if (!groups.has(row[key])) groups.set(row[key], []);
    groups.get(row[key]).push(row);
  }
  return [...groups].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'en'));
};
const kit = vfx.initKit();
function inspect(t, enemy = false) {
  const clip = kit.unit(t.unitId, 'attack');
  const ok = clip && exists('assets/duelyst/' + clip.path);
  const form = AttackMotion.profile(t.unitId, t.vfx, enemy, t.id);
  const support = !enemy && Boolean(t.ui?.noAttack);
  return {
    id: t.id, name: t.shortName || t.name, source: t.kind, theme: D.THEMES[t.theme]?.short,
    tier: t.tier, unit: t.unitId, substitute: t.artUnitId && t.artUnitId !== t.unitId,
    ...form, support, action: support ? t.short : (form.ranged ? '远程 · ' : '近战 · ') + form.label,
    trajectory: [form.kind, form.stroke].join('/'),
    variant: [form.kind, form.stroke, form.hue].join('/'),
    attack: ok ? clip.path : null, cycle: t.cycle?.map(id => D.BOSS_ACTIONS[id]?.name || id).join(' → ')
  };
}
const units = CONTENT.units.filter(t => t.enabled !== false).map(t => inspect(D.ALL_HERO_MAP[t.id]));
const shop = units.filter(t => t.source === 'shop');
function encounters(pool, stage) {
  // 与工坊相同，给第一章指定目标 ID，使用实际出场模型。
  return pool.map(t => {
    const entry = D.getStageEncounter(1, stage, { [stage]: [t.id] });
    assert.equal(entry.id, t.id);
    return inspect(entry, true);
  });
}
const outposts = encounters(D.OUTPOST_POOL, 'outpost');
const bosses = encounters(D.BOSS_POOL, 'boss');
const all = [...units, ...outposts, ...bosses];
assert.equal(count(all, 'id'), all.length, '发现重复 ID，需检查枚举');
const heroes = [...M.HEROES_META].sort((a, b) => a.id.localeCompare(b.id, 'en'));
const live = heroes.filter(h => previews[h.id]?.live);

// 与预览工坊共用选单和事件构造。仅替换舞台及 HUD，断言实际交给舞台的事件。
const studio = Object.create(PreviewStudio.prototype);
const selectable = studio._getAllHeroes();
assert.deepEqual(Array.from(selectable, t => t.id).sort(), Array.from(units, t => t.id).sort());
studio._liveEnsure = () => true;
studio._skillStatus = () => {};
studio._getSampleSquad = () => ({ boss: D.getStageEncounter(1, 'boss', { boss:[bosses[0].id] }) });
const supportEvents = [];
for (const [side, rows, pool] of [['ally', units, selectable], ['outpost', outposts, D.OUTPOST_POOL], ['boss', bosses, D.BOSS_POOL]]) {
  for (const row of rows) {
    let events;
    studio._livePlay = make => { events = make(); };
    studio._showAttack(pool.find(t => t.id === row.id), side, true);
    if (row.support) {
      assert.ok(events.some(e => e.type === 'amp_cast'), row.id);
      const strikes = events.filter(e => e.type === 'strike');
      assert.ok(strikes.length && strikes.every(e => e.slotIdx !== 1), row.id);
      supportEvents.push([row.name, row.action, strikes.map(e => (e.slotIdx + 1) + ' 号' + (e.isRetrigger ? '再动' : '出手')).join(' → ')]);
    } else {
      assert.equal(events.length, 1);
      const ev = events[0];
      assert.equal(ev.type, side === 'ally' ? 'strike' : 'boss_attack');
      assert.equal(ev.templateId, row.id);
      assert.equal(ev.unitId, row.unit);
      assert.equal(AttackMotion.profile(ev.unitId, ev.vfx, side !== 'ally', ev.templateId).kind, row.kind);
    }
  }
}
const demos = new Map();
let simulated = 0;
for (const h of heroes) {
  const cfg = previews[h.id];
  assert.ok(cfg?.live, h.id + ' 未接入局内舞台');
  const items = cfg.items.filter(i => i.kind !== 'live_reset' && i.arg !== 'reset');
  demos.set(h.id, items);
  for (const item of items) {
    assert.equal(typeof studio['_skillPlay_' + item.kind], 'function', h.id + ' ' + item.kind);
    if (item.kind === 'live_scene') {
      const scene = context.previewScene(h, item.arg);
      assert.ok(scene.events.length, h.name + ' ' + item.label + ' 缺示例事件');
      simulated++;
    }
  }
}
// 人工维护规则检查点。入口、数量、事件、素材和动作分配取运行时配置。
const checks = {
  hero_01: ['hero_slash', '满段追斩与疾风、一闪的触发时点。看入槽、拔刀和伤害是否同步。'],
  hero_02: ['aegis_ward', '起盾后区分全挡、漏伤与回春。敌人未出伤时对照霜晶留盾和盾山。'],
  hero_03: ['climaxReplay(state', '普通换牌与洗牌后加攻分开。满堂彩重放被弃效果。'],
  hero_04: ["kind: 'goldRain', dmg", '对照 3G 与 8G 的金币数、伤害和破招，再看透支后的负债。'],
  hero_05: ['const n = (lynnFx.lynnSoloTriple', '对照补位数和位置。独行三击，头狼带动相邻队员。'],
  hero_06: ['const hasTrioAlly', '3 号位带动指定队友。对照重复触发与三重奏新增的队员。'],
  hero_07: ['const catalyzed =', '对照催化当回合的蓄毒与下一回合结算，再看毒根和淬炼。'],
  hero_08: ['const slotRuneUsed', '核对兵纹与魂印的生效槽位，区分神装单槽增幅与阵纹全队加成。'],
  hero_09: ['const rotR1', '对照轮值对象、鉴宝倍率和双轮值追加的右邻秘宝。'],
  hero_10: ['abyssStrike:', '深渊随契约代价数加伤，赎罪按解除的代价数返金。'],
  hero_11: ['higanSlashLv:', '从自扣血追到增伤或护盾，对照致命锁血与下回合反击。'],
  hero_12: ['const isLottieJp', '区分重掷、厄运保底、必中加伤和最高运势队员再动。']
};
const lines = [];
const p = (...s) => lines.push(...s);
function table(header, rows) {
  const row = cells => '| ' + cells.map(v => String(v).replaceAll('|', '\\|').replace(/\s+/g, ' ')).join(' | ') + ' |';
  p(row(header), row(header.map(() => '---')), ...rows.map(row), '');
}
const active = all.filter(x => !x.support);
const missing = all.filter(x => !x.attack || x.fallback);
const reused = group(active, 'variant').filter(([, rows]) => rows.length > 1);
const selected = rows => rows.map(x => x.name).join('、');
const summary = rows => rows.map(x => x.name + '（' + x.action + '）').join('、');
p('# 《王牌小队》战斗表现盘点 · 2026-12-12', '',
  '## 先看实际出手', '',
  `工坊可选 ${all.length} 个单位和敌人，其中 ${active.length} 个普通攻击采用 ${count(active, 'kind')} 种动作、${count(active, 'trajectory')} 种轨迹、${count(active, 'variant')} 种轨迹与配色组合。另有 ${supportEvents.length} 张辅助卡展示队友联动。${live.length} 位主将的技能点播共用局内舞台。`, '',
  `按${here(motion, 'function profile(', '实际模型与模板 ID')}选择动作。表中近战、远程、动作和配色只统计直接攻击者。图集按实际 attack 文件路径去重，替身指实际模型与原设不同的条目。商店包含在我方内。`, '');
table(['对象','条目','图集','替身','辅助','近战','远程','动作','轨迹 × 配色','回退'],
  [['我方', units], ['其中商店', shop], ['前哨', outposts], ['首领', bosses], ['合计', all]].map(([name, rows]) => {
    const atk = rows.filter(x => !x.support);
    const far = atk.filter(x => x.ranged).length;
    return [name, rows.length, count(rows, 'attack'), rows.filter(x => x.substitute).length,
      rows.length-atk.length, atk.length-far, far, count(atk,'kind'), count(atk,'variant'), atk.filter(x => x.fallback).length];
  }));
p(`含辅助卡在内的模型映射共有 ${count(all,'kind')} 种动作、${count(all,'variant')} 种组合。模板上的旧特效键供新增模型回退使用。复用次数按模板计，局内出现频率还受选牌和敌人行动循环影响。`, '');
if (missing.length) {
  table(['对象','缺项'], missing.map(x => [x.name, [x.fallback && '动作回退', !x.attack && '攻击图集'].filter(Boolean).join('、')]));
} else p('所有模板均有专门映射，攻击图集文件齐全。', '');
p('## 同动作与同模型的复用', '',
  `- 我方对照 ${summary(units.filter(r => ['u_core_marker','u_core_executioner'].includes(r.id)))}。`,
  `- 前哨对照 ${summary(outposts.filter(r => ['o_spellblade','o_sparrow','o_towershield'].includes(r.id)))}。`,
  `- 全部直接攻击者中，有 ${reused.length} 组同时复用轨迹与配色。下表按每组覆盖数量排序，选取前五组。`, '');
table(['动作','笔势','配色','数量','使用者'], reused.slice(0,5).map(([,rows]) => [rows[0].label,code(rows[0].stroke || '基础'),code(rows[0].hue),rows.length,selected(rows)]));
p('前哨中共用攻击图集的各组可按下表对照。', '');
table(['模型','实际动作'], group(outposts,'attack').filter(([,r]) => r.length > 1).map(([,r]) => [code(r[0].unit),summary(r)]));
p('## 辅助卡与特殊命中', '',
  `队员从靠近敌人的右侧 1 号位向左依次行动。工坊将辅助放在 2 号位，通过${here(preview, 'const { events } = window.MT.V14_ENGINE.executeStrike', '实际结算')}生成${here(engine, "type: 'amp_cast'", '施法事件')}和受影响队员的出手。核对${here(battle, "ev.type === 'amp_cast'", '连线')}与下表中的对象。`, '');
table(['辅助卡','规则','工坊中随施法展示的出手'],supportEvents);
p(`1. ${here(main, 'playEvents(strikeRes.events', '实战事件')}与${here(preview, '_showAttack(tpl, group, play)', '工坊攻击示例')}都交给${here(preview, 'live.stage.playEvents(', '局内舞台')}。${here(battle, 'const strikeX = form.ranged', '队员')}和${here(battle, 'const lungeX = form.ranged', '敌方')}按射程选择位移，${here(battle, 'AttackMotion.draw(', '同一轨迹')}在${here(motion, 'function draw(ctx,form', '动画')}过半时命中。`,
  `2. 飞刀走单独弹道。影袭使用对应模型的动作，琳恩补位调用主将演出。${here(battle, 'const special = ev.higanSlashLv', '主将联动')}、闪避、格挡或锁血时，普通命中会减弱，为技能或防御反馈留出空间。`, '',
  '## 主将与技能', '',
  `共 ${[...demos.values()].reduce((n,a) => n+a.length,0)} 个点播选项（剔除重置）。脚本核查点播方法，并在隔离环境运行 ${simulated} 个${here(preview,'function makeScene(', '引擎示例')}，检查是否生成事件。露西娅连段与克莱尔格挡等专用示例检查入口。实际画面、节奏和遮挡需在舞台验收。`, '');
table(['主将','技能','点播数','验收点'],heroes.map(h => {
  const [marker, check] = checks[h.id];
  return [here(engine,marker,h.name),here(preview,h.id+': {',h.skillName),demos.get(h.id).length,check];
}));
p(`对照[主将动作](../js/heroActors.js)、[技能绘制](../js/heroChoreography.js)、[克莱尔冰墙](../js/aegis.js)与${here(meta,'const HEROES_META','主将配置')}。${here(main,'_syncHeroGauge(st, flashed', '剑势槽')}仅供露西娅使用。`, '',
  '## 全量明细', '',
  '同动作、同组合均含本条，按各节直接攻击者独立计数。同组合要求动作、配色都相同。标「替」的是实际出场的替身模型。', '');
function list(title, rows, enemy = false) {
  const atk = rows.filter(r => !r.support);
  const kinds = new Map(group(atk, 'kind'));
  const variants = new Map(group(atk, 'variant'));
  p(`### ${title}（${rows.length}）`, '');
  table(['名称', 'ID', enemy ? '行动循环' : '来源 · 主题 · 档', '攻击图集 ID', '出手', '配色', '同动作', '同组合'],
    rows.map(r => [r.name, code(r.id), enemy ? r.cycle : [({ starter: '基础', shop: '商店', token: '衍生' })[r.source], r.theme, r.tier].join(' · '),
      (r.substitute ? '替 ' : '') + code(r.unit), r.action,
      ...(r.support ? ['—','—','—'] : [code(r.hue),kinds.get(r.kind).length,variants.get(r.variant).length])]));
}
list('我方单位',units);
list('前哨',outposts,true);
list('首领',bosses,true);
p('## 复查方法', '', '从午夜酒馆目录运行以下命令。第一条检查全部模型映射，第二条生成本报告。', '',
  '    node tools/check-attack-motion.cjs','    node tools/audit-battle-fx.cjs > docs/战斗表现盘点-20261212.md', '');
process.stdout.write(lines.join('\n'));
