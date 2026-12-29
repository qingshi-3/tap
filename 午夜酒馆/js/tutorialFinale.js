// 自由战通关后的独立演示。只预设养成、牌序和站位，换牌与齐射仍走正常战斗流程。
(function () {
  'use strict';
  const MT = window.MT;
  function createRun(practice) {
    if (!practice.isTutorial || practice.wave !== 2) throw new Error('飞刀演示仅用于教学自由战之后');
    const D = MT.V14_DATA, M = MT.V14_META;
    const evo = M.HERO_EVOLUTIONS.hero_03;
    const heroEvolutions = [evo.w3, evo.w6.find(e=>e.route==='A')];
    const hero = M.buildEffectiveHero(M.HEROES_META.find(h=>h.id==='hero_03'), heroEvolutions);
    // 两张披风已经养成。双韵音叉使每张触发两次，每次触发后再永久 +1。
    const roster = ['t_disc_knife','t_disc_knife','u_disc_bladestorm','st_guard',
      'st_drummer','st_blade','c_veteran','st_scout'].map(id=>D.makeHeroInstance(id));
    [22,23].forEach((count,i)=>MT.V14_FX.setCounter({kind:'unit',ref:roster[i]},'刀',count));
    const relics = ['r_disc_double','r_duo_venomknife','r_duo_iceknife','r_frz_scale','r_combo_mult']
      .map(id=>D.makeRelicInstance(D.RELICS.find(r=>r.id===id)));
    return {...practice, hero, heroEvolutions, roster, relics, wave:8, chapter:8,
      battleSpeed:1, squadHp:D.SQUAD_MAX_HP, slotLevels:{slot1:1,slot2:1,slot3:1,hand:1},
      slotMods:{slot1:[],slot2:[],slot3:[],hand:[]},
      waveScene:{wave:8,mapId:'storm_belfry',biome:'ice',weather:'arcane_storm'}};
  }

  function boss() {
    return {...MT.V14_DATA.getStageEncounter(8,'boss'), maxHp:290000,
      traits:[], baseTraits:[], affixes:[], cycle:['prep'], pattern:['prep'], breakThreshold:0};
  }
  MT.TutorialFinale = { createRun, boss };
})();
