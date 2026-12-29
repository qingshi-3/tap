// 图鉴里的一手演武。只在局部战局上调用实战引擎，结果不交给成就、存档或战斗界面。
(function (MT) {
  'use strict';

  // 只指定阵容和起始条件。1 号位最先出手，翻转阵容后仍然交给同一引擎。
  const tree = 't_frz_shard', wolf = 'u_frz_iceguard', golem = 'u_frz_chisel';
  const examples = {
    r_frz_scale: [0, tree, wolf, golem],
    r_frz_nova: [0, tree, wolf, golem],
    r_frz_keep: [0, tree, wolf, 'u_frz_lancer'],
    r_frz_armor: [0, tree, wolf, 'u_frz_lancer'],
    r_frz_mult: [0, tree, wolf, 'u_frz_lancer'],
    r_frz_retrig: [3, tree, golem, 'u_core_twinblade'],
    r_duo_iceknife: [2, tree, 'u_disc_juggler', golem],
    r_duo_frostvenom: [3, 'u_poi_dart', tree, golem],
    r_snow_mirror: [0, wolf, tree, golem],
    r_ice_pick: [0, tree, wolf, 'u_frz_lancer'],
    r_snow_globe: [8, tree, 't_frz_shatter', wolf],
    r_thaw_lamp: [0, tree, wolf, golem],
    r_blood_ice: [2, 't_bld_slash', 't_bld_bridge', golem]
  };
  const guests = new Set(['u_core_twinblade', 'u_disc_juggler', 'u_poi_dart','t_bld_slash','t_bld_bridge']);
  function example(relicId) {
    if (!Object.hasOwn(examples, relicId)) return null;
    const [initialFrost, ...ids] = examples[relicId];
    return { ids, initialFrost, heldId: relicId === 'r_thaw_lamp' ? 't_frz_shatter' : null };
  }

  // 只在临时副本上对照带/不带秘宝的同一次反击。两个秘宝均在我方出手之后生效。
  function compareEnd(battle, relicId) {
    function end(equipped) {
      const b = JSON.parse(JSON.stringify(battle));
      if (!equipped) b.relics = [];
      const hp = b.squadHp;
      MT.V14_ENGINE.onBossActAndRoundEnd(b, b.slots, b.hand, b.intent, [...b.slots, ...b.hand]);
      return { lost: hp - b.squadHp, frost: b.bossFrost };
    }
    const before = end(false), after = end(true);
    return relicId === 'r_frz_keep'
      ? `回合末冰霜 ${before.frost}→${after.frost} 层`
      : `反击掉血 ${before.lost}→${after.lost}`;
  }

  function run(ids, relicId = null, initialFrost = 0, heldId = null) {
    const D = MT.V14_DATA;
    const E = MT.V14_ENGINE;
    if (!Array.isArray(ids) || ids.length !== 3 || !Number.isSafeInteger(initialFrost) || initialFrost < 0) {
      throw new RangeError('演武需要三个号位和非负整数的初始冰霜');
    }
    // 和演出工坊一样，使用本地 uid 和独立的计数器，避免消耗正式实例序号及随机数。
    function unit(id, i) {
      const tpl = D.SHOP_HEROES.find(h => h.id === id && (h.theme === 'frost' || guests.has(id)));
      if (!tpl) throw new RangeError('演武队员应来自极寒图鉴或指定搭档');
      return { ...tpl, tplId: id, uid: 'demo_' + i, baseAtk: tpl.atk, fx: {} };
    }
    if (heldId !== null && !['u_frz_wisp','t_frz_shatter'].includes(heldId)) throw new RangeError('仅支持白翼霜龙、霜角巨犀留手演示');
    const slots = Array.from(ids, unit);
    const hand = heldId ? [unit(heldId, 'hand')] : [];
    const relics = [];
    if (relicId) {
      const tpl = D.RELICS.find(r => r.id === relicId && r.theme.split('+').includes('frost'));
      if (!tpl) throw new RangeError('演武秘宝应来自极寒图鉴');
      relics.push({ ...tpl, uid: 'demo_relic', state: tpl.initState ? tpl.initState() : {} });
    }
    const battle = {
      _bUid: 'frost_demo', wave: 1, round: 1, heroPassive: null,
      bossCfg: { traits: [] }, bossHp: 1000, bossMaxHp: 1000, bossShield: 0, bossPoison: 0,
      bossFrost: initialFrost, bossFrozen: false,
      intent: relicId === 'r_frz_armor' ? { kind: 'heavy', cat: 'hit', dmg: 100 } : { kind: 'prep', cat: 'prep', dmg: 0 },
      squadHp: 100, squadMaxHp: 100, squadShield: 0,
      slots, relics, hand, drawPile: [], discardPile: [], exhaustPile: []
    };
    const snapshot = () => ({
      hp: battle.bossHp, frost: battle.bossFrost, frozen: battle.bossFrozen, poison: battle.bossPoison,
      threshold: E.freezeAtOf(battle), shield: battle.squadShield
    });
    const initial = snapshot();
    const steps = [];
    const ends = [0];
    const result = E.executeStrike(battle, slots, hand, [...slots, ...hand], (i, eventCount) => {
      const before = steps.length ? steps[steps.length - 1] : initial;
      steps.push({ id: ids[i], ...snapshot(), damage: before.hp - battle.bossHp });
      ends.push(eventCount);
    });
    // 守值在上阵时统一到账，与出手后额外获得的护盾分开显示。
    initial.shield = result.defTotal;
    // 遇到提前击败时，保留尚未行动的号位，播放器可以直接跳过。
    while (steps.length < ids.length) {
      steps.push({ id: ids[steps.length], ...snapshot(), damage: 0, skipped: true });
    }
    steps.forEach((step, i) => {
      // 同一号位可有多次命中。按事件顺序扣除过量伤害，毒爆、冻结附伤只计一次。
      const events = step.skipped ? [] : result.events.slice(ends[i], ends[i + 1]);
      step.bonusDamage = step.poisonDamage = 0;
      step.knives = step.knifeDamage = 0;
      step.retriggers = step.retriggerDamage = 0;
      let left = step.damage;
      for (const e of events) {
        if (!['strike', 'fx_damage', 'poison_detonate'].includes(e.type)) continue;
        const dealt = Math.min(left, e.dmg);
        left -= dealt;
        if (e.type !== 'strike') {
          step.bonusDamage += dealt;
          if (e.type === 'poison_detonate') step.poisonDamage += dealt;
        } else if (e.isKnife) {
          step.knives++;
          step.knifeDamage += dealt;
        } else if (e.isRetrigger) {
          step.retriggers++;
          step.retriggerDamage += dealt;
        }
      }
      step.strikeDamage = step.damage - step.bonusDamage;
    });
    const report = { initial, steps, damage: initial.hp - battle.bossHp };
    // 手末追打发生在三号位回调之后，归入最后一个有效动作，保留真实伤害和追击后的冰层。
    const last = [...steps].reverse().find(step => !step.skipped);
    if (heldId && last && last.hp > battle.bossHp) {
      const follow = last.hp - battle.bossHp;
      last.damage += follow;
      last.strikeDamage += follow;
      last.retriggers++;
      last.retriggerDamage += follow;
      last.text = D.ALL_HERO_MAP[last.id].shortName + '及手末追打　共 ' + last.damage + ' 伤害';
      Object.assign(last, snapshot());
      report.verdict = '合计 ' + report.damage + ' 伤害　含' + hand[0].shortName + '追打 ' + follow + '。';
    }
    if (battle.bossHp > 0 && (relicId === 'r_frz_keep' || relicId === 'r_frz_armor')) {
      report.endText = compareEnd(battle, relicId);
    }
    return report;
  }

  MT.FrostDemo = { run, example };
})(window.MT);
