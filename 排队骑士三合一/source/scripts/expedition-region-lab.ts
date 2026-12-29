// pnpm exec vite-node scripts/expedition-region-lab.ts -- 35 180 846000 stay aware read
import { CARDS } from '../src/core/v2/cards';
import { mulberry } from '../src/core/v2/teams';
import { recommended } from '../src/expedition/rules';
import { regionIndex, specialist, coreOffer, enabler } from '../src/expedition/regions';
import { runOne } from './expedition-run';
const [v = '35', n = '180', start = '846000', mode = 'stay', build = 'aware', control = 'read'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
if (
  !['34', '35', 'reduce'].includes(v) ||
  !['stay', 'switch', 'wild'].includes(mode) ||
  (build !== 'aware' && build !== 'stats' && build !== 'focus') ||
  (control !== 'read' && control !== 'pause' && control !== 'auto') ||
  !Number.isSafeInteger(+n) ||
  +n < 1 ||
  !Number.isSafeInteger(+start)
)
  throw Error('参数错误');
const old = ['windblade', 'icegolem', 'bloodmoon', 'ninemoons'];
// 减面板为单独进程内的 V34 对照。保留旧评分公式和费用。
if (v === 'reduce') for (const id of old) CARDS[id].atk--;
const out = [];
for (let i = +start; i < +start + +n; i++)
  for (let h = 0; h < 3; h++) {
    const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
    let area = -1,
      first = '',
      lead = '',
      drill = '',
      core = '',
      last: string[] = [],
      used = 0,
      active = 0,
      seen = 0,
      acts = 0,
      trigger = false,
      late = false,
      rank = 0,
      entered = '';
    // 仅对照策略提高本局专长与缺失启动队员的估价。正式策略和正式数值不变。
    const focus = { core: [] as string[], weight: 3 };
    const j = runOne(seed, h, {
      ...recommended,
      edition: v === '35' ? 35 : 34,
      build: build === 'focus' ? focus : build,
      relicBuild: build === 'focus' ? 'aware' : build,
      arrange: 'feast',
      control,
      path: 'mixed',
      diff: 'normal',
      setup(c) {
        area = regionIndex(c);
        lead =
          CARDS[c.run.team.find((u) => ['stepper', 'nightsorrow', 'squire', 'snowchaser'].includes(u.id))!.id].faction;
      },
      finale(c) {
        first = c.drill!.id;
        entered = c.run.team.map((u) => u.id).join('/');
        return mode === 'stay' ? 0 : mode === 'switch' ? 1 : 2;
      },
      entered(c) {
        if (coreOffer(c, 0)) seen++;
        if (build === 'focus' && c.run.act === 2 && c.drill) {
          const starter = enabler(c);
          focus.core = [specialist(c, c.drill.id), ...(starter ? [starter] : [])];
        }
      },
      beforeLaunch(c) {
        late = c.run.act === 2 && !c.attempt;
        if (!late) return;
        trigger = false;
        drill = c.drill!.id;
        rank = c.drill!.rank;
        core = specialist(c, c.drill!.id);
      },
      observe(g) {
        if (late) {
          if (g.s.result && g.s.drill?.used) used++;
          if (g.s.log.some((e) => e.t === 'specialty')) {
            active++;
            trigger = true;
          }
        }
      },
      afterFight(_, f) {
        if (late) {
          last = f.ids;
          acts++;
        }
      },
    });
    out.push({
      seed,
      h,
      area,
      lead,
      first,
      entered,
      drill,
      rank,
      core,
      last,
      used,
      active,
      acts,
      trigger,
      seen,
      win: j.win,
    });
  }
console.log(JSON.stringify(out));
