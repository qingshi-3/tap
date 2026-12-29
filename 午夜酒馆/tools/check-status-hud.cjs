// Run against a local build. Keep the test battle in a fresh offline browser profile.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const p = await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    const base = 'http://127.0.0.1:' + (process.argv[2] || 8091);
    await p.route('**/*', r => r.request().url().startsWith(base + '/') ? r.continue() : r.abort());
    await p.goto(base);
    await p.waitForFunction(() => window.MT?.app);
    await p.waitForSelector('#boot-preloader', {state:'hidden'});
    await p.evaluate(() => {
      window.a = MT.app;
      a.tap = null;
      Object.assign(a.meta.data, {tutorialDone:true,tipsOff:true});
      a.startNewRun('hero_01',true);
    });
    await p.waitForFunction(() => a.battle || document.querySelector('.exp-card'));
    if (!await p.evaluate(() => !!a.battle)) await p.locator('.exp-card').first().tap();
    await p.waitForFunction(() => a.battle && !a.busy);
    await p.waitForSelector('#hero-sortie-veil',{state:'hidden'});
    await p.evaluate(() => {
      MT.tips.clear();
      window.b = a.battle;
      window.stageUI = a.battleStage;
      window.engine = MT.V14_ENGINE;
      window.card = id => MT.V14_DATA.makeHeroInstance(id);
      Object.assign(b, {bossHp:9999,bossMaxHp:9999,bossShield:0,bossCfg:{...b.bossCfg,traits:[]},
        intent:{kind:'mark',cat:'hit',markIdx:1,dmg:55,skillName:'点名斩'},
        bossFrost:5,bossPoison:27,bossVuln:true,vulnExtra:0.2, waveFreezeCount:0});
      b.hand[0].fightAtkPenalty = 16;
      a.syncBattleUI();
    });
    assert.equal(await p.locator('#bt-cards-row .battle-atk-penalty').first().textContent(), '攻−16');
    const shot = async name => {
      await p.waitForTimeout(250);
      if (process.env.UI_SHOTS) await p.screenshot({path:process.env.UI_SHOTS+'/'+name+'.png'});
    };
    const badges = () => p.evaluate(() => stageUI.bossBadges.map(c=>c.text));
    assert.deepEqual(await badges(),['冰霜 5/8','27','易伤']);
    const penalty = await p.locator('.battle-atk-penalty').first().boundingBox();
    const header = await p.locator('#bt-cards-row .v14-card-top').first().boundingBox();
    assert(penalty.y >= header.y + header.height - 1, 'penalty obscures tier');
    await shot('frost');
    await p.evaluate(() => {
      Object.assign(b,{bossFrost:8,robbedCard:card('u_frz_queen'),bossRagePct:.2,nextHitBonusPct:.3,
        fightTeamPct:.14,roundTeamAtkBonus:12});
      const starter = card('st_app_frost');
      for (const lv of [1, 4, 8]) {
        starter.baseLv = lv;
        const ice = stageUI.buildUnitCompactChips(starter).find(c=>c.icon==='frost');
        if (ice?.text !== '冰冻或+' + (lv + 2)) throw Error('dynamic frost at level ' + lv);
      }
      const h = card('u_frz_chisel');
      if (!a.uiOf(h).freezeFallback) throw Error('Conditional freeze');
      Object.assign(h,{ui:{frost:4,shield:10,vuln:true},weaponRune:'w_poison'});
      b.slots = [h,null,null];
      stageUI.syncSlots(b.slots);
      a.syncBattleHudOnly();
    });
    assert.equal((await badges()).length,6);
    assert.equal(await p.evaluate(()=>stageUI.slotUnits[0].effectChips.length),5);
    await shot('stacked');
    await p.evaluate(() => {
      window.testHand = b.hand;
      b.slots[1] = card('st_app_frost');
      b.slots[2] = card('u_poi_corroder');
      b.hand = [...b.slots,...b.hand.slice(3)];
      b.slotLevels = {slot1:2,slot2:3,slot3:1,hand:1};
      b.slotMods = {slot1:['sm_shield'],slot2:['sm_frost','sm_mult'],slot3:[],hand:[]};
      a.syncBattleUI();
    });
    await shot('full-team');
    await p.evaluate(() => {
      b.hand = window.testHand;
      b.slotLevels = {slot1:1,slot2:1,slot3:1,hand:1};
      b.slotMods = {slot1:[],slot2:[],slot3:[],hand:[]};
    });
    await p.evaluate(async () => {
      const check = (ok,msg) => { if (!ok) throw Error(msg); };
      const frost = () => stageUI.bossBadges.find(x=>x.icon==='frost');
      check(a._buildBossInspectHtml(b).includes('×1.6'),'vulnerability');
      check(frost().text==='冰霜 8/8' && frost().bg==='#9af6ff','ready');
      Object.assign(b,{robbedCard:null,nextHitBonusPct:0,bossRagePct:0,roundTeamAtkBonus:0,fightTeamPct:0,
        bossVuln:false,bossPoison:0,slots:[null,null,null],hand:[card('u_frz_queen')]});
      b.bossCfg.traits=['icy'];
      a.syncBattleHudOnly();
      check(frost().text==='冰霜 8/6','icy and discount: '+frost().text);
      b.hand=[]; a.syncBattleHudOnly();
      check(frost().text==='冰霜 8/11','icy');
      b.bossCfg.traits=[];
      b.intent={kind:'heavy',cat:'hit',dmg:10,skillName:'重击'};
      const rock=card('u_frz_chisel');
      b.hand=[rock]; b.slots=[rock,null,null]; b.bossFrost=8;
      a.syncBattleUI();
      check(stageUI.bossIntent.projectedSkip && !b.bossFrozen && frost().text==='冰霜 8/8','skip preview before freeze');
      b.slots=[null,null,null];
      a.syncBattleUI();
      check(!stageUI.bossIntent.projectedSkip,'cancel preview');
      b.hand=[];
      const strike = async (id,n) => {
        b.slots=[card(id),null,null]; b.bossFrost=n;
        const snap=a.snapshotBattleHud();
        const {events}=engine.executeStrike(b,b.slots,[],b.slots.filter(Boolean));
        await stageUI.playEvents(events.filter(e=>['freeze','boss_status'].includes(e.type)||e.frost!=null),a.makePlayEventHooks(snap));
        check(snap.bossFrost===b.bossFrost && snap.bossFrozen===!!b.bossFrozen,'animation '+id);
      };
      await strike('u_frz_chisel',1);
      check(frost().text==='冰霜 5/8','gain');
      await strike('u_frz_chisel',11);
      check(frost().text==='冰冻' && stageUI.bossBadges[1].text==='冰霜 3/12' && stageUI.frozenSkip,'freeze');
      check(a._buildBossInspectHtml(b).includes('跳过行动'),'skip in intent');
      const end=()=>engine.onBossActAndRoundEnd(b,b.slots,[],b.intent,[]);
      check(end().some(e=>e.type==='frozen_skip'),'skip');
      a.syncBattleHudOnly();
      check(frost().text==='冰冻' && stageUI.bossBadges[1].text==='冰霜 2/12' && !stageUI.frozenSkip,'carry');
      const detail=a._buildBossInspectHtml(b);
      check(detail.includes('敌人行动前解除') && detail.includes('加成仍然生效') && !detail.includes('跳过行动'),'carry details');
      const snap=a.snapshotBattleHud();
      const next=end();
      check(next.some(e=>e.type==='shatter') && next.some(e=>e.type==='boss_attack'),'thaw');
      await stageUI.playEvents(next.filter(e=>e.type==='shatter'),a.makePlayEventHooks(snap));
      check(!snap.bossFrozen && frost().text==='冰霜 2/12','shatter');
      await strike('u_frz_chisel',12);
      check(frost().text==='冰冻' && stageUI.bossBadges[1].text==='冰霜 0/16','empty frost counter');
      await strike('t_frz_lord',3);
      check(!frost(),'clear frost');
      a.syncBattleHudOnly();
      check(!stageUI.bossBadges.length && !stageUI.teamBadges.length,'stale');
    });
    assert.deepEqual(errors,[]);
    console.log('PASS: mobile badges, stacked effects, thresholds, freeze, carry, thaw, cleanup');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
