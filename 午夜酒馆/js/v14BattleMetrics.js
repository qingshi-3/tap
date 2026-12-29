// Live battles only. No references are written to the run, the save or the event list.
(() => {
  'use strict';
  const MT = window.MT = window.MT || {};
  if (MT.BattleMetrics) return;
  const battles = new WeakMap();
  const session = window.crypto?.randomUUID?.() || Date.now().toString(36);
  let seq = 0;
  const count = n => Number.isFinite(n) ? Math.max(0, n) : 0;
  function send(event, props) {
    try { MT.V14_ANALYTICS?.track(event, props); } catch (_) { /* SDK failure must not affect play. */ }
  }
  function blank(b) {
    return { damage:0, poison_damage:0, discard_damage:0, damage_taken:0, blocked:0,
      peak_poison:count(b.bossPoison), peak_shield:count(b.squadShield) };
  }
  function start(run, b, entryType = 'new') {
    if (!run || !b || run.isTutorial || battles.has(b) || !MT.V14_ANALYTICS?.track) return;
    const info = {
      battle_id:session + '-' + (++seq).toString(36), run_id:run.runId, entry_type:entryType,
      run_mode:run.explore?'explore':'classic', map_version:run.explore?.version || 0,
      king_number:run.kings?run.kings.index+1:0, squad_start_hp:b.squadHp, squad_max_hp:b.squadMaxHp,
      chapter:b.chapter || b.wave || run.wave, stage:b.stage || run.stage || 'boss',
      endless_floor:run.endless?.floor || 0, endless_risk:!!run.endless?.risk,
      hero_id:run.hero?.id || 'unknown', ascension:run.ascension || 0, is_trial:!!run.isTrial,
      boss_id:b.bossCfg?.id || 'unknown', boss_max_hp:b.bossMaxHp,
      has_loop_ring:!!run.relics?.some(r => r.id === 'r_loop_ring')
    };
    battles.set(b, { info, seen:new WeakSet(), last:0, hp:b.bossHp, current:blank(b), totals:blank(b),
      roundHp: run.endless ? null : [],
      peak_damage:0, peak_damage_taken:0, done:false });
  }
  function flush(s, b) {
    if (s.last >= b.round) return;
    s.last = b.round;
    if (s.roundHp && Number.isInteger(b.round) && b.round > 0 && b.round <= (MT.V14_DATA?.HARD_ROUND_CAP || 16)) {
      s.roundHp[b.round - 1] = b.squadHp;
    }
    const r = s.current;
    for (const key of ['damage','poison_damage','discard_damage','damage_taken','blocked']) s.totals[key] += r[key];
    for (const key of ['peak_shield','peak_poison']) s.totals[key] = Math.max(s.totals[key], r[key]);
    s.peak_damage = Math.max(s.peak_damage, r.damage);
    s.peak_damage_taken = Math.max(s.peak_damage_taken, r.damage_taken);
    s.current = blank(b);
    send('battle_round', { ...s.info, round:b.round, ...r, boss_hp:b.bossHp, squad_hp:b.squadHp });
  }
  function collect(run, b, events, phase) {
    const s = battles.get(b);
    if (!s || s.done || run?.isTutorial || s.last >= b.round) return;
    const r = s.current;
    let healed = 0;
    r.peak_shield = Math.max(r.peak_shield, count(b.squadShield));
    r.peak_poison = Math.max(r.peak_poison, count(b.bossPoison));
    if (Array.isArray(events) && !s.seen.has(events)) {
      s.seen.add(events);
      for (const e of events) {
        switch (e?.type) {
          case 'boss_heal': healed += count(e.amount); break;
          case 'shield_gain': r.peak_shield = Math.max(r.peak_shield, count(e.total)); break;
          case 'poison_apply': r.peak_poison = Math.max(r.peak_poison, count(e.total)); break;
          case 'poison_tick':
            r.peak_poison = Math.max(r.peak_poison, count(e.stacks));
            r.poison_damage += count(e.effectiveDmg);
            break;
          case 'thorns_hit':
            r.damage_taken += count(e.lost);
            r.blocked += count(e.blocked);
            break;
          case 'boss_attack':
            // Count actual enemy HP loss inflicted on the squad before block healing.
            r.damage_taken += Math.min(count(e.hpLost), count(e.hpBefore - (e.saved ? 1 : 0)));
            r.blocked += count(e.blocked);
            break;
        }
      }
    }
    // Actual boss HP removed, excluding shields and overkill. Recover heals within this batch.
    const delta = count(s.hp - b.bossHp + healed);
    s.hp = b.bossHp;
    r.damage += delta;
    if (phase === 'discard') r.discard_damage += delta;
    if (phase === 'boss') flush(s, b);
  }
  function finish(run, b, won) {
    const s = battles.get(b);
    if (!s || s.done || run?.isTutorial) return;
    collect(run, b, null, 'finish');
    s.done = true;
    flush(s, b);
    send('battle_summary', { ...s.info, round:b.round, ...s.totals, result:won ? 'win' : 'loss',
      boss_hp:b.bossHp, squad_hp:b.squadHp, peak_damage:s.peak_damage, peak_damage_taken:s.peak_damage_taken });
    // End-of-round HP, including a killing strike before the enemy can act.
    if (s.roundHp?.length === b.round) return JSON.stringify(s.roundHp);
  }
  MT.BattleMetrics = { start, finish,
    strike:(run,b,events)=>collect(run,b,events,'strike'),
    discard:(run,b,events)=>collect(run,b,events,'discard'),
    boss:(run,b,events)=>collect(run,b,events,'boss') };
})();
