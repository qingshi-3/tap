// 只在本地静态站和新的浏览器上下文中交互，不加载玩家存档。
'use strict';
const {chromium}=require('playwright-core');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const url='http://127.0.0.1:'+Number(process.argv[2]||8091)+'/';
async function check(browser,width,height,touch) {
  const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:touch?2:1});
  const errors=[];
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(url)&&!r.request().url().includes('/api/')?r.continue():r.abort());
  const click=sel=>page.locator(sel)[touch?'tap':'click']();
  const shot=async label=>{
    if(!process.env.UI_SHOTS)return;
    fs.mkdirSync(process.env.UI_SHOTS,{recursive:true});
    await page.screenshot({path:process.env.UI_SHOTS+'/'+width+'-'+label+'.png'});
  };
  if(touch)await page.setViewportSize({width:height,height:width});
  await page.goto(url,{timeout:30000});
  if(touch){
    await click('#btn-pg-dismiss');
    assert(await page.isHidden('#portrait-guard'));
    await page.setViewportSize({width,height});
  }
  await page.waitForFunction(()=>window.MT?.app);
  await page.evaluate(()=>MT.app.openPrepHall());
  const ids=await page.evaluate(()=>MT.V14_META.THEME_PACKS_META.filter(t=>t.live).map(t=>t.id));
  await click('#v17-corner-themes');
  assert.equal(await page.locator('[data-focus-theme]').count(),ids.length);
  const tab=id=>'[data-focus-theme="'+id+'"]';
  let total=0;
  for(const id of ids) {
    await click(tab(id));
    await page.waitForTimeout(350);
    const items=await page.evaluate(id=>{
      const stage=document.querySelector('#stage').getBoundingClientRect();
      if (stage.left < -1 || stage.top < -1 || stage.right > innerWidth+1 || stage.bottom > innerHeight+1) throw Error('舞台移出屏幕');
      const D=MT.V14_DATA, root=document.querySelector('#v18-sanctum-root');
      const get=sel=>root.querySelector(sel), rect=sel=>get(sel).getBoundingClientRect();
      const items=[...root.querySelectorAll('.v18-live-hero,.v18-ts-relic')];
      const templates=[...D.SHOP_HEROES,...D.RELICS].filter(t=>t.theme.split('+').includes(id));
      if (items.length!==templates.length) throw Error('数量不符 '+id);
      const r=rect('#v18-ts-inspector');
      if (r.bottom>rect('.v18-ts-slice.is-focused').top) throw Error('下栏遮住详情 '+id);
      return items.map((item,i)=>{
        const b=item.getBoundingClientRect(), x=b.x+b.width/2,y=b.y+b.height/2;
        const name=item.querySelector('.v18-lh-name,.v18-tr-name');
        if (name.scrollWidth>name.clientWidth+1||b.bottom>r.top || b.top<rect('.v18-ts-hero-header').bottom || !item.contains(document.elementFromPoint(x,y))) throw Error('遮挡 '+name.textContent);
        return {x,y,name:templates[i].shortName};
      });
    },id);
    for(const {x,y,name} of items){
      if(touch)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
      const result=await page.evaluate(()=>{
        const panel=document.querySelector('#v18-ts-inspector'),text=panel.querySelector('.v18-lore-desc');
        const b=panel.getBoundingClientRect(),t=text.getBoundingClientRect();
        return [panel.querySelector('.v18-lore-name').textContent,
          t.top>=b.top-1&&t.bottom<=b.bottom+1&&text.scrollHeight<=text.clientHeight+1,
          document.querySelectorAll('.v18-ts-arena .is-inspected').length];
      });
      assert.deepEqual(result,[name,true,1],id+' '+name+' '+JSON.stringify(result));
      total++;
    }
    if(id==='frost')await click('[data-ts-hero-idx="5"]');
    await shot(id);
  }
  console.log(width,'流派',ids.length,'逐项点选',total);
  for(const key of await page.locator('[data-jump-theme]').evaluateAll(all=>all.map(x=>x.dataset.jumpTheme))){
    await click('[data-jump-theme="'+key+'"]');
    assert.equal(await page.locator('.v18-ts-slice.is-focused').getAttribute('data-focus-theme'),key);
  }
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  const menu=async item=>{await click('#v18-ts-menu');await click('#v18-m-'+item);};
  const before=await page.evaluate(()=>MT.app.audio.muted);
  await menu('mute');
  assert.equal(await page.evaluate(()=>MT.app.audio.muted),!before);
  for(const which of ['board','ach','codex']){
    await menu(which);
    await page.waitForSelector('#roster-modal');
    await click('#rm-close-btn');
    assert(await page.isVisible('#v18-ts-menu'));
  }
  assert(await page.isHidden('#v18-ts-popover'));
  assert(await page.isHidden('#v18-ts-menu .v17-menu-dot'));
  await click('#v18-m-daily');
  await page.waitForSelector('#daily-modal');
  assert(!await page.evaluate(()=>MT.app.meta.data.dailyCheckedIn));
  await click('#btn-daily-free');
  assert(await page.evaluate(()=>MT.app.meta.data.dailyCheckedIn));
  assert(await page.isVisible('#daily-modal'));
  assert(await page.isVisible('#btn-daily-double'));
  assert(await page.isEnabled('#btn-daily-double'));
  await click('#btn-daily-close');
  await page.waitForSelector('#daily-modal',{state:'hidden'});
  assert(await page.isEnabled('#v18-m-daily'));
  await click('#v18-m-daily');
  await page.waitForSelector('#daily-modal');
  assert(await page.isHidden('#btn-daily-free')||await page.isDisabled('#btn-daily-free'));
  assert(await page.isEnabled('#btn-daily-double'));
  await click('#btn-daily-close');
  await page.waitForSelector('#daily-modal',{state:'hidden'});
  await click(tab('hand'));
  assert(await page.isDisabled('#v18-ts-action'));
  await page.evaluate(()=>{MT.app.meta.data.orbs=350;MT.app.renderThemeSanctum()});
  await click('#v18-ts-menu');
  await click(tab('blood'));
  assert(await page.isHidden('#v18-ts-popover'));
  assert.equal(await page.evaluate(()=>MT.app.previewThemeId),'hand');
  await click('#v18-ts-action');
  await shot('confirm');
  await click('#player-confirm-cancel');
  assert.equal(await page.evaluate(()=>MT.app.meta.data.orbs),350);
  await click('#v18-ts-action');
  await page.keyboard.press('Tab');
  assert(await page.evaluate(()=>document.activeElement.id==='player-confirm-ok'));
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>MT.app.meta.data.orbs),350);
  for(const id of ['hand','summon','dice','blood']){
    await click(tab(id));
    await click('#v18-ts-action');
    await click('#player-confirm-ok');
    assert(await page.evaluate(id=>MT.app.meta.isThemeUnlocked(id),id));
  }
  assert.equal(await page.evaluate(()=>MT.app.meta.data.orbs),350-40-46-78-88+2 /* 首购和三主将成就各合成一宝珠 */);
  assert.equal(await page.locator('.v18-ts-slice.is-picked').count(),3);
  assert.equal(await page.locator('.v18-ts-slice:not(.is-picked) .is-picked').count(),0);
  for(const expected of ['hand',null]){
    await click(tab('hand'));
    await click('#v18-ts-ban');
    assert.equal(await page.evaluate(()=>MT.app.meta.data.bannedThemeId),expected);
  }
  await click('#v18-ts-reroll');
  assert(await page.evaluate(()=>MT.app.meta.data.dailyFreeThemeRerollUsed));
  assert(await page.isHidden('#v18-ts-reroll'));
  const beforeWish=await page.evaluate(()=>MT.app.meta.data.totalAdsWatched);
  await click(tab('dice'));
  await click('#v18-ts-action');
  await page.waitForSelector('#ad-sim-modal');
  await page.waitForSelector('#ad-sim-modal',{state:'hidden'});
  assert(await page.evaluate(()=>MT.app.meta.data.prepWishUnlocked));
  assert.equal(await page.evaluate(()=>MT.app.meta.data.prepWishTheme),'dice');
  await click(tab('hand'));
  await click('#v18-ts-action');
  assert.equal(await page.evaluate(()=>MT.app.meta.data.prepWishTheme),'hand');
  await click(tab('dice'));
  await click('#v18-ts-action');
  assert.equal(await page.evaluate(()=>MT.app.meta.data.prepWishTheme),'dice');
  await click('#v18-ts-action');
  assert(!await page.evaluate(()=>MT.app.meta.data.prepWishTheme));
  assert.equal(await page.evaluate(()=>MT.app.meta.data.totalAdsWatched),beforeWish+1);
  for(const expected of ['dice',null]){
    await click('#v18-ts-ban');
    assert.equal(await page.evaluate(()=>MT.app.meta.data.bannedThemeId),expected);
  }
  await page.evaluate(()=>{MT.app.previewHeroId='hero_02';MT.app.renderThemeSanctum();});
  await click(tab('frost'));
  assert(await page.isHidden('#v18-ts-ban'));
  assert(await page.isHidden('#v18-ts-action'));
  await click(tab('dice'));
  await page.waitForTimeout(300);
  await shot('指定与屏蔽');
  await click('#v18-ts-back');
  await page.waitForSelector('#v17-corner-themes');
  assert.deepEqual(errors,[]);
  console.log(width,'顶部直达、殿堂外点、余额不足、取消、购买、屏蔽、恢复、免费换池、一次视频指定及免费改选、返回点将通过');
  await page.close();
}
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  try{for (const size of [[1280,720,false],[844,390,true],[667,375,true]]) await check(b,...size);}
  finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
