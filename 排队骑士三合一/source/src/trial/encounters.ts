export type Aim = 'front' | 'second' | 'tail' | 'two' | 'self';
export type Effect = 'arrow' | 'sweep' | 'push' | 'brace' | 'burn' | 'crush';

export interface Threat {
  source: string;
  aim: Aim;
  effect: Effect;
  power: number;
  name: string;
}

export interface Enemy {
  id: string;
  name: string;
  art: string;
  atk: number;
  hp: number;
  armor?: number;
}

export interface Encounter {
  name: string;
  kind: '普通' | '精英' | '首领';
  hint: string;
  enemies: Enemy[];
  cycle: (Threat | null)[];
}

export const encounters: Encounter[] = [
  {
    name: '长弓哨卡',
    kind: '普通',
    hint: '第二轮射队尾，第四轮射第 2 格。把能挡箭的队员放在队尾。',
    enemies: [
      { id: 'q25_guard', name: '持盾步兵', art: 'n_sworndef', atk: 3, hp: 11 },
      { id: 'q25_bow', name: '长弓手', art: 'n_whistler', atk: 2, hp: 8 },
    ],
    cycle: [
      null,
      { source: 'q25_bow', aim: 'tail', effect: 'arrow', power: 5, name: '穿林箭' },
      null,
      { source: 'q25_bow', aim: 'second', effect: 'arrow', power: 3, name: '穿隙箭' },
    ],
  },
  {
    name: '峡口伏兵',
    kind: '普通',
    hint: '石像会击退队首，随后刀客横扫前两人。留意谁会补到前排。',
    enemies: [
      { id: 'q25_statue', name: '守关石像', art: 'm_earthwalker', atk: 3, hp: 14 },
      { id: 'q25_blade', name: '双刃刀客', art: 's_ninja', atk: 3, hp: 11 },
    ],
    cycle: [
      null,
      { source: 'q25_statue', aim: 'front', effect: 'push', power: 1, name: '撞退' },
      { source: 'q25_blade', aim: 'two', effect: 'sweep', power: 3, name: '双刃横扫' },
      null,
    ],
  },
  {
    name: '焚风营地',
    kind: '普通',
    hint: '纵火者会点燃第 2 格。格挡挡不住灼烧，尽早解决纵火者。',
    enemies: [
      { id: 'q25_pike', name: '铁甲卫兵', art: 'l_templar', atk: 3, hp: 13 },
      { id: 'q25_torch', name: '纵火者', art: 'n_grenadier', atk: 2, hp: 6 },
      { id: 'q25_raider', name: '掠夺者', art: 'n_pirate', atk: 3, hp: 9 },
    ],
    cycle: [
      { source: 'q25_pike', aim: 'self', effect: 'brace', power: 1, name: '架盾' },
      { source: 'q25_torch', aim: 'second', effect: 'burn', power: 1, name: '投火' },
      null,
      { source: 'q25_raider', aim: 'front', effect: 'arrow', power: 3, name: '突刺' },
    ],
  },
  {
    name: '断桥处刑场',
    kind: '精英',
    hint: '处刑者先瞄准第 2 格，再瞄准队尾。小心中途击退改变站位。',
    enemies: [
      { id: 'q25_fist', name: '铁拳监工', art: 'e_warlord', atk: 3, hp: 18 },
      { id: 'q25_judge', name: '处刑者', art: 'e_lich', atk: 4, hp: 14 },
    ],
    cycle: [
      null,
      { source: 'q25_judge', aim: 'second', effect: 'crush', power: 6, name: '处刑' },
      { source: 'q25_fist', aim: 'front', effect: 'push', power: 2, name: '驱逐' },
      null,
      { source: 'q25_judge', aim: 'tail', effect: 'crush', power: 7, name: '追刑' },
    ],
  },
  {
    name: '赤焰审判庭',
    kind: '精英',
    hint: '前排要扛横扫，队尾会持续掉血。击倒术士可以阻止再次点燃。',
    enemies: [
      { id: 'q25_warden', name: '铁面守卫', art: 'n_icegolem', atk: 3, hp: 11 },
      { id: 'q25_lord', name: '战爪领主', art: 's_lord', atk: 4, hp: 15 },
      { id: 'q25_pyre', name: '血焰术士', art: 'm_bloodcaller', atk: 4, hp: 11 },
    ],
    cycle: [
      null,
      { source: 'q25_pyre', aim: 'tail', effect: 'burn', power: 1, name: '血焰' },
      { source: 'q25_lord', aim: 'two', effect: 'sweep', power: 3, name: '撕裂' },
      null,
      { source: 'q25_lord', aim: 'self', effect: 'brace', power: 1, name: '招架' },
    ],
  },
  {
    name: '机甲主宰',
    kind: '首领',
    hint: '剑臂横扫前排，主炮重击队首和队尾。击破部件可消除对应招式。',
    enemies: [
      { id: 'q25_chassis', name: '重盾底盘', art: 'e_guardian', atk: 4, hp: 14 },
      { id: 'q25_sword', name: '机甲剑臂', art: 'm_titan', atk: 5, hp: 15 },
      { id: 'q25_core', name: '主炮核心', art: 'n_mechcannon', atk: 4, hp: 14 },
    ],
    cycle: [
      null,
      { source: 'q25_core', aim: 'front', effect: 'crush', power: 6, name: '攻城炮' },
      { source: 'q25_chassis', aim: 'front', effect: 'push', power: 2, name: '盾撞' },
      { source: 'q25_sword', aim: 'two', effect: 'sweep', power: 3, name: '弧光斩' },
      null,
      { source: 'q25_core', aim: 'tail', effect: 'crush', power: 6, name: '贯穿炮' },
    ],
  },
];

// 出发时锁定各战的变式，酒馆刷新和读档都不改变敌方计划。
const variants: Array<[number, number, string]> = [
  [1, 3, '第二轮射第 2 格，第四轮射队尾。试试用援护改变箭的落点。'],
  [1, 2, '刀客先横扫前两人，石像随后击退队首。保护第二格的协同单位。'],
  [1, 3, '掠夺者先刺队首，第四轮点燃第 2 格。尽量提前解决纵火者。'],
  [1, 4, '先处刑队尾，再击退队首，最后处刑第 2 格。亡语也能反击。'],
  [1, 2, '第二轮横扫前两人，第三轮点燃队尾。给前排留好格挡。'],
  [1, 5, '主炮先打队尾，随后盾撞、横扫，最后炮击队首。可抢先击破部件。'],
];
export function plan(stage: number, alternate: boolean): Encounter {
  const e = encounters[stage];
  if (!alternate) return e;
  const [a, b, hint] = variants[stage],
    cycle = e.cycle.slice();
  [cycle[a], cycle[b]] = [cycle[b], cycle[a]];
  return { ...e, hint, cycle };
}
