// 开发预览页交互回归。隔离浏览器，不读写用户档案。演出本身由 check-preview.cjs 逐项覆盖。
'use strict';
const {chromium}=require('playwright-core');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const url='http://127.0.0.1:'+Number(process.argv[2]||8091)+'/';
async function check(b,touch) {
  const p=await b.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},hasTouch:touch,isMobile:touch,deviceScaleFactor:touch?2:1});
  const errors=[],mode=touch?'触摸':'桌面';
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>errors.push(e.stack));
  await p.route('**/*',r=>r.request().url().startsWith(url)&&!r.request().url().includes('/api/')?r.continue():r.abort());
  const click=s=>p.locator(s)[touch?'tap':'click']();
  const shot=async key=>{
    if(!process.env.UI_SHOTS)return;
    fs.mkdirSync(process.env.UI_SHOTS,{recursive:true});
    await p.screenshot({path:process.env.UI_SHOTS+'/'+mode+key+'.png'});
  };
  const tab=key=>click('#ps-tab-'+key);
  async function sweep(attr,active='.active',tag='') {
    const values=await p.locator(tag+'['+attr+']').evaluateAll((els,a)=>els.map(e=>e.getAttribute(a)),attr);
    assert(values.length>0,attr);
    for(const v of values){
      const s=tag+'['+attr+'="'+v+'"]';
      await click(s);
      if(active)assert.equal(await p.locator(s+active).count(),1,s);
    }
    console.log(mode,attr,values.length);
  }
  try{
    await p.goto(url);
    await p.waitForSelector('#boot-preloader',{state:'hidden'});
    assert.equal(await p.locator('#btn-title-preview,#btn-bt-preview,#btn-shop-preview').count(),0);
    assert.equal(await p.evaluate(()=>MT.app.previewStudio),null);
    await p.goto(url+'?preview=hero_01');
    await p.waitForSelector('#preview-studio-modal:not(.hidden)');
    await sweep('data-ps-skill-speed');
    await tab('attacks');
    await click('[data-ps-page="1"]');
    await click('[data-ps-page="-1"]');
    await sweep('data-ps-attack-group');
    await p.fill('#ps-attack-search','__no_result__');
    assert(await p.isDisabled('#ps-attack-replay'));
    assert(await p.isDisabled('#ps-attack-next'));
    await p.fill('#ps-attack-search','');
    await click('#ps-attack-replay');
    await click('#ps-attack-next');
    await tab('scene');
    await sweep('data-map');
    await sweep('data-weather');
    await click('#ps-btn-random-scene');
    assert(await p.isDisabled('#ps-btn-apply-scene'));
    await click('#ps-scene-canvas');
    await tab('cards');
    await sweep('data-card-theme-pick');
    await click('#ps-btn-apply-card-theme');
    assert(await p.evaluate(()=>document.documentElement.dataset.cardTheme===localStorage.getItem('mt_card_theme')));
    await click('[data-card-theme-pick=eclipse_tarot]');
    await click('#ps-btn-apply-card-theme');
    await sweep('data-seal');
    assert.equal(await p.locator('[data-seal].active').count(),2);
    await p.mouse.move(1,1);
    await shot('卡面');
    const seen=new Set();
    const {count,max}=await p.evaluate(()=>{
      const all=MT.app.previewStudio._getAllHeroes(),counts={};
      all.forEach(h=>counts[h.tier]=(counts[h.tier]||0)+1);
      return {count:all.length,max:Math.max(...Object.values(counts))};
    });
    for(let i=0;i<max;i++){
      const info=await p.evaluate(()=>[...document.querySelectorAll('[data-ps-template]')].map(c=>{
        const q=s=>c.querySelector(s),desc=q('.v14-card-perk'),name=q('.v14-card-name');
        const bad=desc.offsetTop+desc.offsetHeight>c.clientHeight+1||name.parentNode.offsetTop+name.offsetTop+name.offsetHeight>desc.offsetTop+1||
          desc.scrollWidth>desc.clientWidth+1||desc.scrollHeight>desc.clientHeight+1||c.querySelectorAll('.v14-inscrip-pill').length!==2;
        return [c.dataset.psTemplate,bad? [desc.offsetTop,desc.offsetHeight,c.clientHeight,desc.scrollHeight,desc.scrollWidth]:null];
      }));
      for(const [id,issue] of info){seen.add(id);if(issue)errors.push([id,issue]);}
      if(i+1<max)await click('#ps-btn-cycle-cards');
    }
    assert.equal(seen.size,count);
    console.log(mode,'逐张卡面排版',count,'异常',errors.slice(0,6));
    const c=p.locator('[data-ps-template]').first(),id=await c.getAttribute('data-ps-template');
    await c[touch?'tap':'click']();
    assert.equal(await p.getAttribute('[data-ps-attack-id].active','data-ps-attack-id'),id);
    await tab('cards');
    await sweep('data-vfx',null);
    await tab('cardback');
    await sweep('data-cb-pick','.is-active','button');
    await sweep('data-cb-pick','.is-active','div');
    await tab('hero');
    await sweep('data-ps-hero');
    for(const k of ['kill','evo']){
      await click('#ps-btn-dnf-'+k);
      await p.waitForSelector('#dnf-cutin-overlay:not(.hidden)');
      await p.waitForSelector('#dnf-cutin-overlay.hidden',{state:'attached'});
    }
    for(const k of [3,6]){
      await click('#ps-btn-evo-w'+k);
      await p.waitForSelector('#evo-preview-close');
      if(k===3)await p.keyboard.press('Escape');else await click('#evo-preview-close');
      assert(await p.isHidden('#hero-evo-modal'));
      assert(await p.isVisible('#preview-studio-modal'));
    }
    await p.keyboard.press('Escape');
    assert(await p.isHidden('#preview-studio-modal'));
    await p.evaluate(()=>MT.app.startNewRun('hero_01',true));
    await p.waitForSelector('#btn-bt-hands');
    await p.waitForSelector('#hero-sortie-veil',{state:'hidden'});
    await p.evaluate(()=>MT.app.previewStudio.open('skill'));
    await tab('scene');
    await click('#ps-btn-random-scene');
    await click('#ps-btn-apply-scene');
    assert(await p.evaluate(()=>{const a=MT.app,s=a.previewStudio,w=a.run.waveScene;return s.mapId===w.mapId&&s.weather===w.weather}));
    if(await p.isVisible('#preview-studio-modal'))await click('#ps-close-btn');
    await p.waitForFunction(()=>MT.app.battle&&!MT.app.busy);
    await click('#btn-bt-home');
    await click('#player-confirm-ok');
    await p.waitForSelector('#btn-title-hands');
    await p.evaluate(()=>MT.app.previewStudio.open('skill'));
    await tab('scene');
    assert(await p.isDisabled('#ps-btn-apply-scene'));
    await click('#ps-close-btn');
    assert.deepEqual(errors,[]);
    console.log(mode,'通过');
  }catch(e){await shot('失败');console.error(mode,errors.slice(0,5));throw e;}
  finally {await p.close();}
}
(async()=>{const b=await chromium.launch({channel:'chrome'});try{for(const t of [false,true])await check(b,t);}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
