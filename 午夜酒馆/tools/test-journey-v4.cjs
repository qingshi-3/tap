'use strict';
// Structural audit over the actual generated graph. Propagate reachable fight
// counts, so every path is covered without enumerating all combinations.
const assert=require('node:assert/strict');
global.window={};
for(const f of ['content.gen','v14Rng','v14Effects','v14Data','v14Engine','exploreEvents','journeyCamp','journeyRun','journeyStories','journeyTavern','journeyV4','exploration'])require('../js/'+f+'.js');
const {V14_DATA:D,JourneyV4:V,JourneyStories:J}=window.MT;
const total=2000;
const peaceful=['story','tavern','camp'];
for(let seed=0;seed<total;seed++){
  const steps=V.generate(seed);
  assert.equal(steps.length,33);
  assert.deepEqual(steps.filter(s=>s.kind==='boss').map(s=>s.wave),[1,2,3,4,5,6,7,8]);
  for(const [kind,chapters] of [['camp',[3,5,8]],['tavern',[2,4,6,7,8]]]){
    const stops=steps.filter(s=>s.nodes.some(n=>n.kind===kind));
    assert.deepEqual(stops.map(s=>s.wave),chapters);
    assert(stops.every(s=>s.nodes.length===1));
  }
  const seen=new Map([[steps[0].nodes[0].id,new Set([1])]]);
  for(const [i,step] of steps.entries()){
    let low=0;
    for(const n of step.nodes){
      const counts=seen.get(n.id);
      assert(counts?.size,'unreachable area');
      if(i===steps.length-1){
        assert.deepEqual([...counts].sort((a,b)=>a-b),[17,18,19,20,21,22,23,24,25]);
        assert.equal(n.next.length,0);
        continue;
      }
      assert(n.next.length>0);
      for(const id of n.next){
        const k=steps[i+1].nodes.findIndex(q=>q.id===id);
        assert(k>=low,'crossed edge');
        low=k;
        const to=steps[i+1].nodes[k];
        assert(n.kind!=='story'||to.kind!=='story');
        const set=seen.get(id)||new Set();
        for(const f of counts)set.add(f+Number(!peaceful.includes(to.kind)));
        seen.set(id,set);
      }
    }
  }
}
const themes=['frost','summon','hand'];
function fresh(seed){
  const r={wave:1,phase:'battle',stage:'outpost',activeThemes:themes,hero:{},roster:D.createStarterRoster(themes),relics:[],maxRelicSlots:5,
    encounterSeq:D.initExpedition(D.rollEncounterSeq(8,()=>.2,{themes}),themes,()=>.2)};
  V.init(r,seed);J.beforeBattle(r);return r;
}
for(let seed=0;seed<60;seed++){
  const r=fresh(seed);
  assert(V.valid(r));r.phase='shop';r.stage='boss';r.gold=2;
  const snapshot=JSON.stringify(r);
  const clue=V.view(r).steps[1].nodes.find(x=>x.kind==='story');
  assert.equal(JSON.stringify(r),snapshot);
  const n=r.explore.steps[1].nodes.find(x=>x.kind==='story');
  r.explore.trail.push(n.id);r.stage='approach';n.event=J.pick(r,n);
  assert.equal(J.describe(n.event).title,clue.title);
  assert(V.valid(r));r.explore.stories.seen.push(n.event);assert(!V.valid(r));
  r.explore.stories.seen.pop();r.explore.stories.next.push({});assert(!V.valid(r));
}
const r=fresh(123);
for(let w=1;w<=8;w++){
  const original=window.MT.Exploration.chapterBoss(r,w),e=V.enemy(r,{kind:'boss'},w);
  assert.equal(e.heavyDmg,original.heavyDmg);
  assert.equal(e.ultDmg,original.ultDmg);
  assert.equal(e.maxHp,Math.round(original.maxHp*[1,1,1,.82,.60,.43,.37,.34][w-1]));
  assert.equal(e.reward,w===8?0:4);
}
console.log('PASS v4: 2000 graphs, 17–25 fights, 0–8 stories, 3 camps, 5 taverns, previews, saves and chapter scaling');
