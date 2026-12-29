// node tools/check-deploy-ui.cjs [local game server port]   UI_SHOTS=... saves evidence.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright-core');
const origin = 'http://127.0.0.1:' + Number(process.argv[2] || 8091);
const out=process.env.UI_SHOTS;
if(out) fs.mkdirSync(out,{recursive:true});
const card=i=>'#bt-cards-row .v14-card:nth-child('+i+')';
const empty=i=>'[data-deploy-slot="'+(i-1)+'"]';
const place=i=>'#v14-card-tip:not(.hidden) [data-deploy-to="'+(i-1)+'"]';
const unit=i=>'[data-hit-slot="'+(i-1)+'"]';
async function run(browser,touch){
  const ctx=await browser.newContext({viewport:touch?{width:844,height:390}:{width:1280,height:720},hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  const page=await ctx.newPage(),cdp=await ctx.newCDPSession(page);
  page.setDefaultTimeout(4800);
  const errors=[],mode=touch?'触摸':'鼠标';
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  await page.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===origin&&!u.pathname.startsWith('/api/')?r.continue():r.abort()});
  const shot=async name=>{if(out){await page.waitForTimeout(205);await page.screenshot({path:path.join(out,mode+'-'+name+'.png')})}};
  const hit=async selector=>{
    const box=page.locator(selector).first();await box.waitFor({state:'visible'});
    const pt=await box.evaluate(e=>{
      const r=e.getBoundingClientRect();
      const x=r.x+r.width*.5,y=r.y+r.height*.5;
      const el=document.elementFromPoint(x,y);
      return {x,y,top:!e.contains(el)?el?.outerHTML.slice(0,100):null}
    });
    assert.equal(pt.top,null,selector+' blocked '+pt.top);
    return {x:pt.x,y:pt.y};
  };
  const click=async selector=>{
    const pt=await hit(selector);
    if(touch)await page.touchscreen.tap(pt.x,pt.y);else await page.mouse.click(pt.x,pt.y);
    await page.waitForTimeout(65);
  };
  const draw=async(from,to,cancel=false)=>{
    const src=await hit(from),dst=await hit(to);
    if(touch){
      const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      await send('touchStart',[src]);
      for(let i=1;i<=6;i++)await send('touchMove',[{x:src.x+(dst.x-src.x)*i/6,y:src.y+(dst.y-src.y)*i/6}]);
      await send(cancel?'touchCancel':'touchEnd',[]);
    }else{
      await page.mouse.move(src.x,src.y);await page.mouse.down();
      await page.mouse.move(dst.x,dst.y,{steps:6});
      if(cancel)await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
      await page.mouse.up();
    }
    await page.waitForTimeout(85);
  };
  const verify=async (slots,picks=[])=>{
    const actual=await page.evaluate(()=>[b.slots.map(h=>b.hand.indexOf(h)+1),b.hand.map((h,i)=>a.discardPicks.has(h.uid)?i+1:0).filter(Boolean)]);
    assert.deepEqual(actual,[slots,picks]);
  };
  const change=async m=>{await click('#btn-bt-deploy');await click('#deploy-settings [data-mode="'+m+'"]');assert.equal(await page.evaluate(()=>MT.deploySettings.getMode()),m);await click('#deploy-settings [data-close]')};
  const reset=async(opts={})=>page.evaluate(opts=>{
    const hand=['st_blade','u_disc_juggler','t_disc_knife','st_guard','u_sac_imp','u_sac_bomber'].map(id=>D.makeHeroInstance(id));
    Object.assign(b,{hand,slots:[null,null,null],slot3Locked:false,discardSealed:false,discardsLeft:5,disarmedUid:null,pendingKnives:[],...opts});
    a.run.roster=hand.concat(b.drawPile);a.discardPicks.clear();a.cancelTapDeploy();a._clearBattleDetails();a.syncBattleUI();
  },opts);
  try{
    await page.goto(origin);
    await page.waitForSelector('#boot-preloader',{state:'hidden',timeout:20000});
    await page.evaluate(()=>{
      window.a=MT.app;window.D=MT.V14_DATA;a.tap=null;
      Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true});
      a.startNewRun('hero_02',true);
    });
    await page.waitForSelector('.exp-card');
    await page.evaluate(()=>{
      MT.ExpeditionUI.close();
      a.run.journey.choices=['u_disc_juggler','u_poi_plaguerat','u_frz_chisel'];
      a._chooseStarter();
    });
    await page.waitForSelector('.exp-card .exp-knife');await shot('初遇飞刀');
    await page.locator('.exp-card').first().click();
    await page.waitForFunction(()=>a.battle&&!a.busy);await page.waitForSelector('#hero-sortie-veil',{state:'hidden',timeout:10000});
    await page.evaluate(()=>{window.b=a.battle;MT.tips.clear()});
    await reset();
    await page.evaluate(()=>{window.origLevels=b.slotLevels;b.slotLevels={slot1:2,slot2:2,slot3:3,hand:1};a.syncBattleUI()});
    await click(empty(2));await shot('阵位强化');await click(empty(2));
    await page.evaluate(()=>{b.slotLevels=origLevels;a.syncBattleUI()});
    assert.equal(await page.locator('.deploy-slot').count(),3);
    await click(empty(1));await click(empty(3));await click(empty(3));
    assert.equal(await page.locator('.deploy-slot[aria-pressed=true]').count(),0);
    await click(empty(1));await click(card(1));await verify([1,0,0]);
    await click(empty(2));await shot('先点空位');await click(card(2));await verify([1,2,0]);
    await click(empty(3));await click(card(3));await verify([1,2,3]);
    assert.equal(await page.locator('.deploy-slot').count(),0);
    await draw(unit(1),unit(2));await verify([2,1,3]);await draw(unit(2),card(2));await verify([2,0,3]);
    await click(empty(2));await draw(card(4),unit(1));await verify([4,0,3]);
    await click(empty(2));await draw(card(1),unit(1),true);await verify([4,0,3]);
    assert.equal(await page.locator('.deploy-slot[aria-pressed=true]').count(),0);
    await reset({slot3Locked:true});assert.equal(await page.locator(empty(3)).count(),0);
    await click(card(2));await shot('飞刀说明');await click(card(3));await click(card(4));await click(card(5));
    await verify([0,0,0],[2,3,4,5]);
    await click('#v14-card-tip .shg-bubble-head');await click(empty(2));await click(card(6));await verify([0,6,0],[2,3,4,5]);
    await click(empty(1));await click(card(2));await verify([2,6,0],[3,4,5]);
    await reset();await page.evaluate(()=>{b.disarmedUid=b.hand[0].uid;a.syncBattleUI()});
    await click(empty(2));await click(card(1));await verify([0,0,0]);await click(card(2));await verify([0,2,0]);
    await click(empty(1));await change('card');assert.equal(await page.locator('.deploy-slot').count(),0);
    await reset({slot3Locked:true});await click(card(1));assert(await page.locator(place(3)).isDisabled());await click(place(1));
    await verify([1,0,0]);await click(card(2));await shot('先点手牌');
    assert(await page.locator(place(1)).isDisabled());await click(place(2));await verify([1,2,0]);
    await click(card(4));assert.equal(await page.locator('.deploy-actions button:disabled').count(),3);
    await reset();for(const i of [1,2,3,4,5])await click(card(i));await verify([0,0,0],[1,2,3,4]);
    await shot('已选四张');await click(place(3));await verify([0,0,5],[1,2,3,4]);
    await draw(unit(3),card(1),true);
    assert.equal(await page.evaluate(()=>a.inspectedSlotIdx),-1);
    await click(unit(3));assert(!(await page.evaluate(()=>b.slots[2].sacTargetUid)));await click(unit(3));assert(await page.evaluate(()=>b.slots[2].sacTargetUid));
    await click(card(6));await click(place(1));await click(unit(1));await click(unit(1));assert(await page.evaluate(()=>b.slots[0].battleChoice===1));
    await reset();await page.evaluate(()=>{b.disarmedUid=b.hand[1].uid;a.syncBattleUI()});
    await click(card(2));assert(await page.locator('.deploy-blocked').isVisible());
    await reset({discardsLeft:0});await click(card(3));await click(place(3));await verify([0,0,3]);
    await page.evaluate(()=>{b.discardSealed=true;b.discardsLeft=3;a.syncBattleUI()});
    await click(card(2));await click(place(2));await verify([0,2,3]);
    await draw(card(4),unit(3));await verify([0,2,4]);
    await reset();await page.evaluate(()=>{b.pendingKnives=[{hero:b.hand[2],shots:100}];b.hand[1].weaponRune='w_iron';b.hand[1].soulSeal='s_tactic';a.syncBattleUI()});
    await click(card(1));await click(place(1));await shot('飞刀预估');await click(card(2));await shot('铭文详情');
    if(touch){
      // 从长正文下沿起滑，手指靠近部署按钮时也应优先滚动。
      const desc=page.locator('#v14-card-tip .shg-bubble-desc');
      await page.waitForTimeout(250);
      const r=await desc.boundingBox(),x=r.x+r.width*.5,y=r.y+r.height*.8;
      const before=await page.locator(place(2)).boundingBox();
      const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      await send('touchStart',[{x,y}]);
      for(let i=1;i<=8;i++)await send('touchMove',[{x,y:y-9*i}]);
      await send('touchEnd',[]);
      await page.waitForFunction(()=>document.querySelector('#v14-card-tip .shg-bubble-desc')?.scrollTop>4);
      const after=await page.locator(place(2)).boundingBox();
      assert(Math.abs(before.y-after.y)<1);
      await verify([1,0,0],[2]);
    }
    await click(place(2));await verify([1,2,0]);
    await change('slot');
    for(const props of [{discardsLeft:0},{discardSealed:true}]){
      await reset(props);await click(empty(3));await click(card(4));await verify([0,0,4]);
    }
    await click(empty(1));await click('#btn-draw-pile');await click('#rm-close-btn');assert.equal(await page.locator('.deploy-slot[aria-pressed=true]').count(),0);
    await reset();await click(empty(1));await click(card(2));await click(empty(2));
    await page.evaluate(()=>{b.bossHp=b.bossMaxHp=1e5;a.battleStage.setSpeed(3)});
    await click('#btn-bt-strike');assert.equal(await page.locator('.deploy-slot:visible').count(),0);
    await page.waitForFunction(()=>b.round>=2&&!a.busy,null,{timeout:15000});assert.equal(await page.locator('.deploy-slot[aria-pressed=true]').count(),0);
    await reset();await click(card(2));await click(card(3));await click('#btn-bt-discard');
    await page.waitForFunction(()=>!a.busy&&b.pendingKnives.length>0);await shot('已蓄飞刀');
    await click(empty(1));await click(card(1));await shot('换牌后上场');
    assert.deepEqual(errors,[]);
    console.log(mode,'PASS 选位、详情、换牌上限、已满、封锁、缴械、拖换撤、取消、技能、禁换、跨轮和飞刀反馈');
  }catch(e){await shot('错误');throw e}finally{await ctx.close()}
}
(async()=>{const browser=await chromium.launch({channel:'chrome'});try{for(const touch of [false,true])await run(browser,touch)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
