// 从本地发布目录取页面，按顺序验证实战主将按钮。node tools/check-hero-cues.cjs 8198
'use strict';
const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const url = new URL('http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/');
const out = process.env.UI_SHOTS;
if (out) fs.mkdirSync(out, {recursive:true});

async function check(browser, width, height, touch) {
  const p = await browser.newPage({ viewport:{width,height}, hasTouch:touch, isMobile:touch, deviceScaleFactor:touch?2:1 });
  const errors = [];
  p.setDefaultTimeout(9000);
  p.on('pageerror', e => errors.push(e.message));
  await p.route('**/*', r => {
    const u = new URL(r.request().url());
    return u.origin === url.origin && !u.pathname.startsWith('/api/') ? r.continue() : r.abort();
  });
  await p.goto(url.href);
  await p.waitForFunction(()=>window.MT?.app);
  await p.waitForSelector('#boot-preloader',{state:'hidden'});
  const button = p.locator('#btn-hero-burst');
  const press = () => touch ? button.tap() : button.click();
  const label = async () => (await button.innerText()).replace(/\s/g,'');
  async function start(id) {
    await p.evaluate(id=>{
      window.a=MT.app; window.E=MT.V14_ENGINE; window.D=MT.V14_DATA;
      a.startNewRun(id,true);
    },id);
    const starter = p.locator('#expedition-choice button[data-expedition-id]').first();
    if (touch) await starter.tap();
    else await starter.click();
    await p.waitForFunction(id => a.battle?.heroPassive?.id===id && !a.busy,id);
    await p.waitForSelector('#hero-sortie-veil',{state:'hidden'});
    await p.evaluate(()=>{
      MT.tips.clear();
      window.b=a.battle;
      b.bossCfg.traits=[]; b.bossCfg.armor=0;
      b.hand=['st_guard','st_blade','st_drummer'].map(t=>D.makeHeroInstance(t));
      b.slots=b.hand.slice();
      a.syncBattleUI();
    });
  }
  async function inspect(name) {
    const fits = await button.evaluate(el=>{
      const rect = el.getBoundingClientRect();
      const strike = document.querySelector('#btn-bt-strike').getBoundingClientRect();
      return rect.right<=innerWidth+1 && rect.bottom<=strike.top+1 &&
        [...el.children].every(c=>{
          const r=c.getBoundingClientRect();
          return r.left>=rect.left-1 && r.right<=rect.right+1 && r.top>=rect.top-1 && r.bottom<=rect.bottom+1;
        });
    });
    if (out) await p.screenshot({path:out+'/'+width+'-'+name+'.png'});
    assert(fits,name+' '+await label());
  }
  await start('hero_12');
  await p.evaluate(()=>{
    b.hand=['u_dic_roulette','u_dic_stargazer','st_guard'].map((t,i)=>Object.assign(D.makeHeroInstance(t),{fortune:i===2?0:2}));
    b.slots=[b.hand[0],null,null]; a.syncBattleUI();
  });
  const low = await p.evaluate(()=>b.hand[0].shortName);
  assert((await label()).includes(low));
  assert.match(await label(),/免费.*运势2→4–6.*首次反面重掷/);
  await inspect('star');
  await press();
  assert.deepEqual(await p.evaluate(()=>[b.hand[0].fortune>=4,b.hand[1].fortune,b.roundRerollArmed]),[true,2,true]);
  assert(await button.isDisabled());
  assert.match(await label(),/下次反面重掷/);
  assert(!await button.evaluate(el=>el.classList.contains('is-spent')));
  await p.evaluate(()=>{b.roundRerollArmed=false; a.syncBattleUI();});
  assert.match(await label(),/下回合可用/);
  await p.evaluate(()=>{b.roundStarUsed=false; b.hand.forEach(h=>h.fortune=0); a.syncBattleUI();});
  assert.doesNotMatch(await label(),/运势/);
  await press();
  assert(await p.evaluate(()=>b.roundRerollArmed));
  await start('hero_02');
  const def = await p.evaluate(()=>{
    b.intent={kind:'mark',cat:'hit',markIdx:1,dmg:42}; b.squadShield=27;
    a.syncBattleUI(); return E.forecast(b,b.slots,[]).defTotal;
  });
  assert(def>0 && (await label()).includes('额外+'+def+'盾'));
  await press();
  assert.match(await label(),/剩1次.*再点取消/);
  await inspect('shield');
  await press();
  assert.deepEqual(await p.evaluate(()=>[b.skillArmed,b.fightBashUsed||0]),[false,0]);
  await p.evaluate(()=>{b.slots=[null,null,null];a.syncBattleUI();});
  assert.match(await label(),/上阵守值翻倍/);
  await start('hero_09');
  assert(await button.isDisabled());
  await p.evaluate(()=>{
    b.relics=D.RELICS.slice(0,1).map(t=>D.makeRelicInstance(t));
    b.rotationIdx=2; a.syncBattleUI();
  });
  assert.match(await label(),/原槽位已空/);
  await press();
  assert.match(await label(),/轮值2次.*自动生效/);
  assert(await button.isDisabled());
  const names=await p.evaluate(()=>{
    b.relics=D.RELICS.slice(0,2).map(t=>D.makeRelicInstance(t));
    b.heroPassive.evoFx={...b.heroPassive.evoFx,rotationK:3,rotationPair:true}; a.syncBattleUI();
    return b.relics.map(r=>r.shortName||r.name);
  });
  assert.equal(await label(),'双轮值3次'+names.join('')+'点击切换');
  await inspect('pair');
  await press();
  assert.equal(await label(),'轮值3次'+names[1]+'点击切换');
  // 威压只改变最终攻击，倍率不变。演算面板也需要更新基础值。
  const score = await p.evaluate(async () => {
    const blade = Object.assign(D.makeHeroInstance('st_blade'), {atk:100,pressCount:1});
    b.bossCfg = {...b.bossCfg, expedition:true, bulwarkPct:0};
    b.relics = [];
    b.roundTeamPct = .5;
    b.slots = [null,blade,null];
    b.hand = [blade];
    const hit = E.executeStrike(b,b.slots,[],b.hand).events.find(e=>e.type==='strike');
    const stage = a.battleStage;
    stage.beginScoringTally();
    await stage.playEvents([hit]);
    stage.endScoringTally();
    return [stage.scoring.baseAtk,stage.scoring.mult,hit.dmg];
  });
  assert.deepEqual(score,[85,1.5,128]);
  await start('hero_05');
  assert(await button.isHidden());
  const note=p.locator('#bt-hero-note');
  assert.match(await note.innerText(),/留空/);
  await p.evaluate(()=>{b.slots[2]=null; a.syncBattleUI();});
  assert.match(await note.innerText(),/补位 1 次/);
  assert.deepEqual(errors,[]);
  await p.close();
  console.log(width+'×'+height,'星骰目标、无目标重掷、壁垒、单件与双轮值、空位通过');
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for (const size of [[1280,720,false],[844,390,true],[568,320,true]]) await check(browser,...size);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
