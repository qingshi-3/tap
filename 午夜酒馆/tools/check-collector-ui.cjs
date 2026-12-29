// Local preview and live card art. Use an isolated save and the same five units as the PV.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright-core');
const base = 'http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/';
const samples = ['u_bld_healblade','t_poi_blood','u_frz_avalanche','u_dic_chaser','c_amp_mage'];
const out = process.env.UI_SHOTS;
if (out) fs.mkdirSync(out, {recursive:true});

async function check(browser,touch) {
  const viewport = touch ? {width:844,height:390} : {width:1280,height:720};
  const p = await browser.newPage({viewport,hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(10000);
  await p.route('**/*', r=>r.request().url().startsWith(base)&&!r.request().url().includes('/api/') ? r.continue() : r.abort());
  const press=selector=>p.locator(selector).first()[touch?'tap':'click']();
  const ready=(scope,n)=>p.waitForFunction(([sel,count])=>{
    const frames=document.querySelectorAll(sel+' .collector-art [data-frost-ready]');
    return frames.length===count && [...frames].every(el=>el.nextElementSibling.matches('.collector-trim'));
  },[scope,n]);
  const shot=async name=>{
    if(out)await p.screenshot({path:out+'/'+viewport.width+'-'+name+'.png',scale:'css'});
  };
  try {
    await p.goto(base+'?preview=pack&cards='+samples.join(','));
    await p.waitForSelector('#boot-preloader',{state:'hidden'});
    await press('.pr-pack');
    await press('.pr-root [data-act="all"]:enabled');
    await p.waitForFunction(()=>MT.app.packReveal.phase==='pick'&&!MT.app.packReveal.busy);
    await ready('#pr-root',5);
    await p.waitForTimeout(1100);
    await shot('pack');
    const pack=await p.locator('.pr-card').evaluateAll(els=>els.map(el=>{
      const field=el.querySelector('.v14-card-perk');
      const art=el.querySelector('.vignette-pack');
      const r=art.getBoundingClientRect();
      return [art.firstElementChild.dataset.frostId,field.scrollHeight<=field.clientHeight+2,
        r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth];
    }));
    assert.deepEqual(pack,samples.map(id=>[id,true,true]));
    if(!touch) {
      await p.locator('.pr-card[data-i="0"]').hover();
      await p.mouse.down();
      await p.waitForSelector('.pr-card.reading');
      await shot('enlarged');
      await p.mouse.up();
      assert.equal(await p.evaluate(()=>MT.app.packReveal.phase),'pick');
    }
    await press('.pr-card[data-i="0"]');
    await p.waitForSelector('#ps-btn-frost-pack');
    await shot('preview');
    await press('#ps-close-btn');
    await p.evaluate(()=>{
      const a=MT.app;
      a.meta.skipTutorial();a.meta.data.tipsOff=true;MT.tips.clear();
      a.startNewRun('hero_01',false);
    });
    await p.waitForFunction(()=>MT.app.battle&&!MT.app.busy);
    await p.waitForSelector('#hero-sortie-veil',{state:'hidden'});
    await p.evaluate(ids=>{
      const a=MT.app,D=MT.V14_DATA;
      a.battle.hand=[...ids,'st_drummer'].map(id=>D.makeHeroInstance(id));
      a.battle.relics=a.run.relics=[D.makeRelicInstance(D.RELICS.find(r=>r.id==='r_l2_deepchill'))];
      a.syncBattleUI();
    },samples);
    const row='#bt-cards-row';
    await ready(row,6);
    await p.waitForTimeout(460);
    await shot('hand');
    await press(row+' .v14-card:nth-child(3)');
    await ready('#v14-card-tip',1);
    assert.equal(await p.locator('#v14-card-tip [data-frost-id]').getAttribute('data-frost-id'),samples[2]);
    await p.waitForTimeout(300);
    await shot('detail');
    await press('#bt-relic-chain .v14-relic-chip');
    await ready('#v14-card-tip[data-info="relic"]',1);
    await shot('relic');
    await press('#bt-relic-chain .v14-relic-chip');
    await press('#btn-bt-hands');
    await press('[data-frost-entry="c_amp_mage"]');
    await p.waitForSelector('#frost-gallery [data-frost-ready]');
    await press('#frost-gallery [data-replay]');
    await p.waitForTimeout(480);
    await shot('gallery');
    assert.deepEqual(errors,[]);
    console.log(viewport.width,'OK · 试开、手牌、基础卡、队员及秘宝详情、图鉴演武');
  } catch(e) {
    await shot('error');console.log(errors);throw e;
  } finally { await p.close(); }
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {await check(browser,false);await check(browser,true);} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
