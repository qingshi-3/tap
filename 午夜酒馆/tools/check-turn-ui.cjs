// NODE_PATH=... node tools/check-turn-ui.cjs 8091，使用独立浏览器上下文，不请求对局日志服务。
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const url = new URL('http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/');
const out=process.env.UI_SHOTS;
if(out)fs.mkdirSync(out,{recursive:true});

async function check(browser,[width,height,touch=true]) {
  const mode=(touch?'touch':'desktop')+'-'+width+'x'+height;
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
  page.setDefaultTimeout(9000);
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    return u.origin===url.origin&&!u.pathname.startsWith('/api/') ? r.continue():r.abort();
  });
  const press=sel=>touch?page.tap(sel):page.click(sel);
  const shot=async name=>{
    if(!out)return;
    await page.waitForTimeout(350);
    await page.screenshot({path:out+'/'+mode+'-'+name+'.png'});
  };
  await page.goto(url.href);
  await page.waitForFunction(()=>window.MT?.app);
  await page.evaluate(()=>{
    window.a=MT.app;
    window.D=MT.V14_DATA;
    a.startNewRun('hero_01',true);
  });
  await page.waitForFunction(()=>a.battle&&!a.busy);
  await page.waitForSelector('#hero-sortie-veil',{state:'hidden'});
  const intro=await page.evaluate(()=>{
    const a=MT.app,b=a.battle,D=MT.V14_DATA;
    MT.tips.clear();
    Object.assign(b,{bossHp:34,bossShield:0,hand:[D.makeHeroInstance('st_blade')],intent:{kind:'heavy',cat:'hit',dmg:19}});
    Object.assign(b.bossCfg,{traits:[],armor:0});
    a._battleTips();
    const tip=document.querySelector('.tip-text')?.innerText;
    MT.tips.clear();
    b.slots=[null,null,null];
    b.disarmedUid=b.hand[0].uid;
    a._battleTips();
    const blocked=document.querySelector('.tip-text')?.innerText;
    MT.tips.clear();
    b.disarmedUid=null;
    b.round=D.HARD_ROUND_CAP;
    b.hand.push(D.makeHeroInstance('st_guard'));
    b.slots=[b.hand[1],null,null];
    const last=a._survivalChoice(b,b.slots,a.getRemainingHand());
    b.bossHp=3000;
    const noWin=a._survivalChoice(b,b.slots,a.getRemainingHand());
    b.round=1;
    return {tip,blocked,last,noWin};
  });
  assert.match(intro.tip,/34.*追风剑客.*斩杀/);
  assert.doesNotMatch(intro.blocked,/追风剑客/);
  assert.match(intro.last,/追风剑客.*先击败/);
  assert.equal(intro.noWin,'');
  const old=await page.evaluate(()=>{
    window.b=a.battle;
    MT.tips.clear();
    b.hand=['st_app_frost','st_blade','st_guard','u_frz_warden','u_disc_shieldtoss','u_frz_wisp'].map(t=>D.makeHeroInstance(t));
    b.handLimit=b.hand.length;
    b.slots=b.hand.slice(0,3);
    b.drawPile=['st_scout','st_drummer'].map(t=>D.makeHeroInstance(t));
    b.bossCfg.traits=[];
    b.bossCfg.armor=0;
    b.bossHp=b.bossMaxHp=2000;
    b.intent={cat:'hit',kind:'heavy',dmg:82,label:'重击'};
    a.syncBattleUI();
    return [b.discardsLeft,b.slots.map(h=>h.uid),b.hand[5].uid];
  });
  const swap='#btn-bt-discard';
  const hint='#bt-discard-counter';
  assert.match(await page.innerText(swap),/预选换牌/);
  assert.match(await page.innerText(swap),/换2张.*护盾\+24/);
  await shot('换牌收益');
  await press(swap);
  assert.match(await page.innerText(hint),/护盾\+24.*冰霜\+8/);
  assert.deepEqual(await page.evaluate(()=>[a.discardPicks.size,b.discardsLeft,b.bossFrost]),[2,old[0],0]);
  await shot('预选');
  await press('#bt-cards-row .v14-card:nth-child(5)');
  assert.doesNotMatch(await page.innerText(hint),/护盾/);
  await press(swap);
  await page.waitForFunction(()=>!a.busy && !a.discardPicks.size);
  assert.deepEqual(await page.evaluate(()=>[b.discardsLeft,b.slots.map(h=>h.uid),b.hand.find(h=>h.tplId==='u_frz_wisp')?.uid,b.bossFrost]),[old[0]-1,old[1],old[2],8]);
  assert(await page.evaluate(()=>MT.V14_ENGINE.forecast(b,b.slots,a.getRemainingHand()).enemySkip));
  await shot('冻结');
  await page.evaluate(()=>{
    b.hand=['st_blade','u_disc_shieldtoss','st_guard'].map(t=>D.makeHeroInstance(t));
    b.slots=[b.hand[0],null,null];
    Object.assign(b,{bossFrost:0,bossFrozen:false,squadShield:0,squadHp:31,round:1});
    Object.assign(b.bossCfg,{cycle:['heavy'],heavyDmg:42,traits:[]});
    Object.assign(a.run,{wave:3,chapter:3,chaptersCleared:2,adReviveLeft:1});
    b.wave=3;
    a.run.peakHit=1234;
    b.gold=7;
    a.run.roster[0].atk=177;
    b.hitCount=0;
    a.prepareBossIntent();
    a.battleStage.setSpeed(5);
    a.syncBattleUI();
  });
  await press('#btn-bt-strike');
  await page.waitForSelector('.po-loss-review');
  assert.match(await page.innerText('.po-loss-review'),/刚才若.*号位/);
  await shot('复盘');
  const review=await page.innerText('.po-loss-review');
  await page.reload();
  await page.waitForFunction(()=>window.MT?.app);
  await press('#btn-title-resume');
  await page.waitForSelector('#btn-po-revive');
  assert.equal(await page.evaluate(()=>MT.app.run.adReviveLeft),1);
  assert.equal(await page.innerText('.po-loss-review'),review);
  assert.deepEqual(await page.evaluate(()=>{
    window.a=MT.app;window.D=MT.V14_DATA;window.b=a.battle;MT.tips.clear();
    return [a.run.peakHit,a.run.gold,a.run.roster[0].atk];
  }),[1234,7,177]);
  await press('#po-next-btn');
  assert.equal(await page.evaluate(()=>a.meta.data.activeRun),null);
  assert(await page.isHidden('#btn-po-double-orbs'));
  await page.evaluate(()=>{
    a._closePayoutModal();
    Object.assign(a.run,{wave:1,chapter:1,lastClearedStage:'outpost',stage:'boss',gold:10,savedShop:null});
    a.openShop();
  });
  await press('[data-pack-idx="0"]');
  const pop='#shop-detail-popover';
  assert.match(await page.innerText(pop),/每派至少 1 名/);
  assert.match(await page.innerText(pop),/买后余 [46]G.*利息 [01]G/);
  await shot('首店');
  const box=await page.locator('#sdp-btn-confirm').boundingBox();
  const rect=await page.locator('#stage').boundingBox();
  assert(box.y>=rect.y && box.y+box.height<=rect.y+rect.height+1);
  await page.evaluate(()=>{
    a.closeShopInspector();
    a.startNewRun('hero_07',true);
  });
  await page.waitForFunction(()=>a.battle&&!a.busy);
  await page.waitForSelector('#hero-sortie-veil',{state:'hidden'});
  await page.evaluate(()=>{
    MT.tips.clear();
    const b=a.battle;
    b.hand=['st_scout','st_blade','st_drummer'].map(t=>D.makeHeroInstance(t));
    b.slots=b.hand.slice();
    b.bossCfg.traits=[];
    a.syncBattleUI();
  });
  await press('#btn-hero-burst');
  const forecast=page.locator('.v14-fc-metrics');
  assert.match(await forecast.innerText(),/催化 \+[1-9]\d* 层/);
  const bounds=await forecast.boundingBox();
  assert(bounds.x>=0&&bounds.x+bounds.width<=width&&bounds.y>=0&&bounds.y+bounds.height<=height);
  await shot('催化');
  await press('#btn-hero-burst');
  assert.doesNotMatch(await forecast.innerText(),/催化/);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(mode,'换牌预选、取消一张、留手与阵位保护、实际冻结、战败恢复、首店利息、斩杀与催化通过');
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 const sizes=[[1280,720,false],[844,390]];
 if(process.env.SCREEN_MATRIX) sizes.push([568,320],[667,375],[740,360],[812,375],[896,414],[915,412],[1024,768],[1366,768,false]);
 try{ for(const size of sizes)await check(browser,size); }
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
