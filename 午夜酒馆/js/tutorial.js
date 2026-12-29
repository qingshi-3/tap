// Independent, non-resumable training battle. Only the first clear awards shards.
(function () {
  window.MT = window.MT || {};
  const $ = (id) => document.getElementById(id);
  const SW = 1280;
  const SH = 720;
  const SLOT_X = window.MT.V14_DATA.SLOT_X;
  // Enemy HP and intent are drawn on the 1280 x 720 battle canvas.
  const BOSS_HP = { x: 815, y: 81, w: 285, h: 49 };
  const BOSS_RECT = { x: 863, y: 134, w: 184, h: 48 };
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
      this._analyticsReplay = !!this.app.meta.data.tutorialDone;
      this._reportedSteps = new Set();
      window.MT.V14_ANALYTICS?.track('tutorial_start', { replay: this._analyticsReplay });
      this.idx = 0;
      this.winText = this.score = null;
      this.root.querySelector('.tut-skip').textContent = '跳过教程';
      this._maskKey = null;
      this.root.classList.add('waiting');
      this.root.querySelector('.tut-confirm').classList.add('hidden');
      this.root.querySelector('.tut-confirm .tut-confirm-p').textContent = this.app.meta.data.tutorialRewarded
        ? '下次可在首页设置里点「重温教程」，从头练习。'
        : '下次可点首页的「新手教学」从头练习，首次完成仍有奖励。';
      this.root.querySelector('.tut-finish').classList.add('hidden');
      this.root.querySelector('.tut-skip').classList.remove('hidden');
      this.root.querySelector('.tut-skip').disabled = false;
      this.root.classList.remove('hidden');
      document.documentElement.classList.add('tut-on');
      this._enterStep();
      this._watch();
      this.refresh();
    }

    end(enteringPractice = false) {
      this.active = false;
      this.checkpoint = null;
      if (!enteringPractice) this.recruitUid = null;
      this.clearPracticeHint();
      this.root?.querySelector('.tut-retry').classList.add('hidden');
      this.awakening = false;
      this.closeGuard?.();
      this.timers?.forEach(clearTimeout);
      this.root?.classList.remove('final-scene');
      this.root?.classList.add('waiting');
      this.showcase = null;
      this.root?.querySelector('.tut-awaken').classList.add('hidden');
      // 选将台重新渲染时会把预览中的主将写回正式选将，先同步到练习前的选择。
      this.app.previewHeroId = this.app.meta.data.selectedHeroId;
      this._stopWatching();
      this._unlockAll();
      document.documentElement.classList.remove('tut-on');
      if (this.root) this.root.classList.add('hidden');
    }

    allowedDropSlot() {
      if (!this.active) return -1;
      const st = this.currentStep;
      return st?.next?.()?.slot ?? -1;
    }

    locksBridgeUnits() { return this.active; }
    blocksDrag() { return this.active && this.allowedDropSlot() < 0; }

    canAct(action, uid) {
      if (!this.active) return true;
      const st = this.currentStep;
      if (!st || this.awakening || !this._changes || this.app.busy ||
          !this.root.querySelector('.tut-confirm').classList.contains('hidden')) return false;
      if (action === 'strike') return !!st.canStrike?.();
      if (action === 'swap') return !!st.guidedSwap && st.allowCards().includes(uid);
      return action === 'place' && !!st.next && st.allowCards().includes(uid);
    }

    get currentStep() { return this.showcase || this.steps[this.idx]; }

    canConfirmSwap() {
      if (this.showcase) return !this.awakening && !!this._changes && this.showcase.canConfirm();
      return this.app.discardPicks.size===1 && this.canAct('swap',[...this.app.discardPicks][0]);
    }

    get b() { return this.app.battle; }
    get run() { return this.app.run; }
    _handCard(id) { return this.app.getRemainingHand().find(h => h.id === id); }
    _cardEl(uid) { return uid ? document.querySelector(`#bt-cards-row .v14-card[data-uid="${uid}"]`) : null; }
    _battleIdle(round) { return this.b?.round === round && !this.app.busy && !$('battle-view').classList.contains('hidden'); }
    _buildSteps() {
      const metrics = () => document.querySelector('#fc-core-content .v14-fc-metrics');
      const stat = kind => document.querySelector('#bt-cards-row .v14-card-'+kind+' svg')?.outerHTML || '';
      const lane = (slot, occupied=false) => ({x:SLOT_X[slot]-70,y:occupied?240:275,w:140,h:occupied?200:165});
      const team = {...lane(2,true),w:SLOT_X[0]-SLOT_X[2]+140};
      const intro = (text,target,button) => ({text,target,button,intro:true,ready:()=>this._battleIdle(1)});
      // Both starter swordsmen are interchangeable. Read the remaining hand on
      // every input so the same copy can never occupy two slots.
      const line = (round, placements, prompt, strike) => {
        const plan = () => placements.map(([id,slot])=>({slot,card:this.b.slots[slot] || this._handCard(id),id}));
        const next = () => this.b?.round === round && plan().find(p=>!this.b.slots[p.slot]);
        const placed = () => this.b?.round === round && plan().every(({card,slot,id}) =>
          card && this.b.slots[slot]?.uid === card.uid && (!id || card.id === id));
        const cardFirst = () => this.app._deployMode() === 'card';
        const openTip = () => document.querySelector('#v14-card-tip:not(.hidden) .deploy-actions');
        const canStrike = () => !!strike && placed() && (round === 2
          ? !this.b.slots[1] && this.b.slots[2]?.id === 'st_guard'
          : round === 1 ? this.b.slots.every(Boolean) : !this.b.slots[2]);
        const options = p => !p ? [] : p.id === 'st_blade'
          ? this.app.getRemainingHand().filter(h => h.id === p.id) : [p.card];
        return {
          live:true, next, canStrike,
          ready:()=>this._battleIdle(round),
          done:()=>strike ? this.b.round > round : placed(),
          text:()=>{
            const p=next();
            if (!p) return strike ? strike() : '';
            const name = '<b>'+p.card.shortName+'</b>', pos='<b>'+(p.slot+1)+' 号位</b>';
            if (cardFirst() && openTip()) return '点详情里的'+pos+'，让'+name+'上场。';
            const pick = '点'+(options(p).length > 1 ? '任一张' : '')+name;
            const how = cardFirst() ? pick+'，再选'+pos :
              this.app._tapSlot===p.slot ? '已选'+pos+'，'+pick : '点'+pos+'，再'+pick;
            const dragHint = round === 1 && p.slot === 0 && this.app._tapSlot !== 0 ? '也可拖牌上场。' : '';
            return (typeof prompt === 'function' ? prompt(p) : prompt) + '<br>' + how + '。' + dragHint;
          },
          target:()=>{
            const p=next();
            if (!p) return [metrics(),$('btn-bt-strike'),round === 2 ? BOSS_RECT : BOSS_HP,team];
            if (cardFirst() && openTip()) return [$('v14-card-tip'),this._cardEl(this.app.inspectedCardUid)];
            const targets = [lane(p.slot), ...options(p).map(h=>this._cardEl(h.uid))];
            if (round === 3) targets.push(BOSS_HP,metrics());
            if (round === 1 && p.slot > 0) targets.push(lane(p.slot-1,true));
            if (round === 2 && p.id === 'st_guard') targets.push(BOSS_RECT);
            else if (round === 2 || p.slot === 2) targets.push(metrics());
            return targets;
          },
          finger:()=>{
            const p=next();
            if (!p) return {tap:$('btn-bt-strike')};
            if (cardFirst()) return {tap:openTip()?.querySelector(`[data-deploy-to="${p.slot}"]`) || this._cardEl(p.card.uid)};
            if (this.app._tapSlot===p.slot) return {tap:this._cardEl(p.card.uid)};
            return {tap:document.querySelector(`[data-deploy-slot="${p.slot}"]`)};
          },
          allowCards:()=>options(next()).map(h=>h.uid),
          allowButtons:strike ? ['btn-bt-strike'] : []
        };
      };
      const forecast=()=>window.MT.V14_ENGINE.forecast(this.b,this.b.slots,this.app.getRemainingHand());
      const scout=()=>this._handCard('st_scout')?.uid;
      return [
        intro('右上是敌人的<b class="tut-hp">红色血条</b>，打空就赢。<br>保护左上的<b class="tut-life">小队生命</b>，归零就输了。',
          ()=>[BOSS_HP,document.querySelector('.bt-squad-main')],'认识手牌'),
        {...intro(()=> '下方每张<b>手牌</b>都是一名队员。<br>右上角 '+stat('atk')+'是攻击，'+stat('def')+'是守值。<br>守值 5，上场就加 <b>5 盾</b>。<br>牌名下方是队员的<b>特殊效果</b>。',
          ()=>[$('bt-cards-row')],'看敌人意图'),showStats:true},
        intro('敌人头顶写着这回合的行动。<br><b>蓄势</b>时他不会攻击，放心进攻！',()=>[BOSS_RECT],'派队员上场'),
        {...line(1,[['st_scout',0]],'最多上场 <b>3 人</b>，从右往左出手。<br>让斥候先打，使敌人受到更多伤害。'),effect:'st_scout'},
        line(1,[['st_blade',1]],'斥候先打出<b>易伤</b>，剑客就能多打 <b>40%</b>。'),
        {...line(1,[['st_drummer',2]],'鼓手让右边紧挨着的<b>剑客再打一次</b>。',()=>{
          const f=forecast();
          return '主将露西娅每累积 3 段就追斩一刀。<br>这次 <b>'+f.hits+' 段</b>，预计共 <b>'+f.directDmg+'</b> 伤害。点<b>出击</b>！';
        }),effect:'st_drummer'},
        {
          live:true, guidedSwap:true, ready:()=>this._battleIdle(2),
          text:()=>this.app.discardPicks.size ? '蓝勾表示选中。点左下角<b>确认换牌</b>，<br>弃掉斥候，再抽一张。' :
            '这次要挡住重击 <b>'+this.b.intent.dmg+'</b>，先<b>换牌</b>找盾。<br>直接点手牌里的<b>破甲斥候</b>，选中他。',
          target:()=>this.app.discardPicks.size ? [this._cardEl(scout()),$('btn-bt-discard'),$('bt-discard-counter')] :
            [BOSS_RECT,this._cardEl(scout())],
          finger:()=>({tap:this.app.discardPicks.size ? $('btn-bt-discard') : this._cardEl(scout())}),
          allowCards:()=>[scout()],allowButtons:['btn-bt-discard'],noDrag:true,
          done:()=>this.b.round===2 && !!this._handCard('st_guard')
        },
        {...line(2,[['st_guard',2]],'盾卫有 5 盾，敌人攻击时加 <b>13 盾</b>，共挡 <b>18</b>。'),effect:'st_guard'},
        line(2,[['st_blade',0]],()=>
          '上方预计<b>受伤 '+forecast().incomingLost+'</b>，用剑客的 <b>3 盾</b>补足。',()=>{
            const f=forecast();
            return '来袭 <b>'+f.incomingDmg+'</b>，护盾能挡 <b>'+f.incomingBlocked+'</b>，预计<b>无伤</b>。<br>两人就够了。点<b>出击</b>，看护盾挡下重击！';
          }),
        line(3,[['st_blade',0],['st_blade',1]],p=>p.slot===0
          ? '敌人只剩 <b>'+this.b.bossHp+' 血</b>。两名剑客各打 <b>40</b>，正好够！'
          : '上方预计打 <b>'+forecast().directDmg+'</b>，再派一名剑客补足伤害。',
          ()=>'预计伤害 <b>'+forecast().directDmg+'</b>，刚好打空敌人的红条。<br>点右下角<b>斩杀</b>，赢下这场战斗！')
      ];
    }

    practiceBoss() {
      // 营地情报、转场和实际战斗使用同一份配置，沿用正式重击成长。
      const boss = window.MT.V14_DATA.getStageEncounter(2,'boss');
      const cycle = ['prep','heavy'];
      return { ...boss, maxHp:500, traits:[], baseTraits:[], affixes:[], cycle, pattern:cycle };
    }

    enterShop() {
      this.root.classList.remove('final-scene');
      this._unlockAll();
      this._readyShown = false;
      Object.assign(this.run, { wave:2, chapter:2, chaptersCleared:1, lastClearedStage:'boss', gold:12 });
      this.app.busy = false;
      this.app.openShop();
      this.app.battle = null;
      this._changes.observe($('shop-detail-popover'), {attributes:true, attributeFilter:['class'],childList:true});
      this._changes.observe($('top-relic-rack'), {childList:true});
      this._shopTick();
    }

    stockShop(shop) {
      const D = window.MT.V14_DATA;
      const relic = D.RELICS.find(r=>r.id==='r_first_encore');
      const ids = ['u_core_twinblade','u_core_recruit','u_core_marker','u_core_vanguard'];
      const pack = {type:'hero', instances:ids.map(id=>D.makeHeroInstance(id))};
      const replaceFirst = (items, i, offer) => {
        if (i > 0) items[i] = items[0];
        items[0] = offer;
      };
      replaceFirst(shop.goodsOffers, shop.goodsOffers.findIndex(o=>o.tpl.id===relic.id),
        {kind:'relic',tpl:relic,sold:false});
      replaceFirst(shop.packOffers, shop.packOffers.findIndex(o=>o.packId==='pack_hero'),
        {packId:'pack_hero',contents:pack,free:false,sold:false});
      shop.packOffers.forEach((p,i)=>{
        p.idx=i;
        if (i && p.packId==='pack_hero') {
          p.packId='pack_inscription';
          p.contents=this.app._rollPackContents(p.packId,0);
        }
      });
    }

    _shopTick() {
      // 撕包、翻牌和四选一沿用真实招募界面及其手势提示。
      const opening = !!this.app.activePackState;
      this.root.classList.toggle('waiting', opening);
      this.root.querySelector('.tut-skip').disabled = false;
      if (opening) return;
      const pop = $('shop-detail-popover');
      const inspecting = !pop.classList.contains('hidden');
      const recruit = this.run.roster.find(h=>h.uid===this.recruitUid);
      const bought = this.run.relics.length > 0;
      const item = recruit ? $('btn-shop-next') : document.querySelector(bought ? '[data-pack-idx="0"]' : '[data-buyr="0"]');
      const target = inspecting ? $('sdp-btn-confirm') : item;
      if (!target) return;
      const rack = document.querySelector('#top-relic-rack [data-ridx="0"]');
      const gold = $('hud-gold').closest('.camp-gold');
      const focus = inspecting ? [pop,gold] : [item, bought ? rack : gold];
      if (recruit) focus.push($('boss-bounty-panel'));
      else if (bought && !inspecting) focus.push(gold);
      const msg = recruit ?
        '<b>'+recruit.shortName+'</b>已加入牌组！<br>下一战开局就能抽到。<br>点<b>挑战首领</b>，自由布阵。' :
        bought ? (inspecting ?
          '点<b>开包</b>，再撕开招募包。<br>翻开四张牌，任选一人。' :
          '<b>先驱翼矛</b>已装备，还剩 <b>'+this.run.gold+'G</b>。<br>点<b>普通招募包</b>，挑新队员。') :
        (inspecting ?
          '<b>1 号位</b>每回合多打一次。<br>点<b>确认购入</b>，自动装备。' :
          '首领已击败，来到商店！<br>用这 <b>'+this.run.gold+'G</b> 买秘宝、招队员。<br>先点商店里的<b>先驱翼矛</b>。');
      const st = {shop:true,live:true,target:()=>focus,finger:()=>({tap:target})};
      const index = recruit ? 12 : bought ? 11 : 10;
      if (this.idx !== index) this._readyShown = false;
      this.idx = index;
      if (this._bubbleText !== msg) this._renderBubble(st,msg);
      this._place(st);
    }

    leaveShop() {
      if (!this.active || !this.recruitUid || !this.run.relics.length) return false;
      this.end(true);
      this.checkpoint = JSON.stringify({...this.run,savedPack:null,savedShop:null});
      return true;
    }

    clearPracticeHint() {
      $('tut-practice')?.remove();
      if (this.dismissHint) $('battle-view').removeEventListener('pointerdown',this.dismissHint,true);
      this.dismissHint = null;
    }

    showPracticeHint() {
      this.clearPracticeHint();
      const recruit = this.b.hand.find(h=>h.uid===this.recruitUid);
      const relic = this.run.relics[0];
      const hint = document.createElement('div');
      hint.id = 'tut-practice';
      hint.setAttribute('role','status');
      const damage = n=>window.MT.V14_DATA.enemyHitBase(this.b.bossCfg,2,n);
      hint.innerHTML = '试试让<b>'+recruit.shortName+'</b>站<b>1 号位</b>，用<b>'+relic.shortName+'</b>多打一次！<br>'+
        '尽快击败首领！第2回合重击 '+damage(1)+'，第4回合升到 '+damage(2)+'。';
      $('battle-view').appendChild(hint);
      this._reportStep(14);
      this.dismissHint = ()=>this.clearPracticeHint();
      $('battle-view').addEventListener('pointerdown',this.dismissHint,true);
    }

    offerRetry() {
      window.MT.V14_ANALYTICS?.track('tutorial_fail', {step:14,replay:this._analyticsReplay});
      this.clearPracticeHint();
      this.root.classList.remove('hidden');
      this.root.classList.add('waiting');
      this.root.querySelector('.tut-skip').disabled = true;
      const retry = this.root.querySelector('.tut-retry');
      retry.classList.remove('hidden');
      retry.querySelector('.tut-try').onclick = () => {
        retry.classList.add('hidden');
        this.root.classList.add('hidden');
        this.app.run = JSON.parse(this.checkpoint);
        this.app.startWaveBattle(2,'boss');
      };
    }

    showGuardResult(hit) {
      const box = this.root.querySelector('.tut-guard');
      const perfect = hit.blocked > 0 && hit.hpLost === 0;
      box.querySelector('strong').textContent = perfect ? '完美格挡' : '重击结算';
      box.querySelector('span').textContent = '重击 ' + hit.rawDmg + '，护盾挡下 ' + hit.blocked;
      box.querySelector('b').textContent = '小队生命 ' + hit.hpBefore + ' → ' + hit.hpAfter;
      box.classList.remove('hidden');
      const button = box.querySelector('button');
      return new Promise(resolve => {
        this.closeGuard = button.onclick = () => {
          box.classList.add('hidden');
          button.onclick = this.closeGuard = null;
          resolve();
        };
      });
    }

    // 自由战已经获胜。换用独立的演示战场，跳过演示同样能领取通关奖励。
    startShowcase() {
      this.clearPracticeHint();
      this.winText = '你用 '+this.b.round+' 回合击败了'+this.b.bossCfg.name+'！';
      this.checkpoint = null;
      this.active = true;
      this.awakening = true;
      this.idx = 14;
      this.app.run = window.MT.TutorialFinale.createRun(this.run);
      this.app.startWaveBattle(8,'boss');
      const [first,second,striker] = this.b.hand;
      this.b.slots[0] = striker;
      this.app.discardPicks = new Set([first.uid,second.uid]);
      const swap = () => !this.b.roundUsedDiscard;
      const button = () => $(swap() ? 'btn-bt-discard' : 'btn-bt-strike');
      const icon = id => {
        const r = this.run.relics.find(r=>r.id===id);
        return '<img src="'+this.app.getIconUrlSafe(r.icon)+'" alt="'+r.shortName+'">';
      };
      this.showcase = {
        finale:true, live:true, noDrag:true,
        ready:()=>!this.awakening && this._battleIdle(1),
        text:()=>{
          if (swap()) {
            const a=2+first.fx['刀'], b=2+second.fx['刀'];
            return '两张<b>青刃绯披风</b>已养成。<br>'+
              icon('r_disc_double')+'音叉让每张触发两次，逐次 +1。<br>'+
              '共 <b>'+a+' + '+(a+1)+' + '+b+' + '+(b+1)+' = '+(2*a+2*b+2)+'</b> 把。<br>'+
              '点左下角<b>确认换牌</b>蓄刀！';
          }
          const count = this.b.pendingKnives.reduce((n,k)=>n+k.shots,0);
          return '烈焰黑蝗出手，<b>'+count+' 把飞刀齐射</b>！<br>'+
            icon('r_duo_iceknife')+'每刀叠冰，'+icon('r_frz_scale')+'叠冰加攻。<br>'+
            '点<b>斩杀</b>，看飞刀越打越痛！';
        },
        target:()=>swap() ? [this._cardEl(first.uid),this._cardEl(second.uid),$('bt-discard-counter'),$('bt-relic-chain'),button()] :
          [{x:SLOT_X[0]-70,y:246,w:140,h:200},$('bt-discard-counter'),$('bt-relic-chain'),BOSS_HP,button(),
            document.querySelector('#fc-core-content .fc-outgoing')],
        finger:()=>({tap:button()}),
        allowButtons:['btn-bt-discard','btn-bt-strike'],
        canConfirm:()=>swap() && this.app.discardPicks.size===2 &&
          [first,second].every(h=>this.app.discardPicks.has(h.uid)),
        canStrike:()=>!swap() && this.b.slots[0]===striker && this.b.pendingKnives.length>0
      };
      this.root.classList.remove('hidden');
      this.root.classList.add('waiting','final-scene');
      document.documentElement.classList.add('tut-on');
      const skip = this.root.querySelector('.tut-skip');
      skip.textContent = '结束演示';
      skip.disabled = true;
      const banner = this.root.querySelector('.tut-awaken');
      banner.querySelector('span').textContent = this.winText+'  接下来体验后期阵容';
      banner.querySelector('.tut-loot').replaceChildren(...this.run.relics.map((r,i)=>{
        const img = document.createElement('img');
        img.src=this.app.getIconUrlSafe(r.icon);
        img.alt=r.shortName;
        img.style.animationDelay=(i*110+240)+'ms';
        return img;
      }));
      banner.classList.remove('hidden');
      this.app.audio.playPickup();
      this._enterStep();
      this._watch();
      this.app.syncBattleUI();
      this.timers = [setTimeout(()=>{
        banner.classList.add('hidden');
        this.awakening=false;
        this.refresh();
      },2200)];
    }

    _watch() {
      this._stopWatching();
      this._refresh = () => this.refresh();
      this._changes = new MutationObserver(this._refresh);
      this._changes.observe($('battle-view'), { attributes:true, attributeFilter:['class'] });
      this._changes.observe($('bt-cards-row'), { childList:true });
      this._onMotionEnd = e => {
        if (e.target.matches?.('#bt-cards-row .v14-card, #shop-detail-popover, #po-card, .camp-relic, .camp-pack')) this.refresh();
      };
      this.app.stage.addEventListener('transitionend', this._onMotionEnd);
      this.app.stage.addEventListener('animationend', this._onMotionEnd);
      window.addEventListener('pageshow', this._refresh);
      document.addEventListener('visibilitychange', this._refresh);
    }

    refresh() {
      if (!this._changes || this._frame) return;
      this._frame = requestAnimationFrame(() => {
        this._frame = 0;
        this._tick();
      });
    }

    _stopWatching() {
      if (!this._changes) return;
      this._stopDragDemo();
      this._changes.disconnect();
      this._changes = null;
      cancelAnimationFrame(this._frame);
      this._frame = 0;
      this.app.stage.removeEventListener('transitionend', this._onMotionEnd);
      this.app.stage.removeEventListener('animationend', this._onMotionEnd);
      window.removeEventListener('pageshow', this._refresh);
      document.removeEventListener('visibilitychange', this._refresh);
    }

    _enterStep() {
      const st = this.currentStep;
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
      if (this.run?.phase === 'shop') return this._shopTick();
      let st = this.currentStep;
      if (!st) return;
      while (st && ((st.skipIf && st.skipIf()) || (st.done && st.done()))) {
        this._next();
        st = this.currentStep;
      }
      if (!st) return;
      const battleBusy = Boolean(this.app.busy && !$('battle-view').classList.contains('hidden'));
      const ready = !battleBusy && (!st.ready || st.ready());
      this.root.classList.toggle('waiting', !ready);
      this.root.querySelector('.tut-skip').disabled = battleBusy || this.awakening;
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
      $('battle-view').classList.toggle('tut-swap', !!st.guidedSwap);
      $('bt-cards-row').classList.toggle('tut-stats', !!st.showStats);
      const battleOn = !$('battle-view').classList.contains('hidden');
      // hand cards: default locked unless the step explicitly allows cards
      const allowCards = st.allowCards ? st.allowCards() : [];
      const place = st.next?.()?.slot;
      for (const btn of document.querySelectorAll('#v14-slots-bar .deploy-slot')) {
        btn.classList.toggle('tut-place', Number(btn.dataset.deploySlot) === place);
      }
      const effectUid = st.effect && this._handCard(st.effect)?.uid;
      document.querySelectorAll('#bt-cards-row .v14-card').forEach((el) => {
        const ok = allowCards === 'all' || allowCards.includes(el.dataset.uid);
        el.classList.toggle('tut-locked', !ok);
        el.classList.toggle('tut-effect', el.dataset.uid === effectUid);
        el.classList.toggle('tut-nodrag', Boolean(st.noDrag));
      });
      // battle buttons & top HUD / pile buttons
      ['btn-bt-strike', 'btn-bt-discard'].forEach((id) => {
        const el = $(id);
        // toggle 的第二个参数若为 undefined，会反转状态。重复刷新必须保持相同的锁定结果。
        if (el) el.classList.toggle('tut-locked', Boolean(battleOn && (
          !(st.allowButtons || []).includes(id) || (id === 'btn-bt-discard' && st.canConfirm && !st.canConfirm()) || (st.guidedSwap && !this.app.discardPicks.size) || (id === 'btn-bt-strike' && st.canStrike && !st.canStrike())
        )));
      });
      document.querySelectorAll('#battle-top-bar button, #bt-hero-medallion, #btn-draw-pile, #btn-discard-pile, #btn-hero-burst').forEach((el) => {
        el.classList.toggle('tut-locked', battleOn && !(st.allowButtons || []).includes(el.id));
      });
    }

    _unlockAll() {
      document.querySelectorAll('.tut-place').forEach(el=>el.classList.remove('tut-place'));
      $('battle-view')?.classList.remove('tut-swap');
      $('bt-cards-row')?.classList.remove('tut-stats');
      document.querySelectorAll('.tut-locked, .tut-nodrag, .tut-effect').forEach((el) => el.classList.remove('tut-locked', 'tut-nodrag', 'tut-effect'));
    }

    // ─── overlay ─────────────────────────────────────────────────────
    _ensureRoot() {
      if (this.root) return;
      const root = document.createElement('div');
      root.id = 'tut-root';
      root.className = 'tut-root hidden';
      root.innerHTML = `
        <div class="tut-guard hidden" role="dialog">
          <div class="tut-guard-panel">
            <strong></strong><span></span><b></b>
            <button type="button" class="tut-continue">进入第 3 回合，击败首领 →</button>
          </div>
        </div>
        <div class="tut-awaken hidden"><strong>后期演示 · 飞刀齐射</strong><span></span><div class="tut-loot"></div></div>
        <canvas class="tut-dim" width="${SW}" height="${SH}" aria-hidden="true"></canvas>
        <div class="tut-hole" aria-hidden="true"></div>
        <div class="tut-hole2" aria-hidden="true"></div>
        <div class="tut-hole3" aria-hidden="true"></div>
        <div class="tut-hole4 hidden" aria-hidden="true"></div>
        <div class="tut-hole hidden" aria-hidden="true"></div>
        <div class="tut-hole hidden" aria-hidden="true"></div>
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
              <li>远征初始牌组里就有鼓手和剑客。<br>让鼓手紧挨剑客左侧，剑客就能再打一次。</li>
              <li>出手前先看能否斩杀，再看预计会掉多少血。</li>
            </ul>
            <div class="tut-finish-reward"></div>
            <button type="button" class="tut-finish-go">去选主将 →</button>
          </div>
        </div>
        <div class="tut-retry hidden" role="dialog">
          <div class="tut-finish-card">
            <div class="tut-finish-t">再挑战一次？</div>
            <p class="tut-confirm-p">保留刚买的秘宝和新队员，满血重试这场首领战。</p>
            <div class="tut-confirm-row"><button type="button" class="tut-exit">返回首页</button>
              <button type="button" class="tut-try">重新挑战</button></div>
          </div>
        </div>
        <div class="tut-confirm hidden" role="dialog">
          <div class="tut-finish-card">
            <div class="tut-finish-t">跳过教程？</div>
            <p class="tut-confirm-p"></p>
            <div class="tut-confirm-row">
              <button type="button" class="tut-confirm-no">继续教程</button>
              <button type="button" class="tut-confirm-yes">跳过</button>
            </div>
          </div>
        </div>
      `;
      (this.app.stage || document.body).appendChild(root);
      this.root = root;
      this._holes = [...root.querySelectorAll('.tut-hole, .tut-hole2, .tut-hole3, .tut-hole4')];
      root.querySelector('.tut-exit').onclick = () => this.app.showTitleScreen();
      // 商店购买和取消都走正式流程，避免误刷新、出售或提前出战。
      const protectShop = e => {
        if (!this.active || this.run?.phase !== 'shop' || !this.app.stage.contains(e.target)) return;
        if (e.target.closest('#tut-root')) return;
        const allowed = this.app.activePackState ? '#pr-root, #pack-ceremony-modal' :
          this.recruitUid ? '#btn-shop-next' :
          !$('shop-detail-popover').classList.contains('hidden') ? '#shop-detail-popover' :
          this.run.relics.length ? '[data-pack-idx="0"]' : '[data-buyr="0"]';
        if (!e.target.closest(allowed)) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      };
      document.addEventListener('pointerdown',protectShop,true);
      document.addEventListener('click',protectShop,true);
      // 演示只开放换牌确认、斩杀和结束演示。
      const protectFinale = e => {
        if (!this.active || !this.b?.tutorialFinale || e.target.closest('#tut-root, #btn-bt-strike, #btn-bt-discard')) return;
        if (this.app.stage.contains(e.target)) e.stopPropagation();
      };
      document.addEventListener('pointerdown', protectFinale, true);
      document.addEventListener('click', protectFinale, true);
      // 手牌重建后连点，下一帧前先同步输入锁。
      document.addEventListener('pointerdown', e => {
        if (!this._frame || this.app.busy) return;
        if (e.target.closest?.('#btn-bt-strike')) {
          this._tick();
          return;
        }
        const card = e.target.closest?.('#bt-cards-row .v14-card');
        if (!card) return;
        this._tick();
        if (card.classList.contains('tut-locked')) e.stopPropagation();
      }, true);
      root.querySelector('.tut-btn').onclick = () => {
        const st = this.currentStep;
        if (st?.button && this._readyShown) { this._next(); this.refresh(); }
      };
      root.querySelector('.tut-skip').onclick = () => {
        if (this.showcase) this.showResult();
        else root.querySelector('.tut-confirm').classList.remove('hidden');
      };
      root.querySelector('.tut-confirm-no').onclick = () => root.querySelector('.tut-confirm').classList.add('hidden');
      root.querySelector('.tut-confirm-yes').onclick = () => {
        root.querySelector('.tut-confirm').classList.add('hidden');
        window.MT.V14_ANALYTICS?.track('tutorial_skip', {
          step: this.idx + 1, replay: this._analyticsReplay
        });
        this.app.endTutorial(false);
      };
      root.querySelector('.tut-finish-go').onclick = () => {
        root.querySelector('.tut-finish').classList.add('hidden');
        window.MT.V14_ANALYTICS?.track('tutorial_finish', { replay: this._analyticsReplay });
        this.app.endTutorial(true);
      };
    }

    showResult() {
      this.clearPracticeHint();
      this.root.classList.remove('hidden','final-scene');
      this.root.classList.add('no-dim');
      const replay = !!this.app.meta.data.tutorialRewarded;
      const result = this.root.querySelector('.tut-result');
      result.textContent = this.winText;
      if (this.score) result.append(document.createElement('br'),
        '后期演示射出 '+this.score.knives+' 把飞刀，总伤害 '+this.score.damage.toLocaleString('zh-CN')+'。');
      this.root.querySelector('.tut-finish-go').textContent = this.app.meta.data.activeRun ? '返回首页' : '去选主将 →';
      this.root.querySelector('.tut-skip').classList.add('hidden');
      this.root.querySelector('.tut-confirm').classList.add('hidden');
      this.root.querySelector('.tut-finish-reward').innerHTML = replay ? '' : '首次完成奖励 <b>+10 宝珠碎片</b>';
      this.root.classList.remove('waiting');
      this.root.querySelector('.tut-finish').classList.remove('hidden');
      this.root.querySelector('.tut-bubble').classList.add('hidden');
      this.root.querySelector('.tut-finger').classList.add('hidden');
      this.root.querySelectorAll('.tut-hole, .tut-hole2, .tut-hole3, .tut-hole4').forEach((h) => h.classList.add('hidden'));
      this._maskKey = null;
      this._unlockAll();
      this._stopWatching();
    }

    // 重试自由战会重建战场和提示；同一轮教学只统计第一次展示。
    _reportStep(step) {
      if (this._reportedSteps.has(step)) return;
      this._reportedSteps.add(step);
      window.MT.V14_ANALYTICS?.track('tutorial_step', {step, replay:this._analyticsReplay});
    }

    _renderBubble(st, html) {
      this._reportStep(this.idx + 1);
      this._readyShown = true;
      this._bubbleText = html;
      const bubble = this.root.querySelector('.tut-bubble');
      bubble.classList.toggle('guiding', !!st.live);
      bubble.classList.toggle('shopping', !!st.shop);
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
      let forecastBottom = 0;
      const rects = (st.target ? st.target() : []).map(t => {
        const rect = this._toStage(t);
        if (rect && t?.classList?.contains('v14-fc-metrics')) forecastBottom = rect.y + rect.h;
        return rect;
      }).filter(Boolean);
      const pad = 8;
      // One cached dim bitmap at stage resolution. Clear each cutout
      // independently so overlapping spotlights remain transparent.
      const noDim = !rects.length || Boolean(st.float);
      const bounds = rects.map(r => [Math.round(r.x)-pad, Math.round(r.y)-pad,
        Math.round(r.w)+pad*2, Math.round(r.h)+pad*2]);
      // Adjacent matching cards share a single frame. Leave separated
      // copies independent so a card between them never looks selectable.
      const pair = st.finale && this.app.discardPicks.size === 2 ? 0 :
        st.next && st.allowCards().length === 2 ? 1 : -1;
      if (pair >= 0 && bounds.length > pair+1) {
        const [x,y,w,h] = bounds[pair], [x2,y2,w2,h2] = bounds[pair+1];
        if (x2 >= x && x2 <= x+w && Math.abs(y-y2) < pad*2) {
          const top = Math.min(y,y2);
          bounds.splice(pair,2,[x,top,x2+w2-x,Math.max(y+h,y2+h2)-top]);
        }
      }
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
      // 桥面上方留出预估与拖牌空间。
      const bubble = this.root.querySelector('.tut-bubble');
      bubble.classList.remove('hidden');
      const bw = bubble.offsetWidth || 440, bh = bubble.offsetHeight || 90;
      const clampX = x => Math.max(18, Math.min(SW - bw - 18, x));
      const clampY = y => Math.max(24, Math.min(SH - bh - 18, y));
      let bx = st.float ? 38 : (SW-bw)/2, by = st.float ? 76 : 164;
      if (st.shop) {
        const box = rects[0];
        bx = box?.x < 440 && box.y < 380 ? box.x + box.w + 30 : (455-bw)/2;
        by = 206;
      } else if (st.next && this.app.inspectedCardUid && rects[0]) {
        // Centre above the open card. The top right is reserved for Skip.
        bx = (SW-bw)/2;
        by = Math.min(96,rects[0].y-bh-20);
      } else if (st.finale) {
        bx = 30;
        by = 220;
      } else if (!st.float) {
        // Keep the forecast above, the bridge below and the enemy on the right visible.
        bx = (825 - bw) / 2 + 55;
        by = st.intro ? 152 : Math.min(131, 258 - bh);
        // Reuse the cutout measurement when the enemy forecast gains a second line.
        if (st.live && forecastBottom) by = Math.min(228 - bh, forecastBottom + 15);
        if (st.intro && rects[0]?.y < 75) bx = (SW - bw) / 2;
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
      // Point at the portrait / crest without covering the card or button name.
      const y = Math.round(source.y + source.h * (f.tap?.matches('.v14-card, #btn-bt-discard, #btn-bt-strike, .camp-relic, .camp-pack') ? .28 : .5));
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
