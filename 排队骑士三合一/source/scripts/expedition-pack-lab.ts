// pnpm exec vite-node scripts/expedition-pack-lab.ts -- 33 180 431000 all base
// 每张地图跑三名统帅，保留符合群生候选资格的局。fit 另要求群生为最高匹配。
// 同版分支只影响确认战法后的选择和技能，第一幕和随机种子不变。base 为正常购物，hold 仅给召唤来源估价加4。
// stock 在当幕失去来源时尝试额外上架芬里尔或追猎者。rattle 让祭司、夜哀在亡语后尝试补狼。
// engine 需有场上收益牌接棒，low 需低阶阵亡，均要求二星以上初始队员阵亡且仍有空位。
// low2/low1 只在开战出战名册无来源时介入；low1 要求一阶，low2 允许一二阶。
// 临时钩子借现有在场技能持有者响应阵亡；正式版由引擎直接响应，base 识别正式 packReserve 日志。
// rush 固定改选突进，仅作为对照。第六参 room 跑同配置留位副本，自动排位主线不变。
// paid/maxPaid 为产生实际增益、产生二级增益。soldOriginal 表示出战前所有原召唤源均已离开阵容和替补。
// 每个分支须在独立进程内运行。会话内临时覆盖卡牌钩子只影响该脚本进程。
// 本表首次挑战按局/战分别统计。仅有召唤事件的战斗中记召唤、溢出和来源。
// 候选备注、路线脚本不进正式版本。V34 可以使用 base 直接复验。
import { CARDS } from '../src/core/v2/cards';
import { mulberry } from '../src/core/v2/teams';
import { chooseDrill, drillFit, drillOffers } from '../src/expedition/drills';
import { battle, launch, recommended, type Campaign } from '../src/expedition/rules';
import { runOne, runBattle } from './expedition-run';
import { benchFromTeam, currentNode } from '../src/core/v2/run';
import { tradeValue } from './expedition-bot';
const [v = '33', n = '180', start = '431000', policy = 'all', variant = 'base', seat = 'auto'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
if (
  !['auto', 'room'].includes(seat) ||
  !['33', '34'].includes(v) ||
  !['all', 'fit'].includes(policy) ||
  !['base', 'hold', 'stock', 'rattle', 'engine', 'low', 'low2', 'low1', 'rush'].includes(variant) ||
  !Number.isSafeInteger(+n) ||
  +n < 1 ||
  +start < 0 ||
  !Number.isSafeInteger(+start) ||
  !Number.isSafeInteger(+start + +n)
)
  throw Error('版本 地图数 起点 all/fit base/hold/stock/rattle/engine/low/low2/low1/rush [auto/room]');
const sources = ['snowchaser', 'fenrir', 'gravity', 'crawler', 'daemongate'];
type Counts = Record<string, number>;
const games: Counts = {},
  fights: Counts = {},
  bySource: Record<string, Counts> = {},
  flags: Counts = {},
  rooms: Record<string, Counts> = {};
const inc = (r: Counts, k: string) => {
  r[k] = (r[k] || 0) + 1;
};
const skip = {};
// 只有首只灵狼原本召唤失败且有一名非追猎、非风之声的单格队员可以收回手牌时，才对比站位。
// 同一战前副本只回手一次，不卖人、不调整其余顺序。guard 仅给第一次强化出的灵狼额外一层格挡。
// double 额外给战法级攻血，star 额外给追猎者星级攻血。both 同时给 guard 和 double，max 同时给 guard 和两倍额外攻血。
let roomBonus = '';
if (seat === 'room') {
  const def = CARDS.snowchaser.on!,
    old = def.start!;
  def.start = (s, u, p, A) => {
    if (!roomBonus || u.side !== 0 || s.drill?.id !== 'pack' || s.drill.used || !s.drill.rank) return old(s, u, p, A);
    old(s, u, p, {
      ...A,
      summon(state, ...args) {
        const fresh = !state.drill?.used;
        const wolf = A.summon(state, ...args);
        if (wolf && fresh) {
          const rank = state.drill?.rank ?? 0;
          if (['guard', 'both', 'max'].includes(roomBonus)) A.addBlock(state, wolf, 1);
          const n =
            roomBonus === 'max'
              ? 2 * rank
              : roomBonus === 'double' || roomBonus === 'both'
                ? rank
                : roomBonus === 'star'
                  ? u.lvl
                  : 0;
          if (n) A.buff(state, wolf, n, n);
        }
        return wolf;
      },
    });
  };
}
function room(c: Campaign) {
  const node = currentNode(c.run)!;
  const order = c.run.team.map((x) => x.id);
  const bench = c.run.team
    .filter((u) => !['snowchaser', 'voice'].includes(u.id) && (CARDS[u.id].size ?? 1) === 1)
    .sort((a, b) => tradeValue(a, order, 'aware') - tradeValue(b, order, 'aware'))[0];
  if (!order.includes('snowchaser') || !bench || c.drill?.id !== 'pack' || !c.drill.rank) return;
  const start = (empty: boolean) => {
    const t = structuredClone(c);
    if (empty && benchFromTeam(t.run, bench.uid)) return;
    const g = battle(t, launch(t, node.kind === 'boss'));
    const e = g.s.log.find(
      (x) => (x.t === 'summonFail' && x.side === 0) || (x.t === 'summon' && g.s.units[Number(x.uid)]?.side === 0),
    );
    if (!e || g.s.units[Number(e.src)]?.id !== 'snowchaser' || e.t !== (empty ? 'summon' : 'summonFail')) return;
    return g;
  };
  const full = start(false),
    open = start(true);
  if (!full || !open) return;
  const a = runBattle(full, 'read').win,
    b = runBattle(open, 'read').win;
  const group = order.includes('voice') ? 'voice' : order.includes('siren') ? 'siren' : 'other';
  const row = (rooms[group] ??= {});
  inc(row, 'n');
  if (a) inc(row, 'full');
  if (b) inc(row, 'room');

  if (!a && b) inc(row, 'wonBySpace');
  if (a && !b) inc(row, 'lostBySpace');
  for (const style of ['guard', 'double', 'star', 'both', 'max']) {
    roomBonus = style;
    const g = start(true);
    roomBonus = '';
    if (!g) throw Error('开场灵狼发放失败');
    const d = runBattle(g, 'read').win;
    if (d) inc(row, style);
    if (!a && d) inc(row, 'wonBy_' + style);
    if (a && !d) inc(row, 'lostBy_' + style);
  }
}
if (v === '34' && ['rattle', 'engine', 'low', 'low2', 'low1'].includes(variant))
  throw Error('V3.4 正式版已接入备援，独立技能分支请使用 V3.3');
if (variant === 'rattle')
  for (const id of ['nightsorrow', 'bloodmoon']) {
    const d = CARDS[id],
      old = d.on!.death!;
    d.on!.death = (s, u, p, A) => {
      old(s, u, p, A);
      if (u.side === 0 && !u.token && s.drill?.id === 'pack' && !s.drill.used && A.freeSlots(s, 0) > 0) {
        A.log(s, 'packEgg', { uid: u.uid });
        A.summon(s, 0, 'wolf1', 1, 'front', u);
      }
    };
  }
// 首名符合条件的阵亡者，必须有实际存活队友参与。旧技能优先，群生一旦触发即停止接棒。
const receivers = ['voice', 'wolfraven', 'siren', 'stormkage'];
if (['engine', 'low', 'low2', 'low1'].includes(variant))
  for (const d of Object.values(CARDS)) {
    if (d.faction === 'enemy' || d.faction === 'token' || d.obstacle || !d.on) continue;
    const on = d.on,
      old = on.allyDeath;
    on.allyDeath = (s, u, p, A) => {
      old?.(s, u, p, A);
      const dead = p.unit;
      if (
        u.id !== d.id ||
        u.side ||
        u.dead ||
        u.token ||
        u.silenced ||
        !dead ||
        dead.side ||
        dead.token ||
        dead.obstacle ||
        dead.lvl < 2 ||
        !s.roster?.[dead.uid - 1] ||
        s.drill?.id !== 'pack' ||
        s.drill.used ||
        A.freeSlots(s, 0) < 1
      )
        return;
      if (variant === 'low2' || variant === 'low1') {
        if (s.roster.some((_, index) => sources.includes(s.units[index + 1]?.id))) return;
        if (variant === 'low1' && CARDS[dead.id].tier !== 1) return;
      }
      const trained = CARDS[dead.id].tier <= 2,
        engine = receivers.includes(u.id);
      if ((variant === 'engine' && !engine) || (variant.startsWith('low') && !trained)) return;
      A.log(s, 'packEgg', { uid: dead.uid, src: u.uid });
      A.summon(s, 0, 'wolf1', 1, 'front', u);
    };
  }
for (let i = +start; i < +start + +n; i++)
  for (let hero = 0; hero < 3; hero++) {
    const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
    const events = new Set<string>(),
      batch = new Set<string>(),
      initial = new Set<number>(),
      score = { core: sources, weight: 0 };
    let source = '',
      retained = false,
      active = false,
      seen = 0,
      practice = false,
      act = 0,
      lock = false;
    const mark = (x: string) => events.add(x);
    const note = (x: string) => {
      mark(x);
      batch.add(x);
    };
    const noSource = (c: Campaign) => !c.run.team.some((u) => sources.includes(u.id));
    try {
      const j = runOne(seed, hero, {
        ...recommended,
        edition: Number(v) as Campaign['edition'],
        build: score,
        relicBuild: 'aware',
        arrange: 'feast',
        control: 'read',
        path: 'mixed',
        diff: 'normal',
        doctrine(c) {
          const opts = drillOffers(c);
          inc(flags, 'reached');
          if (!opts.includes('pack')) throw skip;
          inc(flags, 'eligible');
          const best = opts.slice().sort((a, b) => drillFit(c, b) - drillFit(c, a))[0];
          if (best === 'pack') inc(flags, 'top');
          if (policy === 'fit' && best !== 'pack') throw skip;
          for (const u of c.run.team) if (sources.includes(u.id)) initial.add(u.uid);
          const ids = c.run.team
            .map((u) => u.id)
            .filter((x) => sources.includes(x))
            .sort();
          source = ids.length > 1 ? 'multiple' : (ids[0] ?? 'none');
          mark('selected');
          if (variant === 'hold') score.weight = 4;
          if (!chooseDrill(c, variant === 'rush' ? 'rush' : 'pack')) throw Error('无法选择战法');
        },
        entered(c) {
          const r = c.run;
          if (
            variant === 'stock' &&
            r.phase === 'prep' &&
            r.act &&
            noSource(c) &&
            !lock &&
            act !== r.act &&
            !r.shop.some((o) => sources.includes(o.id))
          ) {
            const id = r.tavernTier >= 3 ? 'fenrir' : 'snowchaser';
            const o = r.shop.find((o, i) => c.invitationSlot !== i && !o.sold && !r.team.some((u) => o.id === u.id));
            if (o) {
              o.id = id;
              act = r.act;
              mark('stocked');
            }
          }
        },
        beforeLaunch(c) {
          active = c.run.act > 0 && !c.attempt;
          batch.clear();
          lock = c.run.shopLocked;
          if (!active) return;
          if (seat === 'room') room(c);
          seen++;
          retained = c.run.team.some((u) => initial.has(u.uid));
          if (!retained && !c.run.hand.some((u) => initial.has(u.uid))) note('soldOriginal');
          if (noSource(c)) {
            note('noSource');
            if (!practice) note('lostBeforePractice');
          } else note('haveSource');
          if (seen === 1 && noSource(c)) mark('firstNoSource');
          if (c.run.act === 2) note(noSource(c) ? 'thirdNoSource' : 'thirdSource');
          if (c.run.team.some((u) => ['bloodmoon', 'nightsorrow'].includes(u.id))) note('otherRattle');
          if (c.run.team.some((u) => receivers.includes(u.id))) note('engine');
        },
        observe({ s }) {
          if (!active) return;
          for (const e of s.log) {
            const src = s.units[Number(e.src)],
              t = s.units[Number(e.uid)];
            if (e.t === 'summonFail' && e.side === 0) {
              note('spill');
              if (!batch.has('spawn')) note('firstSpill');
            }
            if (e.t === 'summon' && t?.side === 0) {
              note('spawn');
              if (!batch.has('spill')) note('firstSpawn');
              if (src) note('src_' + src.id);
            }
            if (e.t === 'packEgg' || e.t === 'packReserve') {
              if (t) note('lost_' + t.id);
              note('egg');
              if (s.roster?.some((_, index) => sources.includes(s.units[index + 1]?.id))) note('eggBeforeSource');
              if (src) note('egg_' + src.id);
            }
            if (e.t === 'practice' || e.why === 'drill') {
              practice = true;
              note('trigger');
              if (e.why === 'drill') {
                note('paid');
                if (!retained) note('paidAfterChange');
                if (batch.has('noSource')) note('paidNoSource');
                if (s.drill?.rank === 2) note('maxPaid');
                if (batch.has('egg')) note('paidEgg');
                if (batch.has('firstSpill')) note('paidSpill');
                if (batch.has('firstSpawn')) note('paidSpawn');
              }
            }
          }
        },
        afterFight(c, f) {
          if (!active) return;
          if (c.drill?.rank === 2) note('max');
          if (!f.ids.some((id) => sources.includes(id))) note('absent');
          if (!batch.has('trigger')) {
            if (batch.has('haveSource')) note('silentWithSource');
            if (batch.has('noSource') && batch.has('otherRattle')) note('rattlePotential');
            if (batch.has('noSource') && batch.has('engine')) note('enginePotential');
          }
          if (batch.has('spill') && batch.has('spawn')) note('both');
          if (f.win) note('fightWin');
          inc(fights, 'n');
          for (const x of batch) inc(fights, x);
        },
      });
      if (j.win) mark('win');
      if (!events.has('paid')) {
        if (!events.has('haveSource')) mark('neverSource');
        else if (!events.has('trigger')) mark('neverTrigger');
        else mark('zeroOnly');
      }
      if (events.has('firstNoSource') && !events.has('paid')) mark('missLostFirst');
      if ((events.has('maxPaid') && !events.has('paid')) || (events.has('paid') && !events.has('trigger')))
        throw Error('群生数据顺序异常');

      if (!source) continue;
      const row = (bySource[source] ??= {});
      for (const k of events) {
        inc(games, k);
        inc(row, k);
      }
    } catch (err) {
      if (err !== skip) throw err;
    }
  }
console.log(JSON.stringify({ v, n, start, policy, variant, flags, games, fights, bySource, seat, rooms }, null, 2));
