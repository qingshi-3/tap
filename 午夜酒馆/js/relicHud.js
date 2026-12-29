// 战斗栏只显示当前面板值、触发条件或剩余次数。伤害结算继续由 V14_FX 负责。
(function () {
  'use strict';
  const MT = window.MT = window.MT || {};
  const mechanic = text => ({ text, kind: 'mechanic' });
  const gain = text => ({ text, kind: 'gain' });
  const ready = text => ({ text, kind: 'ready' });
  const spent = (text = '已用') => ({ text, kind: 'spent' });
  const when = (ok, yes, no) => ok ? ready(yes) : mechanic(no);
  const short = n => n < 10000 ? String(n) : n < 1000000 ? Math.floor(n / 10000) + '万' : '百万';
  const atk = n => n >= 10000 ? gain(short(n) + '攻+') : n > 0 ? gain('+' + n + '攻') : mechanic('+0攻');
  const pct = n => n >= 10000 ? gain(short(n) + '%+') : n > 0 ? gain('+' + Math.round(n) + '%') : mechanic('+0%');

  // 这些效果有固定规则。部分加攻汇总在 fightTeamAtkBonus，无法按单件回查。
  const rules = {
    r_combo_mult: '第4击起', r_finisher_mask: '3位增伤',
    r_disc_extra: '换牌+1', r_disc_double: '弃牌×2',
    r_poi_furnace: '毒伤转攻', r_poi_keep: '毒不减', r_poi_scale: '层伤+1',
    r_frz_keep: '保留冰霜', r_frz_armor: '冰霜减伤',
    r_hnd_grow: '留手+10', r_sac_gold: '退场加盾', r_sac_bridge: '献祭低攻',
    r_bld_scale: '掉血+4攻', r_bld_heal: '三击回血',
    r_dic_bridge: '正面成长', r_dic_mult: '首击抛币', r_dic_astrolabe: '重掷最低',
    r_core_crown: '最高+40%', r_hnd_horn: '追打+50%', r_sac_stomach: '吞噬+10%',
    r_poi_fuse: '引爆+30%',
    r_duo_oldnew: '留牌双效', r_duo_venomknife: '飞刀+4毒', r_duo_iceknife: '飞刀+2冰',
    r_duo_frostvenom: '冰冻引爆', r_duo_gamblershield: '反面加盾',
    r_duo_starstay: '运势+1', r_duo_echodice: '再动增运',
    r_l2_chime: '开打×2', r_l2_night: '回合末×2', r_l2_requiem: '退场×2',
    r_l2_deepchill: '冰毒×2', r_l2_bulwark: '额外盾×2', r_l2_bloodoath: '血誓×2',
    r_l2_destiny: '双掷取高', r_l2_chain: '指定再动', r_l2_engrave: '兵纹×1.5',
    r_counter_spike: '反伤×4', r_toxin_sieve: '毒伤转攻'
  };

  function read(r, b = {}, run = {}) {
    const id = r.tplId || r.id;
    if (rules[id]) return mechanic(rules[id]);
    const fx = MT.V14_FX;
    // getCounter 在缺少 state 时会补建对象，HUD 预览模板时保持只读。
    const count = key => r.state && fx ? fx.getCounter({ kind: 'relic', ref: r }, key, b) : 0;
    const used = (i = 0) => count('回合.#' + i);
    const twice = text => used() >= 2 ? spent() : ready(text + '×' + (2 - used()));
    const slots = b.slots || [];
    const [a, m, z] = slots;
    const full = a && m && z;
    const active = Number(!!a) + Number(!!m) + Number(!!z);
    const gold = b.gold ?? run.gold ?? 0;
    const exits = b.waveExhaustCount || 0;
    const swaps = b.roundDiscardsCount || 0;
    const poison = b.bossPoison || 0;
    const frost = b.bossFrost || 0;
    const hp = b.squadMaxHp ? (b.squadHp || 0) / b.squadMaxHp : 1;
    const shield = b.squadShield || 0;
    // b.hand 包含已上阵的队员，只在有手牌条件时筛选。
    const reserve = () => (b.hand || []).filter(h => h && !h.isCurse &&
      !slots.some(s => s && (s === h || (h.uid && s.uid === h.uid))));
    const highest = hand => hand.reduce((v, h) => Math.max(v, h.atk || 0), 0);

    switch (id) {
      case 'r_spend_scale': case 'r_hnd_scale': return atk(Math.floor(count('攻')));
      case 'r_retrig_scale': return pct(count('波.倍') * 100);
      case 'r_wave_scale': {
        const bonus = pct((r.state?.倍 ?? r.init?.倍 ?? 0.12) * 100);
        return { ...bonus, text: '伤害' + bonus.text };
      }
      case 'r_first_encore': return when(a, '行动+1', '1号+1动');
      case 'r_loop_ring': return when(a && z, full ? '再动+2' : '再动+1', '首尾上阵');
      case 'r_ghost_invite': return used() ? spent('已换牌') : mechanic('首换追打');
      case 'r_copy_right': {
        const rack = b.relics || run.relics || [];
        const i = rack.findIndex(x => x === r || (r.uid && x.uid === r.uid));
        const right = i >= 0 && rack[i + 1];
        if (!right) return mechanic('右侧空');
        const canCopy = fx?.effectsOf(right).some(e => fx.TRIGGERS[e.trigger]?.calc);
        return when(canCopy, '复制右侧', '无可复制');
      }
      case 'r_gold_chip': return atk(Math.max(0, Math.min(100, gold * 4)));
      case 'r_vuln_mult': return when(b.bossVuln, '+30%', '易伤增伤');
      case 'r_disc_scale': return atk((b.waveDiscardsCount || 0) * 4);
      case 'r_disc_vuln': return a ? pct((b.waveDiscardsCount || 0) * 15) : mechanic('1位增伤');
      case 'r_disc_mult': return pct((b.waveDiscardsCount || 0) * 15);
      case 'r_poi_spread': return when(poison, '叠毒+3', '需中毒');
      case 'r_poi_mult': return pct(Math.min(1000, Math.floor(poison / 10) * 20));
      case 'r_frz_scale': return atk(count('波.攻'));
      case 'r_frz_retrig': return when(b.bossFrozen, '再动+70%', '需冰冻');
      case 'r_frz_mult': return pct(frost * 10);
      case 'r_frz_nova': return when(b.bossFrozen, '首+100%', '需冰冻');
      case 'r_hnd_steel': return active ? pct((3 - active) * 25) : mechanic('空位增伤');
      case 'r_hnd_bridge': return a ? atk(Math.round(highest(reserve()) * 0.8)) : mechanic('1位加攻');
      case 'r_hnd_mult': return when(active > 0 && !full, '×2.4', '需空位');
      case 'r_sac_scale': return atk(exits * 5);
      case 'r_sac_mult': return pct((exits + (b.waveSummonCount || 0)) * 30);
      case 'r_sac_encore': return exits && z ? pct(exits * 25) : mechanic('3号+1动');
      case 'r_bld_bridge': return when(a && hp <= 0.7, '行动+1', '七成以下');
      case 'r_bld_mult': {
        const lost = b.squadMaxHp ? Math.round((b.squadMaxHp - b.squadHp) / b.squadMaxHp * 100) : 0;
        return pct(Math.floor(lost / 10) * 18);
      }
      case 'r_bld_beat': return pct(count('手.扣') * 15);
      case 'r_bld_immortal': return count('波.不灭') ? gain('×3') : ready('锁血×1');
      case 'r_dic_lucky': return mechanic('厄运' + short(b.waveBadLuck || 0));
      case 'r_dic_scale': return atk(((b.waveGambleWins || 0) + (b.waveGambleLosses || 0)) * 3);
      case 'r_dic_jackpot': return count('波.鸿运') ? gain('×2.2') : mechanic('正面' + Math.min(2, b.waveGambleWins || 0) + '/2');
      case 'r_bld_pact': return atk(Math.floor(count('波.回') / 20) * 5);
      case 'r_duo_soulpact': return b.roundSoulDiscardUsed ? spent() : ready('首换退场');
      case 'r_duo_ambushsoul': return mechanic('退场追打');
      case 'r_gap_bow': return a && !m && z ? atk(a.atk) : mechanic('首尾两人');
      case 'r_solo_drum': return when(m && !a && !z, '行动+1', '中路独战');
      case 'r_relay_baton': return used() && used(1) ? spent() : when(full, '接力加攻', '需满阵');
      case 'r_shield_anvil': return used() ? spent() : z && shield >= 2 ? atk(Math.min(40, Math.floor(shield / 2)) * 3) : mechanic('3位耗盾');
      case 'r_coin_purse': return used() ? spent() : when(gold < 6, '易伤加盾', '金币<6');
      case 'r_rest_banner': return used(1) ? spent() : b.roundUsedDiscard ? spent('已换牌') : ready('首击+50%');
      case 'r_last_lance': return used() ? spent() : when(!a && z, '再动+1', '1位留空');
      case 'r_twin_blade': return a && m && a.atk > m.atk ? atk(a.atk) : mechanic('1攻>2攻');
      case 'r_book': {
        if (used()) return spent();
        const max = highest(reserve());
        return when(slots.some(s => s && s.atk < max), '成长加盾', '手牌更强');
      }
      case 'r_needle': return used() ? spent() : ready('单换返还');
      case 'r_fan_blade': return used() ? spent() : swaps < 3 ? mechanic('弃牌' + swaps + '/3') : when(reserve().length, '末尾追打', '需留手');
      case 'r_return_hook': return used() ? spent() : when(b.roundUsedDiscard && b.discardPile?.some(h => h && !h.isTemporary && !h.isCurse), '取回一人', '换牌取回');
      case 'r_discard_flint': return used() ? spent() : swaps > 2 ? spent('已超量') : when(m && swaps === 2, '再动+1', '恰弃两张');
      case 'r_asp': return used() ? spent() : z && poison ? atk(Math.min(15, Math.max(1, Math.floor(poison / 2))) * 10) : mechanic('3位吞毒');
      case 'r_venom_bell': return twice('毒盾');
      case 'r_viper_spear': return used() ? spent() : when(a && poison >= 10, '1位毒爆', '需10毒');
      case 'r_snow_mirror': return used() ? spent() : when(shield, '冰霜加盾', '需护盾');
      case 'r_ice_pick': return used() ? spent() : when(z && !b.bossFrozen && frost >= 6, '清霜真伤', b.bossFrozen ? '已冰冻' : '需6冰');
      case 'r_snow_globe': return used() ? spent() : b.roundUsedDiscard ? spent('已换牌') : when(a, '尝试冰冻', '1位冰冻');
      case 'r_thaw_lamp': return used() ? spent() : when(reserve().length, '冰冻追打', '需留手');
      case 'r_page': {
        if (used()) return spent();
        const hand = reserve();
        return when(m && hand.length && hand[0].atk === highest(hand), '成长加攻', '左牌最高');
      }
      case 'r_quiver': return z ? atk(Math.min(4, reserve().filter(h => h.heldRounds >= 1).length) * 22) : mechanic('3位加攻');
      case 'r_bench_horn': return used() ? spent() : when(active === 2 && reserve().length >= 2, '留手追打', '上2留2');
      case 'r_kept_seed': {
        if (used()) return spent();
        const n = reserve().filter(h => fx?.effectsOf(h).some(e => /in_hand/.test(e.cond))).length;
        return n ? ready('护盾+' + Math.min(4, n) * 14) : mechanic('在手加盾');
      }
      case 'r_bone_flute': return used() ? spent() : mechanic('退场加攻');
      case 'r_funeral_mask': return used() ? spent() : mechanic('退场加盾');
      case 'r_ash_urn': return count('波.#0') ? spent() : when(b.exhaustPile?.some(h => h && !h.isTemporary && !h.isCurse), '待取回', '退场取回');
      case 'r_wraith_hook': return used() ? spent() : when(m && !full && exits, '再动+1', '退场留空');
      case 'r_scar_ring': return used() ? spent() : mechanic('扣血转盾');
      case 'r_vein_knife': return used() ? spent() : when(a && hp > 0.5, '扣6血', '血>50%');
      case 'r_suture': return used(1) ? spent() : when(z && count('回合.开伤'), '回血+9', '扣血回血');
      case 'r_red_scale': return used() ? spent() : mechanic('回血加攻');
      case 'r_tails': return used() ? spent() : mechanic('反面易伤');
      case 'r_lead_die': return used() ? spent() : when(m, '首击抛币', '2位抛币');
      case 'r_luck_bag': return z ? atk(Math.min(100, (b.waveGambleLosses || 0) * 20)) : mechanic('3位加攻');
      case 'r_oracle_eye': return used() ? spent() : mechanic('必中加攻');
      case 'r_blood_ice': return twice('叠冰');
      case 'r_poison_fang': return twice('挂毒');
      case 'r_ghost_coin': return used() ? spent() : mechanic('退场抛币');
      case 'r_ink_vial': return used() ? spent() : when(reserve().length, '扣血追打', '需留手');
      default: return mechanic('查看详情');
    }
  }

  // 回店时不沿用上一战的临时层数。永久成长、持金与复制关系仍按当前队伍读取。
  const shopRules = {
    r_retrig_scale: '再动+10%', r_combo_mult: '4击起增伤', r_vuln_mult: '易伤+30%',
    r_disc_scale: '弃牌+4攻', r_disc_vuln: '换牌易伤', r_disc_mult: '弃牌+15%',
    r_poi_spread: '叠毒+3', r_poi_mult: '10毒+20%', r_frz_scale: '施冰+2攻',
    r_frz_retrig: '冰冻再动↑', r_frz_mult: '每冰+10%', r_frz_nova: '首击+100%',
    r_frz_armor: '每冰减2%', r_hnd_steel: '空位+25%', r_hnd_mult: '空位×2.4',
    r_sac_scale: '退场+5攻', r_sac_gold: '退场+20盾', r_sac_mult: '退场召灵↑',
    r_sac_encore: '退场+1动', r_bld_bridge: '低血+1动', r_bld_mult: '失血增伤',
    r_bld_beat: '扣血+15%', r_bld_pact: '回血加攻', r_bld_immortal: '锁血×1',
    r_dic_lucky: '厄运+2', r_dic_scale: '判定+3攻', r_dic_jackpot: '2正面×2.2',
    r_duo_gamblershield: '反面+15盾', r_duo_echodice: '再动正面↑',
    r_rest_banner: '不换增伤', r_fan_blade: '弃3追打', r_discard_flint: '弃2再动',
    r_venom_bell: '叠毒加盾', r_viper_spear: '10毒引爆', r_snow_mirror: '施冰加盾',
    r_ice_pick: '清霜真伤', r_thaw_lamp: '冰冻追打', r_book: '弱者成长',
    r_vein_knife: '扣血增伤', r_luck_bag: '反面加攻', r_loop_ring: '首尾再动',
    r_gap_bow: '首攻传尾', r_solo_drum: '独守+1动', r_relay_baton: '满阵借攻',
    r_shield_anvil: '耗盾加攻', r_last_lance: '尾位再动', r_twin_blade: '借攻易伤',
    r_hnd_bridge: '借攻80%', r_quiver: '留手+22攻', r_bench_horn: '留手追打',
    r_page: '左牌成长', r_wraith_hook: '中位再动', r_suture: '扣血回9血',
    r_blood_ice: '扣血+3冰', r_poison_fang: '退场叠毒', r_ink_vial: '扣血追打'
  };
  function readShop(r, run) {
    const id = r.tplId || r.id;
    if (shopRules[id]) return mechanic(shopRules[id]);
    if (!Math.floor(r.state?.攻 || 0)) {
      if (id === 'r_spend_scale') return mechanic('花5金+4攻');
      if (id === 'r_hnd_scale') return mechanic('留手加攻');
    }
    return read(r, {}, run);
  }

  // 出手为「+20% 名称」，成长为「含数值的效果说明 +4」。仅取对应端点。
  function pop(label, growth) {
    if (growth?.amount > 0) {
      const n = growth.amount;
      switch (growth.counter) {
        case '波.倍': case '倍': return '+' + Math.round(n * 100) + '%';
        case '波.不灭': return '×3';
        case '波.鸿运': return '×2.2';
        case '手.扣': return '+' + n * 15 + '%';
        case '波.回': return '回复' + short(n);
      }
    }
    const text = String(label || '').trim();
    const hit = /^(?:复制[:：])?([+×-]\d+(?:\.\d+)?%?)(?:\s|$)/.exec(text);
    const delta = hit || /(?:^|\s)([+-]\d+(?:\.\d+)?%?)$/.exec(text);
    if (!delta) return '触发';
    const value = delta[1];
    if (value.length <= 6) return value;
    const n = parseFloat(value.slice(1));
    return value[0] + (n >= 10000 ? short(n) : Math.round(n)) + (value.endsWith('%') ? '%' : '');
  }
  MT.RelicHud = { read, readShop, pop };
})();
