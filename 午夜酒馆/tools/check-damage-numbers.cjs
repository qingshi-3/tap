'use strict';
const assert = require('node:assert/strict');
global.window = { MT: {V14_DATA:{SLOT_X:[560,360,160]}} };
require('../js/damageNumbers.js');
require('../js/v14Battle.js');
const {DamageNumbers: damage, V14BattleStage} = window.MT;
for (const [n, level, text] of [
  [99,0,'99'],[1000,1,'1000'],[9999,1,'9999'],[10000,2,'1万'],
  [999999,2,'99.99万'],[1000000,3,'100万'],[99999999,3,'9999万'],
  [100000000,4,'1亿'],[645631662,4,'6.45亿'],[6711230860,4,'67.11亿'],
  [26819241680,4,'268.1亿'],[999999999999,4,'9999亿'],[1e12,5,'1万亿']
]) {
  assert.equal(damage.rank(n),level);
  assert.equal(damage.compact(n),text);
}
for (const speed of [1,2,4]) {
  const s=Object.create(V14BattleStage.prototype);
  Object.assign(s,{speed,renderScale:1,popups:[]});
  s.beginScoringTally(1e13);
  // The sixth and seventh hits share a frame. A tally can roll up the damage,
  // but each hit, even repeated equal damage, must retain its own popup.
  const timings = [0, 7, 14, 19, 25, 29, 29, 32];
  for (const renderScale of [1, 0.75]) {
    for (const knife of [false, true]) {
      for (const amounts of [[1260,4680,2540,1920,6840,3270,5130,3800], Array(8).fill(3680)]) {
        const stage = {speed, renderScale, popups:[], boss:{homeX:955}, bossHudOffset:89};
        const hits = [];
        for (let i=0; i<timings.length; i++) {
          const dt = (timings[i] - (timings[i-1] || 0)) / 60;
          for (const p of stage.popups) { p.age+=dt; p.life-=dt; }
          stage.popups = stage.popups.filter(p=>p.life>0);
          const opts = knife ? {rapid:true, knife:true, knifeIndex:i+1, knifeTotal:8,
            sameFrameIdx:i===6?1:0, sameFrameCount:i===5||i===6?2:1} : undefined;
          damage.spawn(stage,amounts[i]*10000,0,'',undefined,opts);
          const hit = stage.popups.find(p=>p.damage && !hits.includes(p));
          assert.ok(hit, 'each hit must create its own number');
          assert.equal(hit.amount,amounts[i]*10000);
          hits.push(hit);
        }
        assert.notEqual(hits[5],hits[6]);
        assert.ok(hits[5].delay < hits[6].delay, 'same-frame hits should enter separately');
        assert.ok(stage.popups.includes(hits[5]) && stage.popups.includes(hits[6]));
        assert.ok(stage.popups.filter(p=>p.damage).length>=4, 'chain collapsed into too few rows');
      }
    }
  }
  const big=26819241680;
  s._addScoringDamage(big);
  damage.spawn(s,big,2);
  for(let i=0;i<30;i++){
    damage.spawn(s,123,0);
    assert.ok(s.popups.length<=5, 'large bursts must bound the number of live popups');
  }
  assert.ok(s.popups.some(p=>p.amount===big && !p.lane),'small hits displaced peak');
  for(let i=0;i<15;i++)s._updateScoring(1/60);
  assert.equal(s.scoring.displayTotal,big);
  s._addScoringDamage(1);
  for(let i=0;i<15;i++)s._updateScoring(1/60);
  assert.equal(s.scoring.displayTotal,big+1);
}
// A resolved hand can cross the top heat threshold before the last real hit.
// Test rapid grouped hits, lingering damage, and the no-preview fallback.
for (const speed of [1, 2, 4]) {
  const stage = Object.create(V14BattleStage.prototype);
  Object.assign(stage, {running:true, speed, renderScale: speed >= 2 ? .75 : 1});
  const contacts = [], ignitions = [];
  window.MT.audio = {
    playHeatIgnite(level) { ignitions.push(level); },
    playScoreSlam() { assert.fail('The visual slam must not play a second impact'); }
  };
  const startSlam = stage._startScoreSlam.bind(stage);
  stage._startScoreSlam = state => {
    startSlam(state);
    contacts.push(state.slamAmount);
  };
  const advance = () => { for (let i=0; i<16; i++) stage._updateScoring(.05); };
  for (const [total, label] of [[61787, '6.17万'], [99999999, '9999万'],
    [100000000, '1亿'], [135367125, '1.35亿'], [1234567890123, '1.23万亿']]) {
    contacts.length = 0;
    ignitions.length = 0;
    stage.beginScoringTally(total, null, total);
    stage._addScoringDamage(total - 3);
    advance();
    assert.equal(stage.scoring.heatLevel, 4);
    assert.deepEqual(contacts, []);
    for (let i=0; i<3; i++) stage._addScoringDamage(1, null, i === 2);
    stage.endScoringTally();
    advance();
    assert.deepEqual(contacts, [total]);
    assert.deepEqual(ignitions, [4]);
    assert.equal(stage.showingScoreGlass, total >= 1e8);
    assert.equal(damage.compact(stage.scoring.displayTotal), label);
    stage._addScoringDamage(1);
    advance();
    assert.equal(stage.scoring.displayTotal, total + 1);
    assert.equal(stage.scoring.slamAmount, total);
    assert.deepEqual(contacts, [total]);
  }
  for (const [amount, linger, count] of [[61787,true,1],[61787,false,0],[12,true,0],[0,true,0]]) {
    contacts.length = 0;
    stage.beginScoringTally(63000);
    stage._addScoringDamage(amount);
    advance();
    stage.endScoringTally({linger});
    advance();
    assert.equal(contacts.length, count);
  }
}
console.log('伤害量级、万亿边界、逐击飘字、同帧同额命中、连击优先级、1× / 2× / 4× 累计值、破表砸落及亿级碎屏分档通过');
