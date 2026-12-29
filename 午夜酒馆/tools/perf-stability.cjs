// One isolated launch. perf-run repeats with fresh storage, rotating scenes and quality.
'use strict';
const assert = require('node:assert/strict');
module.exports = async function stability(p, measure, cycles, trial) {
  const c = await p.context().newCDPSession(p);
  const details = await p.evaluate(i => {
    const a = MT.app;
    Object.assign(a.meta.data, {tutorialDone:true,tipsOff:true});
    a.transition.play = (_,go) => go();
    a.playDnfAwakeningCutIn = async () => {};
    MT.tips?.clear?.();
    a.startNewRun('hero_01');
    document.querySelector('[data-expedition-id]').click();
    const s = a.battleStage;
    const render = s.render;
    window.__draws = 0;
    s.render = function (...args) { window.__draws++; return render.apply(this,args); };
    const maps = MT.BATTLE_MAPS, weather = MT.WEATHER_MODES;
    const m = maps[i % maps.length];
    s.mapCfg = m;
    s.biome = m.biome;
    s.weather = weather[(i+Math.floor(i/maps.length)) % weather.length];
    MT.getBattleMapImage(m.id);
    return {map:m.id, weather:s.weather, low:MT.perf.low};
  }, trial);
  await p.waitForFunction(id => MT.app.battle?.hand.length && !MT.app.busy &&
    window.__draws>2 && MT.getBattleMapImage(id).naturalWidth>0, details.map);
  const amount = [300,8888,123456789,150,6000000000][trial%5];
  await p.evaluate(num => {
    const s = MT.app.battleStage;
    s.beginScoringTally(400,null,num);
    s._addScoringDamage(num);
  }, amount);
  const freeze = trial%3===0;
  if (freeze) {
    await c.send('Page.setWebLifecycleState',{state:'frozen'});
    await p.waitForTimeout(80);
    await c.send('Page.setWebLifecycleState',{state:'active'});
  }
  const before = await p.evaluate(()=>window.__draws);
  await p.waitForFunction(n => window.__draws>n+5 &&
    (MT.app.battleStage.scoring.totalDmg<1e8 || MT.app.battleStage.scoring.slamTime>=.24),before);
  assert(await p.evaluate(() => {
    const a=MT.app, disk=JSON.parse(localStorage.getItem('mt_v14_2_meta_v1'));
    return !!a.run.runId && a.run.runId===disk.activeRun?.runId && a.battle.hand.length>0 &&
      a.battleStage.running && !document.hidden && !a.meta._checkpointPending;
  }));
  return {...details,trial,freeze,amount};
};
