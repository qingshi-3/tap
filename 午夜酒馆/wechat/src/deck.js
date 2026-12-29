'use strict';

// 对应 v14Main.renderBattlePileModal 和当前牌组。只对副本排序，展示不影响下一张抽牌。
const TITLE={roster:'当前牌组',relics:'秘宝',draw:'抽牌堆',discard:'弃牌堆',exile:'离场区'};
const NOTES={
  draw:'按阶位与攻击排序（不展示洗牌顺序）',
  discard:'已上阵、已弃置或被烧毁的牌（最近在最前）',
  exile:'退场的非临时队员下次洗牌时会回来。普通换牌进入弃牌堆。'
};
const EMPTY={
  draw:'抽牌堆已空，下次抽牌时将自动洗回弃牌堆与离场区。',
  discard:'弃牌堆目前为空。',exile:'当前没有进入离场区的队员。',
  relics:'尚无秘宝',roster:'暂无队员'
};
const RANK={SSS:5,S:4,A:3,B:2,C:1};
const X=75,Y=161, STEP=284, CW=270, CH=307, ROW=321, WIDTH=1122;
const GOLD='#ffdfa2',WHITE='#f5ead2',PALE='#c9c5d6';
const clip=(x,max)=>Math.min(max,Math.max(0,x));
const txt=(u,s,x,y,n,c,w,align='center')=>u.text(String(s),x,y,n,c,align,false,w);

function content(a,kind,list) {
  const D=a.G.D,r=a.sim.run,items=list.slice();
  if (kind==='draw') items.sort((x,y)=>(RANK[y.tier]||0)-(RANK[x.tier]||0) ||
    (y.atk||0)-(x.atk||0) || String(x.name||'').localeCompare(String(y.name||'')));
  if (kind==='discard'||kind==='exile') items.reverse();
  const relic=kind==='relics';
  return items.map(h=>{
    const theme=D.themeOf(h.customTheme || h.theme);
    const tier=h.kind==='starter'?'Lv'+(h.baseLv||1):D.unitTierLabel(h.tier);
    const ins=relic?[]:D.getHeroInscriptions(h),mods=relic?'':D.formatHeroUnitMods?.(h);
    const desc=((relic||h.isCurse?h.desc:D.unitDescMarked(h))||h.desc||h.short||'').replace(/[\uE000\uE001]/g,'');
    const badge=h.isCurse?'诅咒':h.isShadow?'影子':h.isTemporary?'临时':'';
    const def=relic?0:D.unitDefOf(h,{chapter:r.wave});
    const detail=[theme.short+' · '+tier+(badge?' · '+badge:''),
      !relic&&'攻 '+h.atk+'   守 '+def,desc,mods&&'强化 · '+mods,...ins.map(v=>v.short+' · '+v.desc)];
    return {h,theme,tier,ins,mods,desc,badge,def,relic,detail:detail.filter(Boolean).join('\n')};
  });
}
function card(u,q,x,y,t) {
  const {h,theme,tier,def,ins,mods,desc,badge,relic}=q, cx=x+CW/2;
  const edge=({SSS:'#ff849f',S:'#f5c36c',A:'#c59be7',B:'#91bddd',C:'#898ca1'})[h.tier]||GOLD;
  const gradient=u.ctx.createLinearGradient(0,y,0,y+CH);
  gradient.addColorStop(0,'#232335');gradient.addColorStop(.68,'#11121d');
  u.rect(x,y,CW,CH,gradient,'#363342',1);
  u.rect(x,y,CW,2,edge);
  txt(u,tier,x+13,y+22,16,edge,47,'left');
  txt(u,theme.short,x+71,y+22,16,theme.color,46);
  if (badge) txt(u,badge,x+120,y+22,15,'#9fe5f5',39);
  if (!relic) {
    u.stat('shield',x+153,y+22,18);txt(u,def,x+177,y+22,18,'#c9e4ff',28);
    u.stat('atk',x+207,y+22,17);txt(u,h.atk,x+238,y+22,19,h.atk>h.baseAtk?'#95ffb5':GOLD,42);
  }
  u.cardArt(h,cx-46,y+41,92,116,t,'portrait');
  txt(u,h.shortName||h.name,cx,y+175,21,WHITE,CW-18);
  const extra=[ins.map(v=>v.short).join(' / '),mods&&'强化 · '+mods].filter(Boolean).join('   ');
  if (extra) txt(u,extra,cx,y+200,15,GOLD,CW-14);
  u.rich(desc,cx,y+(extra?225:206),CW-22,16,'#d1d1df',21,extra?4:5);
}
function input(a,d,limit) {
  const at=(px,py)=>{
    const x=px-X,y=py-Y+d.offset;
    if (x<0||y<0||x>=WIDTH||x%STEP>=CW||y%ROW>=CH) return null;
    return d.cards[Math.floor(y/ROW)*4+Math.floor(x/STEP)];
  };
  const move=(x,y)=>{
    const drag=d.drag;
    if (!drag) return;
    if (Math.hypot(x-drag.x,y-drag.y)>9) drag.moved=true;
    if (!drag.moved) return;
    const now=Date.now(),elapsed=Math.max(12,now-drag.lastTime);
    d.velocity=Math.max(-2.4,Math.min(2.4,(drag.lastY-y)/elapsed));
    d.offset=clip(drag.offset+drag.y-y,limit);
    drag.lastTime=now;drag.lastY=y;
  };
  return {
    start(x,y){
      d.velocity=0;d.drag={x,y,offset:d.offset,lastY:y,lastTime:Date.now(),moved:false};
    },
    move,
    cancel(){d.velocity=0;d.drag=null;},
    end(x,y){
      const drag=d.drag;
      if (!drag) return;
      if (y!==drag.lastY) move(x,y);
      d.drag=null;
      if (Date.now()-drag.lastTime>100) d.velocity=0;
      if (!drag.moved && Math.hypot(x-drag.x,y-drag.y)<10) {
        const q=at(x,y);
        if (q) a.info(q.h.shortName||q.h.name,q.detail);
      }
    }
  };
}
module.exports=function deck(a,u,t) {
  const d=a.tmp.deck,r=a.sim.run,b=a.sim.battle;
  if (!d) return;
  const lists={roster:r.roster,relics:r.relics||[],draw:b?.drawPile||[],discard:b?.discardPile||[],exile:b?.exhaustPile||[]};
  const kind=d.kind,pile=kind!=='roster'&&kind!=='relics';
  if (!d.cards) {
    d.cards=content(a,kind,lists[kind]);d.offset=0;d.velocity=0;d.last=t;
  }
  const close=()=>{a.tmp.deck=null;a.sfx('tap');};
  u.block();
  u.rect(0,0,1280,720,'rgba(4,5,13,.79)');
  u.hit(0,0,1280,720,close);
  const v=u.view,left=Math.max(46,v.left),sx=(Math.min(1234,v.right)-left)/1188,dx=left-46*sx;
  u.group(dx,0,()=>panel(a,u,t,d,lists,kind,pile,close,(v.topEnd-dx)/sx),sx);
};
function panel(a,u,t,d,lists,kind,pile,close,end) {
  const r=a.sim.run,HEIGHT=Math.min(504,u.view.bottom-Y-31);
  u.rect(46,24,1188,HEIGHT+168,'#11101a','#92754b',2);
  u.rect(51,29,1178,HEIGHT+158,'#10111c','#453727',1);
  u.hit(46,24,1188,HEIGHT+168,()=>{});
  txt(u,TITLE[kind],76,66,27,GOLD,240,'left');
  u.group(Math.min(0,end-1213),0,()=>{
    u.rect(1099,43,104,44,'#15141e','#635745',1);
    txt(u,'关闭',1151,65,20,WHITE);
    u.hit(1089,36,124,58,close);
    if (!pile && a.gallery) {
      txt(u,'全卡池图鉴',963,65,18,PALE,135);
      u.hit(880,36,166,57,()=>a.gallery());
    }
  });
  u.line(74,94,1205,94,'#514336',1);
  const tabs=pile?['draw','discard',...(lists.exile.length?['exile']:[])]:['roster','relics'];
  tabs.forEach((id,i)=>{
    const x=75+i*155,active=kind===id;
    u.rect(x,104,149,42,active?'#dfbe7f':'#211f2c');
    txt(u,TITLE[id]+' ('+lists[id].length+')',x+74,125,18,active?'#21191a':PALE,140);
    u.hit(x,100,149,50,()=>{if (!active) {a.tmp.deck={kind:id};a.sfx('tap');}});
  });
  const levels=r.slotLevels||{};
  const note=pile?NOTES[kind]:'主将 '+r.hero.name+'    ·    战位强化  '+['slot1','slot2','slot3','hand'].map((key,i)=>
    (i===3?'手牌':(i+1)+'号')+' Lv.'+(levels[key]||1)).join('  /  ');
  const noteEnd=u.view.capBottom>114?Math.min(1196,end):1196;
  txt(u,note,noteEnd,125,17,PALE,noteEnd-106-tabs.length*155,'right');
  if (!d.cards.length) {txt(u,EMPTY[kind],640,374,23,PALE,1000);return;}
  const total=Math.ceil(d.cards.length/4)*ROW-14,limit=Math.max(0,total-HEIGHT),dt=clip(t-d.last,50);
  d.last=t;
  d.offset=clip(d.offset,limit);
  if (!d.drag && Math.abs(d.velocity)>.012) {
    d.offset=clip(d.offset+d.velocity*dt,limit);
    d.velocity*=Math.exp(-dt/175);
  }
  const g=u.ctx;
  g.save();g.beginPath();g.rect(X-2,Y,WIDTH+4,HEIGHT);g.clip();
  d.cards.forEach((q,i)=>{
    const y=Y+Math.floor(i/4)*ROW-Math.round(d.offset);
    if (y<Y+HEIGHT && y+CH>Y) card(u,q,X+i%4*STEP,y,t);
  });
  g.restore();
  u.drag(X,Y,WIDTH,HEIGHT,input(a,d,limit));
  if (limit) {
    const h=Math.max(42,HEIGHT*HEIGHT/total);
    u.rect(1209,Y,5,HEIGHT,'#322f3a');
    u.rect(1209,Y+(HEIGHT-h)*d.offset/limit,5,h,'#c9a96d');
    const slide=(_,y)=>{d.velocity=0;d.offset=clip((y-Y-h/2)*limit/(HEIGHT-h),limit);};
    u.drag(1198,Y,32,HEIGHT,{start:slide,move:slide,end:slide,cancel(){}});
  }
}
