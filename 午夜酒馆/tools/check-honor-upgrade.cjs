// node tools/check-honor-upgrade.cjs [old-dist-js-directory]
// Browser-free. Only in-memory copies of saves and real release scripts are used.
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const current = path.resolve(__dirname, '../js');
const old = process.argv[2] ? path.resolve(process.argv[2]) :
  ['../scratch/release21/build/dist/js','../outputs/Honor/dist/js']
    .map(x => path.resolve(__dirname,x)).find(x => fs.existsSync(path.join(x,'v14Meta.js')));
assert(old, 'Pass a directory of pre-leaderboard release scripts');
const key = 'mt_v14_2_meta_v1';
const copy = x => JSON.parse(JSON.stringify(x));
const noop = () => {};
const node = () => ({append:noop, setAttribute:noop, classList:{add:noop,remove:noop}});
function boot(dir, store) {
  const ctx = vm.createContext({
    console,
    localStorage:{
      getItem:k => store.get(k) ?? null,
      setItem(k,v) {
        if (store.blockWrites) throw new Error('Write denied');
        store.set(k,String(v));
      },
      removeItem:k => store.delete(k)
    },
    document:{createElement:node,getElementById:node}
  });
  ctx.window = ctx;
  const files = ['v14Rng','v14Meta','v14Effects','content.gen','v14Data','v14Engine','expedition','v14Main'];
  if (dir === current) files.unshift('honorRecords');
  for (const f of files) {
    let code = fs.readFileSync(path.join(dir,f+'.js'),'utf8');
    if (f === 'v14Main') code = code.replace(/  window\.addEventListener\('DOMContentLoaded'[\s\S]*$/, 'window.App=V14App; })();');
    vm.runInContext(code,ctx,{filename:path.join(dir,f+'.js')});
  }
  const mt = ctx.MT, meta = mt.V14_META.manager;
  const app = Object.assign(Object.create(ctx.App.prototype), {
    meta, audio:{ensure:noop}, endlessChest:{show:noop,refresh:noop},
    _stopMusterStage:noop, _stopLiveDomPortraits:noop, _closePayoutModal:noop,
    // Stop after restoring the run, before rendering the battle.
    startWaveBattle:noop,openShop:noop
  });
  const sent = [];
  if (dir === current) mt.HonorSync = {schedule:data=>sent.push(mt.HonorRecords.snapshot(data))};
  return {ctx,mt,meta,app,sent, scores:()=>mt.HonorRecords.snapshot(meta.data)};
}
function fixture() {
  const store = new Map();
  const {meta,mt} = boot(old,store);
  const themes = ['hand','frost','discard'];
  const run = {runId:'run_1797601000000_abc', hero:meta.getHero('hero_01'), heroEvolutions:[],
    wave:8,chapter:8,maxWaves:8,stage:'boss',phase:'battle',ascension:5,chaptersCleared:8,
    squadHp:63,squadMaxHp:100,gold:27,poolConsumed:true,adRerollLeft:0,
    encounterSeq:mt.V14_DATA.rollEncounterSeq(8,Math.random,{themes}),roster:mt.V14_DATA.createStarterRoster(themes),activeThemes:themes,relics:[],
    endless:{floor:18,risk:false,seed:100,chestTier:15}};
  Object.assign(meta.data, {orbs:102,shards:7,giftReceipts:['gift-test'],clearedAscensions:[0,1,2,3,4,5],
    unlockedHeroes:['hero_01','hero_02','hero_05'],maxAscensionUnlocked:5,selectedAscension:5,endlessBest:103,
    endlessRecords:[
      {id:'low',heroName:'露西娅',asc:4,floor:103},
      {id:'other',heroName:'克莱尔',asc:5,floor:39},
      {id:run.runId,heroName:run.hero.name,asc:5,floor:17}
    ]});
  meta.saveActiveRun(run);
  const saved = JSON.parse(store.get(key));
  assert.equal(saved.honorRecords,undefined);
  assert.equal(saved.activeRun.gold,27);
  return store;
}
function finishFloor(game) {
  const {app} = game;
  app.resumeSavedRun();
  assert.equal(app.run.endless.floor,18);
  app.battle = {gold:app.run.gold,bossCfg:{name:'Fixture',reward:7},squadHp:50,squadMaxHp:100,hitsLanded:12};
  app.finishEndless(true);
  app.finishEndless(true); // duplicate callback on the same battle
}
async function checkAutomaticUpgrade(base) {
  const store = new Map(base);
  const {ctx,mt} = boot(current,store);
  const events = {}, timers = new Map(), batches = [];
  let serial=0;
  const api = {
    loadCurrentPlayerLeaderboardScore({callback}) {
      callback.onSuccess(batches.length ? {currentUserScore:{user:{openid:'old-player'}}} : {});
    },
    submitScores({scores,callback}) {
      batches.push(copy(scores));
      callback.onSuccess({results:scores.map(s=>({
        leaderboardId:s.leaderboardId,openid:'old-player',scoreResult:{rawScore:s.score}
      }))});
    }
  };
  Object.assign(ctx,{
    tap:{getLeaderboardManager:()=>api},
    addEventListener:(name,fn)=>{events[name]=fn;},
    setTimeout:(fn,ms)=>{timers.set(++serial,{fn,ms});return serial;},
    clearTimeout:id=>timers.delete(id)
  });
  for (const file of ['honorIds.js','honorSync.js']) {
    vm.runInContext(fs.readFileSync(path.join(current,file),'utf8'),ctx,{filename:file});
  }
  events.DOMContentLoaded();
  assert.equal(timers.size,1);
  const [id,{fn,ms}]=timers.entries().next().value;
  assert.equal(ms,450);
  timers.delete(id);
  await fn();
  await new Promise(resolve=>setImmediate(resolve));
  const ids=mt.HONOR_BOARD_IDS;
  assert.deepEqual(batches[0],[{leaderboardId:ids['endless.all'],score:39}]);
  assert.equal(JSON.parse(store.get('mt_honor_owner_v1')).openid,'old-player');
  assert.equal(batches.flat().length,4);
  assert.deepEqual(Object.fromEntries(batches.flat().map(s=>[s.leaderboardId,s.score])),{
    [ids['endless.all']]:39,[ids['wins.all']]:2,[ids['hero_01.all']]:17,[ids['hero_02.all']]:39
  });
  assert.equal(timers.size,0);
  assert.equal(store.get(key),base.get(key));
  events.pageshow();
  events.focus();
  assert.equal(timers.size,0,'returning to the game must not resend confirmed scores');
  console.log('PASS automatic first boot uploads only four eligible legacy scores without opening rankings or changing save');
}
async function check() {
  const base = fixture(), raw = base.get(key), original = JSON.parse(raw);
  await checkAutomaticUpgrade(base);
  const store = new Map(base);
  const next = boot(current,store);
  assert.equal(store.get(key),raw,'loading an old save must not overwrite it');
  const {honorRecords,...rest} = copy(next.meta.data);
  assert.deepEqual(rest,original);
  assert.equal(next.scores()['wins.all'],2);
  assert.equal(next.scores()['endless.all'],39);
  assert.equal(next.scores()['hero_01.all'],17);
  assert.equal(next.scores()['hero_02.all'],39);
  assert.equal(next.scores()['floors.month'],0);
  assert.equal(next.scores()['endless.week'],0);

  // Same victory on both versions must yield the same wallet and next checkpoint.
  const control = boot(old,new Map(base));
  finishFloor(control);
  finishFloor(next);
  await Promise.resolve();
  assert.equal(next.sent.length,1);
  assert.equal(next.sent[0]['floors.month'],1);
  assert.equal(store.get(key+'_backup'),raw);
  const saved = JSON.parse(store.get(key));
  for (const field of ['orbs','shards','giftReceipts','endlessRecords','endlessBest','activeRun']) {
    assert.deepEqual(saved[field],copy(control.meta.data[field]),field);
  }
  assert.equal(saved.activeRun.endless.floor,19);
  assert.ok(saved.activeRun.gold>27);
  const reload = boot(current,store);
  reload.meta.recordHonor('floor',saved.activeRun,{floor:18});
  reload.meta.recordHonor('abandon',saved.activeRun);
  assert.equal(reload.scores()['hero_01.all'],18);
  assert.equal(reload.scores()['wins.all'],2);
  assert.equal(reload.scores()['floors.month'],1);
  assert.equal(reload.scores()['endless.week'],18);
  console.log('PASS old release -> current: exact save preservation, qualified top ten, actual floor settlement, gold, wallet, duplicate and reload');

  const blocked = new Map(base), denied = boot(current,blocked);
  blocked.blockWrites = true;
  finishFloor(denied);
  await Promise.resolve();
  assert.deepEqual(denied.sent,[]);
  assert.equal(blocked.get(key),raw);
  blocked.blockWrites = false;
  const retry = boot(current,blocked);
  assert.equal(retry.scores()['floors.month'],0);
  finishFloor(retry);
  await Promise.resolve();
  assert.equal(retry.sent.length,1);
  assert.equal(retry.sent[0]['floors.month'],1);
  assert.equal(JSON.parse(blocked.get(key)).activeRun.gold,saved.activeRun.gold);

  const damaged = new Map(store);
  damaged.set(key,'{"incomplete"');
  const backup = boot(current,damaged);
  assert.equal(backup.scores()['hero_01.all'],17);
  assert.deepEqual(copy(backup.meta.data.activeRun),original.activeRun);
  assert.equal(backup.meta.data.orbs,original.orbs);
  console.log('PASS storage failure: no dispatch, retry after reload, old backup recovery');

  const main = boot(current,new Map(base));
  const run = {...original.activeRun,runId:'run_1797801000000_def',chaptersCleared:8,endless:null};
  assert.throws(()=>main.meta.commitSettlement(()=>{
    main.meta.recordHonor('win',run,{timeMs:450000});
    main.meta.addShards(10);
    throw Error('rollback');
  }),/rollback/);
  assert.equal(main.scores()['wins.all'],2);
  assert.equal(main.meta.data.orbs,original.orbs);
  assert.equal(main.meta.data.shards,original.shards);
  await Promise.resolve();
  assert.equal(main.sent.length,0);
  console.log('PASS aborted settlement rolls back score and currency together');
}
check().catch(e=>{console.error(e);process.exitCode=1;});
