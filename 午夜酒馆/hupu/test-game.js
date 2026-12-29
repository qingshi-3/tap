// Only injected by the local verification server. No SDK or network ad is involved.
(() => {
  if (location.hostname !== '127.0.0.1' || window.ColorboxAI) throw Error('Local test only');
  const errors = [];
  window.addEventListener('error', e => errors.push(e.message));
  window.addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
  const out = document.createElement('pre');
  out.style.cssText = 'position:fixed;inset:0 auto auto 0;background:#123;color:white;padding:10px;z-index:999999;font:14px/1.5 monospace;max-width:100%;white-space:pre-wrap;overflow-wrap:anywhere;';
  const log = text => { out.textContent += text + '\n'; };
  const assert = (condition, label) => { if (!condition) throw Error(label); };
  const $ = selector => document.querySelector(selector);
  const until = async (fn, label) => {
    const deadline = Date.now()+16000;
    while (!fn()) {
      if (Date.now()>deadline) throw Error('timeout '+label);
      await new Promise(r=>setTimeout(r,60));
    }
  };
  let ready = 0, query = 0, shows = 0, respond;
  window.ShaperPerformance = {markReady(){ready++}};
  window.ColorboxAI = {getFullscreenSafeTop:()=>52, vatask:{
    getActivityTaskState(){query++;return Promise.resolve({code:200,data:{tasks:[{taskCode:'reward',status:'pending'}]}})},
    completeRewardVideo(){shows++; return new Promise(r=>{respond=r})}
  }};
  for(const k of ['qa_queen_meta_v1','qa_queen_card_back','qa_queen_board_v1']) localStorage.removeItem(k);
  const main = async () => {
    await until(()=>window.MT?.app && $('#boot-preloader').classList.contains('hidden') && ready,'ready');
    const a=MT.app, d=a.meta.data;
    const balance=()=>d.orbs*10+d.shards;
    const click = sel => {const b=$(sel);assert(b&&!b.disabled,'button '+sel);b.click()};
    const visible = el => !!el?.getClientRects().length &&
      getComputedStyle(el).visibility==='visible' &&
      (!el.checkVisibility || el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}));
    const test = async (sel,success) => {
      const count=d.totalAdsWatched, before=shows;
      const btn=$(sel);
      click(sel);
      assert(shows===before+1 && btn.disabled && a.tap.adBusy,'ad start '+sel);
      btn.click();
      assert(shows===before+1,'concurrent '+sel);
      respond(success ? {code:200,data:{rewarded:true}} : {code:403,message:'已取消观看',data:{rewarded:false}});
      respond({code:200,data:{rewarded:true}});
      await until(()=>!a.tap.adBusy,sel);
      assert(d.totalAdsWatched===count+Number(success),'credit '+sel);
      assert(!MT.audio.externalMuted,'audio '+sel);
    };
    assert(shows===0 && query===1 && ready===1,'automatic ad or readiness');
    dispatchEvent(new Event('shaper:performance:reset'));
    await until(()=>ready===2,'restore');
    assert([...MT.sprites.duelystImages.keys()].filter(k=>k.endsWith(':idle')).length===168,'sprites');
    log('PASS 首屏、恢复、168 张待机图');
    a.meta.skipTutorial();
    d.tipsOff=true; MT.tips.clear();
    d.trialedHeroes=['hero_05'];
    d.unlockedThemes=MT.V14_META.THEME_PACKS_META.filter(t=>t.live).map(t=>t.id);
    await until(()=>visible($('#btn-title-daily')),'title daily button');
    click('#btn-title-daily');
    const daily=$('#daily-modal');
    const dailyAction = sel => {
      const button=$(sel);
      return visible(daily) && daily.contains(button) && visible(button) && !button.disabled;
    };
    await until(()=>dailyAction('#btn-daily-free'),'daily free button');
    const beforeDaily=balance();
    click('#btn-daily-free');
    const start=balance();
    assert(shows===0 && d.dailyCheckedIn && !d.dailyCheckinDoubled &&
      d.dailyCheckinBase>0 && start===beforeDaily+d.dailyCheckinBase,'free check-in');
    await until(()=>dailyAction('#btn-daily-double'),'double available without reopening');
    await test('#btn-daily-double',false);
    assert(!d.dailyCheckinDoubled && balance()===start,'daily cancelled');
    await until(()=>dailyAction('#btn-daily-double'),'retry in same daily dialog');
    await test('#btn-daily-double',true);
    assert(d.dailyCheckinDoubled && balance()===start+d.dailyCheckinBase,'daily');
    await until(()=>dailyAction('#btn-daily-close'),'daily dialog stays open after reward');
    click('#btn-daily-close');
    await until(()=>!visible(daily),'daily dialog closed');
    log('PASS 首页免费签到、同窗取消重试、签到翻倍');
    a.openPrepHall(); a.selectMusterHero('hero_01',false);
    await test('#btn-prep-wish-th',false);
    assert(!d.prepWishUnlocked,'wish cancelled');
    await test('#btn-prep-wish-th',true);
    click('[data-wish-theme="blood"]');
    assert(d.prepWishTheme==='blood','wish');
    log('PASS 流派自选');
    a.selectMusterHero('hero_02',false);
    await test('#btn-prep-trial',false);
    assert(!d.dailyAdTrials,'trial cancelled');
    await test('#btn-prep-trial',true);
    await until(()=>a.battle&&!a.busy && !$('#scene-transition.playing, #hero-sortie-veil.playing'),'battle');
    assert(d.dailyAdTrials===1 && a.run.hero.id==='hero_02','trial');
    log('PASS 主将试用');
    Object.assign(a.run,{wave:5,chapter:5,gold:99});a.openShop();
    await test('#btn-shop-ad-reroll',false);
    assert(a.run.adShopRerollLeft===1,'reroll cancelled');
    await test('#btn-shop-ad-reroll',true);
    assert(a.run.adShopRerollLeft===0&&a.run.adPackRerollLeft===1,'reroll');
    log('PASS 货架刷新');
    a.openPack('pack_hero');
    await until(()=>a.packReveal.phase==='sealed','pack');click('.pr-pack');
    await until(()=>a.packReveal.phase==='dealt'&&!$('[data-act="all"]').disabled,'reveal');
    click('[data-act="all"]');
    await until(()=>a.packReveal.phase==='pick','pick');
    const cards=[...document.querySelectorAll('.pr-card')];
    assert(cards.length>0 && cards.every(el=>el.querySelector('.pr-back img[src]') &&
      el.querySelector('.pr-front .pr-hero-card')?.textContent.trim() &&
      el.querySelector('.pr-front canvas[data-frost-id],.pr-front [data-unit]')), 'card faces and backs');
    const choices=()=>a.activePackState.instances.map(h=>h.tplId);
    const first=choices();
    await test('[data-act="reroll"]',false);
    assert(choices().join()===first.join() && a.run.adPackRerollLeft===1,'pack cancel');
    await test('[data-act="reroll"]',true);
    await until(()=>a.packReveal.phase==='dealt','new hand');
    assert(choices().every(id=>!first.includes(id))&&d.activeRun.adPackRerollLeft===0,'pack reroll');
    click('[data-act="abandon"]');await until(()=>!a.activePackState,'abandon');
    log('PASS 卡包重抽、次数独立');
    a.startWaveBattle(5,'boss');
    await until(()=>a.battle&&!a.busy,'battle');
    a.battle.squadHp=0; a.finishBattle(false);
    await test('#btn-po-revive',false);
    assert(d.activeRun.adReviveLeft===1&&d.activeRun.pendingDefeat,'revive cancel');
    await test('#btn-po-revive',true);
    await until(()=>!a.busy,'revive');
    assert(d.activeRun.adReviveLeft===0,'revive');
    log('PASS 复活重打');
    Object.assign(a.run,{chaptersCleared:4,shardBonusMult:1,ascension:0});
    d.dailyFirstRunDone=true; a.finishBattle(false);
    const base=balance();
    await test('#btn-po-double-orbs',false);
    assert(balance()===base,'payout cancel');
    await test('#btn-po-double-orbs',true);
    assert(balance()===base+8 && $('#btn-po-double-orbs').disabled,'payout');
    log('PASS 结算碎片');
    assert(shows===14&&query===8 && d.totalAdsWatched===7,'totals');
    assert(JSON.parse(localStorage.getItem('qa_queen_meta_v1')).totalAdsWatched===7,'save');
    assert(!errors.length,errors.join('|'));
    log('PASS 7/7，14 次模拟返回，7 次发奖');
  };
  addEventListener('DOMContentLoaded',()=>{document.body.append(out);main().catch(e=>log('FAIL '+e.message+' '+errors.join('|')))});
})();
