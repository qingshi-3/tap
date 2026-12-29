/**
 * Lucia Skin · Big Fat Whale-Girl V2 (Bespoke 3/4 Right-Facing Multi-Bone HD Spine2D Edition)
 *
 * Dedicated per-action articulated Spine2D rig (zero lazy point-dragging, zero dead-front templates):
 * - True 3/4 right-facing character with solid non-buckling straight legs (`leg_near`, `leg_far`).
 * - Seamless 2-segment whale tail (`tail_fin` socketed cleanly under `tail_base`, zero gap at any angle).
 * - Proper Z-ordered split far arm (`arm_far_hold_sleeve` BEHIND basin & rice + `arm_far_hold_hand`
 *   cuff/fingers IN FRONT of lower silver bowl — never blocks white rice or stabs across her eye!).
 * - True 2-bone articulated near arm (`arm_near_upper` shoulder + `arm_near_forearm` elbow) powering
 *   distinct custom choreography for Equip, Chin-Level Eat-Tilt, Puffed-Cheek Swallow, 2-Bone Slap Pat,
 *   Whale-Summon Cheer, and Forward-Arc Re-Hat (never dragging the basin across her face!).
 */
import {
  clamp, lerp, easeOutCubic, easeOutBack, easeInOutQuad,
  drawHdPart, drawHdRig,
} from './ik-core.js';

export const WHALE_V2_PART_NAMES = [
  'head_idle', 'head_blink_half', 'head_blink_closed', 'head_happy', 'head_gulp', 'head_puff',
  'hair_back', 'torso_dress',
  'tail_base', 'tail_fin',
  'leg_near', 'leg_far',
  'arm_near_idle', 'arm_far_idle',
  'arm_near_upper', 'arm_near_forearm',
  'arm_far_hold_sleeve', 'arm_far_hold_hand',
  'basin_hat', 'basin_back', 'basin_front',
  'rice_tier_1', 'rice_tier_2', 'rice_tier_3',
  'whale_small', 'whale_big', 'whale_mega',
];

const HD_SCALE = 4;

// Calibrated exact 3/4 pivots from `verify_3q_assembly.png` & `verify_joints_closeup.png`
const P = {
  head:                [0.50, 0.86],
  hair_back:           [0.50, 0.44],
  torso_dress:         [0.50, 0.98],
  tail_base:           [0.90, 0.58],
  tail_fin:            [0.85, 0.82],
  leg_near:            [0.45, 0.99],
  leg_far:             [0.45, 0.99],
  arm_near_idle:       [0.72, 0.12],
  arm_far_idle:        [0.25, 0.12],
  arm_near_upper:      [0.516, 0.167],
  arm_near_forearm:    [0.206, 0.414],
  arm_far_hold_sleeve: [0.35, 0.12],
  arm_far_hold_hand:   [0.62, 0.48],
  basin_hat:           [0.50, 0.92],
  basin_upright:       [0.50, 0.50],
  rice:                [0.50, 1.00],
};

// Exact seamless tail joint & near-arm elbow joint offsets (in 1x logical units)
const TAIL_JOINT_DX = -21.2;
const TAIL_JOINT_DY = 1.9;
const NEAR_ELBOW_DX = 0.75;
const NEAR_ELBOW_DY = 9.62;

function computeBlinkExpr(time) {
  const period = 3.5;
  const cyc = Math.floor(time / period);
  const t = time % period;
  if (t >= 2.65 && t < 2.70) return 'blink_half';
  if (t >= 2.70 && t < 2.81) return 'blink_closed';
  if (t >= 2.81 && t < 2.87) return 'blink_half';
  if (cyc % 2 === 0) {
    if (t >= 2.97 && t < 3.01) return 'blink_half';
    if (t >= 3.01 && t < 3.08) return 'blink_closed';
    if (t >= 3.08 && t < 3.12) return 'blink_half';
  }
  return 'idle';
}

export function energyToRiceTier(energy) {
  const e = clamp(energy || 0, 0, 100);
  if (e <= 0.5) return 0;
  if (e <= 33) return 1;
  if (e <= 66) return 2;
  return 3;
}

/** Quadratic Bezier helper for clean outward arcs (Equip & Re-Hat around face) */
function quadBez(a, b, c, t) {
  const u = 1 - t;
  return u * u * a + 2 * u * t * b + t * t * c;
}

export function computeWhaleV2Pose(time, state = {}) {
  const {
    mode = 'idle',
    burstId = 'hit1',
    p = 0,
    energy = 0,
    burstStartEnergy = 100,
    burstStartOnHead = false,
    velocityX = 0,
  } = state;

  const breath = Math.sin(time * 3.0);
  const weightSway = Math.sin(time * 1.5); // Calm natural half-frequency standing weight shift!
  const tailWave = Math.sin(time * 3.4);
  const tailLag = Math.sin(time * 3.4 - 0.85);
  const hairSway = Math.sin(time * 2.5) * 0.026;
  const velDrag = clamp(velocityX / 540, -0.45, 0.45);

  const tier = energyToRiceTier(energy);
  const isHolding = tier > 0;

  const idlePelvisX = weightSway * 0.55;
  const idlePelvisDrop = breath * 0.42;

  const pose = {
    pelvisX: idlePelvisX,
    pelvisDrop: idlePelvisDrop,
    bodyLean: breath * 0.008 + weightSway * 0.012,
    liftY: 0,

    // Grounded ankle-pinned 3/4 legs — ZERO rubber-knee buckling, ZERO floor-sliding!
    // Rotations & vertical spring automatically sync thighs to (pelvisX, pelvisDrop) in drawWhaleV2Rig.
    legNearRot: 0,
    legFarRot: 0,
    legNearLift: 0,
    legFarLift: 0,
    legScaleY: 1.0,
    legLockGround: true,

    headRot: breath * 0.014,
    headOffY: 0,
    headScaleX: 1,
    headScaleY: 1,
    expr: isHolding ? 'happy' : computeBlinkExpr(time),
    hairRot: hairSway - velDrag * 0.22,

    tailBaseRot: -0.02 + tailWave * 0.14 - velDrag * 0.18,
    tailFinRot: 0.03 + tailLag * 0.20,

    // Single-Basin State ('hat' | 'hands')
    basinPlace: isHolding ? 'hands' : 'hat',
    basinX: isHolding ? 7.0 : -0.5,
    basinY: isHolding ? (-34.5 + breath * 0.35) : (-70.5),
    basinRot: isHolding ? (breath * 0.014) : 0,
    basinHatOffY: 0,

    // Independent Rice Layer inside fixed upright 3/4 silver basin
    riceTier: tier,
    riceScaleY: 1.0,
    riceScaleX: 1.0,
    riceOffY: tier === 1 ? lerp(2.0, 0.5, clamp(energy / 33, 0, 1))
            : tier === 2 ? lerp(1.0, -0.4, clamp((energy - 33) / 33, 0, 1))
            : tier === 3 ? lerp(0.8, -0.5, clamp((energy - 66) / 34, 0, 1))
            : 0,

    pouringGrains: 0,
    patFlash: 0,

    // Dedicated multi-bone 3/4 arm controls
    armStyle: isHolding ? 'hold' : 'relaxed',
    armIdleNearRot: breath * 0.028,
    armIdleFarRot: -breath * 0.024,
    // True 2-bone near arm (shoulder + elbow)
    nearUpperRot: 0,
    nearForearmRot: 0,
    nearShDx: 0,
    nearShDy: 0,
    // Far sleeve behind basin + far hand cuff on lower-right bowl
    farSleeveRot: 0.06,
    showFarHandOnBasin: isHolding,

    phaseLabel: isHolding
      ? (tier === 1 ? '蓄能捧盆 · 浅米档' : tier === 2 ? '蓄能捧盆 · 平口满盆' : '蓄能捧盆 · 冒尖大饭山')
      : '零能待机 · 3/4侧身顶盆眨眼晃尾',
  };

  if (mode === 'idle' && isHolding) {
    const joy = Math.sin(time * 4.8);
    const bounce = Math.abs(joy);
    pose.pelvisX = joy * 0.80;
    pose.pelvisDrop = bounce * 0.72;
    pose.bodyLean = joy * 0.018;
    pose.headRot = joy * 0.032;
    pose.basinY = -34.5 - bounce * 0.80;
    pose.basinRot = joy * 0.024;
    pose.nearUpperRot = -bounce * 0.04;
    pose.nearForearmRot = -bounce * 0.05;
    // Subtle joyful weight-transfer micro-cushion on unweighted foot (stays grounded, never floats!)
    pose.legNearLift = joy > 0 ? joy * 0.25 : 0;
    pose.legFarLift  = joy < 0 ? -joy * 0.25 : 0;
    pose.tailBaseRot = Math.sin(time * 6.2) * 0.19;
    pose.tailFinRot = Math.sin(time * 6.2 - 0.8) * 0.25;
  }

  // =========================================================================
  // DEDICATED ANIMATION 1: EQUIP BASIN (Reach up -> Lift clear of head -> Flip forward-right -> Cradle)
  // =========================================================================
  if (mode === 'equip') {
    pose.phaseLabel = '摘盆翻正 · 绕前举起准备盛饭';
    pose.armStyle = 'hold';
    if (p < 0.36) {
      const k = easeOutCubic(p / 0.36);
      pose.basinPlace = 'hat';
      pose.expr = 'idle';
      pose.showFarHandOnBasin = false;
      pose.basinHatOffY = -6.0 * k;
      pose.basinRot = -0.10 * k;
      pose.headRot = -0.05 * k;
      // True 2-bone reach UP & OUT to grab silver pot-lid rim
      pose.nearUpperRot = lerp(0.10, -1.25, k);
      pose.nearForearmRot = lerp(0.05, -0.55, k);
      pose.farSleeveRot = lerp(0.10, -1.15, k);
    } else if (p < 0.74) {
      const u = (p - 0.36) / 0.38;
      const k = easeInOutQuad(u);
      pose.basinPlace = u < 0.28 ? 'hat' : 'hands';
      pose.expr = 'happy';
      if (pose.basinPlace === 'hat') {
        const u1 = u / 0.28;
        pose.showFarHandOnBasin = false;
        pose.basinHatOffY = lerp(-6.0, -15.5, u1);
        pose.basinRot = lerp(-0.10, 0.55, u1);
        pose.nearUpperRot = lerp(-1.25, -1.45, u1);
        pose.nearForearmRot = lerp(-0.55, -0.25, u1);
        pose.farSleeveRot = -1.25;
      } else {
        const u2 = (u - 0.28) / 0.72;
        pose.showFarHandOnBasin = true;
        // Graceful forward-right arc CLEAR of her face/eyes!
        pose.basinX = quadBez(12.0, 20.5, 7.0, u2);
        pose.basinY = quadBez(-74.0, -52.0, -35.5, u2);
        pose.basinRot = lerp(-0.65, 0.05, easeOutCubic(u2));
        pose.riceScaleY = lerp(0.15, 0.90, u2);
        pose.nearUpperRot = lerp(-1.25, -0.08, u2);
        pose.nearForearmRot = lerp(-0.35, -0.04, u2);
        pose.farSleeveRot = lerp(-1.05, 0.05, u2);
      }
      pose.bodyLean = Math.sin(u * Math.PI) * 0.05;
    } else {
      const k = easeOutBack((p - 0.74) / 0.26);
      pose.basinPlace = 'hands';
      pose.expr = 'happy';
      pose.showFarHandOnBasin = true;
      pose.basinX = 7.0;
      pose.basinY = lerp(-35.5, -34.5, k);
      pose.basinRot = lerp(0.05, 0, k);
      pose.nearUpperRot = lerp(-0.08, 0, k);
      pose.nearForearmRot = lerp(-0.04, 0, k);
      pose.farSleeveRot = 0.06;
      pose.riceScaleY = lerp(0.90, 1.0, clamp((p - 0.74) / 0.18, 0, 1));
    }
    return pose;
  }

  // =========================================================================
  // DEDICATED ANIMATION 2: UNEQUIP BASIN (Forward-right arc UP over crown -> Settle on head)
  // =========================================================================
  if (mode === 'unequip') {
    pose.phaseLabel = '收盆扣头 · 绕前扣回零能待机';
    pose.riceTier = 0;
    if (p < 0.48) {
      const u = p / 0.48;
      const k = easeInOutQuad(u);
      pose.basinPlace = 'hands';
      pose.armStyle = 'hold';
      pose.expr = 'idle';
      pose.showFarHandOnBasin = true;
      // Wide outward-right arc completely CLEAR of her face!
      pose.basinX = quadBez(7.0, 27.5, 14.5, k);
      pose.basinY = quadBez(-34.5, -54.0, -76.5, k);
      pose.basinRot = lerp(0, -0.82, k);
      pose.nearUpperRot = lerp(0, -1.42, k);
      pose.nearForearmRot = lerp(0, -0.18, k);
      pose.farSleeveRot = lerp(0.06, -1.20, k);
    } else if (p < 0.72) {
      const u = (p - 0.48) / 0.24;
      const k = easeOutBack(u);
      pose.basinPlace = 'hat';
      pose.armStyle = 'hold';
      pose.expr = 'idle';
      pose.showFarHandOnBasin = false;
      pose.basinHatOffY = lerp(-12.5, 0, k);
      pose.basinRot = lerp(0.28, 0, k);
      pose.headOffY = Math.sin(clamp((u - 0.50) / 0.50, 0, 1) * Math.PI) * 1.6;
      pose.nearUpperRot = lerp(-1.42, -0.85, u);
      pose.nearForearmRot = lerp(-0.18, -0.15, u);
      pose.farSleeveRot = lerp(-1.20, -0.65, u);
    } else {
      const k = easeOutCubic((p - 0.72) / 0.28);
      pose.basinPlace = 'hat';
      pose.armStyle = 'relaxed';
      pose.expr = 'idle';
      pose.showFarHandOnBasin = false;
      pose.armIdleNearRot = lerp(0.65, 0, k);
      pose.armIdleFarRot = lerp(-0.55, 0, k);
    }
    return pose;
  }

  // =========================================================================
  // DEDICATED ANIMATION 3: FULL BURST CHOREOGRAPHY
  //   1. Chin-Level Anticipation & Tilt-Eat (eyes & open mouth 100% clear, ZERO face smashing!)
  //   2. Puffed-Cheek Chew & Swallow (`)ω(` cheeks, basin 100% empty!)
  //   3. True 2-Bone Wind-Up & Slap Pat (*CLANG!* on gleaming empty silver bowl!)
  //   4. Whale-Summon Cheer (ONLY ONE matching whale fires AFTER rice=0 & pat!)
  //   5. Outward-Right Re-Hat Arc (clear of face -> settle on forehead -> relaxed idle)
  // =========================================================================
  if (mode === 'burst') {
    const startTier = Math.max(1, energyToRiceTier(burstStartEnergy > 1 ? burstStartEnergy : 75));
    const intensity = burstId === 'hit3' ? 1.25 : burstId === 'hit2' ? 1.12 : 1.0;

    // PHASE 1 [0.00..0.13]: Head tilts back opening mouth ABOVE bowl; basin raises to CHIN level!
    if (p < 0.13) {
      const u = p / 0.13;
      const k = easeOutCubic(u);
      pose.phaseLabel = '1/5 端盆就口 · 仰头张口准备炫饭';
      pose.armStyle = 'hold';

      if (burstStartOnHead && u < 0.45) {
        const f = u / 0.45;
        pose.basinPlace = 'hat';
        pose.showFarHandOnBasin = false;
        pose.basinHatOffY = -10.5 * f;
        pose.basinRot = 0.45 * f;
        pose.riceTier = 0;
        pose.expr = 'idle';
        pose.nearUpperRot = lerp(0, -1.20, f);
        pose.nearForearmRot = lerp(0, -0.45, f);
        pose.farSleeveRot = lerp(0, -1.10, f);
      } else {
        pose.basinPlace = 'hands';
        pose.showFarHandOnBasin = true;
        pose.riceTier = startTier;
        pose.expr = u > 0.30 ? 'gulp' : 'happy';
        // Lean back slightly & tilt head UP-BACK so eyes & open mouth stay 100% unobstructed!
        pose.bodyLean = -0.07 * k;
        pose.headRot = -0.18 * k;
        pose.headOffY = -2.2 * k;
        // Bring basin forward-right & cleanly to CHIN height (never up over eyes!)
        pose.basinX = lerp(7.0, 12.2, k);
        pose.basinY = lerp(-34.5, -39.5, k);
        pose.basinRot = lerp(0, -0.22, k);
        // True 2-bone near arm lifts smoothly from shoulder + elbow to support tilted bowl bottom!
        pose.nearUpperRot = lerp(0, -0.24, k);
        pose.nearForearmRot = lerp(0, -0.22, k);
        pose.nearShDx = 1.0 * k;
        pose.nearShDy = -0.8 * k;
        pose.farSleeveRot = lerp(0.06, -0.22, k);
      }
      return pose;
    }

    // PHASE 2 [0.13..0.38]: Dedicated Chin-Level Tilt & Pour Eat (100% clear eyes + cel-shaded rice flow!)
    if (p < 0.38) {
      const u = (p - 0.13) / 0.25;
      const tilt = easeInOutQuad(clamp(u / 0.36, 0, 1));
      const gulpRhythm = Math.sin(u * Math.PI * 5);
      pose.phaseLabel = '2/5 仰盆大口炫饭 · 米山清零（尚未出鲸）';
      pose.basinPlace = 'hands';
      pose.armStyle = 'hold';
      pose.showFarHandOnBasin = true;
      pose.expr = 'gulp';

      // Head tilted gracefully back — eyes & open mouth remain 100% visible ABOVE rim!
      pose.pelvisX = lerp(0, -0.85, tilt);
      pose.bodyLean = -0.08 - 0.025 * Math.sin(u * Math.PI);
      pose.headRot = -0.22 + gulpRhythm * 0.032;
      pose.headOffY = -2.6 + gulpRhythm * 0.4;
      pose.headScaleY = 1.0 + gulpRhythm * 0.022;
      pose.pelvisDrop = 0.72 + Math.abs(gulpRhythm) * 0.45;

      // Tilted silver basin positioned cleanly at CHIN/LOWER-LIP height (never blocking eyes!)
      pose.basinX = lerp(12.2, 13.8, tilt) + gulpRhythm * 0.35;
      pose.basinY = lerp(-39.5, -41.0, tilt) + gulpRhythm * 0.55;
      pose.basinRot = lerp(-0.22, -0.44, tilt) + gulpRhythm * 0.04;

      // 2-Bone Near Arm tracks tilted bottom-left of basin naturally!
      pose.nearUpperRot = lerp(-0.24, -0.34, tilt);
      pose.nearForearmRot = lerp(-0.22, -0.36, tilt) + gulpRhythm * 0.04;
      pose.nearShDx = lerp(1.0, 1.8, tilt);
      pose.nearShDy = lerp(-0.8, -1.2, tilt);
      pose.farSleeveRot = lerp(-0.22, -0.38, tilt);

      // Smoothly consume ALL rice by u = 0.86 (strictly before whale fires!)
      const remain = clamp(1 - u / 0.86, 0, 1);
      if (remain > 0.03) {
        pose.riceTier = startTier;
        pose.riceScaleY = Math.max(0.08, remain);
        pose.riceScaleX = lerp(0.60, 1.0, remain);
        pose.riceOffY = (1 - remain) * 3.8;
        pose.pouringGrains = Math.sin(clamp(u / 0.86, 0, 1) * Math.PI);
      } else {
        pose.riceTier = 0;
        pose.pouringGrains = 0;
      }
      pose.tailBaseRot = Math.sin(time * 13) * 0.22;
      pose.tailFinRot = Math.sin(time * 13 - 0.7) * 0.28;
      return pose;
    }

    // PHASE 3 [0.38..0.52]: Puffed Chubby Cheeks Chew & Swallow! (Basin 100% EMPTY!)
    if (p < 0.52) {
      const u = (p - 0.38) / 0.14;
      const k = easeOutCubic(u);
      const chew = Math.sin(u * Math.PI * 4);
      pose.phaseLabel = '3/5 鼓腮咽下 · 盆内米饭已全部清空';
      pose.basinPlace = 'hands';
      pose.armStyle = 'hold';
      pose.showFarHandOnBasin = true;
      pose.riceTier = 0;
      pose.expr = 'puff';

      pose.bodyLean = lerp(-0.08, 0.02, k);
      pose.headRot = lerp(-0.20, 0.03, k) + chew * 0.04;
      pose.headOffY = lerp(-2.4, 0, k);
      pose.headScaleX = 1.04 + chew * 0.035;
      pose.headScaleY = 0.97 - chew * 0.025;
      pose.pelvisDrop = 0.5 + Math.abs(chew) * 0.45;

      // Return gleaming EMPTY basin cleanly to waist height
      pose.basinX = lerp(13.8, 8.2, k);
      pose.basinY = lerp(-41.0, -35.0, k);
      pose.basinRot = lerp(-0.44, 0.06, k);
      pose.nearUpperRot = lerp(-0.34, 0.02, k);
      pose.nearForearmRot = lerp(-0.36, 0.02, k);
      pose.nearShDx = lerp(1.8, 0.4, k);
      pose.nearShDy = lerp(-1.2, 0, k);
      pose.farSleeveRot = lerp(-0.38, 0.06, k);

      pose.tailBaseRot = Math.sin(time * 10) * 0.24;
      pose.tailFinRot = Math.sin(time * 10 - 0.8) * 0.30;
      return pose;
    }

    // PHASE 4 [0.52..0.66]: DEDICATED 2-BONE EMPTY-BASIN SLAP PAT (*CLANG!*)
    if (p < 0.66) {
      const u = (p - 0.52) / 0.14;
      pose.phaseLabel = '4/5 抬手拍空盆 · 叮当清脆唤鲸！';
      pose.basinPlace = 'hands';
      pose.armStyle = 'hold';
      pose.showFarHandOnBasin = true;
      pose.riceTier = 0;
      pose.expr = 'happy';
      pose.bodyLean = 0.06 * easeOutCubic(u);
      pose.headRot = 0.04 * easeOutCubic(u);

      const impact = u >= 0.48 ? Math.sin(clamp((u - 0.48) / 0.52, 0, 1) * Math.PI) : 0;
      pose.pelvisX = 0.45 * easeOutCubic(u) + impact * 0.45;
      pose.pelvisDrop = 0.3 + impact * 0.85;
      // Hold gleaming EMPTY silver basin proudly slightly tilted forward so empty bowl interior shines!
      pose.basinX = 9.2 + impact * 1.6;
      pose.basinY = -35.5 + impact * 1.8;
      pose.basinRot = 0.18 + impact * 0.16;
      pose.farSleeveRot = 0.12 + impact * 0.08;

      // TRUE 2-BONE ARTICULATED WIND-UP & SLAP on Near Arm!
      if (u < 0.48) {
        const w = easeOutCubic(u / 0.48);
        // Raise shoulder & cock elbow up-back clearly before slapping!
        pose.nearUpperRot = lerp(0.02, -0.52, w);
        pose.nearForearmRot = lerp(0.02, -0.78, w);
        pose.nearShDy = -1.2 * w;
      } else {
        const s = easeOutCubic((u - 0.48) / 0.52);
        // Snap elbow forward-down onto the empty silver basin!
        pose.nearUpperRot = lerp(-0.52, 0.08, s);
        pose.nearForearmRot = lerp(-0.78, 0.16, s);
        pose.nearShDy = lerp(-1.2, 0.5, s);
        pose.patFlash = impact;
      }

      pose.tailBaseRot = -0.20 + impact * 0.40;
      pose.tailFinRot = -0.24 + impact * 0.48;
      return pose;
    }

    // PHASE 5 [0.66..0.82]: Whale VFX Fires! Joyful articulated cheer hop!
    if (p < 0.82) {
      const u = (p - 0.66) / 0.16;
      const bounce = Math.sin(u * Math.PI);
      pose.phaseLabel = burstId === 'hit1'
        ? '5/5 释放单次 · 小鲸跃击 ×1.0'
        : burstId === 'hit2'
        ? '5/5 释放单次 · 大鲸拍落 ×1.5'
        : '5/5 释放单次 · 巨鲸砸落蓝色浪花 ×2.0';
      pose.basinPlace = 'hands';
      pose.armStyle = 'hold';
      pose.showFarHandOnBasin = true;
      pose.riceTier = 0;
      pose.expr = 'happy';
      pose.liftY = bounce * 4.5 * intensity;
      pose.legLockGround = bounce < 0.08;
      pose.bodyLean = 0.07 * (1 - u * 0.4);
      pose.headRot = -0.06 * bounce;
      pose.legNearRot = -0.06 * bounce;
      pose.legFarRot = 0.08 * bounce;
      pose.legScaleY = 1.0 + bounce * 0.035;

      pose.basinX = 8.4;
      pose.basinY = -35.5 - bounce * 3.8;
      pose.basinRot = -0.08 * bounce;
      pose.nearUpperRot = -0.18 * bounce;
      pose.nearForearmRot = -0.14 * bounce;
      pose.farSleeveRot = -0.12 * bounce;

      pose.tailBaseRot = Math.sin(time * 14) * 0.25;
      pose.tailFinRot = Math.sin(time * 14 - 0.6) * 0.34;
      return pose;
    }

    // PHASE 6 [0.82..1.00]: DEDICATED FORWARD-RIGHT RE-HAT ARC (CLEAR of face/eyes -> Settle on forehead!)
    const u = (p - 0.82) / 0.18;
    pose.phaseLabel = '收招扣盆 · 绕前举起扣回头顶';
    pose.riceTier = 0;
    if (u < 0.44) {
      const k = easeInOutQuad(u / 0.44);
      pose.basinPlace = 'hands';
      pose.armStyle = 'hold';
      pose.showFarHandOnBasin = true;
      pose.expr = 'happy';
      // Wide clean outward-right arc completely CLEAR of her face & eyes!
      pose.basinX = quadBez(8.4, 28.0, 15.0, k);
      pose.basinY = quadBez(-35.5, -54.0, -76.5, k);
      pose.basinRot = lerp(0, -0.84, k);
      pose.nearUpperRot = lerp(0, -1.45, k);
      pose.nearForearmRot = lerp(0, -0.15, k);
      pose.farSleeveRot = lerp(0.06, -1.22, k);
    } else if (u < 0.68) {
      const u2 = (u - 0.44) / 0.24;
      const k = easeOutBack(u2);
      pose.basinPlace = 'hat';
      pose.armStyle = 'hold';
      pose.showFarHandOnBasin = false;
      pose.expr = 'idle';
      pose.basinHatOffY = lerp(-12.0, 0, k);
      pose.basinRot = lerp(0.28, 0, k);
      pose.headOffY = Math.sin(clamp((u2 - 0.50) / 0.50, 0, 1) * Math.PI) * 1.6;
      pose.nearUpperRot = lerp(-1.45, -0.85, u2);
      pose.nearForearmRot = lerp(-0.15, -0.15, u2);
      pose.farSleeveRot = lerp(-1.22, -0.65, u2);
    } else {
      const k = easeOutCubic((u - 0.68) / 0.32);
      pose.basinPlace = 'hat';
      pose.armStyle = 'relaxed';
      pose.showFarHandOnBasin = false;
      pose.expr = 'idle';
      pose.armIdleNearRot = lerp(0.65, 0, k);
      pose.armIdleFarRot = lerp(-0.55, 0, k);
    }
    return pose;
  }

  return pose;
}

/**
 * Soft cel-shaded anime rice stream pouring cleanly from tilted chin-level basin into open mouth
 * (Matches the delicate warm-white palette of rice_tier_1/2/3 — ZERO thick ugly gray rings!)
 */
function drawAnimePouringRiceHd(c, pose, time) {
  if (!pose.pouringGrains || pose.pouringGrains <= 0.05) return;
  const alpha = Math.min(1, pose.pouringGrains * 1.25);
  // Start right inside tilted silver basin rim -> curve cleanly into her 3/4 open mouth!
  const sx = pose.basinX - 5.2, sy = pose.basinY - 5.2;
  const mx = 4.2, my = -41.5;

  c.save();
  c.globalAlpha = alpha;

  // 1. Soft translucent creamy-white motion stream ribbon connecting tilted rim to open mouth
  const grad = c.createLinearGradient(sx, sy, mx, my);
  grad.addColorStop(0, 'rgba(255, 253, 248, 0.92)');
  grad.addColorStop(0.55, 'rgba(255, 251, 242, 0.78)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.25)');
  c.strokeStyle = grad;
  c.lineWidth = 4.2;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(sx, sy);
  c.quadraticCurveTo((sx + mx) * 0.5 - 1.5, Math.min(sy, my) - 3.0, mx, my);
  c.stroke();

  // 2. Delicate cel-shaded fluffy white rice clumps & tiny warm-shaded grains moving along the arc
  const count = 9;
  for (let i = 0; i < count; i++) {
    const f = ((time * 5.6 + i / count) % 1);
    const gx = quadBez(sx + (i % 3 - 1) * 1.6, (sx + mx) * 0.5 - 1.5 + (i % 2 ? 1.2 : -1.2), mx, f);
    const gy = quadBez(sy, Math.min(sy, my) - 3.6, my, f);
    const ang = -0.55 + (i % 4) * 0.28;
    const sz = (1.15 - f * 0.35) * (i % 2 === 0 ? 1.0 : 0.78);

    c.save();
    c.translate(gx, gy);
    c.rotate(ang);
    // Soft warm-cream underside shadow matching anime rice mounds
    c.fillStyle = '#e7dfd4';
    c.beginPath();
    c.ellipse(0.2, 0.35, 1.55 * sz, 0.95 * sz, 0, 0, Math.PI * 2);
    c.fill();
    // Crisp pure white rice kernel highlight
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.ellipse(0, 0, 1.45 * sz, 0.88 * sz, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // 3. Cute little anime happy-eating sparkle twinkles near mouth
  const tw = 0.5 + 0.5 * Math.sin(time * 18);
  c.fillStyle = `rgba(255, 248, 210, ${0.55 + 0.4 * tw})`;
  for (const [dx, dy, r] of [[-2.5, -4.5, 2.2], [4.5, -2.0, 1.7]]) {
    const rr = r * (0.7 + 0.4 * tw);
    c.beginPath();
    c.moveTo(mx + dx, my + dy - rr);
    c.quadraticCurveTo(mx + dx, my + dy, mx + dx + rr, my + dy);
    c.quadraticCurveTo(mx + dx, my + dy, mx + dx, my + dy + rr);
    c.quadraticCurveTo(mx + dx, my + dy, mx + dx - rr, my + dy);
    c.quadraticCurveTo(mx + dx, my + dy, mx + dx, my + dy - rr);
    c.fill();
  }
  c.restore();
}

/** Crisp smooth HD comic metallic clang burst when patting the empty silver basin */
function drawBasinPatClangHd(c, pose) {
  if (!pose.patFlash || pose.patFlash <= 0.05) return;
  const cx = pose.basinX - 4.5, cy = pose.basinY - 1.5;
  const r = 5.5 + pose.patFlash * 9.5;
  c.save();
  c.globalAlpha = Math.min(1, pose.patFlash * 1.25);
  c.strokeStyle = '#fde047';
  c.lineWidth = 1.9;
  c.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - 0.35;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * (r * 0.40), cy + Math.sin(a) * (r * 0.40));
    c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    c.stroke();
  }
  const grad = c.createRadialGradient(cx, cy, 0.5, cx, cy, r * 0.65);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.5, 'rgba(254, 240, 138, 0.78)');
  grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
  c.fillStyle = grad;
  c.beginPath();
  c.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/**
 * Draw the Bespoke 3/4 Right-Facing Multi-Bone HD Spine2D Character Rig
 */
export function drawWhaleV2Rig(ctx, parts, opts) {
  const { pose, time = 0 } = opts;

  return drawHdRig(ctx, (c) => {
    const px = pose.pelvisX || 0;
    const py = -15.5 + (pose.pelvisDrop || 0);

    // =========================================================================
    // LAYER 1: BACK ATTACHMENTS (Seamless 2-Segment Whale Tail, Back Hair, Far Arm Behind Torso)
    // =========================================================================
    c.save();
    c.translate(px, py);
    c.rotate(pose.bodyLean || 0);

    // Seamless 2-Segment Plump Blue Whale Tail (tail_fin tucked cleanly UNDER tail_base overlap tip!)
    c.save();
    c.translate(-4.5, -5.0);
    c.rotate(pose.tailBaseRot || 0);
    c.save();
    c.translate(TAIL_JOINT_DX, TAIL_JOINT_DY);
    c.rotate(pose.tailFinRot || 0);
    drawHdPart(c, parts.tail_fin, 0, 0, 0, ...P.tail_fin, 1, 1, HD_SCALE);
    c.restore();
    drawHdPart(c, parts.tail_base, 0, 0, 0, ...P.tail_base, 1, 1, HD_SCALE);
    c.restore();

    // Flowing 3/4 Gradient Blue Back Hair
    c.save();
    c.translate(-1.5, -38.5);
    c.rotate(pose.hairRot || 0);
    drawHdPart(c, parts.hair_back, 0, 0, 0, ...P.hair_back, 1, 1, HD_SCALE);
    c.restore();

    // Far Arm Behind Torso (idle hanging arm OR holding upper sleeve tucked cleanly behind torso & basin!)
    if (pose.armStyle === 'relaxed') {
      drawHdPart(
        c, parts.arm_far_idle,
        7.0, -33.5,
        pose.armIdleFarRot || 0,
        ...P.arm_far_idle, 1, 1, HD_SCALE
      );
    } else {
      // Drawn strictly BEHIND torso/basin/rice — NEVER blocks white rice mountain or right eye!
      drawHdPart(
        c, parts.arm_far_hold_sleeve,
        10.2, -31.8,
        pose.farSleeveRot || 0,
        ...P.arm_far_hold_sleeve, 1, 1, HD_SCALE
      );
    }

    c.restore();

    // =========================================================================
    // LAYER 2: GROUNDED ANKLE-PINNED 3/4 LEGS (Natural Weight-Shift & Breath Spring!)
    // Shoes stay 100% pinned on GROUND Y when standing; upper thighs stay locked to (pelvisX, pelvisDrop)!
    // =========================================================================
    const pinned = pose.legLockGround !== false && (pose.liftY || 0) < 0.5;
    const drop = pose.pelvisDrop || 0;
    // Exact hip-to-sole vertical sync (leg height ~25 logical units) with subtle volume-preserving width cushion
    const springSy = pinned ? clamp(1.0 - drop / 26.0, 0.93, 1.04) : (pose.legScaleY || 1.0);
    const springSx = pinned ? clamp(1.0 + drop / 80.0, 0.98, 1.03) : 1.0;
    // Exact ankle-pinned lean angle so thigh tops follow pelvisX seamlessly while shoes NEVER slide!
    const swayRot = pinned ? Math.atan2(px, 21.0) : 0;
    const footBaseX = pinned ? 0 : px;

    drawHdPart(
      c, parts.leg_far,
      footBaseX + 4.9, -1.25 - (pose.legFarLift || 0),
      swayRot + (pose.legFarRot || 0),
      ...P.leg_far, springSx, springSy, HD_SCALE
    );
    drawHdPart(
      c, parts.leg_near,
      footBaseX - 5.1, 0.0 - (pose.legNearLift || 0),
      swayRot + (pose.legNearRot || 0),
      ...P.leg_near, springSx, springSy, HD_SCALE
    );

    // =========================================================================
    // LAYER 3: 3/4 TORSO, HEAD, SINGLE BASIN, RICE & FOREGROUND 2-BONE NEAR ARM
    // =========================================================================
    c.save();
    c.translate(px, py);
    c.rotate(pose.bodyLean || 0);

    // 3/4 Victorian Navy Maid Dress + Whale Apron + Back White Ribbon
    drawHdPart(c, parts.torso_dress, 0, 0, 0, ...P.torso_dress, 1, 1, HD_SCALE);

    // 3/4 Right-Facing Expressive Head
    c.save();
    c.translate(0.0, -33.5 + (pose.headOffY || 0));
    c.rotate(pose.headRot || 0);
    if ((pose.headScaleX && pose.headScaleX !== 1) || (pose.headScaleY && pose.headScaleY !== 1)) {
      c.scale(pose.headScaleX || 1, pose.headScaleY || 1);
    }
    const headImg =
      pose.expr === 'blink_half'   ? parts.head_blink_half :
      pose.expr === 'blink_closed' ? parts.head_blink_closed :
      pose.expr === 'happy'        ? parts.head_happy :
      pose.expr === 'gulp'         ? parts.head_gulp :
      pose.expr === 'puff'         ? parts.head_puff :
      parts.head_idle;

    // When silver pot-lid is worn snugly on head, tuck headband & ahoge neatly inside the dome!
    const hatSeated = pose.basinPlace === 'hat' && (pose.basinHatOffY || 0) > -6;
    if (hatSeated) {
      c.save();
      c.beginPath();
      c.rect(-60, -24.5 + (pose.basinHatOffY || 0), 120, 90);
      c.clip();
      drawHdPart(c, headImg, 0, 0, 0, ...P.head, 1, 1, HD_SCALE);
      c.restore();
    } else {
      drawHdPart(c, headImg, 0, 0, 0, ...P.head, 1, 1, HD_SCALE);
    }

    // SINGLE BASIN ON HEAD (ONLY when basinPlace === 'hat')
    if (pose.basinPlace === 'hat') {
      drawHdPart(
        c, parts.basin_hat,
        -0.5, -21.5 + (pose.basinHatOffY || 0),
        pose.basinRot || 0,
        ...P.basin_hat, 1.0, 1.0, HD_SCALE
      );
    }
    c.restore();

    // Near Arm in RELAXED IDLE (natural graceful hanging sleeve along left skirt)
    if (pose.armStyle === 'relaxed') {
      drawHdPart(
        c, parts.arm_near_idle,
        -7.5, -33.0,
        pose.armIdleNearRot || 0,
        ...P.arm_near_idle, 1, 1, HD_SCALE
      );
    }

    // SINGLE BASIN IN HANDS (ONLY when basinPlace === 'hands')
    if (pose.basinPlace === 'hands') {
      const bx = pose.basinX;
      const by = pose.basinY + 15.5;
      c.save();
      c.translate(bx, by);
      c.rotate(pose.basinRot || 0);
      // 1. Interior back metallic rim
      drawHdPart(c, parts.basin_back, 0, 0, 0, ...P.basin_upright, 1, 1, HD_SCALE);
      // 2. Independent white rice layer nested inside bowl
      if (pose.riceTier > 0) {
        const riceImg =
          pose.riceTier === 1 ? parts.rice_tier_1 :
          pose.riceTier === 2 ? parts.rice_tier_2 :
          parts.rice_tier_3;
        drawHdPart(
          c, riceImg,
          0, -1.0 + (pose.riceOffY || 0),
          0, ...P.rice,
          pose.riceScaleX || 1, pose.riceScaleY || 1,
          HD_SCALE
        );
      }
      // 3. Gleaming front silver bowl wall
      drawHdPart(c, parts.basin_front, 0, 0, 0, ...P.basin_upright, 1, 1, HD_SCALE);
      // 4. ONLY dainty far hand & curved lace cuff wrapping cleanly AROUND outer right bowl contour!
      if (pose.showFarHandOnBasin) {
        drawHdPart(
          c, parts.arm_far_hold_hand,
          12.2, 2.2,
          0,
          ...P.arm_far_hold_hand, 1, 1, HD_SCALE
        );
      }
      c.restore();

      // Soft cel-shaded anime rice stream pouring cleanly from chin-level tilted rim into open mouth
      if (pose.pouringGrains > 0.05) {
        drawAnimePouringRiceHd(c, { ...pose, basinY: by }, time);
      }
      // Crisp comic golden clang burst on empty-basin slap pat
      if (pose.patFlash > 0.05) {
        drawBasinPatClangHd(c, { ...pose, basinY: by });
      }
    }

    // TRUE 2-BONE ARTICULATED NEAR ARM (Shoulder -> Elbow -> Forearm & Dainty Hand!)
    if (pose.armStyle === 'hold') {
      const shX = -7.6 + (pose.nearShDx || 0);
      const shY = -30.2 + (pose.nearShDy || 0);
      c.save();
      c.translate(shX, shY);
      c.rotate(pose.nearUpperRot || 0);
      // Upper puff sleeve
      drawHdPart(c, parts.arm_near_upper, 0, 0, 0, ...P.arm_near_upper, 1, 1, HD_SCALE);
      // Elbow child bone -> Forearm sleeve + lace cuff + dainty hand!
      c.translate(NEAR_ELBOW_DX, NEAR_ELBOW_DY);
      c.rotate(pose.nearForearmRot || 0);
      drawHdPart(c, parts.arm_near_forearm, 0, 0, 0, ...P.arm_near_forearm, 1, 1, HD_SCALE);
      c.restore();
    }

    c.restore();
  }, {
    ...opts,
    y: opts.y - (pose.liftY || 0) * (opts.unitScale || 1),
  });
}
