'use strict';
(function(root) {
  const curves = {
    original:[[5,10,3],[10,16,5],[20,22,6],[30,28,8],[Infinity,32,10]],
    tuned:[[5,8,3],[10,12,4],[15,19,6],[20,26,8],[25,36,10],[Infinity,46,12]]
  };
  function scale(floor, key='tuned'){
    let hp=1, attack=1, prev=0;
    for(const [last,h,a] of curves[key]){
      const n=Math.min(last,floor)-prev;
      hp*=(1+h/100)**n;
      attack*=(1+a/100)**n;
      if(last>=floor)break;
      prev=last;
    }
    return {hp,attack};
  }
  function encounter(D,seed,floor,key='tuned',risk=false){
    // Deterministic shuffle per eight encounters, shared across builds and reloads.
    let s=(seed+Math.imul(0x9e3779b1,Math.floor((floor-1)/8)))>>>0;
    const pool=D.BOSS_POOL.filter(x=>x.band===3);
    for(let i=pool.length-1;i>0;i--){
      s=(Math.imul(1664525,s)+1013904223)>>>0;
      const j=Math.floor((s/4294967296)*(i+1));
      [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    const boss=pool[(floor-1)%pool.length];
    const cfg=D.getStageEncounter(8,'boss',{boss:{7:boss.id}});
    const {hp,attack}=scale(floor,key);
    const elite=floor%5===0;
    for(const k of ['maxHp','breakThreshold','shieldGain','armor'])cfg[k]=Math.round(cfg[k]*Math.min(hp,1e10)*(elite?1.12:1));
    for(const k of ['heavyDmg','ultDmg'])cfg[k]=Math.round(cfg[k]*Math.min(attack,1e9));
    // 在本层原生命值上一次性加成。十王共用 scale，故这里只调整无尽首领生命。
    if(key==='tuned' && floor>10){
      const bonusPct=Math.min(20,2*(floor-10));
      cfg.maxHp=Math.round(cfg.maxHp*(1+bonusPct/100));
    }
    if(risk){
      cfg.maxHp=Math.round(cfg.maxHp*1.25);
      cfg.reward+=8;
    }
    return cfg;
  }
  function compact(value){
    if(value<1e6)return String(value);
    const [unit,label]=value>=1e12?[1e12,'万亿']:value>=1e8?[1e8,'亿']:[1e4,'万'];
    return +(value/unit).toFixed(2)+label;
  }
  const api={encounter,scale,compact};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  else root.MT.Endless=api;
})(globalThis);
