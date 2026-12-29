// Decode a single run by ordering parts 1..part_total, parsing each build_data
// and concatenating its u and r arrays separately. Missing arrays are empty.
// u: [templateId, effectiveTheme, baseLv, weaponRune, soulSeal]
// r: [relicId, level, count]. Null or omitted trailing values mean unspecified.
// Each row is one instance. Keep duplicate rows. Tier and state counters aren't levels.
(() => {
  'use strict';
  const MT = window.MT = window.MT || {};
  const list = value => Array.isArray(value) ? value : [];
  const instances = value => list(value).filter(x => x && typeof x === 'object' && !Array.isArray(x));
  // Limit malformed save values. Current game identifiers are ASCII and <= 19 chars.
  const id = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,48}$/.test(value) ? value : null;
  const number = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
  function snapshot(run, clear) {
    const data = MT.V14_DATA || {};
    const themes = Object.keys(data.THEMES || {
      core: 1, discard: 1, poison: 1, frost: 1, hand: 1, summon: 1, blood: 1, dice: 1
    });
    const counts = Object.fromEntries(themes.map(t => [t, 0]));
    const roster = instances(run?.roster);
    const relics = instances(run?.relics);
    const chunks = [];
    // Keep the same five values queryable through the registered build_data
    // column while new run_end properties await registration in TapDB.
    let chunk = clear ? { clear: [
      number(clear.squad_hp), number(clear.squad_max_hp), number(clear.squad_start_hp),
      number(clear.revive_count), number(clear.round)
    ] } : {};
    function add(group, row) {
      while (row.length > 1 && row[row.length - 1] === null) row.pop();
      const next = { ...chunk, [group]: [...(chunk[group] || []), row] };
      if (JSON.stringify(next).length <= 240) chunk = next;
      else {
        chunks.push(JSON.stringify(chunk));
        chunk = { [group]: [row] };
      }
    }
    for (const unit of roster) {
      const template = id(unit.tplId) || id(unit.id);
      const theme = id(unit.customTheme) || id(unit.theme) || id(data.ALL_HERO_MAP?.[template]?.theme);
      const key = themes.includes(theme) ? theme : 'unknown';
      counts[key] = (counts[key] || 0) + 1;
      // Match normalizeHeroInscriptions for saves predating the two explicit sockets.
      const weapon = unit.weaponRune === undefined
        ? (unit.glassBlade ? 'w_glass' : unit.ironPlated ? 'w_iron' : null) : id(unit.weaponRune);
      const soul = unit.soulSeal === undefined
        ? (unit.redSeal ? 's_double' : unit.greedBadge ? 's_bounty' : null) : id(unit.soulSeal);
      add('u', [template, theme, number(unit.baseLv ?? unit.level ?? unit.lv), weapon, soul]);
    }
    for (const relic of relics) {
      add('r', [id(relic.id), number(relic.level ?? relic.lv), number(relic.count)]);
    }
    // Retain the choice history in the registered build_data field for completed
    // and abandoned runs. Each row is [chapter, choice, HP before, max, actual heal].
    const ledger = MT.Expedition?.recovery?.(run);
    if (ledger) {
      for (let chapter = 2; chapter <= 8; chapter++) {
        const entry = ledger[chapter];
        if (!entry || !['heal','skip','full','elite'].includes(entry.choice)) continue;
        add('routes', [chapter, entry.choice, number(entry.before), number(entry.max), number(entry.gained)]);
      }
    }
    if (roster.length || relics.length || chunk.routes) chunks.push(JSON.stringify(chunk));
    const ranked = themes.filter(t => t !== 'core' && counts[t] > 0);
    const max = Math.max(0, ...ranked.map(t => counts[t]));
    const leaders = ranked.filter(t => counts[t] === max);
    return {
      summary: {
        ...clear,
        main_theme: leaders.length > 1 ? 'mixed' : leaders[0] || 'neutral',
        theme_counts: JSON.stringify(counts),
        active_themes: list(run?.activeThemes).filter(t => themes.includes(t)).join(','),
        roster_count: roster.length,
        relic_count: relics.length
      },
      parts: chunks.map((build_data, i) => ({ part_index: i + 1, part_total: chunks.length, build_data }))
    };
  }
  MT.RunBuild = { snapshot };
})();
