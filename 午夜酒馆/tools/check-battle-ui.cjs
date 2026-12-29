// 从本地静态服务器加载游戏。使用独立的匿名上下文、真实鼠标或 CDP 触摸输入。
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const url = new URL('http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/');
const out = process.env.UI_SHOTS || process.env.BATTLE_SHOTS;
if (out) fs.mkdirSync(out, { recursive: true });

async function check(browser, touch) {
  const mode = touch ? 'touch' : 'mouse';
  const viewport = touch ? { width: 844, height: 390 } : { width: 1280, height: 720 };
  const p = await browser.newPage({ viewport, isMobile: touch, hasTouch: touch, serviceWorkers: 'block' });
  p.setDefaultTimeout(9500);
  const errors = [];
  p.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
  await p.route('**/*', r => {
    const u = new URL(r.request().url());
    return u.origin === url.origin && !u.pathname.startsWith('/api/') ? r.continue() : r.abort();
  });
  const cdp = await p.context().newCDPSession(p);
  const shot = async label => {
    await p.waitForTimeout(250);
    if (out) await p.screenshot({ path: path.join(out, mode + '-' + label + '.png') });
    console.log(mode, label);
  };
  const center = async sel => {
    const el = p.locator(sel).first();
    await el.waitFor({ state: 'visible' });
    const pt = await el.evaluate(e => {
      const r = e.getBoundingClientRect();
      const next = e.matches('#bt-cards-row .v14-card') && e.nextElementSibling;
      const right = next ? Math.min(r.right, next.getBoundingClientRect().left) : r.right;
      const x = (r.x + right) / 2, y = r.y + r.height / 2;
      const at = document.elementFromPoint(x, y);
      return { x, y, blocked: e.contains(at) ? null : at?.outerHTML.slice(0,100) || 'offscreen' };
    });
    assert(!pt.blocked, sel + ' blocked by ' + pt.blocked);
    return { x: pt.x, y: pt.y };
  };
  const act = async sel => {
    const { x, y } = await center(sel);
    if (touch) await p.touchscreen.tap(x,y);
    else await p.mouse.click(x,y);
    await p.waitForTimeout(65);
  };
  const drag = async (sel, x, y) => {
    const src = await center(sel);
    const r = await p.locator('#battle-canvas').boundingBox();
    const dst = { x: r.x + r.width*x/1280, y: r.y + r.height*y/720 };
    if (touch) {
      const send = (type,touchPoints) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      await send('touchStart',[src]);
      for (let i = 1; i <= 8; i++) {
        await send('touchMove',[{ x: src.x+(dst.x-src.x)*i/8, y: src.y+(dst.y-src.y)*i/8 }]);
      }
      await send('touchEnd',[]);
    } else {
      await p.mouse.move(src.x,src.y);
      await p.mouse.down();
      await p.mouse.move(dst.x,dst.y,{steps:8});
      await p.mouse.up();
    }
    await p.waitForTimeout(125);
  };
  const visible = sel => p.locator(sel).first().waitFor({state:'visible'});
  const hidden = sel => p.locator(sel).first().waitFor({state:'hidden'});
  const within = async (sel,parent = '#stage') => {
    const r = await p.locator(parent).first().boundingBox();
    assert(r, parent);
    for (const e of await p.locator(sel).all()) {
      const c = await e.boundingBox();
      assert(c && c.x >= r.x-2 && c.y >= r.y-2 && c.x+c.width <= r.x+r.width+2 && c.y+c.height <= r.y+r.height+2, sel + ' outside ' + parent);
    }
  };
  const start = async id => {
    await p.evaluate(id => { window.a = MT.app; window.D = MT.V14_DATA; a.startNewRun(id,true); }, id);
    // 经典远征先完成初始队员三选一，再进入第一场战斗。
    await p.locator('#expedition-choice .exp-card').first().click();
    await p.waitForFunction(() => a.battle && a.battle !== window.b && !a.busy);
    await hidden('#hero-sortie-veil');
    await p.evaluate(() => { window.b = a.battle; MT.tips.clear(); });
  };
  const card = i => '#bt-cards-row .v14-card:nth-child(' + i + ')';
  const slot = i => '[data-hit-slot="' + i + '"]';
  const tip = '#v14-card-tip';
  const inspect = async kind => {
    await visible(tip + '[data-info="' + kind + '"]');
    await within(tip);
    const t = await p.locator(tip).boundingBox();
    const h = await p.locator(card(1)).boundingBox();
    assert(t.y + t.height <= h.y, kind + ' covers hand');
  };
  try {
    await p.goto(url.href);
    await p.waitForFunction(() => window.MT?.app);
    await p.waitForSelector('#boot-preloader', {state:'hidden'});
    // 使用游戏内置的 3 秒激励视频模拟。关闭平台对象，避免调用宿主 SDK。
    await p.evaluate(()=>{ MT.app.tap=null; });
    await start('hero_01');
    await shot('battle');
    const normalWidth = (await p.locator(card(1)).boundingBox()).width;
    const unlockSpeed = async () => {
      assert(await p.isVisible('.speed-offer'));
      await act('#bt-speed-btn');
      await act('#player-confirm-ok');
      await visible('#ad-sim-modal');
      await hidden('#ad-sim-modal');
      assert(await p.isHidden('.speed-offer'));
      assert.equal(await p.evaluate(()=>a.battleStage.speed),2);
    };
    await unlockSpeed();
    await act('#bt-speed-btn');
    assert.equal(await p.evaluate(()=>a.battleStage.speed),1);
    await act('#btn-bt-home');
    await act('#player-confirm-cancel');
    assert(await p.evaluate(()=>b===a.battle));
    await act('#btn-bt-roster');
    for (const s of ['#rm-tab-hands','#rm-tab-wiki','#rm-tab-roster']) {
      await act(s);
      await visible(s+'.active');
    }
    await act('#rm-close-btn');
    await act('#btn-bt-hands');
    await visible('#rm-tab-hands.active');
    await act('#rm-close-btn');
    const checkPiles = async () => {
      const [draw, discard, exile] = await p.evaluate(()=>[b.drawPile.length,b.discardPile.length,b.exhaustPile.length]);
      const piles = p.locator('.fc-piles');
      assert.equal(await piles.locator('#pile-draw-count').innerText(), String(draw));
      assert.equal(await piles.locator('#pile-discard-count').innerText(), String(discard));
      assert.equal(await piles.locator('#pile-exile-count').isVisible(), exile > 0);
      if (exile) assert.equal(await piles.locator('#pile-exile-count').innerText(), '离场 '+exile);
      for (const label of ['抽牌堆', '弃牌堆']) {
        const button = piles.getByRole('button',{name:'查看'+label});
        assert((await button.innerText()).includes(label));
        assert(await button.evaluate(el=>el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight));
      }
      const rect = await piles.boundingBox();
      assert(rect.x+rect.width <= (await p.locator('#bt-cards-row .v14-card').first().boundingBox()).x);
      assert(rect.y+rect.height <= (await p.locator('#btn-bt-discard').boundingBox()).y);
    };
    await checkPiles();
    await act('#btn-draw-pile');
    await visible('[data-pile-tab="draw"].active');
    await shot('draw');
    await act('[data-pile-tab="discard"]');
    await visible('.v16-pile-empty');
    await act('#rm-close-btn');
    const metrics = await p.evaluate(()=>{
      const pool = D.SHOP_HEROES.map(x=>D.makeHeroInstance(x));
      const clipped = [];
      for (let i=0; i<pool.length; i+=9) {
        b.hand = pool.slice(i,i+9);
        a.syncBattleUI();
        document.querySelectorAll('#bt-cards-row .v14-card').forEach((el,n)=>{
          for (const sel of ['.v14-card-perk','.v14-card-name','.v14-card-top']) {
            const field = el.querySelector(sel);
            if (field.scrollWidth > field.clientWidth+1 || field.scrollHeight > field.clientHeight+2) {
              clipped.push([b.hand[n].tplId,sel]);
            }
          }
        });
      }
      return {count:pool.length,clipped};
    });
    console.log(mode,'unit cards',metrics.count);
    assert.deepEqual(metrics.clipped,[]);
    await p.evaluate(()=>{
      b.bossCfg.traits = ['armor','execute','bulwark','dodge','regen'];
      b.bossShield = 49; b.bossPoison = 8; b.bossFrost = 4; b.bossVuln = true; b.squadHp = 17;
      b.hand = ['u_frz_chisel','st_scout','t_frz_lord','u_bld_healblade','t_bld_slash','t_hnd_bridge',
        'u_core_twinblade','u_sac_glutton','st_blade'].map(x=>D.makeHeroInstance(x));
      b.hand[0].weaponRune = 'w_iron'; b.hand[0].soulSeal = 's_tactic';
      a.run.relics = b.relics = D.RELICS.slice(0,5).map(x=>D.makeRelicInstance(x));
      a.syncBattleUI();
    });
    await shot('dense');
    const checkHand = async () => {
      await within('#bt-cards-row .v14-card');
      const hand = await p.locator('#bt-cards-row .v14-card').all();
      const rects = await Promise.all(hand.map(el=>el.boundingBox()));
      assert(rects.some((r,i)=>i && r.x < rects[i-1].x+normalWidth-1), 'expected overlapping edges');
      for (const [i,r] of rects.entries()) {
        assert(Math.abs(r.width-normalWidth)<1, 'card width changed');
        if (i) assert(r.x-rects[i-1].x >= normalWidth * .45, 'too little exposed');
        await center(card(i+1));
      }
      await center('#btn-bt-discard');
      await center('#btn-bt-strike');
    };
    await checkHand();
    for (const i of [1,3,2]) await act(card(i));
    assert(await p.evaluate(()=>[0,1,2].every(i=>a.discardPicks.has(b.hand[i].uid))));
    await checkHand();
    await shot('multi-pick');
    for (const i of [2,3,1]) await act(card(i));
    assert.equal(await p.evaluate(()=>a.discardPicks.size),0);
    await act('#bt-boss-box');
    await inspect('boss');
    await shot('boss');
    const desc = tip+' .shg-bubble-desc';
    if (touch) await drag(desc,710,78);
    else {
      const pt = await center(desc);
      await p.mouse.move(pt.x,pt.y);
      await p.mouse.wheel(0,150);
    }
    await p.waitForFunction(()=>document.querySelector('#v14-card-tip .shg-bubble-desc')?.scrollTop>5);
    await act('#bt-hero-medallion');
    await hidden(tip);
    await visible('#bt-hero-tip');
    await act('#bt-relic-chain .v14-relic-chip');
    await hidden('#bt-hero-tip');
    await inspect('relic');
    await act('#bt-relic-chain .v14-relic-chip');
    await hidden(tip);
    await act(card(1));
    await inspect('hand');
    await checkHand();
    await shot('inspect');
    await act(card(1));
    assert.equal(await p.evaluate(()=>a.discardPicks.size),0);
    await p.evaluate(()=>{b.slot3Locked = true; b.discardSealed = true; a.syncBattleUI();});
    await act(card(1));
    await inspect('hand');
    assert.equal(await p.evaluate(()=>a.discardPicks.size),0);
    await act(tip);
    await hidden(tip);
    const [x1,x2,x3] = await p.evaluate(()=>D.SLOT_X);
    await drag(card(1),960,340);
    await drag(card(1),x3,340);
    assert(await p.evaluate(()=>!b.slots.some(Boolean)));
    await p.evaluate(()=>{b.slot3Locked=false;b.discardSealed=false;a.syncBattleUI()});
    await drag(card(1),x1,350);
    await drag(card(2),x2,350);
    await act(slot(0));
    await inspect('unit');
    await shot('unit');
    await act(slot(1));
    assert.equal(await p.evaluate(()=>a.inspectedSlotIdx),1);
    await drag(slot(1),x1,350);
    assert(await p.evaluate(()=>b.slots[0].uid===b.hand[1].uid));
    await drag(slot(1),380,570);
    assert(await p.evaluate(()=>!b.slots[1]));
    await drag(slot(0),x3,350);
    assert(await p.evaluate(()=>b.slots[2].uid===b.hand[1].uid));
    await p.evaluate(()=>{
      b.hand[4] = D.makeHeroInstance('u_frz_chisel');
      b.hand[4].weaponRune = 'w_iron'; b.hand[4].soulSeal = 's_tactic';
      a.syncBattleUI();
    });
    await act(card(5));
    await inspect('hand');
    await shot('counter');
    const counter = await p.locator('#bt-discard-counter').boundingBox();
    assert((await p.locator(tip).boundingBox()).y >= counter.y+counter.height);
    await act(card(5));
    await p.evaluate(()=>{
      b.hand[0]=D.makeHeroInstance('u_sac_imp');
      b.hand[2]=D.makeHeroInstance('u_sac_bomber');
      a.syncBattleUI();
    });
    await drag(card(1),x1,350);
    await drag(card(3),x2,350);
    await act(slot(0));
    await act(slot(0));
    assert(await p.evaluate(()=>!!b.slots[0].sacTargetUid));
    await act(slot(1));
    await act(slot(1));
    assert(await p.evaluate(()=>b.slots[1].battleChoice===1));
    await shot('choice');
    await act('#btn-bt-home');
    await act('#player-confirm-ok');
    await visible('#title-screen-view');
    await start('hero_03');
    await p.evaluate(()=>{
      b.heroPassive.evoFx.pickDraw=true;
      b.drawPile=['u_frz_chisel','st_scout','t_frz_lord','u_bld_healblade','t_bld_slash','t_hnd_bridge','st_blade'].map(x=>D.makeHeroInstance(x));
      a.syncBattleUI();
    });
    for (let i=1; i<=5; i++) await act(card(i));
    assert.equal(await p.evaluate(()=>a.discardPicks.size),4);
    await act('#btn-bt-discard');
    await visible('[data-pick]');
    assert.equal(await p.locator('[data-pick]').count(),5);
    await shot('pick');
    await within('[data-pick]');
    assert(await p.locator('[data-pick] .v14-card-perk').evaluateAll(els =>
      els.every(e=>e.scrollHeight<=e.clientHeight+1 && e.scrollWidth<=e.clientWidth+1)
    ));
    for (let i=0; i<5; i++) {
      const s = '[data-pick="'+i+'"]';
      await within(s+' .pack-slot-tag',s);
      await center(s);
    }
    await act('[data-pick="2"]');
    await p.waitForFunction(()=>!a.busy && b.exhaustPile.length===1);
    await hidden('.v14-pickdraw-overlay');
    await checkPiles();
    await act('#btn-discard-pile');
    await visible('[data-pile-tab="discard"].active');
    await act('[data-pile-tab="exile"]');
    await shot('exile');
    await visible('#rm-body .v16-codex-card');
    await act('[data-pile-tab="draw"]');
    await act('#rm-close-btn');
    // 兼容带有旧广告额度的存档，常用换牌按钮在耗尽后也不能触发广告。
    await p.evaluate(()=>{b.discardsLeft=0;a.run.adFilterLeft=1;a.syncBattleUI();});
    assert.doesNotMatch(await p.innerText('#btn-bt-discard'), /广告|AD|调度/);
    await act('#btn-bt-discard');
    assert(await p.isHidden('#ad-sim-modal'));
    assert.equal(await p.evaluate(()=>b.discardsLeft),0);
    await shot('out-of-swaps');
    const lose = wave => p.evaluate(wave=>{
      Object.assign(a.run,{wave,chapter:wave,chaptersCleared:wave-1,adReviveLeft:1});
      b.wave=wave;
      a.finishBattle(false);
    },wave);
    await lose(2);
    await visible('#po-next-btn');
    assert(await p.isHidden('#btn-po-revive'));
    assert.equal(await p.evaluate(()=>a.meta.data.activeRun),null);
    await act('#po-next-btn');
    await visible('#deck-select-modal');
    await start('hero_03');
    await lose(3);
    await visible('#btn-po-revive');
    await p.waitForTimeout(500);
    await shot('defeat');
    await center('#btn-po-revive');
    await act('#po-next-btn');
    await hidden('#btn-po-revive');
    assert(await p.isHidden('#btn-po-double-orbs'), '放弃复活后又出现翻倍广告');
    assert.equal(await p.evaluate(()=>a.meta.data.activeRun),null);
    await shot('defeat-final');
    await act('#po-next-btn');
    await visible('#deck-select-modal');

    await start('hero_02');
    await unlockSpeed();
    await lose(3);
    await visible('#btn-po-revive');
    await p.waitForTimeout(500);
    await act('#btn-po-revive');
    await visible('#ad-sim-modal');
    await hidden('#ad-sim-modal');
    await p.waitForFunction(()=>a.battle!==b && !a.busy && a.run.adReviveLeft===0);
    assert.equal(await p.evaluate(()=>a.meta.data.activeRun.adReviveLeft),0);
    await p.evaluate(()=>{window.b=a.battle;MT.tips.clear()});
    assert(await p.evaluate(()=>a.battleStage.speed===2 && a.run.speedUnlocked));
    await shot('revive');
    await act('#btn-hero-burst');
    assert(await p.evaluate(()=>b.skillArmed));
    await shot('skill');
    await act('#btn-hero-burst');
    assert(await p.evaluate(()=>!b.skillArmed));
    await p.evaluate(()=>{
      b.bossHp=1; b.bossShield=0; b.bossCfg.traits=[];
      b.hand[0]=D.makeHeroInstance('st_blade'); a.syncBattleUI();
    });
    await drag(card(1),x1,350);
    await act('#btn-bt-strike');
    await visible('#po-next-btn');
    await p.waitForTimeout(600);
    await shot('victory');
    await act('#po-next-btn');
    await visible('#tavern-view');
    await start('hero_01');
    for (const stage of [2,3]) {
      await p.evaluate(n=>a.openHeroEvolutionModal(n,()=>{window.evoDone=n}),stage);
      await shot('evo-'+stage);
      await within('[data-evo-idx]');
      await act('[data-evo-idx="'+(stage-2)+'"]');
      await p.waitForFunction(n=>window.evoDone===n,stage);
    }
    assert.equal(await p.evaluate(()=>a.run.heroEvolutions.length),2);
    await p.evaluate(()=>{
      window.reviewCalls = [];
      window.tap = { requestReview({success}) {
        window.reviewCalls.push({
          payoutClosed: document.getElementById('payout-modal').classList.contains('hidden'),
          atHall: !document.getElementById('deck-select-modal').classList.contains('hidden'),
          adClosed: document.getElementById('ad-sim-modal').classList.contains('hidden')
        });
        success({});
      }};
      a.tap = MT.V14_TAP.bridge;
      b.isOutpost=false; b.wave=a.run.maxWaves; a.run.chaptersCleared=7; a.run.ascension=1;
      a.finishBattle(true);
    });
    await visible('#po-next-btn');
    await p.waitForTimeout(1500);
    await visible('#po-card.is-final .ace-tableau.assembled');
    await p.locator('#po-card .ace-reward img').first().evaluate(img=>img.decode());
    await within('#po-rows');
    await shot('complete');
    await within('#po-card');
    await act('#btn-po-double-orbs');
    await visible('#ad-sim-modal');
    await hidden('#ad-sim-modal');
    await p.waitForFunction(()=>document.querySelector('#btn-po-double-orbs').disabled);
    assert.equal(await p.evaluate(()=>window.reviewCalls.length),0);
    await act('#po-next-btn');
    await visible('#deck-select-modal');
    assert.deepEqual(await p.evaluate(()=>window.reviewCalls),[{payoutClosed:true,atHall:true,adClosed:true}]);
    assert.deepEqual(errors,[]);
    console.log(mode, 'OK');
  } catch (err) {
    await shot('failure');
    throw err;
  } finally {
    await p.close();
  }
}

(async()=>{
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for (const touch of [false,true]) await check(browser,touch);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
