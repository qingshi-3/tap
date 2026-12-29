// Usage: node tools/check-title-bridge.cjs <local port>. Fresh, offline player profiles only.
'use strict';
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const origin = 'http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/';

async function checkGapPolicy(p) {
  // Walk the probability range deterministically. Sample the duration separately
  // so the branch probability and the duration aren't artificially correlated.
  const gaps = await p.evaluate(()=>{
    const sample = MT.app.titleRain._speechGap.bind({});
    const random = Math.random, values = [];
    try {
      for (let i=0;i<100;i++) for (const fraction of [.001,.5,.999]) {
        let first = true;
        Math.random = ()=>{ if (first) { first=false; return (i+.5)/100; } return fraction; };
        const gap = sample();
        values.push(gap);
        if (gap < 8) {
          Math.random = ()=>0;
          if (sample() < 8) throw Error('Consecutive short speech gaps');
        }
      }
    } finally { Math.random=random; }
    return values;
  });
  assert(gaps.every(g=>Number.isFinite(g) && g>=5 && g<=16),'speech gap outside 5–16s');
  assert.equal(gaps.filter(g=>g<8).length,45,'expected 15% short gaps when eligible');
  assert(Math.min(...gaps)<5.1 && Math.max(...gaps)>15.9,'incomplete speech gap range');
}

async function advanceOpening(p) {
  // Leave the real deadline intact. Let the next animation frame deliver the line.
  await p.evaluate(()=>{
    const stage = MT.app.titleRain;
    if (stage.bubble) return;
    const due = stage.nextTalk;
    if (!Number.isFinite(due) || due<stage.time || due-stage.time>16.00001)
      throw Error('Invalid pending speech deadline: '+due);
    stage.time = Math.max(stage.time,due-.001);
    stage._updateSpeech(stage.time);
    if (stage.bubble) throw Error('Speech before its deadline');
    stage.time = due;
  });
  await p.waitForFunction(()=>!!MT.app.titleRain.bubble);
}

async function checkDialogue(p) {
  const catalogue = await p.evaluate(()=>MT.V14_DATA.SHOP_HEROES.map(card=>{
    const g = MT.BridgeGuests[card.id];
    return {id:card.id, area:g?.area, height:g?.height, lines:g?.lines};
  }));
  assert.equal(catalogue.length,107);
  const lines = new Map();
  for (const card of catalogue) {
    const {id,area,height,lines:entries} = card;
    assert(area>0 && height>0, id+' missing sprite dimensions');
    assert(Array.isArray(entries) && entries.length===5, id+' must have five lines');
    for (const line of entries) {
      assert(typeof line==='string' && line.trim() && [...line].length<=16, id+' invalid line: '+JSON.stringify(line));
    }
    assert.equal(new Set(entries.map(s=>s.trim())).size,5,id+' duplicate lines');
    lines.set(id,entries);
  }
  assert.equal(lines.size,107,'duplicate catalogue id');

  await checkGapPolicy(p);
  await advanceOpening(p);
  const histories = await p.evaluate(()=>{
    const stage = MT.app.titleRain;
    const group = stage.warband;
    const history = new Map(group.map(h=>[h,[]]));
    const record = (h,auto)=>{
      if (stage.speaker!==h || !stage.bubble?.isConnected || document.querySelectorAll('.bridge-speech').length!==1)
        throw Error('Missing or stale speech bubble for '+h.cardId);
      const gap = stage.nextTalk-stage.talkUntil;
      if (!(stage.talkUntil>stage.time && gap>=4.99999 && gap<=16.00001))
        throw Error((auto?'Automatic':'Manual')+' gap after bubble: '+gap);
      history.get(h).push({text:stage.bubble.textContent,auto});
    };
    for (let turn=0;turn<15;turn++) {
      if (turn>1) {
        const due = stage.nextTalk;
        stage.time = stage.talkUntil;
        stage._updateSpeech(stage.time);
        if (stage.bubble) throw Error('Bubble still present at talkUntil');
        stage.time = due-.001;
        stage._updateSpeech(stage.time);
        if (stage.bubble) throw Error('Automatic speech during quiet interval');
        stage.time = due;
        stage._updateSpeech(stage.time);
        if (!stage.bubble) throw Error('Automatic speech did not advance');
      }
      // Every guest gets a click on turn two, including the opening speaker.
      const speaker = turn===1 ? null : stage.speaker;
      if (speaker) record(speaker,true);
      for (const h of group) {
        if (h===speaker) continue;
        h.button.click();
        record(h,false);
      }
    }
    return group.map(h=>({id:h.cardId,lines:h.lines,turns:history.get(h)}));
  });
  assert.equal(histories.length,3);
  assert(histories.some(({turns})=>turns.some(t=>t.auto) && turns.some(t=>!t.auto)), 'no mixed speech history');
  for (const {id,lines:deck,turns} of histories) {
    assert.deepEqual(deck,lines.get(id),id+' speech deck differs from catalogue');
    assert.equal(turns.length,15,id+' incorrect number of turns');
    const seen = turns.map(t=>t.text);
    for (let i=0;i<seen.length;i+=5) {
      assert(!seen.slice(i,i+2).includes(deck[4]),id+' early gameplay line in round '+(1+i/5));
      assert.deepEqual(new Set(seen.slice(i,i+5)),new Set(deck),id+' incomplete round '+(1+i/5));
    }
    for (let i=1;i<seen.length;i++) {
      assert(!(seen[i]===deck[4] && seen[i-1]===deck[4]),id+' consecutive gameplay lines');
      assert.notEqual(seen[i],seen[i-1],id+' immediate repeat at turn '+(i+1));
    }
  }
}

async function run(browser, width, height, touch) {
  const p = await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  const errors = [];
  p.setDefaultTimeout(9000);
  p.on('pageerror', e=>errors.push(e.message));
  await p.route('**/*', r=>r.request().url().startsWith(origin) && !r.request().url().includes('/api/') ? r.continue() : r.abort());
  const click = selector=>p.locator(selector)[touch ? 'tap' : 'click']();
  const guests = ()=>p.evaluate(()=>MT.app.titleRain.warband.map(h=>h.unitId));
  const ready = async(startTime=0)=>{
    await p.waitForSelector('#boot-preloader',{state:'hidden',timeout:20000});
    await p.waitForFunction(()=>MT.app.titleRain.warband.length===3);
    const openingGap = await p.evaluate(()=>MT.app.titleRain.nextTalk)-startTime;
    assert(openingGap>=4.99999 && openingGap<=16.00001,'opening speech gap: '+openingGap);
    const layout = await p.evaluate(()=>{
      const rect = selector=>document.querySelector(selector).getBoundingClientRect();
      const center = selector=>rect(selector).x + rect(selector).width/2;
      return [center('.ts-main-title')-center('.te-eclipse-svg'),
        rect('.te-rule:first-child').width-rect('.te-rule:last-child').width];
    });
    assert(layout.every(d=>Math.abs(d)<1), 'asymmetric title trim');
    assert.equal(await p.locator('.bridge-target').count(),4);
    assert.equal(new Set(await guests()).size,3);
    assert(await p.evaluate(()=>{
      const cards = MT.V14_DATA.SHOP_HEROES;
      const group = MT.app.titleRain.warband;
      return new Set(group.map(h=>h.shape)).size===3 &&
        group.every(h=>cards.some(c=>c.id===h.cardId && c.unitId===h.unitId && c.shortName===h.button.textContent));
    }));
  };
  await p.goto(origin+(touch?'?perf=low':'?perf=high'));
  await ready();
  const first = await guests();
  await checkDialogue(p);
  await p.reload();
  await ready();
  const second = await guests();
  assert(second.every(id=>!first.includes(id)));
  await click('#btn-title-settings');
  await click('#deploy-settings [data-close]');
  await click('#btn-title-hands');
  const names=await p.locator('#rm-body .is-unit .v16-cc-name').evaluateAll(nodes=>nodes.map(n=>n.firstChild.textContent.trim()));
  assert.deepEqual(names.sort(),await p.evaluate(()=>MT.V14_DATA.SHOP_HEROES.map(c=>c.shortName).sort()));
  await click('#rm-close-btn');
  assert.deepEqual(await guests(),second);
  await advanceOpening(p);
  const talk=p.locator('.bridge-speech');
  const who=await p.evaluate(()=>MT.app.titleRain.warband.indexOf(MT.app.titleRain.speaker));
  let previous=await talk.textContent();
  for (let i=0;i<7;i++) {
    await p.locator('.bridge-target').nth(who)[touch?'tap':'click']();
    assert.equal(await talk.count(),1);
    const current=await talk.textContent();
    assert.notEqual(current,previous);
    assert(await p.evaluate(s=>{
      const stage=MT.app.titleRain, gap=stage.nextTalk-stage.talkUntil;
      return stage.speaker.lines.includes(s) && gap>=4.99999 && gap<=16.00001;
    },current),'unexpected clicked line or speech gap');
    const rect=await talk.boundingBox();
    assert(rect.x>=0 && rect.x+rect.width<=width && rect.y>=0);
    previous=current;
  }
  await p.waitForFunction(()=>MT.app.titleRain.warband.every(h=>MT.app.titleRain.time-h.at>1.35));
  await p.waitForFunction(()=>MT.app.titleRain.warband.every(h=>MT.sprites.duelystImages.has(h.unitId+':attack')));
  await p.evaluate(()=>{
    const s=MT.sprites, draw=s.drawUnit;
    window.casts=[];
    s.drawUnit=function(ctx,id,action,...args){
      if(ctx===MT.app.titleRain.upperCtx && action==='attack' && !casts.includes(id)) casts.push(id);
      return draw.call(this,ctx,id,action,...args);
    };
  });
  for (let n=0;n<3;n++) {
    await p.locator('.bridge-target').nth(n)[touch?'tap':'click']();
    await p.waitForFunction(i=>casts.length>i,n);
  }
  assert.deepEqual(await p.evaluate(()=>casts),second);
  await p.waitForFunction(()=>MT.app.titleRain.warband.every(h=>MT.app.titleRain.time-h.at>1.35));
  await p.evaluate(()=>{window.casts=[];});
  await click('.bridge-target[aria-label*="日蚀"]');
  assert.equal(await talk.count(),0);
  const eclipseGap=await p.evaluate(()=>MT.app.titleRain.nextTalk-MT.app.titleRain.eclipseAt);
  assert(eclipseGap>=4.99999 && eclipseGap<=16.00001,'eclipse speech gap: '+eclipseGap);
  await p.waitForFunction(()=>casts.length===3);
  assert.deepEqual(await p.evaluate(()=>casts),second);
  await click('#btn-title-enter');
  await p.locator('#v17-corner-back').waitFor();
  assert.equal(await p.locator('.bridge-target').count(),0);
  assert.equal(await talk.count(),0);
  const returnTime=await p.evaluate(()=>MT.app.titleRain.time);
  await click('#v17-corner-back');
  await ready(returnTime);
  assert((await guests()).every(id=>!second.includes(id)));
  assert.deepEqual(errors,[]);
  console.log('PASS',width,height,touch?'touch':'mouse','catalogue, 107 five-line decks, mixed speech cycles, trim, reload, menus, speech, single attacks, eclipse, return');
  await p.close();
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    await run(browser,1280,720,false);
    await run(browser,844,390,true);
    await run(browser,667,320,true);
  } finally { await browser.close(); }
})();
