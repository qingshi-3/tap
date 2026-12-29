import { mountScene, type SceneHandle, type SceneId } from '../qb/battleScenes';
import manifest from '../assets/units/manifest.json';
import { CARDS, FACTION_NAME } from '../core/v2/cards';
import { line } from '../core/v2/engine';
import type { Unit, LogEntry } from '../core/v2/types';
import { encounters, plan, type Threat } from './encounters';
import {
  baseAttack,
  applyOrder,
  actions,
  create,
  forecast,
  pauseForOrder,
  heroes,
  rules,
  step,
  teams,
  type Action,
  type Game,
} from './game';
import { begin, variant, buy, merge, move, reroll, sell, settle, price, type Journey, type Piece } from './journey';
import { finish, review, type Review } from './review';
import './style.css';

const root = document.querySelector<HTMLElement>('#trial')!;
const bg = document.querySelector<HTMLElement>('#scenery')!;
const sprites = import.meta.glob<string>(['../assets/units/*.png', '!../assets/units/*-*.png'], {
  eager: true,
  query: '?url',
  import: 'default',
});
const strikes = import.meta.glob<string>('../assets/units/*-attack.png', {
  eager: true,
  query: '?url',
  import: 'default',
});
const units: Record<
  string,
  { image: string; frames: number; durationMs: number; attack?: { image: string; frames: number } }
> = manifest.units;
const scenes: SceneId[] = ['moor', 'frost', 'ember', 'crypt', 'abyss', 'foundry'];
const key = 'queue-trial-1';
const params = new URLSearchParams(location.search);
const seed = () => Number(params.get('seed')) || Math.floor(Math.random() * 4294967296);
const load = (): Journey | undefined => {
  try {
    const x = JSON.parse(localStorage.getItem(key) || 'null');
    if (x?.status === 'prep' && encounters[x.stage] && x.team?.length && x.team.every((p: Piece) => CARDS[p.id]))
      return x;
  } catch {
    /* 离线预览也能开局 */
  }
};
let saved = load(),
  j: Journey = begin(1, 0, 0, seed()),
  game: Game | undefined;
let screen: 'home' | 'camp' | 'battle' | 'result' | 'end' = 'home';
let selection = -1,
  offer = -1,
  skill = -1,
  target = -1,
  info = '',
  practice = false,
  drill = 3;
let scene: SceneHandle | undefined,
  map = '',
  speed = 1,
  auto = false,
  busy = false,
  muted = true;
let rewound = false,
  watch = false,
  stopped = false;
let past: Game[] = [],
  summary: string[] = [];
let highlight: Review | undefined;
let baseline = '',
  notice = '',
  audio: AudioContext | undefined;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms / speed));
function tone(freq: number, len = 0.115, vol = 0.04, type: OscillatorType = 'triangle') {
  if (muted || !window.AudioContext) return;
  audio ??= new AudioContext();
  const t = audio.currentTime,
    o = audio.createOscillator(),
    g = audio.createGain();
  o.type = type;
  o.frequency.value = freq;
  o.frequency.exponentialRampToValueAtTime(freq * 0.7, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g);
  g.connect(audio.destination);
  o.start();
  o.stop(t + len);
}
function storeRun(run = j) {
  if (practice) return;
  saved = run.status === 'prep' ? structuredClone(run) : undefined;
  try {
    if (saved) localStorage.setItem(key, JSON.stringify(saved));
    else localStorage.removeItem(key);
  } catch {
    notice = '当前环境仅保留本次会话的进度';
  }
}
function sprite(art: string) {
  const pic = units[art];
  if (!pic) throw Error('缺少角色图 ' + art);
  return `<i data-art="${art}" class="sprite" style="--n:${pic.frames};--t:${pic.durationMs}ms;background-image:url('${sprites['../assets/units/' + pic.image]}')" aria-hidden="true"></i>`;
}
const btn = (act: string, label: string, cls = '', disabled = false) =>
  `<button type="button" data-act="${act}" class="${cls}" ${disabled ? 'disabled' : ''}>${label}</button>`;
const piece = (i: number) => (i < 5 ? j.team[i] : j.bench[i - 5]);
const model = (p: Piece) => {
  const c = CARDS[p.id],
    k = (p.lvl + 1) / 2;
  return { atk: Math.floor(baseAttack(p.id) * k), hp: Math.round(c.hp * k) };
};
const rx = (p: Piece) => (p.lvl === 3 ? '满级' : `${p.xp}/${p.lvl + 1} 经验`);
const explain = (id: string, lv = 1) => {
  const d = CARDS[id];
  return `<strong>${d.name}</strong>　${d.text}${lv === 3 && d.lv3 !== '—' ? ' · 三级' + d.lv3 : ''}`;
};
const header = () => `<header>${btn('home', '<span class="mark">♞</span> 排队骑士', 'brand')}
  ${screen === 'home' ? '<small>三合一　 /　PvE 试玩</small>' : `<div class="route">${encounters.map((e, i) => `<span class="${i === j.stage ? 'current' : i < j.stage ? 'done' : ''}">${e.kind === '首领' ? '♛' : i + 1}</span>`).join('')}</div>`}
  <div class="tools">${screen !== 'home' ? `<b class="life">${practice ? '演练' : '♥ ' + j.hearts}</b><b class="gold">◈ ${j.gold}</b>` : ''}
  ${btn('sound', muted ? '音效关' : '音效开', 'mini')}${screen === 'battle' ? btn('speed', speed + '×', 'mini') : ''}</div></header>`;
function home() {
  return `<section class="intro"><div class="kicker">暮色峡谷　 /　六战远征</div>
    <h1>排队骑士<span>三合一</span></h1>
    <p>五人排阵，队首自动交锋。看准敌人的下一招，再决定谁来接。</p>
    <div class="parade">${[...teams[j.faction].ids]
      .reverse()
      .map((id) => sprite(CARDS[id].art))
      .join('')}</div>
  </section>
  <section class="panel start">
  <div class="choices"><div><h3>起始小队</h3><div class="row">${teams.map((t, i) => btn('team:' + i, t.name, i === j.faction ? 'active' : '')).join('')}</div>
  <p>${teams[j.faction].plan}</p></div>
  <div><h3>指挥官</h3><div class="row">${heroes.map((h, i) => btn('hero:' + i, h.name, i === j.hero ? 'active' : '')).join('')}</div>
  <p>${heroes[j.hero].desc}</p></div></div>
  <div class="startFoot"><div class="rule"><select aria-label="行动规则" id="rule">${rules.map((r, i) => `<option value="${i}" ${j.rule === i ? 'selected' : ''}>${r.name}</option>`).join('')}</select>
  <small>${rules[j.rule].text}</small></div>
  <div class="row"><select id="drill" aria-label="单关演练">${encounters.map((e, i) => `<option value="${i}" ${drill === i ? 'selected' : ''}>${i + 1} · ${e.name}</option>`).join('')}</select>
  ${btn('practice', '单关演练')}${btn('begin', saved ? '新远征' : '出发　→', saved ? '' : 'primary')}
  ${saved ? btn('resume', '继续第 ' + (saved.stage + 1) + ' 战 →', 'primary') : ''}</div></div></section>`;
}
const aim = { front: '队首', second: '第 2 格', tail: '队尾', two: '前两格', self: '自身' };
function intent(t: Threat | null) {
  if (!t) return '队首交锋';
  const p =
    t.effect === 'burn'
      ? '灼烧 +' + t.power
      : t.effect === 'brace'
        ? '格挡 +' + t.power
        : t.power + ' 伤害' + (t.effect === 'push' ? ' 并击退' : '');
  return `${t.name} · ${aim[t.aim]} ${p}`;
}
function board(g?: Game, preview?: Game) {
  const strike = preview?.s.log.find((x) => x.t === 'intent'),
    marked = (strike?.targets as number[]) ?? [];
  const opts = g ? actions(g) : [];
  const render = (p: Piece | Unit, i: number, bad: boolean) => {
    const c = CARDS[p.id],
      u = 'uid' in p ? p : undefined;
    const { atk, hp } = u || model(p as Piece);
    const selected = g ? u?.uid === target : !bad && selection === i;
    const aimHere = u && marked.includes(u.uid);
    const canPick = u && opts.some((a) => a.skill === skill && a.target === u.uid);
    const next = u && preview?.s.units[u.uid];
    const state = u
      ? [
          u.block ? '挡' + u.block : '',
          u.shield ? '盾' + u.shield : '',
          u.armor ? '甲' + u.armor : '',
          u.burn ? '燃' + u.burn : '',
          u.stun ? '冻' : '',
          u.charge ? '能' + u.charge : '',
          u.combo ? '连' : '',
        ]
          .filter(Boolean)
          .join(' ')
      : '';
    const hints = aimHere ? '▼ 瞄准' : u && u.uid === strike?.src ? '◆ 出招' : canPick ? '选择目标' : '';
    const ratio = u ? u.hp / u.maxHp : 1;
    return btn(
      g ? 'unit:' + u!.uid : bad ? 'enemy:' + i : 'slot:' + i,
      `<div class="fig">${sprite(c.art)}</div>
      <span class="badge">${hints}</span><b class="state">${state}</b>
      <span class="tag"><span>${bad ? '' : i + 1 + ' '}${c.name}</span>${!bad && p.lvl > 1 ? '<em>' + p.lvl + '★</em>' : ''}</span>
      <span class="lifeBar"><i style="width:${Math.min(100, ratio * 100)}%"></i></span>
      <span class="stat"><b>⚔ ${atk}</b><b>♥ ${hp}</b></span>
      ${next && next.hp !== hp ? `<span class="delta ${next.hp > hp ? 'heal' : ''}">${next.dead ? '阵亡' : next.hp > hp ? '+' + (next.hp - hp) : next.hp - hp}</span>` : ''}`,
      'fighter ' +
        (bad ? 'red ' : '') +
        (selected ? 'picked ' : '') +
        (aimHere ? 'aimed ' : '') +
        (canPick ? 'eligible ' : ''),
    );
  };
  const left = g ? line(g.s, 0) : j.team,
    right = g ? line(g.s, 1) : encounters[j.stage].enemies.map((e) => ({ id: e.id, lvl: 1 as const, xp: 0 }));
  return `<section class="board"><div class="army">${left.map((u, i) => render(u, i, false)).join('')}${!g && left.length < 5 ? btn('slot:' + left.length, '＋', 'vacant') : ''}</div>
    <span class="vs">✦</span><div class="army enemies">${right.map((u, i) => render(u, i, true)).join('')}</div></section>`;
}
function tile(p: Piece | undefined, idx: number, shop = false) {
  if (!p) return btn('slot:' + idx, shop ? '已招募' : '＋', 'tile empty', shop);
  const { atk, hp } = model(p),
    c = CARDS[p.id],
    owned = j.team.find((u) => u.id === p.id && u.lvl < 3);
  return btn(
    (shop ? 'offer:' : 'slot:') + idx,
    `${sprite(c.art)}<span>${c.name}${shop && owned ? '<em>同名</em>' : ''}<small>⚔ ${atk}　♥ ${hp}　${shop ? '◈ ' + price(p.id) : p.lvl + '级'}</small></span>`,
    'tile ' + ((shop ? offer : selection) === idx ? 'active' : ''),
  );
}
function first(id: string, omit = -1) {
  // 选中在场单位后先用替补合入，避免意外腾空战斗位置。
  const order = omit >= 0 && omit < 5 ? [5, 6, 7, 8, 0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
  return order.find((i) => i !== omit && piece(i)?.id === id && piece(i).lvl < 3);
}
const slotName = (i: number) => (i < 5 ? '上阵 ' + (i + 1) : '替补 ' + (i - 4));
function mergePair(other: number) {
  const from = selection < 5 ? other : selection;
  return [from, from === selection ? other : selection];
}
function camp() {
  const stage = plan(j.stage, variant(j)),
    p = piece(selection),
    id = j.offers[offer];

  const match = id ? first(id) : p ? first(p.id, selection) : undefined;
  const full = j.bench.length >= 4;
  let help = '点队员，再点另一格换位。集齐 3 张同名升 2 级，再合 3 张升满。',
    ops = '';
  if (p) {
    help = explain(p.id, p.lvl) + ' · ' + rx(p);
    ops =
      (match !== undefined && p.lvl < 3
        ? btn('merge', '合并 ' + mergePair(match).map(slotName).join(' → '), 'active')
        : '') +
      btn('sell', '出售 +1', '', j.team.length + j.bench.length <= 3 || (selection < 5 && j.team.length === 1)) +
      btn('cancel', '取消');
  } else if (id) {
    help = explain(id) + ' · ' + FACTION_NAME[CARDS[id].faction];
    ops =
      (match !== undefined
        ? btn('join', '合入' + slotName(match) + ' · 3 金', 'active', full || j.gold < price(id))
        : '') +
      btn('buy', full ? '替补已满' : '招募 3 金', '', full || j.gold < price(id)) +
      btn('cancel', '取消');
  }
  return `<div class="title"><div class="kicker">第 ${j.stage + 1} 战　·　${stage.kind}　/　${heroes[j.hero].name}</div><h2>${stage.name}</h2><p>${stage.hint}</p></div>
  ${board()}<section class="panel camp">
  <div class="row heading"><h3>酒馆 <small>招募到替补</small></h3>${btn('reroll', '换一批 · 1 金', 'mini', j.gold < 1)}</div>
  <div class="tiles">${j.offers.map((id, i) => tile(id ? { id, lvl: 1, xp: 0 } : undefined, i, true)).join('')}</div>
  <div class="bench"><h3>替补</h3>${Array.from({ length: 4 }, (_, i) => tile(j.bench[i], i + 5)).join('')}</div>
  <div class="foot"><div class="help">${info || help}</div><div class="row">${ops}${btn('fight', '开战 →', 'primary')}</div></div></section>`;
}

function selected() {
  return game && actions(game).find((a) => a.skill === skill && a.target === target);
}
const label = (r: Game['s']['result']) => (r === 'win' ? '胜利' : r === 'draw' ? '平局' : '落败');
const who = (g: Game, id: unknown) => CARDS[g.s.units[Number(id)]?.id]?.name ?? '队员';
function digest(g: Game) {
  const log = g.s.log;
  const hits = (side: 0 | 1) =>
    log.reduce((sum, e) => sum + (e.t === 'damage' && g.s.units[Number(e.uid)]?.side === side ? Number(e.n) : 0), 0);
  const events: string[] = [];
  for (const e of log) {
    const name = who(g, e.uid);
    if (e.t === 'death') events.push(name + '阵亡');
    if (e.t === 'deathrattle') events.push(name + '亡语');
    if (e.t === 'hit' && e.blockUsed) events.push(name + '格挡');
    if (e.t === 'insert') events.push(name + '插队');
    if (e.t === 'summon') events.push('召唤' + name);
    if (e.t === 'cast') events.push(String(e.label) + ' ' + e.n);
    if (e.t === 'redirect') events.push(name + '援护');
    if (e.t === 'void') events.push('队首阵亡，跳过对撞');
  }
  return { total: `我方承伤 ${hits(0)}　敌方承伤 ${hits(1)}`, events: events.join(' › ') };
}
function simulate(g: Game, a?: Action) {
  const c = structuredClone(g);
  c.s.log = [];
  step(c, a);
  return c;
}
function battle(g: Game) {
  const a = selected(),
    opts = actions(g),
    h = heroes[j.hero],
    prev = simulate(g, a),
    d = digest(prev);
  const upcoming = forecast(g),
    later = forecast(prev);
  const preview = prev.s.log.find((e) => e.t === 'intent');
  const names = preview ? (preview.targets as number[]).map((id) => who(prev, id)).join('、') : '';
  const warn = upcoming ? `${CARDS[upcoming.source].name} · ${intent(upcoming)}` : '队首自动交锋';
  const stock = j.rule === 0 ? `余 ${g.stock} / 3 次` : j.rule === 1 ? `能量 ${g.stock} / 6` : '同招隔轮';
  const detail = a ? `${h.skills[a.skill]} · ${who(g, a.target)}` : skill >= 0 ? '点选亮起的我方单位' : '保持阵型';
  const help = info || (skill !== -1 ? h.tips[skill] : !opts.length ? '本轮没有可用号令，可继续交锋' : h.desc);
  const fallback = skill >= 0 && !a;
  const without = a ? digest(simulate(g)).total : '';
  return `<div class="title"><div class="kicker">${encounters[j.stage].name}　 /　第 ${g.s.round + 1} 轮${g.s.round >= 9 ? ' · 疲劳 ' + (g.s.round - 8) : ''}</div>
    <h2 class="warning">${warn}</h2><p>${upcoming ? (preview ? '实际目标 · ' + names : '出招被阻止') : '常规交锋'}　 /　${prev.s.result ? '本轮结束战斗' : '下轮 · ' + intent(later)}</p></div>
    ${board(g, prev)}
    <section class="panel commands">
    <div class="brief"><strong>${h.name}　<em>${stock}</em></strong><span>${help}</span></div>
    <div class="orders"><div class="row">${h.skills.map((n, i) => btn('skill:' + i, n, skill === i ? 'active' : '', !opts.some((v) => v.skill === i))).join('')}
    ${btn('wait', '按兵不动', skill === -1 ? 'active' : '')}</div>
    <div class="row">${btn('undo', rewound && !practice ? '已回退' : '回退一轮', '', auto || !past.length || (!practice && rewound))}${btn('watch', watch ? (auto ? '停止观战' : '切回逐轮') : '遇险停', watch ? 'active' : '', auto && !watch)}${btn('auto', auto && !watch ? '停止自动' : '全自动', auto && !watch ? 'active' : '', watch && auto)}${btn('step', a ? '施放并交锋 →' : '交锋 →', 'primary', auto || fallback)}</div></div>
    <div class="forecast"><span>本轮预演</span><strong>${detail}</strong>　${fallback ? '' : d.total}${d.events && !fallback ? ' · ' + d.events : ''}</div>
    <small class="history">${without ? '保持阵型对照　' + without : summary.at(-1) || '遇险停会保留首轮，敌人出招或我方将阵亡时暂停。全自动保留号令。'}</small>
    </section>`;
}
function result(g: Game) {
  const win = g.s.result === 'win';
  let note = '';
  if (highlight) {
    const { index, kind } = highlight;
    const title = kind === 'turn' ? '扭转战局' : '再试一次';
    const text =
      kind === 'turn'
        ? '这道号令把局面扳了回来。从这里开始，全自动也能赢。'
        : kind === 'wait'
          ? '试试让小队自己打完，看看省下这道号令会发生什么。'
          : '这一轮有办法改写战果。只用一道号令，随后全自动也能赢。';
    note = `<div class="highlight"><div><strong>${title}　·　第 ${index + 1} 轮</strong><br>${text}</div>
      ${practice ? btn('replay', '回到第 ' + (index + 1) + ' 轮', 'active') : ''}</div>`;
  }
  const outcome = practice
    ? '本次演练独立结算'
    : win
      ? j.stage === 5
        ? '主炮熄灭，远征完成'
        : '全队恢复，前往' + encounters[j.stage + 1].name
      : j.hearts === 1
        ? '最后一颗心耗尽'
        : j.stage === 5
          ? '失去 1 颗心，回酒馆再战首领'
          : '失去 1 颗心，继续前进';
  return `<section class="report panel"><div class="kicker">${encounters[j.stage].name}　 /　${heroes[j.hero].name}</div><h2>${label(g.s.result)}</h2><p>${outcome}</p>
    <div class="recap"><div>本场　<strong>${summary.length} 轮 · ${g.s.stats.heroActions} 次号令</strong></div><div>同阵容全自动　<strong>${baseline}</strong></div></div>
    ${note}<div class="logbook">${summary.map((t, i) => `<div class="${i === highlight?.index ? 'key-round' : ''}">${t}</div>`).join('')}</div>
    <div class="row">${btn('undo', rewound && !practice ? '已回退' : '回到上轮', '', !past.length || (!practice && rewound))}${practice ? btn('again', '重排再试') : ''}${btn('continue', practice ? '返回演练场' : (win && j.stage === 5) || (!win && j.hearts === 1) ? '远征结算' : '继续 →', 'primary')}</div></section>`;
}
function render() {
  const idx = screen === 'home' ? 0 : j.stage;
  if (map !== scenes[idx]) {
    scene?.dispose();
    scene = mountScene(bg, scenes[idx]);
    map = scenes[idx];
  }
  root.className = screen;
  const body =
    screen === 'home'
      ? home()
      : screen === 'camp'
        ? camp()
        : screen === 'battle'
          ? battle(game!)
          : screen === 'result'
            ? result(game!)
            : `<section class="report panel"><div class="kicker">六战远征　 /　${teams[j.faction].name} · ${heroes[j.hero].name}</div>
    <h1>${j.status === 'won' ? '凯旋归来' : '折戟峡谷'}</h1><p>赢下 ${j.wins} 战 · 剩余 ${j.hearts} 颗心</p>
    <div class="parade">${j.team.map((p) => sprite(CARDS[p.id].art)).join('')}</div>${btn('home', '返回营地 →', 'primary')}</section>`;
  root.innerHTML = header() + body + (notice ? `<div class="notice" role="status">${notice}</div>` : '');
}
function clear() {
  selection = offer = skill = target = -1;
  info = '';
  notice = '';
}
function enter() {
  clear();
  game = create(j.team, j.stage, j.hero, j.rule, j.seed, variant(j));
  game.s.log = [];
  const base = finish(game);
  baseline = label(base.result) + ' · ' + base.round + ' 轮';
  highlight = undefined;
  summary = [];
  past = [];
  rewound = false;
  screen = 'battle';
}
function start(mode: string) {
  clear();
  practice = mode === 'practice';
  game = undefined;
  if (mode === 'resume' && saved) j = structuredClone(saved);
  else {
    j = begin(j.faction, j.hero, j.rule, seed());
    if (practice) {
      j.stage = drill;
      j.route = 0;
      j.gold += 2 * drill;
      j.team.forEach((p, i) => {
        if (i < drill - 1) p.lvl = 2;
      });
    }
  }
  screen = 'camp';
  storeRun();
}
const getEl = (uid: number) => root.querySelector<HTMLElement>('[data-act="unit:' + uid + '"]');
async function animate(log: LogEntry[]) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) {
    await sleep(240);
    return;
  }
  const group = (e: LogEntry) => e.t === 'command' || e.t === 'intent' || e.t === 'attack' || e.t === 'cast';
  const frames = log.filter(group);
  const duration = frames.length > 5 ? 320 : 465;
  let clash = false;
  for (const e of frames) {
    const both = e.t === 'attack' && e.label === 'clash';
    if (both && clash) continue;
    const events = both ? frames.filter((x) => x.t === 'attack' && x.label === 'clash') : [e];
    if (both) clash = true;
    for (const v of events) {
      const actor = getEl(Number(v.src ?? v.uid)),
        dir = actor?.classList.contains('red') ? -1 : 1;
      const paint = actor?.querySelector<HTMLElement>('.sprite');
      const strip = paint && units[paint.dataset.art!].attack;
      if (paint && strip && v.t !== 'command') {
        const original = paint.style.cssText;
        paint.style.setProperty('--n', String(strip.frames));
        paint.style.setProperty('--t', duration / speed + 'ms');
        paint.style.backgroundImage = 'url(' + strikes['../assets/units/' + strip.image] + ')';
        paint.classList.add('swing');
        setTimeout(() => {
          paint.classList.remove('swing');
          paint.style.cssText = original;
        }, duration / speed);
      }
      actor
        ?.querySelector('.fig')
        ?.animate(
          [
            { transform: 'translateX(0)' },
            { transform: `translate(${dir * 22}px,-9px)` },
            { transform: 'translateX(0)' },
          ],
          { duration: duration / speed },
        );
      const ids = (v.targets ?? v.uids ?? [v.uid]) as number[];
      for (const id of ids) {
        const recipient = getEl(id);
        recipient?.querySelector('.sprite')?.animate([{ filter: 'brightness(3)' }, { filter: 'brightness(1)' }], {
          delay: (duration * 0.4) / speed,
          duration: (duration * 0.6) / speed,
        });
        if (actor && recipient && actor !== recipient && v.t !== 'command') {
          const from = actor.getBoundingClientRect(),
            to = recipient.getBoundingClientRect();
          const spark = document.createElement('i');
          spark.className = 'spark ' + (dir < 0 ? 'foe' : '');
          spark.style.left = from.x + from.width / 2 + 'px';
          spark.style.top = from.y + from.height * 0.37 + 'px';
          root.append(spark);
          const dx = to.x - from.x + (to.width - from.width) / 2,
            dy = to.y - from.y + (to.height - from.height) * 0.37;
          spark.animate(
            [
              { transform: 'scale(.4)' },
              { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1.15)', offset: 0.76 },
              { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(2.5)', opacity: 0 },
            ],
            { duration: (duration * 0.72) / speed },
          ).onfinish = () => spark.remove();
        }
      }
    }
    tone(both ? 145 : 270);
    await sleep(duration);
  }
  await sleep(140);
}
async function next() {
  if (!game || busy || screen !== 'battle') return;
  busy = true;
  const a = selected();
  past.push(structuredClone(game));
  const c = simulate(game, a);
  const d = digest(c);
  const move = c.s.log.find((e) => e.t === 'intent');
  const hit = move ? `　${move.label} → ${(move.targets as number[]).map((id) => who(c, id)).join('、')}` : '';
  summary.push(
    `第 ${game.s.round + 1} 轮 · ${a ? heroes[j.hero].skills[a.skill] + ' ' + who(game, a.target) : '自动'}${hit}　${d.total}${d.events ? '　' + d.events : ''}`,
  );
  if (a && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const after = structuredClone(game);
    applyOrder(after, a);
    const old = new Map(
      Array.from(root.querySelectorAll<HTMLElement>('.fighter')).map((el) => [
        el.dataset.act,
        el.getBoundingClientRect(),
      ]),
    );
    root.querySelector('.board')!.outerHTML = board(after);
    for (const el of root.querySelectorAll<HTMLElement>('.fighter')) {
      const rect = old.get(el.dataset.act),
        now = el.getBoundingClientRect();
      if (rect)
        el.animate([{ transform: 'translateX(' + (rect.x - now.x) + 'px)' }, { transform: 'none' }], {
          duration: 220 / speed,
        });
    }
    await sleep(220);
  }
  await animate(c.s.log);
  c.s.log = [];
  game = c;
  clear();
  if (c.s.result) {
    screen = 'result';
    auto = watch = false;
    const resolved = structuredClone(j);
    settle(resolved, c.s.result === 'win');
    storeRun(resolved);
    highlight = review(past, c, practice);
    tone(c.s.result === 'win' ? 900 : 110, 0.6);
  }
  if (watch && pauseForOrder(c)) {
    auto = false;
    info = forecast(c) ? '敌人将出招，已暂停。交锋后继续观战。' : '我方有队员即将阵亡，已暂停。交锋后继续观战。';
  }
  render();
  if (auto) await sleep(420);
  busy = false;
  if (auto) void next();
  else if (stopped) {
    stopped = false;
    render();
  }
}
function inventory(act: string, n: number) {
  const p = piece(selection),
    id = j.offers[offer];

  if (act === 'slot') {
    if (!p) {
      clear();
      if (piece(n)) selection = n;
      return;
    }
    if (selection !== n) move(j, selection, n);
  } else if (act === 'enemy') {
    clear();
    const scenario = plan(j.stage, variant(j)),
      foe = scenario.enemies[n];
    info =
      foe.name +
      '　' +
      (scenario.cycle
        .map((t, i) => (t?.source === foe.id ? '第 ' + (i + 1) + ' 轮 ' + intent(t) : ''))
        .filter(Boolean)
        .join('，') || '站在队首时参与交锋');
    return;
  } else if (act === 'offer') {
    clear();
    offer = n;
    return;
  } else if (act === 'buy' || act === 'join') {
    const dst = first(id),
      idx = 5 + j.bench.length;
    buy(j, offer);
    if (act === 'join' && dst !== undefined && piece(idx)) merge(j, idx, dst);
    clear();
    selection = act === 'join' ? (dst ?? -1) : idx;
    if (act === 'join' && dst !== undefined) {
      const recruit = piece(dst);
      tone(870, 0.24);
      info = '合入成功　' + CARDS[id].name + ' · ' + recruit.lvl + ' 级 · ' + rx(recruit);
    }
    return;
  } else if (act === 'sell') sell(j, selection);
  else if (act === 'merge' && p) {
    const other = first(p.id, selection);
    if (other !== undefined) {
      const [src, dst] = mergePair(other);
      const receiver = piece(dst);
      merge(j, src, dst);
      clear();
      info = receiver.id && CARDS[receiver.id].name + ' · 合成至 ' + receiver.lvl + ' 级 · ' + rx(receiver);
      return;
    }
  } else if (act === 'reroll') reroll(j);
  clear();
}
root.addEventListener('change', (e) => {
  const el = e.target as HTMLSelectElement;
  if (el.id === 'drill') drill = Number(el.value);
  if (el.id === 'rule') j.rule = Number(el.value);
  render();
});
root.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
  if (!b || b.disabled) return;
  const [act, arg] = b.dataset.act!.split(':'),
    n = Number(arg);
  if ((act === 'auto' || act === 'watch') && auto) {
    auto = watch = false;
    stopped = busy;
    b.textContent = '已停止';
    b.classList.remove('active');
    if (!busy) render();
    return;
  }
  if (busy) return;
  tone(500, 0.08, 0.025);
  if (act === 'sound') {
    muted = !muted;
    tone(620);
  } else if (act === 'speed') speed = speed === 1 ? 2 : 1;
  else if (act === 'home') {
    auto = watch = false;
    clear();
    screen = 'home';
    game = undefined;
    practice = false;
  } else if (screen === 'home') {
    if (act === 'team') j.faction = n;
    else if (act === 'hero') j.hero = n;
    else if (act === 'begin' && saved) {
      if (confirm('开启新远征将替换上次远征进度，继续吗？')) start(act);
    } else start(act);
  } else if (act === 'undo' && past.length) {
    auto = watch = false;
    rewound = true;
    storeRun();
    game = past.pop()!;
    summary.pop();
    clear();
    screen = 'battle';
  } else if (screen === 'camp') {
    if (act === 'fight') enter();
    else {
      inventory(act, n);
      storeRun();
    }
  } else if (screen === 'battle' && game) {
    const opts = actions(game);
    if (act === 'skill') {
      clear();
      skill = n;
      const matches = opts.filter((a) => a.skill === n);
      if (matches.length === 1) target = matches[0].target;
    } else if (act === 'unit') {
      if (opts.some((a) => a.skill === skill && a.target === n)) {
        target = n;
        info = '';
      } else {
        const u = game.s.units[n];
        info = explain(u.id, u.lvl);
      }
    } else if (act === 'wait') clear();
    else if (act === 'step') {
      auto = watch;
      void next();
      return;
    } else if (act === 'watch') {
      watch = !watch;
      info = watch ? '已开启遇险停。选好本轮行动后点交锋，接下来遇险会暂停。' : '已恢复逐轮指挥。';
    } else if (act === 'auto') {
      auto = true;
      watch = false;
      clear();
      render();
      void next();
      return;
    }
  } else if (screen === 'result') {
    clear();
    if (act === 'replay' && practice && highlight) {
      game = past[highlight.index];
      past.length = summary.length = highlight.index;
      highlight = undefined;
      screen = 'battle';
    }
    if (act === 'again') screen = 'camp';
    if (act === 'continue') {
      if (practice) screen = 'home';
      else {
        settle(j, game!.s.result === 'win');
        storeRun();
        screen = j.status === 'prep' ? 'camp' : 'end';
      }
    }
  }
  render();
});
render();
