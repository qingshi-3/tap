// node tools/check-stack-ui.cjs [--video] 真实点选换牌和出击，固定牌组，独立浏览器。
'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'), origin='http://127.0.0.1:18471';
const {chromium}=require(require.resolve('playwright-core',{paths:[root,path.join(root,'scratch/check20/layla-ui')]}));
const dir=path.join(root,'outputs/蓄刀与叠毒反馈-v2'), video=process.argv.includes('--video');
fs.mkdirSync(dir,{recursive:true});
async function check(browser,touch) {
  const viewport=touch?{width:844,height:390}:{width:1280,height:720};
  const mode=touch?'touch':'desktop', record=video&&!touch&&!process.argv.includes('--edges');
  const context=await browser.newContext({viewport,deviceScaleFactor:1,isMobile:touch,hasTouch:touch,serviceWorkers:'block',
    recordVideo:record?{dir:path.join(root,'scratch/stack-v2'),size:viewport}:undefined});
  const page=await context.newPage(), errors=[];
  const shot=name=>page.screenshot({path:path.join(dir,mode+'-'+name+'.png')});
  const tap=selector=>touch?page.locator(selector).tap():page.locator(selector).click();
  const card=i=>'#bt-cards-row .v14-card:nth-child('+i+')';
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  await page.route('**/*',r=>{
    const url=new URL(r.request().url()),file=decodeURIComponent(url.pathname.slice(1))||'index.html';
    if(url.origin!==origin||!/^(index\.html$|js\/|assets\/|vendor\/|css\/|data\/)/.test(file)||file.includes('..'))return r.abort();
    const abs=path.join(root,file);
    return fs.statSync(abs,{throwIfNoEntry:false})?.isFile()?r.fulfill({path:abs}):r.abort();
  });
  try {
    await page.goto(origin+'/?perf='+(touch?'low':'high'));
    await page.waitForSelector('#boot-preloader',{state:'hidden'});
    await page.evaluate(()=>{
      window.a=MT.app;a.tap=null;
      Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true});
      a.startNewRun('hero_03',true);
    });
    await page.locator('.exp-card').first().waitFor();
    await page.evaluate(()=>{a.run.encounterSeq.outpost[0]='o_towershield';a.run.encounterSeq.outpostTraits[0]=[]});
    await tap('.exp-card >> nth=0');
    await page.waitForFunction(()=>a.battle&&!a.busy);
    await page.waitForSelector('#hero-sortie-veil',{state:'hidden'});
    await page.evaluate(touch=>{
      MT.tips.clear();
      const D=MT.V14_DATA,make=id=>D.makeHeroInstance(id);
      window.s=a.battleStage;
      window.seed=structuredClone(a.battle);
      window.setup=kind=>{
        const big=kind==='big',poison=kind==='poison';
        const hand=(poison?['t_poi_fang','u_poi_corroder','t_poi_blood','st_guard','st_scout','st_guard']
          :['st_blade','t_disc_knife',big?'t_disc_knife':'u_poi_plaguerat','st_guard','st_scout','st_guard']).map(make);
        if(kind==='repeat'){
          hand[2]=make('t_disc_knife');
          MT.V14_FX.setCounter({kind:'unit',ref:hand[2]},'刀',3);
        }
        if(kind==='five'||kind==='twelve') MT.V14_FX.setCounter({kind:'unit',ref:hand[1]},'刀',kind==='five'?3:10);
        if(big) [22,23].forEach((n,i)=>MT.V14_FX.setCounter({kind:'unit',ref:hand[i+1]},'刀',n));
        const relics=(big?['r_disc_double','r_duo_venomknife','r_duo_iceknife']:[]).map(id=>D.makeRelicInstance(D.RELICS.find(r=>r.id===id)));
        const slots=poison?hand.slice(0,3):[hand[0],null,null];
        window.b=a.battle=structuredClone(seed);
        Object.assign(b,{bossCfg:{...b.bossCfg,traits:[],armor:0,bulwarkPct:0},bossHp:1e7,bossMaxHp:1e7,bossPoison:0,bossFrost:0,bossShield:0,
          hand,slots,handLimit:6,drawPile:['st_blade','st_guard','st_blade'].map(make),discardPile:[],exhaustPile:[],pendingKnives:[],
          discardsLeft:5,slot3Locked:false,disarmedUid:null,relics,intent:{kind:'prep',cat:'prep',dmg:0,skillName:'蓄势'}});
        a.run.roster=hand.concat(b.drawPile);a.run.relics=relics;
        Object.assign(a.run,{battleSpeed:touch?2:1,speedUnlocked:true});a.syncBattleSpeed();
        a.discardPicks.clear();a._clearBattleDetails();s.stackFx.clear();a.syncBattleUI();
      };
      window.seen=[];
      const draw=s.stackFx.draw;
      s.stackFx.draw=function(...args){
        const row=this.items.map(p=>[p.kind,p.text,p.detail,p.amount,p.total,p.grade,p.origins?.length]);
        if(JSON.stringify(row)!==JSON.stringify(seen.at(-1)))seen.push(row);
        return draw.apply(this,args);
      };
      setup('both');
    },touch);
    page.setDefaultTimeout(6500);
    if(process.argv.includes('--edges')) {
      // 反伤与成长隔在攻击和施毒之间，二号位强化与手末加毒属于不同动作。
      await page.evaluate(()=>{
        setup('poison');
        b.hand[1].soulSeal='s_frenzy';
        b.bossThorns=true;
        b.slotMods={slot2:['sm_poison'],hand:['hm_poison']};
        a.syncBattleUI();
      });
      await tap('#btn-bt-strike');
      await page.waitForFunction(()=>!a.busy&&b.round===2,null,{timeout:14000});
      const rows=await page.evaluate(()=>seen);
      fs.writeFileSync(path.join(dir,mode+'-edge.json'),JSON.stringify(rows,null,2));
      const hits=rows.flat().filter(p=>['poison','spent'].includes(p[0])).map(p=>p[1]);
      let ix=-1;
      for(const t of ['剧毒 +7','剧毒 +4','剧毒 ×2 +3','吞毒 12','剧毒 +3','剧毒 +9']){
        ix=hits.indexOf(t,ix+1);assert.ok(ix>=0,'缺失或顺序错误 '+t+' '+hits.join(','));
      }
      assert.ok(!rows.some(row=>row.some(p=>p[0]==='spent')&&row.some(p=>p[0]==='poison')));
      await page.evaluate(()=>{
        setup('big');b.slots=[b.hand[0],b.hand[3],b.hand[4]];a.syncBattleUI();
      });
      await page.waitForTimeout(950);
      await tap(card(2));await tap(card(3));await tap('#btn-bt-discard');
      await page.waitForFunction(()=>s.stackFx.items.some(p=>p.kind==='knife'&&p.text));
      await page.waitForTimeout(touch?54:78);await shot('full');
      await page.waitForFunction(()=>!a.busy);
      // 固定层数的美术样本，交给真实事件播放器和 HUD 绘制。
      for(const n of [8,25,100,400]){
        await page.evaluate(n=>{
          setup('poison');
          const snap=a.snapshotBattleHud();b.bossPoison=n;
          return s.playEvents([{type:'poison_apply',stacks:n,total:n}],a.makePlayEventHooks(snap));
        },n);
        await page.waitForFunction(()=>s.stackFx.items.some(p=>p.kind==='poison'&&p.text));
        await page.waitForTimeout(touch?40:64);
        await shot('poison-'+n);
        await page.waitForTimeout(450);
      }
      assert.deepEqual(errors,[]);
      console.log('PASS',mode,'荆棘/战狂印/阵位与手末施毒，满阵蓄刀和四档毒效');
      return;
    }
    if(record) await page.evaluate(()=>{
      const a=MT.audio, ctx=a.ensure(), dest=ctx.createMediaStreamDestination();
      a.masterGain.connect(dest);window.rec=new MediaRecorder(dest.stream);window.chunks=[];
      rec.ondataavailable=e=>chunks.push(e.data);rec.start();window.started=performance.now();
    });
    if(record) console.log('audio start',await page.evaluate(()=>window.started));
    const start=Date.now();
    for (const kind of ['both','five','twelve','big','poison']) {
      if(kind!=='both')await page.evaluate(kind=>setup(kind),kind);
      await page.waitForTimeout(330);
      if(kind!=='poison') {
        await tap(card(2)); await tap(card(3)); await page.waitForTimeout(270);
        await tap('#btn-bt-discard');
        await page.waitForFunction(()=>s.stackFx.items.some(p=>p.kind==='knife'&&p.text));
        await page.waitForTimeout(touch?45:75);
        await shot(kind+'-gain');
        await page.waitForTimeout(190);await shot(kind+'-hold');
        await page.waitForFunction(()=>!a.busy);
        const count={both:2,five:5,twelve:12,big:100}[kind];
        assert.equal(await page.evaluate(()=>b.pendingKnives.reduce((n,p)=>n+p.shots,0)),count);
        assert.match(await page.locator('#bt-discard-counter').innerText(),new RegExp('已蓄飞刀 '+count+' 把'));
        assert.equal(await page.evaluate(()=>b.bossPoison),kind==='big'?0:8);
        await page.waitForTimeout(380);
        if(kind!=='big')continue;
      }
      await tap('#btn-bt-strike');
      if(kind==='big'){
        await page.waitForFunction(()=>s.knifeVolley?.landed>0);
        await page.waitForTimeout(touch?170:355);
        await shot('volley');
        await page.waitForFunction(()=>s.knifeVolley?.landed===100);await shot('volley-end');
      }else{
        await page.waitForFunction(()=>seen.some(row=>row.some(p=>p[1]?.startsWith('剧毒 ×2'))));
        await shot('double');
        await page.waitForFunction(()=>seen.some(row=>row.some(p=>p[1]?.startsWith('吞毒'))));
        await shot('spend');
        await page.waitForFunction(()=>seen.some(row=>row.some(p=>p[2]==='结算 12 → 8 层')));
        await shot('settle');
      }
      await page.waitForFunction(()=>!a.busy&&a.battle.round===2,null,{timeout:14000});
      await page.waitForTimeout(400);
    }
    // 同一回合连续换走两件披风，期间不重置队列。
    await page.evaluate(()=>setup('repeat'));
    const uid=await page.evaluate(()=>b.hand[2].uid);
    for (const [sel, total] of [[card(2),2],['#bt-cards-row .v14-card[data-uid="'+uid+'"]',7]]) {
      await tap(sel);
      await tap('#btn-bt-discard');
      await page.waitForFunction(total=>s.stackFx.items.some(p=>p.kind==='knife'&&p.total===total&&p.text),total);
      assert.equal(await page.evaluate(()=>a.busy),true);
      assert.match(await page.locator('#bt-discard-counter').innerText(),new RegExp('已蓄飞刀 '+total+' 把'));
      if(total===7) {await page.waitForTimeout(165);await shot('repeat');}
      await page.waitForFunction(()=>!a.busy);
    }
    const rows=await page.evaluate(()=>seen);
    assert.ok(rows.some(row=>row.some(p=>p[1]==='飞刀 +5'&&p[2]==='共 7 把')));
    const combo=rows.findIndex(row=>row.some(p=>p[1]==='剧毒 ×2 +3'));
    const spent=rows.findIndex(row=>row.some(p=>p[1]==='吞毒 8'));
    const follow=rows.findIndex(row=>row.some(p=>p[1]==='剧毒 +3'&&p[2]==='共 12 层'));
    assert.ok(combo>=0 && spent>combo && follow>spent,'施毒、吞毒、再施毒要依次显示');
    assert.ok(!rows.some(row=>row.some(p=>p[0]==='spent')&&row.some(p=>p[0]==='poison')));
    assert.ok(rows.some(row=>row.some(p=>p[2]==='结算 400 → 240 层')));
    fs.writeFileSync(path.join(dir,mode+'.json'),JSON.stringify(rows,null,2));
    const items=rows.flat();
    for(const [grade,n] of [2,5,12,100].entries()) assert.ok(items.some(p=>p[1]==='飞刀 +'+n && p[5]===grade));
    assert.ok(items.some(p=>p[1]==='飞刀 +100'&&p[6]===2));
    assert.ok(items.some(p=>p[1]==='飞刀 +2'&&p[6]===1));
    assert.ok(items.some(p=>p[1]==='剧毒 +8'));
    assert.ok(items.some(p=>p[1]==='剧毒 +400'));
    assert.ok(items.some(p=>p[1]?.includes('永久蓄刀+1')));
    assert.ok(items.some(p=>p[1]?.includes('各+2')));
    assert.ok(items.some(p=>p[1]==='剧毒 ×2 +3'&&p[2]==='7 → 17'));
    assert.ok(items.some(p=>p[1]==='吞毒 8'&&p[2]==='剩 9 层'));
    assert.deepEqual(errors,[]);
    console.log('PASS',mode,Date.now()-start,'ms');
    if(record) {
      const data=await page.evaluate(async()=>{
        const done=new Promise(resolve=>rec.onstop=resolve);rec.stop();await done;
        const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer());let str='';
        for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));
        return btoa(str);
      });
      fs.writeFileSync(path.join(root,'scratch/stack-v2/game-audio.webm'),Buffer.from(data,'base64'));
    }
  }catch(e){await shot('error');console.error(await page.evaluate(()=>window.seen?.slice(-10)));throw e}
  finally{await context.close();if(record)console.log('video',await page.video().path())}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{for(const touch of [false,true])await check(browser,touch);}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
