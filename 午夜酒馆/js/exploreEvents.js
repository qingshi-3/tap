// Exploration only. The map owner commits the resolved node and this run together.
(function (MT) {
  'use strict';
  const D = MT.V14_DATA;
  const chains = ['caravan', 'messenger'];
  const stories = ['spring', 'ferryman', 'mirror', 'forge', 'letters', 'pawn', 'twins', 'clinic'];
  const supportCost = Object.freeze({rescue:2,relay:3});
  const events = {
    rescue: ['救援战 · 招募', '战后招募', supportCost.rescue+' 金招募 1 人', '两位援军赶来报到。可花 '+supportCost.rescue+' 金招募其中一人，也可放弃招募。'],
    relay: ['轮换战 · 换人', '战后轮换', supportCost.relay+' 金替换 1 人', '花 '+supportCost.relay+' 金让一位援军接替现有队员。原队员的成长和铭文会一并失去。'],
    sendoff: ['送别营', '前哨战后整队', '2 金离队 / 换人', '有人想带家书回故乡，也有新兵愿意接过队旗。'],
    relief: ['边境换防', '免战整队', '离队得 2 金 / 换人', '守军为留下的人发放津贴，王女也可以挑一名援军随行。'],
    rest: ['决战整备', '免战扎营', '疗伤 / 刻魂印', '天亮就要攻城。趁营火还在，军医和刻印师各有一份提议。'],
    caravan: ['驮铃商队', '护送委托', '预付运费 / 现领酬金', '商队想走远路运回货物。愿意垫一笔路费，还是只送到下个路口？'],
    messenger: ['驿站飞书', '援军委托', '等候援军 / 当场招募', '最后一只信鸽可以飞往王都，也可以召回附近的斥候。'],
    spring: ['双色泉', '兵纹二选一', '冰霜 / 剧毒', '青泉结霜，碧泉生毒。武器淬过一次，另一眼泉水就会干涸。'],
    ferryman: ['渡夜人', '血与金的交易', '献血 / 休息', '渡夜人用一盏血灯照亮河岸，愿为添灯的旅人支付金币。'],
    mirror: ['湖中倒影', '复制队员或磨锋', '镜像 / 磨锋', '湖面映出了第二支队伍。你可以带走一名倒影，或只取湖底的磨刀石。'],
    forge: ['碎星锻炉', '兵纹二选一', '爆发 / 护盾', '将陨铁拉成薄刃，一击即碎。也可以锻成厚甲，护住全队。'],
    letters: ['未寄的信', '魂印二选一', '换牌 / 留手', '两封信共用一枚封蜡。一封催人出发，另一封叮嘱耐心等待。'],
    pawn: ['旧物铺', '旧兵纹换金', '典当 / 刻印', '老板高价收旧兵纹，也愿意给第一位冲锋的队员刻一枚魂印。'],
    twins: ['岔路哨塔', '招募一人', '两支援队择一', '两支援队同时赶到。王女只能带走一人，另一人得留下守塔。'],
    clinic: ['山道医馆', '军医义诊', '全队疗伤 / 退役', '军医愿意救治伤员。若有人留下看护，还能带走一箱药。']
  };

  function describe(id) {
    if (!Object.prototype.hasOwnProperty.call(events, id)) return null;
    const [title, hint, reward] = events[id];
    return {title, hint, reward};
  }

  // Preview and resolution always derive the same template, independent of the shop RNG.
  function seededChoice(r, salt, pool) {
    let x = r.explore.seed >>> 0;
    for (const ch of salt) x = Math.imul(x ^ ch.charCodeAt(0), 16777619);
    return pool[(x >>> 0) % pool.length];
  }

  function recruit(r, salt, tier, excludeTheme) {
    const pool = D.getActiveShopHeroes(r.activeThemes).filter(t =>
      t.tier === tier && t.theme !== 'core' && t.theme !== excludeTheme);
    return seededChoice(r, salt, pool);
  }

  const name = h => h.shortName || h.name;
  function hire(t, title, params = {}) {
    const {swap, due, gold} = params;
    const text = D.THEMES[t.theme].short + ' · ' + D.unitTierLabel(t.tier) + ' ' + name(t);
    return {
      title, icon:swap ? 'sc_convert' : 'sc_promote', gold,
      detail:text + '　' + t.desc,
      note:swap ? '替换一人，原成长与铭文一并失去' : due ? '第 ' + due + ' 章商店加入' : '立即加入牌组',
      target:swap ? h => h.tplId === t.id ? '已是该队员' : '' : null,
      resolve(r, h) {
        if (due) {
          r.explore.flags.messenger = {id:t.id, due};
          return name(t) + '将在第 ' + due + ' 章赶到';
        }
        if (swap) r.roster.splice(r.roster.indexOf(h), 1, D.makeHeroInstance(t));
        else r.roster.push(D.makeHeroInstance(t));
        return name(t) + (swap ? '接替了' + name(h) : '加入队伍');
      }
    };
  }

  function dismiss(gold, heal = 0) {
    return {
      title:heal ? '留院看护' : '送别队员', icon:'sc_banish', gold, heal,
      detail:'永久移除 1 名队员，连同其成长与铭文。', note:'牌组至少保留 ' + D.MIN_DECK + ' 人',
      target:() => '', minDeck:true,
      resolve(r, h) {
        r.roster.splice(r.roster.indexOf(h), 1);
        return name(h) + '已离队';
      }
    };
  }

  function engrave(id, gold = 0) {
    const ins = D.getInscription(id);
    const key = ins.slot === 'weapon' ? 'weaponRune' : 'soulSeal';
    return {
      title:ins.short, icon:id, detail:ins.desc, gold,
      note:'指定一人，覆盖同槽铭文', slot:key,
      target:h => D.inscriptionBlockReason(h, ins),
      resolve(r, h) {
        D.equipInscriptionOnHero(h, ins);
        return name(h) + '刻入' + ins.short;
      }
    };
  }

  function heal(n, gold = 0) {
    return {title:'包扎伤口', icon:'sc_drill', heal:n, gold, detail:'小队回复 ' + n + ' 点生命，最多回到生命上限。'};
  }

  // Replay a small, deterministic draft instead of persisting candidate IDs.
  // Prefer two themes and avoid repeating earlier offers on the same route.
  function supportOptions(r, id) {
    const active = D.getActiveShopHeroes(r.activeThemes);
    const pool = active.filter(t => t.theme !== 'core');
    const seen = new Set();
    const pair = [];
    for (let w = 2; w <= r.wave; w++) {
      pair.length = 0;
      const tiers = w < 4 ? ['B', 'B'] : w < 7 ? ['B', 'A'] : ['A', 'A'];
      for (const tier of tiers) {
        const eligible = pool.filter(t => t.tier === tier && t !== pair[0]);
        const varied = eligible.filter(t => t.theme !== pair[0]?.theme);
        const fresh = varied.filter(t => !seen.has(t.id));
        const choices = [fresh, varied, eligible].find(list => list.length) ||
          active.filter(t => t.tier === tier && t !== pair[0]);
        if (!choices.length) return [];
        const pick = seededChoice(r, id + ':' + w + ':' + pair.length, choices);
        seen.add(pick.id);
        pair.push(pick);
      }
    }
    return pair.map(t => ({
      ...hire(t, name(t), {swap:id === 'relay',gold:-supportCost[id]}),
      unitId:t.unitId,
      detail:D.THEMES[t.theme].short + ' · ' + D.unitTierLabel(t.tier) +
        ' · 攻 ' + t.atk + ' · 守 ' + D.unitDefOf(t, {chapter:r.wave}) + '　' + t.desc
    }));
  }

  // Resource deltas are always signed from the player's perspective.
  function options(r, id) {
    const draw = tier => recruit(r, id, tier);
    const due = r.wave + 2;
    const payAt=r.explore.version===3?'章行商到达时':'章首领商店开门前';
    switch (id) {
      case 'rescue':
      case 'relay': return supportOptions(r, id);
      case 'sendoff': return [dismiss(-2), hire(draw('B'), '新兵接旗', {swap:true})];
      case 'relief': return [dismiss(2), hire(draw('A'), '援军换防', {swap:true})];
      case 'rest': return [heal(30), engrave('s_volley')];
      case 'caravan': return [
        {title:'垫付运费', icon:'sc_inherit', gold:-3, detail:'第 ' + due + ' ' + payAt + '，收回本金与分红共 8 金。',
          resolve(run) { run.explore.flags.caravan = due; return '已预付，第 ' + due + ' 章收回 8 金'; }},
        {title:'护送一程', icon:'sc_dismiss', gold:2, detail:'现在领取酬金，商队自行筹款。'}
      ];
      case 'messenger': return [
        hire(draw('A'), '飞书王都', {due}),
        hire(draw('B'), '召回斥候')
      ];
      case 'spring': return [engrave('w_frost'), engrave('w_poison')];
      case 'ferryman': return [
        {title:'点燃血灯', icon:'w_blood', hp:-12, gold:5, detail:'消耗小队生命换取金币，至少保留 1 点生命。'},
        heal(10)
      ];
      case 'mirror': return [
        {title:'唤出倒影', icon:'sc_mirror', gold:-3, detail:'复制 1 名招募的队员加入牌组。倒影继承永久成长，铭文留在原身。',
          target:h => h.kind === 'shop' ? '' : '仅限招募队员',
          resolve(run, h) {
            const copy = D.cloneHeroInstance(h);
            if (h.weaponRune === 'w_hone') copy.atk = Math.max(0, copy.atk - D.INS_NUM.honeAtk);
            run.roster.push(copy);
            return name(h) + '的倒影加入队伍';
          }},
        engrave('w_hone')
      ];
      case 'forge': return [engrave('w_glass', -2), engrave('w_iron')];
      case 'letters': return [engrave('s_tactic'), engrave('s_temper')];
      case 'pawn': return [
        {title:'典当兵纹', icon:'sc_rubbing', gold:4, detail:'取下并卖掉 1 枚兵纹，该兵纹提供的加成随之失去。',
          target:h => h.weaponRune ? '' : '未刻兵纹',
          resolve(run, h) {
            const old = D.equipWeaponRune(h, null);
            return '售出' + D.getInscription(old).short;
          }},
        engrave('s_vanguard')
      ];
      case 'twins': {
        const a = draw('A');
        return [hire(a, '雇用老兵', {gold:-3}), hire(recruit(r, id, 'B', a.theme), '征召哨兵')];
      }
      case 'clinic': return [heal(12), dismiss(0, 30)];
    }
    return [];
  }

  function blocked(r, op) {
    if (op.minDeck && r.roster.length <= D.MIN_DECK) return '至少保留 ' + D.MIN_DECK + ' 人';
    if (op.gold < 0 && !(r.gold >= -op.gold)) return '金币不足';
    if (op.hp < 0 && !(r.squadHp > -op.hp)) return '生命不足';
    if (op.heal && !op.minDeck && r.squadHp >= r.squadMaxHp) return '生命已满';
    if (op.target && !r.roster.some(h => !op.target(h))) return '暂无合适队员';
    return '';
  }

  function delta(r, op) {
    const gold = op.gold || 0;
    const hp = op.hp || Math.min(op.heal || 0, Math.max(0, r.squadMaxHp - r.squadHp));
    const sign = n => (n > 0 ? '+' : '') + n;
    return {gold, hp, label:[gold && sign(gold) + ' 金', hp && sign(hp) + ' 生命'].filter(Boolean).join(' · ')};
  }

  function apply(r, id, index, uid) {
    if (!r?.explore?.flags || !describe(id) || ![0, 1, 2].includes(index)) return null;
    if (index === 2) {
      if (uid != null) return null;
      return id === 'rescue' || id === 'relay' ? '已放弃整编' : '离开' + events[id][0];
    }
    const op = options(r, id)[index];
    if (!op || blocked(r, op)) return null;
    const h = uid != null && r.roster.find(unit => unit.uid === uid);
    if (op.target ? !h || op.target(h) : uid != null) return null;
    const {gold, hp, label} = delta(r, op);
    const result = op.resolve?.(r, h) || op.title;
    r.gold += gold;
    r.squadHp += hp;
    return [result, label].filter(Boolean).join(' · ');
  }

  function arrive(r, wave) {
    const flags = r.explore?.flags;
    if (!flags) return '';
    const gifts = [];
    if (flags.caravan && wave >= flags.caravan) {
      delete flags.caravan;
      r.gold += 8;
      gifts.push('驮铃商队归来，收到 8 金');
    }
    if (flags.messenger && wave >= flags.messenger.due) {
      const tpl = D.ALL_HERO_MAP[flags.messenger.id];
      delete flags.messenger;
      if (tpl?.kind === 'shop') {
        r.roster.push(D.makeHeroInstance(tpl));
        gifts.push('王都援军' + name(tpl) + '已加入');
      } else {
        r.gold += 5;
        gifts.push('王都改送 5 金军饷');
      }
    }
    return gifts.join(' · ');
  }

  let current;
  function close() {
    current?.remove();
    current = null;
  }

  function node(parent, tag, css, text) {
    const el = document.createElement(tag);
    el.className = css;
    if (text != null) el.textContent = text;
    if (tag === 'button') el.type = 'button';
    parent.appendChild(el);
    return el;
  }

  function open(game, id, onPick) {
    close();
    const r = game.run;
    const [title, , , story] = events[id];
    const support = id === 'rescue' || id === 'relay';
    const ops = options(r, id);
    const root = current = node(game.stage, 'section', 'xe-modal');
    root.id = 'explore-event';
    root.tabIndex = -1;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', title);
    const bg = MT.BATTLE_MAPS?.[r.wave - 1]?.src;
    if (bg) root.style.setProperty('--xe-map', 'url("' + new URL(bg, document.baseURI).href + '")');
    const head = node(root, 'header', 'xe-head');
    const completed=r.explore.version>=3 && (id==='sendoff'||id==='relief');
    node(head, 'span', 'xe-chapter', '探索远征 · 第 ' + (completed?r.wave-1:r.wave) + ' 章'+(completed?'战后':''));
    const {arrival,campIncome} = r.explore;
    const grants = [];
    if (campIncome?.wave === r.wave) grants.push('赏金 +' + campIncome.grant + '　利息 +' + campIncome.interest);
    if (r.explore.version !== 3 && arrival?.wave === r.wave) grants.push(arrival.text);
    if (grants.length) node(head, 'span', 'xe-grants', grants.join(' · '));
    node(head, 'span', 'xe-vitals', '生命 ' + r.squadHp + ' / ' + r.squadMaxHp);
    node(head, 'span', 'xe-coins', '金币 ' + r.gold);
    node(head, 'span', '', '队员 ' + r.roster.length);
    node(root, 'h2', 'xe-title', title);
    const flavor = node(root, 'div', 'xe-story', story);
    const body = node(root, 'div', 'xe-body');
    const foot = node(root, 'footer', 'xe-foot');
    const back = node(foot, 'button', 'xe-back', '离开');
    const preview = node(foot, 'div', 'xe-preview');
    preview.setAttribute('aria-live', 'polite');
    const confirm = node(foot, 'button', 'xe-confirm', '确认选择');
    let index, chosen, busy = false;

    function pick(i, uid) {
      if (current !== root || game.run !== r || busy) return;
      busy = true;
      try { onPick(i, uid); }
      finally { busy = false; }
      if (current === root) {
        preview.textContent = game.meta?.saveWarning || '选择尚未保存，请重试';
        if (r.explore.version >= 3 && !head.querySelector('.xe-home')) {
          const home = node(head, 'button', 'xe-back xe-home', '返回首页');
          home.onclick = () => game.showTitleScreen();
        }
      }
    }

    function select(button, i, h) {
      for (const b of body.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === button));
      index = i;
      chosen = h;
      const op = ops[index];
      const prev = op.slot && h?.[op.slot];
      const replaced = prev && D.getInscription(prev)?.short;
      preview.textContent = [h && name(h), replaced && '覆盖' + replaced, op.title, delta(r, op).label].filter(Boolean).join(' · ');
      if (support) preview.textContent = (h ? op.title + ' 接替 ' + name(h) : '招募' + op.title) + ' · ' + delta(r, op).label;
      confirm.disabled = false;
    }

    function targets(i) {
      index = i;
      chosen = null;
      confirm.disabled = true;
      const op = ops[i];
      back.textContent = '返回';
      preview.textContent = [op.note || op.detail, delta(r, op).label].filter(Boolean).join(' · ');
      flavor.textContent = op.unitId ? '选择由' + op.title + '接替的队员，原队员的成长、训练和铭文会一并失去。'
        : op.title + '　' + op.detail;
      body.textContent = '';
      body.className = 'xe-body xe-roster';
      for (const h of r.roster) {
        const reason = op.target(h);
        const card = node(body, 'button', 'xe-member');
        const theme = D.THEMES[h.theme];
        card.style.setProperty('--xe-theme', theme.color);
        node(card, 'span', 'xe-member-name', name(h) + (h.baseLv ? ' Lv.' + h.baseLv : ''));
        node(card, 'span', 'xe-info', theme.short + ' · ' + D.unitTierLabel(h.tier) + ' · 攻击 ' + h.atk);
        const gear = [h.weaponRune, h.soulSeal].map(key => D.getInscription(key)?.short).filter(Boolean);
        if (h.journeyTrained) gear.unshift('已受训');
        node(card, 'span', 'xe-gear', reason || gear.join(' · ') || '无铭文');
        card.disabled = !!reason;
        card.onclick = () => select(card, i, h);
      }
      body.scrollTop = 0;
      root.focus({preventScroll:true});
    }

    function menu() {
      index = null;
      chosen = null;
      back.textContent = support ? '放弃' : '离开';
      confirm.disabled = true;
      flavor.textContent = story;
      preview.textContent = support ? '选择一名援军，或放弃这次整编' : '任选一项，或直接离开';
      body.textContent = '';
      body.className = 'xe-body xe-actions';
      ops.forEach((op, i) => {
        const card = node(body, 'button', 'xe-option');
        if (op.unitId) {
          const art = node(card, 'canvas', 'xe-icon');
          art.width = art.height = 72;
          art.dataset.portraitUnit = op.unitId;
        } else {
          const art = node(card, 'img', 'xe-icon');
          art.alt = '';
          art.src = 'assets/icons/ins_' + op.icon + '.png';
        }
        node(card, 'span', 'xe-label', op.title);
        node(card, 'span', op.detail.length > 70 ? 'xe-detail xe-long' : 'xe-detail', op.detail);
        if (op.note) node(card, 'span', 'xe-note', op.note);
        const reason = blocked(r, op);
        const cost = delta(r, op).label;
        const next = reason || (op.target ? '选择队员 ›' : '选择此项');
        node(card, 'span', 'xe-price', [cost, next].filter(Boolean).join('　'));
        card.disabled = !!reason;
        card.onclick = () => op.target ? targets(i) : select(card, i, null);
      });
      if (support) game._paintDomPortraits?.(body);
      root.focus({preventScroll:true});
    }

    back.onclick = () => ops[index]?.target ? menu() : pick(2, null);
    confirm.onclick = () => { if (!confirm.disabled) pick(index, chosen?.uid || null); };
    for (const type of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click']) {
      root.addEventListener(type, e => e.stopPropagation(), {passive:true});
    }
    root.onkeydown = e => {
      e.stopPropagation();
      if (e.key === 'Escape') { menu(); return; }
      if (e.key !== 'Tab') return;
      e.preventDefault();
      const list = Array.from(root.querySelectorAll('button:enabled'));
      const i = list.indexOf(document.activeElement);
      list[(i + (e.shiftKey ? -1 : 1) + list.length) % list.length].focus();
    };
    menu();
  }

  MT.ExploreEvents = {supportCost, stories, chains, describe, open, close, apply, arrive};
})(window.MT);
