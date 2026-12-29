// Run against a project-root static server: node tools/check-early-recruit.cjs [port]
// Isolated browser, local assets only. Fix pack choices and simulate the ad host.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright-core');
const { D } = require('../sim/lib/loadGame').loadGame();
const url = 'http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/';
const out = process.env.UI_SHOTS;
if (out) fs.mkdirSync(out,{recursive:true});

const fresh = { wave:1, lastClearedStage:'outpost', earlyRecruitAvailable:true };
for (const [wave,lastClearedStage,amount] of [[1,'outpost',2],[2,'boss',2],[2,'outpost',2],[3,'boss',2],[3,'outpost',0],[4,'boss',0]]) {
  for (const cost of [0,3,4,6]) for(const tier of ['B','A','S','SSS']) {
    assert.equal(D.earlyRecruitRefund({...fresh,wave,lastClearedStage},cost,tier),cost>=4&&tier==='B'?amount:0);
  }
}
for (const mod of [{isTutorial:true},{endless:{floor:1}},{earlyRecruitAvailable:false},{earlyRecruitAvailable:undefined}])
  assert.equal(D.earlyRecruitRefund({...fresh,...mod},4,'B'),0);

async function check(browser, touch) {
  const device = touch ? 'touch' : 'desktop';
  const ctx = await browser.newContext({viewport:touch?{width:844,height:390}:{width:1280,height:720},
    hasTouch:touch,isMobile:touch,serviceWorkers:'block',reducedMotion:'reduce'});
  await ctx.route('**/*',r => r.request().url().startsWith(url) && !r.request().url().includes('/api/') ? r.continue() : r.abort());
  const p = await ctx.newPage(), errors=[];
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  const press = s => p.locator(s).first()[touch?'tap':'click']();
  const shot = async name => {
    if (!out) return;
    await p.waitForTimeout(430); // Finish popover and shelf entrance animations.
    await p.screenshot({path:path.join(out,device+'-'+name+'.png')});
  };
  await p.addInitScript(()=>{
    const v = window.testAd={shows:0};
    window.tap={createRewardedVideoAd:()=>({onLoad(){},onError(){},onClose(cb){v.close=cb},
      load:async()=>{},show:async()=>{v.shows++}})};
  });
  async function load(resume) {
    await p.goto(url);
    await p.waitForFunction(()=>window.MT?.app?.meta);
    await p.waitForSelector('#boot-preloader',{state:'hidden'});
    await p.evaluate(resume=>{
      window.a=MT.app;window.D=MT.V14_DATA;
      a.transition.play=(_,fn)=>fn();
      a.meta.data.tipsOff=true;
      if(resume)a.resumeSavedRun();
      else {a.meta.skipTutorial();a.startNewRun('hero_01')}
      MT.tips.clear();
    },resume);
  }
  const phase = x=>p.waitForFunction(x=>a.packReveal.phase===x,x);
  const state = ()=>p.evaluate(()=>[a.run,a.meta.data.activeRun].map(r=>[r.gold,r.roster.length,r.earlyRecruitAvailable,r.savedPack?.cost??null]));
  async function expect(...values){assert.deepEqual(await state(),[values,values]);}
  const pack = (index,free=false,deluxe=false)=>p.evaluate(({index,free,deluxe})=>{
    const ids=['t_poi_fang','c_veteran','u_frz_iceguard','u_poi_corroder'];
    if(deluxe)ids.push('u_poi_apothecary','u_poi_dart');
    a.shop.packOffers[index]={idx:index,packId:deluxe?'pack_hero_deluxe':'pack_hero',sold:false,free,
      contents:{type:'hero',instances:ids.map(id=>D.makeHeroInstance(id))}};
    a.renderShop();a._saveShopState();
  },{index,free,deluxe});
  const reveal = async(sealed)=>{
    if(sealed){await phase('sealed');await press('#pr-root .pr-pack')}
    await phase('dealt');await press('#pr-root [data-act=all]');await phase('pick');
  };
  const badge='#pr-root .pr-front .pr-recruit-refund';
  try {
    await load(false);
    await press('#expedition-choice [data-expedition-id]');
    await p.waitForFunction(()=>a.battle&&!a.busy);
    await p.waitForSelector('#hero-sortie-veil',{state:'hidden'});
    await p.evaluate(()=>{
      Object.assign(a.run,{stage:'boss',lastClearedStage:'outpost',gold:30,savedShop:null});
      a.openShop(); MT.tips.clear();
    });
    await expect(30,8,true,null);
    await pack(0);
    await press('[data-pack-idx="0"]');
    const detail=p.locator('#shop-detail-popover');
    await detail.waitFor({state:'visible'});
    assert.match(await detail.innerText(),/普通队员.*2G/);
    await shot('shop');
    await press('#shop-detail-popover button:has-text("开包")');
    await reveal(true);await expect(26,8,true,4);
    assert.equal(await p.locator(badge).count(),2);
    await shot('pack');
    await p.evaluate(()=>{
      window.stale=a.packReveal.opts;
      const roll=a._rollPackContents.bind(a);
      a._rollPackContents=(id,...args)=>id==='pack_hero'?{type:'hero',instances:
        ['u_poi_dart','c_veteran','u_frz_iceguard','u_poi_corroder'].map(id=>D.makeHeroInstance(id))}:roll(id,...args);
    });
    await press('#pr-root [data-act=reroll]');
    await p.waitForFunction(()=>testAd.shows===1);
    await p.evaluate(()=>{testAd.close({isEnded:true});testAd.close({isEnded:true})});
    await phase('dealt');
    assert.equal(await p.evaluate(()=>a.activePackState.instances[0].id),'u_poi_dart');
    await p.evaluate(()=>{stale.onPick(0);stale.onAbandon()});
    await expect(26,8,true,4);
    await load(true);await reveal(false);await expect(26,8,true,4);
    assert.equal(await p.locator(badge).count(),2);
    await p.evaluate(()=>window.oldChoice=a.packReveal.opts.onPick);
    await press('#pr-root .pr-card[data-i="0"]');
    await phase('idle');
    await p.evaluate(()=>oldChoice(0));
    await expect(28,9,false,null);
    assert.match(await p.locator('#toast-banner').textContent(),/返还 2G/);
    await shot('paid');
    await load(true);await expect(28,9,false,null);
    await pack(1);
    await p.evaluate(()=>{a.openPack(1);a.packReveal.opts.onPick(0)});
    await expect(24,10,false,null);
    // Resume an older paid pack that predates the one-time offer.
    await pack(0);
    await p.evaluate(()=>{delete a.run.earlyRecruitAvailable;a.openPack(0)});
    await load(true);
    await phase('dealt');
    assert.equal(await p.locator(badge).count(),0);
    await p.evaluate(()=>{a.packReveal.opts.onPick(0)});
    await expect(20,11,undefined,null);
    // Run through the alternate paths without waiting on presentation animations.
    const edge = await p.evaluate(()=>{
      const logs=[];
      function test(free,choice,flags={}) {
        Object.assign(a.run,{wave:3,chapter:3,lastClearedStage:'boss',earlyRecruitAvailable:true,gold:30},flags);
        a.shop.packOffers[0]={packId:'pack_hero_deluxe',free,sold:false,contents:{type:'hero',
          instances:['u_frz_iceguard','c_veteran'].map(id=>D.makeHeroInstance(id))}};
        a.openPack(0);
        const opt=a.packReveal.opts;
        const marked=opt.cards[0].frontHtml.includes('pr-recruit-refund');
        if(choice===null)opt.onAbandon();else opt.onPick(choice);
        const saved=a.meta.data.activeRun;
        logs.push([saved.gold,saved.earlyRecruitAvailable??null,marked]);
      }
      test(false,0);test(false,1);test(true,0);test(false,null);
      test(false,0,{lastClearedStage:'outpost'});test(false,0,{earlyRecruitAvailable:undefined});
      return logs;
    });
    assert.deepEqual(edge,[[26,false,true],[24,true,true],[30,true,false],[26,true,true],[24,true,false],[24,null,false]]);
    assert.deepEqual(errors,[]);
    console.log(device,'PASS paid pick, skip, tier, ad replay, reload, duplicate, free pack, old run, chapter cutoff');
  } catch(e) {await shot('error').catch(()=>{}); console.error(await state().catch(()=>null));throw e}
  finally {await ctx.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{await check(browser,true);await check(browser,false)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
