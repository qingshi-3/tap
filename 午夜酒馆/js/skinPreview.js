// The wardrobe has its own clock and actor. It never runs a combat simulation or touches the HUD.
(function (MT) {
  'use strict';
  function create(canvas, onEnd) {
    const ctx = canvas.getContext('2d'), home = 145, boss = 510, ground = 222;
    const stage = { time:0, triggerHitImpact(){hit=1;} };
    const bg = MT.getBattleMapImage(MT.BATTLE_MAPS[0].id);
    const kit = MT.app.sprites.initKit(), clip = kit?.unit('f5_earthwalker','idle');
    const gaugeCanvas = document.createElement('canvas');
    const meter = {x:12,y:6,w:144,h:44};
    let gauge, enemy, sheet, preview, skin, action, hit=0, destroyed=false, generation=0, last=0, raf;
    if (clip) kit.image(clip).then(img=>{if(!destroyed) enemy=img;}).catch(()=>{});

    function reset() {
      preview?.stop();
      gauge?.stop();
      gauge = null;
      preview = null;
      action = null;
      hit = 0;
      if (skin?.battle.renderMode==='hd_spine2d') {
        preview = new MT.SkinBattle(stage,{id:skin.heroId},650,ground,boss,skin,home);
        if (preview.equipped) gauge = skin.battle.chargeFx?.mount(gaugeCanvas,{count:0,every:3});
      }
    }

    async function select(id) {
      if (destroyed) return;
      const token = ++generation;
      const next = await MT.Skins.load(id);
      if (token !== generation || !next) return;
      skin = next;
      sheet = null;
      reset();
      const cast = await MT.HeroActors.prepare(skin.heroId);
      if (token === generation) sheet = cast;
    }

    function play(level) {
      if (destroyed || !skin) return;
      if (action) reset();
      action = {level, t:0};
      if (gauge) {
        const fx = skin.battle.chargeFx;
        action.flights = [0,1,2].map(i => {
          const slot = fx.slot(i,3);
          return {sx:boss, sy:ground-50, tx:meter.x+slot.x*meter.w, ty:meter.y+slot.y*meter.h,
            t:-i*.33, dur:fx.duration, ready:i===2, arrived:false};
        });
      } else if (preview?.equipped) {
        preview.charge(level);
        preview.playSlash({idx:level,bladeCountAfter:0},()=>{});
      } else if (skin.heroId==='hero_01') {
        action.slash = MT.vfx.createInstance('pfx_ace_sakura_slash',boss,ground-57,
          {scale:2,fx:{level,hitTimes:[.04,.15,.26].slice(0,level)}});
      }
    }

    function fill(count) {
      gauge.opts.count = count;
      gauge.start();
    }

    function chargePreview(dt) {
      const a = action;
      a.flights.forEach((flight,i) => {
        flight.t += dt;
        if (flight.arrived || flight.t < flight.dur) return;
        flight.arrived = true;
        fill(i+1);
        preview.charge(i+1);
        if (flight.ready) preview.playSlash({idx:a.level},null,()=>fill(0));
      });
    }

    function drawDefault(dt) {
      const a = action, t = a?.t || 0;
      const travel = Math.min(1,Math.max(0,(t-.19)/.22));
      const back = Math.min(1,Math.max(0,(t-.93)/.27));
      const x = home+(boss-130-home)*travel*(1-back);
      ctx.save();
      ctx.translate(x,ground-12*Math.sin(Math.PI*(travel+back)));
      ctx.scale(1.95,1.95);
      MT.HeroActors.draw(ctx,skin.heroId,'hero_slash',back===1 ? 0 : Math.min(t/.82,1),{},sheet);
      ctx.restore();
      if (a && t>=.41) {
        if (t-dt < .45 && t>=.45) hit=1;
        MT.vfx.update(a.slash,dt);
        MT.vfx.draw(ctx,a.slash);
      }
    }

    function paint(dt) {
      stage.time += dt;
      hit = Math.max(0,hit-dt*4.8);
      if (action) action.t += dt;
      if (action?.flights) chargePreview(dt);
      preview?.update(dt);
      ctx.save();
      ctx.setTransform(canvas.width/650,0,0,canvas.height/260,0,0);
      ctx.translate(3*hit*Math.sin(stage.time*135),2*hit*Math.sin(stage.time*93));
      ctx.fillStyle='#10172b';
      ctx.fillRect(-4,-4,658,268);
      if (bg?.naturalWidth) ctx.drawImage(bg,-109,-5,780,438.75);
      preview?.drawVfx(ctx,false);
      if (enemy) {
        const f = kit.frame(clip,stage.time*1000,{loop:true});
        ctx.save();
        ctx.translate(boss+hit*10,ground);
        ctx.scale(-3,3-.25*hit);
        ctx.imageSmoothingEnabled=false;
        if (hit>.65) ctx.filter='brightness(2.5)';
        ctx.drawImage(enemy,f.sx,f.sy,f.width,f.height,-clip.anchorX,-clip.anchorY,f.width,f.height);
        ctx.restore();
      }
      if (preview?.equipped) {
        preview.drawActor(ctx);
        preview.drawVfx(ctx,true);
        if (gauge) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(gaugeCanvas,meter.x,meter.y,meter.w,meter.h);
          for (const f of action?.flights || []) {
            if (f.t < f.dur+.22) skin.battle.chargeFx.draw(ctx,f);
          }
        }
      } else if (skin) drawDefault(dt);
      ctx.restore();
      if (action && !action.flights?.some(f=>!f.arrived) && (preview?.equipped ? !preview.active : action.t>1.8)) {
        action=null;
        onEnd?.();
      }
    }

    function tick(now) {
      if (destroyed) return;
      if (canvas.isConnected && canvas.getClientRects().length && now-last>=(action?0:32)) {
        paint(Math.min(.05,Math.max(0,(now-last)/1000)));
        last=now;
      }
      raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);
    return {select,play,stop:reset,destroy() {
      generation++;
      destroyed=true;
      cancelAnimationFrame(raf);
      preview?.stop();
      gauge?.stop();
      gauge=preview=sheet=enemy=action=skin=null;
    }};
  }
  MT.SkinPreview={create};
})(window.MT);
