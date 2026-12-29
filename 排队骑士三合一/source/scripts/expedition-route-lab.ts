// 三种初步试验均走 V33 正式对局，整合版另用 V34。
import { CARDS } from '../src/core/v2/cards';
import { mulberry } from '../src/core/v2/teams';
import { recommended } from '../src/expedition/rules';
import { routeHire, routeOptions, takeRoute, routePicks } from '../src/expedition/routes';
import { drillOffers, chooseDrill, drillFit } from '../src/expedition/drills';
import { runOne } from './expedition-run';
const [variant = 'base', mode = 'fit', n = '60', start = '431000'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
if (
  !['base', 'mentor', 'shelf', 'fork', 'both', 'live', 'star', 'standard'].includes(variant) ||
  !['left', 'right', 'fit', 'stay', 'switch', 'wild', 'left-switch', 'right-switch'].includes(mode) ||
  !Number.isSafeInteger(+n) ||
  +n < 1 ||
  !Number.isSafeInteger(+start)
)
  throw Error('参数错误');
const out = [];
for (let i = +start; i < +start + +n; i++)
  for (let h = 0; h < 3; h++) {
    const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
    let drill = '',
      first = '',
      lead = '',
      gift = '',
      end = '',
      act2 = '',
      last = '',
      branch = '',
      picked = false,
      offered = false,
      grant = false,
      kept = false,
      recipient = 0,
      used = 0,
      late = false;
    const j = runOne(seed, h, {
      ...recommended,
      edition: ['star', 'live', 'standard'].includes(variant) ? 34 : 33,
      build: 'aware',
      relicBuild: 'aware',
      arrange: 'feast',
      control: 'read',
      path: 'mixed',
      diff: 'normal',
      setup(c) {
        lead =
          CARDS[c.run.team.find((u) => ['stepper', 'nightsorrow', 'squire', 'snowchaser'].includes(u.id))!.id].faction;
      },
      doctrine(c) {
        const opts = drillOffers(c);
        const d = mode.startsWith('right')
          ? opts[2]
          : mode.startsWith('left')
            ? opts[0]
            : opts.sort((a, b) => drillFit(c, b) - drillFit(c, a))[0];
        first = d;
        chooseDrill(c, d);
        gift = routeHire(c, d) ?? '';
      },
      finale(c) {
        const opts = routeOptions(c);
        const ix = mode.endsWith('switch') ? 1 : mode.endsWith('wild') ? 2 : 0;
        recipient = opts[ix].unit ? (opts[ix].uid ?? c.run.nextUid) : 0;
        branch = opts[ix].unit ?? '';
        return ix;
      },
      entered(c) {
        const r = c.run;
        if (!r.act || !c.drill) return;
        if (r.act === 2 && !picked) {
          picked = true;
          if (['star', 'standard'].includes(variant) && recipient && mode !== 'stay' && CARDS[branch].tier <= 3) {
            const hire = [...r.team, ...r.hand].find((u) => u.uid === recipient);
            if (hire) hire.lvl = variant === 'star' || CARDS[branch].tier === 1 ? 3 : 2;
          }
          act2 = r.team
            .map((u) => u.id)
            .sort()
            .join('/');
          if (['fork', 'both'].includes(variant)) {
            const opts = routeOptions(c);
            const ix =
              mode === 'stay'
                ? 0
                : mode === 'switch'
                  ? Math.min(1, opts.length - 1)
                  : mode === 'wild'
                    ? opts.length - 1
                    : 0;
            recipient = opts[ix].unit ? (opts[ix].uid ?? r.nextUid) : 0;
            branch = opts[ix].unit ?? '';
            // 原型只在第二幕结束后的副本中计算终幕选择。
            const model = {
              ...c,
              edition: 34 as const,
              run: { ...r, phase: 'map' as const, layer: -1, currentNodeId: null },
            };
            if (!takeRoute(model, ix)) throw Error('无效分支');
            const incoming = [...r.hand, ...r.team].find((u) => u.uid === recipient);
            if (ix && incoming) incoming.lvl = 2;
            Object.assign(r, { nextUid: model.run.nextUid, gold: model.run.gold });
          }
        }
        drill = c.drill.id;
        if (r.phase !== 'prep') return;
        if (variant === 'shelf' && !r.shop[0].sold) {
          const ids = routePicks[drill as keyof typeof routePicks].filter((x) => CARDS[x].tier <= r.tavernTier);
          if (ids.length) r.shop[0].id = ids[(seed + r.layer + r.act) % ids.length];
        }
        if (
          (variant === 'mentor' || variant === 'both') &&
          r.act === 1 &&
          gift &&
          !offered &&
          c.drill.rank > 0 &&
          !r.shop[0].sold
        ) {
          offered = true;
          if (![...r.team, ...r.hand].some((u) => u.id === gift)) r.shop[0] = { id: gift, price: 1 };
        }
      },
      beforeLaunch(c) {
        late = c.run.act === 2 && !c.attempt;
        if (offered && c.run.team.some((u) => u.id === gift)) grant = true;
      },
      onField(_, uids) {
        if (late) kept = uids.includes(recipient);
      },
      observe(g) {
        if (late && g.s.drill?.used && g.s.result) used++;
      },
      afterFight(c, f) {
        if (late) {
          last = [...f.ids].sort().join('/');
          end = f.ids.join('/');
        }
      },
    });
    out.push({ seed, h, lead, first, drill, act2, last, end, gift, branch, offered, grant, kept, used, win: j.win });
  }
console.log(JSON.stringify(out));
