import { paths } from '../src/expedition/paths';
import { iceOrderHint } from '../src/expedition/tryout';
import { benchFromTeam, currentNode, moveTeamUnit, teamSlotsUsed } from '../src/core/v2/run';
import { battle, launch, recommended } from '../src/expedition/rules';
import { mulberry } from '../src/core/v2/teams';
import { runBattle, runOne, type Config } from './expedition-run';

const [name, mode, offset] = (globalThis as unknown as { process: { argv: string[] } }).process.argv
  .slice(2)
  .filter((v) => v !== '--');
const chosen = paths.find((p) => p.id === name);
if (!chosen && name !== 'all') throw Error('未知打法');
const config: Config = {
  ...recommended,
  edition: mode === 'ice' ? 28 : 27,
  arrange: 'feast',
  path: 'mixed',
  diff: 'normal',
  control: 'read',
  build: chosen ? { core: chosen.core } : 'aware',
};
const space = { battles: 0, fullOnly: 0, openOnly: 0, options: 0, improved: 0 };
if (mode === 'space') {
  if (name !== 'pack') throw Error('仅复核灵狼接阵');
  config.beforeLaunch = (c) => {
    const r = c.run;
    if (
      teamSlotsUsed(r) !== 5 ||
      !['snowchaser', 'voice'].every((id) => r.team.some((u) => u.id === id)) ||
      r.team.some((u) => u.id === 'siren')
    )
      return;
    const support = currentNode(r)?.kind === 'boss' && (r.act > 0 || r.lives < 3);
    const game = (copy: typeof c) => battle(copy, launch(copy, support));
    const full = game(structuredClone(c));
    if (!full.s.log.some((e) => e.t === 'summonFail' && e.side === 0 && e.id === 'wolf1')) return;
    const alternatives = [];
    for (const u of r.team) {
      if (['snowchaser', 'voice'].includes(u.id)) continue;
      const copy = structuredClone(c);
      if (benchFromTeam(copy.run, u.uid)) continue;
      const open = game(copy);
      if (!open.s.log.some((e) => e.t === 'summon' && open.s.units[Number(e.uid)]?.id === 'wolf1')) continue;
      alternatives.push({ win: runBattle(open, 'read').win, level: u.lvl });
    }
    if (!alternatives.length) return;
    const won = runBattle(full, 'read').win;
    space.battles++;
    space.options += alternatives.length;
    if (!won && alternatives.some((a) => a.win)) space.improved++;
    const first = alternatives.sort((a, b) => a.level - b.level)[0];
    if (won && !first.win) space.fullOnly++;
    if (!won && first.win) space.openOnly++;
  };
}
// 按实际整备提示调整霜龙，固定其余队员相对顺序，比较这场战斗。后续旅程保留原阵。
const ice = { together: 0, active: 0, hints: 0, priorOnly: 0, changedOnly: 0 };
if (mode === 'ice') {
  if (name !== 'overflow' && name !== 'all') throw Error('仅复核满阵冰爆');
  config.beforeLaunch = (c) => {
    const r = c.run;
    const pos = (id: string) => r.team.findIndex((u) => u.id === id);
    if (['drake', 'snowchaser', 'siren'].some((id) => pos(id) < 0)) return;
    ice.together++;
    const support = currentNode(r)?.kind === 'boss' && (r.act > 0 || r.lives < 3);
    const play = (copy: typeof c) => battle(copy, launch(copy, support));
    const before = play(structuredClone(c));
    const active = (g: typeof before) =>
      g.s.log.some((e) => e.t === 'cast' && e.label === '冰爆' && g.s.units[Number(e.src)].side === 0);
    if (active(before)) ice.active++;
    if (!iceOrderHint(c, support, before.s)) return;
    const moved = structuredClone(c);
    if (!moveTeamUnit(moved.run, pos('drake'), pos('snowchaser'))) throw Error('换位失败');
    const changed = play(moved);
    if (active(before) || !active(changed)) throw Error('冰爆提示与实战不符');
    ice.hints++;
    const a = runBattle(before, 'read').win,
      b = runBattle(changed, 'read').win;
    if (a && !b) ice.priorOnly++;
    if (!a && b) ice.changedOnly++;
  };
}
const results = [];
const start = Number(offset ?? 50000);
if (!Number.isSafeInteger(start) || start < 0) throw Error('种子起点无效');
for (let i = start; i < start + 100; i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  for (let hero = 0; hero < 3; hero++) results.push(runOne(seed, hero, config));
}
for (const path of chosen ? [chosen] : paths) {
  const formed = results.filter((x) => x.fights.some((f) => path.core.every((id) => f.ids.includes(id))));
  console.log(
    JSON.stringify({
      policy: name,
      start,
      space: mode === 'space' ? space : undefined,
      ice: mode === 'ice' && path.id === 'overflow' ? ice : undefined,
      id: path.id,
      total: results.length,
      formed: formed.length,
      won: results.filter((r) => r.win).length,
    }),
  );
}
