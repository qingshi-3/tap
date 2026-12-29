import { mkdir, writeFile } from 'node:fs/promises';

const OUT = 'dist/assets/ui/pixel-cards';
await mkdir(OUT, { recursive: true });

// Rich, distinct, illuminated fantasy pixel-art palettes per faction (0=Neutral, 1..6=Factions)
const FACTIONS = {
  0: { // Neutral: Warm Pewter & Aged Parchment Stone
    outerHi: '#c4baa8', outerMid: '#8a8072', outerLo: '#4a443c',
    trimHi: '#ede3d0', trimMid: '#b5a790', trimLo: '#595044',
    stageTop: '#4c5261', stageMid: '#373c4a', stageBot: '#242733', stageGlow: '#d9ceb8',
    ribbonHi: '#5e5850', ribbonMid: '#3b3632', ribbonLo: '#211e1c',
    tabletBg: '#332d28', tabletRim: '#a89b84',
    gem: '#d9ceb8', gemHi: '#fff9ed',
  },
  1: { // Lyonar (F1): Sun-Forged Gold & Royal Ivory
    outerHi: '#ffe9a6', outerMid: '#d9a43b', outerLo: '#7a4f12',
    trimHi: '#fff5cf', trimMid: '#f2c152', trimLo: '#8c5a14',
    stageTop: '#4b5a7a', stageMid: '#36415c', stageBot: '#21273b', stageGlow: '#ffe08a',
    ribbonHi: '#785a26', ribbonMid: '#473314', ribbonLo: '#291c09',
    tabletBg: '#362d22', tabletRim: '#e6b84c',
    gem: '#66d9ff', gemHi: '#e0faff',
  },
  2: { // Songhai (F2): Vermilion Lacquer & Burnished Brass
    outerHi: '#ff9c8a', outerMid: '#c9433c', outerLo: '#6b191c',
    trimHi: '#ffe399', trimMid: '#d99838', trimLo: '#754410',
    stageTop: '#633742', stageMid: '#472531', stageBot: '#2b151e', stageGlow: '#ffad7a',
    ribbonHi: '#7a2c2b', ribbonMid: '#4d191b', ribbonLo: '#2b0c0e',
    tabletBg: '#332224', tabletRim: '#e07b5c',
    gem: '#ffcf5c', gemHi: '#fff5cc',
  },
  3: { // Vetruvian (F3): Sunlit Sandstone Amber & Turquoise Lapis
    outerHi: '#ffdb8a', outerMid: '#cf8b2e', outerLo: '#6e4010',
    trimHi: '#9cf5ff', trimMid: '#38b5c9', trimLo: '#165a6e',
    stageTop: '#5e4b36', stageMid: '#453524', stageBot: '#291e14', stageGlow: '#ffd885',
    ribbonHi: '#755329', ribbonMid: '#473016', ribbonLo: '#291a0a',
    tabletBg: '#362a1d', tabletRim: '#5cd6e6',
    gem: '#5ce6f2', gemHi: '#e0fcff',
  },
  4: { // Abyssian (F4): Eldritch Amethyst & Velvet Obsidian
    outerHi: '#e2b5ff', outerMid: '#924ed1', outerLo: '#471b75',
    trimHi: '#f5ccff', trimMid: '#b66ef0', trimLo: '#57248a',
    stageTop: '#4e3569', stageMid: '#36224d', stageBot: '#1f1230', stageGlow: '#d99cff',
    ribbonHi: '#5a3278', ribbonMid: '#371d4d', ribbonLo: '#1f0e2e',
    tabletBg: '#2b1f38', tabletRim: '#b87cf0',
    gem: '#ff6ec7', gemHi: '#ffd6f0',
  },
  5: { // Magmar (F5): Primal Emerald Jade & Volcanic Bronze
    outerHi: '#a3f2c4', outerMid: '#3ba66c', outerLo: '#185437',
    trimHi: '#ffd58a', trimMid: '#c48335', trimLo: '#663c12',
    stageTop: '#33594a', stageMid: '#234036', stageBot: '#142621', stageGlow: '#8cf2b8',
    ribbonHi: '#2c5e46', ribbonMid: '#1a3b2c', ribbonLo: '#0e241b',
    tabletBg: '#223029', tabletRim: '#5cd492',
    gem: '#ff9a42', gemHi: '#ffe0b3',
  },
  6: { // Vanar (F6): Glacial Frost-Silver & Borealis Azure
    outerHi: '#d4f3ff', outerMid: '#63b8e6', outerLo: '#225982',
    trimHi: '#f0fbff', trimMid: '#8cd6ff', trimLo: '#2c6c99',
    stageTop: '#385875', stageMid: '#264059', stageBot: '#16273b', stageGlow: '#a8ebff',
    ribbonHi: '#2f5678', ribbonMid: '#1d3852', ribbonLo: '#102133',
    tabletBg: '#1e2c3b', tabletRim: '#7ed4ff',
    gem: '#94f2ff', gemHi: '#ffffff',
  },
};

function rect(x, y, w, h, fill, op = 1) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${op < 1 ? ` opacity="${op}"` : ''}/>`;
}

function buildCardSvg(factionId, kind) {
  const p = FACTIONS[factionId];
  const isSpell = kind === 'spell';
  const isGeneral = kind === 'general';
  const out = [];

  // 1. Crisp chamfered 112x148 silhouette (outer 2px ink outline)
  out.push(
    rect(4, 0, 104, 148, '#090b10'),
    rect(2, 1, 108, 146, '#090b10'),
    rect(1, 2, 110, 144, '#090b10'),
    rect(0, 4, 112, 140, '#090b10'),
  );

  // 2. Sculpted Faction Metallic Bevel Body (bright readable outer border, no gloomy charcoal slab!)
  out.push(
    rect(4, 2, 104, 144, p.outerMid),
    rect(2, 4, 108, 140, p.outerMid),
    // Top & left bright metallic highlight
    rect(5, 2, 102, 2, p.outerHi),
    rect(2, 5, 2, 138, p.outerHi),
    rect(4, 3, 2, 2, p.outerHi),
    // Bottom & right forged shadow bevel
    rect(5, 144, 102, 2, p.outerLo),
    rect(108, 5, 2, 138, p.outerLo),
    rect(106, 143, 2, 2, p.outerLo),
    // Inner dark recessed hairline separating border from inner plate
    rect(6, 5, 100, 138, '#090b10'),
    rect(7, 6, 98, 136, p.tabletBg),
  );

  // 3. Subtle top crown/gem filigree (cleanly centered away from Mana/Range notches!)
  if (isGeneral) {
    // Royal crown pediment at top center
    out.push(
      rect(34, 0, 44, 9, '#090b10'),
      rect(36, 1, 40, 7, p.trimMid),
      rect(37, 1, 38, 2, p.trimHi),
      rect(48, 0, 16, 10, '#090b10'),
      rect(50, 1, 12, 8, p.trimHi),
      rect(53, 3, 6, 4, p.gem),
      rect(54, 3, 2, 2, p.gemHi),
    );
  } else {
    // Clean sculpted top clasp medallion
    out.push(
      rect(42, 1, 28, 7, '#090b10'),
      rect(44, 2, 24, 5, p.trimMid),
      rect(45, 2, 22, 2, p.trimHi),
      rect(53, 3, 6, 3, p.gem),
      rect(54, 3, 2, 1, p.gemHi),
    );
  }

  // 4. Illuminated Art Stage Window (bright atmospheric gradient + pixel-art dithered halo so dark units POP!)
  const stageTop = isSpell ? 9 : 8;
  const stageH = isSpell ? 66 : 62;
  out.push(
    rect(9, stageTop, 94, stageH, '#090b10'),
    rect(10, stageTop + 1, 92, stageH - 2, p.stageBot),
    rect(10, stageTop + 1, 92, Math.round(stageH * 0.45), p.stageTop),
    rect(10, stageTop + 1 + Math.round(stageH * 0.34), 92, Math.round(stageH * 0.38), p.stageMid),
  );
  // Subtle pixel-art dither band between stageTop -> stageMid -> stageBot
  for (let x = 12; x < 100; x += 4) {
    out.push(
      rect(x, stageTop + Math.round(stageH * 0.34), 2, 1, p.stageTop),
      rect(x + 2, stageTop + Math.round(stageH * 0.68), 2, 1, p.stageBot),
    );
  }
  // Luminous soft pixel halo behind the unit/spell sprite center (crucial for dark sprites!)
  const cx = 56, cy = stageTop + Math.round(stageH * 0.48);
  out.push(
    rect(cx - 32, cy - 18, 64, 36, p.stageGlow, 0.14),
    rect(cx - 24, cy - 14, 48, 28, p.stageGlow, 0.16),
    rect(cx - 16, cy - 10, 32, 20, '#ffffff', 0.10),
  );
  // Arched bevel corners on the stage window
  out.push(
    rect(10, stageTop + 1, 6, 2, p.outerLo),
    rect(10, stageTop + 3, 3, 2, p.outerLo),
    rect(96, stageTop + 1, 6, 2, p.outerLo),
    rect(99, stageTop + 3, 3, 2, p.outerLo),
    // Grounded golden/stone stage floor lip
    rect(10, stageTop + stageH - 4, 92, 3, p.trimMid, 0.42),
    rect(14, stageTop + stageH - 2, 84, 1, p.trimHi, 0.55),
  );

  // Extra ornate arcane corner runes for Spell cards!
  if (isSpell) {
    out.push(
      rect(13, stageTop + 4, 5, 1, p.trimHi, 0.8),
      rect(13, stageTop + 4, 1, 5, p.trimHi, 0.8),
      rect(94, stageTop + 4, 5, 1, p.trimHi, 0.8),
      rect(98, stageTop + 4, 1, 5, p.trimHi, 0.8),
      rect(13, stageTop + stageH - 6, 5, 1, p.trimHi, 0.8),
      rect(13, stageTop + stageH - 10, 1, 5, p.trimHi, 0.8),
      rect(94, stageTop + stageH - 6, 5, 1, p.trimHi, 0.8),
      rect(98, stageTop + stageH - 10, 1, 5, p.trimHi, 0.8),
    );
  }

  // 5. Sculpted Faction Ribbon Nameplate (y = 70..87 for units, y = 75..92 for spells)
  const ribY = isSpell ? 75 : 70;
  out.push(
    rect(4, ribY, 104, 17, '#090b10'),
    rect(6, ribY + 1, 100, 15, p.ribbonMid),
    rect(6, ribY + 1, 100, 2, p.ribbonHi),
    rect(6, ribY + 14, 100, 2, p.ribbonLo),
    // Left & right bright trim studs
    rect(6, ribY + 2, 4, 12, p.trimMid),
    rect(6, ribY + 2, 2, 12, p.trimHi),
    rect(102, ribY + 2, 4, 12, p.trimMid),
    rect(104, ribY + 2, 2, 12, p.trimHi),
  );

  // 6. Lower Parchment / Scroll Tablet
  const tabY = ribY + 18;
  const tabH = 141 - tabY;
  out.push(
    rect(9, tabY, 94, tabH, '#090b10'),
    rect(10, tabY + 1, 92, tabH - 2, p.tabletBg),
    // Subtle engraved inner parchment frame
    rect(12, tabY + 3, 88, 1, p.tabletRim, 0.45),
    rect(12, tabY + tabH - 4, 88, 1, p.tabletRim, 0.45),
    rect(12, tabY + 3, 1, tabH - 6, p.tabletRim, 0.35),
    rect(99, tabY + 3, 1, tabH - 6, p.tabletRim, 0.35),
  );

  // Decorative arcane diamond seal in the lower tablet for Spell cards (eliminates empty black void in hand!)
  if (isSpell) {
    const sy = tabY + Math.round(tabH / 2);
    out.push(
      rect(24, sy, 22, 1, p.trimMid, 0.45),
      rect(66, sy, 22, 1, p.trimMid, 0.45),
      rect(52, sy - 6, 8, 12, p.trimLo, 0.55),
      rect(49, sy - 3, 14, 6, p.trimLo, 0.55),
      rect(53, sy - 4, 6, 8, p.trimMid, 0.65),
      rect(51, sy - 2, 10, 4, p.trimMid, 0.65),
      rect(54, sy - 2, 4, 4, p.gem, 0.78),
      rect(55, sy - 1, 2, 2, p.gemHi, 0.85),
    );
  } else {
    // Subtle decorative central divider diamond for Unit/General lower tablet
    const sy = tabY + Math.round(tabH * 0.58);
    out.push(
      rect(54, sy - 4, 4, 8, p.tabletRim, 0.16),
      rect(52, sy - 2, 8, 4, p.tabletRim, 0.16),
    );
  }

  // 7. Bottom center sculpted clasp
  out.push(
    rect(34, 140, 44, 6, '#090b10'),
    rect(36, 141, 40, 4, p.trimMid),
    rect(38, 141, 36, 1, p.trimHi),
    rect(53, 141, 6, 4, p.gem),
    rect(54, 142, 4, 2, p.gemHi),
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 148" shape-rendering="crispEdges">${out.join('')}</svg>`;
}

// Upgraded, bold, crystal-clear pixel plaques for Attack & Health
const PLAQUE_ATTACK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 42 20" shape-rendering="crispEdges">
  <rect x="2" y="0" width="38" height="20" fill="#090b10"/>
  <rect x="0" y="2" width="42" height="16" fill="#090b10"/>
  <rect x="2" y="2" width="38" height="16" fill="#c98622"/>
  <rect x="3" y="2" width="36" height="2" fill="#ffe699"/>
  <rect x="3" y="16" width="36" height="2" fill="#703d0c"/>
  <rect x="4" y="4" width="34" height="12" fill="#3a210c"/>
  <rect x="4" y="4" width="34" height="2" fill="#593514"/>
  <!-- Crisp pixel sword emblem left -->
  <rect x="6" y="12" width="3" height="2" fill="#d99a36"/>
  <rect x="8" y="10" width="2" height="2" fill="#ffe699"/>
  <rect x="9" y="8" width="2" height="2" fill="#fff7d6"/>
  <rect x="11" y="6" width="3" height="3" fill="#ffffff"/>
  <rect x="7" y="9" width="2" height="2" fill="#ffe699"/>
  <rect x="9" y="11" width="2" height="2" fill="#d99a36"/>
</svg>`;

const PLAQUE_HEALTH = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 42 20" shape-rendering="crispEdges">
  <rect x="2" y="0" width="38" height="20" fill="#090b10"/>
  <rect x="0" y="2" width="42" height="16" fill="#090b10"/>
  <rect x="2" y="2" width="38" height="16" fill="#c93844"/>
  <rect x="3" y="2" width="36" height="2" fill="#ff9e96"/>
  <rect x="3" y="16" width="36" height="2" fill="#6e1620"/>
  <rect x="4" y="4" width="34" height="12" fill="#421018"/>
  <rect x="4" y="4" width="34" height="2" fill="#631b26"/>
  <!-- Crisp pixel ruby heart left -->
  <rect x="6" y="6" width="3" height="2" fill="#ff9494"/>
  <rect x="11" y="6" width="3" height="2" fill="#ff9494"/>
  <rect x="5" y="7" width="10" height="4" fill="#f04652"/>
  <rect x="6" y="7" width="2" height="2" fill="#ffd9d6"/>
  <rect x="7" y="11" width="6" height="2" fill="#c42736"/>
  <rect x="9" y="13" width="2" height="2" fill="#991a28"/>
</svg>`;

let count = 0;
for (const fid of Object.keys(FACTIONS)) {
  for (const kind of ['unit', 'spell', ...(fid === '0' ? [] : ['general'])]) {
    await writeFile(`${OUT}/card-f${fid}-${kind}.svg`, buildCardSvg(Number(fid), kind));
    count++;
  }
}
await writeFile(`${OUT}/plaque-attack.svg`, PLAQUE_ATTACK);
await writeFile(`${OUT}/plaque-health.svg`, PLAQUE_HEALTH);
console.log(`Generated ${count} illuminated pixel card frames + 2 sculpted stat plaques.`);
