// 本地起服后用 NODE_PATH 指向可解析 playwright-core 的目录，执行 node tools/check-camp-ui.cjs。
// 每个尺寸独立临时浏览器上下文，禁用外部请求和接口，仅使用本地模拟广告。
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const base = `http://127.0.0.1:${Number(process.argv[2])||8091}/`;
const shots = process.env.UI_SHOTS || process.env.CAMP_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

async function check(browser, touch) {
  const device = touch ? 'touch' : 'desktop';
  const log = (...args) => console.log(device, ...args);
  const context = await browser.newContext({
    serviceWorkers: 'block', isMobile: touch, hasTouch: touch,
    viewport: touch ? {width:844, height:390} : {width:1280, height:720},
    deviceScaleFactor: touch ? 2 : 1
  });
  await context.route('**/*', route => {
    const url = route.request().url();
    return url.startsWith(base) && !url.includes('/api/') ? route.continue() : route.abort();
  });
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', error => { errors.push(error.message); log(error.stack); });
  p.setDefaultTimeout(8000);
  const click = selector => p.locator(selector).first()[touch?'tap':'click']();
  const shot = async name => {
    if (!shots) return;
    await p.waitForTimeout(300);
    await p.screenshot({path:shots+'/'+device+'-'+name+'.png', scale:'css'});
  };
  const ready = phase => p.waitForFunction(phase => a.packReveal.phase === phase, phase);
  const checkLayout = async selector => {
    const issues = await p.evaluate(selector => {
      const el = document.querySelector(selector);
      const {left,top,right,bottom} = el.getBoundingClientRect();
      const issues = [];
      const view = document.querySelector('#viewport');
      if(view.scrollTop || view.scrollLeft) issues.push('stage scrolled');
      if (left < -2 || top < -2 || right > innerWidth+2 || bottom > innerHeight+2) issues.push(['out of view',left,top,right,bottom,innerWidth,innerHeight,document.querySelector('#stage').scrollTop]);
      for (const e of el.querySelectorAll('*')) {
        if (!e.offsetWidth || !e.offsetHeight || !e.innerText?.trim()) continue;
        if (e.classList.contains('pack-slot-tag') &&
          e.getBoundingClientRect().bottom > e.closest('.pack-target-card').getBoundingClientRect().bottom+1) issues.push('slot tag overflow');
        const style = getComputedStyle(e);
        if ((/hidden|clip/.test(style.overflowY) && e.scrollHeight > e.clientHeight + 2) ||
            (/hidden|clip/.test(style.overflowX) && e.scrollWidth > e.clientWidth + 2)) {
          issues.push([e.id||e.className, e.innerText.slice(0,32), e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]);
        }
      }
      return issues;
    }, selector);
    assert.deepEqual(issues,[],selector+' '+JSON.stringify(issues));
  };
  const setup = async (stage='boss') => p.evaluate(stage=>{
    Object.assign(a.run,{wave:5, chapter:5, stage, gold:99, squadHp:42, savedShop:null, savedPack:null, contracts:[],
      pendingSkipTags:[], adShopRerollLeft:1, adPackRerollLeft:1});
    a.openShop();
  },stage);
  const swipe = async selector => {
    const {x,y,width,height} = await p.locator(selector).boundingBox();
    if (touch) {
      const client = await context.newCDPSession(p);
      const gesture = (type, dy) => client.send('Input.dispatchTouchEvent',{type, touchPoints:dy?[{x:x+width/2,y:y+height*dy}]:[]});
      await gesture('touchStart', .86);
      for (let i=8;i>0;i--) {
        await gesture('touchMove', i/10);
        await p.waitForTimeout(24);
      }
      await gesture('touchEnd');
      await client.detach();
    } else {
      await p.mouse.move(x+width/2, y+height/2);
      await p.mouse.wheel(0, 540);
    }
    await p.waitForFunction(selector=>document.querySelector(selector).scrollTop>0,selector);
  };
  const confirm = async (selector,cancel=false) => {
    await click(selector);
    await p.waitForSelector('#shop-detail-popover:not(.hidden)');
    await checkLayout('#shop-detail-popover');
    if(cancel) {
      const gold = await p.evaluate(()=>a.run.gold);
      await click('#sdp-btn-cancel');
      assert.equal(await p.evaluate(()=>a.run.gold),gold);
      await click(selector);
    }
    await click('#sdp-btn-confirm');
  };
  const confirmTarget = async selector => {
    const button = p.locator('#btn-pack-target-confirm');
    await button.waitFor({state:'visible'});
    assert(await button.isDisabled(), '未选择目标时应禁用确认');
    const snapshot = () => p.evaluate(()=>JSON.stringify([a.run.roster, a.run.slotRunes]));
    const before = await snapshot();
    await click(selector);
    assert(await p.locator('#pack-target-preview').isVisible(), '选中后应展示预览');
    assert(await button.isEnabled());
    assert.equal(await snapshot(), before, '预览不应写入队员或出战位');
    await click('#btn-pack-target-confirm');
    assert(await p.evaluate(()=>!a.activePackState), '确认后应关闭卡包');
  };
  const pressCard = async (mode,name) => {
    const card = p.locator('.pr-card[data-i="0"]');
    const box = await card.boundingBox();
    const x=box.x+box.width/2, y=box.y+box.height/2;
    const client = touch && await context.newCDPSession(p);
    const finger = (type,dx=0)=>client.send('Input.dispatchTouchEvent',{
      type,touchPoints:['touchEnd','touchCancel'].includes(type)?[]:[{x:x+dx,y}]
    });
    if(touch)await finger('touchStart');
    else {await p.mouse.move(x,y); await p.mouse.down();}
    if(mode==='drag') {
      if(touch)await finger('touchMove',35);
      else await p.mouse.move(x+35,y);
      await p.waitForTimeout(450);
      assert.ok(!await p.locator('.pr-reading').count());
    } else {
      await p.waitForSelector('.pr-reading .reading');
      assert.ok(await card.evaluate(el=>el.classList.contains('reading')));
      const front=await card.locator('.pr-front .v14-card').boundingBox();
      assert.ok(Math.abs(front.x+front.width/2-p.viewportSize().width/2)<5);
      assert.ok(front.y>0 && front.y+front.height<p.viewportSize().height);
      if(mode==='hold')await shot('read-'+name);
    }
    if(touch)await finger(mode==='cancel'?'touchCancel':'touchEnd');
    else await p.mouse.up();
    await p.waitForSelector('.pr-reading',{state:'detached'});
    const restored=await card.boundingBox();
    assert.ok(Math.abs(restored.x+restored.width/2-x)<6);
    assert.ok(await p.evaluate(()=>a.packReveal.phase==='pick'&&!a.packReveal.busy));
  };
  const mockAd = async selector => {
    // 详情关闭后的防误触期内会拒绝整次按下，等到可操作再模拟主动点击。
    if (selector === '#btn-shop-ad-reroll') await p.waitForFunction(()=>performance.now() >= a._shopAdGuardUntil);
    await click(selector);
    await p.waitForSelector('#ad-sim-modal:not(.hidden)');
    assert.ok(await p.evaluate(()=>document.elementFromPoint(innerWidth/2,innerHeight/2)?.closest('#ad-sim-modal')!=null));
    await shot('ad-'+selector.replace(/\W/g,''));
    await p.waitForSelector('#ad-sim-modal.hidden',{state:'attached'});
  };
  try {
    await p.goto(base+'?dev=1');
    await p.waitForFunction(()=>window.MT?.app);
    await p.waitForSelector('#boot-preloader', {state:'hidden'});
    await p.evaluate(()=>{window.a=MT.app;window.D=MT.V14_DATA;a.tap=null;Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true});a.startNewRun('hero_01',true);});
    await click('#expedition-choice [data-expedition-id]');
    await p.waitForFunction(()=>a.battle&&!a.busy);
    await p.waitForSelector('#hero-sortie-veil',{state:'hidden'});
    await setup();
    await p.evaluate(()=>{
      a.run.roster.push(...['u_frz_chisel','t_frz_lord','u_poi_miasma','u_bld_healblade','u_core_executioner','c_grand_drummer','u_frz_chisel']
        .map(id=>D.makeHeroInstance(id)));
      for (const id of ['w_solar','s_resonance']) a.run.roster.push(D.makeHeroInstance(D.SHOP_HEROES.find(t=>D.unitInsUsable(t,id))));
      D.applyUnitUpgradeToHero(a.run.roster[1],'uu_atk');
      D.equipInscriptionOnHero(a.run.roster[1],D.getInscription('w_iron'));
      window.baseRoster = structuredClone(a.run.roster);
      window.restore = ()=>{a.run.roster=structuredClone(baseRoster);};
      a.renderShop();
    });
    if (!process.env.CAMP_ONLY || process.env.CAMP_ONLY==='cards') {
      // 单独渲染全卡池正面。所有队员带兵纹，压到最窄的描述区。
      const report = await p.evaluate(()=>{
        const cards = D.SHOP_HEROES.map(t=>{
          const h=D.makeHeroInstance(t);
          D.equipInscriptionOnHero(h,D.getInscription('w_iron'));
          return {tier:D.unitTierCls(h.tier),frontHtml:a._prHeroFront(h)};
        });
        for(const v of D.INSCRIPTIONS.filter(t=>!t.legacy)) cards.push({tier:v.tier,frontHtml:a._prInsFront(v)});
        for(const v of D.UNIT_UPGRADES) cards.push({tier:'A',frontHtml:a._prUpgradeFront(v)});
        a.packReveal.open({kind:'hero',cards});
        const els=[...document.querySelectorAll('#pr-root .pr-front .v14-card-perk')];
        const issues=els.filter(e=>e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1||
          e.offsetTop+e.offsetHeight>e.parentElement.clientHeight+1).map(e=>e.parentNode.innerText.slice(0,36));
        a.packReveal.close();
        return {total:cards.length,checked:els.length,issues};
      });
      assert.equal(report.checked,report.total);
      assert.deepEqual(report.issues,[]);
      log('card fronts',report.checked,'OK');
    }
    if (!process.env.CAMP_ONLY || process.env.CAMP_ONLY==='targets') {
      const cases = await p.evaluate(()=>[
        ...D.INSCRIPTIONS.map(x=>[x.id,'inscription',x.slot==='weapon'||x.slot==='soul']),
        ...D.UNIT_UPGRADES.map(x=>[x.id,'upgrade',true])
      ]);
      const target = '#pack-target-grid [data-hidx]:enabled';
      const openTarget = async (id,mode) => p.evaluate(([id,mode])=>{
        restore();
        const ins = D.getInscription(id), up = D.getUnitUpgradeById(id);
        const pack = D.PACKS.find(v=>v.id==='pack_'+mode);
        a.activePackState={type:mode,packId:pack.id,cost:pack.cost,pack,picks:[ins||up]};
        const modal=document.querySelector('#pack-ceremony-modal');
        modal.classList.remove('hidden','ceremony-shake');
        modal.querySelector('.pack-footer').classList.add('hidden');
        document.querySelector('#pack-ceremony-title').textContent=pack.name;
        for(const s of ['#pack-sealed-stage','#pack-reveal-stage'])document.querySelector(s).classList.add('hidden');
        if(mode==='upgrade')a.selectUnitUpgradeTarget(up);else a.selectInscriptionTarget(ins);
      },[id,mode]);
      for(const [id,mode,needsConfirm] of cases) {
        await openTarget(id,mode);
        await checkLayout('#pack-target-stage');
        assert.ok(await p.locator(target).count(), id);
        if (['w_hone','sc_convert','w_solar','sc_inherit','uu_atk'].includes(id)) await shot('target-'+id);
        if (id==='w_hone') await swipe('#pack-target-grid');
        if (id==='sc_convert') await click('[data-conv-th]:not(.active)');
        if (id==='w_solar'||id==='s_resonance') assert.ok(await p.locator('#pack-target-grid [data-hidx]:disabled').count());
        if (id==='sc_rubbing'||id==='sc_inherit') {
          await click(target);
          await click('#btn-pack-target-back');
          assert.match(await p.locator('#pack-target-title').innerText(), /1\/2/);
          await click(target);
          await shot('second-'+id);
        }
        if (needsConfirm) await confirmTarget(target);
        else await click(target);
        if (id==='sc_drill'||id==='sc_dismiss') {
          await click('#pack-target-grid [data-hidx="1"]');
          await click('#btn-pack-target-confirm');
        }
        assert.ok(await p.evaluate(()=>!a.activePackState),id);
        assert.ok(await p.evaluate(()=>JSON.stringify(a.run.roster)!==JSON.stringify(baseRoster)),id);
      }
      await p.evaluate(()=>a.run.hero.evoFx={slotEngrave:2});
      await openTarget('w_hone','inscription');
      await confirmTarget('#pack-target-grid [data-slotidx="2"]');
      await p.evaluate(()=>a.run.hero.evoFx={slotEngrave:2});
      await openTarget('s_tactic','inscription');
      await confirmTarget('#pack-target-grid [data-slotidx="2"]');
      assert.deepEqual(await p.evaluate(()=>a.run.slotRunes[2]),{w:'w_hone',s:'s_tactic'});
      await p.evaluate(()=>{a.run.hero.evoFx={slotEngrave:1};a.run.slotRunes[2]={s:'s_tactic'};});
      await openTarget('w_hone','inscription');
      await click('#pack-target-grid [data-slotidx="2"]');
      assert.match(await p.locator('#pack-target-preview').innerText(), /弃策印 → 磨锋纹/);
      assert.equal(await p.locator('#btn-pack-target-confirm').innerText(), '确认覆盖');
      await click('#btn-pack-target-confirm');
      assert.deepEqual(await p.evaluate(()=>a.run.slotRunes[2]),{w:'w_hone'});
      log('targets',cases.length,'+ slot engravings OK');
    }
    if (!process.env.CAMP_ONLY || process.env.CAMP_ONLY==='packs') {
      const open = async id => {
        await p.evaluate(id=>{
          restore();
          const contents = a._rollPackContents(id,1);
          if (contents.type==='inscription') contents.pickIds[0]='w_hone';
          a.shop.packOffers=[{idx:0,packId:id,sold:false,free:false,contents}];
          a.renderShop();
        },id);
        const pack = '[data-pack-idx="0"]';
        const count = await p.evaluate(()=>{const c=a.shop.packOffers[0].contents;return (c.pickIds || c.instances).length;});
        assert.equal(await p.locator('.camp-pack-count').first().innerText(),count+' 选 1');
        await click(pack);
        assert.ok((await p.locator('#shop-detail-popover').innerText()).includes(count+' 选 1'));
        if(id==='pack_upgrade')assert.doesNotMatch(await p.locator('#shop-detail-popover').innerText(), /站位/);
        await click('#sdp-btn-cancel');
        await confirm(pack);
        await ready('sealed');
        await click('.pr-pack');
        await ready('dealt');
      };
      await open('pack_hero_deluxe');
      const spent = await p.evaluate(()=>a.run.gold);
      await click('[data-act="all"]');
      await click('[data-act="abandon"]');
      assert.equal(await p.evaluate(()=>a.run.gold),spent+2);
      const packs=await p.evaluate(()=>D.PACKS.map(x=>x.id));
      for(const id of packs) {
        await open(id);
        assert(await p.isHidden('[data-act="reroll"]'));
        if(id==='pack_hero') {
          const initial=await p.evaluate(()=>a.activePackState.instances.map(h=>h.tplId));
          await click('.pr-card[data-i="0"]');
          assert(await p.isHidden('[data-act="reroll"]'));
          await click('[data-act="all"]');
          await ready('pick');
          await mockAd('[data-act="reroll"]');
          await ready('dealt');
          assert.equal(await p.evaluate(()=>a.run.adPackRerollLeft),0);
          assert.equal(await p.evaluate(()=>a.meta.data.activeRun.adPackRerollLeft),0);
          assert(await p.evaluate(ids=>a.activePackState.instances.every(h=>!ids.includes(h.tplId)), initial));
        }
        await click('.pr-card[data-i="0"]');
        await click('[data-act="all"]');
        await ready('pick');
        assert.equal(await p.locator('.pr-card:not(.revealed)').count(),0);
        if (!await p.evaluate(()=>a.run.adPackRerollLeft)) assert(await p.isHidden('[data-act="reroll"]'));
        await shot(id);
        await checkLayout('#pr-root');
        if(id==='pack_hero_deluxe'){
          await pressCard('drag',id);
          if(touch)await pressCard('cancel',id);
        }
        await pressCard('hold',id);
        await click('.pr-card[data-i="0"]');
        if (!id.startsWith('pack_hero')) {
          await p.waitForSelector('#pack-target-grid');
          await click('#btn-pack-target-back');
          await click('.pr-card[data-i="0"]');
          await confirmTarget('#pack-target-grid [data-hidx]:enabled');
        }
        await p.waitForFunction(()=>!a.activePackState);
        if (id==='pack_hero') assert(await p.isVisible('#btn-shop-ad-reroll'));
        assert.ok(await p.evaluate(()=>JSON.stringify(a.run.roster)!==JSON.stringify(baseRoster)),id);
        log(id,'OK');
      }
      assert.ok(await p.evaluate(()=>!a.packReveal._timers.size));
    }
    if (!process.env.CAMP_ONLY || process.env.CAMP_ONLY==='rack') {
      const issues = await p.evaluate(async () => {
        await document.fonts.ready;
        const {hero,heroEvolutions,contracts,relics}=a.run;
        const issues = [];
        for (const size of [5,6,7,8]) {
          a.run.hero = a.meta.getHero(size===5 ? 'hero_01' : 'hero_09');
          a.run.heroEvolutions = size>=7 ? [MT.V14_META.HERO_EVOLUTIONS.hero_09.w6[0]] : [];
          a.run.contracts = size===8 ? ['c_relic_cabinet'] : [];
          for (let i=0; i<D.RELICS.length; i+=size) {
            a.run.relics=D.RELICS.slice(i,i+size).map(t=>D.makeRelicInstance(t));
            const cup=a.run.relics.find(r=>r.id==='r_wave_scale');
            if (cup) cup.state.倍=1.2;
            a.renderShop();
            const labels = document.querySelectorAll('#top-relic-rack .camp-rslot-stat');
            if(labels.length!==a.run.relics.length) issues.push(['missing',size,i]);
            for(const e of labels) {
              if(e.scrollWidth>e.clientWidth+1 || e.scrollHeight>e.clientHeight+1 ||
                 /…|\.\.\./.test(e.textContent) || getComputedStyle(e).textOverflow==='ellipsis')
                issues.push([size,e.textContent,e.scrollWidth,e.clientWidth]);
            }
          }
        }
        Object.assign(a.run,{hero,heroEvolutions,contracts,relics});
        a.renderShop();
        return issues;
      });
      assert.deepEqual(issues,[]);
      await p.evaluate(()=>{
        a.run.relics=['r_spend_scale','r_wave_scale','r_frz_scale','r_gold_chip','r_disc_scale']
          .map(id=>D.makeRelicInstance(D.RELICS.find(t=>t.id===id)));
        a.run.relics[0].state.攻=32;
        a.run.relics[1].state.倍=.48;
        a.run.gold=18;
        a.renderShop();
      });
      await shot('rack');
      const values=()=>p.locator('#top-relic-rack .camp-rslot-stat').allTextContents();
      assert.deepEqual(await values(),['+32攻','伤害+48%','施冰+2攻','+72攻','弃牌+4攻']);
      await click('#btn-shop-reroll');
      assert.equal((await values())[3], '+'+(await p.evaluate(()=>a.run.gold))*4+'攻');
      log('shop rack labels, 5–8 slots and gold change OK');
    }
    if (!process.env.CAMP_ONLY || process.env.CAMP_ONLY==='shop') {
      await setup();
      await p.evaluate(()=>{
        restore();
        a.run.relics=D.RELICS.slice(0,5).map(r=>D.makeRelicInstance(r));
        a.shop.isBossShop=true;
        a.shop.contractOffer={tpl:D.CONTRACTS.find(v=>v.id==='c_extra_shelf'),sold:false};
        a.shop.goodsOffers=[{kind:'relic',tpl:D.RELICS[8],sold:false},...D.SLOT_UPGRADES.slice(0,2).map(u=>({kind:'slot',slotId:u.id,modId:D.rollSlotMod(u.id).id,tpl:u,sold:false}))];
        a.renderShop();
      });
      await shot('shop');
      await click('#camp-hero-chip');
      await shot('hero');
      await checkLayout('#camp-hero-popover');
      await click('#camp-hero-chip');
      await click('#boss-bounty-panel .camp-boss-name');
      await shot('boss');
      await checkLayout('#shop-detail-popover');
      await click('#camp-boss-hitbox');
      await click('#camp-boss-hitbox');
      await click('#camp-boss-hitbox');
      assert.ok(await p.locator('#shop-detail-popover').isHidden());
      await click('.camp-hit:not(.back)');
      assert.ok(await p.locator('.camp-hit.show').count());
      await click('#squad-ledger-strip');
      assert.equal(await p.locator('.v16-codex-card').count(),17);
      assert.ok(await p.locator('.camp-unit-mods').count());
      await shot('roster');
      await checkLayout('#rm-body');
      await swipe('#rm-body');
      await click('#rm-close-btn');
      await click('#btn-hands-open');
      await click('#rm-tab-roster');
      assert.equal(await p.locator('#rm-body').evaluate(el=>el.scrollTop),0);
      await click('#rm-close-btn');
      await click('#btn-mute');
      await click('#btn-mute');
      log('hero boss roster OK');
      await click('[data-buyg="0"]');
      await shot('full-rack');
      assert.equal(await p.locator('#sdp-btn-confirm').getAttribute('aria-disabled'),'true');
      await click('#sdp-btn-cancel');
      const relic = await p.evaluate(()=>a.run.relics[2].uid);
      await click('[data-ridx="2"]');
      await shot('owned-relic');
      await click('#btn-r-left');
      assert.equal(await p.evaluate(()=>a.run.relics[1].uid),relic);
      await click('#btn-r-right');
      assert.equal(await p.evaluate(()=>a.run.relics[2].uid),relic);
      await click('#btn-r-sell');
      assert.equal(await p.evaluate(()=>a.run.relics.length),4);
      await confirm('[data-buyg="0"]',true);
      assert.equal(await p.evaluate(()=>a.run.relics.length),5);
      await confirm('[data-buyg="1"]',true);
      assert.equal(await p.evaluate(()=>a.run.slotLevels.slot1),2);
      await confirm('#btn-shop-contract',true);
      assert.ok(await p.evaluate(()=>a.run.contracts.includes('c_extra_shelf')));
      await click('#btn-shop-reroll');
      assert.equal(await p.locator('[data-buyg]').count(),4);
      await shot('extra-shelf');
      const goldBeforeAd = await p.evaluate(()=>a.run.gold);
      await mockAd('#btn-shop-ad-reroll');
      assert.equal(await p.evaluate(()=>a.run.gold),goldBeforeAd);
      assert.equal(await p.evaluate(()=>a.run.adShopRerollLeft),0);
      assert.equal(await p.evaluate(()=>a.meta.data.activeRun.adShopRerollLeft),0);
      assert.equal(await p.evaluate(()=>a.run.adPackRerollLeft),1);
      assert.ok(await p.locator('#btn-shop-ad-reroll').isHidden());
      assert.ok(await p.locator('#btn-boss-reroll').isHidden());
      await p.evaluate(()=>{a.run.gold=0;a.renderShop();});
      await click('[data-buyg="0"]');
      await shot('poor');
      assert.equal(await p.locator('#sdp-btn-confirm').getAttribute('aria-disabled'),'true');
      await click('#sdp-btn-cancel');
      await p.evaluate(()=>{a.run.gold=99; a.shop.goodsOffers=D.SLOT_UPGRADES.map(u=>({kind:'slot',slotId:u.id,modId:D.rollSlotMod(u.id).id,tpl:u,sold:false}));a.renderShop();});
      await shot('slots');
      for(let i=0;i<4;i++) await confirm('[data-buyg="'+i+'"]',true);
      log('relic slot contract ads OK');
      // 以下跳过前哨与刷新券只在旧版存档里存在。
      await p.evaluate(()=>{delete a.run.journey; delete a.run.encounterSeq.expedition;});
      await setup('outpost');
      await p.evaluate(()=>{a.run.nextSkipTagId='tag_cash';a.renderShop();});
      await shot('cash');
      await click('#btn-shop-skip');
      assert.equal(await p.evaluate(()=>a.run.gold),107);
      await click('#btn-shop-next');
      await p.waitForFunction(()=>a.run.phase==='battle'&&!a.busy);
      for(const tag of ['tag_big_pack','tag_half_relic','tag_reroll']) {
        await setup('outpost');
        await p.evaluate(tag=>{a.run.nextSkipTagId=tag;a.renderShop();},tag);
        await click('#btn-shop-skip');
        await p.waitForFunction(()=>a.run.phase==='battle'&&!a.busy);
        assert.ok(await p.evaluate(tag=>a.run.pendingSkipTags.includes(tag),tag));
        await p.evaluate(()=>{a.run.savedShop=null;a.openShop();});
        assert.ok(await p.evaluate(tag=>tag==='tag_big_pack'?a.shop.packOffers.some(x=>x.free):tag==='tag_half_relic'?a.shop.goodsOffers.some(x=>x.halfPrice):a.shop.freeRerollLeft>=2,tag));
      }
      log('skip 4 tags + start battle OK');
    }
    if (!process.env.CAMP_ONLY || process.env.CAMP_ONLY==='skip' || process.env.CAMP_ONLY==='shop') {
      await p.evaluate(()=>{delete a.run.journey; delete a.run.encounterSeq.expedition;});
      // 末章跳过前哨：新店和预抽了旧券的续局都应当场领钱，继续逛同一间店。
      for (const oldTag of [null,'tag_big_pack','tag_half_relic','tag_reroll']) {
        await p.evaluate(()=>{
          const last = a.run.maxWaves;
          Object.assign(a.run,{wave:last,chapter:last,stage:'outpost',gold:9,savedShop:null,savedPack:null,
            nextSkipTagId:null,pendingSkipTags:[]});
          a.openShop();
        });
        assert.equal(await p.evaluate(()=>a.run.nextSkipTagId),'tag_cash');
        if (oldTag) {
          await p.evaluate(tag=>{a.run.nextSkipTagId=tag;a._saveShopState();},oldTag);
          await click('#btn-tavern-home');
          await click('#btn-title-resume');
        }
        const skip = p.locator('#btn-shop-skip');
        await skip.waitFor({state:'visible'});
        assert.match(await skip.innerText(),/\+8G/);
        const shelf = () => p.evaluate(()=>a.shop.goodsOffers.map(o=>o.tpl.id));
        const before = await shelf();
        await click('#btn-shop-skip');
        assert.deepEqual(await p.evaluate(()=>[a.run.phase,a.run.stage,a.run.gold,a.run.pendingSkipTags]),
          ['shop','boss',17,[]]);
        assert.deepEqual(await shelf(),before);
        assert.ok(await skip.isHidden());
      }
      log('last outpost cash, including all 3 legacy voucher saves OK');
    }
    if (!process.env.CAMP_ONLY || process.env.CAMP_ONLY==='home') {
      await setup();
      const snapshot = ()=> p.evaluate(()=>({
        gold:a.run.gold,
        wave:a.run.wave,
        phase:a.run.phase,
        roster:a.run.roster.map(h=>h.uid),
        goods:a.shop.goodsOffers.map(v=>[v.tpl.id, v.sold,v.modId||null]),
        packs:a.shop.packOffers.map(v=>[v.packId,v.sold]),
      }));
      assert.equal(await p.locator('#btn-shop-preview').count(),0);
      if (await p.evaluate(()=>!!MT.PreviewStudio)) {
        await p.evaluate(()=>a.previewStudio.open('skill'));
        await click('#ps-close-btn');
      }
      await click('#btn-shop-reroll');
      const expected = await snapshot();
      await click('#btn-tavern-home');
      await click('#btn-title-resume');
      await p.waitForSelector('#btn-shop-next');
      assert.deepEqual(await snapshot(), expected);
      await click('#btn-restart');
      await click('#btn-prep-start');
      await shot('replace-prompt');
      await click('#player-confirm-cancel');
      await click('#v17-corner-back');
      await click('#btn-title-resume');
      await p.waitForSelector('#btn-shop-next');
      assert.deepEqual(await snapshot(), expected);
      await click('#btn-restart');
      await click('#btn-prep-start');
      await click('#player-confirm-ok');
      await p.waitForFunction(()=>a.run.phase==='battle' && a.run.wave===1);
      log('home, resume shop, restart cancel, restart confirm OK');
    }
    if (!process.env.CAMP_ONLY || process.env.CAMP_ONLY==='contracts') {
      await setup();
      const ids=await p.evaluate(()=>D.CONTRACTS.map(c=>c.id));
      for(const id of ids) {
        const before = await p.evaluate(id=>{
          a.shop.isBossShop=true;
          a.shop.contractOffer={tpl:D.CONTRACTS.find(c=>c.id===id),sold:false};
          a.renderShop();
          return {reroll:a.shop.rerollCost, slots:a.run.maxRelicSlots,
            packs:a.shop.packOffers.map(o=>(o.contents.instances || o.contents.pickIds).length)};
        },id);
        await confirm('#btn-shop-contract',true);
        assert.ok(await p.evaluate(id=>a.run.contracts.includes(id),id));
        assert.ok(await p.locator('#btn-shop-contract').isDisabled());
        if(id==='c_extra_shelf')assert.equal(await p.locator('[data-buyg]').count(),4);
        if(id==='c_regular_discount')assert.equal(await p.evaluate(()=>a.shop.rerollCost),Math.max(before.reroll-1,1));
        if(id==='c_relic_cabinet')assert.equal(await p.locator('.camp-rslot').count(),before.slots+1);
        if(id==='c_thick_pack'){
          const counts=await p.locator('.camp-pack-count').allInnerTexts();
          assert.deepEqual(counts,before.packs.map(n=>(n+1)+' 选 1'));
        }
      }
      await p.evaluate(()=>{a.shop.contractOffer=null;a.run.relics=D.RELICS.slice(0,6).map(r=>D.makeRelicInstance(r));a.renderShop();});
      await shot('all-contracts');
      await checkLayout('.camp-contract-locked');
      await click('[data-ridx="5"]');
      await click('#btn-r-sell');
      assert.equal(await p.evaluate(()=>a.run.relics.length),5);
      log('contracts',ids.length,'and sixth relic OK');
    }
    if (!process.env.CAMP_ONLY || process.env.CAMP_ONLY==='reload') {
      await setup();
      await p.evaluate(()=>{
        const pickIds=['w_hone','s_tactic','s_double'];
        a.shop.packOffers[0]={idx:0,packId:'pack_inscription',sold:false,free:false,contents:{type:'inscription',pickIds}};
        a.renderShop();
      });
      await confirm('[data-pack-idx="0"]');
      await click('.pr-pack');
      await ready('dealt');
      await click('[data-act="all"]');
      await ready('pick');
      await click('.pr-card[data-i="0"]');
      await p.waitForSelector('#pack-target-grid');
      const gold=await p.evaluate(()=>a.run.gold);
      await p.reload();
      await p.waitForFunction(()=>window.MT?.app);
      await p.evaluate(()=>{window.a=MT.app;window.D=MT.V14_DATA;});
      await click('#btn-title-resume');
      await p.waitForSelector('#pack-target-grid');
      assert.equal(await p.evaluate(()=>a.run.gold),gold);
      await confirmTarget('#pack-target-grid [data-hidx="0"]');
      assert.ok(await p.evaluate(()=>a.run.roster[0].weaponRune==='w_hone'&&!a.run.savedPack&&a.shop.packOffers[0].sold));
      log('page reload, unfinished engraving, no second charge OK');
    }
    if (!process.env.CAMP_ONLY || process.env.CAMP_ONLY==='pact') {
      const before = await p.evaluate(()=>{
        const M=MT.V14_META;
        const old=M.pickHeroEvolutionOptions('hero_10',2,[],{activeThemes:a.run.activeThemes,relics:[]}).options[0];
        const atone=M.pickHeroEvolutionOptions('hero_10',3,[],{}).options.find(o=>o.fx.atonement);
        Object.assign(a.run,{hero:a.meta.getHero('hero_10'),chaptersCleared:6,heroEvolutions:[old,atone],
          relics:D.RELICS.slice(0,6).map(t=>D.makeRelicInstance(t)),pendingHeroEvoPack:null});
        a.openHeroEvolutionModal(2,()=>{window.pactDone=true;});
        const {relic,gold}=M.contractSale(a.run);
        return {uid:relic.uid,name:relic.shortName||relic.name,gold:a.run.gold,refund:gold,
          newId:a.run.pendingHeroEvoPack.options[0].fx.grantRelicId};
      });
      const sign='[data-evo-idx="0"]';
      assert.match(await p.innerText('#v20-evo-current-traits'),/已赎罪/);
      await click(sign);
      const message=await p.innerText('#player-confirm-desc');
      assert(message.includes(before.name)&&message.includes(before.refund+'G'));
      await shot('contract-sale');
      await click('#player-confirm-cancel');
      assert(await p.evaluate(x=>a.run.gold===x.gold && a.run.relics.some(r=>r.uid===x.uid),before));
      await click(sign);
      await click('#player-confirm-ok');
      await p.waitForFunction(()=>window.pactDone);
      assert(await p.evaluate(x=>a.run.gold===x.gold+x.refund && a.run.relics.length===6 &&
        !a.run.relics.some(r=>r.uid===x.uid) && a.run.relics.some(r=>r.id===x.newId),before));
      log('contract cancel and sell OK');
    }
    assert.deepEqual(errors, []);
  } catch(e) {
    await shot('failure');
    throw e;
  } finally {
    await context.close();
  }
}

(async()=>{
  const browser=await chromium.launch({headless:true,channel:'chrome'});
  try {
    for (const touch of [false,true]) await check(browser,touch);
  } finally {
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
