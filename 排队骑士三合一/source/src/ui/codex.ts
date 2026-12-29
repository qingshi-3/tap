import { alliances, mixes, mixLabel } from '../expedition/mix';
import { openers, v4Openers } from '../expedition/openers';
import { expeditionText, thirdStar, pathPlan, pathExample, type Ruleset } from '../expedition/directions';
import { CARDS as V2_CARDS, RUN_POOL, V4_POOL, FACTION_NAME } from '../core/v2/cards';
import { RELIC_LIST, V4_RELIC_LIST } from '../core/v2/relics';
import { TRINKET_LIST } from '../expedition/trinkets';
import { v2Def } from '../core/v2bridge';
import { paths, v4Paths, type Path } from '../expedition/paths';
import './expeditionPaths.css';
import { links, v4Links } from '../expedition/links';
import { relic } from './expeditionRelic';
// 图鉴：左侧图标砖、右侧详情（大图标 + 一句话 + 实机演示）。单位页沿用卡面网格。
import '../qb/css/codex.css';
import { ARCHETYPES, ARCHETYPE_IDS } from '../core/archetypes';
import { archetypeGuide, ARCHETYPE_COLORS, cardIdentity, HUNT_MARK_TEXT, identityColor } from '../qb/archetypes';
import { ATOM_INFO, ATOMS, ACTIVE_EQUIPS, EVENT_INFO, FOODS, foodText, KW_INFO, Q_INFO, ACTIVE_RELICS, SHOP_POOL, card, type CardDef, type EventId, type Kw } from '../core/data';
import type { DemoSpec } from '../core/demo';
import { equipDemo, KW_DEMOS, unitDemo } from '../core/kwDemos';
import { sfx } from '../qb/audio';
import { draftCard, tierArt, tierBadge } from '../qb/card';
import { h } from '../qb/dom';
import { icon } from '../qb/icons';
import { kwRich, kwTag, trigCap, TRIG, type TrigId } from '../qb/kwtext';
import { itemIcon } from '../qb/pixelItems';
import { equipIcon, unitTip } from '../qb/tip';
import { battleDemo } from './battleDemo';
import { nativeTimings } from '../core/run';
import { supportBadges, supportCounterNote } from '../qb/support';
import { closeKeywordHelp, enableKeywordHelp } from '../qb/keywordHelp';

type Tab = 'units' | 'foods' | 'equip' | 'relic' | 'kw';
const state = { f: new Set<string>(), sel: null as string | null, tab: 'units' as Tab, pick: {} as Record<string, string> };
const ic = (n: string) => icon(n as Parameters<typeof icon>[0]);
export const relicIcon = (id: string, cls = '') => itemIcon(`rl_${id.slice(2)}`, 'spell', cls);
export const eventIcon = (id: string, cls = '') => itemIcon(`ev_${id}`, 'spell', cls);

/** cap：局内打开时传当前商店最高阶，高于它的单位标所需酒馆阶数 */
export function codexScreen(onBack: () => void, cap?: number): HTMLElement {
  const body = h('div', { class: 'cx-body' });
  const tabs: [Tab, string][] = [['units', '单位'], ['foods', '补给'], ['equip', '装备'], ['relic', '遗物'], ['kw', '规则']];
  const tabBtns = tabs.map(([k, name]) => h('button', { class: 'cx-tab', onclick: () => { sfx.click(); go(k); } }, name));
  // 顶栏右侧的页面工具（单位页：星级 + 筛选），切页时清空
  const tools = h('div', { class: 'cx-tools' });
  const back = h('button', { class: 'btn ghost cx-back' }, icon('x'), h('span', null, '返回'));
  back.addEventListener('click', () => { closeKeywordHelp(); sfx.click(); onBack(); });
  const go = (k: Tab) => {
    closeKeywordHelp();
    state.tab = k;
    tabBtns.forEach((b, i) => b.classList.toggle('on', tabs[i][0] === k));
    tools.replaceChildren();
    body.replaceChildren(k === 'units' ? unitBrowser(tools, cap) : k === 'foods' ? foodsPage() : k === 'equip' ? equipPage() : k === 'relic' ? relicPage() : kwPage());
    body.scrollTop = 0;
  };
  go(state.tab);
  return h('div', { class: 'screen codex' }, h('div', { class: 'cx-head' }, back, h('div', { class: 'cx-tabs' }, tabBtns), tools), body);
}

// ── 通用：砖块导航 + 详情 ──
interface Item {
  key: string;
  /** 砖块：图标 + 名字（或整块词条胶囊） */
  tile: () => Node;
  name?: string;
  /** 砖块描边颜色（品质 / 阶层 / 标签色） */
  color?: string;
  /** 详情：大图标、名字、角标、一句话、演示、附加内容 */
  big?: () => Node;
  title: () => Node;
  meta?: () => Node | null;
  line: () => (string | Node)[];
  demo?: DemoSpec | null;
  extra?: () => Node | null;
}

function split(page: string, sections: { title: string; items: Item[]; cols?: number }[], note?: string): HTMLElement {
  const nav = h('div', { class: 'kd-nav cx-nav' });
  const detail = h('div', { class: 'kd-detail cx-dt' });
  const tiles: HTMLElement[] = [];
  const show = (it: Item) => {
    closeKeywordHelp();
    state.pick[page] = it.key;
    tiles.forEach((t) => t.classList.toggle('on', t.dataset.key === it.key));
    detail.replaceChildren(
      h('div', { class: 'cx-dt-head' },
        ...(it.big ? [h('div', { class: 'cx-dt-big', style: it.color ? `--qc:${it.color}` : '' }, it.big())] : []),
        h('div', { class: 'cx-dt-title' }, h('div', { class: 'cx-dt-name' }, it.title()), ...(it.meta?.() ? [it.meta()!] : []))),
      h('p', { class: 'cx-dt-line' }, ...it.line()),
      ...(it.demo ? [battleDemo(it.demo, it.name ?? it.key)] : []),
      ...(it.extra?.() ? [it.extra()!] : []),
    );
    detail.scrollTop = 0;
    enableKeywordHelp(detail);
  };
  const all = sections.flatMap((s) => s.items);
  nav.replaceChildren(
    ...(note ? [h('p', { class: 'cx-nav-note' }, ...kwRich(note))] : []),
    ...sections.filter((s) => s.items.length).map((s) => h('section', { class: 'kd-sec' },
      s.title ? h('h3', { class: 'kd-sec-h' }, s.title) : null,
      h('div', { class: 'cx-tiles', style: s.cols ? `grid-template-columns:repeat(${s.cols},1fr)` : '' }, s.items.map((it) => {
        const t = h('button', { class: `cx-tile${it.demo ? ' has-demo' : ''}`, 'data-key': it.key, style: it.color ? `--qc:${it.color}` : '', onclick: () => { sfx.click(); show(it); } },
          it.tile(), it.demo ? h('i', { class: 'cx-tile-play', 'aria-label': '有演示' }) : null);
        tiles.push(t);
        return t;
      })))));
  show(all.find((x) => x.key === state.pick[page]) ?? all[0]);
  return h('div', { class: 'kd cx-split' }, nav, detail);
}
const tile = (art: Node, name: string) => h('span', { class: 'cx-tile-in' }, h('span', { class: 'cx-tile-art' }, art), h('span', { class: 'cx-tile-name' }, name));
const meta = (...xs: (Node | string | null)[]) => h('div', { class: 'cx-dt-meta' }, ...xs);
const pill = (text: string, color: string) => h('span', { class: 'cx-pill', style: `--qc:${color}` }, text);
const TIER_C = ['', '#bf9a70', '#46d890', '#4a9cff', '#b46cff', '#ffac2e', '#ff4a4a'];

// ── 单位：词条 / 时机 / 阶层多选筛选（同组任一、跨组同时满足）──
/** Filters follow ability definitions, including passive observers without a colon. */
export const trigsOf = (id: string): Set<TrigId> => {
  const d = card(id);
  const mapping = { play: 'play', start: 'start', hurt: 'hurt', faint: 'faint', ally_faint: 'faint', summon: 'summon', before_attack: 'before', after_attack: 'beat', kill: 'kill', end: 'shop', buy: 'buy', sell: 'sell', food: 'food', ally_food: 'food', spell: 'spell', round_start: 'round_start', battle_count: 'cond', enter:'enter', clashEnd:'clashEnd', bloodPay:'bloodPay' } as const;
  const out = new Set<TrigId>(nativeTimings(d).map(t => mapping[t]));
  if (d.key) out.add(({ play: 'play', start: 'start', hurt: 'hurt', faint: 'faint', end: 'shop' } as const)[d.key]);
  if (d.ab === 'cat') out.add('food');
  return out;
};
function unitBrowser(tools: HTMLElement, cap?: number): HTMLElement {
  const s = state;
  const root = h('div', { class: 'ub' });
  // 筛选收进弹层：顶栏只留「筛选」按钮（带已选数），点开盖在卡牌网格上
  const head = h('div', { class: 'ub-filters' });
  const pop = h('div', { class: 'ub-pop', hidden: true }, head);
  const setOpen = (open: boolean) => { pop.hidden = !open; fbtn.classList.toggle('open', open); };
  const fbtn = h('button', { class: 'cx-filter-btn', onclick: () => { sfx.click(); setOpen(!!pop.hidden); } });
  pop.addEventListener('click', (e) => { if (e.target === pop) setOpen(false); });
  const grid = h('div', { class: 'ub-grid' });
  const detail = h('div', { class: 'ub-detail cx-detail' });
  const groups: { key: string; test: (d: CardDef) => boolean; node: () => Node; color: string }[][] = [
    [...ARCHETYPE_IDS.map((t) => ({ key: `l:${t}`, test: (d: CardDef) => d.archetype === t || d.bridge === t, color: ARCHETYPE_COLORS[t], node: () => h('span', { class: 'ub-fw' }, ARCHETYPES[t].name) })), { key:'l:common',test:(d:CardDef)=>!d.archetype && !d.legacy,color:'#cfd6e6',node:()=>h('span',{class:'ub-fw'},'通用') },
      ...(Object.keys(KW_INFO) as Kw[]).map((k) => ({ key: `k:${k}`, test: (d: CardDef) => d.kws.includes(k), color: KW_INFO[k].color, node: () => h('span', { class: 'ub-fw' }, KW_INFO[k].name) }))],
    (Object.keys(TRIG) as TrigId[]).filter((id) => id !== 'cond').map((id) => ({ key: `t:${id}`, test: (d: CardDef) => trigsOf(d.id).has(id), color: TRIG[id].color, node: () => h('span', { class: 'ub-fw' }, TRIG[id].name) })),
    [1, 2, 3, 4, 5, 6].map((t) => ({ key: `r:${t}`, test: (d: CardDef) => d.tier === t, color: TIER_C[t], node: () => tierBadge(t as 1) })),
  ];
  // 引擎和词条在同一行，但仍是两组
  const facet = (key: string) => key[0];
  const pass = (d: CardDef) => ['l', 'k', 't', 'r'].every((f) => {
    const on = groups.flat().filter((g) => facet(g.key) === f && s.f.has(g.key));
    return !on.length || on.some((g) => g.test(d));
  });
  const show = (id: string) => {
    closeKeywordHelp();
    s.sel = id;
    grid.querySelectorAll<HTMLElement>('.ub-cell').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
    const d = card(id);
    const description = unitTip(id, 1, null, false);
    const demoBox = h('div', {class:'unit-demo'});
    const paintDemo = (level: 1 | 2) => {
      const spec = unitDemo(id,level);
      demoBox.hidden = !spec;
      demoBox.replaceChildren(...(spec ? [h('span',{class:'unit-demo-label'},level === 2 ? '金色演示' : '普通演示'),battleDemo(spec,d.name)] : []));
    };
    paintDemo(1);
    description.addEventListener('tipvariantchange', event => paintDemo((event as CustomEvent<{level:1|2}>).detail.level));
    const compare = description.querySelector('.tip-upgrade');
    compare?.remove();
    description.querySelector(':scope > .tip-head')?.remove();
    detail.replaceChildren(
      h('div', { class: 'cx-d-head' },
        tierArt('cx-d-art', id, d.tier),
        h('div', { class: 'ub-d-title' },
          h('b', { class: 'cx-d-name' }, d.name),
          h('div', { class: 'ub-d-meta' }, h('span', { class:'ub-d-fac', style:`--fc:${identityColor(d)}` }, cardIdentity(id)), tierBadge(d.tier), compare,
            cap && d.tier > cap ? h('span', { class: 'ub-d-lock' }, `酒馆升到 ${d.tier} 阶后解锁`) : null))),
      demoBox,
      h('section', { class: 'cx-lv' }, description),
    );
    detail.scrollTop = 0;
  };
  const render = () => {
    const chip = (g: (typeof groups)[0][0]) => h('button', {
      class: `ub-chip${s.f.has(g.key) ? ' on' : ''}${cap && g.key[0] === 'r' && +g.key.slice(2) > cap ? ' shut' : ''}`, style: `--fc:${g.color}`,
      onclick: () => { sfx.click(); s.f.has(g.key) ? s.f.delete(g.key) : s.f.add(g.key); render(); },
    }, g.node());
    const defs = SHOP_POOL.filter(pass).sort((a, b) => a.tier - b.tier);
    const clear = h('button', { class: 'ub-clear', disabled: !s.f.size, onclick: () => { sfx.click(); s.f.clear(); render(); } }, icon('x'), '清除');
    const grp = (label: string, ...xs: Node[]) => h('div', { class: 'ub-grp' }, h('span', { class: 'ub-lab' }, label), h('div', { class: 'ub-set' }, ...xs));
    head.replaceChildren(
      grp('流派', ...groups[0].filter((g) => g.key[0] === 'l').map(chip)),
      grp('词条', ...groups[0].filter((g) => g.key[0] === 'k').map(chip)),
      grp('时机', ...groups[1].map(chip)),
      grp('阶层', h('div', { class: 'ub-tiers' }, ...groups[2].map(chip))),
      h('div', { class: 'ub-pop-foot' }, clear, h('button', { class: 'ub-done', onclick: () => { sfx.click(); setOpen(false); } }, `查看 ${defs.length} 个`)),
    );
    fbtn.replaceChildren(icon('filter'), h('span', null, '筛选'), ...(s.f.size ? [h('b', { class: 'cx-fn' }, String(s.f.size))] : []));
    fbtn.classList.toggle('active', s.f.size > 0);
    tools.replaceChildren(fbtn);
    if (!s.sel || !defs.some((d) => d.id === s.sel)) s.sel = defs[0]?.id ?? null;
    grid.replaceChildren(...defs.map((d) => {
      const shut = !!cap && d.tier > cap;
      return h('button', { class: `ub-cell${shut ? ' locked' : ''}`, 'data-id': d.id, 'aria-label': d.name, onclick: () => { sfx.click(); show(d.id); } },
        draftCard(d.id, { level: 1 }), shut ? h('span', { class: 'ub-lock' }, `酒馆 ${d.tier} 阶`) : null);
    }));
    if (!defs.length) grid.append(h('p', { class: 'ub-empty' }, '没有同时满足的单位'));
    if (s.sel) show(s.sel); else detail.replaceChildren();
  };
  render();
  root.replaceChildren(h('div', { class: 'ub-split' }, h('div', { class: 'ub-left' }, grid, pop), detail));
  return root;
}

// ── 补给 ──
function foodsPage(): HTMLElement {
  const price = (p: number) => h('span', { class: 'cx-price' }, itemIcon('coin', 'coin', 'sm'), p ? String(p) : '免费');
  const items = (t: number): Item[] => FOODS.filter((f) => f.tier === t && !f.legacy && f.spell !== 'echo').map((f) => ({
    key: f.id, name: f.name, color: TIER_C[f.tier],
    tile: () => tile(itemIcon(f.id, 'pack'), f.name),
    big: () => itemIcon(f.id, 'pack'),
    title: () => h('span', null, f.name),
    meta: () => meta(tierBadge(f.tier), price(f.price ?? 3), supportBadges(f)),
    line: () => kwRich(foodText(f.id)),
    demo: null,
  }));
  return split('foods', [1, 2, 3, 4, 5, 6].map((t) => ({ title: `${t} 阶`, items: items(t) })));
}

// ── 装备 ──
function equipPage(): HTMLElement {
  const items = (q: number): Item[] => ACTIVE_EQUIPS.filter((e) => e.q === q).map((e) => ({
    key: e.id, name: e.name, color: Q_INFO[q].color,
    tile: () => tile(equipIcon(e.id), e.name),
    big: () => equipIcon(e.id),
    title: () => h('span', { style: `color:${Q_INFO[q].color}` }, e.name),
    meta: () => meta(pill(Q_INFO[q].name, Q_INFO[q].color), e.curse ? pill('诅咒', '#ff5a6a') : null, supportBadges(e)),
    line: () => kwRich(e.text),
    demo: equipDemo(e.id),
  }));
  return split('equip', [0, 1, 2, 3].map((q) => ({ title: Q_INFO[q].name, items: items(q) })), '从精英宝箱、商人和锻造取得；换装后原装备退回背包。');
}

// ── 遗物 ──
function relicPage(): HTMLElement {
  const items: Item[] = ACTIVE_RELICS.map((x) => ({
    key: x.id, name: x.name, color: '#ffd36b',
    tile: () => tile(relicIcon(x.id), x.name),
    big: () => relicIcon(x.id),
    title: () => h('span', null, x.name),
    meta: () => meta(supportBadges(x)),
    line: () => [...kwRich(x.text), ...(supportCounterNote(x) ? [h('p',null,supportCounterNote(x))] : [])],
    demo: KW_DEMOS[x.id] ?? null,
  }));
  return split('relic', [{ title: '', items }], '首战、Boss 与契约等奖励提供选择；整局生效。');
}

// ── 规则 ──
const RULES: [string, string, string][] = [
  ['交锋', 'sword', '双方队首同时互打一次，后排只靠技能出手'],
  ['猎标', 'target', HUNT_MARK_TEXT],
  ['首击追伤', 'sword', '下场战斗首次普通攻击后，对同一个敌人追加伤害。多次获得的数值相加，只结算一次。'],
  ['金币', 'diamond', '每回合基础金币从 3 递增至 10；招募通常 3 金、刷新 1 金，补给按卡面标价。'],
  ['三连', 'star', '同名 3 份合成金色：基础攻击和生命翻倍，技能数值见金色卡面，再从已开放卡池获得发现奖励。'],
  ['接替', 'replay', '队伍满了也能换人：把商店单位拖到一个不同名的队员身上，旧队员按出售结算（退金可抵扣招募价），新单位进同一格，继承旧队员的永久攻血加成和装备。金色带来的基础翻倍不继承。'],
  ['流派', 'bolt', '补给每局开放，另随机开放五个流派。双流派单位按主流派出现；补给、装备和遗物任一标签开放即可出现。'],
  ['补给传承', 'replay', '带补给传承的单位记录最早吃下的 5 份可传承永久补给。出售时，最近的身后友军获得这些补给的基础攻击和生命；身后无人则传给最近的身前友军。喂食按最初吃到补给的人数计次，分享、转交和重复效果跳过。合并时优先保留接收方记录。'],
  ['阶级', 'arrowUp', '酒馆花金币升级后开放更高阶候选。部分单位到第三幕开放；补给、装备和遗物根据本局开放流派投放。'],
  ['路线', 'flag', '3 幕，每幕 6 层 + Boss；每个节点一回合：先逛酒馆，再走节点'],
  ['胜负', 'heart', '打赢第 3 幕 Boss 通关；输了扣心（普通 1，精英 / Boss 2），平局不扣；Boss 不赢过不去'],
  ['节点', 'skull', '战斗赢了下回合 +2 金；精英赢了开装备箱；篝火三选一；商人卖装备 / 遗物碎片 / 高阶法术；宝藏下回合 +4 金'],
  ['难度', 'flag', '普通 5 颗心；困难 3 颗心；噩梦 2 颗心。'],
];
const EV_EFFECT: Record<EventId, string> = {
  camp: '一个单位 +3/+3，或拿一件精良装备',
  smith: '献上一个单位，让另一个直接变金色',
  morph: '一个单位变成同阶、同标签的另一张卡，份数和加成保留',
  merc: '免费带一个高一阶的佣兵打 3 场',
  chaos: '接下来 3 场敌人更强，熬过去换一件遗物',
  fire: '一个单位 +2 份，或永久 +4/+4，或回 1 心',
  quest: '三选一接委托：受伤 30 次 / 召唤 15 次 / 出售 8 次，完成领赏',
  treasure: '下回合 +4 金',
};

function kwPage(): HTMLElement {
  const rules: Item[] = RULES.map(([k, i, t]) => ({
    key: k, tile: () => tile(ic(i), k), big: () => ic(i), title: () => h('span', null, k), line: () => kwRich(t), demo: KW_DEMOS[k] ?? null,
  }));
  const kws: Item[] = (Object.keys(KW_INFO) as Kw[]).map((k) => ({
    key: KW_INFO[k].name, color: KW_INFO[k].color,
    tile: () => kwTag(KW_INFO[k].name, '', '', true), title: () => kwTag(KW_INFO[k].name, '', '', true),
    line: () => kwRich(KW_INFO[k].desc), demo: KW_DEMOS[KW_INFO[k].name] ?? null,
  }));
  const trigs: Item[] = (Object.keys(TRIG) as TrigId[]).map((id) => ({
    key: TRIG[id].name, color: TRIG[id].color,
    tile: () => trigCap(id, TRIG[id].name, true), title: () => trigCap(id, TRIG[id].sample),
    line: () => kwRich(TRIG[id].gloss), demo: KW_DEMOS[TRIG[id].name] ?? null,
  }));
  const atoms: Item[] = ATOMS.map((a) => ({
    key: ATOM_INFO[a].name, color: '#c27bff',
    tile: () => tile(itemIcon(ATOM_INFO[a].icon, 'spell'), ATOM_INFO[a].name), big: () => itemIcon(ATOM_INFO[a].icon, 'spell'),
    title: () => h('span', null, ATOM_INFO[a].name), meta: () => meta(pill('装备 · 精英词缀', '#c27bff')),
    line: () => kwRich(ATOM_INFO[a].desc), demo: KW_DEMOS[ATOM_INFO[a].name] ?? null,
  }));
  const events: Item[] = (Object.keys(EVENT_INFO) as EventId[]).map((k) => ({
    key: `ev_${k}`, color: '#8cd4ff',
    tile: () => tile(eventIcon(k), EVENT_INFO[k].name), big: () => eventIcon(k),
    title: () => h('span', null, EVENT_INFO[k].name), meta: () => meta(pill('偶尔替代岔路', '#8cd4ff')),
    line: () => kwRich(EV_EFFECT[k]),
  }));
  const engines: Item[] = ARCHETYPE_IDS.map((t) => ({
    key:`ar_${t}`, color:ARCHETYPE_COLORS[t],
    tile:()=>h('span',{class:'cx-tile-word',style:`color:${ARCHETYPE_COLORS[t]}`},ARCHETYPES[t].name),
    title:()=>h('span',{style:`color:${ARCHETYPE_COLORS[t]}`},ARCHETYPES[t].name),
    line:()=>kwRich(ARCHETYPES[t].action),
    extra:()=>h('div',null,archetypeGuide(t, false),h('div',{class:'kd-units cx-eng-units'},...SHOP_POOL.filter(d=>d.archetype===t).sort((a,b)=>a.tier-b.tier).map(d=>h('div',{class:`kd-unit tier-${d.tier}`,style:`--fc:${ARCHETYPE_COLORS[t]}`},tierArt('kd-unit-art',d.id,d.tier,'span'),h('span',{class:'kd-unit-name'},d.name))))),
  }));
  return split('kw', [
    { title: '基础', items: rules }, { title: '词条', items: kws, cols: 3 }, { title: '时机', items: trigs, cols: 3 },
    { title: '装备词条', items: atoms }, { title: '事件', items: events }, { title: '十一流派', items: engines },
  ]);
}

const expeditionGuide = [
  ['出征', '每幕走七站，击败三幕首领即可通关。普通战与精英战落败扣一心，首领战落败扣两心。还有心就能重新整备，再战首领。', 'n_boss'],
  ['整备', '在酒馆招募队员，拖动调整前后顺序。两队从队首开始交锋。巨型占两格，最多上阵一名。队首倒下后，后排会自动补位。', 'tavern'],
  ['升星', '新远征的两名初始队员各带 1 点经验，首战后获得 1 点通用经验。升二星需 2 点经验，再升三星需 3 点。同名一星队员可以合入，每张加 1 点。每次整备，每人还可以用 1 点通用经验。', 'eq_tome'],
  ['引荐', '每幕首次在整备中升星，选一名伙伴留在货架上。刷新会保留该位置，直到买下或换幕。第三幕引荐的伙伴买下时直接二星。', 'ev_quest'],
  ['接力', '开战效果结清后，从前往后找到首个身后紧邻非障碍队友的二星或三星单位。领队第一次消耗格挡或阵亡，搭档立即追击最前方敌人。每战一次，搭档若离场、沉默或冰冻，机会就会失去。', 'rl_relay'],
  ['号令', '每轮交锋前可以下令一次，或等一轮再看敌招。普通战有 1 次号令，精英战 2 次，首领战 3 次。开局还带两次支援，战前使用，前三名各得 3、2、1 点护盾。开启「关键轮」，平稳时自动交锋，敌招或危急时停下来。', 'order'],
] as const;

export function expeditionCodex(onBack: () => void, guide = false, owned?: string[], edition: Ruleset = 36) {
  const isV4 = edition === 36;
  const body = h('div', { class: 'cx-body' });
  const back = h('button', { class: 'btn ghost cx-back', onclick: () => { closeKeywordHelp(); sfx.click(); onBack(); } }, icon('x'), h('span', null, '返回'));
  const pages = isV4 ? ['单位', '饰品', '流派', '遗物', '玩法指南'] : ['单位', '搭配', '流派', '遗物', '玩法指南'];
  const tabs = pages.map((name, i) => h('button', { class: 'cx-tab', onclick: () => { sfx.click(); go(i); } }, name));
  const names = (ids: string[]) => ids.map(id => V2_CARDS[id].name).join('、');
  const art = (id: string) => tierArt('cx-unit-art', v2Def(id), Math.max(1, V2_CARDS[id].tier), 'span');
  const line = (label: string, text: string) => h('p', { class: 'cx-dt-line' }, h('b', {style:'color:var(--gold)'}, label + '　'), text);
  const facMap = isV4
    ? { shield: '圣盾', blade: '影刃', abyss: '深渊', frost: '霜境', magma: '熔岩', desert: '荒漠', neutral: '中立' }
    : { shield: '圣盾', blade: '影刃', abyss: '深渊', frost: '霜境', neutral: '中立' };
  const activePool = isV4 ? V4_POOL : RUN_POOL;
  const units = () => split('exp-units', Object.entries(facMap).map(([fac, title]) => ({
    title: isV4 ? `${title}（12 张）` : title, cols: 4,
    items: activePool.filter(d => d.faction === fac).map((d): Item => ({
      key: d.id, color: TIER_C[d.tier], tile: () => tile(art(d.id), d.name), big: () => art(d.id),
      title: () => h('span', null, d.name),
      meta: () => meta(
        pill(`${title} · ${d.tier}阶`, TIER_C[d.tier]),
        pill(`${d.atk} 攻 / ${d.hp} 血`, '#f7d886'),
        d.size === 2 ? pill('双格巨型', '#93cbff') : null,
        d.obstacle ? pill('障碍物', '#b8c4d9') : null,
        d.shopWeight && d.shopWeight < 1 ? pill(`稀有 ${d.shopWeight}×`, '#e09aff') : null,
      ),
      line: () => [expeditionText(d.id, edition, 1)],
      extra: () => h('div', { style: 'display:grid;gap:14px' },
        d.lvlText ? line('二星', d.lvlText(2)) : null,
        d.lvlText ? line('三星', d.lvlText(3)) : d.lv3 && d.lv3 !== '—' ? line('三星', thirdStar(d.id, edition)!) : null,
        ...(isV4 ? v4Links : links).filter(l => [...l.sources, ...l.payoffs].includes(d.id)).map(l => line(l.name, l.why))),
    })),
  })), isV4 ? '总目录 84 张对称架构：每局从六大流派随机开放 4 派（48 张）+ 精锐中立 12 张 = 恒定 60 张。' : undefined);
  const trinketsPage = () => split('exp-trinkets', [
    {
      title: '第二幕 · 小饰品（14 件 · 四选一）', cols: 4,
      items: TRINKET_LIST.filter(t => t.tier === 'lesser').map((t): Item => ({
        key: t.id, color: '#8bdeff',
        tile: () => tile(t.gifts?.length === 1 ? art(t.gifts[0]) : itemIcon(t.art, 'spell'), t.name),
        big: () => t.gifts?.length === 1 ? art(t.gifts[0]) : itemIcon(t.art, 'spell'),
        title: () => h('span', null, t.name),
        meta: () => meta(pill(`${t.price} 金`, '#ffd36b'), pill(FACTION_NAME[t.faction], '#8bdeff')),
        line: () => [t.text],
        extra: () => line('战术定位', t.hint),
      })),
    },
    {
      title: '第三幕 · 大饰品（12 件 · 明示终幕首领后四选一）', cols: 4,
      items: TRINKET_LIST.filter(t => t.tier === 'greater').map((t): Item => ({
        key: t.id, color: '#ffac2e',
        tile: () => tile(t.gifts?.length === 1 ? art(t.gifts[0]) : itemIcon(t.art, 'spell'), t.name),
        big: () => t.gifts?.length === 1 ? art(t.gifts[0]) : itemIcon(t.art, 'spell'),
        title: () => h('span', null, t.name),
        meta: () => meta(pill(`${t.price} 金`, '#ffd36b'), pill(FACTION_NAME[t.faction], '#ffac2e')),
        line: () => [t.text],
        extra: () => line('战术定位', t.hint),
      })),
    },
  ], '击败第一幕、第二幕首领额外发放 +3 金首领赏金（实得 8 金），本局休战流派的饰品自动剔除。');
  const pairs = () => isV4 ? trinketsPage() : split('exp-links', [...(edition>=31?[{ title:'跨派混搭',cols:4,items:(edition>=33?alliances:mixes).map((m):Item=>({
    key:m.name,tile:()=>tile(art(m.hire),m.name),big:()=>art(m.hire),title:()=>h('span',null,m.name),
    meta:()=>meta(mixLabel(m)),line:()=>[m.play+' 逆向罗盘会反转偶数位的前后邻。'],extra:()=>line('从前到后',m.order.map(id=>V2_CARDS[id].name).join(' → ')),
  }))}]:[]),{ title: '站位与触发', cols: 4, items: links.filter(l => !V2_CARDS[l.sources[0]]?.v4).map((l): Item => ({
    key: l.name, tile: () => tile(art(l.sources[0]), l.name), big: () => art(l.payoffs[0]),
    title: () => h('span', null, l.name), line: () => [l.why],
    extra: () => h('div', { style: 'display:grid;gap:16px' }, line('选一名', names(l.sources)), line('搭配', names(l.payoffs))),
  })) }]);
  function formation(path: Path) {
    const row = h('div', {class: 'cx-formation'});
    let slot = 1;
    const ex = isV4 ? path.example : pathExample(path, edition);
    for (const id of ex) {
      const d = V2_CARDS[id], size = d.size ?? 1;
      const unit = h('button', {
        class: 'cx-path-unit' + (owned?.includes(id) ? ' owned' : ''),
        style: `grid-column:span ${size}`,
        onclick: () => { sfx.click(); state.pick['exp-units'] = id; go(0); },
      }, h('i', null, size === 1 ? `${slot}号` : `${slot}–${slot+1}号`),
        art(id), h('b', null, d.name), h('small', null, owned?.includes(id) ? '已招募' : `酒馆 ${d.tier} 阶`));
      row.prepend(unit);
      slot += size;
    }
    if (slot <= 5) row.prepend(h('div', {class: 'cx-path-space',style: `grid-column:span ${6-slot}`}, '留空'));
    return h('div',{class:'cx-path-extra'},h('div',{class:'cx-path-label'},'阵型示例',h('span',null,'队首在右 · 点单位查看技能')),row);
  }
  const facColors: Record<Path['faction'], string> = {
    shield: '#ffdb83',
    blade: '#cf9aff',
    abyss: '#ff839e',
    frost: '#8bdeff',
    magma: '#ff9a3d',
    desert: '#e9bd72',
  };
  const routes = () => {
    const basePaths = isV4 ? v4Paths : paths.map(p=>edition>=32&&p.id==='ambush'?{...p,name:'狐火穿甲',core:['stepper','fox'],example:pathExample(p,edition)}:p);
    if (owned && (!state.pick['exp-paths'] || edition>=29)) {
      const weight = (path: Path) => {
        const start = edition >= 29 && openers.find(o=>o.path===path.id && owned.includes(o.lead) && owned.includes(o.partner));
        return path.example.filter(id=>owned.includes(id)).length + path.core.filter(id=>owned.includes(id)).length + (start ? 5 : 0);
      };
      state.pick['exp-paths'] = [...basePaths].sort((a,b)=>weight(b)-weight(a))[0].id;
    }
    return split('exp-paths', [{ title: isV4 ? '六大流派 · 十二种核心打法' : '四个流派 · 八种打法', cols: 2, items: basePaths.map((p): Item => ({
      key: p.id, color: facColors[p.faction],
      tile: () => h('span',{class:'cx-path-tile'},art(!isV4 && edition>=32 && p.id==='ambush'?'fox':!isV4 && p.id === 'overflow' ? 'drake' : p.core[0]),h('span',null,h('small',null,FACTION_NAME[p.faction]),h('b',null,p.name))),
      big: () => art(!isV4 && edition>=32 && p.id==='ambush'?'fox':!isV4 && p.id === 'overflow' ? 'drake' : p.core[0]), title: () => h('span',null,p.name),
      meta: () => {
        const o = edition>=29 && (isV4 ? v4Openers : openers).find(o=>o.path===p.id);
        return meta(pill(FACTION_NAME[p.faction], facColors[p.faction]), o ? '起步 · '+names([o.lead,o.partner]) : names(p.core));
      },
      line: () => [isV4 ? p.plan : pathPlan(p,edition)], extra: () => formation(p),
    })) }]);
  };
  const relics = () => split('exp-relics', [{ title: isV4 ? '远征遗物（28 件 · 自动剔除休战流派）' : '远征遗物', cols: 4, items: (isV4 ? V4_RELIC_LIST : RELIC_LIST).map(({id}): Item => {
    const { name, text, art } = relic(id, edition);
    const sprite = () => itemIcon(art, 'spell');
    return { key: id, tile: () => tile(sprite(), name), big: sprite, title: () => h('span', null, name), line: () => [text] };
  }) }]);
  const v4GuideItems = [
    ['六派选四', '总目录 84 张单位（圣盾、影刃、深渊、霜境、熔岩、荒漠各 12 张 + 精锐中立 12 张）。每局随机开放 4 个流派 + 12 中立 = 恒定 60 张，酒馆、饰品、遗物与事件均自动过滤休战两派。', 'tavern'],
    ['四大战区', '开局即从【铁壁关、风车镇、月港、雪原】抽选一处战区，第一幕首战起全程生效，点击地图左上角即可随时查看本局开放流派、战区法则与终幕首领预告。', 'eq_tome'],
    ['大小饰品', '击败第一、二幕首领额外获得 +3 金首领赏金（实得 8 金），分别在第二幕入口选购【小饰品（四选一）】、第三幕入口明示终幕首领招式后选购【大饰品（四选一）】。附赠新援若遇满员自动存入暂存队列。', 'f_amulet'],
    ['授勋与传艺', '第二、三幕各一次。在场 2★ 一二阶老兵可：① 花 3 金直升 3★（完整保留后天培养）；② 置换为货架未拥有 3~4 阶单格新核的 2★；③ 2★ 日石圣骑可退役【传艺】，使后邻永久获得首次耗挡传挡印记。', 'rl_medal'],
    ['吞噬与移魂', '中立稀有偶遇卡【噬魂魔仆（3阶 0.5×）】销毁前邻将 100% 完整攻血随机赋给另一名战斗友军；【移魂侍僧（4阶 0.4×）】将前邻老兵的后天常驻加成与传艺 100% 定向转给后邻且保留老兵空壳供授勋接班。两者施放后均自动退役返还 1 金，且支持 9/9 满员货架直放！', 'sp_soul'],
    ['号令与预演', '每轮交锋前可下达一次英雄号令或等一轮。点选技能时，每个合法目标头顶实时预览相对等待一轮的双方总生命（含护盾）得失。面对终局首领【机甲主宰 / 沙豹与碑 / 噬魂双卫】，灵活调位与号令即可破局。', 'order'],
  ] as const;
  const rules = () => split('exp-guide', [{ title: '三幕远征', cols: 3, items: (isV4 ? v4GuideItems : [...expeditionGuide, ...(edition>=35?[['地区与专长','点地图左上角查看本局地区。第二幕起，地区影响随机货架、引荐及整备。战法一级可在新站遇到二星专长队员，二级时队员在场且未沉默可发动额外效果。改练后原专长失效。','eq_tome'],['号令预演','点技能看每个目标相对等待的本轮变化。数字为双方场上总生命含护盾。再点同一技能取消，点目标立即施放。','eq_banner']]:[]), ...(edition>=34?[['战法转型','新站首次整备优先推荐战法搭档，锁店保留原货。第三幕可让低阶老兵升星，或保留等级改练并招募新援。群生出战无召唤者时，一、二阶二星以上队员阵亡，有未沉默队友和空位可召灵狼。','eq_tome']]:[]), ...(edition>=33?[['战法','第二幕开始三选一。实战触发才会在战后升级，最高二级，重试不升级。战法跟随队伍，替换队员仍保留。甲虫反冻成功可历练，一星限一次，二星起共两次。','eq_banner']]:[]), ...(edition>=31?[['历练与转型','二星银卫侍从和另一名出战队员本场都格挡过，战后永久 +1/+1。三星可再练一次，首领重试不累计。留用保留历练，接班失去历练。第二幕起，引荐会寻找能与上阵队员搭配的跨派伙伴。到搭配页查看站位。','rl_rear']]:[]), ...(edition>=30?[['授勋','第二、三幕各一次。上阵的一、二阶二星队员可花 3 金升三星，或永久离队，让货架上未拥有的三、四阶单格新人原价二星接班。授勋不触发引荐。第二幕起，一阶三星开战给后邻队员加 1 攻击、2 生命。','rl_relay']]:[])]).map(([name, text, art]): Item => ({
    key: name, tile: () => tile(itemIcon(art, 'spell'), name), big: () => itemIcon(art, 'spell'),
    title: () => h('span', null, name), line: () => [!isV4 && edition>=32&&name==='引荐'?'每幕整备首次升星，选一名新人上架。首幕一阶、第二幕三阶混搭、第三幕所有引荐新人以二星入队。第二幕起优先找升星者的搭档，条件相同时优先换一个上幕没见过的人。选定后，本幕刷新保留。':!isV4 && edition >= 29 && name==='引荐' ? '每幕第一次在整备中升星，可选一位新伙伴上架，刷新保留到购买或换幕。首幕一阶和第三幕全阶引荐牌，若队伍和手牌里都没有同名牌，按原价以二星入队。第二幕起，队里的起步组合能引来进阶搭档。' : text],
  })) }]);
  function go(i: number) {
    closeKeywordHelp();
    tabs.forEach((tab, j) => tab.classList.toggle('on', i === j));
    body.replaceChildren([units, pairs, routes, relics, rules][i]());
  }
  go(guide ? 4 : owned ? 2 : 0);
  return h('div', {class: 'screen codex'}, h('div', {class: 'cx-head'}, back, h('div', {class: 'cx-tabs'}, tabs)), body);
}
