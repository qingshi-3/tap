#!/usr/bin/env node
// 需单独安装 playwright-core 和 Chrome。先在项目根目录启动本地静态服务。
// node tools/check-preview.cjs [端口号]。使用临时浏览器上下文，无真实存档。
'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');

async function check(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
  const port = Number(process.argv[2] || 8091);
  await page.goto(`http://127.0.0.1:${port}/?preview=hero_01`);
  await page.waitForSelector('[data-ps-skill-i="0"]');
  // 保留原始帧循环与绘制，缩短回归时间。收集实际交给舞台的事件和命中轨迹。
  await page.evaluate(() => {
    const stage = MT.V14BattleStage.prototype;
    const {playEvents, _attackTrack, _guardCue} = stage;
    stage._guardCue = function(kind,x) {
      window.testGuard.push(kind);
      return _guardCue.call(this,kind,x);
    };
    stage.playEvents = function(evs,hooks) {
      this.setSpeed(5);
      window.testEvents.push(...evs);
      return playEvents.call(this, evs, hooks);
    };
    stage._attackTrack = function(actor, form, ...args) {
      window.testTracks.push({ unit:actor.unitId, fallback:form.fallback,
        ranged:form.ranged, distance:Math.abs(actor.x-actor.homeX), ready:!!MT.sprites.getDuelystClip(actor.unitId,'attack') });
      return _attackTrack.call(this, actor, form, ...args);
    };
  });
  async function play(selector) {
    const result = await page.evaluate(async selector => {
      window.testEvents = [];
      window.testTracks = [];
      window.testGuard = [];
      const btn = document.querySelector(selector);
      if (!btn || btn.disabled) throw Error('找不到可用按钮 ' + selector);
      btn.click();
      const live = MT.app.previewStudio._live;
      let timer;
      try {
        await Promise.race([live.chain, new Promise((_,reject) => {
          timer = setTimeout(()=>reject(Error('播放超时 ' + selector)),15000);
        })]);
      } finally { clearTimeout(timer); }
      const damage = testEvents.filter(e=>['strike','hero_slash','poison_tick','poison_detonate','fx_damage'].includes(e.type))
        .reduce((sum,e)=>sum+e.dmg,0);
      return { damage, hp:live.st.squadHp, shield:live.st.squadShield, lost:live.bossMaxHp-live.bossHp,
        castSheet:(live.stage.choreo?.action?.sheet || live.stage.aegis?.actorSheet)?.image?.naturalWidth,
        canvases:document.querySelectorAll('.ps-live-canvas').length,
        sword:!live.gauge.el.classList.contains('hidden'), id:live.heroId, tracks:testTracks, guards:testGuard,
        events:testEvents.map(e=>({type:e.type,targets:e.targets,slot:e.slotIdx,kind:e.kind})) };
    },selector);
    assert.deepEqual(errors,[]);
    assert.equal(result.canvases,1);
    assert.equal(result.sword,result.id==='hero_01');
    assert.ok(Number.isFinite(result.hp) && Number.isFinite(result.shield));
    return result;
  }
  const heroes = await page.locator('[data-ps-skill-hero]').evaluateAll(a=>a.map(el=>el.dataset.psSkillHero));
  assert.equal(heroes.length,12);
  let actions=0;
  for (const id of heroes) {
    await page.click(`[data-ps-skill-hero="${id}"]`);
    const ids = await page.locator('[data-ps-skill-i]').evaluateAll(a=>a.map(el=>Number(el.dataset.psSkillI)));
    for (const i of ids.sort((a,b)=>a-b)) {
      const r = await play(`[data-ps-skill-i="${i}"]`);
      assert.equal(r.id,id);
      if(i===0) assert.equal(r.castSheet,288*(['hero_10','hero_11'].includes(id)?5:['hero_01','hero_02'].includes(id)?4:3),id+' 没有用到主将图集');
      // 单步按钮有意沿用上一段的血条。
      if (id!=='hero_01' || i!==4) assert.equal(r.lost,r.damage,id+' #'+i);
      if (id==='hero_01' && i===0) {
        assert.equal(r.damage,519);
        assert.equal(r.events.filter(e=>e.type==='hero_slash').length,3);
      }
      if (id==='hero_02' && i<6) {
        assert.deepEqual([r.hp,r.shield],[[100,0],[100,48],[88,0],[100,12],[100,24],[86,0]][i]);
      }
      if (id==='hero_04' && i===3) {
        const types=r.events.map(e=>e.type);
        assert.ok(types.indexOf('fx_damage')>=0 && types.indexOf('boss_break')>types.indexOf('fx_damage'));
      }
      actions++;
    }
  }
  console.log(`✓ ${heroes.length} 位主将，${actions} 项操作`);
  await page.click('#ps-tab-attacks');
  for (const group of ['ally','outpost','boss']) {
    await page.click(`[data-ps-attack-group="${group}"]`);
    const ids = await page.evaluate(group => {
      const D=MT.V14_DATA;
      return (group==='ally' ? MT.app.previewStudio._getAllHeroes() : group==='outpost' ? D.OUTPOST_POOL : D.BOSS_POOL).map(x=>x.id);
    },group);
    assert.equal(ids.length,({ally:119,outpost:30,boss:24})[group]);
    for (const id of ids) {
      await page.fill('#ps-attack-search', id);
      const r = await play(`[data-ps-attack-id="${id}"]`);
      assert.ok(r.tracks.length && r.tracks.every(t=>!t.fallback && t.ready),id);
      for (const t of r.tracks) {
        assert(t.ranged ? t.distance<=26.1 : t.distance>=75.9, id+' 攻击距离异常 '+t.distance);
      }
      if (id==='c_grand_drummer') assert.deepEqual(r.events[0].targets,[0,2]);
      if (group==='ally') assert.equal(r.damage,r.lost,id);
      else assert.equal(r.events[0].type,'boss_attack');
    }
    console.log(`✓ ${group} 共 ${ids.length} 项，每项均播放了对应模型的攻击`);
  }
  await page.click('[data-ps-attack-group="ally"]');
  await page.fill('#ps-attack-search','u_core_marker');
  for (const [mode,hp,shield] of [['gain',100,14],['block',100,0],['break',92,0],['attack',100,0]]) {
    const r = await play('[data-ps-guard="'+mode+'"]');
    assert.deepEqual([r.hp,r.shield,r.guards],[hp,shield,mode==='attack'?[]:[mode]]);
    if (mode==='attack') assert.equal(r.tracks[0].unit,'neutral_tribalranged1');
  }
  console.log('✓ 蓝盾加盾、全挡、破盾和返回普攻');
  await page.click('#ps-close-btn');
  assert.equal(await page.locator('.ps-live-canvas').count(),0);
  assert.deepEqual(errors,[]);
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try { await check(await browser.newPage({viewport:{width:1440,height:810}})); }
  finally { await browser.close(); }
})().catch(err=>{ console.error(err); process.exitCode=1; });
