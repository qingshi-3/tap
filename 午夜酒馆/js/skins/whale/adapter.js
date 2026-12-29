// Source for the lazy classic-script chunk. Keep the approved rig and FX modules intact.
// Regenerate with node tools/build-whale.cjs after editing this directory.
import { WHALE_V2_PART_NAMES, computeWhaleV2Pose, drawWhaleV2Rig } from './whale-rig-v2.js';
import { riceCharge } from './rice-flight.js';
import { WhaleVfxEngine } from './whale-vfx.js';

const clampEnergy = n => Math.min(100, Math.max(0, Number(n) || 0));
const duration = [0, 2.35, 2.55, 2.95];

function createRigAdapter(parts) {
  let time = 0, active = null, energy = 0, queued = 0;
  function start(mode, seconds, level = 1) {
    active = { mode, p: 0, duration: seconds, level, burstStartEnergy: energy };
  }
  function equip() { start('equip', .45); }
  function unequip() { start('unequip', .4); }
  function setEnergy(next) {
    next = clampEnergy(next);
    if (active?.mode === 'burst') { queued = next; return; }
    const before = energy;
    energy = next;
    if (!before && energy) equip();
    else if (before && !energy) unequip();
  }
  function burst(level, initial = energy) {
    level = Math.min(3, Math.max(1, level | 0));
    queued = 0;
    energy = clampEnergy(initial);
    start('burst', duration[level], level);
  }
  function update(dt) {
    time += dt;
    if (!active) return;
    const a = active;
    a.p = Math.min(1, a.p + dt / a.duration);
    if (a.mode === 'burst') {
      const remaining = Math.min(1, Math.max(0, 1 - (a.p - .13) / (.25 * .86)));
      energy = remaining <= .03 ? 0 : a.burstStartEnergy * remaining;
    }
    if (a.p === 1) {
      active = null;
      if (a.mode === 'burst') setEnergy(queued);
    }
  }
  function getPose() {
    return computeWhaleV2Pose(time, {
      energy, mode: active?.mode, p: active?.p, burstId: 'hit'+(active?.level || 1),
      burstStartEnergy: active?.burstStartEnergy
    });
  }
  function draw(ctx, opts) {
    drawWhaleV2Rig(ctx, parts, { ...opts, time, pose:getPose() });
  }
  return { computePose:computeWhaleV2Pose, draw, equip, unequip, burst, update,
    getPose, setEnergy, get energy(){return energy;}, get active(){return active;} };
}

class WhaleEffects extends WhaleVfxEngine {
  setSprites(sprites) { this.setWhaleSprites(sprites); }
  triggerBurstVfx(level, x, y, target, ground) {
    if (level >= 3) this.triggerMegaWhale(x,y,target,ground);
    else if (level === 2) this.triggerBigWhale(x,y,target,ground);
    else this.triggerSmallWhale(x,y,target,ground);
  }
}

window.MT.Skins.registerModule('hero_01_whale', {
  partNames: WHALE_V2_PART_NAMES,
  chargeFx: riceCharge,
  createRigAdapter,
  createVfxEngine: (w, h, parts) => new WhaleEffects(w, h, parts)
});
