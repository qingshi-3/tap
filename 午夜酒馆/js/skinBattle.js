// Hero cosmetics use the same clock as the stage. Only the event player updates damage and HUD.
(function (MT) {
  'use strict';

  const VW = 1160, VH = 290, floor = VH - 38;
  const clamp = x => Math.min(1, Math.max(0, x));
  const ramp = (p, a, b) => {
    const t = clamp((p-a)/(b-a));
    return t*t*(3-2*t);
  };

  class SkinBattle {
    constructor(stage, hero, width, ground, bossX, previewSkin = null, homeX = 92) {
      this.stage = stage;
      this.id = hero.id;
      this.every = hero.evoFx?.bladeEvery || 3;
      this.count = 0;
      this.ground = ground;
      // Keep square pixels, center-crop the VFX plane and anchor its waterline to the bridge.
      this.scale = ground/floor;
      this.left = (width-VW*this.scale)/2;
      this.home = (homeX-this.left)/this.scale;
      this.bossX = (bossX-this.left)/this.scale;
      this.onImpact = () => this.impact();
      if (previewSkin) {
        try { this.activate(previewSkin); } catch (_) { this.release(); }
        return;
      }
      this.change = e => {
        if (e.detail?.heroId === this.id) this.refresh();
      };
      window.addEventListener('mt-skin-change', this.change);
      this.refresh();
    }

    get active() { return !!(this.shot || this.rig?.active || this.afterglow > 0); }
    get equipped() { return !!this.rig; }
    get plateAlpha() {
      if (!this.shot?.fired) return 1;
      const p = this.rig?.active?.p || 0;
      return 1-ramp(p,.64,.69)*(1-ramp(p,.88,.98));
    }
    get recovery() {
      const a = this.rig?.active;
      return a?.mode === 'burst' ? Math.max(0, (1-a.p)*a.duration) + .02 : 0;
    }

    activate(skin) {
      if (skin?.battle?.renderMode !== 'hd_spine2d') return;
      const surface = MT.createFxSurface('skin-actor', 400, 440);
      if (!surface) return;
      this.surface = surface;
      this.skin = skin;
      this.rig = skin.battle.createRigAdapter();
      this.vfx = skin.battle.createVfxEngine(VW,VH);
      this.rig.setEnergy(this.energy());
      if (this.stage.skinBattle === this) this.stage.onChargeSkinChange?.();
    }

    refresh() {
      if (this.shot) { this.refreshAfter = true; return; }
      this.release();
      const ticket = this.ticket = {};
      try {
        const id = MT.Skins.selected(this.id);
        if (!id || id === this.id + '_default') return;
        const activate = skin => {
          if (this.ticket !== ticket || !this.stage || MT.Skins.selected(this.id) !== id) return;
          this.activate(skin);
        };
        const ready = MT.Skins.resolve(this.id);
        if (ready?.battle?.renderMode === 'hd_spine2d') activate(ready);
        else MT.Skins.load(id).then(activate).catch(() => {
          if (this.ticket === ticket) this.release();
        });
      } catch (_) { this.release(); }
    }

    release() {
      this.ticket = null;
      this.shot?.resolve(false);
      this.shot = null;
      this.afterglow = 0;
      this.refreshAfter = false;
      try { this.vfx?.clear(); } catch (_) {}
      const hadGauge = this.skin?.battle.chargeFx;
      this.surface = this.skin = this.rig = this.vfx = null;
      if (hadGauge && this.stage?.skinBattle === this) this.stage.onChargeSkinChange?.();
    }

    stop() {
      if (this.change) window.removeEventListener('mt-skin-change', this.change);
      this.stage = null;
      this.release();
    }

    energy() { return this.skin.hooks?.energy?.(this.count, this.every) ?? 0; }

    sync(state) {
      const before = this.every;
      this.every = state.heroPassive?.evoFx?.bladeEvery || before;
      // HUD playback snapshots intentionally omit bladeCount. They must not reset a partial charge.
      if (!this.shot) this.charge(state.bladeCount ?? this.count, before !== this.every);
    }

    charge(count, refresh = false) {
      count = Math.max(0, count || 0);
      if (this.count === count && !refresh) return;
      this.count = count;
      this.changed = this.stage.time;
      if (!this.rig) return;
      try { this.rig.setEnergy(this.energy()); }
      catch (_) { this.release(); }
    }

    // Resolve on the whale's actual contact, not a wall-time estimate. A dropped adapter or
    // missing impact returns control to the original slash path. stop() also drains this promise.
    playSlash(ev, onContact, onConsume) {
      if (!this.rig || this.shot) return null;
      const level = Math.min(3, Math.max(1, ev.idx || 1));
      try {
        const energy = this.energy() || 100;
        if (!this.rig.energy) this.rig.setEnergy(energy);
        // Give the last rice tier a short readable hold, including a direct preview slash.
        const hold = Math.max(0, .20-(this.stage.time-(this.changed ?? this.stage.time)));
        return new Promise(resolve => {
          this.shot = {level, energy, hold, resolve, onContact, onConsume, elapsed:0, remaining:ev.bladeCountAfter || 0};
        });
      } catch (_) { this.release(); return null; }
    }

    impact() {
      const shot = this.shot;
      if (!shot?.fired || shot.hit) return;
      shot.hit = true;
      const stage = this.stage, boss = stage.boss, n = shot.level;
      if (boss) {
        boss.knockX = Math.max(boss.knockX || 0, 20+n*6);
        boss.flash = .18;
        boss.squashX = .84;
        boss.squashY = 1.16;
      }
      stage.triggerHitImpact?.({ hitstop:.06+n*.025, shakeAmp:6.5+n*2.2, shakeDur:.16, target:'boss' });
      shot.resolve(true);
      shot.onContact?.(n);
    }

    update(dt) {
      if (!this.rig) return;
      // Small steps preserve threshold order at high combat speeds and on low-refresh displays.
      const steps = this.shot || this.afterglow > 0 ? Math.max(1, Math.ceil(dt*60)) : 1;
      try {
        for (let i=0; i<steps && this.rig; ++i) this.step(dt/steps);
      } catch (_) { this.release(); }
    }

    step(dt) {
      const shot = this.shot;
      if (shot) {
        shot.elapsed += dt;
        if (shot.elapsed > 4.25) { this.release(); return; }
        if (!shot.started && shot.elapsed >= shot.hold && !this.rig.active) {
          this.rig.burst(shot.level,shot.energy);
          shot.started = true;
          this.count = shot.remaining;
        }
      }
      this.rig.update(dt);
      if (this.afterglow > 0) {
        this.afterglow = Math.max(0,this.afterglow-dt);
        this.vfx.update(dt,this.onImpact);
      }
      if (!shot?.started) return;
      const active = this.rig.active;
      if (active?.mode !== 'burst') {
        if (!shot.hit) { this.release(); return; }
        this.shot = null;
        if (this.refreshAfter) this.refresh();
        else if (this.count) this.rig.setEnergy(this.energy());
        return;
      }
      const p = active.p;
      if (!shot.ate && p >= .40) {
        shot.ate = true;
        shot.onConsume?.();
        this.afterglow = 1;
        this.vfx.triggerEatSparkles(this.heroX(),floor);
      }
      if (!shot.fired && p >= .64) {
        shot.fired = true;
        this.afterglow = 2;
        this.vfx.triggerBurstVfx(shot.level,this.heroX(),floor,this.bossX,floor);
      }
    }

    heroX() {
      const a = this.rig.active;
      if (a?.mode !== 'burst') return this.home;
      // The rearmost squad member stands at x=225. Keep the surge inside the left margin.
      return this.home + (4*ramp(a.p,0,.18)+10*ramp(a.p,.52,.68))*(1-ramp(a.p,.86,1));
    }

    drawVfx(ctx, front) {
      if (!this.vfx || this.afterglow <= 0) return;
      ctx.save();
      try {
        ctx.translate(this.left,0);
        ctx.scale(this.scale,this.scale);
        ctx.imageSmoothingEnabled = false;
        if (front) {
          ctx.globalAlpha *= clamp(this.afterglow/.2);
          this.vfx.drawFront(ctx);
        } else this.vfx.drawBackDim(ctx);
      } catch (_) { this.release(); }
      finally { ctx.restore(); }
    }

    drawActor(ctx) {
      if (!this.rig || this.stage.choreo?.active) return;
      ctx.save();
      try {
        // Only supersample the articulated hero. The battle and its pixel layers keep their budgets.
        const {canvas,ctx:g} = this.surface;
        g.setTransform(2,0,0,2,0,0);
        g.clearRect(0,0,200,220);
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';
        this.rig.draw(g,{x:100,y:206,unitScale:1.55,facing:1,drawShadow:true,groundY:206});
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(canvas,this.left+this.heroX()*this.scale-100,this.ground-208,200,220);
      } catch (_) { this.release(); }
      finally { ctx.restore(); }
    }
  }

  MT.SkinBattle = SkinBattle;
})(window.MT);
