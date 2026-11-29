// Run Telemetry & Local JSONL Logger (schemaVersion: 1)
// Records completed runs ONLY (victory or final defeat; manual exit/restart/tutorial excluded).
// Strips all visual/art/audio/VFX/DOM fields to keep a clean, stable analytics schema.
(function () {
  window.MT = window.MT || {};

  const SCHEMA_VERSION = 1;
  const GAME_VERSION = 'v14';
  const STORAGE_KEY = 'mt_v14_run_logs_v1';
  const MAX_LOCAL_CACHE = 200;
  const ENDPOINT = '/api/run-logs';

  // Local-analytics safety guard: never activate on production/public hosts even if accidentally bundled
  const host = (typeof location !== 'undefined' && location.hostname) ? location.hostname : '';
  const isLocalHost = !host || host === 'localhost' || host === '127.0.0.1' || host === '::1'
    || /^192\.168\./.test(host) || /^10\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
  if (!isLocalHost) return;

  function nowIso() {
    return new Date().toISOString();
  }

  function extractInscriptions(h) {
    if (!h) return [];
    const out = [];
    if (h.redSeal) out.push('red_seal');
    if (h.glassBlade) out.push('glass_blade');
    if (h.greedBadge) out.push('greed_badge');
    if (h.ironPlated) out.push('iron_plated');
    return out;
  }

  function sanitizeCardBrief(h) {
    if (!h) return null;
    const item = {
      id: h.tplId || h.id,
      atk: h.atk || 0
    };
    const ins = extractInscriptions(h);
    if (ins.length > 0) item.inscriptions = ins;
    return item;
  }

  function extractPermanentFx(obj) {
    if (!obj || typeof obj !== 'object') return null;
    const out = {};
    let hasAny = false;
    for (const [k, v] of Object.entries(obj)) {
      if (k.startsWith('@') || k.includes('#')) continue;
      if (v === 0 || v == null || v === false) continue;
      out[k] = v;
      hasAny = true;
    }
    return hasAny ? out : null;
  }

  function sanitizeRosterCard(h) {
    if (!h) return null;
    const obj = {
      id: h.tplId || h.id,
      tier: h.tier || 'C',
      theme: h.theme || 'core',
      baseAtk: h.baseAtk != null ? h.baseAtk : (h.atk || 0),
      atk: h.atk || 0,
      inscriptions: extractInscriptions(h)
    };
    const fx = extractPermanentFx(h.fx);
    if (fx) obj.fx = fx;
    return obj;
  }

  function sanitizeRelic(r) {
    if (!r) return null;
    const obj = {
      id: r.id,
      tier: r.tier || 'B',
      theme: r.theme || 'core'
    };
    const st = extractPermanentFx(r.state);
    if (st) obj.state = st;
    return obj;
  }

  function createTelemetryState(run) {
    const isTrial = Boolean(run && run.isTrial);
    const startedAt = nowIso();
    return {
      schemaVersion: SCHEMA_VERSION,
      startedAt,
      startedAtMs: Date.now(),
      logged: false,
      totals: {
        rounds: 0,
        strikes: 0,
        discards: 0,
        directDmg: 0,
        poisonDmg: 0,
        goldEarned: 0,
        goldSpent: 0,
        revivesUsed: 0,
        adsUsed: {
          heroTrial: isTrial ? 1 : 0,
          revive: 0,
          shopReroll: 0,
          packReroll: 0,
          filter: 0,
          doubleShards: 0
        }
      },
      adEvents: isTrial ? [{
        placement: 'hero_trial',
        phase: 'prep',
        wave: 0,
        round: null,
        at: startedAt,
        detail: { heroId: (run.hero && run.hero.id) || 'hero_01' }
      }] : [],
      waves: [],
      currentWave: null,
      currentTurn: null,
      shopActions: [],
      evolutions: []
    };
  }

  function ensureTelemetry(run) {
    if (!run || run.isTutorial) return null;
    if (!run._telemetry) {
      run._telemetry = createTelemetryState(run);
    }
    return run._telemetry;
  }

  function loadLocalEntries() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalEntries(entries) {
    try {
      const trimmed = entries.length > MAX_LOCAL_CACHE ? entries.slice(-MAX_LOCAL_CACHE) : entries;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch (_) {}
  }

  async function postRecordToLocalServer(record, opts = {}) {
    if (typeof fetch !== 'function') return false;
    if (typeof location !== 'undefined' && location.protocol === 'file:') return false;
    try {
      const url = opts.update ? `${ENDPOINT}?update=1` : ENDPOINT;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record)
      });
      return Boolean(res && res.ok);
    } catch (_) {
      return false;
    }
  }

  async function syncPendingLogs() {
    if (typeof fetch !== 'function') return { synced: 0 };
    if (typeof location !== 'undefined' && location.protocol === 'file:') return { synced: 0 };
    const entries = loadLocalEntries();
    const unsynced = entries.filter((e) => !e.synced && e.record);
    if (unsynced.length === 0) return { synced: 0 };

    let syncedCount = 0;
    for (const item of unsynced) {
      const ok = await postRecordToLocalServer(item.record, { update: true });
      if (ok) {
        item.synced = true;
        syncedCount += 1;
      } else {
        break;
      }
    }
    if (syncedCount > 0) saveLocalEntries(entries);
    return { synced: syncedCount };
  }

  const runLogger = {
    SCHEMA_VERSION,
    GAME_VERSION,

    initRun(run) {
      if (!run || run.isTutorial) return;
      run._telemetry = createTelemetryState(run);
    },

    onWaveStart(run, battle) {
      const t = ensureTelemetry(run);
      if (!t || !battle) return;
      const boss = battle.bossCfg || {};
      t.currentWave = {
        wave: battle.wave,
        bossId: boss.id || null,
        bossName: boss.name || '',
        bossMaxHp: battle.bossMaxHp || 0,
        startSquadHp: battle.squadHp || 0,
        endSquadHp: battle.squadHp || 0,
        bossHpLeft: battle.bossHp || 0,
        result: 'in_progress',
        roundsPlayed: 0,
        isBerserk: false,
        discardsUsed: 0,
        peakHit: 0,
        totalDirectDmg: 0,
        totalPoisonDmg: 0,
        goldEarned: null,
        turns: []
      };
      t.currentTurn = null;
    },

    onRoundStart(run, battle) {
      const t = ensureTelemetry(run);
      if (!t || !t.currentWave || !battle) return;
      t.currentTurn = {
        round: battle.round,
        bossIntent: battle.intent ? battle.intent.kind : null,
        bossIntentDmg: battle.intent ? (battle.intent.dmg || 0) : 0,
        hand: (battle.hand || []).map(sanitizeCardBrief),
        discards: [],
        deployed: [null, null, null],
        remainingHandIds: [],
        directDmg: 0,
        poisonDmg: 0,
        hits: 0,
        endSquadHp: battle.squadHp || 0,
        endSquadShield: battle.squadShield || 0,
        endBossHp: battle.bossHp || 0,
        endBossPoison: battle.bossPoison || 0,
        endBossFrost: battle.bossFrost || 0
      };
    },

    onDiscard(run, battle, discardedCards, opts = {}) {
      const t = ensureTelemetry(run);
      if (!t || !t.currentWave) return;
      const ids = (discardedCards || []).map((h) => h.tplId || h.id);
      t.totals.discards += 1;
      t.currentWave.discardsUsed += 1;
      if (t.currentTurn) {
        t.currentTurn.discards.push({
          count: ids.length,
          pure: Boolean(opts.pure),
          cardIds: ids
        });
      }
    },

    onStrike(run, battle, slotted, remainingHand, strikeRes) {
      const t = ensureTelemetry(run);
      if (!t || !t.currentWave || !battle) return;
      const dmg = (strikeRes && strikeRes.directDmg) || 0;
      const hits = (strikeRes && strikeRes.hits) || 0;
      t.totals.strikes += 1;
      t.totals.rounds += 1;
      t.totals.directDmg += dmg;
      t.currentWave.roundsPlayed = Math.max(t.currentWave.roundsPlayed, battle.round || 1);
      if (battle.round > (battle.maxRounds || 4)) t.currentWave.isBerserk = true;
      t.currentWave.totalDirectDmg += dmg;
      if (dmg > t.currentWave.peakHit) t.currentWave.peakHit = dmg;

      const turn = t.currentTurn || {
        round: battle.round,
        bossIntent: battle.intent ? battle.intent.kind : null,
        bossIntentDmg: battle.intent ? (battle.intent.dmg || 0) : 0,
        hand: [],
        discards: []
      };
      turn.deployed = [0, 1, 2].map((idx) => sanitizeCardBrief(slotted && slotted[idx]));
      turn.remainingHandIds = (remainingHand || []).map((h) => h.tplId || h.id);
      turn.directDmg = dmg;
      turn.hits = hits;
      turn.endSquadHp = battle.squadHp || 0;
      turn.endSquadShield = battle.squadShield || 0;
      turn.endBossHp = battle.bossHp || 0;
      turn.endBossPoison = battle.bossPoison || 0;
      turn.endBossFrost = battle.bossFrost || 0;
      t.currentWave.turns.push(turn);
      t.currentTurn = null;
    },

    onBossRoundEnd(run, battle, bossEvents) {
      const t = ensureTelemetry(run);
      if (!t || !t.currentWave || !battle) return;
      let poisonDmg = 0;
      for (const ev of (bossEvents || [])) {
        if (ev && ev.type === 'poison_tick' && ev.dmg > 0) {
          poisonDmg += ev.dmg;
        }
      }
      if (poisonDmg > 0) {
        t.totals.poisonDmg += poisonDmg;
        t.currentWave.totalPoisonDmg += poisonDmg;
      }
      const lastTurn = t.currentWave.turns[t.currentWave.turns.length - 1];
      if (lastTurn) {
        lastTurn.poisonDmg = poisonDmg;
        lastTurn.endSquadHp = battle.squadHp || 0;
        lastTurn.endSquadShield = battle.squadShield || 0;
        lastTurn.endBossHp = battle.bossHp || 0;
        lastTurn.endBossPoison = battle.bossPoison || 0;
        lastTurn.endBossFrost = battle.bossFrost || 0;
      }
    },

    onWaveEnd(run, battle, result, goldBreakdown = null) {
      const t = ensureTelemetry(run);
      if (!t || !t.currentWave || !battle) return;
      const w = t.currentWave;
      w.result = result; // 'win' | 'loss' | 'revived'
      w.endSquadHp = battle.squadHp || 0;
      w.bossHpLeft = battle.bossHp || 0;
      w.roundsPlayed = Math.max(w.roundsPlayed, battle.round || 1);
      if (battle.round > (battle.maxRounds || 4)) w.isBerserk = true;
      if (goldBreakdown) {
        w.goldEarned = {
          base: goldBreakdown.base || 0,
          interest: goldBreakdown.interest || 0,
          roundBonus: goldBreakdown.roundBonus || 0,
          bloodBonus: goldBreakdown.bloodBonus || 0,
          total: goldBreakdown.total || 0
        };
        t.totals.goldEarned += goldBreakdown.total || 0;
      }
      if (result === 'revived') {
        t.totals.revivesUsed += 1;
      }
      t.waves.push(w);
      t.currentWave = null;
      t.currentTurn = null;
    },

    onGoldSpent(run, amount) {
      const t = ensureTelemetry(run);
      if (!t || !amount || amount <= 0) return;
      t.totals.goldSpent += amount;
    },

    onShopAction(run, action) {
      const t = ensureTelemetry(run);
      if (!t || !action) return;
      t.shopActions.push({
        wave: run.wave || 1,
        ...action
      });
    },

    // Record any rewarded ad triggered within or at settlement of a run.
    // Placements: 'hero_trial' | 'ad_filter' | 'ad_revive' | 'ad_shop_reroll' | 'ad_pack_reroll' | 'ad_double_shards'
    onAdReward(run, placement, meta = {}) {
      if (!run || run.isTutorial || !placement) return;
      const t = ensureTelemetry(run);
      if (!t) return;
      const keyMap = {
        hero_trial: 'heroTrial',
        ad_filter: 'filter',
        ad_revive: 'revive',
        ad_shop_reroll: 'shopReroll',
        ad_pack_reroll: 'packReroll',
        ad_double_shards: 'doubleShards'
      };
      const counterKey = keyMap[placement];
      if (!t.totals.adsUsed) {
        t.totals.adsUsed = { heroTrial: 0, revive: 0, shopReroll: 0, packReroll: 0, filter: 0, doubleShards: 0 };
      }
      if (counterKey) t.totals.adsUsed[counterKey] = (t.totals.adsUsed[counterKey] || 0) + 1;
      if (!Array.isArray(t.adEvents)) t.adEvents = [];
      const ev = {
        placement,
        phase: meta.phase || 'battle',
        wave: meta.wave != null ? meta.wave : (run.wave || 1),
        round: meta.round != null ? meta.round : null,
        at: nowIso()
      };
      if (meta.detail && Object.keys(meta.detail).length > 0) ev.detail = meta.detail;
      t.adEvents.push(ev);

      // If run was already finalized (e.g. player clicked 碎片×2 on payout modal), patch the saved record!
      if (t.logged && run.runId) {
        const entries = loadLocalEntries();
        const found = entries.find((e) => e.runId === run.runId && e.record);
        if (found && found.record) {
          const rec = found.record;
          if (!Array.isArray(rec.adEvents)) rec.adEvents = [];
          rec.adEvents.push(ev);
          const au = rec.summary && rec.summary.adsUsed ? rec.summary.adsUsed : {};
          if (counterKey) au[counterKey] = (au[counterKey] || 0) + 1;
          au.total = (au.heroTrial || 0) + (au.filter || 0) + (au.revive || 0) + (au.shopReroll || 0) + (au.packReroll || 0) + (au.doubleShards || 0);
          if (rec.summary) rec.summary.adsUsed = au;
          found.synced = false;
          saveLocalEntries(entries);
          postRecordToLocalServer(rec, { update: true }).then((ok) => {
            if (!ok) return;
            const latest = loadLocalEntries();
            const f2 = latest.find((e) => e.runId === run.runId);
            if (f2) { f2.synced = true; saveLocalEntries(latest); }
          });
        }
      }
    },

    onHeroEvolution(run, stage, offeredOptions, pickedOption) {
      const t = ensureTelemetry(run);
      if (!t || !pickedOption) return;
      const entry = {
        wave: run.wave || 1,
        stage,
        id: pickedOption.id,
        kind: pickedOption.kind || 'exclusive',
        name: pickedOption.name || ''
      };
      t.evolutions.push(entry);
      t.shopActions.push({
        wave: run.wave || 1,
        type: 'hero_evo',
        stage,
        offeredIds: (offeredOptions || []).map((o) => o.id),
        pickedId: pickedOption.id
      });
    },

    finalizeRun(run, outcome, extra = {}) {
      if (!run || run.isTutorial) return null;
      if (outcome !== 'victory' && outcome !== 'defeat') return null;
      const t = ensureTelemetry(run);
      if (!t || t.logged) return null;
      t.logged = true;

      // Flush in-progress wave on defeat if onWaveEnd wasn't called yet
      if (t.currentWave && extra.battle) {
        this.onWaveEnd(run, extra.battle, outcome === 'victory' ? 'win' : 'loss', null);
      }

      const endedAt = nowIso();
      const durationSec = Math.max(0, Math.round((Date.now() - (t.startedAtMs || Date.now())) / 1000));
      const roster = (run.roster || []).map(sanitizeRosterCard).filter(Boolean);
      const relics = (run.relics || []).map(sanitizeRelic).filter(Boolean);
      const themeCounts = {};
      for (const c of roster) {
        themeCounts[c.theme] = (themeCounts[c.theme] || 0) + 1;
      }

      const record = {
        schemaVersion: SCHEMA_VERSION,
        gameVersion: GAME_VERSION,
        runId: run.runId,
        startedAt: t.startedAt,
        endedAt,
        durationSec,
        outcome,
        config: {
          heroId: (run.hero && run.hero.id) || 'hero_01',
          heroName: (run.hero && run.hero.name) || '',
          isTrial: Boolean(run.isTrial),
          ascension: run.ascension || 0,
          activeThemes: Array.isArray(run.activeThemes) ? run.activeThemes.slice() : [],
          maxWaves: run.maxWaves || 8,
          maxRelicSlots: run.maxRelicSlots || 5
        },
        summary: {
          wavesCleared: run.totalKills || 0,
          finalWave: run.wave || 1,
          totalRounds: t.totals.rounds,
          totalStrikes: t.totals.strikes,
          totalDiscards: t.totals.discards,
          peakHit: run.peakHit || 0,
          totalDirectDmg: t.totals.directDmg,
          totalPoisonDmg: t.totals.poisonDmg,
          finalGold: run.gold || 0,
          totalGoldEarned: t.totals.goldEarned,
          totalGoldSpent: t.totals.goldSpent,
          finalSquadHp: typeof run.squadHp === 'number' ? run.squadHp : 0,
          finalSquadMaxHp: typeof run.squadMaxHp === 'number' ? run.squadMaxHp : 100,
          revivesUsed: t.totals.revivesUsed,
          adsUsed: (() => {
            const au = {
              heroTrial: (t.totals.adsUsed && t.totals.adsUsed.heroTrial) || 0,
              filter: (t.totals.adsUsed && t.totals.adsUsed.filter) || 0,
              revive: (t.totals.adsUsed && t.totals.adsUsed.revive) || 0,
              shopReroll: (t.totals.adsUsed && t.totals.adsUsed.shopReroll) || 0,
              packReroll: (t.totals.adsUsed && t.totals.adsUsed.packReroll) || 0,
              doubleShards: (t.totals.adsUsed && t.totals.adsUsed.doubleShards) || 0
            };
            au.total = au.heroTrial + au.filter + au.revive + au.shopReroll + au.packReroll + au.doubleShards;
            return au;
          })()
        },
        adEvents: Array.isArray(t.adEvents) ? t.adEvents.slice() : [],
        evolutions: t.evolutions.slice(),
        waves: t.waves.slice(),
        shopActions: t.shopActions.slice(),
        finalBuild: {
          slotLevels: { ...(run.slotLevels || { slot1: 1, slot2: 1, slot3: 1, hand: 1 }) },
          deckSize: roster.length,
          themeCounts,
          relics,
          roster
        }
      };

      const entries = loadLocalEntries();
      const idx = entries.findIndex((e) => e.runId === record.runId);
      const entry = { runId: record.runId, synced: false, record };
      if (idx >= 0) entries[idx] = entry;
      else entries.push(entry);
      saveLocalEntries(entries);

      // Fire-and-forget sync to local repo server (data/run-logs/runs.jsonl)
      postRecordToLocalServer(record).then((ok) => {
        if (!ok) return;
        const latest = loadLocalEntries();
        const found = latest.find((e) => e.runId === record.runId);
        if (found) {
          found.synced = true;
          saveLocalEntries(latest);
        }
      });

      return record;
    },

    getLocalLogs() {
      return loadLocalEntries().map((e) => e.record).filter(Boolean);
    },

    exportJsonl() {
      const records = this.getLocalLogs();
      return records.map((r) => JSON.stringify(r)).join('\n') + (records.length ? '\n' : '');
    },

    syncPendingLogs
  };

  window.MT.runLogger = runLogger;

  // On page load, flush any locally cached unsynced runs to the local server if available
  if (typeof window !== 'undefined') {
    window.addEventListener('load', () => {
      setTimeout(() => { syncPendingLogs(); }, 800);
    });
  }
})();
