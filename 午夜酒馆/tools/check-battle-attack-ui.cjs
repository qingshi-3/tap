// UI_SHOTS=/tmp/attack node tools/check-battle-attack-ui.cjs 8091
// 独立浏览器存档，固定发牌，用实际换牌、出击按钮检验手牌和画布显示。
'use strict';
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = 'http://127.0.0.1:' + Number(process.argv[2] || 8091);
const out = process.env.UI_SHOTS;
async function check(browser, mobile) {
  const mode = mobile ? 'touch' : 'desktop';
  const p = await browser.newPage({
    viewport:mobile ? {width:844,height:390} : {width:1280,height:720},
    isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'
  });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on('pageerror', e => {errors.push(e.message); console.error(e.stack);});
  const shot = name => out && p.screenshot({path:out+'/'+mode+'-'+name+'.png'});
  const tap = sel => mobile ? p.locator(sel).tap() : p.locator(sel).click();
  const card = i => '#bt-cards-row .v14-card:nth-child('+i+')';
  const atk = i => p.locator(card(i)+' .v14-card-atk').textContent();
  const head = () => p.evaluate(() => a.battleStage.slotUnits[0].effectChips.map(c=>c.text));
  try {
    await p.route('**/*', r => {
      const url = new URL(r.request().url());
      return url.origin === base && !url.pathname.startsWith('/api/') ? r.continue() : r.abort();
    });
    await p.goto(base);
    await p.waitForFunction(()=>window.MT?.app);
    await p.waitForSelector('#boot-preloader',{state:'hidden'});
    await p.evaluate(()=>{
      window.a=MT.app;
      a.tap=null;
      Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true});
      a.startNewRun('hero_02',true);
    });
    await p.locator('.exp-card').first().click();
    await p.waitForFunction(()=>a.battle && !a.busy);
    await p.waitForSelector('#hero-sortie-veil',{state:'hidden'});
    await p.evaluate(()=>{
      MT.tips.clear();
      window.b=a.battle;
      window.make=id=>MT.V14_DATA.makeHeroInstance(id);
      const hand=['st_blade','u_disc_herald','u_disc_herald','st_guard','st_app_discard','st_blade'].map(make);
      Object.assign(b,{bossCfg:{...b.bossCfg,traits:[],armor:0},bossHp:9999,bossMaxHp:9999,
        hand,slots:[hand[0],null,null],handLimit:6,drawPile:['st_guard','st_drummer','st_guard','st_scout'].map(make),
        relics:[],intent:{kind:'prep',cat:'prep',dmg:0,skillName:'蓄势'}});
      a.run.roster=hand.concat(b.drawPile);
      a.syncBattleUI();
    });
    assert.equal(await atk(1),'40');
    await tap(card(2));
    assert.match(await p.locator('#v14-card-tip').textContent(),/被换掉时/);
    await tap('#btn-bt-discard');
    await p.waitForFunction(()=>b.waveDiscardsCount===1&&!a.busy);
    assert.equal(await atk(1),'50');
    assert.equal(await atk(6),'40');
    assert.deepEqual(await head(),['50']);
    await shot('fixed');
    await tap(card(4));
    assert.match(await p.locator('#v14-card-tip').textContent(),/自身攻 30 · 本场 攻\+10/);
    await tap('#btn-bt-discard');
    await p.waitForFunction(()=>b.waveDiscardsCount===2&&!a.busy);
    assert.equal(await atk(1),'50');
    assert.deepEqual(await head(),['50','伤+7%']);
    assert.equal(await p.locator(card(1)+' .battle-damage-pct').textContent(),'伤+7%');
    await p.evaluate(()=>{b.slots=[b.hand[1],b.hand[0],null];a.syncBattleUI();});
    await shot('percent');
    await tap('#btn-bt-strike');
    await p.waitForFunction(()=>a.busy && a.battleStage.slotUnits[1]?.effectChips[0].text==='58');
    assert.equal(await atk(1),'58');
    await shot('strike');
    await p.waitForFunction(()=>b.round===2&&!a.busy);
    assert.equal(await atk(2),'50');
    await p.evaluate(()=>{
      const hand=['st_blade','u_disc_gambit','t_disc_sharp','st_scout','u_disc_recycler'].map(make);
      Object.assign(b,{hand,slots:[hand[3],null,null],handLimit:5,drawPile:['st_guard','st_drummer'].map(make),
        discardPile:[],fightTeamAtkBonus:0,fightTeamPct:0});
      a.run.roster=hand.concat(b.drawPile);
      a.syncBattleUI();
    });
    await tap(card(2));
    await tap(card(3));
    await tap('#btn-bt-discard');
    await p.waitForFunction(()=>!a.busy && b.fightTeamAtkBonus===13);
    const popups=await p.evaluate(()=>a.battleStage.popups.filter(x=>x.growthUid).map(x=>[x.text,x.row]));
    assert.match(popups[0][0],/追风剑客.*永久.*\+15/);
    assert.match(popups[1][0],/金轮扇影客.*永久.*\+12/);
    assert.notEqual(popups[0][1],popups[1][1]);
    assert.equal(await atk(1),'68');
    assert.equal((await head())[0],'43');
    await shot('growth');
    await tap(card(1));
    await shot('detail');
    assert.match(await p.locator('#v14-card-tip').textContent(),/自身攻 55 · 本场 攻\+13/);
    await p.evaluate(()=>a.startWaveBattle(1,'boss'));
    await p.waitForFunction(()=>a.battle!==b && !a.busy);
    const next=await p.evaluate(()=>a.battle.hand.map((h,i)=>[h.shortName,h.atk,
      document.querySelectorAll('#bt-cards-row .v14-card-atk')[i].textContent]));
    for (const [name,own,shown] of next) assert.equal(shown,String(own),name);
    assert.deepEqual(await p.evaluate(()=>a.run.roster.slice(0,3).map(h=>h.atk)),[55,38,50]);
    // 换牌补抽时的判定也能让留手队员永久成长。
    await p.evaluate(()=>{
      window.b=a.battle;
      const hand=['u_dic_oracle','st_guard'].map(make);
      Object.assign(b,{hand,slots:[null,null,null],handLimit:2,drawPile:[make('st_app_dice')],discardsLeft:2,discardSealed:false});
      a.run.roster=hand.concat(b.drawPile);
      a.syncBattleUI();
    });
    await tap(card(2));
    await tap('#btn-bt-discard');
    await p.waitForFunction(()=>!a.busy && b.roundUsedDiscard);
    const growth=await p.evaluate(()=>a.battleStage.popups.find(x=>x.growthUid===b.hand[0].uid)?.text);
    assert.match(growth,/白面红袍巫.*永久.*\+(4|10) 攻/);
    assert.equal(await atk(1),growth.includes('+10')?'40':'34');
    assert.deepEqual(errors,[]);
    console.log('PASS',mode,'换牌、出击中加攻、增伤、永久成长分行、详情、回合和场次重置');
  } catch(e) {await shot('failure');throw e;}
  finally {await p.close();}
}
(async()=>{
  if(out) fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome'});
  try{for(const mobile of [false,true]) await check(browser,mobile);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
