// Rankings are part of the same save as the settlement. No network or storage writes here.
(() => {
  'use strict';
  const MT = window.MT = window.MT || {};
  const DAY = 86400000;
  const valid = n => Number.isSafeInteger(n) && n > 0;
  const keyOf = id => typeof id === 'string' && id.length && id.length <= 128 ? '@' + id : '';
  const eligible = run => run?.ascension === 5 && !run.explore && !run.isTutorial && !!keyOf(run.runId);
  const heroKeys = Array.from({ length: 12 }, (_, i) => 'hero_' + String(i + 1).padStart(2, '0'));

  // Monday 00:00 and the first of each month in Asia/Shanghai, independent of device zone.
  function periods(ms) {
    const t = ms + 8 * 3600000;
    const date = new Date(t);
    return {week: Math.floor((t / DAY + 3) / 7), month: date.getUTCFullYear() * 12 + date.getUTCMonth()};
  }

  function period(key, now = Date.now()) {
    const unit = key.split('.').pop();
    return unit === 'week' || unit === 'month' ? unit + ':' + periods(now)[unit] : 'all';
  }

  function rememberFloor(s, heroId, floor) {
    s.endless = Math.max(s.endless, floor);
    if (heroKeys.includes(heroId)) s.heroes[heroId] = Math.max(s.heroes[heroId] || 0, floor);
  }

  const nonnegative = n => Number.isSafeInteger(n) && n >= 0;
  function readable(s) {
    const record = v => v && typeof v === 'object' && !Array.isArray(v);
    return s?.version === 1 && [s.wins,s.speed,s.streak,s.bestStreak,s.endless].every(nonnegative)
      && (s.retiredUntil === undefined || nonnegative(s.retiredUntil))
      && record(s.heroes) && Object.values(s.heroes).every(nonnegative)
      && record(s.runs) && Object.values(s.runs).every(n => n === -1 || valid(n))
      && record(s.week) && (s.week.id == null || (valid(s.week.id) && nonnegative(s.week.endless)))
      && record(s.month) && (s.month.id == null || (valid(s.month.id)
        && [s.month.wins,s.month.boss,s.month.floors].every(nonnegative)));
  }

  // Only one expedition can be active at a time. Keep its receipt plus recent
  // settlements. Reject old callbacks even after their receipt is compacted.
  function started(key) {
    const match = /^@run_(\d{13})_/.exec(key);
    return match ? Number(match[1]) : 0;
  }
  function compact(s, current) {
    const keys = Object.keys(s.runs);
    if (keys.length <= 64) return;
    const candidates = keys.filter(k => k !== current && started(k));
    candidates.sort((a,b) => started(a) - started(b));
    for (const k of candidates.slice(0, keys.length - 64)) {
      s.retiredUntil = Math.max(s.retiredUntil || 0, started(k));
      delete s.runs[k];
    }
  }

  // A higher save revision alone does not establish that the reader's
  // leaderboard history is present. Refuse divergent branches rather than
  // adding totals or mixing a score from one branch with another's receipts.
  function canRestore(local, remote) {
    if (!readable(local) || !readable(remote)) return false;
    if (remote.wins < local.wins || remote.endless < local.endless ||
        remote.bestStreak < local.bestStreak ||
        (local.speed && (!remote.speed || remote.speed > local.speed)) ||
        (remote.retiredUntil || 0) < (local.retiredUntil || 0)) return false;
    for (const [hero, floor] of Object.entries(local.heroes)) {
      if ((remote.heroes[hero] || 0) < floor) return false;
    }
    for (const unit of ['week','month']) {
      const old = local[unit], next = remote[unit];
      if (old.id == null) continue;
      if (next.id == null || next.id < old.id) return false;
      if (next.id === old.id && (unit === 'week' ? next.endless < old.endless :
          next.wins < old.wins || next.boss < old.boss || next.floors < old.floors)) return false;
    }
    for (const [key, receipt] of Object.entries(local.runs)) {
      const next = remote.runs[key];
      if (next === undefined) {
        if (started(key) && started(key) <= remote.retiredUntil) continue;
        return false;
      }
      // A partially cleared main run can later be lost or abandoned.
      if (receipt === -1 ? next !== -1 : next < receipt && !(receipt < 8 && next === -1)) return false;
    }
    return true;
  }

  function inherit(data) {
    const s = {version: 1, wins: 0, speed: 0, streak: 0, bestStreak: 0, endless: 0,
      heroes: {}, runs: {}, week: {}, month: {}};
    // An endless run can only start after clearing chapter 8. Multiple floors
    // in one run and the first-clear flag may all describe the same victory.
    function credit(id, heroId, floor) {
      const key = keyOf(id);
      if (!key) return;
      if (!s.runs[key]) s.wins++;
      s.runs[key] = Math.max(s.runs[key] || 0, 8 + floor);
      if (floor) rememberFloor(s, heroId, floor);
    }
    const heroes = MT.V14_META?.HEROES_META || [];
    if (Array.isArray(data.endlessRecords)) {
      for (const r of data.endlessRecords) {
        if (r?.asc !== 5 || !valid(r.floor) || !Number.isSafeInteger(r.floor + 8)) continue;
        credit(r.id, heroes.find(h => h.name === r.heroName)?.id, r.floor);
      }
    }
    // A live run may have fallen out of the personal top ten.
    const a = data.activeRun;
    if (eligible(a)) {
      if (valid(a.endless?.floor) && Number.isSafeInteger(a.endless.floor + 7)) {
        credit(a.runId, a.hero?.id, a.endless.floor - 1);
      } else if (!a.endless && valid(a.chaptersCleared) && a.chaptersCleared < 8) {
        const key = keyOf(a.runId);
        s.runs[key] = Math.max(s.runs[key] || 0, a.chaptersCleared);
      }
    }
    if (Array.isArray(data.clearedAscensions) && data.clearedAscensions.includes(5)) {
      s.wins = Math.max(s.wins, 1);
    }
    return s;
  }

  function update(data, event) {
    const {type, run, floor, timeMs, now = Date.now()} = event;
    if (type !== 'migrate' && !eligible(run)) return false;
    if (data.honorRecords != null && !readable(data.honorRecords)) return false;
    const fresh = !data.honorRecords;
    const s = data.honorRecords || (data.honorRecords = inherit(data));
    if (type === 'migrate') return fresh;
    const key = keyOf(run.runId);
    // One receipt per run: -1 failed/abandoned, 1..7 cleared chapters,
    // 8 victory, 8+n highest credited floor. Never reset these on a period change.
    const previous = s.runs[key] || 0;
    if (!previous && started(key) && started(key) <= s.retiredUntil) return fresh;
    if (previous < 0 || (type !== 'floor' && (run.endless || previous >= 8))) return fresh;
    if (type === 'loss' || type === 'abandon') {
      s.runs[key] = -1;
      if (!previous) compact(s,key);
      s.streak = 0;
      return true;
    }
    const chapter = run.chaptersCleared;
    if (type === 'boss') {
      if (!valid(chapter) || chapter > 7 || chapter <= previous) return fresh;
    } else if (type === 'win') {
      if (chapter !== 8) return fresh;
    } else if (type === 'floor') {
      if (!valid(floor) || !Number.isSafeInteger(8 + floor) || previous >= 8 + floor) return fresh;
    } else return fresh;

    const {week, month} = periods(now);
    if (s.month.id == null || s.month.id < month) s.month = {id: month, wins: 0, boss: 0, floors: 0};
    if (type === 'floor') {
      if (s.week.id == null || s.week.id < week) s.week = {id: week, endless: 0};
      s.runs[key] = 8 + floor;
      rememberFloor(s, run.hero?.id, floor);
      // A resumed game credits exactly one newly won floor, even after a reset.
      if (s.month.id === month) s.month.floors++;
      if (s.week.id === week) s.week.endless = Math.max(s.week.endless, floor);
    } else {
      s.runs[key] = chapter;
      if (s.month.id === month) s.month.boss++;
      if (type === 'win') {
        s.wins++;
        if (s.month.id === month) s.month.wins++;
        s.bestStreak = Math.max(s.bestStreak, ++s.streak);
        if (!run.clockPartial && valid(timeMs) && (!s.speed || timeMs < s.speed)) s.speed = timeMs;
      }
    }
    if (!previous) compact(s,key);
    return true;
  }

  function snapshot(data, now = Date.now()) {
    const s = readable(data.honorRecords) ? data.honorRecords : inherit(data);
    const {week, month} = periods(now);
    const monthly = s.month.id === month ? s.month : {};
    const out = {
      'endless.week': s.week.id === week ? s.week.endless : 0, 'endless.all': s.endless,
      'speed.all': s.speed, 'streak.all': s.bestStreak, 'wins.all': s.wins,
      'wins.month': monthly.wins || 0, 'boss.month': monthly.boss || 0,
      'floors.month': monthly.floors || 0
    };
    for (const id of heroKeys) out[id + '.all'] = s.heroes[id] || 0;
    return out;
  }
  // Build an upload-only view of a single verified save. Never merge branches,
  // migrate in place, or put undated personal records in a weekly/monthly board.
  function backfill(data, now = Date.now()) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
    const s = data.honorRecords;
    if (s != null && !readable(s)) return {};
    const out = snapshot(data, now);
    if (s == null) return out;

    const legacy = inherit(data);
    // Both sets of receipts can describe the same run. Old receipts may also
    // have been compacted into wins, so take a lower bound, never add totals.
    const wins = new Set();
    for (const runs of [s.runs, legacy.runs]) {
      for (const [key, receipt] of Object.entries(runs)) {
        if (receipt < 8 || keyOf(key.slice(1)) !== key || !key) continue;
        wins.add(key);
        out['endless.all'] = Math.max(out['endless.all'], receipt - 8);
      }
    }
    out['wins.all'] = Math.max(s.wins, legacy.wins, wins.size);
    for (const id of heroKeys) {
      const key = id + '.all';
      out[key] = Math.max(out[key], legacy.heroes[id] || 0);
      out['endless.all'] = Math.max(out['endless.all'], out[key]);
    }
    return out;
  }
  MT.HonorRecords = {update, snapshot, backfill, period, readable, canRestore};
})();
