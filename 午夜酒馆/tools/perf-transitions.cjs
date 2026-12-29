// Reuse one page so leaked callbacks and images can accumulate across battles.
'use strict';
module.exports = async function transitions(p, measure, cycles) {
  const c = await p.context().newCDPSession(p);
  await p.evaluate(() => {
    const a = MT.app;
    Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true});
    a.transition.play = (_,go) => go();
    a.playDnfAwakeningCutIn = async () => {};
    MT.tips?.clear?.();
    a.startNewRun('hero_01');
    document.querySelector('[data-expedition-id]').click();
  });
  await p.waitForFunction(()=>MT.app.battle?.hand.length && !MT.app.busy);
  await p.evaluate(()=>{
    const r = MT.app.run;
    r.relics = MT.V14_DATA.RELICS.slice(0,12).map(t=>MT.V14_DATA.makeRelicInstance(t));
    window.__originalRun = JSON.stringify(r);
  });
  const rows = [];
  for(let i=1;i<=cycles;i++){
    const row = await p.evaluate(async i=>{
      const a = MT.app, r = a.run, start = performance.now();
      const maps = MT.BATTLE_MAPS, weather = MT.WEATHER_MODES;
      const m = maps[(i-1)%maps.length];
      const scene = {wave:5,mapId:m.id,biome:m.biome,weather:weather[(i-1+Math.floor((i-1)/maps.length))%weather.length]};
      Object.assign(r, JSON.parse(window.__originalRun), {wave:5,chapter:5,stage:'boss',phase:'shop',
        lastClearedStage:'outpost',gold:120,savedPack:null,savedShop:null,squadHp:65,waveScene:scene});
      a.openShop();
      MT.tips?.clear?.();
      const frame = () => new Promise(resolve=>requestAnimationFrame(resolve));
      await frame(); await frame();
      a.rerollShop();
      a.toggleShopLock('goods',0);
      a.toggleShopLock('goods',0);
      await frame(); await frame();
      const shop = performance.now();
      a.startNextWaveBattle();
      await frame(); await frame(); await frame();
      const disk = localStorage.getItem('mt_v14_2_meta_v1');
      if (r.phase!=='battle' || !a.battle?.hand?.length || a.meta._checkpointPending ||
          JSON.parse(disk).activeRun?.runId!==r.runId) throw Error('Invalid battle checkpoint '+i);
      return {i,shopMs:shop-start,battleMs:performance.now()-shop,map:a.battleStage.mapCfg.id,
        weather:a.battleStage.weather,bytes:new Blob([disk]).size};
    },i);
    if(i===1 || i%7===0 || i===cycles){
      await p.waitForTimeout(340);
      await c.send('HeapProfiler.collectGarbage');
      Object.assign(row, await c.send('Runtime.getHeapUsage'), await c.send('Memory.getDOMCounters'),
        await p.evaluate(()=>({canvases:document.querySelectorAll('canvas').length,
          sprites:MT.sprites.duelystImages.size,animations:document.getAnimations().length})));
    }
    rows.push(row);
  }
  return rows;
};
