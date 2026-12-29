// nice -n 19 node sim/check-casual.cjs > /tmp/ace-casual.jsonl
// 串行，同种子配对。轻度玩家只比较面板攻击最高的四人，不看牌库和未来商店。
'use strict';
const { loadGame, checkDrift } = require('./lib/loadGame');
const { SimRun } = require('./lib/flow');
const { HeuristicAI, arrangements } = require('./lib/ai');
const { setTimeout: rest } = require('node:timers/promises');
class Casual extends HeuristicAI {
  chooseGreedy(sim) {
    const b = sim.battle;
    const top = b.hand.filter(h => h.uid !== b.disarmedUid).sort((x,y) => y.atk-x.atk).slice(0,4);
    let best = null;
    for (const slots of arrangements(top,b.slot3Locked ? 2 : 3,false)) {
      const fc = sim.E.forecast(b,slots,b.hand.filter(h=>!slots.includes(h)));
      const score = fc.directDmg + fc.poisonEndDmg + fc.shieldTotal * 0.01;
      if (!best || score > best.score) best = {type:'strike',slots,score};
    }
    return best;
  }
}
async function main(){
  if (!checkDrift().ok) throw Error('请先核对模拟器与游戏流程');
  const G = loadGame({});
  const themes = ['discard','frost','poison'];
  for (let seed=8100;seed<8142;seed++){
    for (const h of G.HEROES) {
      for (const openingSwap of [false,true]){
        G.reseed(seed);
        const sim = new SimRun(G,{heroId:h.id,themes,ascension:0,ads:false,_seed:seed});
        const r = sim.play(new Casual({level:'novice',openingSwap}));
        const last = r.waves.at(-1);
        if (!last || !Number.isFinite(r.peakHit) || r.partial || r.won !== (r.wavesCleared === 8)) throw Error(h.id+' '+seed);
        console.log(JSON.stringify({seed,hero:h.name,openingSwap,themes:r.themes,clear:r.wavesCleared,stage:last.stage,cap:!!last.capHit,
          hp:last.hpStart,gold:r.gold,peak:r.peakHit,turns:r.waves.reduce((n,w)=>n+w.rounds,0),swaps:r.waves.reduce((n,w)=>n+w.discards,0)}));
      }
      await rest(30);
    }
  }
}
main().catch(e=>{console.error(e);process.exitCode=1});
