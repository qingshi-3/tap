/* Tutorial level + contextual tips.
 *
 * TutorialDirector drives a scripted first run (hero 01, fixed wave-1 draw
 * order, fixed first shop) through real game screens. Each step names a
 * target to spotlight, a bubble text, what the player may touch, and a
 * predicate on game state that completes it. A 150ms tick re-applies the
 * spotlight and input locks, so it survives the game re-rendering its DOM.
 *
 *  wave 1 · round 1  Boss 蓄势（不攻击）：出手顺序 + 连携   (斥候 → 剑客 → 鼓手)
 *         · round 2  Boss 出伤：守值 = 护盾                  (剑客 + 任意 + 盾卫)
 *         · round 3  换牌池，然后自由收尾
 *  （核心循环 v2：教程 Boss 的循环固定为 蓄势 → 重击 → 蓄势 → 重击，见 v14Main.startWaveBattle）
 *  payout → first shop: 金币 / 秘宝(点一下看、再点买) / 招募包 / 战位强化 / 出战
 *
 * The tutorial run is isolated: never saved as a resumable run, no leaderboard,
 * no achievements; it ends at the first 出战 and returns to the hero select.
 *
 * Tips: MT.tips.show(id, text) shows a one-time bubble in real runs.
 */
(function () {
  window.MT = window.MT || {};
  const $ = (id) => document.getElementById(id);
  const SW = 1280;
  const SH = 720;
  const SLOT_X = [225, 405, 585];
  const BOSS_RECT = { x: 830, y: 110, w: 270, h: 320 };

  class TutorialDirector {
    constructor(app) {
      this.app = app;
      this.root = null;
      this.active = false;
      this.idx = 0;
      this.timer = 0;
      this.stepStartedAt = 0;
      this.steps = this._buildSteps();
    }

    // ─── public ──────────────────────────────────────────────────────
    begin() {
      this._ensureRoot();
      this.active = true;
      this.idx = 0;
      this.root.classList.remove('hidden');
      document.documentElement.classList.add('tut-on');
      this._enterStep();
      clearInterval(this.timer);
      this.timer = setInterval(() => this._tick(), 150);
    }

    end() {
      this.active = false;
      clearInterval(this.timer);
      this.timer = 0;
      this._unlockAll();
      document.documentElement.classList.remove('tut-on');
      if (this.root) this.root.classList.add('hidden');
    }

    // the game calls this when the player presses 出战 in the tutorial shop
    onSortie() {
      if (!this.active) return;
      this._showFinish();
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
      const dragStep = (id, slot, text) => ({
        text,
        target: () => {
          const h = T._handCard(id);
          const metrics = document.querySelector('#fc-core-content .v14-fc-metrics');
          return [T._cardEl(h && h.uid), { x: SLOT_X[slot] - 70, y: 250, w: 140, h: 190 }, metrics];
        },
        finger: () => {
          const h = T._handCard(id);
          const el = T._cardEl(h && h.uid);
          return el ? { from: el, to: { x: SLOT_X[slot], y: 350 } } : null;
        },
        allowCards: () => { const h = T._handCard(id); return h ? [h.uid] : []; },
        allowSlot: slot,
        done: () => T._slotIs(slot, id)
      });
      return [
        { // 0
          text: '欢迎来到王牌小队！<br>每回合最多派 <b>3 名队员</b>上桥出手，从左到右配合打倒 Boss。',
          button: '开始',
          ready: () => T._battleIdle(1)
        },
        { // 核心循环 v2：先讲节奏
          text: '先看 <b>Boss 头顶</b>：它这回合在<b>蓄势</b>，<b>不攻击</b>。<br>Boss 会按固定的循环出招：几回合出题，一回合<b>出伤</b>。不挨打的回合，放心全力输出！',
          target: () => [BOSS_RECT],
          button: '全力输出'
        },
        dragStep('st_scout', 0, '按住<b>【破甲斥候】</b>，拖到桥上的 <b>1 号位</b>：<br>它命中后让 Boss <b>易伤（×1.4）</b>，后面的队员打得更痛。'),
        dragStep('st_blade', 1, '<b>【追风剑客】</b>放 <b>2 号位</b>，吃到易伤。'),
        dragStep('st_drummer', 2, '<b>【催阵鼓手】</b>放 <b>3 号位</b>：<br>它行动后让<b>左边的追风剑客再出手一次</b>，1 回合打出 <b>4 段</b>。'),
        {
          text: '队员从 1 号位开始<b>从左到右</b>依次出手。<br>看左上角<b>露西娅的剑势槽</b>：我方每累计 <b>3 段出手</b>，她就会冲出<b>追斩</b>一刀！',
          target: () => [$('bt-blade-gauge'), BOSS_RECT],
          button: '明白'
        },
        {
          text: '底部会实时预告本手伤害与段数。点<b>【出击】</b>！',
          target: () => [document.querySelector('#fc-core-content .v14-fc-metrics') || $('bt-forecast-bar'), $('btn-bt-strike')],
          finger: () => ({ tap: $('btn-bt-strike') }),
          allowButtons: ['btn-bt-strike'],
          done: () => T._battleIdle(2) || T._visible('payout-modal')
        },
        { // 出伤回合：守值
          text: '注意！这回合 Boss 要<b>出伤</b>，头顶写着它要打多少。<br>每张卡右上角的 <b>🛡 数字是守值</b>：派上场的队员，守值加起来就是本回合<b>护盾</b>，先扣护盾再扣血。',
          target: () => [BOSS_RECT, document.querySelector('#bt-cards-row .v14-card .v14-card-def')],
          button: '怎么守？',
          skipIf: () => T._visible('payout-modal')
        },
        Object.assign(dragStep('st_guard', 2, '<b>【镜湖盾卫】</b>放 <b>3 号位</b>：<br>它守值高，出手时还会按 <b>Boss 本回合要打的伤害</b>再加一层护盾。'), { skipIf: () => T._visible('payout-modal') }),
        {
          text: '再从手里任选<b>两名队员</b>放到 <b>1、2 号位</b>：输出和守值都会算上。',
          target: () => [{ x: SLOT_X[0] - 70, y: 250, w: 320, h: 190 }, $('bt-cards-row')],
          allowCards: () => 'all',
          done: () => Boolean(T.b && T.b.slots[0] && T.b.slots[1]),
          skipIf: () => T._visible('payout-modal')
        },
        {
          text: '底部的 <b>🛡 护盾 / 来袭</b> 告诉你这回合能挡多少、会掉多少血。<br>挡不住也没关系，<b>在它下次出伤前打死它</b>同样是解法。点<b>【出击】</b>！',
          target: () => [document.querySelector('#fc-core-content .v14-fc-metrics') || $('bt-forecast-bar'), $('btn-bt-strike')],
          finger: () => ({ tap: $('btn-bt-strike') }),
          allowButtons: ['btn-bt-strike'],
          done: () => T._battleIdle(3) || T._visible('payout-modal'),
          skipIf: () => T._visible('payout-modal')
        },
        {
          text: '每场一共有 <b>5 次换牌</b>，自己决定哪回合用。<br>手牌不顺手时，点选不想要的牌再点<b>【换牌】</b>：换掉的牌进弃牌堆，抽牌堆空了会自动洗牌。',
          button: '试试',
          skipIf: () => T._visible('payout-modal')
        },
        {
          text: '点一下手里的任意一张牌选中它。',
          target: () => { const h = T._handCard('st_blade') || (T.b && T.b.hand[0]); return [T._cardEl(h && h.uid)]; },
          finger: () => { const h = T._handCard('st_blade') || (T.b && T.b.hand[0]); return { tap: T._cardEl(h && h.uid) }; },
          allowCards: () => { const h = T._handCard('st_blade') || (T.b && T.b.hand[0]); return h ? [h.uid] : []; },
          noDrag: true,
          done: () => T.app.discardPicks && T.app.discardPicks.size > 0,
          skipIf: () => T._visible('payout-modal')
        },
        {
          text: '点<b>【换牌】</b>，把它换成一张新牌。',
          target: () => [$('btn-bt-discard')],
          finger: () => ({ tap: $('btn-bt-discard') }),
          allowButtons: ['btn-bt-discard'],
          allowCards: () => [],
          noDrag: true,
          done: () => T.b && T.b.discardsLeft < T._discardsAtStep,
          onEnter: () => { T._discardsAtStep = T.b ? T.b.discardsLeft : 0; },
          skipIf: () => T._visible('payout-modal')
        },
        {
          text: '现在自由出手，<b>把 Boss 打倒</b>！',
          compact: true,
          allowCards: () => 'all',
          allowButtons: ['btn-bt-strike', 'btn-bt-discard'],
          done: () => T._visible('payout-modal'),
          skipIf: () => T._visible('payout-modal')
        },
        {
          text: '赢了！击败首领有<b>赏金</b>，没花完的金币每 <b>5G 生 1G 利息</b>，所有<b>基础卡还会自动升 1 级</b>并回复小队血量。',
          target: () => [$('po-card')],
          button: '好的',
          ready: () => T._visible('payout-modal') && !$('po-next-btn').disabled,
          skipIf: () => T.run && T.run.phase === 'shop' && T._visible('market-main-stage')
        },
        {
          text: '点这里去<b>备战营地</b>。',
          target: () => [$('po-next-btn')],
          finger: () => ({ tap: $('po-next-btn') }),
          allowButtons: ['po-next-btn'],
          done: () => T.run && T.run.phase === 'shop' && T._visible('market-main-stage'),
          skipIf: () => T.run && T.run.phase === 'shop' && T._visible('market-main-stage')
        },
        {
          text: '这里是<b>备战营地</b>。<br>正式对局共 8 章（前哨战 → 首领战），每场战后都能回这里用金币强化小队。',
          button: '好的',
          ready: () => T._visible('market-main-stage')
        },
        {
          text: '这是你的<b>金币</b>。',
          target: () => [document.querySelector('#tavern-view .camp-gold')],
          button: '知道了'
        },
        {
          text: '<b>秘宝</b>装上后整局生效，和队员技能叠加倍率。<br>点一下这件秘宝，先看它的详情。',
          target: () => [document.querySelector('.camp-relic[data-buyr="0"]')],
          finger: () => ({ tap: document.querySelector('.camp-relic[data-buyr="0"]') }),
          allowShop: ['.camp-relic[data-buyr="0"]'],
          done: () => T.app.inspectedShopKey === 'relic:0' || T.app.inspectedShopKey === 'goods:0' || (T.run && T.run.relics.length > 0)
        },
        {
          text: '看好了就点<b>【确认购入】</b>（或者再点一下秘宝）买下它。',
          target: () => [$('shop-detail-popover'), document.querySelector('.camp-relic[data-buyr="0"]')],
          finger: () => ({ tap: document.querySelector('#shop-detail-popover .sdp-btn-confirm') || document.querySelector('.camp-relic[data-buyr="0"]') }),
          allowShop: ['.camp-relic[data-buyr="0"]', '#shop-detail-popover'],
          done: () => T.run && T.run.relics.length > 0
        },
        {
          text: '<b>招募包</b>能招到各流派新队员。点它，再点<b>【开包】</b>。',
          target: () => [document.querySelector('.camp-pack[data-pack="pack_hero"]'), $('shop-detail-popover')],
          finger: () => ({ tap: document.querySelector('#shop-detail-popover:not(.hidden) .sdp-btn-confirm') || document.querySelector('.camp-pack[data-pack="pack_hero"]') }),
          allowShop: ['.camp-pack[data-pack="pack_hero"]', '#shop-detail-popover'],
          onEnter: () => { T._rosterAtPack = T.run ? T.run.roster.length : 0; },
          done: () => Boolean(T.app.activePackState) || (T.run && T.run.roster.length > T._rosterAtPack)
        },
        {
          text: '点卡包撕开 → <b>按住</b>卡牌蓄力、<b>松手</b>翻开 → 最后选一名队员加入小队。',
          compact: true,
          float: true,
          done: () => !T.app.activePackState && T.run && T.run.roster.length > T._rosterAtPack
        },
        {
          text: '右侧展示<b>首领契约</b>；每章击败首领后会出现强力永久契约，上方货架也会随机刷出站位强化。',
          target: () => [document.querySelector('#shop-packs-row .camp-group.contract')],
          button: '好的'
        },
        {
          text: '准备好了就点<b>【出战】</b>！',
          target: () => [$('btn-shop-next')],
          finger: () => ({ tap: $('btn-shop-next') }),
          allowShop: ['#btn-shop-next']
        }
      ];
    }

    // ─── step machine ────────────────────────────────────────────────
    _enterStep() {
      const st = this.steps[this.idx];
      if (!st) return;
      this.stepStartedAt = performance.now();
      this._readyShown = false;
      if (st.onEnter) st.onEnter();
      this._renderBubble(st, false);
    }

    _next() {
      this.idx += 1;
      if (this.idx >= this.steps.length) return;
      this._enterStep();
    }

    _tick() {
      if (!this.active) return;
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
      if (!ready) { this._unlockAll(); return; }
      if (!this._readyShown) { this._readyShown = true; this._renderBubble(st, true); }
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
      // pack reveal overlay: lock abandon & ad-reroll during tutorial so Step 22 can never softlock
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
        <svg class="tut-dim-svg" viewBox="0 0 ${SW} ${SH}" width="${SW}" height="${SH}" aria-hidden="true">
          <defs>
            <mask id="tut-dim-mask">
              <rect x="0" y="0" width="${SW}" height="${SH}" fill="white" />
              <rect class="tut-mask-rect" x="0" y="0" width="0" height="0" fill="black" />
              <rect class="tut-mask-rect" x="0" y="0" width="0" height="0" fill="black" />
              <rect class="tut-mask-rect" x="0" y="0" width="0" height="0" fill="black" />
            </mask>
          </defs>
          <rect x="0" y="0" width="${SW}" height="${SH}" fill="rgba(6, 5, 4, 0.62)" mask="url(#tut-dim-mask)" />
        </svg>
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
              <li>出手顺序：从左到右依次出手，连携凑满 3 段触发露西娅追斩</li>
              <li>Boss 按循环出招：不攻击的回合放心输出，出伤回合看守值和护盾</li>
              <li>上场队员的守值合计就是本回合护盾；在下次出伤前打死 Boss 也是解法</li>
              <li>每场 5 次换牌，自己分配；换掉的牌进弃牌堆，抽空自动洗牌</li>
              <li>每击败 1 位首领，所有基础卡自动升级</li>
              <li>营地里买秘宝、开招募包、刻铭文、签首领契约</li>
            </ul>
            <div class="tut-finish-reward"></div>
            <button type="button" class="tut-finish-go">开始正式冒险 →</button>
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
      root.querySelector('.tut-btn').onclick = () => {
        const st = this.steps[this.idx];
        if (st && st.button) this._next();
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

    _showFinish() {
      const replay = Boolean(this.app.meta.data.tutorialRewarded);
      this.root.querySelector('.tut-finish-reward').innerHTML = replay ? '' : '首次完成奖励 <b>+10 宝珠碎片</b>';
      this.root.querySelector('.tut-finish').classList.remove('hidden');
      this.root.querySelector('.tut-bubble').classList.add('hidden');
      this.root.querySelector('.tut-finger').classList.add('hidden');
      this.root.querySelectorAll('.tut-hole, .tut-hole2, .tut-hole3').forEach((h) => h.classList.add('hidden'));
      this._unlockAll();
      clearInterval(this.timer);
    }

    _renderBubble(st, ready) {
      const bubble = this.root.querySelector('.tut-bubble');
      bubble.classList.toggle('hidden', !ready);
      bubble.classList.toggle('compact', Boolean(st.compact));
      bubble.querySelector('.tut-text').innerHTML = st.text;
      const btn = bubble.querySelector('.tut-btn');
      btn.classList.toggle('hidden', !st.button);
      btn.textContent = st.button || '';
      bubble.classList.remove('pop');
      void bubble.offsetWidth;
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
      const holes = [this.root.querySelector('.tut-hole'), this.root.querySelector('.tut-hole2'), this.root.querySelector('.tut-hole3')];
      const rects = (st.target ? st.target() : []).map((t) => this._toStage(t)).filter(Boolean);
      const pad = 8;
      holes.forEach((h, i) => {
        const r = rects[i];
        // a single dim layer: the first hole carries the screen-wide shadow
        h.classList.toggle('hidden', !r);
        h.classList.toggle('primary', i === 0);
        if (!r) return;
        h.style.left = `${r.x - pad}px`;
        h.style.top = `${r.y - pad}px`;
        h.style.width = `${r.w + pad * 2}px`;
        h.style.height = `${r.h + pad * 2}px`;
      });
      const noDim = !rects.length || Boolean(st.float);
      this.root.classList.toggle('no-dim', noDim);
      // exact SVG mask cutouts for each spotlight rect (no union bounding-box light leak)
      this.root.querySelectorAll('.tut-mask-rect').forEach((m, i) => {
        const r = !noDim && rects[i];
        if (!r) {
          m.setAttribute('width', '0');
          m.setAttribute('height', '0');
          return;
        }
        m.setAttribute('x', String(Math.max(0, r.x - pad)));
        m.setAttribute('y', String(Math.max(0, r.y - pad)));
        m.setAttribute('width', String(Math.max(0, r.w + pad * 2)));
        m.setAttribute('height', String(Math.max(0, r.h + pad * 2)));
      });
      // bubble: above the main target if it sits low, otherwise below; centred if none
      const bubble = this.root.querySelector('.tut-bubble');
      const bw = bubble.offsetWidth || 420;
      const bh = bubble.offsetHeight || 90;
      let bx = SW / 2 - bw / 2;
      let by = st.float ? 86 : SH / 2 - bh / 2;
      if (rects.length && !st.float) {
        const r = rects[0];
        bx = Math.max(16, Math.min(SW - bw - 16, r.x + r.w / 2 - bw / 2));
        by = r.y + r.h / 2 > SH * 0.55 ? r.y - bh - 26 : r.y + r.h + 26;
        if (by < 64) by = Math.min(SH - bh - 16, r.y + r.h + 26);
        if (by + bh > SH - 8) by = Math.max(64, r.y - bh - 26);
      }
      bubble.style.left = `${Math.round(bx)}px`;
      bubble.style.top = `${Math.round(by)}px`;
      // finger
      const fg = this.root.querySelector('.tut-finger');
      const f = st.finger ? st.finger() : null;
      if (!f) { fg.classList.add('hidden'); return; }
      fg.classList.remove('hidden');
      if (f.tap) {
        const r = this._toStage(f.tap);
        if (!r) { fg.classList.add('hidden'); return; }
        fg.className = 'tut-finger tap';
        fg.style.setProperty('--fx0', `${r.x + r.w / 2}px`);
        fg.style.setProperty('--fy0', `${r.y + r.h / 2}px`);
      } else {
        const a = this._toStage(f.from);
        const bpt = f.to;
        if (!a) { fg.classList.add('hidden'); return; }
        fg.className = 'tut-finger drag';
        fg.style.setProperty('--fx0', `${a.x + a.w / 2}px`);
        fg.style.setProperty('--fy0', `${a.y + a.h / 2}px`);
        fg.style.setProperty('--fx1', `${bpt.x}px`);
        fg.style.setProperty('--fy1', `${bpt.y}px`);
      }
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
      if (this.queue.some((q) => q.id === id)) return;
      app.meta.markTipSeen(id);
      this.queue.push({ id, html });
      if (!this.showing) this._pump();
    },
    _pump() {
      const next = this.queue.shift();
      if (!next) { this.showing = false; return; }
      this.showing = true;
      if (!this.el) {
        this.el = document.createElement('div');
        this.el.className = 'tip-bubble hidden';
        this.el.innerHTML = '<span class="tip-text"></span><button type="button" class="tip-ok">知道了</button>';
        (this.app.stage || document.body).appendChild(this.el);
        this.el.querySelector('.tip-ok').onclick = () => this._close();
      }
      this.el.querySelector('.tip-text').innerHTML = next.html;
      this.el.classList.remove('hidden', 'pop');
      void this.el.offsetWidth;
      this.el.classList.add('pop');
      clearTimeout(this._t);
      this._t = setTimeout(() => this._close(), 7000);
    },
    _close() {
      clearTimeout(this._t);
      if (this.el) this.el.classList.add('hidden');
      setTimeout(() => this._pump(), 250);
    }
  };

  window.MT.TutorialDirector = TutorialDirector;
  window.MT.tips = tips;
})();
