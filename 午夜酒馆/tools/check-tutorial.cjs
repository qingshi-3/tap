#!/usr/bin/env node
// 在项目目录启动静态服务，安装 playwright-core 和 Chrome 后运行
// TUT_SHOTS=/tmp/tutorial node tools/check-tutorial.cjs [端口号]
// 桌面和触摸分别使用独立临时上下文，不读取真实帐号和存档。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright-core');
const url = 'http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/';
const out = process.env.TUT_SHOTS;
const deploy = process.env.TAP_MODE || 'drag';
assert(['drag','slot','card'].includes(deploy));
if (out) fs.mkdirSync(out, { recursive: true });

async function play(browser, touch) {
  const mode = touch ? 'touch' : 'desktop';
  const page = await browser.newPage(touch
    ? { isMobile: true, hasTouch: true, viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 }
    : { viewport: { width: 1280, height: 720 } });
  const cdp = touch && await page.context().newCDPSession(page);
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const press = selector => page.locator(selector).first()[touch ? 'tap' : 'click']();
  const shot = async name => {
    const stage = await page.locator('#stage').boundingBox();
    assert(Math.abs(stage.y) < 1 && Math.abs(stage.y + stage.height - page.viewportSize().height) < 1,
      mode + '-' + name + ' stage: ' + JSON.stringify(stage));
    if (out) await page.screenshot({ path: out + '/' + mode + '-' + name + '.png' });
  };
  const step = async (index, name = index) => {
    await page.waitForFunction(i => {
      const t = MT.app.tutorial;
      return t.idx === i && t._readyShown && !t.root.classList.contains('waiting');
    }, index);
    await page.waitForTimeout(320); // 高亮框和气泡动画
    const text = await page.locator('.tut-text').innerText();
    const font = await page.locator('.tut-text').evaluate(el => getComputedStyle(el).fontSize);
    assert(text.trim() && !/undefined|NaN|null/.test(text), text);
    assert(parseFloat(font)>=26, font);
    console.log(mode, name, font, text.replace(/\n/g, ' '));
    await shot(name);
    await freeOfBubble('.tut-skip');
    assert(await page.locator('.tut-bubble').evaluate(el => {
      const r = el.getBoundingClientRect(), s = document.querySelector('#stage').getBoundingClientRect();
      return r.width && r.height && r.top >= s.top && r.bottom <= s.bottom &&
        r.left >= s.left && r.right <= s.right && el.scrollWidth <= el.clientWidth + 1;
    }), '气泡超出画面或内容溢出 ' + name);
    return text;
  };
  const freeOfBubble = async (selector, bubble = '.tut-bubble') => {
    const a = await page.locator(selector).first().boundingBox();
    const b = await page.locator(bubble).boundingBox();
    assert(a && b && (a.y >= b.y + b.height || b.y >= a.y + a.height ||
      a.x >= b.x + b.width || b.x >= a.x + a.width), bubble + ' overlaps ' + selector);
  };
  // 提示里提到的按钮、牌和预估必须在画面上亮着，光检查内存中的牌局无法发现遮挡。
  const spotlight = async selector => {
    await freeOfBubble(selector);
    assert(await page.locator(selector).first().evaluate(el => {
      const r = el.getBoundingClientRect(), x = r.x + r.width/2, y = r.y + r.height/2;
      return [...document.querySelectorAll('#tut-root [class^="tut-hole"]:not(.hidden)')].some(h => {
        const b = h.getBoundingClientRect();
        return b.left <= x && x <= b.right && b.top <= y && y <= b.bottom;
      });
    }), '缺少高亮 ' + selector);
  };
  const action = async (text, label, selector = '#btn-bt-strike') => {
    assert(text.includes(label), text);
    assert.equal(await page.locator(selector + ' b').innerText(), label);
    await spotlight(selector);
    assert(await page.locator(selector).isEnabled());
  };
  const card = async (id, last = false) => {
    const uid = await page.evaluate(({ id, last }) => {
      const hand = MT.app.getRemainingHand().filter(h => !id || h.id === id);
      return hand.at(last ? -1 : 0)?.uid;
    }, { id, last });
    assert(uid, 'hand: ' + id);
    return '#bt-cards-row .v14-card[data-uid="' + uid + '"]';
  };
  const drag = async (selector, slot, valid = true) => {
    const src = await page.locator(selector).boundingBox();
    const cv = await page.locator('#battle-canvas').boundingBox();
    const x = src.x + src.width / 2, y = src.y + src.height / 2;
    const slotX = await page.evaluate(n => MT.V14_DATA.SLOT_X[n], slot);
    const tx = cv.x + cv.width * slotX / 1280, ty = cv.y + cv.height * 350 / 720;
    if (touch) {
      const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
      await send('touchStart', [{ x, y }]);
      for (let i = 1; i <= 6; i++) {
        await send('touchMove', [{ x: x + (tx - x) * i / 6, y: y + (ty - y) * i / 6 }]);
      }
      await send('touchEnd', []);
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(tx, ty, { steps: 6 });
      await page.mouse.up();
    }
    if (valid) await page.waitForFunction(i => MT.app.battle.slots[i], slot);
    else assert(await page.evaluate(() => !MT.app.battle.slots.some(Boolean)));
  };
  const place = async (selector, slot, index, name = index) => {
    const uid = await page.locator(selector).getAttribute('data-uid');
    const pos = (slot + 1) + '号位';
    const matchesSlot = text => assert(text.replace(/\s/g,'').includes(pos), text);
    matchesSlot(await page.locator('.tut-text').innerText());
    await spotlight(selector);
    if (deploy === 'drag') {
      await drag(selector, slot);
    } else if (deploy === 'slot') {
      await press(`[data-deploy-slot="${slot}"]`);
      await page.waitForSelector(`[data-deploy-slot="${slot}"][aria-pressed="true"]`);
      const text = await step(index, name + '-slot');
      matchesSlot(text);
      await spotlight(selector);
      await press(selector);
    } else {
      await press(selector);
      await page.waitForSelector('#v14-card-tip:not(.hidden) .deploy-actions');
      const text = await step(index, name + '-card');
      matchesSlot(text);
      assert.equal(await page.locator('.deploy-actions button:disabled').count(), 2);
      assert.equal(await page.locator('.deploy-actions').getAttribute('data-deploy-uid'), uid);
      await spotlight(`[data-deploy-to="${slot}"]`);
      await press(`[data-deploy-to="${slot}"]`);
    }
    await page.waitForFunction(i => MT.app.battle.slots[i], slot);
    assert.equal(await page.evaluate(i => MT.app.battle.slots[i].uid, slot), uid);
  };
  const placeSecondBlade = async (slot, index) => {
    const first = await card('st_blade'), last = await card('st_blade', true);
    assert.notEqual(first, last);
    await spotlight(first);
    for (const selector of [first,last]) {
      assert(await page.locator(selector).evaluate(c => !c.classList.contains('tut-locked')));
    }
    await place(last, slot, index);
    assert.equal(await card('st_blade'), first);
  };
  const reward = () => page.evaluate(() => MT.app.meta.data.orbs * 10 + MT.app.meta.data.shards);
  const forecast = () => page.evaluate(() => {
    const a = MT.app, b = a.battle;
    const f = MT.V14_ENGINE.forecast(b, b.slots, a.getRemainingHand());
    return { hp: b.bossHp, hits: f.hits, dmg: f.directDmg, shield: f.shieldTotal, incoming: f.incomingDmg, lost: f.incomingLost };
  });
  try {
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
    // TUT_SDK=1 tests the packaged SDK on loopback, never a production collector.
    const sdk = process.env.TUT_SDK === '1';
    const received = [];
    if (sdk) {
      await page.addInitScript(() => { window.__mtTestCollector = true; window.tap = {}; });
      await page.route(url + '__tapdb_test_sink', async route => {
        const {name, properties} = route.request().postDataJSON();
        if (name.replace(/^#/, '').startsWith('tutorial_')) {
          const {test_build, step, replay} = properties;
          received.push({name:name.replace(/^#/, ''), test_build, step, replay});
        }
        await route.fulfill({status:200, contentType:'text/plain', body:'1'});
      });
    }
    if (deploy !== 'drag') await page.addInitScript(mode => localStorage.setItem('mt_deploy_mode_v1', mode), deploy);
    await page.goto(url);
    await page.waitForSelector('#btn-title-training');
    await page.waitForSelector('#boot-preloader',{state:'hidden'});
    await page.waitForTimeout(900);
    await shot('home');
    if (!touch) {
      await press('#btn-title-enter');
      await page.waitForSelector('#btn-prep-start');
      assert(await page.evaluate(()=>!MT.app.tutorial.active && !MT.app.meta.data.activeRun));
      await page.waitForSelector('#scene-transition:visible',{state:'hidden'});
      await page.evaluate(()=>MT.app.showTitleScreen());
    }
    await press('#btn-title-training');
    await page.waitForSelector('.tut-btn');
    await page.evaluate(() => MT.app.battleStage.setSpeed(5));
    await page.waitForSelector('#hero-sortie-veil', { state: 'hidden' });
    const start = await reward();
    assert.match(await step(0), /敌人/);
    await spotlight('.bt-squad-main');
    await press('.tut-skip');
    assert.match(await page.locator('.tut-confirm p').innerText(),/新手教学/);
    await press('.tut-confirm-no');
    await press('.tut-btn');
    const stats = await step(1);
    assert(stats.includes('攻击') && stats.includes('盾'), stats);
    assert.equal(await page.locator('.tut-text svg:visible').count(), 2);
    await spotlight('#bt-cards-row');
    await press('.tut-btn');
    assert.match(await step(2), /蓄势/);
    await press('.tut-btn');
    assert.match(await step(3), /斥候/);
    assert.equal(await page.locator('#btn-title-preview,#btn-shop-preview,#btn-bt-preview').count(), 0);
    // Wait past entrance transitions, then leave the drag demo running by itself.
    await page.waitForTimeout(550);
    const idle = await page.evaluate(async () => {
      const t = MT.app.tutorial, place = t._place;
      let calls = 0;
      t._place = function (...args) { calls++; return place.apply(this, args); };
      try {
        await new Promise(resolve => setTimeout(resolve, 650));
        return { calls, holes: t._holes.filter(h => !h.classList.contains('hidden')).length };
      } finally { t._place = place; }
    });
    assert.deepEqual(idle, { calls: 0, holes: 2 });
    await drag(await card('st_scout'), 2, false);
    await page.waitForSelector('#toast-banner.show');
    await place(await card('st_scout'), 0, 3);
    assert.equal(await page.locator('#toast-banner.show').count(), 0, '不应继续指示上一个位置');
    assert.match(await step(4), /易伤/);
    await placeSecondBlade(1, 4);
    const drummer = await step(5);
    assert(drummer.includes('右') && drummer.includes('剑客') && /再|多/.test(drummer), drummer);
    await place(await card('st_drummer'), 2, 5);
    const combo = await step(5, '5-ready'), first = await forecast();
    assert.equal(first.hits, 4);
    assert.equal(first.dmg, 210);
    assert(combo.includes(String(first.dmg)) && /4\s*段/.test(combo), combo);
    await spotlight('.v14-fc-metrics');
    assert.equal(await page.locator('.fc-dmg-num').innerText(), String(first.dmg));
    assert.match(await page.locator('.fc-outgoing .hits').innerText(), /4\s*段/);
    await action(combo, '出击');
    await press('#btn-bt-strike');
    const heavy = await step(6);
    assert(heavy.includes(String(await page.evaluate(()=>MT.app.battle.intent.dmg))) && heavy.includes('换牌'), heavy);
    assert.equal(await page.evaluate(() => MT.app.battle.bossHp), first.hp - first.dmg);
    const n = await page.evaluate(() => MT.app.battle.discardsLeft);
    assert(await page.evaluate(() => {
      const b = MT.app.battle;
      return b.round === 2 && b.drawPile.at(-1).id === 'st_guard' &&
        !b.hand.some(h => h.id === 'st_guard') &&
        b.hand.map(h => MT.V14_DATA.unitDefOf(h)).sort((a,b)=>b-a).slice(0,3).reduce((a,b)=>a+b) < b.intent.dmg;
    }));
    assert.equal(await page.locator('#bt-cards-row .v14-card:not(.tut-locked)').count(), 1);
    const pick = await card('st_scout');
    await spotlight(pick);
    const wrong = await page.locator(await card('st_blade')).boundingBox();
    await page[touch ? 'touchscreen' : 'mouse'][touch ? 'tap' : 'click'](wrong.x+30, wrong.y+45);
    assert.equal(await page.evaluate(() => MT.app.discardPicks.size), 0);
    await press(pick);
    await page.waitForFunction(() => MT.app.discardPicks.size === 1);
    await press(pick);
    await page.waitForFunction(() => !MT.app.discardPicks.size);
    await press(pick);
    const swap = await step(6, 'swap');
    assert(!(await page.locator('#v14-card-tip').isVisible()));
    assert.match(swap, /弃/);
    await action(swap, '确认换牌', '#btn-bt-discard');
    await press('#btn-bt-discard');
    assert((await step(7)).includes('13'));
    assert.equal(await page.evaluate(() => MT.app.battle.discardsLeft), n - 1);
    assert.equal(await page.locator('.tut-effect .v14-card-perk').count(), 1);
    await place(await card('st_guard'), 2, 7);
    const leak = await step(8), f = await forecast();
    assert(f.shield===18 && f.lost===3 && leak.includes('3'),leak);
    await spotlight('.v14-fc-metrics');
    assert.match(await page.locator('.v14-fc-metrics').innerText(), /受伤\s*3/);
    await placeSecondBlade(0, 8);
    const guard = await step(8, '8-safe');
    const safe = await forecast();
    assert(safe.incoming===21 && safe.shield===21 && safe.lost===0 && safe.dmg===110 && safe.hp===190, JSON.stringify(safe));
    await spotlight('.v14-fc-metrics');
    assert.match(await page.locator('.v14-fc-metrics').innerText(), /来袭\s*21[\s\S]*挡\s*21[\s\S]*无伤/);
    await action(guard, '出击');
    await page.evaluate(() => {
      const stage = MT.app.battleStage, popup = stage.spawnPopup;
      stage.spawnPopup = function(...args) {
        if (String(args[2]).includes('完美格挡')) window.guardContact = args[2];
        return popup.apply(this,args);
      };
      stage.setSpeed(1);
    });
    await press('#btn-bt-strike');
    await page.waitForFunction(() => window.guardContact?.includes('21'));
    assert.equal(await page.evaluate(()=>MT.app.battleStage.scoring.fade),0,'进攻计分板遮挡格挡提示');
    await shot('contact');
    await page.waitForSelector('.tut-guard:not(.hidden)');
    await page.waitForTimeout(500);
    const result = await page.locator('.tut-guard').innerText();
    assert.match(result,/完美格挡[\s\S]*重击 21，护盾挡下 21[\s\S]*100 → 100/);
    assert(await page.evaluate(() => {
      const a=MT.app,b=a.battle;
      a.battleStage.setSpeed(5);
      return b.round===2 && b.bossHp===80 && b.squadHp===100 && !b.tutorialFinale && a.busy;
    }));
    await shot('guard');
    await press('.tut-continue');
    assert.match(await step(9), /80/);
    assert(await page.evaluate(()=>MT.app.battle.bossHp===80 && MT.app.battle.round===3 &&
      MT.app.battle.bossCfg.id==='b_antiswarm' && MT.app.battle.intent.kind==='prep'));
    await placeSecondBlade(0,9);
    assert.match(await step(9,'second'),/40/);
    await place(await card('st_blade'),1,9,'second');
    const lethal = await step(9,'lethal');
    await action(lethal,'斩杀');
    assert.equal((await forecast()).dmg,80);
    assert.equal(await page.locator('.fc-dmg-num').innerText(),'80');
    await press('#btn-bt-strike');
    await page.waitForSelector('#tavern-view:not(.hidden)',{timeout:30000});
    const gold = () => page.locator('#hud-gold').innerText();
    const relic = '[data-buyr="0"]', pack = '[data-pack-idx="0"]';
    assert.match(await step(10,'shop'), /先驱翼矛/);
    assert.equal(await gold(),'12G');
    await page.locator('#deck-overview-panel').press('Enter');
    assert(!await page.locator('#roster-modal').isVisible());
    await spotlight(relic);
    await spotlight('#hud-gold');
    await spotlight('#shop-gold-icon');
    const inspect = async (sel, idx, name, label) => {
      await press(sel);
      await page.waitForSelector('#sdp-btn-confirm');
      assert((await step(idx,name)).includes(label));
      assert((await page.locator('#sdp-btn-confirm').innerText()).includes(label));
      await spotlight('#sdp-btn-confirm');
      await freeOfBubble('#shop-detail-popover');
    };
    await press('#btn-shop-next');
    assert.equal(await page.evaluate(()=>MT.app.run.phase),'shop');
    await inspect(relic,10,'buy','确认购入');
    await press('#sdp-btn-cancel');
    await page.waitForSelector('#sdp-btn-confirm',{state:'hidden'});
    assert.equal(await gold(),'12G');
    await inspect(relic,10,'buy','确认购入');
    await press('#sdp-btn-confirm');
    assert.match(await step(11,'pack'),/普通招募包/);
    assert.equal(await gold(),'6G');
    await spotlight('#top-relic-rack [data-ridx="0"]');
    await spotlight(pack);
    await inspect(pack,11,'open','开包');
    assert.match(await page.locator('#shop-detail-popover').innerText(),/首回合抽到/);
    await press('#sdp-btn-confirm');
    await page.waitForSelector('#pr-root.is-sealed');
    await page.waitForTimeout(650);
    await shot('sealed');
    assert.equal(await page.locator('#pr-root [data-act="abandon"]').count(),0);
    await press('#pr-root .pr-pack');
    await page.waitForSelector('#pr-root [data-act="all"]:enabled');
    await page.waitForTimeout(380);
    await shot('flip');
    await press('#pr-root [data-act="all"]');
    await page.waitForFunction(()=>MT.app.packReveal.phase==='pick' && !MT.app.packReveal.busy);
    await page.waitForTimeout(400);
    await shot('choice');
    const pickIndex = ({slot:0,card:1,drag:2}[deploy]+(touch && deploy!=='slot'?1:0));
    const chosen = await page.evaluate(i=>MT.app.activePackState.instances[i],pickIndex);
    await press('#pr-root .pr-card[data-i="'+pickIndex+'"]');
    const depart = await step(12,'depart');
    assert(depart.includes(chosen.shortName) && depart.includes('挑战首领'),depart);
    assert.equal(await gold(),'2G');
    await spotlight('#btn-shop-next');
    assert.match(await page.locator('#boss-bounty-panel').innerText(),/蓄势.*重击/);
    assert.equal(await reward(),start);
    await press('#btn-shop-next');
    await page.waitForSelector('#tut-practice');
    await page.waitForSelector('#scene-transition:visible',{state:'hidden'});
    await page.waitForTimeout(500);
    assert((await page.locator('#tut-practice').innerText()).includes(chosen.shortName));
    assert.equal(await page.locator('#tut-practice').evaluate(el=>getComputedStyle(el).pointerEvents),'none');
    assert.equal(await page.locator('.tut-locked,.tut-nodrag,.tut-place,html.tut-on').count(),0);
    assert(await page.evaluate(uid=>{
      const a=MT.app,b=a.battle;
      a.battleStage.setSpeed(5);
      return !a.tutorial.active && !a.tutorial._changes && b.hand[0].uid===uid &&
        a.run.roster.filter(h=>h.uid===uid).length===1 && b.bossHp===500 &&
        b.relics.length===1 && b.relics[0].id==='r_first_encore' && a.run.heroEvolutions.length===0;
    },chosen.uid));
    await freeOfBubble('#bt-relic-chain','#tut-practice');
    await freeOfBubble('#bt-cards-row','#tut-practice');
    await shot('free');
    const freePlace = async (sel,slot) => {
      if(deploy==='drag') await drag(sel,slot);
      else if(deploy==='slot') {
        await press('[data-deploy-slot="'+slot+'"]');
        await press(sel);
      } else {
        await press(sel);
        await press('[data-deploy-to="'+slot+'"]');
      }
      await page.waitForFunction(i=>MT.app.battle.slots[i],slot);
    };
    // 违背推荐照样可以自由操作。模拟一次战败，复核本关重试不重复收费。
    if (!touch && deploy==='slot') {
      const extra = await page.evaluate(()=>MT.app.battle.hand.slice(1,3).map(h=>h.uid));
      for (const uid of extra) await press('#bt-cards-row [data-uid="'+uid+'"]');
      assert.equal(await page.evaluate(()=>MT.app.discardPicks.size),2);
      await press('#btn-bt-discard');
      await page.waitForFunction(()=>!MT.app.busy && MT.app.battle.roundUsedDiscard);
      await freePlace('#bt-cards-row [data-uid="'+chosen.uid+'"]',2);
      await press('#btn-bt-strike');
      await page.waitForFunction(()=>!MT.app.busy && MT.app.battle.round===2);
      assert.equal(await page.evaluate(()=>MT.app.battle.intent.dmg),25);
      await page.evaluate(()=>MT.app.finishBattle(false));
      await page.waitForSelector('.tut-try');
      assert.match(await page.locator('.tut-retry p').innerText(),/满血重试/);
      await shot('retry');
      await press('.tut-try');
      await page.waitForSelector('#tut-practice');
      assert(await page.evaluate(uid=>{
        const a=MT.app,b=a.battle;
        a.battleStage.setSpeed(5);
        return b.hand[0].uid===uid && b.squadHp===100 && b.round===1 && a.run.gold===2 && b.relics[0].id==='r_first_encore';
      },chosen.uid));
      assert.equal(await reward(),start);
    }
    let rounds = 0;
    do {
      const round = ++rounds;
      assert(round<=8);
      const cards = await page.evaluate(()=>MT.app.getRemainingHand().slice(0,3).map(h=>h.uid));
      for(const i of [0,2,1]) {
        await freePlace('#bt-cards-row [data-uid="'+cards[i]+'"]',i);
        if(round===1 && i===0) {
          assert.equal(await page.locator('#tut-practice').count(),0);
          await page.waitForTimeout(400);
          await shot('new-unit');
        }
      }
      const f = await forecast();
      console.log(mode,chosen.shortName,round,f.hp,f.dmg);
      await page.waitForTimeout(310);
      await shot('free-'+round);
      await press('#btn-bt-strike');
      await page.waitForFunction(r=>MT.app.battle.round>r && !MT.app.busy ||
        MT.app.battle.tutorialFinale,round,{timeout:30000});
    } while(!await page.evaluate(()=>!!MT.app.battle.tutorialFinale));
    await page.waitForSelector('.tut-awaken:not(.hidden)');
    await page.waitForTimeout(820);
    await shot('awaken');
    assert((await page.locator('.tut-awaken span').innerText()).includes('击败了幻影构装'));
    const prep = await step(14,'knives');
    assert.match(prep,/青刃绯披风/);
    assert.match(await page.locator('#bt-discard-counter').innerText(),/飞刀.*100/);
    await spotlight('#bt-discard-counter');
    await spotlight('#bt-relic-chain');
    await action(prep,'确认换牌','#btn-bt-discard');
    assert.equal(await page.locator('#bt-cards-row .discard-pick').count(),2);
    assert.equal(await reward(),start);
    if (deploy==='card' && !touch) {
      await press('.tut-skip');
      assert(!await page.locator('.tut-confirm').isVisible());
    } else {
      await press('#btn-bt-discard');
      await page.waitForFunction(()=>MT.app.battle.roundUsedDiscard && !MT.app.busy);
      const armed=await step(14,'armed');
      await action(armed,'斩杀');
      await spotlight('#bt-discard-counter');
      await spotlight('#bt-relic-chain');
      await spotlight('.fc-outgoing');
      assert.match(await page.locator('#bt-discard-counter').innerText(),/已蓄飞刀 100 把/);
      assert((await forecast()).dmg>=290000);
      await press('#btn-bt-strike');
      await page.waitForFunction(()=>MT.app.battleStage.knifeVolley?.landed>=10);
      await shot('fire');
      await page.waitForFunction(()=>MT.app.battleStage.knifeVolley?.landed>=50);
      await shot('storm');
      assert.match(await page.locator('#bt-wave-text').innerText(), /后期演示/);
      await page.waitForSelector('.tut-finish-go',{timeout:30000});
      assert.deepEqual(await page.evaluate(()=>MT.app.tutorial.score),{damage:291333,knives:100});
      assert.equal(await page.evaluate(()=>MT.app.battle.bossHp),0);
    }
    assert.match(await page.locator('.tut-result').innerText(), /击败了幻影构装/);

    const takeaway = await page.locator('.tut-finish-list').innerText();
    assert(takeaway.includes('鼓手') && takeaway.includes('剑客'), takeaway);
    await page.waitForTimeout(510);
    await shot('finish');
    await press('.tut-finish-go');
    assert.equal(await page.evaluate(()=>MT.app.discardPicks.size),0);
    assert(await page.evaluate(() => !MT.app.tutorial._changes && !MT.app.tutorial._frame));
    assert.equal(await reward(), start + 10);
    assert(await page.evaluate(() => MT.app.meta.data.tutorialDone && MT.app.meta.data.tutorialRewarded && !MT.app.meta.data.activeRun));
    assert.equal(await page.locator('.tut-locked,.tut-nodrag').count(), 0);

    // 独立临时账号先保存一局其他主将，再重看并跳过，验证选将、存档和奖励。
    await page.evaluate(() => {
      const a = MT.app;
      if (!a.meta.data.unlockedHeroes.includes('hero_02')) a.meta.data.unlockedHeroes.push('hero_02');
      a.selectMusterHero('hero_02', false);
      a.startNewRun('hero_02');
    });
    await page.locator('#expedition-choice [data-expedition-id]').first().click();
    await page.waitForSelector('#hero-sortie-veil', { state: 'hidden' });
    await page.evaluate(() => MT.app.exitToTitleFromRun());
    // 退出正式局会结算游玩时间，以回到标题时的存档为准。
    const saved = await page.evaluate(() => JSON.stringify(MT.app.meta.data.activeRun));
    assert.equal(JSON.parse(saved).hero.id, 'hero_02');
    assert.equal(await page.evaluate(() => MT.app.meta.data.selectedHeroId), 'hero_02');
    await press('#btn-title-settings');
    await press('#btn-title-tutorial');
    await page.waitForSelector('.tut-btn');
    await press('.tut-skip');
    await press('.tut-confirm-yes');
    if (sdk) {
      for (let n=0; n<100 && !received.some(e=>e.name==='tutorial_skip'); n++) await page.waitForTimeout(50);
      if (out) fs.writeFileSync(out+'/'+mode+'-events.json', JSON.stringify(received,null,2));
      const events = received.map(e=>[e.name, e.step, e.replay]);
      const expected = Array.from({length:15},(_,i)=>['tutorial_step',i+1,false]);
      if (!touch && deploy==='slot') expected.splice(14,0,['tutorial_fail',14,false]);
      assert.deepEqual(events, [['tutorial_start',undefined,false],...expected,
        ['tutorial_finish',undefined,false],['tutorial_start',undefined,true],
        ['tutorial_step',1,true],['tutorial_skip',1,true]]);
      assert(received.every(e=>e.test_build==='h5_web_1228_recovery'));
      console.log(mode,'TapDB 教学首次、重试去重、完成、重玩跳过通过');
    }
    assert.equal(await reward(), start + 10);
    assert(await page.evaluate(() => !MT.app.run && !MT.app.tutorial.active));
    assert.equal(await page.evaluate(() => MT.app.meta.data.selectedHeroId), 'hero_02');
    assert.equal(await page.evaluate(() => JSON.stringify(MT.app.meta.data.activeRun)), saved);
    await page.evaluate(() => MT.app.startNewRun('hero_01', true));
    await page.locator('#expedition-choice [data-expedition-id]').first().click();
    await page.waitForFunction(() => MT.app.battle && !MT.app.busy && !MT.app.tutorial.active);
    await page.waitForSelector('#hero-sortie-veil', { state: 'hidden' });
    await page.evaluate(() => {
      MT.tips.clear();
      MT.tips.show('test_first', '选牌时让出战场。');
      MT.tips.show('test_second', '下一条。');
    });
    await page.waitForTimeout(380);
    await freeOfBubble('#bt-forecast-bar', '.tip-bubble');
    await shot('tip');
    await press(await card());
    await page.waitForTimeout(350);
    assert(await page.evaluate(() => MT.app.discardPicks.size && !MT.tips.showing && MT.tips.queue.length === 0 &&
      !MT.app.meta.shouldShowTip('test_first') && MT.app.meta.shouldShowTip('test_second')));
    await press(await card());
    await page.evaluate(() => {
      MT.tips.show('test_second', '下一条。');
      MT.tips.show('test_third', '已切场。');
      MT.app.finishBattle(true);
    });
    await page.waitForSelector('#po-next-btn');
    assert(await page.evaluate(() => !MT.tips.showing && !MT.tips.queue.length && MT.app.meta.shouldShowTip('test_third')));
    assert.deepEqual(errors, []);
    console.log(mode, 'OK');
  } catch (e) {
    await shot('error');
    console.error(errors);
    throw e;
  } finally {
    await page.context().close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    await play(browser, false);
    await play(browser, true);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
