import { createBattle, CFG, startBattle } from '../src/core/v2/engine';
import { paths } from '../src/expedition/paths';
import '../src/expedition/encounters';
import { step, type Game } from '../src/trial/game';
import { battleHighlight, battleReport } from '../src/ui/expeditionBattleLog';

function check(value: unknown, why: string): asserts value {
  if (!value) throw Error(why);
}
function play(
  ids: string[],
  foes: string[],
  rounds: number,
  reinforce = true,
  protection?: { shield?: number; block?: number; armor?: number },
) {
  const spec = (id: string) => ({ id, scale: 1 / CFG.hpScale, atkScale: 1 });
  const s = createBattle(ids.map(spec), foes.map(spec), 2708, { expedition: true, runMode: true });
  s.reinforced = reinforce;
  s.heroActing = true;
  startBattle(s);
  if (protection) {
    s.relay = { lead: 1, follower: 2 };
    s.units[1].block = 1;
    Object.assign(s.units[s.lines[1][0]], protection);
  }
  const game: Game = { s, cycle: [null], hero: 0, stage: 0, rule: 0, stock: 1, last: -1, alternate: false };
  for (let i = 0; i < rounds && !s.result; i++) step(game);
  return game;
}
const lineup = (path: string) => paths.find((p) => p.id === path)!.example;
function describe(g: Game) {
  const prior = JSON.stringify(g);
  const rows = battleReport(g);
  const summary = battleHighlight(g);
  const notes = rows.filter((r) => r.text.startsWith('配合 · '));
  check(notes.length <= 1 && notes.every((n) => n.key), '只突出一段配合');
  check(JSON.stringify(g) === prior && battleHighlight(JSON.parse(prior)) === summary, '读档一致、战报只读');
  return { summary, text: notes[0]?.text ?? '', rows };
}
const cases: [string, string[], number, string][] = [
  ['dawn', ['boss_wolfpunch'], 3, '格挡'],
  ['guard', ['exp_cannon'], 3, '后排充能狙击'],
  ['rotation', ['exp_wolf', 'exp_hound'], 2, '补位后连击'],
  ['ambush', ['exp_guard', 'exp_bow'], 1, '协同追击'],
  ['legacy', ['exp_colossus'], 3, '共加 4 攻 2 血'],
  ['revival', ['exp_guard', 'exp_bow'], 1, '影舞者追击'],
  ['pack', ['exp_centurion', 'exp_priest'], 4, '灵狼 3 攻 3 血'],
  ['overflow', ['exp_guard', 'exp_bow'], 0, '冰冻增伤 1'],
];
for (const [path, foes, rounds, expected] of cases) {
  const { summary, text, rows } = describe(play(lineup(path), foes, rounds));
  console.log(path, summary);
  check(text.includes(expected) && summary.includes(expected), path + '战报和战后应解释同一段配合');
  if (path === 'legacy') check(rows.filter((r) => r.text.includes('传功')).length === 4, '保留每一次传功');
  if (path === 'revival')
    check(
      rows.some((r) => r.text.includes('夜哀刺客复活归队')),
      '保留实际复活记录',
    );
}

const outcomes = [
  [{}, '扣血 4'],
  [{ shield: 18 }, '护盾吸收 4'],
  [{ block: 2 }, '被格挡'],
  [{ armor: 9 }, '未破甲'],
  [{ shield: 4 }, '耗盾 2，扣血 2'],
] as const;
for (const [protection, result] of outcomes) {
  const game = play(['sworn', 'sunriser'], ['exp_guard'], 1, true, protection);
  const { rows, summary } = describe(game);
  console.log(protection, summary);
  check(
    summary.endsWith(result) && rows.some((row) => row.text.includes('接力 →') && row.text.endsWith(result)),
    '接力应区分攻击和真实扣血',
  );
}
// 阵容只有一处变化，不能继续展示原阵的配合。
const noDrake = describe(
  play(
    lineup('overflow').map((id) => (id === 'drake' ? 'recruit' : id)),
    ['exp_guard'],
    0,
  ),
);
check(noDrake.text.includes('扣血 2') && !noDrake.text.includes('冰冻增伤'), '没有霜龙时使用真实结算');
const empty = describe(
  play(
    lineup('overflow').filter((id) => id !== 'fox'),
    ['exp_guard'],
    0,
  ),
);
check(!empty.text.includes('满阵'), '有格子时不触发塞壬');
const old = describe(play(lineup('pack'), ['exp_guard'], 0, false));
check(!old.text.includes('格挡'), '旧局没有额外格挡');
const wrong = describe(play(['oracle', 'talon', 'seeker', 'whistler'], ['exp_guard', 'exp_bow'], 1));
check(!wrong.text.includes('协同'), '一星寻刃者站第三位时没有协同');
const noSwap = describe(play(['fanblade', 'panda', 'fox', 'stormkage'], ['exp_wolf', 'exp_hound'], 2));
check(!noSwap.text.includes('连击'), '刺客直接打头没有补位');
const giant = describe(play(['ninemoons', 'juggernaut', 'bloodmoon', 'fanblade'], ['exp_colossus'], 3));
check(!giant.text.includes('亡语触发'), '巨型挡住吞噬，第一段没有共鸣');
const over = describe(play(['sworn', 'sunriser'], ['exp_bow'], 1, true, {}));
check(over.summary.endsWith('扣血 3') && over.rows.some((r) => r.text.endsWith('溢出 1')), '接力仅计算对手剩余生命');
const blocked = play(['sworn', 'sunriser'], ['exp_guard'], 0, true, {});
blocked.s.units[2].silenced = true;
step(blocked);
check(describe(blocked).summary.includes('因沉默未能接力'), '保留接力中断原因');
console.log('八种阵型、五种接力命中、六个拆阵反例、伤害溢出和接力中断通过');
const order = play(['sworn', 'fox'], ['exp_colossus'], 0);
step(order, { skill: 0, target: 2 });
const ordered = describe(order);
check(
  ordered.summary.startsWith('第 1 轮') && ordered.rows.find((r) => r.text.startsWith('配合 · '))?.round === 1,
  '指令窗口按下一轮计时',
);
console.log('开场号令', ordered.summary);
