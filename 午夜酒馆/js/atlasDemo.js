// 除极寒原有示例外的图鉴演武。这里只编排起手，数值由实战引擎结算。
(function (MT) {
  'use strict';
  const D = MT.V14_DATA, E = MT.V14_ENGINE;
  const cards = new Map([...D.SHOP_HEROES, ...D.RELICS].map(h => [h.id, h]));
  const twin = 'u_core_twinblade', recruit = 'u_core_recruit', fin = 'u_core_tactician';
  const marker = 'u_core_marker', echo = 'u_core_echo', execution = 'u_core_executioner';
  const knife = 't_disc_knife', juggler = 'u_disc_juggler', boar = 'u_disc_herald';
  const fang = 't_poi_fang', dart = 'u_poi_dart', poison = 'u_poi_toxblade';
  const ash = 'u_sac_ashes', eat = 't_sac_devour', legacy = 't_sac_legacy', imp = 'u_sac_imp';
  const slash = 't_bld_slash', heal = 't_bld_leech', low = 'u_bld_cutthroat';
  const coin = 't_dic_coin', dice = 't_dic_dice', gamble = 'u_dic_cardsharp';
  const base = [twin, recruit, fin];
  const setups = new Map();
  function add(keys, ids, note, opts = {}) {
    for (const id of keys.split(' ')) {
      const sub = k => k === '*' ? id : k;
      setups.set(id, { ...opts, ids: ids.map(sub), note, held: (opts.held || []).map(sub), out: (opts.out || []).map(sub) });
    }
  }
  // 星号代表正在鉴赏的队员。数组顺序就是出手顺序。
  add('c_shadow_follow', [twin, '*', fin], '让巨岩卫先连击，舞刃可多次补砍。');
  add('c_lone_wolf', ['*', null, null], '只上重甲一人，把两个空位留给增伤。');
  add('c_veteran', base, '雄狮留在手中，队友每次命中都能让它成长。', { held:['*'] });
  add('c_amp_mage', ['*', twin, fin], '白袍巫放在巨岩卫右边，放大两次出手。');
  add('c_gold_broker', ['*', recruit, fin], '模拟先在酒馆花费 10G，再查看岚剑攻击。');
  add('c_grand_drummer', [twin, '*', recruit], '炎剑将站中间，左右队友各再打一击。');
  add('u_core_archer', [twin, '*', fin], '铁哨兽借用右侧队友的一半攻击。');
  add('u_core_squire', [twin, '*', fin], '药巫站在巨岩卫左边，给两次出手加成。');
  add('u_core_peddler', [twin, '*', fin], '火枪手的收益在胜利时结算，演武后试算奖励。');
  add('u_core_recruit', [echo, '*', fin], '歌姬让梦灵多打一次，观察永久成长。');
  add('u_core_vanguard', ['*', twin, fin], '骑将守住 1 号位，另外两名队员都能加攻。');
  add('u_core_twinblade u_core_tactician', base, '巨岩卫先行动两次，把白衣焰弓手留到最后。');
  add('u_core_conductor', ['*', twin, fin], '巨岩卫再动后，白衣焰弓手可同时吃到两种增伤。');
  add('u_core_echo', ['*', recruit, fin], '歌姬先让左侧梦灵额外出手一次。');
  add('u_core_heart', [twin, '*', fin], '银卫骑站在中间，左右各有一名队友。');
  add('u_core_marker u_core_executioner', [marker, twin, execution], '冰弓手先打易伤，赤巾客在 3 号位再动。');
  add('t_disc_knife t_disc_sharp t_disc_scav u_disc_gambit u_disc_shieldtoss', [marker, recruit, fin],
    '先换掉本卡，观察换牌收益如何影响出击。', { out:['*'], held:[twin] });
  add('t_disc_reaper u_disc_maelstrom', [juggler, recruit, '*'], '先弃战猪和红卫，本次换牌已触发洗牌。', { out:[boar,'u_disc_shieldtoss'], shuffled:true });
  add('u_disc_herald', ['*', twin, fin], '战猪先出手，为后续队友加攻。');
  add('u_disc_juggler u_disc_bladestorm', [juggler, 'u_disc_bladestorm', fin], '先弃绯披风蓄刀，再让刺客追加飞刀。', {out:[knife]});
  add('u_disc_recycler', ['*', recruit, fin], '弃掉战猪和绯披风，幽灵灯会找回高攻者。', {out:[boar,knife]});
  add('u_disc_mirror', ['*', recruit, fin], '手中留巨岩卫，开打时复制它的影子。', {held:[twin]});
  add('t_poi_fang u_poi_dart u_poi_toxblade', [fang,dart,poison], '从 3 层毒开始，先挂毒再让石魔出手。', {toxin:3});
  add('t_poi_brew', ['*',dart,poison], '开打前已有 12 层毒，先让暴龙提高毒层。', {toxin:12});
  add('t_poi_blood', [fang,'*',poison], '沼兽挂毒，剑龙吞毒换全队加攻。', {toxin:5});
  add('t_poi_lord u_poi_miasma u_poi_corroder u_poi_burst', [fang, dart, '*'], '前两位先叠毒，再观察 3 号位触发的效果。', {toxin:3});
  add('u_poi_plaguerat u_poi_apothecary', [fang,'*',poison], '先让沼兽铺毒，比较命中后与回合末的毒层。');
  add('u_poi_venomlord', [fang, dart, '*'], '裂爪龙提高毒伤，回合末毒层也会保留。');
  add('t_hnd_steel t_hnd_bridge u_hnd_reserve u_hnd_purse u_hnd_mentor u_hnd_ambusher', base,
    '本卡留在手中，巨岩卫先打两次。', {held:['*',marker]});
  add('u_hnd_bard', [twin, null, fin], '方尖碑留在手中，空出一个战位。', {held:['*']});
  add('t_hnd_lord u_hnd_borrow', [twin,recruit,'*'], '另有两张手牌已留过一回合，观察最后一击。', {held:[marker,legacy], keep:1});
  add('u_hnd_hiddenking', ['*',twin,fin], '金轮机偶留手，观察两次永久成长。', {held:['u_hnd_reserve']});
  add('u_hnd_conductor',base,'蓝角巫和白霜晶豹一起留在手中。',{held:['*','t_hnd_steel']});
  add('u_hnd_hoard',[twin,recruit,'*'],'长枪骑此前已留手两回合，现在出手。',{hoard:2});
  add('t_sac_legacy u_sac_fodder u_sac_ashes', ['*',eat,fin], '本卡被左侧影巫吞噬，观察退场收益。');
  add('t_sac_devour u_sac_glutton', [ash,'*',fin], '先吞噬右边的红镰女，继承攻击并触发退场效果。');
  add('t_sac_bridge t_sac_lord u_sac_acolyte u_sac_necro u_sac_lich', [legacy,eat,'*'], '影巫吞噬骨剑骑，留下空位并触发退场。');
  add('u_sac_imp', ['*',recruit,fin], '手中留红镰女作为祭品，牌堆还有可用队员。',{held:[ash]});
  add('u_sac_bomber', ['*', recruit,fin], '采用默认选择，增伤后本轮退场。');
  add('u_sac_lantern', ['*',imp,fin], '苦行僧先生成残魂，大刀鬼再献祭它。');
  add('t_bld_slash t_bld_leech u_bld_painbound', [slash, 'u_bld_painbound', heal], '从 65 血开始，先扣血再让裂爪紫魔回血。');
  add('t_bld_bridge u_bld_berserker u_bld_medic u_bld_count u_bld_martyr u_bld_healblade', [slash,'*',heal], '先让噬蟹扣血，最后由裂爪紫魔回复。');
  add('t_bld_lord u_bld_cutthroat', ['t_bld_lord',low,heal], '先把小队血量压到 30，再让机甲兵出击。');
  add('u_bld_pact', ['*',twin,heal], '黑影犬站巨岩卫右边，扣血换两次翻倍。');
  add('t_dic_coin t_dic_dice t_dic_lord', [coin,dice,'t_dic_lord'], '固定判定示例，先抛币再掷骰，星冠巫收尾。');
  add('t_dic_bridge', [coin,'*',fin], '带 10G 开局，绯武士花 2G 让石碑再动。');
  add('u_dic_cardsharp u_dic_highroller u_dic_oracle u_dic_jester u_dic_chaser', ['*',coin,dice], '采用固定判定顺序，换位可改变判定归属。');
  add('u_dic_wheel u_dic_rebound u_dic_bitter', [coin, '*', gamble], '石碑先掷出反面，观察厄运和下一次判定。',{loss:true});
  add('u_dic_luckycat',base,'机甲卫留在手中，手末抛币决定收益。',{held:['*']});
  add('u_dic_roulette u_dic_astro u_dic_stargazer', ['*',twin,fin], '本卡此前已掷出 5 点运势，再上阵出手。');

  add('r_spend_scale', base, '模拟先在酒馆花费 10G，带着加成出击。');
  add('r_retrig_scale r_first_encore r_loop_ring r_combo_mult r_finisher_mask r_l2_chain', [echo,twin,fin], '歌姬与巨岩卫打出多段，白衣焰弓手收尾。');
  add('r_wave_scale',base,'已持有圣杯击败过一名首领。');
  add('r_copy_right',base,'蓝图右边是酒馆金筹，当前持有 10G。',{second:'r_gold_chip'});
  add('r_gold_chip r_core_crown',base,'持有 10G，观察三名队员的出手伤害。');
  add('r_vuln_mult',[marker,twin,execution],'冰弓手先打易伤，再由队友接力。');
  add('r_ghost_invite r_disc_extra r_disc_scale r_disc_vuln r_disc_double r_disc_mult r_duo_venomknife',base,
    '出击前先换掉战猪和绯披风。',{out:[boar,knife]});
  add('r_poi_furnace r_poi_keep r_poi_scale r_poi_spread r_poi_mult r_l2_night',[fang,dart,poison],'从 3 层毒开始，结算到回合末。',{toxin:3});
  add('r_poi_fuse',[fang,dart,'t_poi_lord'],'先挂毒，再由戟酋引爆。');
  add('r_hnd_scale r_hnd_bridge r_hnd_grow',base,'手里留下三个队员，其中骨剑骑攻击最高。',{held:[legacy,marker,boar]});
  add('r_hnd_steel r_hnd_mult',[twin,null,fin],'空出一个出战位，再比较有无秘宝的伤害。');
  add('r_hnd_horn',base,'黄金法老卫留在手中，1 号位行动后追击。',{held:['u_hnd_ambusher']});
  add('r_sac_scale r_sac_gold r_sac_mult r_sac_encore r_sac_stomach r_l2_requiem',[legacy,eat,fin],'影巫吞噬右侧的骨剑骑，触发退场。');
  add('r_sac_bridge',base,'抽牌堆留两人，回合开始先献祭红镰女。',{draw:[ash,legacy]});
  add('r_bld_scale r_bld_heal r_bld_bridge r_bld_mult r_bld_beat r_l2_bloodoath',[slash,'t_bld_bridge',heal],'小队从 65 血开始，先扣血再回复。');
  add('r_bld_immortal',[slash,low,heal],'先承受一次致命重击，再查看锁血和反打。');
  add('r_bld_pact',[heal,'u_bld_medic',fin],'先让两名队友累计回复超过 20 血。');
  add('r_dic_scale r_dic_mult r_dic_jackpot r_l2_destiny',[coin,dice,gamble],'固定抛币、掷骰顺序，比较秘宝带来的变化。');
  add('r_dic_lucky',[gamble,coin,fin],'开局先抛出反面，观察厄运是否达到必中。',{loss:true});
  add('r_dic_bridge',[coin,dice,gamble],'手中只留梦灵，正面判定让它成长。',{held:[recruit]});
  add('r_dic_astrolabe r_duo_starstay', ['u_dic_roulette',twin,fin], '青火武道家此前运势为 2，本轮先结算运势。');
  add('r_duo_soulpact',base,'换掉骨剑骑，使它改为退场。',{out:[legacy]});
  add('r_duo_ambushsoul',[legacy,eat,fin],'影巫吞噬骨剑骑，手中留梦灵追击。',{held:[recruit]});
  add('r_duo_oldnew',base,'换掉一张此前留过一回合的战猪。',{out:[boar],keep:1});
  add('r_duo_gamblershield',[coin,dice,gamble],'石碑抛出反面，观察护盾。',{loss:true});
  add('r_duo_echodice',[echo,coin,fin],'歌姬让石碑再动，提升该次抛币的正面率。',{echo:true});
  add('r_l2_chime',['t_poi_brew',dart,poison],'起手有 12 层毒，暴龙在开打时提升两次毒层。',{toxin:12});
  add('r_l2_deepchill',[marker,dart,'t_frz_shard'],'先施加易伤，再挂毒、叠冰。');
  add('r_l2_bulwark',['u_core_vanguard',twin,fin],'骑将出手加盾，留意守值与额外护盾的区别。');
  add('r_l2_engrave',[twin,recruit,fin],'巨岩卫带铁壁纹，观察两次出手的额外护盾。');

  function example(id) {
    const spec = setups.get(id);
    if (!spec) return null;
    return { ids: spec.ids.slice(), note: spec.note };
  }
  function simulate(id, ids, equipped) {
    const spec = setups.get(id), card = cards.get(id);
    let seq = 0, coinIdx = 0, dieIdx = 0;
    // 同一演示反复换位时复用固定判定序列，不读取或推进对局的随机源。
    const rolls = spec.echo ? [.65,.16] : spec.loss ? [.94,.72,.65] : [.16,.72,.24];
    const demoRng = {
      chance: rate => rolls[coinIdx++ % rolls.length] < rate,
      pickOne: list => list[0],
      rollInt(lo,hi,opts) {
        const draw = () => Math.min(hi,Math.max(lo,[5,4,6][dieIdx++ % 3]));
        return opts?.advantage ? Math.max(draw(), draw()) : draw();
      }
    };
    function demoUnit(key, options = {}) {
      if (!key) return null;
      const h = D.ALL_HERO_MAP[key];
      return { ...h, ...options, tplId:key, uid:'atlas_' + seq++, fx:{}, baseAtk:h.atk,
        heldRounds:spec.keep || (key === 'u_hnd_hoard' ? spec.hoard : 0), fortune:['u_dic_roulette','u_dic_astro','u_dic_stargazer'].includes(key) ? 5 : 0 };
    }
    const slots = ids.map(k=>demoUnit(k)), hand = spec.held.map(k=>demoUnit(k)), out = spec.out.map(k=>demoUnit(k));
    const drawPile = (spec.draw || [marker, twin]).map(k=>demoUnit(k));
    const roster = [...slots,...hand,...out,...drawPile].filter(Boolean);
    const relics = [!card.unitId && equipped && id, spec.second].filter(Boolean).map(key=>{
      const r = cards.get(key);
      return {...r, uid:'atlas_'+key, state:r.initState ? r.initState() : {}};
    });
    const focus = roster.find(h=>h.tplId===id);
    const b = {
      _bUid:'atlas', wave:1, round:1, heroPassive:null, bossCfg:{traits:[]},
      bossHp:1000,bossMaxHp:1000,bossShield:0,bossPoison:spec.toxin || 0,bossFrost:0,bossFrozen:false,
      intent:{kind:'prep',cat:'prep',dmg:0}, squadHp:65,squadMaxHp:100,squadShield:0,
      hand,slots,relics,drawPile,discardPile:[],exhaustPile:[],gold:10,
      discardsLeft:3 + E.relicMod(relics,'换牌次数'),waveBadLuck:E.relicMod(relics,'开局厄运'),demoRng,demoUnit
    };
    if (id==='r_l2_engrave') roster.find(h=>h.tplId===twin).weaponRune='w_iron';
    if (id==='r_spend_scale'||id==='c_gold_broker') E.onShopSpend(relics,roster,10);
    if (id==='r_wave_scale') E.onWaveClear(relics,b,roster);
    if (id==='r_sac_bridge') E.onRoundStart(b,roster);
    const fortune = slots.find(h=>h?.fortune);
    if (id==='r_dic_astrolabe'||id==='r_duo_starstay') {
      fortune.fortune=2;
      b.hand=[fortune]; b.slots=[null,null,null];
      E.onRoundStart(b, roster);
      b.hand=hand; b.slots=slots;
    }
    if (id==='r_bld_immortal') E.onBossActAndRoundEnd(b,slots,hand,{kind:'heavy',cat:'hit',dmg:100},roster);
    if (out.length) {
      b.discardsLeft--;
      const result = E.onDiscard(b,out,hand,roster);
      E.placeDiscards(b,out,result);
      if (spec.shuffled) b.roundClimax=1;
    }
    const family = card.theme.split('+')[0];
    function stats() {
      if (fortune) return ['运势 '+fortune.fortune];
      if (family==='dice'||id==='t_dic_bridge'||id==='r_l2_destiny'||id==='r_duo_gamblershield')
        return ['正'+(b.waveGambleWins||0)+' 反'+(b.waveGambleLosses||0),'厄运 '+(b.waveBadLuck||0)];
      if (family==='poison'||b.bossPoison||id==='r_l2_deepchill') return ['剧毒 '+b.bossPoison, b.bossFrost?'冰霜 '+b.bossFrost:''];
      if (family==='summon'||b.waveExhaustCount) return ['退场 '+(b.waveExhaustCount||0),'换牌 '+b.discardsLeft];
      if (family==='blood'||b.squadHp!==65) return ['小队 '+b.squadHp+'/100'];
      if (family==='discard') return ['已弃 '+(b.waveDiscardsCount||0),'换牌 '+b.discardsLeft];
      if (family==='hand') return ['留手 '+hand.length,'金币 '+b.gold];
      return [b.bossVuln?'已易伤':'金币 '+b.gold,focus?'本卡攻 '+focus.atk:''];
    }
    const snapshot = () => ({hp:b.bossHp,shield:b.squadShield,stats:stats().filter(Boolean)});
    const initial = snapshot(), swapShield=initial.shield, steps = [];
    let prevHp = initial.hp;
    function record(i, skipped=false) {
      const damage = prevHp - b.bossHp;
      steps.push({...snapshot(), id:ids[i], skipped, damage});
      prevHp=b.bossHp;
    }
    let hits=[];
    const ends=[0];
    if (b.squadHp > 0) {
      const strike = E.executeStrike(b,slots,hand,roster,(i,count)=>{
        while (steps.length<i) {record(steps.length,true); ends.push(ends.at(-1));}
        record(i); ends.push(count);
      });
      initial.shield += strike.defTotal;
      hits = strike.events.filter(e=>e.type==='strike');
      steps.forEach((step,i)=>{
        if(step.skipped) return;
        const own=strike.events.slice(ends[i],ends[i+1]).filter(e=>e.type==='strike');
        const title=cards.get(step.id).shortName;
        if(own.length>1) step.text=title+'及连击　'+own.length+' 段共 '+step.damage+' 伤害';
        else if(!step.damage) step.text=title+'　辅助队友，本位不造成伤害';
      });
    }
    while (steps.length<3) record(steps.length,true);
    const last = [...steps].reverse().find(s=>!s.skipped);
    const poisonBefore = b.bossPoison;
    if (b.squadHp>0 && b.bossHp>0 && poisonBefore) E.onBossActAndRoundEnd(b,slots,hand,b.intent,roster);
    const extra = prevHp-b.bossHp;
    if (last) {
      last.damage+=extra;
      if (extra) last.text='本位及回合末 '+last.damage+' 伤害，含收尾 '+extra;
      for (let i=steps.indexOf(last);i<3;i++) Object.assign(steps[i],snapshot());
    }
    const gain = h=>h.atk-h.baseAtk;
    const ownHits=hits.filter(e=>e.templateId===id).length;
    const knives=hits.filter(e=>e.isKnife).length;
    const handGain=hand.reduce((n,h)=>n+gain(h),0);
    return {initial,steps,damage:1000-b.bossHp,extra,poisonBefore,focusGain:focus?gain(focus):0,
      swapShield,ownHits,knives,bonusAtk:b.fightTeamAtkBonus||0,exits:b.waveExhaustCount||0,
      handGain, stats:relics[0]?.state, gold:b.gold,
      growth:roster.reduce((n,h)=>n+gain(h),0), bonus:id==='u_core_peddler'?E.onWaveClear(relics,b,roster):0,
      left:b.discardsLeft, hp:b.squadHp, shield:b.squadShield,poison:b.bossPoison,fortune:fortune?.fortune,
      wins:b.waveGambleWins||0,losses:b.waveGambleLosses||0, hand:hand.length};
  }

  function describe(id,r,baseRun) {
    if (id==='c_lone_wolf') return '只上阵一人，空出两个战位。';
    if (id==='u_core_peddler') return '若本场获胜，额外获得 '+r.bonus+'G。';
    if (id==='u_disc_mirror') return '复制后手中共 '+r.hand+' 张。';
    if (id==='u_disc_recycler') return '回收 '+r.hand+' 张，绯披风回手。';
    if (id==='u_sac_lantern') return r.exits?'残魂被献祭，全队获得增伤。':'残魂留在手中，试换位。';
    if (id==='u_hnd_hiddenking'||id==='u_hnd_mentor'||id==='u_disc_gambit'||id==='r_dic_bridge'||id==='r_hnd_grow') return '手牌合计成长 +'+r.handGain+' 攻。';
    if (id==='u_hnd_purse'||id==='u_dic_luckycat'||id==='t_dic_bridge'||id==='u_dic_highroller') return '金币 10 → '+r.gold+'G。';
    if (id==='r_bld_immortal') return '致命后锁血，演武结束剩余 '+r.hp+' 血。';
    if (id==='r_bld_heal') return '装备前后血量 '+baseRun.hp+' → '+r.hp+'。';
    if (id==='r_disc_extra') return '剩余换牌 '+baseRun.left+' → '+r.left+' 次。';
    if (id==='r_hnd_scale') return '留手三张，累计加攻 '+(r.stats['攻']||0)+'。';
    if (id==='r_poi_furnace') return '回合末毒伤 '+r.extra+'，下次加攻 '+r.bonusAtk+'。';
    if (id==='r_poi_keep'||id==='u_poi_venomlord') return '结算前后毒层 '+r.poisonBefore+' → '+r.poison+'。';
    if (id==='r_dic_astrolabe'||id==='r_duo_starstay') return '回合开始运势 2 → '+r.fortune+'。';
    if (baseRun) {
      if (r.shield>baseRun.shield) return '装备前后护盾 '+baseRun.shield+' → '+r.shield+'。';
      if (r.damage!==baseRun.damage) return '装备前后伤害 '+baseRun.damage+' → '+r.damage+'。';
      if (r.growth!==baseRun.growth) return '装备后队员多成长 '+(r.growth-baseRun.growth)+' 攻。';
    }
    if (id==='u_disc_shieldtoss') return '含弃牌护盾 '+r.swapShield+'。';
    if (id==='u_sac_fodder') return '起始 3 次换牌，现有 '+r.left+' 次。';
    if (id==='t_disc_knife'||id==='u_disc_bladestorm'||id==='u_disc_juggler') return '飞刀命中 '+r.knives+' 次。';
    if (r.focusGain>0) return '本卡永久 +'+r.focusGain+' 攻。';
    if (r.extra) return '含回合末 '+r.extra+' 伤害。';
    if (r.wins+r.losses) return '共判定 '+(r.wins+r.losses)+' 次。';
    if (r.exits) return '共有 '+r.exits+' 名队员退场。';
    if (r.ownHits>1) return '本卡共出手 '+r.ownHits+' 次。';
    if (id==='u_hnd_ambusher'||id==='t_hnd_bridge') return '从手牌追击 '+r.ownHits+' 次。';
    if (r.hp!==65) return '小队血量 65 → '+r.hp+'。';
    return '试试交换队友的位置。';
  }
  function run(id,ids) {
    const result=simulate(id,ids,true);
    const other=cards.get(id).unitId?null:simulate(id,ids,false);
    const verdict='合计 '+result.damage+' 伤害　'+describe(id,result,other);
    return {initial:result.initial,steps:result.steps,damage:result.damage,verdict};
  }
  MT.AtlasDemo={example,run};
})(window.MT);
