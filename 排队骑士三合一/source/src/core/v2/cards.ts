// v2 卡池：圣盾 10 + 影刃 10 + 深渊 10 + 霜境 10 + 中立 4，召唤物 3，机制敌人 4（数据来自 CONTENT-DESIGN.md 第 7、8、11 章）。
// 从 prototype/cards.js 移植，卡牌顺序必须和原型一致（随机组队按卡池下标抽卡）。
// 钩子签名：(s, u, payload, A)，A 为 engine.ts 的 API。所有事件都会广播给场上全部单位，钩子自己判断是否与自己有关。
// art 是原型素材键（prototype/units.js），接入正式界面时再映射到游戏的素材清单。
import type { CardDef, Faction, Payload, Side, Unit } from './types';
import { registerV4Catalog } from './v4Cards';

export const CARDS: Record<string, CardDef> = {};
const card = (o: CardDef): CardDef => { CARDS[o.id] = o; return o; };
const me = (u: Unit, p: Payload): boolean => p.unit === u;
const opp = (u: Unit): Side => (1 - u.side) as Side;

// ================= 圣盾 =================
card({ id: 'squire', name: '银卫侍从', faction: 'shield', tier: 1, role: '启动', pos: 'front', atk: 1, hp: 4, art: 'l_shield',
  text: '开战时：自身和后邻友军各获得 1 层格挡', lv3: '改为自身和身后所有友军',
  on: { start(s, u, p, A) {
    A.addBlock(s, u, 1);
    const rear = A.lv3(u) ? A.behind(s, u) : [A.back(s, u)];
    for (const x of s.mastery && u.side === 0 ? rear.slice(0, 2) : rear) if (x) A.addBlock(s, x, 1);
  } } });

card({ id: 'recruit', name: '圣殿新兵', faction: 'shield', tier: 1, role: '启动', pos: 'front', atk: 2, hp: 4, art: 'l_vigil',
  text: '受击时：若消耗了格挡，本场 +1 伤害', lv3: '改为 +2',
  on: { hit(s, u, p, A) {
    if (!p.blockUsed) return;
    if (me(u, p)) A.buff(s, u, A.lv3(u) ? 2 : 1, 0);
    else if (!s.forks || !p.unit || A.ahead(s, u) !== p.unit) return;
    if (s.tactics && !u.stun && A.useOnce(u, me(u, p) ? 'riposte' : 'supportRiposte', 1))
      A.extraAttack(s, u, () => A.enemyFront(s, u), { label: me(u, p) ? '格挡反击' : '援击' });
  } } });

card({ id: 'templar', name: '日石圣骑', faction: 'shield', tier: 2, role: '引擎', pos: 'front', atk: 2, hp: 6, art: 'l_templar',
  text: '受击时：若消耗了格挡，后邻友军获得 1 层格挡（每场 3 次）', lv3: '每场 5 次',
  on: { hit(s, u, p, A) {
    if (!me(u, p) || !p.blockUsed) return;
    const b = A.back(s, u);
    if (b && A.useOnce(u, 'pass', A.lv3(u) ? 5 : 3)) A.addBlock(s, b, 1);
  } } });

card({ id: 'wall', name: '盾墙卫士', faction: 'shield', tier: 2, role: '支撑', pos: 'mid', atk: 1, hp: 7, art: 'l_warden',
  text: '援护（邻格）：相邻友军被单体施法、狙击、拉拽选中时改由自己承受', lv3: '援护范围改为身后所有友军',
  taunt: (u) => (u.lvl >= 3 ? 'behind' : 'adjacent') });

card({ id: 'lion', name: '碧鬃战狮', faction: 'shield', tier: 3, role: '引擎', pos: 'back', atk: 3, hp: 4, art: 'l_azurelion',
  text: '交锋后：1 号位友军获得 2 点临时护盾', lv3: '改为 1、2 号位友军',
  on: { afterClash(s, u, p, A) {
    const L = A.targetSlots(s, u.side);
    for (const x of new Set(L.slice(0, A.lv3(u) ? 2 : 1))) A.addShield(s, x, 2);
  } } });

card({ id: 'sunriser', name: '晨曦骑士', faction: 'shield', tier: 3, role: '引擎', pos: 'back', atk: 4, hp: 5, art: 'l_sunriser',
  text: '友军每消耗 1 层格挡，自身充能 +1；充能 3 时对敌方 1 号位施法（等于自身伤害）', lv3: '充能 2 即释放',
  charge: (u) => (u.lvl >= 3 ? 2 : 3),
  fire(s, u, A) { A.castDamage(s, u, () => A.enemyFront(s, u), u.atk, '晨曦'); },
  on: { blockConsumed(s, u, p, A) { if (A.isAlly(u, p.unit)) A.addCharge(s, u, 1); } } });

card({ id: 'maiden', name: '日石修女', faction: 'shield', tier: 3, role: '支撑', pos: 'back', atk: 2, hp: 5, art: 'l_angel', artNote: '临时用 f1_support',
  text: '交锋后：为受伤最重的友军恢复 2 点血量', lv3: '同时为该友军加 1 层格挡（每场 2 次）',
  on: { afterClash(s, u, p, A) {
    const hurt = A.allies(s, u).filter((x) => x.hp < x.maxHp).sort((a, b) => (b.maxHp - b.hp) - (a.maxHp - a.hp))[0];
    if (!hurt) return;
    A.heal(s, hurt, 2);
    if (A.lv3(u) && A.useOnce(u, 'blk', 2)) A.addBlock(s, hurt, 1);
  } } });

card({ id: 'vanguard', name: '银鬃先锋', faction: 'shield', tier: 4, role: '桥接', bridge: '熔岩', pos: 'mid', atk: 4, hp: 9, art: 'l_knight',
  text: '前邻友军受伤后：若仍存活，本场生命 +1', lv3: '—',
  on: { damaged(s, u, p, A) { if (p.unit && p.unit === A.ahead(s, u) && p.unit.hp > 0) A.buff(s, p.unit, 0, 1); } } });

card({ id: 'windblade', name: '风刃统领', faction: 'shield', tier: 4, role: '桥接', bridge: '影刃', pos: 'mid', atk: 5, hp: 7, art: 'l_windblade',
  text: '补位时：自身和后邻友军各获得 1 层格挡', lv3: '改为自身和身后所有友军',
  on: { enterFront(s, u, p, A) {
    if (!me(u, p)) return;
    A.addBlock(s, u, 1);
    for (const x of A.lv3(u) ? A.behind(s, u) : [A.back(s, u)]) if (x) A.addBlock(s, x, 1);
  } } });

card({ id: 'ironcliffe', name: '铁崖守护者', faction: 'shield', tier: 5, role: '终端', pos: 'front', size: 2, atk: 6, hp: 18, art: 'l_ironcliffe',
  text: '巨型（2 格）。援护全队；每承受一次被援护重定向的效果，获得 1 层格挡（每场 3 次）；全队受到的伤害 15% 转给自己', lv3: '分摊比例 30%',
  taunt: () => 'all',
  share: (u) => (u.lvl >= 3 ? 0.3 : 0.15),
  on: { redirected(s, u, p, A) { if (me(u, p) && A.useOnce(u, 'cliff', 3)) A.addBlock(s, u, 1); } } });

// ================= 影刃 =================
card({ id: 'fox', name: '灯笼狐', faction: 'blade', tier: 1, role: '启动', pos: 'mid', atk: 2, hp: 4, art: 's_fox',
  text: '补位时：对敌方 1 号位施法 1 点', lv3: '施法 2 点',
  on: {
    enterFront(s, u, p, A) { if (me(u, p)) A.castDamage(s, u, () => A.enemyFront(s, u), s.foxfire && u.side === 0 ? u.atk : A.lv3(u) ? 2 : 1, '灯笼狐'); },
    swapped(s, u, p, A) {
      if (s.tactics && me(u, p) && p.why === 'swap' && A.front(s, u.side) === u)
        A.castDamage(s, u, () => A.enemyFront(s, u), s.mastery && u.side === 0 ? u.atk + u.lvl : u.lvl + 1, '换位狐火');
    },
  } });

card({ id: 'stepper', name: '影步忍徒', faction: 'blade', tier: 1, role: '启动', pos: 'front', atk: 3, hp: 3, art: 's_step', artNote: '临时用 neutral_silhouettetracer',
  text: '交锋后：若自身受伤，与后邻友军换位（每场 1 次）', lv3: '每场 2 次',
  masteryStart(s, u, p, A) {
    if (u.side === 0 && u.lvl >= 2 && A.useOnce(u, 'veil', 1)) A.addShield(s, u, u.lvl);
  },
  on: { hit(s, u, p, A) {
    if (s.mastery && u.side === 0 && u.lvl >= 2 && me(u,p) && A.idx(s,u) === 0) u.uses.frontHit = 1;
  }, afterClash(s, u, p, A) {
    const b = A.back(s, u);
    if (s.mastery && u.side === 0 && u.lvl >= 2) {
      const hurt = u.hp < u.maxHp || u.uses.frontHit;
      delete u.uses.frontHit;
      if (!hurt || A.idx(s, u) !== 0 || !b || b.obstacle || b.size !== 1 || !A.useOnce(u, 'step', A.lv3(u) ? 2 : 1)) return;
      if (!A.swapUnits(s, u, b)) return;
      if (A.lv3(u) && A.def(b).on?.enterFront) A.addBlock(s, b, 2, { src: u.uid, why: 'step' });
      if (!u.stun && A.useOnce(u, 'pursue', 1))
        A.extraAttack(s, u, () => A.enemyFront(s, u), { label: '影步追击' });
      return;
    }
    if (u.hp < u.maxHp && b && b.size === 1 && A.useOnce(u, 'step', A.lv3(u) ? 2 : 1)) A.swapUnits(s, u, b);
  } } });

card({ id: 'fanblade', name: '扇刃刺客', faction: 'blade', tier: 2, role: '引擎', pos: 'mid', atk: 3, hp: 5, art: 's_backstab',
  text: '补位时：下一次常规攻击获得连击', lv3: '连击两次',
  on: {
    enterFront(s, u, p, A) { if (me(u, p)) u.combo = A.lv3(u) ? 2 : 1; },
    swapped(s, u, p, A) {
      if (s.tactics && me(u, p) && p.why === 'swap' && A.front(s, u.side) === u && !u.stun && A.useOnce(u, 'fast', 1))
        A.extraAttack(s, u, () => A.enemyFront(s, u), { label: '换位突袭' });
    },
  } });

card({ id: 'panda', name: '竹林熊猫', faction: 'blade', tier: 2, role: '支撑', pos: 'front', atk: 2, hp: 7, art: 's_viper', artNote: '临时用 f2_support',
  text: '受伤后：若存活，与后邻友军换位（每场 2 次）', lv3: '换位后自身获得 1 层格挡',
  on: { damaged(s, u, p, A) {
    if (!me(u, p) || u.hp <= 0) return;
    const b = A.back(s, u);
    if (b && b.size === 1 && A.useOnce(u, 'roll', 2) && A.swapUnits(s, u, b) && A.lv3(u)) A.addBlock(s, u, 1);
  } } });

card({ id: 'seeker', name: '寻刃者', faction: 'blade', tier: 3, role: '引擎', pos: 'mid', atk: 4, hp: 5, art: 's_hunter',
  text: '位于 2 号位时：1 号位友军常规攻击，自身同步攻击同一目标（协同，无反撞）', lv3: '位于 2、3 号位都生效',
  on: { clashAttack(s, u, p, A) {
    if (!A.isAlly(u, p.unit) || p.unit === u) return;
    const i = A.targetSlots(s, u.side).indexOf(u);
    if (i === 1 || (A.lv3(u) && i === 2)) A.extraAttack(s, u, () => (p.target && !p.target.dead ? p.target : A.enemyFront(s, u)), { label: 'assist' });
  } } });

card({ id: 'stormkage', name: '风暴影', faction: 'blade', tier: 3, role: '引擎', pos: 'back', atk: 3, hp: 6, art: 's_master',
  text: '己方每发生一次补位，充能 +1；充能 3 时狙击敌方队尾（攻击，受援护拦截）', lv3: '充能 2 即释放',
  charge: (u) => (u.lvl >= 3 ? 2 : 3),
  fire(s, u, A) { A.extraAttack(s, u, () => A.enemyTail(s, u), { snipe: true, label: 'snipe' }); },
  on: { sideRefill(s, u, p, A) { if (p.side === u.side) A.addCharge(s, u, 1); } } });

card({ id: 'fourwinds', name: '四风法师', faction: 'blade', tier: 3, role: '支撑', pos: 'back', atk: 3, hp: 6, art: 's_fourwinds',
  text: '开战时：击退敌方 1 号位', lv3: '开战时和第 4 轮交锋后各一次',
  on: {
    start(s, u, p, A) { A.knockback(s, opp(u)); },
    afterClash(s, u, p, A) { if (A.lv3(u) && s.round === 4) A.knockback(s, opp(u)); },
  } });

card({ id: 'phantom', name: '死亡幻影', faction: 'blade', tier: 4, role: '桥接', bridge: '沙阵', pos: 'mid', atk: 5, hp: 7, art: 's_ninja',
  text: '自身每次换位，若自己不在队尾，为队尾友军蓄力 +1', lv3: '蓄力改为 +2',
  on: { swapped(s, u, p, A) {
    if (!me(u, p)) return;
    const L = A.allies(s, u);
    const tail = L[L.length - 1];
    if (tail && tail !== u) A.addCharge(s, tail, A.lv3(u) ? 2 : 1);
  } } });

card({ id: 'monk', name: '怒拳武僧', faction: 'blade', tier: 4, role: '桥接', bridge: '圣盾', pos: 'back', atk: 4, hp: 9, art: 'n_kiri', artNote: '临时用 neutral_mercdaggerkiri',
  text: '插队：1 号位友军即将受致命一击时，插到 1 号位承受这一击，并获得 1 层格挡（每场 1 次）', lv3: '每场 2 次',
  insert: (s, u) => (u.uses.ins || 0) < (u.lvl >= 3 ? 2 : 1),
  onInsert(s, u, p, A) { u.uses.ins = (u.uses.ins || 0) + 1; A.addBlock(s, u, 1); } });

card({ id: 'chakri', name: '查克里化身', faction: 'blade', tier: 5, role: '终端', pos: 'front', size: 2, atk: 7, hp: 16, art: 's_dancer',
  text: '巨型（2 格），横扫。补位时获得连击；己方每发生一次补位，自身 +1 伤害', lv3: '每次补位 +2 伤害',
  on: {
    enterFront(s, u, p, A) { if (me(u, p)) u.combo = 1; },
    sideRefill(s, u, p, A) { if (p.side === u.side) A.buff(s, u, A.lv3(u) ? 2 : 1, 0); },
  } });

// ================= 深渊 =================
// 死亡是资源：亡语、吞噬制造死亡，坟场计数和传功把力量留给后排。
const ally = (u: Unit, p: Payload): boolean => !!p.unit && p.unit !== u && p.unit.side === u.side;

card({ id: 'shade', name: '影子', faction: 'token', tier: 0, role: '召唤物', pos: 'front', atk: 1, hp: 1, art: 'a_shade',
  text: '影爬虫的召唤物', lv3: '—' });

card({ id: 'crawler', name: '影爬虫', faction: 'abyss', tier: 1, role: '启动', pos: 'front', atk: 2, hp: 3, art: 'a_crawler',
  text: '亡语：召唤一个 1/1 影子（填入 1 号位）', lv3: '召唤两个',
  on: { death(s, u, p, A) { for (let i = 0; i < (A.lv3(u) ? 2 : 1); i++) A.summon(s, u.side, 'shade', 1, 'front', u); } } });

card({ id: 'nightsorrow', name: '夜哀刺客', faction: 'abyss', tier: 1, role: '启动', pos: 'front', atk: 3, hp: 2, art: 'a_nightsorrow',
  text: '亡语：对敌方 1 号位施法 2 点', lv3: '改为对敌方 1、2 号位各施法 2 点',
  on: { death(s, u, p, A) {
    if (s.expedition && A.lv3(u)) {
      for (const t of A.targetSlots(s, opp(u)).slice(0, 2)) A.castDamage(s, u, t, 2, '夜哀');
      return;
    }
    A.castDamage(s, u, () => A.enemyFront(s, u), 2, '夜哀');
    if (A.lv3(u)) A.castDamage(s, u, () => A.line(s, opp(u))[1], 2, '夜哀');
  } } });

card({ id: 'darkspine', name: '暗脊魔', faction: 'abyss', tier: 2, role: '引擎', pos: 'mid', atk: 2, hp: 5, art: 'a_darkspine',
  text: '其他友军阵亡时：自身本场 +1 伤害', lv3: '改为 +1/+1',
  on: { allyDeath(s, u, p, A) { if (ally(u, p)) A.buff(s, u, 1, A.lv3(u) ? 1 : 0); } } });

card({ id: 'gloomchaser', name: '幽影追猎者', faction: 'abyss', tier: 2, role: '支撑', pos: 'front', atk: 2, hp: 4, art: 'a_gloomchaser',
  text: '战备结束时：吞噬后邻友军（触发其亡语），获得其伤害和血量', lv3: '吞噬后邻两名友军',
  on: { prep(s, u, p, A) {
    for (let i = 0; i < (A.lv3(u) ? 2 : 1); i++) { const b = A.back(s, u); if (b && b.size === 1) A.devour(s, u, b, { hp: true }); }
  } } });

card({ id: 'shadowdancer', name: '影舞者', faction: 'abyss', tier: 3, role: '引擎', pos: 'back', atk: 3, hp: 6, art: 'a_shadowdancer',
  text: '友军亡语每触发一次：对敌方 1 号位施法 2 点', lv3: '施法 3 点',
  on: { deathrattle(s, u, p, A) { if (p.unit!.side === u.side) A.castDamage(s, u, () => A.enemyFront(s, u), (A.lv3(u) ? 3 : 2) + (s.tactics ? p.unit!.lvl : 0), '影舞'); } } });

card({ id: 'bloodmoon', name: '血月祭司', faction: 'abyss', tier: 3, role: '引擎', pos: 'front', atk: 4, hp: 3, art: 'a_bloodmoon',
  text: '亡语：传功，后邻友军获得自身死前 50% 的伤害与血量上限', lv3: '75%',
  on: { death(s, u, p, A) {
    const heir = A.line(s, u.side)[u.deadIdx ?? -1];
    if (!heir) return;
    const r = A.lv3(u) ? 0.75 : 0.5;
    A.buff(s, heir, Math.floor(u.atk * r), Math.floor(u.maxHp * r));
  } } });

card({ id: 'daemongate', name: '恶魔之门', faction: 'abyss', tier: 3, role: '支撑', pos: 'back', atk: 0, hp: 8, obstacle: true, art: 'a_daemongate',
  text: '障碍物（不攻击、稳固）。交锋后：若有空格，从坟场以 1 血复活一个阶层最低的友军到队尾（每场 1 次）', lv3: '每场 2 次',
  on: { afterClash(s, u, p, A) {
    if ((u.uses.gate || 0) >= (A.lv3(u) ? 2 : 1) || A.freeSlots(s, u.side) <= 0 || !s.grave[u.side].length) return;
    u.uses.gate = (u.uses.gate || 0) + 1;
    A.revive(s, u.side, (g) => [...g].sort((a, b) => a.tier - b.tier)[0], 'back', 1);
  } } });

card({ id: 'ninemoons', name: '九月收割者', faction: 'abyss', tier: 4, role: '桥接→熔岩', pos: 'mid', atk: 5, hp: 8, art: 'a_ninemoons',
  text: '战备结束时：吞噬后邻友军（触发其亡语），获得其伤害、血量和技能', lv3: '吞噬后邻两名友军',
  on: { prep(s, u, p, A) {
    for (let i = 0; i < (A.lv3(u) ? 2 : 1); i++) { const b = A.back(s, u); if (b && b.size === 1) A.devour(s, u, b, { steal: true, hp: true }); }
  } } });

card({ id: 'siren', name: '塞壬', faction: 'abyss', tier: 4, role: '桥接→霜境', pos: 'back', atk: 5, hp: 10, art: 'a_siren',
  text: '溢出转化：友军召唤因满格失败时，对敌方 1 号位施法 2 点', lv3: '施法 3 点，并给随机友军 +1 伤害',
  on: { summonFail(s, u, p, A) {
    if (p.side !== u.side) return;
    A.castDamage(s, u, () => A.enemyFront(s, u), A.lv3(u) ? 3 : 2, '塞壬');
    // 只在召唤失败的当下检查冰冻。后续才施加的冰冻仍会提高普通施法伤害。
    if (s.tactics && A.enemyFront(s, u)?.stun && A.useOnce(u, 'echo', 1))
      A.castDamage(s, u, () => A.enemyFront(s, u), A.lv3(u) ? 3 : 2, '冰爆');
    if (A.lv3(u)) { const L = A.line(s, u.side).filter((x) => !x.obstacle); A.buff(s, L[Math.floor(A.rand(s) * L.length)], 1, 0); }
  } } });

card({ id: 'juggernaut', name: '吞噬巨兽', faction: 'abyss', tier: 5, role: '终端·巨型', pos: 'back', size: 2, atk: 9, hp: 18, art: 'a_juggernaut', resonance: true,
  text: '亡语共鸣：友军亡语触发两次；非衍生友军每阵亡一名，自身 +1 伤害', lv3: '改为 +1/+1',
  on: { allyDeath(s, u, p, A) { if (ally(u, p) && !p.unit!.token) A.buff(s, u, 1, A.lv3(u) ? 1 : 0); } } });

// ================= 霜境 =================
// 铺满小兵，冻住敌人的节奏：召唤默认填 1 号位，冰冻打断敌方队首，扩编让队伍更宽。
card({ id: 'wolf1', name: '灵狼', faction: 'token', tier: 0, role: '召唤物', pos: 'front', atk: 1, hp: 1, art: 'f_wolf', text: '雪原追猎者的召唤物', lv3: '—' });
card({ id: 'wolf3', name: '芬里尔灵狼', faction: 'token', tier: 0, role: '召唤物', pos: 'front', atk: 3, hp: 2, art: 'f_wolf', text: '芬里尔战主的召唤物', lv3: '—' });

card({ id: 'snowchaser', name: '雪原追猎者', faction: 'frost', tier: 1, role: '启动', pos: 'back', atk: 2, hp: 4, art: 'f_snowchaser',
  text: '开战时：召唤一只 1/1 灵狼（填入 1 号位）；满格召唤失败时改为自身获得 1 层格挡', lv3: '召唤两只',
  on: { start(s, u, p, A) {
    for (let i = 0; i < (A.lv3(u) ? 2 : 1); i++) {
      const wolf = A.summon(s, u.side, 'wolf1', 1, 'front', u);
      if (!wolf) {
        A.addBlock(s, u, 1);
        const front = A.front(s, u.side);
        if (s.forks && front?.id === 'beetle' && !front.silenced && A.useOnce(front, 'iceguard', 1)) {
          A.addBlock(s, front, 1);
          A.log(s, 'iceguard', {uid:front.uid, src:u.uid});
        }
      } else if (s.reinforced && i === 0 && A.line(s, u.side).some(x => x.id === 'voice' && !x.silenced)) {
        // 风之声照常强化每只召唤物。只有这名追猎者的第一只狼获得留位奖励。
        A.buff(s, wolf, u.lvl, u.lvl);
        A.addBlock(s, wolf, 1);
      }
    }
  } } });

card({ id: 'beetle', name: '冰晶甲虫', faction: 'frost', tier: 1, role: '启动', pos: 'front', atk: 2, hp: 3, art: 'f_beetle',
  text: '受击时：冰冻攻击者（下一轮不能攻击，每场 1 次）', lv3: '每场 2 次',
  on: { hit(s, u, p, A) { if (me(u, p) && p.src && (u.uses.frz || 0) < (A.lv3(u) ? 2 : 1) && A.freeze(s, p.src, u)) u.uses.frz = (u.uses.frz || 0) + 1; } } });

card({ id: 'voice', name: '风之声', faction: 'frost', tier: 2, role: '引擎', pos: 'back', atk: 2, hp: 6, art: 'f_voice',
  text: '己方每召唤一个单位，该单位 +1/+1', lv3: '+2/+2',
  on: { summoned(s, u, p, A) { if (p.unit!.side === u.side) A.buff(s, p.unit, A.lv3(u) ? 2 : 1, A.lv3(u) ? 2 : 1); } } });

card({ id: 'dryad', name: '冰霜树精', faction: 'frost', tier: 2, role: '支撑', pos: 'back', atk: 2, hp: 6, art: 'f_dryad',
  text: '每 2 轮交锋后：最接近释放的敌方蓄力技能 −1', lv3: '第一次改为 −2',
  on: { afterClash(s, u, p, A) {
    if (s.round % 2) return; // 每轮 −1 会和每轮 +1 的蓄力抵消，永久锁死
    const E = A.line(s, opp(u)).filter((x) => A.def(x).charge && x.charge > 0);
    if (!E.length) return;
    E.sort((a, b) => (A.def(a).charge!(a) - a.charge) - (A.def(b).charge!(b) - b.charge)); // 剩余最少的在前
    const n = A.lv3(u) && !u.uses.big ? 2 : 1;
    if (n === 2) u.uses.big = 1;
    E[0].charge = Math.max(0, E[0].charge - n);
    A.log(s, 'delay', { uid: E[0].uid, src: u.uid });
  } } });

card({ id: 'fenrir', name: '芬里尔战主', faction: 'frost', tier: 3, role: '引擎', pos: 'mid', atk: 3, hp: 4, art: 'f_fenrir',
  text: '亡语：召唤一只 3/2 灵狼', lv3: '召唤两只',
  on: { death(s, u, p, A) { for (let i = 0; i < (A.lv3(u) ? 2 : 1); i++) A.summon(s, u.side, 'wolf3', 1, 'front', u); } } });

card({ id: 'drake', name: '霜龙', faction: 'frost', tier: 3, role: '引擎', pos: 'mid', atk: 3, hp: 6, art: 'f_drake', frostCast: true,
  text: '开战时：冰冻敌方 1 号位；被冰冻的敌人受到的施法 +1', lv3: '冰冻敌方 1、2 号位',
  on: { start(s, u, p, A) { for (const x of A.targetSlots(s, opp(u)).slice(0, A.lv3(u) ? 2 : 1)) A.freeze(s, x, u); } } });

card({ id: 'bonechill', name: '刺骨冰墙', faction: 'frost', tier: 3, role: '支撑', pos: 'front', atk: 0, hp: 7, obstacle: true, art: 'f_bonechill',
  text: '障碍物。受击时：冰冻攻击者（每场 2 次）', lv3: '每场 3 次',
  on: { hit(s, u, p, A) { if (me(u, p) && p.src && (u.uses.frz || 0) < (A.lv3(u) ? 3 : 2) && A.freeze(s, p.src, u)) u.uses.frz = (u.uses.frz || 0) + 1; } } });

card({ id: 'gravity', name: '重力井', faction: 'frost', tier: 4, role: '桥接→沙阵', pos: 'back', atk: 0, hp: 10, obstacle: true, anchor: true, art: 'f_gravity',
  expand: (u) => (u.lvl >= 3 ? 2 : 1),
  text: '障碍物。扩编：己方容量 +1（在场时生效）；敌方位移效果对己方失效。交锋后：若有空格，召唤一只 1/1 灵狼（每场 2 次）', lv3: '容量 +2',
  on: { afterClash(s, u, p, A) { if ((u.uses.wolf || 0) < 2 && A.freeSlots(s, u.side) > 0) { u.uses.wolf = (u.uses.wolf || 0) + 1; A.summon(s, u.side, 'wolf1', 1, 'front', u); } } } });

card({ id: 'wolfraven', name: '狼鸦', faction: 'frost', tier: 4, role: '桥接→深渊', pos: 'back', atk: 5, hp: 9, art: 'f_wolfraven',
  text: '友军召唤物阵亡时：对敌方 1 号位施法 1 点', lv3: '施法 2 点',
  on: { allyDeath(s, u, p, A) { if (p.unit!.side === u.side && p.unit!.token) A.castDamage(s, u, () => A.enemyFront(s, u), s.tactics ? u.lvl + 1 : A.lv3(u) ? 2 : 1, '狼鸦'); } } });

card({ id: 'seismic', name: '地震元素', faction: 'frost', tier: 5, role: '终端·巨型', pos: 'back', size: 2, atk: 10, hp: 24, art: 'f_seismic',
  text: '阵型共鸣：己方满编时，开战时和每 3 轮交锋后冰冻敌方前 2 格', lv3: '冰冻敌方前 3 格',
  on: {
    start(s, u, p, A) { if (A.isFull(s, u.side)) for (const x of A.targetSlots(s, opp(u)).slice(0, A.lv3(u) ? 3 : 2)) A.freeze(s, x, u); },
    afterClash(s, u, p, A) { if (s.round % 3 === 0 && A.isFull(s, u.side)) for (const x of A.targetSlots(s, opp(u)).slice(0, A.lv3(u) ? 3 : 2)) A.freeze(s, x, u); },
  } });

// ================= 中立 =================
card({ id: 'sworn', name: '誓盾佣兵', faction: 'neutral', tier: 1, role: '中立', pos: 'front', atk: 2, hp: 5, armor: 1, art: 'n_sworndef',
  text: '护甲 1', lv3: '—' });

card({ id: 'golem', name: '碎盾魔像', faction: 'neutral', tier: 2, role: '中立', pos: 'front', atk: 3, hp: 5, art: 't_statue',
  text: '常规攻击附带碎盾（清空目标全部格挡）', lv3: '—', shatter: true });

card({ id: 'whistler', name: '鸣镝射手', faction: 'neutral', tier: 2, role: '中立', pos: 'back', atk: 3, hp: 3, art: 'n_whistler',
  text: '交锋后：若不在 1 号位，充能 +1；充能 2 时狙击敌方队尾（受援护拦截）', lv3: '—',
  charge: () => 2,
  fire(s, u, A) {
    const later = s.roster && u.side === 0 && !A.useOnce(u, 'openingShot', 1);
    A.extraAttack(s, u, () => A.enemyTail(s, u), { snipe: true, label: 'snipe', attackDelta: later ? -2 : s.mastery && u.side === 0 ? -1 : 0 });
  },
  on: {
    afterClash(s, u, p, A) { if (A.idx(s, u) !== 0) A.addCharge(s, u, 1); },
    blockConsumed(s, u, p, A) {
      if (s.forks && A.def(u).charge && ally(u, p) && A.idx(s, u) > 0 && A.useOnce(u, 'coverShot', 1)) {
        A.log(s, 'coverShot', {uid:u.uid, src:p.unit!.uid});
        A.addCharge(s, u, 1);
      }
    },
  } });

card({ id: 'talon', name: '战爪猎手', faction: 'neutral', tier: 3, role: '中立', pos: 'mid', atk: 3, hp: 6, art: 's_lord',
  text: '开战时：拉拽敌方队尾到 1 号位（受援护拦截）', lv3: '—',
  on: { start(s, u, p, A) {
    const t = A.enemyTail(s, u);
    if (t) A.pullToFront(s, A.redirect(s, t, 'pull'));
  } } });

// ================= 机制敌人（出题用，不进玩家卡池） =================
// intent(x) 返回战场上显示的意图文字，x 是快照里的单位数据。
const emul = (u: { lvl: number; atkScale?: number; scale?: number }): number => (u.lvl === 1 ? 1 : u.lvl === 2 ? 1.5 : 2) * (u.atkScale ?? u.scale ?? 1);

card({ id: 'cannon', name: '沙暴炮台', faction: 'enemy', boss: true, tier: 3, role: '机制', pos: 'back', atk: 1, hp: 10, art: 'n_mechcannon',
  text: '交锋后蓄力 +1；蓄满 3 时对敌方 1 号位施法 6 点（受援护拦截）', lv3: '—',
  answer: '调度者：蓄满前换上满血或带格挡的单位；推阵者：钩到 1 号位打掉；时序者：迟滞推迟炮击',
  charge: () => 3,
  intent: (x) => `${x.charge}/3 → 1号位 ${Math.floor(6 * emul(x))}`,
  fire(s, u, A) { A.castDamage(s, u, () => A.enemyFront(s, u), Math.floor(6 * emul(u)), '炮击'); },
  on: { afterClash(s, u, p, A) { A.addCharge(s, u, 1); } } });

card({ id: 'puncher', name: '连拳斗士', faction: 'enemy', boss: true, tier: 3, role: '机制', pos: 'front', atk: 2, hp: 15, art: 'e_warlord',
  text: '位于 1 号位时，每轮常规攻击都附带连击', lv3: '连击两次',
  answer: '调度者：换上有格挡的单位；推阵者：震退到队尾；时序者：冰冻让它停一轮',
  intent: () => '每轮连击',
  on: { beforeAttack(s, u, p, A) { if (A.idx(s, u) === 0) u.combo = A.lv3(u) ? 2 : 1; } } });

card({ id: 'reaper', name: '处刑者', faction: 'enemy', boss: true, tier: 3, role: '机制', pos: 'back', atk: 2, hp: 9, art: 'e_lich',
  text: '每 2 轮交锋后，对敌方 2 号位施法 5 点（受援护拦截）', lv3: '—',
  answer: '调度者：处刑前换上耐打的 2 号位；推阵者：钩到 1 号位打掉；时序者：迟滞推迟处刑',
  charge: () => 2,
  intent: (x) => `${x.charge}/2 → 2号位 ${Math.floor(5 * emul(x))}`,
  fire(s, u, A) { A.castDamage(s, u, () => { const L = A.targetSlots(s, opp(u)); return L[1] || L[0]; }, Math.floor(5 * emul(u)), '处刑'); },
  on: { afterClash(s, u, p, A) { A.addCharge(s, u, 1); } } });

card({ id: 'soul', name: '噬魂者', faction: 'enemy', boss: true, tier: 3, role: '机制', pos: 'front', atk: 2, hp: 12, art: 'a_nightmare',
  text: '敌方每阵亡一名单位，自身 +2/+2；每轮交锋后 +1 伤害', lv3: '—',
  answer: '调度者：换下快死的队首；推阵者：震退它，先清护卫；时序者：冰冻它少挨打',
  intent: () => '吞噬阵亡者',
  on: {
    allyDeath(s, u, p, A) { if (p.unit!.side !== u.side) A.buff(s, u, 2, 2); },
    afterClash(s, u, p, A) { A.buff(s, u, 1, 0); },
  } });

// ================= 跑团扩展中立技术卡（8 张，补齐 CONTENT-DESIGN.md 第 8 章 12/12） =================
card({ id: 'oracle', name: '护旗先知', faction: 'neutral', runOnly: true, tier: 1, role: '中立', pos: 'front', atk: 1, hp: 4, art: 'n_oracle',
  text: '光环：后邻友军 +1 伤害', lv3: '后邻友军 +2 伤害',
  backAtkAura: (u) => (u.lvl >= 3 ? 2 : 1) });

card({ id: 'needler', name: '穿刺佣兵', faction: 'neutral', runOnly: true, tier: 2, role: '中立', pos: 'front', atk: 3, hp: 4, art: 'n_pirate',
  text: '攻击命中附带破甲 1（目标护甲 −1）', lv3: '破甲 2', armorShred: 1 });

card({ id: 'firestarter', name: '纵火者', faction: 'neutral', runOnly: true, tier: 2, role: '中立', pos: 'mid', atk: 2, hp: 4, art: 'n_grenadier',
  text: '交锋后：敌方 1 号位获得 1 层灼烧（每轮交锋后受到等同层数的灼烧伤害）', lv3: '获得 2 层灼烧',
  on: { afterClash(s, u, p, A) { A.addBurn(s, A.enemyFront(s, u), A.lv3(u) ? 2 : 1); } } });

card({ id: 'spellbinder', name: '破咒佣兵', faction: 'neutral', runOnly: true, tier: 3, role: '中立', pos: 'front', atk: 3, hp: 5, art: 'n_mindwarp',
  text: '攻击前：清空敌方 1 号位的临时护盾（破盾）', lv3: '破盾后对其施法 2 点',
  on: { beforeAttack(s, u, p, A) {
    const f = A.enemyFront(s, u);
    if (f && A.clearShield(s, f) && A.lv3(u)) A.castDamage(s, u, f, 2, '破咒');
  } } });

card({ id: 'warlock', name: '血焰术士', faction: 'neutral', runOnly: true, tier: 3, role: '中立', pos: 'mid', atk: 4, hp: 4, art: 'e_pyre',
  text: '攻击命中使敌人获得重伤（本场无法被治疗）', lv3: '同时施加 1 层灼烧', woundOnHit: true,
  on: { hit(s, u, p, A) { if (p.src === u && A.lv3(u) && p.unit) A.addBurn(s, p.unit, 1); } } });

card({ id: 'limiter', name: '奥术限制者', faction: 'neutral', runOnly: true, tier: 4, role: '中立', pos: 'back', atk: 4, hp: 7, art: 'n_justicar',
  text: '开战时：沉默敌方血量最高的单位（清除触发器、光环、蓄力与亡语）', lv3: '同时沉默敌方 1 号位',
  on: { start(s, u, p, A) {
    const E = A.line(s, opp(u)).filter((x) => !x.silenced);
    if (!E.length) return;
    const top = [...E].sort((a, b) => b.hp - a.hp)[0];
    A.silence(s, top);
    if (A.lv3(u)) {
      const f = A.enemyFront(s, u);
      if (f && f !== top) A.silence(s, f);
    }
  } } });

card({ id: 'icegolem', name: '寒冰魔像', faction: 'neutral', runOnly: true, tier: 4, role: '中立', pos: 'front', atk: 5, hp: 10, art: 'n_icegolem',
  text: '稳固（免疫敌方位移）；开战时获得 1 层格挡', lv3: '获得 2 层格挡', steady: true,
  on: { start(s, u, p, A) { A.addBlock(s, u, A.lv3(u) ? 2 : 1); } } });

card({ id: 'akrane', name: '剑圣阿克兰', faction: 'neutral', runOnly: true, tier: 4, role: '中立', pos: 'front', atk: 6, hp: 7, art: 'e_twin',
  text: '顺劈（常规攻击同时命中敌方 1、2 号位）', lv3: '每次顺劈后自身 +1 伤害', cleave: true,
  on: { clashAttack(s, u, p, A) { if (me(u, p) && A.lv3(u)) A.buff(s, u, 1, 0); } } });

// ================= 正式幕末首领（CONTENT-DESIGN.md §11.4，不进玩家卡池） =================
card({ id: 'boss_wolfpunch', name: '狼拳', faction: 'enemy', boss: true, tier: 3, role: '第一幕首领', pos: 'front', atk: 2, hp: 14, art: 'v_fenrir',
  text: '高频连击：位于 1 号位时，每轮常规攻击连击两次', lv3: '—',
  answer: '圣盾格挡吸收连击；推阵者震退到队尾；时序者冰冻打断',
  intent: () => '每轮二连击',
  on: { beforeAttack(s, u, p, A) { if (A.idx(s, u) === 0) u.combo = 2; } } });

card({ id: 'boss_obelisk', name: '沙暴方尖碑', faction: 'enemy', boss: true, tier: 2, role: '首领随从', pos: 'front', atk: 0, hp: 7, obstacle: true, art: 'd_goldob',
  text: '障碍物（稳固、不攻击）。交锋后：使己方队尾蓄力 +1', lv3: '—',
  intent: () => '护盾蓄能',
  on: { afterClash(s, u, p, A) {
    const L = A.line(s, u.side);
    const tail = L[L.length - 1];
    if (tail && tail !== u && A.def(tail).charge) A.addCharge(s, tail, 1);
  } } });

card({ id: 'boss_sandpanther', name: '沙豹', faction: 'enemy', boss: true, tier: 3, role: '第一幕首领', pos: 'back', atk: 2, hp: 13, art: 'd_onyx',
  text: '交锋后蓄力 +1；蓄满 3 时对敌方 1、2 号位各施法 5 点（受援护拦截）', lv3: '—',
  answer: '用钩索/狙击绕过方尖碑直取沙豹，或用迟滞拖慢炮击',
  charge: () => 3,
  intent: (x) => `${x.charge}/3 → 前2位 ${Math.floor(5 * emul(x))}`,
  fire(s, u, A) {
    const dmg = Math.floor(5 * emul(u));
    const E = A.targetSlots(s, opp(u)).slice(0, 2);
    for (const t of E) A.castDamage(s, u, t, dmg, '沙暴炮');
  },
  on: { afterClash(s, u, p, A) { A.addCharge(s, u, 1); } } });

card({ id: 'boss_soulstealer', name: '噬魂者·真身', faction: 'enemy', boss: true, tier: 4, role: '第二幕首领', pos: 'front', atk: 3, hp: 16, art: 'e_void',
  text: '开战时沉默玩家 2 号位；场上任意单位阵亡时自身 +2/+2；每轮交锋后 +1 伤害', lv3: '—',
  answer: '调整站位让次要单位吃沉默；速杀护卫前先震退或冰冻噬魂者',
  intent: () => '开战沉默·噬魂成长',
  on: {
    start(s, u, p, A) {
      const E = A.targetSlots(s, opp(u));
      const tgt = E[1] || E[0];
      if (tgt) A.silence(s, tgt);
    },
    allyDeath(s, u, p, A) { if (p.unit && p.unit !== u) A.buff(s, u, 2, 2); },
    afterClash(s, u, p, A) { A.buff(s, u, 1, 0); },
  } });

card({ id: 'boss_boreal', name: '北境巨兽', faction: 'enemy', boss: true, tier: 4, role: '第二幕首领', pos: 'front', size: 3, atk: 4, hp: 28, steady: true, art: 'e_frostq',
  text: '巨型（3 格横扫）· 稳固（免疫位移）。每 2 轮交锋后冰冻敌方 1 号位', lv3: '—',
  answer: '用护甲、格挡与重伤正面抗压；破甲与灼烧可快速削减巨兽血量',
  intent: () => '3格横扫·稳固·冰冻',
  on: { afterClash(s, u, p, A) { if (s.round % 2 === 0) A.freeze(s, A.enemyFront(s, u), u); } } });

card({ id: 'mech_chassis', name: '机甲底盘', faction: 'enemy', boss: true, mechPart: true, tier: 4, role: '主宰部位', pos: 'front', atk: 2, hp: 14, armor: 2, art: 'e_shield',
  text: '机甲部位。护甲 2；援护邻格；开战时自身与后邻获得 1 层格挡', lv3: '—',
  taunt: () => 'adjacent',
  intent: () => '重盾援护',
  on: { start(s, u, p, A) { A.addBlock(s, u, 1); const b = A.back(s, u); if (b) A.addBlock(s, b, 1); } } });

card({ id: 'mech_sword', name: '机甲剑臂', faction: 'enemy', boss: true, mechPart: true, tier: 4, role: '主宰部位', pos: 'mid', atk: 4, hp: 13, cleave: true, art: 'l_caliber',
  text: '机甲部位。顺劈（常规攻击同时命中敌方 1、2 号位）', lv3: '—',
  intent: () => '顺劈前2位' });

card({ id: 'mech_helm', name: '机甲头盔', faction: 'enemy', boss: true, mechPart: true, tier: 4, role: '主宰部位', pos: 'back', atk: 2, hp: 12, art: 'n_mechcannon',
  text: '机甲部位。交锋后蓄力 +1；蓄满 3 时对敌方 1 号位施法 6 点', lv3: '—',
  charge: () => 3,
  intent: (x) => `${x.charge}/3 → 1号位 ${Math.floor(6 * emul(x))}`,
  fire(s, u, A) { A.castDamage(s, u, () => A.enemyFront(s, u), Math.floor(6 * emul(u)), '主炮'); },
  on: { afterClash(s, u, p, A) { A.addCharge(s, u, 1); } } });

card({ id: 'mech_wing', name: '机甲机翼', faction: 'enemy', boss: true, mechPart: true, tier: 4, role: '主宰部位', pos: 'back', atk: 2, hp: 12, art: 'v_wyvern',
  text: '机甲部位。每 2 轮交锋后冰冻敌方 1 号位', lv3: '—',
  intent: () => '每2轮冰冻',
  on: { afterClash(s, u, p, A) { if (s.round % 2 === 0) A.freeze(s, A.enemyFront(s, u), u); } } });

card({ id: 'mech_prime', name: '机甲主宰·Prime', faction: 'enemy', boss: true, tier: 5, role: '终幕二阶段', pos: 'front', size: 2, atk: 6, hp: 22, armor: 1, steady: true, art: 'm_titan',
  text: '二阶段核心：巨型（2 格横扫）· 稳固 · 护甲 1。交锋后对敌方 1 号位施加 1 层灼烧', lv3: '—',
  answer: '击破任意 2 个机甲部位会触发 Prime 形态降临，留好奥义与破甲/灼烧收割',
  intent: () => '2格横扫·灼烧',
  on: { afterClash(s, u, p, A) { A.addBurn(s, A.enemyFront(s, u), 1); } } });

registerV4Catalog(card);

export const FACTION_NAME: Record<Faction, string> = {
  shield: '圣盾',
  blade: '影刃',
  abyss: '深渊',
  frost: '霜境',
  magma: '熔岩',
  desert: '荒漠',
  neutral: '中立',
  enemy: '敌人',
  token: '召唤物',
};
export const V4_PLAYABLE_FACTIONS = ['shield', 'blade', 'abyss', 'frost', 'magma', 'desert'] as const;
export type V4PlayableFaction = (typeof V4_PLAYABLE_FACTIONS)[number];
/** 原型对等卡池（44 张，与 prototype/cards.js 顺序完全一致） */
export const POOL: CardDef[] = Object.values(CARDS).filter((c) => c.faction !== 'enemy' && c.faction !== 'token' && !c.runOnly);
/** 跑团完整卡池（52 张：40 张四流派 + 12 张中立技术卡，保持旧版兼容） */
export const RUN_POOL: CardDef[] = Object.values(CARDS).filter((c) => !c.v4 && c.faction !== 'enemy' && c.faction !== 'token');
/** V4 六派重构完整玩家卡池（84 张：6 大流派 × 12 张 + 精锐中立 12 张） */
export const V4_POOL: CardDef[] = Object.values(CARDS).filter((c) => c.v4 && c.faction !== 'enemy' && c.faction !== 'token');
export const ENEMY_POOL: CardDef[] = Object.values(CARDS).filter((c) => c.faction === 'enemy');
