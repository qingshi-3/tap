// Regression checks for the battle HUD, hand node lifetime and gauge pause.
'use strict';
const assert = require('node:assert/strict');
module.exports = async function controls(page, measure) {
  await page.evaluate(()=>{
    const a=MT.app;
    Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true});
    a.startNewRun('hero_01',true);
  });
  await page.waitForFunction(()=>MT.app.battle && !MT.app.busy);
  const first=page.locator('#bt-cards-row .v14-card').first();
  await measure('无换牌次数时重开详情',async()=>{
    await page.evaluate(()=>{
      const a=MT.app;
      a.battle.discardsLeft=0;
      a.syncBattleUI();
      window.unchanged=document.querySelector('#bt-cards-row .v14-card:last-child');
    });
    for(let i=0;i<2;i++){
      await first.tap();
      await page.locator('#v14-card-tip').waitFor({state:'visible'});
      assert(await first.evaluate(el=>el.classList.contains('selected-card')));
      if(i===0)await page.keyboard.press('Escape');
      else await page.tap('#v14-card-tip');
      await page.locator('#v14-card-tip').waitFor({state:'hidden'});
      assert(await first.evaluate(el=>!el.classList.contains('selected-card')));
    }
    assert(await page.evaluate(()=>window.unchanged===document.querySelector('#bt-cards-row .v14-card:last-child')));
  });
  const pulses=await measure('前哨标识、行动节奏与连续受击',()=>page.evaluate(async()=>{
    const a=MT.app;
    const bar=document.querySelector('#battle-top-bar .bt-sq-bar-wrap');
    const wave=document.getElementById('bt-wave-text');
    const round=document.getElementById('bt-round-text');
    const pips=document.getElementById('bt-wave-pips');
    const initial=[wave.textContent,round.innerHTML],first=pips.firstChild;
    const snap=a.snapshotBattleHud(),hooks=a.makePlayEventHooks(snap);
    const hits=[];
    bar.addEventListener('animationstart',e=>{
      if(e.target===bar&&e.animationName.startsWith('v15-hp-bar-hit'))hits.push(e.animationName);
    });
    for(let i=1;i<=3;i++){
      hooks.onBossDamage(1,true);
      hooks.onSquadDamage({hpLost:1,blocked:0});
      await new Promise(done=>setTimeout(done,115));
      if(wave.textContent!==initial[0] || round.innerHTML!==initial[1] || first!==pips.firstChild)
        throw Error('战斗快照导致章节或行动节奏变化');
      if(!document.querySelector('#bt-boss-hp-text').textContent.startsWith(String(snap.bossHp)+' /'))
        throw Error('逐次受击血量显示错误');
    }
    a.syncBattleHudOnly();
    return {wave:wave.textContent,hits,active:!!a._bladeGaugeUi?.rafId};
  }));
  assert(pulses.wave.includes('前哨') && pulses.active && pulses.hits.length===3, JSON.stringify(pulses));
  await measure('返回首页再续局',async()=>{
    await page.tap('#btn-bt-home');
    await page.tap('#player-confirm-ok');
    await page.locator('#title-screen-view').waitFor({state:'visible'});
    assert(await page.evaluate(()=>!MT.app._bladeGaugeUi.rafId && !!MT.app.meta.data.activeRun));
    await page.tap('#btn-title-resume');
    await page.waitForFunction(()=>MT.app.battleStage.running && MT.app._bladeGaugeUi?.rafId && !MT.app.busy);
    assert(await page.evaluate(()=>MT.app.battle.round===1 && MT.app.run.hero.id==='hero_01'));
  });
  return pulses;
};
