'use strict';
const assert=require('node:assert/strict');
global.window={};
for(const file of ['content.gen','v14Rng','v14Effects','v14Data','v14Engine','exploreEvents','journeyCamp','journeyRun','journeyStories','journeyTavern','journeyV4','exploration'])require('../js/'+file+'.js');
const {V14_ENGINE:E,V14_DATA:D,JourneyStories:J,JourneyV4:V}=window.MT;
const clone=x=>JSON.parse(JSON.stringify(x));
function run(seed=51,wave=1){
  const activeThemes=['poison','frost','hand'];
  const r={wave,activeThemes,hero:{},roster:D.createStarterRoster(activeThemes),gold:40,maxRelicSlots:5,relics:[],squadHp:100,squadMaxHp:100,encounterSeq:D.initExpedition(D.rollEncounterSeq(8,()=>.3,{themes:activeThemes}),activeThemes,()=>.3)};
  V.init(r,seed);J.beforeBattle(r);r.gold=40;return r;
}
function rich(n){
  const r=run(57,n<=12?2:n<=24?5:n<=36||n>=56?7:3);
  const s=r.explore.stories;
  for(const id of ['t_poi_blood','u_hnd_purse','st_app_blood','st_app_discard','st_app_dice','st_app_summon'])r.roster.push(D.makeHeroInstance(id));
  r.activeThemes.push('blood','discard','dice','summon');
  r.relics.push(D.makeRelicInstance(D.RELICS.find(h=>h.id==='r_gold_chip')));
  D.equipWeaponRune(r.roster[0],'w_hone');D.equipSoulSeal(r.roster[1],'s_temper');
  s.last=r.roster.slice(0,3).map(h=>h.uid);s.worst={loss:80,team:s.last};
  s.solo={uid:s.last[0],others:[s.last[1]]};s.twins=s.last.slice(0,2);
  r.explore.skippedRecruits=[['t_poi_blood'],['u_hnd_purse']];r.explore.supply='swap';
  if(n===57)r.explore.departed=[D.makeHeroInstance('st_guard')];
  return r;
}
function battle(r,fx){
  if(fx)r.explore.stories.next=fx.map(k=>({title:'测试',u:[],...k}));
  const b={wave:r.wave,stage:'boss',bossCfg:{maxHp:5000,traits:[],armor:10},bossHp:5000,bossMaxHp:5000,bossShield:0,bossPoison:0,bossFrost:0,
    round:1,gold:r.gold,squadShield:0,squadHp:100,squadMaxHp:100,handLimit:6,hand:[],slots:[null,null,null],drawPile:r.roster.slice().reverse(),discardPile:[],exhaustPile:[],
    heroPassive:{},relics:r.relics,discardsLeft:5,maxDiscards:5,slotLevels:{},intent:{cat:'hit',dmg:60,kind:'heavy'}};
  J.startBattle(r,b);
  while(b.hand.length<b.handLimit&&b.drawPile.length)b.hand.push(b.drawPile.pop());
  E.onCardsDrawn(b,b.hand,r.roster);const events=E.onRoundStart(b,r.roster);J.round(r,b,events);return b;
}
function fire(r,b,slots=b.hand.slice(0,3)){
  const hand=b.hand.filter(h=>!slots.includes(h));
  while(slots.length<3)slots.push(null);
  b.slots=slots;
  const prev=JSON.stringify(b.story);
  const fc=E.forecast(b,slots,hand);assert.equal(JSON.stringify(b.story),prev,'forecast mutated story');
  const out=E.executeStrike(b,slots,hand,r.roster);assert.ok(Number.isFinite(out.directDmg));assert.ok(Number.isFinite(fc.directDmg));return out;
}
assert.equal(new Set(J.ids.map(k=>J.describe(k).title)).size,60);
let count=0;
for(let n=1;n<=60;n++){
  const r=rich(n);
  assert.ok(J.eligible(r,n),'unreachable story '+n);
  const options=J.cards(r,n);
  for(const [i,o] of options.entries()){
    const next=clone(r),ids=o.targets?.map(h=>h.uid)||[];
    let u=ids.slice(0,o.count||1);
    if(o.allow)u=[ids[0],ids[2]];
    if(o.score){
      if(n===50)u=o.boat===4?['1','3']:['1','4'];
      if(n===51)u=['s','d','a'];
      if(n===55)u=['st_blade','st_drummer'];
    }
    const result=J.apply(next,n,i,u,null,n===55?u[0]:null);
    assert.equal(typeof result,'string','story '+n+' choice '+i);
    assert.ok(next.gold>=0);
    const b=battle(next); fire(next,b);
    b.bossHp=0;J.afterBattle(next,b);
    const snapshot=JSON.stringify(next);J.afterBattle(next,b);assert.equal(JSON.stringify(next),snapshot);
    const s=next.explore.stories;
    if(s.offer)J.shop(next,{units:[{id:'u_hnd_purse',price:7}],relics:[{price:9}]});
    if(s.ad)J.recruit(next,{units:[]});
    for(const task of [...s.pending,s.chain].filter(Boolean)){
      const ops=J.follow(next,task).ops;
      for(const [j,option] of ops.entries()){
        const c=clone(next),p=c.explore.stories.pending[0]||c.explore.stories.chain;
        assert.equal(typeof J.apply(c,p.n,j,option.targets?[option.targets[0].uid]:[],p),'string','follow '+task.type);
      }
    }
    count++;
  }
}
for(let seed=1;seed<=40;seed++){
  const r=run(seed),s=r.explore.stories;
  for(let w=1;w<=8;w++){
    r.wave=w;
    const node={id:'node'+w},id=J.pick(clone(r),node);
    assert.equal(J.pick(r,node),id);
    assert.ok(J.ids.includes(id));assert.equal(new Set(s.seen).size,w);
  }
}
for(const [u,item] of [[['s','d','a'],'swap'],[['a','d','s'],'shield']]){
  const r=run();assert.ok(J.apply(r,51,0,u));assert.equal(r.explore.supply,item);
}
{
  const r=run(),b=battle(r,[{letter:true},{bounty:true}]),target=b.hand[0];
  b.story.fx[0].recipient=target.uid;
  E.onDiscard(b,[target],b.hand.slice(1),r.roster);
  fire(r,b);b.bossHp=0;J.afterBattle(r,b);
  assert.equal(r.explore.stories.pending[0].ins,'s_tactic');assert.equal(r.gold,44);
}
{
  const r=run(),b=battle(r,[{bolt:true},{rescue:true}]);
  const result=fire(r,b,b.hand.slice(0,2));
  assert.ok(result.directDmg>=300);assert.ok(result.shieldTotal>=45);
}
{
  const r=run(),b=battle(r,[{reduce:20},{multi:true}]);
  const p={segs:[30,30,30,30],total:120};J.incoming(b,p,true);assert.deepEqual(p.segs,[10,30,30,0]);
  const p2={segs:[30,30,30,30],total:120};J.incoming(b,p2,true);assert.equal(p2.total,120);
}
{
  const r=run(),b=battle(r,[{hunter:true}]);b.bossFrozen=true;b.frozenSkip=false;
  E.onBossActAndRoundEnd(b,b.slots,b.hand,b.intent,r.roster);
  assert.equal(b.bossHp,4750);assert.ok(b.story.fx[0].used);
}
{
  const r=run(),h=D.makeHeroInstance('u_hnd_purse');r.roster.splice(4,1,h);
  const b=battle(r,[]);b.bossHp=1;fire(r,b);assert.equal(b.gold,41);
  b.bossHp=1000;b.round=2;fire(r,b);assert.equal(b.gold,41);
}
{
  const r=run(),b=battle(r,[{melt:true}]);b.bossFrost=50;
  fire(r,b,[r.roster.find(h=>h.tplId==='st_app_frost')]);
  assert.equal(b.bossFrozen,false);assert.equal(b.story.fx[0].halfRound,1);
}
console.log('Journey stories OK: 60 stories, '+count+' choices, 40 seeded routes, forecast isolation, follow-ups, battle hooks and payouts.');
// Drive the actual menu callbacks in a small DOM double. Layout is covered by
// the integration run, independently from these choice/receipt checks.
class Element {
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={setProperty(){}}}
  appendChild(el){this.children.push(el);el.parent=this}
  remove(){this.parent.children=this.parent.children.filter(e=>e!==this)}
  set textContent(v){this.text=v;this.children=[]}
  get textContent(){return (this.text||'')+this.children.map(c=>c.textContent).join('')}
  focus(){}
  setAttribute(k,v){this[k]=v}
  querySelectorAll(tag){return this.children.flatMap(c=>[...((c.tag===tag||c.className===tag)?[c]:[]),...c.querySelectorAll(tag)])}
}
global.document={createElement:tag=>new Element(tag)};
for(let n=1;n<=60;n++){
  const run=rich(n),stage=new Element('root'),game={run,stage};
  let receipt,commits=0;
  const click=(cls,i=0)=>{
    const button=stage.querySelectorAll(cls)[i];
    assert(button&&!button.disabled,'story '+n+' missing '+cls+' '+i);
    button.onclick();
  };
  const commit=fn=>{
    const next=clone(run);receipt=fn(next);
    assert(receipt,'invalid receipt '+n);Object.assign(run,next);commits++;J.close();
  };
  J.open(game,{event:J.ids[n-1]},commit);
  const options=J.cards(run,n),o=options[0];
  if(n===53)assert.match(stage.querySelectorAll('jys-preview')[0].textContent,/可选 1～2 项，最多三声/);
  if(options.length!==1||!o.score)click('jys-action');
  if(o.targets){
    const clicks=n===50?o.boat===4?[0,2]:[0,3]:n===51?[2,1,0]:n===55?[1,2]:n===15?[0,2]:o.count===2?[0,1]:[0];
    for(const i of clicks)click(o.score?'jys-tile':'jys-member',i);
    if(n===55)click('jys-cast',1);
  }
  assert.equal(commits,0);
  click('jys-ok');
  assert.equal(commits,1);assert.equal(stage.children.length,0);
  if(n===44){
    run.wave=4;
    assert.ok(J.pending(game,commit));click('jys-action',1);click('jys-ok');
    assert.equal(commits,2);assert.equal(run.gold,43);assert.equal(J.pending(game,commit),false);
  }
}
{
  const r=run(),h=r.roster[1],b=battle(r,[{bird:true,u:[h.uid]}]);
  b.hand=b.hand.filter(x=>x!==h);
  const result=E.onDiscard(b,[h],b.hand,r.roster);E.placeDiscards(b,[h],result);
  assert.equal(b.drawPile.at(-1),h);assert(!b.discardPile.includes(h));
}
{
  const r=run(),ids=r.roster.slice(0,2).map(h=>h.uid);
  r.roster.push(D.makeHeroInstance('st_guard'),D.makeHeroInstance('st_scout'));
  const b=battle(r,[{absent:true,u:ids}]);
  assert.equal(b.story.real.length,8);assert.equal(b.hand.length,6);assert.equal(r.roster.length,10);
  assert.ok(b.hand.every(h=>!ids.includes(h.uid)));
}
{
  const r=run(),b=battle(r,[{refund:true}]);
  J.swallow(b,99);J.swallow(b,80);assert.equal(b.bossPoison,25);
  const h=r.roster[0];D.equipWeaponRune(h,'w_hone');const attack=h.atk;
  const b2=battle(r,[{borrow:'w_iron',u:[h.uid]}]);assert.equal(E.battleAttack(h,b2),attack-40);
  fire(r,b2,[h]);assert.equal(h.weaponRune,'w_hone');assert.equal(h.atk,attack);
}
{
  const r=run(),b=battle(r,[{guest:'st_guard'},{encore:true}]);
  assert.equal(b.hand.length,7);assert.equal(b.hand.at(-1).journeyBaseLv,1);
  const out=fire(r,b,[b.hand[0]]);assert.equal(out.hits,2);
  assert.equal(r.roster.length,8);
}
{
  const r=run(),b=battle(r,[{letter:true}]),h=b.hand[0];b.story.fx[0].recipient=h.uid;
  const out=fire(r,b,[h]);
  assert.equal(b.story.fx[0].ins,'s_vanguard');
  assert(out.directDmg>0);J.afterBattle(r,b);
  const task=r.explore.stories.pending[0];
  assert.equal(task.type,'reply');assert.ok(J.apply(r,49,0,[h.uid],task));assert.equal(h.soulSeal,'s_vanguard');
  assert.equal(r.explore.stories.pending.length,0);
}
{
  const r=run(),b=battle(r,[{letter:true}]),h=b.hand[2];b.story.fx[0].recipient=h.uid;
  fire(r,b,b.hand.slice(0,2));assert.equal(b.story.fx[0].ins,'s_temper');
}
{
  const r=rich(35),target=r.relics[0];
  assert.ok(J.apply(r,35,0,[target.uid]));assert.equal(r.gold,37);
  r.relics=[];J.beforeBattle(r);assert.equal(r.gold,40);
  J.beforeBattle(r);assert.equal(r.gold,40);
  assert.ok(!r.explore.stories.next[0].audit);
}
{
  const r=rich(57);r.wave=8;
  for(const n of [2,6,39,44,45,46,47,48,49,57])assert.equal(J.eligible(r,n),false,'post-finale decision '+n);
  const m=r.explore,step=m.steps.findLast(x=>x.wave===8&&x.nodes.some(n=>n.kind==='story'));
  const node=step.nodes.find(n=>n.kind==='story');m.trail.length=m.steps.indexOf(step)+1;
  m.trail[m.trail.length-1]=node.id;
  for(let i=0;i<120;i++){
    const next=clone(r);next.explore.seed=i;const n=J.ids.indexOf(J.pick(next,node))+1;
    assert(n>0&&![2,6,39,44,45,46,47,48,49,57].includes(n));
  }
}
console.log('Journey stories UI callbacks OK: 60 dialog confirmations, follow-up, paper bird, reserve, relic and letter branches.');
{
  const r=run(42,4),s=r.explore.stories;
  const fan=D.makeRelicInstance(D.RELICS.find(h=>h.id==='r_disc_extra'));
  r.relics.push(fan);
  s.next.push({audit:true,pay:4,title:'抵押',u:[fan.uid]});
  assert(!J.cards(r,14).some(o=>o.targets?.includes(fan)));
  assert(!J.follow(r,{n:45,type:'caravan'}).ops.some(o=>o.targets?.includes(fan)));
  s.next.push({...s.next[0]});J.beforeBattle(r);
  assert.equal(s.next.filter(f=>f.audit).length,1);
  const b=battle(r);assert.equal(b.maxDiscards,4);assert.equal(b.discardsLeft,4);
  assert.equal(b.relics.length,0);assert.equal(r.relics.length,1);
  J.afterBattle(r,b);assert.equal(r.gold,44);
  s.next.push({mentor:true,u:[r.roster[0].uid]});
  assert(!J.eligible(r,45));
}
console.log('PASS limited collateral, temporary discard capacity and overlapping follow-ups');
