// V3.2 同局分支。pnpm exec vite-node scripts/expedition-freeze-lab.ts -- 90 218000 core
// core 强追两人，aware 正常买卖，pivot 优先保留混搭。主线不变，分支只改当场，历练来自主线本人首战成功反冻。
import { CARDS } from '../src/core/v2/cards';
import { currentNode } from '../src/core/v2/run';
import { mulberry } from '../src/core/v2/teams';
import { recommended, launch, battle } from '../src/expedition/rules';
import { runOne, runBattle } from './expedition-run';

const [count = '90', start = '218000', policy = 'core'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
if (!Number.isSafeInteger(+count) || +count < 1 || !Number.isSafeInteger(+start) || +start < 0)
  throw Error('种子范围无效');
if (!['core', 'coreRank', 'coreTier', 'pivot', 'aware', 'value', 'tier', 'rank'].includes(policy))
  throw Error('策略须为 core / coreRank / coreTier / pivot / aware / value / tier / rank');
// value/tier/rank 分别按封顶两层、星级（最多二）、星级减一上限估算甲虫的养成价值。只在商店阶段借用侍从 guard 的 +1/+1 卖出估价。
// 两组都维持 V3.2 主战斗属性，因此对照测的是估价对换人选择的影响。
// coreRank 与 core 使用相同招募及战斗样本，改为二星、三星分别可保留一层、两层，coreTier 采用 V3.3 最终的一星一次、二星两次。
// 每幕首战和后续节点的首次挑战都纳入历练。仅对二三幕分叉。先筛同一批上阵队员，压制减员时不换人。
// natural 沿用 bot 排位，near 仅把先锋放甲虫后面，front 强占队首两格，solo 无先锋。
// grow 每层 +1/+1，slow 先 +0/+1 再 +1/+1，hp 每层 +0/+2。末尾数字为成功反冻时获得的护盾。
// frz 主体成功反冻，help 反冻瞬间有先锋照应，live 主体反冻后仍在场至本步结束，heal 先锋原技能，two 主体二次反冻。
const record = () => ({ n: 0, win: 0, flipUp: 0, flipDown: 0, exp: 0, frz: 0, help: 0, live: 0, heal: 0, two: 0 });
const totals: Record<string, ReturnType<typeof record>> = {};
const beetle = CARDS.beetle.on!,
  vanguard = CARDS.vanguard.on!,
  hit = beetle.hit!,
  damaged = vanguard.damaged!;
let mode = '';
// readRound 也会用克隆状态尝试出招，只有实战本体的协助与治疗纳入统计。
const help = new WeakSet<object>(),
  heal = new WeakSet<object>();
beetle.hit = (s, u, p, A) => {
  const n = u.uses.frz || 0;
  hit(s, u, p, A);
  if (!mode || u.side !== 0 || u.id !== 'beetle' || !s.roster?.[u.uid - 1] || !(u.uses.frz > n)) return;
  const knight = A.line(s, 0).find((x) => x.id === 'vanguard' && !x.dead && !x.silenced && A.ahead(s, x) === u);
  if (!knight) return;
  help.add(s);
  const shield = Number(mode.slice(-1));
  if (shield) A.addShield(s, u, shield);
};
vanguard.damaged = (s, u, p, A) => {
  if (
    mode &&
    u.id === 'vanguard' &&
    u.side === 0 &&
    p.unit?.id === 'beetle' &&
    s.roster?.[p.unit.uid - 1] &&
    p.unit === A.ahead(s, u) &&
    p.unit.hp > 0
  )
    heal.add(s);
  damaged(s, u, p, A);
};
let wins = 0,
  beetleRuns = 0,
  pairRuns = 0,
  bought = 0,
  dropped = 0;
for (let i = +start; i < +start + +count; i++)
  for (let hero = 0; hero < 3; hero++) {
    const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
    let have = false,
      pair = false,
      first = false;
    const growth = new Map<number, number>(),
      thisFight = new Set<number>();
    const j = runOne(seed, hero, {
      ...recommended,
      edition: 32,
      arrange: 'feast',
      control: 'read',
      path: 'mixed',
      diff: 'normal',
      relicBuild: 'aware',
      build:
        policy === 'pivot'
          ? 'pivot'
          : {
              core: policy === 'core' || policy === 'coreRank' || policy === 'coreTier' ? ['beetle', 'vanguard'] : [],
              weight: 8,
              onDrop(c, id, drops) {
                if (id === 'vanguard' && c.run.team.some((u) => u.id === 'beetle')) {
                  bought++;
                  dropped += +drops.some((u) => u.id === 'beetle');
                }
              },
            },
      beforeLaunch(c) {
        const r = c.run;
        thisFight.clear();
        first = !c.attempt;
        const b = r.team.find((u) => u.id === 'beetle'),
          v = r.team.find((u) => u.id === 'vanguard');
        if (b && (policy === 'value' || policy === 'rank' || policy === 'tier')) delete b.guard;
        if (!b || !first || !r.act) return;
        have = true;
        pair ||= !!v;
        const copy = structuredClone(c);
        const l = launch(copy, currentNode(r)?.kind === 'boss' && (r.act > 0 || r.lives < 3));
        const natural = l.mine;
        const beetleSpec = natural.find((u) => u.rosterUid === b.uid),
          knight = natural.find((u) => u.rosterUid === v?.uid);
        if (!beetleSpec || (v && !knight)) return;
        for (const order of v ? ['natural', 'near', 'front'] : ['solo']) {
          if (order === 'front')
            l.mine = [beetleSpec, knight!, ...natural.filter((u) => u !== beetleSpec && u !== knight)];
          if (order === 'near') {
            l.mine = natural.filter((u) => u !== knight);
            l.mine.splice(l.mine.indexOf(beetleSpec) + 1, 0, knight!);
          }
          let base = false;
          for (mode of policy === 'coreRank' || policy === 'coreTier'
            ? v
              ? ['base', 'guard2', 'grow', 'grow2']
              : ['base', 'grow']
            : !v
              ? ['base', 'grow', 'hp', 'slow']
              : order === 'near'
                ? ['base', 'grow2', 'slow2']
                : ['base', 'guard2', 'guard4', 'grow', 'grow2', 'grow4', 'hp2', 'slow2']) {
            const d = (totals[order + '_' + mode] ??= record());
            const n = Math.min(2, growth.get(b.uid) || 0);
            const atk = mode.startsWith('grow') ? n : mode.startsWith('slow') ? Math.floor(n / 2) : 0;
            const hp = mode.startsWith('grow') || mode.startsWith('slow') ? n : mode.startsWith('hp') ? 2 * n : 0;
            // 只替换我方名册的构造模板，makeUnit 仍读出 beetle，按星级逆推增量，在开战、吞噬等效果前结算。
            const scale = ((beetleSpec.lvl || 1) + 1) / 2;
            const baseCard = CARDS.beetle;
            CARDS.labBeetle = { ...baseCard, atk: baseCard.atk + atk / scale, hp: baseCard.hp + hp / scale };
            const g = battle(copy, {
              ...l,
              mine: l.mine.map((x) => (x === beetleSpec ? { ...x, id: 'labBeetle' } : x)),
            });
            delete CARDS.labBeetle;
            const u = g.s.units[l.mine.indexOf(beetleSpec) + 1];
            if (u.id !== 'beetle' || g.s.roster?.[u.uid - 1] !== b.uid) throw Error('甲虫名册错位');
            let live = false;
            const result = runBattle(g, 'read', undefined, ({ s }) => {
              if (u.uses.frz && u.hp > 0 && s.lines[0].includes(u.uid)) live = true;
            });
            if (mode === 'base') base = result.win;
            d.n++;
            d.win += +result.win;
            d.flipUp += +(result.win && !base);
            d.flipDown += +(!result.win && base);
            d.frz += +!!u.uses.frz;
            d.help += +help.has(g.s);
            d.heal += +heal.has(g.s);
            d.live += +live;
            d.two += +(u.uses.frz > 1);
            d.exp += n;
          }
          mode = '';
        }
      },
      observe({ s }) {
        if (!first) return;
        for (const e of s.log)
          if (e.t === 'stun' && s.units[Number(e.src)]?.id === 'beetle') {
            const uid = s.roster?.[Number(e.src) - 1];
            if (uid) thisFight.add(uid);
          }
      },
      afterFight(c) {
        for (const uid of thisFight) {
          const b = c.run.team.find((u) => u.uid === uid && u.id === 'beetle');
          if (b)
            growth.set(
              uid,
              Math.min(
                policy === 'rank' || policy === 'coreRank'
                  ? b.lvl - 1
                  : policy === 'tier' || policy === 'coreTier'
                    ? Math.min(b.lvl, 2)
                    : 2,
                (growth.get(uid) || 0) + 1,
              ),
            );
        }
        if (policy === 'value' || policy === 'rank' || policy === 'tier')
          for (const u of c.run.team) if (u.id === 'beetle' && growth.has(u.uid)) u.guard = growth.get(u.uid);
      },
    });
    wins += +j.win;
    beetleRuns += +have;
    pairRuns += +pair;
  }
for (const [name, d] of Object.entries(totals)) {
  const baseline = totals[name.split('_')[0] + '_base'];
  if (
    d.n !== baseline.n ||
    d.win - baseline.win !== d.flipUp - d.flipDown ||
    d.help > d.frz ||
    d.live > d.frz ||
    d.two > d.frz ||
    d.exp > 2 * d.n ||
    d.win > d.n
  )
    throw Error('分支统计异常 ' + name);
}
console.log(
  JSON.stringify(
    {
      count,
      start,
      policy,
      wins,
      beetleRuns,
      pairRuns,
      bought: policy === 'pivot' ? null : bought,
      dropped: policy === 'pivot' ? null : dropped,
      totals,
    },
    null,
    2,
  ),
);
