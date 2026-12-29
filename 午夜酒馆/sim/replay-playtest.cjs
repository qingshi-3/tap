// 2026-12-12 的关键选择回放。nice -n 19 node sim/replay-playtest.cjs [局号] [首招序号]
// 序号从 1 开始。战斗输入按 1→3 号位列出手牌序号。其它输入按当时展示的选项排序。
// s 开启预选换牌，d 更看重生存，g 不留利息，p/x 提高/降低招募偏好，a 当次尝试主动技。
// 遇到新决策就停下，避免为原试玩补写选择。
'use strict';
const { loadGame, checkDrift } = require('./lib/loadGame');
const { SimRun } = require('./lib/flow');
const { HeuristicAI, arrangements } = require('./lib/ai');
const themes = [
  'discard frost poison', 'discard hand poison', 'frost poison hand', 'blood summon discard',
  'dice hand frost', 'summon blood hand', 'discard frost blood', 'discard dice hand'
];
// 主将、流派组、首手、首招、后续进化和第四章首领首手（如抵达）。
const cases = [
  [1,0,'231 1 3 563 3'], [1,0,'235g 3 1 546s'], [2,0,'132d 1 1 132s'],
  [5,2,'413sp 2 1 41'], [4,1,'514 4 3'], [6,5,'123s 3 2 325 2'],
  [7,2,'125ad 1 1 126s 2'], [3,0,'235sp 2 1 632g'], [8,6,'134sx 2 1 523g'],
  [9,1,'513x 3 1 345a 1'], [10,3,'416s 4 1 2 1 214 3 2 1 1'], [11,3,'123ds 2'],
  [12,4,'312as 2 1 415a'], [3,1,'523sxg 4 3 376 2'], [2,2,'645sd 3 2 523 2'],
  [1,7,'612sx 4 1 431 1'], [11,6,'241sxd 2 1 134 1'], [12,7,'653asx 4 2 413a'],
  [8,0,'256s 2 2 341 2'], [1,0,'126sg 4 1 412 2']
];

class Pilot extends HeuristicAI {
  chooseGreedy(sim) {
    const b = sim.battle;
    const hand = b.hand.filter(h => h.uid !== b.disarmedUid);
    let best;
    for (const slots of arrangements(hand, b.slot3Locked ? 2 : 3, false)) {
      const fc = sim.E.forecast(b, slots, b.hand.filter(h => !slots.includes(h)));
      const score = fc.directDmg + fc.poisonEndDmg - (fc.incomingLost || 0) * (this.p.safe ? 5 : 0);
      if (!best || score > best.score) best = { type: 'strike', slots, score };
    }
    return best;
  }
}

function replay(index, recruit) {
  const [hero, theme, script] = cases[index];
  const answers = script.split(' ');
  if (recruit) answers[1] = recruit;
  const seed = 9200 + index;
  const G = loadGame({});
  G.reseed(seed);
  const sim = new SimRun(G, {heroId: 'hero_' + String(hero).padStart(2,'0'),
    themes: themes[theme].split(' '), _seed: seed, ads: false, ascension: 0});
  sim.waveStats = [];
  sim.startNewRun();
  const r = sim.run;
  const ai = new Pilot({level:'novice', openingSwap:false});
  const log = [index + 1, r.hero.name];
  for (let n = 0; n < 16; n++) {
    sim.phaseSeed(1);
    sim.startWaveBattle(r.wave, r.stage);
    const b = sim.battle;
    let state = 'continue';
    if (n === 0 || n === 7) {
      const answer = answers.shift();
      if (!answer) return [...log, '抵达第四章首领，待排阵'];
      if (answer.includes('s')) ai.p.openingSwap = true;
      if (answer.includes('d')) ai.p.safe = true;
      if (answer.includes('g')) ai.p.goldReserve = 0;
      if (answer.includes('p')) ai.p.heroPackValue = 9;
      if (answer.includes('x')) ai.p.heroPackValue = 2;
      if (answer.includes('a') && sim.E.heroSkillInfo(b)?.enabled) sim.E.heroSkillClick(b);
      const slots = answer.match(/\d/g).map(x => b.hand[Number(x)-1]);
      if (slots.some(h => !h || h.uid === b.disarmedUid) || new Set(slots).size !== slots.length ||
          slots.length > (b.slot3Locked ? 2 : 3)) throw Error('阵容已变化 ' + answer);
      while (slots.length < 3) slots.push(null);
      log.push(slots.map(h => h?.shortName || '空').join('→'));
      state = sim.strike(slots);
    }
    let guard = 0;
    while (state === 'continue') {
      if (++guard > 80) throw Error('战斗超限 ' + seed);
      const a = ai.chooseBattleAction(sim);
      state = a.type === 'discard' ? sim.discard(a.uids) : sim.strike(a.slots);
    }
    if (state === 'lose' || state === 'cleared') {
      const result = state === 'lose' ? '败于'+b.wave+(b.isOutpost?'前哨':'首领') : '全通';
      return [...log, result, '余血'+b.squadHp, '敌余'+b.bossHp, '峰'+r.peakHit, '余'+r.gold+'G'];
    }
    const stage = r.lastClearedStage === 'boss' ? G.META.heroEvoStageAfter(r.hero.id,b.wave) : 0;
    if (stage) {
      if (!answers.length) return [...log, '打过第'+b.wave+'章，待进化', '余血'+r.squadHp];
      const choice = Number(answers.shift()) - 1;
      sim.phaseSeed(2);
      sim.heroEvolutionStep(stage, {chooseEvolution: (_, options) => {
        if (!options[choice]) throw Error('进化选项已变化 ' + seed);
        log.push(options[choice].name);
        return options[choice];
      }});
    }
    sim.phaseSeed(3);
    sim.openShop();
    if (!n) {
      const j = sim.shop.packOffers.findIndex(p => G.D.PACKS.find(x => x.id === p.packId).kind === 'hero');
      const card = sim.openPack(j).instances[Number(answers.shift())-1];
      if (!card) throw Error('招募选项已变化 ' + seed);
      log.push('首招'+card.shortName);
      sim.pickPackHero(card);
    }
    ai.doShop(sim);
  }
  throw Error('缺少结算 ' + seed);
}
if (!checkDrift().ok) throw Error('请先核对模拟器与游戏流程');
const [id, recruit] = process.argv.slice(2);
if (id && !cases[Number(id)-1]) throw Error('局号范围 1 至 20');
if (recruit && !/^[1-4]$/.test(recruit)) throw Error('首招范围 1 至 4');
for (let i = 0; i < cases.length; i++) {
  if (!id || i+1 === Number(id)) console.log(...replay(i, recruit));
}
