/* Tutorial level + contextual tips.
 *
 * TutorialDirector drives a scripted first run (hero 01, fixed wave-1 draw
 * order, fixed first shop) through real game screens. Each step names a
 * target to spotlight, a bubble text, what the player may touch, and a
 * predicate on game state that completes it. Only refresh after UI changes.
 * Leave the mask untouched while waiting for the player.
 *
 *  wave 1 · round 1  Boss 蓄势（不攻击）：出手顺序 + 连携   (斥候 → 剑客 → 鼓手)
 *         · round 2  Boss 出伤：守值 + 额外护盾              (任选两名队员 + 盾卫)
 *         · round 3  换牌池，然后自由收尾
 *  （核心循环 v2：教程 Boss 的循环固定为 蓄势 → 重击 → 蓄势 → 重击，见 v14Main.startWaveBattle）
 *  payout → first shop: 金币 / 秘宝(点一下看、再点买) / 招募包 / 出战
 *  wave 2 · 前哨短战：保留新人，换掉盾卫找斥候，实战检验穿甲金箭。
 *
 * The tutorial run is isolated: never saved as a resumable run, no leaderboard,
 * no achievements; it ends on the second victory and returns to the hero select.
 *
 * Tips: MT.tips.show(id, text) shows a one-time bubble in real runs.
 */
(function () {
  window.MT = window.MT || {};
  const $ = (id) => document.getElementById(id);
  const SW = 1280;
  const SH = 720;
  const SLOT_X = window.MT.V14_DATA.SLOT_X;
  const BOSS_RECT = { x: 830, y: 110, w: 270, h: 320 };
  // 全是正式通用卡，任选一张都能和 1 号位的斥候配合。
  const RECRUITS = {
    u_core_twinblade: '他能行动两次，两次都吃易伤',
    u_core_archer: '他借右邻斥候的一半攻击',
    u_core_tactician: '斥候先出手，给他再添 25% 伤害',
    u_core_recruit: '她每次命中都会永久加攻'
  };

  class TutorialDirector {
    constructor(app) {
      this.app = app;
      this.root = null;
      this.active = false;
      this.idx = 0;
      this.steps = this._buildSteps();
    }

    // ─── public ──────────────────────────────────────────────────────
    begin() {
      window.MT.tips?.clear();
      this._ensureRoot();
      this.active = true;
      this.idx = 0;
      this.recruit = null;
      this.comparison = null;
      this._maskKey = null;
      this.root.classList.add('waiting');
      this.root.querySelector('.tut-finish').classList.add('hidden');
      this.root.querySelector('.tut-skip').classList.remove('hidden');
      this.root.classList.remove('hidden');
      document.documentElement.classList.add('tut-on');
      this._enterStep();
      this._watch();
      this.refresh();
    }

    end() {
      this.active = false;
      // 选将台重新渲染时会把预览中的主将写回正式选将，先同步到练习前的选择。
      this.app.previewHeroId = this.app.meta.data.selectedHeroId;
      this._stopWatching();
      this._unlockAll();
      document.documentElement.classList.remove('tut-on');
      if (this.root) this.root.classList.add('hidden');
    }

    trainingPack() {
      return { type: 'hero', instances: Object.keys(RECRUITS).map(id => window.MT.V14_DATA.makeHeroInstance(id)) };
    }

    // 只固定前哨的题面。买到的秘宝、招募的新人与基础卡的升级全部沿用上一场。
    prepareRematch(b) {
      const roster = this.run.roster;
      const scout = roster.find(h => h.id === 'st_scout');
      const open = [this.recruit, ...roster.filter(h => h.kind === 'starter' && h !== scout)]
        .slice(0, b.handLimit);
      b.drawPile = [...roster.filter(h => h !== scout && !open.includes(h)), scout, ...open.reverse()];
      b.bossHp = b.bossMaxHp = b.bossCfg.maxHp = 240;
      b.bossCfg.traits = [];
      b.bossCfg.baseTraits = [];
      b.bossCfg.trait = '';
      b.bossCfg.cycle = b.bossCfg.pattern = ['prep', 'heavy'];
    }

    onSortie() {
      if (!this.active || this.run?.phase !== 'shop' || !this.run.roster[this._rosterAtPack]) return;
      this.recruit = this.run.roster[this._rosterAtPack];
      this.app.startWaveBattle(2, 'outpost');
      this._tick();
    }

    _compareArrow() {
      const b = this.b;
      const key = b.slots.map(h => h?.uid).join('/');
      if (this.comparison?.key === key) return this.comparison;
      const without = { ...b, relics: b.relics.filter(r => r.id !== 'r_vuln_mult') };
      const damage = state => window.MT.V14_ENGINE.forecast(state, b.slots, this.app.getRemainingHand()).directDmg;
      this.comparison = { key, base: damage(without), boosted: damage(b) };
      return this.comparison;
    }

    allowedDropSlot() {
      if (!this.active) return -1;
      const st = this.steps[this.idx];
      return st && typeof st.allowSlot === 'number' ? st.allowSlot : -1;
    }

    locksBridgeUnits() {
      if (!this.active) return false;
      const st = this.steps[this.idx];
      if (!st) return false;
      const allowCards = st.allowCards ? st.allowCards() : [];
      return allowCards !== 'all';
    }

    blocksDrag() {
      if (!this.active) return false;
      const st = this.steps[this.idx];
      return Boolean(st && st.noDrag);
    }

    // ─── helpers on game state ───────────────────────────────────────
    get b() { return this.app.battle; }
    get run() { return this.app.run; }
    _handCard(id) {
      const b = this.b;
      if (!b) return null;
      const slotted = new Set(b.slots.filter(Boolean).map((h) => h.uid));
      return b.hand.find((h) => h.id === id && !slotted.has(h.uid)) || null;
    }
    _cardEl(uid) { return uid ? document.querySelector(`#bt-cards-row .v14-card[data-uid="${uid}"]`) : null; }
    _slotIs(i, id) { const b = this.b; return Boolean(b && b.slots[i] && b.slots[i].id === id); }
    _battleIdle(round) { const b = this.b; return Boolean(b && !this.app.busy && b.round === round && !$('battle-view').classList.contains('hidden')); }
    _visible(id) { const el = $(id); return Boolean(el && !el.classList.contains('hidden') && el.offsetParent !== null); }

    // ─── steps ───────────────────────────────────────────────────────
    _buildSteps() {
      const T = this;
      const metrics = () => document.querySelector('#fc-core-content .v14-fc-metrics');
      const defense = () => metrics()?.querySelector('.shield.is-leak, .shield') || metrics();
      const forecast = () => window.MT.V14_ENGINE.forecast(T.b, T.b.slots, T.app.getRemainingHand());
      const won = () => T._visible('payout-modal');
      const inShop = () => T.run?.phase === 'shop' && T._visible('market-main-stage');
      const slotRect = i => ({ x: SLOT_X[i] - 70, y: 275, w: 140, h: 165 });
      const dragStep = (id, slot, text, extraTarget = metrics) => {
        const cardId = () => typeof id === 'function' ? id() : id;
        return {
          text,
          target: () => {
            const hand = T.app.getRemainingHand();
            // 两张相同的剑客都可拖动。手指只示范一张，两个选项都亮起。
            const cards = id ? hand.filter(h => h.id === cardId()).map(h => T._cardEl(h.uid)) : [$('bt-cards-row')];
            return [slotRect(slot), ...cards, extraTarget()].slice(0, 3);
          },
          finger: () => {
            const h = id && T._handCard(cardId());
            const el = h && T._cardEl(h.uid);
            return el ? { from: el, to: { x: SLOT_X[slot], y: 350 } } : null;
          },
          allowCards: () => T.app.getRemainingHand().filter(h => !id || h.id === cardId()).map(h => h.uid),
          allowSlot: slot,
          done: () => id ? T._slotIs(slot, cardId()) : Boolean(T.b?.slots[slot]),
          skipIf: won
        };
      };
      const strikeStep = (nextRound, text) => ({
        text,
        target: () => [metrics(), $('btn-bt-strike'), nextRound === 2 ? $('bt-blade-gauge') : BOSS_RECT],
        finger: () => ({ tap: $('btn-bt-strike') }),
        allowButtons: ['btn-bt-strike'],
        done: () => T._battleIdle(nextRound),
        skipIf: won
      });
      // 两次点击都是正式商店的操作。关闭详情后可重新点选，手势会指回货架。
      const inspectStep = (selector, intro, confirm, done) => {
        const offer = () => document.querySelector(selector);
        const pop = () => T._visible('shop-detail-popover') ? $('shop-detail-popover') : null;
        return {
          text: () => pop() ? confirm : intro,
          live: true,
          target: () => [offer(), pop() || $('hud-gold')],
          finger: () => ({ tap: pop()?.querySelector('.sdp-btn-confirm') || offer() }),
          allowShop: [selector, '#shop-detail-popover'],
          ready: inShop,
          done
        };
      };
      return [
        {
          text: '首领头顶写着<b>蓄势</b>，这回合它不会攻击。<br>最多派 <b>3 人</b>上桥，<b>从右往左</b>依次出手。',
          target: () => [BOSS_RECT],
          button: '试试连招',
          ready: () => T._battleIdle(1)
        },
        dragStep('st_scout', 0, '把<b>破甲斥候</b>拖到最右边的 <b>1 号位</b>。<br>斥候先打出<b>易伤</b>，队友就能打出 <b>1.4 倍</b>伤害。'),
        dragStep('st_blade', 1, '任选一张<b>追风剑客</b>，拖到中间的 <b>2 号位</b>。<br>剑客紧跟斥候，就能吃到易伤加成。'),
        dragStep('st_drummer', 2, '把<b>催阵鼓手</b>拖到最左边的 <b>3 号位</b>。<br>他让右邻剑客再打一次，看上方段数怎么变。'),
        strikeStep(2, () => {
          const f = forecast();
          return '预估 <b>' + f.hits + ' 段，共 ' + f.directDmg + ' 伤害</b>。点<b>出击</b>看左上剑势。<br>队员每打满 <b>3 段</b>，露西娅就追斩一次。';
        }),
        dragStep('st_guard', 2, '首领要攻击了！把<b>镜湖盾卫</b>拖到 <b>3 号位</b>。<br>卡面蓝盾是守值。这回合盾卫额外加 <b>13 盾</b>。', () => BOSS_RECT),
        dragStep(null, 0, () => {
          const f = forecast();
          return '<b>' + f.shieldTotal + ' 盾</b>对上<b>来袭 ' + f.incomingDmg + '</b>，' +
            (f.incomingLost ? '会掉 <b>' + f.incomingLost + ' 血</b>。' : '已经能全挡。') +
            '<br>任选一人拖到 <b>1 号位</b>，他的守值也能加盾。';
        }, defense),
        dragStep(null, 1, () => {
          const f = forecast();
          return (f.incomingLost ? '还差 <b>' + f.incomingLost + ' 盾</b>，找守值高的队员' : '现在能<b>全挡</b>了，选个能打的队员') +
            '放到 <b>2 号位</b>。';
        }, defense),
        strikeStep(3, () => {
          const f = forecast();
          return '上方预估 <b>' + f.shieldTotal + ' 盾 / 来袭 ' + f.incomingDmg + '</b>。<br>' +
            (f.incomingLost ? '先扣盾，再掉 <b>' + f.incomingLost + ' 血</b>。' : '<b>全挡</b>，这次不掉血。') +
            '点<b>出击</b>验证一下。';
        }),
        {
          text: () => T.app.discardPicks.size
            ? '已选 <b>' + T.app.discardPicks.size + ' 张</b>，再点可以取消。<br>点<b>换牌</b>补满手牌，消耗 1 次机会。'
            : '这场还可以换牌 <b>' + T.b.discardsLeft + ' 次</b>，每次最多换 4 张。<br>' +
              (T._handCard('st_app_discard') ? '试着点选<b>棘背弯刀手</b>，换掉他全队增伤。' : '点选想换掉的手牌。'),
          live: true,
          target: () => {
            const row = T._toStage($('bt-cards-row'));
            if (!row || !T.app.discardPicks.size) return [row];
            // 选中的牌会上移放大，让高亮框包住卡面上的攻守数字。
            const top = Math.min(row.y, ...Array.from(T.app.discardPicks, uid => T._toStage(T._cardEl(uid))?.y ?? row.y));
            return [{ ...row, y: top, h: row.h + row.y - top }, $('btn-bt-discard')];
          },
          finger: () => T.app.discardPicks.size ? { tap: $('btn-bt-discard') } : null,
          allowCards: () => T.app.getRemainingHand().map(h => h.uid),
          allowButtons: ['btn-bt-discard'],
          noDrag: true,
          done: () => T.b && T.b.discardsLeft < T._discardsAtStep,
          onEnter: () => { T._discardsAtStep = T.b?.discardsLeft; },
          skipIf: won
        },
        {
          text: '看首领意图，<b>拖牌上桥</b>。往下拖可撤回。',
          compact: true,
          free: true,
          allowCards: () => 'all',
          allowButtons: ['btn-bt-strike', 'btn-bt-discard'],
          done: won
        },
        {
          text: '赢了！结算时每留 <b>5G</b> 多得 <b>1G</b> 利息，最多 5G。<br>点<b>前往商店</b>，把赏金花在能配合队员的秘宝上。',
          target: () => [$('po-card')],
          finger: () => ({ tap: $('po-next-btn') }),
          allowButtons: ['po-next-btn'],
          ready: () => won() && !$('po-next-btn').disabled,
          done: inShop
        },
        inspectStep('.camp-relic[data-buyr="0"]',
          '点开<b>穿甲金箭</b>。还记得斥候打出的<b>易伤</b>吗？<br>这件秘宝就能接上刚才的连招。',
          '首领易伤时，全队额外增伤 <b>30%</b>。<br>点<b>确认购入</b>，这局接下来的战斗都能用。',
          () => T.run?.relics.length > 0),
        {
          ...inspectStep('.camp-pack[data-pack-idx="0"]',
            '想加新队员，点开<b>普通招募包</b>。',
            '点<b>开包</b>。优先找能接在斥候后面打伤害的队员。',
            () => Boolean(T.app.activePackState) || T.run?.roster.length > T._rosterAtPack),
          onEnter: () => { T._rosterAtPack = T.run?.roster.length; }
        },
        {
          text: () => {
            const phase = T.app.packReveal?.phase;
            if (phase === 'pick') return '选一名队员。可优先考虑<b>高攻击或多段</b>。';
            if (phase === 'dealt') return T.app.packReveal.autoFlipping ? '看看谁来加入小队。' : '点<b>全部翻开</b>，看看有哪些队员。';
            if (phase === 'charging' || phase === 'burst') return '新队员即将登场。';
            return '点一下<b>招募包</b>，撕开包装。';
          },
          live: true,
          compact: true,
          float: true,
          done: () => !T.app.activePackState && T.run?.roster.length > T._rosterAtPack
        },
        {
          text: () => '带上<b>' + T.run.roster[T._rosterAtPack].shortName + '</b>和<b>穿甲金箭</b>。<br>点<b>出战</b>，试试这笔钱花得值不值。',
          target: () => [$('btn-shop-next')],
          finger: () => ({ tap: $('btn-shop-next') }),
          allowShop: ['#btn-shop-next'],
          done: () => T.b?.wave === 2
        },
        {
          text: () => T.app.discardPicks.size
            ? '点<b>换牌</b>找斥候。<br>只换掉选中的盾卫，新人留在手里。'
            : '手里缺<b>破甲斥候</b>，先留住<b>' + T.recruit.shortName + '</b>。<br>前哨在蓄势，点选暂时用不上的<b>镜湖盾卫</b>。',
          live: true,
          target: () => [T._cardEl(T._handCard('st_guard')?.uid), T._cardEl(T.recruit.uid), $('btn-bt-discard')],
          finger: () => ({ tap: T.app.discardPicks.size ? $('btn-bt-discard') : T._cardEl(T._handCard('st_guard')?.uid) }),
          allowCards: () => [T._handCard('st_guard')?.uid],
          allowButtons: ['btn-bt-discard'],
          noDrag: true,
          done: () => Boolean(T._handCard('st_scout'))
        },
        dragStep('st_scout', 0, '抽到<b>破甲斥候</b>了！拖到 <b>1 号位</b>挂易伤。<br>实战中抽牌随机，留住主力再找搭档。'),
        dragStep(() => T.recruit.id, 1, () =>
          '把新招的<b>' + T.recruit.shortName + '</b>放在 <b>2 号位</b>。<br>' + RECRUITS[T.recruit.id] + '。'),
        dragStep(null, 2, '最后一位你来定。试试让<b>鼓手</b>帮新人再动，<br>或派<b>剑客</b>跟斩。拖到 <b>3 号位</b>。'),
        {
          text: () => {
            const { base, boosted } = T._compareArrow();
            const action = $('btn-bt-strike').querySelector('b')?.textContent || '出击';
            return '同一手预估 <b>' + base + ' → ' + boosted + '</b>，穿甲金箭多打 <b>' + (boosted - base) + '</b>。<br>可替换 <b>3 号位</b>比较伤害，或点<b>' + action + '</b>。';
          },
          live: true,
          target: () => [metrics(), $('btn-bt-strike'), slotRect(2)],
          finger: () => ({ tap: $('btn-bt-strike') }),
          allowCards: () => T.app.getRemainingHand().map(h => h.uid),
          allowSlot: 2,
          allowButtons: ['btn-bt-strike'],
          done: () => T._battleIdle(2)
        },
        {
          text: '快赢了！看预估伤害，派队员收尾。',
          compact: true,
          free: true,
          allowCards: () => 'all',
          allowButtons: ['btn-bt-strike', 'btn-bt-discard']
        }
      ];
    }

    // ─── step machine ────────────────────────────────────────────────
    // Battle sync replaces the whole hand. Shop, payout and pack transitions
    // happen asynchronously. Observe their boundaries, never the animated tree.
    _watch() {
      this._stopWatching();
      this._refresh = () => this.refresh();
      this._changes = new MutationObserver(this._refresh);
      for (const id of ['battle-view', 'payout-modal', 'market-main-stage', 'shop-detail-popover']) {
        const el = $(id);
        if (el) this._changes.observe(el, { attributes: true, attributeFilter: ['class'], childList: true });
      }
      this._changes.observe($('po-next-btn'), { attributes: true, attributeFilter: ['disabled'] });
      this._changes.observe($('bt-cards-row'), { childList: true });
      // The pack screen is created lazily on first purchase.
      this._changes.observe(this.app.stage, { childList: true });
      this._trackPack();
      this._onMotionEnd = e => {
        if (e.target.matches?.('#bt-cards-row .v14-card, #shop-detail-popover, #po-card, .camp-relic, .camp-pack')) this.refresh();
      };
      this.app.stage.addEventListener('transitionend', this._onMotionEnd);
      this.app.stage.addEventListener('animationend', this._onMotionEnd);
      window.addEventListener('pageshow', this._refresh);
      document.addEventListener('visibilitychange', this._refresh);
    }

    _trackPack() {
      const pack = $('pr-root');
      if (pack && pack !== this._pack) {
        this._pack = pack;
        this._changes.observe(pack, { attributes: true, attributeFilter: ['class'], childList: true });
        // Flip-all clears this persistent hint before the first card lands.
        const hint = pack.querySelector('.pr-hint');
        if (hint) this._changes.observe(hint, { childList: true });
      }
    }

    refresh() {
      if (!this._changes || this._frame) return;
      this._frame = requestAnimationFrame(() => {
        this._frame = 0;
        this._trackPack();
        this._tick();
      });
    }

    _stopWatching() {
      if (!this._changes) return;
      this._stopDragDemo();
      this._changes.disconnect();
      this._changes = this._pack = null;
      cancelAnimationFrame(this._frame);
      this._frame = 0;
      this.app.stage.removeEventListener('transitionend', this._onMotionEnd);
      this.app.stage.removeEventListener('animationend', this._onMotionEnd);
      window.removeEventListener('pageshow', this._refresh);
      document.removeEventListener('visibilitychange', this._refresh);
    }

    _enterStep() {
      const st = this.steps[this.idx];
      if (!st) return;
      this._readyShown = false;
      if (st.onEnter) st.onEnter();
      this.root.querySelector('.tut-bubble').classList.add('hidden');
    }

    _next() {
      this.idx += 1;
      if (this.idx >= this.steps.length) return;
      this._enterStep();
    }

    _tick() {
      if (!this.active || !this._changes) return;
      let st = this.steps[this.idx];
      if (!st) return;
      while (st && ((st.skipIf && st.skipIf()) || (st.done && st.done()))) {
        this._next();
        st = this.steps[this.idx];
      }
      if (!st) return;
      const battleBusy = Boolean(this.app.busy && !$('battle-view').classList.contains('hidden') && !this._visible('payout-modal'));
      const ready = !battleBusy && (!st.ready || st.ready());
      this.root.classList.toggle('waiting', !ready);
      if (!ready) { this._stopDragDemo(); this._unlockAll(); return; }
      if (!this._readyShown || st.live) {
        const html = typeof st.text === 'function' ? st.text() : st.text;
        if (!this._readyShown || html !== this._bubbleText) this._renderBubble(st, html);
      }
      this._applyLocks(st);
      this._place(st);
    }

    // ─── input locks (touch-safe: only the step's targets stay usable) ─
    _applyLocks(st) {
      const battleOn = !$('battle-view').classList.contains('hidden');
      // hand cards: default locked unless the step explicitly allows cards
      const allowCards = st.allowCards ? st.allowCards() : [];
      document.querySelectorAll('#bt-cards-row .v14-card').forEach((el) => {
        const ok = allowCards === 'all' || allowCards.includes(el.dataset.uid);
        el.classList.toggle('tut-locked', !ok);
        el.classList.toggle('tut-nodrag', Boolean(st.noDrag));
      });
      // battle buttons & top HUD / pile buttons
      ['btn-bt-strike', 'btn-bt-discard'].forEach((id) => {
        const el = $(id);
        if (el) el.classList.toggle('tut-locked', battleOn && !(st.allowButtons || []).includes(id));
      });
      document.querySelectorAll('#battle-top-bar button, #bt-hero-medallion, #btn-draw-pile, #btn-discard-pile, #btn-hero-burst').forEach((el) => {
        el.classList.toggle('tut-locked', battleOn && !(st.allowButtons || []).includes(el.id));
      });
      // pack reveal overlay: lock abandon & ad-reroll during tutorial so a recruit is guaranteed
      document.querySelectorAll('#pr-root [data-act="abandon"], #pr-root [data-act="reroll"], #btn-pack-abandon, #btn-pack-ad-reroll').forEach((el) => {
        el.classList.toggle('tut-locked', true);
      });
      const po = $('po-next-btn');
      if (po) po.classList.toggle('tut-locked', !(st.allowButtons || []).includes('po-next-btn'));
      // shop: everything pressable except the allowed selectors
      const shopOn = this._visible('market-main-stage');
      const allowSel = st.allowShop || [];
      document.querySelectorAll('#market-main-stage [data-pressable], #market-main-stage button, #top-hud button, #top-relic-rack button, #shop-detail-popover button').forEach((el) => {
        const ok = !shopOn || allowSel.some((sel) => el.matches(sel) || el.closest(sel));
        el.classList.toggle('tut-locked', !ok);
      });
    }

    _unlockAll() {
      document.querySelectorAll('.tut-locked, .tut-nodrag').forEach((el) => el.classList.remove('tut-locked', 'tut-nodrag'));
    }

    // ─── overlay ─────────────────────────────────────────────────────
    _ensureRoot() {
      if (this.root) return;
      const root = document.createElement('div');
      root.id = 'tut-root';
      root.className = 'tut-root hidden';
      root.innerHTML = `
        <canvas class="tut-dim" width="${SW}" height="${SH}" aria-hidden="true"></canvas>
        <div class="tut-hole" aria-hidden="true"></div>
        <div class="tut-hole2" aria-hidden="true"></div>
        <div class="tut-hole3" aria-hidden="true"></div>
        <div class="tut-finger" aria-hidden="true"><i></i></div>
        <div class="tut-bubble" role="dialog" aria-live="polite">
          <div class="tut-text"></div>
          <button type="button" class="tut-btn"></button>
        </div>
        <button type="button" class="tut-skip">跳过教程</button>
        <div class="tut-finish hidden" role="dialog">
          <div class="tut-finish-card">
            <div class="tut-finish-k">TUTORIAL CLEAR</div>
            <div class="tut-finish-t">教程完成</div>
            <ul class="tut-finish-list">
              <li class="tut-result"></li>
              <li>从右往左出手。先挂易伤，再派主力进攻。</li>
              <li>缺搭档时保留核心队员，换掉暂时用不上的牌。</li>
              <li>正式冒险共 8 章。每章先打前哨，再战首领。</li>
            </ul>
            <div class="tut-finish-reward"></div>
            <button type="button" class="tut-finish-go">去选主将 →</button>
          </div>
        </div>
        <div class="tut-confirm hidden" role="dialog">
          <div class="tut-finish-card">
            <div class="tut-finish-t">跳过教程？</div>
            <p class="tut-confirm-p">跳过后不会再自动出现，之后可以在主界面右上角的【教程】里重看。</p>
            <div class="tut-confirm-row">
              <button type="button" class="tut-confirm-no">继续教程</button>
              <button type="button" class="tut-confirm-yes">跳过</button>
            </div>
          </div>
        </div>
      `;
      (this.app.stage || document.body).appendChild(root);
      this.root = root;
      this._holes = [...root.querySelectorAll('.tut-hole, .tut-hole2, .tut-hole3')];
      // 手牌重建后连点，下一帧前先同步输入锁。
      document.addEventListener('pointerdown', e => {
        if (!this._frame || this.app.busy) return;
        if (e.target.closest?.('#btn-bt-strike')) {
          // 替换队员后立刻出击，也要按最终阵容记录对照。
          this._tick();
          return;
        }
        const card = e.target.closest?.('#bt-cards-row .v14-card');
        if (!card) return;
        this._tick();
        if (card.classList.contains('tut-locked')) e.stopPropagation();
      }, true);
      root.querySelector('.tut-btn').onclick = () => {
        const st = this.steps[this.idx];
        if (st && st.button) { this._next(); this.refresh(); }
      };
      root.querySelector('.tut-skip').onclick = () => root.querySelector('.tut-confirm').classList.remove('hidden');
      root.querySelector('.tut-confirm-no').onclick = () => root.querySelector('.tut-confirm').classList.add('hidden');
      root.querySelector('.tut-confirm-yes').onclick = () => {
        root.querySelector('.tut-confirm').classList.add('hidden');
        this.app.endTutorial(false);
      };
      root.querySelector('.tut-finish-go').onclick = () => {
        root.querySelector('.tut-finish').classList.add('hidden');
        this.app.endTutorial(true);
      };
    }

    showRematchResult() {
      const replay = Boolean(this.app.meta.data.tutorialRewarded);
      const score = this.comparison;
      this.root.querySelector('.tut-result').textContent = score
        ? '前哨首回合，' + this.recruit.shortName + '接上斥候，穿甲金箭让整队预估伤害多了 ' + (score.boosted - score.base) + '。'
        : '穿甲金箭会增强打向易伤敌人的攻击。';
      this.root.querySelector('.tut-skip').classList.add('hidden');
      this.root.querySelector('.tut-confirm').classList.add('hidden');
      this.root.querySelector('.tut-finish-reward').innerHTML = replay ? '' : '首次完成奖励 <b>+10 宝珠碎片</b>';
      this.root.querySelector('.tut-finish').classList.remove('hidden');
      this.root.querySelector('.tut-bubble').classList.add('hidden');
      this.root.querySelector('.tut-finger').classList.add('hidden');
      this.root.querySelectorAll('.tut-hole, .tut-hole2, .tut-hole3').forEach((h) => h.classList.add('hidden'));
      this._maskKey = null;
      this._unlockAll();
      this._stopWatching();
    }

    _renderBubble(st, html) {
      this._readyShown = true;
      this._bubbleText = html;
      const bubble = this.root.querySelector('.tut-bubble');
      bubble.classList.remove('hidden');
      // 操作提示穿透到背后的真实按钮，只有带确认按钮的一步接收点击。
      bubble.style.pointerEvents = st.button ? 'auto' : 'none';
      bubble.classList.toggle('compact', Boolean(st.compact));
      bubble.querySelector('.tut-text').innerHTML = html;
      const btn = bubble.querySelector('.tut-btn');
      btn.classList.toggle('hidden', !st.button);
      btn.textContent = st.button || '';
      bubble.classList.remove('pop');
      bubble.classList.add('pop');
    }

    _toStage(el) {
      if (!el) return null;
      if (!(el instanceof Element)) return el; // already a stage rect
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height) return null;
      const s = (this.app.stage || document.body).getBoundingClientRect();
      const k = s.width / SW || 1;
      return { x: (r.left - s.left) / k, y: (r.top - s.top) / k, w: r.width / k, h: r.height / k };
    }

    _place(st) {
      const holes = this._holes;
      const rects = (st.target ? st.target() : []).map((t) => this._toStage(t)).filter(Boolean);
      const pad = 8;
      // One cached dim bitmap at stage resolution. Clear each cutout
      // independently so overlapping spotlights remain transparent.
      const noDim = !rects.length || Boolean(st.float);
      const bounds = rects.map(r => [Math.round(r.x)-pad, Math.round(r.y)-pad,
        Math.round(r.w)+pad*2, Math.round(r.h)+pad*2]);
      const key = noDim ? '' : bounds.join('/');
      if (key !== this._maskKey) {
        this._maskKey = key;
        this.root.classList.toggle('no-dim', noDim);
        const g = this.root.querySelector('.tut-dim').getContext('2d');
        g.clearRect(0, 0, SW, SH);
        if (!noDim) {
          g.fillStyle = 'rgba(6,5,4,0.62)';
          g.fillRect(0, 0, SW, SH);
          for (const box of bounds) g.clearRect(...box);
        }
        holes.forEach((h, i) => {
          const box = bounds[i];
          h.classList.toggle('hidden', !box || noDim);
          if (!box || noDim) return;
          const [x,y,w,height] = box;
          h.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${height}px`;
        });
      }
      // 桥面和手牌之间仅隔数十像素，提示固定在桥上方。商店详情展开时，
      // 提示避开整个弹层和被选商品，以免挡住确认、取消和二次点选。
      const bubble = this.root.querySelector('.tut-bubble');
      bubble.classList.toggle('hidden', Boolean(st.free && (this.b?.slots.some(Boolean) || this.app.discardPicks.size)));
      const bw = bubble.offsetWidth || 440, bh = bubble.offsetHeight || 90;
      const clampX = x => Math.max(18, Math.min(SW - bw - 18, x));
      const clampY = y => Math.max(24, Math.min(SH - bh - 18, y));
      let bx = st.float ? 38 : (SW-bw)/2, by = st.float ? 76 : 164;
      if (st.allowShop && rects.length) {
        const r = rects[0], gap = 24;
        const choices = [
          [r.x+r.w/2-bw/2,r.y-bh-gap],
          [r.x+r.w/2-bw/2,r.y+r.h+gap],
          [SW-bw-26,255], [26,255], [26,116]
        ];
        [bx,by] = choices.find(([x,y]) => rects.every(o =>
          clampX(x)+bw+18 < o.x || clampX(x)>o.x+o.w+18 ||
          clampY(y)+bh+18 < o.y || clampY(y)>o.y+o.h+18)) || choices[0];
      } else if (this._visible('payout-modal')) {
        by = SH-bh-20;
      } else if (rects.includes(BOSS_RECT)) {
        bx = 325;
      }
      bubble.style.left = Math.round(clampX(bx))+'px';
      bubble.style.top = Math.round(clampY(by))+'px';
      // Use fixed transform keyframes. CSS variable interpolation inside
      // infinite keyframes forces a style pass on every frame in WebViews.
      const fg = this.root.querySelector('.tut-finger');
      const f = st.finger?.();
      const source = f && this._toStage(f.tap || f.from);
      if (!source) {
        this._stopDragDemo();
        fg.classList.add('hidden');
        return;
      }
      const x = Math.round(source.x + source.w / 2);
      const y = Math.round(source.y + source.h / 2);
      fg.style.left = x + 'px';
      fg.style.top = y + 'px';
      if (f.tap) {
        this._stopDragDemo();
        fg.className = 'tut-finger tap';
        return;
      }
      fg.className = 'tut-finger drag';
      const end = `translate(${f.to.x-x}px,${f.to.y-y}px) scale(.92)`;
      if (this._dragEnd === end) return;
      this._stopDragDemo();
      this._dragEnd = end;
      this._dragDemo = fg.querySelector('i').animate?.([
        { transform: 'none', opacity: 0, offset: 0 },
        { transform: 'none', opacity: 1, offset: .12 },
        { transform: 'translateY(6px) scale(.92)', offset: .22, easing: 'ease-in-out' },
        { transform: end, opacity: 1, offset: .70 },
        { transform: end, opacity: 0, offset: .85 },
        { transform: end, opacity: 0, offset: 1 }
      ], { duration: 1800, iterations: Infinity });
    }

    _stopDragDemo() {
      this._dragDemo?.cancel();
      this._dragDemo = this._dragEnd = null;
    }
  }

  // ─── contextual tips (real runs only, each once) ────────────────────
  const tips = {
    app: null,
    el: null,
    queue: [],
    showing: false,
    show(id, html) {
      const app = this.app;
      if (!app || !app.meta || !app.meta.shouldShowTip || !app.meta.shouldShowTip(id)) return;
      if (app.run && app.run.isTutorial) return;
      if (app.run?.phase === 'battle' && !app.busy && (app.discardPicks?.size || app.battle?.slots.some(Boolean))) return;
      if (this.queue.some((q) => q.id === id)) return;
      this.queue.push({ id, html });
      if (!this.showing) this._pump();
    },
    _pump() {
      const next = this.queue.shift();
      if (!next) { this.showing = false; return; }
      this.showing = true;
      // 只记录实际展示的内容。玩家先选牌或切场时，队列里的提示仍有下次机会。
      this.app.meta.markTipSeen(next.id);
      if (!this.el) {
        this.el = document.createElement('div');
        this.el.className = 'tip-bubble hidden';
        this.el.innerHTML = '<span class="tip-text"></span><button type="button" class="tip-ok">知道了</button>';
        (this.app.stage || document.body).appendChild(this.el);
        this.el.querySelector('.tip-ok').onclick = () => this._close();
        document.addEventListener('pointerdown', e => {
          if (this.showing && e.target.closest?.('#bt-hand-dock, #battle-canvas, #bt-forecast-bar, #v14-slots-bar')) this.clear();
        }, true);
      }
      // 战场上方预估和首领头顶意图需要始终露出，选牌时再让出整个桥面。
      const battle = this.app.run?.phase === 'battle' && !this.app.busy;
      this.el.style.top = battle ? '164px' : '';
      this.el.style.left = battle ? '42%' : '';
      this.el.style.maxWidth = battle ? '580px' : '';
      this.el.querySelector('.tip-text').innerHTML = next.html;
      this.el.classList.remove('hidden', 'pop');
      void this.el.offsetWidth;
      this.el.classList.add('pop');
      clearTimeout(this._t);
      this._t = setTimeout(() => this._close(), 7000);
    },
    clear() {
      clearTimeout(this._t);
      this.queue.length = 0;
      this.showing = false;
      this.el?.classList.add('hidden');
    },
    _close() {
      clearTimeout(this._t);
      if (this.el) this.el.classList.add('hidden');
      this._t = setTimeout(() => this._pump(), 250);
    }
  };

  window.MT.TutorialDirector = TutorialDirector;
  window.MT.tips = tips;
})();
