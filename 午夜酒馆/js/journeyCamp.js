// 探索远征 v4。存档只标记单卡是否受训，技能由原模板派生，图鉴和同名队友仍读原表。
(function (MT) {
  'use strict';
  const active = r => r?.explore?.version === 4;
  const floorLv = wave => wave >= 7 ? 5 : wave >= 4 ? 3 : 1;
  const key = h => h.tplId || h.id;
  const title = h => h.shortName || h.name;
  const heal = r => Math.max(0, Math.min(30, r.squadMaxHp - r.squadHp));

  // 以当前等级描述基础技能。占位符沿用 unitDescMarked 的铭文放大规则。
  const starters = {
    st_blade: l => [`跟斩 上一段${45+5*l}%`, `跟斩：本次伤害至少为本手上一段出手实际伤害的 ${45+5*l}%（飞刀、追斩除外）。首击按自身攻击。`],
    st_guard: l => [`出伤回合 +${10+3*l}盾`, `出手时：若 Boss 本回合出伤，额外获得 ${10+3*l} 护盾。`],
    st_scout: l => [`易伤×${(1.35+.05*l).toFixed(2)}`, `命中后：使 Boss 本回合易伤，受到伤害 ×${(1.35+.05*l).toFixed(2)}。`],
    st_drummer: l => [`右邻再动 +${10*l}%`, `行动后：让紧邻右侧的队友再出手 1 次。右邻再动时伤害 +{2:${10*l}}%。`],
    st_app_discard: l => [`被弃 本场全队+${5+2*l}%`, `被弃时：本场全队伤害 +${5+2*l}%。`],
    st_app_hand: l => [`在手 场上+${6+2*l}%`, `在手时：场上队员每次出手 +{1:${6+2*l}}%。`],
    st_app_summon: l => [`退场 全队+${6+2*l}%`, `出手后于我方回合末退场，下次洗牌归队。退场时：本场全队伤害 +${6+2*l}%。`],
    st_app_blood: l => [`扣5%血 +${35+5*l}%`, `出手时：小队扣最大血量 5% 的血（至少留 1 血），本次 +{2:${35+5*l}}%。`],
    st_app_poison: l => [`毒+${20+5*l}%（5～${10*l}层）`, `命中后：增加当前剧毒层数的 ${20+5*l}%，至少加 5 层，最多加 ${10*l} 层。`],
    st_app_frost: l => [`冰冻或+${2+l}冰霜`, `出手时：消耗所需冰霜使 Boss 冰冻，跳过本回合行动。若未触发冰冻，改为施加 ${2+l} 层冰霜。`],
    st_app_dice: l => [`出手 运势×${8+2*l}%`, `抽到时和回合开始时掷运势（1～6）。4 点以上算正面，否则算反面并 +1 厄运。出手时：每点运势使本次伤害 +{3:${8+2*l}}%。`]
  };

  // 招募技能按原表行号（从 1 开始）调整。改动与卡面文案一起维护。
  // value 可为新公式，或改限次/条件等字段的对象。追加技能放在原效果之后，保留连锁顺序。
  function change(row, value, from, to, short) {
    return {row, patch:typeof value === 'object' ? value : {value:String(value)}, from, to, short};
  }
  function extra(trigger, action, value, cond, text, short, param='') {
    return {add:{trigger,action,value:String(value),cond,param,limit:''}, text, short};
  }
  const lessons = {
    c_shadow_follow: change(1,5,'{1:4}','{1:5}','右邻出手 补砍永久+5'),
    c_lone_wolf: change(1,'empty*1.1','{1:80}','{1:110}','每空位 +110%'),
    c_veteran: change(1,4,'{1:3}','{1:4}','留手 每命中永久+4'),
    c_amp_mage: change(2,2.35,'{2:×2}','{2:×2.35}','不攻击 左邻×2.35'),
    c_gold_broker: change(2,'floor(花费/5)*11','+8 攻','+11 攻','每花5G 永久+11'),
    c_grand_drummer: extra('自身出手','护盾',16,'slot==2','站 2 号位出手时还获得 16 护盾。','2号位 左右再动 +16盾'),
    u_core_archer: change(1,'round(left_atk*0.7)','{1:50}','{1:70}','借右邻70%攻击'),
    u_core_squire: change(1,0.55,'{1:40}','{1:55}','右邻伤害 +55%'),
    u_core_peddler: extra('自身出手','护盾',18,'','出手时获得 18 护盾。','胜利+1G 出手+18盾'),
    u_core_recruit: change(1,7,'+5 攻','+7 攻','命中 永久+7攻'),
    u_core_vanguard: change(2,35,'{2:25}','{2:35}','1号+15盾 后续+35攻'),
    u_core_twinblade: extra('自身出手','增伤',0.25,'','每次出手伤害 +{2:25}%。','行动2次 每次+25%'),
    u_core_tactician: change(1,'(hit-1)*0.35','{1:25}','{1:35}','此前每段 +35%'),
    u_core_conductor: change(2,'1+0.16*回合.指挥','{2:0.12}','{2:0.16}','再动 队友倍率+0.16'),
    u_core_echo: extra('自身出手','护盾',16,'has_right','左邻有队友时，出手获得 16 护盾。','左邻再动 有左邻+16盾'),
    u_core_heart: change(1,'adj*0.45','{1:30}','{1:45}','每相邻1人 +45%'),
    u_core_marker: change(1,0.65,'{1:40}','{1:65}','挂易伤 已易伤+65%'),
    u_core_executioner: extra('自身出手','增伤',0.35,'vuln','对易伤目标出手时伤害 +{2:35}%。','易伤+35% 3号多打1次'),

    t_disc_knife: change(1,'3+刀','蓄 2 把','蓄 3 把','被弃蓄3刀 永久+1'),
    t_disc_sharp: change(2,'ceil(atk*0.32)','25%','32%','被弃 永久+12 全队加32%攻'),
    t_disc_scav: extra('被弃','成长',8,'hand>0','被弃时还使剩余手牌中攻击最高者永久 +8 攻。','被弃 最强追打 永久+8','手牌最高攻'),
    t_disc_reaper: change(1,'1+0.2*wave_discard_fx','{1:0.15}','{1:0.2}','每次弃牌技 倍率+0.2'),
    u_disc_herald: change(2,14,'+10 攻','+14 攻','出手全队+8 被弃本场+14'),
    u_disc_juggler: change(2,3,'蓄 2 把','蓄 3 把','出手1刀 被弃3刀'),
    u_disc_recycler: extra('自身出手','护盾',16,'','出手时获得 16 护盾。','取回最高攻 +16盾'),
    u_disc_gambit: change(1,20,'+15 攻','+20 攻','被弃 手牌最强+20攻'),
    u_disc_shieldtoss: change(1,36,'24 护盾','36 护盾','被弃 +36盾'),
    u_disc_bladestorm: change(1,1.9,'{1:×1.6}','{1:×1.9}','飞刀×1.9'),
    u_disc_maelstrom: change(2,'wave_discards*0.25','{2:15}','{2:25}','洗牌 每弃自身+25% 队友+15%'),
    u_disc_mirror: extra('上阵','护盾',18,'','开打时获得 18 护盾。','开打 复制王牌 +18盾'),

    t_poi_fang: change(2,4,'{2:3}','{2:4}','挂7毒 1号传染+4'),
    t_poi_brew: change(1,'6+毒','+4 层剧毒','+6 层剧毒','剧毒×1.25 挂6毒'),
    t_poi_blood: change(4,'手.吞*8','+6 攻','+8 攻','吞半毒 每层全队+8攻'),
    t_poi_lord: change(1,2,'{1:1.6}','{1:2}','毒爆×2 保留毒层'),
    u_poi_dart: change(2,8,'+6 层','+8 层','挂8毒 原有≥10再+4'),
    u_poi_apothecary: change(2,7,'{2:5}','{2:7}','挂4毒 留手末+7毒'),
    u_poi_plaguerat: change(2,10,'+8 层','+10 层','挂3毒 被弃挂10'),
    u_poi_toxblade: change(1,'floor(poison/5)*15','{1:11}','{1:15}','每5层毒 +15攻'),
    u_poi_miasma: change(1,1.9,'{1:1.5}','{1:1.9}','毒爆×1.9 留半毒再挂5'),
    u_poi_corroder: extra('自身命中','挂毒',4,'','命中后另加 4 层剧毒。','首次有毒翻倍 命中+4毒'),
    u_poi_venomlord: change(2,5,'{2:3}','{2:5}','剧毒不衰减 每层+5'),
    u_poi_burst: change(1,{cond:'poison>=10'},'15 层','10 层','毒≥10 多打1次'),

    t_frz_shard: change(1,7,'+5 层','+7 层','命中 +7冰霜'),
    t_frz_shatter: change(1,14,'+10 攻','+14 攻','打冰冻 +60% 永久+14'),
    t_frz_bridge: change(2,6,'加 4 层','加 6 层','1号位 +22盾 +6冰'),
    t_frz_lord: change(2,1.95,'{2:×1.6}','{2:×1.95}','有冰×1.95 清冰解冻'),
    u_frz_whisper: change(2,6,'+4 层','+6 层','挂6冰 打冰冻+60%'),
    u_frz_iceguard: change(1,36,'24 护盾','36 护盾','+36盾 挂3冰'),
    u_frz_chisel: change(2,6,'施加 4 层','施加 6 层','冰冻或+6冰霜'),
    u_frz_wisp: change(1,{limit:'每手6'},'{1:#4}','{1:#6}','留手 命中+1冰 限6次'),
    u_frz_lancer: change(1,'frost*26','{1:20}','{1:26}','每层冰 +26攻'),
    u_frz_warden: change(2,10,'+8 层','+10 层','命中+3冰 被弃+10冰'),
    u_frz_avalanche: change(1,'atk*5','{1:400}','{1:500}','触发冰冻 攻击×5'),
    u_frz_queen: change(1,0.4,'{1:×0.5}','{1:×0.4}','冰冻所需层数×0.4'),

    t_hnd_steel: change(1,0.35,'{1:25}','{1:35}','留手 全队+35%'),
    t_hnd_bridge: change(1,{limit:'每手3'},'{1:#2}','{1:#3}','留手 再动追打 限3次'),
    t_hnd_lord: change(1,'held_cards*0.55','{1:40}','{1:55}','每张留过的手牌 +55%'),
    u_hnd_bard: change(1,'empty*0.45','{1:35}','{1:45}','在手 每空位全队+45%'),
    u_hnd_reserve: change(1,12,'{1:8}','{1:12}','留手回合末 永久+12'),
    u_hnd_purse: extra('手末','护盾',10,'in_hand','回合末在手时另获 {2:10} 护盾。','回合末留手 +1G +10盾'),
    u_hnd_mentor: change(1,16,'{1:12}','{1:16}','留手 其他手牌最强+16攻'),
    u_hnd_ambusher: extra('自身出手','增伤',0.4,'in_hand','从手牌出手时伤害 +{2:40}%。','留手 1号后追打 +40%'),
    u_hnd_borrow: change(1,'round(hand_max_atk*0.8)','{1:60}','{1:80}','借手牌最高攻的80%'),
    u_hnd_hiddenking: extra('自身出手','护盾',20,'','出手时获得 20 护盾。','在手技+1 出手+20盾'),
    u_hnd_conductor: change(1,'0.14+aura_cards*0.14','{1:10}','{1:14}','留手 全队+14%×留手'),
    u_hnd_hoard: change(1,'held*0.42','{1:30}','{1:42}','每留1回合 +42%'),

    t_sac_devour: change(2,0.2,'15%','20%','吞右邻 继承20%'),
    t_sac_legacy: change(1,28,'+20 攻','+28 攻','退场 全队本场+28'),
    t_sac_bridge: change(1,1,'80%','100%','空位退场 召灵100%攻'),
    t_sac_lord: change(2,'min(2.5,1.15^wave_exhaust)','{2:×2}','{2:×2.5}','退场多打 倍率上限×2.5'),
    u_sac_fodder: extra('自身退场','护盾',20,'','退场时还获得 20 护盾。','退场 换牌+1 +20盾'),
    u_sac_acolyte: change(1,16,'{1:12}','{1:16}','队友退场 永久+16攻'),
    u_sac_imp: change(2,'round(last*0.1)','7%','10%','献祭手牌 继承10%'),
    u_sac_ashes: change(1,'round(atk*1.3)','它的攻击。','它攻击的 130%。','退场 130%攻击赠全队'),
    u_sac_necro: change(1,'1.25*victim_atk/max(1,atk)','退场者的攻击','退场者攻击的 125%','退场 召剑灵继承125%'),
    u_sac_glutton: change(3,0.14,'10%','14%','吞右邻 +28盾 继承14%'),
    u_sac_lich: change(2,'0.21*wave_exhaust','{2:15}','{2:21}','退场技+1 每退场+21%'),
    u_sac_bomber: change(1,2.1,'{1:×1.7}','{1:×2.1}','×2.1后退场 可切换'),
    u_sac_lantern: change(1,2,'生成 1 张','生成 2 张','开打生成2张残魂'),

    t_bld_slash: change(3,9,'+6 攻','+9 攻','扣8血 +50% 永久+9'),
    t_bld_leech: change(2,20,'16 血','20 血','血≤80% +60% 回20血'),
    t_bld_bridge: change(2,34,'24 护盾','34 护盾','扣6血 +60% +34盾'),
    t_bld_lord: change(2,'1+3.8*(1-hp_pct)','{2:3}','{2:3.8}','扣到30% 损血倍率×3.8'),
    u_bld_berserker: change(2,'lost_pct*0.04','{2:3}','{2:4}','扣5血 每失1%+4%'),
    u_bld_medic: change(2,7,'{2:5}','{2:7}','回8血 留手回7'),
    u_bld_cutthroat: change(1,2.3,'{1:×1.8}','{1:×2.3}','血≤30% ×2.3并加24盾'),
    u_bld_painbound: change(1,16,'{1:12}','{1:16}','每次掉血 永久+16'),
    u_bld_pact: change(2,2.35,'{2:×2}','{2:×2.35}','扣6血 左邻×2.35'),
    u_bld_count: change(2,'min(24,8+floor(dealt*0.03))','18 血','24 血','血≤70%+80% 命中回至多24'),
    u_bld_martyr: change(2,'波.血债*3','{2:2}','{2:3}','回合末 血债×3'),
    u_bld_healblade: change(2,'heal_raw*(4+floor(波.血傀/50))','{2:3}','{2:4}','回血转伤害 初始×4'),

    t_dic_coin: change(2,2.8,'{2:×2.2}','{2:×2.8}','正面×2.8 反面×1.3'),
    t_dic_dice: change(3,20,'+14 攻','+20 攻','掷骰 3～4点永久+20攻'),
    t_dic_bridge: extra('自身行动后','护盾',14,'has_left','有右邻且成功付费后获得 14 护盾。','花2G 右邻再动 +14盾'),
    t_dic_lord: change(1,'1+0.32*gamble_wins+0.1*gamble_losses','{1:0.25}','{1:0.32}','每正面倍率+0.32 反面+0.1'),
    u_dic_cardsharp: change(2,1,'{2:70}','{2:100}','正面+100% 反面+30%和20盾'),
    u_dic_luckycat: extra('手末','护盾',12,'in_hand && !win','反面获得 {3:12} 护盾。','留手 正面+2G 反面+12盾'),
    u_dic_roulette: change(3,'fortune*0.16','{3:12}','{3:16}','本次 +运势×16%'),
    u_dic_highroller: change(3,3.8,'{3:×3}','{3:×3.8}','花3G 赌×3.8'),
    u_dic_oracle: change(1,14,'{1:10}','{1:14}','正面永久+14 反面+4'),
    u_dic_jester: change(3,'flip_wins*9','+6 攻','+9 攻','连抛 每正面+50% 永久+9'),
    u_dic_rebound: change(1,'1+0.2*gamble_losses','{1:0.15}','{1:0.2}','本次×(1+0.2×本场反面)'),
    u_dic_wheel: change(2,{param:'持续'},'本回合易伤','本回合及下回合易伤','厄运阈值−1 必中易伤2回合'),
    u_dic_chaser: change(1,{limit:'每回合4'},'{1:#3}','{1:#4}','判定追打 每回合限4次'),
    u_dic_bitter: change(1,'bad_luck*0.3','{1:20}','{1:30}','每层厄运 本次+30%'),
    u_dic_astro: change(3,'fortune*0.14','{3:10}','{3:14}','左邻 +运势×14%'),
    u_dic_stargazer: change(3,'fortune*0.2','{3:15}','{3:20}','养运势 本次+运势×20%')
  };

  const templates = new Map();
  const plain = desc => desc.replace(/\{\d+:[×#]?([\d.]+)\}/g,'$1');
  function trainedTemplate(h) {
    const id = key(h), lesson = lessons[id];
    if (!lesson) return null;
    if (templates.has(id)) return templates.get(id);
    const original = MT.V14_DATA.ALL_HERO_MAP[id];
    const effects = original.effects.slice();
    let descTpl = original.descTpl || original.desc;
    if (lesson.add) {
      effects.push(lesson.add);
      descTpl += lesson.text;
    } else {
      const i = lesson.row - 1;
      effects[i] = {...effects[i], ...lesson.patch};
      descTpl = descTpl.replaceAll(lesson.from, lesson.to);
    }
    const t = {...original,effects,descTpl,desc:plain(descTpl),short:lesson.short};
    t.ui = MT.V14_FX.deriveUi(t);
    templates.set(id,t);
    return t;
  }
  const goldShort = {
    u_hnd_purse:['留手每战首次+1金','留手每战首次+1金 每回合+10盾'],
    u_dic_luckycat:['留手每战首次正面+2金','首次正面+2金 反面+12盾']
  };
  function refresh(h) {
    if (h.kind === 'starter' && h.journeyBaseLv) {
      h.baseLv = h.journeyBaseLv + (h.journeyTrained ? 3 : 0);
      const skill = starters[key(h)];
      if (!skill) return;
      [h.short,h.descTpl] = skill(h.baseLv);
      h.desc = plain(h.descTpl);
    } else if (h.kind === 'shop') {
      // 转职或晋升会改变模板。保留一次训练，使用新职业的技能。
      if (h.journeyBaseLv) { delete h.journeyBaseLv; delete h.baseLv; }
      const t = h.journeyTrained && trainedTemplate(h);
      if (t) Object.assign(h, {short:t.short,desc:t.desc,descTpl:t.descTpl,ui:t.ui});
      if (h.journeyGoldOnce && goldShort[key(h)]) h.short = goldShort[key(h)][h.journeyTrained?1:0];
    }
  }
  function sync(r) {
    if (!active(r)) return;
    for (const h of r.roster) {
      if (h.isTemporary) continue;
      if (h.kind === 'starter') h.journeyBaseLv = floorLv(r.kings ? 8 : r.wave);
      if (!r.kings && goldShort[key(h)]) h.journeyGoldOnce = true;
      else if (h.journeyGoldOnce) {
        delete h.journeyGoldOnce;
        h.short = MT.V14_DATA.ALL_HERO_MAP[key(h)].short;
      }
      refresh(h);
    }
  }
  function shortPerk(h) {
    const id = key(h), trained = !!h.journeyTrained;
    if (id === 't_disc_knife') return `被弃蓄${(trained?3:2) + (Number(h.fx?.刀)||0)}刀 永久+1`;
    if (id === 't_poi_brew') return `剧毒×1.25 挂${(trained?6:4) + (Number(h.fx?.毒)||0)}毒`;
    if (h.fortune > 0 && ['u_dic_roulette','u_dic_stargazer'].includes(id)) {
      const per = id === 'u_dic_roulette' ? trained?16:12 : trained?20:15;
      return `运势${h.fortune} 本次+${per*h.fortune}%`;
    }
    return h.short;
  }
  const eligible = h => !!h && !!h.uid && !h.isTemporary && !h.journeyTrained &&
    (h.kind === 'starter' ? !!starters[key(h)] : h.kind === 'shop' && !!lessons[key(h)]);
  function apply(r, action, uid) {
    if (!active(r) || r.kings) return null;
    if (action === 'heal') {
      const gain = heal(r);
      if (!gain) return null;
      r.squadHp += gain;
      return `小队恢复 ${gain} 点生命`;
    }
    if (action === 'leave') return !heal(r) && !r.roster.some(eligible) ? '小队整备完毕' : null;
    const h = r.roster.find(x => x.uid === uid);
    if (action !== 'train' || !eligible(h)) return null;
    h.journeyTrained = true;
    sync(r);
    return `${title(h)} 训练完成 · ${shortPerk(h)}`;
  }

  // 对比同一实例的两份副本，沿用卡面计算的铭文倍率、每手限次和本局永久成长。
  function preview(r, h) {
    if (!active(r) || !eligible(h)) return null;
    const id = key(h), starter = h.kind === 'starter';
    const before = {...h}, after = {...h,journeyTrained:true};
    if (starter) before.journeyBaseLv = after.journeyBaseLv = floorLv(r.wave);
    const lesson = lessons[id];
    const fx = MT.V14_FX;
    const view = {state:{relics:r.relics,heroPassive:r.hero},slots:[],hand:[]};
    const doubleStatus = fx.queryMod(view,'负面翻倍') > 0;
    const doubleShield = fx.queryMod(view,'护盾翻倍') > 0;
    function describe(c) {
      refresh(c);
      let text = MT.V14_DATA.unitDescMarked(c).replace(/[\uE000\uE001]/g,'');
      if (id === 't_disc_knife' && c.fx?.刀) text = text.replace(/蓄 \d+ 把/, `蓄 ${(c.journeyTrained?3:2) + Number(c.fx.刀)} 把`);
      if (id === 't_poi_brew' && c.fx?.毒) text = text.replace(/\+\d+ 层剧毒/, `+${(c.journeyTrained?6:4) + Number(c.fx.毒)} 层剧毒`);
      return text;
    }
    const from = describe(before), to = describe(after);
    let bonus = '';
    // 只放大实际变动的那一行。冰冻门槛、毒爆与每回合触发上限沿用原值。
    const changed = starter ? (id === 'st_app_frost' ? 2 : 1) : lesson.row;
    const row = changed && fx.effectsOf(after)[changed-1];
    const repeats = row?.trigger === '被弃' ? 1 + Math.max(0,Math.round(fx.queryMod(view,'换牌触发'))) : 1;
    const factor = (['叠冰','挂毒'].includes(row?.action) ? doubleStatus : doubleShield) ? 2 : 1;
    if (id === 'st_app_poison' && doubleStatus) {
      bonus = `实际加毒上限 ${before.baseLv*20} → ${after.baseLv*20} 层`;
    } else if (row && (starter || lesson?.patch?.value) && factor*repeats>1 &&
      ['叠冰','挂毒','护盾'].includes(row.action)) {
      const amount = c => {
        const e = fx.effectsOf(c)[changed-1];
        const base = fx.compile(e.value).fn(v => v === 'lv' ? c.baseLv : Number(c.fx?.[v]) || 0);
        const mult = c.soulSeal==='s_resonance' && fx.inResonanceScope(e) ? 2 : 1;
        return Math.round(base)*factor*repeats*mult;
      };
      const a = amount(before), b = amount(after);
      if (a !== b) bonus = `实际${row.action} ${a} → ${b}${repeats>1 ? '（共'+repeats+'次）' : ''}`;
    } else if (doubleShield && lesson?.add?.action === '护盾') {
      const mult = h.soulSeal==='s_resonance' && fx.inResonanceScope(lesson.add) ? 2 : 1;
      bonus = `实际额外获得 ${Number(lesson.add.value)*2*mult} 护盾`;
    } else if (repeats > 1) bonus = `被弃效果共触发 ${repeats} 次`;
    return {from,to,bonus,level:starter ? `Lv.${before.baseLv} → Lv.${after.baseLv}` : '专属技能'};
  }

  let current;
  function close() {
    current?.remove();
    current = null;
  }
  function element(parent, tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    if (text != null) el.textContent = text;
    if (tag === 'button') el.type = 'button';
    parent.appendChild(el);
    return el;
  }
  // 共用文字只读一遍。变动的数字在原句中并排显示，新增能力单独高亮。
  function compare(line, from, to) {
    if (to.startsWith(from)) {
      element(line,'span','',from);
      element(line,'strong','',to.slice(from.length));
      return;
    }
    const split = s => s.split(/(\d+(?:\.\d+)?%?)/g);
    const a = split(from), b = split(to);
    if (a.length === b.length && a.every((s,i) => i%2 || s===b[i])) {
      a.forEach((s,i) => {
        if (!s) return;
        if (s === b[i]) element(line,'span','',s);
        else element(line,'strong','',s+' → '+b[i]);
      });
    } else {
      let i = 0;
      while (i < from.length && from[i] === to[i]) i++;
      element(line,'span','',from.slice(0,i));
      element(line,'strong','',to.slice(i));
    }
  }
  function open(game, node, commit) {
    const r = game.run;
    if (!active(r) || r.kings) return false;
    if (current?.isConnected && current._journey === r.explore && current.dataset.node === node.id) return true;
    close();
    const D = MT.V14_DATA, gain = heal(r), canTrain = r.roster.some(eligible);
    const root = current = element(game.stage,'section','jc');
    root.id = 'journey-camp';
    root._journey = r.explore;
    root.dataset.node = node.id;
    root.setAttribute('role','dialog');
    root.setAttribute('aria-modal','true');
    root.setAttribute('aria-label','休整营地');
    root.tabIndex = -1;
    const bg = MT.BATTLE_MAPS?.[r.wave-1]?.src;
    if (bg) root.style.setProperty('--jc-scene','url("'+new URL(bg, document.baseURI).href+'")');
    const head = element(root,'header','jc-head');
    element(head,'span','jc-chapter',`探索远征　/　第 ${r.wave} 章`);
    element(head,'h2','jc-title','休整营地');
    element(head,'span','jc-limit','免费 · 仅可选择一项');
    const main = element(root,'div','jc-main');
    const rest = element(main,'button','jc-heal');
    rest.disabled = !gain;
    const icon = element(rest,'img','jc-heart');
    icon.src = './assets/icons/relic_r_bld_heal.png';
    icon.alt = '';
    element(rest,'b','','疗伤');
    element(rest,'span','jc-current',`生命 ${r.squadHp} / ${r.squadMaxHp}`);
    const bar = element(rest,'span','jc-life');
    element(bar,'i','jc-recovery').style.width = (r.squadHp+gain)/r.squadMaxHp*100+'%';
    element(bar,'i','jc-now').style.width = r.squadHp/r.squadMaxHp*100+'%';
    element(rest,'strong','',gain?`${r.squadHp} → ${r.squadHp+gain}`:'生命已满');
    element(rest,'span','jc-heal-note',gain?`实际恢复 ${gain} 点`:'可选择训练');
    const train = element(main,'div','jc-train');
    const label = element(train,'div','jc-label');
    element(label,'b','','训练');
    element(label,'span','',canTrain?'点选一名队员预览　·　每张牌限一次':'全员已受训');
    element(label,'span','jc-count',`${r.roster.length} 名队员${r.roster.length>12?' · 滑动查看更多':''}`);
    const list = element(train,'div','jc-list');
    const foot = element(root,'footer','jc-foot');
    const info = element(foot,'div','jc-info');
    info.setAttribute('aria-live','polite');
    const caption = element(info,'div','jc-caption');
    const changeText = element(info,'div','jc-change');
    const button = element(foot,'button','jc-confirm','确认选择');
    let selected, busy = false;
    function pick(target, action, h) {
      if (busy || current !== root) return;
      for (const b of main.querySelectorAll('button')) b.setAttribute('aria-pressed',String(b===target));
      selected = action && {action,uid:h?.uid};
      button.disabled = !action;
      caption.textContent = changeText.textContent = '';
      if (h) {
        const p = preview(r,h);
        element(caption,'b','',title(h));
        element(caption,'span','',p.level);
        if (p.bonus) element(caption,'strong','',p.bonus);
        compare(changeText,p.from,p.to);
        button.textContent = '确认训练';
      } else if (action === 'heal') {
        caption.textContent = `疗伤　生命 ${r.squadHp} → ${r.squadHp+gain}`;
        changeText.textContent = `小队恢复 ${gain} 点生命，放弃本次训练。`;
        button.textContent = '确认疗伤';
      } else if (action === 'leave') {
        caption.textContent = '小队整备完毕';
        changeText.textContent = '生命已满，全员已受训。';
        button.textContent = '继续赶路';
      } else {
        caption.textContent = gain ? '选择疗伤或训练' : '选择一名队员训练';
        changeText.textContent = '疗伤最多恢复 30 点生命。基础卡和学徒每幕为 1 / 3 / 5 级，受训后额外升 3 级。招募队员强化专属技能。';
        button.textContent = '确认选择';
      }
    }
    rest.onclick = () => pick(rest,'heal');
    for (const [i,h] of r.roster.entries()) {
      const card = element(list,'button','jc-member');
      card.dataset.uid = h.uid;
      card.disabled = !eligible(h);
      card.style.setProperty('--jc-accent',D.themeOf(h.theme).color);
      const art = element(card,'canvas','jc-art');
      art.dataset.portraitUnit = h.unitId;
      art.width = art.height = 70;
      element(card,'span','jc-name',title(h));
      const mark = h.journeyTrained ? '已受训' : h.kind === 'starter' ? 'Lv.'+h.baseLv : D.unitTierLabel(h.tier);
      element(card,'span','jc-mark',mark);
      element(card,'span','jc-stats',`攻 ${h.atk} · 守 ${D.unitDefOf(h,r)}`);
      card.setAttribute('aria-label',`第 ${i+1} 名 · ${title(h)} · ${mark}`);
      const runes = [h.weaponRune,h.soulSeal].map(id => D.getInscription(id)?.short).filter(Boolean);
      if (runes.length) element(card,'small','jc-runes',runes.join(' · '));
      card.onclick = () => pick(card,'train',h);
    }
    game._paintDomPortraits?.(list);
    button.onclick = () => {
      if (busy || !selected || current !== root || game.run !== r) return;
      const {action,uid} = selected;
      busy = true;
      try { commit(next => apply(next,action,uid)); }
      finally { busy = false; }
    };
    for (const event of ['pointerdown','pointerup','touchstart','touchend','click']) {
      root.addEventListener(event,e => e.stopPropagation(),{passive:true});
    }
    root.onkeydown = e => {
      e.stopPropagation();
      if (e.key === 'Escape' && (gain || canTrain)) pick(null);
      if (e.key !== 'Tab') return;
      e.preventDefault();
      const buttons = Array.from(root.querySelectorAll('button:enabled'));
      const i = buttons.indexOf(document.activeElement);
      buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length]?.focus();
    };
    pick(null, !gain && !canTrain ? 'leave' : null);
    root.focus({preventScroll:true});
    return true;
  }
  MT.JourneyCamp = {open,close,sync,refresh,trainedTemplate,shortPerk,eligible,preview,apply};
})(window.MT);
