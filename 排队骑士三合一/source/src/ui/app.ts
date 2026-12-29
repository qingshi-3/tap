import { ARCHETYPE_IDS } from '../core/archetypes';
import { newTutorialRun } from '../core/tutorial';
import { tutorialDone } from './tutorial';
import '../qb/css/title-actions.css';
import '../qb/css/map.css';
import '../qb/css/records.css';
import '../qb/css/mechanics-guide.css';
import { mountTitleAtmosphere } from '../qb/titleAtmosphere';
import { getVolumes, isMuted, setAudioPaused, setTitleMusic, sfx, unlockAudio } from '../qb/audio';
import { audioSettings } from '../qb/audioSettings';
import { h, stageState } from '../qb/dom';
import { ambient, FX } from '../qb/fx';
import { icon } from '../qb/icons';
import { hideTip, initTip } from '../qb/tip';
import { unitPxUrl, unitSvg } from '../qb/unitArt';
import { tierArt } from '../qb/card';
import { card, HEROES, SHOP_POOL, type HeroId } from '../core/data';
import { clearAll, DIFFS, load, lvlOf, maxLives, newRun, save, saveStatus, beginNewRunBackup, LAYERS, type Diff, type RunState } from '../core/run';
import { Game } from './prep';
import { codexScreen, expeditionCodex } from './codex';
import { expeditionRoster, heroCampScreen } from './heroCamp';
import { v2RunScreen } from './runV2';

import { registerV2Cards, v2Def } from '../core/v2bridge';
import { difficulties, newSession, readSession, saveSession, type ExpeditionSession } from '../expedition/session';
import { playExpedition } from './expedition';

// ── 本地战绩 ──
const REC_KEY = 'pdqs3_records';
const EXP_REC = 'pdqs3_expedition_records';
interface RunRec { at: number; diff?: number; act?: number; layer?: number; won: boolean; wins: number; turn: number; lives: number; heroName?: string; team: { def: string; lvl: number }[] }
interface Records { runs: number; clears: number; best: number; recent: RunRec[] }
function loadRecords(key = REC_KEY): Records {
  try {
    const r = JSON.parse(localStorage.getItem(key) ?? 'null') as Records | null;
    if (r && Array.isArray(r.recent)) return r;
  } catch { /* ignore */ }
  return { runs: 0, clears: 0, best: 0, recent: [] };
}
/** 局外偏暖：前 3 局，或最近 3 局都早早出局（≤5 胜） */
function warmStart() {
  const rec = loadRecords();
  if (rec.runs < 3) return true;
  const last = rec.recent.slice(0, 3);
  return last.length === 3 && last.every((x) => !x.won && x.wins <= 5);
}
const DIFF_KEY = 'pdqs3_diff';
const lastDiff = (): Diff => { const d = Number(localStorage.getItem(DIFF_KEY)); return (d === 1 || d === 2 ? d : 0) as Diff; };
const freshRun = (diff: Diff, hero: HeroId, lite: boolean) => {
  try { localStorage.setItem(DIFF_KEY, String(diff)); } catch { /* ignore */ }
  return newRun(undefined, { warm: warmStart(), diff, hero, lite });
};
const ACT_CN = '一二三';
const reached = (r: { act?: number; layer?: number }) => r.act === undefined ? '' : `第${ACT_CN[r.act]}幕 ${Math.min((r.layer ?? 0) + 1, LAYERS + 1)}/${LAYERS + 1}`;
function recordRun(r: RunState) {
  const entry: RunRec = {
    at: Date.now(), diff: r.diff, act: r.act, layer: r.layer, won: r.phase === 'won', wins: r.wins, turn: r.turn, lives: r.lives,
    team: r.queue.filter((o) => !!o).map((o) => ({ def: o!.def, lvl: lvlOf(o!.copies) })),
  };
  addRecord(REC_KEY, entry);
  return entry;
}
function expeditionRecord({ c }: ExpeditionSession): RunRec {
  const r = c.run;
  return {
    at: Date.now(), diff: difficulties.indexOf(r.diff), heroName: expeditionRoster[c.hero].name,
    act: r.act, layer: r.layer, won: r.phase === 'won', wins: r.wins, turn: r.battlesDone, lives: r.lives,
    team: r.team.map(u => ({ def: v2Def(u.id), lvl: u.lvl })),
  };
}
function addRecord(key: string, entry: RunRec) {
  const rec = loadRecords(key);
  rec.runs++;
  if (entry.won) rec.clears++;
  rec.best = Math.max(rec.best, entry.wins);
  rec.recent.unshift(entry);
  rec.recent = rec.recent.slice(0, 20);
  try { localStorage.setItem(key, JSON.stringify(rec)); } catch { /* ignore */ }
}

export class App {
  stage: HTMLElement;
  world: HTMLElement;
  screenEl: HTMLElement;
  fx: FX;
  private classic = false;
  private game: Game | null = null;
  private ambientControl: ReturnType<typeof ambient>;
  private titleAtmosphere: ReturnType<typeof mountTitleAtmosphere> | null = null;
  private screenCleanup: (() => void) | null = null;
  private endingTimers: number[] = [];

  private syncRendering = () => {
    const paused = document.hidden;
    setAudioPaused(paused);
    document.documentElement.toggleAttribute('data-render-paused', paused);
    this.ambientControl.setPaused(paused);
    this.fx.setPaused(paused);
  };

  constructor(stage: HTMLElement) {
    this.stage = stage;
    const bg = h('div', { class: 'bg' }, h('div', { class: 'bg-px' }), h('div', { class: 'bg-fog' }));
    const motes = h('canvas', { class: 'bg-motes' });
    this.screenEl = h('div', { class: 'screens' });
    this.world = h('div', { class: 'world' }, bg, motes, this.screenEl);
    stage.append(this.world, h('div', { class: 'vignette' }));
    this.fx = new FX(stage, this.world);
    initTip(stage);
    this.ambientControl = ambient(motes);
    document.addEventListener('visibilitychange', this.syncRendering);
    this.syncRendering();
    window.addEventListener('pointerdown', () => unlockAudio(), { capture: true });
    window.addEventListener('keydown', () => unlockAudio(), { capture: true });
  }

  resize() {
    this.fx.resize(stageState.scale);
  }

  private clearEndingFx() {
    for (const t of this.endingTimers) clearTimeout(t);
    this.endingTimers = [];
  }

  private leaveGame() {
    this.clearEndingFx();
    this.game?.dispose();
    this.game = null;
    this.fx.clear();
  }

  show(el: HTMLElement, onDispose?: () => void) {
    hideTip();
    this.clearEndingFx();
    this.fx.clear();
    this.screenCleanup?.();
    this.screenCleanup = onDispose ?? null;
    this.titleAtmosphere?.dispose();
    this.titleAtmosphere = null;
    this.screenEl.replaceChildren(el);
    if (el.classList.contains('title')) this.titleAtmosphere = mountTitleAtmosphere(el);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
  }

  toTitle() {
    this.leaveGame();
    setTitleMusic(true);
    const foes = ['e_nightk', 'e_lich', 'e_void'].filter((id) => card(id));
    // 每个流派优先挑高阶单位，已展示的素材跳过。
    const shownArt = new Set(foes.map(id => unitPxUrl(id, { enemy: true })));
    const fallback = ARCHETYPE_IDS.flatMap(archetype => {
      const pick = SHOP_POOL.filter(c => c.archetype === archetype).sort((a, b) => b.tier - a.tier)
        .find(c => !shownArt.has(unitPxUrl(c.id)));
      if (!pick) return [];
      shownArt.add(unitPxUrl(pick.id));
      return [pick.id];
    });
    // 横向中心、离地高度、尺寸、景深：三排友军与错落的敌方剪影。
    const alliesLayout = [
      [158, 0, 132, 3], [298, 116, 92, 1], [112, 102, 90, 1],
      [404, 58, 114, 2], [230, 64, 106, 2], [346, 4, 128, 3],
      [478, 104, 92, 1], [72, 54, 108, 2], [650, 94, 90, 1],
      [580, 48, 110, 2], [528, 0, 132, 3],
    ];
    const enemiesLayout = [[62, 0, 180, 3], [160, 98, 136, 1], [284, 26, 174, 2]];
    const titleUnit = (id: string, i: number, enemy = false) => {
      const [x, y, width, depth] = (enemy ? enemiesLayout : alliesLayout)[i];
      return h('div', { class: `ta-unit${enemy ? ' boss' : ''}`, 'data-depth': depth,
        style: `--i:${i};--x:${x}px;--y:${y}px;--w:${width}px;--depth:${depth}`, html: unitSvg(id, { enemy }) });
    };
    registerV2Cards();
    const { session, damaged } = readSession();
    const classicSave = load();
    const active = this.classic ? null : session;
    const saved = active?.c.run ?? classicSave;
    const status = this.classic ? saveStatus() : damaged ? 'invalid' : null;
    const mode = h('button', { class: 'btn ghost title-tool' },
      h('span', null, this.classic ? '三幕远征' : '经典模式'));
    mode.addEventListener('click', () => { sfx.click(); this.classic = !this.classic; this.toTitle(); });
    const start = h('button', { class: `btn ${saved ? 'ghost' : 'primary'} big title-new` }, h('span', null, '新的游戏'), icon('play'));
    start.addEventListener('click', () => {
      sfx.start();
      if (!this.classic) {
        if (active) this.confirm('开始新的远征？', '选好统帅并出征后，当前远征将记为失败。', '选择统帅', () => this.pickExpedition(active));
        else this.pickExpedition(null, damaged);
        return;
      }
      if (classicSave) this.confirm('开始新的一局？', '当前进度会被放弃，计为一次失败。', '开始', () => { recordRun({ ...classicSave, phase: 'lost' }); this.pickDiff(); });
      else if (beginNewRunBackup()) this.pickDiff();
      else this.modal(h('div', { class: 'confirm' }, h('h3', null, '存档备份失败'), h('p', null, '本地存储空间不足，请释放空间后重试。')));
    });
    let cont: HTMLElement | null = null;
    if (saved) {
      const btn = h('button', { class: 'btn primary big title-continue' }, h('span', null, '继续游戏'), icon('play'));
      btn.addEventListener('click', () => { sfx.start();
        if (active) this.resumeExpedition(active);
        else if (classicSave) { this.classic = true; this.startRun(classicSave); } });
      cont = h('div', { class: 'cont-wrap' }, btn,
        h('div', { class: 'cont-note' },
          h('span', { class: 'cont-progress' }, h('span', null, `${!active && !this.classic ? '经典 · ' : ''}第${ACT_CN[saved.act]}幕`),
            h('span', { class: 'cont-separator', 'aria-hidden': 'true' }, '·'),
            h('b', null, saved.layer === -1 ? '起点' : `${Math.min(saved.layer + 1, LAYERS + 1)}/${LAYERS + 1}`)),
          h('span', { class: 'cont-health', 'aria-label': `${saved.lives} 点生命` },
            h('span', { class: 'life on', 'aria-hidden': 'true' }), h('b', null, saved.lives))));
    }
    const codex = h('button', { class: 'btn ghost title-tool' }, icon('diamond'), h('span', null, '图鉴'));
    codex.addEventListener('click', () => { sfx.click(); this.toCodex(); });
    const records = h('button', { class: 'btn ghost title-tool' }, icon('flag'), h('span', null, '战绩'));
    records.addEventListener('click', () => { sfx.click(); this.toRecords(); });
    const tutorial = h('button', { class: `btn ghost title-tool ${this.classic && tutorialDone() ? 'title-tut-done' : 'title-tutorial'}` }, icon('book'), h('span', null, this.classic ? '新手教程' : '玩法指南'));
    tutorial.addEventListener('click', () => {
      if (!this.classic) { sfx.click(); this.show(expeditionCodex(() => this.toTitle(), true)); return; }
      this.leaveGame();
      this.game = new Game(this, newTutorialRun(), true);
      this.show(this.game.el);
      this.game.start();
    });
    const volume = h('button', { class: 'icon-btn title-volume', 'aria-label': '设置' }, icon(quiet() ? 'mute' : 'sound'));
    volume.addEventListener('click', () => { sfx.click(); this.settings(() => volume.replaceChildren(icon(quiet() ? 'mute' : 'sound'))); });
    const el = h(
      'div',
      { class: 'screen title' },
      h('div', { class: 'title-army left', 'aria-hidden': 'true' }, fallback.map((id, i) => titleUnit(id, i))),
      h('div', { class: 'title-army right', 'aria-hidden': 'true' }, foes.map((id, i) => titleUnit(id, i, true))),
      h('div', { class: 'title-center' }, h('div', { class: 'logo', style: 'font-size:100px' }, h('span', null, '排队骑士')), h('div', { class: 'logo-sub', style: 'font-size:24px;letter-spacing:0.4em;text-align:center' }, this.classic ? '三合一 · 经典模式' : '三合一 · 三幕远征'),
        status === 'unsupported' || status === 'invalid' ? h('p', { class: 'save-status', role: 'status' }, status === 'unsupported' ? '旧版进度已保留。新版规则请开始新局。' : '该存档无法恢复。开始新局前会保留原件。') : null,
        h('div', { class: 'title-btns' }, cont, start)),
      h('div', { class: 'title-tools' }, mode, tutorial, codex, records),
      h('div', { class: 'title-corner' }, volume),
    );
    this.show(el);
  }

  settings(onChange?: () => void, inRun = false) {
    const wipe = h('button', { class: 'btn danger' }, h('span', null, '清除全部数据'));
    wipe.addEventListener('click', () => {
      sfx.click();
      this.confirm('清除全部数据？', '存档和战绩都会删除，无法恢复。声音设置保留。', '清除', () => { clearAll(); location.reload(); });
    });
    this.modal(h('div', { class: 'confirm', 'aria-label': '设置' }, h('h3', null, '设置'), audioSettings(onChange),
      inRun ? null : h('div', { class: 'data-tools danger-zone' }, wipe)), 'audio-dialog', document.body);
  }

  /** v2 完整跑团流程（逻辑替换第 3、4 步；入口 ?engine=v2，内置战斗沙盒入口） */
  toV2Battle() {
    this.leaveGame();
    setTitleMusic(false);
    const screen = v2RunScreen(this.fx, () => this.toTitle());
    this.show(screen.el, screen.dispose);
  }

  toCodex() {
    this.leaveGame();
    setTitleMusic(true);
    this.show(this.classic ? codexScreen(() => this.toTitle()) : expeditionCodex(() => this.toTitle()));
  }

  toRecords() {
    this.leaveGame();
    setTitleMusic(true);
    const rec = loadRecords(this.classic ? REC_KEY : EXP_REC);
    const back = h('button', { class: 'records-button records-back', type: 'button' }, icon('x'), '返回');
    back.addEventListener('click', () => { sfx.click(); this.toTitle(); });
    const rows = rec.recent.map((r) => h('article', { class: `records-achievement-row${r.won ? ' is-complete' : ''}` },
      h('div', { class: 'records-entry' },
        h('h2', { class: 'records-name' }, r.won ? icon('check') : null, r.won ? '通关' : '失败', r.diff ? ` · ${DIFFS[r.diff].name}` : '', ` · ${reached(r) || `${r.wins} 胜`}`, r.heroName ? ` · ${r.heroName} · ${r.turn} 战` : ` · 第 ${r.turn} 回合`),
        h('div', { class: 'rec-team' }, r.team.map((u) => h('span', { class: 'rec-u' }, tierArt('rec-art', u.def, card(u.def)?.tier ?? 1, 'span'), h('i', null, '★'.repeat(u.lvl)))))),
      h('div', { class: 'records-achievement-result' },
        h('b', { class: 'records-points' }, r.won ? `剩 ${r.lives} 心` : `${r.wins} 胜`),
        h('span', { class: 'records-progress-text' }, new Date(r.at).toLocaleDateString('zh-CN')))));
    this.show(h('section', { class: 'screen records', 'aria-label': '战绩' },
      h('header', { class: 'records-head' }, back),
      h('div', { class: 'records-controls' }, h('p', { class: 'records-summary' }, `通关 ${rec.clears} / ${rec.runs} 局　最多胜场 ${rec.best}`)),
      h('div', { class: 'records-list' }, rows.length ? rows : h('p', { class: 'records-empty' }, '还没有完成的对局'))));
  }

  private pickExpedition(previous: ExpeditionSession | null = null, backup = false, initialDiff: Diff = 0) {
    this.leaveGame();
    setTitleMusic(true);
    const camp = heroCampScreen({
      stage: this.stage, fx: this.fx, expedition: true, unlockedCount: expeditionRoster.length,
      initialDiff, onBack: () => this.toTitle(),
      onStart: (diff, hero) => {
        const seed = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
        const session = newSession(seed, expeditionRoster.findIndex(h => h.id === hero), diff);
        if ((previous || backup) && !saveSession(session, backup)) {
          this.toTitle();
          this.storageError();
          return;
        }
        if (previous) addRecord(EXP_REC, expeditionRecord(previous));
        this.resumeExpedition(session);
      },
    });
    this.show(camp.el, camp.dispose);
  }

  private storageError() {
    this.modal(h('div', { class: 'confirm' }, h('h3', null, '存档失败'),
      h('p', null, '请检查浏览器的存储权限或剩余空间。刷新后可能丢失进度。')));
  }

  private resumeExpedition(session: ExpeditionSession) {
    this.leaveGame();
    setTitleMusic(false);
    playExpedition({
      fx: this.fx, show: (el, dispose) => this.show(el, dispose),
      title: () => this.toTitle(), storageError: () => this.storageError(),
      end: () => {
        const entry = expeditionRecord(session);
        saveSession(null);
        addRecord(EXP_REC, entry);
        this.showEnd(entry, session.c.run.maxLives, () => this.pickExpedition(null, false, entry.diff as Diff));
      },
    }, session);
  }

  /** 出征营地：全屏开放式像素英雄与难度展示台（首局至少 2 位可用，全阵容可见并随对局解锁） */
  pickDiff(initialDiff: Diff = lastDiff()) {
    const rec = loadRecords();
    const first = rec.runs === 0;
    const unlockedCount = rec.clears > 0 || rec.runs >= 2 ? HEROES.length : rec.runs === 1 ? 4 : 2;
    this.leaveGame();
    setTitleMusic(true);
    const camp = heroCampScreen({
      stage: this.stage,
      fx: this.fx,
      initialDiff,
      unlockedCount,
      onBack: () => this.toTitle(),
      onStart: (diff, hero) => this.startRun(freshRun(diff, hero, first)),
    });
    this.show(camp.el, camp.dispose);
  }

  /** 兼容单独选英雄入口：统一进入全屏出征营地 */
  pickHero(diff: Diff) {
    this.pickDiff(diff);
  }

  startRun(r: RunState) {
    this.leaveGame();
    save(r);
    this.game = new Game(this, r);
    this.show(this.game.el);
    this.game.start();
  }

  /** 一局结束：记战绩、清存档、结算页 */
  endRun(r: RunState) {
    const record = recordRun(r);
    save(null);
    this.showEnd(record, maxLives(r), () => this.pickDiff());
  }

  private showEnd(r: RunRec, hearts: number, retry: () => void) {
    this.leaveGame();
    setTitleMusic(false);
    const won = r.won;
    if (won) sfx.win(); else sfx.lose();
    const again = h('button', { class: 'btn primary big' }, h('span', null, '再来一局'), icon('play'));
    again.addEventListener('click', () => { sfx.start(); retry(); });
    const home = h('button', { class: 'btn ghost big' }, h('span', null, '返回标题'));
    home.addEventListener('click', () => { sfx.click(); this.toTitle(); });
    const team = r.team;
    const el = h('div', { class: `screen end ${won ? 'victory' : 'defeat'}` },
      h('div', { class: 'end-rays' }),
      h('div', { class: 'end-title' }, won ? '通关' : '远征失败'),
      h('div', { class: 'end-sub' }, won ? '三幕全破，排队骑士凯旋' : `止步于${reached(r)}`),
      h('div', { class: 'end-stats' },
        h('div', null, h('b', null, r.wins), h('span', null, '胜场')),
        h('div', null, h('b', null, r.turn), h('span', null, r.heroName ? '战斗场次' : '回合')),
        h('div', null, h('b', null, `${r.lives}/${hearts}`), h('span', null, '剩余生命'))),
      team.length ? h('div', { class: 'end-team-lbl' }, '最终阵容') : null,
      h('div', { class: 'end-team' }, team.map((o) => h('div', { class: 'end-unit' },
        tierArt('eu-art', o!.def, card(o!.def).tier), h('div', { class: 'eu-name' }, card(o!.def).name), h('div', { class: 'eu-lv' }, r.heroName ? '★'.repeat(o.lvl) : o.lvl >= 2 ? '金色' : '')))),
      h('div', { class: 'end-btns' }, home, again));
    this.show(el);
    if (won) for (let i = 0; i < 4; i++) {
      this.endingTimers.push(window.setTimeout(() => this.fx.burst(320 + i * 220, 200 + (i % 2) * 60, ['#ffd36b', '#7dffb0', '#8fd8ff', '#ff9ad6'][i], { n: 40, speed: 9 }), i * 220));
    }
  }

  modal(content: HTMLElement, cls = '', mount: HTMLElement = this.stage) {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let closing = false;
    const previousFocus = document.activeElement as HTMLElement | null;
    const close = () => {
      if (closing) return;
      closing = true;
      sfx.click();
      const remove = () => {
        m.remove();
        if (previousFocus?.isConnected) previousFocus.focus();
      };
      if (reduceMotion) remove();
      else m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).onfinish = remove;
    };
    const x = h('button', { class: 'icon-btn modal-x', 'aria-label': '关闭' }, icon('x'));
    x.addEventListener('click', close);
    const hasCancel = cls === 'spell-picker' || cls === 'small';
    const m = h('div', { class: `modal-ov ${cls}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': content.querySelector('h3')?.textContent ?? '选择' }, h('div', { class: 'modal' }, hasCancel ? null : x, content));
    m.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      const focusable = [...m.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"]')];
      if (!focusable.length) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    m.addEventListener('pointerdown', (e) => { if (e.target === m) close(); });
    mount.appendChild(m);
    (content.querySelector<HTMLElement>('button:not(:disabled)') ?? x).focus();
    if (!reduceMotion) m.querySelector('.modal')!.animate([{ transform: 'scale(.92)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,1.3,.4,1)' });
    return close;
  }

  confirm(title: string, text: string, okText: string, ok: () => void) {
    const yes = h('button', { class: 'btn danger' }, h('span', null, okText));
    const no = h('button', { class: 'btn ghost' }, h('span', null, '取消'));
    const close = this.modal(h('div', { class: 'confirm' }, h('h3', null, title), h('p', null, text), h('div', { class: 'confirm-btns' }, no, yes)), 'small');
    no.addEventListener('click', close);
    yes.addEventListener('click', () => { close(); ok(); });
  }
}

const quiet = () => isMuted() || getVolumes().master === 0;
