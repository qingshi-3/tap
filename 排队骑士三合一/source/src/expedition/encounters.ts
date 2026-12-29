import { CARDS } from '../core/v2/cards';
import type { Aim, Effect, Encounter, Enemy, Threat } from '../trial/encounters';

const enemy = (id: string, name: string, art: string, atk: number, hp: number, armor = 0): Enemy => ({
  id: 'exp_' + id,
  name,
  art,
  atk,
  hp,
  armor,
});
const move = (id: string, name: string, effect: Effect, aim: Aim, power: number): Threat => ({
  source: 'exp_' + id,
  name,
  effect,
  aim,
  power,
});

// null 为只交锋的回合。强狙击前特意空出一轮，供玩家预备援护或击杀施招者。
export const roster: Array<Encounter & { act: number }> = [
  {
    act: 0,
    kind: '普通',
    name: '边关哨卡',
    hint: '第二轮箭射队尾。让耐打的队员压阵，或用援护接箭。',
    enemies: [enemy('guard', '持盾步兵', 'n_sworndef', 2, 6), enemy('bow', '长弓手', 'l_archer', 2, 5)],
    cycle: [null, move('bow', '穿林箭', 'arrow', 'tail', 2), null],
  },
  {
    act: 0,
    kind: '普通',
    name: '狼群突袭',
    hint: '幼狼会撞退队首。让补位时出招的队员紧随其后。',
    enemies: [enemy('wolf', '狂躁幼狼', 'f_wolf', 2, 7), enemy('hound', '逐猎犬', 'n_phasehound', 2, 5)],
    cycle: [null, move('wolf', '扑撞', 'push', 'front', 1), null, move('hound', '追咬', 'arrow', 'second', 2)],
  },
  {
    act: 0,
    kind: '普通',
    name: '甲虫巢穴',
    hint: '甲虫先架盾再横扫。用连击消耗格挡，给前两人留好防护。',
    enemies: [enemy('beetle', '荆棘甲虫', 'f_beetle', 2, 12)],
    cycle: [move('beetle', '蜷缩', 'brace', 'self', 1), null, move('beetle', '横扫', 'sweep', 'two', 1), null],
  },
  {
    act: 0,
    kind: '精英',
    name: '双弓重盾阵',
    hint: '两名弓手分射第 2 格和队尾。先解决队尾的重弓手，或用格挡接住重箭。',
    enemies: [
      enemy('shield', '盾卫', 'l_warden', 2, 10),
      enemy('scout', '轻羽斥候', 'v_scout', 2, 6),
      enemy('longbow', '重弓手', 'n_whistler', 3, 7),
    ],
    cycle: [null, move('scout', '穿隙箭', 'arrow', 'second', 3), null, move('longbow', '重箭', 'crush', 'tail', 5)],
  },
  {
    act: 0,
    kind: '精英',
    name: '怒吼监工',
    hint: '监工先击退，打手随后横扫。别让脆弱的后排过早补上来。',
    enemies: [enemy('foreman', '怒吼监工', 'e_warlord', 3, 14), enemy('bruiser', '双刃打手', 's_ninja', 3, 10)],
    cycle: [null, move('foreman', '驱逐', 'push', 'front', 2), move('bruiser', '双刃斩', 'sweep', 'two', 2), null],
  },
  {
    act: 1,
    kind: '普通',
    name: '血月营地',
    hint: '祭司点燃第 2 格，灼烧会穿过格挡。可以用亡语单位接火。',
    enemies: [enemy('centurion', '铁甲百夫长', 'l_templar', 3, 15), enemy('priest', '血月祭司', 'a_bloodmoon', 3, 11)],
    cycle: [null, move('priest', '血火', 'burn', 'second', 1), move('centurion', '架盾', 'brace', 'self', 1), null],
  },
  {
    act: 1,
    kind: '普通',
    name: '岩隙伏兵',
    hint: '石虫撞开的队首可能成为飞镖的目标。试试稳固单位或障碍物。',
    enemies: [enemy('worm', '掘地石虫', 'e_guardian', 3, 16), enemy('dart', '吹箭手', 's_dart', 3, 11)],
    cycle: [null, move('worm', '掘地', 'push', 'front', 2), move('dart', '飞镖', 'arrow', 'tail', 3), null],
  },
  {
    act: 1,
    kind: '普通',
    name: '刃桥守卫',
    hint: '刀客横扫前排，处刑官盯着第 2 格。提前安排援护接住重击。',
    enemies: [enemy('saber', '守桥刀客', 'n_kiri', 3, 15), enemy('executioner', '处刑官', 'e_lich', 3, 13)],
    cycle: [null, move('saber', '断流斩', 'sweep', 'two', 2), null, move('executioner', '处刑', 'crush', 'second', 5)],
  },
  {
    act: 1,
    kind: '精英',
    name: '死灵法阵',
    hint: '队尾先受灼烧，第四轮还要接重击。用援护分担，或先狙击咒师。',
    enemies: [
      enemy('bone', '守墓人', 'e_skel', 3, 14),
      enemy('witch', '引魂者', 'a_chanter', 3, 10),
      enemy('curse', '死灵咒师', 'a_ritualist', 4, 10),
    ],
    cycle: [
      null,
      move('witch', '魂火', 'burn', 'tail', 1),
      null,
      move('curse', '索命', 'crush', 'tail', 6),
      move('bone', '守墓', 'brace', 'self', 1),
    ],
  },
  {
    act: 1,
    kind: '精英',
    name: '重甲攻城车',
    hint: '前车有护甲，后车重炮瞄准队首。让召唤物接炮，法伤穿甲。',
    enemies: [enemy('ram', '破城槌', 'n_icegolem', 3, 18, 1), enemy('cannon', '攻城炮', 'n_mechcannon', 4, 17)],
    cycle: [null, move('cannon', '轰城', 'crush', 'front', 6), null, move('ram', '碾压', 'sweep', 'two', 3)],
  },
  {
    act: 2,
    kind: '普通',
    name: '禁卫审判',
    hint: '禁卫轮流掩护自身。先用小额攻击破格挡，留好法伤对付行刑者。',
    enemies: [enemy('vanguard', '禁卫重盾', 'l_shield', 4, 19), enemy('headsman', '钢铁行刑者', 'e_guardian', 5, 20)],
    cycle: [
      move('vanguard', '举盾', 'brace', 'self', 1),
      null,
      move('headsman', '斩首', 'crush', 'front', 9),
      move('headsman', '格剑', 'brace', 'self', 1),
      null,
    ],
  },
  {
    act: 2,
    kind: '普通',
    name: '虚空猎场',
    hint: '队尾受狙击后，下一箭落在第 2 格。别把两个核心分别放在这两处。',
    enemies: [
      enemy('reaper', '暗影收割者', 'a_nightsorrow', 4, 15),
      enemy('hunter', '虚空猎手', 'n_voidhunter', 4, 13),
      enemy('sniper', '虚空炮手', 's_dart', 4, 13),
    ],
    cycle: [
      null,
      move('sniper', '贯穿弹', 'crush', 'tail', 8),
      move('hunter', '追猎', 'arrow', 'second', 6),
      null,
      move('reaper', '收割', 'sweep', 'two', 3),
    ],
  },
  {
    act: 2,
    kind: '普通',
    name: '裂隙熔炉',
    hint: '裂隙法师会点燃队首，熔岩兽随后击退。击退后灼烧仍会持续。',
    enemies: [enemy('lava', '熔岩兽', 'm_mankator', 4, 22), enemy('rift', '裂隙法师', 'm_bloodcaller', 4, 20)],
    cycle: [null, move('rift', '熔火', 'burn', 'front', 3), move('lava', '冲撞', 'push', 'front', 5), null],
  },
  {
    act: 2,
    kind: '精英',
    name: '四卫封锁',
    hint: '前卫撞散队伍，后排再压制第 2 格和队尾。逐个击破可减少攻势。',
    enemies: [
      enemy('horn', '铁角前卫', 'v_rhyno', 4, 14),
      enemy('blade', '禁卫刀手', 'l_windblade', 5, 13),
      enemy('mage', '禁卫术士', 'v_mage', 4, 11),
      enemy('ranger', '禁卫弓手', 'n_windrunner', 4, 10),
    ],
    cycle: [
      null,
      move('horn', '突围', 'push', 'front', 3),
      move('mage', '灼印', 'burn', 'second', 1),
      null,
      move('ranger', '破阵箭', 'crush', 'tail', 7),
      move('blade', '旋斩', 'sweep', 'two', 3),
    ],
  },
  {
    act: 2,
    kind: '精英',
    name: '狂怒巨像',
    hint: '巨像独自发动所有招式。对准重拳回合冰冻它，能同时阻止交锋。',
    enemies: [enemy('colossus', '狂怒巨像', 'f_seismic', 5, 49)],
    cycle: [
      null,
      move('colossus', '震地', 'sweep', 'two', 3),
      null,
      move('colossus', '重拳', 'crush', 'front', 8),
      move('colossus', '岩甲', 'brace', 'self', 1),
    ],
  },
];

export function defense(id: string) {
  if (id === 'exp_ram' || id === 'exp_horn') return '开战获得 3 点临时护盾';
  if (id === 'exp_centurion' || id === 'exp_lava') return '前两轮交锋后各恢复 2 生命';
  return '';
}

for (const e of roster.flatMap((x) => x.enemies)) {
  if (Object.hasOwn(CARDS, e.id)) throw new Error('重复的远征敌人编号 ' + e.id);
  CARDS[e.id] = {
    ...e,
    faction: 'enemy',
    pos: 'front',
    role: '怪物',
    ...(defense(e.id)
      ? {
          on: {
            start(s, u, _p, A) {
              if (s.reinforced && (u.id === 'exp_ram' || u.id === 'exp_horn')) A.addShield(s, u, 3);
            },
            afterClash(s, u, _p, A) {
              if (s.reinforced && s.round <= 2 && (u.id === 'exp_centurion' || u.id === 'exp_lava')) A.heal(s, u, 2);
            },
          },
        }
      : {}),
    tier: 1,
    text: '队首自动交锋，按预告发动技能',
    lv3: '—',
  };
}

export function pickEncounter(act: number, elite: boolean, index: number): Encounter {
  const pool = roster.filter((e) => e.act === act && e.kind === (elite ? '精英' : '普通'));
  if (!pool.length || !Number.isSafeInteger(index) || index < 0) throw new RangeError('无效的幕或遭遇序号');
  return pool[index % pool.length];
}

// V2.9 只更换敌方出招表，不改人物面板。地图、整备和战斗通过同一场遭遇取词和招式。
// 简短提示描述落点而非固定轮次，疾令者会占用一个空拍，冻结或击杀也会改变出招。
const formations: Record<string, { act: number; brief: string; hint: string; cycle: Encounter['cycle'] }> = {
  exp_centurion: {
    act: 1,
    brief: '第 2 格起火 · 可放亡语',
    hint: '血火点燃第 2 格，每轮 2 点灼烧，穿过格挡。可让亡语队员接火，或先召灵狼改变站位。',
    cycle: [move('priest', '血火', 'burn', 'second', 2), null, null, null, null],
  },
  exp_worm: {
    act: 1,
    brief: '击退接飞镖 · 留人补位',
    hint: '石虫先撞退队首，飞镖再射队尾。让扇刃刺客补位，或让稳固前排顶住。',
    cycle: [move('worm', '掘地', 'push', 'front', 1), move('dart', '飞镖', 'arrow', 'tail', 4), null, null],
  },
  exp_bone: {
    act: 1,
    brief: '队尾接重击 · 援护挡刀',
    hint: '先重击队尾，再点燃当时的队尾。让盾墙卫士紧挨后排接重击，或让亡语队员压阵。',
    cycle: [null, move('curse', '索命', 'crush', 'tail', 5), move('witch', '魂火', 'burn', 'tail', 1), null, null],
  },
  exp_vanguard: {
    act: 2,
    brief: '双层格挡 · 连击或法伤',
    hint: '禁卫先架两层格挡。让协同或连击先破盾，也可直接用法伤绕过格挡。行刑者重击队首。',
    cycle: [
      move('vanguard', '举盾', 'brace', 'self', 2),
      null,
      move('headsman', '斩首', 'crush', 'front', 9),
      null,
      null,
    ],
  },
  exp_reaper: {
    act: 2,
    brief: '集火队尾 · 援护或拉人',
    hint: '炮手和猎手连打队尾。让援护接第一击，或用战爪猎手把炮手拉到前排先解决。',
    cycle: [
      null,
      move('sniper', '贯穿弹', 'crush', 'tail', 8),
      move('hunter', '追猎', 'arrow', 'tail', 5),
      null,
      move('reaper', '收割', 'sweep', 'two', 3),
    ],
  },
  exp_horn: {
    act: 2,
    brief: '第 2 格挨箭 · 再防横扫',
    hint: '弓手先射第 2 格，刀手再扫前两格。把脆弱后排往后移，或让巨型顶住两格，承受两次横扫。',
    cycle: [
      null,
      move('ranger', '破阵箭', 'crush', 'second', 7),
      move('blade', '旋斩', 'sweep', 'two', 3),
      null,
      move('mage', '灼印', 'burn', 'second', 1),
      move('horn', '突围', 'push', 'front', 2),
    ],
  },
};

export function adaptEncounter(e: Encounter, act: number): Encounter {
  const change = formations[e.enemies[0]?.id];
  return change?.act === act ? { ...e, cycle: change.cycle, hint: change.hint } : e;
}

export function threatHint(ids: string[]): string {
  return formations[ids[0]]?.brief ?? '';
}
