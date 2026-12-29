'use strict';

// 原 H5 的酒馆坐标在 1280 × 720 舞台上。桥面在 y=336，柜台占下半屏。
// SimRun 维护经济和队伍。卡包随局保存，翻牌动效、滚动位置和提示浮层只留在 a.tmp。
const GOLD='#f4cc85', BONE='#f5ecd7', MINT='#8ee7be', PALE='#c6bbc3', ROSE='#ff918b';
const INK='#08070e', EDGE='#816944';
const TIER={C:'#c4ccde',B:'#79d2ff',A:'#c99cff',S:'#ffd36b',SSS:'#ff6b8b'};
const SLOT={weapon:'兵纹',soul:'魂印',scroll:'秘卷'};
const clean=v=>String(v||'').replace(/[\uE000\uE001]/g,'').replace(/<[^>]+>/g,'');
const nameOf=x=>x.shortName || (x.slot && x.short) || x.name;
const runes=(D,h)=>[h.weaponRune,h.soulSeal].filter(Boolean).map(id=>D.getInscription(id)).filter(Boolean);
const theme=(D,h)=>D.themeOf(h.customTheme||h.theme);
const packOf=(D,p)=>D.PACKS.find(x=>x.id===p.packId);
const canAd=a=>!a.sim.run.isTutorial && a.sim.run.adRerollLeft>0 && a.hasAd();
const choices=p=>p.instances||p.picks||[];
const cap=(v,min,max)=>Math.max(min,Math.min(max,v));
const mid=(u,s,x,y,size=17,color=BONE,w)=>u.text(s,x,y,size,color,'center',false,w);
function poly(c,color,points){
  c.fillStyle=color;c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();c.fill();
}
function diamond(u,x,y,d,color) {
  poly(u.ctx,color,[[x,y-d],[x+d,y],[x,y+d],[x-d,y]]);
}
function fade(u,x,y,w,h,colors,horizontal=false){
  const g=u.ctx.createLinearGradient(x,y,horizontal?x+w:x,horizontal?y:y+h);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  u.rect(x,y,w,h,g);
}
function glow(u,x,y,r,color){
  const g=u.ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');
  u.rect(x-r,y-r,2*r,2*r,g);
}
function ellipse(u,x,y,w,h,fill,stroke){
  const c=u.ctx;
  c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.lineWidth=1;c.strokeStyle=stroke;c.stroke();}
}
function frame(u,x,y,w,h,fill='#181720',edge=EDGE){
  u.rect(x,y,w,h,INK);
  u.rect(x+3,y+3,w-6,h-6,fill,edge,1);
  u.rect(x+4,y+4,w-8,2,'rgba(255,228,178,.16)');
}
function key(u,x,y,w,h,label,fn,kind='dim',size=17){
  const colors={dim:['#161420','#756043',BONE],warm:['#2b2120','#c29354',GOLD],
    red:['#8d2230','#ffab9a',BONE],gold:['#efc176','#fff1b9','#221421'],off:['#211d24','#514754','#a0999e']};
  const [fill,rim,fg]=colors[fn?kind:'off'];
  u.rect(x,y,w,h,fill,rim,1);
  u.rect(x+1,y+1,w-2,2,'rgba(255,240,196,.11)');
  mid(u,label,x+w/2,y+h/2+1,size,fg,w-12);
  u.hit(x,y,w,h,fn);
}
function save(a,msg) {
  a.tmp.inspectKey=null;
  a.tmp.jump=a.tmp.shopClock;
  a.save();
  a.sfx('buy');
  if(msg) a.toast(msg);
}
function toggle(a,id){
  a.tmp.inspectKey=a.tmp.inspectKey===id?null:id;
  a.tmp.tag=null;
}
function live(a,h){
  return (a.G.FX&&a.G.FX.statusText(h,a.sim.battle))||h.short||'';
}
function sight(a){
  const s=a.sim,r=s.run,D=s.D,enemy=D.getStageEncounter(r.wave,r.stage,r.encounterSeq);
  const asc=s.getAscension(r.ascension||0),train=r.isTutorial&&r.wave===1;
  const traits=train?[]:enemy.traits||[],moves=train?['prep','heavy']:enemy.cycle;
  const advice=[['dodge','低攻先破闪避'],['execute','先回血防处决'],['armor','单次重击破铁皮'],['siege','尽量上满三人'],
    ['weak','留盾防反击'],['thorns','少打多段防反刺'],['mark','高守站点名位'],['channel','读条时集中打'],['charge','蓄力时集中打'],
    ['mirror','扰阵时反着排'],['multi','多带高守挡连斩'],['sweep','少留手防横扫'],['shield','魔盾出现先破盾'],['drain','护盾能防吸血']]
    .find(([v])=>traits.includes(v)||moves.includes(v));
  return {enemy,traits,moves,asc,hp:Math.round(enemy.maxHp*asc.hpMult),
    hit:D.enemyHitBase({...enemy,heavyDmg:Math.round(enemy.heavyDmg*asc.dmgMult)},r.wave),
    bounty:Math.max(1,enemy.reward+(r.hero.rewardDelta||0)),hint:advice?advice[1]:'查看出招顺序'};
}
function landscape(a,u,t,b) {
  const r=a.sim.run,c=u.ctx,view=u.view;
  c.save();c.imageSmoothingEnabled=false;
  u.rect(0,0,1280,720,INK);
  c.save();c.translate(0,336-u.floor(r.wave));u.bg(r.wave);c.restore();
  glow(u,330,320,460,'rgba(255,170,90,.14)');
  const enemy=b.enemy, out=enemy.isOutpost;
  glow(u,1092,236,210+10*Math.sin(t/760),r.wave>=7?'rgba(224,77,197,.3)':'rgba(255,146,66,.2)');
  fade(u,view.x,view.y,view.w,118-view.y,['rgba(5,4,13,.94)','rgba(5,5,11,.67)','rgba(6,5,10,0)']);
  const team=r.roster.slice(0,10).map((h,i)=>({h,i,x:(i<5?88:143)+i%5*110,y:i<5?344:320}));
  for(const {x,y} of team)ellipse(u,x,y+2,25,6,'rgba(4,4,8,.55)');
  ellipse(u,1092,338,out?46:62,9,'rgba(4,4,8,.55)');
  const elapsed=t-(a.tmp.jump==null?-1000:a.tmp.jump);
  for(const {h,i,x,y} of team.sort((p,q)=>p.y-q.y)){
    const hop=elapsed<700?Math.abs(Math.sin(elapsed*.009+i*.7))*8:0;
    const hh=unitHeight(u,h.unitId,'team');
    u.unit(h.unitId,x,y-hop,hh,'idle',false,t+i*470,i<5?1:.92,160);
    const touchLeft=Math.max(x-47,view.left);
    if(touchLeft<x+47)u.hit(touchLeft,y-(i<5?62:112),x+47-touchLeft,i<5?70:76,()=>{
      a.tmp.inspectKey=null;a.tmp.tag={x,i,until:a.tmp.shopClock+2200};
    });
  }
  const roar=t-(a.tmp.roar==null?-1200:a.tmp.roar);
  const id=enemy.artUnitId||enemy.unitId;
  u.unit(id,1092,338,unitHeight(u,id,out?'outpost':'boss'),roar<780?'attack':'idle',true,roar<780?roar:t,1,285);
  fade(u,view.x,350,view.w,63,['rgba(6,6,12,.07)','rgba(7,6,15,.84)','#0a0712']);
  c.restore();
  const tag=a.tmp.tag;
  if(tag&&tag.until>t&&r.roster[tag.i]){
    const h=r.roster[tag.i],x=cap(tag.x-110,Math.max(12,view.left),410);
    frame(u,x,156,214,58,'#12111bfd',TIER[h.tier]);
    u.cardArt(h,x+6,161,40,48,t);
    mid(u,nameOf(h),x+105,185,17,BONE,110);
    u.stat('atk',x+171,184,16);mid(u,h.atk,x+193,185,16,GOLD,32);
  }
  if(r.roster.length>10)mid(u,'+'+(r.roster.length-10),609,336,16,GOLD);
}
function unitHeight(u,id,type){
  const height=u.idleHeight&&u.idleHeight(id);
  if(!height)return type==='team'?90:type==='outpost'?115:157;
  if(type==='team')return height*2;
  return height*((type==='outpost'?height<=46:height<88)?3:2);
}
function leader(a,u){
  const r=a.sim.run,h=r.hero;
  u.rect(16,10,104,104,INK,'#c8a46b',1);
  const im=u.image(h.portrait);
  if(im&&im.width) {
    const d=Math.min(im.width,im.height),[fx,fy]=(h.avatarPos||'50% 22%').split(' ').map(v=>parseFloat(v)/100);
    u.ctx.drawImage(im,(im.width-d)*fx,(im.height-d)*fy,d,d,17,11,102,102);
  }
  fade(u,17,65,102,48,['rgba(6,5,10,0)','rgba(6,4,9,.95)']);
  mid(u,h.name,68,100,15,BONE,98);
  u.rect(97,11,22,21,'rgba(6,4,11,.9)',EDGE,1);
  mid(u,['I','II','III'][Math.min(2,(h.evoTier||1)-1)],108,22,15,GOLD);
  u.hit(15,10,105,105,()=>toggle(a,'leader'));
  u.text('第 '+r.wave+' / '+r.maxWaves+' 章  ·  '+(r.stage==='outpost'?'前哨前':'首领前'),133,40,15,BONE,'left',false,167);
  for(let j=1;j<=r.maxWaves;j++){
    const x=296+15*j;
    if(j===r.wave)glow(u,x,40,19,'rgba(255,226,158,.5)');
    diamond(u,x,40,j===r.maxWaves?10:7,j<=r.wave?'#ffe4a8':j===r.maxWaves?'#ac354a':'#6a5b4b');
    if(j>r.wave)diamond(u,x,40,j===r.maxWaves?8:5,'#161924');
  }
  u.panel(134,78,183,30,'rgba(28,18,16,.94)','#795b3b',4);
  u.text('小队 '+r.roster.length+' 人',146,94,15,BONE);
  u.text('查看名册 →',306,94,13,GOLD,'right');
  u.hit(130,69,194,49,()=>a.inspect());
}
function ledger(a,u){
  const s=a.sim,r=s.run,h=r.hero,D=s.D;
  const lead=Math.max(0,u.view.left-15),start=438+lead,end=Math.min(1263,u.view.topEnd);
  u.group(lead,0,()=>leader(a,u));
  // 窄屏把金币放到名册右侧，给秘宝和菜单留足点击空间。
  const compact=end-start<700,last=end-(compact?218:296);
  const n=r.maxRelicSlots,size=Math.min(74,Math.floor((Math.min(468,last-start)-6*(n-1))/n)),w=size*n+6*(n-1);
  const first=cap(702-w/2,start,last-w);
  for(let i=0;i<n;i++){
    const x=first+i*(size+6),z=r.relics[i],active=z&&a.tmp.inspectKey==='owned:'+z.uid;
    u.rect(x,10,size,size,'rgba(14,11,22,.68)',active?GOLD:z?TIER[z.tier]:'#655343',active?2:1);
    if(z){
      u.icon(z.id,x+.1*size,10+.1*size,.8*size);
      const stat=live(a,z);
      if(/[+×%/]/.test(stat)&&stat.length<=6){
        u.rect(x+1,size-9,size-2,18,'rgba(6,4,12,.86)');
        mid(u,stat,x+size*.5,size,14,GOLD,size-4);
      }
      u.hit(x,10,size,size,()=>toggle(a,'owned:'+z.uid));
    } else mid(u,String(i+1),x+size/2,11+size/2,16,'#705b43');
  }
  u.group(compact?340+lead-977:end-1263,compact?53:0,()=>{
    u.coin(992,40,19);u.text(r.gold+'G',1009,41,20,GOLD,'left',false,43);
    u.hit(977,16,77,50,()=>{
      const z=D.interestOf(r.gold,h,s.hasContract('c_compound_ledger'));
      a.info('金币与利息','战斗胜利时每持有 5G 可获 1G 利息，上限 '+z.cap+'G。当前余额利息 '+z.amount+'G。');
    });
  });
  const labels=['图鉴',a.state.sound===false?'静音':'音效','重开','首页'];
  const funcs=[()=>a.gallery(),()=>{a.state.sound=!a.state.sound;a.audio();a.save();},
    ()=>r.isTutorial?a.home():a.restart(),()=>a.home()];
  labels.forEach((label,i)=>{
    const x=end-208+52*i;
    u.rect(x,17,52,46,'rgba(16,14,23,.92)','#716047',1);
    mid(u,label,x+26,40,17);
    u.hit(x,17,52,46,funcs[i]);
  });
  return {lead,first,size};
}
function versus(a,u,t,b){
  const s=a.sim,r=s.run,e=b.enemy,out=e.isOutpost;
  const skip=out&&!r.isTutorial&&s.D.SKIP_TAGS.find(z=>z.id===r.nextSkipTagId);
  const x=642,y=100,w=290,h=110;
  frame(u,x,y,w,h,'rgba(19,17,29,.96)','#6f5645');
  fade(u,x+6,y+6,w-12,h-12,['rgba(69,53,50,.41)','rgba(9,9,19,.65)']);
  u.rect(x+6,y+6,w-12,h-12,null,'#826849',1);
  u.text('第 '+r.wave+' 章 · '+(out?'前哨':'首领')+(b.asc.lv?' · 进阶'+b.asc.lv:''),657,124,14,BONE);
  u.rect(846,113,70,20,'#1e1813',EDGE,1);
  mid(u,'赏金 +'+b.bounty+'G',881,124,13,GOLD,66);
  u.text(e.name,657,157,24,BONE,'left',false,141);
  u.text(b.hint+' ›',915,161,14,'#b8b2c3','right',false,111);
  u.rect(658,179,258,24,INK);
  fade(u,662,183,250,16,['#d94958','#b82e40','#972638']);
  u.text(b.hp.toLocaleString()+' HP',668,192,14,BONE);
  u.text('首击基数 '+b.hit,907,192,13,BONE,'right');
  const info=()=>{a.tmp.roar=a.tmp.shopClock;toggle(a,'boss');};
  const touchTop=Math.max(114,u.view.capBottom);
  u.hit(x,y,w,h,info);u.hit(948,touchTop,Math.min(1253,u.view.right)-948,348-touchTop,info);
  const by=y+h+2;
  frame(u,x,by,w,46,'#902231','#ffb4ac');
  mid(u,out?'出 战':'挑 战 首 领',789,by+23,24);
  mid(u,'→',877,by+23,24,GOLD);
  u.hit(x,by,w,46,()=>a.launch());
  if(skip){
    frame(u,x,by+48,w,64,'#181522',skip.color);
    mid(u,'跳过前哨 · '+(skip.id==='tag_cash'?'领钱备战':'直战首领'),787,by+67,17,BONE);
    mid(u,'奖励 '+skip.short,787,by+92,15,skip.color);
    u.hit(x,by+48,w,64,()=>{a.tmp.inspectKey=null;a.skip();});
  }
}


// 柜台原图、价格木牌和三种烫金封套。每种封套的形状对应 dist 里的 packEmblemSvg。
function foil(u,z){
  const c=u.ctx,hero=z.kind==='hero',up=z.kind==='upgrade',big=z.size==='big';
  const W=big?106:94,H=big?140:132,colors=hero?['#932838','#59121f','#2b0a10']:up?['#26854a','#154326','#092315']:['#6c44a4','#412178','#190a36'];
  u.rect(-W/2,-H/2+6,W,H,'rgba(7,3,13,.65)');
  fade(u,-W/2,-H/2+7,W,H-14,colors);
  u.rect(-W/2+1,-H/2+6,W-2,H-12,null,'rgba(231,188,122,.54)',1);
  c.save();c.beginPath();c.rect(-W/2,-H/2+7,W,H-14);c.clip();
  for(let k=-130;k<129;k+=20){
    u.line(k-70,-70,k+70,70,'rgba(237,180,142,.08)',1);
    u.line(k-70,70,k+70,-70,'rgba(252,224,176,.055)',3);
  }
  fade(u,-W/2,-H/2,W,H,['rgba(0,0,0,.4)','rgba(245,233,205,.06)','rgba(22,2,2,.32)'],true);
  c.restore();
  for(const sign of [-1,1]){
    const y=sign*(H/2-8);
    u.rect(-W/2,sign>0?y:y-5,W,5,'#bd8c53');
    for(let k=0;k<W-1;k+=6){
      const x=k-W/2;
      poly(c,'#eac588',[[x,y],[x,y+5*sign],[x+2,y+8*sign],[x+5,y+5*sign],[x+5,y]]);
      u.rect(x+1,sign>0?y:y-6,2,6,'#fff1c6');
    }
    for(let x=9-W/2;x<W/2-8;x+=5) u.rect(x,y-sign*6,3,1,'rgba(255,231,155,.45)');
  }
  ellipse(u,0,0,30,30,null,'rgba(237,211,167,.23)');
  ellipse(u,0,0,24,24,'rgba(11,6,14,.67)',up?'#72c18b':'#ba915a');
  if(hero){
    for(const dir of [-1,1]){
      c.save();c.rotate(dir*.31);
      u.rect(-11+dir*4,-18,22,33,'#2c0b12','#d4ae68',1);c.restore();
    }
    u.rect(-12,-22,24,36,'#e5bd70',INK,1);
    u.rect(-10,-20,20,32,'#3a0d16','#fff0c2',1);
    poly(c,'#ffe7a8',[[0,-16],[2,-7],[10,-4],[2,-1],[0,8],[-2,-1],[-10,-4],[-2,-7]]);
  } else if(up) {
    poly(c,'#d6ffe0',[[0,-24],[18,-5],[8,-5],[8,21],[-8,21],[-8,-5],[-18,-5]]);
    poly(c,'#3e8c51',[[0,-22],[15,-6],[7,-6],[7,19],[-7,19],[-7,-6],[-15,-6]]);
    poly(c,'#7ef28a',[[0,-17],[10,-6],[4,-6],[4,15],[-4,15],[-4,-6],[-10,-6]]);
  } else {
    [[21,28,'#a0855f'],[20,27,'#24143e'],[17,23,'#fff0c2'],[16,21,'#8257d9'],[11,17,'#231048'],[5,10,'#e8c77e']].forEach(([w,h,c1])=>{
      poly(c,c1,[[0,-h],[w,0],[0,h],[-w,0]]);
    });
  }
  ellipse(u,0,hero?-4:0,2,2,'#ffffeb');
}
function crest(u,z,t){
  const c=u.ctx;
  glow(u,0,0,76,z.color+'88');
  for(let j=0;j<14;j++){
    const y=53-(j*17+t*.027)%106;
    diamond(u,46*Math.cos(j*27),y,1+j%2,z.color);
  }
  const slot=z.id==='hand'?'hand':z.id.slice(-1);
  c.imageSmoothingEnabled=false;
  u.img('assets/icons/slot_upgrade_'+slot+'.png',-46,-52+3*Math.cos(t/510),92,92,'contain');
}
function lock(u){
  const c=u.ctx;
  diamond(u,0,-26,21,'#94754b');diamond(u,0,-26,18,'#211a21');
  c.beginPath();c.arc(0,-30,6,Math.PI,2*Math.PI);
  c.strokeStyle='#c1ad89';c.lineWidth=2;c.stroke();
  u.rect(-9,-29,18,13,'#211a21','#c1ad89',2);
  diamond(u,0,-22,2,'#c1ad89');
}
function costTag(u,cx,amount,sold,poor,signed){
  const y=652;
  if(sold){
    u.rect(cx-41,y,82,30,'#2d2932');
    mid(u,signed?'已签订':'已购',cx,y+15,15,'#bab1aa');
    return;
  }
  const colors=poor?['#583844','#412433']:amount?['#ffe6a0','#eab55d']:['#bcf5cd','#7ddab2'];
  fade(u,cx-32,y,64,30,colors);
  fade(u,cx-38,y+5,76,20,colors);
  u.rect(cx-32,y+28,64,2,poor?'#2c1a23':'#9f682e');
  if(amount){
    u.coin(cx-8,667,14);mid(u,String(amount),cx+10,668,19,poor?'#ffc3ad':'#2f1a13');
  } else mid(u,'免费',cx,667,17,'#153728');
}
function saleSpecs(a){
  const s=a.sim,r=s.run,D=s.D,shop=s.shop;
  const goods=shop.goodsOffers.map((o,i)=>{
    const slot=o.kind==='slot',z=o.tpl,mod=slot&&D.getSlotModById(o.modId);
    const count=z.requiresSource&&s.E.countThemeSources(r.roster,r.hero,z.requiresSource);
    const tag=z.requiresSource==='poison'?'挂毒':'挂冰';
    const source=z.requiresSource?(count?tag+'源 '+count:'缺'+tag):'';
    const lv=r.slotLevels[o.slotId]||1,theme=D.themeOf(z.theme||'core');
    return {id:'goods:'+i,i,kind:slot?'slot':'relic',z,o,title:mod?z.name+' · '+mod.name:nameOf(z),
      caption:slot?'站位强化  Lv.'+lv+' → '+(lv+1):theme.short,source,color:slot?z.color:theme.color,
      cost:s.getGoodsOfferCost(o),desc:(mod||z).desc,action:slot?'确认强化':'确认购入'};
  });
  const packs=shop.packOffers.map((o,i)=>{
    const z=packOf(D,o),n=((o.contents&&(o.contents.instances||o.contents.pickIds))||[]).length||z.count;
    const desc=z.kind==='hero'?'招募 1 名队员加入牌组，有机会自带兵纹或魂印。':z.kind==='upgrade'?'永久强化 1 名队员。':
      z.size==='big'?'用兵纹、魂印或秘卷强化小队，首张保底 S 或 SSS 阶。':'通过铭文强化队员或调整牌组。';
    return {id:'pack:'+i,i,kind:'pack',z,o,title:z.name,caption:n+' 选 1',color:z.kind==='upgrade'?'#95ecaa':z.kind==='hero'?GOLD:'#ceaaf6',
      cost:s.getPackCost(z,o),desc,action:o.free?'免费开启':'开包'};
  });
  const o=shop.contractOffer,z=o&&o.tpl;
  const contract=z?{id:'contract',kind:'contract',z,o,title:z.name,caption:z.short,color:z.color,cost:z.cost,desc:z.desc,action:'签订契约'}:
    {id:'locked',kind:'lock',o:{},title:r.contracts.length===D.CONTRACTS.length?'全部契约生效中':r.contracts.length?'生效中的契约':'永久经济契约',
      caption:r.contracts.length?'已签 '+r.contracts.length+' 份':'首领契约  整局增益',color:'#dcb584'};
  const gw=(1206-9)*goods.length/(goods.length+4);
  const step=(gw+9)/goods.length,step2=(1206-gw)/4.2;
  return [...goods,...packs,contract].map((item,i)=>{
    const first=i<goods.length;
    const x=37+(first?i*step:gw+9+(i-goods.length)*step2);
    const w=first?step-9:i===goods.length+packs.length?1243-x:step2-9;
    return {...item,x,w,cx:x+w/2};
  });
}
function inspectExtra(a,v){
  const s=a.sim,D=s.D,r=s.run,z=v.z,rows=[];
  if(v.kind==='slot'){
    const summary=D.formatSlotModsSummary(r.slotMods,z.id,r.slotLevels[z.id]||1);
    rows.push(summary?'当前已叠加 '+summary:'永久绑定于'+z.name+'，每回合稳定触发');
  }else if(v.kind==='pack'){
    if(!v.cost)rows.push('本包可免费开启');
    else if(z.kind==='hero'){
      const opening=r.wave===1&&r.lastClearedStage==='outpost'&&r.activeThemes.every(k=>v.o.contents.instances.some(h=>h.theme===k));
      rows.push((opening?'本包每派至少 1 名':'本局流派')+' · '+r.activeThemes.map(id=>D.themeOf(id).short).join(' / '));
    }else if(z.kind==='upgrade')rows.push('先选 1 个强化，再选 1 名队员。强化可叠加，不占铭文槽。');
    else rows.push(r.hero.inscriptionDiscount?'英雄铭文折扣 '+z.cost+'G → '+v.cost+'G':'先选铭文或秘卷，再按提示选择目标。');
  }else if(v.kind==='contract')rows.push('本契约可在后续首领商店持续保留，直到签下。');
  else if(v.kind==='relic'){
    const need=relicNeed(z);
    if(need){
      const names=[...new Set(r.roster.filter(h=>effects(a,h).some(need[1])).map(nameOf))];
      rows.push(names.length?'队员'+need[0]+' · '+names.slice(0,2).join('、')+(names.length>2?'等':''):'当前队员的技能里没有'+need[0]+'，留意其他来源。');
    }
    if(v.o.halfPrice)rows.push('半价券生效 '+z.cost+'G → '+v.cost+'G');
    if(v.source)rows.push('队员、兵纹与主将的来源 · '+v.source);
    if(r.relics.length>=r.maxRelicSlots)rows.push('秘宝栏已满，点顶部秘宝可出售腾位。');
  }
  if(v.cost&&r.gold>=v.cost&&!r.isTutorial&&!blocked(a,v)){
    const left=r.gold-v.cost,ledger=s.hasContract('c_compound_ledger');
    const now=D.interestOf(left,r.hero,ledger||z.id==='c_compound_ledger').amount;
    const delta=now-D.interestOf(r.gold,r.hero,ledger).amount;
    rows.push('买后余 '+left+'G · 按此余额利息 '+now+'G'+(delta?'（'+(delta>0?'+':'')+delta+'G）':''));
  }
  return rows;
}
function blocked(a,v){
  const r=a.sim.run;
  if(v.kind==='relic'&&r.relics.length>=r.maxRelicSlots)return '秘宝栏已满';
  return v.cost>r.gold?'金币不足 · 需 '+v.cost+'G':'';
}
function buy(a,v){
  const s=a.sim;
  if(a.state.pack||v.o.sold)return;
  const reason=blocked(a,v);
  if(reason)return a.toast(reason);
  if(v.kind==='pack'){
    const result=s.openPack(v.i);
    if(!result)return;
    a.state.pack=Object.assign({packId:v.o.packId,sealed:true},result);
    Object.assign(a.tmp,{choice:0,aim:null,anim:null});
    save(a);return;
  }
  if(v.kind==='relic')v.o.tpl=s.D.RELICS.find(z=>z.id===v.z.id)||v.z;
  const ok=v.kind==='contract'?s.buyContract():s.buyGoodsOffer(v.i);
  if(ok)save(a,(v.kind==='contract'?'已签订 ':'已获得 ')+v.title);
}
function display(a,u,t,v){
  const s=a.sim,r=s.run,c=u.ctx,{o,z,cx,x,w}=v,on=a.tmp.inspectKey===v.id;
  const locked=v.kind==='lock',sold=o.sold,poor=v.cost>r.gold;
  ellipse(u,cx,542,w*.42,11,'rgba(8,4,14,.66)');
  c.save();
  c.translate(cx,on?471:480);
  c.globalAlpha*=sold ? .31 : poor ? .72 : 1;
  if(v.kind==='relic'){
    c.rotate(on?0:v.i%2 ? .05 : -.052);
    u.rect(-51,-66,102,136,INK);
    u.cardArt(z,-50,-65,100,130,t);
    if(o.halfPrice){u.rect(-52,-57,41,20,'#97333b');mid(u,'半价',-32,-47,15,GOLD);}
  } else if(v.kind==='slot')crest(u,z,t);
  else if(v.kind==='pack'){
    c.rotate(on?0:[-.032,.012,.030][v.i]);foil(u,z);
  } else if(locked)lock(u);
  else u.img(z.icon,-47,-56,94,94,'contain');
  c.restore();
  if(locked){
    const names=r.contracts.map(k=>s.D.CONTRACTS.find(q=>q.id===k)).filter(Boolean).map(q=>q.name);
    const lines=names.length?[names.slice(0,2).join(' · '),names.slice(2).join(' · ')]:['每章一份，整局生效','未购买可留到下章'];
    u.rect(cx-w*.41,496,w*.82,47,'rgba(16,7,16,.84)');
    lines.forEach((line,i)=>mid(u,line,cx,510+i*20,14,BONE,w*.8));
  }else if(v.kind==='contract'){
    u.rect(cx-65,524,130,22,'rgba(23,13,23,.95)');
    mid(u,'首领契约 · 整局生效',cx,535,13,GOLD,120);
  }
  // 先吃掉商品与木牌之间的空隙，仅在底部安全区很高时压缩木牌。
  const dy=Math.min(0,u.view.bottom-694),sy=Math.min(1,(692+dy-556)/110);
  c.save();c.translate(0,dy+692*(1-sy));c.scale(1,sy);
  frame(u,x,582,w,110,'#241b22',on?GOLD:'#876343');
  fade(u,x+4,587,w-8,101,['#312329','#211a22','#15131d']);
  for(const px of [x+9,x+w-13]){
    u.rect(px,591,4,6,'#a97a49');u.rect(px,591,4,1,GOLD);
  }
  const titleColor=sold?'#bbb1aa':BONE;
  mid(u,v.title,cx,605,18,titleColor,w-21);
  if(v.kind==='relic'){
    const tx=cx-(v.source?55:27);
    u.rect(tx,624,20,18,TIER[z.tier]);mid(u,z.tier,tx+10,633,14,INK,18);
    u.text(v.caption,tx+23,633,14,v.color);
    if(v.source){
      u.rect(tx+56,624,60,18,'#0e281e','#5b8d60',1);
      mid(u,v.source,tx+86,633,13,v.source[0]==='缺'?ROSE:'#94e69b',57);
    }
  } else mid(u,v.caption,cx,633,v.kind==='slot'?14:15,v.color,w-14);
  if(locked){
    u.rect(cx-62,655,124,24,'#29242a');
    mid(u,r.contracts.length===s.D.CONTRACTS.length?'已签满':'击败首领后刷新',cx,667,15,PALE);
  } else costTag(u,cx,v.cost,sold,poor,v.kind==='contract');
  c.restore();
  if(!sold)u.hit(x,409,w,285+dy,()=>{
    if(locked)return a.info('首领契约',r.contracts.length?s.D.CONTRACTS.filter(z=>r.contracts.includes(z.id)).map(z=>z.name+'\n'+z.desc).join('\n\n'):'击败首领后可签订一份契约。未购买可留到下章。');
    if(a.tmp.inspectKey===v.id)buy(a,v);
    else toggle(a,v.id);
  });
}
function refresh(a,u){
  const s=a.sim,m=s.shop,free=m.freeRerollLeft;
  diamond(u,46,385,11,'#b68350');diamond(u,46,385,8,'#291b1c');diamond(u,46,385,4,GOLD);
  u.text('商 店',64,386,21,GOLD);
  u.line(143,351,206,409,'rgba(195,143,84,.47)',1);
  if(canAd(a))key(u,871,365,256,41,'▶ 看广告刷新 · 与卡包共用 1 次',()=>a.reward(()=>{
    if(a.sim===s&&s.shop===m&&!a.state.pack&&s.adRerollShop())save(a,'货架已换新');
  }),'warm',15);
  const x=free?1136:1146,w=1243-x;
  fade(u,x,365,w,40,['#714e30','#3e251a']);u.rect(x,365,w,40,null,'#c29864',1);
  if(free)mid(u,'免费刷新('+free+')  0G',x+w/2,385,15,BONE,w-6);
  else {u.text('刷新',x+15,385,16,BONE);u.coin(x+61,385,14);mid(u,m.rerollCost,x+80,385,16,GOLD);}
  u.hit(x,363,w,44,()=>{
    if(s.rerollShop())save(a,'货架已换新');else a.toast('金币不足 · 需 '+m.rerollCost+'G');
  });
}


// 招募与搭配提示沿用原版 _recruitNote、_relicNeed。
const effects=(a,h)=>a.G.FX&&a.G.FX.effectsOf(h)||[];
function recruitNote(a,h) {
  const D=a.sim.D;
  const roster = (a.sim.run?.roster || []).filter(c => c && !c.isCurse);
  const effects = c => (a.G.FX&&a.G.FX.effectsOf(c)) || [];
  const own = effects(h);
  const has = action => own.some(e => e.action === action);
  const partner = action => roster.find(c => effects(c).some(e => e.action === action));
  const same = roster.filter(c => c.tplId === h.tplId).length;
  const kin = roster.filter(c => c.theme === h.theme).length;
  const label = same ? `队中已有 ${same} 张同名牌` : h.theme !== 'core'
    ? `${D.themeOf(h.theme).short} · 队中已有 ${kin} 人` : '通用 · 可跨流派';
  let usage = '';
  const routes = {
    u_frz_warden: '换掉叠冰，再让冻结牌出手',
    u_frz_chisel: '先叠冰，再派它冻结敌人',
    u_frz_wisp: '留手，让多段队友叠冰',
    u_poi_plaguerat: '换掉挂毒，留出上阵位',
    u_poi_apothecary: '留手叠毒，上阵补直伤',
    u_disc_recycler: '先换掉高攻牌，再取回来',
    u_disc_maelstrom: '抽牌堆将空时换牌洗牌',
    u_disc_mirror: '把最高攻队友留在手里',
    u_sac_imp: '上阵后连点它更换祭品',
    u_sac_bomber: '上阵后连点切换是否退场',
    u_sac_necro: '先腾空位，再让队友退场',
    u_bld_medic: '留手慢回，急救就上阵',
    u_bld_pact: '把主力放它左边吃双倍',
    u_hnd_bard: '留在手里，试试少派一人',
    u_hnd_ambusher: '留在手里，让主力站1号位',
    u_dic_astro: '把主力放在它左边',
    u_dic_rebound: '抛出反面越多，后劲越足'
  };
  if (routes[h.tplId]) usage = routes[h.tplId];
  else if (own.some(e => e.cond === 'slot==3 && vuln')) {
    const p = partner('易伤');
    usage = p ? `让${p.shortName}先挂易伤` : '先挂易伤，左侧 3 号位收尾';
  } else if (has('毒爆')) {
    const p = partner('挂毒');
    usage = p ? `先让${p.shortName}挂毒` : '先叠毒，再引爆';
  } else if (has('清冰')) usage = '清冰会让敌人恢复行动';
  else if (has('吞噬') && own.some(e => e.action === '吞噬' && e.cond === 'has_left')) usage = '右边放愿意牺牲的队员';
  else if (own.some(e => e.trigger === '被弃')) usage = '换掉这张牌能触发效果';
  else if (own.some(e => e.cond === 'in_hand')) usage = '留在手里也能生效';
  else if (own.some(e => e.cond === 'slot==2')) usage = '优先放在中间的 2 号位';
  else if (own.some(e => e.cond === 'slot==3')) usage = '放左侧 3 号位收尾';
  else if (own.some(e => e.cond === 'slot==1')) usage = '放右侧 1 号位先手';
  else if (has('挂毒') && partner('毒爆')) usage = `给${partner('毒爆').shortName}叠毒`;
  else if (has('叠冰') && partner('冻结')) usage = `帮${partner('冻结').shortName}攒冰霜`;
  else if (has('护盾')) usage = '留意首领来袭回合';
  else if (has('挂毒') && roster.some(c => c.tplId === 'st_app_poison')) usage = '先叠毒，再让沼泽婆添毒';
  else if (has('扣血') && partner('回血')) usage = `配${partner('回血').shortName}补血`;
  else if (has('扣血')) usage = '留意扣血后能否扛住来袭';
  else if (has('回血') && partner('扣血')) usage = `配${partner('扣血').shortName}补血`;
  else if (has('抛币') || has('掷骰')) usage = '看反面预估，留够护盾';
  else if (own.some(e => e.trigger === '自身退场')) usage = partner('吞噬') ? `让${partner('吞噬').shortName}吞掉它` : '找献祭或吞噬队友';
  // 金色行优先解释这名主将与新人的具体配合，第二行仍写队员的操作。
  const hero = a.sim.run?.hero;
  const repeat = has('再动') || has('额外出手');
  let link = '';
  if (!same && !a.sim.run?.isTutorial) switch (hero?.id) {
    case 'hero_01': if (repeat) link = '多次出手攒剑势'; break;
    case 'hero_02': if (has('护盾')) link = '敌人休整时攒盾'; break;
    case 'hero_03': if (own.some(e => e.trigger === '被弃')) link = '多两次换牌机会'; break;
    case 'hero_04': if (has('金币')) link = '为金币雨攒钱'; break;
    case 'hero_05': if (own.some(e => /empty/.test(e.cond))) link = '空位也能让琳恩出手'; break;
    case 'hero_06': if (h.tplId === 'u_core_recruit' && !hero.evoFx?.echoPick) link = '3号出手让2号再动'; break;
    case 'hero_07': if (has('毒爆') || has('吞毒')) link = has('毒爆') ? '开局就有毒可引爆' : '开局就有毒可吞'; break;
    case 'hero_08': if (repeat && !h.weaponRune) link = '多次触发战位兵纹'; break;
    case 'hero_09':
    case 'hero_10': {
      const item = a.sim.run.relics.find(r => {
        const need = relicNeed(r);
        return need && own.some(need[1]);
      });
      if (item) link = `配合${item.shortName || item.name}`;
      break;
    }
    case 'hero_11': if (has('扣血')) link = '红叶强化扣血一击'; break;
    case 'hero_12': if (has('掷运势')) link = '低点可用星骰重掷'; break;
  }
  return [link||label,usage];
}

function relicNeed(tpl) {
  return {
    r_duo_venomknife: ['飞刀', e => e.action === '飞刀'],
    r_duo_iceknife: ['飞刀', e => e.action === '飞刀'],
    r_retrig_scale: ['再动', e => ['再动', '额外出手'].includes(e.action)],
    r_duo_echodice: ['再动', e => ['再动', '额外出手'].includes(e.action)],
    r_disc_double: ['被弃技', e => e.trigger === '被弃'],
    r_duo_oldnew: ['被弃技', e => e.trigger === '被弃'],
    r_vuln_mult: ['易伤', e => e.action === '易伤'],
    r_l2_requiem: ['退场技', e => e.trigger === '自身退场'],
    r_l2_bulwark: ['额外护盾', e => e.action === '护盾']
  }[tpl.id];
}

// 与原版 _rollPackContents(previous) 一致，重抽尽量排除已出现的候选。
// 不再调用 openPack 扣费，广告完成回调之外不消耗重抽次数。
function rerolled(s,p) {
  const D=s.D,r=s.run,pack=packOf(D,p);
  const old=new Set(choices(p).map(x=>x.tplId||x.id)), count=pack.count+(s.hasContract('c_thick_pack')?1:0);
  const next={type:p.type,packId:p.packId};
  if(p.type==='hero'){
    const pool=D.getActiveShopHeroes(r.activeThemes);
    const list=D.rollRecruits(pool.filter(h=>!old.has(h.id)),count,r);
    if(list.length<count) list.push(...D.weightedPick(pool,count-list.length,new Set(list.map(h=>h.id))));
    next.instances=list.map(h=>{
      const unit=D.makeHeroInstance(h);
      if(s.G.random()<(r.hero.bonusHeroInscripRate||.24)){
        const z=D.rollRandomEquipInscription(false);
        if(z) D.equipInscriptionOnHero(unit,z);
      }
      return unit;
    });
  } else if(p.type==='upgrade') {
    next.picks=s.G.shuffle(D.UNIT_UPGRADES).sort((x,y)=>Number(old.has(x.id))-Number(old.has(y.id))).slice(0,count);
  } else {
    const n=count+((r.hero.evoFx||{}).bonusInscripOption||0);
    next.picks=D.rollInscriptionPackIds(r.roster,r.activeThemes,n,pack.size==='big',[],r,old).map(id=>D.getInscription(id)).filter(Boolean);
  }
  return next;
}
function finish(a,message) {
  a.state.pack=null;
  Object.assign(a.tmp,{aim:null,choice:0,anim:null});
  save(a,message);
}
function beginTarget(a,p,z){
  const s=a.sim,r=s.run,D=s.D;
  if(a.state.pack!==p) return;
  if(p.type==='hero'){
    s.pickPackHero(z);
    finish(a,nameOf(z)+' 已加入队伍');
    return;
  }
  if(p.type==='inscription'&&!D.isInscriptionUsable(z,r.roster,r.activeThemes,r)) return a.toast('当前小队暂无适合的目标');
  const dest=z.id==='sc_convert'?r.activeThemes.find(k=>r.roster.some(h=>D.canConvertHeroToTheme(h,k))):null;
  a.tmp.aim={scroll:0,source:null,sel:[],dest,seat:null};
}
// 两步秘卷先选择来源，再挑接收者。仅在最终确认时改变队伍。
const twoStep=z=>z.id==='sc_inherit'||z.id==='sc_rubbing';
const multi=z=>z.id==='sc_drill'||z.id==='sc_dismiss';
const equip=z=>z.slot==='weapon'||z.slot==='soul';
const seatCap=(r,z)=>equip(z)&&r.hero.evoFx&&r.hero.evoFx.slotEngrave;
function seatState(D,r,z,i) {
  const cur=(r.slotRunes||[])[i]||{},key=z.slot==='weapon'?'w':'s';
  const old=seatCap(r,z)<=1?cur.w||cur.s:cur[key];
  return {label:(i+1)+' 号位',old:old&&D.getInscription(old),same:cur[key]===z.id};
}
function targetNotes(D,r,z,m) {
  const sources=z.id==='sc_rubbing'&&m.source==null?new Set(D.getRubbingSources(r.roster)):null;
  return r.roster.map((h,i)=>{
    let stop='',note='',warn=false;
    if(equip(z)) {
      stop=D.inscriptionBlockReason(h,z);
      const old=D.getInscription(z.slot==='weapon'?h.weaponRune:h.soulSeal);
      warn=!!old;
      note=old?'替换 '+old.short:'空'+SLOT[z.slot]+'槽';
    } else if(twoStep(z)){
      const inherit=z.id==='sc_inherit';
      if(m.source==null){
        if(sources&&!sources.has(h)) stop='没有可拓印的铭文';
        warn=inherit;
        note=inherit?'传功后离队':'拓印来源';
      } else if(i===m.source) stop='已选为来源';
      else if(!inherit&&!D.canRubFromTo(r.roster[m.source],h)) stop='无对应空槽';
      else note=inherit?'获得 +'+Math.ceil(r.roster[m.source].atk*D.INS_NUM.inheritPct)+' 攻':'接收拓印';
    } else if(z.id==='sc_convert'){
      if(!D.canConvertHeroToTheme(h,m.dest)) stop='无法转至该流派';
      note='转为'+D.themeOf(m.dest).short+'队员';
    } else if(z.id==='sc_promote'){
      if(!D.canPromoteHero(h)) stop='已至高阶';
      note='晋升至'+D.unitTierLabel(D.PROMOTE_NEXT_TIER[h.tier]);
    } else if(z.id==='sc_fuse'){
      const mate=D.getFusePartner(r.roster,h);
      if(mate) note='合并第 '+(r.roster.indexOf(mate)+1)+' 位 · 攻 '+(h.atk+mate.atk);
      else stop='没有同名队员';
    } else if(z.id==='sc_banish'||z.id==='m_banish'||z.id==='sc_dismiss'){
      note=z.id==='sc_dismiss'?'遣散 +4 G':'驱逐离队'; warn=true;
    } else if(z.id==='sc_drill') note='永久 +'+D.INS_NUM.drillAtk+' 攻';
    else if(z.id==='sc_mirror'||z.id==='m_clone') note='克隆体 +'+D.INS_NUM.mirrorBonusAtk+' 攻';
    else note=z.short;
    return {stop,note,warn};
  });
}
function chooseTarget(a,z,m,i) {
  const r=a.sim.run,D=a.sim.D;
  m.seat=null;
  if(twoStep(z)&&m.source==null) {
    m.source=i;m.scroll=0;m.sel=[];
    return;
  }
  if(!multi(z)) {m.sel=[i];return;}
  if(m.sel.includes(i)){m.sel=m.sel.filter(v=>v!==i);return;}
  const max=z.id==='sc_dismiss'?Math.min(2,r.roster.length-D.MIN_DECK):2;
  if(m.sel.length>=max) return a.toast('最多选 '+max+' 人，再点已选队员可取消');
  m.sel.push(i);
}
function apply(a,p,z,m) {
  if(a.state.pack!==p||a.tmp.aim!==m) return;
  const s=a.sim,r=s.run,D=s.D,selected=m.sel.map(i=>r.roster[i]);
  let h=selected[0],extra=null;
  if(m.seat!=null){
    if(!seatCap(r,z)||seatState(D,r,z,m.seat).same) return;
    h={engraveSlot:m.seat};
  } else if(!h||targetNotes(D,r,z,m)[m.sel[0]].stop) return;
  else if(multi(z)) h=selected;
  else if(twoStep(z)) {extra=h;h=r.roster[m.source];}
  else if(z.id==='sc_convert') extra=m.dest;
  const before=m.seat!=null?(m.seat+1)+' 号位':selected.map(nameOf).join('、');
  const ok=p.type==='upgrade'?s.applyUpgradePick(z,h):s.applyInscription(z,h,extra);
  if(!ok) return a.toast('目标条件有变，请重新选择');
  let result=before+' · 已使用'+nameOf(z);
  if(z.id==='sc_convert'||z.id==='sc_promote') result=before+' → '+nameOf(h);
  if(z.id==='sc_banish'||z.id==='sc_dismiss') result=before+' 已离队';
  finish(a,result);
}


function bubble(a,u,t,b,list,bar){
  const s=a.sim,r=s.run,D=s.D,id=a.tmp.inspectKey;
  if(!id)return;
  const v=list.find(z=>z.id===id),i=r.relics.findIndex(z=>'owned:'+z.uid===id),item=r.relics[i];
  let title,sub,body,extra=[],art,cx,actions=[],above=!!v;
  const close=()=>{a.tmp.inspectKey=null;};
  if(v){
    cx=v.cx;title=v.title;body=v.desc;art=v.kind==='relic'&&v.z;
    sub=art?art.tier+'   '+v.caption:v.kind==='contract'?'首领契约 · 限购 1 次':v.caption;
    extra=inspectExtra(a,v);
    actions=[['取消',close], [blocked(a,v)||v.action+' · '+v.cost+'G',blocked(a,v)?null:()=>buy(a,v),'gold']];
  } else if(item){
    cx=bar.first+i*(bar.size+6)+bar.size/2;
    title=nameOf(item);art=item;sub=item.tier+' · '+theme(D,item).short;body=item.desc;
    if(live(a,item))extra=[live(a,item)];
    const move=d=>{[r.relics[i],r.relics[i+d]]=[r.relics[i+d],r.relics[i]];a.save();};
    if(i>0)actions.push(['← 左移',()=>move(-1)]);
    if(i+1<r.relics.length)actions.push(['右移 →',()=>move(1)]);
    if(!actions.length)actions.push(['关闭',close]);
    const gain=Math.max(2,Math.floor(item.cost/2));
    actions.push(['出售 +'+gain+'G',()=>{if(s.sellRelic(item.uid))save(a,'出售秘宝 +'+gain+'G');},'red']);
  } else if(id==='leader'){
    const h=r.hero;
    cx=205+bar.lead;title=h.name;sub=h.title+' · '+h.skillName;body=h.desc;
    extra=(r.heroEvolutions||[]).map(z=>z.name+'  '+z.desc);
    actions=[['关闭',close]];
  }else if(id==='boss'){
    const e=b.enemy;
    cx=744;title=e.name;sub=e.title+'    '+b.hp+' HP    首击基数 '+b.hit;
    body=b.traits.map(k=>D.ENEMY_TRAITS[k].name+'   '+D.traitText(k,{...e,armor:Math.round((e.armor||0)*b.asc.hpMult)})).join('\n');
    extra=['循环  '+b.moves.map(k=>(D.BOSS_ACTIONS[k]||{}).name||'重击').join(' → ')];
    actions=[['关闭',close]];
  }else return;
  const w=394,x=cap(cx-w/2,Math.max(12,u.view.left),Math.min(1268,u.view.right)-w);
  const bodyLines=body?u.lines(clean(body),w-67,17):[],notes=extra.flatMap(z=>u.lines(clean(z),w-43,15));
  const top=x+w>u.view.topEnd?Math.max(17,u.view.capBottom):17;
  const h=Math.min(above?402-top:385,143+bodyLines.length*22+notes.length*20);
  const y=above?402-h:Math.max(top,id==='boss'?125:id==='leader'?121:97);
  frame(u,x,y,w,h,'#171923','#e6dcc6');
  u.hit(x,y,w,h,()=>{});
  const ax=id==='leader'?68+bar.lead:cx,ay=above?y+h:y;
  if(id!=='boss')for(let j=0;j<6;j++)u.rect(ax-11+j*2,ay+(above?j*2-4:-j*2+2),22-4*j,2,'#e6dcc6');
  if(art)u.cardArt(art,x+15,y+11,50,60,t);
  mid(u,title,x+w/2,y+29,22,BONE,w-128);
  mid(u,sub,x+w/2,y+56,15,GOLD,w-120);
  u.line(x+17,y+75,x+w-17,y+75,'#544844',1);
  const full=143+bodyLines.length*22+notes.length*20>h;
  const bodyMax=Math.min(bodyLines.length,Math.floor((h-142)/22));
  if(bodyMax)u.rich(clean(body),x+w/2,y+94,w-36,17,BONE,22,bodyMax);
  const limit=y+h-62;
  let yy=y+94+22*bodyMax;
  for(const line of notes){if(yy>limit)break;mid(u,line,x+w/2,yy,15,MINT,w-28);yy+=20;}
  if(full){mid(u,'详情',x+w-37,y+30,15,GOLD);u.hit(x+w-71,y,70,55,()=>a.info(title,[sub,body,...extra].join('\n')));}
  const step=(w-18)/actions.length;
  actions.forEach(([label,fn,kind],idx)=>key(u,x+13+step*idx,y+h-56,step-8,44,label,fn,kind,16));
}
function shelf(a,u,t){
  const b=sight(a),list=saleSpecs(a),view=u.view;
  u.hit(0,0,1280,720,()=>{a.tmp.inspectKey=null;a.tmp.tag=null;});
  landscape(a,u,t,b);
  const bar=ledger(a,u);
  versus(a,u,t,b);
  u.ctx.save();u.ctx.imageSmoothingEnabled=false;
  u.img('assets/ui/tavern_counter.png',view.x,360,view.w,view.y+view.h-360,'stretch');
  u.ctx.restore();
  const left=Math.max(37,view.left),sx=(Math.min(1243,view.right)-left)/1206,dx=left-37*sx;
  u.group(dx,0,()=>{
    refresh(a,u);
    for(const v of list)display(a,u,t,v);
  },sx);
  if(sx!==1)for(const v of list)v.cx=dx+sx*v.cx;
  bubble(a,u,t,b,list,bar);
}


function upgradeIcon(u,z,x,y,size){
  const image=u.AceArt.upgrade(z.id);
  u.ctx.save();u.ctx.imageSmoothingEnabled=false;
  u.ctx.drawImage(image,x,y,size,size);
  u.ctx.restore();
}

// 开包流程沿用 packReveal 的封印、发牌、翻开、选择四步。
// 牌面文字独立于动态场景，6、7 张候选整行按比例缩小，长按固定放大。
function velvet(u,target=false){
  const g=u.ctx.createRadialGradient(640,331,10,640,331,710);
  g.addColorStop(0,target?'#1c2231':'#272631');g.addColorStop(1,'#080910');
  u.rect(0,0,1280,720,g);
}
function packHeading(u,pack,n){
  const kind=pack.kind;
  const sub=kind==='hero'?'招募 1 名队员':kind==='upgrade'?'永久强化 1 名队员（可叠加）':'兵纹 / 魂印 / 秘卷';
  const x=pack.name.length*16+31;
  for(const d of [-1,1]){
    const p=640+x*d;
    u.rect(p-4,75,9,3,GOLD);u.rect(p-1,72,3,9,GOLD);
    fade(u,d===1?p+7:p-165,76,158,1,d===1?['#957347','rgba(149,115,71,0)']:['rgba(149,115,71,0)','#957347'],true);
  }
  mid(u,pack.name,640,77,32,BONE);
  mid(u,n+' 选 1  ·  '+sub,640,113,16,'#c6bbae');
}
// 共鸣印在 H5 是内嵌的 16×16 像素图。复用数据层的原始图元，其余铭文均有独立 PNG。
let resonance;
function runeIcon(D,u,z,x,y,size){
  if(z.id!=='s_resonance')return u.icon(z.id,x,y,size);
  if(!resonance){
    resonance=u.canvas(16,16);
    const c=resonance.getContext('2d'),svg=D.renderInscriptionSvg(z);
    const rect=/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)" fill="([^"]+)"/g;
    let m;
    while((m=rect.exec(svg))){c.fillStyle=m[5];c.fillRect(+m[1],+m[2],+m[3],+m[4]);}
  }
  u.ctx.save();u.ctx.imageSmoothingEnabled=false;
  u.ctx.drawImage(resonance,x,y,size,size);u.ctx.restore();
}
function frontHero(a,u,t,z,notes){
  const s=a.sim,D=s.D,h=theme(D,z),tier=D.unitTierLabel(z.tier);
  const text=clean(D.unitDescMarked(z)||z.desc);
  const color=D.unitTierCls(z.tier)==='SSS'?'#ffdaa0':TIER[z.tier]||GOLD;
  u.rect(-2,-2,238,406,'#13131d',INK,3);
  u.cardArt(z,0,0,234,267,t);
  u.rect(10,11,214,33,'rgba(8,7,22,.86)');
  u.text(tier,17,28,17,color);
  u.text(h.short,60,28,17,h.color);
  u.stat('atk',176,28,22);
  u.text(z.atk,218,28,23,'#ffe78c','right',false,34);
  u.rect(179,46,43,23,'rgba(5,12,28,.93)');
  u.stat('def',193,57,19);
  mid(u,D.unitDefOf(z,s.run),212,57,15,'#c5efff',16);
  runes(D,z).forEach((d,j)=>{
    u.rect(16,46+25*j,108,22,'rgba(6,10,22,.92)',d.color,1);
    runeIcon(D,u,d,19,48+25*j,18);
    mid(u,d.chip,80,57+j*25,14,d.color,84);
  });
  fade(u,6,200,222,60,['rgba(4,4,18,0)','rgba(4,4,18,.91)','rgba(4,4,18,.95)']);
  mid(u,nameOf(z),117,237,22,z.tier==='A'?'#e6dbff':BONE,212);
  let size=16,lh=21;
  let lines=u.lines(text,210,size).length;
  while(lines*lh>128&&size>12){size-=1;lh=size+4;lines=u.lines(text,210,size).length;}
  const n=Math.max(1,Math.min(lines,Math.floor(128/lh)));
  u.rich(text,117,335-(n-1)*lh/2,226,size,BONE,lh,Math.floor(130/lh));
  mid(u,notes[0],117,416,16,GOLD,244);
  if(notes[1])mid(u,notes[1],117,437,16,BONE,248);
}
function frontItem(D,u,z){
  const color=z.color||GOLD;
  frame(u,0,0,234,312,'#151420',TIER[z.tier]||color);
  fade(u,6,6,222,160,['#2a2232','#18151f','#151420']);
  u.rect(11,13,30,21,TIER[z.tier]||color);
  mid(u,z.tier,26,24,14,INK,27);
  mid(u,SLOT[z.slot]||'队员强化',117,28,17,color);
  glow(u,117,87,70,color+'43');
  if(z.slot)runeIcon(D,u,z,80,50,74);else upgradeIcon(u,z,81,51,72);
  mid(u,nameOf(z),117,151,22,color,208);
  u.line(18,172,216,172,'#70513f',1);
  const body=clean(z.desc).replace(/^刻入(兵纹|魂印)槽：|^一次性秘卷：/,'');
  const n=u.lines(body,192,16).length;
  const size=n>6?14:16,lh=size+5;
  const visible=Math.min(Math.floor(127/lh),u.lines(body,192,size).length);
  u.rich(body,117,235-(visible-1)*lh/2,208,size,BONE,lh,Math.floor(127/lh));
}
function spark(u,x,y,age,c){
  if(age<0||age>490)return;
  const p=age/490;
  u.ctx.save();u.ctx.globalAlpha*=1-p;
  glow(u,x,y,165,c+'73');
  for(let i=0;i<30;i++){
    const f=i*Math.PI/15,R=(45+145*p)*(1+i%4*.26);
    diamond(u,x+Math.cos(f)*R,y+Math.sin(f)*R+56*p*p,2+i%3,i%2?GOLD:c);
  }
  u.ctx.restore();
}
function sealed(a,u,t,p,anim,pack){
  const c=u.ctx,elapsed=t-anim.start,age=anim.tear==null?-1:t-anim.tear;
  const pull=cap(age/365,0,1),split=cap((age-365)/230,0,1);
  const drop=Math.max(0,1-elapsed/420);
  c.save();c.translate(640+Math.sin(t*.15)*pull*3,372+4*Math.sin(t/500)-drop**2*400);
  c.rotate(-.19*drop);c.scale(1+.08*pull,1+.08*pull);
  glow(u,0,0,266,pack.accent+'3a');
  for(const d of [-1,1]){
    c.save();c.translate(15*split*d,192*split*d);c.rotate(.25*d*split);
    c.beginPath();c.rect(-104,d<0?-159:0,208,159);c.clip();
    c.globalAlpha*=1-split;
    if('filter' in c&&pack.kind!=='hero')c.filter=pack.kind==='upgrade'?'hue-rotate(145deg)':'hue-rotate(-65deg)';
    u.img('assets/ui/pack_royal_seal.png',-102,-158,204,316,'stretch');
    c.restore();
  }
  if(pull>0)u.rect(-102*pull,-1,pull*204,2,'#ffeaab');
  c.restore();
  if(age>=365)spark(u,640,355,age-365,pack.accent);
  if(anim.tear==null){
    mid(u,'点一下撕开卡包',640,565,18,GOLD);
    u.hit(532,204,216,333,()=>{
      if(a.state.pack!==p||anim.tear!=null)return;
      anim.tear=a.tmp.shopClock;p.sealed=false;a.sfx('tap');a.save();
    });
  }
}
const packButtonY=u=>Math.min(642,u.view.bottom-48);
function packActions(a,u,t,p,anim,stage){
  const s=a.sim,r=s.run,items=choices(p),ready=stage==='pick',deal=stage==='deal';
  const ad=ready&&canAd(a),w=ad?257:151,left=(1280-205-((ad||deal)?w+12:0))/2;
  const y=packButtonY(u);
  if(deal)key(u,left,y,w,48,'全部翻开',anim.auto?null:()=>{
    anim.auto=true;
    const rank=z=>['C','B','A','S','SSS'].indexOf(z.tier);
    const order=items.map((v,i)=>i).filter(i=>anim.flips[i]==null).sort((i,j)=>rank(items[i])-rank(items[j]));
    let delay=0;
    order.forEach((i,j)=>{
      if(j)delay+=rank(items[order[j-1]])>=3?640:rank(items[i])>=3?335:155;
      anim.flips[i]=a.tmp.shopClock+delay;
    });
    a.sfx('tap');
  },'gold',18);
  if(ad)key(u,left,y,w,48,'▶ 看广告重抽 · 与货架共用 1 次',()=>a.reward(()=>{
    if(a.sim!==s||a.state.pack!==p||!r.adRerollLeft||r.phase!=='shop')return;
    const fresh=rerolled(s,p);
    if(!choices(fresh).length)return a.toast('暂无新候选，保留本次机会');
    r.adRerollLeft=0;
    a.state.pack={...fresh,sealed:false};
    Object.assign(a.tmp,{aim:null,choice:0,anim:null});
    save(a,'已更换本包候选');
  }),'warm',16);
  key(u,1280-left-205,y,205,48,'放弃本包 · 返还 2G',()=>{
    if(a.state.pack!==p)return;
    r.gold+=2;finish(a,'放弃本包，返还 2G');
  },'dim',16);
}
function cardTouch(a,u,p,anim,i,x,y,w,h,ready){
  let press;
  u.drag(x,y,w,h,{
    start(px,py){
      if(anim.choosing||(!ready&&(anim.flips[i]!=null||anim.auto)))return;
      press={i,px,py,at:a.tmp.shopClock,ready};
      anim.press=press;
    },
    move(px,py){
      if(press&&Math.hypot(px-press.px,py-press.py)>14){press=null;anim.press=null;}
    },
    cancel(){press=null;anim.press=null;},
    end(px,py){
      anim.press=null;
      if(a.state.pack!==p||!press||Math.hypot(px-press.px,py-press.py)>14)return;
      if(!press.ready){
        if(anim.flips[i]==null){anim.flips[i]=a.tmp.shopClock;a.sfx('tap');}
      }else if(a.tmp.shopClock-press.at<360&&!anim.choosing){
        anim.choosing={i,at:a.tmp.shopClock};a.sfx('buy');
      }
      press=null;
    }
  });
}
function reveal(a,u,t,p){
  const s=a.sim,pack=packOf(s.D,p),hero=p.type==='hero',items=choices(p),n=items.length,c=u.ctx;
  const anim=a.tmp.anim||(a.tmp.anim={
    start:t,tear:p.sealed?null:t-595,flips:items.map(()=>p.opened?t-1000:null),
    notes:hero?items.map(h=>recruitNote(a,h)):[],auto:false
  });
  velvet(u);
  packHeading(u,pack,n);
  if(anim.tear==null||t-anim.tear<595){
    sealed(a,u,t,p,anim,pack);
    if(anim.tear==null)packActions(a,u,t,p,anim,'sealed');
    return;
  }
  const elapsed=t-anim.tear-595,dealDone=p.opened||elapsed>=480+68*(n-1);
  const ready=dealDone&&anim.flips.every(v=>v!=null&&t-v>=356);
  if(ready&&!p.opened){p.opened=true;a.save();}
  const pick=anim.choosing;
  if(pick&&t-pick.at>=435){
    a.tmp.choice=pick.i;anim.choosing=null;
    beginTarget(a,p,items[pick.i]);
    if(!a.state.pack)return shelf(a,u,t);
    if(a.tmp.aim)return targets(a,u,t,p,a.tmp.aim);
    return;
  }
  if(!pick&&dealDone){
    const hint=hero?'选择 1 名加入小队':p.type==='upgrade'?'选择 1 个强化词条，再选队员注入':'选择 1 个铭文';
    mid(u,ready?hint+'  ·  长按放大，松手返回':anim.auto?'':'轻点翻开  ·  按住蓄力，松手揭晓',640,150,16,'#d7c39b');
    packActions(a,u,t,p,anim,ready?'pick':'deal');
  }
  const gap=n>6?14:n===6?18:n===5?20:n===4?26:44;
  const span=234*n+gap*(n-1),space=2*Math.min(608,640-u.view.left,u.view.right-640);
  const k=Math.min(1,space/span,hero?(packButtonY(u)-360)/274:1);
  const pressed=anim.press,zoom=pressed&&pressed.ready&&t-pressed.at>=360;
  function front(i) {
    if(hero)frontHero(a,u,t,items[i],anim.notes[i]);
    else frontItem(s.D,u,items[i]);
  }
  for(let i=0;i<n;i++){
    const cx=640+(i-(n-1)/2)*(234+gap)*k;
    const age=anim.flips[i]==null?-1:t-anim.flips[i],turned=age>=178,flip=cap(age/356,0,1);
    const flight=dealDone?1:cap((elapsed-68*i)/480,0,1),p1=1-(1-flight)**3;
    const isHeld=pressed&&pressed.i===i;
    const lift=pick?cap((t-pick.at)/435,0,1):0,chosen=pick&&pick.i===i;
    const sx=Math.max(.015,Math.abs(Math.cos(Math.PI*flip)));
    const sz=k*(.6+.4*p1)*(isHeld?1.04:1)*(1+lift*(chosen ? .095 : -.08));
    c.save();
    c.translate(640+(cx-640)*p1,354-Math.sin(flight*Math.PI)*76-(isHeld?10:0)+lift*(chosen?-38:63));
    c.rotate((i-(n-1)/2)*.157*(1-flight));
    c.scale(sx*sz,sz);
    c.globalAlpha*=(chosen?1:1-lift)*Math.min(1,p1*5);
    c.translate(-117,turned&&hero?-171:-156);
    if(turned)front(i);
    else{
      glow(u,117,156,201,(TIER[items[i].tier]||GOLD)+(isHeld?'80':'24'));
      u.img('assets/ui/card_back_obsidian_seal.png',0,0,234,312,'stretch');
    }
    c.restore();
    if(age>178&&age<490)spark(u,cx,345,age-178,TIER[items[i].tier]||GOLD);
    if(chosen)spark(u,cx,350,t-pick.at,GOLD);
    if(!pick&&dealDone)cardTouch(a,u,p,anim,i,cx-117*k,354-(turned&&hero?171:156)*k,234*k,(turned&&hero?402:312)*k,ready);
  }
  if(zoom){
    u.rect(0,0,1280,720,'rgba(5,4,11,.9)');
    const sc=hero?Math.min(1.34,(u.view.bottom-39)/445):1.44;
    c.save();c.translate(640-117*sc,hero?39:126);c.scale(sc,sc);
    front(pressed.i);c.restore();
  }
}


function delta(D,h,z) {
  const show=k=>{
    const fx=D.aggregateHeroUnitMods(k);
    if(z.fx.atk)return k.atk+'攻';
    if(z.fx.bloodCost)return '扣'+fx.bloodCost+'血 +'+Math.round(fx.bloodPct*100)+'%';
    if(z.fx.mult)return '+'+Number(fx.mult.toFixed(2))+'×伤';
    if(z.fx.shield)return '+'+fx.shield+'盾';
    if(z.fx.knife)return '+'+fx.knife+'飞刀';
    if(z.fx.handSelfAtk)return '留手+'+fx.handSelfAtk+'攻';
    if(z.fx.poison)return '+'+fx.poison+'毒';
    if(z.fx.frost)return '+'+fx.frost+'冰';
    return z.short;
  };
  const copy={...h,unitMods:[...(h.unitMods||[])]};
  D.applyUnitUpgradeToHero(copy,z.id);
  return (h.unitMods&&h.unitMods.length?'已强化×'+h.unitMods.length+'  ':'')+show(h)+' → '+show(copy);
}
function targetCard(a,u,t,p,m,z,i,x,y,w,h,note){
  const D=a.sim.D,r=a.sim.run,k=r.roster[i],active=m.sel.includes(i);
  const seat=!k&&seatState(D,r,z,i-r.roster.length);
  const c=u.ctx,cx=x+w/2,stop=seat?seat.same:note.stop;
  const color=k?TIER[k.tier]:z.color;
  c.save();
  if(stop)c.globalAlpha*=.63;
  u.rect(x,y,w,h,'#171925',active?GOLD:'#484555',active?3:1);
  fade(u,x+1,y+1,w-2,h-2,[color+'2d','#191b26','#14151f']);
  u.rect(x,y,w,2,active?GOLD:color);
  if(seat){
    mid(u,seat.label+'出战位',cx,y+61,22,GOLD);
    mid(u,'上阵到此位置的队员获得铭文效果',cx,y+106,15,BONE,w-25);
    mid(u,stop?'已刻此纹':seat.old?'替换 '+seat.old.short:'空'+SLOT[z.slot]+'槽',cx,y+160,17,seat.old?ROSE:MINT);
  } else {
    u.text(D.unitTierLabel(k.tier),x+14,y+19,16,color);
    u.text(theme(D,k).short,x+57,y+19,16,theme(D,k).color);
    u.stat('atk',x+w-58,y+19,18);
    u.text(k.atk,x+w-14,y+19,18,GOLD,'right');
    u.cardArt(k,x+41,y+33,48,58,t);
    mid(u,nameOf(k),x+156,y+62,18,BONE,126);
    u.stat('def',x+232,y+61,16);
    mid(u,D.unitDefOf(k,r),x+251,y+61,15,'#bfe4ff',26);
    const rs=runes(D,k);
    if(rs.length)mid(u,rs.map(v=>v.chip).join('   '),cx,y+104,14,GOLD,w-25);
    const preview=equip(z)&&!stop?z.id:undefined;
    const top=y+(rs.length?126:106),lh=19,text=clean(D.unitDescMarked(k,preview)||k.desc);
    const n=Math.min(u.lines(text,w-42,15).length,Math.floor((y+h-30-top)/lh));
    u.rich(text,cx,top+Math.max(0,(y+h-40-top-(n-1)*lh)/2),w-23,15,BONE,lh,Math.max(1,n));
    u.line(x+12,y+h-32,x+w-12,y+h-32,'#443e4b',1);
    if(active)u.rect(x+9,y+h-30,w-18,25,GOLD);
    const tag=stop|| (active?'已选 · ':'')+(p.type==='upgrade'?delta(D,k,z):note.note);
    mid(u,tag,cx,y+h-17,15,active?INK:stop?PALE:note.warn?ROSE:MINT,w-21);
  }
  c.restore();
}
function targets(a,u,t,p,m){
  const s=a.sim,r=s.run,D=s.D,z=choices(p)[a.tmp.choice||0];
  const pack=packOf(D,p),many=multi(z),convert=z.id==='sc_convert',seats=seatCap(r,z)?3:0;
  const head=p.type==='upgrade'?'选择 1 名队员永久注入 【'+z.name+' · '+z.short+'】':
    many?'选择 1 至 2 名队员施展 【'+z.short+'】':twoStep(z)?m.source==null?'先选择'+(z.id==='sc_inherit'?'传功后离队的队员':'拓印来源'):'选择接收者 · 来源 '+nameOf(r.roster[m.source]):
    '选择 1 名队员'+(seats?'或出战位':'')+'施加 【'+nameOf(z)+'】';
  velvet(u,true);
  const left=Math.max(40,u.view.left),sx=(Math.min(1240,u.view.right)-left)/1200;
  const width=2*Math.min(564,u.view.topEnd-640-8,640-left);
  u.text(pack.name,left+2,30,18,'#bba77a');
  mid(u,head,640,26,21,z.color,Math.min(879,width,2*(640-left-150)));
  const desc=clean(z.desc),lines=u.lines(desc,width,16);
  lines.forEach((v,j)=>mid(u,v,640,55+j*20,16,'#dedbcd',width));
  const extra=20*Math.max(0,lines.length-1);
  const tabY=Math.max(74+extra,u.view.capBottom);
  if(convert)r.activeThemes.forEach((k,i)=>{
    const ok=r.roster.some(h=>D.canConvertHeroToTheme(h,k));
    key(u,640+(i-r.activeThemes.length/2)*172+6,tabY,160,42,D.themeOf(k).short,ok?()=>{m.dest=k;m.scroll=0;}:null,m.dest===k?'gold':'dim');
  });
  const by=Math.min(651,u.view.bottom-46),top=convert?tabY+50:Math.max(u.view.capBottom,76+extra);
  const max=u.group(left-40*sx,0,()=>targetList(a,u,t,p,m,z,seats,top,by-13),sx);
  key(u,many?258:389,by,206,46,m.source!=null?'← 重选来源':p.type==='upgrade'?'← 返回重选强化':'← 返回重选铭文',()=>{
    if(m.source!=null){m.source=null;m.sel=[];m.scroll=0;}else a.tmp.aim=null;
  });
  const count=r.roster.length+' 名队员'+(seats?' · 3 个出战位':'')+(max?' · 上下滑动查看':'');
  mid(u,count,many?602:760,by+24,15,PALE,many?250:306);
  if(many)key(u,749,by,276,46,(z.id==='sc_drill'?'确认操练':'确认遣散')+'  ('+m.sel.length+' 人)',m.sel.length?()=>apply(a,p,z,m):null,'gold');
}
function targetList(a,u,t,p,m,z,seats,top,bottom){
  const {run:r,D}=a.sim,c=u.ctx,many=multi(z);
  const notes=targetNotes(D,r,z,m),n=r.roster.length+seats;
  const w=283,gap=14,boxes=[];
  let y=top+10-m.scroll;
  for(let i=0;i<n;i+=4){
    let h=217;
    for(let j=i;j<Math.min(i+4,r.roster.length);j++){
      const unit=r.roster[j],body=clean(D.unitDescMarked(unit,equip(z)&&!notes[j].stop?z.id:undefined));
      h=Math.max(h,(runes(D,unit).length?126:106)+u.lines(body,w-42,15).length*19+36);
    }
    for(let j=0;j<4&&i+j<n;j++)boxes.push({i:i+j,x:52+j*(w+gap),y,w,h});
    y+=h+gap;
  }
  const max=Math.max(0,y+m.scroll-bottom);
  if(m.scroll>max){
    for(const box of boxes)box.y+=m.scroll-max;
    m.scroll=max;
  }
  u.line(42,top,1238,top,'#3a4150',1);
  u.line(42,bottom,1238,bottom,'#3a4150',1);
  c.save();c.beginPath();c.rect(40,top,1200,bottom-top);c.clip();
  for(const rect of boxes){
    if(rect.y+rect.h<=top||rect.y>=bottom)continue;
    targetCard(a,u,t,p,m,z,rect.i,rect.x,rect.y,rect.w,rect.h,notes[rect.i]);
  }
  c.restore();
  if(max>0){
    const size=(bottom-top)**2/(bottom-top+max);
    u.rect(1234,top,5,bottom-top,'#10101a');
    u.rect(1234,top+(bottom-top-size)*m.scroll/max,5,size,EDGE);
  }
  let start=null,moved=false;
  u.drag(40,top,1200,bottom-top,{
    start(x,y){start={x,y,scroll:m.scroll};moved=false;},
    move(x,y){
      if(!start)return;
      if(Math.hypot(x-start.x,y-start.y)>9)moved=true;
      if(moved)m.scroll=cap(start.scroll+start.y-y,0,max);
    },
    cancel(){start=null;},
    end(x,y){
      if(!start||moved||Math.hypot(x-start.x,y-start.y)>9||a.tmp.aim!==m)return;
      const hit=boxes.find(v=>x>=v.x&&x<v.x+v.w&&y>=v.y&&y<v.y+v.h);
      if(!hit)return;
      const i=hit.i;
      if(i>=r.roster.length){m.seat=i-r.roster.length;return apply(a,p,z,m);}
      if(notes[i].stop)return a.toast(notes[i].stop);
      const source=twoStep(z)&&m.source==null;
      chooseTarget(a,z,m,i);
      if(!source&&!many)apply(a,p,z,m);
    }
  });
  return max;
}
module.exports=function shop(a,u,t){
  a.tmp.shopClock=t;
  const p=a.state.pack;
  if(!p)return shelf(a,u,t);
  if(a.tmp.aim)targets(a,u,t,p,a.tmp.aim);
  else reveal(a,u,t,p);
};

