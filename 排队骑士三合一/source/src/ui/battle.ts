// 战斗播放：只读引擎事件流，不推算规则。队首交锋双方都出攻击动作，不做受击动作 / 受击闪白。
import { identityColor } from '../qb/archetypes';
import { ATOM_INFO, CARDS, EQUIPS, FOODS, RELICS, card } from '../core/data';
import type { BattleOut, Ev, Order, Snap } from '../core/engine';
import { sfx } from '../qb/audio';
import { Board, bodyPos, keywordsOf, UNIT_Y, UnitView } from '../qb/board';
import { h } from '../qb/dom';
import type { FX } from '../qb/fx';
import { icon } from '../qb/icons';
import { itemIcon } from '../qb/pixelItems';
import { hideTip, showTip, unitTip } from '../qb/tip';
import { vfxFor, type Pt, type VfxKind, type VfxSource } from '../qb/vfx';
import './battle-rhythm.css';

const SPEEDS = [1, 2, 3];
let speedIdx = 0;

interface Live { s: Snap; v: UnitView }
type EffectEvent = Extract<Ev, { tgt: number }>;
const sourceCards = new Map(CARDS.map(c => [c.name, c]));
const sourceSupport = new Map([...EQUIPS, ...FOODS, ...RELICS].map(s => [s.name, s]));

export class BattlePlayer {
  private live = new Map<number, Live>();
  private sides = new Map<number, Snap['side']>();
  private defs = new Map<number, string>();
  private anchors = new Map<number, { x:number; y:number; name:string; color:string }>();
  private skipping = false;
  /** 阵亡动画并行播放；队伍补位等到下一次交锋 / 召唤前再统一挪（先死后动，召唤不闪位） */
  private dying: Promise<void>[] = [];
  private pendingOrder: Order | null = null;
  private log: HTMLElement;
  private phase: HTMLElement;
  private clashCue: HTMLElement | null = null;
  private cueAnimations: Animation[] = [];
  /** 演示用：静音、播放倍率（慢放）、逐事件钩子（返回 Promise 时暂停等待）、中止 */
  private sfx: typeof sfx = sfx;
  private demo = false;
  private playbackRate = 1;
  get rate() { return this.playbackRate; }
  set rate(value: number) { this.clearClashCue(); this.playbackRate = Math.max(0.1, value); this.fx.rate = this.speed; }
  hook: ((ev: Ev, i: number) => Promise<void> | void) | null = null;
  /** 分步战斗选目标：返回 true 表示点击已被消费，不再弹单位详情 */
  unitClick: ((uid: number) => boolean) | null = null;
  /** 当前棋盘上某单位的视图元素（v2 英雄面板标记可选目标、意图用） */
  unitEl(uid: number): HTMLElement | null { return this.live.get(uid)?.v.el ?? null; }
  private stopped = false;
  private paused = false;
  private resumeResolvers: (() => void)[] = [];
  private pauseBtn: HTMLButtonElement | null = null;
  /** 批量结算中：同一来源一次打到多个目标，特效一次铺开，不逐个过 */
  private batch = false;
  private batchSfx: (() => void) | null = null;
  /** 批量时同一目标的第几个飘字，往上错开 */
  private popN = new Map<number, number>();
  private triggerSource: { uid: number; label: string } | null = null;

  /** bar 为 null：图鉴演示模式（静音、固定 1 倍速，无速度 / 跳过按钮） */
  constructor(private board: Board, private fx: FX, bar: HTMLElement | null, private expedition = false) {
    this.phase = h('b', { class: 'bb-phase-state' }, '战斗');
    this.log = h('div', { class: 'bb-log' });
    if (!bar) {
      this.demo = true;
      this.sfx = new Proxy(sfx, { get: () => () => {} });
      this.fx.rate = 1;
      return;
    }
    const pauseBtn = h('button', { class: 'btn ghost bb-pause', type: 'button', 'aria-pressed': 'false' }, h('span', null, '暂停'));
    this.pauseBtn = pauseBtn;
    pauseBtn.addEventListener('click', () => {
      this.sfx.click();
      this.setPaused(!this.paused);
    });
    const speedLabel = h('span', null, `${SPEEDS[speedIdx]}×`);
    const speedBtn = h('button', { class: 'btn ghost speed' }, icon('ff'), speedLabel);
    speedBtn.addEventListener('click', () => {
      speedIdx = (speedIdx + 1) % SPEEDS.length;
      this.clearClashCue();
      speedLabel.textContent = `${SPEEDS[speedIdx]}×`;
      this.fx.rate = SPEEDS[speedIdx];
      this.sfx.click();
    });
    const skipBtn = h('button', { class: 'btn ghost' }, icon('skip'), h('span', null, this.expedition ? '跳过本轮' : '跳过'));
    skipBtn.addEventListener('click', () => { this.sfx.click(); this.skip(); });
    bar.replaceChildren(h('div', { class: 'bb-phase' }, this.phase), this.log, h('div', { class: 'bb-btns' }, pauseBtn, speedBtn, skipBtn));
    this.fx.rate = SPEEDS[speedIdx];
  }

  private setPaused(value: boolean) {
    this.paused = value;
    if (this.pauseBtn) {
      this.pauseBtn.setAttribute('aria-pressed', String(value));
      this.pauseBtn.classList.toggle('is-paused', value);
      this.pauseBtn.querySelector('span')!.textContent = value ? '继续' : '暂停';
    }
    if (!value) {
      const list = this.resumeResolvers.splice(0);
      for (const r of list) r();
    }
  }

  private waitUnpause() {
    if (!this.paused || this.skipping || this.stopped) return Promise.resolve();
    return new Promise<void>((resolve) => this.resumeResolvers.push(resolve));
  }

  skip() {
    this.skipping = true;
    this.setPaused(false);
    hideTip();
    this.clearClashCue();
    this.board.clearMarks();
    this.fx.clear();
  }

  stop() {
    this.stopped = true;
    this.skipping = true;
    this.setPaused(false);
    hideTip();
    this.clearClashCue();
    this.board.clearMarks();
    this.fx.clear();
  }

  private get speed() { return (this.demo ? 1 : SPEEDS[speedIdx]) * this.rate; }
  private clearClashCue() {
    for (const animation of this.cueAnimations) animation.cancel();
    this.cueAnimations = [];
    this.clashCue?.remove();
    this.clashCue = null;
  }

  /** 双刃在前冲碰撞的 170ms 处合击；瞬态独立播放，不增加事件等待。 */
  private showClash(n: number) {
    this.clearClashCue();
    const value = String(n).padStart(2, '0');
    this.phase.replaceChildren(h('span', { class: 'bb-phase-label' }, '交锋'), h('span', { class: 'bb-clash-number' }, value));
    if (this.demo || this.skipping || this.stopped || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const host = this.phase.closest<HTMLElement>('.screen.game');
    if (!host) return;
    const cue = h('div', { class: 'bb-clash-cue', 'aria-hidden': 'true', 'data-clash': String(n) },
      h('i', { class: 'cc-blade ally' }), h('i', { class: 'cc-blade enemy' }),
      h('b', { class: 'cc-number upper' }, value), h('b', { class: 'cc-number lower' }, value));
    this.clashCue = cue;
    host.append(cue);
    const duration = Math.min(600, (n === 1 ? 460 : 340) / this.speed);
    const hit = Math.min(.65, 170 / this.speed / duration);
    const release = hit + (1 - hit) * .34;
    const animate = (el: Element, frames: Keyframe[]) => {
      const animation = el.animate(frames, { duration, easing: 'linear', fill: 'both' });
      this.cueAnimations.push(animation);
      return animation;
    };
    for (const side of ['ally', 'enemy']) {
      const direction = side === 'ally' ? -1 : 1;
      const angle = direction * -28;
      animate(cue.querySelector(`.cc-blade.${side}`)!, [
        { transform: `translate(${direction * 116}px, ${direction * 18}px) rotate(${angle}deg) scaleX(.6)`, opacity: 0 },
        { transform: `translate(${direction * 82}px, ${direction * 12}px) rotate(${angle}deg) scaleX(.9)`, opacity: 1, offset: hit * .32 },
        { transform: `translate(0, 0) rotate(${angle}deg) scaleX(1)`, opacity: 1, offset: hit },
        { transform: `translate(${-direction * 42}px, ${-direction * 12}px) rotate(${angle}deg) scaleX(.8)`, opacity: 0, offset: release },
        { transform: `translate(${-direction * 42}px, ${-direction * 12}px) rotate(${angle}deg) scaleX(.8)`, opacity: 0 },
      ]);
    }
    for (const part of ['upper', 'lower']) {
      const direction = part === 'upper' ? -1 : 1;
      animate(cue.querySelector(`.cc-number.${part}`)!, [
        { transform: 'scale(.65)', opacity: 0 },
        { transform: 'scale(.65)', opacity: 0, offset: hit * .94 },
        { transform: 'scale(1.22)', opacity: 1, offset: hit },
        { transform: 'scale(1)', opacity: 1, offset: release },
        { transform: `translate(${direction * 14}px, ${direction * 16}px) scale(1)`, opacity: 0 },
      ]);
    }
    const lifetime = cue.animate([{ opacity: 1 }, { opacity: 1 }], { duration });
    lifetime.onfinish = () => { if (this.clashCue === cue) this.clearClashCue(); };
    this.cueAnimations.push(lifetime);
  }
  private async w(ms: number) {
    if (this.skipping || this.stopped) return;
    if (this.paused) await this.waitUnpause();
    if (this.skipping || this.stopped) return;
    await new Promise<void>((r) => setTimeout(r, ms / this.speed));
    if (this.paused && !this.skipping && !this.stopped) await this.waitUnpause();
  }

  private bsfx(f: () => void) { if (this.batch) this.batchSfx ??= f; else f(); }
  private yo(tgt: number) {
    if (!this.batch) return 0;
    const n = this.popN.get(tgt) ?? 0;
    this.popN.set(tgt, n + 1);
    return n * 34;
  }
  private bw(ms: number) { return this.batch ? Promise.resolve() : this.w(ms); }

  private say(text: string) {
    if (this.skipping) return;
    this.log.prepend(h('div', { class: 'll' }, text));
    while (this.log.children.length > 4) this.log.lastElementChild!.remove();
  }

  private name(uid: number) {
    const L = this.live.get(uid);
    return L ? `${L.s.side === 0 ? '' : '敌·'}${card(L.s.def).name}` : this.anchors.get(uid)?.name ?? '';
  }

  private color(uid: number | null) {
    const L = uid == null ? null : this.live.get(uid);
    if (!L) return uid == null ? '#fff' : this.anchors.get(uid)?.color ?? '#fff';
    return L.s.side === 1 ? '#ff6b78' : identityColor(card(L.s.def));
  }

  private pos(uid: number) {
    const L = this.live.get(uid);
    return this.stagePos(L ? bodyPos(L.s.side, L.v.slot) : this.anchors.get(uid) ?? { x: 640, y: UNIT_Y });
  }

  /** 棋盘可能上移；特效根节点保持全舞台坐标，图鉴的共同镜头缩放在此抵消。 */
  private stagePos(p: Pt): Pt {
    const root = this.fx.root, r = root.getBoundingClientRect(), b = this.board.el.getBoundingClientRect();
    const scale = root.offsetWidth ? r.width / root.offsetWidth : 1;
    return { x: p.x + (b.left - r.left) / (scale || 1), y: p.y + (b.top - r.top) / (scale || 1) };
  }

  private visual(ev: EffectEvent): { kind: VfxKind; color?: string } {
    const local = ev.src == null ? undefined : this.live.get(ev.src)?.s.def ?? this.defs.get(ev.src);
    const label = this.triggerSource?.uid === ev.src ? this.triggerSource.label : '';
    const name = label.split('·')[0];
    const explicit = sourceCards.get(name), support = sourceSupport.get(name);
    const d = explicit ?? (local ? card(local) : undefined);
    const effect = label.endsWith('·释放蓄能') ? 'release' : label.endsWith('·引爆猎标') ? 'detonate' : label.endsWith('·薪火传承') ? 'inherit' : undefined;
    const context: VfxSource = { label, effect, archetype: support ? support.archetypes?.[0] : d?.archetype, support: !!support };
    const kind = vfxFor(support ? undefined : d?.ab, support ? undefined : d?.faction, ev.t, ev.t === 'dmg' ? ev.kind : undefined, context);
    // 效果库各自保留材料配色，增益沿用来源识别色。
    return { kind, color: kind === 'buff' ? this.color(ev.src) : undefined };
  }

  private effect(ev: EffectEvent) {
    const { kind, color } = this.visual(ev);
    this.fx.rate = this.speed;
    return this.fx.pixel.at(kind, this.pos(ev.tgt), color);
  }

  private impactWait(delay: number) { return this.w(Math.min(240, delay * this.speed)); }

  private paint(L: Live, pop = false) {
    const s = L.s;
    const kw = keywordsOf(s.kws);
    kw.armor = s.shield ?? 0;
    L.v.setMark('energy', s.charge ? 'bolt' : null, String(s.charge ?? 0), false, `蓄能 ${s.charge ?? 0}`);
    L.v.setMark('quarry', (s.mark ?? 0) > 0 ? 'target' : null, String(s.mark ?? 0), false, `猎标 ${s.mark ?? 0} 层`);
    L.v.setMark('station', s.rounds && card(s.def).rules?.some(r => r.phase === 'battle' && r.when === 'stationary') ? 'flag' : null, String(s.rounds ?? 0), false, `驻阵 ${s.rounds ?? 0} 回合`);
    // v2 冰冻：按满额冰冻显示（单位视图在 chill ≥ 攻击时画冰块）
    L.v.setStats({ atk: s.atk, hp: s.hp, maxHp: s.maxHp, block: s.block, chill: s.stun ? Math.max(1, s.atk) : 0, burn: s.burn ?? 0, kw }, { pop: pop && !this.skipping });
  }

  private inspectLive(uid: number) {
    const L = this.live.get(uid);
    if (!L || this.demo) return;
    this.sfx.click();
    const s = L.s;
    const tip = unitTip(s.def, s.lvl, {
      atk: s.atk, hp: s.hp, maxHp: s.maxHp, block: s.block, ench: s.ench, kws: s.kws,
    }, false);
    const liveTags: string[] = [];
    if (s.block) liveTags.push(`格挡 ${s.block}`);
    if (s.shield) liveTags.push(`护甲 ${s.shield}`);
    if (s.charge) liveTags.push(`蓄能 ${s.charge}`);
    if (s.mark) liveTags.push(`猎标 ${s.mark} 层`);
    if (s.burn) liveTags.push(`灼烧 ${s.burn}`);
    if (liveTags.length) tip.appendChild(h('div', { class: 'tip-text tip-current-state' }, `当前状态：${liveTags.join(' · ')}`));
    if (s.ax?.length && s.side === 1) {
      tip.appendChild(h('div', { class: 'tip-text tip-ench' }, h('b', { class: 'tip-elite' }, '精英词缀'),
        ...s.ax.flatMap((a) => [h('br'), itemIcon(ATOM_INFO[a].icon, 'spell', 'tip-item'), `${ATOM_INFO[a].name}：${ATOM_INFO[a].desc}`])));
    }
    const p = this.pos(uid);
    showTip(tip, p.x, p.y + 46, 'below', p.y - 60, null, L.v.el);
  }

  private mk(s: Snap, slot: number) {
    const v = new UnitView(s.def, s.side, slot, s.lvl, { token: !!card(s.def).token });
    this.board.add(`u${s.uid}`, v);
    const L: Live = { s: { ...s, kws: [...s.kws] }, v };
    this.live.set(s.uid, L);
    this.defs.set(s.uid, s.def);
    this.sides.set(s.uid, s.side);
    this.paint(L);
    v.setEquips([...(s.ench ? [s.ench] : []), ...(s.ax ?? []).filter((a) => s.side === 1).map((a) => ATOM_INFO[a].icon)]);
    if (!this.demo) {
      v.el.addEventListener('click', (e) => { e.stopPropagation(); if (this.unitClick?.(s.uid)) return; this.inspectLive(s.uid); });
    }
    return L;
  }

  // 战鼓扩容和零格铁桩可以让队列超过五人。逻辑索引保持原样，只压缩站位间距。
  private visualSlot(ids: number[], i: number) {
    return this.expedition && ids.length > 5 ? i * 4.35 / (ids.length - 1) : i;
  }

  private relayout(order: Order, except?: number) {
    const moves: Promise<void>[] = [];
    order.forEach((ids) => ids.forEach((id, i) => {
      const L = this.live.get(id);
      const slot = this.visualSlot(ids, i);
      if (!L || id === except || L.v.slot === slot) return;
      if (this.skipping) L.v.place(slot);
      else moves.push(L.v.moveTo(slot, 320 / this.speed, 10));
    }));
    return Promise.all(moves);
  }

  async play(out: BattleOut) {
    await this.begin(out.init, out.initOrder);
    await this.playEvents(out.events);
    this.finish(out.result);
  }

  /** 开场：清空棋盘，按初始阵容摆上单位。分步战斗（v2 引擎）先调用一次，再逐段 playEvents。 */
  async begin(init: Snap[], initOrder: Order) {
    this.clearClashCue();
    this.live.clear();
    this.sides.clear();
    this.defs.clear();
    this.anchors.clear();
    this.triggerSource = null;
    this.fx.rate = this.speed;
    this.pendingOrder = null;
    this.board.clearUnits();
    this.board.clearArrows();
    this.board.setCenter('0', '交锋', 'beat');
    for (const s of init) {
      const slot = initOrder[s.side].indexOf(s.uid);
      if (slot < 0 || (!this.expedition && slot >= 5)) continue;
      const L = this.mk(s, this.visualSlot(initOrder[s.side], slot));
      L.v.appear(slot * 60 + s.side * 30);
    }
    await this.w(700);
  }

  /** 播放一段事件；播完对齐站位。跳过只作用于当前这一段。 */
  async playEvents(events: Ev[]) {
    const out = { events };
    for (let i = 0; i < out.events.length; i++) {
      const ev = out.events[i];
      this.board.clearMarks();
      if (this.stopped) return;
      const end = this.groupEnd(out.events, i);
      if (end > i) {
        await this.settle(false);
        if (this.hook) for (let k = i; k <= end; k++) await this.hook(out.events[k], k);
        await this.handleGroup(out.events.slice(i, end + 1));
        i = end;
        continue;
      }
      if (ev.t !== 'die') await this.settle(ev.t === 'clash' || ev.t === 'end');
      // 召唤要等单位出现后再框选
      if (this.hook && ev.t !== 'summon') await this.hook(ev, i);
      const clashHits: Ev[] = [];
      if (ev.t === 'clash') for (let k = i + 1; k < out.events.length && out.events[k].t !== 'clash'; k++) {
        const hit = out.events[k];
        if (hit.t === 'dmg' && hit.kind === 'melee') clashHits.push(hit);
      }
      await this.handle(ev, clashHits);
      if (this.hook && ev.t === 'summon') await this.hook(ev, i);
    }
    await this.settle(true);
    if (this.expedition) await this.waitUnpause();
    this.board.clearMarks();
    this.fx.clear();
    // 跳过时最后对齐一次
    this.skipping = false;
    this.clearClashCue();
  }

  /** 收尾：显示结果 */
  finish(result: BattleOut['result']) {
    this.phase.textContent = result === 'win' ? '胜利' : result === 'lose' ? '失败' : '平局';
  }

  /**
   * 分步战斗（v2）每段播完后按引擎快照静默对齐：数值、状态、站位。
   * 事件转换难免漏掉个别静默改动（如复活后压血），这里兜底，保证棋盘显示和规则状态一致。
   */
  async reconcile(units: Snap[], order: Order) {
    if (this.expedition) {
      // 放逐与归队沿用引擎 uid，保留其它单位的动画与事件监听。
      for (const [uid, L] of this.live) if (!order[L.s.side].includes(uid)) {
        L.v.el.remove();
        this.board.views.delete(`u${uid}`);
        this.live.delete(uid);
      }
      for (const u of units) if (!this.live.has(u.uid)) {
        const ids = order[u.side];
        this.mk(u, this.visualSlot(ids, ids.indexOf(u.uid)));
      }
    }
    for (const u of units) {
      const L = this.live.get(u.uid);
      if (!L) continue;
      const s = L.s;
      if (s.atk === u.atk && s.hp === u.hp && s.maxHp === u.maxHp && s.block === u.block && s.shield === u.shield
        && (s.charge ?? 0) === (u.charge ?? 0) && (s.mark ?? 0) === (u.mark ?? 0) && (s.stun ?? 0) === (u.stun ?? 0) && s.burn === u.burn) continue;
      Object.assign(s, { atk: u.atk, hp: u.hp, maxHp: u.maxHp, block: u.block, shield: u.shield, charge: u.charge, mark: u.mark, stun: u.stun, burn: u.burn });
      this.paint(L);
    }
    await this.relayout(order);
  }

  /** 分步战斗在等待玩家操作时显示的阶段文字 */
  setPhase(text: string) { this.phase.textContent = text; }

  /** 同一来源、同类效果连续打到多个目标（中间夹着的阵亡也算进来）→ 返回这一批最后一个事件的下标；不成批返回 i */
  private groupEnd(evs: Ev[], i: number) {
    const a = evs[i];
    // 同一来源的伤害/治疗/增益/格挡/词条可以混在一起（如「各造成 1 伤害并 +1 攻」逐个交替发出）
    const key = (e: Ev) => e.t === 'dmg' ? (e.kind === 'melee' || e.src == null ? null : `${e.src}`)
      : e.t === 'heal' || e.t === 'buff' || e.t === 'block' || e.t === 'kw' ? `${e.src}` : null;
    const k = key(a);
    if (!k) return i;
    const tg = new Set([(a as { tgt: number }).tgt]);
    let end = i;
    for (let j = i + 1; j < evs.length; j++) {
      const e = evs[j];
      if (e.t === 'die') continue;
      if (key(e) !== k) break;
      tg.add((e as { tgt: number }).tgt);
      end = j;
    }
    return tg.size > 1 ? end : i;
  }

  /** 同源多目标效果按语义并行铺开，原事件顺序逐项消费，飘字与音效沿用批量节奏。 */
  private async handleGroup(evs: Ev[]) {
    const first = evs.find((e) => e.t !== 'die')! as Extract<Ev, { tgt: number }>;
    const src = first.src;
    if (!this.skipping) {
      this.lockDamage(evs);
      this.fx.rate = this.speed;
      const groups = new Map<VfxKind, { color?: string; targets: Map<number, Pt> }>();
      for (const e of evs) {
        if (e.t === 'die') continue;
        const { kind, color } = this.visual(e as EffectEvent);
        const group = groups.get(kind) ?? { color, targets: new Map<number, Pt>() };
        group.targets.set((e as EffectEvent).tgt, this.pos((e as EffectEvent).tgt));
        groups.set(kind, group);
      }
      const from = src != null && this.live.has(src) ? this.pos(src) : null;
      let impact = 0;
      for (const [kind, group] of groups) impact = Math.max(impact, this.fx.pixel.area(kind, { targets: [...group.targets.values()], from, color: group.color }));
      await this.impactWait(impact);
    }
    this.batch = true;
    this.batchSfx = null;
    this.popN.clear();
    for (const e of evs) await this.handle(e);
    this.batch = false;
    (this.batchSfx as (() => void) | null)?.();
    this.batchSfx = null;
    await this.w(first.t === 'dmg' ? 260 : 240);
  }

  /** UID 每次从当前存活视图解析位置，开火后清理；换位和补位沿用下一事件的新槽位。 */
  private lockDamage(events: Ev[]) {
    if (this.skipping) return;
    const marked = new Set<number>();
    for (const e of events) {
      if (e.t !== 'dmg' || e.src == null || e.kind === 'burn' || marked.has(e.tgt)) continue;
      const target = this.live.get(e.tgt);
      if (!target || e.src != null && this.sides.get(e.src) === target.s.side) continue;
      marked.add(e.tgt);
      const marker = this.board.target(target.s.side, target.v.slot, target.s.side === 1 ? 'ally-aim' : 'enemy-aim', e.kind === 'melee' ? 'melee' : 'skill');
      marker.dataset.targetUid = String(e.tgt);
    }
  }

  private async settle(layout: boolean) {
    if (this.dying.length) { const d = this.dying; this.dying = []; await Promise.all(d); }
    if (layout && this.pendingOrder) { const o = this.pendingOrder; this.pendingOrder = null; await this.relayout(o); }
  }

  private async handle(ev: Ev, clashHits: Ev[] = []) {
    const fx = this.fx;
    const quiet = this.skipping;
    switch (ev.t) {
      case 'clash': {
        this.triggerSource = null;
        this.board.setCenter(String(ev.n), '交锋', 'beat');
        this.showClash(ev.n);
        const A = this.live.get(ev.a), B = this.live.get(ev.b);
        if (quiet || !A || !B) return;
        this.lockDamage(clashHits);
        void A.v.lunge(1, 40, 360 / this.speed);
        void B.v.lunge(-1, 40, 360 / this.speed);
        await this.w(170);
        if (this.skipping) return;
        const center = this.stagePos({ x: 640, y: UNIT_Y - 20 });
        fx.impact(center.x, center.y, '#fff2c0', false);
        this.sfx.hit();
        await this.w(60);
        return;
      }
      case 'trigger': {
        this.triggerSource = { uid: ev.uid, label: ev.label };
        const L = this.live.get(ev.uid);
        if (!L) return;
        this.say(`${this.name(ev.uid)}：${ev.label}`);
        if (quiet) return;
        const c = this.color(ev.uid);
        const p = this.pos(ev.uid);
        L.v.castMotion(c, 420 / this.speed);
        fx.float(p.x, p.y - 96, ev.label, 'combo', 900);
        this.sfx.trigger();
        await this.w(260);
        return;
      }
      case 'dmg': {
        const T = this.live.get(ev.tgt);
        if (!T) return;
        if (!quiet && !this.batch) this.lockDamage([ev]);
        const p = this.pos(ev.tgt);
        if (!quiet && !this.batch && ev.kind !== 'melee') {
          const delay = this.effect(ev);
          if (ev.src != null && this.live.has(ev.src)) await this.impactWait(delay);
        }
        T.s.hp = ev.hp;
        T.s.block = ev.block;
        const shieldHit = ev.blocked && T.s.shield > ev.shield;
        T.s.shield = ev.shield;
        this.paint(T, true);
        if (quiet || this.skipping) return;
        const yo = this.yo(ev.tgt);
        if (shieldHit) {
          fx.ring(p.x, p.y - 20, '#8fd8ff', 54, 20);
          fx.float(p.x, p.y - 80 - yo, `护盾 -${ev.n}`, 'shield', 800);
          this.bsfx(() => this.sfx.shieldHit());
        } else if (ev.blocked) {
          // 格挡碎裂
          fx.burst(p.x, p.y - 20, '#ffe08a', { n: 18, speed: 6, kind: 'shard', size: 4 });
          fx.ring(p.x, p.y - 20, '#ffe08a', 50, 20);
          fx.float(p.x, p.y - 80 - yo, '格挡', 'shield', 800);
          this.bsfx(() => this.sfx.shieldHit());
        } else {
          fx.float(p.x, p.y - 80 - yo, `-${ev.n}`, 'dmg', 800);
          if (ev.kind === 'splash') fx.burst(p.x, p.y - 20, '#ffb340', { n: 12, speed: 5 });
          if (ev.kind === 'burn') fx.burst(p.x, p.y - 20, '#ff6a2a', { n: 10, speed: 3, up: 2 });
          if (ev.kind !== 'melee') this.bsfx(() => this.sfx.hit(ev.n >= 6));
        }
        await this.bw(ev.kind === 'melee' ? 100 : 180);
        return;
      }
      case 'heal': {
        const T = this.live.get(ev.tgt);
        if (!T) return;
        T.s.hp = ev.hp;
        this.paint(T, true);
        if (quiet) return;
        const yo = this.yo(ev.tgt);
        const p = this.pos(ev.tgt);
        if (!this.batch) {
          const delay = this.effect(ev);
          if (ev.src !== ev.tgt && this.live.has(ev.src)) await this.impactWait(delay);
        }
        if (this.skipping) return;
        fx.float(p.x, p.y - 80 - yo, `+${ev.n}`, 'buff', 800);
        this.bsfx(() => this.sfx.buff());
        await this.bw(180);
        return;
      }
      case 'buff': {
        const T = this.live.get(ev.tgt);
        if (!T) return;
        const p = this.pos(ev.tgt);
        if (!quiet && !this.batch) {
          const delay = this.effect(ev);
          if (ev.src !== ev.tgt && this.live.has(ev.src)) await this.impactWait(delay);
        }
        T.s.atk = ev.nowAtk;
        T.s.hp = ev.nowHp;
        T.s.maxHp = Math.max(T.s.maxHp, ev.nowHp);
        this.paint(T, true);
        if (quiet || this.skipping) return;
        const yo = this.yo(ev.tgt);
        const neg = ev.atk < 0 || ev.hp < 0;
        const sg = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
        fx.statPop(p.x, p.y - 80 - yo, `${sg(ev.atk)}/${sg(ev.hp)}`, ev.perm ? '永久' : '', neg ? 'pt-atk' : ev.atk >= ev.hp ? 'pt-atk' : 'pt-hp', 760);
        this.bsfx(() => this.sfx.buff());
        await this.bw(200);
        return;
      }
      case 'block': {
        const T = this.live.get(ev.tgt);
        if (!T) return;
        const p = this.pos(ev.tgt);
        if (!quiet && !this.batch) {
          const delay = this.effect(ev);
          if (ev.src !== ev.tgt && this.live.has(ev.src)) await this.impactWait(delay);
        }
        T.s.block = ev.block;
        this.paint(T, true);
        if (quiet || this.skipping) return;
        const yo = this.yo(ev.tgt);
        fx.statPop(p.x, p.y - 80 - yo, `+${ev.n}`, '格挡', 'pt-block', 760);
        this.bsfx(() => this.sfx.shield());
        await this.bw(180);
        return;
      }
      case 'kw': {
        const T = this.live.get(ev.tgt);
        if (!T) return;
        T.s.kws = [...new Set([...T.s.kws, ...ev.kws])];
        this.paint(T, true);
        if (quiet) return;
        const yo = this.yo(ev.tgt);
        const p = this.pos(ev.tgt);
        if (!this.batch) this.effect(ev);
        const names: Record<string, string> = { reborn: '复生', splash: '溅射', block: '格挡' };
        fx.float(p.x, p.y - 80 - yo, ev.kws.map((k) => names[k] ?? k).join(' '), 'grant', 800);
        this.bsfx(() => this.sfx.buff());
        await this.bw(180);
        return;
      }
      case 'die': {
        const L = this.live.get(ev.uid);
        if (!L) return;
        this.board.marks.querySelectorAll(`[data-target-uid="${ev.uid}"]`).forEach(marker => marker.remove());
        this.anchors.set(ev.uid, { ...bodyPos(L.s.side, L.v.slot), name:this.name(ev.uid), color:this.color(ev.uid) });
        this.live.delete(ev.uid);
        this.board.views.delete(`u${ev.uid}`);
        this.say(`${L.s.side === 0 ? '' : '敌·'}${card(L.s.def).name} 阵亡`);
        this.pendingOrder = ev.order;
        if (quiet) { L.v.el.remove(); return; }
        const p = this.stagePos(bodyPos(L.s.side, L.v.slot));
        fx.burst(p.x, p.y, L.s.side === 1 ? '#ff6b78' : identityColor(card(L.s.def)), { n: 14, speed: 4 });
        this.sfx.death();
        this.dying.push(L.v.die());
        return;
      }
      case 'summon': {
        const s = ev.unit;
        const idx = ev.order[s.side].indexOf(s.uid);
        this.pendingOrder = null;
        await this.relayout(ev.order);
        if (idx < 0 || (!this.expedition && idx >= 5)) return;
        const slot = this.visualSlot(ev.order[s.side], idx);
        const L = this.mk(s, slot);
        this.say(`${ev.revive ? '复生' : '召唤'}：${this.name(s.uid)}`);
        if (quiet || this.skipping) return;
        const p = this.stagePos(bodyPos(s.side, slot));
        L.v.appear();
        fx.ring(p.x, p.y, ev.revive ? '#78f0ff' : '#d6a8ff', 70, 28);
        if (ev.revive) fx.float(p.x, p.y - 90, '复生', 'grant', 900);
        this.sfx.summon();
        await this.w(380);
        return;
      }
      case 'move': {
        this.pendingOrder = null;
        await this.settle(false);
        await this.relayout(ev.order);
        this.say(`${this.name(ev.uid)} · ${ev.reason ?? '换位'}：${ev.from + 1} → ${ev.to + 1}`);
        return;
      }
      case 'counter': {
        const L = this.live.get(ev.uid);
        if (L) { L.s.charge = ev.charge; L.s.mark = ev.mark; L.s.rounds = ev.rounds; if (ev.stun !== undefined) L.s.stun = ev.stun; this.paint(L); }
        return;
      }
      case 'fizzle': {
        this.say(`${this.name(ev.uid)} · ${ev.label}`);
        if (quiet) return;
        const p = this.pos(ev.uid);
        fx.float(p.x, p.y - 90, ev.label, 'fizzle', 800);
        this.sfx.fizzle();
        await this.w(200);
        return;
      }
      case 'stat': {
        const T = this.live.get(ev.uid);
        if (!T) return;
        const more = ev.shield > T.s.shield;
        const burnUp = ev.burn > T.s.burn;
        T.s.shield = ev.shield;
        T.s.burn = ev.burn;
        this.paint(T, true);
        if (quiet) return;
        const p = this.pos(ev.uid);
        if (more) { fx.pixel.at('plate', p); fx.statPop(p.x, p.y - 80, `+${ev.shield}`, '护盾', 'pt-block', 760); this.sfx.shield(); }
        if (burnUp) { fx.pixel.at('fire', p, undefined, 0.55); fx.float(p.x, p.y - 80, `灼烧 ${ev.burn}`, 'dmg', 700); }
        await this.w(140);
        return;
      }
      case 'end':
        return;
    }
  }
}
