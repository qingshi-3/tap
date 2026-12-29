// Exercise the packaged Web SDK in Chrome. Only loopback requests reach the network.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
const base = 'http://127.0.0.1:' + Number(process.argv[2] || 8091);
const collector = base + '/__tapdb_test_sink';
const normalize = name => name.replace(/^#/, '');
const expected = ['app_launch', 'run_start', 'chapter_enter', 'ad_request', 'ad_cancel',
  'ad_request', 'ad_fail', 'ad_request', 'ad_complete', 'ad_request', 'ad_complete', 'chapter_result', 'run_end'];

function validate(payloads) {
  const names = payloads.map(e => normalize(e.name));
  assert.deepEqual(names.filter(n => expected.includes(n)), expected);
  const ids = new Set();
  assert.deepEqual(payloads.filter(e=>normalize(e.name).startsWith('ad_'))
    .map(e=>e.properties.placement ?? e.properties['#placement']),
    ['speed','speed','speed','speed','speed','speed','speed4','speed4']);
  const props = name => payloads[names.indexOf(name)].properties;
  for (const e of payloads) {
    assert.equal(e.type, 'track');
    assert(e.client_id && e.client_id === payloads[0].client_id);
    assert(e.device_id && e.device_id === payloads[0].device_id);
    const fields = e.properties;
    assert(Number.isFinite(fields.timestamp) && fields.timestamp > 0);
    assert(fields.event_uuid && !ids.has(fields.event_uuid));
    ids.add(fields.event_uuid);
  }
  for (const name of ['run_start', 'chapter_enter', 'chapter_result', 'run_end']) {
    const fields = props(name);
    assert.equal(fields.hero_id ?? fields['#hero_id'], 'hero_01');
    assert.equal(fields.chapter ?? fields['#chapter'], 1);
    assert.equal(fields.is_trial ?? fields['#is_trial'], false);
  }
  for (const name of ['chapter_enter', 'chapter_result']) {
    assert.equal(props(name).entry_type ?? props(name)['#entry_type'], 'new');
  }
  for (const name of ['chapter_result', 'run_end']) {
    assert.equal(props(name).result ?? props(name)['#result'], 'loss');
  }
}

async function check(browser, offline) {
  const ctx = await browser.newContext({
    viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true,
    deviceScaleFactor: 2, serviceWorkers: 'block'
  });
  try {
    const payloads = [], errors = [];
    const names = () => payloads.map(e => normalize(e.name));
    await ctx.route('**/*', async route => {
      const req = route.request();
      if (req.url() !== collector && req.url().startsWith(base + '/')) return route.continue();
      if (req.url() !== collector) return route.abort();
      if (req.method() !== 'POST') {
        errors.push('Unexpected collector method ' + req.method());
        return route.abort();
      }
      try {
        const record = JSON.parse(req.postData());
        assert.equal(typeof record.name, 'string');
        payloads.push(record);
      } catch (err) { errors.push('Malformed TapDB record: ' + err.message); }
      if (offline) return route.abort('internetdisconnected');
      return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' },
        contentType: 'text/plain', body: '1' });
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', e => errors.push(e.message));
    const waitForEvent = async name => {
      const deadline = Date.now() + 10000;
      while (!names().includes(name) && Date.now() < deadline && !errors.length) await delay(30);
      assert.deepEqual(errors, []);
      assert(names().includes(name), 'Missing ' + name + ', saw ' + names().join(', '));
    };
    await page.addInitScript(() => {
      window.__mtTestCollector=true;
      const ad = window.adProbe = { shows: 0 };
      window.tap = { createRewardedVideoAd: () => ({
        onLoad() {}, onError(cb) { ad.error = cb; }, onClose(cb) { ad.close = cb; },
        load() { return Promise.resolve(); }, show() { ad.shows++; return Promise.resolve(); }
      }) };
    });
    await page.goto(base);
    await page.waitForFunction(() => window.MT?.app);
    await page.waitForSelector('#boot-preloader', { state: 'hidden' });
    await waitForEvent('app_launch');
    if(!offline){
    await waitForEvent('save_health');
    const health=payloads.filter(e=>normalize(e.name)==='save_health');
    console.log('save diagnostics',health.map(e=>e.properties['#reason']||e.properties.reason));
    await page.evaluate(()=>MT.health('honor','sync','blocked','cloud_read',{board:'hero_01.all',total:2}));
    await waitForEvent('honor_health');
    }
    if (!offline && process.env.UI_SHOTS) await page.screenshot({ path: process.env.UI_SHOTS + '/launch.png' });
    await page.evaluate(() => {
      MT.V14_ANALYTICS.launch();
      MT.V14_ANALYTICS.launch();
      window.a = MT.app;
      Object.assign(a.meta.data, { tutorialDone: true, tipsOff: true });
      a.startNewRun('hero_01', false);document.querySelector('[data-expedition-id]')?.click();
    });
    await page.waitForFunction(() => a.battle && !a.busy && !a.transition?.active);
    await page.waitForSelector('#hero-sortie-veil', { state: 'hidden' });
    await page.evaluate(() => MT.tips.clear());
    assert(await page.evaluate(() => !a.run.isTutorial && a.run.phase === 'battle'));
    if (!offline && process.env.UI_SHOTS) await page.screenshot({ path: process.env.UI_SHOTS + '/battle.png' });
    const outcomes = offline ? ['complete'] : ['cancel', 'fail', 'complete'];
    for (const outcome of outcomes) {
      await page.tap('#bt-speed-btn');
      await page.tap('#player-confirm-ok');
      await page.waitForFunction(() => a.tap.adBusy);
      await page.evaluate(result => {
        if (result === 'fail') adProbe.error({ errCode: 1004 });
        else {
          adProbe.close({ isEnded: result === 'complete' });
          adProbe.close({ isEnded: true });
        }
      }, outcome);
      await page.waitForFunction(() => !a.tap.adBusy && !a._speedRequest);
      assert.equal(await page.evaluate(() => a.speed), outcome === 'complete' ? 2 : 1);
    }
    await page.tap('#bt-speed4-btn');
    await page.tap('#player-confirm-ok');
    await page.waitForFunction(() => a.tap.adBusy);
    await page.evaluate(() => adProbe.close({isEnded:true}));
    await page.waitForFunction(() => a.speed === 4 && !a.tap.adBusy);
    assert.equal(await page.evaluate(() => adProbe.shows), outcomes.length+1);
    await delay(60);
    await page.evaluate(() => { a.battle.squadHp = 0; a.finishBattle(false); });
    await page.waitForSelector('#payout-modal', { state: 'visible' });
    if (!offline) {
      await waitForEvent('run_end');
      await waitForEvent('run_build');
      validate(payloads);
      const rows = name => payloads.filter(e => normalize(e.name) === name)
        .map(e => Object.fromEntries(Object.entries(e.properties).map(([k,v]) => [normalize(k),v])));
      const checkBuild = async result => {
        const deadline = Date.now() + 6000;
        while (Date.now() < deadline) {
          const end = rows('run_end').find(e => e.result === result);
          if (end) {
            const parts = rows('run_build').filter(p => p.run_id === end.run_id);
            if (parts.length === end.part_total) {
              assert(end.run_id && end.main_theme && end.part_total > 0);
              assert.equal(end.clock_partial, false);
              assert(rows('run_start').some(e => e.run_id === end.run_id));
              assert.equal(Object.values(JSON.parse(end.theme_counts)).reduce((a,b)=>a+b,0), end.roster_count);
              const decoded = parts.sort((a,b) => a.part_index-b.part_index).map((p,i) => {
                assert.equal(p.part_index,i+1);
                assert.equal(p.result,result);
                return JSON.parse(p.build_data);
              });
              assert.equal(decoded.flatMap(p => p.u || []).length,end.roster_count);
              assert.equal(decoded.flatMap(p => p.r || []).length,end.relic_count);
              return end;
            }
          }
          await delay(50);
        }
        assert.fail('Incomplete build ' + result);
      };
      const loss = await checkBuild('loss');
      assert(!('squad_hp' in loss));
      const defeat = rows('chapter_result').find(e=>e.run_id===loss.run_id);
      assert.equal(defeat.squad_hp,0);
      assert.equal(defeat.squad_start_hp,100);
      assert.equal(defeat.squad_max_hp,100);
      assert.equal(defeat.hp_by_round,'[0]');
      assert.equal(defeat.revive_count,0);
      assert.equal(defeat.is_elite,false);
      const summary = rows('battle_summary').find(e=>e.run_id===loss.run_id);
      assert.equal(summary.result,'loss');
      assert.equal(summary.has_loop_ring,false);
      assert.equal(rows('battle_round').filter(e=>e.battle_id===summary.battle_id).length,summary.round);
      assert.equal(loss.evolution_route,'none');
      assert.equal(loss.has_loop_ring,false);
      assert(loss.active_ms >= loss.fast_ms && loss.fast_ms > 0);
      await page.evaluate(() => {
        a._closePayoutModal();
        a.startNewRun('hero_01', false);document.querySelector('[data-expedition-id]')?.click();
        a.run.squadHp = 73;
        a.startWaveBattle(8,'boss','resume');
        a.battle.squadHp = 54;
        MT.BattleMetrics.boss(a.run,a.battle,[]);
        a.battle.round = 2;
        a.battle.squadHp = 12;
        a.run.chaptersCleared = 7;
        const d = MT.V14_DATA;
        const unit = d.SHOP_HEROES.find(h => h.theme === 'poison');
        for(let i=0;i<10;i++) a.run.roster.push(d.makeHeroInstance(unit,{weaponRune:'w_glass',soulSeal:'s_double'}));
        a.run.relics.push(d.makeRelicInstance(d.RELICS[0]));
        a.finishBattle(true);
        a.finishBattle(true);
      });
      const win = await checkBuild('win');
      assert.equal(await page.evaluate(()=>a.run.squadHp),42);
      const values = e => [e.squad_hp,e.squad_max_hp,e.squad_start_hp,e.revive_count,e.round];
      assert.deepEqual(values(win),[12,100,73,0,2]);
      const boss = rows('chapter_result').find(e=>e.run_id===win.run_id && e.chapter===8);
      assert.deepEqual(values(boss),values(win));
      assert.equal(boss.entry_type,'resume');
      assert.equal(boss.hp_by_round,'[54,12]');
      const winningParts=rows('run_build').filter(p=>p.run_id===win.run_id);
      assert.deepEqual(winningParts.flatMap(p=>JSON.parse(p.build_data).clear || []),values(win));
      assert(winningParts.every(p=>Buffer.byteLength(p.build_data)<=240));
      assert.equal(win.main_theme,'poison');
      assert(win.part_total > 1 && win.relic_count > 0);
      assert.equal(rows('run_end').length,2);
      assert.notEqual(win.run_id,loss.run_id);
      const pending = await page.evaluate(() => {
        a._closePayoutModal();
        a.startNewRun('hero_01', false);document.querySelector('[data-expedition-id]')?.click();
        a.startWaveBattle(3,'boss');
        a.battle.squadHp = 0;
        a.finishBattle(false);
        if (!document.querySelector('#btn-po-revive')) throw Error('Missing revive offer');
        return a.run.runId;
      });
      const waitForRun = async name => {
        const until = Date.now()+5000;
        while (Date.now()<until && !rows(name).some(e=>e.run_id===pending)) await delay(50);
        assert(rows(name).some(e=>e.run_id===pending),name);
      };
      await waitForRun('chapter_result');
      assert.equal(rows('run_end').length,2);
      await page.evaluate(() => document.querySelector('#po-next-btn').click());
      await waitForRun('run_build');
      assert.deepEqual(rows('run_end').filter(e=>e.run_id===pending).map(e=>e.result),['loss']);
      const retry = await page.evaluate(() => {
        a._closePayoutModal();
        a.startNewRun('hero_01', false);document.querySelector('[data-expedition-id]')?.click();
        a.run.encounterSeq.elites[1]=0;
        a.run.encounterSeq.routeChoices[1]='elite';
        a.startWaveBattle(2,'outpost');
        a.battle.squadHp=61;
        a.finishBattle(true);
        a.startWaveBattle(8,'boss');
        a.run.chaptersCleared=7;
        a.battle.squadHp=0;
        a.finishBattle(false);
        a.playRewardedAd=(_opts,grant)=>grant(false);
        document.querySelector('#btn-po-revive').click();
        if (a.run.adReviveLeft!==0 || a.battle.squadHp!==50) throw Error('Revive did not commit');
        a.battle.squadHp=1;
        a.finishBattle(true);
        return a.run.runId;
      });
      const until=Date.now()+6000;
      while (Date.now()<until && !rows('run_end').some(e=>e.run_id===retry)) await delay(50);
      const attempts=rows('chapter_result').filter(e=>e.run_id===retry);
      assert.equal(attempts.length,3);
      assert.equal(attempts[0].is_elite,true);
      assert.equal(attempts[0].boss_id,'elite_0');
      assert.deepEqual(attempts.map(e=>e.hp_by_round),['[61]','[0]','[1]']);
      assert.deepEqual(attempts.map(e=>e.entry_type),['new','new','revive']);
      assert.deepEqual(attempts.map(e=>e.squad_start_hp),[100,61,50]);
      assert.deepEqual(rows('run_end').filter(e=>e.run_id===retry).map(values),[[1,100,50,1,1]]);
    }
    assert(!names().some(name => ['device_login', 'user_login'].includes(name)), 'Automatic login sent');
    assert.deepEqual(errors, []);
    console.log('PASS Web TapDB', offline ? 'network failure, battle/speed/settlement playable' : names().join(' '));
  } finally { await ctx.close(); }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: [
    '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'
  ] });
  try {
    await check(browser, false);
    await check(browser, true);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
