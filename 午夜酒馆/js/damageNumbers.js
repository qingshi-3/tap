// Presentation only. Values passed here are the resolved, unrounded hit amounts.
// Organic overlapping arcade burst candidate v2: bold 41px impact digits with irregular non-alternating
// horizontal scatter, 24-29px soft local center spacing for the newest 3-4 hits (~25-35% juicy overlap
// without eating digits), no-overtaking first-hit flow, and crowding-aware accelerated fade for older hits.
(() => {
  const MT = window.MT = window.MT || {};
  const rank = n => n >= 1e12 ? 5 : n >= 1e8 ? 4 : n >= 1e6 ? 3 : n >= 1e4 ? 2 : n >= 1e3 ? 1 : 0;

  // Discard excess digits, never round a hit up to the next order of magnitude.
  function compact(n, digits = 4) {
    if (!Number.isFinite(n) || n < 10000) return String(n);
    if (n >= 1e16) return n.toExponential(2);
    const unit = n >= 1e12 ? 12 : n >= 1e8 ? 8 : 4;
    const raw = String(Math.floor(n));
    const whole = raw.slice(0, -unit);
    const tail = raw.slice(-unit).slice(0, Math.max(0, Math.min(2, digits - whole.length))).replace(/0+$/, '');
    return whole + (tail ? '.' + tail : '') + (unit === 12 ? '万亿' : unit === 8 ? '亿' : '万');
  }

  // Palette per tier: [highlight, upperFace, midFace, deepExtrude, accent]
  const PALETTES = [
    ['#fffbe8', '#ffeeb8', '#e5b366', '#5e3222', '#fff7dc'], // T0 普通: parchment ivory
    ['#fffef0', '#ffe658', '#f58b16', '#7d2814', '#fff29c'], // T1 千: bright steel gold
    ['#fff9d6', '#ffb82e', '#ff4726', '#850e2c', '#ffdd70'], // T2 万: blazing ember
    ['#ffffff', '#ffe082', '#ff2d6f', '#6b083b', '#ff8c38'], // T3 百万: crimson nova
    ['#ffffff', '#b8ffff', '#24c8ff', '#2b1e96', '#8a68ff'], // T4 亿: astral lightning rift
    ['#ffffff', '#fff085', '#ff6ed6', '#4a1688', '#5cf2ff']  // T5 万亿: sovereign prism crown
  ];

  // Standalone solo sizes vs punchy bold rapid-flurry sizes (41px T3 lets 25-35% overlap look meaty & readable!).
  const SOLO_SIZES  = [26, 34, 45, 58, 72, 86];
  const CHAIN_SIZES = [25, 30, 35, 41, 49, 57];
  const SOLO_LIVES  = [0.70, 0.78, 0.86, 1.00, 1.14, 1.28];
  const CHAIN_LIVES = [0.60, 0.64, 0.68, 0.72, 0.78, 0.86];
  const MAX_WIDTHS  = [224, 236, 254, 272, 286, 286];
  const SOLO_RISES  = [82, 90, 98, 106, 114, 120];
  const CHAIN_RISES = [142, 148, 156, 164, 172, 180];
  const LAUNCH_YS   = [358, 364, 370, 376, 380, 386];

  // Canvas layout landmarks (1280x720, Boss x955, bridge y416, 2x button x>=1144, hand cards y>=460).
  const BRIDGE_Y = 416;
  const RIGHT_SAFE = 1134;
  const LEFT_SAFE = 620;
  const HAND_SAFE_Y = 452;

  // Lazy-loaded pixel-art crests for T3 (百万), T4 (亿), T5 (万亿) with crisp procedural fallback.
  const CREST_FILES = {
    3: 'crest-t3-nova.png',
    4: 'crest-t4-rift.png',
    5: 'crest-t5-crown.png'
  };
  const crestCache = Object.create(null);
  let loadedBase = null;

  function getCrestImage(tier) {
    const file = CREST_FILES[tier];
    if (!file || typeof Image === 'undefined') return null;
    const base = (MT.DamageNumbers && MT.DamageNumbers.assetBase) || './assets/impact/';
    if (loadedBase !== base) {
      loadedBase = base;
      for (const k in crestCache) delete crestCache[k];
    }
    let img = crestCache[tier];
    if (!img) {
      img = new Image();
      img._failed = false;
      img.onerror = () => { img._failed = true; };
      img.src = base + file;
      crestCache[tier] = img;
    }
    return (!img._failed && img.complete && img.naturalWidth > 0) ? img : null;
  }

  if (typeof window !== 'undefined' && typeof Image !== 'undefined') {
    window.setTimeout(() => { getCrestImage(3); getCrestImage(4); getCrestImage(5); }, 80);
  }

  function pixelStar(c, x, y, r, coreCol, armCol) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const ir = Math.max(2, Math.round(r));
    const core = Math.max(2, Math.round(ir * 0.34));
    c.fillStyle = armCol || '#ffffff';
    c.fillRect(ix - 1, iy - ir, 3, ir * 2 + 1);
    c.fillRect(ix - ir, iy - 1, ir * 2 + 1, 3);
    c.fillStyle = coreCol || '#ffffff';
    c.fillRect(ix - core, iy - core, core * 2 + 1, core * 2 + 1);
  }

  // Pure deterministic hash (zero Math.random calls — battle RNG untouched!).
  function hash01(seed) {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  // Golden-ratio quasi-random scatter in [-1, 1] for irregular, non-alternating horizontal variety.
  function goldenSigned(seq, phase = 0) {
    const f = ((seq * 0.61803398875 + phase) % 1 + 1) % 1;
    return f * 2 - 1;
  }

  // Independent ballistic-to-buoyant vertical rise curve with per-hit impulse exponent.
  function evalLift(p, visT) {
    const visLife = Math.max(0.05, p.visLife || p.maxLife || 0.7);
    const u = Math.min(1, Math.max(0, visT / visLife));
    const exp = p.kickExp || 2.30;
    const kickWeight = p.kickWeight || 0.42;
    const floatP = kickWeight * (1 - Math.pow(1 - u, exp)) + (1 - kickWeight) * u;
    return (p.riseDist || 140) * floatP;
  }

  // Smooth, local soft-buoyancy offset (immediate 52% kick + 55ms glide so frame-0 gap stays >=22px!).
  function currentSoftLift(p, atAge) {
    if (!p.softTarget) return 0;
    const age = atAge !== undefined ? atAge : (p.age || 0);
    const dt = Math.max(0, age - (p.softStartAge || 0));
    const k = Math.min(1, 0.52 + (dt / 0.055) * 0.48);
    const ease = 1 - Math.pow(1 - k, 2.4);
    return (p.softFrom || 0) + (p.softTarget - (p.softFrom || 0)) * ease;
  }

  function projectedY(p, deltaSec = 0) {
    const futureAge = (p.age || 0) + deltaSec;
    const visT = Math.max(0, futureAge - (p.delay || 0));
    return p.y - evalLift(p, visT) - (p.softTarget || 0);
  }

  function spawn(stage, amount, strength, source = '', tint, opts) {
    if (!(amount > 0) || !Number.isFinite(amount)) return;
    const tier = rank(amount);
    const str = Number.isFinite(strength) ? Math.max(0, strength) : 0;
    const list = stage.popups;
    const fast = stage.speed >= 2;
    const lite = stage.renderScale < 1;

    // Inspect active damage popups (oldest -> newest).
    let rapidCount = 0, tailSlot = null;
    let recentCount = 0;
    let sameFrameCount = 0;
    let maxRecentTier = -1;
    let recentCrestCount = 0;
    let prevDmg = null;
    for (let i = 0; i < list.length; i++) {
      const old = list[i];
      if (!old.damage || old._vanished) continue;
      prevDmg = old;
      const effAge = (old.age || 0) - (old.delay || 0);
      if (effAge < 0.34) {
        recentCount++;
        if (old.tier > maxRecentTier) maxRecentTier = old.tier;
        if (old.showCrest && effAge < 0.28) recentCrestCount++;
      }
      if ((old.age || 0) <= 0.002) {
        sameFrameCount++;
        if (old.isRapid) { rapidCount++; tailSlot = old; }
      }
    }

    const isKnife = !!(opts && opts.knife);
    const isRapid = !!(opts && opts.rapid) || recentCount >= 1;
    // Standalone hits, non-knife tier jumps inside a combo, or grand knife finales keep signature crests.
    // Knife #1 stays in the cohesive rapid flow so it moves UP with the pack instead of getting overtaken!
    const isTierJump = !isKnife && isRapid && tier >= 3 && tier > maxRecentTier && recentCrestCount === 0;
    const isKnifeFinale = isKnife && !!(opts && opts.knifeFinal) && recentCrestCount === 0;
    const showCrest = tier >= 3 && (!isRapid || isTierJump || isKnifeFinale);
    const useCompactStyle = isRapid && !showCrest;

    // Extreme single-frame mega-batch protection (e.g. 1364-knife volley):
    // Stage at most 4 staggered rapid popups per synchronous frame (3 in lite), keeping the largest hit on overflow.
    const maxPerFrame = lite ? 3 : 4;
    if (useCompactStyle && rapidCount >= maxPerFrame) {
      if (amount > tailSlot.amount) {
        const tText = compact(amount);
        const tSplit = tText.search(/[万亿]/);
        tailSlot.amount = amount;
        tailSlot.tier = tier;
        tailSlot.digits = tSplit < 0 ? tText : tText.slice(0, tSplit);
        tailSlot.unit = tSplit < 0 ? '' : tText.slice(tSplit);
        tailSlot.width = null;
      }
      return;
    }

    const seq = (stage._dmgSeq = ((stage._dmgSeq || 0) + 1));
    const seed = ((amount % 997) + 17) * 0.23 + seq * 1.618;

    // Same-frame micro-stagger so simultaneous hits (e.g. knife #6 & #7) read as a crisp double-burst!
    const slotInFrame = useCompactStyle ? rapidCount : sameFrameCount;
    const delay = slotInFrame > 0 ? slotInFrame * (fast ? 0.034 : 0.030) : 0;

    // Active rapid pool cap (9 normal / 6 lite) + crowding-aware accelerated fade for older background rows
    // so the newest 3-4 numbers always have a clean, uncluttered showcase window!
    const maxRapidCap = lite ? 6 : 9;
    if (useCompactStyle) {
      const rapidList = [];
      for (let i = 0; i < list.length; i++) {
        if (list[i].damage && list[i].isRapid && !list[i]._vanished) rapidList.push(list[i]);
      }
      // Older rows beyond the newest 3 fade faster when crowded so stale background digits don't muddy fresh strikes!
      if (rapidList.length >= 4) {
        const keepFresh = lite ? 2 : 3;
        for (let r = 0; r < rapidList.length - keepFresh; r++) {
          const aged = rapidList[r];
          const depthFromFresh = rapidList.length - keepFresh - r;
          aged.crowdFade = Math.min(1, (aged.crowdFade || 0) + 0.28 * depthFromFresh);
          aged.life = Math.min(aged.life, Math.max(0.14, 0.30 - depthFromFresh * 0.05));
        }
      }
      if (rapidList.length >= maxRapidCap) {
        let excess = rapidList.length - maxRapidCap + 1;
        for (let i = 0; i < list.length && excess > 0; i++) {
          const old = list[i];
          if (!old.damage || !old.isRapid) continue;
          list.splice(i, 1);
          i--;
          excess--;
        }
      }
    }

    const baseSize = useCompactStyle ? CHAIN_SIZES[tier] : SOLO_SIZES[tier];
    // Organic micro-punch size jitter (+/- 4%) during rapid flurries so equal-value hits feel alive.
    const burstSizeJitter = useCompactStyle ? Math.round((hash01(seed + 19) - 0.45) * 4) : 0;
    const size = Math.max(20, baseSize + burstSizeJitter + Math.round(str * (useCompactStyle ? 2.5 : (tier >= 4 ? 3.5 : 3))));

    // Organic per-hit rise speed & impulse (within a cohesive velocity band so newer hits NEVER overtake older hits!).
    const speedMul = useCompactStyle ? (0.95 + hash01(seed + 7) * 0.12) : 1;
    const kickExp = useCompactStyle ? (2.10 + hash01(seed + 13) * 0.55) : 2.35;
    const kickWeight = useCompactStyle ? (0.38 + hash01(seed + 29) * 0.14) : 0.44;
    const visLife = (useCompactStyle ? CHAIN_LIVES[tier] * (0.96 + hash01(seed + 5) * 0.09) : (SOLO_LIVES[tier] + str * 0.04)) * (fast ? 1.24 : 1);
    const totalLife = visLife + delay;

    const text = compact(amount);
    const split = text.search(/[万亿]/);
    const digits = split < 0 ? text : text.slice(0, split);
    const unit = split < 0 ? '' : text.slice(split);

    const bossX = stage.boss?.homeX || 955;
    const hudOffset = Math.max(0, stage.bossHudOffset || 0);
    const hpBarBottom = 136 + hudOffset;
    const statusBottom = Math.max(stage.bossStatusBottom || 0, 176 + hudOffset);

    // --- Irregular Organic Wound Scatter (Bold, varied, non-alternating!) ---
    let ox = 0;
    let oy = 0;
    let driftX = 0;
    let tiltBase = tier === 5 ? -0.045 : tier === 4 ? -0.072 : tier === 3 ? -0.090 : tier === 2 ? -0.095 : tier === 1 ? -0.075 : -0.035;
    let popPeak = 1.28;

    if (useCompactStyle) {
      // Irregular golden-ratio scatter inside cohesive Boss strike cluster (ox in [-36, +26], tiny oy in [-4, +5]).
      ox = Math.round(goldenSigned(seq, 0.13) * 30 - 4 + (hash01(seed + 3) - 0.5) * 14);
      oy = Math.round(goldenSigned(seq, 0.61) * 4);

      if (prevDmg) {
        const prevOx = (prevDmg.baseX ?? prevDmg.x) - bossX;
        const sameFrame = slotInFrame > 0 || (prevDmg.age || 0) < 0.032;
        if (sameFrame) {
          // Same-frame twins (#6 & #7): offset cleanly to opposite side so both pop distinctly!
          const side = prevOx >= 0 ? -1 : 1;
          ox = Math.round(side * (20 + hash01(seed + 41) * 14));
          oy = 4;
        } else if (Math.abs(ox - prevOx) < 16) {
          // Avoid dead-vertical alignment with the immediately preceding hit (keeps irregular hand-struck feel).
          const dir = prevOx > 4 ? -1 : (prevOx < -10 ? 1 : (hash01(seed + 47) > 0.5 ? 1 : -1));
          ox = Math.max(-38, Math.min(26, prevOx + dir * (18 + Math.round(hash01(seed + 53) * 14))));
        }
      }

      driftX = Math.round(ox * 0.24 + (hash01(seed + 23) - 0.5) * 16);
      tiltBase = -0.055 + (hash01(seed + 31) - 0.5) * 0.11;
      popPeak = 1.24 + hash01(seed + 37) * 0.16;
    } else {
      ox = tier >= 4 ? -6 : (recentCount > 0 ? Math.round(goldenSigned(seq, 0.27) * 14) : 0);
      driftX = tier >= 4 ? -18 : tier === 3 ? -12 : tier === 2 ? -8 : 8;
    }

    // Launch near Boss wound torso / stone bridge while staying cleanly above hand cards (y=460).
    const slamHalf = size * (showCrest ? 0.64 : 0.60) + 10;
    const bottomReach = Math.max(slamHalf, size * 0.54 + (source && !useCompactStyle ? 22 : 8));
    const maxY = Math.min(392, HAND_SAFE_Y - bottomReach);
    const launchBase = useCompactStyle ? (382 + oy) : (LAUNCH_YS[tier] + Math.min(8, Math.round(hudOffset * 0.08)));
    const y = Math.min(maxY, launchBase);

    // Rise distance & No-Overtaking Speed Coupling:
    // Ensure a newer rapid hit NEVER overtakes an older hit ahead of it, and if a slow solo hit
    // (like Hit #1 before a flurry) is sitting directly above, smoothly bring its rise velocity up to match the pack!
    let riseDist;
    if (useCompactStyle) {
      riseDist = Math.round(CHAIN_RISES[tier] * speedMul);
      if (prevDmg && !prevDmg._vanished) {
        const myVel = riseDist / Math.max(0.1, visLife);
        const prevVel = (prevDmg.riseDist || 120) / Math.max(0.1, prevDmg.visLife || prevDmg.maxLife || 0.7);
        if (!prevDmg.isRapid && prevVel < myVel * 0.92) {
          // Solo hit right ahead of a rapid flurry rides up cleanly with the pack (never gets overtaken!).
          prevDmg.riseDist = Math.round(myVel * 1.02 * (prevDmg.visLife || prevDmg.maxLife || 0.8));
          prevDmg.flowUp = true;
        } else if (myVel > prevVel * 1.03) {
          // Cap slight upward speed excess so consecutive rapid hits stay in crisp chronological bottom-to-top order!
          riseDist = Math.round(prevVel * 1.03 * visLife);
        }
      }
    } else {
      const rawRunway = y - statusBottom;
      const tightHud = Math.max(0, Math.min(1, (150 - rawRunway) / 65));
      const endScale = tier >= 4 ? (0.72 - tightHud * 0.16) : (0.78 - tightHud * 0.10);
      const safeEndY = statusBottom + size * endScale * 0.58 + 14;
      riseDist = Math.max(54, Math.min(SOLO_RISES[tier], Math.max(54, y - safeEndY)));
    }

    // --- Soft Local Clearance Window (25-29px for newest 3 hits -> ~25-35% juicy overlap; decays above so hits never overtake!) ---
    // Breaks rigid equal-distance queuing while guaranteeing #6/#7/#8 always have a clear readable window and
    // no lower hit ever passes through an older hit above it.
    const newX = bossX + ox;
    let floorY = y;
    let prevSz = size;
    let touched = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const old = list[i];
      if (!old.damage || old._vanished || old.life <= 0.06) continue;
      if (Math.abs((old.baseX ?? old.x) - newX) > 170) continue;

      // Predict old hit's Y at the moment this new hit appears (t = delay).
      const oldYAtBirth = projectedY(old, delay);
      // Soft target center gap: 27-30px for newest pair (~26-34% overlap on 41px digits!), tightening naturally on older fading rows!
      const baseRatio = touched === 0 ? 0.74 : touched === 1 ? 0.70 : touched === 2 ? 0.58 : 0.48;
      const organicGap = Math.max(touched === 0 ? 27 : touched === 1 ? 25 : 18, Math.min(31, Math.round(((old.size + prevSz) * 0.5) * baseRatio + (hash01(seed + touched * 11) - 0.5) * 3)));
      if (oldYAtBirth > floorY - organicGap) {
        const need = oldYAtBirth - (floorY - organicGap);
        const curSoft = currentSoftLift(old);
        const prevTarget = old.softTarget || 0;
        old.softFrom = curSoft;
        old.softStartAge = old.age || 0;
        old.softTarget = Math.max(curSoft, prevTarget) + need;
        old.flowUp = true;
        floorY = floorY - organicGap;
      } else {
        // Already clear above — stop cascading so upper hits keep their independent natural motion!
        break;
      }
      prevSz = old.size;
      touched++;
    }

    const showBurst = !isRapid || showCrest || (sameFrameCount === 0 && (seq % 2 === 0));
    if (showCrest) getCrestImage(tier);

    list.push({
      damage: true,
      amount,
      tier,
      strength: str,
      digits,
      unit,
      size,
      source: useCompactStyle ? '' : source,
      tint,
      x: bossX,
      baseX: newX,
      driftX,
      tiltBase,
      popPeak,
      kickExp,
      kickWeight,
      y,
      hpBarBottom,
      statusBottom,
      riseDist,
      isRapid: useCompactStyle,
      isKnife,
      showCrest,
      showBurst,
      delay,
      visLife,
      lane: 0,
      age: 0,
      life: totalLife,
      maxLife: totalLife,
      vy: 0,
      softFrom: 0,
      softTarget: 0,
      softStartAge: 0,
      crowdFade: 0,
      flowUp: false,
      fast,
      lite,
      seed
    });
  }

  // World-space contact FX anchored to Boss torso (x, ~342) and stone bridge (y = 416).
  function drawWorldBurst(c, p, t, pal) {
    if (!p.showBurst) return;
    const tier = p.tier;

    // Crisp kinetic spark flash on rapid hits (positioned right at the hit's own wound offset!).
    if (p.isRapid && !p.showCrest) {
      const dur = 0.15 * (p.fast ? 0.85 : 1);
      const k = t / dur;
      if (k >= 1) return;
      const ox = ((p.baseX ?? p.x) - p.x) * 0.65;
      const bx = Math.round(p.x - 8 + ox);
      const by = Math.round(338 + (hash01(p.seed + 9) - 0.5) * 32);
      c.save();
      c.translate(bx, by);
      c.globalAlpha *= Math.max(0, 1 - k * k);
      const len = (24 + tier * 5.5) * (0.42 + 0.72 * (1 - (1 - k) ** 2));
      c.rotate(-0.55 + (hash01(p.seed + 3) - 0.5) * 1.15);
      c.fillStyle = '#ffffff';
      c.fillRect(-len, -1, len * 2, 3);
      c.fillStyle = pal[1];
      c.fillRect(-len * 0.72, 2, len * 1.44, 2);
      if (k < 0.45) pixelStar(c, 0, 0, 9 * (1 - k / 0.45), '#ffffff', pal[1]);
      c.restore();
      return;
    }

    const dur = (tier === 5 ? 0.44 : tier === 4 ? 0.36 : tier === 3 ? 0.31 : 0.24) * (p.fast ? 0.86 : 1);
    const k = t / dur;
    if (k >= 1) return;

    const easeOut = 1 - Math.pow(1 - k, 3);
    const bx = Math.round(p.x - 10);
    const by = 342;
    const strongLow = tier <= 2 && p.strength >= 2;

    c.save();

    if (tier === 5) {
      const beamFade = Math.max(0, 1 - k * 1.25);
      if (beamFade > 0) {
        const bw = Math.round((72 - 28 * easeOut) * (p.lite ? 0.78 : 1));
        c.save();
        c.globalAlpha *= beamFade * (p.lite ? 0.56 : 0.80);
        if (!p.lite) {
          const mkColGrad = (rgbaTop, rgbaMid, rgbaBot) => {
            const g = c.createLinearGradient(0, 0, 0, BRIDGE_Y);
            g.addColorStop(0.00, 'rgba(0,0,0,0)');
            g.addColorStop(0.24, rgbaTop);
            g.addColorStop(0.56, rgbaMid);
            g.addColorStop(0.92, rgbaBot);
            g.addColorStop(1.00, 'rgba(255,255,255,0)');
            return g;
          };
          c.fillStyle = mkColGrad('rgba(96,28,158,0.16)', 'rgba(130,36,184,0.52)', 'rgba(255,110,214,0.68)');
          c.beginPath();
          c.moveTo(bx - Math.round(bw * 0.58), 0);
          c.lineTo(bx + Math.round(bw * 0.58), 0);
          c.lineTo(bx + bw, BRIDGE_Y - 10);
          c.lineTo(bx + Math.round(bw * 0.65), BRIDGE_Y + 2);
          c.lineTo(bx - Math.round(bw * 0.65), BRIDGE_Y + 2);
          c.lineTo(bx - bw, BRIDGE_Y - 10);
          c.closePath();
          c.fill();

          c.fillStyle = mkColGrad('rgba(255,212,92,0.22)', 'rgba(255,220,96,0.72)', 'rgba(255,244,180,0.88)');
          c.beginPath();
          c.moveTo(bx - Math.round(bw * 0.26), 0);
          c.lineTo(bx + Math.round(bw * 0.26), 0);
          c.lineTo(bx + Math.round(bw * 0.50), BRIDGE_Y - 8);
          c.lineTo(bx, BRIDGE_Y + 4);
          c.lineTo(bx - Math.round(bw * 0.50), BRIDGE_Y - 8);
          c.closePath();
          c.fill();

          c.fillStyle = mkColGrad('rgba(255,255,255,0.28)', 'rgba(255,255,255,0.92)', 'rgba(255,255,255,0.95)');
          c.beginPath();
          c.moveTo(bx - Math.round(bw * 0.08), 0);
          c.lineTo(bx + Math.round(bw * 0.08), 0);
          c.lineTo(bx + Math.round(bw * 0.18), BRIDGE_Y - 6);
          c.lineTo(bx, BRIDGE_Y + 2);
          c.lineTo(bx - Math.round(bw * 0.18), BRIDGE_Y - 6);
          c.closePath();
          c.fill();

          const streakShift = Math.round(k * 90);
          for (let s = 0; s < 4; s++) {
            const side = s % 2 === 0 ? -1 : 1;
            const ox = bx + side * Math.round(bw * (0.68 + (s >> 1) * 0.34));
            const sy = 150 + ((s * 57 + streakShift) % 210);
            const sh = 26 + (s % 2) * 18;
            c.fillStyle = s % 2 === 0 ? '#5cf2ff' : '#fff085';
            c.fillRect(ox - 1, sy, 3, Math.min(sh, BRIDGE_Y - sy - 4));
          }
        } else {
          const cw = Math.round(bw * 0.42);
          c.fillStyle = pal[2];
          c.fillRect(bx - Math.round(cw * 0.7), 120, Math.round(cw * 1.4), BRIDGE_Y - 126);
          c.fillStyle = pal[1];
          c.fillRect(bx - Math.round(cw * 0.4), 64, Math.round(cw * 0.8), BRIDGE_Y - 68);
          c.fillStyle = '#ffffff';
          c.fillRect(bx - Math.max(2, Math.round(cw * 0.16)), 24, Math.max(4, Math.round(cw * 0.32)), BRIDGE_Y - 26);
        }

        const fw = Math.round(bw * 1.45 + 34 * easeOut);
        c.fillStyle = pal[2];
        c.fillRect(bx - fw, BRIDGE_Y - 6, fw * 2, 6);
        c.fillStyle = pal[1];
        c.fillRect(bx - Math.round(fw * 0.76), BRIDGE_Y - 11, Math.round(fw * 1.52), 9);
        c.fillStyle = '#ffffff';
        c.fillRect(bx - Math.round(fw * 0.48), BRIDGE_Y - 15, Math.round(fw * 0.96), 11);
        c.fillRect(bx - Math.round(fw * 0.24), BRIDGE_Y - 22, Math.round(fw * 0.48), 9);
        c.restore();
      }
      const r1 = 36 + 158 * easeOut;
      const r2 = 22 + 106 * easeOut;
      c.save();
      c.globalAlpha *= Math.max(0, 1 - k * k);
      c.translate(bx, BRIDGE_Y - 2);
      c.scale(1, 0.22);
      c.lineWidth = Math.max(2, 10 * (1 - k));
      c.strokeStyle = pal[1];
      c.beginPath(); c.arc(0, 0, r1, 0, Math.PI * 2); c.stroke();
      if (!p.lite) {
        c.lineWidth = Math.max(2, 6 * (1 - k));
        c.strokeStyle = pal[4];
        c.beginPath(); c.arc(0, 0, r2, 0, Math.PI * 2); c.stroke();
      }
      c.restore();
    }

    if (tier === 4) {
      c.save();
      c.globalAlpha *= Math.max(0, 1 - k * 1.15);
      const len = 84 + 108 * easeOut;
      const th = Math.max(2, Math.round((1 - k) * 14));
      for (const ang of [-0.46, 0.42]) {
        c.save();
        c.translate(bx, by);
        c.rotate(ang);
        c.fillStyle = pal[3];
        c.fillRect(-len, -th - 2, len * 2, (th + 2) * 2);
        c.fillStyle = pal[2];
        c.fillRect(-len * 0.92, -th, len * 1.84, th * 2);
        c.fillStyle = '#ffffff';
        c.fillRect(-len * 0.72, -Math.max(1, th >> 1), len * 1.44, Math.max(2, th));
        c.restore();
      }
      if (!p.lite && k < 0.78) {
        const boltCount = p.fast ? 2 : 3;
        for (let b = 0; b < boltCount; b++) {
          const sx = bx + (b - 1) * 34;
          let lx = sx;
          let ly = by - 16;
          c.strokeStyle = b === 1 ? '#ffffff' : pal[1];
          c.lineWidth = b === 1 ? 4 : 3;
          c.beginPath();
          c.moveTo(lx, ly);
          for (let seg = 1; seg <= 4; seg++) {
            const jitter = (hash01(p.seed + b * 7 + seg * 3 + Math.floor(t * 36)) - 0.5) * 38;
            lx = sx + jitter;
            ly = by - 16 + ((BRIDGE_Y - (by - 16)) * seg) / 4;
            c.lineTo(Math.round(lx), Math.round(ly));
          }
          c.stroke();
        }
      }
      c.save();
      c.translate(bx, BRIDGE_Y - 2);
      c.scale(1, 0.24);
      c.lineWidth = Math.max(2, 7 * (1 - k));
      c.strokeStyle = pal[1];
      c.beginPath(); c.arc(0, 0, 26 + 110 * easeOut, 0, Math.PI * 2); c.stroke();
      c.restore();
      c.restore();
    }

    c.translate(bx, by);
    c.globalAlpha *= Math.max(0, 1 - k * k);

    if ((tier >= 3 || strongLow) && k < 0.28) {
      const cr = (tier === 5 ? 42 : tier === 4 ? 34 : tier === 3 ? 28 : 18) * (1 - k / 0.28);
      pixelStar(c, 0, 0, cr, '#ffffff', pal[1]);
    }

    const count = p.lite || p.fast
      ? (tier >= 4 ? 8 : tier >= 2 ? 6 : 4)
      : (tier === 5 ? 14 : tier === 4 ? 12 : tier === 3 ? 10 : tier === 2 ? 8 : tier === 1 ? 6 : 4);
    const radius = (34 + 18 * tier + 7 * p.strength) * easeOut;

    c.save();
    c.rotate(-0.44 + (tier === 4 ? 0.14 : 0));
    for (let i = 0; i < count; i++) {
      const start = radius * (0.14 + 0.62 * k);
      const end = radius * (i % 3 === 0 ? 1.42 : 0.88);
      const w = Math.max(1.5, (1 - k) * (2.5 + tier * 1.35));
      c.fillStyle = i % 3 === 0 ? '#ffffff' : (i % 2 ? pal[1] : pal[2]);
      c.beginPath();
      c.moveTo(start, 0);
      c.lineTo(start + 7, -w);
      c.lineTo(end, 0);
      c.lineTo(start + 7, w);
      c.closePath();
      c.fill();
      c.rotate((Math.PI * 2) / count);
    }
    c.restore();

    if (tier <= 2) {
      const slashLen = (tier === 2 ? 78 : tier === 1 ? 54 : 36) * (0.45 + 0.65 * easeOut) * (strongLow ? 1.25 : 1);
      c.save();
      c.rotate(-0.52);
      c.fillStyle = pal[0];
      c.fillRect(-slashLen, -2, slashLen * 2, tier === 2 ? 4 : 3);
      if (tier === 2 || strongLow) {
        c.fillStyle = pal[2];
        c.fillRect(-slashLen * 0.78, 4, slashLen * 1.56, 2);
        c.rotate(0.86);
        c.fillStyle = '#ffffff';
        c.fillRect(-slashLen * 0.7, -1, slashLen * 1.4, 3);
      }
      c.restore();
    }

    if (tier === 3) {
      c.save();
      c.rotate(-0.22);
      c.fillStyle = '#ffffff';
      c.fillRect(-radius * 1.55, -2, radius * 3.1, 4);
      c.fillStyle = pal[2];
      c.fillRect(-radius * 1.25, 4, radius * 2.5, 3);
      c.restore();
      if (!p.lite) {
        c.save();
        c.rotate(-0.26);
        c.scale(1, 0.46);
        c.lineWidth = Math.max(2, 6 * (1 - k));
        c.strokeStyle = pal[1];
        c.beginPath(); c.arc(0, 0, radius * 0.96, 0, Math.PI * 2); c.stroke();
        c.restore();
      }
    }

    if (tier >= 4 && !p.lite) {
      c.save();
      c.scale(1, 0.52);
      c.lineWidth = Math.max(2, (tier === 5 ? 7 : 5.5) * (1 - k));
      c.strokeStyle = tier === 5 ? pal[4] : pal[1];
      for (let i = 0; i < 4; i++) {
        const angle = i * (Math.PI / 2) + k * 0.95;
        c.beginPath(); c.arc(0, 0, radius * 1.08, angle, angle + 1.05); c.stroke();
      }
      c.restore();
    }

    if (tier >= 2 && !p.lite) {
      const shards = p.fast ? 5 : (tier >= 4 ? 10 : 7);
      for (let i = 0; i < shards; i++) {
        const a = hash01(p.seed + i * 3.7) * Math.PI * 2;
        const spd = (55 + hash01(p.seed + i * 11.3) * (65 + tier * 22)) * easeOut;
        const sx = Math.round(Math.cos(a) * spd);
        const sy = Math.round(Math.sin(a) * spd * 0.72 + k * k * 24);
        const sz = (i % 3 === 0 ? 5 : 3) + (tier === 5 ? 1 : 0);
        c.fillStyle = '#0d071a';
        c.fillRect(sx - 1, sy - 1, sz + 2, sz + 2);
        c.fillStyle = i % 3 === 0 ? '#ffffff' : (i % 2 ? pal[1] : pal[4]);
        c.fillRect(sx, sy, sz, sz);
      }
    }

    c.restore();
  }

  function drawProceduralCrest(c, tier, halfW, size, pal, outerScale, t, lite, maxTopH, crestFade) {
    if (crestFade <= 0.02) return;
    c.save();
    c.globalAlpha *= crestFade;
    const topCap = maxTopH || 999;

    if (tier === 3) {
      const rx = (halfW + 34) * outerScale;
      const ry = Math.min(topCap, size * 0.88 * outerScale);
      c.fillStyle = '#0d071a';
      c.beginPath();
      c.moveTo(-rx - 5, 0); c.lineTo(-rx * 0.45, -ry * 0.55); c.lineTo(0, -ry - 4);
      c.lineTo(rx * 0.45, -ry * 0.55); c.lineTo(rx + 5, 0); c.lineTo(rx * 0.45, ry * 0.55);
      c.lineTo(0, ry + 4); c.lineTo(-rx * 0.45, ry * 0.55); c.closePath(); c.fill();

      c.fillStyle = pal[2];
      c.beginPath();
      c.moveTo(-rx, 0); c.lineTo(-rx * 0.44, -ry * 0.48); c.lineTo(0, -ry);
      c.lineTo(rx * 0.44, -ry * 0.48); c.lineTo(rx, 0); c.lineTo(rx * 0.44, ry * 0.48);
      c.lineTo(0, ry); c.lineTo(-rx * 0.44, ry * 0.48); c.closePath(); c.fill();

      c.fillStyle = pal[1];
      c.fillRect(-rx * 0.72, -4, rx * 1.44, 8);
      if (!lite) {
        pixelStar(c, -rx + 4, 0, 7, '#ffffff', pal[1]);
        pixelStar(c, rx - 4, 0, 7, '#ffffff', pal[1]);
      }
    } else if (tier === 4) {
      const rx = (halfW + 58) * outerScale;
      const ry = Math.min(topCap, size * 0.44 * outerScale);
      c.fillStyle = '#0d071a';
      c.fillRect(-rx - 4, -10, (rx + 4) * 2, 20);
      c.fillStyle = pal[3];
      c.beginPath();
      c.moveTo(-rx - 8, 0); c.lineTo(-rx * 0.58, -ry); c.lineTo(0, -ry * 0.6);
      c.lineTo(rx * 0.58, -ry); c.lineTo(rx + 8, 0); c.lineTo(rx * 0.58, ry);
      c.lineTo(0, ry * 0.6); c.lineTo(-rx * 0.58, ry); c.closePath(); c.fill();
      c.fillStyle = pal[2];
      c.fillRect(-rx * 0.96, -5, rx * 1.92, 10);
      c.fillStyle = '#ffffff';
      c.fillRect(-rx * 0.85, -2, rx * 1.7, 4);
      if (!lite) {
        pixelStar(c, -rx, 0, 9, '#ffffff', pal[1]);
        pixelStar(c, rx, 0, 9, '#ffffff', pal[1]);
      }
    } else if (tier === 5) {
      const rx = (halfW + 64) * outerScale;
      const ry = Math.min(topCap * 0.72, size * 0.74 * outerScale);
      const rayCount = lite ? 8 : 12;
      for (let i = 0; i < rayCount; i++) {
        const a = (i / rayCount) * Math.PI * 2 + t * 0.18;
        const len = (i % 2 === 0 ? 1.05 : 0.76);
        const ex = Math.cos(a) * rx * len;
        const ey = Math.sin(a) * ry * len;
        c.fillStyle = i % 3 === 0 ? pal[1] : (i % 3 === 1 ? pal[2] : pal[4]);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(ex - Math.sin(a) * 9, ey + Math.cos(a) * 9);
        c.lineTo(ex * 1.15, ey * 1.15);
        c.lineTo(ex + Math.sin(a) * 9, ey - Math.cos(a) * 9);
        c.closePath();
        c.fill();
      }
      const cy = -Math.round(Math.min(Math.max(44, topCap - 18), size * 0.62));
      c.fillStyle = '#0d071a';
      c.fillRect(-34, cy - 16, 68, 22);
      c.fillStyle = '#ffcf48';
      c.fillRect(-30, cy - 4, 60, 8);
      c.fillRect(-26, cy - 12, 10, 8);
      c.fillRect(-6, cy - 18, 12, 14);
      c.fillRect(16, cy - 12, 10, 8);
      c.fillStyle = '#5cf2ff';
      c.fillRect(-2, cy - 14, 4, 4);
      c.fillStyle = '#ff6ed6';
      c.fillRect(-22, cy - 2, 4, 4);
      c.fillRect(18, cy - 2, 4, 4);
    }

    c.restore();
  }

  function drawCrestLayer(c, p, halfW, size, pal, outerScale, t, u, punch, py, px, tilt) {
    if (p.isRapid && !p.showCrest) return;
    const tier = p.tier;

    if (tier === 1) {
      if (!p.lite && u < 0.36) {
        const g = Math.sin((u / 0.36) * Math.PI);
        c.save();
        c.globalAlpha *= g;
        pixelStar(c, -halfW - 6, -size * 0.22, 4, '#ffffff', pal[1]);
        pixelStar(c, halfW + 8, size * 0.14, 4, '#ffffff', pal[1]);
        c.restore();
      }
      return;
    }

    if (tier === 2) {
      const wingFade = u < 0.34 ? 1 : Math.max(0, 1 - (u - 0.34) / 0.36);
      if (wingFade <= 0.02) return;
      const reach = halfW + 14 + punch * 12;
      c.save();
      c.globalAlpha *= wingFade;
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        c.fillStyle = '#0d071a';
        c.fillRect(halfW - 4, -8, reach - halfW + 20, 16);
        c.fillStyle = pal[3];
        c.fillRect(halfW - 2, -6, reach - halfW + 16, 12);
        c.fillStyle = pal[1];
        c.fillRect(halfW + 2, -4, reach - halfW + 10, 5);
        c.fillStyle = pal[2];
        c.fillRect(halfW + 4, 2, reach - halfW + 4, 3);
        c.restore();
      }
      c.restore();
      return;
    }

    if (!p.showCrest) return;

    const fadeStart = tier === 5 ? 0.17 : 0.20;
    const fadeEnd = tier === 5 ? 0.34 : 0.38;
    let crestFade = u <= fadeStart ? 1 : Math.max(0, 1 - (u - fadeStart) / (fadeEnd - fadeStart));
    if (crestFade <= 0.02) return;

    const settleMix = Math.max(0, Math.min(1, (t - 0.09) / 0.13));
    const smoothSettle = settleMix * settleMix * (3 - 2 * settleMix);
    const tiltPad = Math.ceil((halfW + 52) * Math.abs(tilt || 0)) + 7;
    const rawClearance = p.statusBottom ? (py - p.statusBottom - tiltPad) : 148;
    if (smoothSettle > 0.5 && rawClearance < 44) {
      crestFade *= Math.max(0, (rawClearance - 20) / 24);
      if (crestFade <= 0.02) return;
    }
    const availAbove = Math.max(22, rawClearance);
    const maxTopH = 220 * (1 - smoothSettle) + availAbove * smoothSettle;
    const vaporScale = outerScale * (1 + (1 - crestFade) * 0.10);

    const img = !p.lite ? getCrestImage(tier) : null;
    if (img) {
      c.save();
      c.imageSmoothingEnabled = false;
      const baseW = tier === 5
        ? Math.min(352, Math.max(262, halfW * 2 + 76))
        : tier === 4
          ? Math.min(350, Math.max(254, halfW * 2 + 84))
          : Math.min(284, Math.max(192, halfW * 2 + 64));
      const aspect = img.naturalHeight / img.naturalWidth;
      const rawW = baseW * vaporScale;
      const maxRightW = Math.max(220, (RIGHT_SAFE - px - 4) * 2);
      const maxW = 680 * (1 - smoothSettle) + maxRightW * smoothSettle;
      const drawW = Math.round(Math.min(rawW, maxW));
      const rawH = drawW * aspect * (tier === 4 ? 0.96 : 1);

      const topFrac = tier === 5 ? 0.5625 : 0.50;
      const maxH = maxTopH / topFrac;
      const drawH = Math.round(Math.min(rawH, maxH));
      const offsetY = tier === 5 ? -Math.round(drawH * 0.0625) : 0;

      const baseAlpha = tier === 5 ? 0.94 : tier === 4 ? 0.92 : 0.88;
      c.globalAlpha *= baseAlpha * crestFade;
      c.drawImage(img, Math.round(-drawW / 2), Math.round(-drawH / 2 + offsetY), drawW, drawH);

      if (tier === 4 && u < 0.30) {
        const g = 1 - u / 0.30;
        c.fillStyle = '#ffffff';
        c.globalAlpha *= g;
        c.fillRect(Math.round(-drawW * 0.56), -2, Math.round(drawW * 1.12), 4);
      } else if (tier === 5 && u < 0.32) {
        const pulse = 0.55 + 0.45 * Math.sin(t * 28);
        c.globalAlpha *= pulse;
        pixelStar(c, 0, Math.round(-drawH * 0.44 + offsetY), 7 + Math.round(punch * 5), '#ffffff', '#5cf2ff');
        pixelStar(c, Math.round(-drawW * 0.44), 0, 7, '#ffffff', '#ff6ed6');
        pixelStar(c, Math.round(drawW * 0.44), 0, 7, '#ffffff', '#ffcf48');
      }
      c.restore();
    } else {
      drawProceduralCrest(c, tier, halfW, size, pal, vaporScale, t, p.lite, maxTopH, crestFade);
    }
  }

  // Crisp arcade stencil-cutout glyphs: bold dark outline carves foreground hits cleanly out from
  // overlapping older hits underneath!
  function drawGlyphText(c, str, x, y, font, h, tier, pal, t, lite, compactMode) {
    c.font = font;
    const depth = compactMode ? 3 : (tier === 5 ? 6 : tier === 4 ? 5 : tier === 3 ? 4 : tier === 2 ? 3 : 2);
    const outW = compactMode ? (tier >= 3 ? 9 : 7) : (tier >= 4 ? 12 : tier >= 2 ? 10 : 7);

    c.strokeStyle = '#0d071a';
    c.lineWidth = outW;
    c.strokeText(str, x + Math.round(depth * 0.4), y + depth + 1);
    c.strokeText(str, x, y);

    c.strokeStyle = pal[3];
    c.lineWidth = compactMode ? 4 : (tier >= 4 ? 7 : tier >= 2 ? 5 : 3);
    c.strokeText(str, x + 1, y + Math.max(2, depth - 1));
    if (tier === 5 && !compactMode && !lite) {
      c.strokeStyle = '#a626a8';
      c.lineWidth = 4;
      c.strokeText(str, x, y + 3);
    }

    if (!lite) {
      const g = c.createLinearGradient(0, y - h * 0.48, 0, y + h * 0.48);
      if (tier === 5) {
        const shift = 0.5 + 0.5 * Math.sin(t * 9.5);
        g.addColorStop(0.00, '#ffffff');
        g.addColorStop(0.28, '#fff4a0');
        g.addColorStop(0.48, '#ffc83d');
        g.addColorStop(0.72, shift > 0.5 ? '#ff74dc' : '#5cf2ff');
        g.addColorStop(1.00, shift > 0.5 ? '#5cf2ff' : '#ffdb65');
      } else if (tier === 4) {
        g.addColorStop(0.00, '#ffffff');
        g.addColorStop(0.32, '#c8ffff');
        g.addColorStop(0.54, '#36cfff');
        g.addColorStop(0.84, '#4e58ff');
        g.addColorStop(1.00, '#96ffff');
      } else if (tier === 3) {
        g.addColorStop(0.00, '#ffffff');
        g.addColorStop(0.32, '#ffe994');
        g.addColorStop(0.55, '#ff4d84');
        g.addColorStop(0.84, '#d61452');
        g.addColorStop(1.00, '#ff9854');
      } else {
        g.addColorStop(0.00, '#ffffff');
        g.addColorStop(0.36, pal[0]);
        g.addColorStop(0.54, pal[1]);
        g.addColorStop(0.85, pal[2]);
        g.addColorStop(1.00, pal[1]);
      }
      c.fillStyle = g;
    } else {
      c.fillStyle = tier === 5 ? '#ffe878' : pal[1];
    }
    c.fillText(str, x, y);

    const flashDur = compactMode ? 0.068 : 0.085;
    if (!lite && t < flashDur && (tier >= 3 || compactMode)) {
      c.save();
      c.globalAlpha *= (1 - t / flashDur) * (compactMode ? 0.68 : 0.82);
      c.fillStyle = '#ffffff';
      c.fillText(str, x, y);
      c.restore();
    }
  }

  function drawUnitSeal(c, unit, x, size, tier, pal, t, lite, compactMode) {
    if (!unit) return;

    if (compactMode || tier <= 2) {
      const uSize = Math.round(size * 0.74);
      const uFont = uSize + 'px FusionPixel, monospace';
      drawGlyphText(c, unit, x, Math.round(size * 0.08), uFont, uSize, tier, pal, t, lite, compactMode);
      if (tier === 2 && !compactMode) {
        c.fillStyle = '#0d071a';
        c.fillRect(Math.round(x - 2), Math.round(size * 0.44), Math.round(uSize + 4), 5);
        c.fillStyle = pal[1];
        c.fillRect(Math.round(x), Math.round(size * 0.45), Math.round(uSize), 3);
      }
      return;
    }

    if (tier === 5 && unit === '万亿') {
      const boxW = Math.round(size * 0.56);
      const boxH = Math.round(size * 0.90);
      const bx = Math.round(x + 2);
      const by = Math.round(-boxH * 0.50);
      const charSize = Math.round(size * 0.39);
      const uFont = charSize + 'px FusionPixel, monospace';

      c.fillStyle = '#0d071a';
      c.fillRect(bx - 3, by - 2, boxW + 8, boxH + 9);
      c.fillStyle = '#ffcf48';
      c.fillRect(bx - 1, by - 1, boxW + 2, boxH + 2);
      c.fillStyle = '#290c48';
      c.fillRect(bx + 2, by + 2, boxW - 4, boxH - 4);
      c.fillStyle = '#a828b8';
      c.fillRect(bx + 3, by + 3, boxW - 6, 2);
      c.fillRect(bx + 3, by + boxH - 5, boxW - 6, 2);
      c.fillStyle = '#5cf2ff';
      c.fillRect(bx - 1, by - 1, 5, 5);
      c.fillRect(bx + boxW - 4, by + boxH - 4, 5, 5);
      c.fillStyle = '#ff6ed6';
      c.fillRect(bx + boxW - 4, by - 1, 5, 5);
      c.fillRect(bx - 1, by + boxH - 4, 5, 5);

      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const cx = bx + boxW * 0.5;
      drawGlyphText(c, '万', cx, by + boxH * 0.29, uFont, charSize, 5, pal, t, lite, false);
      drawGlyphText(c, '亿', cx, by + boxH * 0.74, uFont, charSize, 5, pal, t, lite, false);
      c.restore();
      return;
    }

    const isT4 = tier === 4;
    const uSize = Math.round(size * (isT4 ? 0.60 : 0.62));
    const uFont = uSize + 'px FusionPixel, monospace';
    const boxW = Math.round(uSize * (unit.length > 1 ? 1.85 : 1.12));
    const boxH = Math.round(uSize * 1.18);
    const bx = Math.round(x + 2);
    const by = Math.round(-boxH * 0.46 + size * 0.04);

    c.fillStyle = '#0d071a';
    c.fillRect(bx - 3, by - 2, boxW + 7, boxH + 8);
    c.fillStyle = isT4 ? '#7ef8ff' : '#ffd86b';
    c.fillRect(bx - 1, by - 1, boxW + 2, boxH + 2);
    c.fillStyle = isT4 ? '#12184a' : '#3a0924';
    c.fillRect(bx + 2, by + 2, boxW - 4, boxH - 4);
    c.fillStyle = isT4 ? '#ffffff' : '#ff4b7d';
    c.fillRect(bx - 1, by - 1, 4, 4);
    c.fillRect(bx + boxW - 3, by - 1, 4, 4);
    c.fillRect(bx - 1, by + boxH - 3, 4, 4);
    c.fillRect(bx + boxW - 3, by + boxH - 3, 4, 4);

    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    drawGlyphText(c, unit, bx + boxW * 0.5, by + boxH * 0.52, uFont, uSize, tier, pal, t, lite, false);
    c.restore();
  }

  function draw(c, p) {
    if (p._vanished) return;
    const delay = p.delay || 0;
    const t = (p.age || 0) - delay;
    if (t < 0) return;

    const tier = p.tier;
    const pal = PALETTES[tier] || PALETTES[0];
    const compactMode = !!p.isRapid && !p.showCrest;
    const visLife = Math.max(0.05, p.visLife || p.maxLife || 0.7);
    const u = Math.min(1, Math.max(0, t / visLife));
    const size = p.size;

    // Depth-layered alpha + crowding fade: newest 3 foreground hits shine vividly at 1.0,
    // older background rows recede gracefully so crowded multi-hits never turn into visual soup!
    let lifeAlpha;
    if (compactMode) {
      if (u < 0.28) lifeAlpha = 1;
      else if (u < 0.58) lifeAlpha = 1 - ((u - 0.28) / 0.30) * 0.20;
      else lifeAlpha = 0.80 * Math.max(0, 1 - (u - 0.58) / 0.42);
      if (p.crowdFade > 0) lifeAlpha *= Math.max(0.28, 1 - p.crowdFade * 0.46);
    } else {
      lifeAlpha = u < 0.68 ? 1 : Math.max(0, 1 - (u - 0.68) / 0.32);
    }
    const alpha = Math.min(Math.min(1, p.life / 0.14), lifeAlpha);
    if (alpha <= 0.01) return;

    const font = size + 'px FusionPixel, monospace';
    const uSize = Math.round(size * 0.74);
    const unitFont = uSize + 'px FusionPixel, monospace';
    const isSeal = !compactMode && tier >= 3 && !!p.unit;
    if (p._measuredSeal !== isSeal || p.width == null) {
      c.save();
      c.font = font;
      p.numberWidth = c.measureText(p.digits).width;
      let unitW = 0;
      if (p.unit) {
        if (isSeal) {
          if (tier === 5 && p.unit === '万亿') unitW = Math.round(size * 0.56) + 8;
          else unitW = Math.round(size * (tier === 4 ? 0.60 : 0.62) * (p.unit.length > 1 ? 1.85 : 1.12)) + 8;
        } else {
          c.font = unitFont;
          unitW = 4 + c.measureText(p.unit).width;
        }
      }
      p.width = p.numberWidth + unitW;
      p._measuredSeal = isSeal;
      c.restore();
    }

    const maxW = compactMode ? 248 : (MAX_WIDTHS[tier] || 240);
    const fitX = p.width > maxW ? (maxW / p.width) : 1;
    const visualW = p.width * fitX;
    const half = visualW / 2;

    // --- 1. Independent Per-Hit Ballistic Float + Gentle Local Soft-Buoyancy ---
    const lift = evalLift(p, t) + currentSoftLift(p);
    const floatP = Math.min(1, lift / Math.max(1, p.riseDist || 120));
    const statusBottom = p.statusBottom || 176;
    const baseTilt = p.tiltBase ?? -0.05;

    let digitScale = 1;
    let outerScale = 1;
    let punch = 0;
    let shakeX = 0;
    let shakeY = 0;
    let tilt = baseTilt;
    let skewX = -0.11;

    if (compactMode) {
      const peak = p.popPeak || 1.30;
      if (t < 0.044) {
        const k = t / 0.044;
        digitScale = 0.64 + (peak - 0.64) * Math.sin(k * 1.57);
        punch = k;
        if (tier >= 3) shakeX = Math.round(Math.sin(t * 260 + p.seed) * 2.5);
      } else {
        const dt = t - 0.044;
        const settle = Math.pow(Math.max(0, 1 - dt / 0.12), 3);
        const recede = u < 0.22 ? 1 : (1 - ((u - 0.22) / 0.78) * 0.30);
        const crowdShrink = p.crowdFade ? (1 - p.crowdFade * 0.10) : 1;
        digitScale = (1.02 + settle * (peak - 1.02)) * recede * crowdShrink;
        punch = settle;
      }
      tilt = baseTilt - punch * 0.035;
    } else {
      const rawRunway = p.y - statusBottom;
      const tightHud = Math.max(0, Math.min(1, (150 - rawRunway) / 65));
      const endScale = tier >= 4 ? (0.72 - tightHud * 0.16) : (0.78 - tightHud * 0.10);
      const taperStart = tightHud > 0.35 ? 0.18 : 0.30;
      const taperP = floatP <= taperStart ? 0 : Math.min(1, (floatP - taperStart) / (1 - taperStart));
      const lateTaper = 1 - (1 - endScale) * taperP;

      if (tier === 0) {
        punch = t < 0.05 ? Math.sin((t / 0.05) * 1.57) : Math.pow(Math.max(0, 1 - (t - 0.05) / 0.13), 3);
        digitScale = (1 + punch * 0.16 - Math.max(0, 1 - t / 0.028) * 0.22) * lateTaper;
        skewX = -0.06;
      } else if (tier === 1) {
        punch = t < 0.055 ? Math.sin((t / 0.055) * 1.57) : Math.pow(Math.max(0, 1 - (t - 0.055) / 0.14), 3);
        digitScale = (1 + punch * 0.24 - Math.max(0, 1 - t / 0.03) * 0.24) * lateTaper;
        tilt = baseTilt - punch * 0.04;
      } else if (tier === 2) {
        punch = t < 0.06 ? Math.sin((t / 0.06) * 1.57) : Math.pow(Math.max(0, 1 - (t - 0.06) / 0.15), 3);
        digitScale = (1 + punch * 0.30 - Math.max(0, 1 - t / 0.032) * 0.25) * lateTaper;
        if (t < 0.042) shakeX = Math.round(Math.sin(t * 180) * 2);
        tilt = baseTilt - punch * 0.045;
        skewX = -0.13;
      } else if (tier === 3) {
        const beat = 0.040 * (p.fast ? 1.15 : 1);
        if (t < 0.035) {
          const k = t / 0.035;
          digitScale = 0.80 + 0.52 * k;
          outerScale = 0.68 + 0.90 * k;
          punch = k;
        } else if (t < 0.035 + beat) {
          const k = (t - 0.035) / beat;
          digitScale = 1.32 - 0.06 * k;
          outerScale = 1.56 - 0.22 * k;
          punch = 1 - 0.2 * k;
          shakeX = Math.round(Math.sin(t * 240 + p.seed) * 3.5);
          shakeY = Math.round(Math.cos(t * 210 + p.seed) * 2.5);
        } else {
          const dt = t - (0.035 + beat);
          const settle = Math.pow(Math.max(0, 1 - dt / 0.15), 3);
          digitScale = (1 + settle * 0.24) * lateTaper;
          outerScale = 1.06 + settle * 0.28;
          punch = settle;
        }
        tilt = baseTilt - punch * 0.04;
        skewX = -0.13;
      } else if (tier === 4) {
        const slamT = 0.048 * (p.fast ? 1.15 : 1);
        const beatT = 0.058 * (p.fast ? 1.15 : 1);
        if (t < slamT) {
          const k = t / slamT;
          digitScale = 1.38 - 0.44 * (k * k);
          outerScale = 1.82 - 0.52 * k;
          punch = 1 - k * 0.25;
        } else if (t < slamT + beatT) {
          const k = (t - slamT) / beatT;
          digitScale = 0.94 + 0.12 * Math.sin(k * Math.PI);
          outerScale = 1.24 - 0.12 * k;
          punch = 0.85 * (1 - k * 0.4);
          shakeX = Math.round(Math.sin(t * 290 + p.seed) * 5.0 * (1 - k * 0.45));
          shakeY = Math.round(Math.cos(t * 230 + p.seed) * 2.8 * (1 - k * 0.45));
        } else {
          const dt = t - (slamT + beatT);
          const settle = Math.pow(Math.max(0, 1 - dt / 0.17), 3);
          digitScale = (1.02 + settle * 0.06) * lateTaper;
          outerScale = 1.10 + settle * 0.06;
          punch = settle * 0.5;
        }
        tilt = baseTilt - punch * 0.028;
        skewX = -0.12;
      } else {
        const slamT = 0.052 * (p.fast ? 1.15 : 1);
        const beatT = 0.072 * (p.fast ? 1.15 : 1);
        if (t < slamT) {
          const k = t / slamT;
          digitScale = 1.34 - 0.42 * (k * k);
          outerScale = 1.95 - 0.64 * (k * k);
          punch = 1;
        } else if (t < slamT + beatT) {
          const k = (t - slamT) / beatT;
          digitScale = 0.92 + 0.14 * Math.sin(k * Math.PI);
          outerScale = 1.28 - 0.14 * k;
          punch = 1 - k * 0.3;
          const amp = 5.5 * (1 - k * 0.55);
          shakeX = Math.round(Math.sin(t * 320 + p.seed) * amp);
          shakeY = Math.round(Math.cos(t * 260 + p.seed) * amp * 0.7);
        } else {
          const dt = t - (slamT + beatT);
          const settle = Math.pow(Math.max(0, 1 - dt / 0.18), 3);
          const breath = Math.sin(dt * 8) * 0.012;
          digitScale = (1.02 + settle * 0.06 + breath) * lateTaper;
          outerScale = 1.14 + settle * 0.06;
          punch = settle * 0.5;
        }
        tilt = baseTilt - punch * 0.022;
        skewX = -0.09;
      }
    }

    // --- 2. Organic Position & Clean HP-Bar Fade Curtain ---
    const xEase = 1 - Math.pow(1 - u, 1.8);
    const rawPx = (p.baseX ?? p.x) + (p.driftX || 0) * xEase;
    let rawPy = p.y - lift;

    if (!compactMode && !p.flowUp) {
      const curTiltLift = Math.ceil((half * digitScale + 14) * Math.abs(tilt));
      const curTopPad = size * digitScale * 0.56 + 11 + curTiltLift;
      if (rawPy - curTopPad < statusBottom) rawPy = statusBottom + curTopPad;
    }

    const maxRightAllowed = compactMode ? 1082 : RIGHT_SAFE;
    const effHalf = half * Math.min(1.42, digitScale) + 10;
    const px = Math.max(LEFT_SAFE + effHalf, Math.min(maxRightAllowed - effHalf, rawPx)) + shakeX;
    const py = rawPy + shakeY;

    // Clean Boss HP-bar fade curtain: fade smoothly to 0 BEFORE top of glyphs touches the red HP bar,
    // never clamping at a top ceiling and never reappearing once dissolved!
    const hpBottom = p.hpBarBottom || 136;
    const digitTop = py - size * digitScale * 0.54 - 4;
    const fadeBand = 46;
    let topCurtain = 1;
    if (digitTop < hpBottom + fadeBand) {
      topCurtain = Math.max(0, (digitTop - (hpBottom + 4)) / (fadeBand - 4));
    }
    const finalAlpha = alpha * topCurtain;
    if (finalAlpha <= 0.015) {
      if (digitTop <= hpBottom + 6) {
        p._vanished = true;
        p.life = Math.min(p.life, 0.01);
      }
      return;
    }

    c.save();
    c.globalAlpha *= finalAlpha;

    drawWorldBurst(c, p, t, pal);

    c.translate(Math.round(px), Math.round(py));
    c.rotate(tilt);

    drawCrestLayer(c, p, half, size, pal, outerScale, t, u, punch, py, px, tilt);

    if (!compactMode && tier >= 3 && !p.lite && u > 0.16 && u < 0.92) {
      c.save();
      const trailAlpha = Math.sin(((u - 0.16) / 0.76) * Math.PI) * 0.85;
      c.globalAlpha *= trailAlpha;
      const trailN = p.fast ? 2 : (tier === 5 ? 4 : 3);
      for (let i = 0; i < trailN; i++) {
        const tx = Math.round((hash01(p.seed + i * 5.3) - 0.5) * visualW * 0.76);
        const lag = 16 + i * 14 + ((u * 48 + i * 13) % 24);
        const tr = i % 2 === 0 ? 5 : 3;
        pixelStar(c, tx, Math.round(size * 0.24 * digitScale + lag), tr, '#ffffff', i % 2 ? pal[4] : pal[1]);
      }
      c.restore();
    }

    c.save();
    c.scale(digitScale * fitX, digitScale * (1 + (tier >= 4 && !compactMode ? 0.08 : 0.05) * punch));
    c.transform(1, 0, skewX, 1, 0, 0);
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';

    const localHalf = p.width / 2;
    drawGlyphText(c, p.digits, -localHalf, 0, font, size, tier, pal, t, p.lite, compactMode);
    if (p.unit) {
      drawUnitSeal(c, p.unit, -localHalf + p.numberWidth + (compactMode ? 4 : 5), size, tier, pal, t, p.lite, compactMode);
    }

    if (!compactMode && tier >= 2 && !p.lite) {
      const sweepDur = tier === 5 ? 0.58 : tier === 4 ? 0.48 : 0.40;
      if (t < sweepDur) {
        const g = t / sweepDur;
        c.save();
        c.globalAlpha *= Math.sin(Math.PI * g);
        pixelStar(c, (g - 0.5) * p.width, -size * 0.36, tier === 5 ? 14 : tier === 4 ? 11 : 7, '#ffffff', pal[4]);
        if (tier === 5 && g > 0.25) {
          const g2 = (g - 0.25) / 0.75;
          pixelStar(c, (0.5 - g2) * p.width, size * 0.28, 10, '#ffffff', '#ff6ed6');
        }
        c.restore();
      }
    }
    c.restore();

    if (p.source && !compactMode) {
      const srcFade = u < 0.50 ? 1 : Math.max(0, 1 - (u - 0.50) / 0.30);
      if (srcFade > 0.02) {
        const srcY = Math.round(size * 0.50 * Math.min(1.04, digitScale) + 12);
        const srcFont = (tier >= 4 ? 19 : 18) + 'px FusionPixel, monospace';
        c.save();
        c.globalAlpha *= srcFade;
        c.font = srcFont;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        if (tier >= 3 && !p.lite) {
          const sw = Math.min(156, Math.round(c.measureText(p.source).width) + 16);
          c.fillStyle = 'rgba(13,7,26,0.78)';
          c.fillRect(-Math.round(sw / 2), srcY - 11, sw, 22);
          c.fillStyle = pal[1];
          c.fillRect(-Math.round(sw / 2), srcY - 11, sw, 2);
          c.fillRect(-Math.round(sw / 2), srcY + 9, sw, 2);
        }
        c.lineWidth = 5;
        c.lineJoin = 'round';
        c.strokeStyle = '#10091c';
        c.fillStyle = p.tint || pal[0];
        c.strokeText(p.source, 0, srcY, 150);
        c.fillText(p.source, 0, srcY, 150);
        c.restore();
      }
    }

    c.restore();
  }

  MT.DamageNumbers = { rank, compact, spawn, draw, assetBase: './assets/impact/' };
})();
