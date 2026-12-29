// pnpm exec vite-node scripts/expedition-trial-order.ts -- 180 218000
// 同一笔满阵换人交易，两份副本上只改变试阵默认位置。记录实际出战而非购买数量。
import { currentNode } from '../src/core/v2/run';
import { mulberry } from '../src/core/v2/teams';
import { mixFor } from '../src/expedition/mix';
import { trialChoices, trialDefault, confirmTrial } from '../src/expedition/tryout';
import { recommended, battle, launch } from '../src/expedition/rules';
import { decodeSession } from '../src/expedition/session';
import { runOne, runBattle } from './expedition-run';
const [count = 180, start = 218000] = (globalThis as unknown as { process: { argv: string[] } }).process.argv
  .slice(2)
  .filter((x) => x !== '--')
  .map(Number);
const record = () => ({ tested: 0, together: 0, win: 0, pairedWin: 0 });
const group = () => ({ before: record(), after: record() });
const all = group(),
  routes: Record<string, ReturnType<typeof group>> = {};
let wins = 0;
for (let i = start; i < start + count; i++)
  for (let hero = 0; hero < 3; hero++) {
    const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
    const j = runOne(seed, hero, {
      ...recommended,
      edition: 32,
      arrange: 'feast',
      control: 'read',
      path: 'mixed',
      diff: 'normal',
      relicBuild: 'aware',
      build: {
        core: [],
        onDrop(c, id, _drops, _trained, _score, hand) {
          if (
            hand ||
            !c.run.act ||
            c.run.tavernMode ||
            c.invitedId !== id ||
            c.run.shop.filter((o) => !o.sold && o.id === id).length !== 1
          )
            return;
          const m = mixFor(
            id,
            c.run.team.map((u) => u.id),
          );
          if (!m) return;
          const slot = c.invitationSlot,
            choices = trialChoices(c, slot);
          if (!choices.length || !choices[0].length) return;
          const supply = currentNode(c.run)?.kind === 'boss';
          const route = (routes[m.name] ??= group());
          for (const key of ['before', 'after'] as const) {
            const copy = structuredClone(c),
              r = copy.run;
            const suggestion =
              key === 'after'
                ? trialDefault(copy, slot, choices, undefined, supply)
                : { back: choices[0], position: undefined };
            const { back } = suggestion,
              position = suggestion.position ?? r.team.findIndex((u) => u.uid === back[0]);
            if (
              !confirmTrial(copy, { slot, id, back, position }) ||
              !decodeSession(JSON.stringify({ version: 1, c: copy }))
            )
              throw Error('试阵异常 ' + id);
            const l = launch(copy, supply);
            const together = [id, ...m.partners].every((p) => l.mine.some((u) => u.id === p));
            const result = runBattle(battle(copy, l), 'read');
            for (const data of [route[key], all[key]]) {
              data.tested++;
              data.together += +together;
              data.win += +result.win;
              data.pairedWin += +(result.win && together);
            }
          }
        },
      },
    });
    wins += +j.win;
  }
console.log(JSON.stringify({ count, start, wins, all, routes }));
