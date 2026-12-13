// v14.1 Main Controller: Live-Gear Heroes x 7-Phase Event Bus x Meta Orbs / 10 Neutral Heroes
(function () {
  window.MT = window.MT || {};
  const D = window.MT.V14_DATA;
  const E = window.MT.V14_ENGINE;
  const M = window.MT.V14_META;
  const LIVE_PACKS = M.THEME_PACKS_META.filter(tp => tp.live);
  const T = window.MT.V14_TAP;
  const L = window.MT.runLogger;

  const $ = (id) => document.getElementById(id);

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Unified inline slot & status keyword renderer across all UI copy
  const KEYWORD_DEFS = [
    { key: '易伤', cls: 'kw-vuln',   note: '本回合 Boss 后续受伤 ×1.4' },
    { key: '剧毒', cls: 'kw-poison', note: '回合末每层扣 10 血（无视护盾，结算后保留 60% 层数）' },
    { key: '冰霜', cls: 'kw-frost',  note: '每层降低 Boss 攻击伤害 5%（最多降 45%，回合末保留 80%）；需配合【冻结】卡主动消耗层数触发冰封' },
    { key: '冻结', cls: 'kw-frost',  note: '由冻结卡在冰霜达标（初始 8 层，每冻 1 次 +4）时主动消耗层数触发：Boss 跳过本回合行动（出伤回合被冻结＝这次出伤落空），冰封持续到下一手结束' },
    { key: '厄运', cls: 'kw-luck',   note: '抛币/掷骰每输 1 次 +1 层；满 3 层时下一次判定必定正面，然后清零' },
    { key: '退场', cls: 'kw-exhaust', note: '进入离场区，到下一次洗牌回来（触发退场时效果）' },
    { key: '离场区', cls: 'kw-exhaust', note: '退场的牌进这里；抽牌堆空、洗牌时一起洗回。换牌弃掉的牌进弃牌堆，不进离场区' },
    { key: '守值', cls: 'kw-vuln', note: '每个队员印的防御数：上场时加进本回合护盾，Boss 出伤时先扣护盾再扣血；不参与任何伤害计算' },
    { key: '诅咒', cls: 'kw-exhaust', note: 'Boss 塞进牌堆的 0 攻占位废牌；用【换牌】弃掉可直接净化移除，不会洗回牌堆' },
    { key: '影子牌', cls: 'kw-shadow', note: '本场战斗临时生成的幻影牌：绝不复制 SSS、不继承魂印与永久成长；被弃照常触发被弃效果，进入离场区后在下次洗牌时消散' },
    { key: '眩晕', cls: 'kw-stun',   note: 'Boss 跳过本回合行动，本回合受伤 ×1.5' }
  ];

  function slotBadgeHtml(n, compact = false) {
    const idx = Number(n);
    const activeCol = idx === 1 ? '#7ec8ff' : (idx === 2 ? '#ffe484' : '#ff8a7a');
    const dimCol = 'rgba(255,255,255,0.22)';
    const svg = `<svg class="slot-pos-ico" viewBox="0 0 11 5" shape-rendering="crispEdges" aria-hidden="true">`
      + `<rect x="0" y="1" width="3" height="3" fill="${idx === 1 ? activeCol : dimCol}"/>`
      + `<rect x="4" y="1" width="3" height="3" fill="${idx === 2 ? activeCol : dimCol}"/>`
      + `<rect x="8" y="1" width="3" height="3" fill="${idx === 3 ? activeCol : dimCol}"/>`
      + `</svg>`;
    return `<span class="slot-badge slot-${idx}${compact ? ' compact' : ''}" title="${idx}号位">${svg}<span>${idx}</span></span>`;
  }

  function _richTextSegment(raw) {
    let h = esc(raw);
    // 1) Parenthetical secondary notes -> muted .rt-note (process before numbers so notes stay calm)
    const noteStash = [];
    h = h.replace(/（[^（）]+）/g, (m) => {
      const idx = noteStash.length;
      noteStash.push(`<span class="rt-note">${m}</span>`);
      return `\u0001N${idx}\u0002`;
    });

    // 2) Semantic trigger prefix at start of clause
    h = h.replace(
      /^(站\s*[123]\s*号位(?:出手时|挨打后|受击后|时)|在场或在手时|回合末在手|回合末|回合开始|开打时|出手时抛币|出手时掷骰|出手时|命中后|行动后|在手时|在场时|被吞噬或退场时|被弃时|退场时|跟斩|刻入兵纹槽|刻入魂印槽|一次性秘卷|每场胜利|每场开局)\s*[：:]/,
      (_, trig) => {
        let cls = 't-act';
        if (/在手|回合末在手/.test(trig)) cls = 't-hand';
        else if (/被弃/.test(trig)) cls = 't-disc';
        else if (/退场|吞噬/.test(trig)) cls = 't-sac';
        else if (/挨打|受击/.test(trig)) cls = 't-blood';
        else if (/开打|回合开始|回合末|每场|刻入|秘卷/.test(trig)) cls = 't-sys';
        return `<span class="rt-trig ${cls}">${trig}</span>`;
      }
    );

    // 3) Slot badges (1/2/3号位) — stash so number regexes won't touch HTML attributes
    const tagStash = [];
    const stash = (html) => {
      const idx = tagStash.length;
      tagStash.push(html);
      return `\u0001T${idx}\u0002`;
    };

    h = h.replace(/(^|[^0-9~～-])(?:([123])\s*[、,，]\s*([123])\s*号位?|([123])\s*号位|([123])\s*号(?!位))/g, (_, pre, a, b, nFull, nShort) => {
      if (a && b) return `${pre}${stash(slotBadgeHtml(a))}${stash(slotBadgeHtml(b))}`;
      if (nFull) return `${pre}${stash(slotBadgeHtml(nFull))}`;
      return `${pre}${stash(slotBadgeHtml(nShort, true))}`;
    });

    // 4) Keyword badges — stash to protect attributes
    const kwRules = [
      [/【?易伤】?/g, '<span class="kw-badge kw-vuln">易伤</span>'],
      [/【?剧毒】?/g, '<span class="kw-badge kw-poison">剧毒</span>'],
      [/【?冰霜】?/g, '<span class="kw-badge kw-frost">冰霜</span>'],
      [/【?冻结】?/g, '<span class="kw-badge kw-frost">冻结</span>'],
      [/【?厄运】?/g, '<span class="kw-badge kw-luck">厄运</span>'],
      [/【?退场】?/g, '<span class="kw-badge kw-exhaust">退场</span>'],
      [/【?诅咒】?/g, '<span class="kw-badge kw-exhaust">诅咒</span>'],
      [/【?影子牌】?/g, '<span class="kw-badge kw-shadow">影子牌</span>'],
      [/【?眩晕】?/g, '<span class="kw-badge kw-stun">眩晕</span>']
    ];
    for (const [re, rep] of kwRules) {
      h = h.replace(re, () => stash(rep));
    }

    // 5) Highlight key combat stats & numbers (protect existing tags first)
    h = h.replace(/<[^>]+>/g, (m) => stash(m));
    h = h
      .replace(/(扣\s*(?:最大血量\s*)?\d+%?\s*(?:的)?血|锁\s*1\s*血)/g, (m) => stash(`<span class="rt-num is-cost">${m}</span>`))
      .replace(/(回复?\s*\d+\s*血)/g, (m) => stash(`<span class="rt-num is-heal">${m}</span>`))
      .replace(/([+＋]\s*\d+\s*(?:点)?(?:护?盾)|获得\s*\d+\s*护盾|\d+%\s*护盾)/g, (m) => stash(`<span class="rt-num is-shd">${m}</span>`))
      .replace(/([+＋]\s*\d+\s*G|\b\d+\s*G\b)/g, (m) => stash(`<span class="rt-num is-gold">${m}</span>`))
      .replace(/(×\s*\d+(?:\.\d+)?|[+＋−-]\s*\d+(?:\.\d+)?%)/g, (m) => stash(`<span class="rt-num is-mult">${m}</span>`))
      .replace(/([+＋]\s*\d+\s*(?:点)?(?:攻击|攻))/g, (m) => stash(`<span class="rt-num is-atk">${m}</span>`))
      .replace(/永久/g, () => stash('<span class="rt-perm">永久</span>'));

    // 6) Restore stashed tags and notes
    h = h.replace(/\u0001T(\d+)\u0002/g, (_, i) => tagStash[Number(i)]);
    h = h.replace(/\u0001N(\d+)\u0002/g, (_, i) => noteStash[Number(i)]);
    return h;
  }

  function richText(s) {
    const str = String(s || '');
    if (!str) return '';
    // Split into clean visual lines when a period is followed by a second trigger clause
    const splitRe = /。(?=\s*(?:站\s*[123]\s*号位|在场或在手时|回合末在手|回合末|回合开始|开打时|出手时|命中后|行动后|在手时|在场时|被吞噬或退场时|被弃时|退场时))/;
    const parts = str.split(splitRe).map((p) => p.trim()).filter(Boolean);
    if (parts.length <= 1) return _richTextSegment(str);
    return parts.map((p, idx) => `<span class="rt-seg">${_richTextSegment(idx < parts.length - 1 ? `${p}。` : p)}</span>`).join('');
  }

  function renderKeywordNotes(text) {
    if (!text) return '';
    const src = String(text);
    const hits = KEYWORD_DEFS.filter((k) => src.includes(k.key));
    if (!hits.length) return '';
    return `<div class="kw-notes">${hits.map((k) => `<div class="kw-note-row"><span class="kw-badge ${k.cls}">${k.key}</span><span>${k.note}</span></div>`).join('')}</div>`;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pxIcon(kind, cls = '') {
    const c = `v15-px-ico ${cls}`.trim();
    if (kind === 'atk') {
      return `<svg class="${c}" viewBox="0 0 8 8" shape-rendering="crispEdges"><rect x="6" y="0" width="2" height="2" fill="#fff9d6"/><rect x="5" y="1" width="2" height="2" fill="#ffe266"/><rect x="4" y="2" width="2" height="2" fill="#ffe266"/><rect x="3" y="3" width="2" height="2" fill="#ffd24c"/><rect x="1" y="4" width="3" height="1" fill="#d48c1d"/><rect x="2" y="5" width="2" height="2" fill="#d48c1d"/><rect x="0" y="6" width="2" height="2" fill="#ffe266"/></svg>`;
    }
    if (kind === 'shield') {
      return `<svg class="${c}" viewBox="0 0 8 8" shape-rendering="crispEdges"><rect x="1" y="0" width="6" height="5" fill="#3b82f6"/><rect x="2" y="1" width="4" height="4" fill="#7be8ff"/><rect x="2" y="1" width="1" height="3" fill="#ffffff"/><rect x="2" y="5" width="4" height="2" fill="#3b82f6"/><rect x="3" y="7" width="2" height="1" fill="#2563eb"/></svg>`;
    }
    if (kind === 'poison') {
      return `<svg class="${c}" viewBox="0 0 8 8" shape-rendering="crispEdges"><rect x="3" y="0" width="2" height="2" fill="#34d399"/><rect x="2" y="2" width="4" height="4" fill="#22c55e"/><rect x="1" y="3" width="6" height="3" fill="#4ade80"/><rect x="2" y="3" width="2" height="2" fill="#bbf7d0"/><rect x="2" y="6" width="4" height="2" fill="#16a34a"/></svg>`;
    }
    if (kind === 'gold') {
      return `<svg class="${c}" viewBox="0 0 8 8" shape-rendering="crispEdges"><rect x="2" y="0" width="4" height="8" fill="#d48c1d"/><rect x="1" y="1" width="6" height="6" fill="#ffe266"/><rect x="2" y="1" width="2" height="2" fill="#fff9d6"/><rect x="3" y="2" width="2" height="4" fill="#b4690e"/></svg>`;
    }
    if (kind === 'hit') {
      return `<svg class="${c}" viewBox="0 0 8 8" shape-rendering="crispEdges"><rect x="4" y="0" width="2" height="2" fill="#fff9d6"/><rect x="3" y="2" width="3" height="2" fill="#ffe266"/><rect x="1" y="3" width="5" height="2" fill="#ffffff"/><rect x="2" y="5" width="3" height="2" fill="#ffe266"/><rect x="1" y="7" width="2" height="1" fill="#ffd24c"/></svg>`;
    }
    if (kind === 'orb') {
      return `<svg class="${c}" viewBox="0 0 8 8" shape-rendering="crispEdges"><rect x="3" y="0" width="2" height="1" fill="#b4f0ff"/><rect x="2" y="1" width="4" height="2" fill="#6be5ff"/><rect x="1" y="3" width="6" height="2" fill="#38bdf8"/><rect x="2" y="2" width="2" height="2" fill="#ffffff"/><rect x="2" y="5" width="4" height="2" fill="#0284c7"/><rect x="3" y="7" width="2" height="1" fill="#0369a1"/></svg>`;
    }
    if (kind === 'play') {
      return `<svg class="${c}" viewBox="0 0 8 8" shape-rendering="crispEdges"><rect x="1" y="1" width="2" height="6" fill="#fff6d6"/><rect x="3" y="2" width="2" height="4" fill="#ffe266"/><rect x="5" y="3" width="2" height="2" fill="#ffd24c"/></svg>`;
    }
    if (kind === 'check') {
      return `<svg class="${c}" viewBox="0 0 8 8" shape-rendering="crispEdges"><rect x="6" y="1" width="2" height="2" fill="#a7f3d0"/><rect x="5" y="2" width="2" height="2" fill="#7ef28a"/><rect x="4" y="3" width="2" height="2" fill="#4ade80"/><rect x="3" y="4" width="2" height="2" fill="#4ade80"/><rect x="1" y="3" width="2" height="2" fill="#7ef28a"/><rect x="2" y="5" width="2" height="2" fill="#22c55e"/></svg>`;
    }
    if (kind === 'cloud') {
      return `<svg class="${c}" viewBox="0 0 8 8" shape-rendering="crispEdges"><rect x="2" y="2" width="4" height="2" fill="#a5f3fc"/><rect x="1" y="3" width="6" height="3" fill="#6be5ff"/><rect x="2" y="3" width="2" height="1" fill="#ffffff"/></svg>`;
    }
    return '';
  }

  function renderCardTierOrnament(tier, w = 78, h = 104) {
    const border = tier === 'SSS' ? `<div class="v15-b-border"></div>` : '';
    const holo = (tier === 'S' || tier === 'SSS') ? `<div class="v15-b-holo"></div>` : '';
    const spec = tier === 'C' ? '' : `<div class="v15-b-specular"></div>`;
    return `
      ${border}
      <div class="v15-card-window">
        <canvas class="v15-card-fx-canvas" width="${w}" height="${h}" data-fx="${tier}"></canvas>
        ${holo}
        ${spec}
      </div>
    `;
  }

  class V14App {
    constructor() {
      this.stage = $('stage');
      this.transition = new MT.SceneTransition($('scene-transition'));
      this.audio = window.MT.audio || window.MT.sfx;
      this.sprites = window.MT.sprites;
      this.vfx = window.MT.vfx;
      this.meta = M.manager;
      this.tap = T ? T.bridge : null;
      if (this.tap) {
        this.tap.onSyncStatusChange = (txt) => {
          const el = $('meta-sync-badge');
          if (el) el.textContent = `${txt}`;
        };
      }

      this.battleStage = new window.MT.V14BattleStage($('battle-canvas'));
      this.altarBg = null; // Retired v13 tabletop canvas; #altar-bg-canvas is exclusively owned by TavernShopStage
      this.tavernShopStage = window.MT.TavernShopStage ? new window.MT.TavernShopStage($('altar-bg-canvas'), this.sprites) : null;
      this.packCeremonyFX = window.MT.PackCeremonyFX ? new window.MT.PackCeremonyFX($('pack-fx-canvas'), this.vfx) : null;
      if (this.tavernShopStage) this.tavernShopStage.bgProvider = (biome) => this.battleStage.getUpperBgCanvas(biome);
      this.packReveal = window.MT.PackReveal ? new window.MT.PackReveal(this.stage, this.audio, this.sprites) : null;
      this.tutorial = window.MT.TutorialDirector ? new window.MT.TutorialDirector(this) : null;
      if (window.MT.tips) window.MT.tips.app = this;
      if (this.packReveal) {
        // while the reveal covers the camp, stop drawing everything underneath it
        this.packReveal.onOpen = () => {
          $('tavern-view').classList.add('under-overlay');
          if (this.tavernShopStage) this.tavernShopStage.stop();
        };
        this.packReveal.onClose = () => {
          $('tavern-view').classList.remove('under-overlay');
          if (this.tavernShopStage && this.run && this.run.phase === 'shop') this.tavernShopStage.start();
        };
      }
      this.titleRain = window.MT.TitleRainFX ? new window.MT.TitleRainFX($('title-fx-canvas'), this.sprites) : null;
      this.heroMusterStage = window.MT.HeroMusterStage ? new window.MT.HeroMusterStage(this.sprites, this.meta) : null;
      this.previewStudio = null;
      this.themeSanctumStage = window.MT.ThemeSanctumStage ? new window.MT.ThemeSanctumStage() : null;
      this._livePortraitRaf = 0;
      this._livePortraitEntries = [];

      this.run = null;
      this.battle = null;
      this.shop = null;
      this.busy = false;
      this.discardMode = false;
      this.discardPicks = new Set();
      this.swapSlotIdx = -1;
      this.selectedRelicUid = null;
      this.inspectedShopKey = null;
      this.activePackState = null;
      this.prepTab = 'heroes'; // 'heroes' | 'themes'
      this.previewHeroId = this.meta.data.selectedHeroId || 'hero_01';
      const initThemes = this.meta.previewRunThemes ? this.meta.previewRunThemes(this.previewHeroId).themes : ['discard'];
      this.previewThemeId = initThemes[0] || 'discard';
      this.codexFilterTheme = 'all';
      this.codexFilterKind = 'all';
      this.speed = 1;

      this.bindEvents();
      this.fitViewport();
      window.addEventListener('resize', () => this.fitViewport());
      window.addEventListener('orientationchange', () => setTimeout(() => this.fitViewport(), 120));
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', () => this.fitViewport());
      }
      if ($('btn-pg-dismiss')) {
        $('btn-pg-dismiss').onclick = () => {
          const pg = $('portrait-guard');
          if (pg) pg.classList.add('is-dismissed');
        };
      }
      this.boot();
    }

    async boot() {
      const preloader = $('boot-preloader');
      const barFill = $('boot-bar-fill');
      const stageTxt = $('boot-stage-text');
      const countEl = $('boot-count');
      const pctEl = $('boot-pct');

      const state = {
        portraitsDone: 0, portraitsTotal: (M && M.HEROES_META ? M.HEROES_META.length : 0),
        spritesDone: 0,   spritesTotal: 1,
        vfxDone: 0,       vfxTotal: 1,
        fontDone: 0,      fontTotal: 1
      };

      const renderProgress = () => {
        const total = Math.max(1, state.portraitsTotal + state.spritesTotal + state.vfxTotal + state.fontTotal);
        const done = Math.min(total, state.portraitsDone + state.spritesDone + state.vfxDone + state.fontDone);
        const pct = Math.min(100, Math.round((done / total) * 100));
        if (barFill) barFill.style.width = `${Math.max(4, pct)}%`;
        if (countEl) countEl.textContent = `${done} / ${total}`;
        if (pctEl) pctEl.textContent = `${pct}%`;
        if (stageTxt) {
          if (state.portraitsDone < state.portraitsTotal) {
            stageTxt.textContent = `预加载英雄立绘 (${state.portraitsDone}/${state.portraitsTotal})`;
          } else if (state.spritesDone < state.spritesTotal || state.vfxDone < state.vfxTotal) {
            stageTxt.textContent = '预加载战团单位与秘宝图集...';
          } else {
            stageTxt.textContent = '正在载入...';
          }
        }
      };

      renderProgress();

      // Retain decoded layered portrait Image references (bg + transparent character cutout) in memory
      this._preloadedPortraits = [];
      const preloadHeroPortraits = () => {
        const list = (M && M.HEROES_META) ? M.HEROES_META : [];
        const urls = [];
        for (const h of list) {
          if (!h) continue;
          if (h.portraitBg) urls.push(h.portraitBg);
          if (h.portraitChar) urls.push(h.portraitChar);
          else if (h.portrait) urls.push(h.portrait);
        }
        state.portraitsTotal = Math.max(1, urls.length);
        renderProgress();
        if (!urls.length) {
          state.portraitsDone = 1;
          renderProgress();
          return Promise.resolve();
        }
        return Promise.all(urls.map((url) => new Promise((resolve) => {
          const img = new Image();
          img.decoding = 'async';
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            state.portraitsDone++;
            renderProgress();
            resolve();
          };
          img.onload = () => {
            if (typeof img.decode === 'function') {
              img.decode().then(finish).catch(finish);
            } else {
              finish();
            }
          };
          img.onerror = finish;
          img.src = url;
          this._preloadedPortraits.push(img);
        })));
      };

      const preloadFonts = () => {
        if (!document.fonts || !document.fonts.ready) {
          state.fontDone = 1;
          renderProgress();
          return Promise.resolve();
        }
        return Promise.race([
          document.fonts.ready,
          new Promise((r) => setTimeout(r, 2500))
        ]).finally(() => {
          state.fontDone = 1;
          renderProgress();
        });
      };

      const preloadAll = Promise.all([
        preloadHeroPortraits(),
        preloadFonts(),
        this.sprites && this.sprites.load
          ? this.sprites.load((d, t) => {
              state.spritesDone = d;
              state.spritesTotal = Math.max(1, t);
              renderProgress();
            }).catch(() => {})
          : Promise.resolve().then(() => { state.spritesDone = 1; renderProgress(); }),
        this.vfx && this.vfx.load
          ? this.vfx.load((d, t) => {
              state.vfxDone = d;
              state.vfxTotal = Math.max(1, t);
              renderProgress();
            }).catch(() => {})
          : Promise.resolve().then(() => { state.vfxDone = 1; renderProgress(); })
      ]);

      try {
        // Hard 12s safety cap so flaky networks can never stall entry
        await Promise.race([
          preloadAll,
          new Promise((r) => setTimeout(r, 12000))
        ]);
      } catch (_) {}

      if (barFill) barFill.style.width = '100%';
      if (pctEl) pctEl.textContent = '100%';
      if (stageTxt) stageTxt.textContent = '准备就绪';

      this.meta.syncFromCloud(() => {
        if (this.run) return;
        this.updateTitleSavedSlot();
        if (!$('deck-select-modal').classList.contains('hidden')) this.renderPrepHall();
      });
      const isLocalDev = location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.protocol === 'file:';
      const link = new URLSearchParams(location.search);
      // TapTap 也可能从本地地址启动。只在显式调试时创建工坊和离屏画布。
      if (window.MT.PreviewStudio && (link.get('dev') === '1' || (isLocalDev && link.has('preview')))) {
        this.previewStudio = new window.MT.PreviewStudio(this);
        this.previewStudio.openLink(link);
      }
      const demo = isLocalDev ? link.get('demo') : null;
      if (demo === 'tiers') {
        this.launchTierShowcase();
      } else {
        this.showTitleScreen();
        const collection = isLocalDev && link.get('codex');
        if (collection && (collection === 'all' || Object.hasOwn(D.THEMES, collection)) && !link.has('preview')) {
          this.codexFilterTheme = collection;
          this.openCodexModal('codex');
          const id = link.get('card');
          const entry = Array.from($('rm-body').querySelectorAll('[data-frost-entry]'))
            .find(el => el.dataset.frostEntry === id);
          if (entry) {
            entry.scrollIntoView({ block: 'nearest' });
            entry.click();
          }
        }
      }

      if (preloader) {
        preloader.classList.add('is-done');
        setTimeout(() => preloader.classList.add('hidden'), 360);
      }
    }

    launchTierShowcase() {
      this.startNewRun('hero_01', true);
      const b = this.battle;
      if (!b) return;
      const pool = D.SHOP_HEROES || [];
      const pick = (tier, idx = 0) => {
        const list = pool.filter((h) => h.tier === tier);
        return (list[idx] || list[0] || {}).id;
      };
      const a1 = pick('A', 0) || 'c_shadow_follow';
      const a2 = pick('A', 1) || a1;
      const s1 = pick('S', 0) || 'c_lone_wolf';
      const s2 = pick('S', 1) || s1;
      const sss1 = pick('SSS', 0) || 'c_grand_drummer';
      const sss2 = pick('SSS', 1) || sss1;

      // Full 5-tier ladder (C / B / A / S / SSS) side-by-side in hand + (A / S / SSS) on bridge
      b.hand = ['st_blade', 'st_drummer', a1, s1, sss1].map((id) => D.makeHeroInstance(id));
      b.slots = [a2, s2, sss2].map((id) => D.makeHeroInstance(id));

      const rB = D.RELICS.find((r) => r.tier === 'B');
      const rS = D.RELICS.find((r) => r.tier === 'S');
      const rSSS = D.RELICS.find((r) => r.tier === 'SSS');
      this.run.relics = [rB, rS, rSSS].filter(Boolean).map((r) => D.makeRelicInstance(r));
      this.syncBattleUI();
    }

    bindInteractive3DTilt(el, maxY = 12, maxX = 10, resetOnLeave = true) {
      if (!el) return;
      el.onpointermove = (ev) => {
        if (el.classList.contains('dragging-centered') || el.classList.contains('in-slot') || el.classList.contains('sold')) return;
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        el._hoveringTilt = true;
        const nx = Math.max(-1, Math.min(1, ((ev.clientX - rect.left) / rect.width) * 2 - 1));
        const ny = Math.max(-1, Math.min(1, ((ev.clientY - rect.top) / rect.height) * 2 - 1));
        const ry = nx * maxY;
        const rx = -ny * maxX;
        el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
        el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
        el.style.setProperty('--mx', `${(50 + nx * 42).toFixed(1)}%`);
        el.style.setProperty('--my', `${(50 + ny * 42).toFixed(1)}%`);
        el.style.setProperty('--sh-x', `${(-ry * 0.75).toFixed(1)}px`);
        el.style.setProperty('--sh-y', `${(8 + rx * 0.55).toFixed(1)}px`);
      };
      el.onpointerleave = () => {
        el._hoveringTilt = false;
        if (resetOnLeave) {
          el.style.setProperty('--rx', '0deg');
          el.style.setProperty('--ry', '0deg');
          el.style.setProperty('--mx', '50%');
          el.style.setProperty('--my', '35%');
          el.style.setProperty('--sh-x', '0px');
          el.style.setProperty('--sh-y', '4px');
        }
      };
    }

    _getCleanCardBaseCanvas(kind, W, H, cx, cy) {
      if (!this._cleanCardBaseCache) this._cleanCardBaseCache = new Map();
      const key = `aurora_clean:${kind}:${W}x${H}`;
      const hit = this._cleanCardBaseCache.get(key);
      if (hit) return hit;

      const off = document.createElement('canvas');
      off.width = W;
      off.height = H;
      const c = off.getContext('2d');
      if (!c) return off;

      if (kind === 'S') {
        // S · 曜金神辉（去掉四角 + 号）
        const bg = c.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#120902');
        bg.addColorStop(0.48, '#2d1805');
        bg.addColorStop(1, '#0a0501');
        c.fillStyle = bg;
        c.fillRect(0, 0, W, H);

        const glow = c.createRadialGradient(cx, cy, 4, cx, cy, 42);
        glow.addColorStop(0, 'rgba(255, 238, 156, 0.68)');
        glow.addColorStop(0.44, 'rgba(242, 168, 38, 0.36)');
        glow.addColorStop(0.80, 'rgba(136, 78, 10, 0.14)');
        glow.addColorStop(1, 'rgba(18, 9, 2, 0)');
        c.fillStyle = glow;
        c.fillRect(0, 0, W, H);

        this._cleanCardBaseCache.set(key, off);
        return off;
      }

      // C / B / A · 阶梯极光带（Sea of Stars 16-bit 像素极光色带：S 形斜向深宝石色阶 + 4x4 Bayer 像素抖动，无 + 号）
      const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      const ramps = {
        C: [[9, 11, 18], [13, 16, 27], [19, 24, 38], [26, 33, 52], [35, 44, 68], [46, 58, 88]],
        B: [[4, 10, 22], [7, 19, 38], [11, 33, 64], [17, 50, 94], [25, 72, 130], [36, 98, 168]],
        A: [[7, 2, 16], [15, 5, 33], [27, 10, 56], [44, 16, 88], [64, 24, 122], [88, 34, 158]]
      };
      const ramp = ramps[kind] || ramps.B;
      const cap = kind === 'C' ? 3.4 : kind === 'B' ? 4.4 : 4.8;
      const img = c.createImageData(W, H);
      const data = img.data;

      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const nx = (x - cx) / 42;
          const ny = (y - cy) / 54;
          const vig = Math.max(0, 1 - (nx * nx + ny * ny) * 0.72);
          const wave1 = Math.sin(x * 0.085 + y * 0.052) * 0.5 + 0.5;
          const wave2 = Math.cos(x * 0.045 - y * 0.078 + 0.8) * 0.5 + 0.5;
          const vc = Math.max(0, Math.min(0.999, vig * (0.28 + wave1 * 0.42 + wave2 * 0.30)));
          const sc = vc * cap;
          const idx = Math.floor(sc);
          const frac = sc - idx;
          const bayer = (BAYER4[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
          const rgb = ramp[Math.min(ramp.length - 1, idx + (frac > bayer ? 1 : 0))];
          const p = (y * W + x) * 4;
          data[p] = rgb[0];
          data[p + 1] = rgb[1];
          data[p + 2] = rgb[2];
          data[p + 3] = 255;
        }
      }

      c.putImageData(img, 0, 0);
      this._cleanCardBaseCache.set(key, off);
      return off;
    }

    _paintCleanPixelCardStage(ctx, kind, W, H, cx, cy, t, dt, pts) {
      // 1) Blit cached stepped-aurora pixel base (zero per-frame allocations!)
      ctx.drawImage(this._getCleanCardBaseCanvas(kind, W, H, cx, cy), 0, 0);

      const stepPts = (spd) => {
        if (!pts) return;
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          p.y += p.vy * dt * spd;
          p.x += p.vx * dt * spd;
          if (p.y < -4) { p.y = H + 3; p.x = 4 + Math.random() * (W - 8); }
          if (p.x < 2) p.x += W - 4;
          if (p.x >= W - 2) p.x -= W - 4;
        }
      };

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      if (kind === 'C') {
        const ringA = 0.18 + 0.08 * Math.sin(t * 2.0);
        ctx.fillStyle = `rgba(198, 216, 250, ${ringA.toFixed(3)})`;
        for (let s = 0; s < 20; s++) {
          const a = (s / 20) * Math.PI * 2 + t * 0.25;
          ctx.fillRect(Math.round(cx + Math.cos(a) * 18), Math.round((cy + 9) + Math.sin(a) * 5.5), 1, 1);
        }

        stepPts(0.8);
        if (pts) {
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i];
            const ix = Math.round(p.x), iy = Math.round(p.y);
            const tw = 0.28 + 0.62 * (0.5 + 0.5 * Math.sin(t * 2.6 + p.ph));
            ctx.fillStyle = `rgba(204, 220, 250, ${(tw * 0.80).toFixed(2)})`;
            ctx.fillRect(ix, iy, 1, 1);
          }
        }
      } else if (kind === 'B') {
        const orbitY = cy + 7;
        for (let rIdx = 0; rIdx < 2; rIdx++) {
          const prog = (t * 0.48 + rIdx * 0.5) % 1;
          const rx = 10 + prog * 16;
          const ry = 3.2 + prog * 5.4;
          const alpha = Math.sin(prog * Math.PI) * 0.52;
          ctx.fillStyle = `rgba(156, 234, 255, ${alpha.toFixed(3)})`;
          for (let s = 0; s < 28; s++) {
            const a = (s / 28) * Math.PI * 2 + prog * 0.6;
            ctx.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(orbitY + Math.sin(a) * ry), 1, 1);
          }
        }
        for (let k = 0; k < 4; k++) {
          const ang = t * 0.75 + (k / 4) * Math.PI * 2;
          const depth = Math.sin(ang);
          const ox = Math.round(cx + Math.cos(ang) * 23);
          const oy = Math.round(orbitY + depth * 7.2);
          const sz = depth > 0 ? 2 : 1;
          ctx.fillStyle = `rgba(228, 250, 255, ${(depth > 0 ? 0.85 : 0.35).toFixed(2)})`;
          ctx.fillRect(ox, oy, sz, sz);
        }

        stepPts(1.0);
        if (pts) {
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i];
            const ix = Math.round(p.x + Math.sin(t * 1.8 + p.ph) * 2.0);
            const iy = Math.round(p.y);
            const tw = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * 3.4 + p.ph));
            ctx.fillStyle = `rgba(72, 178, 248, ${(tw * 0.45).toFixed(2)})`;
            ctx.fillRect(ix, iy + 2, 1, 2);
            ctx.fillStyle = tw > 0.75 ? `rgba(228, 250, 255, ${tw.toFixed(2)})` : `rgba(148, 232, 255, ${(tw * 0.90).toFixed(2)})`;
            ctx.fillRect(ix, iy, p.s, p.s);
          }
        }
      } else if (kind === 'A') {
        const cosT = 0.951, sinT = -0.309;
        const orbitY = cy + 5;
        ctx.fillStyle = 'rgba(222, 152, 255, 0.36)';
        for (let s = 0; s < 32; s++) {
          const a = (s / 32) * Math.PI * 2;
          const ex = Math.cos(a) * 25.5;
          const ey = Math.sin(a) * 8.2;
          ctx.fillRect(Math.round(cx + ex * cosT - ey * sinT), Math.round(orbitY + ex * sinT + ey * cosT), 1, 1);
        }
        for (let k = 0; k < 6; k++) {
          const ang = t * 0.95 + (k / 6) * Math.PI * 2;
          const ex = Math.cos(ang) * 25.5;
          const ey = Math.sin(ang) * 8.2;
          const depth = Math.sin(ang);
          const ox = Math.round(cx + ex * cosT - ey * sinT);
          const oy = Math.round(orbitY + ex * sinT + ey * cosT);
          const a = depth > 0 ? 0.92 : 0.36;
          const sz = depth > 0 ? 2 : 1;
          ctx.fillStyle = k % 2 === 0 ? `rgba(250, 224, 255, ${a.toFixed(2)})` : `rgba(206, 118, 255, ${a.toFixed(2)})`;
          ctx.fillRect(ox - (sz >> 1), oy - (sz >> 1), sz, sz);
        }

        stepPts(1.08);
        if (pts) {
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i];
            const ix = Math.round(p.x + Math.sin(t * 2.0 + p.ph) * 2.2);
            const iy = Math.round(p.y);
            const tw = 0.46 + 0.54 * (0.5 + 0.5 * Math.sin(t * 3.8 + p.ph));
            ctx.fillStyle = `rgba(168, 64, 242, ${(tw * 0.48).toFixed(2)})`;
            ctx.fillRect(ix, iy + 2, p.s, 2);
            ctx.fillStyle = tw > 0.78 ? `rgba(252, 236, 255, ${tw.toFixed(2)})` : `rgba(218, 140, 255, ${(tw * 0.90).toFixed(2)})`;
            ctx.fillRect(ix, iy, p.s, p.s);
          }
        }
      } else {
        // S · 曜金神辉（全部星点改纯方块像素，去掉 + 号）
        for (let k = 0; k < 3; k++) {
          const x0 = cx - 22 + k * 19 + Math.sin(t * 0.65 + k * 1.9) * 4;
          const a = 0.09 + 0.05 * Math.sin(t * 1.4 + k);
          ctx.fillStyle = `rgba(255, 224, 118, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(x0, 0);
          ctx.lineTo(x0 + 8, 0);
          ctx.lineTo(x0 + 16, H);
          ctx.lineTo(x0 + 5, H);
          ctx.closePath();
          ctx.fill();
        }

        const orbitY = cy + 6;
        ctx.fillStyle = 'rgba(255, 226, 128, 0.34)';
        for (let s = 0; s < 36; s++) {
          const a = (s / 36) * Math.PI * 2;
          ctx.fillRect(Math.round(cx + Math.cos(a) * 26), Math.round(orbitY + Math.sin(a) * 8.5), 1, 1);
        }
        for (let k = 0; k < 8; k++) {
          const ang = -t * 1.05 + (k / 8) * Math.PI * 2;
          const depth = Math.sin(ang);
          const ox = Math.round(cx + Math.cos(ang) * 26);
          const oy = Math.round(orbitY + depth * 8.5);
          const a = depth > 0 ? 0.95 : 0.38;
          const sz = depth > 0 ? 2 : 1;
          ctx.fillStyle = k % 2 === 0 ? `rgba(255, 248, 210, ${a.toFixed(2)})` : `rgba(255, 192, 64, ${a.toFixed(2)})`;
          ctx.fillRect(ox - (sz >> 1), oy - (sz >> 1), sz, sz);
        }

        stepPts(1.2);
        if (pts) {
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i];
            const ix = Math.round(p.x + Math.sin(t * 2.2 + p.ph) * 2.5);
            const iy = Math.round(p.y);
            const tw = 0.50 + 0.50 * (0.5 + 0.5 * Math.sin(t * 4.2 + p.ph));
            ctx.fillStyle = `rgba(242, 152, 28, ${(tw * 0.52).toFixed(2)})`;
            ctx.fillRect(ix, iy + 2, p.s, 2);
            ctx.fillStyle = tw > 0.78 ? `rgba(255, 252, 224, ${tw.toFixed(2)})` : `rgba(255, 214, 86, ${(tw * 0.92).toFixed(2)})`;
            ctx.fillRect(ix, iy, p.s, p.s);
          }
        }
      }

      ctx.restore();
    }

    startCardFxLoop() {
      if (this._cardFxRaf) return;
      const initParticles = (canvas, kind) => {
        if (canvas._fxInit) return;
        canvas._fxInit = true;
        const countMap = { C: 8, B: 12, A: 16, S: 20, SSS: 28 };
        const n = countMap[kind] || 12;
        canvas._pts = Array.from({ length: n }, () => ({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          vx: kind === 'SSS' ? 16 + Math.random() * 24
            : kind === 'C' ? (Math.random() - 0.5) * 1.6
            : (Math.random() - 0.5) * 5,
          vy: kind === 'C' ? -(1.5 + Math.random() * 2.5)
            : kind === 'B' ? -(4 + Math.random() * 6)
            : kind === 'A' ? -(8 + Math.random() * 11)
            : kind === 'S' ? -(10 + Math.random() * 14)
            : -(14 + Math.random() * 26),
          s: kind === 'C' ? 1 : (Math.random() < 0.35 ? 2 : 1),
          ph: Math.random() * Math.PI * 2
        }));
      };
      let lastTs = performance.now();
      let lastDrawTs = 0;
      const gateKey = {};
      let canvases = [];
      let tiltCards = [];
      let listAt = 0;
      const tick = (now) => {
        if (document.hidden) {
          lastTs = now;
          this._cardFxRaf = requestAnimationFrame(tick);
          return;
        }
        if (window.MT.SHOGUN_UI && (now - lastDrawTs < 40)) {
          this._cardFxRaf = requestAnimationFrame(tick);
          return;
        }
        if (window.MT.perf && !window.MT.perf.gate(gateKey, 'fx')) { this._cardFxRaf = requestAnimationFrame(tick); return; }
        lastDrawTs = now;
        const dt = Math.min(0.06, (now - lastTs) / 1000);
        lastTs = now;
        const t = now * 0.001;
        // re-scan the DOM a few times per second instead of every frame
        if (now - listAt > 500 || canvases.some((c) => !c.isConnected)) {
          listAt = now;
          canvases = [...document.querySelectorAll('.v15-card-fx-canvas')].filter((c) => !c.closest('.hidden'));
          // idle wobble is decorative: in SHOGUN_UI only S/SSS float gently (cuts continuous drop-shadow repaints!)
          const tiltSel = window.MT.SHOGUN_UI
            ? '.v14-card-tier-S, .v14-card-tier-SSS'
            : '.v14-card-tier-A, .v14-card-tier-S, .v14-card-tier-SSS, .v15-idle-tilt';
          tiltCards = (window.MT.perf && window.MT.perf.low) ? [] : [...document.querySelectorAll(tiltSel)].filter((c) => !c.closest('.pr-root, .swap-fx-layer, .hidden'));
        }
        if (!canvases.length && !tiltCards.length && !document.querySelector('.v15-card-fx-canvas')) {
          this._cardFxRaf = 0;
          return;
        }

        // 1) 5-Tier Card VFX Painter (supports 'eclipse' + 3 alternate themes: 'glass' | 'tarot' | 'gem')
        canvases.forEach((cv) => {
          const kind = cv.dataset.fx;
          const ctx = cv.getContext('2d');
          if (!ctx) return;
          initParticles(cv, kind);
          const W = cv.width;
          const H = cv.height;
          ctx.clearRect(0, 0, W, H);
          const cx = Math.round(W * 0.5);
          const cy = Math.round(H * 0.40);

          const hostTheme = cv.closest('[data-card-theme]');
          const cardTheme = (hostTheme && hostTheme.dataset.cardTheme) || document.documentElement.dataset.cardTheme || 'eclipse_tarot';
          if (window.MT.SHOGUN_UI && cardTheme === 'eclipse_tarot' && kind !== 'SSS') {
            this._paintCleanPixelCardStage(ctx, kind, W, H, cx, cy, t, dt, cv._pts);
            return;
          }
          if (cardTheme !== 'eclipse' && window.MT && window.MT.paintAltCardTheme) {
            if (window.MT.paintAltCardTheme(cardTheme, ctx, kind, W, H, cx, cy, t, dt, cv._pts)) return;
          }

          if (kind === 'C') {
            // Stage 1: Refined Slate Night — soft lunar mist backlight + quiet silver starlight
            const bg = ctx.createLinearGradient(0, 0, 0, H);
            bg.addColorStop(0, '#1a2033');
            bg.addColorStop(0.54, '#111524');
            bg.addColorStop(1, '#080a13');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, W, H);

            // Soft cool-silver lunar mist behind sprite (gives depth without competing with B/A/S)
            const mist = ctx.createRadialGradient(cx, cy, 2, cx, cy, 32);
            const mA = 0.22 + Math.sin(t * 1.5) * 0.04;
            mist.addColorStop(0, `rgba(186, 204, 236, ${mA.toFixed(3)})`);
            mist.addColorStop(0.55, 'rgba(98, 118, 158, 0.08)');
            mist.addColorStop(1, 'rgba(20, 26, 44, 0)');
            ctx.fillStyle = mist;
            ctx.fillRect(0, 0, W, H);

            // Subtle faint horizon band
            const hBand = ctx.createLinearGradient(0, H * 0.52, 0, H * 0.72);
            hBand.addColorStop(0, 'rgba(130, 152, 194, 0)');
            hBand.addColorStop(0.5, 'rgba(130, 152, 194, 0.07)');
            hBand.addColorStop(1, 'rgba(130, 152, 194, 0)');
            ctx.fillStyle = hBand;
            ctx.fillRect(0, H * 0.52, W, H * 0.20);

            // Quiet twinkling silver star points
            cv._pts.forEach((p) => {
              p.y += p.vy * dt;
              p.x += p.vx * dt;
              if (p.y < -2) { p.y = H + 2; p.x = Math.random() * W; }
              if (p.x < 0) p.x += W;
              if (p.x >= W) p.x -= W;
              const tw = 0.28 + 0.56 * (0.5 + 0.5 * Math.sin(t * 2.2 + p.ph));
              ctx.fillStyle = `rgba(210, 224, 246, ${tw.toFixed(2)})`;
              ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
            });
          } else if (kind === 'B') {
            // Stage 2: Sleek Sapphire Frost-Crystal — soft slanted prism beams + subtle frost-diamond aura + starlight
            const bg = ctx.createLinearGradient(0, 0, 0, H);
            bg.addColorStop(0, '#0c2748');
            bg.addColorStop(0.54, '#081832');
            bg.addColorStop(1, '#040b18');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, W, H);

            // Subtle slanted sapphire prism light beams drifting across card
            ctx.save();
            const beamShift = Math.sin(t * 0.9) * 5;
            const b1 = ctx.createLinearGradient(0, 0, W, H);
            b1.addColorStop(0, 'rgba(98, 214, 255, 0)');
            b1.addColorStop(0.45, 'rgba(116, 224, 255, 0.13)');
            b1.addColorStop(0.58, 'rgba(210, 248, 255, 0.08)');
            b1.addColorStop(1, 'rgba(98, 214, 255, 0)');
            ctx.fillStyle = b1;
            ctx.beginPath();
            ctx.moveTo(W * 0.12 + beamShift, 0);
            ctx.lineTo(W * 0.44 + beamShift, 0);
            ctx.lineTo(W * 0.88 + beamShift, H);
            ctx.lineTo(W * 0.54 + beamShift, H);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            // Soft volumetric sapphire-ice backlight behind hero
            const centerGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 38);
            const cPulse = 0.42 + Math.sin(t * 2.2) * 0.07;
            centerGlow.addColorStop(0, `rgba(148, 232, 255, ${cPulse.toFixed(3)})`);
            centerGlow.addColorStop(0.48, 'rgba(56, 158, 238, 0.22)');
            centerGlow.addColorStop(1, 'rgba(8, 24, 52, 0)');
            ctx.fillStyle = centerGlow;
            ctx.fillRect(0, 0, W, H);

            // Subtle breathing frost-crystal diamond outline behind hero (sleek geometric precursor to A's rune arcs)
            const dr = 17.5 + Math.sin(t * 2.0) * 1.0;
            ctx.save();
            ctx.strokeStyle = 'rgba(168, 236, 255, 0.36)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(cx, cy - dr);
            ctx.lineTo(cx + dr * 0.82, cy);
            ctx.lineTo(cx, cy + dr);
            ctx.lineTo(cx - dr * 0.82, cy);
            ctx.closePath();
            ctx.stroke();
            ctx.restore();

            // Gently drifting sapphire-white frost motes & crisp 3px cross glints
            cv._pts.forEach((p, idx) => {
              p.y += p.vy * dt;
              p.x += (p.vx + Math.sin(t * 1.6 + p.ph) * 3.5) * dt;
              if (p.y < -3) { p.y = H + 2; p.x = Math.random() * W; }
              if (p.x < 0) p.x += W;
              if (p.x >= W) p.x -= W;
              const tw = 0.40 + 0.60 * (0.5 + 0.5 * Math.sin(t * 3.2 + p.ph));
              const ix = Math.round(p.x), iy = Math.round(p.y);
              ctx.fillStyle = tw > 0.80 ? `rgba(232, 252, 255, ${tw.toFixed(2)})` : `rgba(116, 212, 255, ${(tw * 0.9).toFixed(2)})`;
              if (idx % 4 === 0 && tw > 0.68) {
                ctx.fillRect(ix - 1, iy, 3, 1);
                ctx.fillRect(ix, iy - 1, 1, 3);
              } else {
                ctx.fillRect(ix, iy, p.s, p.s);
              }
            });
          } else if (kind === 'A') {
            // Stage 3: Royal Amethyst Nebula + Segmented Rotating Arcane Rune Ring + Violet Starlight
            const bg = ctx.createLinearGradient(0, 0, 0, H);
            bg.addColorStop(0, '#230a3d');
            bg.addColorStop(0.50, '#321157');
            bg.addColorStop(1, '#110520');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, W, H);

            // Soft diagonal amethyst nebula sweep
            ctx.save();
            const neb = ctx.createLinearGradient(0, 0, W, H);
            neb.addColorStop(0, 'rgba(188, 98, 255, 0.04)');
            neb.addColorStop(0.5, 'rgba(224, 134, 255, 0.16)');
            neb.addColorStop(1, 'rgba(118, 44, 212, 0.04)');
            ctx.fillStyle = neb;
            ctx.fillRect(0, 0, W, H);
            ctx.restore();

            // Rich royal-violet backlight glow behind hero
            const ag = ctx.createRadialGradient(cx, cy, 4, cx, cy, 42);
            const aPulse = 0.62 + Math.sin(t * 2.5) * 0.10;
            ag.addColorStop(0, `rgba(242, 188, 255, ${aPulse.toFixed(3)})`);
            ag.addColorStop(0.42, 'rgba(176, 82, 248, 0.36)');
            ag.addColorStop(0.76, 'rgba(98, 32, 178, 0.14)');
            ag.addColorStop(1, 'rgba(22, 6, 42, 0)');
            ctx.fillStyle = ag;
            ctx.fillRect(0, 0, W, H);

            // Segmented rotating arcane rune arcs (4 graceful broken arcs instead of plain solid circle!)
            ctx.save();
            ctx.strokeStyle = 'rgba(242, 200, 255, 0.72)';
            ctx.lineWidth = 1.4;
            for (let k = 0; k < 4; k++) {
              const start = (k * Math.PI) / 2 + t * 0.42;
              ctx.beginPath();
              ctx.arc(cx, cy, 21.5, start, start + 0.92);
              ctx.stroke();
            }
            // Counter-rotating inner dashed rune halo
            ctx.strokeStyle = 'rgba(196, 126, 255, 0.46)';
            ctx.lineWidth = 1;
            for (let k = 0; k < 6; k++) {
              const start = (k * Math.PI) / 3 - t * 0.35;
              ctx.beginPath();
              ctx.arc(cx, cy, 16.5, start, start + 0.55);
              ctx.stroke();
            }
            ctx.restore();

            // 6 orbiting bright amethyst crystal star-glints
            for (let i = 0; i < 6; i++) {
              const ang = (i / 6) * Math.PI * 2 + t * 0.55;
              const rx = Math.round(cx + Math.cos(ang) * 23.5);
              const ry = Math.round(cy + Math.sin(ang) * 23.5);
              ctx.fillStyle = i % 2 === 0 ? '#fceeff' : '#d286ff';
              ctx.fillRect(rx - 1, ry, 3, 1);
              ctx.fillRect(rx, ry - 1, 1, 3);
            }

            // Rising amethyst starlight motes
            cv._pts.forEach((p) => {
              p.y += p.vy * dt;
              p.x += (Math.sin(t * 2.2 + p.ph) * 6) * dt;
              if (p.y < -3) { p.y = H + 2; p.x = Math.random() * W; }
              if (p.x < 0) p.x += W;
              if (p.x >= W) p.x -= W;
              const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 4.2 + p.ph));
              ctx.fillStyle = tw > 0.78 ? `rgba(252, 238, 255, ${tw.toFixed(2)})` : `rgba(214, 140, 255, ${(tw * 0.92).toFixed(2)})`;
              ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
            });
          } else if (kind === 'S') {
            // Stage 4: Full-Art Imperial Golden Annular Eclipse + Rotating Volumetric Sunburst Rays!
            const bg = ctx.createLinearGradient(0, 0, 0, H);
            bg.addColorStop(0, '#3d2606');
            bg.addColorStop(0.45, '#241404');
            bg.addColorStop(1, '#0e0702');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, W, H);

            // Rotating volumetric golden god-rays reaching full card edges!
            ctx.save();
            ctx.translate(cx, cy);
            const rayCount = 10;
            for (let i = 0; i < rayCount; i++) {
              const ang = (i / rayCount) * Math.PI * 2 + t * 0.24;
              const rayA = 0.10 + 0.06 * Math.sin(t * 2.4 + i * 1.3);
              ctx.fillStyle = `rgba(255, 224, 118, ${rayA.toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.lineTo(Math.cos(ang - 0.14) * 78, Math.sin(ang - 0.14) * 78);
              ctx.lineTo(Math.cos(ang + 0.14) * 78, Math.sin(ang + 0.14) * 78);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();

            // Radiant golden eclipse aura
            const sg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 46);
            const sPulse = 0.78 + Math.sin(t * 3.0) * 0.12;
            sg.addColorStop(0, `rgba(255, 244, 182, ${sPulse.toFixed(3)})`);
            sg.addColorStop(0.42, 'rgba(255, 192, 58, 0.48)');
            sg.addColorStop(0.78, 'rgba(184, 110, 16, 0.18)');
            sg.addColorStop(1, 'rgba(28, 14, 2, 0)');
            ctx.fillStyle = sg;
            ctx.fillRect(0, 0, W, H);

            // Large Golden Annular Eclipse Halo (r = 22, clearly frames the entire hero!)
            ctx.strokeStyle = '#fff5c8';
            ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.arc(cx, cy, 21.5, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = 'rgba(255, 196, 64, 0.72)';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(cx, cy, 25.5, 0, Math.PI * 2); ctx.stroke();

            // 12 rhythmic golden pixel corona sparks around the ring
            for (let i = 0; i < 12; i++) {
              const ang = (i / 12) * Math.PI * 2 - t * 0.42;
              const dist = 23.5 + Math.sin(t * 3.8 + i * 1.7) * 2.4;
              const px = Math.round(cx + Math.cos(ang) * dist);
              const py = Math.round(cy + Math.sin(ang) * dist);
              ctx.fillStyle = i % 2 === 0 ? '#fff8d4' : '#ffbe3d';
              ctx.fillRect(px - 1, py - 1, 2, 2);
            }

            // Rising golden corona embers
            cv._pts.forEach((p) => {
              p.y += p.vy * dt * 1.25;
              p.x += (p.vx + Math.sin(t * 2.2 + p.ph) * 7) * dt;
              if (p.y < -3) { p.y = H + 2; p.x = Math.random() * W; }
              if (p.x < 0) p.x += W;
              if (p.x >= W) p.x -= W;
              const tw = 0.50 + 0.50 * (0.5 + 0.5 * Math.sin(t * 4.6 + p.ph));
              ctx.fillStyle = tw > 0.78 ? `rgba(255, 252, 226, ${tw.toFixed(2)})` : `rgba(255, 212, 84, ${(tw * 0.94).toFixed(2)})`;
              ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
            });
          } else if (kind === 'SSS') {
            // Stage 5: Pitch-black void sky with crimson eclipse horizon (original sleek Black Sun Storm!)
            const bg = ctx.createLinearGradient(0, 0, 0, H);
            bg.addColorStop(0, '#090208');
            bg.addColorStop(0.52, '#1d0512');
            bg.addColorStop(1, '#320718');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, W, H);

            const aura = ctx.createRadialGradient(cx, cy, 10, cx, cy, 38);
            aura.addColorStop(0, 'rgba(255, 232, 130, 0.94)');
            aura.addColorStop(0.32, 'rgba(255, 72, 112, 0.74)');
            aura.addColorStop(0.68, 'rgba(180, 18, 62, 0.30)');
            aura.addColorStop(1, 'rgba(40, 4, 18, 0)');
            ctx.fillStyle = aura;
            ctx.fillRect(0, 0, W, H);

            // Animated pixel solar flare tongues around the Black Sun
            for (let i = 0; i < 16; i++) {
              const ang = (i / 16) * Math.PI * 2 + t * 0.55;
              const flare = 14 + Math.sin(t * 5.2 + i * 1.9) * 3.5 + (i % 2 ? 2.5 : 0);
              const px = Math.round(cx + Math.cos(ang) * flare);
              const py = Math.round(cy + Math.sin(ang) * flare);
              ctx.fillStyle = i % 2 === 0 ? '#ffd966' : '#ff4d7a';
              ctx.fillRect(px - 1, py - 1, 2, 2);
              const px2 = Math.round(cx + Math.cos(ang) * (flare + 3));
              const py2 = Math.round(cy + Math.sin(ang) * (flare + 3));
              ctx.fillStyle = 'rgba(255, 76, 120, 0.65)';
              ctx.fillRect(px2, py2, 1, 1);
            }

            // Blazing eclipse rim + pitch-black void core
            ctx.fillStyle = '#fff0b0';
            ctx.beginPath();
            ctx.arc(cx, cy, 13.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ff3d6e';
            ctx.beginPath();
            ctx.arc(cx, cy, 12.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#070208';
            ctx.beginPath();
            ctx.arc(cx, cy, 11.2, 0, Math.PI * 2);
            ctx.fill();

            // Diagonal whipping crimson-gold ember storm
            cv._pts.forEach((p) => {
              p.x += p.vx * dt;
              p.y += p.vy * dt;
              if (p.y < -4 || p.x > W + 4) {
                if (Math.random() < 0.5) { p.x = Math.random() * W * 0.7; p.y = H + 2; }
                else { p.x = -2; p.y = H * 0.35 + Math.random() * H * 0.65; }
              }
              const ix = Math.round(p.x);
              const iy = Math.round(p.y);
              ctx.fillStyle = 'rgba(255, 58, 102, 0.65)';
              ctx.fillRect(ix - 2, iy + 2, 2, 1);
              ctx.fillStyle = p.s > 1 ? '#fff4c2' : '#ff8aa8';
              ctx.fillRect(ix, iy, p.s, p.s);
            });
          }
        });

        // 2) Organic Idle 3D Tilt + Glass Specular & Floating Hero Shadow (A gentle, S/SSS rich)
        tiltCards.forEach((card, idx) => {
          if (card._hoveringTilt || card.classList.contains('dragging-centered') || card.classList.contains('in-slot')) return;
          const isGentle = card.classList.contains('v14-card-tier-A') || card.classList.contains('v14-relic-chip') || card.classList.contains('v15-gentle-tilt');
          const ampY = isGentle ? 6.0 : 10.5;
          const ampX = isGentle ? 4.0 : 6.5;
          const phase = t * (isGentle ? 0.85 : 1.15) + idx * 1.65;
          const ry = Math.sin(phase) * ampY;
          const rx = Math.cos(phase * 0.85) * ampX;
          card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
          card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
          if (!window.MT.SHOGUN_UI) {
            const mx = 50 + Math.sin(phase) * 34;
            const my = 50 + Math.cos(phase * 0.85) * 28;
            card.style.setProperty('--mx', `${mx.toFixed(1)}%`);
            card.style.setProperty('--my', `${my.toFixed(1)}%`);
            card.style.setProperty('--sh-x', `${(-ry * 0.72).toFixed(1)}px`);
            card.style.setProperty('--sh-y', `${(8 + rx * 0.55).toFixed(1)}px`);
          }
        });

        this._cardFxRaf = requestAnimationFrame(tick);
      };
      this._cardFxRaf = requestAnimationFrame(tick);
    }

    fitViewport() {
      this.tutorial?.refresh(); // coalesced next frame, after safe-area and scale changes
      const vp = $('viewport');
      const vv = window.visualViewport;
      const rawW = Math.max(240, vv ? vv.width : window.innerWidth);
      const rawH = Math.max(160, vv ? vv.height : window.innerHeight);

      if (!window.MT.SHOGUN_UI) {
        const cs = vp ? window.getComputedStyle(vp) : null;
        const padX = cs ? (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) : 0;
        const padY = cs ? (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) : 0;
        const vw = Math.max(240, rawW - padX);
        const vh = Math.max(160, rawH - padY);
        const scale = Math.min(vw / 1280, vh / 720);
        this.stage.style.transform = `scale(${scale})`;
        this.stage.style.setProperty('--stage-scale', scale.toFixed(4));
        const isCompact = scale < 0.78 || vw < 1000 || vh < 520;
        this.stage.classList.toggle('mobile-compact', isCompact);
        document.documentElement.classList.toggle('mobile-compact', isCompact);
        return;
      }

      const probe = $('safe-area-probe');
      const pcs = probe ? window.getComputedStyle(probe) : null;
      let envT = pcs ? (parseFloat(pcs.paddingTop) || 0) : 0;
      let envR = pcs ? (parseFloat(pcs.paddingRight) || 0) : 0;
      let envB = pcs ? (parseFloat(pcs.paddingBottom) || 0) : 0;
      let envL = pcs ? (parseFloat(pcs.paddingLeft) || 0) : 0;

      // Optional URL simulation for QA (?sim_island=59)
      const qIsland = Number(new URLSearchParams(window.location.search).get('sim_island') || 0);
      if (qIsland > 0) {
        envL = Math.max(envL, qIsland);
        envR = Math.max(envR, qIsland);
      }

      // Hardware cutout & Dynamic Island guard: even if an embedded WebView reports env() = 0,
      // mobile landscape phones with punch-holes / Dynamic Island / curved corners need side clearance.
      const isTouchMobile = ((navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window) && Math.min(rawW, rawH) <= 560 && rawW > rawH;
      const minCutoutX = isTouchMobile ? 46 : 0;
      const reqL = Math.max(envL, minCutoutX);
      const reqR = Math.max(envR, minCutoutX);
      const reqT = Math.max(0, envT);
      const reqB = Math.min(envB, 14);

      // Scale against usable vertical height & full width so ultra-wide phones (19.5:9 ~ 21.5:9)
      // never lose vertical scale to horizontal Dynamic Island padding when natural pillarbox covers it!
      const availH = Math.max(160, rawH - reqT - reqB);
      const scale = Math.min(rawW / 1280, availH / 720);
      const renderedW = 1280 * scale;
      const renderedH = 720 * scale;
      const naturalSidePx = Math.max(0, (rawW - renderedW) / 2);
      const naturalVertPx = Math.max(0, (rawH - renderedH) / 2);

      // Any cutout overhang not already absorbed by the pure-black outer pillarbox becomes an inner HUD safe indent
      const safeStageL = Math.min(88, Math.ceil(Math.max(0, reqL - naturalSidePx) / scale));
      const safeStageR = Math.min(88, Math.ceil(Math.max(0, reqR - naturalSidePx) / scale));
      const safeStageT = Math.min(36, Math.ceil(Math.max(0, reqT - naturalVertPx) / scale));
      const safeStageB = Math.min(28, Math.ceil(Math.max(0, reqB - naturalVertPx) / scale));
      const shiftY = Math.round((reqT - reqB) * 0.5);

      this.stage.style.transform = shiftY !== 0 ? `translateY(${shiftY}px) scale(${scale})` : `scale(${scale})`;
      this.stage.style.setProperty('--stage-scale', scale.toFixed(4));
      this.stage.style.setProperty('--stage-safe-l', `${safeStageL}px`);
      this.stage.style.setProperty('--stage-safe-r', `${safeStageR}px`);
      this.stage.style.setProperty('--stage-safe-t', `${safeStageT}px`);
      this.stage.style.setProperty('--stage-safe-b', `${safeStageB}px`);

      const isCompact = scale < 0.78 || rawW < 1000 || rawH < 520;
      const isUltraWide = rawW / Math.max(1, rawH) >= 1.92;
      this.stage.classList.toggle('mobile-compact', isCompact);
      this.stage.classList.toggle('is-ultrawide', isUltraWide);
      document.documentElement.classList.toggle('mobile-compact', isCompact);
      const row = $('bt-cards-row');
      if (row?.childElementCount) this.layoutBattleHand(row, row.childElementCount);
    }

    toast(msg) {
      const el = $('toast-banner');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
    }

    // Unified Rewarded Ad Bridge (Real TapTap SDK on Host, 3s Local Preview Mock on Browser)
    playRewardedAd(title, onReward, contextCheck = null, onCancel = null) {
      if (this.tap?.adBusy || !$('ad-sim-modal').classList.contains('hidden')) return onCancel?.();
      const showLocalMock = (adTitle, doneCb) => {
        const modal = $('ad-sim-modal');
        const bar = $('ad-sim-bar');
        const cd = $('ad-sim-countdown');
        $('ad-sim-title').textContent = adTitle;
        bar.style.width = '0%';
        cd.textContent = '剩余 3 秒发放奖励（本地试玩模拟）';
        modal.classList.remove('hidden');

        let elapsed = 0;
        const totalMs = 3000;
        const tick = setInterval(() => {
          elapsed += 100;
          const pct = Math.min(100, (elapsed / totalMs) * 100);
          bar.style.width = `${pct}%`;
          const rem = Math.max(0, Math.ceil((totalMs - elapsed) / 1000));
          cd.textContent = rem > 0 ? `剩余 ${rem} 秒发放奖励（本地试玩模拟）` : '奖励已发放！';
          if (elapsed >= totalMs) {
            clearInterval(tick);
            modal.classList.add('hidden');
            doneCb(true);
          }
        }, 100);
      };

      if (this.tap) {
        this.tap.requestRewardedAd({
          title,
          contextCheck,
          onGranted: () => {
            this.meta.recordAdWatch();
            if (onReward) onReward();
          },
          onCancelled: (reason) => {
            onCancel?.();
            if (reason) this.toast(reason);
          },
          onMockShow: showLocalMock
        });
      } else {
        showLocalMock(title, (ok) => {
          if (ok && (!contextCheck || contextCheck())) {
            this.meta.recordAdWatch();
            if (onReward) onReward();
          } else onCancel?.();
        });
      }
    }

    tryUnlockAch(achId) {
      if (this.run && this.run.isTutorial) return;
      const res = this.meta.unlockAchievement(achId);
      if (res && res.ach) {
        this.toast(`[成就解锁] ${res.ach.name} +${res.ach.shards}碎片${res.mergedOrbs > 0 ? `（合成+${res.mergedOrbs}宝珠!）` : ''}`);
      }
    }

    bindEvents() {
      $('btn-title-enter').onclick = () => {
        if (this.tutorial && !this.meta.data.tutorialDone) this.startTutorialRun();
        else {
          this.audio.ensure();
          this.transition.play('iris', () => this.openPrepHall());
        }
      };
      if ($('btn-title-tutorial')) $('btn-title-tutorial').onclick = () => this.startTutorialRun();
      if ($('btn-title-credits')) $('btn-title-credits').onclick = () => this.openCreditsModal('credits');
      if ($('btn-title-age')) $('btn-title-age').onclick = () => this.openCreditsModal('age');
      $('btn-title-hands').onclick = () => this.openCodexModal('codex');
      $('btn-title-mute').onclick = () => this.toggleMute();

      $('btn-contracts-back').onclick = () => {
        if (this.prepTab === 'themes') {
          this.prepTab = 'heroes';
          this.renderPrepHall({ triggerEntryFlourish: false });
        } else {
          this.showTitleScreen();
        }
      };
      if ($('btn-prep-themes-top')) {
        $('btn-prep-themes-top').onclick = () => {
          this.prepTab = this.prepTab === 'themes' ? 'heroes' : 'themes';
          this.audio.playPickup();
          this.renderPrepHall({ triggerEntryFlourish: false });
        };
      }
      $('btn-contracts-hands').onclick = () => this.openCodexModal('codex');
      $('btn-contracts-mute').onclick = () => this.toggleMute();
      this.bindDailyCheckin();
      $('btn-title-ach').onclick = () => this.openAchievementsModal();
      $('btn-title-board').onclick = () => this.openLeaderboardModal();
      $('btn-title-wiki').onclick = () => this.openCodexModal('wiki');
      $('btn-title-themes').onclick = () => this.openPrepHall('themes');
      $('btn-meta-board').onclick = () => this.openLeaderboardModal();
      $('btn-meta-ach').onclick = () => this.openAchievementsModal();

      // Modal controls take precedence over gallery navigation.
      window.addEventListener('keydown', (e) => {
        if (!$('daily-modal').classList.contains('hidden') || MT.FrostGallery?.isOpen()) return;
        if (e.key === 'Escape' && !$('hero-evo-modal').classList.contains('hidden') && $('evo-preview-close')) {
          $('evo-preview-close').click();
          return;
        }
        if ($('player-confirm') || document.querySelector('#hero-evo-modal:not(.hidden), #ad-sim-modal:not(.hidden)')) return;
        if (this.previewStudio?.isOpen) {
          if (e.key === 'Escape') { e.preventDefault(); this.previewStudio.close(); }
          return;
        }
        if (!$('roster-modal').classList.contains('hidden')) {
          if (e.key === 'Escape') { e.preventDefault(); $('rm-close-btn').click(); }
          return;
        }
        if (e.key === 'Enter' && !e.repeat && e.target === document.body && !$('title-screen-view').classList.contains('hidden')) {
          e.preventDefault();
          $('btn-title-enter').click();
          return;
        }
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        if (document.querySelector('#v17-menu-popover:not(.hidden), #v18-ts-popover:not(.hidden)')) return;
        const modal = $('deck-select-modal');
        if (!modal || modal.classList.contains('hidden')) return;
        const step = e.key === 'ArrowRight' ? 1 : -1;
        if (this.prepTab === 'heroes') {
          const list = M.ALL_HEROES_META || M.HEROES_META || [];
          if (!list.length) return;
          const idx = Math.max(0, list.findIndex((h) => h.id === this.previewHeroId));
          const nextIdx = (idx + step + list.length) % list.length;
          e.preventDefault();
          this.selectMusterHero(list[nextIdx].id, true);
        } else if (this.prepTab === 'themes') {
          const list = LIVE_PACKS;
          if (!list.length) return;
          const idx = Math.max(0, list.findIndex((t) => t.id === this.previewThemeId));
          const nextIdx = (idx + step + list.length) % list.length;
          e.preventDefault();
          this.focusThemeSanctum(list[nextIdx].id, true);
        }
      });

      $('btn-bt-roster').onclick = () => this.openCodexModal('roster');
      $('btn-bt-hands').onclick = () => this.openCodexModal('codex');
      $('bt-speed-btn').onclick = () => {
        this.speed = this.speed === 1 ? 2 : 1;
        this.battleStage.setSpeed(this.speed);
        $('bt-speed-btn').textContent = `${this.speed}×`;
        $('bt-speed-btn').setAttribute('aria-label', `战斗速度 ${this.speed} 倍`);
      };
      if ($('btn-bt-home')) $('btn-bt-home').onclick = () => {
        if (this.busy) { this.toast('请等待本次结算结束'); return; }
        this.askPlayer('返回首页？', this.run?.isTutorial ? '退出后，练习会从头开始。' : '保留开战前的队伍和进度。下次继续时会从本场第一回合开始。', '返回首页', () => this.exitToTitleFromRun());
      };
      for (const id of ['v14-card-tip', 'bt-hero-tip']) {
        $(id).onclick = ev => {
          ev.stopPropagation();
          this._clearBattleDetails();
        };
      }

      $('btn-bt-discard').onclick = () => this.handleDiscardButton();
      $('btn-bt-strike').onclick = () => this.handleStrikeButton();
      if ($('btn-draw-pile')) $('btn-draw-pile').onclick = () => this.openBattlePileModal('draw');
      if ($('btn-discard-pile')) $('btn-discard-pile').onclick = () => this.openBattlePileModal('discard');
      if ($('btn-hero-burst')) $('btn-hero-burst').onclick = () => this.toggleHeroBurst();
      if ($('bt-boss-box')) {
        $('bt-boss-box').onclick = (ev) => {
          ev.stopPropagation();
          this.toggleInspectBoss();
        };
      }

      $('btn-hands-open').onclick = () => this.openCodexModal('codex');
      $('btn-mute').onclick = () => this.toggleMute();
      $('btn-restart').onclick = () => this.openPrepHall();
      if ($('btn-tavern-home')) $('btn-tavern-home').onclick = () => this.exitToTitleFromRun();
      $('btn-shop-reroll').onclick = () => this.rerollShop(false);
      $('btn-shop-ad-reroll').onclick = () => this.handleShopAdReroll();
      $('btn-shop-next').onclick = () => this.startNextWaveBattle();
      $('deck-overview-panel').onclick = () => this.openCodexModal('roster');
      $('deck-overview-panel').onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.openCodexModal('roster');
        }
      };

      // Outside-click & Escape dismissal for shop popover (goods, packs, boss, and equipped relics) and battle relic tip
      $('tavern-view').addEventListener('pointerdown', () => window.MT.tips?.clear?.(), true);
      $('tavern-view').addEventListener('click', (e) => {
        if ((this.inspectedShopKey || this.selectedRelicUid)
          && !e.target.closest('#shop-detail-popover')
          && !e.target.closest('[data-shop-inspect]')
          && !e.target.closest('#top-relic-rack')) {
          this.closeShopInspector();
        }
        const heroPop = $('camp-hero-popover');
        if (heroPop && !heroPop.classList.contains('hidden') && !e.target.closest('.camp-hero-wrap')) {
          heroPop.classList.add('hidden');
        }
      });
      $('battle-view').addEventListener('click', (e) => {
        const tip = $('v14-card-tip');
        if (tip && !tip.classList.contains('hidden')
          && !e.target.closest('#v14-card-tip')
          && !e.target.closest('#bt-relic-chain')
          && !e.target.closest('#bt-boss-box')
          && !e.target.closest('#battle-canvas')
          && !e.target.closest('.v14-card')
          && !e.target.closest('.v15-bridge-hitbox')) {
          this._clearBattleDetails();
        }
      });
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          if (this.inspectedShopKey || this.selectedRelicUid) this.closeShopInspector();
          if (!$('battle-view').classList.contains('hidden')) this._clearBattleDetails();
        }
      });

      $('rm-tab-roster').onclick = () => this.renderCodexModal('roster');
      $('rm-tab-hands').onclick = () => this.renderCodexModal('codex');
      if ($('rm-tab-wiki')) $('rm-tab-wiki').onclick = () => this.renderCodexModal('wiki');
      $('roster-modal').onclick = e => {
        if (e.target === $('roster-modal')) $('rm-close-btn').click();
      };
      $('rm-close-btn').onclick = () => {
        $('roster-modal').classList.add('hidden');
        this._stopModalLivePortraits();
      };

      $('btn-pack-ad-reroll').onclick = () => this.handlePackAdReroll();
      $('btn-pack-abandon').onclick = () => {
        if (!this.activePackState) return;
        this.run.gold += 2;
        this.activePackState = null;
        if (this.packCeremonyFX) this.packCeremonyFX.stop();
        if (this.audio && this.audio.setAmbience) this.audio.setAmbience('tavern');
        $('pack-ceremony-modal').classList.add('hidden');
        this.toast('放弃本包，返还 +2G');
        this.renderShop();
      };
      $('btn-pack-target-back').onclick = () => {
        if (!this.activePackState) return;
        if (typeof this._packTargetStepBack === 'function' && this._packTargetStepBack()) {
          return;
        }
        this._packTargetStepBack = null;
        const cBtn = $('btn-pack-target-confirm');
        if (cBtn) cBtn.classList.add('hidden');
        this.activePackState.chosenInscription = null;
        this.activePackState.chosenUpgrade = null;
        this._saveShopState();
        if (this.packReveal) {
          $('pack-ceremony-modal').classList.add('hidden');
          if (this.packReveal.opts) this.packReveal.show();
          else this._openPackReveal(true);
          return;
        }
        $('pack-target-stage').classList.add('hidden');
        $('pack-reveal-stage').classList.remove('hidden');
      };
    }

    toggleMute() {
      const m = this.audio.toggleMute();
      $('btn-title-mute').textContent = m ? '音效：关' : '音效：开';
      $('btn-mute').textContent = m ? '静音' : '音效';
      $('btn-contracts-mute').textContent = m ? '静音' : '音效';
      return m;
    }

    exitToTitleFromRun() {
      if (this.run && this.run.phase === 'shop') {
        this.meta.saveActiveRun(this.run);
      }
      if (this.audio && this.audio.playDrop) this.audio.playDrop();
      this.showTitleScreen();
      this.toast('已返回首页 · 对局进度已保留');
    }

    showTitleScreen() {
      window.MT.tips?.clear?.();
      if (this.tutorial && this.tutorial.active) {
        // leaving the tutorial mid-way (e.g. the 首页 button): drop the tutorial run
        this.tutorial.end();
        if (this.run && this.run.isTutorial) { this.run = null; this.battle = null; }
      }
      this._battleToken = (this._battleToken || 0) + 1;
      this._clearSwapFx();
      this.busy = false;
      this.battleStage.stop();
      if (this.heroMusterStage) this.heroMusterStage.stop();
      if (this.themeSanctumStage) this.themeSanctumStage.stop();
      if (this.titleRain && this.titleRain.stop) this.titleRain.stop();
      this._stopLiveDomPortraits();
      this._stopModalLivePortraits();
      if (this.tavernShopStage) this.tavernShopStage.stop();
      if (this.packCeremonyFX) this.packCeremonyFX.stop();
      if (this.altarBg && this.altarBg.stop) this.altarBg.stop();
      if (this.titleRain && this.titleRain.start) this.titleRain.start();
      if (this.audio && this.audio.setAmbience) this.audio.setAmbience('title');
      this.closeShopInspector();
      const bv = $('battle-view');
      if (bv) bv.classList.remove('scoring-active');
      $('title-screen-view').classList.remove('hidden');
      $('deck-select-modal').classList.add('hidden');
      $('battle-view').classList.add('hidden');
      $('tavern-view').classList.add('hidden');
      $('roster-modal').classList.add('hidden');
      this._closePayoutModal();
      $('pack-ceremony-modal').classList.add('hidden');
      this.updateTitleSavedSlot();
    }

    // =========================================================================
    // META PREP HALL: RAINY NIGHT PORCH MUSTER DAIS + UNTOUCHED 8 THEME PACKS
    // =========================================================================
    openPrepHall(tab = 'heroes') {
      this.transition.warm('sortie');
      window.MT.tips?.clear?.();
      this._battleToken = (this._battleToken || 0) + 1;
      this._clearSwapFx();
      this.busy = false;
      this.battleStage.stop();
      if (this.themeSanctumStage) this.themeSanctumStage.stop();
      this._stopLiveDomPortraits();
      this._stopModalLivePortraits();
      if (this.titleRain && this.titleRain.stop) this.titleRain.stop();
      if (this.tavernShopStage) this.tavernShopStage.stop();
      if (this.packCeremonyFX) this.packCeremonyFX.stop();
      if (this.altarBg && this.altarBg.stop) this.altarBg.stop();
      if (this.audio && this.audio.setAmbience) this.audio.setAmbience('porch');
      this.closeShopInspector();
      const bv = $('battle-view');
      if (bv) bv.classList.remove('scoring-active');
      this.themesFromTitle = tab === 'themes';
      this.prepTab = tab;
      if (this.themesFromTitle) this.previewHeroId = this.meta.data.selectedHeroId || 'hero_01';
      if (this.meta.isPreviewHero && this.meta.isPreviewHero(this.previewHeroId)) {
        this.previewHeroId = this.meta.data.selectedHeroId || 'hero_01';
      }
      $('title-screen-view').classList.add('hidden');
      $('battle-view').classList.add('hidden');
      $('tavern-view').classList.remove('hidden');
      $('top-hud').classList.add('hidden');
      $('market-main-stage').classList.add('hidden');
      $('roster-modal').classList.add('hidden');
      this._closePayoutModal();
      $('pack-ceremony-modal').classList.add('hidden');
      $('deck-select-modal').classList.remove('hidden');
      this.renderPrepHall({ triggerEntryFlourish: true });
    }

    bindDailyCheckin() {
      const modal = $('daily-modal');
      $('btn-title-daily').onclick = e => this.openDailyCheckin(e.currentTarget);
      $('btn-daily-free').onclick = () => this.claimDaily(false);
      $('btn-daily-double').onclick = () => this.claimDaily(true);
      const close = () => {
        if (this.dailyPending) return;
        modal.classList.add('hidden');
        $(this.dailyOrigin)?.focus({ preventScroll: true });
        this.dailyOrigin = null;
      };
      $('btn-daily-close').onclick = $('btn-daily-done').onclick = close;
      modal.onclick = e => { if (e.target === modal) close(); };
      // The main keyboard listener skips this dialog, including Enter and the hero arrows.
      modal.onkeydown = e => {
        if (e.key === 'Escape') { e.preventDefault(); close(); }
        if (e.key !== 'Tab') return;
        const controls = [...modal.querySelectorAll('button:not(.hidden):enabled')];
        const index = controls.indexOf(document.activeElement);
        e.preventDefault();
        if (controls.length) controls[(index + (e.shiftKey ? -1 : 1) + controls.length) % controls.length].focus({ preventScroll:true });
      };
      const refresh = () => {
        clearTimeout(this.dailyTimer);
        if (document.hidden) return;
        if (!$('title-screen-view').classList.contains('hidden') || !$('deck-select-modal').classList.contains('hidden')) this.renderDaily();
        const next = new Date();
        next.setHours(24,0,0,50);
        this.dailyTimer = setTimeout(refresh, Math.max(100, next.getTime() - Date.now()));
      };
      document.addEventListener('visibilitychange', refresh);
      window.addEventListener('pageshow', refresh);
      refresh();
    }

    openDailyCheckin(button) {
      if (this.tap?.adBusy || this.dailyPending) return;
      window.MT.tips?.clear?.();
      this.dailyOrigin = button.id;
      const modal = $('daily-modal');
      modal.classList.remove('hidden');
      this.renderDaily();
      this.focusDaily();
    }

    focusDaily() {
      const d = this.meta.data;
      const id = d.dailyCheckinDoubled ? 'done' : d.dailyCheckedIn ? 'close' : 'free';
      $('btn-daily-' + id).focus({ preventScroll:true });
    }

    renderDaily(merged = 0) {
      this.meta.checkDailyReset();
      const d = this.meta.data;
      const free = !d.dailyCheckedIn, done = d.dailyCheckinDoubled, pending = !!this.dailyPending;
      const {CHECKIN_MIN: min, CHECKIN_MAX: max, SHARDS_PER_ORB: per} = M.ECONOMY;
      const base = d.dailyCheckinBase || min;
      const state = free ? 'free' : done ? 'done' : 'extra';
      $('title-orbs').textContent = d.orbs;
      $('title-shards').textContent = (d.shards || 0) + '/' + per;
      $('title-daily-label').textContent = free ? '每日签到' : done ? '已签到' : '签到翻倍';
      for (const id of ['btn-title-daily', 'v17-m-daily', 'v18-m-daily']) {
        const btn = $(id);
        if (!btn) continue;
        btn.dataset.daily = state;
        if (id !== 'btn-title-daily') btn.textContent = free ? '每日签到' : done ? '已签到' : '签到翻倍';
      }
      const modal = $('daily-modal');
      if (modal.classList.contains('hidden')) return;
      modal.dataset.daily = state;
      $('daily-amount').textContent = free ? '宝珠碎片  × ' + min + '～' + max
        : done ? '今日共获得 ' + base * 2 + ' 碎片' : '已领取 ' + base + ' 碎片';
      $('daily-detail').textContent = pending ? '正在等待广告结果…'
        : free ? '看完广告可领双倍，共 ' + min * 2 + '～' + max * 2 + ' 碎片'
        : done ? '双倍奖励已到账，明天再来吧！' : '看完广告还能再领 ' + base + ' 碎片，今天随时可补领';
      const basic = $('btn-daily-free'), video = $('btn-daily-double');
      basic.textContent = free ? '免费领取' : '免费奖励已领';
      video.textContent = free ? '看广告领双倍' : '看广告再领 ' + base + ' 碎片';
      basic.disabled = !free || pending;
      video.disabled = done || pending;
      $('btn-daily-close').disabled = pending;
      basic.classList.toggle('hidden', done);
      video.classList.toggle('hidden', done);
      $('btn-daily-done').classList.toggle('hidden', !done);
      $('daily-wallet').textContent = '宝珠 ' + d.orbs + '　·　碎片 ' + (d.shards || 0) + '/' + per +
        (merged ? '　·　已合成 ' + merged + ' 宝珠' : '　·　每 ' + per + ' 碎片合成 1 宝珠');
    }

    claimDaily(withVideo) {
      if (this.dailyPending || this.tap?.adBusy || $('daily-modal').classList.contains('hidden')) return;
      this.meta.checkDailyReset();
      const d = this.meta.data, date = d.dailyDate, claimed = d.dailyCheckedIn, scene = this._battleToken;
      if (d.dailyCheckinDoubled || (!withVideo && claimed)) return this.renderDaily();
      const finish = result => {
        this.dailyPending = false;
        this.renderDaily(result?.mergedOrbs);
        if ($('daily-modal').classList.contains('hidden')) return;
        this.focusDaily();
        if (!result) return;
        this.audio.playPickup();
        // Refresh affordability without dismissing the reward or rebuilding a hidden screen.
        if (!$('deck-select-modal').classList.contains('hidden')) {
          this.syncPrepTopRail();
          if (this.prepTab === 'heroes') this.updateMusterFolio();
          else {
            $('v18-ts-orbs').querySelector('b').textContent = d.orbs;
            this._updateThemeSanctumShowcase(false);
          }
        }
      };
      if (!withVideo) return finish(this.meta.claimDailyCheckin());
      this.dailyPending = true;
      this.renderDaily();
      $('daily-modal').focus({preventScroll:true});
      this.playRewardedAd(claimed ? '签到补领 ' + d.dailyCheckinBase + ' 碎片' : '领取双倍签到碎片',
        () => finish(claimed ? this.meta.doubleDailyCheckin() : this.meta.claimDailyCheckin(true)),
        () => {
          this.meta.checkDailyReset();
          return this.dailyPending && d === this.meta.data && d.dailyDate === date &&
            d.dailyCheckedIn === claimed && !d.dailyCheckinDoubled && scene === this._battleToken &&
            !$('daily-modal').classList.contains('hidden');
        },
        () => finish());
    }

    // 卡面短描述（战斗展示层）：
    // 1. 基础/学徒卡按当前等级直接算出当下生效的具体数值，战斗内不显示“升级规则”
    // 2. 带局内计数/运势的卡直接展示当前实际数值（多少飞刀、多少盾、多少毒、当前运势加攻）
    getShortPerk(h) {
      if (!h) return '无特殊效果';
      const tpl = (D.ALL_HERO_MAP && D.ALL_HERO_MAP[h.tplId || h.id]) || h;
      const id = h.tplId || h.id || '';
      const lv = Math.max(1, Number(h.baseLv) || 1);
      const fx = h.fx || {};
      const f = Number(h.fortune) || 0;

      switch (id) {
        // 基础卡第二版：只显示卡面那一个数字（随等级涨）
        case 'st_blade': return `跟斩 上一段${45 + 5 * lv}%`;
        case 'st_guard': return `出伤回合 +${10 + 3 * lv}盾`;
        case 'st_scout': return `易伤×${(1.35 + 0.05 * lv).toFixed(2)}`;
        case 'st_drummer': return `右邻再动 +${10 * lv}%`;
        case 'st_app_discard': return `被弃 本场全队+${5 + 2 * lv}%`;
        case 'st_app_hand': return `在手 场上+${6 + 2 * lv}%`;
        case 'st_app_summon': return `退场 全队+${6 + 2 * lv}%`;
        case 'st_app_shield': return `每10盾 +${5 + lv}%`;
        case 'st_app_blood': return `扣5%血 +${35 + 5 * lv}%`;
        case 'st_app_poison': return `毒+${20 + 5 * lv}%（5~${10 * lv}层）`;
        case 'st_app_frost': return `满冰冻结 否则+${2 + lv}冰`;
        case 'st_app_dice': {
          const per = 8 + 2 * lv;
          return f > 0 ? `运势${f} 本次+${f * per}%` : `出手 运势×${per}%`;
        }
        case 't_disc_knife': {
          const k = 2 + (Number(fx['刀']) || 0);
          return `被弃蓄${k}刀 永久+1`;
        }
        case 't_shd_bastion': {
          const sh = 50 + (Number(fx['盾']) || 0);
          return `+${sh}盾 1号受击成长`;
        }
        case 't_poi_brew': {
          const p = 4 + (Number(fx['毒']) || 0);
          return `剧毒×1.25 挂${p}毒`;
        }
        case 'u_dic_roulette':
          return f > 0 ? `运势${f} 本次+${f * 12}%` : (h.short || tpl.short || '本次 +运势×12%');
        case 'u_dic_stargazer':
          return f > 0 ? `留手+1运 本次+${f * 15}%` : (h.short || tpl.short || '养运势 本次+运势×15%');
        default:
          return h.short || tpl.short || '无特殊效果';
      }
    }

    // 从效果行派生的界面信息（护盾/挂毒/再动/增幅……），见 v14Effects.deriveUi
    uiOf(h) {
      if (!h) return {};
      if (h.ui) return h.ui;
      const tpl = D.ALL_HERO_MAP && D.ALL_HERO_MAP[h.tplId || h.id];
      return (tpl && tpl.ui) || {};
    }

    getThemeFallbackGear(themeOrKind = 'core') {
      const map = {
        core: './assets/gear/eq_dragon_heart.png',
        discard: './assets/gear/eq_shadow_cloak.png',
        shield: './assets/gear/eq_aegis_seal.png',
        poison: './assets/gear/eq_venom_fang.png',
        frost: './assets/gear/eq_frost_bow.png',
        hand: './assets/gear/eq_oak_charm.png',
        exhaust: './assets/gear/eq_void_fan.png',
        summon: './assets/gear/eq_void_fan.png',
        blood: './assets/gear/eq_blood_edge.png',
        gamble: './assets/gear/eq_greed_dice.png',
        dice: './assets/gear/eq_greed_dice.png',
        pack_hero: './assets/gear/eq_dawn_lance.png',
        pack_inscription: './assets/gear/eq_storm_staff.png'
      };
      return map[themeOrKind] || './assets/gear/eq_dragon_heart.png';
    }

    getIconUrlSafe(iconId, fallbackKind = 'core') {
      const fb = this.getThemeFallbackGear(fallbackKind);
      if (typeof iconId === 'string' && /^(?:\.\/|\/)?assets\//.test(iconId)) {
        return iconId;
      }
      if (this.vfx && this.vfx.getIconUrl && iconId) {
        return this.vfx.getIconUrl(iconId, fb) || fb;
      }
      return fb;
    }

    renderSafeIconImg(iconId, fallbackKind, className = 'v14-shop-pixel-icon', extraStyle = '') {
      const fb = this.getThemeFallbackGear(fallbackKind);
      const url = this.getIconUrlSafe(iconId, fallbackKind);
      const stylePart = extraStyle ? ` style="${extraStyle}"` : '';
      return `<img class="${className}" src="${url}" onerror="this.onerror=null;this.src='${fb}';" alt=""${stylePart} />`;
    }

    _shortHeroLabel(name) {
      const idx = name.indexOf('·');
      return idx >= 0 ? name.slice(idx + 1).trim() : name;
    }

    selectMusterHero(heroId, playSound = true, isUnlockCelebrate = false) {
      const hero = this.meta.getGalleryHero ? this.meta.getGalleryHero(heroId) : this.meta.getHero(heroId);
      if (!hero) return;
      const list = M.ALL_HEROES_META || M.HEROES_META;
      const prevIdx = Math.max(0, list.findIndex((h) => h.id === this.previewHeroId));
      const nextIdx = Math.max(0, list.findIndex((h) => h.id === hero.id));
      const colDist = Math.abs(nextIdx - prevIdx);
      const dir = Math.sign(nextIdx - prevIdx);
      const changed = this.previewHeroId !== hero.id;
      this.previewHeroId = hero.id;
      if (!hero.previewOnly && this.meta.isHeroUnlocked(hero.id) && this.meta.setSelectedPlayableHero) {
        this.meta.setSelectedPlayableHero(hero.id);
      }

      // Cancel any pending post-expand slash timer when rapidly switching
      if (this._v17SlashTimer) {
        clearTimeout(this._v17SlashTimer);
        this._v17SlashTimer = null;
      }
      // Keep living stardust flowing smoothly while switching heroes (no jarring freeze/blackout!)
      if (this.heroMusterStage && changed) {
        if (this.heroMusterStage.setHeroAccent) this.heroMusterStage.setHeroAccent(hero);
      }

      this.syncMusterSpots(false);
      this.updateMusterFolio();

      // Distance-aware elastic scroll:
      //   - Adjacent switch (colDist === 1): smooth grounded glide (zero jumpy overshoot)
      //   - Multi-column jump (colDist >= 2): Q弹 overshoot past target, then spring cleanly back!
      this._centerActiveHeroSlice(changed, { colDist, dir, nextIdx });

      if (playSound) {
        if (isUnlockCelebrate && this.audio.playCheer) this.audio.playCheer();
        else if (this.audio.playPickup) this.audio.playPickup();
      }

      // Fire twin foreground diagonal light-beams AFTER the parallel lines finish opening & settling!
      const slashDelayMs = !changed ? 90 : (colDist >= 2 ? 430 : 380);
      this._v17SlashTimer = setTimeout(() => {
        this._v17SlashTimer = null;
        const activeSlice = document.querySelector('#v17-ribbon-track .v17-hero-slice.is-active');
        const stageEl = $('muster-stage-root');
        if (!activeSlice || !stageEl || activeSlice.dataset.pickHero !== this.previewHeroId) return;

        // Trigger foil light-sheen sweep simultaneously with the twin seam blades
        activeSlice.classList.remove('sheen-pop');
        void activeSlice.offsetWidth;
        activeSlice.classList.add('sheen-pop');

        if (this.heroMusterStage) {
          const sRect = stageEl.getBoundingClientRect();
          const aRect = activeSlice.getBoundingClientRect();
          const scaleX = sRect.width > 0 ? (1280 / sRect.width) : 1;
          // Compensate for skewX(-11deg) bounding box overhang (~70px on each side of the 720px tall slice)
          const leftX = (aRect.left - sRect.left) * scaleX + 70;
          const rightX = (aRect.right - sRect.left) * scaleX - 70;
          this.heroMusterStage.setSeamBounds(leftX, rightX);
          this.heroMusterStage.triggerFlourish(hero, isUnlockCelebrate, leftX, rightX);
        }
        if (playSound && !isUnlockCelebrate && this.audio && this.audio.playSlash) {
          this.audio.playSlash();
        }
      }, slashDelayMs);
    }

    _centerActiveHeroSlice(smooth = true, opts = {}) {
      const vp = $('v17-ribbon-viewport');
      if (!vp) return;
      if (this._v17ScrollRaf) {
        cancelAnimationFrame(this._v17ScrollRaf);
        this._v17ScrollRaf = 0;
      }
      const list = M.ALL_HEROES_META || M.HEROES_META;
      const nextIdx = opts.nextIdx !== undefined
        ? opts.nextIdx
        : Math.max(0, list.findIndex((h) => h.id === this.previewHeroId));
      const colDist = opts.colDist || 0;
      const dir = opts.dir || 0;

      // Exact deterministic final layout geometry: 92px track pad + 88px per collapsed slice (82+6) + 536px active slice
      const totalWidth = 92 * 2 + (list.length - 1) * 88 + 536;
      const maxScroll = Math.max(0, totalWidth - vp.clientWidth);
      const finalCenter = 92 + nextIdx * 88 + 536 * 0.5;
      const targetScroll = Math.max(0, Math.min(maxScroll, finalCenter - vp.clientWidth * 0.5));

      if (!smooth) {
        vp.scrollLeft = targetScroll;
        return;
      }

      const startScroll = vp.scrollLeft;
      const delta = targetScroll - startScroll;
      if (Math.abs(delta) < 2) {
        vp.scrollLeft = targetScroll;
        return;
      }

      // Adjacent (colDist <= 1): silky direct ease-out cubic (ZERO overshoot jumpiness)
      // Multi-column jump (colDist >= 2): Q弹 overshoot past target & spring back into dead-center!
      const useOvershoot = colDist >= 2 && dir !== 0;
      const overshootMag = useOvershoot ? Math.min(84, 34 + colDist * 12) : 0;
      const peakScroll = Math.max(0, Math.min(maxScroll, targetScroll + dir * overshootMag));
      const durMs = useOvershoot ? 380 : 280;
      const t0 = performance.now();

      const step = (now) => {
        const u = Math.min(1, (now - t0) / durMs);
        if (!useOvershoot) {
          const ease = 1 - Math.pow(1 - u, 3);
          vp.scrollLeft = startScroll + delta * ease;
        } else if (u < 0.58) {
          // Fast glide past target to overshoot peak
          const p = u / 0.58;
          const ease = 1 - Math.pow(1 - p, 3);
          vp.scrollLeft = startScroll + (peakScroll - startScroll) * ease;
        } else {
          // Elastic spring-back from overshoot peak to exact target
          const p = (u - 0.58) / 0.42;
          const ease = 1 - Math.pow(1 - p, 2.6);
          vp.scrollLeft = peakScroll + (targetScroll - peakScroll) * ease;
        }
        if (u < 1) {
          this._v17ScrollRaf = requestAnimationFrame(step);
        } else {
          vp.scrollLeft = targetScroll;
          this._v17ScrollRaf = 0;
        }
      };
      this._v17ScrollRaf = requestAnimationFrame(step);
    }

    syncMusterSpots(triggerSheen = false) {
      const track = $('v17-ribbon-track');
      if (!track) return;
      const list = M.ALL_HEROES_META || M.HEROES_META;
      const curHero = this.meta.getGalleryHero ? this.meta.getGalleryHero(this.previewHeroId) : this.meta.getHero(this.previewHeroId);
      const curIdx = Math.max(0, list.findIndex((h) => h.id === (curHero && curHero.id)));
      let activeSliceForSheen = null;
      track.querySelectorAll('.v17-hero-slice').forEach((slice) => {
        const hid = slice.dataset.pickHero;
        const hero = this.meta.getGalleryHero ? this.meta.getGalleryHero(hid) : this.meta.getHero(hid);
        const isPreview = Boolean(hero && hero.previewOnly);
        const unlocked = !isPreview && this.meta.isHeroUnlocked(hid);
        const active = hid === this.previewHeroId;
        const wasActive = slice.classList.contains('is-active');
        const wasUnlocked = slice.classList.contains('is-unlocked');
        if (wasActive === active && wasUnlocked === unlocked) {
          if (active && triggerSheen) activeSliceForSheen = slice;
          return;
        }
        slice.classList.toggle('is-active', active);
        slice.classList.toggle('is-unlocked', unlocked);
        slice.classList.toggle('is-locked', !unlocked);
        slice.classList.toggle('is-preview-only', isPreview);
        slice.setAttribute('aria-pressed', active ? 'true' : 'false');
        if (active && triggerSheen) activeSliceForSheen = slice;
        const uInfo = (!isPreview && hero && this.meta.getHeroUnlockInfo) ? this.meta.getHeroUnlockInfo(hero) : { cost: hero ? hero.cost : 0 };
        const badgeEl = slice.querySelector('.v17-sl-lock');
        if (badgeEl && hero) {
          if (isPreview) {
            badgeEl.innerHTML = '✦ 即将登场 · 立绘预览';
            badgeEl.classList.remove('owned');
            badgeEl.classList.add('preview');
          } else {
            badgeEl.innerHTML = unlocked ? (active ? '出征就绪' : '已解锁') : (uInfo.isMilestone ? `🏆 ${esc(uInfo.milestone.label)}` : `${pxIcon('orb')}${uInfo.cost}`);
            badgeEl.classList.toggle('owned', unlocked);
            badgeEl.classList.remove('preview');
          }
        }
        const miniLockEl = slice.querySelector('.v17-sl-mini-lock');
        if (miniLockEl && hero) {
          miniLockEl.innerHTML = isPreview ? '预告' : (unlocked ? '✦' : (uInfo.isMilestone ? esc(uInfo.milestone.shortLabel) : `${pxIcon('orb')}${uInfo.cost}`));
          miniLockEl.classList.toggle('owned', unlocked);
          miniLockEl.classList.toggle('preview', isPreview);
          miniLockEl.classList.toggle('milestone', Boolean(!isPreview && !unlocked && uInfo.isMilestone));
        }
      });
      if (activeSliceForSheen) {
        activeSliceForSheen.classList.remove('sheen-pop');
        requestAnimationFrame(() => {
          if (activeSliceForSheen && activeSliceForSheen.isConnected) {
            activeSliceForSheen.classList.add('sheen-pop');
          }
        });
      }
      const groupBar = $('v17-group-bar');
      if (groupBar && curHero) {
        groupBar.querySelectorAll('.v17-group-tab').forEach((tab) => {
          tab.classList.toggle('is-active', tab.dataset.heroGroup === (curHero.group || '主力主将'));
        });
      }
      const counterEl = $('v17-ribbon-counter');
      if (counterEl && curHero) {
        counterEl.textContent = `${String(curIdx + 1).padStart(2, '0')} / ${list.length}`;
      }
    }

    _confirmSortie(go) {
      const saved = this.meta.data.activeRun;
      if (!saved) return go();
      this.askPlayer('开始新征程', `将替换第 ${saved.wave} 章的旧存档。想继续旧局，请取消并返回首页。`, '替换并出征', go);
    }

    updateTitleSavedSlot() {
      if (this.meta.data.tutorialDone && !$('title-screen-view').classList.contains('hidden')) {
        this.transition.warm('iris');
      }
      this.renderDaily();
      const tutBtn = $('btn-title-tutorial');
      if (tutBtn) tutBtn.classList.toggle('hidden', !this.meta.data.tutorialDone);
      const slot = $('title-saved-slot');
      if (!slot) return;
      const savedRun = this.meta.data.activeRun;
      if (!savedRun) {
        slot.innerHTML = '';
        return;
      }
      const savedStage = savedRun.stage === 'outpost' ? '前哨' : '首领';
      slot.innerHTML = `
        <div class="title-saved-row">
          <button type="button" class="title-resume-btn" id="btn-title-resume">
            <span class="tr-main">↺ 继续上次征程</span>
            <span class="tr-meta">第 ${savedRun.wave}/8 章 · ${savedStage} · ${pxIcon('gold')}${savedRun.gold}</span>
          </button>
          <button type="button" class="title-discard-btn" id="btn-title-discard">放弃旧局</button>
        </div>
      `;
      if ($('btn-title-resume')) {
        $('btn-title-resume').onclick = () => this.resumeSavedRun();
      }
      if ($('btn-title-discard')) {
        $('btn-title-discard').onclick = () => {
          this.askPlayer('放弃旧局', `第 ${savedRun.wave} 章 · ${savedStage}的存档将被删除。`, '确认放弃', () => {
            this.meta.clearActiveRun();
            this.toast('已放弃旧对局');
            this.updateTitleSavedSlot();
          });
        };
      }
    }

    updateMusterSavedBar() {
      // Saved-run continue action now lives cleanly on the Title Screen (keeps Hero Select 100% pure!)
      this.updateTitleSavedSlot();
    }

    updateMusterFolio() {
      // Refresh floating corner HUD & inline action dock inside the currently expanded hero slice
      const d = this.meta.data;
      const liveUnlocked = LIVE_PACKS.filter(tp => this.meta.isThemeUnlocked(tp.id));
      const curHero = this.meta.getGalleryHero ? this.meta.getGalleryHero(this.previewHeroId) : this.meta.getHero(this.previewHeroId);
      const isPreview = Boolean(curHero && curHero.previewOnly);
      const curUnlocked = !isPreview && this.meta.isHeroUnlocked(curHero.id);
      const trial = this.meta.heroTrialStatus(curHero.id);
      const trialButton = trial === 'free' || trial === 'ad'
        ? `<button type="button" class="v17-hero-cta trial" id="btn-prep-trial">${trial === 'free' ? '首次免费试用' : '看广告试用一局'}</button>`
        : `<button type="button" class="v17-hero-cta trial" disabled>${trial === 'used' ? '今日已试用' : '今日试用已满'}</button>`;
      const curAsc = this.meta.getAscension(d.selectedAscension || 0);
      const achCount = (d.unlockedAchievements || []).length;
      const achTotal = T ? T.ACHIEVEMENTS.length : 12;

      const orbPill = $('v17-corner-orbs');
      if (orbPill) orbPill.innerHTML = `${pxIcon('orb')} <b>${d.orbs}</b>`;
      const thBtn = $('v17-corner-themes');
      if (thBtn) thBtn.textContent = `主题包 ${liveUnlocked.length}/${LIVE_PACKS.length}`;
      if ($('daily-modal').classList.contains('hidden')) this.renderDaily();
      const mAch = $('v17-m-ach');
      if (mAch) mAch.textContent = `荣耀成就 (${achCount}/${achTotal})`;
      const mMute = $('v17-m-mute');
      if (mMute) mMute.textContent = this.audio && this.audio.muted ? '音效：已静音' : '音效：开启';
      const mTips = $('v17-m-tips');
      if (mTips) mTips.textContent = this.meta.data.tipsOff ? '情境提示：关闭' : '情境提示：开启';

      // Refresh inline command dock inside the expanded active slice
      document.querySelectorAll('#v17-ribbon-track .v17-inline-dock').forEach((dEl) => {
        if (dEl.closest('.v17-hero-slice')?.dataset.pickHero !== curHero.id) dEl.innerHTML = '';
      });
      const dock = document.querySelector(`#v17-ribbon-track .v17-hero-slice[data-pick-hero="${curHero.id}"] .v17-inline-dock`);
      if (!dock) return;
      if (isPreview) {
        dock.innerHTML = `
          <div class="v17-id-actions">
            <button type="button" class="v17-hero-cta preview-locked" id="btn-prep-preview-locked" aria-disabled="true">✦ ${esc(curHero.group || '预告')} · 敬请期待</button>
          </div>
        `;
        const lockedBtn = dock.querySelector('#btn-prep-preview-locked');
        if (lockedBtn) {
          lockedBtn.onclick = (e) => {
            e.stopPropagation();
            if (this.audio && this.audio.playDrop) this.audio.playDrop();
            this.toast('敬请期待');
          };
        }
        return;
      }
      const pv = this.meta.previewRunThemes(curHero);
      const uInfo = this.meta.getHeroUnlockInfo(curHero);
      const bundleShort = uInfo.bundleTp ? (uInfo.bundleTp.name || '').replace(/^主题包\s*·\s*/, '') : '';
      const canRandHero = (d.unlockedHeroes || []).length >= 2;
      const wishShort = pv.wishTheme && D.THEMES[pv.wishTheme] ? D.THEMES[pv.wishTheme].short : '';
      const themePillsHtml = pv.themes.map((tid) => {
        const th = D.THEMES[tid] || D.THEMES.core;
        const isCore = tid === pv.coreTheme;
        const isWish = !isCore && tid === pv.wishTheme;
        const isNew = !isCore && !isWish && (pv.guaranteedThemes || []).includes(tid);
        const tagCls = isCore ? 'is-core' : (isWish ? 'is-wish' : (isNew ? 'is-new' : ''));
        const prefix = isCore ? '◆' : (isWish ? '✦' : (isNew ? '✦' : ''));
        const tip = isCore
          ? `主将专属核心流派「${th.short}」，本局必出`
          : (isWish ? `本局自选锁定「${th.short}」` : (isNew ? `新解锁流派「${th.short}」首局必出` : `本局随机流派「${th.short}」`));
        return `<span class="v17-th-chip ${tagCls}" style="--th-col:${th.color};" title="${esc(tip)}">${prefix}${esc(th.short)}</span>`;
      }).join('');

      const rerollBtnsHtml = [
        pv.freeRerollAvailable ? '<button type="button" class="v17-th-reroll is-free" id="btn-prep-reroll-th">免费换一批</button>' : '',
        pv.canPickWish || pv.canUnlockWish
          ? `<button type="button" class="v17-th-wish ${wishShort ? 'is-set' : ''}" id="btn-prep-wish-th">${pv.canPickWish ? (wishShort ? '改选·' + esc(wishShort) : '自选流派') : '看广告自选'}</button>`
          : `<button type="button" class="v17-th-reroll is-more" id="btn-prep-goto-th">解锁流派 (${liveUnlocked.length}/${LIVE_PACKS.length}) →</button>`
      ].join('');

      dock.innerHTML = `
        <div class="v17-id-themes">
          <div class="v17-idt-left">
            <span class="v17-id-asc-lbl">本局酒馆</span>
            <div class="v17-idt-pills">${themePillsHtml}</div>
          </div>
          <div class="v17-idt-right">${rerollBtnsHtml}</div>
        </div>
        <div class="v17-id-asc" title="${esc(curAsc.desc || '')}">
          <span class="v17-id-asc-lbl">难度</span>
          <div class="v17-id-asc-pills">
            ${M.ASCENSIONS.map((a) => {
              const locked = a.lv > (d.maxAscensionUnlocked || 0);
              const active = a.lv === (d.selectedAscension || 0);
              return `<button type="button" class="v17-asc-chip ${active ? 'active' : ''}" data-asc="${a.lv}" title="${esc(a.desc || '')}" ${locked ? 'disabled' : ''}>${a.lv === 0 ? '标准' : `阶${a.lv}`}</button>`;
            }).join('')}
          </div>
        </div>
        <div class="v17-id-actions">
          ${curUnlocked
            ? `<button type="button" class="v17-hero-cta start" id="btn-prep-start">${pxIcon('atk')} 开始出征 →</button>
               ${canRandHero
                 ? `<button type="button" class="v17-hero-cta trial rand-hero" id="btn-prep-rand-hero" title="从已解锁主将中随机 1 位出征，结算碎片 +25%">◇ 随机主将 +25%</button>`
                 : ''}`
            : (uInfo.isMilestone
              ? `<button type="button" class="v17-hero-cta buy milestone-locked" disabled>✦ ${esc(uInfo.milestone.label)}</button>
                 ${trialButton}`
              : `<button type="button" class="v17-hero-cta buy" id="btn-prep-buy" ${d.orbs < uInfo.cost ? 'disabled' : ''}>${pxIcon('orb')} ${uInfo.isBundled ? `${uInfo.cost} 珠解锁「${esc(bundleShort)}+${esc(curHero.name)}」` : `${uInfo.cost} 宝珠解锁`}</button>
                 ${trialButton}`)
          }
        </div>
      `;

      dock.querySelectorAll('[data-asc]').forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          this.meta.setSelectedAscension(Number(btn.dataset.asc));
          this.toast(this.meta.getAscension(Number(btn.dataset.asc)).desc);
          this.audio.playPickup();
          this.updateMusterFolio();
        };
      });
      if ($('btn-prep-goto-th')) {
        $('btn-prep-goto-th').onclick = (e) => {
          e.stopPropagation();
          this.prepTab = 'themes';
          this.audio.playPickup();
          this.renderPrepHall();
        };
      }
      if ($('btn-prep-reroll-th')) {
        $('btn-prep-reroll-th').onclick = (e) => {
          e.stopPropagation();
          this.handlePrepThemeReroll(curHero.id, () => this.updateMusterFolio());
        };
      }
      if ($('btn-prep-wish-th')) {
        $('btn-prep-wish-th').onclick = (e) => {
          e.stopPropagation();
          this.chooseRunTheme(curHero.id, null, () => this.updateMusterFolio());
        };
      }
      if ($('btn-prep-start')) {
        $('btn-prep-start').onclick = (e) => {
          e.stopPropagation();
          this._confirmSortie(() => {
            if (this.audio.playWaxSlam) this.audio.playWaxSlam();
            this.transition.play('sortie', () => this.startNewRun(curHero.id, false));
          });
        };
      }
      if ($('btn-prep-rand-hero')) {
        $('btn-prep-rand-hero').onclick = (e) => {
          e.stopPropagation();
          this._confirmSortie(() => {
            const pool = (d.unlockedHeroes || []).slice();
            if (!pool.length) return;
            const rMod = window.MT && window.MT.V14_RNG;
            const pickedId = (rMod && rMod.pickOne) ? rMod.pickOne(pool) : pool[Math.floor(Math.random() * pool.length)];
            const pickedHero = this.meta.getHero(pickedId);
            if (this.audio.playWaxSlam) this.audio.playWaxSlam();
            this.toast(`◇ 随机点将：【${pickedHero.name}】出征（结算碎片 +25%）`);
            this.transition.play('sortie', () => this.startNewRun(pickedHero.id, false, { randomHeroBonus: true }));
          });
        };
      }
      if ($('btn-prep-buy')) {
        $('btn-prep-buy').onclick = (e) => {
          e.stopPropagation();
          const purchase = uInfo.isBundled ? `${bundleShort}流派与${curHero.name}` : curHero.name;
          this.askPlayer('解锁主将', `花费 ${uInfo.cost} 宝珠解锁${purchase}，当前持有 ${d.orbs} 宝珠。`, '确认解锁', () => {
            if (this.meta.buyHero(curHero.id)) {
              if (this.audio.playCheer) this.audio.playCheer();
              this.toast(uInfo.isBundled ? `已同捆解锁「${bundleShort}」流派与主将【${curHero.name}】！` : `已解锁【${curHero.name}】！`);
              this.syncPrepTopRail();
              this.selectMusterHero(curHero.id, true, true);
            }
          });
        };
      }
      if ($('btn-prep-trial')) {
        $('btn-prep-trial').onclick = (e) => {
          e.stopPropagation();
          this._confirmSortie(() => {
            const start = () => {
              if (this.meta.markHeroTrialed(curHero.id)) this.transition.play('sortie', () => this.startNewRun(curHero.id, true));
              else this.updateMusterFolio();
            };
            const status = this.meta.heroTrialStatus(curHero.id);
            if (status === 'free') start();
            else if (status === 'ad') this.playRewardedAd(`试用【${curHero.name}】一局`, start,
              () => !$('deck-select-modal').classList.contains('hidden') && this.previewHeroId === curHero.id);
            else this.updateMusterFolio();
          });
        };
      }
    }

    handlePrepThemeReroll(heroId, onDone) {
      const pv = this.meta.previewRunThemes(heroId);
      if (!pv.freeRerollAvailable) return;
      const next = this.meta.rerollPrepThemes(heroId);
      this.audio.playPickup();
      this.toast(`今日免费换池 · ${next.themes.map(k => D.THEMES[k].short).join(' · ')}`);
      if (onDone) onDone(next);
    }

    chooseRunTheme(heroId, targetId, refresh) {
      const select = id => {
        if (!this.meta.setPrepWishTheme(id)) return;
        this.audio.playPickup();
        this.toast(this.meta.data.prepWishTheme ? `本局已指定「${D.THEMES[id].short}」` : '已取消指定，出征前可重新选择');
        refresh();
      };
      const choose = () => {
        if (targetId) return select(targetId);
        refresh();
        const pv = this.meta.previewRunThemes(heroId);
        const options = this.meta.getLiveUnlockedThemes().filter(id => id !== pv.coreTheme);
        this.askPlayer('本局自选流派', '指定一个流派加入酒馆，出征前可以改选。', '', select,
          options.map(id => ({ id, label: D.THEMES[id].short, color: D.THEMES[id].color, active: pv.wishTheme === id })));
      };
      const pv = this.meta.previewRunThemes(heroId);
      if (pv.canPickWish) return choose();
      if (pv.canUnlockWish) this.playRewardedAd('本局自选 1 个流派', () => {
        if (this.meta.grantPrepWish(heroId)) choose();
      }, () => !$('deck-select-modal').classList.contains('hidden') && this.meta.previewRunThemes(heroId).canUnlockWish);
    }

    syncPrepTopRail() {
      this.meta.checkDailyReset();
      const d = this.meta.data;
      $('meta-orbs-badge').innerHTML = `${pxIcon('orb')} 宝珠 <b>${d.orbs}</b> · 碎片 ${d.shards || 0}/10`;
      const syncEl = $('meta-sync-badge');
      if (syncEl && this.tap) syncEl.innerHTML = `${pxIcon('cloud')} ${esc(this.tap.syncStatus)}`;
      const achCount = (d.unlockedAchievements || []).length;
      const achTotal = T ? T.ACHIEVEMENTS.length : 12;
      if ($('btn-meta-ach')) $('btn-meta-ach').textContent = `成就 ${achCount}/${achTotal}`;

      const liveUnlocked = LIVE_PACKS.filter(tp => this.meta.isThemeUnlocked(tp.id));
      const topThemesBtn = $('btn-prep-themes-top');
      if (topThemesBtn) {
        topThemesBtn.textContent = this.prepTab === 'themes'
          ? '← 返回点将台'
          : `主题包 (${liveUnlocked.length}/${LIVE_PACKS.length})`;
        topThemesBtn.classList.toggle('gold', this.prepTab === 'themes');
      }
      const titleEl = document.querySelector('#deck-select-modal .crt-main');
      if (titleEl) {
        titleEl.textContent = this.prepTab === 'themes' ? '出征准备 · 主题包' : '霓虹星廊 · 英雄点将';
      }
    }

    renderPrepHall(opts = {}) {
      const nextUnlock = this.meta.nextUnlock ? this.meta.nextUnlock() : null;
      if (nextUnlock && nextUnlock.ready && window.MT.tips && this.meta.data.tutorialDone) {
        window.MT.tips.show('can_unlock', `宝珠够了！可以解锁<b>${esc(this._plainName(nextUnlock.name))}</b>（${nextUnlock.cost} 宝珠）。`);
      }
      this.syncPrepTopRail();
      const modal = $('deck-select-modal');
      const body = $('deck-select-grid');
      const d = this.meta.data;
      const liveUnlocked = LIVE_PACKS.filter(tp => this.meta.isThemeUnlocked(tp.id));
      const canRandom = liveUnlocked.length >= 4;

      if (this.prepTab === 'heroes') {
        if (this.themeSanctumStage) this.themeSanctumStage.stop();
        this._stopLiveDomPortraits();
        modal.classList.add('muster-mode');
        modal.classList.remove('themes-mode');

        const existingStage = $('muster-stage-root');
        if (!existingStage) {
          body.innerHTML = `
            <div id="muster-stage-root" class="muster-stage-root v17-gallery-root">
              <!-- Minimal floating top-corner overlay (ZERO bulky top bar!) -->
              <div class="v17-corner-bar">
                <button type="button" class="v17-ghost-pill" id="v17-corner-back">← 返回</button>
                <div class="v17-corner-right">
                  <span class="v17-ghost-pill orbs" id="v17-corner-orbs">${pxIcon('orb')} <b>${d.orbs}</b></span>
                  <button type="button" class="v17-ghost-pill" id="v17-corner-themes">主题包 ${liveUnlocked.length}/${LIVE_PACKS.length}</button>
                  <button type="button" class="v17-ghost-pill" id="v17-m-daily" aria-haspopup="dialog">每日签到</button>
                  <div class="v17-menu-wrap">
                    <button type="button" class="v17-ghost-pill menu-btn" id="v17-corner-menu" aria-label="更多功能">
                      ☰ 更多
                    </button>
                    <div id="v17-menu-popover" class="v17-menu-popover hidden">
                      <button type="button" class="v17-mp-item" id="v17-m-board">战绩榜</button>
                      <button type="button" class="v17-mp-item" id="v17-m-ach">荣耀成就</button>
                      <button type="button" class="v17-mp-item" id="v17-m-codex">全卡池图鉴</button>
                      <button type="button" class="v17-mp-item" id="v17-m-mute">音效：开启</button>
                      <button type="button" class="v17-mp-item" id="v17-m-tips">情境提示：开启</button>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Full-screen edge-to-edge slanted hero accordion ribbon -->
              <div class="v17-gallery-stage full-bleed">
                <button type="button" class="v17-nav-arrow prev" id="btn-v17-prev" aria-label="上一位英雄">◀</button>
                <div id="v17-ribbon-viewport" class="v17-ribbon-viewport">
                  <div id="v17-ribbon-track" class="v17-ribbon-track">
                    ${(M.ALL_HEROES_META || M.HEROES_META).map((h, idx) => {
                      const isPreview = Boolean(h.previewOnly);
                      const unlocked = !isPreview && this.meta.isHeroUnlocked(h.id);
                      const active = h.id === this.previewHeroId;
                      const shortName = this._shortHeroLabel(h.name);
                      const acc = h.uiAccent || '#b8323f';
                      const code = h.code || String(idx + 1).padStart(2, '0');
                      const codePrefix = isPreview ? `${esc(code)} · ${esc(h.codename || 'HERO')} · ${esc(h.group || '预览')}` : `NO.${code} · ${esc(h.codename || 'HERO')}`;
                      const imgLazy = isPreview ? ' loading="lazy" decoding="async"' : ' decoding="async"';
                      return `
                        <article class="v17-hero-slice ${active ? 'is-active' : ''} ${unlocked ? 'is-unlocked' : 'is-locked'} ${isPreview ? 'is-preview-only' : ''} ${h.portrait ? 'has-portrait' : 'is-blank'}"
                          data-pick-hero="${h.id}"
                          data-hero-group="${esc(h.group || '主力主将')}"
                          style="--h-ui:${acc};--slice-idx:${idx};--art-scale:${h.artScale || 0.98};--art-y:${h.artY || 0}px;"
                          role="button"
                          tabindex="0"
                          aria-pressed="${active ? 'true' : 'false'}"
                          aria-label="${esc(h.name)}">
                          <div class="v17-sl-edge left" aria-hidden="true"></div>
                          <div class="v17-sl-edge right" aria-hidden="true"></div>
                          <div class="v17-sl-piano-wave" aria-hidden="true"></div>
                          <div class="v17-sl-sheen" aria-hidden="true"></div>
                          <div class="v17-sl-auto-sheen" aria-hidden="true"></div>

                          <div class="v17-sl-unskew">
                            ${(h.portraitBg && h.portraitChar)
                              ? `<div class="v17-portrait-rig">
                                   <img class="v17-sl-bg" src="${esc(h.portraitBg)}" alt="" aria-hidden="true" draggable="false"${imgLazy} />
                                   <div class="v17-sl-backglow" aria-hidden="true"></div>
                                   <img class="v17-sl-char" src="${esc(h.portraitChar)}" alt="${esc(h.name)}" draggable="false"${imgLazy} />
                                   <div class="v17-sl-fg-glow" aria-hidden="true"></div>
                                 </div>`
                              : (h.portrait
                                ? `<img class="v17-sl-art" src="${esc(h.portrait)}" alt="${esc(h.name)}" style="object-position:${esc(h.slicePos || '50% 20%')}" draggable="false"${imgLazy} />`
                                : `<div class="v17-sl-blank-canvas">
                                     <div class="v17-blank-grid" aria-hidden="true"></div>
                                     <div class="v17-blank-watermark">${code}</div>
                                     <div class="v17-blank-frame">
                                       <span class="v17-bf-kicker">${esc(h.codename || 'HERO')}</span>
                                       <b class="v17-bf-title">${esc(shortName)}</b>
                                       <span class="v17-bf-note">专属像素立绘 · 待绘制</span>
                                     </div>
                                   </div>`)
                            }
                            <div class="v17-prism-scan" aria-hidden="true"></div>
                            <div class="v17-sl-vignette" aria-hidden="true"></div>
                          </div>

                          <!-- Collapsed vertical index strip -->
                          <div class="v17-sl-collapsed-hud">
                            <span class="v17-sl-num">${code}</span>
                            <span class="v17-sl-vname">${esc(shortName)}</span>
                            ${(() => {
                              const ui = (!isPreview && this.meta.getHeroUnlockInfo) ? this.meta.getHeroUnlockInfo(h) : { cost: h.cost || 0 };
                              const mCls = (!isPreview && !unlocked && ui.isMilestone) ? 'milestone' : '';
                              const mTxt = isPreview ? '预告' : (unlocked ? '✦' : (ui.isMilestone ? esc(ui.milestone.shortLabel) : `${pxIcon('orb')}${ui.cost}`));
                              return `<span class="v17-sl-mini-lock ${unlocked ? 'owned' : ''} ${isPreview ? 'preview' : ''} ${mCls}">${mTxt}</span>`;
                            })()}
                          </div>

                          <!-- Expanded full-portrait nameplate + inline start/difficulty dock (ZERO side modal!) -->
                          <div class="v17-sl-expanded-hud">
                            <div class="v17-ex-bottom">
                              <div class="v17-ex-head">
                                <div class="v17-ex-name">${esc(h.name)}</div>
                                ${h.title ? `<div class="v17-ex-title">${esc(h.title)}</div>` : ''}
                              </div>
                              <div class="v17-ex-sub">${h.skillName ? `<span class="v17-skill-tag ${h.skillType === '主动' ? 'is-active-skill' : ''}">${esc(h.skillType || '被动')}</span><b class="v17-skill-name">【${esc(h.skillName)}】</b> ` : ''}${richText(h.desc)}</div>
                              <div class="v17-inline-dock"></div>
                            </div>
                          </div>
                        </article>
                      `;
                    }).join('')}
                  </div>
                </div>
                <button type="button" class="v17-nav-arrow next" id="btn-v17-next" aria-label="下一位英雄">▶</button>
              </div>

              <!-- Foreground transient diagonal slash FX (plays AFTER parallel blades finish opening!) -->
              <canvas id="hero-muster-canvas" class="hero-muster-canvas v17-fx-canvas fg" width="1280" height="720" aria-hidden="true"></canvas>
            </div>
          `;

          const canvas = $('hero-muster-canvas');
          if (this.heroMusterStage && canvas) {
            this.heroMusterStage.attach(canvas, M.ALL_HEROES_META || M.HEROES_META, this.previewHeroId);
          }

          // Wire minimal floating corner controls & popover menu
          if ($('v17-corner-back')) $('v17-corner-back').onclick = () => this.showTitleScreen();
          if ($('v17-corner-themes')) {
            $('v17-corner-themes').onclick = () => {
              this.prepTab = 'themes';
              this.audio.playPickup();
              this.renderPrepHall();
            };
          }
          const menuBtn = $('v17-corner-menu');
          const menuPop = $('v17-menu-popover');
          if (menuBtn && menuPop) {
            const toggle = open => {
              menuPop.classList.toggle('hidden', !open);
              menuBtn.setAttribute('aria-expanded', String(open));
            };
            menuBtn.setAttribute('aria-controls', menuPop.id);
            toggle(false);
            menuBtn.onclick = () => toggle(menuPop.classList.contains('hidden'));
            const root = $('muster-stage-root');
            root.addEventListener('click', e => {
              if (menuPop.classList.contains('hidden') || menuBtn.contains(e.target)) return;
              if (!menuPop.contains(e.target) && !e.target.closest('#v17-m-daily')) {
                e.preventDefault();
                e.stopPropagation();
              }
              toggle(false);
            }, true);
            root.onkeydown = e => {
              if (e.key === 'Escape' && !menuPop.classList.contains('hidden')) {
                toggle(false);
                menuBtn.focus({ preventScroll: true });
                e.stopPropagation();
              }
            };
          }
          $('v17-m-daily').onclick = e => this.openDailyCheckin(e.currentTarget);
          if ($('v17-m-board')) $('v17-m-board').onclick = () => { if (menuPop) menuPop.classList.add('hidden'); this.openLeaderboardModal(); };
          if ($('v17-m-ach')) $('v17-m-ach').onclick = () => { if (menuPop) menuPop.classList.add('hidden'); this.openAchievementsModal(); };
          if ($('v17-m-codex')) $('v17-m-codex').onclick = () => { if (menuPop) menuPop.classList.add('hidden'); this.openCodexModal('codex'); };
          if ($('v17-m-tips')) {
            $('v17-m-tips').onclick = () => {
              this.meta.data.tipsOff = !this.meta.data.tipsOff;
              this.meta.save();
              this.toast(this.meta.data.tipsOff ? '情境提示已关闭' : '情境提示已开启（每种只出现一次）');
              this.updateMusterFolio();
            };
          }
          if ($('v17-m-mute')) {
            $('v17-m-mute').onclick = () => {
              const muted = this.toggleMute();
              this.toast(muted ? '音效已静音' : '音效已开启');
              this.updateMusterFolio();
            };
          }

          // Smooth horizontal drag-to-scroll + mouse wheel + subtle portrait parallax!
          const vp = $('v17-ribbon-viewport');
          const track = $('v17-ribbon-track');
          let isDown = false;
          let startX = 0;
          let startScroll = 0;
          let draggedDist = 0;

          if (vp) {
            vp.addEventListener('pointerdown', (e) => {
              if (e.target.closest('button')) return;
              if (e.button !== 0 && e.pointerType === 'mouse') return;
              isDown = true;
              draggedDist = 0;
              startX = e.clientX;
              startScroll = vp.scrollLeft;
              vp.classList.add('is-dragging');
            });
            vp.addEventListener('pointermove', (e) => {
              if (!isDown) return;
              const dx = e.clientX - startX;
              draggedDist = Math.max(draggedDist, Math.abs(dx));
              if (draggedDist > 7 && vp.hasPointerCapture && !vp.hasPointerCapture(e.pointerId)) {
                if (e.buttons || e.pointerType === 'touch') vp.setPointerCapture(e.pointerId);
              }
              const scale = vp.getBoundingClientRect().width / vp.clientWidth;
              vp.scrollLeft = startScroll - dx / (scale || 1);
            });
            const endDrag = () => {
              if (!isDown) return;
              isDown = false;
              vp.classList.remove('is-dragging');
            };
            vp.addEventListener('pointerup', endDrag);
            vp.addEventListener('pointercancel', endDrag);
            vp.addEventListener('lostpointercapture', e => { if (e.target === vp) endDrag(); });
            vp.addEventListener('pointerleave', e => { if (!vp.hasPointerCapture(e.pointerId)) endDrag(); });

            vp.addEventListener('wheel', (e) => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.preventDefault();
                vp.scrollLeft += e.deltaY * 1.25;
              }
            }, { passive: false });

            // True 2.5D multi-layer parallax: background scene & character cutout shift at distinct depths
            let rigRaf = 0;
            const updateRigParallax = () => {
              rigRaf = 0;
              const vpRect = vp.getBoundingClientRect();
              if (vpRect.width <= 0) return;
              const vpCenter = vpRect.left + vpRect.width * 0.5;
              const halfSpan = Math.max(240, vpRect.width * 0.55);
              vp.querySelectorAll('.v17-hero-slice').forEach((sl) => {
                const r = sl.getBoundingClientRect();
                const norm = Math.max(-1, Math.min(1, (r.left + r.width * 0.5 - vpCenter) / halfSpan));
                sl.style.setProperty('--rig-px', norm.toFixed(3));
              });
            };
            vp.addEventListener('scroll', () => {
              if (!rigRaf) rigRaf = requestAnimationFrame(updateRigParallax);
            }, { passive: true });
            requestAnimationFrame(updateRigParallax);
          }

          if (track) {
            track.querySelectorAll('.v17-hero-slice').forEach((slice) => {
              const hid = slice.dataset.pickHero;
              slice.addEventListener('click', (e) => {
                if (e.target.closest('button')) return;
                if (draggedDist > 7) { draggedDist = 0; return; }
                const stageEl = $('muster-stage-root');
                if (stageEl && this.heroMusterStage && this.heroMusterStage.triggerTapPulse) {
                  const sRect = stageEl.getBoundingClientRect();
                  if (sRect.width > 0 && sRect.height > 0) {
                    const sx = (e.clientX - sRect.left) * (1280 / sRect.width);
                    const sy = (e.clientY - sRect.top) * (720 / sRect.height);
                    this.heroMusterStage.triggerTapPulse(sx, sy);
                  }
                }
                this.selectMusterHero(hid, true, false);
              });
              slice.addEventListener('keydown', (e) => {
                if (e.target === slice && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  this.selectMusterHero(hid, true, false);
                }
              });
            });
          }

          const stepHero = (delta) => {
            const list = M.ALL_HEROES_META || M.HEROES_META;
            const curIdx = Math.max(0, list.findIndex((h) => h.id === this.previewHeroId));
            const next = list[(curIdx + delta + list.length) % list.length];
            if (next) this.selectMusterHero(next.id, true, false);
          };
          if ($('btn-v17-prev')) $('btn-v17-prev').onclick = () => stepHero(-1);
          if ($('btn-v17-next')) $('btn-v17-next').onclick = () => stepHero(1);

          const groupBar = $('v17-group-bar');
          if (groupBar) {
            groupBar.querySelectorAll('.v17-group-tab').forEach((tab) => {
              tab.onclick = () => {
                const grp = tab.dataset.heroGroup;
                const list = M.ALL_HEROES_META || M.HEROES_META;
                const first = list.find((h) => (h.group || '基础主力') === grp);
                if (first) this.selectMusterHero(first.id, true, false);
              };
            });
          }

          setTimeout(() => {
            if (this.prepTab !== 'heroes' || modal.classList.contains('hidden')) return;
            this._centerActiveHeroSlice(false);
            if (opts.triggerEntryFlourish && this.heroMusterStage) {
              this.selectMusterHero(this.previewHeroId, false, false);
            }
          }, 40);
        } else if (this.heroMusterStage) {
          if (opts.triggerEntryFlourish) {
            this.selectMusterHero(this.previewHeroId, false, false);
          }
        }

        this.syncMusterSpots(false);
        this.updateMusterSavedBar();
        this.updateMusterFolio();
        return;
      }

      // ─── v18.0 SLANTED ASTROLABE SANCTUM: THEME PACKS ───
      if (this.heroMusterStage) this.heroMusterStage.stop();
      modal.classList.remove('muster-mode');
      modal.classList.add('themes-mode');
      this.renderThemeSanctum(opts);
    }

    askPlayer(title, message, confirmLabel, onConfirm, choices = null) {
      if ($('player-confirm')) return;
      const previous = document.activeElement;
      const layer = document.createElement('div');
      layer.id = 'player-confirm';
      layer.setAttribute('role', 'dialog');
      layer.setAttribute('aria-modal', 'true');
      layer.setAttribute('aria-labelledby', 'player-confirm-title');
      layer.setAttribute('aria-describedby', 'player-confirm-desc');
      layer.innerHTML = `<section>
        <h2 id="player-confirm-title">${esc(title)}</h2>
        <p id="player-confirm-desc">${esc(message)}</p>
        ${choices ? `<div class="run-theme-options">${choices.map(item =>
          `<button type="button" style="--theme:${item.color}" aria-pressed="${item.active}" data-wish-theme="${item.id}">${esc(item.label)}${item.active ? ' ✓' : ''}</button>`).join('')}</div>` : ''}
        <div><button type="button" id="player-confirm-cancel">${choices ? '稍后再选' : '取消'}</button>
        ${choices ? '' : `<button type="button" id="player-confirm-ok">${esc(confirmLabel)}</button>`}</div>
      </section>`;
      $('stage').append(layer);
      const cancel = $('player-confirm-cancel'), ok = $('player-confirm-ok');
      const buttons = [...layer.querySelectorAll('button')];
      const finish = confirmed => {
        if (!layer.isConnected) return;
        window.removeEventListener('keydown', key, true);
        layer.remove();
        if (previous?.isConnected) previous.focus({preventScroll:true});
        if (confirmed) onConfirm(choices ? confirmed : undefined);
      };
      const key = e => {
        e.stopImmediatePropagation();
        if (e.key === 'Escape') { e.preventDefault(); finish(false); }
        if (e.key === 'Tab') {
          e.preventDefault();
          const index = buttons.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1);
          buttons[(index + buttons.length) % buttons.length].focus({preventScroll:true});
        }
      };
      layer.onclick = e => {
        e.stopPropagation();
        if (e.target.dataset.wishTheme) finish(e.target.dataset.wishTheme);
        else if (e.target === ok || e.target === cancel || e.target === layer) finish(e.target === ok);
      };
      window.addEventListener('keydown', key, true);
      cancel.focus({preventScroll:true});
    }

    _themeMetaCode(tpId) {
      const codes = {
        discard: 'CYCLONE DISCARD',
        shield:  'AEGIS COUNTER',
        poison:  'VENOM ALCHEMY',
        frost:   'GLACIER SHATTER',
        hand:    'STEEL RESERVES',
        summon:  'SOUL SACRIFICE',
        blood:   'CRIMSON PACT',
        dice:    'ARCANE FORTUNE'
      };
      return codes[tpId] || 'ARCANE STYLE';
    }

    focusThemeSanctum(themeId, playSound = true) {
      if (!themeId) return;
      const changed = this.previewThemeId !== themeId;
      this.previewThemeId = themeId;
      if (playSound && changed && this.audio && this.audio.playPickup) {
        this.audio.playPickup();
      }
      if (this.themeSanctumStage) {
        this.themeSanctumStage.setTheme(themeId, changed);
      }
      this._updateThemeSanctumShowcase(changed);
    }

    renderThemeSanctum() {
      const body = $('deck-select-grid');
      if (!body) return;
      const d = this.meta.data;
      const liveUnlocked = LIVE_PACKS.filter((tp) => this.meta.isThemeUnlocked(tp.id));
      const curHero = this.meta.isPreviewHero && this.meta.isPreviewHero(this.previewHeroId)
        ? this.meta.getHero(d.selectedHeroId || 'hero_01')
        : this.meta.getHero(this.previewHeroId || d.selectedHeroId || 'hero_01');
      const pv = this.meta.previewRunThemes(curHero);
      if (!LIVE_PACKS.some((tp) => tp.id === this.previewThemeId)) {
        this.previewThemeId = pv.themes[0] || 'discard';
      }

      const slotsHtml = `
        ${pv.themes.map((tid) => {
          const th = D.THEMES[tid] || D.THEMES.core;
          const isCore = tid === pv.coreTheme;
          const isWish = !isCore && tid === pv.wishTheme;
          const prefix = isCore ? '专属·' : (isWish ? '指定·' : '');
          return `<button type="button" class="v18-slot-pill is-filled" data-jump-theme="${tid}" style="--th-col:${th.color};" title="点击查看「${esc(th.short)}」">
            <i class="v18-sp-dot"></i>${prefix}${esc(th.short)}
          </button>`;
        }).join('')}
        ${pv.freeRerollAvailable
          ? `<button type="button" class="v18-mode-toggle" id="v18-ts-reroll">免费换一批</button>`
          : `<span class="v18-slot-hint">已开 ${liveUnlocked.length}/${LIVE_PACKS.length} 包</span>`}`;

      const achCount = (d.unlockedAchievements || []).length;
      const achTotal = T ? T.ACHIEVEMENTS.length : 12;
      body.innerHTML = `
        <section id="v18-sanctum-root" class="v18-sanctum-root">
          <!-- Living 60fps Pixel Astrolabe & Elemental Nebula Canvas -->
          <canvas id="theme-sanctum-canvas" class="v18-sanctum-bg-canvas" width="1280" height="720" aria-hidden="true"></canvas>

          <!-- Unified Floating Corner Chrome (100% consistent with Hero Gallery!) -->
          <div class="v17-corner-bar v18-ts-corner-bar">
            <button type="button" class="v17-ghost-pill" id="v18-ts-back">← ${this.themesFromTitle ? '返回首页' : '返回点将'}</button>

            <div class="v18-ts-loadout-bar" aria-label="本局酒馆流派">
              <span class="v18-lb-kicker">【${esc(curHero.name)}】本局酒馆</span>
              <div class="v18-lb-slots">${slotsHtml}</div>
            </div>

            <div class="v17-corner-right">
              <span class="v17-ghost-pill orbs" id="v18-ts-orbs">${pxIcon('orb')} <b>${d.orbs}</b></span>
              <button type="button" class="v17-ghost-pill" id="v18-m-daily" aria-haspopup="dialog">每日签到</button>
              <div class="v17-menu-wrap">
                <button type="button" class="v17-ghost-pill menu-btn" id="v18-ts-menu" aria-expanded="false" aria-controls="v18-ts-popover" aria-label="更多殿堂">
                  ☰ 殿堂
                </button>
                <div id="v18-ts-popover" class="v17-menu-popover hidden">
                  <button type="button" class="v17-mp-item" id="v18-m-board">战绩榜</button>
                  <button type="button" class="v17-mp-item" id="v18-m-ach">荣耀成就 (${achCount}/${achTotal})</button>
                  <button type="button" class="v17-mp-item" id="v18-m-codex">全卡池图鉴</button>
                  <button type="button" class="v17-mp-item" id="v18-m-mute">${this.audio.muted ? '音效：静音' : '音效：开启'}</button>
                </div>
              </div>
            </div>
          </div>

          <!-- Center Theatrical Showcase Stage (dynamically updated on dock click) -->
          <div id="v18-ts-showcase" class="v18-ts-showcase"></div>

          <!-- Bottom Slanted Parallelogram 8-Style Selector Dock (zero Web <Tag> boxes!) -->
          <div class="v18-ts-dock-wrap">
            <div class="v18-ts-dock" id="v18-ts-dock" style="--pack-count:${LIVE_PACKS.length}">
              ${LIVE_PACKS.map((tp, idx) => {
                const unlocked = this.meta.isThemeUnlocked(tp.id);
                const isBanned = unlocked && pv.coreTheme !== tp.id && pv.bannedThemeId === tp.id;
                const isPicked = unlocked && pv.themes.includes(tp.id);
                const isGuaranteed = isPicked && (pv.guaranteedThemes || []).includes(tp.id);
                const isFocused = tp.id === this.previewThemeId;
                const th = D.THEMES[tp.id] || D.THEMES.core;
                const tpHeroes = (D.SHOP_HEROES || []).filter((h) => h.theme === tp.id);
                const leadHero = tpHeroes[0];
                const shortTitle = (tp.name || '').replace(/^主题包\s*·\s*/, '');
                const code = String(idx + 1).padStart(2, '0');
                const cornerEmblem = !unlocked
                  ? `<span class="v18-sl-emblem is-cost">${pxIcon('orb')}${tp.cost}</span>`
                  : (isBanned
                      ? `<span class="v18-sl-emblem is-rand">屏蔽</span>`
                      : (isGuaranteed
                          ? `<span class="v18-sl-emblem is-picked"><i class="v18-gem-pip"></i>必出</span>`
                          : (isPicked
                              ? `<span class="v18-sl-emblem is-picked"><i class="v18-gem-pip"></i>本局</span>`
                              : `<span class="v18-sl-emblem is-ready" aria-label="轮换中"></span>`)));
                return `
                  <article class="v18-ts-slice ${isFocused ? 'is-focused' : ''} ${isPicked ? 'is-picked' : ''} ${unlocked ? 'is-unlocked' : 'is-locked'}"
                    data-focus-theme="${tp.id}"
                    style="--th-col:${th.color};--th-bg:${th.bg};"
                    role="button" tabindex="0" aria-pressed="${isFocused ? 'true' : 'false'}">
                    <div class="v18-sl-rail" aria-hidden="true"></div>
                    <div class="v18-sl-sheen" aria-hidden="true"></div>
                    <div class="v18-sl-inner">
                      <div class="v18-sl-top">
                        <span class="v18-sl-code">${code}</span>
                        ${cornerEmblem}
                      </div>
                      <div class="v18-sl-art">
                        ${leadHero ? `<canvas class="v16-portrait-canvas" width="64" height="64" data-portrait-unit="${esc(leadHero.unitId)}" data-portrait-flip="0"></canvas>` : ''}
                      </div>
                      <div class="v18-sl-name">${esc(shortTitle)}</div>
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          </div>
        </section>
      `;

      // Paint static thumbnails on bottom dock slices
      this._paintDomPortraits($('v18-ts-dock'));

      // Attach living 60fps Pixel Astrolabe stage
      const bgCanvas = $('theme-sanctum-canvas');
      if (this.themeSanctumStage && bgCanvas) {
        this.themeSanctumStage.attach(bgCanvas, this.previewThemeId);
      }

      // Wire unified corner controls
      if ($('v18-ts-back')) {
        $('v18-ts-back').onclick = () => {
          if (this.themesFromTitle) return this.showTitleScreen();
          this.prepTab = 'heroes';
          this.audio.playPickup();
          this.renderPrepHall({ triggerEntryFlourish: true });
        };
      }
      if ($('v18-ts-reroll')) {
        $('v18-ts-reroll').onclick = () => {
          this.handlePrepThemeReroll(curHero.id, () => this.renderThemeSanctum());
        };
      }
      body.querySelectorAll('[data-jump-theme]').forEach((btn) => {
        btn.onclick = () => this.focusThemeSanctum(btn.dataset.jumpTheme, true);
      });

      // Unified Hall Popover Menu
      const tsMenu = $('v18-ts-menu');
      const tsPop = $('v18-ts-popover');
      if (tsMenu && tsPop) {
        const toggle = open => {
          tsPop.classList.toggle('hidden', !open);
          tsMenu.setAttribute('aria-expanded', String(open));
        };
        tsMenu.onclick = () => toggle(tsPop.classList.contains('hidden'));
        const root = $('v18-sanctum-root');
        root.addEventListener('click', e => {
          if (tsPop.classList.contains('hidden') || tsMenu.contains(e.target)) return;
          if (!tsPop.contains(e.target) && !e.target.closest('#v18-m-daily')) {
            e.preventDefault();
            e.stopPropagation();
          }
          toggle(false);
        }, true);
        root.onkeydown = e => {
          if (e.key === 'Escape' && !tsPop.classList.contains('hidden')) {
            toggle(false);
            tsMenu.focus({preventScroll:true});
            e.stopPropagation();
          }
        };
      }
      $('v18-m-daily').onclick = e => this.openDailyCheckin(e.currentTarget);
      this.renderDaily();
      if ($('v18-m-board')) $('v18-m-board').onclick = () => { if (tsPop) tsPop.classList.add('hidden'); this.openLeaderboardModal(); };
      if ($('v18-m-ach')) $('v18-m-ach').onclick = () => { if (tsPop) tsPop.classList.add('hidden'); this.openAchievementsModal(); };
      if ($('v18-m-codex')) $('v18-m-codex').onclick = () => { if (tsPop) tsPop.classList.add('hidden'); this.openCodexModal('codex'); };
      if ($('v18-m-mute')) {
        $('v18-m-mute').onclick = () => {
          const muted = this.toggleMute();
          this.toast(muted ? '音效已静音' : '音效已开启');
          this.renderThemeSanctum();
        };
      }

      // Wire bottom theme dock
      const dock = $('v18-ts-dock');
      if (dock) {
        dock.querySelectorAll('.v18-ts-slice').forEach((card) => {
          const tid = card.dataset.focusTheme;
          card.onclick = () => {
            if (this.previewThemeId !== tid) {
              this.focusThemeSanctum(tid, true);
            }
          };
          card.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              card.click();
            }
          };
        });
      }

      this._updateThemeSanctumShowcase(false);
    }

    _updateThemeSanctumShowcase(animateEnter = false) {
      const stage = $('v18-ts-showcase');
      if (!stage) return;
      this._stopLiveDomPortraits();

      const d = this.meta.data;
      const curHero = this.meta.isPreviewHero && this.meta.isPreviewHero(this.previewHeroId)
        ? this.meta.getHero(d.selectedHeroId || 'hero_01')
        : this.meta.getHero(this.previewHeroId || d.selectedHeroId || 'hero_01');
      const pv = this.meta.previewRunThemes(curHero);

      const idx = Math.max(0, LIVE_PACKS.findIndex((t) => t.id === this.previewThemeId));
      const tp = LIVE_PACKS[idx] || LIVE_PACKS[0];
      const th = D.THEMES[tp.id] || D.THEMES.core;
      const unlocked = this.meta.isThemeUnlocked(tp.id);
      const isPicked = unlocked && pv.themes.includes(tp.id);
      const isBanned = unlocked && pv.coreTheme !== tp.id && pv.bannedThemeId === tp.id;
      const canBan = this.meta.canBanTheme() && pv.coreTheme !== tp.id;
      const canBuy = d.orbs >= tp.cost;
      const grantHero = tp.grantHeroId ? this.meta.getHero(tp.grantHeroId) : null;
      const shortTitle = (tp.name || '').replace(/^主题包\s*·\s*/, '');
      const cleanDesc = (tp.desc || '').replace(/^(免费开放|已实装|可解锁|同捆解锁)\s*·\s*/, '');
      const code = String(idx + 1).padStart(2, '0');
      const tpHeroes = (D.SHOP_HEROES || []).filter((h) => h.theme === tp.id);
      const tpRelics = (D.RELICS || []).filter((r) => r.theme === tp.id);

      // Update focused state on bottom dock slices
      const dock = $('v18-ts-dock');
      if (dock) {
        dock.querySelectorAll('.v18-ts-slice').forEach((el) => {
          const active = el.dataset.focusTheme === tp.id;
          el.classList.toggle('is-focused', active);
          el.setAttribute('aria-pressed', active ? 'true' : 'false');
          if (active && animateEnter) {
            el.classList.remove('sheen-pop');
            void el.offsetWidth;
            el.classList.add('sheen-pop');
          }
        });
      }

      const defaultHero = tpHeroes[0];
      const renderLoreHero = (h) => `
        <div class="v18-lore-id">
          <span class="v18-rank-gem tier-${D.unitTierCls(h.tier)}">${D.unitTierLabel(h.tier)}</span>
          <div class="v18-lore-titles">
            <span class="v18-lore-kind">流派队员</span>
            <b class="v18-lore-name">${esc(h.shortName)}</b>
          </div>
          <span class="v18-lore-stat">${pxIcon('atk')}<b>${h.atk}</b></span>
        </div>
        <div class="v18-lore-sep" aria-hidden="true"></div>
        <p class="v18-lore-desc">${richText(h.desc)}</p>
      `;
      const renderLoreRelic = (r) => `
        <div class="v18-lore-id">
          <span class="v18-rank-gem tier-${r.tier}">${r.tier}</span>
          <div class="v18-lore-titles">
            <span class="v18-lore-kind">星界秘宝</span>
            <b class="v18-lore-name">${esc(r.name.replace(/^[^·]+·\s*/, ''))}</b>
          </div>
        </div>
        <div class="v18-lore-sep" aria-hidden="true"></div>
        <p class="v18-lore-desc">${richText(r.desc)}</p>
      `;

      let ctaHtml;
      if (!unlocked) {
        const buyLbl = grantHero
          ? `${tp.cost} 宝珠解锁「${esc(shortTitle)}+${esc(grantHero.name)}」`
          : `${tp.cost} 宝珠解锁流派`;
        ctaHtml = `<button type="button" class="v18-ts-cta unlock ${canBuy ? 'ready' : ''}" id="v18-ts-action" ${canBuy ? '' : 'disabled'}>
          ${pxIcon('orb')} ${canBuy ? buyLbl : `需 ${tp.cost} 宝珠（差 ${tp.cost - d.orbs}）`}
        </button>`;
      } else if (tp.id === pv.coreTheme) {
        ctaHtml = '<span class="v18-ts-note">主将专属 · 本局必出</span>';
      } else if (pv.canPickWish || pv.canUnlockWish) {
        const isWish = pv.wishTheme === tp.id;
        ctaHtml = `<button type="button" class="v18-ts-cta ${isWish ? 'picked' : 'equip'}" id="v18-ts-action">
          ${isWish ? '取消本局指定' : pv.canPickWish ? '指定本局出场' : '看广告指定本局流派'}
        </button>${canBan ? `<button type="button" class="v18-ts-cta rand" id="v18-ts-ban">${isBanned ? '恢复随机抽取' : '移出随机池 · 限 1'}</button>` : ''}`;
      } else if (canBan) {
        ctaHtml = isBanned
          ? `<button type="button" class="v18-ts-cta rand" id="v18-ts-action">恢复随机抽取</button>`
          : `<button type="button" class="v18-ts-cta equip" id="v18-ts-action">从随机池移除 · 限 1 个</button>`;
      } else {
        ctaHtml = `<span class="v18-ts-note">${pxIcon('check')} 已解锁 · 开满 5 包可屏蔽 1 包</span>`;
      }

      const cursorSvg = `<svg class="v18-cursor-gem" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">
        <rect x="5" y="1" width="2" height="2" fill="#fff6d0"/>
        <rect x="3" y="3" width="6" height="2" fill="currentColor"/>
        <rect x="2" y="5" width="8" height="2" fill="#ffffff"/>
        <rect x="3" y="7" width="6" height="2" fill="currentColor"/>
        <rect x="5" y="9" width="2" height="2" fill="currentColor"/>
      </svg>`;

      stage.style.setProperty('--th-col', th.color);
      stage.style.setProperty('--th-bg', th.bg);
      stage.innerHTML = `
        <div class="v18-ts-layout ${animateEnter ? 'is-entering' : ''}">
          <!-- 标题与流派操作 -->
          <div class="v18-ts-hero-header">
            <div class="v18-ts-head-left">
              <div class="v18-ts-kicker-line">
                <i class="v18-kicker-diamond" aria-hidden="true"></i>
                <span class="v18-ts-code">${code} / ${String(LIVE_PACKS.length).padStart(2, '0')} · ${this._themeMetaCode(tp.id)}</span>
                <span class="v18-ts-state-txt ${isPicked ? 'picked' : (unlocked ? 'owned' : 'locked')}">
                   ${pv.coreTheme === tp.id ? '· 主将专属' : isBanned ? '· 已从随机池移除' : (isPicked ? '· 本局参战中' : (unlocked ? '· 已加入酒馆轮换' : '· 未解锁'))}
                </span>
              </div>
              <div class="v18-ts-title-row">
                <h2 class="v18-ts-title">${esc(shortTitle)}</h2>
                <p class="v18-ts-desc">${esc(cleanDesc)}</p>
              </div>
            </div>
            <div class="v18-ts-head-cta">
              ${ctaHtml}
            </div>
          </div>

          <!-- ROW 2: Symmetric Open Dual-Wing Arena (ZERO boxed-in relic container!) -->
          <div class="v18-ts-arena">
            <!-- 每个流派按实际队员数量分两排 -->
            <div class="v18-arena-units">
              <div class="v18-wing-label">
                <span class="v18-wl-main">流派队员</span>
                <span class="v18-wl-line" aria-hidden="true"></span>
                <span class="v18-wl-sub">${tpHeroes.length} 人 · 点选看招式</span>
              </div>
              <div class="v18-ts-dais-wrap">
                <div class="v18-ts-dais-ring" aria-hidden="true"></div>
                <div class="v18-ts-squad-row" style="--cols:${Math.ceil(tpHeroes.length / 2)}">
                  ${tpHeroes.map((h, i) => `
                    <button type="button" class="v18-live-hero ${i === 0 ? 'is-inspected' : ''}" data-ts-hero-idx="${i}">
                      <span class="v18-lh-spotlight" aria-hidden="true"></span>
                      <span class="v18-lh-cursor">${cursorSvg}</span>
                      <span class="v18-rank-gem sm tier-${D.unitTierCls(h.tier)}">${D.unitTierLabel(h.tier)}</span>
                      <canvas class="v18-live-canvas" width="96" height="96"
                        data-live-unit="${esc(h.unitId)}" data-live-id="${esc(h.id)}"
                        data-live-flip="${h.id !== 'u_dic_astro' && i % Math.ceil(tpHeroes.length / 2) >= Math.ceil(tpHeroes.length / 4) ? '1' : '0'}"
                        data-live-phase="${(i * 0.42).toFixed(2)}"></canvas>
                      <span class="v18-lh-halo" aria-hidden="true"></span>
                      <span class="v18-lh-name">${esc(h.shortName)}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
            </div>

            <!-- 专属秘宝同样排成两行 -->
            <div class="v18-arena-relics">
              <div class="v18-wing-label">
                <span class="v18-wl-main">专属星界秘宝</span>
                <span class="v18-wl-line" aria-hidden="true"></span>
                <span class="v18-wl-sub">${tpRelics.length} 件 · 点选看效果</span>
              </div>
              <div class="v18-ts-relics-row" style="--cols:${Math.ceil(tpRelics.length / 2)}">
                ${tpRelics.map((r, i) => `
                  <button type="button" class="v18-ts-relic tier-${r.tier}" data-ts-relic-idx="${i}" title="${esc(r.name)}">
                    <span class="v18-tr-cursor">${cursorSvg}</span>
                    <div class="v18-tr-socket-wrap">
                      <div class="v18-tr-socket">
                        <div class="v18-tr-glow" aria-hidden="true"></div>
                        ${this.renderSafeIconImg(r.icon, tp.id, 'v18-tr-img')}
                      </div>
                      <span class="v18-rank-gem xs tier-${r.tier}">${r.tier}</span>
                    </div>
                    <span class="v18-tr-name">${esc(r.name.replace(/^[^·]+·\s*/, ''))}</span>
                  </button>
                `).join('')}
              </div>
            </div>
          </div>

          <!-- ROW 3: Full-Width FIXED-HEIGHT Obsidian Lore Plaque (serves BOTH heroes & relics, ZERO jump!) -->
          <div class="v18-ts-lore-plaque" id="v18-ts-inspector" aria-live="polite">
            ${defaultHero ? renderLoreHero(defaultHero) : `<p class="v18-lore-desc">${esc(cleanDesc)}</p>`}
          </div>
        </div>
      `;

      // Start live Duelyst idle/attack animation for every hero on the dais
      this._startLiveDomPortraits(stage);

      const syncSpotlightToEl = (el) => {
        if (!el || !this.themeSanctumStage) return;
        const rootEl = $('v18-sanctum-root');
        if (!rootEl) return;
        const rRect = rootEl.getBoundingClientRect();
        const eRect = el.getBoundingClientRect();
        const sx = rRect.width > 0 ? ((eRect.left + eRect.width * 0.5 - rRect.left) * (1280 / rRect.width)) : 320;
        this.themeSanctumStage.setSpotlightScreenX(sx, true);
      };
      setTimeout(() => {
        const firstHeroBtn = stage.querySelector('.v18-live-hero.is-inspected');
        if (firstHeroBtn) syncSpotlightToEl(firstHeroBtn);
      }, 30);

      const inspector = $('v18-ts-inspector');
      const setInspectorHero = (h, btnEl) => {
        stage.querySelectorAll('.v18-live-hero, .v18-ts-relic').forEach((el) => el.classList.remove('is-inspected'));
        if (btnEl) {
          btnEl.classList.add('is-inspected');
          syncSpotlightToEl(btnEl);
        }
        if (inspector && h) inspector.innerHTML = renderLoreHero(h);
      };
      const setInspectorRelic = (r, btnEl) => {
        stage.querySelectorAll('.v18-live-hero, .v18-ts-relic').forEach((el) => el.classList.remove('is-inspected'));
        if (btnEl) {
          btnEl.classList.add('is-inspected');
          syncSpotlightToEl(btnEl);
        }
        if (inspector && r) inspector.innerHTML = renderLoreRelic(r);
      };

      stage.querySelectorAll('[data-ts-hero-idx]').forEach((btn) => {
        const h = tpHeroes[Number(btn.dataset.tsHeroIdx)];
        if (!h) return;
        const cv = btn.querySelector('canvas[data-live-unit]');
        btn.onfocus = () => setInspectorHero(h, btn);
        btn.onclick = () => {
          setInspectorHero(h, btn);
          this._triggerLivePortraitAttack(cv);
          if (this.audio && this.audio.playSlash) this.audio.playSlash();
        };
      });

      stage.querySelectorAll('[data-ts-relic-idx]').forEach((btn) => {
        const r = tpRelics[Number(btn.dataset.tsRelicIdx)];
        if (!r) return;
        btn.onfocus = () => setInspectorRelic(r, btn);
        btn.onclick = () => {
          setInspectorRelic(r, btn);
          if (this.audio && this.audio.playPickup) this.audio.playPickup();
        };
      });

      const toggleBan = () => {
        if (!canBan || !this.meta.toggleBanTheme(tp.id)) return;
        const banned = this.meta.data.bannedThemeId === tp.id;
        if (banned) this.audio.playDrop();
        else this.audio.playPickup();
        this.toast(banned ? `已将「${shortTitle}」移出随机池` : `已恢复「${shortTitle}」随机抽取`);
        this.renderThemeSanctum();
      };
      const banBtn = $('v18-ts-ban');
      if (banBtn) banBtn.onclick = toggleBan;
      const actionBtn = $('v18-ts-action');
      if (actionBtn) {
        actionBtn.onclick = () => {
          if (!unlocked) {
            const product = grantHero ? `「${shortTitle}」及主将${grantHero.name}` : `「${shortTitle}」`;
            this.askPlayer('解锁主题包', `花费 ${tp.cost} 宝珠解锁${product}，当前持有 ${d.orbs} 宝珠。新流派将优先加入酒馆。`, '确认解锁', () => {
              if (!this.meta.buyThemePack(tp.id)) { this.renderThemeSanctum(); return; }
              if (this.audio.playCheer) this.audio.playCheer();
              else this.audio.playPickup();
              this.toast(grantHero
                ? `已同捆解锁「${shortTitle}」流派与主将【${grantHero.name}】！`
                : `已解锁「${shortTitle}」流派！`);
              if (this.themeSanctumStage) this.themeSanctumStage.triggerBurst(tp.id, true);
              this.syncPrepTopRail();
              this.renderThemeSanctum();
            });
            return;
          }
          if ((pv.canPickWish || pv.canUnlockWish) && tp.id !== pv.coreTheme) {
            this.chooseRunTheme(curHero.id, tp.id, () => this.renderThemeSanctum());
            return;
          }
          toggleBan();
        };
      }
    }

    startNewRun(heroId = 'hero_01', isTrial = false, opts = {}) {
      if (this.meta.isPreviewHero && this.meta.isPreviewHero(heroId)) {
        this.toast('该主将即将登场，当前可先预览立绘');
        return;
      }
      this.audio.ensure();
      const baseHero = this.meta.getHero(heroId);
      if (!isTrial && !this._pendingTutorial && this.meta.setSelectedPlayableHero) {
        this.meta.setSelectedPlayableHero(baseHero.id);
      }
      const hero = M.buildEffectiveHero ? M.buildEffectiveHero(baseHero, []) : { ...baseHero, evoFx: {}, evoList: [], evoTier: 1 };
      const themeSetup = this._pendingTutorial
        ? { themes: ['discard', 'frost', 'poison'], bonusMult: 1 }
        : this.meta.resolveRunThemes(baseHero, { randomHeroBonus: Boolean(opts && opts.randomHeroBonus) });
      if (!this._pendingTutorial && this.meta.data.prepWishTheme) this.meta.consumePrepWish();
      const activeRelicPool = D.getActiveRelics(themeSetup.themes);
      const startRelics = [];

      const asc = this.meta.getAscension(this.meta.data.selectedAscension || 0);
      this.run = {
        runId: 'run_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        hero,
        heroEvolutions: [],
        pendingHeroEvoStage: null,
        ascension: asc.lv,
        isTrial,
        randomHeroSortie: Boolean(opts && opts.randomHeroBonus),
        poolConsumed: false,
        activeThemes: themeSetup.themes,
        shardBonusMult: themeSetup.bonusMult,
        wave: 1,
        chapter: 1,
        stage: 'outpost',
        lastClearedStage: null,
        maxWaves: 8,
        chaptersCleared: 0,
        phase: 'battle',
        gold: hero.startGold || 6,
        roster: D.createStarterRoster(themeSetup.themes),
        relics: startRelics,
        maxRelicSlots: 5 + (hero.extraRelicSlots || 0),
        slotLevels: { slot1: 1, slot2: 1, slot3: 1, hand: 1 },
        slotMods: { slot1: [], slot2: [], slot3: [], hand: [] },
        slotUpgradesSeen: 0,
        contracts: [],
        activeContractId: null,
        pendingSkipTags: [],
        nextSkipTagId: null,
        totalKills: 0,
        peakHit: 0,
        adReviveLeft: 1,
        adRerollLeft: this._pendingTutorial ? 0 : 1,
        encounterSeq: D.rollEncounterSeq ? D.rollEncounterSeq(8, Math.random, { themes: themeSetup.themes }) : null
      };
      if (this._pendingTutorial) {
        // 两场练习固定为进阶 0，独立于正式存档。
        this._pendingTutorial = false;
        this.run.isTutorial = true;
        this.run.encounterSeq = null; // 教程关固定打第 1 章旧 Boss
        this.run.stage = 'boss';
        this.run.ascension = 0;
        this.run.relics = [];
      }
      if (L) L.initRun(this.run);
      this.selectedRelicUid = null;
      this.meta.saveActiveRun(this.run);
      if (this.heroMusterStage) this.heroMusterStage.stop();
      if (this.themeSanctumStage) this.themeSanctumStage.stop();
      if (this.titleRain && this.titleRain.stop) this.titleRain.stop();
      this._stopLiveDomPortraits();
      $('title-screen-view').classList.add('hidden');
      $('deck-select-modal').classList.add('hidden');
      this._closePayoutModal();
      // 卡米拉：开局先签一份契约（docs/设计-英雄重写.md 4.10）
      if (hero.evoFx && hero.evoFx.contracts && !this.run.isTutorial) {
        const st0 = this.run.stage;
        this.openHeroEvolutionModal(2, () => this.startWaveBattle(1, st0));
        return;
      }
      this.startWaveBattle(1, this.run.stage);
    }

    _hexToRgbCsv(hex, fallback = '255, 217, 102') {
      if (!hex || typeof hex !== 'string') return fallback;
      const c = hex.trim().replace('#', '');
      if (c.length === 3) {
        const r = parseInt(c[0] + c[0], 16);
        const g = parseInt(c[1] + c[1], 16);
        const b = parseInt(c[2] + c[2], 16);
        return Number.isNaN(r) ? fallback : `${r}, ${g}, ${b}`;
      }
      if (c.length === 6) {
        const r = parseInt(c.slice(0, 2), 16);
        const g = parseInt(c.slice(2, 4), 16);
        const b = parseInt(c.slice(4, 6), 16);
        return Number.isNaN(r) ? fallback : `${r}, ${g}, ${b}`;
      }
      return fallback;
    }

    _evolutionRows(evos) {
      const atoneAt = evos.findIndex(e => e.fx?.atonement);
      return evos.map((ev, i) => {
        const contract = ev.kind === 'contract';
        const cleared = contract && i < atoneAt;
        const tier = ev.tier === 3 || (!ev.tier && i > 0) ? 'Ⅲ' : 'Ⅱ';
        const label = contract ? (cleared ? '已赎罪' : '已签') : `${ev.kind === 'exclusive' ? '专属' : '通用'}·${tier}`;
        const lines = String(ev.desc || '').split('<br>');
        const detail = (cleared ? lines.slice(0,1) : lines).map(richText).join('<br>');
        return { label, name:ev.name, detail };
      });
    }

    applyBattleHeroVisuals(hero) {
      const battleView = $('battle-view');
      if (!battleView || !hero) return;
      const acc = hero.accent || '#ffd966';
      const acc2 = hero.accent2 || '#ff6e96';
      battleView.style.setProperty('--bt-acc', acc);
      battleView.style.setProperty('--bt-acc2', acc2);
      battleView.style.setProperty('--bt-acc-rgb', this._hexToRgbCsv(acc, '255, 217, 102'));
      battleView.style.setProperty('--bt-acc2-rgb', this._hexToRgbCsv(acc2, '255, 110, 150'));

      const avatar = $('bt-hero-avatar');
      if (avatar) {
        avatar.src = hero.portraitChar || hero.portrait || '';
        avatar.alt = hero.name || '';
        avatar.style.objectPosition = hero.avatarPos || '50% 22%';
      }
      const evoTier = hero.evoTier || 1;
      const roman = evoTier >= 3 ? 'Ⅲ' : evoTier === 2 ? 'Ⅱ' : 'Ⅰ';
      const tierBadge = $('bt-hero-tier-badge');
      if (tierBadge) {
        tierBadge.textContent = roman;
        tierBadge.classList.toggle('is-evolved', evoTier >= 2);
        tierBadge.classList.toggle('is-max', evoTier >= 3);
      }
      const evos = (this.run && Array.isArray(this.run.heroEvolutions)) ? this.run.heroEvolutions : [];
      const evoRowsHtml = evos.length > 0
        ? `<div class="bht-evo-block">
            <div class="bht-passive-title">已觉醒进化词条 (${roman}阶)</div>
            ${this._evolutionRows(evos).map(ev => `
              <div class="bht-evo-item">
                <span class="bht-evo-tag">${ev.label}</span>
                <div class="bht-evo-copy">
                  <strong>${esc(ev.name)}</strong>
                  <span>${ev.detail}</span>
                </div>
              </div>
            `).join('')}
          </div>`
        : '';
      const tip = $('bt-hero-tip');
      if (tip) {
        tip.classList.add('hidden');
        tip.innerHTML = `
          <div class="bht-head">
            <strong class="bht-name">${esc(hero.name || '')}</strong>
            <span class="bht-code">NO.${esc(hero.code || '01')} · ${roman}阶</span>
          </div>
          <div class="bht-passive-title">主将初始被动</div>
          <div class="bht-passive-desc">${richText(hero.desc || '')}</div>
          ${evoRowsHtml}
        `;
      }
      const medallion = $('bt-hero-medallion');
      if (medallion && !this._heroMedallionBound) {
        this._heroMedallionBound = true;
        medallion.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const t = $('bt-hero-tip');
          if (!t) return;
          const willShow = t.classList.contains('hidden');
          this._clearBattleDetails();
          t.scrollTop = 0;
          t.classList.toggle('hidden', !willShow);
          if (willShow && this.audio && this.audio.playPickup) this.audio.playPickup();
        });
      }
      const cutin = $('bt-hero-cutin');
      if (cutin) {
        if (this._heroCutInTimer) {
          clearTimeout(this._heroCutInTimer);
          this._heroCutInTimer = null;
        }
        cutin.classList.remove('playing');
        cutin.classList.add('hidden');
      }
      if (hero.startShield || hero.startBossPoison) {
        setTimeout(() => this.pulseHeroMedallion(), 420);
      }
    }

    pulseHeroMedallion() {
      const m = $('bt-hero-medallion');
      if (!m) return;
      m.classList.remove('pulse-passive');
      void m.offsetWidth;
      m.classList.add('pulse-passive');
    }

    refreshEffectiveHero() {
      if (!this.run || !this.run.hero) return null;
      const baseHero = this.meta.getHero(this.run.hero.id) || this.run.hero;
      const evos = Array.isArray(this.run.heroEvolutions) ? this.run.heroEvolutions : [];
      const eff = M.buildEffectiveHero ? M.buildEffectiveHero(baseHero, evos) : { ...baseHero, evoFx: {}, evoList: evos, evoTier: 1 + evos.length };
      this.run.hero = eff;
      this.run.maxRelicSlots = 5 + (eff.extraRelicSlots || 0) + (this.hasContract('c_relic_cabinet') ? 1 : 0);
      this.run.squadMaxHp = Math.max(40, D.SQUAD_MAX_HP + (eff.maxHpBonus || 0));
      if (typeof this.run.squadHp === 'number') this.run.squadHp = Math.min(this.run.squadHp, this.run.squadMaxHp); // 契约降上限时当前血量同步压低（否则商店显示 80/60）
      return eff;
    }

    // Lightweight battle trigger feedback: pulses top-left medallion + 0.85s floating trait pill
    flashHeroEvoProc(tags) {
      const list = Array.isArray(tags) ? tags.filter(Boolean) : (tags ? [String(tags)] : []);
      if (!list.length) return;
      this.pulseHeroMedallion();
      const el = $('bt-hero-proc-toast');
      if (!el) return;
      if (this._heroProcToastTimer) {
        clearTimeout(this._heroProcToastTimer);
        this._heroProcToastTimer = null;
      }
      el.textContent = `✦ ${list.slice(0, 2).join(' · ')}`;
      el.classList.remove('hidden', 'playing');
      void el.offsetWidth;
      el.classList.add('playing');
      this._heroProcToastTimer = setTimeout(() => {
        el.classList.remove('playing');
        el.classList.add('hidden');
        this._heroProcToastTimer = null;
      }, 950);
    }

    // Heavyweight DNF-style pure-character awakening Cut-in (flash + shockwave + phantom afterimage + sparks)
    playDnfAwakeningCutIn(title, sub = '', opts = {}) {
      return new Promise((resolve) => {
        const el = $('dnf-cutin-overlay');
        const hero = opts.hero || ((this.run && this.run.hero)
          ? (this.meta.getHero(this.run.hero.id) || this.run.hero)
          : null);
        if (!el || !hero) { resolve(); return; }
        if (this._dnfCutInTimer) {
          clearTimeout(this._dnfCutInTimer);
          this._dnfCutInTimer = null;
        }
        if (this._dnfFxRaf) {
          cancelAnimationFrame(this._dnfFxRaf);
          this._dnfFxRaf = 0;
        }
        const acc = opts.color || hero.accent || '#ffd966';
        const acc2 = opts.color2 || hero.accent2 || '#ff5c8a';
        const accRgb = this._hexToRgbCsv(acc, '255, 217, 102');
        const acc2Rgb = this._hexToRgbCsv(acc2, '255, 92, 138');
        el.style.setProperty('--dnf-acc', acc);
        el.style.setProperty('--dnf-acc2', acc2);
        el.style.setProperty('--dnf-acc-rgb', accRgb);
        el.style.setProperty('--dnf-acc2-rgb', acc2Rgb);

        const src = hero.cutout || hero.portraitChar || hero.portrait || '';
        const charImg = $('v20-dnf-char');
        if (charImg) { charImg.src = src; charImg.alt = hero.name || ''; }
        const ghostImg = $('v20-dnf-ghost');
        if (ghostImg) { ghostImg.src = src; }

        const tierNum = (this.run && this.run.hero && this.run.hero.evoTier) || 1;
        const roman = tierNum >= 3 ? 'Ⅲ' : tierNum === 2 ? 'Ⅱ' : 'Ⅰ';
        const kickerEl = $('v20-dnf-kicker');
        if (kickerEl) kickerEl.textContent = opts.kicker || `NO.${hero.code || '01'} · ${hero.codename || 'AWAKENING'} · ${roman}`;
        const titleEl = $('v20-dnf-title');
        if (titleEl) titleEl.textContent = title || '主将觉醒';

        const durationMs = opts.duration || 1080;
        const bgCv = $('v20-dnf-fx-canvas');
        const fgCv = $('v20-dnf-fg-canvas');
        const bgCtx = bgCv ? bgCv.getContext('2d') : null;
        const fgCtx = fgCv ? fgCv.getContext('2d') : null;
        if (fgCtx && fgCv) fgCtx.clearRect(0, 0, fgCv.width, fgCv.height);

        const streaks = Array.from({ length: 28 }, () => ({
          x: 240 + Math.random() * 800,
          y: 420 + Math.random() * 340,
          len: 90 + Math.random() * 190,
          vy: -(900 + Math.random() * 1100),
          w: 1.5 + Math.random() * 2.8,
          a: 0.32 + Math.random() * 0.50,
          hot: Math.random() < 0.4
        }));

        const t0 = performance.now();
        const renderFx = (now) => {
          const elapsed = (now - t0) / 1000;
          const p = Math.min(1, elapsed / (durationMs / 1000));
          const fadeOut = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;

          if (bgCtx && bgCv) {
            bgCtx.clearRect(0, 0, bgCv.width, bgCv.height);
            bgCtx.save();
            bgCtx.globalCompositeOperation = 'lighter';

            // Signature DNF Awakening FX: dual expanding shockwave rings + rising kinetic speed-lines
            if (elapsed < 0.72) {
              const rp = elapsed / 0.72;
              const easeR = 1 - Math.pow(1 - rp, 3);
              const rad1 = 76 + easeR * 560;
              const alpha1 = (1 - rp) * 0.74;
              bgCtx.strokeStyle = `rgba(${accRgb}, ${alpha1.toFixed(3)})`;
              bgCtx.lineWidth = Math.max(1.5, 13 * (1 - rp));
              bgCtx.beginPath();
              bgCtx.ellipse(640, 410, rad1, rad1 * 0.68, 0, 0, Math.PI * 2);
              bgCtx.stroke();

              const rad2 = 44 + easeR * 395;
              bgCtx.strokeStyle = `rgba(255, 248, 224, ${(alpha1 * 0.86).toFixed(3)})`;
              bgCtx.lineWidth = Math.max(1, 4.5 * (1 - rp));
              bgCtx.beginPath();
              bgCtx.ellipse(640, 410, rad2, rad2 * 0.68, 0, 0, Math.PI * 2);
              bgCtx.stroke();
            }
            for (const s of streaks) {
              const sy = s.y + s.vy * elapsed;
              const wrappedY = ((sy % 920) + 920) % 920 - 120;
              const grad = bgCtx.createLinearGradient(s.x, wrappedY, s.x, wrappedY + s.len);
              const col = s.hot ? '255, 246, 214' : accRgb;
              grad.addColorStop(0, `rgba(${col}, 0)`);
              grad.addColorStop(0.45, `rgba(${col}, ${(s.a * fadeOut).toFixed(3)})`);
              grad.addColorStop(1, `rgba(${acc2Rgb}, 0)`);
              bgCtx.strokeStyle = grad;
              bgCtx.lineWidth = s.w;
              bgCtx.beginPath();
              bgCtx.moveTo(s.x, wrappedY);
              bgCtx.lineTo(s.x, wrappedY + s.len);
              bgCtx.stroke();
            }
            bgCtx.restore();
          }

          if (p < 1) {
            this._dnfFxRaf = requestAnimationFrame(renderFx);
          } else {
            this._dnfFxRaf = 0;
          }
        };

        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          if (this._dnfCutInTimer) {
            clearTimeout(this._dnfCutInTimer);
            this._dnfCutInTimer = null;
          }
          if (this._dnfFxRaf) {
            cancelAnimationFrame(this._dnfFxRaf);
            this._dnfFxRaf = 0;
          }
          if (bgCtx && bgCv) bgCtx.clearRect(0, 0, bgCv.width, bgCv.height);
          if (fgCtx && fgCv) fgCtx.clearRect(0, 0, fgCv.width, fgCv.height);
          el.onclick = null;
          el.classList.remove('playing');
          el.classList.add('hidden');
          resolve();
        };
        el.onclick = finish;
        el.classList.remove('hidden', 'playing');
        void el.offsetWidth;
        el.classList.add('playing');
        this._dnfFxRaf = requestAnimationFrame(renderFx);
        this.pulseHeroMedallion();
        if (this.audio && this.audio.playRankStamp) this.audio.playRankStamp('S');
        this._dnfCutInTimer = setTimeout(finish, durationMs);
      });
    }

    _renderEvolutionChoices(baseHero, pack, stage, preview) {
      window.MT.tips?.clear?.();
      const modal = $('hero-evo-modal');
      modal.onclick = null;
      modal.querySelector('#evo-preview-close')?.remove();
      if (preview) {
        const close = document.createElement('button');
        close.id = 'evo-preview-close';
        close.textContent = '关闭预览';
        close.onclick = () => {
          modal.classList.add('hidden');
          modal.onclick = null;
        };
        modal.querySelector('.v20-evo-head').append(close);
      }
      const acc = baseHero.accent || '#ffd966';
      const acc2 = baseHero.accent2 || '#ff5c8a';
      modal.style.setProperty('--evo-acc', acc);
      modal.style.setProperty('--evo-acc2', acc2);
      modal.style.setProperty('--evo-acc-rgb', this._hexToRgbCsv(acc, '255, 217, 102'));

      const img = $('v20-evo-portrait');
      if (img) {
        img.src = baseHero.portrait || '';
        img.alt = baseHero.name || '';
        img.style.objectPosition = baseHero.slicePos || '50% 20%';
      }
      if ($('v20-evo-code')) $('v20-evo-code').textContent = `NO.${baseHero.code || '01'} · ${baseHero.codename || ''}${preview ? ' · 预览模式' : ''}`;
      if ($('v20-evo-hero-name')) $('v20-evo-hero-name').textContent = baseHero.name || '';
      if ($('v20-evo-quote')) $('v20-evo-quote').textContent = pack.quote || '';
      const contracts = pack.options.some(opt => opt.kind === 'contract');
      const title = contracts ? '深渊契约' : '主将进化';
      modal.classList.toggle('is-contract', contracts);
      const hint = contracts
        ? (pack.options.some(opt => opt.id === 'contract_decline')
          ? '新签秘宝占用普通秘宝槽，代价持续整局。也可拒绝。'
          : '首份契约自带 1 格秘宝槽，代价持续整局。')
        : '选择一项，本局持续生效，不占秘宝槽。';
      modal.setAttribute('aria-label', title);
      modal.querySelector('.v20-evo-title').textContent = title;
      modal.querySelector('.v20-evo-sub').textContent = preview ? '点选可预览演出，不影响当前对局。' : hint;
      $('v20-evo-stage-badge').textContent = pack.badge || `第 ${M.HERO_EVO_AFTER_WAVE[stage]} 章突破 · ${stage === 2 ? 'Ⅰ → Ⅱ' : 'Ⅱ → Ⅲ'} 阶`;
      const traits = $('v20-evo-current-traits');
      const previous = preview ? [] : this.run.heroEvolutions || [];
      // Contract descriptions contain a line break between the reward and its cost.
      const describe = desc => String(desc || '').split('<br>').map(richText).join('<br>');
      traits.innerHTML = `
        <div class="v20-ect-row"><span>初始${esc(baseHero.skillType || '技能')}</span><p>${describe(baseHero.desc)}</p></div>
        ${this._evolutionRows(previous).map(ev => `<div class="v20-ect-row is-evo"><span>${ev.label} · ${esc(ev.name)}</span><p>${ev.detail}</p></div>`).join('')}`;
      traits.scrollTop = 0;
      const cards = $('v20-evo-cards');
      cards.style.gridTemplateColumns = `repeat(${pack.options.length}, minmax(0, 1fr))`;
      cards.innerHTML = pack.options.map((opt, idx) => {
        const decline = opt.id === 'contract_decline';
        const relic = contracts && D.RELICS.find(r => r.id === opt.fx?.grantRelicId);
        const badge = contracts ? (decline ? '保留原状' : (relic?.tier || '') + ' 阶秘宝') :
          opt.kind === 'exclusive' ? (opt.route ? `主将专属 · 路线 ${opt.route}` : '主将专属进化') : '通用规则进化';
        const action = preview ? '预览演出' : decline ? '拒绝本次契约' : contracts ? '签订契约' : '选择此项';
        const exclusive = opt.kind === 'exclusive' || (contracts && !decline);
        const url = relic ? this.getIconUrlSafe(relic.icon) : MT.AceArt.choice(opt.id);
        // 保留数据中的实际效果和代价。货品名称和路线已在标题标注。
        const [ability, cost] = opt.desc.split('<br>');
        const desc = (relic ? ability.replace(/^获得.+?秘宝【.+?】：/, '') : ability)
          .replace(/^路线 [AB]：/, '').replace(/^路线 [AB]（([^）]+)）：/, '$1 · ');
        const change = desc.match(/^(.*?)(\d+% → \d+%)；(.+)$/);
        const effect = change
          ? `${describe(change[1])}<b class="ace-change">${esc(change[2])}</b>${describe(change[3])}`
          : describe(desc);
        return `
          <button type="button" class="v20-evo-card ${exclusive ? 'is-exclusive' : 'is-general'}" data-evo-idx="${idx}">
            <div class="v20-ec-top"><span class="v20-ec-badge ${exclusive ? 'ex' : 'gen'}">${esc(badge)}</span></div>
            <span class="ace-sigil"><img alt="" src="${esc(url)}"></span>
            <strong class="v20-ec-name">${esc(contracts ? opt.name.replace(/^契约\s*·\s*/, '') : opt.name)}</strong>
            <p class="v20-ec-desc">${effect}${cost ? `<span class="ace-price">${describe(cost)}</span>` : ''}</p>
            <span class="v20-ec-cta">${action} →</span>
          </button>`;
      }).join('');
      return cards;
    }

    // Full-screen hero evolution ceremony (after W2 -> II, after W5 -> III; see M.HERO_EVO_AFTER_WAVE)
    openHeroEvolutionModal(stage, onComplete) {
      const modal = $('hero-evo-modal');
      if (!modal || !this.run || !M.pickHeroEvolutionOptions) {
        if (onComplete) onComplete();
        return;
      }
      const effHero = this.refreshEffectiveHero() || this.run.hero;
      const baseHero = this.meta.getHero(effHero.id) || effHero;
      const pickedIds = (this.run.heroEvolutions || []).map((e) => e.id);
      let pack = (this.run.pendingHeroEvoPack && this.run.pendingHeroEvoPack.stage === stage)
        ? this.run.pendingHeroEvoPack
        : null;
      if (!pack) {
        pack = { ...M.pickHeroEvolutionOptions(baseHero.id, stage, pickedIds, this.run), stage };
        this.run.pendingHeroEvoPack = pack;
      }
      this.run.pendingHeroEvoStage = stage;
      this.meta.saveActiveRun(this.run);

      const cardsWrap = this._renderEvolutionChoices(baseHero, pack, stage, false);
      if (cardsWrap) {
        cardsWrap.querySelectorAll('[data-evo-idx]').forEach((btn) => {
          const chosen = pack.options[Number(btn.dataset.evoIdx)];
          if (!chosen) return;
          const accept = async () => {
            if (this.run?.pendingHeroEvoPack !== pack) return;
            modal.classList.add('hidden');
            if (chosen.id !== 'contract_decline') this.run.heroEvolutions = [...(this.run.heroEvolutions || []), chosen];
            this.run.pendingHeroEvoStage = null;
            this.run.pendingHeroEvoPack = null;
            if (L) L.onHeroEvolution(this.run, stage, pack.options, chosen);

            // 一次性效果（和模拟器共用 M.applyEvolutionGrants）
            const f = chosen.fx || {};
            if (f.immediateAllSlotsUp) {
              const sl = this.run.slotLevels || { slot1: 1, slot2: 1, slot3: 1, hand: 1 };
              sl.slot1 += f.immediateAllSlotsUp; sl.slot2 += f.immediateAllSlotsUp; sl.slot3 += f.immediateAllSlotsUp; sl.hand += f.immediateAllSlotsUp;
              this.run.slotLevels = sl;
            }
            this.refreshEffectiveHero();
            const grantMsgs = M.applyEvolutionGrants ? M.applyEvolutionGrants(this.run, chosen, D) : [];
            grantMsgs.forEach((m) => this.toast(m));
            this.meta.saveActiveRun(this.run);

            if (chosen.id === 'contract_decline') {
              this.toast('已拒绝本次契约');
              if (onComplete) onComplete();
              return;
            }
            await this.playDnfAwakeningCutIn(
              chosen.kind === 'contract' ? chosen.name : `${stage === 2 ? 'Ⅱ阶觉醒' : 'Ⅲ阶觉醒'} · ${chosen.name}`,
              chosen.desc,
              { style: stage === 3 ? 'eclipse' : 'rise', kicker: `NO.${baseHero.code || '01'} · ${baseHero.codename || ''} · ${stage === 2 ? 'Ⅱ' : 'Ⅲ'}`, duration: stage === 3 ? 1120 : 1060 }
            );
            if (onComplete) onComplete();
          };
          btn.onclick = () => {
            const sale = chosen.fx?.grantRelicId && this.run.heroEvolutions?.some(e => e.kind === 'contract')
              ? M.contractSale(this.run) : null;
            if (!sale) return accept();
            this.askPlayer('秘宝栏已满',
              `签约将出售【${sale.relic.shortName || sale.relic.name}】，获得 ${sale.gold}G。取消可返回重选。`,
              '出售并签约', accept);
          };
        });
      }

      modal.classList.remove('hidden');
      if (this.audio && this.audio.playPickup) this.audio.playPickup();
    }

    // Pure Preview-mode Hero Evolution Ceremony (for Effect Preview Studio inspection, zero run mutation)
    previewHeroEvolutionModal(heroId, stage = 2) {
      const modal = $('hero-evo-modal');
      if (!modal || !M.pickHeroEvolutionOptions) return;
      const baseHero = this.meta.getHero(heroId) || M.HEROES_META[0];
      const pack = M.pickHeroEvolutionOptions(baseHero.id, stage, []);
      const cardsWrap = this._renderEvolutionChoices(baseHero, pack, stage, true);
      if (cardsWrap) {
        cardsWrap.querySelectorAll('[data-evo-idx]').forEach((btn) => {
          btn.onclick = async () => {
            const chosen = pack.options[Number(btn.dataset.evoIdx)];
            modal.classList.add('hidden');
            if (chosen) {
              await this.playDnfAwakeningCutIn(
                chosen.kind === 'contract' ? chosen.name : `${stage === 2 ? 'Ⅱ阶觉醒' : 'Ⅲ阶觉醒'} · ${chosen.name}`,
                chosen.desc,
                { hero: baseHero, kicker: `NO.${baseHero.code || '01'} · ${baseHero.codename || ''} · ${stage === 2 ? 'Ⅱ' : 'Ⅲ'}`, duration: 1050 }
              );
            }
          };
        });
      }
      modal.onclick = (ev) => {
        if (ev.target === modal) {
          modal.classList.add('hidden');
          modal.onclick = null;
        }
      };
      modal.classList.remove('hidden');
      if (this.audio && this.audio.playPickup) this.audio.playPickup();
    }

    triggerHeroCutIn(title, sub = '', opts = {}) {
      const hero = (this.run && this.run.hero)
        ? (this.meta.getHero(this.run.hero.id) || this.run.hero)
        : null;
      const el = $('bt-hero-cutin');
      if (!el || !hero) {
        if (this.battleStage && this.battleStage.triggerCutIn) {
          this.battleStage.triggerCutIn(title, sub, opts.color || '#ffd966');
        }
        return;
      }
      if (this._heroCutInTimer) {
        clearTimeout(this._heroCutInTimer);
        this._heroCutInTimer = null;
      }
      const acc = opts.color || hero.accent || '#ffd966';
      const acc2 = opts.color2 || hero.accent2 || '#ff6e96';
      el.style.setProperty('--bhc-acc', acc);
      el.style.setProperty('--bhc-acc2', acc2);
      el.style.setProperty('--bhc-acc-rgb', this._hexToRgbCsv(acc, '255, 217, 102'));

      const charImg = $('bt-cutin-char');
      const bossCv = $('bt-cutin-boss-canvas');
      if (this._bossCutInRaf) { cancelAnimationFrame(this._bossCutInRaf); this._bossCutInRaf = 0; }
      el.classList.remove('is-boss-side');
      if (bossCv) bossCv.classList.add('hidden');
      if (charImg) {
        charImg.classList.remove('hidden');
        charImg.src = hero.portraitChar || hero.portrait || '';
        charImg.alt = hero.name || '';
        charImg.style.objectPosition = hero.avatarPos || '50% 22%';
      }
      const kickerEl = $('bt-cutin-kicker');
      if (kickerEl) kickerEl.textContent = `NO.${hero.code || '01'} · ${hero.codename || hero.name || ''}`;
      const titleEl = $('bt-cutin-title');
      if (titleEl) titleEl.textContent = title || '';
      const subEl = $('bt-cutin-sub');
      if (subEl) subEl.textContent = sub || '';

      el.classList.remove('hidden', 'playing');
      void el.offsetWidth;
      el.classList.add('playing');
      this.pulseHeroMedallion();
      if (this.battleStage && this.battleStage.triggerFlash) {
        this.battleStage.triggerFlash(acc, 0.20, 0.16);
      }
      this._heroCutInTimer = setTimeout(() => {
        el.classList.remove('playing');
        el.classList.add('hidden');
        this._heroCutInTimer = null;
      }, 980);
    }

    // 敌方右侧轻量觉醒切入（类似 DNF 觉醒横幅，镜像在右侧，用清晰像素 Boss 动画代替立绘）
    playBossSkillCutIn(bossCfg, title, sub = '', opts = {}) {
      return new Promise((resolve) => {
        const el = $('bt-hero-cutin');
        if (!el || !bossCfg) { resolve(); return; }
        if (this._heroCutInTimer) { clearTimeout(this._heroCutInTimer); this._heroCutInTimer = null; }
        if (this._bossCutInRaf) { cancelAnimationFrame(this._bossCutInRaf); this._bossCutInRaf = 0; }

        const acc = opts.color || '#ff7a2e';
        const acc2 = opts.color2 || '#ff2442';
        el.style.setProperty('--bhc-acc', acc);
        el.style.setProperty('--bhc-acc2', acc2);
        el.style.setProperty('--bhc-acc-rgb', this._hexToRgbCsv(acc, '255, 122, 46'));

        const charImg = $('bt-cutin-char');
        const bossCv = $('bt-cutin-boss-canvas');
        if (charImg) charImg.classList.add('hidden');
        if (bossCv) bossCv.classList.remove('hidden');

        const kickerEl = $('bt-cutin-kicker');
        if (kickerEl) kickerEl.textContent = opts.kicker || `敌方首领技 · ${bossCfg.name || 'Boss'}`;
        const titleEl = $('bt-cutin-title');
        if (titleEl) titleEl.textContent = title || '首领技';
        const subEl = $('bt-cutin-sub');
        if (subEl) subEl.textContent = sub || '';

        el.classList.remove('hidden', 'playing');
        el.classList.add('is-boss-side');
        void el.offsetWidth;
        el.classList.add('playing');

        // 舞台联动：Boss 举臂/攻击姿态 + 绯橙闪屏 + 轻震 + 火焰警示音效
        if (this.battleStage) {
          if (this.battleStage.boss) {
            this.battleStage.boss.anim = 'attack';
            this.battleStage.boss.animElapsed = 0;
            this.battleStage.boss.animTimer = 0.65;
            this.battleStage.boss.flash = 0.22;
          }
          if (this.battleStage.triggerFlash) this.battleStage.triggerFlash(acc, 0.22, 0.22);
          if (this.battleStage.triggerShake) this.battleStage.triggerShake(5.5, 0.18, -1);
          if (this.battleStage.spawnShockwave) this.battleStage.spawnShockwave(955, 330, acc, 128, 0.34, 5);
        }
        if (this.audio && this.audio.tone) {
          this.audio.tone(160, 0.22, 'sawtooth', 0.08, 0, 72);
          this.audio.tone(420, 0.16, 'triangle', 0.06, 0.04, 190);
        }

        // 在右侧切入 Canvas 里循环绘制放大像素 Boss 攻击姿态
        const durationMs = opts.duration || 980;
        const resolveAtMs = Math.min(durationMs, opts.resolveAtMs || 720);
        if (bossCv && this.sprites && this.sprites.drawUnit) {
          const ctx = bossCv.getContext('2d');
          const t0 = performance.now();
          const drawFrame = (now) => {
            const elapsed = (now - t0) / 1000;
            if (elapsed * 1000 >= durationMs || el.classList.contains('hidden')) {
              this._bossCutInRaf = 0;
              return;
            }
            ctx.clearRect(0, 0, bossCv.width, bossCv.height);
            ctx.imageSmoothingEnabled = false;
            this.sprites.drawUnit(ctx, bossCfg.unitId, 'attack', elapsed * 1.15, bossCv.width * 0.52, bossCv.height * 0.88, {
              scale: 2.55,
              flipX: true,
              loop: true,
              outlineColor: acc
            });
            this._bossCutInRaf = requestAnimationFrame(drawFrame);
          };
          this._bossCutInRaf = requestAnimationFrame(drawFrame);
        }

        let resolved = false;
        const done = () => { if (!resolved) { resolved = true; resolve(); } };
        setTimeout(done, resolveAtMs);
        this._heroCutInTimer = setTimeout(() => {
          el.classList.remove('playing', 'is-boss-side');
          el.classList.add('hidden');
          if (this._bossCutInRaf) { cancelAnimationFrame(this._bossCutInRaf); this._bossCutInRaf = 0; }
          this._heroCutInTimer = null;
          done();
        }, durationMs);
      });
    }

    async _runBossHandBurnSequence(b, burnedUids, postBurnHand, postDiscard, burnToastText) {
      const tok = this._battleToken;
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      try {
        // 1) 先让玩家看清开局满手牌
        await wait(280);
        if (this._battleToken !== tok || !this.battle) return;

        // 2) Boss 右侧轻量觉醒切入（焚手）
        await this.playBossSkillCutIn(b.bossCfg, '焚手', `烧毁 ${burnedUids.length} 张手牌`, {
          color: '#ff7a2e',
          color2: '#ff2442',
          resolveAtMs: 740,
          duration: 960
        });
        if (this._battleToken !== tok || !this.battle) return;

        // 3) 对应要被烧毁的手牌播放烈焰灼烧 + 余烬升腾 + 化灰消散特效
        const row = $('bt-cards-row');
        const uidSet = new Set(burnedUids);
        if (row) {
          row.querySelectorAll('.v14-card').forEach((cardEl) => {
            if (!uidSet.has(cardEl.dataset.uid)) return;
            cardEl.classList.add('is-burning');
            const fx = document.createElement('div');
            fx.className = 'card-burn-fx';
            fx.innerHTML = `<span class="cbf-tag">🔥 焚毁</span>${Array.from({ length: 8 }, (_, i) => `<i class="cbf-ember" style="--ei:${i}"></i>`).join('')}`;
            cardEl.appendChild(fx);
          });
        }
        if (this.battleStage && this.battleStage.triggerShake) this.battleStage.triggerShake(4.2, 0.16, 1);
        if (this.audio && this.audio.tone) {
          this.audio.tone(240, 0.24, 'sawtooth', 0.075, 0, 68);
          this.audio.tone(520, 0.18, 'triangle', 0.055, 0.06, 140);
        }
        if (burnToastText) this.toast(burnToastText);

        await wait(700);
        if (this._battleToken !== tok || !this.battle) return;

        // 4) 正式移除已烧毁的牌、重排剩余手牌并开放玩家操作
        b.hand = postBurnHand;
        b.discardPile = postDiscard;
        this.busy = false;
        this.syncBattleUI();
        this._battleTips();
      } catch (_) {
        if (this._battleToken === tok && this.battle) {
          b.hand = postBurnHand;
          b.discardPile = postDiscard;
          this.busy = false;
          this.syncBattleUI();
        }
      }
    }

    resumeSavedRun() {
      const saved = this.meta.data.activeRun;
      if (!saved) return;
      this.audio.ensure();
      this.run = JSON.parse(JSON.stringify(saved));
      // Refresh static text fields from current templates so resumed runs always show latest copy
      if (Array.isArray(this.run.roster)) {
        this.run.roster.forEach((h) => {
          D.refreshHeroFromTpl(h);
        });
      }
      if (Array.isArray(this.run.relics)) {
        const relicMap = {};
        (D.RELICS || []).forEach((r) => { relicMap[r.id] = r; });
        this.run.relics.forEach((r) => {
          const tpl = relicMap[r.id];
          if (tpl) {
            r.desc = tpl.desc;
            r.short = tpl.short;
            r.name = tpl.name;
          }
        });
      }
      if (this.run.hero && this.run.hero.id && this.meta.getHero) {
        this.run.heroEvolutions = Array.isArray(this.run.heroEvolutions) ? this.run.heroEvolutions : [];
        this.refreshEffectiveHero();
      }
      // Normalize saves created before the 8-chapter outpost/boss + contracts update
      if (!this.run.chapter) this.run.chapter = this.run.wave || 1;
      if (!this.run.stage) this.run.stage = 'boss';
      if (typeof this.run.chaptersCleared !== 'number') {
        this.run.chaptersCleared = Math.min(this.run.maxWaves || 8, Math.max(0, (this.run.chapter || 1) - 1));
      }
      if (!Array.isArray(this.run.contracts)) this.run.contracts = [];
      if (!Array.isArray(this.run.pendingSkipTags)) this.run.pendingSkipTags = [];
      // 旧存档若在任一入口用过重抽，沿用已消耗的状态。
      if (this.run.adRerollLeft == null) {
        const oldAllowance = this.run.adShopRerollTier || (this.run.chapter >= 5 ? 2 : 1);
        const used = this.run.adShopRerollLeft < oldAllowance || this.run.adPackRerollLeft === 0;
        this.run.adRerollLeft = used || this.run.isTutorial ? 0 : 1;
      }
      // 敌人池更新前的存档：已打过和当前这一章保持旧顺序，之后的章节随机
      if (!this.run.encounterSeq && !this.run.isTutorial && D.rollEncounterSeq) {
        const seq = D.rollEncounterSeq(this.run.maxWaves || 8, Math.random, { themes: this.run.activeThemes || null });
        const legacyB = ['b_antiswarm', 'b_decepticle', 'b_solfist', 'b_vampire', 'b_boreal', 'b_cindera', 'b_chaosknight', 'b_skyfall'];
        const legacyO = ['o_spellblade', 'o_sparrow', 'o_allomancer', 'o_reaper', 'o_rancour', 'o_seraphim', 'o_solus', 'o_crusader'];
        const cur = Math.max(1, this.run.chapter || 1);
        for (let i = 0; i < Math.min(cur, legacyB.length); i++) {
          seq.boss[i] = legacyB[i]; seq.outpost[i] = legacyO[i];
          seq.bossAffix[i] = []; seq.outpostAffix[i] = [];
        }
        this.run.encounterSeq = seq;
      }


      this.selectedRelicUid = null;
      if (this.heroMusterStage) this.heroMusterStage.stop();
      if (this.themeSanctumStage) this.themeSanctumStage.stop();
      if (this.titleRain && this.titleRain.stop) this.titleRain.stop();
      this._stopLiveDomPortraits();
      $('title-screen-view').classList.add('hidden');
      $('deck-select-modal').classList.add('hidden');
      this._closePayoutModal();
      if (this.run.pendingHeroEvoStage) {
        this.openHeroEvolutionModal(this.run.pendingHeroEvoStage, () => {
          if (this.run.phase === 'shop') this.openShop();
          else this.startWaveBattle(this.run.wave, this.run.stage);
        });
      } else if (this.run.phase === 'shop') {
        this.openShop();
      } else {
        this.startWaveBattle(this.run.wave, this.run.stage);
      }
    }

    hasContract(id) {
      return Boolean(this.run && Array.isArray(this.run.contracts) && this.run.contracts.includes(id));
    }

    // =========================================================================
    // BEAT 1: MIRROR-LAKE 7-PHASE BATTLE
    // =========================================================================
    startWaveBattle(wave, stage = null) {
      window.MT.tips?.clear?.();
      this._battleToken = (this._battleToken || 0) + 1;
      this._clearSwapFx();
      if (this.tavernShopStage) this.tavernShopStage.stop();
      if (this.packCeremonyFX) this.packCeremonyFX.stop();
      if (this.altarBg && this.altarBg.stop) this.altarBg.stop();
      this.closeShopInspector();
      $('tavern-view').classList.add('hidden');
      $('pack-ceremony-modal').classList.add('hidden');
      $('battle-view').classList.remove('hidden');
      this._closePayoutModal();

      const chapter = wave || this.run.chapter || this.run.wave || 1;
      const stg = stage || this.run.stage || 'boss';
      this.run.wave = chapter;
      this.run.chapter = chapter;
      this.run.stage = stg;
      this.run.phase = 'battle';
      this.run.savedShop = null;
      this.run.savedPack = null;
      const lostHp = this.run.pendingDefeatBossHp;
      const restoringLoss = typeof lostHp === 'number';
      if (!restoringLoss) this.meta.saveActiveRun(this.run);

      const rawBoss = D.getStageEncounter ? D.getStageEncounter(chapter, stg, this.run.encounterSeq) : D.getWaveBoss(chapter);
      const asc = this.meta.getAscension(this.run.ascension || 0);
      const bossCfg = {
        ...rawBoss,
        armor: Math.round((rawBoss.armor || 0) * asc.hpMult),
        maxHp: Math.round(rawBoss.maxHp * asc.hpMult),
        breakThreshold: Math.round(rawBoss.breakThreshold * asc.hpMult),
        shieldGain: Math.round(rawBoss.shieldGain * asc.hpMult),
        heavyDmg: Math.round(rawBoss.heavyDmg * asc.dmgMult),
        ultDmg: Math.round(rawBoss.ultDmg * asc.dmgMult)
      };
      // 教程第 1 章：固定循环 蓄势 → 重击，去掉特性，保证教程脚本的每一回合都对得上（js/tutorial.js）
      if (this.run.isTutorial && chapter === 1) {
        bossCfg.cycle = ['prep', 'heavy', 'prep', 'heavy'];
        bossCfg.pattern = bossCfg.cycle;
        bossCfg.traits = [];
      }
      const hero = this.refreshEffectiveHero() || (this.run.hero && this.meta.getHero(this.run.hero.id)) || this.run.hero;
      const evoFx = hero.evoFx || {};
      this.applyBattleHeroVisuals(hero);
      const extraDiscards = Math.round(E.relicMod(this.run.relics, '换牌次数')) + (hero.extraDiscards || 0) + (asc.discardDelta || 0);
      for (const h of this.run.roster) if (h) { h.heldRounds = 0; h.fightAtkPenalty = 0; h.battleChoice = 0; h.sacTargetUid = null; } // 本场在手回合数、威压减攻清零
      const drawPile = (this.run.isTutorial && chapter === 1) ? this._tutorialDrawPile(this.run.roster) : shuffle(this.run.roster);
      const maxHp = Math.max(40, D.SQUAD_MAX_HP + (hero.maxHpBonus || 0));
      // 血条跨波继承：首波满血，之后沿用上一场结束时的血量
      if (typeof this.run.squadHp !== 'number' || this.run.squadHp <= 0) this.run.squadHp = maxHp;
      this.run.squadHp = Math.min(maxHp, this.run.squadHp);
      this.run.squadMaxHp = maxHp;
      const baseHandLimit = Math.max(4, D.HAND_SIZE + (asc.handDelta || 0) + (evoFx.handLimitBonus || 0));

      this.battle = {
        wave: chapter,
        chapter,
        stage: stg,
        isOutpost: stg === 'outpost',
        round: 1,
        maxRounds: bossCfg.maxRounds || D.MAX_ROUNDS,
        baseMaxRounds: bossCfg.maxRounds || D.MAX_ROUNDS, // 冰封时间会让 maxRounds +1，速胜奖励按原始上限算
        handLimit: baseHandLimit,
        bossCfg,
        heroPassive: hero,
        gold: this.run.gold,
        squadHp: this.run.squadHp,
        squadMaxHp: maxHp,
        squadShield: hero.startShield || 0,
        bossHp: bossCfg.maxHp,
        bossMaxHp: bossCfg.maxHp,
        bossShield: 0,
        bossPoison: hero.startBossPoison || 0,
        bossFrost: 0,
        bossFrozen: false,
        waveFrostNovaUsed: false,
        waveExhaustCount: 0,
        waveSummonTriggered: false,
        waveSubstituteUsed: false,
        waveImmortalUsed: false,
        waveImmortalBuff: false,
        waveGambleWins: 0,
        waveJackpotActive: false,
        waveFreeDiscardUsed: false,
        waveFirstDiscardHealUsed: false,
        waveSoloDoubleUsed: false,
        wavePoisonDetonateUsed: false,
        dnfCutInUsedThisWave: false,
        bossVuln: Boolean(evoFx.startBossVuln),
        bossStunned: false,
        bossCharging: false,
        bossThorns: false,
        bossBreakProgress: 0,
        bossBreakThreshold: bossCfg.breakThreshold,
        pendingUltNextTurn: false,
        slot3Locked: false,
        intent: null,
        // 核心循环 v2：出伤计数、一次性加成、按比例削弱类动作的记账
        hitCount: 0,
        hitsLanded: 0,
        nextHitBonusPct: 0,
        bossRagePct: 0,
        bossShieldGained: 0,
        chargeDealt: 0,
        channelDealt: 0,
        roundDealt: 0,
        robbedCard: null,
        slotLevels: this.run.slotLevels,
        slotMods: this.run.slotMods || { slot1: [], slot2: [], slot3: [], hand: [] },
        relics: this.run.relics,
        discardsLeft: Math.max(1, D.BASE_DISCARDS + extraDiscards),
        maxDiscards: Math.max(1, D.BASE_DISCARDS + extraDiscards),
        waveDiscardsCount: 0,
        roundDiscardsCount: 0,
        roundUsedDiscard: false,
        roundTeamAtkBonus: 0,
        roundSlot1MultBonus: 0,
        nextRoundSlot3Bonus: 0,
        currentSlot3Bonus: 0,
        ghostQueuedHero: null,
        pendingKnives: [],
        pendingScavengers: [],
        drawPile,
        discardPile: [],
        exhaustPile: [],
        hand: [],
        slots: [null, null, null]
      };
      if (this.run.isTutorial && chapter === 2) this.tutorial.prepareRematch(this.battle);
      if (!restoringLoss) {
        if (E.applyHeroBattleSetup) E.applyHeroBattleSetup(this.battle, this.run);
        if (L) L.onWaveStart(this.run, this.battle);
      }

      const scene = this._getWaveScene(wave, bossCfg.tier || (wave >= 8 ? 4 : wave >= 6 ? 3 : wave >= 3 ? 2 : 1));
      const biome = scene ? scene.biome : (wave % 3 === 0 ? 'ice' : wave % 2 === 0 ? 'dark' : 'default');
      this.battleStage.onSlotClick = (idx) => {
        if (this.busy || !this.battle) return;
        if (this.battle.slots[idx]) {
          this.inspectedSlotIdx = (this.inspectedSlotIdx === idx) ? -1 : idx;
          this.inspectedCardUid = null;
          this.audio.playPickup();
          this.syncBattleUI();
        }
      };
      this.battleStage.onEmptyClick = () => {
        const tip = $('v14-card-tip');
        const hasRelicTip = Boolean(this.inspectedRelicUid || (tip && !tip.classList.contains('hidden')));
        if (this.inspectedSlotIdx >= 0 || this.inspectedCardUid || this.inspectedBoss || hasRelicTip) {
          this.inspectedSlotIdx = -1;
          this.inspectedCardUid = null;
          this.inspectedBoss = false;
          this.inspectedRelicUid = null;
          if (tip) tip.classList.add('hidden');
          this.syncBattleUI();
        }
      };
      if (!this._battleDismissBound) {
        this._battleDismissBound = true;
        $('battle-view').addEventListener('pointerdown', (ev) => {
          const heroTip = $('bt-hero-tip');
          if (heroTip && !heroTip.classList.contains('hidden') && !ev.target.closest('#bt-hero-medallion') && !ev.target.closest('#bt-hero-tip')) {
            heroTip.classList.add('hidden');
          }
          if (this.inspectedSlotIdx < 0) return;
          if (ev.target.closest('.v15-bridge-hitbox') || ev.target.closest('#v14-card-tip')) return;
          // 保留按下的目标节点，等抬起后由按钮或拖放逻辑刷新。
          this.inspectedSlotIdx = -1;
          if (this.battleStage.setInspectedSlot) this.battleStage.setInspectedSlot(-1, []);
          $('v14-card-tip').classList.add('hidden');
        });
      }
      this.battleStage.start(bossCfg, biome, hero, scene);
      if (restoringLoss) {
        // 只恢复结算，不重抽手牌、触发开场技或重播入场。兼容仅记敌方血量的旧存档。
        const loss = this.run.pendingDefeat;
        delete this.run.pendingDefeatBossHp;
        delete this.run.pendingDefeat;
        Object.assign(this.battle, { squadHp: loss?.squadHp ?? 0, bossHp: lostHp,
          round: loss?.round || 1, lossReview: loss?.review });
        this.finishBattle(false);
        return;
      }
      this.beginRound();
    }

    _getWaveScene(wave, bossTier = 1) {
      if (!this.run) return null;
      const cur = this.run.waveScene;
      if (cur && cur.wave === wave && cur.mapId && cur.weather) return cur;
      if (window.MT && window.MT.pickWaveScene) {
        this.run.waveScene = window.MT.pickWaveScene(wave, bossTier, cur || null);
        return this.run.waveScene;
      }
      return null;
    }

    prepareBossIntent() {
      // 核心循环 v2（docs/设计-核心循环v2.md 第 1、3 节）：按 Boss 的循环出招；出题回合不攻击，出伤回合打一次大的。
      const b = this.battle;
      const R = D.RHYTHM || {};
      const A = D.BOSS_ACTIONS || {};
      b.bossStunned = false;
      b.bossBreakProgress = 0;
      b.bossCharging = false;
      b.bossThorns = false;
      b.slot3Locked = false;
      b.discardSealed = false;
      b.roundMarkIdx = -1;
      b.roundWeak = false;
      b.roundDealt = 0;
      const cfg = b.bossCfg;
      const TN = D.TRAIT_NUM || {};
      const enraged = Boolean(cfg.traits && cfg.traits.includes('enrage') && b.bossHp < b.bossMaxHp * (TN.enrageBelow || 0.5));
      b.bossEnraged = enraged;
      const cyc = (Array.isArray(cfg.cycle) && cfg.cycle.length) ? cfg.cycle : (Array.isArray(cfg.pattern) && cfg.pattern.length ? cfg.pattern : ['prep', 'heavy']);
      const pos = ((b.round || 1) - 1) % cyc.length;
      let kind = cyc[pos];
      if (!A[kind]) kind = 'heavy';
      const nextKind = cyc[(pos + 1) % cyc.length];
      const prevKind = pos > 0 ? cyc[pos - 1] : cyc[cyc.length - 1];
      b.nextIntentKind = A[nextKind] ? nextKind : 'heavy';
      b.cycleKinds = cyc.slice(); // 节奏显示用（○ 出题 / ● 出伤，当前位置高亮）
      b.cyclePos = pos;
      // 本次（或下一次）出伤的基础值：第 k 次出伤 = 重击基数 × hitMult × growth^(k-1) × (1 + 蓄怒)
      const hitBase = (k) => D.enemyHitBase(cfg, b.chapter || b.wave, k, enraged, b.bossRagePct || 0);
      const act = A[kind];
      const tagE = enraged ? '😡' : '';
      const mk = (extra) => Object.assign({ kind, cat: act.cat, dmg: 0, skillName: act.name, color: act.color }, extra);
      if (act.cat === 'hit') {
        const k = (b.hitCount || 0) + 1;
        b.hitCount = k;
        let d = hitBase(k);
        let note = '';
        if (kind === 'chargehit') {
          const remain = Math.max(0, Math.min(1, 1 - (b.chargeDealt || 0) / Math.max(1, b.bossBreakThreshold || cfg.breakThreshold || 1)));
          d = Math.round(d * (R.chargeMult || 1.5) * remain);
          note = remain < 1 ? `（蓄力被削到 ${Math.round(remain * 100)}%）` : '（满蓄力）';
        }
        if (kind === 'mark') {
          const choices = [0, 1, 2];
          b.roundMarkIdx = choices[Math.floor(Math.random() * choices.length)];
          note = `· 点名 ${b.roundMarkIdx + 1} 号位`;
        }
        const extras = [];
        if ((b.nextHitBonusPct || 0) > 0) extras.push(`围堵/抢夺 +${Math.round(b.nextHitBonusPct * 100)}%`);
        if ((b.bossRagePct || 0) > 0) extras.push(`怒 +${Math.round(b.bossRagePct * 100)}%`);
        const icon = act.icon || '⚔';
        b.intent = mk({
          dmg: d, hitNo: k, markIdx: b.roundMarkIdx,
          compact: `${tagE}${icon} ${d}`,
          label: `${icon} ${act.name}（第 ${k} 次出伤）· ${d} 伤 ${note}${extras.length ? ' · ' + extras.join(' · ') : ''}`
        });
      } else {
        if (kind === 'charge') b.chargeDealt = 0;
        if (kind === 'channel' && prevKind !== 'channel') b.channelDealt = 0;
        if (kind === 'lock3') b.slot3Locked = true;
        if (kind === 'seal') b.discardSealed = true;
        if (kind === 'thorns') b.bossThorns = true;
        if (kind === 'weak') b.roundWeak = true;
        const nextHit = hitBase((b.hitCount || 0) + 1);
        const nextAct = A[b.nextIntentKind] || A.heavy;
        b.intent = mk({
          dmg: 0, shieldGain: kind === 'shield' ? cfg.shieldGain : 0, channelEnd: kind === 'channel' && nextKind !== 'channel', counterBase: kind === 'weak' ? nextHit : 0,
          compact: `${tagE}${act.icon || ''}${act.name}`,
          label: `${act.icon || ''} ${act.name}${kind === 'weak' ? ' · 回合末反击' : kind === 'thorns' ? ' · 每段反伤' : ''} · 下回合${nextAct.name}`
        });
      }
      if (enraged && b.intent) b.intent.label = `😡 激怒 · ${b.intent.label}`;
    }

    // 补牌（体系重做 · 离场区，docs/设计-流派重写-换牌.md 1.2 节）：
    // - 抽牌堆空时，把弃牌堆和离场区一起洗回（离场区的牌「到下一次洗牌回来」）；临时卡离场后直接消失。
    // - opts.noReshuffle：仅在调用方明确禁止洗牌时提前停止抽取。
    // 返回本次新抽到的牌（给「被抽到时」时机用）。
    // 卡上有「掷运势」才显示运势角标
    // 卡面计数格子：带限次的追打 / 额外出手，显示本回合已用几次（R6）
    _limitPipsHtml(h, b) {
      const FXm = window.MT.V14_FX;
      const pips = FXm && FXm.limitPips ? FXm.limitPips(h, b) : [];
      if (!pips.length) return '';
      return pips.map((p) => `<span class="v14-limit-pips" title="本回合已用 ${p.used}/${p.max} 次">${Array.from({ length: p.max }, (_, i) => `<i class="${i < p.used ? 'on' : ''}"></i>`).join('')}</span>`).join('');
    }

    _hasFortune(h) {
      try { return (window.MT.V14_FX.effectsOf(h) || []).some((e) => e.action === '掷运势'); } catch (e) { return false; }
    }

    drawToHandSize(opts = {}) {
      const b = this.battle;
      const lim = b.handLimit || D.HAND_SIZE;
      const drawn = [];
      while (b.hand.length < lim) {
        if (b.drawPile.length === 0) {
          if (opts.noReshuffle) break;
          const back = (b.exhaustPile || []).filter((h) => h && !h.isTemporary && (!h.isCurse || h.unpurifiable));
          if (b.discardPile.length === 0 && back.length === 0) break;
          b.drawPile = shuffle(b.discardPile.concat(back));
          b.discardPile = [];
          b.exhaustPile = [];
          b.reshuffleCount = (b.reshuffleCount || 0) + 1;
        }
        const c = b.drawPile.pop();
        b.hand.push(c);
        drawn.push(c);
      }
      if (drawn.length && E.onCardsDrawn) E.onCardsDrawn(b, drawn, this.run && this.run.roster);
      return drawn;
    }

    beginRound() {
      window.MT.tips?.clear?.();
      const b = this.battle;
      this._clearSwapFx();
      this.busy = false;
      this.discardMode = false;
      this.discardPicks.clear();
      this.swapSlotIdx = -1;
      this.inspectedCardUid = null;
      this.inspectedSlotIdx = -1;
      if (this.battleStage.setInspectedSlot) this.battleStage.setInspectedSlot(-1, []);
      b.slots = [null, null, null];

      this.prepareBossIntent();
      this.drawToHandSize();
      const extraDraw = (b.round >= 2 && b.heroPassive && b.heroPassive.evoFx && b.heroPassive.evoFx.extraDrawPerPlay) || 0;
      if (extraDraw > 0) {
        const origLimit = b.handLimit;
        b.handLimit = origLimit + extraDraw;
        this.drawToHandSize();
        b.handLimit = origLimit;
        this.flashHeroEvoProc(`顺手 +${extraDraw}抽`);
      }

      const preRoundHand = b.hand.slice();
      const preDiscardPile = (b.discardPile || []).slice();
      const startEvents = E.onRoundStart(b, this.run.roster);
      const burnEv = startEvents.find((ev) => ev.type === 'hand_burn' && Array.isArray(ev.uids) && ev.uids.length > 0);
      let burnToastText = '';
      const stageEvents = [];
      for (const ev of startEvents) {
        if (ev.type === 'toast') {
          if (burnEv && String(ev.text || '').includes('焚手')) {
            burnToastText = ev.text;
          } else {
            this.toast(ev.text);
          }
        }
        if (ev.type === 'shield_gain') this.battleStage.spawnPopup(320, 300, `+${ev.amount} ${ev.label}`, '#78b7ff', 22);
        // 献祭（亡者之门）与主将开场被动特效交给战斗舞台播
        if (['sacrifice', 'pity', 'house', 'soulward', 'spirit_summon', 'hero_fx', 'hero_skill'].includes(ev.type)) stageEvents.push(ev);
      }
      if (stageEvents.length && this.battleStage && this.battleStage.playEvents) {
        this.battleStage.playEvents(stageEvents, this.makePlayEventHooks(this.snapshotBattleHud())).catch(() => {});
      }
      if (L) L.onRoundStart(this.run, b);
      if (burnEv) {
        // 焚手演出链路：先展示满手牌 + 锁定操作 → 右侧 Boss 轻量切入 → 被烧卡牌播烈焰烧毁特效 → 再移除并开放操作
        const postBurnHand = b.hand.slice();
        const postDiscard = (b.discardPile || []).slice();
        b.hand = preRoundHand;
        b.discardPile = preDiscardPile;
        this.busy = true;
        this.syncBattleUI();
        this._runBossHandBurnSequence(b, burnEv.uids, postBurnHand, postDiscard, burnToastText);
      } else {
        this.syncBattleUI();
        this._battleTips();
      }
    }

    // One-time contextual tips for situations the tutorial level never shows.
    _battleTips() {
      const b = this.battle;
      const T = window.MT.tips;
      if (!b || !T || !this.run || this.run.isTutorial) return;
      const k = b.intent && b.intent.kind;
      // 只在重击教学尚未看过时检查单卡，排除缴械、诅咒和随机结果。
      const heavy = k === 'heavy' && b.intent.dmg > 0;
      if (heavy && (this.meta.shouldShowTip('boss_hit') || this.meta.shouldShowTip('first_finisher'))) {
        const finisher = b.hand.find(h => {
          if (h.isCurse || h.uid === b.disarmedUid) return false;
          const fc = E.forecast(b, [h, null, null], b.hand.filter(x => x !== h));
          return fc.willDirectKill && !fc.hasGamble;
        });
        if (finisher) {
          T.show('first_finisher', `敌人还剩 <b>${b.bossHp}</b> 血。把<b>${esc(finisher.shortName)}</b>放到 1 号位，看到「斩杀」就可以抢在重击前结束战斗。`);
          return;
        }
      }
      if (k === 'shield') T.show('boss_shield', 'Boss 回合末获得<b>魔盾</b>。下回合优先破盾，剩余护盾会增强它的下一击。');
      if (k === 'thorns') T.show('boss_thorns', 'Boss 开了<b>荆棘反甲</b>：每段攻击都会反伤小队，少用多段攻击的队员。');
      if (k === 'lock3') T.show('boss_lock3', 'Boss <b>封锁了 3 号位</b>：这回合最多派 2 人上场。');
      if (k === 'pierce') T.show('boss_pierce', 'Boss 要用<b>破甲击</b>：这一击无视护盾，堆盾挡不住，留好血量。');
      if (k === 'cleanse') T.show('boss_cleanse', 'Boss 要<b>净化</b>：回合末前会清空它身上的毒和冰，这回合别急着叠层数。');
      if (k === 'drain') T.show('boss_drain', 'Boss 要<b>吸血</b>：没被护盾挡住的伤害会让它回血，这回合多叠点盾。');
      if (k === 'burn') T.show('boss_burn', 'Boss 用了<b>焚手</b>：烧掉了 2 张手牌，这回合可选的牌变少了。');
      if (k === 'seal') T.show('boss_seal', 'Boss 用了<b>禁换</b>：这回合不能换牌，用手上的牌打。');
      if (k === 'disarm') T.show('boss_disarm', 'Boss 用了<b>缴械</b>：手牌里攻击最高的那张这回合不能上场。');
      if (k === 'curse') T.show('boss_curse', '首领会塞入 2 张<b>诅咒</b>。留一次换牌，抽到后换掉就能净化。');
      if (b.discardsLeft > 0 && !b.discardSealed && b.hand.some(h => h.isCurse && !h.unpurifiable))
        T.show('cleanse_hand', '手中有<b>诅咒</b>，点选它再确认换牌，净化后这场不会再抽到它。');
      if (k === 'mark') T.show('boss_mark', 'Boss 要<b>点名斩</b>：被点名的号位上的队员本手不出手，但守值 ×1.5，小队只受一半伤害；空着就全额挨打。');
      if (k === 'mirror') T.show('boss_mirror', 'Boss 用了<b>扰阵</b>：这回合 1 号位和 3 号位会互换后出手，看位置的连携要重新摆。');
      if (k === 'weak') T.show('boss_weak', 'Boss 露出<b>破绽</b>：这回合它受到的伤害 ×1.5，但回合末会按你打的伤害反击，可以用护盾挡。');
      if (k === 'channel') T.show('boss_channel', 'Boss 在<b>读条回复</b>：读条期间打得越多，它最后回的血越少。');
      if (k === 'rage') T.show('boss_rage', 'Boss 在<b>蓄怒</b>：之后的出伤会变高；这回合打得越多，叠上的怒气越少。');
      if (k === 'charge') T.show('boss_charge2', 'Boss 在<b>蓄力</b>：下回合放蓄力斩；这回合每打一点伤害，蓄力斩就弱一分。');
      if (k === 'siege') T.show('boss_siege', '首领正在<b>围堵</b>，每空一格都会让下一击多打 25%。尽量派满三人。');
      if (k === 'sweep') T.show('boss_sweep', '首领准备<b>横扫</b>。每留一张队员牌多受 10% 伤害，尽量派满三人。');
      if (k === 'multi') T.show('boss_multi', '首领<b>连斩</b>四次，每次都能用一半护盾抵挡。高守队员很划算。');
      if (k === 'oppress') T.show('boss_oppress', '首领发动<b>威压</b>，回合末留在手里的队员本场扣 8 攻。优先派出主力。');
      if (k === 'rob') T.show('boss_rob', '首领<b>抢夺</b>了手里攻击最高的牌。下一击增强 30%，出手后归还。');
      const tr = (b.bossCfg && b.bossCfg.traits) || [];
      if (tr.includes('armor')) T.show('trait_armor', `敌人有<b>铁皮</b>：每段攻击伤害 −${b.bossCfg.armor}，多段小伤害吃亏，单发大伤害更划算。`);
      if (tr.includes('dodge')) T.show('trait_dodge', '敌人<b>灵巧</b>：每回合第一段攻击会落空，先用便宜的攻击骗掉闪避。');
      if (tr.includes('bulwark')) T.show('trait_bulwark', '敌人有<b>壁垒</b>：每回合受到的伤害有上限，一次爆发打不死，要稳定输出。');
      if (tr.includes('regen')) T.show('trait_regen', '敌人会<b>再生</b>：每回合结束回血，拖得越久越难打。');
      const breach = b.squadHp > 0 && b.squadHp <= b.squadMaxHp * D.TRAIT_NUM.breachHpPct;
      if (breach) T.show('low_hp', '生命降到 <b>25% 或更低</b>，护盾每段最多挡一半伤害。优先找回复或提前击败敌人。');
      else if (heavy) T.show('boss_hit', '重击将至。先看能否<b>斩杀</b>，再试换上高守队员，对比<b>预计掉血</b>。');
      if (k === 'prep') T.show('boss_quiet', '敌人这回合<b>不攻击</b>。试试调整站位，看看哪种顺序伤害更高。');
    }

    getRemainingHand() {
      const slottedUids = new Set(this.battle.slots.filter(Boolean).map((h) => h.uid));
      return this.battle.hand.filter((h) => !slottedUids.has(h.uid));
    }

    deployCardToSlot(heroUid, preferredIdx = -1) {
      if (this.busy || !this.battle) return;
      const b = this.battle;
      const hero = b.hand.find((h) => h.uid === heroUid);
      if (!hero) return;
      if (b.disarmedUid && hero.uid === b.disarmedUid) {
        this.toast(`【${hero.shortName || hero.name}】被缴械，本回合不能上场`);
        return;
      }
      const curIdx = b.slots.findIndex((s) => s && s.uid === heroUid);
      const maxSlot = b.slot3Locked ? 2 : 3;
      if (this.tutorial && this.tutorial.blocksDrag()) return;
      const tutSlot = this.tutorial && this.tutorial.active ? this.tutorial.allowedDropSlot() : -1;
      if (tutSlot >= 0) {
        if (preferredIdx >= 0 && preferredIdx !== tutSlot) {
          this.toast(`请先拖到高亮的 ${tutSlot + 1} 号位`);
          return;
        }
        preferredIdx = tutSlot;
      }

      if (preferredIdx >= 0 && preferredIdx < maxSlot) {
        if (curIdx === preferredIdx) return;
        if (curIdx >= 0) {
          [b.slots[curIdx], b.slots[preferredIdx]] = [b.slots[preferredIdx], b.slots[curIdx]];
        } else {
          // Honor exact player intent: dropping onto an occupied slot directly replaces it (returning previous unit to hand)
          b.slots[preferredIdx] = hero;
        }
        this.discardPicks.delete(heroUid);
        this.inspectedCardUid = null;
        this.audio.playPickup();
        this.syncBattleUI();
        return;
      }

      if (curIdx >= 0) return;
      for (let i = 0; i < maxSlot; i++) {
        if (!b.slots[i]) {
          b.slots[i] = hero;
          this.discardPicks.delete(heroUid);
          this.inspectedCardUid = null;
          this.audio.playPickup();
          this.syncBattleUI();
          return;
        }
      }
      this.toast(b.slot3Locked ? '3 号位已封锁，当前最多上阵 2 人' : '1~3 号位已满，把队员拖回手牌可撤回');
    }

    toggleCardInHand(heroUid) {
      if (this.busy) return;
      const b = this.battle;
      const hero = b.hand.find((h) => h.uid === heroUid);
      if (!hero) return;

      const isSlotted = b.slots.some((s) => s && s.uid === heroUid);
      if (isSlotted) {
        this.inspectedCardUid = (this.inspectedCardUid === heroUid) ? null : heroUid;
        this.audio.playPickup();
        this.syncBattleUI();
        return;
      }

      // 禁换回合仍可看详情和拖动，但不要把卡标为可换。
      if (b.discardSealed || b.discardsLeft <= 0) {
        this.discardPicks.clear();
        this.inspectedCardUid = (this.inspectedCardUid === heroUid) ? null : heroUid;
        this.audio.playPickup();
        this.syncBattleUI();
        return;
      }

      // Balatro-style direct selection: tap 1~limit hand cards to lift & inspect, then tap 换牌 once to discard!
      const limit = 4;
      if (this.discardPicks.has(heroUid)) {
        this.discardPicks.delete(heroUid);
        const remaining = Array.from(this.discardPicks);
        this.inspectedCardUid = remaining.length > 0 ? remaining[remaining.length - 1] : null;
        this.audio.playDrop();
      } else {
        if (this.discardPicks.size >= limit) {
          // NEVER lift a 5th card as selected-card! Trigger crisp shake + quota bar pulse instead.
          this.audio.playDrop();
          this.toast(`单次换牌已达上限（${limit}/${limit} 张），再点已选牌可取消`);
          const cardEl = document.querySelector(`#bt-cards-row .v14-card[data-uid="${heroUid}"]`);
          if (cardEl) {
            cardEl.classList.remove('pick-limit-shake');
            void cardEl.offsetWidth;
            cardEl.classList.add('pick-limit-shake');
          }
          const counterEl = $('bt-discard-counter');
          if (counterEl) {
            counterEl.classList.remove('limit-bump');
            void counterEl.offsetWidth;
            counterEl.classList.add('limit-bump');
          }
          return;
        } else {
          this.discardPicks.add(heroUid);
          this.inspectedCardUid = heroUid;
          this.audio.playPickup();
        }
      }
      this.syncBattleUI();
    }

    swapSlots(idxA, idxB) {
      if (this.busy) return;
      if (this.tutorial && this.tutorial.locksBridgeUnits()) return;
      const b = this.battle;
      if (idxA < 0 || idxB < 0 || idxA >= 3 || idxB >= 3) return;
      if (b.slot3Locked && (idxA === 2 || idxB === 2)) return;
      [b.slots[idxA], b.slots[idxB]] = [b.slots[idxB], b.slots[idxA]];
      this.swapSlotIdx = -1;
      this.audio.playPickup();
      this.syncBattleUI();
    }

    _sparePicks(b) {
      return this.run.isTutorial ? [] : E.sparePicks(b);
    }

    _discardHint(b, picks = this.discardPicks, brief = false) {
      const fx = E.forecastDiscard(b, picks);
      if (brief) {
        if (!fx) return '';
        if (fx.purified) return '净化诅咒';
        if (fx.shield) return `护盾+${fx.shield}`;
        if (fx.frost) return `冰霜+${fx.frost}`;
        if (fx.poison) return `剧毒+${fx.poison}`;
        if (fx.teamPct) return `全队+${fx.teamPct}%`;
        if (fx.teamAtk) return `全队+${fx.teamAtk}攻`;
        if (fx.knives) return `飞刀×${fx.knives}`;
        return '';
      }
      if (!fx) return '再点选中的牌可取消';
      const notes = [
        b.hand.some(h => this.discardPicks.has(h.uid) && E.hasHoldBenefit(h)) && '换走留手牌',
        fx.purified && `净化诅咒×${fx.purified}`,
        fx.exhausted && `退场×${fx.exhausted}`,
        fx.vulnerable && '挂易伤',
        fx.shield && `护盾+${fx.shield}`,
        fx.frost && `冰霜+${fx.frost}`,
        fx.poison && `剧毒+${fx.poison}`,
        fx.knives && `蓄飞刀×${fx.knives}`,
        fx.followUps && `追打×${fx.followUps}`,
        fx.roundPct && `本手全队+${fx.roundPct}%`,
        fx.teamPct && `本场全队+${fx.teamPct}%`,
        fx.teamAtk && `本场全队+${fx.teamAtk}攻`,
        fx.roundAtk && `本手全队+${fx.roundAtk}攻`,
        fx.refunded && `换牌+${fx.refunded}次`,
        ...fx.growth.map(g => `${g.name}永久+${g.atk}攻`)
      ].filter(Boolean);
      if (notes.length) return notes.slice(0,3).join(' · ') + (notes.length > 3 ? ' 等' : '');
      if (b.hand.some(h => this.discardPicks.has(h.uid) && window.MT.V14_FX.effectsOf(h).some(e => e.trigger === '被弃'))) return '被弃条件未满足';
      return this.discardPicks.size > b.drawPile.length ? '抽牌堆将见底，可能抽回弃牌' : '保留阵位 · 再点选中的牌可取消';
    }

    async handleDiscardButton() {
      if (this.busy) return;
      const b = this.battle;
      if (b.discardSealed) {
        this.toast('首领施放禁换，本回合不能换牌');
        return;
      }

      if (b.discardsLeft <= 0) return;

      // Balatro-style 1-step discard: directly discard currently selected cards (no modal mode!)
      if (this.discardPicks.size === 0) {
        const spare = this._sparePicks(b);
        if (spare.length) {
          this.discardPicks = new Set(spare.map(h => h.uid));
          this.inspectedCardUid = this.inspectedRelicUid = null;
          this.inspectedSlotIdx = -1;
          this.inspectedBoss = false;
          this.audio.playPickup();
          this.syncBattleUI();
          return;
        }
        this.toast('点选 1~4 张手牌再确认。先上阵，能保住想用的队员。');
        return;
      }

      this.busy = true;
      this.tutorial?.refresh();
      const token = this._battleToken || 0;
      const pickedUids = new Set(this.discardPicks);

      await this._playSwapHandTransition({
        pickedUids,
        token,
        onMutateState: () => {
          const discarded = b.hand.filter((h) => pickedUids.has(h.uid));
          const prevHandUids = new Set(b.hand.map((h) => h.uid));
          b.hand = b.hand.filter((h) => !pickedUids.has(h.uid));
          const keptUids = new Set(b.hand.map((h) => h.uid));
          b.slots = b.slots.map((s) => (s && pickedUids.has(s.uid) ? null : s));
          const slottedUidSet = new Set(b.slots.filter(Boolean).map((s) => s.uid));
          const remainingHand = b.hand.filter((h) => !slottedUidSet.has(h.uid));

          const evoFx = (b.heroPassive && b.heroPassive.evoFx) || {};
          b.discardsLeft -= 1;
          this.discardMode = false;
          this.discardPicks.clear();
          this.inspectedCardUid = null;

          const preDiscSnap = this.snapshotBattleHud();
          const res = E.onDiscard(b, discarded, remainingHand, this.run.roster);
          if (L) L.onDiscard(this.run, b, discarded, { pure: false });
          // 核心循环 v2（docs/设计-核心循环v2.md 2.3 节）：换掉的非诅咒牌进弃牌堆（诅咒牌直接净化移除）；抽牌堆空了照常洗牌
          const purifiedCurses = discarded.filter((h) => h && h.isCurse && !h.unpurifiable).length;
          const rs0 = b.reshuffleCount || 0;
          E.placeDiscards(b, discarded, res);
          if (purifiedCurses > 0) this.toast(`✨ 换牌净化了 ${purifiedCurses} 张【诅咒】！`);
          this.drawToHandSize();
          if (b.extraDrawPending > 0) {
            const lim0 = b.handLimit;
            b.handLimit = Math.max(lim0, b.hand.length) + b.extraDrawPending;
            b.extraDrawPending = 0;
            this.drawToHandSize();
            b.handLimit = lim0;
          }
          if ((b.reshuffleCount || 0) > rs0) b.roundClimax = 1; // 洗牌高潮：本回合换牌触发了洗牌
          // 莱拉：洗牌高潮 / 挑牌 / 满堂彩（引擎共用）
          let extraSwapStageEvs = [];
          if (E.afterSwap) {
            const swEv = E.afterSwap(b, discarded, prevHandUids, this.run.roster, { manualPick: true });
            if (swEv.pickCandidates) this._pendingPickDraw = swEv.pickCandidates;
            swEv.filter((e) => e.type === 'toast').forEach((e) => this.toast(e.text));
            extraSwapStageEvs = swEv.filter((e) => e && e.type !== 'toast');
            if (swEv.some((e) => e.type === 'hero_skill' && e.kind === 'climax')) this.flashHeroEvoProc('洗牌高潮');
          }
          this.run.gold = b.gold;

          const drawnHeroes = b.hand.filter((h) => !keptUids.has(h.uid));
          this._swapHiddenUids = new Set(drawnHeroes.map((h) => h.uid));
          this.syncBattleUI();
          this.syncBattleHudOnly(preDiscSnap);
          return { drawnHeroes, events: [...(res.events || []), ...extraSwapStageEvs], preSnap: preDiscSnap };
        }
      });
      if (this._battleToken !== token) return;
      this._clearSwapFx();
      this.syncBattleHudOnly();
      if (this._pendingPickDraw) {
        const cands = this._pendingPickDraw; this._pendingPickDraw = null;
        await this._openPickDrawOverlay(cands);
      }

      if (b.bossHp <= 0) {
        this.finishBattle(true);
        return;
      }

      this.busy = false;
      this.syncBattleUI();
    }

    _getSwapFxLayer() {
      let el = $('bt-swap-fx-layer');
      if (!el && $('battle-view')) {
        el = document.createElement('div');
        el.id = 'bt-swap-fx-layer';
        el.className = 'swap-fx-layer';
        el.setAttribute('aria-hidden', 'true');
        $('battle-view').appendChild(el);
      }
      return el;
    }

    _clearSwapFx() {
      if (this._swapFxTimers && this._swapFxTimers.length) {
        for (const tid of this._swapFxTimers) clearTimeout(tid);
        this._swapFxTimers = [];
      }
      if (this._swapHiddenUids) this._swapHiddenUids.clear();
      const layer = $('bt-swap-fx-layer');
      if (layer) layer.innerHTML = '';
      document.querySelectorAll('#bt-cards-row .v14-card.swap-fx-hidden, #bt-cards-row .v14-card.swap-reflow').forEach((c) => {
        c.classList.remove('swap-fx-hidden', 'swap-reflow');
      });
    }

    _stageCenterOf(el) {
      if (!el || !this.stage) return { cx: 640, cy: 590 };
      const sr = this.stage.getBoundingClientRect();
      const scaleX = 1280 / Math.max(1, sr.width);
      const scaleY = 720 / Math.max(1, sr.height);
      const r = el.getBoundingClientRect();
      return {
        cx: ((r.left + r.right) * 0.5 - sr.left) * scaleX,
        cy: ((r.top + r.bottom) * 0.5 - sr.top) * scaleY
      };
    }

    _primeCardVisualCanvases(cardEl) {
      if (!cardEl) return;
      const fxCv = cardEl.querySelector('.v15-card-fx-canvas');
      if (fxCv && this._getCleanCardBaseCanvas) {
        const ctx = fxCv.getContext('2d');
        if (ctx) {
          const W = fxCv.width || 78;
          const H = fxCv.height || 104;
          ctx.clearRect(0, 0, W, H);
          ctx.drawImage(this._getCleanCardBaseCanvas(fxCv.dataset.fx || 'C', W, H, Math.round(W * 0.5), Math.round(H * 0.40)), 0, 0);
        }
      }
    }

    _cloneCardForSwapFx(srcCardEl) {
      this._primeCardVisualCanvases(srcCardEl);
      const clone = srcCardEl.cloneNode(true);
      clone.classList.remove(
        'discard-pick', 'selected-card', 'pick-capped',
        'swap-fx-hidden', 'swap-reflow', 'in-slot',
        'dragging-centered', 'pick-limit-shake'
      );
      const srcCanvases = srcCardEl.querySelectorAll('canvas');
      const dstCanvases = clone.querySelectorAll('canvas');
      for (let i = 0; i < srcCanvases.length && i < dstCanvases.length; i++) {
        const sc = srcCanvases[i];
        const dc = dstCanvases[i];
        if (sc.width > 0 && sc.height > 0) {
          dc.width = sc.width;
          dc.height = sc.height;
          const dctx = dc.getContext('2d');
          if (dctx) dctx.drawImage(sc, 0, 0);
        }
        dc.classList.remove('v15-card-fx-canvas');
      }
      return clone;
    }

    _renderSwapCardBackHtml(tier = 'C') {
      return `
        <div class="swap-fx-back tier-${esc(tier)}">
          <div class="swap-fx-back-frame">
            <svg class="swap-fx-back-svg" viewBox="0 0 18 18" shape-rendering="crispEdges" aria-hidden="true">
              <rect x="7" y="1" width="4" height="2" fill="#f6ce6b"/>
              <rect x="4" y="2" width="3" height="2" fill="#f6ce6b"/>
              <rect x="11" y="2" width="3" height="2" fill="#c9862c"/>
              <rect x="2" y="4" width="2" height="3" fill="#f6ce6b"/>
              <rect x="14" y="4" width="2" height="3" fill="#c9862c"/>
              <rect x="1" y="7" width="2" height="4" fill="#fff6d0"/>
              <rect x="15" y="7" width="2" height="4" fill="#a86820"/>
              <rect x="2" y="11" width="2" height="3" fill="#f6ce6b"/>
              <rect x="14" y="11" width="2" height="3" fill="#a86820"/>
              <rect x="4" y="14" width="3" height="2" fill="#d99a3a"/>
              <rect x="11" y="14" width="3" height="2" fill="#8f5418"/>
              <rect x="7" y="15" width="4" height="2" fill="#c9862c"/>
              <rect x="8" y="8" width="2" height="2" fill="#fff9df"/>
            </svg>
            <span class="swap-fx-back-tag">ACE</span>
          </div>
        </div>
      `;
    }

    async _playSwapHandTransition({ pickedUids, token, onMutateState }) {
      const layer = this._getSwapFxLayer();
      if (!layer) {
        const mut = onMutateState();
        if (mut && mut.events && mut.events.length > 0) {
          await this.battleStage.playEvents(mut.events, this.makePlayEventHooks(mut.preSnap));
        }
        return;
      }

      this._swapFxTimers = this._swapFxTimers || [];
      const spdFactor = 1 / Math.pow(this.speed || 1, 0.35);
      const waitScaled = (ms) => new Promise((resolve) => {
        const tid = setTimeout(resolve, Math.max(0, Math.round(ms * spdFactor)));
        this._swapFxTimers.push(tid);
      });
      const schedScaled = (fn, ms) => {
        const tid = setTimeout(() => {
          if (this._battleToken === token) fn();
        }, Math.max(0, Math.round(ms * spdFactor)));
        this._swapFxTimers.push(tid);
      };
      const animDone = (anim, fallbackMs) => {
        if (anim && anim.finished && typeof anim.finished.then === 'function') {
          return anim.finished.catch(() => {});
        }
        return new Promise((r) => setTimeout(r, fallbackMs));
      };

      const tipEl = $('v14-card-tip');
      if (tipEl) tipEl.classList.add('hidden');
      const counterEl = $('bt-discard-counter');
      if (counterEl) counterEl.classList.add('hidden');

      const discPileEl = $('btn-discard-pile');
      let leftTargetCx = 86;
      let leftTargetCy = 442;
      if (discPileEl) {
        const dp = this._stageCenterOf(discPileEl);
        if (dp.cx > 10 && dp.cx < 320) {
          leftTargetCx = dp.cx;
          leftTargetCy = dp.cy;
        }
      }

      // 1) Beat 1: Selected cards peel off in a parabolic arc to the LEFT while gradually shrinking!
      const keptOldCenters = new Map();
      const tossPromises = [];
      const curCards = Array.from(document.querySelectorAll('#bt-cards-row .v14-card'));
      let tossOrder = 0;

      for (const cardEl of curCards) {
        const uid = cardEl.dataset.uid;
        const pos = this._stageCenterOf(cardEl);
        if (!pickedUids.has(uid)) {
          keptOldCenters.set(uid, pos);
          continue;
        }

        const idx = tossOrder++;
        const actor = document.createElement('div');
        actor.className = 'swap-fx-actor is-toss';
        actor.style.left = `${Math.round(pos.cx - 78)}px`;
        actor.style.top = `${Math.round(pos.cy - 104)}px`;
        actor.style.zIndex = String(20 + idx);
        actor.appendChild(this._cloneCardForSwapFx(cardEl));
        layer.appendChild(actor);

        cardEl.classList.add('swap-fx-hidden');

        const dx = leftTargetCx - pos.cx;
        const dy = leftTargetCy - pos.cy;
        const tossDur = Math.round(430 * spdFactor);
        const tossDelay = Math.round(idx * 56 * spdFactor);

        schedScaled(() => {
          if (this.audio && this.audio.playCardToss) this.audio.playCardToss(idx);
          else if (this.audio && this.audio.playDrop) this.audio.playDrop();
        }, idx * 56);

        if (discPileEl) {
          schedScaled(() => {
            discPileEl.classList.remove('v15-pile-pop');
            void discPileEl.offsetWidth;
            discPileEl.classList.add('v15-pile-pop');
          }, idx * 56 + 380);
        }

        if (typeof actor.animate === 'function') {
          const anim = actor.animate([
            { offset: 0.00, transform: 'translate3d(0px, 0px, 0) scale(1.05) rotate(0deg)', opacity: 1 },
            { offset: 0.14, transform: `translate3d(${(dx * 0.10).toFixed(1)}px, ${(dy * 0.10 - 22).toFixed(1)}px, 0) scale(0.96) rotate(-7deg)`, opacity: 1 },
            { offset: 0.38, transform: `translate3d(${(dx * 0.38).toFixed(1)}px, ${(dy * 0.34 - 30).toFixed(1)}px, 0) scale(0.75) rotate(-16deg)`, opacity: 1 },
            { offset: 0.66, transform: `translate3d(${(dx * 0.70).toFixed(1)}px, ${(dy * 0.66 - 16).toFixed(1)}px, 0) scale(0.47) rotate(-25deg)`, opacity: 0.98 },
            { offset: 0.88, transform: `translate3d(${(dx * 0.93).toFixed(1)}px, ${(dy * 0.92 - 4).toFixed(1)}px, 0) scale(0.25) rotate(-32deg)`, opacity: 0.80 },
            { offset: 1.00, transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(0.13) rotate(-36deg)`, opacity: 0 }
          ], {
            duration: tossDur,
            delay: tossDelay,
            easing: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
            fill: 'both'
          });
          tossPromises.push(animDone(anim, tossDur + tossDelay + 30).then(() => {
            actor.remove();
          }));
        } else {
          actor.remove();
        }
      }

      // 2) Short beat after toss lifts off -> mutate hand & smoothly slide remaining kept cards leftward
      await waitScaled(105);
      if (this._battleToken !== token) return;

      const mut = onMutateState() || { drawnHeroes: [], events: [], preSnap: null };
      const drawnHeroes = mut.drawnHeroes || [];

      const afterCards = Array.from(document.querySelectorAll('#bt-cards-row .v14-card'));
      for (const kc of afterCards) {
        const uid = kc.dataset.uid;
        if (!keptOldCenters.has(uid) || (this._swapHiddenUids && this._swapHiddenUids.has(uid))) continue;
        const oldPos = keptOldCenters.get(uid);
        const newPos = this._stageCenterOf(kc);
        const rdx = oldPos.cx - newPos.cx;
        const rdy = oldPos.cy - newPos.cy;
        if (Math.abs(rdx) > 1.5 || Math.abs(rdy) > 1.5) {
          const fanY = parseFloat(kc.style.getPropertyValue('--fan-y')) || 0;
          kc.classList.add('swap-reflow');
          if (typeof kc.animate === 'function') {
            const ra = kc.animate([
              { transform: `translate3d(${rdx.toFixed(1)}px, ${(fanY + rdy).toFixed(1)}px, 0)` },
              { transform: `translate3d(0px, ${fanY.toFixed(1)}px, 0)` }
            ], {
              duration: Math.round(260 * spdFactor),
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
            });
            animDone(ra, Math.round(280 * spdFactor)).then(() => {
              kc.classList.remove('swap-reflow');
            });
          } else {
            kc.classList.remove('swap-reflow');
          }
        }
      }

      // Fire discard-triggered combat events (e.g. throwing knives / shields) as tossed cards reach the pile
      let eventsPromise = Promise.resolve();
      if (mut.events && mut.events.length > 0) {
        eventsPromise = waitScaled(95).then(() => {
          if (this._battleToken !== token) return;
          return this.battleStage.playEvents(mut.events, this.makePlayEventHooks(mut.preSnap));
        });
      }

      // 3) Beat 2: Drawn cards enter from the RIGHT side as Card Backs and 3D-flip face-up into their slots!
      const preDrawBeatMs = 155 + Math.min(90, Math.max(0, tossOrder - 1) * 28);
      await waitScaled(preDrawBeatMs);
      if (this._battleToken !== token) return;

      const rightOriginCx = 1236;
      const rightOriginCy = 494;
      const drawPromises = [];

      drawnHeroes.forEach((h, j) => {
        const dstEl = document.querySelector(`#bt-cards-row .v14-card[data-uid="${h.uid}"]`);
        if (!dstEl) {
          if (this._swapHiddenUids) this._swapHiddenUids.delete(h.uid);
          return;
        }

        const endPos = this._stageCenterOf(dstEl);
        const actor = document.createElement('div');
        actor.className = 'swap-fx-actor is-draw';
        actor.style.left = `${Math.round(endPos.cx - 78)}px`;
        actor.style.top = `${Math.round(endPos.cy - 104)}px`;
        actor.style.zIndex = String(40 + j);

        const flipper = document.createElement('div');
        flipper.className = 'swap-fx-flipper';

        const front = document.createElement('div');
        front.className = 'swap-fx-front';
        front.appendChild(this._cloneCardForSwapFx(dstEl));
        const glint = document.createElement('div');
        glint.className = 'swap-fx-glint';
        front.appendChild(glint);

        flipper.appendChild(front);
        flipper.insertAdjacentHTML('beforeend', this._renderSwapCardBackHtml(h.tier || 'C'));
        actor.appendChild(flipper);
        layer.appendChild(actor);

        const fromDx = rightOriginCx - endPos.cx;
        const fromDy = rightOriginCy - endPos.cy;
        const drawDur = Math.round(480 * spdFactor);
        const drawDelay = Math.round(j * 72 * spdFactor);

        schedScaled(() => {
          if (this.audio && this.audio.playCardFlipDeal) this.audio.playCardFlipDeal(h.tier, j);
          else if (this.audio && this.audio.playPickup) this.audio.playPickup();
        }, j * 72 + 210);

        if (typeof actor.animate === 'function') {
          const flightAnim = actor.animate([
            { offset: 0.00, transform: `translate3d(${fromDx.toFixed(1)}px, ${fromDy.toFixed(1)}px, 0) scale(0.38) rotate(15deg)`, opacity: 0 },
            { offset: 0.10, transform: `translate3d(${(fromDx * 0.88).toFixed(1)}px, ${(fromDy * 0.85 - 10).toFixed(1)}px, 0) scale(0.48) rotate(13deg)`, opacity: 1 },
            { offset: 0.36, transform: `translate3d(${(fromDx * 0.52).toFixed(1)}px, ${(fromDy * 0.45 - 28).toFixed(1)}px, 0) scale(0.74) rotate(7deg)`, opacity: 1 },
            { offset: 0.54, transform: `translate3d(${(fromDx * 0.24).toFixed(1)}px, ${(fromDy * 0.16 - 22).toFixed(1)}px, 0) scale(0.94) rotate(1.5deg)`, opacity: 1 },
            { offset: 0.82, transform: 'translate3d(-4px, -7px, 0) scale(1.04) rotate(-1.2deg)', opacity: 1 },
            { offset: 1.00, transform: 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)', opacity: 1 }
          ], {
            duration: drawDur,
            delay: drawDelay,
            easing: 'cubic-bezier(0.22, 0.88, 0.32, 1)',
            fill: 'both'
          });

          flipper.animate([
            { offset: 0.00, transform: 'rotateY(180deg)' },
            { offset: 0.30, transform: 'rotateY(152deg)' },
            { offset: 0.48, transform: 'rotateY(90deg)' },
            { offset: 0.68, transform: 'rotateY(16deg)' },
            { offset: 0.84, transform: 'rotateY(-6deg)' },
            { offset: 1.00, transform: 'rotateY(0deg)' }
          ], {
            duration: drawDur,
            delay: drawDelay,
            easing: 'linear',
            fill: 'both'
          });

          glint.animate([
            { offset: 0.00, opacity: 0 },
            { offset: 0.46, opacity: 0 },
            { offset: 0.56, opacity: 0.62 },
            { offset: 0.78, opacity: 0 },
            { offset: 1.00, opacity: 0 }
          ], {
            duration: drawDur,
            delay: drawDelay,
            easing: 'ease-out',
            fill: 'both'
          });

          drawPromises.push(animDone(flightAnim, drawDur + drawDelay + 30).then(() => {
            if (this._swapHiddenUids) this._swapHiddenUids.delete(h.uid);
            const liveDst = document.querySelector(`#bt-cards-row .v14-card[data-uid="${h.uid}"]`);
            if (liveDst) liveDst.classList.remove('swap-fx-hidden');
            actor.remove();
          }));
        } else {
          if (this._swapHiddenUids) this._swapHiddenUids.delete(h.uid);
          dstEl.classList.remove('swap-fx-hidden');
          actor.remove();
        }
      });

      await Promise.all([...tossPromises, ...drawPromises, eventsPromise]);
    }

    // 主将技能按钮（盾击、金币雨、催化、轮值、星骰、回声位）
    toggleHeroBurst() {
      const b = this.battle;
      // 体系重做第二版：英雄主动技能（盾击、金币雨、催化、轮值、星骰、回声位）都走这个按钮
      const info = b && E.heroSkillInfo ? E.heroSkillInfo(b) : null;
      if (info) {
        if (this.busy || !info.enabled) return;
        const evs = E.heroSkillClick(b) || [];
        evs.filter((e) => e.type === 'toast').forEach((e) => this.toast(e.text));
        const stageEvs = evs.filter((e) => e && (e.type === 'hero_fx' || e.type === 'hero_skill'));
        if (stageEvs.length && this.battleStage && this.battleStage.playEvents) {
          this.battleStage.playEvents(stageEvs, this.makePlayEventHooks(this.snapshotBattleHud())).catch(() => {});
        }
        const after = E.heroSkillInfo(b);
        if (after && after.armed) { this.pulseHeroMedallion(); if (this.audio && this.audio.playPickup) this.audio.playPickup(); }
        this._syncHeroGauge(b, true);
        this.syncBattleUI();
        return;
      }
      // 没有主动技能的主将：按钮本来就隐藏
    }

    renderHeroBurstButton(b, forecast = null) {
      const btn = $('btn-hero-burst');
      if (!btn) return;
      const info = b && E.heroSkillInfo ? E.heroSkillInfo(b, forecast) : null;
      if (info) {
        const hidden = Boolean(this.run && this.run.isTutorial && b.wave === 1);
        btn.classList.toggle('hidden', hidden);
        if (hidden) return;
        btn.dataset.skill = info.kind;
        const fixedRelic = info.kind === 'rotation' && info.armed && b.relics?.length === 1;
        btn.disabled = !info.enabled || fixedRelic;
        btn.classList.toggle('is-armed', Boolean(info.armed) && info.kind !== 'rotation' && info.kind !== 'echoPick');
        btn.classList.toggle('is-spent', !info.enabled && !info.armed);
        btn.setAttribute('aria-pressed', info.armed ? 'true' : 'false');
        btn.title = `${info.title}：${info.sub}`;
        // 短行按语义换行，底部说明保留完整的次数、代价和状态。
        const sub = esc(info.sub).replaceAll(' · ', '<br>')
          .replace('点击在 1 号 / 2 号之间切换', '点击切换<br>1 号 / 2 号');
        btn.innerHTML = `<b>${esc(info.title)}</b><small>${sub}</small>`;
        if (window.MT.tips && b.heroPassive) window.MT.tips.show('hero_skill_' + info.kind, `主将技能<b>【${esc(b.heroPassive.skillName || info.title)}】</b>：${richText(b.heroPassive.desc || '')}`);
        return;
      }
      btn.classList.add('hidden'); // 没有主动技能的主将不显示按钮
    }

    async handleStrikeButton() {
      if (this.busy) return;
      const b = this.battle;
      if (this.discardMode) { this.discardMode = false; this.discardPicks.clear(); }
      if (b.slots.filter(Boolean).length === 0) {
        this.toast('请至少派出 1 名队员上阵！');
        return;
      }

      this.busy = true;
      this.tutorial?.refresh();
      const token = this._battleToken || 0;
      this.inspectedSlotIdx = -1;
      if (this.battleStage.setInspectedSlot) this.battleStage.setInspectedSlot(-1, []);
      const slotted = b.slots.slice();
      const remainingHand = this.getRemainingHand();

      const preStrikeSnap = this.snapshotBattleHud();

      // 出手会改变牌堆、成长和敌人状态，趁原手牌仍在时找一个可复盘的选择。
      const alternative = this.run.isTutorial ? '' : this._survivalChoice(b, slotted, remainingHand);
      const prevPeakHit = this.run.peakHit || 0;
      const strikeRes = E.executeStrike(b, slotted, remainingHand, this.run.roster);
      if (L) L.onStrike(this.run, b, slotted, remainingHand, strikeRes);
      const procTags = (strikeRes.evoProcs || []).slice();
      if (procTags.length > 0) this.flashHeroEvoProc(procTags);
      this.renderHeroBurstButton(b);
      // 破招跟随造成破招的那一击。普通连携只用计分板，避免遮住主将动作。
      if (!strikeRes.willDirectKill && !b.dnfCutInUsedThisWave && strikeRes.directDmg >= 650 && strikeRes.directDmg > prevPeakHit) {
        b.dnfCutInUsedThisWave = true;
        await this.playDnfAwakeningCutIn(
          '巅峰爆发！',
          `单手直伤 ${strikeRes.directDmg.toLocaleString()}`,
          { style: 'eclipse', duration: 1120 }
        );
        if (this._battleToken !== token) return;
      }
      this.run.gold = b.gold;
      if (strikeRes.directDmg > this.run.peakHit) this.run.peakHit = strikeRes.directDmg;
      if (strikeRes.directDmg >= 1000) this.tryUnlockAch('ach_hit_1k');
      if (strikeRes.directDmg >= 5000) this.tryUnlockAch('ach_hit_5k');
      if (strikeRes.directDmg >= 20000) this.tryUnlockAch('ach_hit_20k');
      if (b.squadShield >= 100) this.tryUnlockAch('ach_shield_100');
      for (const ev of strikeRes.events) {
        if (ev.type === 'ach_trigger' && ev.id) this.tryUnlockAch(ev.id);
      }

      // Keep Boss HP bar & badges at pre-strike values until each hit lands on screen!
      const strikeHooks = this.makePlayEventHooks(preStrikeSnap);
      this.syncBattleHudOnly(preStrikeSnap);
      const battleViewEl = $('battle-view');
      if (battleViewEl) battleViewEl.classList.add('scoring-active');
      if (this.battleStage && this.battleStage.beginScoringTally) {
        this.battleStage.beginScoringTally(preStrikeSnap.bossHp + preStrikeSnap.bossShield, strikeHooks);
      }
      try {
        // 扰阵后按实际站位播放，原始选牌顺序留给回合收尾。
        if (b.intent && b.intent.kind === 'mirror') this.battleStage.syncSlots(slotted.slice().reverse(), { slot3Locked: b.slot3Locked });
        await this.battleStage.playEvents(strikeRes.events, strikeHooks);
      } finally {
        if (this.battleStage && this.battleStage.endScoringTally) {
          this.battleStage.endScoringTally();
        }
        if (battleViewEl) battleViewEl.classList.remove('scoring-active');
      }
      if (this._battleToken !== token) return;
      this.syncBattleHudOnly();

      if (b.bossHp <= 0) {
        if (this.battleStage && this.battleStage.playBossDeath) {
          await this.battleStage.playBossDeath();
        }
        if (this._battleToken !== token) return;
        this.finishBattle(true);
        return;
      }

      const preBossSnap = this.snapshotBattleHud();
      const bossEvents = E.onBossActAndRoundEnd(b, slotted, remainingHand, b.intent, this.run.roster);
      // 播放期间 HUD 会逐段修改 preBossSnap，先记录来袭前的生命和阵位。
      if (b.squadHp <= 0 || b.round >= D.HARD_ROUND_CAP) b.lossReview = this._lossReview(b, bossEvents, preBossSnap, alternative);
      if (L) L.onBossRoundEnd(this.run, b, bossEvents);
      this.run.gold = b.gold;

      this.syncBattleHudOnly(preBossSnap);
      await this.battleStage.playEvents(bossEvents, this.makePlayEventHooks(preBossSnap));
      if (this._battleToken !== token) return;
      this.syncBattleHudOnly();

      if (b.bossHp <= 0) {
        if (bossEvents.some((e) => e.type === 'poison_tick')) this.tryUnlockAch('ach_poison_kill');
        if (this.battleStage && this.battleStage.playBossDeath) {
          await this.battleStage.playBossDeath();
        }
        if (this._battleToken !== token) return;
        this.finishBattle(true);
        return;
      }
      // 只在血条归零时判负；没有狂暴（出伤逐次递增就是时钟），HARD_ROUND_CAP 仅为防卡死的安全上限
      if (b.squadHp <= 0 || b.round >= D.HARD_ROUND_CAP) {
        if (this.battleStage && this.battleStage.playDefeatPause) {
          await this.battleStage.playDefeatPause();
        }
        if (this._battleToken !== token) return;
        this.finishBattle(false);
        return;
      }

      const devouredSet = new Set(strikeRes.devouredUids || []);
      const slottedUids = new Set(slotted.filter(Boolean).map((h) => h.uid));
      for (const h of slotted) {
        if (!h) continue;
        if (devouredSet.has(h.uid)) b.exhaustPile.push(h);
        else b.discardPile.push(h);
      }
      b.hand = b.hand.filter((h) => !slottedUids.has(h.uid));
      b.round += 1;
      this.beginRound();
    }

    _stopPayoutFx() {
      if (this._poFxRaf) {
        cancelAnimationFrame(this._poFxRaf);
        this._poFxRaf = 0;
      }
      if (this._poTimers && this._poTimers.length) {
        for (const tid of this._poTimers) clearTimeout(tid);
        this._poTimers = [];
      }
      const cv = $('po-fx-canvas');
      if (cv) {
        const ctx = cv.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, cv.width, cv.height);
      }
    }

    renderClearScene(card, milestones) {
      const run = this.run;
      const hero = this.meta.getHero(run.hero.id);
      const scene = document.createElement('div');
      scene.className = 'ace-tableau';
      scene.innerHTML = `
        <canvas width="320" height="320" aria-hidden="true"></canvas>
        <div class="ace-dawn-title">
          <div class="ace-stages" aria-hidden="true">${'<i></i>'.repeat(run.maxWaves)}</div>
          <strong>全章通关</strong>
          <span>${run.ascension ? '进阶 ' + run.ascension : '标准难度'}　◆　第 ${run.maxWaves} 章完结</span>
        </div>
        <div class="ace-party">
          <strong>${esc(hero.name)}的小队</strong>
          <span>队员 ${run.roster.length} 名　·　秘宝 ${run.relics.length} 件</span>
        </div>`;
      card.prepend(scene);
      const spotlight = document.createElement('div');
      spotlight.className = 'ace-reward';
      const cast = milestones.length ? milestones : [hero];
      spotlight.innerHTML = cast.map(h => `
        <div class="ace-companion">
          <img src="${esc(h.portrait)}" style="object-position:${esc(h.slicePos || '50% 20%')}" alt="">
          <div><span>${milestones.length ? '进阶 ' + esc(String(h.unlockMilestone.ascLv)) + ' 通关 · 新主将永久入队' : '本局主将'}</span>
            <strong>${esc(h.name)}</strong><small>${esc(h.title)}</small>
          </div>
        </div>`).join('');
      card.append(spotlight);
      MT.victoryArt.compose(scene.querySelector('canvas'), this.sprites, run);
    }

    _closePayoutModal() {
      this._stopPayoutFx();
      const modal = $('payout-modal');
      if (modal) {
        modal.classList.remove('po-open');
        modal.classList.add('hidden');
      }
    }

    _startPayoutFx(mode = 'win') {
      this._stopPayoutFx();
      const cv = $('po-fx-canvas');
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const VW = 320;
      const VH = 180;
      const buf = document.createElement('canvas');
      buf.width = VW;
      buf.height = VH;
      const bctx = buf.getContext('2d');
      const isFinal = mode === 'final';
      const isLose = mode === 'lose';

      const palette = isLose
        ? ['#a8465c', '#6e3248', '#d97a8e', '#8294b4']
        : isFinal
        ? ['#fff4b8', '#ffd966', '#7be8ff', '#ff7aa8', '#ffe082']
        : ['#fff4b8', '#ffd966', '#f0b840', '#7be8ff'];

      // Rising ambient sparks
      const sparks = Array.from({ length: isFinal ? 56 : isLose ? 24 : 38 }, () => ({
        x: Math.random() * VW,
        y: Math.random() * VH,
        vx: (Math.random() - 0.5) * (isLose ? 6 : 12),
        vy: isLose ? (6 + Math.random() * 10) : -(12 + Math.random() * 24),
        s: Math.random() < 0.35 ? 2 : 1,
        col: palette[Math.floor(Math.random() * palette.length)],
        ph: Math.random() * Math.PI * 2
      }));

      // Initial celebration pixel firework bursts on left & right wings of the Victory Vault
      const bursts = [];
      if (!isLose) {
        const origins = isFinal
          ? [[54, 48], [266, 48], [46, 128], [274, 128], [160, 22]]
          : [[56, 54], [264, 54]];
        origins.forEach(([ox, oy], oi) => {
          const count = isFinal ? 24 : 18;
          for (let i = 0; i < count; i++) {
            const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
            const spd = 28 + Math.random() * 56;
            bursts.push({
              x: ox, y: oy,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 12,
              delay: oi * 0.14 + Math.random() * 0.06,
              life: 0.75 + Math.random() * 0.45,
              maxLife: 1.2,
              s: Math.random() < 0.45 ? 2 : 1,
              col: palette[Math.floor(Math.random() * palette.length)]
            });
          }
        });
      }

      let last = performance.now();
      let elapsed = 0;
      const tick = (now) => {
        const modal = $('payout-modal');
        if (!modal || modal.classList.contains('hidden')) {
          this._poFxRaf = 0;
          return;
        }
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        elapsed += dt;

        bctx.clearRect(0, 0, VW, VH);
        // Subtle golden aurora glow behind vault
        const g = bctx.createRadialGradient(VW / 2, VH / 2, 10, VW / 2, VH / 2, 132);
        if (isLose) {
          g.addColorStop(0, 'rgba(130, 26, 48, 0.22)');
          g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        } else {
          g.addColorStop(0, isFinal ? 'rgba(255, 214, 102, 0.28)' : 'rgba(240, 184, 64, 0.20)');
          g.addColorStop(0.55, 'rgba(107, 229, 255, 0.06)');
          g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        }
        bctx.fillStyle = g;
        bctx.fillRect(0, 0, VW, VH);

        // Ambient sparks
        for (const p of sparks) {
          p.x += (p.vx + Math.sin(elapsed * 2.1 + p.ph) * 4) * dt;
          p.y += p.vy * dt;
          if (!isLose && p.y < -4) { p.y = VH + 4; p.x = Math.random() * VW; }
          if (isLose && p.y > VH + 4) { p.y = -4; p.x = Math.random() * VW; }
          if (p.x < -4) p.x = VW + 4;
          if (p.x > VW + 4) p.x = -4;
          const tw = 0.45 + 0.55 * Math.sin(elapsed * 5.2 + p.ph);
          bctx.globalAlpha = tw * (isLose ? 0.55 : 0.88);
          bctx.fillStyle = p.col;
          bctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
        }

        // Pixel firework sparks
        for (const b of bursts) {
          if (elapsed < b.delay || b.life <= 0) continue;
          b.life -= dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.vx *= Math.pow(0.95, dt * 60);
          b.vy = b.vy * Math.pow(0.96, dt * 60) + 46 * dt;
          bctx.globalAlpha = Math.max(0, Math.min(1, b.life / 0.45));
          bctx.fillStyle = b.col;
          bctx.fillRect(Math.round(b.x), Math.round(b.y), b.s, b.s);
        }
        bctx.globalAlpha = 1;

        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(buf, 0, 0, cv.width, cv.height);
        this._poFxRaf = requestAnimationFrame(tick);
      };
      this._poFxRaf = requestAnimationFrame(tick);
    }

    _survivalChoice(b, slots, hand) {
      const original = E.forecast(b, slots, hand);
      const lastTurn = b.round >= D.HARD_ROUND_CAP;
      if ((!lastTurn && original.survivesHit) || original.willDirectKill || original.willPoisonKill || original.hasGamble) return '';
      // 一次换位或换人。只用现有手牌，不预测抽牌堆，不把抛币的最佳情况当成答案。
      const count = b.slot3Locked ? 2 : 3;
      const inspect = (next, action) => {
        const active = new Set(next.filter(Boolean).map(h => h.uid));
        const fc = E.forecast(b, next, b.hand.filter(h => !active.has(h.uid)));
        if (!fc.survivesHit || fc.hasGamble || (lastTurn && !fc.willDirectKill && !fc.willPoisonKill)) return '';
        const outcome = fc.willDirectKill ? '可先击败敌人' : fc.willPoisonKill ? '可撑到毒杀' :
          fc.enemySkip ? '可让敌人跳过行动' : '预计能扛住这次来袭';
        return `刚才若${action}，${outcome}。`;
      };
      for (let i = 0; i < count; i++) {
        for (let j = i + 1; j < count; j++) {
          if (!slots[i] && !slots[j]) continue;
          const next = slots.slice();
          [next[i], next[j]] = [next[j], next[i]];
          const choice = inspect(next, `对调 ${i+1}、${j+1} 号位`);
          if (choice) return choice;
        }
      }
      const positions = Array.from({ length: count }, (_,i) => i)
        .sort((a,b) => Number(!!slots[a]) - Number(!!slots[b]));
      for (const i of positions) {
        for (const h of hand) {
          if (h.isCurse || h.uid === b.disarmedUid) continue;
          const next = slots.slice();
          next[i] = h;
          const choice = inspect(next, `让${h.shortName}站 ${i+1} 号位`);
          if (choice) return choice;
        }
      }
      return '';
    }

    _lossReview(b, events, before, alternative = '') {
      if (b.squadHp > 0 && b.round >= D.HARD_ROUND_CAP) {
        return { title: `已到第 ${D.HARD_ROUND_CAP} 回合，敌人还剩 ${b.bossHp} 血`,
          tip: alternative || '下次补一些持续增伤，争取在时限前击败它。' };
      }
      const hit = events.find(e => e.type === 'boss_attack');
      if (!hit || b.squadHp > 0) return '';
      const name = hit.label || b.intent?.skillName || '来袭';
      const atRisk = before.squadHp <= b.squadMaxHp * D.TRAIT_NUM.breachHpPct;
      let tip = '';
      if (alternative) tip = alternative;
      else if (b.round >= D.HARD_ROUND_CAP) tip = '这是最后一回合。优先争取斩杀，扛住来袭也会超时。';
      else if (b.discardsLeft > 0 && !b.discardSealed && b.hand.some(h => h.isCurse && !h.unpurifiable)) tip = '还有换牌次数。先换掉诅咒，腾出手牌找高守队员。';
      else if (events.some(e => e.type === 'breach')) tip = '残血时每段最多挡一半，尽量提前回血。';
      else if (b.intent.kind === 'mark' && !before.slots[b.intent.markIdx]) tip = `把高守队员放在点名的 ${b.intent.markIdx + 1} 号位，来袭减半。`;
      else if (b.intent.kind === 'weak') tip = '打中破绽越重，反击越强。先看护盾能挡多少。';
      else if (b.intent.kind === 'multi') tip = '每段连斩都能用一半护盾，优先派高守队员。';
      else if (b.intent.kind === 'chargehit') tip = '上一回合集中打蓄力，能削弱这一击。';
      else if (b.intent.kind === 'sweep') tip = '横扫按留手人数增伤，尽量多派队员。';
      else if (atRisk) tip = '血量见底前多带一个高守队员，留住血量。';
      else if (!b.discardSealed && b.discardsLeft > 0) tip = `还剩 ${b.discardsLeft} 次换牌。先放好主力，再换备用牌找护盾。`;
      else tip = '来袭前试换一名高守队员，看预估掉血的变化。';
      return { title: `${name} ${hit.rawDmg} · 挡下 ${hit.blocked} · 剩 ${before.squadHp} 血承受 ${hit.hpLost} 伤害`, tip };
    }

    _offerShardBonus(shards, outcome) {
      if (shards <= 0 || this.run.isTutorial) return;
      const run = this.run;
      const next = this.meta.nextUnlock();
      const { orbs, shards: balance } = this.meta.data;
      const cost = M.ECONOMY.SHARDS_PER_ORB;
      const canUnlock = next && !next.ready && (next.cost - orbs) * cost <= balance + shards;
      const label = canUnlock ? ` · 可解锁${this._plainName(next.name)}` : '';
      const button = document.createElement('button');
      button.id = 'btn-po-double-orbs';
      button.className = 'v14-ad-btn';
      button.textContent = `看广告再领 ${shards} 碎片${label}`;
      $('po-extra-actions').replaceChildren(button);
      button.onclick = () => {
        if (button.disabled) return;
        this.playRewardedAd(`再领 ${shards} 宝珠碎片`, () => {
          button.disabled = true;
          const r = this.meta.addShards(shards);
          if (L) L.onAdReward(run, 'ad_double_shards', { phase: 'payout', wave: run.wave, round: null, detail: { shardsAdded: shards, outcome } });
          button.textContent = `已加领 ${shards} 碎片`;
          const target = $('po-rows').querySelector('[data-next-unlock]');
          const updated = this.meta.nextUnlock();
          if (target && updated) {
            target.classList.toggle('is-zero', !updated.ready);
            target.querySelector('.v16-pr-label').textContent = updated.ready ? '可以解锁了' : '下一个解锁';
            target.querySelector('.v16-pr-val').textContent = updated.ready ? '可解锁' : `还差 ${updated.missing} 宝珠`;
            target.querySelector('.v16-pr-val').className = 'v16-pr-val ' + (updated.ready ? 'gold' : 'dim');
          }
          this.toast(`额外获得 ${shards} 碎片${r.mergedOrbs ? `，合成 ${r.mergedOrbs} 宝珠` : ''}`);
        }, () => this.run === run && button.isConnected && !button.disabled && !$('payout-modal').classList.contains('hidden'));
      };
    }

    finishBattle(won) {
      this.audio?.setAmbience?.('ceremony');
      window.MT.tips?.clear?.();
      if (won && this.run?.isTutorial && this.battle?.wave === 2) {
        this.tutorial.showRematchResult();
        return;
      }
      if (!won && this.run && this.run.isTutorial) {
        if (this.tutorial) this.tutorial.end();
        this.run = null;
        this.battle = null;
        this.showTitleScreen();
        this.toast('教程没能打赢，再点【开始游戏】重新来一次');
        return;
      }
      const b = this.battle;
      this.busy = true;
      this._stopPayoutFx();
      this._poTimers = [];
      const prevGold = b.gold;
      this.run.gold = b.gold;

      const modal = $('payout-modal');
      const card = $('po-card');
      card.querySelectorAll('.ace-tableau,.ace-reward').forEach(node => node.remove());
      const emblemBox = $('po-emblem');
      const kickerEl = $('po-kicker');
      const titleEl = $('po-title');
      const rankEl = $('po-rank-seal');
      const bossBanner = $('po-boss-banner');
      const rowsEl = $('po-rows');
      const totalBar = $('po-total-bar');
      const extraBox = $('po-extra-actions');
      const nextBtn = $('po-next-btn');

      extraBox.innerHTML = '';
      totalBar.innerHTML = '';
      totalBar.className = 'v16-po-total-bar';
      rankEl.innerHTML = '';
      rankEl.className = 'v16-po-rank-seal';

      const schedulePo = (ms, fn) => {
        const tid = setTimeout(fn, ms);
        this._poTimers.push(tid);
      };

      if (won) {
        const isOutpost = Boolean(b.isOutpost);
        this.run.totalKills += 1;
        if (!isOutpost) {
          this.run.chaptersCleared = (this.run.chaptersCleared || 0) + 1;
          // 基础卡：每打赢一个首领全部升 1 级
          const lvUp = D.levelUpBaseCards ? D.levelUpBaseCards(this.run.roster) : [];
          if (lvUp.length) this.run.pendingBaseLevelUp = { lv: lvUp[0].baseLv, uids: lvUp.map((h) => h.uid) };
          if (b.wave === 1) this.tryUnlockAch('ach_first_w1');
          if (b.wave >= 4) this.tryUnlockAch('ach_clear_w4');
          if (b.wave >= 8) this.tryUnlockAch('ach_clear_w8');
        }
        const fxWaveGold = E.onWaveClear(this.run.relics, b, this.run.roster);

        const baseReward = Math.max(1, b.bossCfg.reward + (this.run.hero.rewardDelta || 0));
        const { cap: maxInt, amount: interest } = D.interestOf(this.run.gold, this.run.hero, this.hasContract('c_compound_ledger'));
        const roundBonus = D.speedBonusOf ? D.speedBonusOf(b) : 0; // 速胜金：每提前一次出伤击杀 +2G
        const totalEarn = baseReward + interest + roundBonus + fxWaveGold;
        this.run.gold += totalEarn;
        if (L) L.onWaveEnd(this.run, b, 'win', { base: baseReward, interest, roundBonus, fxWaveGold, total: totalEarn, stage: b.stage || 'boss' });

        // 血条跨波继承：前哨战不回血；Boss 战过关回复 30%（+进化加成）
        const hpBeforeRest = b.squadHp;
        let restGained = 0;
        if (isOutpost) {
          this.run.squadHp = Math.min(b.squadMaxHp, Math.max(1, b.squadHp));
        } else {
          const restPct = D.WAVE_CLEAR_HEAL_PCT + ((this.run.hero.evoFx && this.run.hero.evoFx.extraRestHealPct) || 0);
          const restHeal = Math.round(b.squadMaxHp * restPct);
          this.run.squadHp = Math.min(b.squadMaxHp, Math.max(1, b.squadHp) + restHeal);
          restGained = this.run.squadHp - Math.max(1, hpBeforeRest);
        }
        this.run.squadMaxHp = b.squadMaxHp;

        const isFinalClear = !isOutpost && b.wave === this.run.maxWaves;
        const reviewRunId = isFinalClear && !this.run.isTutorial ? this.run.runId : null;
        let shardsEarned = 0;
        let ascBonusOrbs = 0;
        let milestoneHeroes = [];
        let mergedInfo = '';
        if (isFinalClear) {
          shardsEarned = this.meta.calcRunShards(this.run.chaptersCleared || 0, true, this.run.shardBonusMult || 1.0, this.run.ascension || 0);
          const r = this.meta.addShards(shardsEarned);
          if (r.mergedOrbs > 0) mergedInfo = `（合成 +${r.mergedOrbs} 宝珠）`;
          if (reviewRunId) this.meta.recordReviewClear(this.run);
          const ascRes = this.meta.recordAscensionClear(this.run.ascension || 0);
          ascBonusOrbs = ascRes.bonusOrbs || 0;
          milestoneHeroes = ascRes.unlockedHeroes || [];
          if (milestoneHeroes.length > 0) {
            this.previewHeroId = milestoneHeroes[milestoneHeroes.length - 1].id;
          }
          if (!this.run.isTutorial && !this.run.poolConsumed) {
            this.run.poolConsumed = true;
            this.meta.refreshPrepPoolAfterRun(this.run.hero.id);
          }
          this.meta.clearActiveRun({ completedBattle: true });
          if (L) L.finalizeRun(this.run, 'victory', { battle: b });
          if (this.tap) {
            this.tap.submitRunScore({
              runId: this.run.runId,
              heroName: this.run.hero.name,
              kills: this.run.chaptersCleared || 0,
              peakHit: this.run.peakHit,
              themes: this.run.activeThemes
            });
          }
        }

        // Dynamic Victory Rank (S / A / B) based on speed & remaining squad HP
        const hpPct = b.squadMaxHp > 0 ? b.squadHp / b.squadMaxHp : 1;
        const rank = (roundBonus >= 2 || (roundBonus >= 1 && hpPct >= 0.85) || isFinalClear)
          ? { code: 'S', cls: 'rank-s' }
          : (roundBonus >= 1 || hpPct >= 0.65)
          ? { code: 'A', cls: 'rank-a' }
          : { code: 'B', cls: 'rank-b' };

        card.className = `v16-po-vault ${isFinalClear ? 'is-final' : 'is-win'}`;
        if (isFinalClear) this.renderClearScene(card, milestoneHeroes);
        emblemBox.innerHTML = `<canvas class="v16-portrait-canvas" width="52" height="52" data-portrait-unit="${esc(b.bossCfg.unitId)}" data-portrait-flip="1"></canvas>`;
        this._paintDomPortraits(emblemBox);

        kickerEl.textContent = isFinalClear
          ? '全 8 章通关'
          : `第 ${b.wave} / ${this.run.maxWaves} 章 · ${isOutpost ? '前哨' : '首领'}`;
        titleEl.textContent = `击败 ${b.bossCfg.name}`;

        const roundTxt = `${b.round} 回合 · 出伤 ${b.hitsLanded || 0} 次`;
        const hpTxt = (!isFinalClear && !isOutpost && restGained > 0)
          ? `生命 <b>${Math.max(1, hpBeforeRest)} → ${this.run.squadHp}/${this.run.squadMaxHp}</b> <em class="po-stat-heal">(+${restGained})</em>`
          : `生命 <b>${this.run.squadHp}/${this.run.squadMaxHp}</b>`;
        bossBanner.innerHTML = `
          <div class="v16-pb-stats is-strip">
            <span>用时 <b>${roundTxt}</b></span>
            <span class="v16-pb-sep">·</span>
            <span>${hpTxt}</span>
            ${this.run.peakHit > 0 ? `<span class="v16-pb-sep">·</span><span>最高单次 <b>${this.run.peakHit.toLocaleString()}</b></span>` : ''}
          </div>
        `;

        const lootItems = [
          { label: '过关赏金', sub: '', val: `+${baseReward}G`, cls: 'gold', gold: baseReward },
          { label: '存款利息', sub: `每存 5G +1G，上限 ${maxInt}G`, val: `+${interest}G`, cls: interest > 0 ? 'gold' : 'dim', gold: interest },
          { label: '速胜奖励', sub: roundBonus > 0 ? `少承受 ${roundBonus / D.RHYTHM.speedGoldPerHit} 次出伤 · 每次 ${D.RHYTHM.speedGoldPerHit}G` : '已用完速胜奖励次数', val: `+${roundBonus}G`, cls: roundBonus > 0 ? 'cyan' : 'dim', gold: roundBonus }
        ];
        if (fxWaveGold > 0) {
          lootItems.push({ label: '额外收益', sub: '秘宝与队员效果', val: `+${fxWaveGold}G`, cls: 'gold', gold: fxWaveGold });
        }
        if (isFinalClear) {
          lootItems.push({ label: '通关奖励', sub: `通关 ${this.run.chaptersCleared || 0} 章${(this.run.ascension || 0) > 0 ? ` · 进阶 ${this.run.ascension}` : ''}${mergedInfo}`, val: `+${shardsEarned} 碎片`, cls: 'cyan' });
        }
        // The permanent recruit and unlock condition are featured above the ledger.
        if (ascBonusOrbs > 0) {
          lootItems.push({ label: '进阶首通', sub: `首次通过进阶 ${this.run.ascension || 0}`, val: `+${ascBonusOrbs} 宝珠`, cls: 'gold' });
        }
        if (isFinalClear) lootItems.push(...this._metaSettleRows());

        rowsEl.innerHTML = lootItems.map((it, idx) => `
          <div class="v16-po-row${it.cls === 'dim' ? ' is-zero' : ''}" ${it.unlock ? 'data-next-unlock' : ''} data-po-row="${idx}" data-po-gold="${it.gold || 0}">
            <div class="v16-pr-left">
              <span class="v16-pr-label">${esc(it.label)}</span>
              ${it.sub ? `<span class="v16-pr-sub">${esc(it.sub)}</span>` : ''}
            </div>
            <b class="v16-pr-val ${it.cls}">${esc(it.val)}</b>
          </div>
        `).join('');

        // 视觉主次：本场收入是主数字（随明细逐行累加），现有金币是次要信息（最后滚动到账）
        totalBar.innerHTML = `
          <div class="v16-pt-hero">
            <span class="v16-pt-cap">本场收入</span>
            <b class="v16-pt-earn"><span id="po-earn-counter">+0</span><small>G</small></b>
          </div>
          <div class="v16-pt-wallet">
            <span class="v16-pt-cap"><span class="v16-pt-icon">${pxIcon('gold')}</span>现有金币</span>
            <b class="v16-pt-val" id="po-gold-counter">${prevGold}G</b>
          </div>
        `;

        if (isFinalClear) this._offerShardBonus(shardsEarned, 'victory');

        const evoAt = M.HERO_EVO_AFTER_WAVE || { 2: 3, 3: 6 };
        const evoStageAfterWave = (isOutpost || isFinalClear) ? 0 : M.heroEvoStageAfter ? M.heroEvoStageAfter(this.run.hero.id, b.wave) : b.wave === evoAt[2] ? 2 : b.wave === evoAt[3] ? 3 : 0;

        if (E.onHeroBattleWon) E.onHeroBattleWon(b, this.run);
        // Commit post-battle transition & save immediately so refreshing on the victory modal never loses rewards or replays the fight!
        if (!isFinalClear) {
          if (!this.run.isTutorial && !evoStageAfterWave) this.transition.warm('shop');
          if (!this.run.isTutorial && !this.run.poolConsumed) {
            this.run.poolConsumed = true;
            this.meta.refreshPrepPoolAfterRun(this.run.hero.id);
          }
          this.run.savedShop = null;
          this.run.savedPack = null;
          this.run.phase = 'shop';
          if (isOutpost) {
            this.run.lastClearedStage = 'outpost';
            this.run.stage = 'boss';
            this.run.nextSkipTagId = null;
          } else {
            this.run.lastClearedStage = 'boss';
            this.run.wave += 1;
            this.run.chapter = this.run.wave;
            this.run.stage = 'outpost';
            this.run.nextSkipTagId = null;
            this.run.nextSkipTagId = D.resolveSkipTag(this.run).id;
          }
          if (evoStageAfterWave) this.run.pendingHeroEvoStage = evoStageAfterWave;
          this.meta.saveActiveRun(this.run);
        }

        nextBtn.className = `v16-po-cta ${isFinalClear || evoStageAfterWave ? 'gold' : 'win'}`;
        nextBtn.textContent = isFinalClear
          ? '返回选将台'
          : evoStageAfterWave
          ? (this.run.hero.evoFx && this.run.hero.evoFx.contracts ? (evoStageAfterWave === 3 ? '深渊抉择' : '签订契约') : `选择主将进化（${evoStageAfterWave === 2 ? 'Ⅱ' : 'Ⅲ'}阶）`)
          : '前往商店';
        const toShop = () => {
          this._closePayoutModal();
          this.openShop();
        };
        nextBtn.onclick = () => {
          if (isFinalClear) {
            this._closePayoutModal();
            this.openPrepHall();
            if (reviewRunId && !document.hidden) this.meta.inviteAfterClear(reviewRunId, this.tap);
          } else if (evoStageAfterWave) {
            // The evolution already has its own full-screen cut-in.
            this._closePayoutModal();
            this.openHeroEvolutionModal(evoStageAfterWave, () => this.openShop());
          } else if (this.run.isTutorial) {
            toShop();
          } else {
            this.transition.play('shop', toShop);
          }
        };

        // Play Victory Fanfare + Staggered Loot Reveals + Animated Gold Rollup + Rank Seal Stamp!
        if (this.audio && this.audio.playVictoryFanfare) {
          this.audio.playVictoryFanfare(isFinalClear);
        }
        this._startPayoutFx(isFinalClear ? 'final' : 'win');

        const rowEls = rowsEl.querySelectorAll('.v16-po-row');
        const earnEl = $('po-earn-counter');
        let earnRun = 0;
        schedulePo(120, () => totalBar.classList.add('is-shown'));
        rowEls.forEach((el, idx) => {
          schedulePo(260 + idx * 160, () => {
            el.classList.add('is-shown');
            const g = Number(el.dataset.poGold) || 0;
            if (g > 0 && earnEl) {
              earnRun += g;
              earnEl.textContent = `+${earnRun}`;
              const box = earnEl.parentElement;
              box.classList.remove('is-bump'); void box.offsetWidth; box.classList.add('is-bump');
            }
            if (this.audio && this.audio.playLootRowTick) this.audio.playLootRowTick(idx, false);
          });
        });

        const totalAtMs = 320 + rowEls.length * 160;
        schedulePo(totalAtMs, () => {
          if (earnEl) earnEl.textContent = `+${totalEarn}`;
          totalBar.classList.add('is-settled');
          if (this.audio && this.audio.playLootRowTick) this.audio.playLootRowTick(rowEls.length, true);
          const counterEl = $('po-gold-counter');
          const targetGold = this.run.gold;
          const steps = Math.min(18, Math.max(6, totalEarn));
          let curStep = 0;
          const stepTick = () => {
            curStep += 1;
            const v = Math.round(prevGold + (targetGold - prevGold) * (curStep / steps));
            if (counterEl) counterEl.textContent = `${v}G`;
            if (curStep < steps) schedulePo(24, stepTick);
          };
          stepTick();
        });

        schedulePo(totalAtMs + 180, () => {
          rankEl.className = `v16-po-rank-seal ${rank.cls} is-stamped`;
          rankEl.innerHTML = `<span>评级</span><b>${rank.code}</b>`;
          if (this.audio && this.audio.playRankStamp) this.audio.playRankStamp(rank.code);
        });
      } else {
        const chaptersDone = this.run.chaptersCleared || 0;
        const shardsEarned = this.meta.calcRunShards(chaptersDone, false, this.run.shardBonusMult || 1.0, this.run.ascension || 0);
        const stageLabel = b.isOutpost ? '前哨' : '首领';
        const renderLossContent = (isFinalSettle, declinedRevive = false) => {
          card.className = 'v16-po-vault is-lose';
          emblemBox.innerHTML = `<canvas class="v16-portrait-canvas" width="52" height="52" data-portrait-unit="${esc(b.bossCfg.unitId)}" data-portrait-flip="1"></canvas>`;
          this._paintDomPortraits(emblemBox);

          kickerEl.textContent = `第 ${b.wave} / ${this.run.maxWaves} 章 · ${stageLabel}`;
          titleEl.textContent = isFinalSettle ? '本局结算' : `不敌 ${b.bossCfg.name}`;

          bossBanner.innerHTML = `
            <div class="v16-pb-stats is-strip">
              <span>敌方剩余 <b>${b.bossHp} 血</b></span>
              <span class="v16-pb-sep">·</span>
              <span>已通 <b>${chaptersDone}/${this.run.maxWaves} 章</b></span>
              ${this.run.peakHit > 0 ? `<span class="v16-pb-sep">·</span><span>最高单次 <b>${this.run.peakHit.toLocaleString()}</b></span>` : ''}
            </div>
          `;

          let mergedInfo = '';
          if (isFinalSettle) {
            if (!this.run.isTutorial && !this.run.poolConsumed) {
              this.run.poolConsumed = true;
              this.meta.refreshPrepPoolAfterRun(this.run.hero.id);
            }
            this.meta.clearActiveRun({ completedBattle: true });
            if (L) L.finalizeRun(this.run, 'defeat', { battle: b });
            if (this.tap && chaptersDone > 0) {
              this.tap.submitRunScore({
                runId: this.run.runId,
                heroName: this.run.hero.name,
                kills: chaptersDone,
                peakHit: this.run.peakHit,
                themes: this.run.activeThemes
              });
            }
            const r = shardsEarned > 0 ? this.meta.addShards(shardsEarned) : { mergedOrbs: 0 };
            mergedInfo = r.mergedOrbs > 0 ? `（合成 +${r.mergedOrbs} 宝珠）` : '';
          }
          const metaRows = isFinalSettle ? this._metaSettleRows() : [];

          const review = b.lossReview;
          const reviewHtml = review?.title
            ? `<div class="po-loss-review"><b>${esc(review.title)}</b><span>${esc(review.tip)}</span></div>` : '';
          rowsEl.innerHTML = reviewHtml + metaRows.map((it) => `
            <div class="v16-po-row is-shown" ${it.unlock ? 'data-next-unlock' : ''}>
              <div class="v16-pr-left"><span class="v16-pr-label">${esc(it.label)}</span>${it.sub ? `<span class="v16-pr-sub">${esc(it.sub)}</span>` : ''}</div>
              <b class="v16-pr-val ${it.cls}">${esc(it.val)}</b>
            </div>
          `).join('');

          totalBar.className = 'v16-po-total-bar is-shown';
          totalBar.innerHTML = `
            <div class="v16-pt-left">
              <span class="v16-pt-icon">${pxIcon('orb')}</span>
              <span class="v16-pt-lbl">${isFinalSettle ? '本局获得' : '直接结算可得'}</span>
            </div>
            <b class="v16-pt-val cyan">+${shardsEarned} 碎片${mergedInfo}</b>
          `;

          if (isFinalSettle) {
            extraBox.replaceChildren();
            if (!declinedRevive) this._offerShardBonus(shardsEarned, 'defeat');
            nextBtn.className = 'v16-po-cta lose';
            nextBtn.textContent = '返回选将台';
            nextBtn.onclick = () => {
              this._closePayoutModal();
              this.openPrepHall();
            };
          } else {
            const reviveHp = Math.max(1, Math.round(b.squadMaxHp * D.REVIVE_HP_PCT));
            if (window.MT.tips) window.MT.tips.show('revive', '输了也没关系：可以<b>看广告复活</b>，保留全部构筑重打本场；或者直接结算拿碎片。');
            extraBox.innerHTML = `<button class="v14-ad-btn" id="btn-po-revive">▶ 看广告复活（回 ${reviveHp} 血重打本场）</button>`;
            $('btn-po-revive').onclick = () => {
              this.playRewardedAd(`${reviveHp} 血重打第 ${b.wave} 章${stageLabel}（保留全部构筑）`, () => {
                if (L) L.onAdReward(this.run, 'ad_revive', { phase: 'payout', wave: b.wave, round: b.round, detail: { reviveHp, bossHpLeft: b.bossHp } });
                if (L) L.onWaveEnd(this.run, b, 'revived', null);
                this.run.adReviveLeft -= 1;
                this.run.squadHp = reviveHp;
                this._closePayoutModal();
                this.startWaveBattle(this.run.wave, b.stage || this.run.stage);
              }, () => this.battle === b && this.run?.adReviveLeft > 0 && !!$('btn-po-revive') && !modal.classList.contains('hidden'));
            };
            nextBtn.className = 'v16-po-cta lose';
            nextBtn.textContent = '直接结算';
            nextBtn.onclick = () => renderLossContent(true, true);
          }
        };

        this._startPayoutFx('lose');
        if (this.run.wave >= 3 && this.run.adReviveLeft > 0) {
          this.meta.saveActiveRunDefeatPending(this.run, b);
          renderLossContent(false);
        } else {
          renderLossContent(true);
        }
      }

      modal.classList.remove('hidden');
      requestAnimationFrame(() => {
        if (!modal.classList.contains('hidden')) modal.classList.add('po-open');
      });
    }

    snapshotBattleHud() {
      const b = this.battle;
      if (!b) return null;
      return {
        wave: b.wave,
        round: b.round,
        maxRounds: b.maxRounds,
        gold: b.gold,
        waveExhaustCount: b.waveExhaustCount || 0,
        slots: b.slots.slice(), slot3Locked: b.slot3Locked, echoSlotIdx: b.echoSlotIdx, slotRunes: b.slotRunes,
        roundExileAtk: b.roundExileAtk, roundClimax: b.roundClimax, fightBloodLockUsed: b.fightBloodLockUsed,
        waveBadLuck: b.waveBadLuck || 0,
        squadHp: b.squadHp,
        squadMaxHp: b.squadMaxHp,
        squadShield: b.squadShield,
        bossCfg: b.bossCfg,
        bossHp: b.bossHp,
        bossMaxHp: b.bossMaxHp,
        bossShield: b.bossShield,
        bossPoison: b.bossPoison || 0,
        slotLevels: b.slotLevels, slotMods: b.slotMods,
        bossVuln: Boolean(b.bossVuln),
        bossStunned: Boolean(b.bossStunned),
        intent: b.intent
      };
    }

    makePlayEventHooks(snap, opts = {}) {
      const pulseBar = (el) => {
        if (!el) return;
        el.classList.remove('hp-bar-hit');
        void el.offsetWidth;
        el.classList.add('hp-bar-hit');
      };
      let lethalCutInPlayed = false;
      return {
        onBladeCharge: ev => {
          const every = this.battle?.heroPassive?.evoFx?.bladeEvery || 3;
          this.playBladeChargeForStrike(ev, this.battleStage, every, (p, c, sl) => this._setBladeGauge(p, c, sl));
        },
        onBeforeBossDamage: async (ev, dmg, ignoreShield = false) => {
          if (!snap || lethalCutInPlayed || snap.bossHp <= 0) return;
          const effHp = ignoreShield ? snap.bossHp : (snap.bossHp + (snap.bossShield || 0));
          if ((Number(dmg) || 0) < effHp) return;
          lethalCutInPlayed = true;
          const b = this.battle;
          const tok = this._battleToken || 0;
          const subText = opts.lethalSub || `致死一击 ${Math.round(dmg).toLocaleString()}`;
          if (b && !b.lethalCutInPlayedThisWave) {
            b.lethalCutInPlayedThisWave = true;
            await this.playDnfAwakeningCutIn('终结斩杀！', subText, { style: 'rise', color: '#ffd966', duration: 1080 });
            if (this._battleToken !== tok) return;
          } else {
            this.triggerHeroCutIn('终结斩杀！', subText, { color: '#ffd966' });
          }
        },
        onBossDamage: (dmg, ignoreShield = false) => {
          if (!snap) { this.syncBattleHudOnly(); return; }
          let rem = Math.max(0, Number(dmg) || 0);
          if (!ignoreShield && snap.bossShield > 0) {
            const blk = Math.min(snap.bossShield, rem);
            snap.bossShield -= blk;
            rem -= blk;
          }
          snap.bossHp = Math.max(0, snap.bossHp - rem);
          this.syncBattleHudOnly(snap);
          pulseBar($('bt-boss-hp-bar'));
        },
        onSquadDamage: (ev) => {
          if (!snap) { this.syncBattleHudOnly(); return; }
          if (ev && ev.isThorns) {
            let rem = Math.max(0, Number(ev.rawDmg) || 0);
            const blk = Math.min(snap.squadShield, rem);
            snap.squadShield -= blk;
            rem -= blk;
            snap.squadHp = Math.max(1, snap.squadHp - rem);
          } else if (ev) {
            snap.squadShield = ev.shieldAfter ?? Math.max(0, snap.squadShield - (Number(ev.blocked) || 0));
            snap.squadHp = ev.hpAfter ?? (ev.higanLock ? 1 : Math.max(0, snap.squadHp - (Number(ev.hpLost) || 0)) + (ev.healed || 0));
            if (ev.higanLock) snap.fightBloodLockUsed = true;
          }
          this.syncBattleHudOnly(snap);
          pulseBar(document.querySelector('#battle-top-bar .bt-sq-bar-wrap'));
        },
        onBossStatus: (st) => {
          if (!snap || !st) { this.syncBattleHudOnly(); return; }
          if (st.poison != null) snap.bossPoison = st.poison;
          if (st.addPoison) snap.bossPoison = (snap.bossPoison || 0) + st.addPoison;
          if (st.vuln) snap.bossVuln = true;
          if (st.stunned) snap.bossStunned = true;
          if (st.addShield) snap.bossShield = (snap.bossShield || 0) + st.addShield;
          this.syncBattleHudOnly(snap);
        },
        onBloodCost: cost => {
          if (snap) snap.squadHp = Math.max(1, snap.squadHp - cost);
          this.syncBattleHudOnly(snap);
        },
        onRetain: ev => {
          if (snap) snap.squadShield = ev.shield;
          this.syncBattleHudOnly(snap);
        },
        onShieldGain: (delta) => {
          if (!snap) { this.syncBattleHudOnly(); return; }
          snap.squadShield = Math.max(0, (snap.squadShield || 0) + (Number(delta) || 0));
          this.syncBattleHudOnly(snap);
        },
        onGoldGain: (delta) => {
          if (!snap) { this.syncBattleHudOnly(); return; }
          snap.gold = Math.max(0, (snap.gold || 0) + (Number(delta) || 0));
          this.syncBattleHudOnly(snap);
        },
        onSyncHud: () => this.syncBattleHudOnly(snap),
        onHeroGaugeFlash: () => {
          this._syncHeroGauge(snap || this.battle, true);
        },
        // 露西娅·剑舞连段触发频率高：不弹小立绘切入，仅刷新剑势槽（终结斩杀立绘在 onBeforeBossDamage 中保留）
        onHeroSlash: async (ev) => {
          this._setBladeGauge(0, ev.bladeCountAfter || 0, true);
        },
        // 施法全程留在桥面，不再插入一张遮挡主将的立绘。
        onHeroSkill: ev => {
          this.pulseHeroMedallion();
          if (snap && ev.kind === 'goldRain') {
            snap.gold -= ev.gold;
            this.syncBattleHudOnly(snap);
          }
        },
        onRelicPulse: (uid, lbl, meta) => this.pulseRelicChip(uid, lbl, meta),
        onHeatChange: (lv) => this.setBattleHeatLevel(lv),
        onToast: (t) => this.toast(t)
      };
    }

    // 露西娅·剑势充能（局内与预览工坊共用同一段演出）：受击处飞樱 → 落进剑势槽后刷新槽位
    playBladeChargeForStrike(ev, stage, every, setGauge) {
      const cnt = ev.bladeCountAfter || 0;
      const pwr = ev.bladeAfter;
      if (cnt > 0 && stage && stage.spawnBladeCharge) {
        stage.spawnBladeCharge(cnt >= every - 1, () => setGauge(pwr, cnt, cnt >= every));
      } else {
        setGauge(pwr, cnt, false);
      }
    }

    // 只提示会影响当前出手的条件。护盾、毒层、金币、厄运等沿用各自的显示位置。
    _heroNote(id, fx, b) {
      const slots = b.slots || [];
      switch (id) {
        case 'hero_03': {
          const extra = Math.round((b.roundExileAtk || 0) * (fx.climaxPct || 0));
          if (!extra) return '';
          return b.roundClimax ? `本回合每击 +${extra} 攻` : `触发洗牌后每击 +${extra} 攻`;
        }
        case 'hero_05': {
          const empty = 3 - slots.filter(Boolean).length;
          if (!empty) return '试试留空让琳恩补位';
          if (empty === 3) return '';
          return `琳恩补位 ${fx.lynnSoloTriple && empty === 2 ? 3 : empty} 次`;
        }
        case 'hero_06': {
          if (b.slot3Locked || ['lock3','mirror','mark'].includes(b.intent?.kind)) return '';
          const idx = fx.echoPick && b.echoSlotIdx === 0 ? 0 : 1;
          if (!slots[2] && !slots[idx]) return '';
          if (!slots[2]) return '派上 3 号位可触发回声';
          if (!slots[idx]) return `派上 ${idx+1} 号位接回声`;
          const other = fx.echoTrio && slots[1-idx] ? `、${2-idx}` : '';
          return `3 号${fx.echoAll ? '每次' : '首次'}出手后，${idx+1}${other} 号再动`;
        }
        case 'hero_08':
          if (fx.fullEngravePct && [0,1,2].every(i => b.slotRunes?.[i]?.w || b.slotRunes?.[i]?.s)) {
            return `阵纹 · 全队 +${Math.round(fx.fullEngravePct*100)}%`;
          }
          break;
        case 'hero_10':
          if (fx.abyssPct && !fx.atonement && fx.teamDmgPctAdd) return `全队伤害 +${Math.round(fx.teamDmgPctAdd*100)}%`;
          break;
        case 'hero_11': {
          const notes = [];
          if (fx.bloodLock && !b.fightBloodLockUsed) notes.push('可挡一次致命伤');
          if (fx.oneHpMult > 1 && b.squadHp === 1) notes.push(`全队伤害 ×${fx.oneHpMult}`);
          if (fx.bloodLowExtraAct && b.squadHp > 0 && b.squadHp <= b.squadMaxHp * fx.bloodLowExtraAct) notes.push('残血再动');
          return notes.join(' · ');
        }
      }
      return '';
    }

    // 露西娅独占剑势。工坊传入自己的 HUD，避免改到正在进行的战斗。
    _syncHeroGauge(st, flashed = false, tgt = null) {
      const holder = tgt || this;
      const el = tgt ? tgt.el : $('bt-blade-gauge');
      const note = tgt ? tgt.note : $('bt-hero-note');
      const b = tgt ? st : this.battle;
      const hp = st?.heroPassive || b?.heroPassive;
      const fx = hp?.evoFx || {};
      const blade = hp?.id === 'hero_01' && fx.bladeDance;
      if (note) note.textContent = hp && !blade ? this._heroNote(hp.id, fx, st || b) : '';
      if (!el) return false;
      el.classList.toggle('hidden', !blade);
      if (!blade) {
        holder._bladeGaugeUi?.stop();
        el.classList.remove('ready','slash');
        return false;
      }
      const s = st || b;
      const every = fx.bladeEvery || 3;
      const count = s.bladeCount || 0;
      const ready = count >= every - 1 && count > 0 ? 1 : 0;
      const opts = { fill: Math.min(1, count / every), count, every, ready };
      if (!holder._bladeGaugeUi) {
        holder._bladeGaugeUi = window.MT.vfx?.mountUi?.(el.querySelector('.bbg-canvas'), 'ace/sakura-gauge', { ...opts, flash: 0 });
      }
      const ui = holder._bladeGaugeUi;
      if (ui) {
        Object.assign(ui.opts, opts);
        if (flashed) ui.opts.flash = 1;
        ui.start();
      }
      el.querySelector('.bbg-num').textContent = Math.round(s.bladePower || 0).toLocaleString();
      el.classList.toggle('ready', Boolean(ready));
      if (flashed) { el.classList.remove('slash'); void el.offsetWidth; el.classList.add('slash'); }
      return true;
    }

    _setBladeGauge(power, count, slashed = false) {
      const hp = this.battle && this.battle.heroPassive;
      if (hp && hp.id === 'hero_01') {
        return this._syncHeroGauge({ ...(this.battle || {}), bladePower: power, bladeCount: count, heroPassive: hp }, slashed);
      }
      return this._syncHeroGauge(this.battle, slashed);
    }

    syncBattleHudOnly(overrideState = null) {
      const b = overrideState || this.battle;
      if (!b) return;
      if ((b.heroPassive || this.battle?.heroPassive)?.id !== 'hero_01') this._syncHeroGauge(b, false);
      else if (!overrideState) this._setBladeGauge(b.bladePower || 0, b.bladeCount || 0); // 播放中用快照同步时，剑势槽由出手事件逐段刷新
      const heroLabel = (this.run && this.run.hero && this.run.hero.name)
        ? this._shortHeroLabel(this.run.hero.name)
        : '小队';
      // 献祭流：显示本场退场人数（魂火），收益卡都按它算
      const soulN = b.waveExhaustCount || 0;
      const showSoul = soulN > 0 || (this.run && (this.run.activeThemes || []).includes('summon'));
      const soulTag = showSoul ? `<span class="v15-hud-tag soul" style="color:#e288ff;border-color:#e288ff88" title="本场已献祭（退场）的队员数，下一场全部回到牌组">献祭 ${soulN}</span>` : '';
      // 奇运流：厄运（抛输 +1，满阈值下一次必中）
      const luckN = b.waveBadLuck || 0;
      const showLuck = luckN > 0 || (this.run && (this.run.activeThemes || []).includes('dice'));
      const luckMax = (E.badLuckThresholdOf && this.battle) ? E.badLuckThresholdOf(this.battle) : 3;
      const luckFull = luckN >= luckMax;
      const luckTag = showLuck ? `<span class="v15-hud-tag luck" style="color:${luckFull ? '#fff3a0' : '#ffe066'};border-color:#ffe06688${luckFull ? ';box-shadow:0 0 6px #ffe066' : ''}" title="每次抛币/掷骰输了 +1；满 ${luckMax} 层时下一次判定必定正面">厄运 ${Math.min(luckN, luckMax)}/${luckMax}${luckFull ? ' · 必中' : ''}</span>` : '';
      // 残血破绽：血量 ≤25% 时护盾只能挡一半
      const breach = b.squadHp > 0 && b.squadHp <= (b.squadMaxHp || 100) * (((D.TRAIT_NUM || {}).breachHpPct) || 0.25);
      $('bt-title').innerHTML = `<span class="v15-hud-tag squad-hero-lbl">${esc(heroLabel)}</span><span class="v15-hud-tag gold">${pxIcon('gold')}${b.gold}G</span>${soulTag}${luckTag}`;
      const waveEl = $('bt-wave-text');
      const roundEl = $('bt-round-text');
      const pipsEl = $('bt-wave-pips');
      const maxWaves = (this.run && this.run.maxWaves) || 8;
      if (waveEl) waveEl.textContent = `第 ${b.wave} / ${maxWaves} 章 · ${b.isOutpost ? '前哨' : '首领'}`;
      if (roundEl) {
        { // 核心循环 v2：接近安全上限时提示剩余回合，平时显示 Boss 节奏（○ 招式（含反击） / ● 攻击，方框 = 本回合）、已出伤次数和速胜线
          const need = (b.bossCfg && b.bossCfg.speedHits) || 2;
          const landed = b.hitsLanded || 0;
          const hitSet = new Set(D.HIT_ACTIONS || ['heavy']);
          const kinds = Array.isArray(b.cycleKinds) ? b.cycleKinds : [];
          const pips = kinds.map((k, i) => `<i class="bwb-cyc ${hitSet.has(k) ? 'hit' : 'quiet'} ${i === b.cyclePos ? 'now' : ''}" title="${esc(((D.BOSS_ACTIONS || {})[k] || {}).name || k)}">${hitSet.has(k) ? '●' : '○'}</i>`).join('');
          const isHitNow = Boolean(b.intent && b.intent.cat === 'hit');
          const nextHit = !isHitNow && hitSet.has(b.nextIntentKind);
          const danger = b.intent?.kind === 'weak' ? '回合末反击' : b.intent?.kind === 'thorns' ? '每段反伤'
            : b.intent?.kind === 'mark' ? `点名 ${b.intent.markIdx + 1} 号位` : isHitNow ? b.intent.skillName : '';
          const warn = danger ? `<b class="bwb-warn">⚠ ${esc(danger)}</b> · `
            : nextHit ? `<b class="bwb-next">下回合${esc(D.BOSS_ACTIONS[b.nextIntentKind].name)}</b> · ` : '';
          const left = D.HARD_ROUND_CAP - b.round + 1;
          const rhythm = left <= 3 ? `<b class="bwb-warn">${left === 1 ? '最后一回合' : '还剩 ' + left + ' 回合'}</b>`
            : `第 ${b.round} 回合 <span class="bwb-cycle">${pips}</span>`;
          roundEl.innerHTML = warn + rhythm;
          roundEl.title = `Boss 节奏：○ 招式（含反击） / ● 攻击，方框是本回合。已出伤 ${landed} 次${landed < need ? `；在第 ${need} 次出伤前击杀＝速胜金` : ''}`;
          roundEl.classList.toggle('final-round', isHitNow);
        }
      }
      if (pipsEl) {
        if (window.MT.SHOGUN_UI) {
          const nodeSvg = (w, isCur, isDone, isLast) => {
            if (isLast) {
              const col = isCur ? '#ff6478' : isDone ? '#a88a52' : '#9c3644';
              return `<svg class="shg-wave-ico" viewBox="0 0 12 12" shape-rendering="crispEdges"><rect x="2" y="1" width="2" height="2" fill="${col}"/><rect x="8" y="1" width="2" height="2" fill="${col}"/><rect x="2" y="3" width="8" height="6" fill="${col}"/><rect x="3" y="9" width="6" height="2" fill="${col}"/><rect x="3" y="5" width="2" height="2" fill="#08070a"/><rect x="7" y="5" width="2" height="2" fill="#08070a"/></svg>`;
            }
            const col = isCur ? '#f4f2ec' : isDone ? '#8c7a5b' : '#4a4754';
            return `<svg class="shg-wave-ico" viewBox="0 0 10 10" shape-rendering="crispEdges"><rect x="2" y="1" width="6" height="5" fill="${col}"/><rect x="1" y="2" width="8" height="3" fill="${col}"/><rect x="3" y="6" width="4" height="3" fill="${col}"/><rect x="2" y="3" width="2" height="2" fill="#08070a"/><rect x="6" y="3" width="2" height="2" fill="#08070a"/></svg>`;
          };
          pipsEl.innerHTML = Array.from({ length: maxWaves }, (_, i) => {
            const w = i + 1;
            const isDone = w < b.wave;
            const isCur = w === b.wave;
            const isLast = w === maxWaves;
            const cls = isDone ? 'done' : (isCur ? 'cur' : '');
            const dots = w < maxWaves ? `<i class="shg-wave-dots" aria-hidden="true">··</i>` : '';
            return `<span class="shg-wave-node ${cls} ${isLast ? 'is-boss' : ''}">${nodeSvg(w, isCur, isDone, isLast)}</span>${dots}`;
          }).join('');
        } else {
          pipsEl.innerHTML = Array.from({ length: maxWaves }, (_, i) => {
            const w = i + 1;
            const cls = w < b.wave ? 'done' : (w === b.wave ? 'cur' : '');
            return `<span class="bwb-pip ${cls}"></span>`;
          }).join('');
        }
      }
      const hpTextEl = $('bt-squad-hp-text');
      hpTextEl.textContent = `${b.squadHp}/${b.squadMaxHp}${b.squadShield > 0 ? ` (+${b.squadShield}盾)` : ''}`;
      // 样式表里血量颜色带 !important，这里也要用 important 才能覆盖
      if (breach) { hpTextEl.style.setProperty('color', '#ff5c72', 'important'); hpTextEl.style.setProperty('text-shadow', '0 0 4px #ff2244', 'important'); }
      else { hpTextEl.style.removeProperty('color'); hpTextEl.style.removeProperty('text-shadow'); }
      hpTextEl.title = breach ? '残血破绽：小队血量 ≤25%，Boss 攻击时护盾只能挡下一半' : '';
      const sqPct = Math.max(0, Math.min(100, (b.squadHp / b.squadMaxHp) * 100));
      $('bt-squad-hp-fill').style.width = `${sqPct}%`;
      const sqLag = $('bt-squad-hp-lag');
      if (sqLag) sqLag.style.width = `${sqPct}%`;
      $('bt-squad-shield-fill').style.width = `${Math.max(0, Math.min(100, (b.squadShield / b.squadMaxHp) * 100))}%`;

      const bossTraitTags = (b.bossCfg.traits || []).map((t) => {
        const tt = (D.ENEMY_TRAITS || {})[t];
        if (!tt) return '';
        const on = t === 'enrage' ? (b.bossEnraged ? ' is-on' : '') : '';
        return `<em class="bt-boss-trait${on}" style="--tc:${tt.color}" title="${esc(D.traitText(t, b.bossCfg))}">${esc(tt.name)}</em>`;
      }).join('');
      $('bt-boss-name').innerHTML = `${esc(b.bossCfg.name)}${bossTraitTags}`;
      $('bt-boss-hp-text').textContent = `${b.bossHp} / ${b.bossMaxHp}${b.bossShield > 0 ? ` (+${b.bossShield}盾)` : ''}`;
      const pct = Math.max(0, Math.min(100, (b.bossHp / b.bossMaxHp) * 100));
      const barEl = $('bt-boss-hp-bar');
      if (barEl) {
        let lagEl = barEl.querySelector('.boss-hp-lag');
        let fillEl = barEl.querySelector('.boss-hp-fill');
        if (!lagEl || !fillEl) {
          barEl.innerHTML = `<div class="boss-hp-track"><div class="boss-hp-lag" style="width:${pct}%"></div><div class="boss-hp-fill" style="width:${pct}%"></div></div>`;
          lagEl = barEl.querySelector('.boss-hp-lag');
          fillEl = barEl.querySelector('.boss-hp-fill');
        }
        fillEl.style.width = `${pct}%`;
        lagEl.style.width = `${pct}%`;
      }

      this.battleStage.syncBossState(b, b.intent);
    }

    _forecastResponse(b, f) {
      const k = b.intent?.kind;
      const carry = f.retainedShield > 0 && f.survivesHit && !f.willPoisonKill ? `留盾 ${f.retainedShield}` : '';
      const row = (text, warn = false) => `<span class="v14-fc-pill shield ${warn ? 'is-leak' : ''}">${[text, carry].filter(Boolean).join(' · ')}</span>`;
      if (f.willDirectKill) return '';
      if (k === 'thorns') return row(`反刺 · 护盾挡 ${f.thornBlocked} · ${f.thornLost ? '掉 ' + f.thornLost : '无伤'}`, f.thornLost > 0);
      if (f.enemySkip) return row('敌人跳过行动');
      if (b.intent?.cat === 'hit' || k === 'weak') {
        const breach = f.shieldTotal > 0 && f.beforeHitHp <= b.squadMaxHp * (D.TRAIT_NUM.breachHpPct || 0.25);
        const danger = !f.survivesHit ? ' · 致命' : f.incomingLost >= f.beforeHitHp ? ' · 锁血' : '';
        const outcome = f.incomingLost ? `掉 ${f.incomingLost}${danger}` : f.incomingDmg ? '全挡' : '无伤';
        const recovery = f.incomingHealed && f.survivesHit ? ` · 回 ${f.incomingHealed}` : '';
        const shield = breach ? `残血 · 挡下 ${f.incomingBlocked}` : `${f.shieldTotal} 盾`;
        return row(`${pxIcon('shield')} ${shield} / ${k === 'weak' ? '反击' : '来袭'} ${f.incomingDmg} · ${outcome}${recovery}`, f.incomingLost > 0);
      }
      if (f.chargeLeft != null) return row(f.chargeLeft > 0 ? `再打 ${f.chargeLeft} 可清空蓄力` : '已清空蓄力');
      if (k === 'channel' && b.intent.channelEnd) return row(f.channelHeal > 0 ? `首领先回 ${f.channelHeal} 血` : '已阻止回复', f.channelHeal > 0);
      if (k === 'siege') {
        const empty = f.emptySlots;
        return row(empty ? `空 ${empty} 格 · 下次来袭 +${Math.round(100 * D.RHYTHM.siegePct * empty)}%` : '满员 · 围堵无效', !!empty);
      }
      if (k === 'mirror') return row('扰阵 · 3 号位先出手');
      return carry ? row(`${f.shieldTotal} 盾`) : '';
    }

    layoutBattleHand(row, totalCards) {
      // 固定卡面比例。空间不足时仅调整牌间距，选中的牌独占一张牌宽。
      const shadowVisible = $('btn-shadow-box') && !$('btn-shadow-box').classList.contains('hidden');
      const safeDockL = window.MT.SHOGUN_UI ? (parseFloat(this.stage.style.getPropertyValue('--stage-safe-l')) || 0) : 0;
      const safeDockR = window.MT.SHOGUN_UI ? (parseFloat(this.stage.style.getPropertyValue('--stage-safe-r')) || 0) : 0;
      const handAvailW = window.MT.SHOGUN_UI
        ? Math.max(540, (shadowVisible ? 800 : 920) - safeDockL - safeDockR)
        : (shadowVisible ? 820 : 940);
      const cardWidth = 150;
      const intervals = Math.max(1, totalCards - 1);
      const gap = Math.min(4, (handAvailW - totalCards * cardWidth) / intervals);
      const focusGap = gap < 0 ? gap * intervals / Math.max(1, intervals - 1) : gap;
      row.style.setProperty('--hand-width', `${cardWidth}px`);
      row.style.setProperty('--hand-gap', `${gap}px`);
      row.style.setProperty('--hand-focus-gap', `${focusGap}px`);
      row.classList.toggle('fanned-hand', gap < 0);
      row.classList.toggle('dense-hand', cardWidth + gap < 140);
      row.classList.toggle('tight-hand', cardWidth + gap < 118);
    }

    syncBattleUI() {
      const b = this.battle;
      this.syncBattleHudOnly();
      this.battleStage.syncSlots(b.slots, { slot3Locked: b.slot3Locked });

      const draw = b.drawPile.length;
      const discard = b.discardPile.length;
      const exile = b.exhaustPile?.length || 0;
      $('pile-draw-count').textContent = draw;
      $('pile-discard-count').textContent = discard;
      $('pile-exile-count').hidden = !exile;
      $('pile-exile-count').textContent = exile ? `离场 ${exile}` : '';
      $('btn-draw-pile').setAttribute('aria-label', `查看抽牌堆，${draw} 张`);
      $('btn-discard-pile').setAttribute('aria-label', `查看弃牌堆，${discard} 张` + (exile ? `，离场区 ${exile} 张` : ''));

      const rBar = $('bt-relic-chain');
      rBar.className = 'steel-panel v14-relic-bar';
      const emptyCount = Math.max(0, this.run.maxRelicSlots - this.run.relics.length);
      const ownedHtml = this.run.relics.map((r) => {
        const iconUrl = this.getIconUrlSafe(r.icon);
        const rTier = r.tier || 'S';
        // 战场窄栏优先展示实时计数。固定效果显示名称，点开可查看完整机制。
        const live = window.MT.V14_FX?.statusText(r, this.battle);
        const label = live ? live.replace(/^(当前|本场)/, '').replace(/\s+/g, '') : r.shortName || this._plainName(r.name);
        return `
          <div class="v14-relic-chip v15-relic-tier-${rTier}" data-ruid="${r.uid}" title="${esc(r.desc)}">
            ${iconUrl ? `<img class="v14-relic-mini-icon" src="${iconUrl}" alt="" />` : ''}
            <div class="v14-relic-chip-text">
              <div class="v14-relic-chip-title">${esc(r.name)}</div>
              <div class="v14-relic-chip-sub">${esc(label)}</div>
            </div>
          </div>
        `;
      }).join('');
      const emptyHtml = Array.from({ length: emptyCount }, () => `<div class="v15-relic-empty-slot"></div>`).join('');
      rBar.innerHTML = ownedHtml + emptyHtml;
      rBar.querySelectorAll('.v14-relic-chip').forEach((chip) => {
        this.bindInteractive3DTilt(chip, 14, 12, !chip.classList.contains('v15-idle-tilt'));
        chip.onclick = (ev) => {
          ev.stopPropagation();
          const r = this.run.relics.find((x) => x.uid === chip.dataset.ruid);
          const tip = $('v14-card-tip');
          if (r && tip) {
            if (this.inspectedRelicUid === r.uid && tip.dataset.info === 'relic' && !tip.classList.contains('hidden')) {
              this.inspectedRelicUid = null;
              tip.classList.add('hidden');
              return;
            }
            this._clearBattleDetails();
            this.inspectedRelicUid = r.uid;
            if (window.MT.SHOGUN_UI) {
              const th = D.THEMES[r.theme || 'core'] || D.THEMES.core;
              tip.innerHTML = `
                ${this._frostVignette(r, 'inspect')}
                <div class="shg-bubble-head">
                  <div class="shg-bubble-title-row">
                    <i class="shg-bubble-rule" aria-hidden="true"></i>
                    <span class="shg-bubble-title">${esc(this._plainName(r.name))}</span>
                    <i class="shg-bubble-rule is-r" aria-hidden="true"></i>
                  </div>
                  <div class="shg-bubble-sub"><span style="color:${th.color}">${esc(th.short)}秘宝</span> · ${esc(r.tier || 'A')}阶</div>
                </div>
                <div class="shg-bubble-desc">${richText(r.desc)}${renderKeywordNotes(r.desc)}</div>
                ${this._shogunBubbleTailSvg()}
              `;
              tip.classList.remove('hidden');
              tip.dataset.info = 'relic';
              window.MT.FrostArt?.mount(tip);
              this._placeShogunBubble(tip, chip, 'below');
            } else {
              tip.innerHTML = `<b style="color:#ffe266">${esc(this._plainName(r.name))}</b><br/>${richText(r.desc)}${renderKeywordNotes(r.desc)}`;
              tip.classList.remove('hidden');
            }
            this.audio.playPickup();
          }
        };
      });

      const slotCenters = D.SLOT_X;
      const slotsEl = $('v14-slots-bar');
      // Zero overhead buttons — drag bridge units directly to swap slots or pull down to hand to recall!
      slotsEl.innerHTML = b.slots.map((h, idx) => {
        if (!h || (idx === 2 && b.slot3Locked)) return '';
        return `<div class="v15-bridge-hitbox" style="left:${slotCenters[idx]}px" data-hit-slot="${idx}"></div>`;
      }).join('') + (b.slotRunes ? b.slotRunes.map((r, idx) => {
        // 塞拉·刻位：出战位上刻着的铭文
        const ids = [r && r.w, r && r.s].filter(Boolean);
        if (!ids.length) return '';
        const chips = ids.map((id) => { const ins = D.getInscription(id); return ins ? `<span style="--rune-c:${ins.color || '#c97dff'}">${esc(ins.short)}</span>` : ''; }).join('');
        return `<div class="bt-slot-rune" style="left:${slotCenters[idx]}px">${chips}</div>`;
      }).join('') : '');

      slotsEl.querySelectorAll('[data-hit-slot]').forEach((box) => {
        const fromIdx = Number(box.dataset.hitSlot);
        box.onpointerdown = (ev) => {
          if (this.busy || (ev.button !== undefined && ev.button !== 0)) return;
          const startX = ev.clientX;
          const startY = ev.clientY;
          let dragging = false;

          const getStageCoord = (cx, cy) => {
            const cRect = $('battle-canvas').getBoundingClientRect();
            if (!cRect.width || !cRect.height) return { sx: slotCenters[fromIdx], sy: 416 };
            return {
              sx: ((cx - cRect.left) / cRect.width) * 1280,
              sy: ((cy - cRect.top) / cRect.height) * 720
            };
          };

          const cleanup = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onCancel);
            if (this.battleStage.setUnitDragPos) this.battleStage.setUnitDragPos(fromIdx, null, null, -1);
          };

          const onMove = (mev) => {
            if (!dragging && Math.hypot(mev.clientX - startX, mev.clientY - startY) > 8) {
              dragging = true;
              const tip = $('v14-card-tip');
              if (tip) tip.classList.add('hidden');
              // Ensure this unit's relation arrows & spotlight appear & follow it live during drag!
              if (this.inspectedSlotIdx !== fromIdx) {
                this.inspectedSlotIdx = fromIdx;
                this.inspectedCardUid = null;
                this.applyInspectSpotlight(fromIdx);
              }
            }
            if (dragging && this.battleStage.setUnitDragPos) {
              const { sx, sy } = getStageCoord(mev.clientX, mev.clientY);
              const isRecallZone = sy > 465;
              let targetSlot = -1;
              if (!isRecallZone) {
                const maxS = b.slot3Locked ? 2 : 3;
                let bestD = 9999;
                for (let i = 0; i < maxS; i++) {
                  const d = Math.abs(sx - slotCenters[i]);
                  if (sy >= 180 && d < bestD && d < 110) { bestD = d; targetSlot = i; }
                }
              }
              this.battleStage.setUnitDragPos(fromIdx, sx, Math.max(180, Math.min(680, sy + 32)), targetSlot, isRecallZone);
            }
          };

          const onUp = (uev) => {
            const { sx, sy } = getStageCoord(uev.clientX, uev.clientY);
            const wasDragging = dragging;
            cleanup();
            if (!wasDragging) {
              // Tap on bridge unit -> inspect unit (yellow outline + aura + synergy arrows + info card; drag down to recall!)
              if (b.slots[fromIdx]) {
                this.inspectedBoss = false;
                this.inspectedRelicUid = null;
                // 已选中的队员再点一下：有选择的卡切换选择（小恶魔换祭品、殉爆死士选不退场）
                if (this.inspectedSlotIdx === fromIdx && this._cycleSlotChoice(b.slots[fromIdx])) { this.syncBattleUI(); return; }
                if (this.inspectedSlotIdx !== fromIdx) this._hintSlotChoice(b.slots[fromIdx]);
                this.inspectedSlotIdx = (this.inspectedSlotIdx === fromIdx) ? -1 : fromIdx;
                this.inspectedCardUid = null;
                this.audio.playPickup();
                this.syncBattleUI();
              }
              return;
            }
            if (sy > 465) {
              if (this.tutorial && this.tutorial.locksBridgeUnits()) return;
              // Pulled down into mirror lake / hand area -> recall naturally back to hand!
              if (this.inspectedSlotIdx === fromIdx) this.inspectedSlotIdx = -1;
              b.slots[fromIdx] = null;
              this.audio.playDrop();
              this.syncBattleUI();
            } else {
              // Dropped near another bridge slot -> swap/move!
              const maxS = b.slot3Locked ? 2 : 3;
              let targetSlot = fromIdx;
              let bestD = 9999;
              for (let i = 0; i < maxS; i++) {
                const d = Math.abs(sx - slotCenters[i]);
                if (sy >= 180 && d < bestD && d < 110) { bestD = d; targetSlot = i; }
              }
              if (targetSlot !== fromIdx) {
                if (this.inspectedSlotIdx === fromIdx) this.inspectedSlotIdx = targetSlot;
                this.swapSlots(fromIdx, targetSlot);
              } else this.syncBattleUI();
            }
          };

          const onCancel = () => cleanup();

          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('pointercancel', onCancel);
        };
      });

      const remainingHand = this.getRemainingHand();
      const fc = E.forecast(b, b.slots, remainingHand);
      // 奇运分别计算全反面、全正面。正反混合时伤害可能不同。
      const fcWin = fc.hasGamble ? E.forecast(b, b.slots, remainingHand, { luck: 'win' }) : null;
      this.renderHeroBurstButton(b, fc);
      if (this.battleStage.syncSynergyLinks) this.battleStage.syncSynergyLinks(fc.links);
      const fcCore = $('fc-core-content');
      const hasAnyActive = b.slots.some(Boolean);
      // 头顶的数字随玩家选牌变化，原始意图留给结算与详情。
      if (hasAnyActive && b.intent?.cat === 'hit') {
        this.battleStage.bossIntent = { ...b.intent, dmg: fc.incomingDmg ?? b.intent.dmg, projected: true };
      }
      const prevDmg = this._lastForecastDmg || 0;
      const prevHits = this._lastForecastHits || 0;
      if (this._fcRollRaf) { cancelAnimationFrame(this._fcRollRaf); this._fcRollRaf = 0; }
      if (hasAnyActive) {
        const hasLuckRange = Boolean(fcWin && fcWin.directDmg !== fc.directDmg);
        const luckPoison = fc.catalyzed && fcWin && fcWin.catalyzeGain !== fc.catalyzeGain;
        // 各项数值来自同一套推演。奇运有多次判定时，也可能正反面混合。
        const isLethalFc = Boolean(fc.willDirectKill || fc.willPoisonKill || fc.willBreak);
        const response = this._forecastResponse(b, fc);
        const dmgDelta = fc.directDmg - prevDmg;
        const hitsDelta = fc.hits - prevHits;
        const bumpCls = dmgDelta > 0 ? 'fc-bump-up' : (dmgDelta < 0 ? 'fc-bump-down' : '');
        const hitBumpCls = hitsDelta > 0 ? 'fc-hit-bump' : '';
        fcCore.innerHTML = `
          <div class="v14-fc-metrics ${isLethalFc ? 'is-lethal' : ''}">
            <div class="fc-outgoing">
              ${fcWin ? '<span class="fc-coin-case">全反面</span>' : ''}
              <span class="v14-fc-pill direct ${fc.willDirectKill || fc.willBreak ? 'is-lethal' : ''} ${bumpCls}">
                <span class="fc-blade-ico">${pxIcon('atk', 'lg')}</span>
                <span class="fc-dmg-num">${prevDmg > 0 && dmgDelta !== 0 ? prevDmg : fc.directDmg}</span>${fc.willDirectKill ? '<span class="fc-kill-tag">斩杀!</span>' : ''}
              </span>
              <span class="v14-fc-pill hits ${hitBumpCls}"><span class="fc-bolt-ico">${pxIcon('hit')}</span> ${fc.hits}段</span>
              ${fc.catalyzed ? `<span class="v14-fc-pill poison">${pxIcon('poison')} 催化 +${fc.catalyzeGain} 层 · 暂停毒伤</span>` : ''}
              ${fc.survivesHit && fc.poisonEndDmg > 0 ? `<span class="v14-fc-pill poison ${fc.willPoisonKill ? 'is-lethal' : ''}">${pxIcon('poison')} ${fc.poisonEndDmg}${fc.willPoisonKill ? '<span class="fc-kill-tag">毒杀!</span>' : ''}</span>` : ''}
              ${luckPoison ? `<span class="v14-fc-pill luck">全正面 +${fcWin.catalyzeGain} 层</span>` : ''}
              ${hasLuckRange ? `<span class="v14-fc-pill luck" title="主预估按全反面计算，正面数字仅计直接伤害">全正面 ${fcWin.directDmg}</span>` : ''}
            </div>
            ${response}
          </div>
        `;
        // Smooth elastic number roll when forecast damage changes
        const numEl = fcCore.querySelector('.fc-dmg-num');
        if (numEl && prevDmg > 0 && dmgDelta !== 0) {
          const fromVal = prevDmg;
          const toVal = fc.directDmg;
          const startTs = performance.now();
          const dur = 190;
          const stepRoll = (now) => {
            const p = Math.min(1, (now - startTs) / dur);
            const eased = 1 - Math.pow(1 - p, 3);
            numEl.textContent = String(Math.round(fromVal + (toVal - fromVal) * eased));
            if (p < 1) this._fcRollRaf = requestAnimationFrame(stepRoll);
            else this._fcRollRaf = 0;
          };
          this._fcRollRaf = requestAnimationFrame(stepRoll);
        }
        this._lastForecastDmg = fc.directDmg;
        this._lastForecastHits = fc.hits;
      } else {
        fcCore.innerHTML = '';
        this._lastForecastDmg = 0;
        this._lastForecastHits = 0;
      }

      const hasScav = b.hand.some((h) => this.uiOf(h).marksLeftmost && (this.inspectedCardUid === h.uid || this.discardPicks.has(h.uid)));
      const slottedUids = new Set(b.slots.filter(Boolean).map((h) => h.uid));
      const row = $('bt-cards-row');
      row.className = 'v14-hand-row';
      let firstUnslottedMarked = false;
      const totalCards = b.hand.length;
      const midIdx = (totalCards - 1) / 2;
      this.layoutBattleHand(row, totalCards);
      const discardLimit = 4;
      const isPickCapped = !b.discardSealed && b.discardsLeft > 0 && this.discardPicks.size >= discardLimit;
      row.innerHTML = b.hand.map((h, idx) => {
        const inSlot = slottedUids.has(h.uid);
        const isPick = this.discardPicks.has(h.uid);
        const isCappedOut = isPickCapped && !isPick && !inSlot;
        const theme = D.themeOf(h.theme);
        let leftmostBadge = '';
        if (hasScav && !inSlot && !isPick && !firstUnslottedMarked) {
          firstUnslottedMarked = true;
          leftmostBadge = `<span class="v14-leftmost-tag">最左(追打目标)</span>`;
        }
        const offset = idx - midIdx;
        // Zero diagonal rotation on pixel cards so CJK bitmap text & sprites stay 100% razor-sharp!
        const fanRot = '0';
        const fanY = totalCards > 6 ? Math.round(20 * (offset / midIdx) ** 2 - 11) : Math.round(Math.abs(offset) * 2.2);
        const hasHolo = h.tier === 'A' || h.tier === 'S' || h.tier === 'SSS';
        const isSelected = this.inspectedCardUid === h.uid && (!isPickCapped || isPick || inSlot);
        const isSwapHidden = Boolean(this._swapHiddenUids && this._swapHiddenUids.has(h.uid));
        const isShadowCard = Boolean(h.isShadow || h.isPhantom);
        return `
          <div class="v14-card v14-card-tier-${D.unitTierCls(h.tier)} ${inSlot ? 'in-slot' : ''} ${isPick ? 'discard-pick' : ''} ${isCappedOut ? 'pick-capped' : ''} ${isSelected ? 'selected-card' : ''} ${isSwapHidden ? 'swap-fx-hidden' : ''} ${b.disarmedUid === h.uid ? 'is-disarmed' : ''} ${h.isCurse ? 'is-curse' : ''} ${isShadowCard ? 'is-shadow-card' : ''}" data-uid="${h.uid}" style="--fan-rot:${fanRot}deg;--fan-y:${fanY}px;--card-glow:${theme.bg};--hand-layer:${10 + idx};z-index:var(--hand-layer)">
            ${isPick ? '<span class="hand-pick-mark" aria-hidden="true"></span>' : ''}
            ${this._unitCardInner(h, leftmostBadge, { artLook: 'hand' })}
            ${isShadowCard ? `<span class="v14-shadow-veil" aria-hidden="true"></span><span class="v14-shadow-tag">${h.isPhantom ? '残影' : '影'}</span>` : ''}
            ${b.disarmedUid === h.uid ? '<span class="v14-disarm-tag">缴械</span>' : ''}
            ${h.fortune && this._hasFortune(h) ? `<span class="v14-fortune-tag f${h.fortune}">运势 ${h.fortune}</span>` : ''}
            ${this._limitPipsHtml(h, b)}
          </div>
        `;
      }).join('');

      row.querySelectorAll('.v14-card-sprite').forEach((sp) => {
        if (this.sprites && this.sprites.createDomSprite) {
          sp.appendChild(this.sprites.createDomSprite(sp.dataset.unit, 'idle', 68));
        }
      });
      window.MT.FrostArt?.mount(row);
      const tiltCards = row.querySelectorAll('.v14-card-tier-B, .v14-card-tier-A, .v14-card-tier-S, .v14-card-tier-SSS');
      tiltCards.forEach((card) => {
        const isB = card.classList.contains('v14-card-tier-B');
        const maxY = isB ? 8 : 15;
        const maxX = isB ? 6 : 12;
        card.onpointermove = (ev) => {
          if (ev.pointerType === 'touch' || card.classList.contains('dragging-card') || card.classList.contains('in-slot')) return;
          const rect = card.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          card._hoveringTilt = true;
          const nx = Math.max(-1, Math.min(1, ((ev.clientX - rect.left) / rect.width) * 2 - 1));
          const ny = Math.max(-1, Math.min(1, ((ev.clientY - rect.top) / rect.height) * 2 - 1));
          const ry = nx * maxY;
          const rx = -ny * maxX;
          card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
          card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
          card.style.setProperty('--mx', `${(50 + nx * 42).toFixed(1)}%`);
          card.style.setProperty('--my', `${(50 + ny * 42).toFixed(1)}%`);
          card.style.setProperty('--sh-x', `${(-ry * 0.8).toFixed(1)}px`);
          card.style.setProperty('--sh-y', `${(9 + rx * 0.6).toFixed(1)}px`);
        };
        card.onpointerleave = () => {
          card._hoveringTilt = false;
          if (isB) {
            card.style.setProperty('--rx', '0deg');
            card.style.setProperty('--ry', '0deg');
            card.style.setProperty('--mx', '50%');
            card.style.setProperty('--my', '35%');
            card.style.setProperty('--sh-x', '0px');
            card.style.setProperty('--sh-y', '4px');
          }
        };
      });
      if (tiltCards.length || row.querySelector('.v15-card-fx-canvas')) {
        if (window.MT.livingUI) window.MT.livingUI.rescan();
      this.startCardFxLoop();
      }
      const tipEl = $('v14-card-tip');
      if (this.busy) this.inspectedBoss = false;
      if (this.battleStage) {
        this.battleStage.onBossClick = () => this.toggleInspectBoss();
        this.battleStage.onEmptyClick = () => {
          const hasRelicTip = Boolean(this.inspectedRelicUid || (tipEl && !tipEl.classList.contains('hidden')));
          if (this.inspectedSlotIdx >= 0 || this.inspectedCardUid || this.inspectedBoss || hasRelicTip) {
            this.inspectedSlotIdx = -1;
            this.inspectedCardUid = null;
            this.inspectedBoss = false;
            this.inspectedRelicUid = null;
            if (tipEl) tipEl.classList.add('hidden');
            this.syncBattleUI();
          }
        };
        this.battleStage.inspectedBoss = Boolean(this.inspectedBoss);
      }
      const inspectedUnit = (this.inspectedSlotIdx >= 0 && b.slots[this.inspectedSlotIdx]) ? b.slots[this.inspectedSlotIdx] : null;
      const inspectedHero = (!inspectedUnit && this.inspectedCardUid) ? b.hand.find((x) => x.uid === this.inspectedCardUid) : null;
      if (tipEl) {
        if (this.inspectedBoss && b && b.bossCfg) {
          tipEl.dataset.info = 'boss';
          tipEl.innerHTML = this._buildBossInspectHtml(b);
          tipEl.classList.remove('hidden');
          if (window.MT.SHOGUN_UI) {
            this._placeShogunBubble(tipEl, { x: 938, top: 210, bottom: 420 }, 'left', { lockDir: true, gap: 16 });
          }
        } else if (window.MT.SHOGUN_UI) {
          const target = inspectedUnit || inspectedHero;
          if (target) {
            const insList = D.getHeroInscriptions ? D.getHeroInscriptions(target) : [];
            const badges = insList.map((ins) => ins.short);
            const th = D.THEMES[target.theme || 'core'] || D.THEMES.core;
            const bStr = badges.length ? ` · <span style="color:#ffd59e">${esc(badges.join(' / '))}</span>` : '';
            const insNotesHtml = insList.length
              ? `<div class="shg-ins-notes">${insList.map((ins) => `
                  <div class="shg-ins-note-row" style="--ins-col:${ins.color}">
                    ${D.renderInscriptionSvg ? D.renderInscriptionSvg(ins, 'shg-ins-note-ico') : ''}
                    <b style="color:${ins.color}">${esc(ins.short)}</b>
                    <span>${richText(String(ins.desc || '').replace(/^刻入(兵纹|魂印)槽：/, ''))}</span>
                  </div>
                `).join('')}</div>`
              : '';
            const combinedText = [target.desc || '', ...insList.map((x) => x.desc || ''), target.isShadow ? '影子牌' : ''].join(' ');
            const tempTag = target.isShadow ? ' · <span style="color:#8ef4ff">影子牌</span>' : (target.isTemporary ? ' · 临时' : '');
            tipEl.innerHTML = `
              ${this._frostVignette(target, 'inspect')}
              <div class="shg-bubble-head">
                <div class="shg-bubble-title-row">
                  <i class="shg-bubble-rule" aria-hidden="true"></i>
                  <span class="shg-bubble-title">${esc(target.shortName || this._plainName(target.name))}</span>
                  <i class="shg-bubble-rule is-r" aria-hidden="true"></i>
                </div>
                <div class="shg-bubble-sub"><span style="color:${th.color}">${esc(th.short)}</span> · ${target.kind === 'starter' ? 'Lv' + esc(target.baseLv || 1) : esc(D.unitTierLabel(target.tier))} · 攻 ${target.atk} · 守 ${D.unitDefOf(target, b)}${tempTag}${bStr}</div>
              </div>
              <div class="shg-bubble-desc">${target.desc ? this._unitDescHtml(target) : '无特殊效果。'}${insNotesHtml}${renderKeywordNotes(combinedText)}</div>
              ${this._shogunBubbleTailSvg()}
            `;
            tipEl.classList.remove('hidden');
            tipEl.dataset.info = inspectedUnit ? 'unit' : 'hand';
            window.MT.FrostArt?.mount(tipEl);
            if (inspectedUnit) {
              const sub = tipEl.querySelector('.shg-bubble-sub');
              sub.insertAdjacentHTML('afterbegin', `<b>${this.inspectedSlotIdx+1} 号位 · 下拖撤回</b>`);
              this._placeShogunBubble(tipEl, { x: 915, top: 478 }, 'above', { lockDir:true });
            } else {
              const cardEl = row.querySelector(`.v14-card[data-uid="${target.uid}"]`);
              this._placeShogunBubble(tipEl, cardEl || { x: 640, top: 472, bottom: 700 }, 'above', { lockDir:true, gap:24 });
            }
          } else {
            tipEl.classList.add('hidden');
          }
        } else if (inspectedUnit || inspectedHero) {
          const u = inspectedUnit || inspectedHero;
          const insList = D.getHeroInscriptions ? D.getHeroInscriptions(u) : [];
          const bStr = insList.length ? ` <span style="color:#ffd59e">[${esc(insList.map((x) => x.short).join(' · '))}]</span>` : '';
          const insExtra = insList.map((ins) => `<div style="margin-top:3px;color:${ins.color}">◆ <b>${esc(ins.short)}</b>：${richText(String(ins.desc || '').replace(/^刻入(兵纹|魂印)槽：/, ''))}</div>`).join('');
          tipEl.innerHTML = `<b style="color:#ffe266">${esc(u.shortName || this._plainName(u.name))} · ${pxIcon('atk')}${u.atk}</b>${bStr}<br/>${this._unitDescHtml(u)}${insExtra}${renderKeywordNotes(u.desc)}`;
          tipEl.classList.remove('hidden');
        } else {
          tipEl.classList.add('hidden');
        }
      }

      // Compute & sync Spotlight Dimming + High-Overhead Synergy Arrows
      this.applyInspectSpotlight(inspectedUnit ? this.inspectedSlotIdx : -1);

      // Mobile-native Slay-the-Spire Pointer Interaction:
      // Tap = Inspect & Glow; Drag = Card centers at bottom & aims curved pixel arrow at bridge!
      row.querySelectorAll('.v14-card').forEach((card) => {
        const uid = card.dataset.uid;
        card.onpointerdown = (ev) => {
          if (this.busy || (ev.button !== undefined && ev.button !== 0)) return;
          if (this.inspectedSlotIdx >= 0 || this.inspectedBoss || this.inspectedRelicUid) {
            this.inspectedRelicUid = null;
            this.inspectedSlotIdx = -1;
            this.inspectedBoss = false;
            if (this.battleStage) this.battleStage.inspectedBoss = false;
            if (this.battleStage.setInspectedSlot) this.battleStage.setInspectedSlot(-1, []);
            if (tipEl) tipEl.classList.add('hidden');
          }
          const startX = ev.clientX;
          const startY = ev.clientY;
          const canDrag = !slottedUids.has(uid) && !card.classList.contains('tut-nodrag') && !(this.tutorial && this.tutorial.blocksDrag());
          let dragging = false;

          const getStagePos = (clientX, clientY) => {
            const cRect = $('battle-canvas').getBoundingClientRect();
            if (!cRect.width || !cRect.height) return { sx: 640, sy: 360, slotIdx: -1 };
            const sx = ((clientX - cRect.left) / cRect.width) * 1280;
            const sy = ((clientY - cRect.top) / cRect.height) * 720;
            let slotIdx = -1;
            if (sy < 485) {
              const centers = D.SLOT_X;
              let bestD = 9999;
              const maxS = b.slot3Locked ? 2 : 3;
              for (let i = 0; i < maxS; i++) {
                const d = Math.abs(sx - centers[i]);
                if (d < bestD && d < 110) { bestD = d; slotIdx = i; }
              }
              if (sy < 180) slotIdx = -1;
            }
            return { sx, sy, slotIdx };
          };

          const cleanup = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onCancel);
            row.classList.remove('is-dragging-hand');
            card.classList.remove('dragging-centered');
            card.style.removeProperty('--drag-cx');
            card.style.removeProperty('--drag-cy');
            card.style.removeProperty('--drag-rx');
            card.style.removeProperty('--drag-ry');
            if (this.battleStage.setDragArrow) this.battleStage.setDragArrow(null);
          };

          const onMove = (mev) => {
            const dx = mev.clientX - startX;
            const dy = mev.clientY - startY;
            if (!dragging && canDrag && Math.hypot(dx, dy) > 10) {
              dragging = true;
              // Exact untransformed card layout center via card.offsetParent (100% immune to fan/hover/offsetParent mismatch!)
              const cRect = $('battle-canvas').getBoundingClientRect();
              const op = card.offsetParent || row;
              const opRect = op.getBoundingClientRect();
              if (cRect.width > 0 && cRect.height > 0) {
                const scaleX = 1280 / cRect.width;
                const scaleY = 720 / cRect.height;
                const opStageLeft = (opRect.left - cRect.left) * scaleX;
                const opStageTop = (opRect.top - cRect.top) * scaleY;
                const baseStageX = opStageLeft + card.offsetLeft + card.offsetWidth / 2;
                const baseStageY = opStageTop + card.offsetTop + card.offsetHeight / 2;
                const shiftX = Math.round(640 - baseStageX);
                const shiftY = Math.round(560 - baseStageY);
                card.style.setProperty('--drag-cx', `${shiftX}px`);
                card.style.setProperty('--drag-cy', `${shiftY}px`);
              }
              row.classList.add('is-dragging-hand');
              card.classList.add('dragging-centered');
              if (tipEl) tipEl.classList.add('hidden');
            }
            if (dragging && this.battleStage.setDragArrow) {
              const { sx, sy, slotIdx } = getStagePos(mev.clientX, mev.clientY);
              // Arrow emerges cleanly from the exact top-center edge of the centered card (640, 452)
              this.battleStage.setDragArrow({ fromX: 640, fromY: 452, toX: sx, toY: sy, slotIdx, active: true });
              // Refined, upright 3D aim tilt (center-origin, max ±8°/±6°, zero crooked roll!)
              const nx = Math.max(-1, Math.min(1, (sx - 640) / 480));
              const ny = Math.max(-0.25, Math.min(1, (560 - sy) / 420));
              const dragRy = nx * 8.0;
              const dragRx = ny * 6.0;
              card.style.setProperty('--drag-rx', `${dragRx.toFixed(2)}deg`);
              card.style.setProperty('--drag-ry', `${dragRy.toFixed(2)}deg`);
              card.style.setProperty('--mx', `${(50 + nx * 42).toFixed(1)}%`);
              card.style.setProperty('--my', `${(50 - ny * 38).toFixed(1)}%`);
              card.style.setProperty('--sh-x', `${(-dragRy * 0.9).toFixed(1)}px`);
              card.style.setProperty('--sh-y', `${(8 + dragRx * 0.6).toFixed(1)}px`);
            }
          };

          const onUp = (uev) => {
            const { sx, sy, slotIdx } = getStagePos(uev.clientX, uev.clientY);
            const wasDragging = dragging;
            cleanup();
            if (wasDragging) {
              if (slotIdx >= 0) this.deployCardToSlot(uid, slotIdx);
              else {
                if (sy < 485) this.toast(b.slot3Locked && Math.abs(sx - D.SLOT_X[2]) < 120 ? '3 号位已封锁，请换一个站位' : '请拖到桥上的 1、2、3 号位');
                this.syncBattleUI();
              }
            } else {
              this.toggleCardInHand(uid);
            }
          };

          const onCancel = () => cleanup();

          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('pointercancel', onCancel);
        };
      });

      const discBtn = $('btn-bt-discard');
      const pickCount = this.discardPicks.size;
      const hasPicks = pickCount > 0;
      const isFullPick = pickCount >= discardLimit;
      const canActDisc = hasPicks && b.discardsLeft > 0;
      discBtn.classList.remove('active-mode');
      discBtn.classList.toggle('no-discards', b.discardsLeft <= 0);
      discBtn.classList.toggle('ready-discard', canActDisc);
      let discTitle = '换牌';
      let discSub = '';
      let discSubCls = 'v15-disc-quota';
      let discBadge = `${b.discardsLeft}次`;
      if (b.discardSealed) {
        discBtn.classList.add('no-discards');
        discBtn.classList.remove('ready-discard');
        discTitle = '禁换';
        discSub = '本回合不能换牌';
        discSubCls = 'v15-disc-quota empty';
        discBadge = '—';
      } else if (b.discardsLeft <= 0) {
        discTitle = '换牌';
        discSub = '次数已尽';
        discSubCls = 'v15-disc-quota empty';
        discBadge = '0次';
      } else if (hasPicks) {
        discTitle = '确认换牌';
        discSub = isFullPick ? `已满 ${pickCount}/${discardLimit} 张` : `已选 ${pickCount}/${discardLimit} 张`;
        discSubCls = isFullPick ? 'v15-disc-quota full' : 'v15-disc-quota active';
      } else {
        discTitle = '换牌';
        const spare = this._sparePicks(b);
        if (spare.length) {
          discTitle = '预选换牌';
          const benefit = !fc.willDirectKill && !fc.willPoisonKill
            ? this._discardHint(b, new Set(spare.map(h => h.uid)), true) : '';
          discSub = benefit ? `换${spare.length}张 · ${benefit}` : `留住上阵 · 选${spare.length}张`;
          if (benefit) discSubCls += ' active';
        } else if (remainingHand.some(h => h.isCurse && !h.unpurifiable)) {
          discSub = '弃诅咒可净化';
        } else {
          discSub = this.run.isTutorial ? `可选 0/${discardLimit} 张` : '点牌选1~4张';
        }
      }

      // Live Hand-Top Discard Quota Bar (shows exact picks / limit with diamond pips!)
      const counterEl = $('bt-discard-counter');
      if (counterEl) {
        if (canActDisc) {
          const pipsHtml = Array.from({ length: discardLimit }, (_, i) =>
            `<span class="bdc-pip ${i < pickCount ? 'filled' : ''}" aria-hidden="true"></span>`
          ).join('');
          const modeLabel = '换牌预估';
          const hintText = this.run.isTutorial ? '再点已选牌取消' : this._discardHint(b);
          counterEl.classList.remove('hidden');
          counterEl.classList.toggle('is-full', isFullPick);
          counterEl.classList.toggle('below-forecast', b.slots.some(Boolean));
          counterEl.innerHTML = `
            <span class="bdc-mode">${modeLabel}</span>
            <span class="bdc-pips">${pipsHtml}</span>
            <strong class="bdc-count">${pickCount} / ${discardLimit} 张</strong>
            <span class="bdc-sep" aria-hidden="true">·</span>
            <span class="bdc-hint">${esc(hintText)}</span>
          `;
        } else {
          counterEl.classList.add('hidden');
          counterEl.classList.remove('is-full', 'below-forecast', 'limit-bump');
        }
      }

      discBtn.innerHTML = `
        <div class="v15-crest-wrap">
          <span class="v15-crest-svg" aria-hidden="true"></span>
          <span class="v15-crest-count">${discBadge}</span>
        </div>
        <div class="v15-crest-ribbon">
          <b>${discTitle}</b>
          ${discSub ? `<small class="${discSubCls}">${discSub}</small>` : ''}
        </div>
      `;

      const activeN = b.slots.filter(Boolean).length;
      const strikeBtn = $('btn-bt-strike');
      const isLethal = Boolean((fc.willDirectKill || fc.willPoisonKill || fc.willBreak)
        && (!fcWin || fcWin.willDirectKill || fcWin.willPoisonKill || fcWin.willBreak));
      strikeBtn.classList.toggle('ready-glow', activeN > 0 && !isLethal);
      strikeBtn.classList.toggle('lethal-glow', isLethal);
      strikeBtn.innerHTML = `
        <div class="v15-crest-wrap">
          <span class="v15-crest-svg" aria-hidden="true"></span>
          <span class="v15-crest-count crimson">${activeN}/3</span>
        </div>
        <div class="v15-crest-ribbon">
          <b>${fc.willDirectKill && !fcWin ? '斩杀' : '出击'}</b>
        </div>
      `;
    }

    _clearBattleDetails() {
      this.inspectedSlotIdx = -1;
      this.inspectedBoss = false;
      this.inspectedCardUid = null;
      this.inspectedRelicUid = null;
      if (this.battleStage) {
        this.battleStage.inspectedBoss = false;
        this.battleStage.setInspectedSlot?.(-1, []);
      }
      $('v14-card-tip').classList.add('hidden');
      $('bt-hero-tip').classList.add('hidden');
      $('bt-cards-row').querySelector('.selected-card')?.classList.remove('selected-card');
    }

    toggleInspectBoss() {
      if (this.busy || !this.battle || !this.battle.bossCfg) return;
      this.inspectedRelicUid = null;
      this.inspectedBoss = !this.inspectedBoss;
      if (this.inspectedBoss) {
        this.inspectedSlotIdx = -1;
        this.inspectedCardUid = null;
      }
      if (this.audio && this.audio.playPickup) this.audio.playPickup();
      this.syncBattleUI();
    }

    _buildBossInspectHtml(b) {
      const cfg = b.bossCfg || {};
      const intent = b.intent || {};
      const IN = D.INTENT_NUM || {};
      let intentTitle = '普通重击';
      let intentDesc = `本回合结束后造成 ${intent.dmg || 0} 点伤害（可被护盾抵挡）。`;
      if (b.bossStunned) {
        intentTitle = '眩晕';
        intentDesc = '已被打断并陷入眩晕，本回合跳过行动，不会攻击。';
      } else {
        // 核心循环 v2：动作说明统一取 D.BOSS_ACTIONS
        const act = (D.BOSS_ACTIONS || {})[intent.kind];
        const nextAct = (D.BOSS_ACTIONS || {})[b.nextIntentKind];
        if (act) {
          intentTitle = act.name + (intent.kind === 'mark' ? ` · 点名 ${intent.markIdx + 1} 号位` : '');
          intentDesc = act.desc;
          if (act.cat === 'hit') intentDesc += ` 本次基础伤害 ${intent.dmg || 0}。选牌后看上方预估的实际掉血。`;
          if (nextAct) intentDesc += ` 下回合使用${nextAct.name}。`;
        }
      }

      const traitNotes = (cfg.traits || []).map((t) => {
        const tt = D.ENEMY_TRAITS && D.ENEMY_TRAITS[t];
        if (!tt) return '';
        const desc = t === 'fragile' ? '低血高攻（面板已折算）' : t === 'thick' ? '高血低攻（面板已折算）' : D.traitText(t, cfg);
        return `<div class="shg-kw-row"><span class="shg-kw-tag" style="color:${tt.color};border-color:${tt.color}88">${esc(tt.name)}</span><span>${esc(desc)}</span></div>`;
      }).filter(Boolean);

      const statusNotes = [];
      if (b.bossEnraged) statusNotes.push(`<div class="shg-kw-row"><span class="shg-kw-tag" style="color:#ff667d;border-color:#ff667d88">激怒</span><span>生命低于一半，攻击伤害 ×1.4</span></div>`);
      { // 残血时的两层惩罚：处决（伤害翻倍）+ 破绽（护盾只挡一半），会叠加
        const TN = D.TRAIT_NUM || {}, mx = b.squadMaxHp || 100, hp = b.squadHp || 0;
        if ((cfg.traits || []).includes('execute') && hp <= mx * (TN.executeBelow || 0.3)) statusNotes.push(`<div class="shg-kw-row"><span class="shg-kw-tag" style="color:#ff4d6a;border-color:#ff4d6a88">处决生效</span><span>小队血量 ≤${Math.round((TN.executeBelow || 0.3) * 100)}%：Boss 伤害 ×${TN.executeMult || 2}</span></div>`);
        if (hp > 0 && hp <= mx * (TN.breachHpPct || 0.25)) statusNotes.push(`<div class="shg-kw-row"><span class="shg-kw-tag" style="color:#ff5c72;border-color:#ff5c7288">残血破绽</span><span>小队血量 ≤${Math.round((TN.breachHpPct || 0.25) * 100)}%：护盾最多只挡一半伤害</span></div>`);
      }
      if (b.bossVuln) statusNotes.push(`<div class="shg-kw-row"><span class="shg-kw-tag" style="color:#ff9ce6;border-color:#ff9ce688">易伤</span><span>本回合受到的直伤 ×1.4</span></div>`);
      if ((b.bossPoison || 0) > 0) statusNotes.push(`<div class="shg-kw-row"><span class="shg-kw-tag" style="color:#7ef28a;border-color:#7ef28a88">中毒 ${b.bossPoison}</span><span>回合结束受到层数对应毒伤（无视护盾），结算后保留 60% 层数</span></div>`);
      if ((b.bossFrost || 0) > 0 || b.bossFrozen) {
        const need = E.freezeAtOf ? E.freezeAtOf(b) : (E.freezeAt ? E.freezeAt(b) : ((cfg.traits || []).includes('icy') ? 13 : 10));
        statusNotes.push(`<div class="shg-kw-row"><span class="shg-kw-tag" style="color:#9ef2ff;border-color:#9ef2ff88">${b.bossFrozen ? '冻结' : `冰霜 ${b.bossFrost}/${need}`}</span><span>${b.bossFrozen ? '冰封中：本回合跳过行动（出伤回合被冻结＝这次出伤落空），冰封持续到下一手结束' : `冰霜达到 ${need} 层后，冻结卡可以消耗冰霜冻结 Boss（冰封时间）`}</span></div>`);
      }

      const extraHtml = (traitNotes.length || statusNotes.length)
        ? `<div class="shg-kw-notes">${traitNotes.join('')}${statusNotes.join('')}</div>`
        : '';
      const shdPart = (b.bossShield || 0) > 0 ? ` · 护盾 ${b.bossShield}` : '';
      return `
        <div class="shg-bubble-head">
          <div class="shg-bubble-title-row">
            <i class="shg-bubble-rule" aria-hidden="true"></i>
            <span class="shg-bubble-title">${esc(cfg.name)}</span>
            <i class="shg-bubble-rule is-r" aria-hidden="true"></i>
          </div>
          <div class="shg-bubble-sub">第 ${b.wave} 章 · ${b.isOutpost ? '前哨' : '首领'} · 生命 ${b.bossHp}/${b.bossMaxHp}${shdPart}</div>
        </div>
        <div class="shg-bubble-desc"><b style="color:#ffe28a">本回合行动：${esc(intentTitle)}</b><br/>${esc(intentDesc)}${extraHtml}</div>
        ${this._shogunBubbleTailSvg()}
      `;
    }

    applyInspectSpotlight(slotIdx) {
      const cards = document.querySelectorAll('#bt-cards-row .v14-card');
      const relics = document.querySelectorAll('#bt-relic-chain .v14-relic-chip');
      cards.forEach((c) => c.classList.remove('v15-dimmed', 'v15-related-glow'));
      relics.forEach((r) => r.classList.remove('v15-dimmed', 'v15-related-glow'));

      if (slotIdx < 0 || !this.battle || !this.battle.slots[slotIdx]) {
        if (this.battleStage.setInspectedSlot) this.battleStage.setInspectedSlot(-1, [], null);
        return;
      }

      const { arrows, meta } = this.buildUnitRelationArrows(slotIdx);
      if (this.battleStage.setInspectedSlot) this.battleStage.setInspectedSlot(slotIdx, arrows, meta);

      // Highlight related hand cards without dimming unrelated hand cards (prevents flicker on card switch!)
      cards.forEach((c) => {
        if (meta.handUids.has(c.dataset.uid)) c.classList.add('v15-related-glow');
      });
      relics.forEach((r) => {
        if (meta.relicUids.has(r.dataset.ruid)) r.classList.add('v15-related-glow');
        else r.classList.add('v15-dimmed');
      });
    }

    buildUnitRelationArrows(slotIdx) {
      const b = this.battle;
      const u = b && b.slots[slotIdx];
      const meta = { slots: new Set(), slotColors: {}, handUids: new Set(), relicUids: new Set(), boss: false, bossColor: null };
      if (!u) return { arrows: [], meta };
      const centers = D.SLOT_X;
      const ux = centers[slotIdx];
      // High overhead anchor cleanly ABOVE unit speech-bubble plaques (y = 220 / 202 when slot upgraded — zero overlap with unit stats!)
      const slotTopOy = (k) => (((b.slotLevels && b.slotLevels['slot' + (k + 1)]) || 1) > 1 ? -214 : -196);
      const slotTopY = (k) => 416 + slotTopOy(k);
      const headY = slotTopY(slotIdx);
      const arrows = [];
      const cRect = $('battle-canvas').getBoundingClientRect();
      const toStage = (el) => {
        if (!el || !cRect.width || !cRect.height) return null;
        const r = el.getBoundingClientRect();
        return {
          x: ((r.left + r.width / 2) - cRect.left) * (1280 / cRect.width),
          y: ((r.top + r.height / 2) - cRect.top) * (720 / cRect.height)
        };
      };

      // 1. Direct Overhead Bridge Ally Synergies ONLY（全部由效果行派生）
      const uU = this.uiOf(u);
      const uiAt = (k) => this.uiOf(b.slots[k]);
      if ((uU.retrigLeft || uU.devour) && slotIdx > 0 && b.slots[slotIdx - 1]) {
        const lbl = uU.devour ? '吞噬继承' : '复读再动';
        const j = slotIdx - 1;
        meta.slots.add(j); meta.slotColors[j] = '#ffe266';
        arrows.push({ fromSlot: slotIdx, toSlot: j, fromOy: slotTopOy(slotIdx), toOy: slotTopOy(j), fromX: ux, fromY: headY, toX: centers[j], toY: slotTopY(j), color: '#ffe266', glowRgb: '255, 220, 96', label: lbl, arcLift: 42, nodes: 9 });
      }
      if (uU.ampRight && slotIdx < 2 && b.slots[slotIdx + 1]) {
        const j = slotIdx + 1;
        meta.slots.add(j); meta.slotColors[j] = '#ff9666';
        arrows.push({ fromSlot: slotIdx, toSlot: j, fromOy: slotTopOy(slotIdx), toOy: slotTopOy(j), fromX: ux, fromY: headY, toX: centers[j], toY: slotTopY(j), color: '#ff9666', glowRgb: '255, 145, 92', label: `增伤 ×${uU.ampRight}`, arcLift: 42, nodes: 9 });
      }
      if (slotIdx < 2 && b.slots[slotIdx + 1] && uiAt(slotIdx + 1).retrigLeft) {
        const j = slotIdx + 1;
        meta.slots.add(j); meta.slotColors[j] = '#ffe266';
        arrows.push({ fromSlot: j, toSlot: slotIdx, fromOy: slotTopOy(j), toOy: slotTopOy(slotIdx), fromX: centers[j], fromY: slotTopY(j), toX: ux, toY: headY, color: '#ffe266', glowRgb: '255, 220, 96', label: '触发再动', arcLift: 42, nodes: 9 });
      }
      if (slotIdx > 0 && b.slots[slotIdx - 1] && uiAt(slotIdx - 1).ampRight) {
        const j = slotIdx - 1;
        meta.slots.add(j); meta.slotColors[j] = '#ff9666';
        arrows.push({ fromSlot: j, toSlot: slotIdx, fromOy: slotTopOy(j), toOy: slotTopOy(slotIdx), fromX: centers[j], fromY: slotTopY(j), toX: ux, toY: headY, color: '#ff9666', glowRgb: '255, 145, 92', label: `受增伤 ×${uiAt(j).ampRight}`, arcLift: 42, nodes: 9 });
      }
      if (uU.follow && slotIdx > 0 && b.slots[slotIdx - 1]) {
        const j = slotIdx - 1;
        meta.slots.add(j); meta.slotColors[j] = '#7be8ff';
        arrows.push({ fromSlot: j, toSlot: slotIdx, fromOy: slotTopOy(j), toOy: slotTopOy(slotIdx), fromX: centers[j], fromY: slotTopY(j), toX: ux, toY: headY, color: '#7be8ff', glowRgb: '110, 230, 255', label: '顺手补刀', arcLift: 50, nodes: 9 });
      }

      // 2. Direct Unslotted Hand Card Interactions
      const slottedUids = new Set(b.slots.filter(Boolean).map((h) => h.uid));
      const remHand = b.hand.filter((h) => !slottedUids.has(h.uid));
      if (uU.handScale) {
        const targets = remHand.slice(0, 3);
        for (const hc of targets) {
          meta.handUids.add(hc.uid);
          const el = document.querySelector(`#bt-cards-row .v14-card[data-uid="${hc.uid}"]`);
          const pt = toStage(el);
          if (pt) {
            arrows.push({ fromSlot: slotIdx, fromOy: 6, fromX: ux, fromY: 422, toX: pt.x, toY: pt.y - 84, color: '#7ef28a', glowRgb: '126, 242, 138', label: '留手增伤', arcLift: 16, nodes: 7 });
          }
        }
      }
      for (const hc of remHand) {
        if (this.uiOf(hc).handAura) {
          meta.handUids.add(hc.uid);
          const el = document.querySelector(`#bt-cards-row .v14-card[data-uid="${hc.uid}"]`);
          const pt = toStage(el);
          if (pt) {
            arrows.push({ fromSlot: slotIdx, fromOy: 6, fromX: ux, fromY: 422, toX: pt.x, toY: pt.y - 84, color: '#7be8ff', glowRgb: '110, 230, 255', label: '场下联动', arcLift: 14, nodes: 7 });
          }
        }
      }

      // 3. Direct Equipped Relics in Center-Top #bt-relic-chain (high overhead arch!)
      for (const r of this.run.relics) {
        let relLabel = '';
        const rEffs = (window.MT.V14_FX && window.MT.V14_FX.effectsOf(r)) || [];
        const slotRe = new RegExp('striker\\s*==\\s*' + (slotIdx + 1) + '(?!\\d)');
        const actRe = new RegExp('act_slot\\s*==\\s*' + (slotIdx + 1) + '(?!\\d)');
        if (rEffs.some((e) => slotRe.test(e.cond || '') || actRe.test(e.cond || ''))) relLabel = `${slotIdx + 1}号加成`;
        else if (r.theme === u.theme && u.theme !== 'core') relLabel = '主题联动';
        else if (r.requiresSource && uU.sources && uU.sources[r.requiresSource]) relLabel = '流派联动';
        if (relLabel) {
          meta.relicUids.add(r.uid);
          const el = document.querySelector(`#bt-relic-chain .v14-relic-chip[data-ruid="${r.uid}"]`);
          const pt = toStage(el);
          if (pt) {
            arrows.push({ fromSlot: slotIdx, fromOy: slotTopOy(slotIdx), fromX: ux, fromY: headY, toX: pt.x, toY: pt.y + 42, color: '#d896ff', glowRgb: '216, 150, 255', label: relLabel, arcLift: 28, nodes: 8 });
          }
        }
      }

      // 4. Boss Target Arrow ONLY for Special Debuffs (Pure crisp text, ZERO emojis!)
      if (this.battleStage.boss && this.battleStage.boss.alive && (uU.poison > 0 || uU.frost > 0 || uU.vuln)) {
        let bossLbl = '挂易伤 ×1.4';
        let bossCol = '#ff9666';
        let bossGlow = '255, 150, 102';
        if (uU.poison > 0) { bossLbl = `挂毒 +${uU.poison}`; bossCol = '#7ef28a'; bossGlow = '126, 242, 138'; }
        else if (uU.frost > 0) { bossLbl = `叠冰 +${uU.frost}`; bossCol = '#7be8ff'; bossGlow = '123, 232, 255'; }
        meta.boss = true;
        meta.bossColor = bossCol;
        const bossOy = slotTopOy(slotIdx) - 6;
        arrows.push({ fromSlot: slotIdx, fromOx: 14, fromOy: bossOy, fromX: ux + 14, fromY: 416 + bossOy, toX: 935, toY: 212, color: bossCol, glowRgb: bossGlow, label: bossLbl, arcLift: 58 });
      }

      return { arrows, meta };
    }

    setBattleHeatLevel(level = 0) {
      const bv = $('battle-view');
      if (!bv) return;
      const lv = Math.max(0, Math.min(4, Math.floor(Number(level) || 0)));
      if (lv <= 0) bv.removeAttribute('data-heat');
      else bv.setAttribute('data-heat', String(lv));
    }

    pulseRelicChip(uid, label, meta = {}) {
      const el = document.querySelector(`.v14-relic-chip[data-ruid="${uid}"]`);
      if (!el) return;
      const heatLv = Number(meta.heatLevel) || 0;
      const isMult = Boolean(meta.isMult) || (typeof label === 'string' && label.includes('×'));
      const chainIdx = Number(meta.chainIdx) || 0;

      // Alternate tilt angle left/right & intensify scale/rotation with Scoring Heat (Balatro Joker jiggle!)
      const dir = (chainIdx % 2 === 0) ? -1 : 1;
      const deg = dir * (5 + Math.min(6, heatLv * 1.6) + (isMult ? 2.2 : 0));
      const scl = (1.16 + Math.min(0.16, heatLv * 0.035) + (isMult ? 0.05 : 0)).toFixed(2);
      el.style.setProperty('--jiggle-rot', `${deg.toFixed(1)}deg`);
      el.style.setProperty('--jiggle-scale', scl);

      el.classList.remove('pulse', 'pulse-mult', 'pulse-heat-3', 'pulse-heat-4');
      void el.offsetWidth;
      el.classList.add('pulse');
      if (isMult) el.classList.add('pulse-mult');
      if (heatLv >= 3) el.classList.add(`pulse-heat-${Math.min(4, heatLv)}`);

      const sub = el.querySelector('.v14-relic-chip-sub');
      if (sub && label) sub.textContent = label;

      // Spawn crisp floating Balatro-style trigger badge below the relic card
      if (label) {
        const badge = document.createElement('span');
        badge.className = `v156-relic-pop-badge${isMult ? ' is-mult' : ''}${heatLv >= 3 ? ' is-blue' : ''}`;
        badge.textContent = label;
        el.appendChild(badge);
        setTimeout(() => badge.remove(), 580);
      }

      clearTimeout(el._pulseTid);
      el._pulseTid = setTimeout(() => {
        el.classList.remove('pulse', 'pulse-mult', 'pulse-heat-3', 'pulse-heat-4');
      }, 340);
    }

    formatRelicLiveStat(r) {
      const t = window.MT.V14_FX ? window.MT.V14_FX.statusText(r, this.battle) : '';
      return t || r.short;
    }

    // =========================================================================
    // BEAT 2: MIDNIGHT TAVERN INTERIOR BLACK-MARKET SHOP (v15.2)
    // =========================================================================
    _rollPackContents(packId, extraChoices = 0, previous = null) {
      const oldIds = new Set((previous?.instances || previous?.picks || []).map(x => x.tplId || x.id));
      const pack = (D.PACKS || []).find((p) => p.id === packId);
      if (!pack) return null;
      const pickCount = (pack.count || 2) + extraChoices;
      if (pack.kind === 'hero' || packId === 'pack_hero' || packId === 'pack_hero_deluxe') {
        const heroPool = D.getActiveShopHeroes(this.run.activeThemes);
        const fresh = heroPool.filter(h => !oldIds.has(h.id));
        const picks = D.rollRecruits(fresh, pickCount, this.run);
        if (picks.length < pickCount) {
          picks.push(...D.weightedPick(heroPool, pickCount - picks.length, new Set(picks.map(h => h.id))));
        }
        const inscripRate = this.run.hero.bonusHeroInscripRate || 0.24;
        const instances = picks.map((tpl) => {
          const inst = D.makeHeroInstance(tpl);
          if (Math.random() < inscripRate && D.rollRandomEquipInscription) {
            const eq = D.rollRandomEquipInscription(false);
            if (eq) D.equipInscriptionOnHero(inst, eq);
          }
          return inst;
        });
        return { type: 'hero', instances };
      }
      if (pack.kind === 'upgrade' || packId === 'pack_upgrade') {
        const upPool = D.UNIT_UPGRADES || [];
        const picks = shuffle(upPool).sort((a, b) => Number(oldIds.has(a.id)) - Number(oldIds.has(b.id))).slice(0, pickCount);
        return { type: 'upgrade', pickIds: picks.map((u) => u.id) };
      }
      const isBig = pack.size === 'big' || packId === 'pack_inscription_big';
      const insBonus = (this.run.hero && this.run.hero.evoFx && this.run.hero.evoFx.bonusInscripOption) || 0; // 塞拉 Ⅱ：铭文匣多 1 个选项
      const pickIds = D.rollInscriptionPackIds
        ? D.rollInscriptionPackIds(this.run.roster, this.run.activeThemes, pickCount + insBonus, isBig, [], this.run, oldIds)
        : shuffle(D.INSCRIPTIONS).slice(0, Math.min(D.INSCRIPTIONS.length, pickCount)).map((x) => x.id);
      return { type: 'inscription', pickIds };
    }

    _serializeShopState() {
      if (!this.shop || !this.run) return null;
      return {
        chapter: this.run.wave,
        stage: this.run.stage || 'boss',
        isBossShop: Boolean(this.shop.isBossShop),
        rerollCost: this.shop.rerollCost,
        baseRerollCost: this.shop.baseRerollCost,
        freeRerollLeft: this.shop.freeRerollLeft || 0,
        firstRelicBought: Boolean(this.shop.firstRelicBought),
        goodsOffers: (this.shop.goodsOffers || []).map((o) => ({
          kind: o.kind || 'relic',
          id: o.kind === 'slot' ? o.slotId : (o.tpl && o.tpl.id),
          modId: o.kind === 'slot' ? (o.modId || null) : null,
          sold: Boolean(o.sold),
          halfPrice: Boolean(o.halfPrice)
        })),
        packOffers: (this.shop.packOffers || []).map((p, idx) => ({
          idx,
          packId: p.packId,
          sold: Boolean(p.sold),
          free: Boolean(p.free),
          contents: p.contents || null
        })),
        contractOffer: this.shop.contractOffer && this.shop.contractOffer.tpl
          ? { id: this.shop.contractOffer.tpl.id, sold: Boolean(this.shop.contractOffer.sold) }
          : null
      };
    }

    _restoreShopFromSaved(saved) {
      if (!saved || !Array.isArray(saved.goodsOffers) || !Array.isArray(saved.packOffers)) return null;
      const relicMap = {};
      (D.RELICS || []).forEach((r) => { relicMap[r.id] = r; });
      const slotMap = {};
      (D.SLOT_UPGRADES || []).forEach((u) => { slotMap[u.id] = u; });
      const goodsOffers = [];
      for (const item of saved.goodsOffers) {
        if (item.kind === 'slot') {
          const tpl = slotMap[item.id];
          if (tpl) {
            const mod = (item.modId && D.getSlotModById && D.getSlotModById(item.modId)) || (D.rollSlotMod ? D.rollSlotMod(tpl.id) : null);
            goodsOffers.push({ kind: 'slot', slotId: tpl.id, modId: mod ? mod.id : null, tpl, sold: Boolean(item.sold) });
          }
        } else {
          const tpl = relicMap[item.id];
          if (tpl) goodsOffers.push({ kind: 'relic', tpl, sold: Boolean(item.sold), halfPrice: Boolean(item.halfPrice) });
        }
      }
      if (goodsOffers.length === 0) return null;
      const packOffers = saved.packOffers.map((p, idx) => ({
        idx,
        packId: p.packId,
        sold: Boolean(p.sold),
        free: Boolean(p.free),
        contents: p.contents || null
      }));
      // Upgrade older 2-pack saved shops seamlessly to 3 packs
      if (packOffers.length < 3 && D.rollShopPackIds) {
        const extraIds = D.rollShopPackIds(saved.chapter || 1, false);
        const extraChoices = this.hasContract('c_thick_pack') ? 1 : 0;
        while (packOffers.length < 3) {
          const pid = extraIds[packOffers.length % extraIds.length] || 'pack_inscription';
          packOffers.push({
            idx: packOffers.length,
            packId: pid,
            sold: false,
            free: false,
            contents: this._rollPackContents(pid, extraChoices)
          });
        }
      }
      let contractOffer = null;
      if (saved.contractOffer && saved.contractOffer.id) {
        const cTpl = (D.CONTRACTS || []).find((c) => c.id === saved.contractOffer.id);
        if (cTpl) contractOffer = { tpl: cTpl, sold: Boolean(saved.contractOffer.sold) };
      }
      return {
        rerollCost: saved.rerollCost || 3,
        baseRerollCost: saved.baseRerollCost || 3,
        freeRerollLeft: saved.freeRerollLeft || 0,
        firstRelicBought: Boolean(saved.firstRelicBought),
        goodsOffers,
        relicOffers: goodsOffers,
        packOffers,
        packSold: {},
        contractOffer,
        isBossShop: Boolean(saved.isBossShop),
        triggeredTagNames: []
      };
    }

    _serializePackState() {
      const st = this.activePackState;
      if (!st) return null;
      return {
        type: st.type,
        packId: st.packId,
        cost: st.cost || 0,
        isAdReroll: Boolean(st.isAdReroll),
        instances: st.type === 'hero' ? st.instances : null,
        pickIds: st.type !== 'hero' ? (st.picks || []).map((x) => x.id) : null,
        chosenInscriptionId: st.chosenInscription ? st.chosenInscription.id : null
      };
    }

    _restorePackFromSaved(saved) {
      if (!saved || !saved.packId) return null;
      const pack = (D.PACKS || []).find((p) => p.id === saved.packId);
      if (!pack) return null;
      if (saved.type === 'hero') {
        if (!Array.isArray(saved.instances) || saved.instances.length === 0) return null;
        const instances = saved.instances.map((h) => {
          const copy = JSON.parse(JSON.stringify(h));
          if (D.refreshHeroFromTpl) D.refreshHeroFromTpl(copy);
          return copy;
        });
        return { type: 'hero', packId: pack.id, pack, instances, torn: true, cost: saved.cost || 0, isAdReroll: Boolean(saved.isAdReroll) };
      }
      if (saved.type === 'upgrade') {
        const picks = (saved.pickIds || []).map((id) => (D.getUnitUpgradeById && D.getUnitUpgradeById(id)) || (D.UNIT_UPGRADES || []).find((u) => u.id === id)).filter(Boolean);
        if (picks.length === 0) return null;
        return { type: 'upgrade', packId: pack.id, pack, picks, torn: true, cost: saved.cost || 0, isAdReroll: Boolean(saved.isAdReroll) };
      }
      const picks = (saved.pickIds || []).map((id) => (D.getInscription ? D.getInscription(id) : (D.INSCRIPTIONS || []).find((ins) => ins.id === id))).filter(Boolean);
      if (picks.length === 0) return null;
      const chosenInscription = saved.chosenInscriptionId
        ? (D.getInscription ? D.getInscription(saved.chosenInscriptionId) : (D.INSCRIPTIONS || []).find((ins) => ins.id === saved.chosenInscriptionId)) || null
        : null;
      return { type: 'inscription', packId: pack.id, pack, picks, chosenInscription, torn: true, cost: saved.cost || 0, isAdReroll: Boolean(saved.isAdReroll) };
    }

    _saveShopState() {
      if (!this.run) return;
      if (this.run.phase === 'shop' && this.shop) {
        this.run.savedShop = this._serializeShopState();
        this.run.savedPack = this._serializePackState();
      }
      this.meta.saveActiveRun(this.run);
    }

    openShop() {
      if (!this.run.isTutorial) this.transition.warm('battle');
      window.MT.tips?.clear?.();
      // 基础卡升级提示（每打赢一个首领全部升 1 级；5 级有里程碑）
      if (this.run && this.run.pendingBaseLevelUp) {
        const lu = this.run.pendingBaseLevelUp;
        this.run.pendingBaseLevelUp = null;
        const milestone = lu.lv === 5;
        setTimeout(() => {
          this.toast(milestone ? `✦ 基础卡全部升到 5 级：解锁里程碑效果！` : `基础卡全部升到 ${lu.lv} 级`);
          if (milestone && this.audio && this.audio.playPickup) this.audio.playPickup();
        }, 400);
      }
      this.battleStage.stop();
      if (this.heroMusterStage) this.heroMusterStage.stop();
      if (this.titleRain && this.titleRain.stop) this.titleRain.stop();
      if (this.altarBg && this.altarBg.stop) this.altarBg.stop();
      if (this.audio && this.audio.setAmbience) this.audio.setAmbience('tavern');
      if (this.tavernShopStage) {
        this.tavernShopStage.setState({ wave: this.run.wave, roster: this.run.roster });
        this.tavernShopStage.start();
      } else if (this.altarBg && this.altarBg.start) {
        this.altarBg.start();
      }
      this.run.phase = 'shop';
      $('battle-view').classList.add('hidden');
      $('deck-select-modal').classList.add('hidden');
      $('tavern-view').classList.remove('hidden');
      $('top-hud').classList.remove('hidden');
      $('market-main-stage').classList.remove('hidden');
      this.selectedRelicUid = null;
      this.closeShopInspector();

      // Resume exact shop (and any unfinished opened pack!) if returning to the same shop after exit/refresh
      const savedShop = this.run.savedShop;
      if (savedShop && savedShop.chapter === this.run.wave && savedShop.stage === (this.run.stage || 'boss')) {
        const restored = this._restoreShopFromSaved(savedShop);
        if (restored) {
          this.shop = restored;
          this.renderShop();
          if (this.run.savedPack) {
            const restoredPack = this._restorePackFromSaved(this.run.savedPack);
            if (restoredPack) {
              this.activePackState = restoredPack;
              if (restoredPack.type === 'inscription' && restoredPack.chosenInscription) {
                const modal = $('pack-ceremony-modal');
                modal.classList.remove('hidden', 'ceremony-shake');
                $('pack-sealed-stage').classList.add('hidden');
                $('pack-reveal-stage').classList.add('hidden');
                const footer = modal.querySelector('.pack-footer');
                if (footer) footer.classList.add('hidden');
                $('pack-ceremony-title').textContent = restoredPack.pack.name;
                $('pack-ceremony-sub').textContent = '';
                this.selectInscriptionTarget(restoredPack.chosenInscription);
              } else if (this.packReveal) {
                this._openPackReveal(true);
              }
            } else {
              this.run.savedPack = null;
              this._saveShopState();
            }
          }
          return;
        }
      }

      const asc = this.meta.getAscension(this.run.ascension || 0);
      const effHero = this.refreshEffectiveHero() || this.run.hero;
      const freeFirst = Boolean(effHero && effHero.evoFx && effHero.evoFx.freeFirstReroll);
      const baseReroll = Math.max(1, (asc.rerollCost || 3) - (this.hasContract('c_regular_discount') ? 1 : 0));

      // Consume pending Skip Tags acquired from skipping a previous outpost
      const tags = Array.isArray(this.run.pendingSkipTags) ? [...this.run.pendingSkipTags] : [];
      this.run.pendingSkipTags = [];
      let tagFreeRerolls = 0;
      let tagHalfRelic = false;
      let tagBigPack = false;
      const triggeredTagNames = [];
      for (const tid of tags) {
        if (tid === 'tag_reroll') { tagFreeRerolls += 2; triggeredTagNames.push('刷新券：免费刷新 +2'); }
        else if (tid === 'tag_half_relic') { tagHalfRelic = true; triggeredTagNames.push('半价券：1 件秘宝半价'); }
        else if (tid === 'tag_big_pack') { tagBigPack = true; triggeredTagNames.push('大包券：赠送免费大卡包'); }
      }

      // 2 random pack slots (chapter-weighted; Ch1 post-outpost guarantees a recruit pack)
      // Pre-roll each pack's contents right when the shop appears so contents are fixed on sight!
      const isCh1PostOutpost = (this.run.wave === 1 && this.run.lastClearedStage === 'outpost');
      const rolledPackIds = D.rollShopPackIds
        ? D.rollShopPackIds(this.run.wave, isCh1PostOutpost)
        : ['pack_hero', 'pack_inscription'];
      const extraPackChoices = this.hasContract('c_thick_pack') ? 1 : 0;
      const packOffers = rolledPackIds.map((packId, idx) => ({
        idx,
        packId,
        sold: false,
        free: false,
        contents: this._rollPackContents(packId, extraPackChoices)
      }));
      if (tagBigPack && packOffers.length > 0) {
        const bigId = Math.random() < 0.5 ? 'pack_hero_deluxe' : 'pack_inscription_big';
        packOffers[0] = {
          idx: 0,
          packId: bigId,
          sold: false,
          free: true,
          contents: this._rollPackContents(bigId, extraPackChoices)
        };
      }
      // 塞拉·刻纹（2026-12-09）：首领战胜利后的商店，把一个卡包位换成免费的兵纹 / 魂印 3 选 1（不含卷轴）
      const engraveFx = this.run.hero && this.run.hero.evoFx;
      if (engraveFx && engraveFx.bossEngravePack && this.run.lastClearedStage === 'boss' && packOffers.length > 0) {
        const pi = packOffers[0].free && packOffers.length > 1 ? 1 : 0;
        const scrollIds = D.INSCRIPTIONS.filter((x) => x.slot === 'scroll').map((x) => x.id);
        const pickIds = D.rollInscriptionPackIds(this.run.roster, this.run.activeThemes, 3 + extraPackChoices, false, scrollIds, this.run);
        packOffers[pi] = { idx: pi, packId: 'pack_inscription', sold: false, free: true, contents: { type: 'inscription', pickIds } };
      }

      // Contract slot: appears ONLY in post-Boss shops; persists until bought
      let contractOffer = null;
      const isBossShop = (this.run.lastClearedStage === 'boss');
      if (isBossShop && Array.isArray(D.CONTRACTS)) {
        const owned = new Set(this.run.contracts || []);
        let cid = this.run.activeContractId;
        if (!cid || owned.has(cid) || !D.CONTRACTS.some((c) => c.id === cid)) {
          const avail = D.CONTRACTS.filter((c) => !owned.has(c.id));
          cid = avail.length > 0 ? avail[Math.floor(Math.random() * avail.length)].id : null;
          this.run.activeContractId = cid;
        }
        if (cid) {
          const tpl = D.CONTRACTS.find((c) => c.id === cid);
          if (tpl) contractOffer = { tpl, sold: false };
        }
      }

      // Ensure a preview skip tag is ready whenever the next battle is an outpost
      if (this.run.stage === 'outpost' && !this.run.isTutorial) {
        this.run.nextSkipTagId = D.resolveSkipTag(this.run).id;
      }

      this.shop = {
        rerollCost: baseReroll,
        baseRerollCost: baseReroll,
        freeRerollLeft: (freeFirst ? 1 : 0) + tagFreeRerolls,
        goodsOffers: [],
        relicOffers: [],
        packOffers,
        packSold: {},
        contractOffer,
        isBossShop,
        triggeredTagNames
      };
      this.rollShopOffers(false, tagHalfRelic);
      if (this.run.isTutorial) {
        const vuln = D.RELICS.find((r) => r.id === 'r_vuln_mult');
        if (vuln) {
          this.shop.goodsOffers[0] = { kind: 'relic', tpl: vuln, sold: false, halfPrice: false };
          this.shop.relicOffers = this.shop.goodsOffers;
        }
        this.shop.packOffers[0] = {
          idx: 0,
          packId: 'pack_hero',
          sold: false,
          free: false,
          contents: this.tutorial.trainingPack()
        };
        this.run.gold = Math.max(this.run.gold, 10);
      }
      if (triggeredTagNames.length > 0) {
        this.toast(`✦ 标签生效：${triggeredTagNames.join(' · ')}`);
      }
      this._saveShopState();
      this.renderShop();
    }

    _rollSingleGoodsOffer(usedRelicIds, usedSlotIds, forceRelic = false, previousSlot = null) {
      const pool = D.getActiveRelics(this.run.activeThemes, this.run);
      const availSlots = (D.SLOT_UPGRADES || []).filter((u) => !usedSlotIds.has(u.id) && u.id !== previousSlot);
      const seenSlots = (this.run && this.run.slotUpgradesSeen) || 0;
      const slotChance = seenSlots >= 5 ? 0.04 : 0.10;
      // At most 1 slot upgrade per shop roll, low rate (~5 per full 8-chapter run)
      const wantSlot = !forceRelic && usedSlotIds.size === 0 && availSlots.length > 0 && Math.random() < slotChance;
      if (wantSlot) {
        const u = availSlots[Math.floor(Math.random() * availSlots.length)];
        const mod = D.rollSlotMod ? D.rollSlotMod(u.id) : null;
        usedSlotIds.add(u.id);
        if (this.run) this.run.slotUpgradesSeen = seenSlots + 1;
        return { kind: 'slot', slotId: u.id, modId: mod ? mod.id : null, tpl: u, sold: false };
      }
      const pickedArr = D.weightedPick(pool, 1, usedRelicIds);
      if (pickedArr.length > 0) {
        usedRelicIds.add(pickedArr[0].id);
        return { kind: 'relic', tpl: pickedArr[0], sold: false, halfPrice: false };
      }
      if (availSlots.length > 0) {
        const u = availSlots[Math.floor(Math.random() * availSlots.length)];
        const mod = D.rollSlotMod ? D.rollSlotMod(u.id) : null;
        usedSlotIds.add(u.id);
        return { kind: 'slot', slotId: u.id, modId: mod ? mod.id : null, tpl: u, sold: false };
      }
      return null;
    }

    rollShopOffers(excludePrevious = false, applyHalfRelic = false) {
      const slotCount = 3 + (this.hasContract('c_extra_shelf') ? 1 : 0);
      const dupOk = Boolean(this.run.hero && this.run.hero.evoFx && this.run.hero.evoFx.allowDupRelics); // 艾达 Ⅲ·典藏
      const usedRelicIds = new Set(dupOk ? [] : this.run.relics.map((r) => r.id));
      const usedSlotIds = new Set();
      const offers = [];
      const previous = excludePrevious ? this.shop.goodsOffers || [] : [];
      const previousSlot = previous.find(o => o.kind === 'slot')?.slotId;
      const oldIds = new Set(previous.filter(o => o.kind === 'relic').map(o => o.tpl.id));
      const fresh = oldIds.size && D.getActiveRelics(this.run.activeThemes, this.run)
        .filter(r => !usedRelicIds.has(r.id) && !oldIds.has(r.id)).length;
      const exclude = new Set([...usedRelicIds, ...oldIds]);
      for (let i = 0; i < slotCount; i++) {
        const ids = i < fresh ? exclude : usedRelicIds;
        const item = this._rollSingleGoodsOffer(ids, usedSlotIds, false, previousSlot);
        if (item?.kind === 'relic') usedRelicIds.add(item.tpl.id);
        if (item) offers.push(item);
      }
      // Guarantee at least 1 relic on the shelf
      if (offers.length > 0 && !offers.some((o) => o.kind === 'relic')) {
        const forced = this._rollSingleGoodsOffer(usedRelicIds, usedSlotIds, true);
        if (forced) offers[0] = forced;
      }
      if (applyHalfRelic) {
        const relicIdxs = offers.map((o, i) => (o.kind === 'relic' ? i : -1)).filter((i) => i >= 0);
        if (relicIdxs.length > 0) {
          const pickIdx = relicIdxs[Math.floor(Math.random() * relicIdxs.length)];
          offers[pickIdx].halfPrice = true;
        }
      }
      this.shop.goodsOffers = offers;
      this.shop.relicOffers = offers; // keep alias for any legacy inspection
    }

    getGoodsOfferCost(offer) {
      if (!offer) return 0;
      if (offer.kind === 'slot') {
        const lv = (this.run.slotLevels && this.run.slotLevels[offer.slotId]) || 1;
        return D.getSlotUpgradeCost ? D.getSlotUpgradeCost(offer.slotId, lv) : (offer.tpl.cost || 4);
      }
      const base = this.relicCost ? this.relicCost(offer.tpl) : (offer.tpl.cost || 4);
      return offer.halfPrice ? Math.max(1, Math.floor(base / 2)) : base;
    }

    rerollShop() {
      const isFree = this.shop && this.shop.freeRerollLeft > 0;
      const curCost = this.shop.rerollCost;
      if (!isFree && this.run.gold < curCost) {
        this.toast(`金币不足（需 ${curCost}G）`);
        return;
      }
      this.closeShopInspector();
      if (isFree) {
        this.shop.freeRerollLeft -= 1;
        this.toast(`免费刷新生效！（剩余 ${this.shop.freeRerollLeft} 次免费）`);
      } else {
        this.spendGold(curCost);
        this.shop.rerollCost = curCost + 1;
      }
      this.rollShopOffers(false, false);
      if (L) L.onShopAction(this.run, {
        type: 'reroll',
        cost: isFree ? 0 : curCost,
        isFree,
        isAd: false,
        offers: (this.shop.goodsOffers || []).map((o) => o.kind === 'slot' ? `slot:${o.slotId}` : o.tpl.id)
      });
      this.audio.playPickup();
      if (this.tavernShopStage) this.tavernShopStage.triggerCelebrate('#ffd966');
      this._saveShopState();
      this.renderShop();
    }

    canRerollShop() {
      return this.run?.phase === 'shop' && !this.run.isTutorial && this.run.adRerollLeft > 0;
    }

    handleShopAdReroll() {
      if (!this.canRerollShop() || this.activePackState) return;
      const shop = this.shop;
      this.closeShopInspector();
      this.playRewardedAd('刷新货架 · 与卡包重抽共用本局 1 次机会', () => {
        this.run.adRerollLeft = 0;
        this.rollShopOffers(true, false);
        if (L) L.onAdReward(this.run, 'ad_shop_reroll', { phase: 'shop', wave: this.run.wave, round: null, detail: { offers: (this.shop.goodsOffers || []).map((o) => o.kind === 'slot' ? `slot:${o.slotId}` : o.tpl.id) } });
        if (L) L.onShopAction(this.run, {
          type: 'reroll',
          cost: 0,
          isFree: true,
          isAd: true,
          offers: (this.shop.goodsOffers || []).map((o) => o.kind === 'slot' ? `slot:${o.slotId}` : o.tpl.id)
        });
        if (this.tavernShopStage) this.tavernShopStage.triggerCelebrate('#ff9ee8');
        this.toast('货架已刷新，本局重抽机会已用完');
        this._saveShopState();
        this.renderShop();
      }, () => this.canRerollShop() && this.shop === shop && !this.activePackState);
    }

    spendGold(amount) {
      this.run.gold -= amount;
      if (L) L.onGoldSpent(this.run, amount);
      const notes = E.onShopSpend(this.run.relics, this.run.roster, amount);
      if (notes.length > 0) this.toast(`✦ ${notes.join(' · ')}`);
    }

    // 主将09：首件秘宝折扣（最低 1G；firstRelicBossShopOnly 时仅首领战后商店生效）
    relicCost(tpl) {
      const hero = this.run && this.run.hero;
      const disc = (hero && hero.firstRelicDiscount) || 0;
      const bossOnly = Boolean(hero && hero.firstRelicBossShopOnly);
      if (!disc || (this.shop && this.shop.firstRelicBought) || (bossOnly && !(this.shop && this.shop.isBossShop))) return tpl.cost || 0;
      return Math.max(1, (tpl.cost || 0) - disc);
    }

    buyGoodsOffer(idx) {
      const offer = (this.shop.goodsOffers || [])[idx];
      if (!offer || offer.sold) return;
      const cost = this.getGoodsOfferCost(offer);
      if (offer.kind === 'slot') {
        if (this.run.gold < cost) {
          this.toast(`金币不足（需 ${cost}G）`);
          return;
        }
        this.closeShopInspector();
        this.spendGold(cost);
        this.run.slotLevels[offer.slotId] = (this.run.slotLevels[offer.slotId] || 1) + 1;
        this.run.slotMods = this.run.slotMods || { slot1: [], slot2: [], slot3: [], hand: [] };
        this.run.slotMods[offer.slotId] = Array.isArray(this.run.slotMods[offer.slotId]) ? this.run.slotMods[offer.slotId] : [];
        const mod = (offer.modId && D.getSlotModById && D.getSlotModById(offer.modId)) || (D.rollSlotMod ? D.rollSlotMod(offer.slotId) : null);
        if (mod) this.run.slotMods[offer.slotId].push(mod.id);
        offer.sold = true;
        if (L) L.onShopAction(this.run, {
          type: 'upgrade_slot',
          slotId: offer.slotId,
          modId: mod ? mod.id : null,
          newLevel: this.run.slotLevels[offer.slotId],
          cost
        });
        this.audio.playPickup();
        if (this.tavernShopStage) this.tavernShopStage.triggerCelebrate((mod && mod.color) || offer.tpl.color || '#ffd966');
        this.toast(mod
          ? `${offer.tpl.name} · ${mod.name}（${mod.short}）永久生效！`
          : `${offer.tpl.name} 升至 Lv.${this.run.slotLevels[offer.slotId]}！`);
        this._saveShopState();
        this.renderShop();
        return;
      }
      if (this.run.relics.length >= this.run.maxRelicSlots) {
        this.toast(`秘宝栏已满 (${this.run.maxRelicSlots}件)，可先点击顶部秘宝出售`);
        return;
      }
      if (this.run.gold < cost) {
        this.toast(`金币不足（需 ${cost}G）`);
        return;
      }
      this.closeShopInspector();
      this.spendGold(cost);
      this.run.relics.push(D.makeRelicInstance(offer.tpl));
      offer.sold = true;
      this.shop.firstRelicBought = true;
      if (L) L.onShopAction(this.run, {
        type: 'buy_relic',
        relicId: offer.tpl.id,
        tier: offer.tpl.tier,
        theme: offer.tpl.theme,
        cost
      });
      this.audio.playPickup();
      if (this.tavernShopStage) this.tavernShopStage.triggerCelebrate('#ffd966');
      this._saveShopState();
      this.renderShop();
    }

    buyRelicOffer(idx) {
      return this.buyGoodsOffer(idx);
    }

    buyContract() {
      const offer = this.shop && this.shop.contractOffer;
      if (!offer || offer.sold) return;
      const c = offer.tpl;
      if (this.run.gold < c.cost) {
        this.toast(`金币不足（需 ${c.cost}G）`);
        return;
      }
      this.closeShopInspector();
      this.spendGold(c.cost);
      if (!Array.isArray(this.run.contracts)) this.run.contracts = [];
      this.run.contracts.push(c.id);
      this.run.activeContractId = null;
      offer.sold = true;

      if (c.id === 'c_relic_cabinet') {
        this.refreshEffectiveHero();
      } else if (c.id === 'c_regular_discount') {
        this.shop.baseRerollCost = Math.max(1, (this.shop.baseRerollCost || 3) - 1);
        this.shop.rerollCost = Math.max(1, (this.shop.rerollCost || 3) - 1);
      } else if (c.id === 'c_thick_pack') {
        // Append +1 extra pre-rolled option to any unsold packs already on this shop's shelf
        for (const po of (this.shop.packOffers || [])) {
          if (po.sold || !po.contents) continue;
          const pk = (D.PACKS || []).find((p) => p.id === po.packId);
          if (!pk) continue;
          if (po.contents.type === 'hero' && Array.isArray(po.contents.instances)) {
            const usedIds = new Set(po.contents.instances.map((h) => h.tplId || h.id));
            const extra = D.weightedPick(D.getActiveShopHeroes(this.run.activeThemes), 1, usedIds);
            if (extra[0]) po.contents.instances.push(D.makeHeroInstance(extra[0]));
          } else if (po.contents.type === 'upgrade' && Array.isArray(po.contents.pickIds)) {
            const avail = (D.UNIT_UPGRADES || []).filter((u) => !po.contents.pickIds.includes(u.id));
            if (avail.length > 0) po.contents.pickIds.push(avail[Math.floor(Math.random() * avail.length)].id);
          } else if (po.contents.type === 'inscription' && Array.isArray(po.contents.pickIds)) {
            const extraIds = D.rollInscriptionPackIds
              ? D.rollInscriptionPackIds(this.run.roster, this.run.activeThemes, 1, false, po.contents.pickIds, this.run)
              : [];
            if (extraIds[0]) po.contents.pickIds.push(extraIds[0]);
          }
        }
      } else if (c.id === 'c_extra_shelf') {
        const usedRelicIds = new Set([
          ...this.run.relics.map((r) => r.id),
          ...(this.shop.goodsOffers || []).filter((o) => o.kind === 'relic').map((o) => o.tpl.id)
        ]);
        const usedSlotIds = new Set(
          (this.shop.goodsOffers || []).filter((o) => o.kind === 'slot').map((o) => o.slotId)
        );
        const extra = this._rollSingleGoodsOffer(usedRelicIds, usedSlotIds);
        if (extra) this.shop.goodsOffers.push(extra);
      }

      if (L) L.onShopAction(this.run, { type: 'buy_contract', contractId: c.id, cost: c.cost });
      this.audio.playPickup();
      if (this.tavernShopStage) this.tavernShopStage.triggerCelebrate(c.color || '#ffd966');
      this.toast(`✦ 签订契约【${c.name}】！（${c.short}）`);
      this._saveShopState();
      this.renderShop();
    }

    upgradeSlot(slotId) {
      const u = D.SLOT_UPGRADES.find((x) => x.id === slotId);
      if (!u) return;
      const lv = this.run.slotLevels[slotId] || 1;
      const cost = D.getSlotUpgradeCost ? D.getSlotUpgradeCost(slotId, lv) : u.cost;
      if (this.run.gold < cost) {
        this.toast(`金币不足（需 ${cost}G）`);
        return;
      }
      this.closeShopInspector();
      this.spendGold(cost);
      this.run.slotLevels[slotId] = lv + 1;
      if (L) L.onShopAction(this.run, {
        type: 'upgrade_slot',
        slotId,
        newLevel: this.run.slotLevels[slotId],
        cost
      });
      this.audio.playPickup();
      if (this.tavernShopStage) this.tavernShopStage.triggerCelebrate(u.color || '#ffd966');
      this.toast(`${u.name} 升至 Lv.${this.run.slotLevels[slotId]}！`);
      this.renderShop();
    }

    getPackCost(pack, offer = null) {
      if (offer && offer.free) return 0;
      if ((pack.kind === 'inscription' || pack.id === 'pack_inscription' || pack.id === 'pack_inscription_big') && this.run.hero.inscriptionDiscount) {
        return Math.max(1, pack.cost - this.run.hero.inscriptionDiscount);
      }
      return pack.cost;
    }

    openPack(packSlotOrId, isAdReroll = false) {
      let offer = null;
      let packId = packSlotOrId;
      if (typeof packSlotOrId === 'number') {
        offer = (this.shop.packOffers || [])[packSlotOrId];
        if (!offer) return;
        packId = offer.packId;
      } else if (this.activePackState && isAdReroll) {
        packId = this.activePackState.packId;
      }
      const pack = D.PACKS.find((p) => p.id === packId);
      if (!pack) return;
      const actualCost = isAdReroll ? 0 : this.getPackCost(pack, offer);
      if (!isAdReroll) {
        if (offer ? offer.sold : this.shop.packSold[packId]) return;
        if (this.run.gold < actualCost) {
          this.toast(`金币不足（需 ${actualCost}G）`);
          return;
        }
        this.closeShopInspector();
        if (actualCost > 0) this.spendGold(actualCost);
        if (offer) offer.sold = true;
        else this.shop.packSold[packId] = true;
        this._saveShopState();
        this.audio.playCoin ? this.audio.playCoin() : this.audio.playPickup();
        if (this.tavernShopStage) this.tavernShopStage.triggerCelebrate(pack.accent || '#6be5ff');
      }

      const extraChoices = this.hasContract('c_thick_pack') ? 1 : 0;
      // Use pre-rolled contents determined when the shop appeared (only Ad Reroll rolls fresh contents!)
      const rolled = (!isAdReroll && offer && offer.contents)
        ? offer.contents
        : this._rollPackContents(packId, extraChoices, isAdReroll ? this.activePackState : null);

      if (rolled && rolled.type === 'hero') {
        const instances = (rolled.instances || []).map((h) => {
          const copy = JSON.parse(JSON.stringify(h));
          if (D.refreshHeroFromTpl) D.refreshHeroFromTpl(copy);
          return copy;
        });
        this.activePackState = { type: 'hero', packId, pack, instances, torn: false, cost: actualCost, isAdReroll };
      } else if (rolled && rolled.type === 'upgrade') {
        let picks = (rolled.pickIds || []).map((id) => (D.getUnitUpgradeById && D.getUnitUpgradeById(id)) || (D.UNIT_UPGRADES || []).find((u) => u.id === id)).filter(Boolean);
        if (picks.length === 0) {
          const upPool = D.UNIT_UPGRADES || [];
          picks = shuffle(upPool).slice(0, Math.min(upPool.length, (pack.count || 3) + extraChoices));
        }
        this.activePackState = { type: 'upgrade', packId, pack, picks, torn: false, cost: actualCost, isAdReroll };
      } else {
        const rawIds = (rolled && rolled.pickIds) || [];
        const validIds = [];
        for (const id of rawIds) {
          const ins = D.getInscription ? D.getInscription(id) : (D.INSCRIPTIONS || []).find((x) => x.id === id);
          if (ins && (!D.isInscriptionUsable || D.isInscriptionUsable(ins, this.run.roster, this.run.activeThemes, this.run)) && !validIds.includes(ins.id)) {
            validIds.push(ins.id);
          }
        }
        if (validIds.length < rawIds.length && D.rollInscriptionPackIds) {
          const refill = D.rollInscriptionPackIds(this.run.roster, this.run.activeThemes, rawIds.length - validIds.length, false, validIds, this.run);
          validIds.push(...refill);
        }
        const picks = validIds.map((id) => (D.getInscription ? D.getInscription(id) : (D.INSCRIPTIONS || []).find((x) => x.id === id))).filter(Boolean);
        this.activePackState = { type: 'inscription', packId, pack, picks, chosenInscription: null, torn: false, cost: actualCost, isAdReroll };
      }
      this._saveShopState();

      if (this.packReveal) {
        this._openPackReveal(isAdReroll);
        return;
      }

      const modal = $('pack-ceremony-modal');
      modal.classList.remove('hidden', 'ceremony-shake');
      $('pack-target-stage').classList.add('hidden');
      $('pack-ceremony-title').textContent = pack.name;
      $('pack-ceremony-sub').textContent = pack.desc;

      const adBtn = $('btn-pack-ad-reroll');
      adBtn.classList.add('hidden');
      adBtn.textContent = '看广告重抽 · 与货架共用 1 次';

      this.renderShop();
      if (this.audio && this.audio.setAmbience) this.audio.setAmbience('ceremony');

      if (isAdReroll) {
        // Re-roll skips waiting on the sealed pack and immediately erupts into fresh cards
        $('pack-sealed-stage').classList.add('hidden');
        $('pack-reveal-stage').classList.remove('hidden');
        if (this.packCeremonyFX) this.packCeremonyFX.triggerTearBurst(packId);
        if (this.audio.playPackTear) this.audio.playPackTear(false);
        else if (this.audio.playSackBurst) this.audio.playSackBurst();
        this._renderPackRevealCards();
        return;
      }

      // Phase 1: Interactive Sealed Foil Booster Sachet / Arcane Rune Coffer Ceremony
      $('pack-reveal-stage').classList.add('hidden');
      $('pack-sealed-stage').classList.remove('hidden');
      const footer = modal.querySelector('.pack-footer');
      if (footer) footer.classList.add('is-sealed');

      if (this.packCeremonyFX) this.packCeremonyFX.startCharging(packId);
      if (this.audio.playPackCharge) this.audio.playPackCharge();
      else if (this.audio.playStampCharge) this.audio.playStampCharge();

      const env = $('pack-foil-envelope');
      const isHeroPack = packId === 'pack_hero';
      const hasJackpot = isHeroPack
        ? this.activePackState.instances.some((h) => h.tier === 'S' || h.tier === 'SSS')
        : this.activePackState.picks.some((ins) => ins.id === 'm_clone' || ins.id === 'm_red_seal');

      env.className = `v152-ceremony-pack ${isHeroPack ? 'hero-foil' : 'rune-coffer'} ${hasJackpot ? 'has-jackpot' : ''}`;
      env.innerHTML = isHeroPack ? `
        <div class="v152-cp-cap">
          <div class="v152-foil-crimp top"></div>
          <div class="v152-cp-cap-band"><span>${pack.count}选1 · 稀客招募</span></div>
        </div>
        <div class="v152-cp-seam" aria-hidden="true"></div>
        <div class="v152-cp-body">
          <div class="v152-foil-sheen" aria-hidden="true"></div>
          <div class="v152-cp-halo" aria-hidden="true"></div>
          <div class="v152-cp-vfx-fan" aria-hidden="true">
            <span class="cp-card left"></span>
            <span class="cp-card right"></span>
            <span class="cp-card center"><i>✦</i></span>
          </div>
          <div class="v152-cp-titles">
            <div class="v152-cp-name">${esc(pack.name)}</div>
            <div class="v152-cp-sub">${esc(pack.subtitle)}</div>
          </div>
          <div class="v152-cp-prompt">✦ 轻触或划开封口 ✦</div>
          <div class="v152-foil-crimp bottom"></div>
        </div>
      ` : `
        <div class="v152-cp-cap coffer-lid">
          <div class="v152-cp-cap-band"><span>${pack.count}选1 · 秘传铭文</span></div>
          <div class="v152-cp-wax-latch" aria-hidden="true">封</div>
        </div>
        <div class="v152-cp-seam arcane" aria-hidden="true"></div>
        <div class="v152-cp-body coffer-body">
          <div class="v152-foil-sheen arcane" aria-hidden="true"></div>
          <div class="v152-cp-halo arcane" aria-hidden="true"></div>
          <div class="v152-cp-vfx-sigil" aria-hidden="true">
            <span class="cp-ring outer"></span>
            <span class="cp-ring inner"></span>
            <span class="cp-core-gem"></span>
          </div>
          <div class="v152-cp-titles">
            <div class="v152-cp-name">${esc(pack.name)}</div>
            <div class="v152-cp-sub">${esc(pack.subtitle)}</div>
          </div>
          <div class="v152-cp-prompt">✦ 轻触启封铭文匣 ✦</div>
        </div>
      `;

      let swipeStartX = null;
      const doTear = () => {
        if (!this.activePackState || this.activePackState.torn) return;
        this.activePackState.torn = true;
        env.classList.add('tearing');
        modal.classList.remove('ceremony-shake');
        void modal.offsetWidth;
        modal.classList.add('ceremony-shake');

        if (this.packCeremonyFX) this.packCeremonyFX.triggerTearBurst(packId);
        if (this.audio.playPackTear) {
          this.audio.playPackTear(hasJackpot);
        } else {
          if (this.audio.playSlash) this.audio.playSlash();
          setTimeout(() => {
            if (this.audio.playSackBurst) this.audio.playSackBurst();
          }, 90);
        }

        setTimeout(() => {
          if (!this.activePackState) return;
          $('pack-sealed-stage').classList.add('hidden');
          $('pack-reveal-stage').classList.remove('hidden');
          if (footer) footer.classList.remove('is-sealed');
          this._renderPackRevealCards();
        }, 440);
      };

      env.onclick = () => doTear();
      env.onpointerdown = (e) => { swipeStartX = e.clientX; };
      env.onpointermove = (e) => {
        if (swipeStartX !== null && Math.abs(e.clientX - swipeStartX) > 36) {
          swipeStartX = null;
          doTear();
        }
      };
      env.onpointerup = () => { swipeStartX = null; };
    }

    _renderPackRevealCards() {
      const st = this.activePackState;
      if (!st) return;
      const modal = $('pack-ceremony-modal');
      const grid = $('pack-cards-grid');
      $('btn-pack-ad-reroll').classList.toggle('hidden', !this.canRerollShop());

      if (st.type === 'hero') {
        const instances = st.instances;
        grid.className = 'v14-modal-choices';
        grid.innerHTML = instances.map((h, i) => {
          const th = D.themeOf(h.theme);
          return `
            <div class="v14-shop-card v15-shop-3d v152-deal-card tier-border-${D.unitTierCls(h.tier)} ${h.tier === 'S' || h.tier === 'SSS' ? 'v15-idle-tilt v15-gentle-tilt' : ''}" data-pidx="${i}" style="--deal-delay:${i * 105}ms">
              ${renderCardTierOrnament(h.tier, 72, 92)}
              <div class="v14-shop-card-head">
                <span class="v14-tier tier-${D.unitTierCls(h.tier)}">${D.unitTierLabel(h.tier)}</span>
                <span class="v14-theme-pill" style="background:${th.bg};color:${th.color}">${th.short}</span>
                <span style="color:#ffd966;font-weight:900;font-size:15px;display:inline-flex;align-items:center;gap:2px;">${pxIcon('atk')}${h.atk}</span>
              </div>
              <div class="v14-pack-sprite-stage" data-unit="${h.unitId}"></div>
              <div class="v14-shop-card-name" style="text-align:center">${esc(h.shortName || this._plainName(h.name))}</div>
              <div class="v14-shop-card-desc">${esc(h.desc)}</div>
              ${this._renderHeroInscripPills(h, true)}
            </div>
          `;
        }).join('');
        grid.querySelectorAll('.v14-pack-sprite-stage').forEach((sp) => {
          if (this.sprites && this.sprites.createDomSprite) {
            sp.appendChild(this.sprites.createDomSprite(sp.dataset.unit, 'idle', 74));
          }
        });
        grid.querySelectorAll('[data-pidx]').forEach((el) => {
          this.bindInteractive3DTilt(el, 12, 10, !el.classList.contains('v15-idle-tilt'));
          el.onclick = () => {
            const chosen = instances[Number(el.dataset.pidx)];
            const pst = this.activePackState;
            this.run.roster.push(chosen);
            if (L && pst) L.onShopAction(this.run, {
              type: 'open_pack',
              packId: pst.packId,
              cost: pst.cost || 0,
              isAdReroll: Boolean(pst.isAdReroll),
              offeredIds: instances.map((h) => h.tplId || h.id),
              pickedId: chosen.tplId || chosen.id,
              abandoned: false
            });
            this.activePackState = null;
            if (this.packCeremonyFX) this.packCeremonyFX.stop();
            if (this.audio && this.audio.setAmbience) this.audio.setAmbience('tavern');
            modal.classList.add('hidden');
            if (this.audio.playSynergy) this.audio.playSynergy();
            if (this.tavernShopStage) this.tavernShopStage.triggerCelebrate('#7ef28a');
            this.toast(`已招募【${chosen.name}】加入牌组！`);
            this.renderShop();
          };
        });

        if (this.packCeremonyFX) {
          this.packCeremonyFX.startReveal(instances.map((h) => ({ tier: h.tier })));
        }
        instances.forEach((h, i) => {
          setTimeout(() => {
            if (!this.activePackState) return;
            if (this.audio.playCardReveal) this.audio.playCardReveal(h.tier, i);
            else if (h.tier === 'SSS' && this.audio.playCrit) this.audio.playCrit();
            else if (h.tier === 'S' && this.audio.playSynergy) this.audio.playSynergy();
            else if (this.audio.playChainDing) this.audio.playChainDing(i, false);
          }, i * 105 + 60);
        });
        if (window.MT.livingUI) window.MT.livingUI.rescan();
      this.startCardFxLoop();
      } else {
        const picks = st.picks;
        grid.className = 'v14-modal-choices cols-3';
        const insTier = (ins) => this._packInsTier(ins);
        grid.innerHTML = picks.map((ins, i) => {
          const t = insTier(ins);
          return `
            <div class="v14-shop-card v15-shop-3d v152-deal-card tier-border-${t}" data-pidx="${i}" style="--deal-delay:${i * 115}ms;align-items:center;text-align:center;padding:18px 16px;">
              ${renderCardTierOrnament(t, 64, 72)}
              <div class="v152-ins-float-stage">
                ${D.renderInscriptionSvg ? D.renderInscriptionSvg(ins, 'v152-ins-float-icon') : ''}
              </div>
              <div class="v14-shop-card-name" style="color:${ins.color};font-size:15.5px;">${esc(ins.name)}</div>
              <div class="v14-shop-card-desc">${esc(ins.desc)}</div>
            </div>
          `;
        }).join('');
        grid.querySelectorAll('[data-pidx]').forEach((el) => {
          this.bindInteractive3DTilt(el, 12, 10, true);
          el.onclick = () => this.selectInscriptionTarget(picks[Number(el.dataset.pidx)]);
        });
        if (this.packCeremonyFX) {
          this.packCeremonyFX.startReveal(picks.map((ins) => ({ tier: insTier(ins) })));
        }
        picks.forEach((ins, i) => {
          setTimeout(() => {
            if (!this.activePackState) return;
            if (this.audio.playCardReveal) this.audio.playCardReveal(insTier(ins), i);
            else if (this.audio.playChainDing) this.audio.playChainDing(i, insTier(ins) !== 'A');
          }, i * 115 + 60);
        });
        if (window.MT.livingUI) window.MT.livingUI.rescan();
      this.startCardFxLoop();
      }
    }

    _renderHeroInscripPills(h, isPack = false) {
      const insList = D.getHeroInscriptions ? D.getHeroInscriptions(h) : [];
      if (!insList.length) return '';
      return `<div class="v14-card-badges">${insList.map((ins) => `
        <span class="v14-inscrip-pill ins-slot-${esc(ins.slot)}" style="--ins-col:${ins.color}">
          ${D.renderInscriptionSvg ? D.renderInscriptionSvg(ins, 'v14-ins-pill-ico') : ''}
          <span>${esc(isPack ? (ins.chip || ins.short) : ins.short)}</span>
        </span>
      `).join('')}</div>`;
    }

    // Shared card face (battle hand + pack reveal): tier ornament, tier/theme/atk row,
    // sprite stage, name, perk line and inscription badges. Callers wrap it in
    // <div class="v14-card v14-card-tier-X">.
    // 卡面描述（金色数字：曜金刃 / 共鸣印放大的数字；previewIns = 刻印预览）docs/设计-铭文与传说.md 3.4
    _unitDescHtml(h, previewIns = null) {
      const txt = D.unitDescMarked ? D.unitDescMarked(h, previewIns) : (h.desc || '');
      return richText(txt).replace(/\uE000/g, '<b class="v14-gold-num">').replace(/\uE001/g, '</b>');
    }

    _frostVignette(h, look) {
      return window.MT.FrostArt?.portrait(h.tplId || h.id, look, h.tier) || '';
    }

    _unitCardInner(h, extraTop = '', opts = {}) {
      const theme = D.themeOf(h.theme);
      const grown = D.heroHasGrown(h);
      const isPack = Boolean(opts.packMode);
      const shortPerk = this.getShortPerk(h);
      const isPlain = !isPack && shortPerk === '无特殊效果';
      const perkText = isPack ? (h.desc || shortPerk) : shortPerk;
      // Target pickers also use packMode but keep their compact identity row.
      const scene = opts.artLook && this._frostVignette(h, opts.artLook);
      return `
            ${scene ? '' : renderCardTierOrnament(h.tier)}
            ${extraTop}
            <div class="v14-card-top">
              ${h.kind === 'starter' ? `<span class="v14-tier tier-base" title="基础卡：每打赢一个首领升 1 级">Lv${h.baseLv || 1}</span>` : `<span class="v14-tier tier-${D.unitTierCls(h.tier)}">${D.unitTierLabel(h.tier)}</span>`}
              <span class="v14-theme-pill" data-theme-id="${esc(h.theme || 'core')}" style="background:${theme.bg};color:${theme.color}">${theme.short}</span>
              <span class="v14-card-atk ${grown ? 'grown' : ''}">${pxIcon('atk')}${h.atk}</span>
            </div>
            <div class="v14-card-hero-stage">
              ${scene || `<div class="v14-card-sprite" data-unit="${h.unitId}"></div>`}
              ${h.isCurse ? '' : `<span class="v14-card-def" title="守值：上场时加进本回合护盾，Boss 出伤时先扣护盾再扣血">${pxIcon('shield')}${D.unitDefOf ? D.unitDefOf(h, isPack ? { chapter: this.run?.wave || 1 } : this.battle || { chapter: (this.run && (this.run.chapter || this.run.wave)) || 1 }) : (h.def || 0)}</span>`}
              <div class="v14-card-name">${esc(h.shortName || this._plainName(h.name))}</div>
            </div>
            <div class="v14-card-perk ${isPack ? 'is-full-desc' : ''} ${isPlain ? 'is-plain' : ''}"><span class="v14-perk-flow">${isPack && (h.desc || h.descTpl) ? this._unitDescHtml(h, opts.previewIns || null) : (perkText ? richText(perkText) : '')}</span></div>
            ${this._renderHeroInscripPills(h, isPack)}`;
    }

    // Non-unit card (relic, inscription) in the same frame as the battle hand card.
    _itemCardHtml({ tier, pill, pillColor = '#ece4d4', iconHtml, name, nameColor = '', perk, extra = '' }) {
      return `
        <div class="v14-card v14-card-tier-${tier} item-card">
          ${renderCardTierOrnament(tier)}
          <div class="v14-card-top">
            <span class="v14-tier tier-${tier}">${tier}</span>
            <span class="v14-theme-pill" style="background:rgba(16,12,10,0.8);color:${pillColor}">${pill}</span>
          </div>
          <div class="v14-card-hero-stage">
            ${iconHtml}
            <div class="v14-card-name" ${nameColor ? `style="color:${nameColor}"` : ''}>${esc(name)}</div>
          </div>
          <div class="v14-card-perk">${esc(perk)}</div>
          ${extra}
        </div>
      `;
    }

    // Settlement rows for the meta loop: today's first-run bonus and how far the
    // next unlock is. Call once per finished run, after the run shards are added.
    _metaSettleRows() {
      const rows = [];
      const daily = this.meta.claimDailyFirstRun ? this.meta.claimDailyFirstRun() : { shards: 0 };
      if (daily.shards > 0) {
        rows.push({ label: '今日首局奖励', sub: '每天第一局结束时发放', val: `+${daily.shards} 碎片`, cls: 'cyan' });
      }
      const next = this.meta.nextUnlock ? this.meta.nextUnlock() : null;
      if (next) {
        rows.push(next.ready
          ? { unlock: true, label: '可以解锁了', sub: `${next.kind === 'hero' ? '英雄' : '流派'} · ${this._plainName(next.name)} · ${next.cost} 宝珠`, val: '可解锁', cls: 'gold' }
          : { unlock: true, label: '下一个解锁', sub: `${next.kind === 'hero' ? '英雄' : '流派'} · ${this._plainName(next.name)} · ${next.cost} 宝珠`, val: `还差 ${next.missing} 宝珠`, cls: 'dim' });
      }
      return rows;
    }

    _packInsTier(ins) {
      if (ins && ins.tier) return ins.tier;
      return ins.id === 'm_clone' ? 'SSS' : (ins.id === 'm_red_seal' || ins.id === 'm_glass' ? 'S' : 'A');
    }

    // 只引用本局实际在队的队员和效果。展示使用条件，保留玩家的选牌空间。
    _recruitNote(h) {
      const roster = (this.run?.roster || []).filter(c => c && !c.isCurse);
      const effects = c => window.MT.V14_FX.effectsOf(c) || [];
      const own = effects(h);
      const has = action => own.some(e => e.action === action);
      const partner = action => roster.find(c => effects(c).some(e => e.action === action));
      const same = roster.filter(c => c.tplId === h.tplId).length;
      const kin = roster.filter(c => c.theme === h.theme).length;
      const label = same ? `队中已有 ${same} 张同名牌` : h.theme !== 'core'
        ? `${D.themeOf(h.theme).short} · 队中已有 ${kin} 人` : '通用 · 可跨流派';
      let usage = '';
      const routes = {
        u_frz_warden: '换掉叠冰，再让冻结牌出手',
        u_frz_chisel: '先叠冰，再派它冻结敌人',
        u_frz_wisp: '留手，让多段队友叠冰',
        u_poi_plaguerat: '换掉挂毒，留出上阵位',
        u_poi_apothecary: '留手叠毒，上阵补直伤',
        u_disc_recycler: '先换掉高攻牌，再取回来',
        u_disc_maelstrom: '抽牌堆将空时换牌洗牌',
        u_disc_mirror: '把最高攻队友留在手里',
        u_sac_imp: '上阵后连点它更换祭品',
        u_sac_bomber: '上阵后连点切换是否退场',
        u_sac_necro: '先腾空位，再让队友退场',
        u_bld_medic: '留手慢回，急救就上阵',
        u_bld_pact: '把主力放它左边吃双倍',
        u_hnd_bard: '留在手里，试试少派一人',
        u_hnd_ambusher: '留在手里，让主力站1号位',
        u_dic_astro: '把主力放在它左边',
        u_dic_rebound: '抛出反面越多，后劲越足'
      };
      if (routes[h.tplId]) usage = routes[h.tplId];
      else if (own.some(e => e.cond === 'slot==3 && vuln')) {
        const p = partner('易伤');
        usage = p ? `让${p.shortName}先挂易伤` : '先挂易伤，左侧 3 号位收尾';
      } else if (has('毒爆')) {
        const p = partner('挂毒');
        usage = p ? `先让${p.shortName}挂毒` : '先叠毒，再引爆';
      } else if (has('清冰')) usage = '清冰会让敌人恢复行动';
      else if (has('吞噬') && own.some(e => e.action === '吞噬' && e.cond === 'has_left')) usage = '右边放愿意牺牲的队员';
      else if (own.some(e => e.trigger === '被弃')) usage = '换掉这张牌能触发效果';
      else if (own.some(e => e.cond === 'in_hand')) usage = '留在手里也能生效';
      else if (own.some(e => e.cond === 'slot==2')) usage = '优先放在中间的 2 号位';
      else if (own.some(e => e.cond === 'slot==3')) usage = '放左侧 3 号位收尾';
      else if (own.some(e => e.cond === 'slot==1')) usage = '放右侧 1 号位先手';
      else if (has('挂毒') && partner('毒爆')) usage = `给${partner('毒爆').shortName}叠毒`;
      else if (has('叠冰') && partner('冻结')) usage = `帮${partner('冻结').shortName}攒冰霜`;
      else if (has('护盾')) usage = '留意首领来袭回合';
      else if (has('挂毒') && roster.some(c => c.tplId === 'st_app_poison')) usage = '先叠毒，再让沼泽婆添毒';
      else if (has('扣血') && partner('回血')) usage = `配${partner('回血').shortName}补血`;
      else if (has('扣血')) usage = '留意扣血后能否扛住来袭';
      else if (has('回血') && partner('扣血')) usage = `配${partner('扣血').shortName}补血`;
      else if (has('抛币') || has('掷骰')) usage = '看反面预估，留够护盾';
      else if (own.some(e => e.trigger === '自身退场')) usage = partner('吞噬') ? `让${partner('吞噬').shortName}吞掉它` : '找献祭或吞噬队友';
      // 金色行优先解释这名主将与新人的具体配合，第二行仍写队员的操作。
      const hero = this.run?.hero;
      const repeat = has('再动') || has('额外出手');
      let link = '';
      if (!same && !this.run?.isTutorial) switch (hero?.id) {
        case 'hero_01': if (repeat) link = '多次出手攒剑势'; break;
        case 'hero_02': if (has('护盾')) link = '敌人休整时攒盾'; break;
        case 'hero_03': if (own.some(e => e.trigger === '被弃')) link = '多两次换牌机会'; break;
        case 'hero_04': if (has('金币')) link = '为金币雨攒钱'; break;
        case 'hero_05': if (own.some(e => /empty/.test(e.cond))) link = '空位也能让琳恩出手'; break;
        case 'hero_06': if (h.tplId === 'u_core_recruit' && !hero.evoFx?.echoPick) link = '3号出手让2号再动'; break;
        case 'hero_07': if (has('毒爆') || has('吞毒')) link = has('毒爆') ? '开局就有毒可引爆' : '开局就有毒可吞'; break;
        case 'hero_08': if (repeat && !h.weaponRune) link = '多次触发战位兵纹'; break;
        case 'hero_09':
        case 'hero_10': {
          const item = this.run.relics.find(r => {
            const need = this._relicNeed(r);
            return need && own.some(need[1]);
          });
          if (item) link = `配合${item.shortName || this._plainName(item.name)}`;
          break;
        }
        case 'hero_11': if (has('扣血')) link = '红叶强化扣血一击'; break;
        case 'hero_12': if (has('掷运势')) link = '低点可用星骰重掷'; break;
      }
      return `<div class="pr-build-note"><b>${esc(link || label)}</b>${usage ? `<span>${esc(usage)}</span>` : ''}</div>`;
    }

    _prHeroFront(h) {
      const theme = D.themeOf(h.theme);
      return `<div class="v14-card v14-card-tier-${D.unitTierCls(h.tier)} pr-hero-card" style="--card-glow:${theme.bg}">${this._unitCardInner(h, '', { packMode: true, artLook: 'pack' })}</div>${this.run ? this._recruitNote(h) : ''}`;
    }

    _prInsFront(ins) {
      const t = this._packInsTier(ins);
      const slotMeta = (D.INSCRIPTION_SLOTS && D.INSCRIPTION_SLOTS[ins.slot]) || { name: '铭文', color: ins.color };
      return this._itemCardHtml({
        tier: t, pill: slotMeta.name, pillColor: slotMeta.color,
        iconHtml: `<div class="pr-ins-emblem">${D.renderInscriptionSvg ? D.renderInscriptionSvg(ins, 'item-card-ins-svg') : ''}</div>`,
        name: ins.short || this._plainName(ins.name), nameColor: ins.color,
        perk: String(ins.desc).replace(/^刻入(兵纹|魂印)槽：/, '').replace(/^一次性秘卷：/, '')
      });
    }

    _prUpgradeFront(u) {
      return this._itemCardHtml({
        tier: u.tier || 'A', pill: '队员强化', pillColor: u.color || '#7ef28a',
        iconHtml: `<div class="pr-slot-emblem"><img class="ace-upgrade" width="68" height="68" alt="" src="${MT.AceArt.upgrade(u.id)}"></div>`,
        name: u.name, nameColor: u.color || '#7ef28a',
        perk: u.desc
      });
    }

    _closePackRevealToShop() {
      this.activePackState = null;
      if (this.run) this.run.savedPack = null;
      if (this.packReveal) this.packReveal.close();
      if (this.audio && this.audio.setAmbience) this.audio.setAmbience('tavern');
      $('pack-ceremony-modal').classList.add('hidden');
    }

    _openPackReveal(isAdReroll) {
      const st = this.activePackState;
      const isHero = st.type === 'hero';
      const isUpgrade = st.type === 'upgrade';
      const cards = isHero
        ? st.instances.map((h) => ({ tier: D.unitTierCls(h.tier), label: D.unitTierLabel(h.tier), frontHtml: this._prHeroFront(h) }))
        : isUpgrade
        ? st.picks.map((u) => ({ tier: 'A', frontHtml: this._prUpgradeFront(u) }))
        : st.picks.map((ins) => ({ tier: this._packInsTier(ins), frontHtml: this._prInsFront(ins) }));
      if (this.audio && this.audio.setAmbience) this.audio.setAmbience('ceremony');
      if (!isHero && !isUpgrade && window.MT.tips) window.MT.tips.show('inscription', '<b>铭文匣</b>：先选一个铭文，再选一名队员把它刻上去。');
      this.packReveal.open({
        kind: isHero ? 'hero' : isUpgrade ? 'upgrade' : 'ins',
        title: st.pack.name,
        subtitle: isHero
          ? `${st.instances.length} 选 1 · 招募 1 名队员`
          : isUpgrade
          ? `${st.picks.length} 选 1 · 永久强化 1 名队员（可叠加）`
          : `${st.picks.length} 选 1 · 兵纹 / 魂印 / 秘卷`,
        pickHint: isHero ? '选择 1 名加入小队' : isUpgrade ? '选择 1 个强化词条，再选队员注入' : '选择 1 个铭文',
        cards,
        skipSeal: isAdReroll,
        reroll: this.canRerollShop() ? { onClick: () => this.handlePackAdReroll() } : null,
        abandonLabel: '放弃本包 · 返还 2G',
        onAbandon: () => {
          if (!this.activePackState) return;
          const pst = this.activePackState;
          if (L) L.onShopAction(this.run, {
            type: 'open_pack',
            packId: pst.packId,
            cost: pst.cost || 0,
            isAdReroll: Boolean(pst.isAdReroll),
            offeredIds: isHero ? st.instances.map((h) => h.tplId || h.id) : st.picks.map((x) => x.id),
            pickedId: null,
            abandoned: true
          });
          this.run.gold += 2;
          this._closePackRevealToShop();
          this._saveShopState();
          this.toast('放弃本包，返还 2G');
          this.renderShop();
        },
        onPick: (i) => {
          if (!this.activePackState) return false;
          if (isHero) {
            const chosen = st.instances[i];
            const pst = this.activePackState;
            this.run.roster.push(chosen);
            if (L && pst) L.onShopAction(this.run, {
              type: 'open_pack',
              packId: pst.packId,
              cost: pst.cost || 0,
              isAdReroll: Boolean(pst.isAdReroll),
              offeredIds: st.instances.map((h) => h.tplId || h.id),
              pickedId: chosen.tplId || chosen.id,
              abandoned: false
            });
            this._closePackRevealToShop();
            if (this.tavernShopStage) this.tavernShopStage.triggerCelebrate('#7ef28a');
            this.toast(`【${chosen.shortName || this._plainName(chosen.name)}】加入小队！`);
            this._saveShopState();
            this.renderShop();
            return true;
          }
          if (isUpgrade) {
            const chosen = st.picks[i];
            if (!chosen) return false;
            this.packReveal.hide();
            const modal = $('pack-ceremony-modal');
            modal.classList.remove('hidden', 'ceremony-shake');
            $('pack-sealed-stage').classList.add('hidden');
            $('pack-reveal-stage').classList.add('hidden');
            const footer = modal.querySelector('.pack-footer');
            if (footer) footer.classList.add('hidden');
            $('pack-ceremony-title').textContent = st.pack.name;
            $('pack-ceremony-sub').textContent = '';
            this.selectUnitUpgradeTarget(chosen);
            return true;
          }
          const ins = st.picks[i];
          if (D.isInscriptionUsable && !D.isInscriptionUsable(ins, this.run.roster, this.run.activeThemes, this.run)) {
            this.toast('当前小队不满足该秘卷施展条件');
            return false;
          }
          // reuse the existing target picker in the old ceremony modal
          this.packReveal.hide();
          const modal = $('pack-ceremony-modal');
          modal.classList.remove('hidden', 'ceremony-shake');
          $('pack-sealed-stage').classList.add('hidden');
          $('pack-reveal-stage').classList.add('hidden');
          const footer = modal.querySelector('.pack-footer');
          if (footer) footer.classList.add('hidden');
          $('pack-ceremony-title').textContent = st.pack.name;
          $('pack-ceremony-sub').textContent = '';
          this.selectInscriptionTarget(ins);
          return true;
        }
      });
      this.renderShop();
    }

    handlePackAdReroll() {
      const pack = this.activePackState;
      if (!pack || !this.canRerollShop()) return;
      if (this.packReveal && (this.packReveal.phase !== 'pick' || this.packReveal.busy)) return;
      this.playRewardedAd('重抽本包 · 与货架刷新共用本局 1 次机会', () => {
        this.run.adRerollLeft = 0;
        if (L) L.onAdReward(this.run, 'ad_pack_reroll', { phase: 'shop', wave: this.run.wave, round: null, detail: { packId: pack.packId } });
        this.openPack(pack.packId, true);
      }, () => this.canRerollShop() && this.activePackState === pack);
    }

    _finishInscriptionApply(ins, toastMsg, targetHeroId = null) {
      const pst = this.activePackState;
      if (L && pst) L.onShopAction(this.run, {
        type: 'open_pack',
        packId: pst.packId,
        cost: pst.cost || 0,
        isAdReroll: Boolean(pst.isAdReroll),
        offeredIds: (pst.picks || []).map((x) => x.id),
        pickedId: ins.id,
        targetHeroId,
        abandoned: false
      });
      this._packTargetStepBack = null;
      const cBtn = $('btn-pack-target-confirm');
      if (cBtn) cBtn.classList.add('hidden');
      this.activePackState = null;
      if (this.run) this.run.savedPack = null;
      if (this.packCeremonyFX) this.packCeremonyFX.stop();
      if (this.packReveal) this.packReveal.close();
      const pf = $('pack-ceremony-modal').querySelector('.pack-footer');
      if (pf) pf.classList.remove('hidden');
      if (this.audio && this.audio.setAmbience) this.audio.setAmbience('tavern');
      $('pack-ceremony-modal').classList.add('hidden');
      if (this.audio.playWaxSlam) this.audio.playWaxSlam();
      if (this.tavernShopStage) this.tavernShopStage.triggerCelebrate(ins.color || '#ffd966');
      if (toastMsg) this.toast(toastMsg);
      this._saveShopState();
      this.renderShop();
    }

    _updatePackTargetCount(grid) {
      let label = $('pack-target-count');
      if (!label) {
        label = document.createElement('span');
        label.id = 'pack-target-count';
        $('btn-pack-target-back').parentElement.appendChild(label);
      }
      const slots = grid.querySelectorAll('[data-slotidx]').length;
      const total = grid.querySelectorAll('[data-hidx]').length;
      label.textContent = grid.querySelector('button:enabled')
        ? `${total} 名队员${slots ? ` · ${slots} 个出战位` : ''}${grid.scrollHeight > grid.clientHeight ? ' · 上下滑动查看' : ''}`
        : '暂无可选目标，请返回重选';
    }

    selectUnitUpgradeTarget(mod) {
      if (!mod) return;
      if (this.activePackState) this.activePackState.chosenUpgrade = mod;
      this._saveShopState();
      $('pack-reveal-stage').classList.add('hidden');
      $('pack-target-stage').classList.remove('hidden');
      const roster = this.run.roster || [];
      const cBtn = $('btn-pack-target-confirm');
      const backBtn = $('btn-pack-target-back');
      if (cBtn) { cBtn.classList.add('hidden'); cBtn.disabled = false; cBtn.onclick = null; }
      if (backBtn) backBtn.textContent = '← 返回重选强化';
      this._packTargetStepBack = null;

      const tTitle = $('pack-target-title');
      const tGrid = $('pack-target-grid');
      tGrid.className = 'pack-target-cards';
      tTitle.innerHTML = `
        <div class="pack-target-head-row"><img class="ace-upgrade" alt="" width="32" height="32" src="${MT.AceArt.upgrade(mod.id)}"><span>选择 1 名队员永久注入 <b style="color:${mod.color}">【${esc(mod.name)} · ${esc(mod.short)}】</b></span></div>
        <div class="pack-target-sub">${esc(mod.desc)}</div>
      `;
      // 目标卡展示这次强化的前后数值，仅在临时副本上调用实际强化函数。
      const showUpgrade = h => {
        const fx = D.aggregateHeroUnitMods(h);
        if (mod.fx.atk) return `${h.atk}攻`;
        if (mod.fx.bloodCost) return `扣${fx.bloodCost}血 +${Math.round(fx.bloodPct * 100)}%`;
        if (mod.fx.mult) return `+${Number(fx.mult.toFixed(2))}×伤`;
        if (mod.fx.shield) return `+${fx.shield}盾`;
        if (mod.fx.knife) return `+${fx.knife}飞刀`;
        if (mod.fx.handSelfAtk) return `留手+${fx.handSelfAtk}攻`;
        if (mod.fx.poison) return `+${fx.poison}毒`;
        if (mod.fx.frost) return `+${fx.frost}冰`;
        return mod.short;
      };
      tGrid.innerHTML = roster.map((h, i) => {
        const theme = D.themeOf(h.theme);
        const copy = { ...h, unitMods:[...(h.unitMods || [])] };
        D.applyUnitUpgradeToHero(copy, mod.id);
        const tag = `<span class="pack-slot-tag upgrade-delta" title="${esc(D.formatHeroUnitMods(h))}">
          ${h.unitMods?.length ? `<small>已强化×${h.unitMods.length}</small>` : ''}
          ${esc(showUpgrade(h))} → <b>${esc(showUpgrade(copy))}</b>
        </span>`;
        return `
          <button type="button" class="v14-card v14-card-tier-${D.unitTierCls(h.tier)} pr-hero-card pack-target-card" data-hidx="${i}" style="--card-glow:${theme.bg}">
            ${this._unitCardInner(h, tag, { artLook: 'mini', packMode: true })}
          </button>
        `;
      }).join('');
      tGrid.scrollTop = 0;
      this._updatePackTargetCount(tGrid);
      this._mountPackTargetSprites(tGrid);
      tGrid.querySelectorAll('[data-hidx]').forEach((el) => {
        el.onclick = () => {
          const hero = roster[Number(el.dataset.hidx)];
          if (!hero) return;
          if (D.applyUnitUpgradeToHero) D.applyUnitUpgradeToHero(hero, mod.id);
          const pst = this.activePackState;
          if (L && pst) L.onShopAction(this.run, {
            type: 'open_pack',
            packId: pst.packId,
            cost: pst.cost || 0,
            isAdReroll: Boolean(pst.isAdReroll),
            offeredIds: (pst.picks || []).map((u) => u.id),
            pickedId: mod.id,
            targetHero: hero.shortName || hero.name,
            abandoned: false
          });
          $('pack-target-stage').classList.add('hidden');
          this._closePackRevealToShop();
          if (this.tavernShopStage) this.tavernShopStage.triggerCelebrate(mod.color || '#7ef28a');
          this.toast(`【${hero.shortName || this._plainName(hero.name)}】获得永久强化：${mod.name}（${mod.short}）！`);
          this._saveShopState();
          this.renderShop();
        };
      });
    }

    selectInscriptionTarget(ins) {
      if (D.isInscriptionUsable && !D.isInscriptionUsable(ins, this.run.roster, this.run.activeThemes, this.run)) {
        this.toast('当前小队不满足该铭文条件');
        return;
      }
      this.activePackState.chosenInscription = ins;
      this._saveShopState();
      $('pack-reveal-stage').classList.add('hidden');
      $('pack-target-stage').classList.remove('hidden');
      this._renderInscriptionTargetUI(ins);
    }

    _renderInscriptionTargetUI(ins) {
      const roster = this.run.roster || [];
      roster.forEach((h) => { if (D.normalizeHeroInscriptions) D.normalizeHeroInscriptions(h); });
      const slotMeta = (D.INSCRIPTION_SLOTS && D.INSCRIPTION_SLOTS[ins.slot]) || { name: '铭文', color: ins.color };
      const cBtn = $('btn-pack-target-confirm');
      const backBtn = $('btn-pack-target-back');
      if (cBtn) { cBtn.classList.add('hidden'); cBtn.disabled = false; cBtn.onclick = null; }
      if (backBtn) backBtn.textContent = '← 返回重选铭文';
      this._packTargetStepBack = null;

      let stepSrcIdx = null;
      const selectedSet = new Set();
      const activeThemes = Array.isArray(this.run.activeThemes) && this.run.activeThemes.length
        ? this.run.activeThemes
        : ['discard', 'shield', 'poison'];
      let convertTheme = activeThemes.find((th) => roster.some((h) => h.theme !== th)) || activeThemes[0];

      $('pack-target-grid').scrollTop = 0;
      const mountSprites = (container) => {
        this._updatePackTargetCount(container);
        this._mountPackTargetSprites(container);
      };

      const renderView = () => {
        const tTitle = $('pack-target-title');
        const tGrid = $('pack-target-grid');
        tGrid.className = 'pack-target-cards';
        const icoHtml = D.renderInscriptionSvg ? D.renderInscriptionSvg(ins, 'pack-target-head-ico') : '';

        // 1) Multi-select Scrolls: sc_drill (1~2 units +INS_NUM.drillAtk) & sc_dismiss (1~2 units -> +4G each)
        if (ins.id === 'sc_drill' || ins.id === 'sc_dismiss') {
          const isDismiss = ins.id === 'sc_dismiss';
          const maxPick = isDismiss ? Math.max(1, Math.min(2, roster.length - (D.MIN_DECK || 8))) : Math.min(2, roster.length);
          tTitle.innerHTML = `
            <div class="pack-target-head-row">${icoHtml}<span>选择 1~${maxPick} 名队员施展 <b style="color:${ins.color}">【${esc(ins.short)}】</b></span></div>
            <div class="pack-target-sub">${esc(ins.desc)}</div>
          `;
          tGrid.innerHTML = roster.map((h, i) => {
            const theme = D.themeOf(h.theme);
            const isSel = selectedSet.has(i);
            const tag = isSel
              ? `<span class="pack-slot-tag is-selected">${isDismiss ? '已选 · 遣散+4G' : `已选 · +${D.INS_NUM.drillAtk}攻`}</span>`
              : `<span class="pack-slot-tag is-open">${isDismiss ? '点选遣散' : '点选操练'}</span>`;
            return `
              <button type="button" class="v14-card v14-card-tier-${D.unitTierCls(h.tier)} pr-hero-card pack-target-card ${isSel ? 'is-picked' : ''}" data-hidx="${i}" style="--card-glow:${theme.bg}">
                ${this._unitCardInner(h, tag, { artLook: 'mini', packMode: true })}
              </button>
            `;
          }).join('');
          mountSprites(tGrid);
          tGrid.querySelectorAll('[data-hidx]').forEach((el) => {
            el.onclick = () => {
              const idx = Number(el.dataset.hidx);
              if (selectedSet.has(idx)) selectedSet.delete(idx);
              else {
                if (selectedSet.size >= maxPick) {
                  const first = selectedSet.values().next().value;
                  selectedSet.delete(first);
                }
                selectedSet.add(idx);
              }
              renderView();
            };
          });
          if (cBtn) {
            cBtn.classList.remove('hidden');
            cBtn.disabled = selectedSet.size === 0;
            cBtn.textContent = isDismiss
              ? `确认遣散 (${selectedSet.size}/${maxPick}人 · +${selectedSet.size * 4}G)`
              : `确认操练 (${selectedSet.size}/${maxPick}人 · 各+${D.INS_NUM.drillAtk}攻)`;
            cBtn.onclick = () => {
              if (selectedSet.size === 0) return;
              const idxs = Array.from(selectedSet).sort((a, b) => b - a);
              const names = idxs.slice().reverse().map((k) => roster[k] && (roster[k].shortName || this._plainName(roster[k].name))).filter(Boolean);
              const firstTargetId = roster[idxs[idxs.length - 1]] ? roster[idxs[idxs.length - 1]].tplId : null;
              if (isDismiss) {
                for (const k of idxs) roster.splice(k, 1);
                const gainGold = idxs.length * 4;
                this.run.gold += gainGold;
                this._finishInscriptionApply(ins, `遣散 ${names.join('、')} · 获得 +${gainGold}G！`, firstTargetId);
              } else {
                for (const k of idxs) if (roster[k]) roster[k].atk = (roster[k].atk || 0) + D.INS_NUM.drillAtk;
                this._finishInscriptionApply(ins, `操练完成：【${names.join('、')}】永久 +${D.INS_NUM.drillAtk} 攻击！`, firstTargetId);
              }
            };
          }
          return;
        }

        // 2) Theme Conversion Scroll: sc_convert
        if (ins.id === 'sc_convert') {
          const destTh = D.THEMES[convertTheme] || D.THEMES.core;
          tTitle.innerHTML = `
            <div class="pack-target-head-row">${icoHtml}<span>先选目标流派，再点 1 名其他流派队员 <b style="color:${ins.color}">【定向转职】</b></span></div>
            <div class="pack-target-sub">将其转职为【${esc(destTh.short)}】流派同品阶随机队员（C 阶转为 B 阶，保留攻击成长与双槽铭文）</div>
            <div class="pack-convert-bar">
              ${activeThemes.map((thId) => {
                const th = D.THEMES[thId] || D.THEMES.core;
                return `<button type="button" class="pack-th-pill ${thId === convertTheme ? 'active' : ''}" data-conv-th="${esc(thId)}" style="--th-col:${th.color};--th-bg:${th.bg}">转职【${esc(th.short)}】</button>`;
              }).join('')}
            </div>
          `;
          tTitle.querySelectorAll('[data-conv-th]').forEach((btn) => {
            btn.onclick = () => {
              convertTheme = btn.dataset.convTh;
              renderView();
            };
          });
          tGrid.innerHTML = roster.map((h, i) => {
            const theme = D.themeOf(h.theme);
            const ok = D.canConvertHeroToTheme ? D.canConvertHeroToTheme(h, convertTheme) : (h.theme !== convertTheme);
            const destTier = h.tier === 'C' ? 'B' : h.tier;
            const tag = ok
              ? `<span class="pack-slot-tag is-open">转职 · ${esc(destTh.short)} ${destTier}阶</span>`
              : `<span class="pack-slot-tag is-same">已是${esc(destTh.short)}</span>`;
            return `
              <button type="button" class="v14-card v14-card-tier-${D.unitTierCls(h.tier)} pr-hero-card pack-target-card ${ok ? '' : 'is-disabled'}" data-hidx="${i}" ${ok ? '' : 'disabled'} style="--card-glow:${theme.bg}">
                ${this._unitCardInner(h, tag, { artLook: 'mini', packMode: true })}
              </button>
            `;
          }).join('');
          mountSprites(tGrid);
          tGrid.querySelectorAll('[data-hidx]').forEach((el) => {
            if (el.disabled) return;
            el.onclick = () => {
              const h = roster[Number(el.dataset.hidx)];
              if (!h || h.theme === convertTheme) return;
              const oldName = h.shortName || this._plainName(h.name);
              const converted = D.convertHeroInstance ? D.convertHeroInstance(h, convertTheme) : null;
              if (!converted) return;
              const newName = converted.shortName || this._plainName(converted.name);
              this._finishInscriptionApply(ins, `✦ 转职成功：【${oldName}】转职为【${destTh.short} · ${newName}】！`, h.tplId);
            };
          });
          return;
        }

        // 3) Two-Step Pair Scrolls: sc_inherit (sacrifice -> recipient) & sc_rubbing (source -> empty-slot recipient)
        if (ins.id === 'sc_inherit' || ins.id === 'sc_rubbing') {
          const isInherit = ins.id === 'sc_inherit';
          tGrid.scrollTop = 0;
          if (stepSrcIdx === null) {
            if (backBtn) backBtn.textContent = '← 返回重选铭文';
            this._packTargetStepBack = null;
            const validRubSrcs = !isInherit && D.getRubbingSources ? new Set(D.getRubbingSources(roster).map((x) => x.uid)) : null;
            tTitle.innerHTML = `
              <div class="pack-target-head-row">${icoHtml}<span>第 1/2 步：${isInherit ? '选择传出功力并销毁的队员' : '选择提供铭文的源队员'} <b style="color:${ins.color}">【${esc(ins.short)}】</b></span></div>
              <div class="pack-target-sub">${esc(ins.desc)}</div>
            `;
            tGrid.innerHTML = roster.map((h, i) => {
              const theme = D.themeOf(h.theme);
              const ok = isInherit ? true : validRubSrcs.has(h.uid);
              const tag = isInherit
                ? `<span class="pack-slot-tag is-replace">传出 +${Math.ceil((h.atk || 0) * D.INS_NUM.inheritPct)}攻 · 销毁</span>`
                : ok
                ? `<span class="pack-slot-tag is-open">可拓印源</span>`
                : `<span class="pack-slot-tag is-same">无可拓印空槽目标</span>`;
              return `
                <button type="button" class="v14-card v14-card-tier-${D.unitTierCls(h.tier)} pr-hero-card pack-target-card ${ok ? '' : 'is-disabled'}" data-hidx="${i}" ${ok ? '' : 'disabled'} style="--card-glow:${theme.bg}">
                  ${this._unitCardInner(h, tag, { artLook: 'mini', packMode: true })}
                </button>
              `;
            }).join('');
            mountSprites(tGrid);
            tGrid.querySelectorAll('[data-hidx]').forEach((el) => {
              if (el.disabled) return;
              el.onclick = () => {
                stepSrcIdx = Number(el.dataset.hidx);
                renderView();
              };
            });
          } else {
            const src = roster[stepSrcIdx];
            if (!src) { stepSrcIdx = null; renderView(); return; }
            if (backBtn) backBtn.textContent = '← 重选第 1 步队员';
            this._packTargetStepBack = () => { stepSrcIdx = null; renderView(); return true; };
            const gain = Math.ceil((src.atk || 0) * D.INS_NUM.inheritPct);
            tTitle.innerHTML = `
              <div class="pack-target-head-row">${icoHtml}<span>第 2/2 步：${isInherit ? `销毁【${esc(src.shortName || src.name)}】，选择接收 +${gain} 永久攻击的队员` : `选择有空槽的队员，拓印【${esc(src.shortName || src.name)}】的铭文`}</span></div>
              <div class="pack-target-sub">点下方按钮可重选第 1 步队员</div>
            `;
            tGrid.innerHTML = roster.map((h, i) => {
              const theme = D.themeOf(h.theme);
              const isSrc = i === stepSrcIdx;
              const ok = !isSrc && (isInherit ? true : D.canRubFromTo(src, h));
              let tag = '';
              if (isSrc) {
                tag = `<span class="pack-slot-tag is-selected">${isInherit ? '传功源 · 将销毁' : '拓印源队员'}</span>`;
              } else if (isInherit) {
                tag = `<span class="pack-slot-tag is-open">继承 +${gain} 攻</span>`;
              } else if (ok) {
                const parts = [];
                if (src.weaponRune && !h.weaponRune && D.INSCRIPTION_MAP[src.weaponRune]) parts.push(D.INSCRIPTION_MAP[src.weaponRune].short);
                if (src.soulSeal && !h.soulSeal && D.INSCRIPTION_MAP[src.soulSeal]) parts.push(D.INSCRIPTION_MAP[src.soulSeal].short);
                tag = `<span class="pack-slot-tag is-open">拓印：${esc(parts.join('+'))}</span>`;
              } else {
                tag = `<span class="pack-slot-tag is-same">对应槽位已满</span>`;
              }
              return `
                <button type="button" class="v14-card v14-card-tier-${D.unitTierCls(h.tier)} pr-hero-card pack-target-card ${isSrc ? 'is-picked' : ''} ${ok ? '' : 'is-disabled'}" data-hidx="${i}" ${ok ? '' : 'disabled'} style="--card-glow:${theme.bg}">
                  ${this._unitCardInner(h, tag, { artLook: 'mini', packMode: true })}
                </button>
              `;
            }).join('');
            mountSprites(tGrid);
            tGrid.querySelectorAll('[data-hidx]').forEach((el) => {
              if (el.disabled) return;
              el.onclick = () => {
                const dstIdx = Number(el.dataset.hidx);
                const dst = roster[dstIdx];
                if (!dst || dstIdx === stepSrcIdx) return;
                if (isInherit) {
                  const srcName = src.shortName || this._plainName(src.name);
                  const dstName = dst.shortName || this._plainName(dst.name);
                  dst.atk = (dst.atk || 0) + gain;
                  roster.splice(stepSrcIdx, 1);
                  this._finishInscriptionApply(ins, `传功完成：【${srcName}】化功退隐，【${dstName}】永久 +${gain} 攻！`, dst.tplId);
                } else {
                  const copied = [];
                  if (src.weaponRune && !dst.weaponRune) {
                    D.equipWeaponRune(dst, src.weaponRune);
                    if (D.INSCRIPTION_MAP[src.weaponRune]) copied.push(D.INSCRIPTION_MAP[src.weaponRune].short);
                  }
                  if (src.soulSeal && !dst.soulSeal) {
                    D.equipSoulSeal(dst, src.soulSeal);
                    if (D.INSCRIPTION_MAP[src.soulSeal]) copied.push(D.INSCRIPTION_MAP[src.soulSeal].short);
                  }
                  this._finishInscriptionApply(ins, `拓印成功：【${dst.shortName || this._plainName(dst.name)}】习得 ${copied.join(' · ')}！`, dst.tplId);
                }
              };
            });
          }
          return;
        }

        // 4) Single-click Equipment (weapon / soul) & Single-click Scrolls (sc_banish / sc_mirror / sc_promote)
        const actionVerb = ins.slot === 'weapon' ? '刻入兵纹' : ins.slot === 'soul' ? '刻入魂印' : '施展秘卷';
        tTitle.innerHTML = `
          <div class="pack-target-head-row">${icoHtml}<span>选择 1 名队员${actionVerb} <b style="color:${ins.color || '#ffd966'}">【${esc(slotMeta.name)} · ${esc(ins.short || this._plainName(ins.name))}】</b></span></div>
          <div class="pack-target-sub">${esc(ins.desc || '')}</div>
        `;
        tGrid.innerHTML = roster.map((h, i) => {
          const theme = D.themeOf(h.theme);
          let disabled = false;
          let tag = '';
          if (ins.slot === 'weapon' || ins.slot === 'soul') {
            const weapon = ins.slot === 'weapon';
            const reason = D.inscriptionBlockReason(h, ins);
            const cur = D.getInscription(weapon ? h.weaponRune : h.soulSeal);
            disabled = Boolean(reason);
            if (reason) tag = `<span class="pack-slot-tag is-same">${esc(reason)}</span>`;
            else if (cur) tag = `<span class="pack-slot-tag is-replace">覆盖：${esc(cur.short)}</span>`;
            else tag = `<span class="pack-slot-tag is-open">${weapon ? '空兵纹槽' : '空魂印槽'}</span>`;
          } else if (ins.id === 'sc_promote') {
            if (D.canPromoteHero && D.canPromoteHero(h)) {
              tag = `<span class="pack-slot-tag is-open">${D.unitTierLabel(h.tier)} → ${D.unitTierLabel(D.PROMOTE_NEXT_TIER[h.tier])} (${esc(theme.short)})</span>`;
            } else {
              disabled = true;
              tag = `<span class="pack-slot-tag is-same">已至高阶</span>`;
            }
          } else if (ins.id === 'sc_banish' || ins.id === 'm_banish') {
            tag = `<span class="pack-slot-tag is-replace">驱逐离队</span>`;
          } else if (ins.id === 'sc_mirror' || ins.id === 'm_clone') {
            tag = `<span class="pack-slot-tag is-open">克隆（不带铭文）</span>`;
          } else if (ins.id === 'sc_fuse') {
            const mate = D.getFusePartner && D.getFusePartner(roster, h);
            if (mate) tag = `<span class="pack-slot-tag is-open">熔铸：${h.atk || 0}+${mate.atk || 0} 攻 · 升一档</span>`;
            else { disabled = true; tag = `<span class="pack-slot-tag is-same">没有同名队员</span>`; }
          }
          return `
            <button type="button" class="v14-card v14-card-tier-${D.unitTierCls(h.tier)} pr-hero-card pack-target-card ${disabled ? 'is-disabled' : ''}" data-hidx="${i}" ${disabled ? 'disabled' : ''} style="--card-glow:${theme.bg}">
              ${this._unitCardInner(h, tag, { artLook: 'mini', packMode: true, previewIns: (ins.id === 'w_solar' || ins.id === 's_resonance') ? ins.id : null })}
            </button>
          `;
        }).join('') + this._slotEngraveTargetsHtml(ins);
        mountSprites(tGrid);
        // 塞拉·刻位：把兵纹 / 魂印刻在出战位上
        tGrid.querySelectorAll('[data-slotidx]').forEach((el) => {
          if (el.disabled) return;
          el.onclick = () => {
            const si = Number(el.dataset.slotidx);
            const runes = this.run.slotRunes || [{}, {}, {}];
            const key = ins.slot === 'weapon' ? 'w' : 's';
            runes[si] = { ...(runes[si] || {}) };
            if (this._slotEngraveCap() <= 1) { runes[si] = {}; }
            runes[si][key] = ins.id;
            this.run.slotRunes = runes;
            this._finishInscriptionApply(ins, `已把 ${ins.short} 刻在 ${si + 1} 号出战位上！`, null);
          };
        });
        tGrid.querySelectorAll('[data-hidx]').forEach((el) => {
          if (el.disabled) return;
          el.onclick = () => {
            const idx = Number(el.dataset.hidx);
            const h = roster[idx];
            if (!h) return;
            const targetId = h.tplId || h.id;
            const hName = h.shortName || this._plainName(h.name);
            if (ins.slot === 'weapon' || ins.slot === 'soul') {
              D.equipInscriptionOnHero(h, ins);
              this._finishInscriptionApply(ins, `已为【${hName}】刻入 ${ins.short}！`, targetId);
            } else if (ins.id === 'sc_mirror' || ins.id === 'm_clone') {
              const mc = D.cloneHeroInstance(h);
              mc.atk = (mc.atk || 0) + D.INS_NUM.mirrorBonusAtk;
              roster.push(mc);
              this._finishInscriptionApply(ins, `已镜像克隆【${hName}】加入牌组（克隆体 +${D.INS_NUM.mirrorBonusAtk} 攻）！`, targetId);
            } else if (ins.id === 'sc_fuse') {
              const mate = D.fuseHeroes(roster, h);
              if (!mate) return;
              this._finishInscriptionApply(ins, `🔥 熔铸成功：两名【${hName}】合成一名，攻击 ${h.atk}，升为${D.unitTierLabel(h.tier)}！`, targetId);
            } else if (ins.id === 'sc_banish' || ins.id === 'm_banish') {
              roster.splice(idx, 1);
              this._finishInscriptionApply(ins, `已将【${hName}】驱逐离队！`, targetId);
            } else if (ins.id === 'sc_promote') {
              const promoted = D.promoteHeroInstance(h);
              const newName = promoted ? (promoted.shortName || this._plainName(promoted.name)) : (h.shortName || h.name);
              this._finishInscriptionApply(ins, `✦ 晋升成功：【${hName}】蜕变为${D.unitTierLabel(h.tier)}【${newName}】！`, h.tplId);
            }
          };
        });
      };

      renderView();
    }

    _mountPackTargetSprites(container) {
      window.MT.FrostArt?.mount(container);
      if (!this.sprites?.createDomSprite) return;
      container.querySelectorAll('.pack-target-card [data-unit]').forEach((sp) => {
        sp.appendChild(this.sprites.createDomSprite(sp.dataset.unit, 'idle', 56));
      });
    }

    // 莱拉 Ⅱ·挑牌：新摸到的牌里选 1 张烧进离场区
    _openPickDrawOverlay(cands) {
      return new Promise((resolve) => {
        const b = this.battle;
        if (!b || !cands || cands.length < 2) { resolve(); return; }
        const ov = document.createElement('div');
        ov.className = 'v14-pickdraw-overlay';
        ov.innerHTML = `<div class="v14-pickdraw-box"><div class="v14-pickdraw-title">挑牌 · 选 1 张移出手牌</div>
          <div class="v14-pickdraw-sub">选中的队员进入离场区，攻击力计入洗牌高潮。其余牌留在手里。</div>
          <div class="v14-pickdraw-grid">${cands.map((h, i) => {
            const th = D.themeOf(h.theme);
            return `<button type="button" class="v14-card v14-card-tier-${D.unitTierCls(h.tier)} pr-hero-card pack-target-card" data-pick="${i}" style="--card-glow:${th.bg}">${this._unitCardInner(h, `<span class="pack-slot-tag is-replace">${h.isCurse ? (h.unpurifiable ? '移入弃牌堆' : '净化') : '放入离场区'}</span>`, { artLook: 'mini', packMode: true })}</button>`;
          }).join('')}</div></div>`;
        ov.setAttribute('role', 'dialog');
        ov.setAttribute('aria-modal', 'true');
        ov.setAttribute('aria-label', '挑牌');
        this.stage.appendChild(ov);
        this._mountPackTargetSprites(ov);
        ov.querySelectorAll('[data-pick]').forEach((el) => {
          el.onclick = async () => {
            ov.remove();
            const snap = this.snapshotBattleHud();
            try {
              const card = cands[Number(el.dataset.pick)];
              const evs = E.resolvePickDraw(b, card, this.run.roster) || [];
              if (this.battleStage && evs.length) await this.battleStage.playEvents(evs, this.makePlayEventHooks(snap));
            } finally {
              if (this.battle === b) this.syncBattleUI();
              resolve();
            }
          };
        });
      });
    }

    // 出战位上的「可选择」卡：小恶魔（献祭手牌）、殉爆死士（退场 自身）
    _slotChoiceKind(h) {
      const effs = (window.MT.V14_FX && window.MT.V14_FX.effectsOf(h)) || [];
      if (effs.some((e) => e.action === '献祭' && String(e.param || '手牌').startsWith('手牌'))) return 'sac';
      if (effs.some((e) => e.action === '退场' && String(e.param) === '自身' && /choice/.test(e.cond || ''))) return 'exit';
      return null;
    }
    _hintSlotChoice(h) {
      const k = this._slotChoiceKind(h);
      if (k === 'sac') {
        const t = (this.battle.hand || []).find((x) => x.uid === h.sacTargetUid);
        this.toast(`祭品：${t ? `【${t.shortName || t.name}】` : '攻击最低的手牌'}（再点一下换祭品）`);
      } else if (k === 'exit') this.toast(`${h.battleChoice ? '这次不退场' : '出手 ×1.7 后退场'}（再点一下切换）`);
    }
    _cycleSlotChoice(h) {
      const k = this._slotChoiceKind(h);
      const b = this.battle;
      if (k === 'exit') {
        h.battleChoice = h.battleChoice ? 0 : 1;
        this.toast(h.battleChoice ? `【${h.shortName}】这次不退场（也不 ×1.7）` : `【${h.shortName}】出手 ×1.7 后退场`);
        if (this.audio && this.audio.playPickup) this.audio.playPickup();
        return true;
      }
      if (k === 'sac') {
        const slotted = new Set(b.slots.filter(Boolean).map((x) => x.uid));
        const pool = (b.hand || []).filter((x) => x && !x.isCurse && !slotted.has(x.uid) && x.uid !== h.uid);
        if (!pool.length) { this.toast('手里没有可献祭的队员'); return true; }
        const i = pool.findIndex((x) => x.uid === h.sacTargetUid);
        const next = pool[(i + 1) % pool.length];
        h.sacTargetUid = next.uid;
        this.toast(`祭品改为【${next.shortName || next.name}】（攻击 ${next.atk}）`);
        if (this.audio && this.audio.playPickup) this.audio.playPickup();
        return true;
      }
      return false;
    }

    _slotEngraveCap() {
      const fx = this.run && this.run.hero && this.run.hero.evoFx;
      return (fx && fx.slotEngrave) || 0;
    }

    // 塞拉·刻位：铭文目标里多出三个出战位
    _slotEngraveTargetsHtml(ins) {
      const cap = this._slotEngraveCap();
      if (!cap || !ins || (ins.slot !== 'weapon' && ins.slot !== 'soul')) return '';
      const runes = (this.run && this.run.slotRunes) || [{}, {}, {}];
      const key = ins.slot === 'weapon' ? 'w' : 's';
      return [2, 1, 0].map((si) => {
        const r = runes[si] || {};
        const cur = r[key] ? D.getInscription(r[key]) : null;
        const other = cap <= 1 ? (r.w || r.s) : null;
        const otherIns = other && other !== r[key] ? D.getInscription(other) : null;
        const same = cur && cur.id === ins.id;
        const tag = same ? '已刻此铭文' : cur ? `覆盖：${cur.short}` : otherIns ? `覆盖：${otherIns.short}` : '空刻位';
        return `
          <button type="button" class="v14-card pr-hero-card pack-target-card pack-slot-engrave ${same ? 'is-disabled' : ''}" data-slotidx="${si}" ${same ? 'disabled' : ''}>
            <div class="pack-slot-engrave-inner"><b>${si + 1} 号出战位</b><small>谁站这里谁享受</small>
              <span class="pack-slot-tag ${same ? 'is-same' : cur || otherIns ? 'is-replace' : 'is-open'}">${esc(tag)}</span></div>
          </button>`;
      }).join('');
    }

    _slotEmblemSvg(slotId, cls = 'v152-slot-emblem') {
      const map = {
        slot1: './assets/icons/slot_upgrade_1.png?v=2',
        slot2: './assets/icons/slot_upgrade_2.png?v=2',
        slot3: './assets/icons/slot_upgrade_3.png?v=2',
        hand:  './assets/icons/slot_upgrade_hand.png?v=2'
      };
      const src = map[slotId] || map.slot2;
      return `<img class="${cls}" src="${src}" alt="" loading="eager" decoding="async" style="image-rendering:pixelated;width:100%;height:100%;object-fit:contain;" />`;
    }

    _bossPatternChip(code, roundIdx) {
      const map = {
        heavy:  { label: '重击', cls: 'heavy' },
        charge: { label: '蓄力', cls: 'charge' },
        shield: { label: '加盾', cls: 'shield' },
        thorns: { label: '反伤', cls: 'thorns' },
        lock3:  { label: '封3号', cls: 'lock' }
      };
      const info = map[code] || { label: '重击', cls: 'heavy' };
      return `<span class="v152-pat-chip ${info.cls}"><b>${roundIdx + 1}回</b>${info.label}</span>`;
    }

    _slotLevelPreview(u, curLv) {
      const nextLv = curLv + 1;
      const curBonus = curLv - 1;
      const nextBonus = nextLv - 1;
      if (u.id === 'slot1') {
        return `当前 Lv.${curLv}（+${curBonus * 15}攻 / +${curBonus * 12}盾） → 升至 Lv.${nextLv}（+${nextBonus * 15}攻 / +${nextBonus * 12}盾）`;
      }
      if (u.id === 'slot2') {
        return `当前 Lv.${curLv}（+${curBonus * 28}攻） → 升至 Lv.${nextLv}（+${nextBonus * 28}攻）`;
      }
      if (u.id === 'slot3') {
        return `当前 Lv.${curLv}（+${(curBonus * 0.25).toFixed(2)}×） → 升至 Lv.${nextLv}（+${(nextBonus * 0.25).toFixed(2)}×）`;
      }
      return `当前 Lv.${curLv}（留手 +${curBonus * 6}永久攻） → 升至 Lv.${nextLv}（留手 +${nextBonus * 6}永久攻）`;
    }

    _shogunBubbleTailSvg() {
      return `<svg class="shg-bubble-tail" viewBox="0 0 20 14" width="20" height="14" shape-rendering="crispEdges" aria-hidden="true">
        <rect x="4" y="0" width="12" height="4" fill="#161820"/>
        <rect x="2" y="2" width="2" height="2" fill="#dfd8c8"/>
        <rect x="16" y="2" width="2" height="2" fill="#dfd8c8"/>
        <rect x="6" y="4" width="8" height="2" fill="#161820"/>
        <rect x="4" y="4" width="2" height="2" fill="#dfd8c8"/>
        <rect x="14" y="4" width="2" height="2" fill="#dfd8c8"/>
        <rect x="2" y="4" width="2" height="2" fill="#07060a"/>
        <rect x="16" y="4" width="2" height="2" fill="#07060a"/>
        <rect x="8" y="6" width="4" height="2" fill="#161820"/>
        <rect x="6" y="6" width="2" height="2" fill="#dfd8c8"/>
        <rect x="12" y="6" width="2" height="2" fill="#dfd8c8"/>
        <rect x="4" y="6" width="2" height="2" fill="#07060a"/>
        <rect x="14" y="6" width="2" height="2" fill="#07060a"/>
        <rect x="8" y="8" width="4" height="2" fill="#dfd8c8"/>
        <rect x="6" y="8" width="2" height="2" fill="#07060a"/>
        <rect x="12" y="8" width="2" height="2" fill="#07060a"/>
        <rect x="8" y="10" width="4" height="2" fill="#07060a"/>
      </svg>`;
    }

    _placeShogunBubble(tipEl, anchorSpec, preferredDir = 'above', opts = null) {
      if (!tipEl || !this.stage) return;
      const stageRect = this.stage.getBoundingClientRect();
      const scaleX = 1280 / Math.max(1, stageRect.width);
      const scaleY = 720 / Math.max(1, stageRect.height);

      let ax = 640;
      let aTop = 360;
      let aBot = 400;
      if (anchorSpec && typeof anchorSpec.getBoundingClientRect === 'function') {
        const r = anchorSpec.getBoundingClientRect();
        ax = ((r.left + r.right) * 0.5 - stageRect.left) * scaleX;
        aTop = (r.top - stageRect.top) * scaleY;
        aBot = (r.bottom - stageRect.top) * scaleY;
      } else if (anchorSpec && typeof anchorSpec.x === 'number') {
        ax = anchorSpec.x;
        aTop = anchorSpec.top !== undefined ? anchorSpec.top : 300;
        aBot = anchorSpec.bottom !== undefined ? anchorSpec.bottom : 420;
      }

      // 先套上气泡样式再测量宽高，避免第一次打开时按旧尺寸算错位置与箭头
      tipEl.classList.add('shg-pixel-bubble');
      tipEl.classList.toggle('shg-dir-above', preferredDir === 'above');
      tipEl.classList.toggle('shg-dir-below', preferredDir === 'below');
      tipEl.classList.toggle('shg-dir-left', preferredDir === 'left');

      if (tipEl.id === 'v14-card-tip') {
        const desc = tipEl.querySelector('.shg-bubble-desc');
        tipEl.classList.remove('has-scroll');
        if (desc) {
          desc.scrollTop = 0;
          tipEl.classList.toggle('has-scroll', desc.scrollHeight > desc.clientHeight + 1);
        }
      }
      const w = tipEl.offsetWidth || 340;
      const h = tipEl.offsetHeight || 168;
      const gap = (opts && typeof opts.gap === 'number') ? opts.gap : 14;
      const lockDir = Boolean(opts && opts.lockDir);
      const safeL = parseFloat(this.stage.style.getPropertyValue('--stage-safe-l')) || 0;
      const safeR = parseFloat(this.stage.style.getPropertyValue('--stage-safe-r')) || 0;
      const minX = 18 + safeL;
      const maxX = Math.max(minX, 1262 - safeR - w);
      let dir = preferredDir;
      let left = Math.round(Math.max(minX, Math.min(maxX, ax - w * 0.5)));
      let top = dir === 'below' ? Math.round(aBot + gap) : Math.round(aTop - h - gap);
      let arrowX = Math.round(Math.max(24, Math.min(w - 24, ax - left)));
      let arrowY = Math.round(h * 0.5);

      if (dir === 'left') {
        left = Math.round(Math.max(minX, Math.min(maxX, ax - w - gap)));
        const anchorMidY = (aTop + aBot) * 0.5;
        top = Math.round(Math.max(62, Math.min(480 - h, anchorMidY - h * 0.5)));
        arrowY = Math.round(Math.max(28, Math.min(h - 28, anchorMidY - top)));
      } else {
        if (!lockDir) {
          if (dir === 'above' && top < 46) {
            dir = 'below';
            top = Math.round(aBot + gap);
          } else if (dir === 'below' && top + h > 706) {
            dir = 'above';
            top = Math.max(46, Math.round(aTop - h - gap));
          }
        }
        top = Math.max(12, Math.min(712 - h, top));
      }

      tipEl.classList.add('shg-pixel-bubble');
      tipEl.classList.toggle('shg-dir-above', dir === 'above');
      tipEl.classList.toggle('shg-dir-below', dir === 'below');
      tipEl.classList.toggle('shg-dir-left', dir === 'left');
      tipEl.style.setProperty('left', `${left}px`, 'important');
      tipEl.style.setProperty('top', `${top}px`, 'important');
      tipEl.style.setProperty('right', 'auto', 'important');
      tipEl.style.setProperty('bottom', 'auto', 'important');
      tipEl.style.setProperty('transform', 'none', 'important');
      tipEl.style.setProperty('--tip-arrow-x', `${arrowX}px`);
      tipEl.style.setProperty('--tip-arrow-y', `${arrowY}px`);
    }

    closeShopInspector(keepRelic = false) {
      this.inspectedShopKey = null;
      if (!keepRelic) this.selectedRelicUid = null;
      const pop = $('shop-detail-popover');
      if (pop) {
        pop.classList.add('hidden');
        pop.innerHTML = '';
      }
      const insp = $('relic-inspect-bar');
      if (insp) insp.classList.add('hidden');
      document.querySelectorAll('#market-main-stage .is-inspected').forEach((el) => {
        el.classList.remove('is-inspected');
      });
      if (!keepRelic) {
        document.querySelectorAll('#top-relic-rack .is-sel, #top-relic-rack .pulse').forEach((el) => {
          el.classList.remove('is-sel', 'pulse');
        });
      }
    }

    // 商店看当前队员，招募看已装备秘宝。只对队员自身技能作匹配。
    _relicNeed(tpl) {
      return {
        r_duo_venomknife: ['飞刀', e => e.action === '飞刀'],
        r_duo_iceknife: ['飞刀', e => e.action === '飞刀'],
        r_retrig_scale: ['再动', e => ['再动', '额外出手'].includes(e.action)],
        r_duo_echodice: ['再动', e => ['再动', '额外出手'].includes(e.action)],
        r_disc_double: ['被弃技', e => e.trigger === '被弃'],
        r_duo_oldnew: ['被弃技', e => e.trigger === '被弃'],
        r_vuln_mult: ['易伤', e => e.action === '易伤'],
        r_l2_requiem: ['退场技', e => e.trigger === '自身退场'],
        r_l2_bulwark: ['额外护盾', e => e.action === '护盾']
      }[tpl.id];
    }

    _relicPartners(tpl, run) {
      const need = this._relicNeed(tpl);
      if (!need) return '';
      const [label, matches] = need;
      const names = [...new Set(run.roster.filter(c => c && window.MT.V14_FX.effectsOf(c).some(matches)).map(c => c.shortName))];
      return names.length
        ? `<div class="sdp-note ok">队员${label} · ${esc(names.slice(0, 2).join('、'))}${names.length > 2 ? '等' : ''}</div>`
        : `<div class="sdp-note warn">当前队员的技能里没有${label}，留意其他来源。</div>`;
    }

    inspectShopItem(key, anchorEl, spec) {
      // Tap #2 on the same selected card: fast-confirm if allowed
      if (this.inspectedShopKey === key) {
        if (spec.canConfirm) {
          spec.onConfirm();
        } else {
          this.toast(spec.disabledReason || '当前无法购买');
        }
        return;
      }

      // Close top relic strip so only one inspector is active at a time
      if (this.selectedRelicUid) {
        this.selectedRelicUid = null;
        const insp = $('relic-inspect-bar');
        if (insp) insp.classList.add('hidden');
        document.querySelectorAll('#top-relic-rack .pulse').forEach((el) => el.classList.remove('pulse'));
      }

      if (spec.canConfirm && spec.cost > 0 && !this.run.isTutorial) {
        const left = this.run.gold - spec.cost;
        const ledger = this.hasContract('c_compound_ledger');
        const interest = (gold, book) => D.interestOf(gold, this.run.hero, book).amount;
        const amount = interest(left, ledger || (key === 'contract' && this.shop.contractOffer?.tpl.id === 'c_compound_ledger'));
        const delta = amount - interest(this.run.gold, ledger);
        spec.extraHtml = (spec.extraHtml || '') + `<div class="sdp-note budget-note">买后余 ${left}G · 按此余额利息 ${amount}G${delta ? '（' + (delta > 0 ? '+' : '') + delta + 'G）' : ''}</div>`;
      }
      this.inspectedShopKey = key;
      document.querySelectorAll('#market-main-stage .is-inspected').forEach((el) => {
        el.classList.remove('is-inspected');
      });
      if (anchorEl) anchorEl.classList.add('is-inspected');

      const pop = $('shop-detail-popover');
      if (!pop) return;

      if (window.MT.SHOGUN_UI) {
        pop.innerHTML = `
          <div class="shg-bubble-head">
            ${spec.relicArt || ''}
            <div class="shg-bubble-title-row">
              <i class="shg-bubble-rule" aria-hidden="true"></i>
              <span class="shg-bubble-title">${esc(spec.title)}</span>
              <i class="shg-bubble-rule is-r" aria-hidden="true"></i>
            </div>
            ${spec.badgesHtml ? `<div class="shg-bubble-sub">${spec.badgesHtml}</div>` : ''}
          </div>
          <div class="shg-bubble-desc">${richText(spec.desc)}${renderKeywordNotes(spec.desc)}</div>
          ${spec.extraHtml ? `<div class="shg-bubble-extra">${spec.extraHtml}</div>` : ''}
          <div class="sdp-actions shg-bubble-actions">
            <button type="button" class="sdp-btn-cancel" id="sdp-btn-cancel">取消</button>
            <button type="button" class="sdp-btn-confirm ${spec.canConfirm ? '' : 'disabled'}" id="sdp-btn-confirm" ${spec.canConfirm ? '' : 'aria-disabled="true"'}>
              ${spec.canConfirm ? `${esc(spec.confirmLabel)} · ${spec.cost}G` : esc(spec.disabledReason)}
            </button>
          </div>
          ${this._shogunBubbleTailSvg()}
        `;
        pop.classList.remove('hidden');
        if (spec.relicArt) window.MT.FrostArt?.mount(pop);
        this._placeShogunBubble(pop, anchorEl, 'above', { lockDir: true });
      } else {
        pop.innerHTML = `
          <div class="sdp-head">
            <div class="sdp-icon-wrap">${spec.iconHtml}</div>
            <div class="sdp-head-text">
              <div class="sdp-badges">${spec.badgesHtml}</div>
              <div class="sdp-title">${esc(spec.title)}</div>
            </div>
            <div class="sdp-price-badge">${pxIcon('gold')}${spec.cost}G</div>
          </div>
          <div class="sdp-desc">${richText(spec.desc)}${renderKeywordNotes(spec.desc)}</div>
          ${spec.extraHtml ? `<div class="sdp-extra">${spec.extraHtml}</div>` : ''}
          <div class="sdp-actions">
            <button type="button" class="sdp-btn-cancel" id="sdp-btn-cancel">取消</button>
            <button type="button" class="sdp-btn-confirm ${spec.canConfirm ? '' : 'disabled'}" id="sdp-btn-confirm" ${spec.canConfirm ? '' : 'aria-disabled="true"'}>
              ${spec.canConfirm ? `${esc(spec.confirmLabel)} · ${spec.cost}G` : esc(spec.disabledReason)}
            </button>
          </div>
        `;

        pop.classList.remove('hidden');

        // Smart positioning inside the 1280x720 #stage coordinate space
        const stageRect = this.stage.getBoundingClientRect();
        const anchorRect = anchorEl.getBoundingClientRect();
        const scaleX = 1280 / Math.max(1, stageRect.width);
        const scaleY = 720 / Math.max(1, stageRect.height);

        const aLeft = (anchorRect.left - stageRect.left) * scaleX;
        const aRight = (anchorRect.right - stageRect.left) * scaleX;
        const aTop = (anchorRect.top - stageRect.top) * scaleY;
        const aCenterY = aTop + (anchorRect.height * scaleY) / 2;

        const popW = pop.offsetWidth || 356;
        const popH = pop.offsetHeight || 200;

        const MARKET_MIN_X = 472;
        const aCenterX = (aLeft + aRight) / 2;
        let left = aRight + 14;
        if (left + popW > 1258) {
          left = aLeft - popW - 14;
        }
        if (left < MARKET_MIN_X) {
          left = Math.max(MARKET_MIN_X, Math.min(1258 - popW, Math.round(aCenterX - popW / 2)));
        }
        let top = Math.round(aCenterY - popH / 2);
        if (left < aRight && left + popW > aLeft) {
          const belowTop = Math.round(aTop + (anchorRect.height * scaleY) + 10);
          const aboveTop = Math.round(aTop - popH - 10);
          top = (belowTop + popH <= 704) ? belowTop : Math.max(70, aboveTop);
        }
        top = Math.max(70, Math.min(704 - popH, top));

        pop.style.left = `${Math.round(left)}px`;
        pop.style.top = `${Math.round(top)}px`;
      }

      $('sdp-btn-cancel').onclick = (e) => {
        e.stopPropagation();
        this.closeShopInspector();
      };
      $('sdp-btn-confirm').onclick = (e) => {
        e.stopPropagation();
        if (spec.canConfirm) {
          spec.onConfirm();
        } else {
          this.toast(spec.disabledReason || '当前无法购买');
        }
      };
    }

    // Card / relic names are stored as "主题 档位 · 名字"; the shop shows the plain name.
    _plainName(n) {
      const s = String(n || '');
      const i = s.lastIndexOf('·');
      return i >= 0 ? s.slice(i + 1).trim() : s;
    }

    // ─── 备战营地 (between-wave camp): boss + squad on the left, one shop panel on the right ───
    renderShop() {
      this.closeShopInspector(true);
      const run = this.run;

      // 1. Top bar: chapter/stage progress, hero, relic rack, gold
      const nextStage = run.stage || 'boss';
      $('hud-wave').textContent = `第 ${run.wave} / ${run.maxWaves} 章 · ${nextStage === 'outpost' ? '前哨前' : '首领前'}`;
      $('hud-gold').textContent = `${run.gold}G`;
      const pipEl = $('camp-wave-pips');
      if (pipEl) {
        const pips = [];
        for (let w = 1; w <= run.maxWaves; w++) {
          const cls = w < run.wave ? 'done' : w === run.wave ? 'now' : '';
          pips.push(`<i class="${cls} ${w === run.maxWaves ? 'last' : ''}"></i>`);
        }
        pipEl.innerHTML = pips.join('');
      }
      const effHero = this.refreshEffectiveHero() || run.hero;
      const baseHero = this.meta.getHero(effHero.id) || effHero;
      const evoTier = effHero.evoTier || 1;
      const roman = evoTier >= 3 ? 'Ⅲ' : evoTier === 2 ? 'Ⅱ' : 'Ⅰ';
      const evos = Array.isArray(run.heroEvolutions) ? run.heroEvolutions : [];
      const shortHeroName = this._shortHeroLabel(baseHero.name || '');
      $('hud-hearts').innerHTML = `
        <div class="camp-hero-wrap">
          <button type="button" id="camp-hero-chip" class="camp-hero-chip ${evoTier >= 2 ? 'is-evolved' : ''}" title="点击查看主将词条与进化">
            <img class="camp-hero-ava" src="${esc(baseHero.portrait || '')}" alt="" style="object-position:${esc(baseHero.avatarPos || '50% 22%')};" />
            <span class="camp-hero-name">${esc(shortHeroName)}</span>
            <span class="camp-hero-tier ${evoTier >= 2 ? 'is-evolved' : ''}">${roman}</span>
          </button>
          <div id="camp-hero-popover" class="camp-hero-popover hidden">
            <div class="chp-head">
              <strong>${esc(baseHero.name || '')}</strong>
              <span>NO.${esc(baseHero.code || '01')} · ${roman}阶</span>
            </div>
            <div class="chp-sec">主将初始被动</div>
            <div class="chp-desc">${richText(baseHero.desc || '')}</div>
            ${evos.length > 0 ? `<div class="chp-sec">已觉醒进化</div>${this._evolutionRows(evos).map(ev => `
              <div class="chp-evo-row">
                <span class="chp-evo-tag">${ev.label}</span>
                <div><b>${esc(ev.name)}</b><p>${ev.detail}</p></div>
              </div>
            `).join('')}` : `<div class="chp-hint">击败第 2 / 5 章首领后可触发主将进化</div>`}
          </div>
        </div>
      `;
      const campChip = $('camp-hero-chip');
      if (campChip) {
        campChip.onclick = (ev) => {
          ev.stopPropagation();
          const pop = $('camp-hero-popover');
          if (pop) pop.classList.toggle('hidden');
        };
      }

      const maxSlots = run.maxRelicSlots || 5;
      if (run.relics.length >= maxSlots && window.MT.tips) window.MT.tips.show('rack_full', '秘宝栏满了：点顶部已装备的秘宝可以<b>出售</b>腾出位置。');
      const rack = $('top-relic-rack');
      const slotHtml = [];
      for (let i = 0; i < maxSlots; i++) {
        const r = run.relics[i];
        if (r) {
          const isSel = this.selectedRelicUid === r.uid;
          const liveStat = this.formatRelicLiveStat(r);
          const statTag = (liveStat && /[+×%\/]/.test(liveStat) && liveStat.length <= 6) ? `<span class="camp-rslot-stat">${esc(liveStat)}</span>` : '';
          slotHtml.push(`
            <button type="button" class="camp-rslot filled tier-${r.tier || 'A'} ${isSel ? 'is-sel' : ''}" data-ridx="${i}" title="${esc(this._plainName(r.name))}">
              ${this.renderSafeIconImg(r.icon, r.theme || 'core', 'camp-rslot-icon')}
              ${statTag}
            </button>
          `);
        } else {
          slotHtml.push(`<div class="camp-rslot empty" aria-label="空秘宝槽 ${i + 1}"><span>${i + 1}</span></div>`);
        }
      }
      rack.setAttribute('aria-label', `秘宝 ${run.relics.length}/${maxSlots}`);
      rack.innerHTML = `<div class="camp-rslots">${slotHtml.join('')}</div>`;
      rack.querySelectorAll('[data-ridx]').forEach((el) => {
        el.onclick = (e) => {
          e.stopPropagation();
          const r = run.relics[Number(el.dataset.ridx)];
          if (!r) return;
          if (this.selectedRelicUid === r.uid) {
            this.closeShopInspector();
            return;
          }
          this.closeShopInspector();
          this.selectedRelicUid = r.uid;
          if (this.audio && this.audio.playPickup) this.audio.playPickup();
          this.renderShop();
        };
      });

      const insp = $('relic-inspect-bar');
      if (insp) insp.classList.add('hidden');
      const selIdx = run.relics.findIndex((r) => r.uid === this.selectedRelicUid);
      if (selIdx >= 0) {
        const r = run.relics[selIdx];
        const th = D.themeOf(r.theme);
        const sellVal = Math.max(2, Math.floor(r.cost / 2));
        const liveStat = this.formatRelicLiveStat(r);
        const canLeft = selIdx > 0;
        const canRight = selIdx < run.relics.length - 1;
        const pop = $('shop-detail-popover');
        const anchorEl = rack.querySelector(`[data-ridx="${selIdx}"]`);
        if (pop && anchorEl) {
          this.inspectedShopKey = `owned:${r.uid}`;
          const badgesHtml = `<span class="v14-tier tier-${r.tier || 'A'}">${r.tier || 'A'}</span><span class="v152-theme-chip" style="color:${th.color};border-color:${th.color}66;background:${th.bg}">${th.short}</span>`;
          const extraHtml = liveStat ? `<div class="sdp-note ok">${/^当前/.test(liveStat) ? `<b>${esc(liveStat)}</b>` : `当前状态：<b>${esc(liveStat)}</b>`}</div>` : '';
          const moveBtns = [
            canLeft ? `<button type="button" class="sdp-btn-cancel" id="btn-r-left">← 左移</button>` : '',
            canRight ? `<button type="button" class="sdp-btn-cancel" id="btn-r-right">右移 →</button>` : '',
            (!canLeft && !canRight) ? `<button type="button" class="sdp-btn-cancel" id="btn-r-close">关闭</button>` : ''
          ].filter(Boolean).join('');
          pop.innerHTML = `
            <div class="shg-bubble-head">
              ${window.MT.FrostArt?.portrait(r.id, 'mini') || ''}
              <div class="shg-bubble-title-row">
                <i class="shg-bubble-rule" aria-hidden="true"></i>
                <span class="shg-bubble-title">${esc(this._plainName(r.name))}</span>
                <i class="shg-bubble-rule is-r" aria-hidden="true"></i>
              </div>
              <div class="shg-bubble-sub">${badgesHtml}</div>
            </div>
            <div class="shg-bubble-desc">${richText(r.desc)}${renderKeywordNotes(r.desc)}</div>
            ${extraHtml ? `<div class="shg-bubble-extra">${extraHtml}</div>` : ''}
            <div class="sdp-actions shg-bubble-actions is-owned-relic">
              ${moveBtns}
              <button type="button" class="sdp-btn-danger" id="btn-r-sell">出售 +${sellVal}G</button>
            </div>
            ${this._shogunBubbleTailSvg()}
          `;
          pop.classList.remove('hidden');
          window.MT.FrostArt?.mount(pop);
          this._placeShogunBubble(pop, anchorEl, 'below');

          if ($('btn-r-left')) $('btn-r-left').onclick = (ev) => {
            ev.stopPropagation();
            [run.relics[selIdx - 1], run.relics[selIdx]] = [run.relics[selIdx], run.relics[selIdx - 1]];
            this._saveShopState();
            this.renderShop();
          };
          if ($('btn-r-right')) $('btn-r-right').onclick = (ev) => {
            ev.stopPropagation();
            [run.relics[selIdx + 1], run.relics[selIdx]] = [run.relics[selIdx], run.relics[selIdx + 1]];
            this._saveShopState();
            this.renderShop();
          };
          if ($('btn-r-sell')) $('btn-r-sell').onclick = (ev) => {
            ev.stopPropagation();
            const sold = run.relics[selIdx];
            run.relics.splice(selIdx, 1);
            run.gold += sellVal;
            if (L && sold) L.onShopAction(this.run, {
              type: 'sell_relic',
              relicId: sold.id,
              gain: sellVal
            });
            this.closeShopInspector();
            if (this.tavernShopStage) this.tavernShopStage.triggerCelebrate('#ffd966');
            this._saveShopState();
            this.toast(`出售秘宝 +${sellVal}G`);
            this.renderShop();
          };
          if ($('btn-r-close')) $('btn-r-close').onclick = (ev) => {
            ev.stopPropagation();
            this.closeShopInspector();
          };
        }
      } else if (this.inspectedShopKey && this.inspectedShopKey.startsWith('owned:')) {
        this.closeShopInspector();
      }

      // 2. Next encounter (Outpost or Boss) + optional Skip Outpost button
      const nextBoss = D.getStageEncounter ? D.getStageEncounter(run.wave, nextStage, run.encounterSeq) : D.getWaveBoss(run.wave);
      const isNextOutpost = Boolean(nextBoss.isOutpost);
      const asc = this.meta.getAscension(run.ascension || 0);
      const nextBossHp = Math.round(nextBoss.maxHp * asc.hpMult);
      const nextBossAtk = D.enemyHitBase({ ...nextBoss, heavyDmg: Math.round(nextBoss.heavyDmg * asc.dmgMult) }, run.wave);
      const training = run.isTutorial && run.wave === 1;
      const traits = training ? [] : nextBoss.traits || [];
      const bountyGold = Math.max(1, nextBoss.reward + (run.hero.rewardDelta || 0));

      let bossTier = isNextOutpost ? 1 : (run.wave >= 7 ? 4 : run.wave >= 5 ? 3 : run.wave >= 3 ? 2 : 1);
      if (!isNextOutpost && asc.lv >= 3 && bossTier < 4) bossTier += 1;
      let bossAura = 'ember';
      if (bossTier === 4) bossAura = 'eclipse';
      else if (bossTier === 3) bossAura = nextBoss.id === 'b_boreal' ? 'frost' : 'inferno';
      else if (bossTier === 2) bossAura = 'blood';

      const bossEl = $('boss-bounty-panel');
      bossEl.className = `camp-boss tier-${bossTier} ${isNextOutpost ? 'is-outpost' : 'is-boss'}`;
      const humanTraitDesc = (tid) => {
        if (tid === 'fragile') return '低血高攻（面板已折算）';
        if (tid === 'thick') return '高血低攻（面板已折算）';
        return D.traitText(tid, { ...nextBoss, armor: Math.round((nextBoss.armor || 0) * asc.hpMult) });
      };
      const traitLines = traits.map((t) => {
        const tt = (D.ENEMY_TRAITS || {})[t];
        const isAffix = (nextBoss.affixes || []).includes(t) && !(nextBoss.baseTraits || []).includes(t);
        return tt ? `<div class="camp-boss-trait${isAffix ? ' is-affix' : ''}" style="--tc:${tt.color}"><b>${esc(tt.name)}</b>${isAffix ? '<em>词缀</em>' : ''}<span>${esc(humanTraitDesc(t))}</span></div>` : '';
      }).join('');
      const moves = training ? ['prep', 'heavy'] : nextBoss.cycle || nextBoss.pattern || ['prep', 'heavy'];
      const moveNames = moves.map(k => D.BOSS_ACTIONS[k]?.name || '重击').join(' → ');
      const advice = [
        [traits.includes('dodge'), '低攻先破闪避'],
        [traits.includes('execute'), '先回血防处决'],
        [traits.includes('armor'), '单次重击破铁皮'],
        [traits.includes('siege') || moves.includes('siege'), '尽量上满三人'],
        [moves.includes('weak'), '留盾防反击'],
        [moves.includes('thorns'), '少打多段防反刺'],
        [moves.includes('mark'), '高守站点名位'],
        [moves.includes('channel'), '读条时集中打'],
        [moves.includes('charge'), '蓄力时集中打'],
        [moves.includes('mirror'), '扰阵时反着排'],
        [moves.includes('multi'), '多带高守挡连斩'],
        [moves.includes('sweep'), '少留手防横扫'],
        [moves.includes('shield'), '魔盾出现先破盾'],
        [moves.includes('drain'), '护盾能防吸血']
      ].find(([matches]) => matches)?.[1] || '查看出招顺序';
      const moveLine = `<div class="camp-boss-trait is-move" style="--tc:#f2c97d"><b>循环</b><span>${esc(moveNames)}</span></div>`;
      // 仅在首领商店（当前场上站的就是首领本人）展示换首领按钮，点完文字与像素立绘同步切换！

      // 中间板子精简为低密度行动卡；特性、招式与本章首领详情改为点击右侧敌人后弹出查看
      bossEl.innerHTML = `
        <div class="camp-boss-head-row">
          <span class="camp-boss-stage-tag">第 ${run.wave} 章 · ${isNextOutpost ? '前哨' : '首领'}${asc.lv > 0 ? ` · 进阶${asc.lv}` : ''}</span>
          <span class="camp-boss-bounty-tag">赏金 <b>+${bountyGold}G</b></span>
        </div>
        <div class="camp-boss-name"><b>${esc(nextBoss.name)}</b><span class="camp-boss-peek-hint">${advice} ›</span></div>
        <div class="camp-boss-hp"><i></i><span class="cbh-l"><b>${nextBossHp.toLocaleString()}</b><small>HP</small></span><span class="cbh-r"><small>首击基数</small><b>${nextBossAtk}</b></span></div>
      `;
      const toggleCampBossDetail = (ev) => {
        if (ev) ev.stopPropagation();
        if (this.tavernShopStage) this.tavernShopStage.triggerBossRoar();
        if (this.audio && this.audio.playPickup) this.audio.playPickup();
        const pop = $('shop-detail-popover');
        const hit = $('camp-boss-hitbox') || bossEl;
        if (!pop) return;
        if (this.inspectedShopKey === 'camp_boss' && !pop.classList.contains('hidden')) {
          this.closeShopInspector();
          return;
        }
        this.closeShopInspector();
        this.inspectedShopKey = 'camp_boss';
        const detailBlocks = [];
        if (traitLines || moveLine) detailBlocks.push(`<div class="camp-boss-traits">${traitLines}${moveLine}</div>`);
        if (!detailBlocks.length) detailBlocks.push(`<div class="camp-boss-pop-empty">无特殊特性，仅使用普通攻击。</div>`);
        pop.innerHTML = `
          <div class="shg-bubble-head">
            <div class="shg-bubble-title-row">
              <i class="shg-bubble-rule" aria-hidden="true"></i>
              <span class="shg-bubble-title">${esc(nextBoss.name)}</span>
              <i class="shg-bubble-rule is-r" aria-hidden="true"></i>
            </div>
            <div class="camp-boss-pop-stats">
              <span class="cbp-role ${isNextOutpost ? 'is-outpost' : 'is-boss'}">${isNextOutpost ? '前哨' : '首领'}</span>
              <span class="cbp-stat"><small>生命</small><b>${nextBossHp.toLocaleString()}</b></span>
              <span class="cbp-stat"><small>首击基数</small><b>${nextBossAtk}</b></span>
            </div>
          </div>
          <div class="shg-bubble-desc camp-boss-pop-body">${detailBlocks.join('')}</div>
          <svg class="shg-bubble-tail" viewBox="0 0 20 14" shape-rendering="crispEdges" aria-hidden="true">
            <path d="M0 0 H20 V2 H18 V4 H16 V6 H14 V8 H12 V10 H10 V12 H8 V10 H6 V8 H4 V6 H2 V4 H0 Z" fill="#050408"/>
            <path d="M2 0 H18 V2 H16 V4 H14 V6 H12 V8 H10 V10 H8 V8 H6 V6 H4 V4 H2 Z" fill="#e6dcc6"/>
            <path d="M4 0 H16 V2 H14 V4 H12 V6 H10 V8 H8 V6 H6 V4 H4 Z" fill="#171923"/>
          </svg>
        `;
        pop.classList.remove('hidden');
        this._placeShogunBubble(pop, { x: 972, top: 145, bottom: 336 }, 'left', { lockDir: true, gap: 14 });
      };
      bossEl.onclick = toggleCampBossDetail;
      const bossHit = $('camp-boss-hitbox');
      if (bossHit) {
        bossHit.onclick = toggleCampBossDetail;
      }
      if (this.tavernShopStage && this.tavernShopStage.setScene) {
        const scene = this._getWaveScene(run.wave, bossTier);
        this.tavernShopStage.setScene({
          biome: (scene && scene.biome) || (run.wave % 3 === 0 ? 'ice' : run.wave % 2 === 0 ? 'dark' : 'default'),
          mapId: scene ? scene.mapId : null,
          weather: scene ? scene.weather : 'drizzle',
          bossUnitId: nextBoss.unitId,
          bossTier,
          isOutpost: isNextOutpost,
          aura: bossAura,
          roster: run.roster
        });
      }

      $('btn-shop-next').innerHTML = `
        <span class="camp-cta-k">${isNextOutpost ? '出战' : '挑战首领'}</span>
        <span class="camp-cta-arrow" aria-hidden="true">→</span>
      `;
      const skipBtn = $('btn-shop-skip');
      if (skipBtn) {
        if (isNextOutpost && !run.isTutorial) {
          const skipTag = D.resolveSkipTag(run);
          run.nextSkipTagId = skipTag.id;
          if (window.MT.tips) {
            window.MT.tips.show('skip_outpost_intro', '每章先打<b>前哨</b>再战<b>首领</b>：打前哨可多逛一次商店；跳过前哨则直接领奖励挑战首领。');
          }
          skipBtn.classList.remove('hidden');
          skipBtn.style.setProperty('--tag-col', (skipTag && skipTag.color) || '#ffd966');
          const skipTopLbl = (skipTag && skipTag.id === 'tag_cash') ? '跳过前哨 · 领钱备战' : '跳过前哨 · 直战首领';
          skipBtn.innerHTML = `
            <span class="camp-skip-top">${skipTopLbl}</span>
            <span class="camp-skip-sub">奖励：${esc(skipTag ? skipTag.short : '立即 +8G')}</span>
          `;
          skipBtn.onclick = () => this.skipOutpost();
        } else {
          skipBtn.classList.add('hidden');
          skipBtn.onclick = null;
        }
      }

      // 3. Squad: the units are drawn in the scene; DOM only adds hover tags + a header
      const themeCounts = {};
      for (const h of run.roster) {
        const k = h.theme || 'core';
        themeCounts[k] = (themeCounts[k] || 0) + 1;
      }
      const themeSummary = Object.entries(themeCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k, cnt]) => {
          const th = D.THEMES[k] || D.THEMES.core;
          return `<span style="color:${th.color}">${th.short} ${cnt}</span>`;
        }).join('');
      $('squad-ledger-strip').innerHTML = `
        <span class="camp-sec-title">小队 <b>${run.roster.length}</b> 人</span>
        <span class="camp-link">查看名册 →</span>
      `;
      const spots = (window.MT.TavernShopStage && window.MT.TavernShopStage.squadSpots) ? window.MT.TavernShopStage.squadSpots(run.roster.length) : [];
      $('squad-roam-zone').innerHTML = spots.map((sp, i) => {
        const h = run.roster[i];
        const buffed = h.atk > (h.baseAtk || h.atk);
        return `<div class="camp-hit tier-${D.unitTierCls(h.tier)} ${sp.back ? 'back' : ''}" style="left:${sp.x}px;top:${sp.y}px">
          <span class="camp-hit-tag">${this._frostVignette(h, 'mini')}<i class="camp-tier tier-${D.unitTierCls(h.tier)}">${D.unitTierLabel(h.tier)}</i>${esc(h.shortName || this._plainName(h.name))}<b class="${buffed ? 'up' : ''}">${h.atk}</b></span>
        </div>`;
      }).join('') + (run.roster.length > 10 ? `<div class="camp-more">+${run.roster.length - 10}</div>` : '');
      window.MT.FrostArt?.mount($('squad-roam-zone'));
      $('squad-roam-zone').querySelectorAll('.camp-hit').forEach((hit) => {
        hit.onclick = (e) => {
          e.stopPropagation();
          clearTimeout(this._campTagTimer);
          $('squad-roam-zone').querySelectorAll('.camp-hit.show').forEach((x) => x.classList.remove('show'));
          hit.classList.add('show');
          if (this.audio && this.audio.playPickup) this.audio.playPickup();
          this._campTagTimer = setTimeout(() => hit.classList.remove('show'), 2200);
        };
      });

      // 4. Shop header controls
      const adRerollBtn = $('btn-shop-ad-reroll');
      adRerollBtn.classList.toggle('hidden', !this.canRerollShop());
      adRerollBtn.textContent = '看广告刷新 · 与卡包共用 1 次';
      $('btn-shop-reroll').innerHTML = (this.shop && this.shop.freeRerollLeft > 0)
        ? `免费刷新 (${this.shop.freeRerollLeft}) <b>0G</b>`
        : `刷新 <b>${pxIcon('gold')}${this.shop.rerollCost}</b>`;

      const slotCrestMeta = {
        slot1: {
          glyph: `<rect x="4" y="2" width="8" height="2" fill="#c9e8ff"/><rect x="3" y="4" width="10" height="5" fill="#78b7ff"/><rect x="4" y="9" width="8" height="3" fill="#4f8ed6"/><rect x="6" y="12" width="4" height="2" fill="#3266a8"/><rect x="7" y="4" width="2" height="7" fill="#fff8e0"/><rect x="5" y="6" width="6" height="2" fill="#fff8e0"/>`
        },
        slot2: {
          glyph: `<rect x="11" y="2" width="3" height="3" fill="#fff6cc"/><rect x="9" y="4" width="3" height="3" fill="#ffe07a"/><rect x="7" y="6" width="3" height="3" fill="#ffd966"/><rect x="5" y="8" width="3" height="3" fill="#e5a935"/><rect x="3" y="8" width="2" height="2" fill="#ffd966"/><rect x="6" y="11" width="2" height="2" fill="#ffd966"/><rect x="3" y="11" width="3" height="3" fill="#8f5418"/><rect x="2" y="12" width="2" height="2" fill="#ffd966"/>`
        },
        slot3: {
          glyph: `<rect x="7" y="1" width="2" height="14" fill="#ff7b6b"/><rect x="1" y="7" width="14" height="2" fill="#ff7b6b"/><rect x="5" y="5" width="6" height="6" fill="#ffb8ad"/><rect x="6" y="6" width="4" height="4" fill="#fff6d6"/><rect x="3" y="3" width="2" height="2" fill="#ffd966"/><rect x="11" y="3" width="2" height="2" fill="#ffd966"/><rect x="3" y="11" width="2" height="2" fill="#ffd966"/><rect x="11" y="11" width="2" height="2" fill="#ffd966"/>`
        },
        hand: {
          glyph: `<rect x="3" y="4" width="6" height="9" fill="#3a8a4b"/><rect x="4" y="5" width="4" height="7" fill="#7ef28a"/><rect x="7" y="2" width="7" height="10" fill="#183822"/><rect x="8" y="3" width="5" height="8" fill="#a8ffb2"/><rect x="9" y="5" width="3" height="4" fill="#fff8d6"/>`
        }
      };

      // 5. Mixed Goods shelf (3 slots, or 4 with 扩充货架: ~70% Relic / ~30% single-buy Slot Upgrade)
      const goods = this.shop.goodsOffers || this.shop.relicOffers || [];
      const rRow = $('shop-relics-row');
      rRow.className = `camp-relics-row ${goods.length >= 4 ? 'cols-4' : ''}`;
      rRow.innerHTML = goods.map((o, idx) => {
        const cost = this.getGoodsOfferCost(o);
        const canAfford = run.gold >= cost;
        if (o.kind === 'slot') {
          const u = o.tpl;
          const lv = (run.slotLevels && run.slotLevels[u.id]) || 1;
          const mod = (o.modId && D.getSlotModById && D.getSlotModById(o.modId)) || null;
          const slotThemeMap = { slot1: 'shield', slot2: 'attack', slot3: 'blood', hand: 'attack' };
          const slotTheme = (mod && mod.theme) || slotThemeMap[u.id] || 'attack';
          const accentCol = (mod && mod.color) || u.color;
          const displayTitle = mod ? `${u.name} · ${mod.name}` : u.name;
          return `
            <button type="button" class="camp-relic camp-goods-slot tier-A ${o.sold ? 'sold' : ''} ${!o.sold && !canAfford ? 'poor' : ''}" data-buyg="${idx}" data-shop-inspect="goods:${idx}" data-pressable style="--tc:${accentCol};--slot-col:${u.color}" ${o.sold ? 'disabled' : ''}>
              <span class="relic-altar slot-altar">
                <canvas class="lv-fx" data-painter="relic" data-theme="${slotTheme}" data-tier="A" width="90" height="76" aria-hidden="true"></canvas>
                <span class="relic-icon">
                  ${this._slotEmblemSvg(u.id, 'relic-icon-img')}
                </span>
              </span>
              <span class="relic-plate">
                <span class="relic-meta-row">
                  <span class="relic-tier-pill slot-pill">站位强化</span>
                  <span class="slot-lv-inline">Lv.${lv} <b>→ ${lv + 1}</b></span>
                </span>
                <span class="relic-name">${esc(displayTitle)}</span>
                <span class="relic-foot">
                  <span class="camp-slot-cta ${o.sold ? 'sold' : canAfford ? '' : 'short'}">${o.sold ? '已购' : `${pxIcon('gold')}<b>${cost}</b>`}</span>
                </span>
              </span>
            </button>
          `;
        }
        const thKey = o.tpl.theme || 'core';
        const th = D.THEMES[thKey] || D.THEMES.core;
        let src = '';
        if (o.tpl.requiresSource) {
          const cnt = E.countThemeSources(run.roster, run.hero, o.tpl.requiresSource);
          const srcLabel = o.tpl.requiresSource === 'poison' ? '挂毒' : (o.tpl.requiresSource === 'frost' ? '挂冰' : th.short);
          src = `<span class="relic-src ${cnt === 0 ? 'warn' : 'ok'}">${cnt === 0 ? `缺${srcLabel}` : `${srcLabel}源 ${cnt}`}</span>`;
        }
        const halfBadge = o.halfPrice ? `<span class="relic-half-pill">半价</span>` : '';
        const priceHtml = o.sold
          ? '已购'
          : o.halfPrice
          ? `<s class="price-orig">${o.tpl.cost}</s>${pxIcon('gold')}<b>${cost}</b>`
          : `${pxIcon('gold')}<b>${cost}</b>`;
        return `
          <button type="button" class="camp-relic tier-${o.tpl.tier} ${o.sold ? 'sold' : ''} ${!o.sold && !canAfford ? 'poor' : ''}" data-buyg="${idx}" data-buyr="${idx}" data-shop-inspect="goods:${idx}" data-pressable ${o.sold ? 'disabled' : ''}>
            <span class="relic-altar">
              ${window.MT.FrostArt?.portrait(o.tpl.id, 'mini') || `<span class="relic-icon">${this.renderSafeIconImg(o.tpl.icon, thKey, 'relic-icon-img')}</span>`}
              ${halfBadge}
            </span>
            <span class="relic-plate">
              <span class="relic-meta-row">
                <span class="relic-tier-pill tier-${o.tpl.tier}">${o.tpl.tier}</span>
                <span class="relic-school" style="color:${th.color}">${th.short}</span>
                ${src}
              </span>
              <span class="relic-name">${esc(this._plainName(o.tpl.name))}</span>
              <span class="relic-foot">
                <span class="camp-slot-cta ${o.sold ? 'sold' : canAfford ? '' : 'short'}">${priceHtml}</span>
              </span>
            </span>
          </button>
        `;
      }).join('');
      window.MT.FrostArt?.mount(rRow);
      if (window.MT.livingUI) window.MT.livingUI.rescan();

      rRow.querySelectorAll('[data-buyg]').forEach((el) => {
        el.onclick = (e) => {
          e.stopPropagation();
          const idx = Number(el.dataset.buyg);
          const offer = goods[idx];
          if (!offer || offer.sold) return;
          const cost = this.getGoodsOfferCost(offer);
          const afford = run.gold >= cost;
          if (offer.kind === 'slot') {
            const u = offer.tpl;
            const lv = (run.slotLevels && run.slotLevels[u.id]) || 1;
            const mod = (offer.modId && D.getSlotModById && D.getSlotModById(offer.modId)) || null;
            const curSum = D.formatSlotModsSummary ? D.formatSlotModsSummary(run.slotMods, u.id, lv) : '';
            const extraNote = curSum
              ? `当前已叠加：${curSum}（本条将永久叠加其上，每回合稳定触发）`
              : `稀有站位强化：永久绑定于 ${u.name}，每回合稳定触发`;
            // 卡面只留名字/等级，原卡面上的升级预览收进详情弹窗
            const lvPreview = mod ? '' : String(u.short || this._slotLevelPreview(u, lv) || '').replace(/^升级\s*/, '');
            this.inspectShopItem(`goods:${idx}`, el, {
              iconHtml: this._slotEmblemSvg(u.id),
              badgesHtml: `<span class="v152-theme-chip" style="color:${u.color};border-color:${u.color}66;background:rgba(16,12,10,0.85)">稀有站位强化 · Lv.${lv} → Lv.${lv + 1}</span>`,
              title: mod ? `${u.name} · ${mod.name}` : u.name,
              cost,
              desc: mod ? mod.desc : u.desc,
              extraHtml: `${lvPreview && lvPreview !== u.desc ? `<div class="sdp-note">${richText(lvPreview)}</div>` : ''}<div class="sdp-note ok">${esc(extraNote)}</div>`,
              canConfirm: afford,
              confirmLabel: '确认强化',
              disabledReason: `金币不足 · 需 ${cost}G`,
              onConfirm: () => this.buyGoodsOffer(idx)
            });
            return;
          }
          const th = D.themeOf(offer.tpl.theme);
          const rackFull = run.relics.length >= run.maxRelicSlots;
          let extraHtml = this._relicPartners(offer.tpl, run);
          if (offer.halfPrice) {
            extraHtml += `<div class="sdp-note ok">✦ 半价券生效：原价 ${offer.tpl.cost}G → <b>${cost}G</b></div>`;
          }
          if (offer.tpl.requiresSource) {
            const cnt = E.countThemeSources(run.roster, run.hero, offer.tpl.requiresSource);
            const srcLabel = offer.tpl.requiresSource === 'poison' ? '挂毒' : (offer.tpl.requiresSource === 'frost' ? '挂冰' : th.short);
            extraHtml += `<div class="sdp-note ${cnt === 0 ? 'warn' : 'ok'}">队员、兵纹与主将的${srcLabel}来源 · <b>${cnt} 个</b></div>`;
          }
          if (rackFull) {
            extraHtml += `<div class="sdp-note warn">秘宝栏已满（${run.relics.length}/${run.maxRelicSlots}），可以先点顶部已装备的秘宝出售腾位。</div>`;
          }
          this.inspectShopItem(`goods:${idx}`, el, {
            relicArt: window.MT.FrostArt?.portrait(offer.tpl.id, 'mini'),
            iconHtml: this.renderSafeIconImg(offer.tpl.icon, offer.tpl.theme || 'core', 'sdp-icon-img'),
            badgesHtml: `<span class="v14-tier tier-${offer.tpl.tier}">${offer.tpl.tier}</span><span class="v152-theme-chip" style="color:${th.color};border-color:${th.color}66;background:${th.bg}">${th.short}</span>`,
            title: this._plainName(offer.tpl.name),
            cost,
            desc: offer.tpl.desc,
            extraHtml,
            canConfirm: !rackFull && afford,
            confirmLabel: '确认购入',
            disabledReason: rackFull ? `秘宝栏已满 (${run.relics.length}/${run.maxRelicSlots})` : `金币不足 · 需 ${cost}G`,
            onConfirm: () => this.buyGoodsOffer(idx)
          });
        };
      });

      // 6. Lower shelf: 2 random booster packs + Contract slot (Boss shops) / Status plaque (Outpost shops)
      const lower = $('shop-packs-row');
      lower.className = 'camp-lower';
      const packEmblemSvg = (kind) => kind === 'hero'
        ? `<svg class="camp-pack-svg" viewBox="0 0 88 88" fill="none" aria-hidden="true">
             <circle cx="44" cy="44" r="36" stroke="#f2dba2" stroke-opacity="0.28" stroke-width="1.2" stroke-dasharray="3 3"/>
             <circle cx="44" cy="44" r="29" fill="rgba(20,6,9,0.55)" stroke="#d4ae68" stroke-opacity="0.65" stroke-width="1.2"/>
             <g transform="rotate(-18 44 46)">
               <rect x="27" y="20" width="26" height="38" rx="2" fill="#2c0b12" stroke="#d4ae68" stroke-width="1.6"/>
               <rect x="30" y="23" width="20" height="32" rx="1" stroke="#f2dba2" stroke-opacity="0.35" stroke-width="1"/>
             </g>
             <g transform="rotate(18 44 46)">
               <rect x="35" y="20" width="26" height="38" rx="2" fill="#2c0b12" stroke="#d4ae68" stroke-width="1.6"/>
               <rect x="38" y="23" width="20" height="32" rx="1" stroke="#f2dba2" stroke-opacity="0.35" stroke-width="1"/>
             </g>
             <rect x="30" y="18" width="28" height="42" rx="2" fill="url(#pkHeroGold)" stroke="#14080a" stroke-width="1.5"/>
             <rect x="32.5" y="20.5" width="23" height="37" rx="1" fill="#3a0d16" stroke="#fff0c2" stroke-width="1.2"/>
             <path d="M44 26 L46.6 35.4 L55 39 L46.6 42.6 L44 52 L41.4 42.6 L33 39 L41.4 35.4 Z" fill="#ffe7a8" stroke="#5a1820" stroke-width="0.9"/>
             <circle cx="44" cy="39" r="2.2" fill="#fffaf0"/>
             <defs>
               <linearGradient id="pkHeroGold" x1="30" y1="18" x2="58" y2="60" gradientUnits="userSpaceOnUse">
                 <stop offset="0%" stop-color="#fff0c2"/><stop offset="50%" stop-color="#d4ae68"/><stop offset="100%" stop-color="#8a6228"/>
               </linearGradient>
             </defs>
           </svg>`
        : kind === 'upgrade'
        ? `<svg class="camp-pack-svg" viewBox="0 0 88 88" fill="none" aria-hidden="true">
             <circle cx="44" cy="44" r="35" stroke="#9bf5a8" stroke-opacity="0.34" stroke-width="1.2" stroke-dasharray="3 3"/>
             <circle cx="44" cy="44" r="27" fill="rgba(8,28,16,0.65)" stroke="#7ef28a" stroke-opacity="0.7" stroke-width="1.3"/>
             <path d="M44 16 L64 38 L53 38 L53 68 L35 68 L35 38 L24 38 Z" fill="#2c7a45" stroke="#e4ffea" stroke-width="1.6"/>
             <path d="M44 24 L56 37 L49 37 L49 62 L39 62 L39 37 L32 37 Z" fill="#7ef28a"/>
             <circle cx="44" cy="44" r="3" fill="#ffffff"/>
           </svg>`
        : `<svg class="camp-pack-svg" viewBox="0 0 88 88" fill="none" aria-hidden="true">
             <circle cx="44" cy="44" r="35" stroke="#d8beff" stroke-opacity="0.32" stroke-width="1.2" stroke-dasharray="2 3"/>
             <circle cx="44" cy="44" r="27" fill="rgba(16,8,34,0.62)" stroke="#e8c77e" stroke-opacity="0.7" stroke-width="1.3"/>
             <polygon points="44,12 68,44 44,76 20,44" fill="none" stroke="#e8c77e" stroke-opacity="0.5" stroke-width="1.2"/>
             <polygon points="44,18 64,44 44,70 24,44" fill="url(#pkInsPrism)" stroke="#fff0c2" stroke-width="1.5"/>
             <polygon points="44,25 56,44 44,63 32,44" fill="#231048" stroke="#d4b3ff" stroke-width="1.2"/>
             <polygon points="44,32 50,44 44,56 38,44" fill="#e8c77e"/>
             <circle cx="44" cy="44" r="3" fill="#ffffff"/>
             <defs>
               <linearGradient id="pkInsPrism" x1="24" y1="18" x2="64" y2="70" gradientUnits="userSpaceOnUse">
                 <stop offset="0%" stop-color="#e5ccff"/><stop offset="45%" stop-color="#7c4dff"/><stop offset="100%" stop-color="#2c125c"/>
               </linearGradient>
             </defs>
           </svg>`;

      // 商品已预抽。标价区和详情统一按本包实际选项数展示，包含主将与契约加成。
      const packChoiceCount = (po, p) => po.contents?.instances?.length || po.contents?.pickIds?.length
        || (p.count || 3) + (this.hasContract('c_thick_pack') ? 1 : 0);
      const packOffers = this.shop.packOffers || [];
      const contractOffer = this.shop.contractOffer;
      const ownedContracts = (run.contracts || []).map((cid) => (D.CONTRACTS || []).find((c) => c.id === cid)).filter(Boolean);
      let contractHtml = '';
      if (this.shop.isBossShop && contractOffer) {
        const c = contractOffer.tpl;
        const sold = Boolean(contractOffer.sold);
        const canAfford = run.gold >= c.cost;
        contractHtml = `
          <button type="button" class="camp-contract ${sold ? 'sold' : ''} ${!sold && !canAfford ? 'poor' : ''}" id="btn-shop-contract" data-shop-inspect="contract" data-pressable style="--c-col:${c.color};--tc:${c.color}" ${sold ? 'disabled' : ''}>
            <span class="camp-contract-altar">
              <span class="camp-contract-icon">
                ${this.renderSafeIconImg(c.icon, 'core', 'camp-contract-img')}
              </span>
            </span>
            <span class="camp-contract-plate">
              <span class="camp-contract-head">
                <span class="camp-contract-tag">首领契约</span>
                <span class="camp-contract-once">整局生效</span>
              </span>
              <span class="camp-contract-name">${esc(c.name)}</span>
              <span class="camp-contract-short">${esc(c.short)}</span>

              <span class="camp-contract-foot">
                <span class="camp-slot-cta ${sold ? 'sold' : canAfford ? '' : 'short'}">${sold ? '已签订' : `${pxIcon('gold')}<b>${c.cost}</b>`}</span>
              </span>
            </span>
          </button>
        `;
      } else {
        const allDone = this.shop.isBossShop;
        const hasOwned = ownedContracts.length > 0;
        contractHtml = `
          <div class="camp-contract camp-contract-locked">
            <span class="camp-contract-altar">
              <span class="camp-contract-seal" aria-hidden="true">
                <svg viewBox="0 0 48 48" fill="none">
                  <circle cx="24" cy="24" r="20" stroke="#d4ae68" stroke-opacity="0.42" stroke-width="1.5" stroke-dasharray="3 3"/>
                  <polygon points="24,8 38,24 24,40 10,24" fill="rgba(20,15,11,0.75)" stroke="#d4ae68" stroke-opacity="0.6" stroke-width="1.5"/>
                  <path d="M19 23v-3a5 5 0 0 1 10 0v3" stroke="#f2dba2" stroke-width="2" stroke-linecap="round"/>
                  <rect x="17" y="23" width="14" height="10" rx="1.5" fill="#2a1f16" stroke="#f2dba2" stroke-width="1.6"/>
                  <circle cx="24" cy="28" r="1.6" fill="#f2dba2"/>
                </svg>
              </span>
            </span>
            <span class="camp-contract-plate is-locked">
              <span class="camp-contract-head">
                <span class="camp-contract-tag is-dim">首领契约</span>
                <span class="camp-contract-once">${allDone ? '5 / 5 已签满' : hasOwned ? `已签 ${ownedContracts.length} 份` : '整局增益'}</span>
              </span>
              <span class="camp-contract-name">${allDone ? '全部契约生效中' : hasOwned ? '生效中的契约' : '永久经济契约'}</span>
              ${hasOwned ? `
                <span class="camp-ci-owned">
                  ${ownedContracts.map((oc) => `<span class="camp-ci-chip" style="border-color:${oc.color}77;color:${oc.color}">${esc(oc.name)}</span>`).join('')}
                </span>
              ` : `<span class="camp-contract-desc">每章一份，整局生效<br>未购买可留到下章</span>`}
              <span class="camp-contract-foot"><span class="camp-slot-cta sold">${allDone ? '已签满' : '击败首领后刷新'}</span></span>
            </span>
          </div>
        `;
      }

      lower.innerHTML = `
        <div class="camp-group packs">
          <div class="camp-packs">
            ${packOffers.map((po, pIdx) => {
              const p = D.PACKS.find((x) => x.id === po.packId) || D.PACKS[0];
              const c = this.getPackCost(p, po);
              const sold = Boolean(po.sold);
              const canAfford = run.gold >= c;
              const kind = p.kind === 'upgrade' ? 'upgrade' : p.kind === 'inscription' ? 'ins' : 'hero';
              const shownCount = packChoiceCount(po, p);
              return `
                <button type="button" class="camp-pack ${kind} ${p.size === 'big' ? 'is-big' : ''} ${po.free ? 'is-free' : ''} ${sold ? 'sold' : ''} ${!sold && !canAfford ? 'poor' : ''}" data-pack-idx="${pIdx}" data-pack="${p.id}" data-shop-inspect="pack:${pIdx}" data-pressable ${sold ? 'disabled' : ''}>
                  <span class="camp-pack-foil" aria-hidden="true">
                    <i class="camp-pack-crimp top"></i>
                    <span class="camp-pack-face">
                      <span class="camp-pack-emblem">${packEmblemSvg(kind)}</span>
                    </span>
                    <i class="camp-pack-sheen"></i>
                    <i class="camp-pack-crimp bottom"></i>
                  </span>
                  <span class="camp-pack-banner">
                    <span class="camp-pack-name">${esc(p.name)}</span>
                    <span class="camp-pack-count">${shownCount} 选 1</span>
                    <span class="camp-price ${sold ? 'sold' : canAfford ? '' : 'short'}">${sold ? '已购' : po.free ? '<b>免费</b>' : `${pxIcon('gold')}<b>${c}</b>`}</span>
                  </span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
        <div class="camp-group contract">
          ${contractHtml}
        </div>
      `;

      lower.querySelectorAll('[data-pack-idx]').forEach((el) => {
        el.onclick = (e) => {
          e.stopPropagation();
          const pIdx = Number(el.dataset.packIdx);
          const po = packOffers[pIdx];
          if (!po || po.sold) return;
          const p = D.PACKS.find((x) => x.id === po.packId);
          if (!p) return;
          const cost = this.getPackCost(p, po);
          const afford = run.gold >= cost;
          const isHeroPack = p.kind === 'hero';
          const isUpgradePack = p.kind === 'upgrade';
          const shownCount = packChoiceCount(po, p);
          const opening = isHeroPack && !run.isTutorial && run.wave === 1 && run.lastClearedStage === 'outpost'
            && run.activeThemes.every(k => po.contents?.instances?.some(h => h.theme === k));
          const extraHtml = po.free
            ? `<div class="sdp-note ok">✦ 本包可 <b>免费开启</b>，不会消耗金币。</div>`
            : isHeroPack
            ? `<div class="sdp-note ok">${opening ? '本包每派至少 1 名' : '本局流派'} · <b>${run.activeThemes.map((k) => (D.THEMES[k] && D.THEMES[k].short) || k).join(' / ')}</b></div>`
            : isUpgradePack
            ? `<div class="sdp-note ok">先选 1 个强化，再选 1 名队员。强化可叠加，不占铭文槽。</div>`
            : `<div class="sdp-note ok">${run.hero.inscriptionDiscount ? `英雄铭文折扣：原价 ${p.cost}G → ${cost}G` : `先选铭文或秘卷，再按提示选择目标。`}</div>`;
          this.inspectShopItem(`pack:${pIdx}`, el, {
            iconHtml: `<div class="sdp-vfx-badge ${isHeroPack ? 'hero-fan' : 'coffer-seal'}" aria-hidden="true"><span>${isHeroPack ? '✦' : isUpgradePack ? '▲' : '◆'}</span></div>`,
            badgesHtml: `<span class="v152-theme-chip" style="color:${p.accent};border-color:${p.accent}66;background:rgba(16,14,12,0.85)">${shownCount} 选 1</span>`,
            title: p.name,
            cost,
            desc: isHeroPack ? '招募 1 名队员加入牌组，有机会自带兵纹或魂印。'
              : isUpgradePack ? '永久强化 1 名队员。'
              : p.size === 'big' ? '用兵纹、魂印或秘卷强化小队，首张保底 S 或 SSS 阶。' : '通过铭文强化队员或调整牌组。',
            extraHtml,
            canConfirm: afford,
            confirmLabel: po.free ? '免费开启' : '开包',
            disabledReason: `金币不足 · 需 ${cost}G`,
            onConfirm: () => this.openPack(pIdx, false)
          });
        };
      });

      const cBtn = $('btn-shop-contract');
      if (cBtn && contractOffer && !contractOffer.sold) {
        cBtn.onclick = (e) => {
          e.stopPropagation();
          const c = contractOffer.tpl;
          const afford = run.gold >= c.cost;
          this.inspectShopItem('contract', cBtn, {
            iconHtml: this.renderSafeIconImg(c.icon, 'core', 'sdp-icon-img'),
            badgesHtml: `<span class="v152-theme-chip" style="color:${c.color};border-color:${c.color}66;background:rgba(16,14,12,0.85)">首领契约 · 限购 1 次</span>`,
            title: c.name,
            cost: c.cost,
            desc: c.desc,
            extraHtml: `<div class="sdp-note ok">本契约若暂不购买，将在后续首领商店持续保留直到签下。</div>`,
            canConfirm: afford,
            confirmLabel: '签订契约',
            disabledReason: `金币不足 · 需 ${c.cost}G`,
            onConfirm: () => this.buyContract()
          });
        };
      }

      if (window.MT.livingUI) window.MT.livingUI.rescan();
      this.startCardFxLoop();
    }

    startNextWaveBattle() {
      // 教程在同一练习队伍中继续第二战，保留刚买的秘宝和队员。
      if (this.run && this.run.isTutorial && this.tutorial) {
        this.tutorial.onSortie();
        return;
      }
      if (!this.run || this.run.phase !== 'shop') return;
      const { wave, stage = 'boss', encounterSeq } = this.run;
      const boss = stage === 'boss' ? D.getStageEncounter(wave, stage, encounterSeq) : null;
      this.transition.play(boss ? 'boss' : 'battle', () => this.startWaveBattle(wave, stage), boss);
    }

    skipOutpost() {
      if (!this.run || this.run.phase !== 'shop' || this.run.stage !== 'outpost' || this.run.isTutorial) return;
      const tag = D.resolveSkipTag(this.run);
      this.run.nextSkipTagId = null;
      this.closeShopInspector();
      const stayInShop = Boolean(tag && tag.id === 'tag_cash');
      if (tag) {
        if (tag.id === 'tag_cash') {
          this.run.gold += 8;
          this.toast('跳过前哨战 · 立即获得 +8G！可在当前商店消费后再【挑战首领】');
        } else {
          if (!Array.isArray(this.run.pendingSkipTags)) this.run.pendingSkipTags = [];
          this.run.pendingSkipTags.push(tag.id);
          this.toast(`跳过前哨战 · 获得【${tag.name}】（${tag.short}）！直面本章首领`);
        }
        if (L) L.onShopAction(this.run, { type: 'skip_outpost', chapter: this.run.wave, tagId: tag.id });
      }
      this.run.stage = 'boss';
      if (stayInShop) {
        if (this.audio && this.audio.playPickup) this.audio.playPickup();
        this._saveShopState();
        this.renderShop();
        return;
      }
      this.run.savedShop = null;
      this.run.savedPack = null;
      this.meta.saveActiveRun(this.run);
      this.startNextWaveBattle();
    }

    // ─── tutorial level ────────────────────────────────────────────────
    startTutorialRun() {
      if (!this.tutorial) { this.openPrepHall(); return; }
      this._pendingTutorial = true;
      this.startNewRun('hero_01', false);
      this.tutorial.begin();
    }

    // 第一场练习固定斥候、剑客、鼓手、盾卫与换牌学徒。
    _tutorialDrawPile(roster) {
      const take = (id) => {
        const i = roster.findIndex((h) => h.id === id && !used.has(h.uid));
        if (i < 0) return null;
        used.add(roster[i].uid);
        return roster[i];
      };
      const used = new Set();
      // drawToHandSize pops from the end, so the first hand is the last six
      const firstApp = (roster.find((h) => /^st_app_/.test(h.id)) || {}).id || 'st_blade';
      const firstHand = ['st_blade', 'st_drummer', 'st_scout', 'st_guard', 'st_blade', firstApp].map(take).filter(Boolean);
      const rest = roster.filter((h) => !used.has(h.uid));
      return [...rest, ...firstHand];
    }

    endTutorial(completed) {
      if (this.tutorial) this.tutorial.end();
      if (this.packReveal) this.packReveal.close();
      this.activePackState = null;
      this._closePayoutModal();
      this.closeShopInspector();
      let reward = { shards: 0 };
      if (completed) reward = this.meta.completeTutorial(10);
      else this.meta.skipTutorial();
      this.run = null;
      this.battle = null;
      this.openPrepHall();
      if (reward.shards > 0) {
        this.toast(`教程完成 +${reward.shards} 宝珠碎片${reward.mergedOrbs > 0 ? `（合成 +${reward.mergedOrbs} 宝珠）` : ''}`);
      }
      const next = this.meta.nextUnlock ? this.meta.nextUnlock() : null;
      if (next && next.ready && window.MT.tips) {
        window.MT.tips.show('can_unlock', `宝珠够了！可以解锁<b>${esc(this._plainName(next.name))}</b>（${next.cost} 宝珠）。`);
      }
    }

    _stopLiveDomPortraits() {
      if (this._livePortraitRaf) {
        cancelAnimationFrame(this._livePortraitRaf);
        this._livePortraitRaf = 0;
      }
      this._livePortraitEntries = [];
    }

    _stopModalLivePortraits() {
      if (this._modalPortraitRaf) {
        cancelAnimationFrame(this._modalPortraitRaf);
        this._modalPortraitRaf = 0;
      }
      this._modalPortraitEntries = [];
    }

    _triggerLivePortraitAttack(canvas) {
      if (!canvas) return;
      const entry = (this._livePortraitEntries || []).find((e) => e.canvas === canvas)
        || (this._modalPortraitEntries || []).find((e) => e.canvas === canvas);
      if (!entry) return;
      const sprites = this.sprites;
      const kit = sprites && sprites.initKit && sprites.initKit();
      const clip = kit && kit.unit(entry.unitId, 'attack');
      if (!clip) return;
      const play = () => {
        if (!canvas.isConnected) return;
        entry.anim = 'attack';
        entry.animT = 0;
        this._drawLivePortraitEntry(entry, performance.now() / 1000);
      };
      const key = entry.unitId + ':attack';
      if (sprites.duelystImages.has(key)) return play();
      kit.image(clip).then(img => {
        sprites.duelystImages.set(key, img);
        play();
      }).catch(() => {});
    }

    _drawLivePortraitEntry(entry, nowSec) {
      const { canvas, ctx, unitId, flipX, phase } = entry;
      if (!canvas || !canvas.isConnected || !ctx || !this.sprites) return false;
      const cw = canvas.width;
      const ch = canvas.height;
      let dc = null;
      let cell = null;
      if (entry.anim === 'attack' && this.sprites.getDuelystClip) {
        const atkDc = this.sprites.getDuelystClip(unitId, 'attack');
        if (atkDc && atkDc.clip && atkDc.img) {
          const frameCount = atkDc.clip.count || (atkDc.clip.frames && atkDc.clip.frames.length) || 8;
          const durSec = frameCount * (atkDc.clip.ms || 1000 / (atkDc.clip.fps || 12)) / 1000;
          if (entry.animT < durSec) {
            dc = atkDc;
            cell = atkDc.kit.frame(atkDc.clip, entry.animT * 1000, { loop: false });
          } else {
            entry.anim = 'idle';
            entry.animT = 0;
          }
        } else {
          entry.anim = 'idle';
          entry.animT = 0;
        }
      }
      if (!dc && this.sprites.getDuelystClip) {
        dc = this.sprites.getDuelystClip(unitId, 'idle');
        if (dc && dc.clip && dc.img) {
          cell = dc.kit.frame(dc.clip, (nowSec + phase) * 1000, { loop: true });
        }
      }
      if (dc && dc.img && cell) {
        ctx.clearRect(0, 0, cw, ch);
        if (canvas.classList.contains('v18-live-canvas')) {
          const idle = entry.anim === 'attack' ? this.sprites.getDuelystClip(unitId, 'idle') : null;
          MT.AceArt.drawUnit(ctx, dc, cell, cw/2, ch-4, cw-6, ch-20, flipX, idle?.img ? idle : null);
          return true;
        }
        const fit = Math.min((cw - 8) / cell.width, (ch - 6) / cell.height);
        const dw = Math.max(1, Math.round(cell.width * fit));
        const dh = Math.max(1, Math.round(cell.height * fit));
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        if (flipX) {
          ctx.translate(cw, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(dc.img, cell.sx, cell.sy, cell.width, cell.height, Math.round((cw - dw) / 2), Math.round(ch - dh - 3), dw, dh);
        ctx.restore();
      }
      return true;
    }

    _startLiveDomPortraits(root) {
      this._stopLiveDomPortraits();
      if (!root || !this.sprites) return;
      const canvases = root.querySelectorAll('canvas[data-live-unit]');
      if (!canvases.length) return;
      const kit = this.sprites.initKit ? this.sprites.initKit() : null;
      const entries = [];
      canvases.forEach((canvas, idx) => {
        const unitId = canvas.dataset.liveUnit;
        if (!unitId) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const entry = {
          canvas,
          ctx,
          unitId,
          flipX: canvas.dataset.liveFlip === '1',
          phase: parseFloat(canvas.dataset.livePhase || String(idx * 0.37)) || 0,
          anim: 'idle',
          animT: 0
        };
        entries.push(entry);
        // Lazy-load idle & attack sheets
        ['idle', 'attack'].forEach((a) => {
          const clip = kit && kit.unit(unitId, a);
          if (clip && (!this.sprites.duelystImages || !this.sprites.duelystImages.has(`${unitId}:${a}`))) {
            kit.image(clip).then((img) => {
              if (this.sprites.duelystImages) this.sprites.duelystImages.set(`${unitId}:${a}`, img);
            }).catch(() => {});
          }
        });
      });
      this._livePortraitEntries = entries;
      let lastTs = performance.now();
      let acc = 0;
      const tick = (now) => {
        if (!this._livePortraitEntries.length) { this._livePortraitRaf = 0; return; }
        const dt = Math.min(0.08, (now - lastTs) / 1000);
        lastTs = now;
        acc += dt;
        if (acc >= 0.048) { // crisp ~20fps pixel-art animation cadence
          const stepDt = acc;
          acc = 0;
          const nowSec = now / 1000;
          let alive = 0;
          for (const e of this._livePortraitEntries) {
            if (e.anim === 'attack') e.animT += stepDt;
            if (this._drawLivePortraitEntry(e, nowSec)) alive++;
          }
          if (!alive) {
            this._stopLiveDomPortraits();
            return;
          }
        }
        this._livePortraitRaf = requestAnimationFrame(tick);
      };
      // Paint frame 0 immediately
      const t0 = performance.now() / 1000;
      for (const e of entries) this._drawLivePortraitEntry(e, t0);
      this._livePortraitRaf = requestAnimationFrame(tick);
    }

    _startModalLivePortraits(root) {
      this._stopModalLivePortraits();
      if (!root || !this.sprites) return;
      const canvases = root.querySelectorAll('canvas[data-portrait-unit]');
      if (!canvases.length) return;
      const entries = [];
      canvases.forEach((canvas, idx) => {
        const unitId = canvas.dataset.portraitUnit;
        if (!unitId) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        entries.push({
          canvas,
          ctx,
          unitId,
          flipX: canvas.dataset.portraitFlip === '1',
          phase: idx * 0.29,
          anim: 'idle',
          animT: 0
        });
      });
      this._modalPortraitEntries = entries;
      let lastTs = performance.now();
      let acc = 0;
      const tick = (now) => {
        const modal = $('roster-modal');
        if (!modal || modal.classList.contains('hidden') || !this._modalPortraitEntries.length) {
          this._stopModalLivePortraits();
          return;
        }
        const dt = Math.min(0.08, (now - lastTs) / 1000);
        lastTs = now;
        acc += dt;
        if (acc >= 0.065) { // ~15fps gentle breathing across Codex/Roster portraits
          acc = 0;
          const nowSec = now / 1000;
          let alive = 0;
          for (const e of this._modalPortraitEntries) {
            if (this._drawLivePortraitEntry(e, nowSec)) alive++;
          }
          if (!alive) { this._stopModalLivePortraits(); return; }
        }
        this._modalPortraitRaf = requestAnimationFrame(tick);
      };
      this._modalPortraitRaf = requestAnimationFrame(tick);
    }

    // Lightweight crisp pixel portrait renderer for Theme Packs, Codex & Leaderboard
    _paintDomPortraits(root) {
      if (!root || !this.sprites) return;
      const canvases = root.querySelectorAll('canvas[data-portrait-unit]');
      canvases.forEach((canvas) => {
        const unitId = canvas.dataset.portraitUnit;
        const flipX = canvas.dataset.portraitFlip === '1';
        if (!unitId) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const cw = canvas.width;
        const ch = canvas.height;
        const drawNow = () => {
          ctx.clearRect(0, 0, cw, ch);
          ctx.imageSmoothingEnabled = false;
          const dc = this.sprites.getDuelystClip ? this.sprites.getDuelystClip(unitId, 'idle') : null;
          if (dc && dc.clip && dc.img) {
            const cell = dc.kit.frame(dc.clip, 0, { loop: true });
            if (!cell) return;
            const fit = Math.min((cw - 6) / cell.width, (ch - 4) / cell.height);
            const dw = Math.max(1, Math.round(cell.width * fit));
            const dh = Math.max(1, Math.round(cell.height * fit));
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            if (flipX) {
              ctx.translate(cw, 0);
              ctx.scale(-1, 1);
            }
            ctx.drawImage(dc.img, cell.sx, cell.sy, cell.width, cell.height, Math.round((cw - dw) / 2), Math.round(ch - dh - 2), dw, dh);
            ctx.restore();
            return;
          }
          const info = this.sprites.getFrameInfo ? this.sprites.getFrameInfo(unitId, 'idle') : null;
          if (info && info.img) {
            const fit = Math.min((cw - 6) / info.frameW, (ch - 4) / info.frameH);
            const dw = Math.round(info.frameW * fit);
            const dh = Math.round(info.frameH * fit);
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            if (flipX) {
              ctx.translate(cw, 0);
              ctx.scale(-1, 1);
            }
            ctx.drawImage(info.img, 0, 0, info.frameW, info.frameH, Math.round((cw - dw) / 2), Math.round(ch - dh - 2), dw, dh);
            ctx.restore();
          }
        };
        drawNow();
        // If lazy-loaded image arrives shortly after, repaint once
        const kit = this.sprites.initKit ? this.sprites.initKit() : null;
        const clip = kit && kit.unit(unitId, 'idle');
        if (clip && (!this.sprites.duelystImages || !this.sprites.duelystImages.has(`${unitId}:idle`))) {
          kit.image(clip).then((img) => {
            if (this.sprites.duelystImages) this.sprites.duelystImages.set(`${unitId}:idle`, img);
            if (canvas.isConnected) drawNow();
          }).catch(() => {});
        }
      });
    }

    _vaultEmblemSvg(kind) {
      if (kind === 'trophy') {
        return `<svg class="v16-vault-svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
          <rect x="4" y="2" width="8" height="6" fill="#f0b840"/><rect x="5" y="3" width="6" height="4" fill="#ffe68c"/>
          <rect x="2" y="3" width="2" height="3" fill="#c9862c"/><rect x="12" y="3" width="2" height="3" fill="#c9862c"/>
          <rect x="5" y="8" width="6" height="2" fill="#d49228"/><rect x="7" y="10" width="2" height="3" fill="#b5741e"/>
          <rect x="4" y="13" width="8" height="2" fill="#f0b840"/><rect x="5" y="13" width="6" height="1" fill="#fff2b2"/>
        </svg>`;
      }
      if (kind === 'crown') {
        return `<svg class="v16-vault-svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
          <rect x="2" y="5" width="2" height="6" fill="#f0b840"/><rect x="7" y="3" width="2" height="8" fill="#ffe68c"/>
          <rect x="12" y="5" width="2" height="6" fill="#f0b840"/><rect x="4" y="7" width="8" height="4" fill="#d49228"/>
          <rect x="2" y="11" width="12" height="2" fill="#fff2b2"/><rect x="7" y="8" width="2" height="2" fill="#ff5c7a"/>
        </svg>`;
      }
      return `<svg class="v16-vault-svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
        <rect x="3" y="2" width="10" height="12" fill="#3a284c"/><rect x="4" y="3" width="8" height="10" fill="#e8b85c"/>
        <rect x="5" y="4" width="6" height="8" fill="#182036"/><rect x="7" y="6" width="2" height="4" fill="#7be8ff"/>
      </svg>`;
    }

    // 16 像素勋章。保留各自的剪影，未解锁版本由面板降低饱和度。
    _achMedalSvg(achId) {
      const art = {
        ach_first_w1: ['#ff7465', 'M3 2h2v1h6v1h4v2h-2v2h2v2h-5V9H5v6H3z', 'M5 4h5v4H5zM11 5h2v1h-1v2h-1z', 'M3 1h2v2H3zM2 14h5v1H2zM7 5h1v1h1v1H7z'],
        ach_clear_w4: ['#76bbff', 'M1 3h2v2h1V3h2v5h1V5h2v3h1V3h2v2h1V3h2v6h-1v5h1v1H1v-1h1V9H1z', 'M2 6h3v3H2zM11 6h3v3h-3zM3 10h10v4H3z', 'M1 3h2v1H1zM10 3h2v1h-2zM3 10h2v3H3zM7 9h2v1H7z', 'M7 11h2v1h1v3H6v-3h1z'],
        ach_clear_w8: ['#ff6652', 'M1 4h2v1h1v2h2V5h1V2h2v3h1v2h2V5h1V4h2v5h-1v5H2V9H1z', 'M2 7h1v1h2v2H3V9H2zM13 7h1v2h-1v1h-2V8h2zM7 8h2v3H7z', 'M1 3h2v2H1zM7 1h2v2H7zM13 3h2v2h-2zM3 12h10v1H3zM7 8h1v1H7z'],
        ach_hit_1k: ['#91eaff', 'M11 2h4v4h-1v1h-1v1h-1v1h-1v1h-1v1H9v1h1v2H8v-1H7v-1H6v1H5v1H4v1H1v-3h1v-1h1v-1h1V9H3V8H2V6h2v1h1V6h1V5h1V4h2V3h2z', 'M12 3h2v2h-1v1h-1v1h-1v1h-1v1H9v1H8V9H7V8H6V7h1V6h1V5h2V4h2zM2 13h1v1H2z','M11 3h3v1h-3zM9 4h2v1H9zM8 5h1v1H8zM7 6h1v1H7zM6 7h1v1H6zM4 8h2v1H4z'],
        ach_hit_5k: ['#a682ff', 'M9 1h5v1h-1v1h-1v1h-1v1h-1v1h4v2h-1v1h-2v1H9v1H8v1H7v1H6v1H5v1H3v-2h1v-2h1V9H2V7h1V6h1V5h1V4h1V3h1V2h2z', 'M9 2h2v1h-1v1H9v2H8v1h4v1h-2v1H9v1H8v1H7v1H6v-2h1V8H4V7h2V5h1V4h1V3h1zM2 2h1v2H2zM12 12h2v2h-2z', 'M9 2h1v1H9zM7 4h1v1H7zM4 7h4v1H4zM12 11h1v4h-1zM11 12h3v1h-3z'],
        ach_hit_20k: ['#ff513c', 'M7 1h2v3h2V3h2V2h1v3h-1v2h2v2h-3v2h1v1h1v2h-2v-1h-2v-1H9v3H7v-3H5v1H4v1H2v-2h1v-2h1V9H1V7h3V5H3V4H2V2h2v1h2v1h1z', 'M7 3h2v3h1V5h2v2h-1v2h1v2h-2v-1H9v3H7v-3H6v1H4V9h1V7H4V5h2v1h1z', 'M7 5h2v2h2v2H9v2H7V9H5V7h2z'],
        ach_shield_100: ['#65cafb', 'M6 1h4v1h3v1h2v6h-1v2h-1v1h-1v1h-2v1H9v1H7v-1H6v-1H4v-1H3v-1H2V9H1V3h2V2h3z', 'M6 3h4v1h3v5h-1v1h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4V9H3V4h3z', 'M6 2h3v1H6zM2 4h1v5H2zM7 5h2v2h2v1H9v3H7V8H5V7h2z'],
        ach_poison_kill: ['#94e943', 'M5 1h6v2h-1v3h2v1h1v1h1v5h-1v1h-2v1H5v-1H3v-1H2V8h1V7h1V6h2V3H5z', 'M5 7h6v1h1v1h1v3h-1v1h-1v1H5v-1H4v-1H3V9h1V8h1zM7 4h2v2H7zM13 3h2v2h-2zM1 4h1v1H1z', 'M5 1h6v1H5zM6 7h3v1H6zM4 9h1v2H4zM7 9h2v2H7z', 'M6 9h1v2H6zM9 9h1v2H9zM7 12h2v1H7z'],
        ach_freeze_boss: ['#6be1ff', 'M7 1h2v14H7zM2 4h2v1h2v1h4V5h2V4h2v2h-2v1h-2v2h2v1h2v2h-2v-1h-2v-1H6v1H4v1H2v-2h2V9h2V7H4V6H2z', 'M5 2h1v1h4V2h1v2h-1v1H6V4H5zM5 12h1v-1h4v1h1v2h-1v-1H6v1H5zM1 6h3v2H2V7H1zM12 8h2v1h1v1h-3zM1 9h1V8h2v2H1zM12 6h3v1h-1v1h-2zM5 6h6v4H5z','M7 5h2v6H7zM5 7h6v2H5z'],
        ach_sac_eat: ['#d68aff', 'M1 2h1v2h2v1h2V4h4v1h2V4h2V2h1v5h-1v3h-1v3h-2v1H5v-1H3v-3H2V7H1z','M3 7h2v1h2v2H5V9H3zM13 7h-2v1H9v2h2V9h2zM7 5h2v2H7z','M4 10h2v3H5v-1H4zM10 10h2v2h-1v1h-1z','M6 11h4v3H6z'],
        ach_hero_3: ['#f59c57','M6 1h4v1h1v4h-1v1H6V6H5V2h1zM5 8h6v1h1v2h1v4H3v-4h1V9h1z','M1 4h3v4H1zM12 4h3v4h-3zM0 10h1V9h2v2H2v2H0zM13 9h2v1h1v3h-2v-2h-1zM6 9h4v5H6z','M6 2h3v1H7v2H6zM7 9h2v2H7zM4 11h1v2H4z'],
        ach_pack_unlock: ['#83dac3','M1 4h3V2h3V1h8v11h-3v2H9v1H1z','M2 5h6v9H2zM5 3h5v1H5zM11 3h1v10h-1zM8 2h6v1H8zM13 4h1v7h-1z','M2 5h6v1H2zM4 8h2v1h1v1H6v1H4v-1H3V9h1zM13 2h1v1h-1z','M9 4h1v9H9z']
      };
      const [color, gold, tint, light, shade] = art[achId] || art.ach_clear_w8;
      return `<svg class="v16-medal-svg" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">
        <path fill="#e6b162" d="${gold}"/><path fill="${color}" d="${tint}"/>
        <path fill="#fff8df" d="${light}"/>${shade ? `<path fill="#23152e" d="${shade}"/>` : ''}
      </svg>`;
    }

    _setVaultHeader(mode, title = '', subtitle = '', emblem = 'book') {
      this._stopModalLivePortraits();
      $('rm-body').scrollTop = 0;
      const tabsWrap = $('rm-tabs-wrap');
      const modeTitle = $('rm-mode-title');
      if (mode === 'codex') {
        if (tabsWrap) tabsWrap.classList.remove('hidden');
        if (modeTitle) modeTitle.classList.add('hidden');
      } else {
        if (tabsWrap) tabsWrap.classList.add('hidden');
        if (modeTitle) {
          modeTitle.classList.remove('hidden');
          modeTitle.innerHTML = `
            ${this._vaultEmblemSvg(emblem)}
            <div class="rm-mt-text">
              <span class="rm-mt-main">${esc(title)}</span>
              ${subtitle ? `<span class="rm-mt-sub">${esc(subtitle)}</span>` : ''}
            </div>
          `;
        }
      }
    }

    openLeaderboardModal() {
      const showLocal = (list) => {
        $('roster-modal').classList.remove('hidden');
        this._setVaultHeader('board', '战绩榜', 'HALL OF FAME', 'crown');

        const d = this.meta.data;
        const bestKills = list.reduce((mx, r) => Math.max(mx, r.kills || 0), 0);
        const bestPeak = list.reduce((mx, r) => Math.max(mx, r.peakHit || 0), 0);
        const achCount = (d.unlockedAchievements || []).length;
        const achTotal = T ? T.ACHIEVEMENTS.length : 12;
        const heroCount = (d.unlockedHeroes || []).length;
        const ready = this.tap && this.tap.getStatusSummary().boardReady;

        $('rm-summary').innerHTML = `
          <div class="v16-board-stats">
            <div class="v16-stat-card">
              <span class="v16-stat-lbl">最高通关章数</span>
              <b class="v16-stat-val gold">${bestKills > 0 ? `第 ${bestKills} / 8 章` : '--'}</b>
            </div>
            <div class="v16-stat-card">
              <span class="v16-stat-lbl">单手峰值直伤</span>
              <b class="v16-stat-val crimson">${bestPeak > 0 ? bestPeak.toLocaleString() : '--'}</b>
            </div>
            <div class="v16-stat-card">
              <span class="v16-stat-lbl">已解锁主将</span>
              <b class="v16-stat-val cyan">${heroCount} / ${M.HEROES_META.length}</b>
            </div>
            <div class="v16-stat-card">
              <span class="v16-stat-lbl">荣耀成就</span>
              <b class="v16-stat-val green">${achCount} / ${achTotal}</b>
            </div>
          </div>
          <div class="v16-board-rule">
            <span>${ready ? 'TapTap 全服荣耀排行' : '本机荣耀战绩榜'}</span>
            <span class="v16-rule-sep">·</span>
            <span>计分规则：通关章数 × 10,000 + 单手最高直伤</span>
          </div>
        `;

        const heroByName = (name) => M.HEROES_META.find((h) => h.name === name) || M.HEROES_META[0];
        $('rm-body').innerHTML = list.length === 0
          ? `
            <div class="v16-board-empty">
              ${this._vaultEmblemSvg('crown')}
              <div class="v16-be-title">荣耀碑尚未铭刻战绩</div>
              <div class="v16-be-desc">完成任意一局讨伐（或挑战至更高章节），你的主将阵容、流派构筑与单手峰值直伤将自动镌刻于此。</div>
              <button type="button" class="v16-be-cta" id="btn-board-go-play">返回</button>
            </div>
          `
          : `<div class="v16-board-list">${list.map((item, idx) => {
              const rank = idx + 1;
              const rankCls = rank === 1 ? 'r1' : rank === 2 ? 'r2' : rank === 3 ? 'r3' : 'rn';
              const heroMeta = heroByName(item.heroName);
              return `
                <div class="v16-board-row ${rankCls}">
                  <div class="v16-br-rank">#${rank}</div>
                  <div class="v16-br-avatar">
                    <canvas class="v16-portrait-canvas" width="46" height="46" data-portrait-unit="${esc(heroMeta.unitId)}"></canvas>
                  </div>
                  <div class="v16-br-info">
                    <div class="v16-br-hero">${esc(item.heroName)}</div>
                    <div class="v16-br-meta">
                      <span>通关 <b>${item.kills}</b> 章</span>
                      <span>峰值 <b>${(item.peakHit || 0).toLocaleString()}</b> 伤</span>
                      ${item.themes ? `<span class="v16-br-themes">${esc(item.themes)}</span>` : ''}
                    </div>
                  </div>
                  <div class="v16-br-score">
                    <b>${(item.score || 0).toLocaleString()}</b>
                    <span>荣耀分</span>
                  </div>
                </div>
              `;
            }).join('')}</div>`;

        this._paintDomPortraits($('rm-body'));
        this._startModalLivePortraits($('rm-body'));
        if ($('btn-board-go-play')) {
          const fromHome = !$('title-screen-view').classList.contains('hidden');
          $('btn-board-go-play').textContent = fromHome ? '开始游戏' : this.prepTab === 'themes' ? '返回主题包' : '返回点将台';
          $('btn-board-go-play').onclick = () => {
            $('rm-close-btn').click();
            if (fromHome) $('btn-title-enter').click();
          };
        }
      };
      if (this.tap) {
        this.tap.openLeaderboard(showLocal);
      } else {
        showLocal([]);
      }
    }

    openAchievementsModal() {
      $('roster-modal').classList.remove('hidden');
      this._setVaultHeader('ach', '荣耀成就殿堂', 'ACHIEVEMENTS', 'trophy');

      const unlocked = new Set(this.meta.data.unlockedAchievements || []);
      const list = T ? T.ACHIEVEMENTS : [];
      const totalShards = list.reduce((sum, a) => sum + (a.shards || 0), 0);
      const earnedShards = list.reduce((sum, a) => sum + (unlocked.has(a.id) ? (a.shards || 0) : 0), 0);
      const pct = list.length ? Math.round((unlocked.size / list.length) * 100) : 0;

      $('rm-summary').innerHTML = `
        <div class="v16-ach-banner">
          <div class="v16-ach-prog-col">
            <div class="v16-ach-prog-head">
              <span>殿堂完成度 <b>${unlocked.size} / ${list.length}</b> (${pct}%)</span>
              <span class="v16-ach-shard-total">${pxIcon('orb')} 已获碎片 <b>${earnedShards}</b> / ${totalShards}</span>
            </div>
            <div class="v16-ach-bar-track">
              <div class="v16-ach-bar-fill" style="width:${pct}%"></div>
            </div>
          </div>
          <div class="v16-ach-hint">达成即自动发放宝珠碎片 · 满 10 碎片自动合成 1 宝珠</div>
        </div>
      `;

      $('rm-body').innerHTML = `<div class="v16-ach-grid">${list.map((a) => {
        const done = unlocked.has(a.id);
        return `
          <article class="v16-ach-card ${done ? 'is-done' : 'is-locked'}">
            <div class="v16-ach-medal-box">
              ${this._achMedalSvg(a.id)}
            </div>
            <div class="v16-ach-content">
              <div class="v16-ach-top">
                <b class="v16-ach-name">${esc(a.name)}</b>
                <span class="v16-ach-reward ${done ? 'claimed' : ''}">
                  ${done ? `${pxIcon('check')} 已达成` : `+${a.shards} 碎片`}
                </span>
              </div>
              <p class="v16-ach-desc">${esc(a.desc)}</p>
            </div>
          </article>
        `;
      }).join('')}</div>`;
    }

    openCreditsModal(mode = 'credits') {
      $('roster-modal').classList.remove('hidden');
      if (mode === 'age') {
        this._setVaultHeader('ach', '适龄提示（12+）', 'CADPA 12+', 'trophy');
        $('rm-summary').innerHTML = `
          <div class="v16-ach-banner">
            <div class="v16-ach-hint">本游戏适合年满 12 周岁及以上的用户使用，建议未成年人在家长监护下合理安排游戏时间。</div>
          </div>
        `;
        $('rm-body').innerHTML = `
          <div style="padding:18px 22px;line-height:1.8;font-size:14px;color:#e8e4f8;">
            <p style="margin-bottom:12px;"><b>1. 游戏类型与内容说明：</b>本作是一款轻度幻想题材的单局策略构筑游戏，核心玩法为小队排兵布阵与数值策略搭配，包含卡通像素风格奇幻战斗演出，无写实血腥、恐怖或违法不良导向内容。</p>
            <p style="margin-bottom:12px;"><b>2. 商业化与社交说明：</b>本游戏免费畅玩，无付费充值与随机付费抽卡，仅包含自愿观看的激励视频广告；游戏内不含陌生人文字/语音聊天功能。</p>
            <p style="color:#ffd966;"><b>《健康游戏忠告》：</b>抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。</p>
          </div>
        `;
        return;
      }
      this._setVaultHeader('ach', '制作鸣谢与开源许可', 'CREDITS & LICENSES', 'crown');
      $('rm-summary').innerHTML = `
        <div class="v16-ach-banner">
          <div class="v16-ach-hint">《王女远征队》由阿芙工作室制作 · 感谢以下开源项目与创作者授权支持</div>
        </div>
      `;
      $('rm-body').innerHTML = `
        <div style="padding:16px 22px;line-height:1.75;font-size:13.5px;color:#e8e4f8;display:flex;flex-direction:column;gap:14px;">
          <div>
            <b style="color:#ffd966;">✦ 像素战斗特效引擎 · pixelfx（MIT License）</b>
            <p style="opacity:0.86;">Copyright (c) 2026 Patch &amp; Hugo Duprez. Permission is hereby granted, free of charge, under the MIT License (see <code>assets/vfx/PIXELFX-LICENSE.txt</code>).</p>
          </div>
          <div>
            <b style="color:#ffd966;">✦ 中文像素字体 · 缝合像素体 Fusion Pixel 12px（SIL OFL 1.1）</b>
            <p style="opacity:0.86;">Copyright (c) 2022 TakWolf. Licensed under the SIL Open Font License, Version 1.1 (see <code>assets/fonts/OFL.txt</code>).</p>
          </div>
          <div>
            <b style="color:#ffd966;">✦ 像素单位与图标美术资源（CC0 1.0 Universal）</b>
            <p style="opacity:0.86;">Unit animations and pixel icons dedicated to the public domain under Creative Commons Zero v1.0 Universal (see <code>assets/duelyst/UPSTREAM-CC0.txt</code>; upstream trademarks excluded).</p>
          </div>
          <div>
            <b style="color:#ffd966;">✦ 程序化音效引擎</b>
            <p style="opacity:0.86;">全游戏战斗打击、秘宝连携与拆包仪式音效均由内置 WebAudio 合成器实时生成。</p>
          </div>
        </div>
      `;
    }

    openBattlePileModal(kind = 'draw') {
      if (!this.battle) return;
      $('roster-modal').classList.remove('hidden');
      this.renderBattlePileModal(kind);
      if (this.audio && this.audio.playPickup) this.audio.playPickup();
    }

    renderBattlePileModal(kind = 'draw') {
      const b = this.battle;
      if (!b) return;
      const drawList = (b.drawPile || []).slice();
      const discList = (b.discardPile || []).slice().reverse();
      const exileList = (b.exhaustPile || []).slice().reverse();
      const activeKind = (kind === 'exile' && exileList.length === 0) ? 'discard' : kind;

      const tierRank = { SSS: 5, S: 4, A: 3, B: 2, C: 1 };
      const shown = activeKind === 'draw'
        ? drawList.sort((a, c) => ((tierRank[c.tier] || 0) - (tierRank[a.tier] || 0)) || ((c.atk || 0) - (a.atk || 0)) || String(a.name || '').localeCompare(String(c.name || '')))
        : activeKind === 'exile'
          ? exileList
          : discList;

      const meta = activeKind === 'draw'
        ? { title: '抽牌堆', sub: 'DRAW PILE', note: '按阶位与攻击排序（不展示洗牌顺序）', empty: '抽牌堆已空，下次抽牌时将自动洗回弃牌堆与离场区。' }
        : activeKind === 'exile'
          ? { title: '离场区', sub: 'EXILE PILE', note: '退场的非临时队员下次洗牌时会回来。普通换牌进入弃牌堆。', empty: '当前没有进入离场区的队员。' }
          : { title: '弃牌堆', sub: 'DISCARD PILE', note: '已上阵、已弃置或被烧毁的牌（最近在最前）', empty: '弃牌堆目前为空。' };

      this._setVaultHeader('pile', meta.title, meta.sub, 'book');
      const body = $('rm-body');
      body.scrollTop = 0;
      const sum = $('rm-summary');
      sum.innerHTML = `
        <div class="v16-pile-bar">
          <div class="v16-pile-tabs">
            <button type="button" class="v16-filter-btn ${activeKind === 'draw' ? 'active' : ''}" data-pile-tab="draw">抽牌堆 (${drawList.length})</button>
            <button type="button" class="v16-filter-btn ${activeKind === 'discard' ? 'active' : ''}" data-pile-tab="discard">弃牌堆 (${discList.length})</button>
            ${exileList.length > 0 ? `<button type="button" class="v16-filter-btn ${activeKind === 'exile' ? 'active' : ''}" data-pile-tab="exile">离场区 (${exileList.length})</button>` : ''}
          </div>
          <span class="v16-pile-note">${esc(meta.note)}</span>
        </div>
      `;
      sum.querySelectorAll('[data-pile-tab]').forEach((btn) => {
        btn.onclick = () => {
          if (this.audio && this.audio.playPickup) this.audio.playPickup();
          this.renderBattlePileModal(btn.dataset.pileTab);
        };
      });

      if (!shown.length) {
        body.innerHTML = `<div class="v16-pile-empty">${esc(meta.empty)}</div>`;
        return;
      }

      body.innerHTML = `<div class="v16-codex-grid is-unit-grid">${shown.map((h) => {
        const th = D.themeOf(h.theme);
        const grown = (h.atk || 0) > (h.baseAtk || 0);
        const insList = D.getHeroInscriptions ? D.getHeroInscriptions(h) : [];
        const tempTag = h.isCurse
          ? `<span class="v16-pile-tag is-curse">诅咒</span>`
          : (h.isShadow ? `<span class="v16-pile-tag is-shadow">影子</span>` : (h.isTemporary ? `<span class="v16-pile-tag is-temp">临时</span>` : ''));
        return `
          <article class="v16-codex-card is-unit tier-${D.unitTierCls(h.tier)} ${h.isCurse ? 'is-curse' : ''}" style="--th-col:${th.color};--th-bg:${th.bg};">
            <div class="v16-cc-top">
              <span class="v14-tier tier-${D.unitTierCls(h.tier)}">${D.unitTierLabel(h.tier)}</span>
              <span class="v16-cc-theme" style="color:${th.color}">${th.short}</span>
              ${tempTag}
              <span class="v16-cc-stat ${grown ? 'grown' : ''}">${pxIcon('atk')}${h.atk}</span>
            </div>
            <div class="v16-cc-stage">
              ${this._frostVignette(h, 'mini') || `<canvas class="v16-portrait-canvas" width="84" height="84" data-portrait-unit="${esc(h.unitId)}"></canvas>`}
            </div>
            <div class="v16-cc-name">${esc(h.shortName || h.name)}</div>
            ${insList.length ? `<div class="v16-cc-ins-row">${insList.map((ins) => `<span class="v16-cc-inscrip" style="color:${ins.color};border-color:${ins.color}66">${D.renderInscriptionSvg ? D.renderInscriptionSvg(ins, 'v16-cc-ins-mini') : ''}${esc(ins.short)}</span>`).join('')}</div>` : ''}
            <p class="v16-cc-desc">${this._unitDescHtml(h)}</p>
          </article>
        `;
      }).join('')}</div>`;
      window.MT.FrostArt?.mount(body);
      this._paintDomPortraits(body);
    }

    openCodexModal(tab = 'roster') {
      // Clear the tip queue at the modal boundary. Hidden battle hints must
      // remain unseen so the player has another chance to read them.
      window.MT.tips?.clear?.();
      $('roster-modal').classList.remove('hidden');
      this.renderCodexModal(tab);
    }

    renderCodexModal(tab) {
      this._setVaultHeader('codex');
      const inGame = $('title-screen-view').classList.contains('hidden') && $('deck-select-modal').classList.contains('hidden');
      const hasRun = Boolean(inGame && this.run?.roster?.length);
      const effectiveTab = (tab === 'roster' && !hasRun) ? 'codex' : tab;
      $('rm-tab-roster').classList.toggle('active', effectiveTab === 'roster');
      $('rm-tab-hands').classList.toggle('active', effectiveTab === 'codex');
      if ($('rm-tab-wiki')) $('rm-tab-wiki').classList.toggle('active', effectiveTab === 'wiki');
      $('rm-tab-roster').disabled = !hasRun;

      const body = $('rm-body');
      const sum = $('rm-summary');

      if (effectiveTab === 'wiki') {
        const wikiSec = this.wikiSection || 'all';
        const sections = [
          {
            id: 'rules',
            title: '基础规则',
            items: [
              { term: '出战位', badge: '1号位 2号位 3号位', desc: '右侧靠近 Boss 的是 1 号位。每回合最多派 3 人，从右向左按 1、2、3 号出手。留空可触发空位效果。' },
              { term: '换牌', badge: '换牌', desc: '先派出主力，点【预选换牌】勾选备用牌，点牌可增减，再确认。也可手选 1~4 张。每场默认 5 次，抽牌堆空了会洗回弃牌。' },
              { term: '守值与护盾', badge: '来袭', desc: '上阵队员的守值加进护盾。小队生命降到四分之一或更低时，每段最多挡约一半。' },
              { term: '洗牌高潮', badge: '高潮', desc: '换牌补抽时，若需要把弃牌洗回抽牌堆，本回合就触发洗牌高潮。刚好抽走最后一张时还没洗牌。' },
              { term: '破招与蓄力', badge: '破招', desc: '本回合造成伤害会按比例削弱下回合的蓄力斩。蓄力清空时，这一斩造成 0 伤害。' },
              { term: '基础卡升级', badge: 'Lv1→Lv8', desc: '带 Lv 标记的基础卡与学徒卡，每击败 1 名首领自动升 1 级。战斗手牌直接显示当前等级的实际数值。' },
              { term: '章节与利息', badge: '8章 · 利息', desc: '一局共 8 章，每章「前哨战 → 首领战」，战后进商店买秘宝、拆卡包与铭文匣。每持有 5G 结算 +1G 利息（默认上限 5G）。' }
            ]
          },
          {
            id: 'keywords',
            title: '状态与词条',
            items: [
              { term: '易伤', badge: '易伤', desc: '本回合 Boss 后续受到的直伤 ×1.4。' },
              { term: '剧毒', badge: '剧毒', desc: '回合末每层扣 10 血（无视护盾），结算后保留 60% 层数。' },
              { term: '冰霜与冻结', badge: '冰霜 冻结', desc: '每层冰霜降低 Boss 攻击 5%，通常最多降低 45%，回合末保留 80% 的层数。达到所需层数后，派有冻结能力的队员消耗冰霜，Boss 跳过本回合行动。冰封持续到下一手结束。' },
              { term: '厄运', badge: '厄运', desc: '抛币或掷骰每输 1 次 +1 层；满 3 层时下一次判定必定正面，随后清零。' },
              { term: '运势', badge: '运势 1–6', desc: '回合开始或抽到时掷出 1–6 点，用于按点数加攻或触发高点连携。' },
              { term: '退场', badge: '退场', desc: '本回合结束后进入离场区，直到下一次洗牌才回到牌堆；离场瞬间会触发「退场」效果。' },
              { term: '护盾', badge: '护盾', desc: '优先抵挡 Boss 攻击，Boss 出伤回合结束时清空。其余回合默认清零，保留护盾的能力可将部分护盾留到下回合。' },
              { term: '再动与追打', badge: '再动', desc: '同一回合内让指定队员额外再出手 1 次，可触发连段计数与再动类加成。' },
              { term: '飞刀', badge: '飞刀', desc: '队员出手后发射已蓄的飞刀，手末新蓄的飞刀在首领行动前发射。' },
              { term: '影子牌', badge: '影子牌', desc: '仅本场战斗有效的临时幻影牌：携带【换牌】流派开战时，会按低阶优先权重（绝不复制 SSS）往抽牌堆随机混入 2 张【影子牌】（不继承铭文与永久成长）；部分换牌队员也能在战斗中复制影子。影子牌可正常上阵或被换牌弃置（照常触发被弃效果），进入离场区后在下次洗牌时消散。' },
              { term: '剑灵与残魂', badge: '临时卡', desc: '献祭流派召唤或生成的临时单位，仅本场战斗有效，离场即消失。' }
            ]
          },
          {
            id: 'triggers',
            title: '触发时机',
            items: [
              { term: '出手时', badge: '上阵生效', desc: '派上出战位并轮到自己行动时触发。' },
              { term: '命中后', badge: '击中生效', desc: '攻击命中 Boss 后触发，常用于挂易伤、挂剧毒、叠冰霜或永久成长。' },
              { term: '留手 / 回合末留手', badge: '留手', desc: '留在手牌不上阵即可生效；标明「回合末」的会在本回合结束时结算。' },
              { term: '被弃', badge: '换牌触发', desc: '通过【换牌】弃掉该牌时触发，适合与高换牌次数搭配。' },
              { term: '在场 / 留手', badge: '全局光环', desc: '无论派上出战位还是留在手牌，只要在当前手中就持续生效。' }
            ]
          },
          {
            id: 'slots',
            title: '铭文与养成',
            items: [
              { term: '兵纹槽', badge: '攻击向', desc: '每名队员可刻 1 条兵纹，偏重攻击力、倍率、连击与直接爆发。' },
              { term: '魂印槽', badge: '机制向', desc: '每名队员可刻 1 条魂印，偏重触发联动、回血护盾与流派配合。' },
              { term: '战位强化', badge: '1号位 2号位 3号位', desc: '商店中可升级 1/2/3 号位或手牌上限，整局永久生效，站在对应位置即可吃满加成。' }
            ]
          },
          {
            id: 'themes',
            title: '流派速览',
            isThemes: true,
            items: [
              { id: 'discard', term: '换牌流', desc: '靠频繁换牌触发「被弃」收益、蓄飞刀与洗牌高潮爆发。' },
              { id: 'poison', term: '剧毒流', desc: '快速叠高剧毒层数，靠回合末穿盾结算或主动毒爆收割。' },
              { id: 'frost', term: '极寒流', desc: '叠冰霜削弱 Boss 攻击并触发冻结控场，趁冻结打出高倍碎冰。' },
              { id: 'hand', term: '留手流', desc: '核心牌留在手里吃光环、养身材或借攻，配合空位爆发。' },
              { id: 'summon', term: '献祭流', desc: '通过吞噬与退场继承攻击、召唤剑灵，堆叠本场退场次数放大全队。' },
              { id: 'blood', term: '燃血流', desc: '主动卖血换取超高倍率与成长，压低血线触发残血爆发与吸血续航。' },
              { id: 'dice', term: '奇运流', desc: '靠抛币、掷骰与运势博取高倍上限，配合厄运保底稳住下限。' }
            ]
          }
        ];

        const shownSections = wikiSec === 'all' ? sections : sections.filter((s) => s.id === wikiSec);
        sum.innerHTML = `
          <div class="v16-codex-controls">
            <div class="v16-codex-kind-row">
              <div class="v16-kind-pills">
                <button type="button" class="v16-filter-btn ${wikiSec === 'all' ? 'active' : ''}" data-wiki-sec="all">全部词条</button>
                ${sections.map((s) => `<button type="button" class="v16-filter-btn ${wikiSec === s.id ? 'active' : ''}" data-wiki-sec="${s.id}">${s.title}</button>`).join('')}
              </div>
              <span class="v16-codex-meta">专有名词与机制速查</span>
            </div>
          </div>
        `;
        body.innerHTML = `<div class="v21-wiki-wrap">${shownSections.map((sec) => `
          <section class="v21-wiki-sec">
            <h4 class="v21-wiki-sec-title">${sec.title}</h4>
            <div class="v21-wiki-grid ${sec.isThemes ? 'is-themes' : ''}">
              ${sec.items.map((it) => {
                if (sec.isThemes) {
                  const th = D.themeOf(it.id);
                  return `
                    <article class="v21-wiki-card is-theme-jump" data-wiki-jump-theme="${it.id}" style="--th-col:${th.color};--th-bg:${th.bg};" role="button" tabindex="0">
                      <div class="v21-wc-head">
                        <span class="v14-theme-pill" style="background:${th.bg};color:${th.color}">${th.short}</span>
                        <b class="v21-wc-term">${esc(it.term)}</b>
                        <span class="v21-wc-jump">看卡牌 →</span>
                      </div>
                      <p class="v21-wc-desc">${richText(it.desc)}</p>
                    </article>
                  `;
                }
                return `
                  <article class="v21-wiki-card">
                    <div class="v21-wc-head">
                      <b class="v21-wc-term">${esc(it.term)}</b>
                      <span class="v21-wc-badge">${richText(it.badge)}</span>
                    </div>
                    <p class="v21-wc-desc">${richText(it.desc)}</p>
                  </article>
                `;
              }).join('')}
            </div>
          </section>
        `).join('')}</div>`;

        sum.querySelectorAll('[data-wiki-sec]').forEach((btn) => {
          btn.onclick = () => {
            this.wikiSection = btn.dataset.wikiSec;
            this.audio.playPickup();
            this.renderCodexModal('wiki');
          };
        });
        body.querySelectorAll('[data-wiki-jump-theme]').forEach((card) => {
          card.onkeydown = e => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); }
          };
          card.onclick = () => {
            this.codexFilterKind = 'all';
            this.codexFilterTheme = card.dataset.wikiJumpTheme;
            this.audio.playPickup();
            this.renderCodexModal('codex');
          };
        });
        return;
      }

      if (effectiveTab === 'roster' && hasRun) {
        const sl = this.run.slotLevels || { slot1: 1, slot2: 1, slot3: 1, hand: 1 };
        sum.innerHTML = `
          <div class="v16-roster-bar">
            <span>当前出征牌组 <b>${this.run.roster.length}</b> 名队员</span>
            <span class="v16-rule-sep">·</span>
            <span>主将：<b>${esc(this.run.hero.name)}</b></span>
            <span class="v16-rule-sep">·</span>
            <span>战位强化：1号 Lv.${sl.slot1} / 2号 Lv.${sl.slot2} / 3号 Lv.${sl.slot3} / 手牌 Lv.${sl.hand}</span>
          </div>
        `;
        body.scrollTop = 0;
        body.innerHTML = `<div class="v16-codex-grid is-unit-grid">${this.run.roster.map((h) => {
          const th = D.themeOf(h.theme);
          const grown = D.heroHasGrown(h);
          const mods = D.formatHeroUnitMods?.(h);
          const insList = D.getHeroInscriptions ? D.getHeroInscriptions(h) : [];
          return `
            <article class="v16-codex-card is-unit tier-${D.unitTierCls(h.tier)}" style="--th-col:${th.color};--th-bg:${th.bg};">
              <div class="v16-cc-top">
                <span class="v14-tier tier-${D.unitTierCls(h.tier)}">${h.kind === 'starter' ? `Lv${h.baseLv || 1}` : D.unitTierLabel(h.tier)}</span>
                <span class="v16-cc-theme" style="color:${th.color}">${th.short}</span>
                <span class="v16-cc-stat" title="守值">${pxIcon('shield')}${D.unitDefOf(h, { chapter: this.run.wave })}</span>
                <span class="v16-cc-stat ${grown ? 'grown' : ''}">${pxIcon('atk')}${h.atk}</span>
              </div>
              <div class="v16-cc-stage">
                ${this._frostVignette(h, 'mini') || `<canvas class="v16-portrait-canvas" width="84" height="84" data-portrait-unit="${esc(h.unitId)}"></canvas>`}
              </div>
              <div class="v16-cc-name">${esc(h.shortName || h.name)}</div>
              ${insList.length ? `<div class="v16-cc-ins-row">${insList.map((ins) => `<span class="v16-cc-inscrip" style="color:${ins.color};border-color:${ins.color}66">${D.renderInscriptionSvg ? D.renderInscriptionSvg(ins, 'v16-cc-ins-mini') : ''}${esc(ins.short)}</span>`).join('')}</div>` : ''}
              ${mods ? `<div class="camp-unit-mods">强化 · ${esc(mods)}</div>` : ''}
              <p class="v16-cc-desc">${this._unitDescHtml(h)}</p>
            </article>
          `;
        }).join('')}</div>`;
        window.MT.FrostArt?.mount(body);
        this._paintDomPortraits(body);
        return;
      }

      // Full Visual Codex with Interactive Theme & Category Filters (Heroes / Relics / Inscriptions / Contracts)
      const allHeroes = (D.SHOP_HEROES || []);
      const allRelics = (D.RELICS || []);
      const allInscriptions = (D.INSCRIPTIONS || []);
      const allContracts = (D.CONTRACTS || []);
      const pvThemes = this.meta.previewRunThemes ? this.meta.previewRunThemes().themes : ['discard', 'shield', 'poison'];
      const activeThemes = new Set(['core', ...(hasRun && this.run.activeThemes ? this.run.activeThemes : pvThemes)]);
      const themeOrder = ['all', ...Object.keys(D.THEMES)];

      const filterTheme = themeOrder.includes(this.codexFilterTheme) ? this.codexFilterTheme : 'all';
      const filterKind = this.codexFilterKind || 'all';

      const shownHeroes = (filterKind === 'all' || filterKind === 'heroes')
        ? allHeroes.filter((h) => filterTheme === 'all' || h.theme === filterTheme)
        : [];
      const shownRelics = (filterKind === 'all' || filterKind === 'relics')
        ? allRelics.filter((r) => filterTheme === 'all' || (r.theme || 'core').split('+').includes(filterTheme))
        : [];
      const shownInscriptions = (filterKind === 'all' || filterKind === 'inscriptions') && (filterTheme === 'all' || filterTheme === 'core')
        ? allInscriptions
        : [];
      const shownContracts = (filterKind === 'all' || filterKind === 'contracts') && (filterTheme === 'all' || filterTheme === 'core')
        ? allContracts
        : [];

      const totalCount = allHeroes.length + allRelics.length + allInscriptions.length + allContracts.length;
      const hideThemeRow = filterKind === 'inscriptions' || filterKind === 'contracts';

      sum.innerHTML = `
        <div class="v16-codex-controls">
          <div class="v16-codex-kind-row">
            <div class="v16-kind-pills">
              <button type="button" class="v16-filter-btn ${filterKind === 'all' ? 'active' : ''}" data-codex-kind="all">全部 (${totalCount})</button>
              <button type="button" class="v16-filter-btn ${filterKind === 'heroes' ? 'active' : ''}" data-codex-kind="heroes">队员 (${allHeroes.length})</button>
              <button type="button" class="v16-filter-btn ${filterKind === 'relics' ? 'active' : ''}" data-codex-kind="relics">秘宝 (${allRelics.length})</button>
              <button type="button" class="v16-filter-btn ${filterKind === 'inscriptions' ? 'active' : ''}" data-codex-kind="inscriptions">铭文 (${allInscriptions.length})</button>
              <button type="button" class="v16-filter-btn ${filterKind === 'contracts' ? 'active' : ''}" data-codex-kind="contracts">契约 (${allContracts.length})</button>
            </div>
            <span class="v16-codex-meta">当前显示：<b>${shownHeroes.length + shownRelics.length + shownInscriptions.length + shownContracts.length}</b> 项</span>
          </div>
          ${hideThemeRow ? '' : `<div class="v16-theme-filter-row">
            ${themeOrder.map((tid) => {
              const isAll = tid === 'all';
              const th = isAll ? { short: '全流派', color: '#ffe08a', bg: '#2c2214' } : (D.THEMES[tid] || D.THEMES.core);
              const isOn = filterTheme === tid;
              const inRun = !isAll && activeThemes.has(tid);
              return `<button type="button" class="v16-th-chip ${isOn ? 'active' : ''} ${inRun ? 'in-run' : ''}" data-codex-theme="${tid}" style="--th-col:${th.color};--th-bg:${th.bg};">${esc(th.short)}</button>`;
            }).join('')}
          </div>`}
        </div>
      `;

      const heroSectionHtml = shownHeroes.length > 0 ? `
        <div class="v16-codex-sec-title"><span>队员图鉴</span><b>${shownHeroes.length} 名</b></div>
        <div class="v16-codex-grid is-unit-grid">${shownHeroes.map((h) => {
          const th = D.themeOf(h.theme);
          const shortTitle = (h.name || '').includes('·') ? h.name.split('·').pop().trim() : h.name;
          return `
            <article class="v16-codex-card is-unit tier-${D.unitTierCls(h.tier)}" style="--th-col:${th.color};--th-bg:${th.bg};">
              <div class="v16-cc-top">
                <span class="v14-tier tier-${D.unitTierCls(h.tier)}">${D.unitTierLabel(h.tier)}</span>
                <span class="v16-cc-theme" style="color:${th.color}">${th.short}</span>
                <span class="v16-cc-stat">${pxIcon('atk')}${h.atk}</span>
              </div>
              <div class="v16-cc-stage">
                <canvas class="v16-portrait-canvas" width="84" height="84" data-portrait-unit="${esc(h.unitId)}"></canvas>
              </div>
              <div class="v16-cc-name">${esc(shortTitle)}</div>
              <p class="v16-cc-desc">${richText(h.desc)}</p>
            </article>
          `;
        }).join('')}</div>
      ` : '';

      const relicSectionHtml = shownRelics.length > 0 ? `
        <div class="v16-codex-sec-title relic"><span>星界秘宝</span><b>${shownRelics.length} 件</b></div>
        <div class="v16-codex-grid is-item-grid">${shownRelics.map((r) => {
          const th = D.themeOf(r.theme);
          const shortTitle = (r.name || '').includes('·') ? r.name.split('·').pop().trim() : r.name;
          return `
            <article class="v16-codex-card is-item tier-${r.tier}" style="--th-col:${th.color};--th-bg:${th.bg};">
              <div class="v16-cc-top">
                <span class="v14-tier tier-${r.tier}">${r.tier}</span>
                <span class="v16-cc-theme" style="color:${th.color}">${th.short}</span>
                <span class="v16-cc-stat gold">${pxIcon('gold')}${r.cost}G</span>
              </div>
              <div class="v16-cc-icon-stage">
                ${this.renderSafeIconImg(r.icon, r.theme, 'v16-cc-relic-img')}
              </div>
              <div class="v16-cc-name">${esc(shortTitle)}</div>
              <p class="v16-cc-desc">${richText(r.desc)}</p>
            </article>
          `;
        }).join('')}</div>
      ` : '';

      const inscripSectionHtml = shownInscriptions.length > 0 ? `
        <div class="v16-codex-sec-title relic"><span>铭文图鉴（兵纹 · 魂印 · 秘卷）</span><b>${shownInscriptions.length} 种</b></div>
        <div class="v16-codex-grid is-item-grid">${shownInscriptions.map((ins) => {
          const tier = this._packInsTier(ins);
          const slotMeta = (D.INSCRIPTION_SLOTS && D.INSCRIPTION_SLOTS[ins.slot]) || { name: '铭文', color: ins.color, bg: '#1c1228' };
          const shortTitle = ins.short || ((ins.name || '').includes('·') ? ins.name.split('·').pop().trim() : ins.name);
          return `
            <article class="v16-codex-card is-item tier-${tier}" style="--th-col:${ins.color};--th-bg:${slotMeta.bg};">
              <div class="v16-cc-top">
                <span class="v14-tier tier-${tier}">${tier}</span>
                <span class="v16-cc-theme" style="color:${slotMeta.color}">${esc(slotMeta.name)}</span>
              </div>
              <div class="v16-cc-icon-stage">
                ${D.renderInscriptionSvg ? D.renderInscriptionSvg(ins, 'v16-cc-ins-svg') : ''}
              </div>
              <div class="v16-cc-name" style="color:${ins.color}">${esc(shortTitle)}</div>
              <p class="v16-cc-desc">${richText(ins.desc)}</p>
            </article>
          `;
        }).join('')}</div>
      ` : '';

      const contractSectionHtml = shownContracts.length > 0 ? `
        <div class="v16-codex-sec-title relic"><span>首领契约</span><b>${shownContracts.length} 份</b></div>
        <div class="v16-codex-grid is-item-grid">${shownContracts.map((c) => `
          <article class="v16-codex-card is-item tier-S" style="--th-col:${c.color};--th-bg:rgba(32,24,14,0.85);">
            <div class="v16-cc-top">
              <span class="v16-cc-theme" style="color:${c.color}">首领契约</span>
              <span class="v16-cc-stat gold">${pxIcon('gold')}${c.cost}G</span>
            </div>
            <div class="v16-cc-icon-stage">
              ${this.renderSafeIconImg(c.icon, 'core', 'v16-cc-relic-img')}
            </div>
            <div class="v16-cc-name">${esc(c.name)}</div>
            <p class="v16-cc-desc">${richText(c.desc)}</p>
          </article>
        `).join('')}</div>
      ` : '';

      body.innerHTML = heroSectionHtml + relicSectionHtml + inscripSectionHtml + contractSectionHtml;
      MT.FrostCatalog?.render(this, body, sum, [...shownHeroes, ...shownRelics]);
      this._paintDomPortraits(body);

      sum.querySelectorAll('[data-codex-kind]').forEach((btn) => {
        btn.onclick = () => {
          this.codexFilterKind = btn.dataset.codexKind;
          if (['inscriptions', 'contracts'].includes(this.codexFilterKind)) this.codexFilterTheme = 'all';
          this.renderCodexModal('codex');
        };
      });
      sum.querySelectorAll('[data-codex-theme]').forEach((btn) => {
        btn.onclick = () => {
          this.codexFilterTheme = btn.dataset.codexTheme;
          this.renderCodexModal('codex');
        };
      });
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    if (document.fonts && document.fonts.load) {
      document.fonts.load('12px "FusionPixel"').catch(() => {});
      document.fonts.load('24px "FusionPixel"').catch(() => {});
    }
    window.MT.app = new V14App();
  });
})();
