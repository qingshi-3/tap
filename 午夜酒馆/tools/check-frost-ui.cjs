// 用本地静态服务器、独立浏览器存档。两种输入实际打开大卡、逐张演武并交换站位。
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const url='http://127.0.0.1:'+Number(process.argv[2]||8091)+'/';
async function check(browser,width){
  const touch=width!==1280;
  const page=await browser.newPage({viewport:{width,height:touch?375:720},isMobile:touch,hasTouch:touch,deviceScaleFactor:touch?2:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  await page.route('**/*',r=>r.request().url().startsWith(url)&&!r.request().url().includes('/api/')?r.continue():r.abort());
  page.setDefaultTimeout(8500);
  const click=sel=>page.locator(sel)[touch?'tap':'click']();
  const wait=ms=>page.waitForTimeout(ms);
  const shot=async name=>{
    if(!process.env.UI_SHOTS)return;
    fs.mkdirSync(process.env.UI_SHOTS,{recursive:true});
    await page.screenshot({path:process.env.UI_SHOTS+'/'+width+'-'+name+'.png'});
  };
  const gallery='#frost-gallery ',play=gallery+'[data-play]',card=id=>'[data-frost-entry="'+id+'"]';
  const ready=async()=>{
    await page.waitForSelector(play+':enabled');
    await page.waitForSelector(gallery+'[data-frost-ready="1"]');
  };
  const perform=async()=>{
    await click(play);
    await page.waitForFunction(()=>document.querySelector('#frost-gallery [data-log]')?.textContent.includes('合计'));
  };
  const save=()=>page.evaluate(()=>{
    const a=MT.app,b=a.battle;
    return JSON.stringify([a.run,b?.hand,b?.bossHp,b?.slots,b?.squadHp,b?.drawPile,b?.squadShield,localStorage]);
  });
  try{
    await page.goto(url);
    await click('#btn-title-hands');
    assert.equal(await page.locator('.v16-codex-card').count(),await page.evaluate(()=>Number(document.querySelector('.v16-codex-meta b').textContent)));
    await click('[data-atlas-collection="frost"]');
    await wait(940);await shot('list');
    const ids=await page.locator('[data-frost-entry]').evaluateAll(els=>els.map(e=>e.dataset.frostEntry));
    assert.deepEqual(ids.slice().sort(),await page.evaluate(()=>[...MT.FrostArt.cards.values()].filter(c=>c.theme.split('+').includes('frost')).map(c=>c.id).sort()));
    const old=await save();
    for(const id of ids){
      await click(card(id));await ready();
      const info=await page.evaluate(()=>{
        const g=document.querySelector('#frost-gallery'),body=document.querySelector('#rm-body');
        // 粒子层有意伸出牌框，单独检查其点击穿透和卡名的位置。
        const rim=g.querySelector('.fg-shatter');
        if(getComputedStyle(rim).pointerEvents!=='none')throw Error('破框特效拦截点击');
        const bad=[...g.querySelectorAll('button,.fg-plate,.fg-rarity,.fg-bar,.fg-intro,.fg-demo-head,[data-log],[data-state]')].filter(e=>{
          const r=e.getBoundingClientRect();
          return r.left<0||r.top<0||r.bottom>innerHeight+1||r.right>innerWidth+1||(!e.matches('[data-replay]')&&(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2));
        });
        return {id:g.querySelector('[data-frost-id]').dataset.frostId,bad:bad.map(el=>el.className+':'+el.textContent),y:body.scrollTop};
      });
      assert.equal(info.id,id);
      assert.deepEqual(info.bad,[],id+' '+JSON.stringify(info.bad));
      if(['t_frz_lord','u_frz_iceguard','u_frz_chisel','t_frz_shatter','r_frz_nova'].includes(id)){
        await wait(1110);await shot(id);
      }
      await click(gallery+'[data-replay]');
      if(!touch||id==='r_frz_nova'){
        await perform();
        const result=await page.innerText(gallery+'[data-log]');
        if(id==='r_frz_keep')assert.match(result,/6→8/);
        if(id==='r_frz_armor')assert.match(result,/24→8/);
        if(id==='u_frz_wisp')assert.match(result,/留手追加/);
        if(id==='r_frz_nova'){assert.match(result,/138/);await shot('frozen')}
      }
      if(touch)await click(gallery+'[data-back]');else await page.keyboard.press('Escape');
      await page.waitForSelector('#frost-gallery',{state:'detached'});
      assert.equal(await page.locator('#rm-body').evaluate(e=>e.scrollTop),info.y);
      console.log(width,id,'OK');
    }
    assert.ok(await save()===old,'图鉴改变了存档');
    await click('#rm-close-btn');
    await page.evaluate(()=>MT.app.startNewRun('hero_01',true));
    await page.waitForFunction(()=>MT.app.battle||document.querySelector('.exp-card'));
    if(!await page.evaluate(()=>!!MT.app.battle))await click('.exp-card:first-child');
    await page.waitForFunction(()=>MT.app.battle&&!MT.app.busy);
    await page.waitForSelector('#hero-sortie-veil',{state:'hidden'});
    // Force a queued second tip regardless of the randomly chosen boss.
    await page.evaluate(()=>{
      MT.tips.show('frost_qa_visible','首条提示');
      MT.tips.show('frost_qa_waiting','待显示提示');
    });
    await click('#btn-bt-hands');
    assert(await page.evaluate(()=>!MT.tips.showing&&!MT.tips.queue.length));
    await click('[data-codex-theme="frost"]');
    const run=await save();
    await click(card('u_frz_chisel'));await ready();
    await click('[data-slot="0"]');await click('[data-slot="2"]');
    await perform();
    assert.match(await page.innerText(gallery+'[data-state]'),/12 ?\/ ?8/);
    await shot('reverse');
    await click('[data-reset]');await perform();
    assert.match(await page.innerText(gallery+'[data-state]'),/已冰冻/);
    await click(gallery+'[data-next]');await ready();
    await page.keyboard.press('ArrowLeft');await ready();
    assert.equal(await page.locator(gallery+'[data-frost-id]').getAttribute('data-frost-id'),'u_frz_chisel');
    await click(play);await wait(400);
    await click(gallery+'[data-back]');await click('#rm-close-btn');
    assert.ok(await save()===run,'原战斗受演武影响');
    assert.deepEqual(errors,[]);
    console.log(width,'换位、重放、中途退出、战斗与存档隔离 OK');
  }catch(e){await shot('failure');console.error(errors);throw e}finally{await page.close()}
}
(async()=>{const b=await chromium.launch({channel:'chrome'});try{
  const results=await Promise.allSettled([1280,667].map(w=>check(b,w)));
  for(const r of results)if(r.status==='rejected')throw r.reason;
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
