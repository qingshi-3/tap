// Verify extreme paths and payouts. Inject combat victories in an isolated local browser.
'use strict';
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 const url='http://127.0.0.1:'+Number(process.argv[2]||18475)+'/';
 try{
 for(const count of [26,30]){
 const ctx=await b.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
 await p.goto(url);
 await p.waitForFunction(()=>window.MT?.app?.meta);
 await p.waitForSelector('#boot-preloader',{state:'hidden'});
 await p.evaluate(async count=>{
  window.a=MT.app;window.Z=MT.Exploration;window.D=MT.V14_DATA;
  a.transition.play=(_,go)=>go();a.playDnfAwakeningCutIn=async()=>{};a.meta.data.tipsOff=true;
  a._exploreNext=true;a.startNewRun('hero_01');
  document.querySelector('[data-expedition-id]').click();
  const r=a.run;
  r.ascension=count===26?0:5;r.shardBonusMult=count===26?1:1.25;
  Z.init(r,count===26?320145:5005);a.meta.saveActiveRun(r);
  window.check=()=>{
   if(a.meta.data.activeRun&&!MT.V14_META.validMeta(a.meta.data))throw Error('bad save '+[r.wave,r.stage,r.phase]);
  };
  window.go=async()=>{
   check();a.battle.bossHp=0;a.finishBattle(true);check();
   if(!a.meta.data.activeRun)return;
   document.getElementById('po-next-btn').click();
   if(a.run.pendingHeroEvoStage)await document.querySelector('[data-evo-idx="0"]').onclick();
   check();
  };
  await go();a.startNextWaveBattle();await go();a.startNextWaveBattle();
 },count);
 if(count===26){
   const cdp=await ctx.newCDPSession(p);
   const area=p.locator('.xj-viewport'),x=()=>area.evaluate(e=>e.scrollLeft);
   const xy=await p.locator('[data-node-id="2b"]').boundingBox();
   const before=await x(),title=await p.locator('.xm-copy').innerText();
   for(let i=0;i<=10;i++)await cdp.send('Input.dispatchTouchEvent',{type:i===0?'touchStart':i===10?'touchEnd':'touchMove',touchPoints:i===10?[]:[{x:xy.x+xy.width/2-i*18,y:xy.y+xy.height/2}]});
   await p.waitForTimeout(100);
   assert(await x()>before+120);
   assert.equal(await p.locator('.xm-copy').innerText(),title);
   assert.equal(await p.evaluate(()=>a.run.phase),'shop');
   console.log('PASS touch drag starting on boss',before,await x());
   await p.locator('.xj-home').tap();
 }
 console.log(await p.evaluate(async count=>{
  const r=a.run;
  const click=s=>{const el=document.querySelector(s);if(!el||el.disabled)throw Error('unavailable '+s);el.click()};
  const pick=id=>{click('[data-node-id="'+id+'"]');click('#explore-confirm');check()};
  const path=[];
  for(let w=2;w<=8;w++){
   if(w>2)a.startNextWaveBattle();
   const m=r.explore,route=m.columns[w-1].find(n=>count===26&&n.kind==='camp')||m.columns[w-1].find(n=>n.kind==='post');
   const options=m.supports[w-1].filter(n=>n.next.includes(route.id));
   const supp=options.find(n=>n.kind==='bypass'&&count===26)||options.find(n=>n.kind==='skirmish')||options.find(n=>n.kind!=='bypass');
   const lead=m.approaches[w-1].find(n=>n.next.includes(supp.id));
   pick(lead.id);await go();
   pick(supp.id);
   if(supp.kind!=='bypass')await go();
   if(document.querySelector('#explore-event'))click('.xe-back');
   pick(route.id);
   if(route.kind!=='camp')await go();
   if(document.querySelector('#explore-event'))click('.xe-back');
   check();
   path.push([lead.kind,supp.kind,route.kind].join(','));
   const boss=Z.view(r).steps.find(s=>s.wave===w&&s.kind==='boss').nodes[0].enemy;
   a.startNextWaveBattle();
   const expected=Math.round(boss.maxHp*MT.V14_META.battleAscension(r.ascension,w).hpMult);
   if(a.battle.bossMaxHp!==expected)throw Error('inconsistent preview');
   await go();
  }
  if(r.totalKills!==count||a.meta.data.activeRun)throw Error('bad end');
  const str=document.querySelector('#po-rows').textContent, reward=count===26?44:83;
  if(!str.includes('+'+reward+' 碎片'))throw Error(str);
  return {count,path,reward};
 },count));
 assert.deepEqual(errors,[]);await ctx.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
