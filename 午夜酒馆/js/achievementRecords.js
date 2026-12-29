// One catalog for rewards, UI and retroactive grants. shards always includes
// the value of whole orbs; orbs is the display denomination, never a second grant.
(() => {
  'use strict';
  const MT = window.MT;
  const list = MT.V14_TAP?.ACHIEVEMENTS;
  if (!Array.isArray(list) || list.some(a => a.id === 'ach_asc_1')) return;
  const legacyTargets = {ach_clear_w4:4,ach_clear_w8:8,ach_hit_1k:1000,
    ach_hit_5k:5000,ach_hit_20k:20000,ach_shield_100:100,ach_hero_3:3};
  for (const a of list) Object.assign(a,{group:0, orbs:0, target:legacyTargets[a.id] || 1});
  const shield = list.find(a=>a.id==='ach_shield_100');
  if (shield) shield.desc='出手后小队蓝盾达到 100 以上。';

  function add(group,id,name,desc,shards,target=1,extra={}) {
    list.push({group,id:'ach_'+id,name,desc,shards,orbs:shards>=10 ? shards/10 : 0,target,...extra});
  }
  ['初露锋芒','逆境前行','破晓之刃','绝境征服者','登峰造极'].forEach((name,i)=>{
    add(1,'asc_'+(i+1),name,'通关进阶 '+(i+1)+' 的全部八章。',[5,6,8,10,20][i]);
  });
  const heroes='露西娅 克莱尔 莱拉 维奥拉 琳恩 尤莉 薇洛 塞拉 艾达 卡米拉 红叶 洛蒂'.split(' ');
  '绯红凯旋 凛冬不灭 命运赌局 黄金王座 孤月独行 余音不绝 荆棘盛放 符文终章 秘宝之主 深渊加冕 彼岸花开 幸运女神'.split(' ').forEach((name,i)=>{
    const heroId='hero_'+String(i+1).padStart(2,'0');
    add(2,'clear_'+heroId,name,heroes[i]+'通关八章（任意难度）',5,1,{heroId});
  });
  ['深渊初探','黑暗远征','塔顶何在','深渊征服者','无尽传说'].forEach((name,i)=>{
    const floor=[10,20,30,50,100][i];
    add(3,'endless_'+floor,name,(floor>=50?'进阶 5 ':'')+'通关无尽第 '+floor+' 层。',[5,10,20,30,50][i],floor);
  });
  add(4,'streak_3','常胜之师','进阶 5 连续通关八章 3 次。',10,3);
  add(4,'wins_30','百战不殆','进阶 5 累计通关八章 30 次。',20,30);
  add(5,'one_hp','命悬一线','仅剩 1 点生命时击败首领。',8,1,{hidden:true,hint:'死神已经伸出了手，却还是慢了一步。'});
  add(5,'rich','守财奴','携带至少 100 金币通关八章。',8,1,{hidden:true,hint:'商人望着你沉甸甸的钱袋，叹了口气。'});
  add(5,'no_relic','重铸荣光','不携带任何秘宝通关八章。',10,1,{hidden:true,hint:'把宝物留在身后，带着勇气走向终点。'});
  add(5,'million','我即天灾','单手直伤达到 1,000,000。',20,1000000,{hidden:true,hint:'当数字跳到第七位，整座塔都在颤抖。'});

  const natural=n=>Number.isSafeInteger(n) && n>=0;
  const asc=n=>natural(n) && n<=5;
  const id=x=>typeof x==='string' && x.length>0 && x.length<=128;
  function progress(d,localBoard=[]) {
    const progress=Object.create(null);
    const heroDefs=MT.V14_META.HEROES_META;
    const clearHero=heroId=>{
      if(heroDefs.some(h=>h.id===heroId))progress['ach_clear_'+heroId]=1;
    };
    const byName=name=>heroDefs.find(h=>h.name===name)?.id;
    let best=0, bestFive=0, chapters=0, hit=0;
    function endless(floor,difficulty,heroId) {
      best=Math.max(best,floor);
      if(difficulty===5)bestFive=Math.max(bestFive,floor);
      if(difficulty>0)progress['ach_asc_'+difficulty]=1;
      clearHero(heroId);
      chapters=8;
    }
    for(const level of d.clearedAscensions || []) {
      if(!asc(level))continue;
      if(level>0)progress['ach_asc_'+level]=1;
      chapters=8;
    }
    for(const r of Array.isArray(d.endlessRecords)?d.endlessRecords:[]) {
      if(id(r?.id) && natural(r.floor) && r.floor>0 && asc(r.asc))endless(r.floor,r.asc,byName(r.heroName));
    }
    // Personal scores live outside the main save. A matching run receipt is
    // required before using one to attribute a hero or a peak hit to this save.
    const s=d.honorRecords;
    const validHonor=MT.HonorRecords?.readable(s);
    for(const r of Array.isArray(localBoard)?localBoard:[]) {
      if(!id(r?.runId) || !natural(r.kills) || r.kills>8)continue;
      if(r.runId!==d.reviewGuide?.lastRunId && r.runId!==d.activeRun?.runId &&
          !(validHonor && Object.prototype.hasOwnProperty.call(s.runs,'@'+r.runId)) &&
          !(Array.isArray(d.endlessRecords) && d.endlessRecords.some(e=>e?.id===r.runId)))continue;
      chapters=Math.max(chapters,r.kills);
      if(r.kills===8)clearHero(byName(r.heroName));
      if(natural(r.peakHit))hit=Math.max(hit,r.peakHit);
    }
    const a=d.activeRun;
    if(id(a?.runId) && !a.isTutorial) {
      if(natural(a.peakHit))hit=Math.max(hit,a.peakHit);
      if(natural(a.chaptersCleared) && a.chaptersCleared<=8)chapters=Math.max(chapters,a.chaptersCleared);
      if(asc(a.ascension) && natural(a.endless?.floor) && a.endless.floor>0)
        endless(a.endless.floor-1,a.ascension,a.hero?.id);
    }
    if(validHonor) {
      progress.ach_streak_3=s.bestStreak;
      progress.ach_wins_30=s.wins;
      if(s.endless || s.wins)endless(s.endless,5);
      for(const [heroId,floor] of Object.entries(s.heroes))if(floor>0)clearHero(heroId);
    }
    if(natural(d.endlessChest?.tier) && d.endlessChest.tier<=50)best=Math.max(best,d.endlessChest.tier);
    progress.ach_hero_3=heroDefs.filter(h=>d.unlockedHeroes.includes(h.id)).length;
    for(const key of ['ach_first_w1','ach_clear_w4','ach_clear_w8'])progress[key]=chapters;
    for(const key of ['ach_hit_1k','ach_hit_5k','ach_hit_20k','ach_million'])progress[key]=hit;
    for(const floor of [10,20,30,50,100])progress['ach_endless_'+floor]=floor>=50?bestFive:best;
    return progress;
  }
  MT.AchievementRecords={progress};
})();
