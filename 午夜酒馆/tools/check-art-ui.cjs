// 在独立存档中逐张检查图标、进化、契约和通关展示。用法同 check-battle-ui。
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const url='http://127.0.0.1:'+Number(process.argv[2]||8091)+'/';

async function check(browser, touch) {
  const viewport=touch?{width:667,height:375}:{width:1280,height:720};
  const page=await browser.newPage({viewport,hasTouch:touch,isMobile:touch});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  await page.route('**/*',r=>r.request().url().startsWith(url)&&!r.request().url().includes('/api/')?r.continue():r.abort());
  await page.goto(url);
  await page.waitForFunction(()=>window.MT?.app);
  if(!touch){
    const counts=await page.evaluate(async()=>{
      const a=MT.app,kit=a.sprites.initKit();
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=96;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const themes=MT.V14_META.THEME_PACKS_META.filter(t=>t.live);
      const units=MT.V14_DATA.SHOP_HEROES.filter(h=>themes.some(t=>t.id===h.theme));
      let frames=0;
      for(const h of units){
        const load=async mode=>{
          const clip=kit.unit(h.unitId,mode);
          return {clip,img:await kit.image(clip),kit};
        };
        const [idle,attack]=await Promise.all([load('idle'),load('attack')]);
        let size=0;
        for(let i=-1;i<attack.clip.count;i++){
          const dc=i<0?idle:attack;
          const cell=kit.frame(dc.clip,Math.max(i,0)*dc.clip.ms);
          ctx.clearRect(0,0,96,96);
          MT.AceArt.drawUnit(ctx,dc,cell,48,92,90,76,false,i<0?null:idle);
          const px=ctx.getImageData(0,0,96,96).data;
          let l=96,r=-1,t=96,b=-1;
          for(let y=0;y<96;y++)for(let x=0;x<96;x++)if(px[4*(96*y+x)+3]>85){
            l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
          }
          if(r<0||l===0||t===0||r===95||b===95)throw Error(h.id+' 空帧或触边 '+i);
          const span=Math.max(r-l,b-t)+1;
          if(i<0)size=span;
          if(i===0&&span<size*.7)throw Error(h.id+' 演武首帧缩小');
          frames++;
        }
      }
      return {themes:themes.length,units:units.length,frames};
    });
    console.log('演武',counts);
  }
  await page.evaluate(()=>MT.app.startNewRun('hero_01',true));
  await page.waitForFunction(()=>MT.app.battle&&!MT.app.busy);
  await page.waitForSelector('#hero-sortie-veil',{state:'hidden'});
  await page.evaluate(()=>document.fonts.ready);
  const report=await page.evaluate(async()=>{
    const {app:a,V14_META:M,V14_DATA:D,AceArt}=MT;
    const modal=document.querySelector('#hero-evo-modal');
    const upgrades=D.UNIT_UPGRADES.map(u=>AceArt.upgrade(u.id));
    await Promise.all(upgrades.map(src=>{const img=new Image();img.src=src;return img.decode()}));
    if(new Set(upgrades).size!==upgrades.length)throw Error('重复强化图');
    modal.classList.remove('hidden');
    const seen=new Set(),bad=new Set();
    async function draw(hero,pack,preview){
      const cards=a._renderEvolutionChoices(hero,pack,pack.stage,preview);
      const images=[...cards.querySelectorAll('.ace-sigil img')];
      if(images.length!==pack.options.length)throw Error(hero.id+' 图标数量');
      await Promise.all(images.map(img=>img.decode()));
      const area=modal.getBoundingClientRect();
      for(const [i,c] of [...cards.children].entries()){
        const id=pack.options[i].id;
        seen.add(id);
        const box=c.getBoundingClientRect();
        if(box.bottom>area.bottom+1||box.right>area.right+1)bad.add(id+' 卡片越界');
        for(const e of [c,...c.querySelectorAll('.v20-ec-name,.v20-ec-cta,.v20-ec-desc,.v20-ec-badge')]){
          if(e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2)bad.add(id+' '+e.className);
        }
        const text=c.querySelector('.v20-ec-desc').getBoundingClientRect();
        const action=c.querySelector('.v20-ec-cta').getBoundingClientRect();
        if(text.bottom>action.top+1||action.bottom>box.bottom+1)bad.add(id+' 操作遮挡');
      }
    }
    const ids=Object.keys(M.HERO_EVOLUTIONS);
    for(const id of ids){
      const hero=a.meta.getHero(id);
      if(!await MT.HeroActors.prepare(id))throw Error(id+' 缺少通关立像');
      for(const stage of [2,3]){
        const pack=M.pickHeroEvolutionOptions(id,stage,[],a.run);
        await draw(hero,pack,true);
        await draw(hero,pack,false);
      }
    }
    const general=[...M.GENERAL_EVOLUTIONS,...M.LAYER2_EVOLUTIONS];
    for(let i=0;i<general.length;i+=3)await draw(a.meta.getHero('hero_01'),{stage:3,options:general.slice(i,i+3)},false);
    // 保留真实选择器和代价生成逻辑，每次只留下一个候选秘宝。
    const activeThemes=M.THEME_PACKS_META.filter(t=>t.live).map(t=>t.id);
    const relics=D.getActiveRelics(activeThemes).filter(r=>['S','SSS'].includes(r.tier)&&!r.requiresCat);
    for(const r of relics){
      const run={...a.run,chaptersCleared:1,activeThemes,relics:relics.filter(x=>x!==r)};
      const pack=M.pickHeroEvolutionOptions('hero_10',2,[],run);
      if(pack.options[0].fx.grantRelicId!==r.id)throw Error(r.id);
      pack.options.unshift(pack.options[0]); // 仍按三列测最窄宽度
      await draw(a.meta.getHero('hero_10'),pack,false);
    }
    modal.classList.add('hidden');
    a.battle.isOutpost=false;a.battle.wave=a.run.maxWaves;a.run.chaptersCleared=7;
    a.finishBattle(true);
    return {heroes:ids.length,options:seen.size,contracts:relics.length,upgrades:upgrades.length,bad:[...bad]};
  });
  await page.waitForSelector('#po-card .ace-tableau.assembled');
  await page.waitForTimeout(1750);
  assert(await page.evaluate(()=>{
    const box=document.querySelector('#po-card'), rows=box.querySelector('#po-rows');
    return box.scrollWidth<=box.clientWidth+1&&rows.scrollHeight<=rows.clientHeight+1&&
      box.querySelector('.ace-companion strong').textContent===MT.app.meta.getHero('hero_01').name;
  }),'通关页面板、奖励行或主将名');
  await page.locator('#po-next-btn')[touch?'tap':'click']();
  await page.waitForSelector('#payout-modal',{state:'hidden'});
  console.log(viewport.width,report);
  assert.deepEqual(report.bad,[]);
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{for(const touch of [false,true])await check(browser,touch)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
