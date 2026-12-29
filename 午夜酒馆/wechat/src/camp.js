'use strict';

// 逻辑画布 1280 × 720。界面只记录当前浏览目标，货币、试用和流派顺序交给 MetaManager。
const drawTitle = require('./title');
const GOLD = '#ffdb8a', IVORY = '#fff2d1', JADE = '#79eed5', SILVER = '#bbc9dc';
const NIGHT = '#101725', INK = '#080f1c', BRASS = '#806445', PALE = '#8fa0b8';
const HEALTH = '抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。';
const AGE = '本游戏适合年满 12 周岁的用户，建议未成年人在家长监护下使用。游戏采用幻想风格插画与像素动画，以单人闯关和队伍搭配为主，需要判断敌人的行动并安排队员依次出手。战斗含中毒、冰冻、消耗生命与队员退场等非写实表现。游戏内没有陌生人文字或语音聊天。';
const HELP = '把手牌拖上桥，安排出手顺序。轻点桥上的队员查看详情，向下拖动撤回。每回合最多派三人，从右侧 1 号位依次出手。\n\n可以让斥候先破甲，再放剑客和鼓手，鼓手能让右邻再打一次。点敌人查看行动，敌人要出手时，派守值高的队员挡伤。\n\n手牌不合适时，轻点勾选最多四张手牌，再点“换牌”。战后用金币在酒馆招募队员、获取秘宝和铭文。打过八章首领即可通关。';
const SLOT = {weapon:'兵纹', soul:'魂印', scroll:'秘卷'};
const clean = s => String(s || '').replace(/<[^>]+>/g,'').replace(/Boss/gi,'首领');

function shade(u,x,y,w,h,colors,vertical) {
  const c = u.ctx, g = c.createLinearGradient(x,y,vertical ? x : x+w, vertical ? y+h : y);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  c.fillStyle=g;
  c.fillRect(x,y,w,h);
}
function diamond(u,x,y,r,color) {
  const c=u.ctx;
  c.beginPath(); c.moveTo(x,y-r); c.lineTo(x+r,y); c.lineTo(x,y+r); c.lineTo(x-r,y);
  c.closePath(); c.fillStyle=color; c.fill();
}
function lights(u,t,count) {
  const c=u.ctx;
  c.save();
  for(let i=0;i<count;i++){
    const n=i*491, y=710-((n+t*(.009+(i%7)*.002))%720);
    const x=(i*173+37)%1280+10*Math.sin(i+t/2300);
    c.globalAlpha=.36+.28*Math.sin(i*17+t/770);
    diamond(u,x,y, i%3 ? 2 : 3, i%4 ? '#ffeeb4' : '#ff784e');
  }
  c.restore();
}
function halo(u,x,y,r,t,color) {
  const c=u.ctx;
  c.save();
  c.strokeStyle=color;
  for(const k of [.87,.91,1]) {
    c.globalAlpha=k===1 ? .38 : .16;
    c.lineWidth=k===1?2:1;
    c.beginPath(); c.arc(x,y,r*k,0,Math.PI*2); c.stroke();
  }
  c.globalAlpha=.7;
  for(let i=0;i<36;i++) {
    const theta=i*Math.PI/18+t*.000035;
    diamond(u,x+Math.cos(theta)*r,y+Math.sin(theta)*r,i%3 ? 2 : 5,color);
  }
  c.restore();
}
function portrait(u,h,x,y,w,height) {
  if(!u.img(h.cutout || h.portrait,x,y,w,height,'contain')) u.img(h.portrait,x,y,w,height,'contain');
}
function badge(a) {
  a.info('适龄提示   12+',AGE+'\n\n健康游戏忠告\n'+HEALTH);
}
function wallet(a,u,x,y) {
  const d=a.meta.data;
  u.panel(x,y,282,50,INK,'#6c573d',8);
  diamond(u,x+22,y+25,11,'#3e80a1');
  diamond(u,x+22,y+23,7,JADE);
  u.text('宝珠 '+d.orbs,x+40,y+26,20,JADE,'left',true,96);
  u.line(x+140,y+11,x+140,y+39,BRASS,1);
  u.text('碎片 '+d.shards+'/10',x+155,y+26,19,IVORY,'left',false,116);
  u.hit(x,y,282,50,()=>openGrowth(a));
}
function checkin(a,u,x,y,w) {
  u.btn(a.dailyLabel(),x,y,w,50,()=>a.openDaily(),!a.meta.data.dailyCheckedIn?'teal':'normal',19);
  if(!a.meta.data.dailyCheckedIn)diamond(u,x+w-16,y+13,5,'#ff5977');
}
function header(a,u,title,back) {
  u.rect(u.view.x,u.view.y,u.view.w,84-u.view.y,'rgba(7,12,24,.87)');
  u.line(u.view.x,83,u.view.x+u.view.w,83,BRASS,2);
  u.btn('‹ 返回',Math.max(24,u.view.left+4),17,106,50,back,'normal');
  diamond(u,158,42,6,GOLD);
  u.text(title,178,43,29,IVORY,'left',true,310);
  wallet(a,u,510,17);
  checkin(a,u,806,17,Math.min(196,u.view.topEnd-806));
}

// 原工程 js/v13AltarBg.js TitleRainFX 的 320×180 天幕、日蚀火焰与实时湖面。
// 生命周期由微信帧循环接管。角色使用随游戏附带的 Duelyst CC0 图集（Counterplay Games）。
const W=1280,H=720;
function titleSprites(u){
  const units=require('./media').units, outlines={};
  return {drawUnit(c,id,action,seconds,x,y,opt){
    const z=units[id]&&units[id][action], im=z&&u.image(z.path);
    if(!im)return;
    const i=Math.floor(seconds*800/z.ms)%z.count, k=opt.scale*1.18;
    // 复用原 sprites.js 的一像素轮廓。每位角色只用一张离屏图，避免额外缓存整套帧。
    const sw=z.width,sh=z.height,sx=(i%z.cols)*sw,sy=Math.floor(i/z.cols)*sh;
    const cv=outlines[id]||(outlines[id]=u.canvas(sw,sh));
    const brush=cv.getContext('2d');
    brush.clearRect(0,0,sw,sh);
    brush.globalCompositeOperation='source-over';
    brush.drawImage(im,sx,sy,sw,sh,0,0,sw,sh);
    brush.globalCompositeOperation='source-in';
    brush.fillStyle=opt.outlineColor;brush.fillRect(0,0,sw,sh);
    brush.globalCompositeOperation='source-over';
    c.save();c.imageSmoothingEnabled=false;
    c.translate(x,y-Math.round((z.height-z.anchorY-2)*k));
    c.scale(opt.flipX?-k:k,k);
    c.drawImage(cv,-z.anchorX-1,-z.anchorY);
    c.drawImage(cv,-z.anchorX+1,-z.anchorY);
    c.drawImage(cv,-z.anchorX,-z.anchorY-1);
    u.drawPixels(c,im,sx,sy,sw,sh,-z.anchorX,-z.anchorY,sw,sh,k);
    c.restore();
  }};
}
function gradient(u,x,y,w,h,stops,vertical=false){
  const c=u.ctx,g=c.createLinearGradient(x,y,vertical?x:x+w,vertical?y+h:y);
  for(const [p,col] of stops)g.addColorStop(p,col);
  c.fillStyle=g;c.fillRect(x,y,w,h);
}
function outlined(u,text,x,y,size,color,align='left',max){
  u.text(text,x+1,y+2,size,'#08070d',align,false,max);
  u.text(text,x,y,size,color,align,false,max);
}
function spaced(u,s,x,y,size,gap,color) {
  for(const ch of s){
    outlined(u,ch,x,y,size,color);
    x+=size+gap;
  }
}
function switchSound(a){
  a.state.sound=!a.state.sound;
  a.audio();a.save();
}
function home(a,u,t){
  const v=a.tmp;
  if(!v.sky)v.sky=new TitleRainFX(u);
  const dt=v.lastSky==null?0:Math.max(0,Math.min(.08,(t-v.lastSky)*.001));
  v.lastSky=t;v.sky.time+=dt;
  const screen=u.view;
  u.panorama(322,()=>v.sky.render(dt));
  gradient(u,screen.x,screen.y,screen.w,screen.h,[[0,'rgba(6,5,13,.72)'],[.38,'rgba(6,5,13,.28)'],[.64,'rgba(6,5,13,0)'],[1,'rgba(6,5,13,.22)']]);
  gradient(u,screen.x,screen.y,screen.w,screen.h,[[0,'rgba(5,5,12,.32)'],[.22,'rgba(5,5,12,0)'],[.78,'rgba(5,5,12,0)'],[1,'rgba(4,4,10,.56)']],true);
  drawTitle(a,u,t,{badge,switchSound,openGallery,openGrowth,health:HEALTH});
}

function openGallery(a,filter='all') {
  Object.assign(a.tmp,{fromGallery:a.tmp.page,page:'gallery',category:0,filter,scrollY:0,demo:null});
}
function openGrowth(a){
  if(a.tmp.page==='growth') return;
  a.tmp.fromGrowth=a.tmp.page;
  a.tmp.page='growth';
}
function currentHero(a) {
  return a.meta.getHero(a.tmp.heroId || a.meta.data.selectedHeroId);
}
function launch(a,h,isTrial=false,randomHeroBonus=false){
  // 主程序在玩家确认覆盖旧局后消耗试用和自选资格。
  const m=a.meta;
  if(!isTrial && !m.isHeroUnlocked(h.id)) return a.toast('请先解锁主将');
  const themes=m.resolveRunThemes(h,{randomHeroBonus}).themes;
  a.start({heroId:h.id,themes,ascension:m.data.selectedAscension || 0,isTrial,randomHeroBonus});
}
function heroDetails(a,h){
  const ev=a.G.META.HERO_EVOLUTIONS[h.id], parts=[h.skillName+' · '+h.skillType+'\n'+clean(h.desc)];
  if(ev) for(const opt of [ev.w3].concat(ev.w6||[])) if(opt && opt.desc) parts.push((opt.shortTag||opt.name)+'\n'+clean(opt.desc));
  a.info(h.title+' · '+h.name,parts.join('\n\n'));
}
function recruit(a,h){
  const m=a.meta, unlock=m.getHeroUnlockInfo(h);
  if(unlock.isMilestone) return a.toast(unlock.milestone.label);
  const pack=unlock.bundleTp, label=(pack?a.G.D.THEMES[pack.id].short+'流派和':'')+h.name;
  if(m.data.orbs<unlock.cost) return a.toast('还差 '+(unlock.cost-m.data.orbs)+' 宝珠');
  a.confirm('解锁'+label,'使用 '+unlock.cost+' 颗宝珠永久解锁'+label+'？',()=>{
    if(!m.buyHero(h.id)) return a.toast('请检查宝珠余额或解锁条件');
    if(a.tmp.streams)a.tmp.streams.triggerFlourish(true);
    a.save();a.sfx('buy');a.toast(label+'已解锁');
  });
}

// 原点将台以 92px 端距、82px 小像、6px 间隙和 536px 大像排布。
// 画幅取景逐张沿用 css/muster-tone.css 的 --face-x。触点在同一斜坐标系中求交。
const FACE=[43,37,42,29,57,16,39,41,37,43,34,38], SKEW=Math.tan(11*Math.PI/180);
const clip=(x,min,max)=>Math.max(min,Math.min(max,x));
const glm=(a,b,k)=>a+(b-a)*k;
function slant(c,x,w) {
  const d=360*SKEW;
  c.beginPath();c.moveTo(x+d,0);c.lineTo(x+w+d,0);
  c.lineTo(x+w-d,H);c.lineTo(x-d,H);c.closePath();
}
function gem(u,x,y){
  u.rect(x-3,y-7,6,14,'#246ea1');
  u.rect(x-5,y-4,10,8,'#44c1ff');
  u.rect(x-3,y-5,5,5,'#a2f2ff');
  u.rect(x-4,y-3,3,3,'#f2ffff');
  u.rect(x,y+1,5,3,'#1274c8');
}
function nav(u,x,y,w,h,label,fn,dark=false){
  u.rect(x,y,w,h,dark?'rgba(17,13,10,.88)':'rgba(22,36,56,.88)',dark?'#776148':'#476280',1);
  outlined(u,label,x+w/2,y+h/2,19,dark?'#f5ebd8':'#edf4ff','center',w-12);
  u.hit(x,y,w,h,fn);
}
function heroSelect(a,index,t){
  const v=a.tmp,m=a.meta,list=a.G.META.HEROES_META;
  const id=list[(index+list.length)%list.length].id;
  v.heroId=id;
  if(m.isHeroUnlocked(id)){m.setSelectedPlayableHero(id);a.save();}
  if(v.layout) v.motion={start:t,from:v.layout};
  v.scroll=null;
  a.sfx('tap');
}
function drawBlade(a,u,h,x,w,t,focused){
  const c=u.ctx, cx=x+w/2,cy=360, active=clip((w-82)/454,0,1);
  if(x>u.view.x+u.view.w+72||x+w<u.view.x-72)return;
  const image=u.image(h.portrait);
  c.save();slant(c,x,w);c.clip();
  u.rect(x-73,0,w+146,H,'#181520');
  if(image&&image.width&&image.height){
    c.imageSmoothingEnabled=true;
    const ratio=image.width/image.height;
    const height=glm(736*1.02,736*(h.artScale||.98)*(1.006-.006*Math.cos(t*Math.PI/2400)),active);
    const sw=ratio*height;
    const aim=(FACE[Number(h.id.slice(-2))-1]||50)*.01;
    const px=cx-sw*.5+(sw-246)*(.5-aim)*(1-active);
    const py=cy-height*.5+active*((h.artY||0)*.3-1.5+Math.sin(t*Math.PI/2400)*1.5);
    // 斜边比 3:4 原画宽。先铺同幅低亮底图，再压暗画幅边缘，保留完整头饰。
    if(active>.05){
      const bleedW=w+148, bleedH=bleedW/ratio;
      c.globalAlpha=.25*active;
      c.drawImage(image,cx-bleedW/2,(H-bleedH)*.2,bleedW,bleedH);
    }
    c.globalAlpha=.86+active*.14;
    c.drawImage(image,px,py,sw,height);
    c.globalAlpha=1;
  }
  if(active>.5){
    const edge=active>.9?270:0;
    if(edge)gradient(u,cx-edge,0,edge*2,H,[[0,'rgba(15,12,12,.74)'],[.06,'rgba(15,12,12,0)'],[.94,'rgba(15,12,12,0)'],[1,'rgba(15,12,12,.74)']]);
    gradient(u,x-72,0,w+144,H,[[0,'rgba(14,11,8,.22)'],[.12,'rgba(14,11,8,0)'],[.74,'rgba(14,11,8,0)'],[.89,'rgba(14,11,8,.62)'],[1,'rgba(12,10,8,.88)']],true);
    const shine=((t/8+133)%1800)-500;
    if(shine<770)gradient(u,x+shine-225,0,205,H,[[0,'rgba(255,233,201,0)'],[.8,'rgba(255,233,201,.04)'],[1,'rgba(255,233,201,0)']]);
  }else{
    gradient(u,x-72,0,w+144,H,[[0,'rgba(7,8,19,.67)'],[.21,'rgba(7,8,19,0)'],[.33,'rgba(7,8,19,0)'],[.48,'rgba(11,10,22,.44)'],[.82,'rgba(10,9,18,.81)'],[1,'rgba(7,7,18,.96)']],true);
    const tint='#ffe7c5';
    outlined(u,h.code,cx+52,89,15,tint,'center');
    const y=372-(h.name.length-1)*13;
    gradient(u,cx-19,y-33,38,h.name.length*27+40,[[0,'rgba(10,10,18,0)'],[.2,'rgba(10,10,18,.83)'],[.8,'rgba(10,10,18,.83)'],[1,'rgba(10,10,18,0)']],true);
    diamond(u,cx,y-27,7,INK);diamond(u,cx,y-27,4,(HERO_ACCENTS[h.id]||{}).main||h.accent);
    [...h.name].forEach((ch,i)=>outlined(u,ch,cx,y+i*27,22,IVORY,'center'));
    const unlock=a.meta.getHeroUnlockInfo(h);
    if(a.meta.isHeroUnlocked(h.id))diamond(u,cx-57,668,5,JADE);
    else if(unlock.isMilestone)outlined(u,unlock.milestone.shortLabel,cx-57,668,16,'#9fdfcb','center');
    else {gem(u,cx-72,668);outlined(u,unlock.cost,cx-52,668,16,GOLD,'center');}
  }
  c.restore();
  slant(c,x+1,w-2);
  c.lineWidth=focused?2:1;
  c.strokeStyle=focused?'#e0ab98':'#35292a';
  c.stroke();
}
function ruby(u,x,y,w,label,fn,style){
  if(style==='red')gradient(u,x,y,w,51,[[0,'#b43e44'],[.48,'#992b3a'],[.49,'#8e2535'],[1,'#64172a']],true);
  else shade(u,x,y,w,51,style==='gold'?['#6d4d28','#46361f','#2e2017']:['#282432','#1e1b26','#15131c'],true);
  u.rect(x,y,w,51,null,style==='red'?'#f7d18d':'#95704c',1);
  u.rect(x+2,y+2,w-4,47,null,'rgba(255,229,160,.33)',1);
  if(label==='开始出征  →'){
    const cx=x+w/2;
    for(let i=0;i<6;i++)u.rect(cx-82+i*2,y+30-i*2,4,3,'#fada77');
    spaced(u,'开始出征',cx-63,y+26,23,3,'#fff0cb');
    outlined(u,'→',cx+66,y+26,23,'#fff0cb','center');
  }else outlined(u,label,x+w/2,y+26,w<220?18:24,fn?IVORY:'#ab9e97','center',w-12);
  u.hit(x,y,w,51,fn);
}
function launchButtons(a,u,h,x) {
  const m=a.meta,d=m.data, owned=m.isHeroUnlocked(h.id);
  if(owned){
    const random=d.unlockedHeroes.length>=2;
    ruby(u,x,645,random?255:434,'开始出征  →',()=>launch(a,h),'red');
    if(random)ruby(u,x+261,645,173,'◇ 随机主将 +25%',()=>launch(a,m.getHero(a.G.RNG.pickOne(d.unlockedHeroes)),false,true),'gold');
    return;
  }
  const info=m.getHeroUnlockInfo(h),trial=m.heroTrialStatus(h.id);
  const eligible=trial==='free'||(trial==='ad'&&a.hasAd());
  const label=info.isMilestone?info.milestone.label:info.cost+' 珠解锁'+(info.isBundled?'主将与流派':'主将');
  ruby(u,x,645,254,label,info.isMilestone?null:()=>recruit(a,h),'gold');
  ruby(u,x+260,645,174,trial==='free'?'首次免费试用':eligible?'看广告试用':trial==='used'?'今日已试用':trial==='limit'?'今日试用已满':'解锁后出征',
    eligible?()=>launch(a,h,true):null,eligible?'red':'');
}
function dock(a,u,h,x) {
  const d=a.meta.data,m=a.meta,view=m.previewRunThemes(h),D=a.G.D;
  const left=x+16,lines=u.lines('　　  【'+h.skillName+'】 '+clean(h.desc),421,18);
  const y=548-Math.min(lines.length,6)*24-55;
  gradient(u,x,y-12,466,720-y,[[0,'rgba(16,14,26,0)'],[.105,'rgba(16,14,26,.74)'],[.37,'rgba(14,12,22,.95)'],[1,'rgba(10,9,18,.98)']],true);
  outlined(u,h.name,left,y+14,36,IVORY);
  const titleX=left+h.name.length*37+20;
  shade(u,titleX,y+1,107,28,['rgba(24,18,27,.8)','rgba(24,18,27,.27)']);
  u.rect(titleX,y+1,3,28,(HERO_ACCENTS[h.id]||{}).main||h.accent);
  outlined(u,h.title,titleX+14,y+15,18,GOLD);
  u.rect(left,y+43,434,Math.min(lines.length,6)*24+10,'rgba(15,13,25,.74)');
  lines.slice(0,6).forEach((s,i)=>{
    const row=y+60+i*24;
    if(i===0){
      const enabled=h.skillType==='主动';
      u.rect(left+8,row-12,45,24,enabled?'#492815':'#183242');
      u.text(h.skillType,left+30,row,16,enabled?'#ffd596':'#9cddf1','center');
    }
    const line=lines.length>6&&i===5?s.slice(0,-1)+'…':s;
    if(i===0){
      const skill='【'+h.skillName+'】',indent=53+18*skill.length;
      u.text(skill,left+53,row,18,GOLD);
      u.text(line.slice(3+skill.length),left+indent,row,18,IVORY,'left',false,429-indent);
    }else u.text(line,left+8,row,18,'#f3ecdf','left',false,420);
  });
  u.hit(x,y-10,466,561-y,()=>heroDetails(a,h));
  u.line(left,556,left+434,556,'#56453b',1);
  u.text('本局酒馆',left,580,16,'#dfcba9');
  view.themes.forEach((id,i)=>{
    const th=D.THEMES[id], tx=left+79+55*i;
    diamond(u,tx,580,id===view.coreTheme||id===view.wishTheme?5:3,th.color);
    u.text(th.short,tx+7,580,17,th.color);
    u.hit(tx-6,559,55,39,()=>{a.tmp.themeId=id; a.tmp.page='themes';});
  });
  const canSelect=view.canPickWish||view.canUnlockWish&&a.hasAd();
  if(view.freeRerollAvailable){
    u.text('换一批',left+278,580,16,JADE,'center');
    u.hit(left+243,559,66,40,()=>{m.rerollPrepThemes(h);a.save();});
  }
  const note=canSelect?(view.canPickWish?'自选流派':'看广告自选'):'解锁流派 ('+m.getLiveUnlockedThemes().length+'/7) →';
  u.text(note,left+428,580,16,'#edca8b','right',false,view.freeRerollAvailable?111:180);
  const target=left+(view.freeRerollAvailable?310:245);
  u.hit(target,559,left+436-target,40,()=>{a.tmp.page='themes';});
  u.text('难度',left,621,16,'#dfcba9');
  u.hit(left,602,69,37,()=>{a.tmp.page='asc';});
  a.G.META.ASCENSIONS.forEach(({lv,desc},i)=>{
    const tx=left+80+i*60, on=lv===d.selectedAscension,enabled=lv<=d.maxAscensionUnlocked;
    if(on)shade(u,tx,603,54,34,['rgba(195,139,60,0)','rgba(195,139,60,.25)'],true);
    u.rect(tx,637,54,2,on?'#f3d084':'#3b303c');
    u.text(i?'阶'+lv:'标准',tx+27,620,16,on?GOLD:enabled?IVORY:'#817985','center');
    u.hit(tx,602,56,38,()=>{
      if(!enabled)return a.info('进阶 '+lv,'通关'+m.getAscension(lv-1).name+'解锁。\n\n'+desc);
      m.setSelectedAscension(lv);a.save();a.toast(desc);
    });
  });
  launchButtons(a,u,h,left);
}
function cornerMenu(a,u,back,themeMode=false){
  const screen=u.view,v=a.tmp,d=a.meta.data;
  const x=Math.max(18,screen.left+4),end=Math.min(1262,screen.topEnd);
  const backLabel=themeMode?(a.scene==='home'?'← 返回首页':'← 返回点将'):'← 返回';
  nav(u,x,15,themeMode?145:105,46,backLabel,back,true);
  const first=end-(themeMode?310:440);
  u.rect(first,14,end-first,48,'rgba(17,13,10,.96)','#785b43',1);
  gem(u,first+18,38);outlined(u,d.orbs,first+31,39,19,IVORY,'left',42);
  u.hit(first,14,76,48,()=>openGrowth(a));
  if(!themeMode){
    outlined(u,'主题包 '+a.meta.getLiveUnlockedThemes().length+'/7',first+141,39,18,IVORY,'center');
    u.hit(first+76,14,130,48,()=>{v.page='themes';});
  }
  const daily=a.dailyLabel();
  outlined(u,daily,end-172,39,18,daily==='已签到'?'#aeccbd':GOLD,'center',96);
  if(!d.dailyCheckedIn){
    diamond(u,end-123,29,7,'#ffd49b');
    diamond(u,end-123,29,5.5,'#ff4e52');
  }
  for(let i=0;i<3;i++)u.rect(end-94,33+i*5,13,1,'#d7c9ae');
  outlined(u,themeMode?'殿堂':'更多',end-68,39,19,IVORY);
  if(v.menu){u.block();u.hit(0,0,W,H,()=>{v.menu=false;});}
  u.hit(end-234,14,124,48,()=>{v.menu=false;a.openDaily();});
  u.hit(end-110,14,110,48,()=>{v.menu=!v.menu;});
  if(!v.menu)return;
  const rows=[['战绩榜',()=>a.records()],
    [themeMode?'荣耀成就 ('+d.unlockedAchievements.length+'/'+a.G.ACHIEVEMENTS.length+')':'荣耀成就',()=>a.achievements()],
    ['全卡池图鉴',()=>openGallery(a)],['音效：'+(a.state.sound?'开启':'静音'),()=>switchSound(a)]];
  if(!themeMode)rows.push(['情境提示：'+(a.state.guide?'开启':'关闭'),()=>{a.state.guide=!a.state.guide;a.save();}],
    ['成长与宝珠',()=>openGrowth(a)],['设置与玩法',()=>{v.page='settings';}]);
  const left=end-304;
  u.rect(left,68,304,rows.length*55+18,'#120f17','#816344',1);
  rows.forEach(([name,fn],i)=>{
    const y=77+i*55;
    if(i)u.line(left+14,y,end-14,y,'#51402a',1);
    u.text(name,left+31,y+27,19,IVORY);
    u.hit(left+11,y,282,54,()=>{v.menu=false;fn();});
  });
}
function camp(a,u,t){
  const v=a.tmp,list=a.G.META.HEROES_META,h=currentHero(a),selected=list.findIndex(z=>z.id===h.id);
  const maxScroll=184+88*(list.length-1)+536-W;
  const scroll=v.scroll==null?clip(92+88*selected+268-W/2,0,maxScroll):v.scroll;
  const anim=v.motion, q=anim?clip((t-anim.start)/290,0,1):1;
  const ease=1-Math.pow(1-q,3);
  const layout=list.map((item,i)=>{
    const target=92+88*i+(i>selected?454:0)-scroll;
    const span=i===selected?536:82;
    return anim?[glm(anim.from[i][0],target,ease),glm(anim.from[i][1],span,ease)]:[target,span];
  });
  v.layout=layout;
  if(q===1)v.motion=null;
  // 画幅两侧继续绘制相邻主将。队首与队尾之外保留暖色灯光和斜切金边。
  const screen=u.view;
  const glow=u.ctx.createRadialGradient(layout[0][0],310,0,layout[0][0],310,525);
  glow.addColorStop(0,'#45222e');glow.addColorStop(.56,'#241820');glow.addColorStop(1,'#120f18');
  u.rect(0,0,W,H,glow);
  const edge=layout[0][0],end=layout[list.length-1][0]+layout[list.length-1][1];
  for(const sign of [-1,1]){
    const side=sign<0?edge:end;
    for(const d of [11,16,83,154]){
      const px=side+sign*d;
      u.line(px+360*SKEW,0,px-360*SKEW,H,d===11?'#8d6251':'#4b3430',1);
    }
  }
  list.forEach((item,i)=>drawBlade(a,u,item,layout[i][0],layout[i][1],t,i===selected));
  const left=layout[selected][0];
  if(!v.streams)v.streams=new HeroMusterStage(u.ctx,h);
  v.streams.frame(t,h,left,layout[selected][1]);
  const change=i=>heroSelect(a,i,t);
  u.drag(0,0,W,H,{
    start(px,py){v.drag={x:px,y:py,scroll};},
    move(px){
      if(!v.drag||Math.abs(px-v.drag.x)<7)return;
      v.motion=null;
      v.scroll=clip(v.drag.scroll+v.drag.x-px,0,maxScroll);
      v.drag.moved=true;
    },
    cancel(){v.drag=null;},
    end(px,py){
      const drag=v.drag;v.drag=null;
      if(!drag||drag.moved||Math.hypot(px-drag.x,py-drag.y)>14)return;
      const local=px-(360-py)*SKEW;
      const i=layout.findIndex(([x,w])=>local>=x&&local<=x+w);
      if(i!==-1){v.streams.triggerTapPulse(px,py);change(i);}
    }
  });
  if(q>.32)u.group(0,Math.min(0,screen.bottom-697),()=>dock(a,u,h,left));
  nav(u,Math.max(14,screen.left+4),149,46,77,'◀',()=>change(selected-1),true);
  nav(u,Math.min(1220,screen.right-50),149,46,77,'▶',()=>change(selected+1),true);
  cornerMenu(a,u,()=>a.go('home'));
}
function buyPack(a,pack){
  const m=a.meta;
  if (m.data.orbs<pack.cost) return a.toast('还差 '+(pack.cost-m.data.orbs)+' 宝珠');
  const label=a.G.D.THEMES[pack.id].short+'流派'+(pack.grantHeroId?'和主将'+m.getHero(pack.grantHeroId).name:'');
  a.confirm('解锁'+label,'使用 '+pack.cost+' 颗宝珠永久解锁'+label+'？新流派优先加入下次出征。',()=>{
    if (!m.buyThemePack(pack.id)) return a.toast('请检查宝珠余额或解锁条件');
    if(a.tmp.sanctum)a.tmp.sanctum.triggerBurst(pack.id,true);
    a.save(); a.sfx('buy'); a.toast(label+'已解锁');
  });
}
function themes(a,u,t) {
  const m=a.meta,D=a.G.D,h=currentHero(a),v=a.tmp,p=m.previewRunThemes(h),packs=a.G.META.THEME_PACKS_META.filter(z=>z.live);
  const id=v.themeId||p.themes[0],idx=Math.max(0,packs.findIndex(z=>z.id===id)),pack=packs[idx],th=D.THEMES[pack.id];
  const select=tid=>{v.themeId=tid;v.focusItem=null;v.inspectTime=t;};
  const units=D.SHOP_HEROES.filter(z=>z.theme===pack.id),relics=D.RELICS.filter(z=>z.theme===pack.id);
  const inspected=units.concat(relics).find(z=>z.id===v.focusItem)||units[0];
  const locked=!m.isThemeUnlocked(id),fixed=p.coreTheme===id,banned=id===p.bannedThemeId&&!fixed,chosen=p.wishTheme===id;
  const adWish=p.canUnlockWish&&a.hasAd();
  shade(u,u.view.x,u.view.y,u.view.w,u.view.h,['#090e1c','#0c1525','#04060d'],true);
  const c=u.ctx;
  if(!v.sanctum)v.sanctum=new ThemeSanctumStage(u);
  v.sanctum.viewport=u.view;
  if(!v.sanctum.paint(t,id)){
    c.save();c.translate(386,273);c.scale(1,.82);
    halo(u,0,0,234,t,th.color);
    c.restore();
    lights(u,t,25);
  }
  const pending=a.scene==='home'&&a.sim&&a.sim.run;
  const next=pending?'下局':'本局';
  const rowLeft=Math.max(178,u.view.left+160);
  const rowScale=Math.min(1,(Math.min(1262,u.view.topEnd)-320-rowLeft)/735);
  u.group(rowLeft-178*rowScale,0,()=>{
  u.rect(178,15,735,46,'rgba(9,13,23,.88)','#635746',1);
  u.text('【'+h.name+'】'+next+'酒馆',188,39,17,IVORY,'left',false,188);
  p.themes.forEach((key,i)=>{
    const x=385+121*i,color=D.THEMES[key].color;
    u.rect(x,21,113,34,D.THEMES[key].bg,color,1);
    u.text((key===p.coreTheme?'专属·':key===p.wishTheme?'指定·':'')+D.THEMES[key].short,x+56,39,17,color,'center');
    u.hit(x,17,113,43,()=>select(key));
  });
  if(p.freeRerollAvailable)nav(u,760,19,144,38,'免费换一批',()=>{m.rerollPrepThemes(h);a.save();});
  else u.text('已开 '+m.getLiveUnlockedThemes().length+' / 7 包',825,39,17,SILVER,'center');
  },rowScale);
  diamond(u,49,89,6,th.color);
  const state=locked?'未解锁':fixed?'主将专属':banned?'已从随机池移除':p.themes.includes(id)?(pending?'下局参战':'本局参战中'):'已加入酒馆轮换';
  u.text('0'+(idx+1)+' / 07     ·     '+state,68,90,16,th.color);
  outlined(u,th.short,42,122,34,IVORY);
  u.text(pack.desc.replace(/^[^·]+·\s*/,''),140,124,19,IVORY,'left',false,590);
  const actionY=Math.max(87,u.view.capBottom);
  if(locked) nav(u,875,actionY,359,50,pack.cost+' 宝珠解锁'+(pack.grantHeroId?' · 含'+m.getHero(pack.grantHeroId).name:''),()=>buyPack(a,pack),true);
  else if(fixed)u.text('主将专属 · '+next+'必出',1222,actionY+26,20,GOLD,'right');
  else{
    if(m.canBanTheme())nav(u,1010,actionY,226,50,banned?'恢复随机抽取':'移出随机池 · 限 1',()=>{m.toggleBanTheme(id);a.save();});
    if(p.canPickWish||adWish){
      const wish=()=>{if(adWish&&!m.grantPrepWish(h))return;m.setPrepWishTheme(id);a.save();};
      const label=chosen?'取消'+next+'指定':adWish?'看广告指定'+next:'指定'+next+'出场';
      nav(u,m.canBanTheme()?768:994,actionY,232,50,label,adWish?()=>a.reward(wish,undefined,()=>m.previewRunThemes(h).canUnlockWish):wish,true);
    }else if(!m.canBanTheme())u.text('已解锁 · 开满 5 包可屏蔽 1 包',1228,actionY+26,18,SILVER,'right');
  }
  const drawGroup=(items,x,w,heroes)=>{
    const cols=Math.ceil(items.length/2),step=w/cols;
    u.text(heroes?'流派队员':'专属星界秘宝',x,168,20,th.color);
    u.line(x+135,168,x+w-186,168,'#494255',1);
    u.text(items.length+(heroes?' 人 · 点选看招式':' 件 · 点选看效果'),x+w-4,168,16,SILVER,'right');
    items.forEach((z,i)=>{
      const px=x+i%cols*step,y=189+Math.floor(i/cols)*124;
      const cx=px+step*.5,focus=z===inspected;
      if(focus){
        v.sanctum.setSpotlightScreenX(cx);
        gradient(u,px+2,y,step-4,117,[[0,'rgba(57,103,163,0)'],[1,th.bg]],true);
        u.line(px+4,y+118,px+step-4,y+118,th.color);
        diamond(u,cx,y+5+Math.sin(t*.005)*3,5,th.color);
      }
      if(heroes){
        const attack=focus&&v.inspectTime!=null&&t-v.inspectTime<650;
        u.unit(z.unitId,cx,y+91,86,attack?'attack':'idle',false,attack?t-v.inspectTime:t+i*47,1,step-4);
      }else u.icon(z.id,cx-30,y+20,60);
      const tier=(D.TIERS[z.tier]||{}).color||GOLD;
      u.text(z.tier,px+8,y+18,14,tier);
      u.text(z.shortName,cx,y+103,16,focus?IVORY:SILVER,'center',false,step-4);
      u.hit(px,y,step,120,()=>{v.focusItem=z.id;v.inspectTime=t;});
    });
  };
  drawGroup(units,43,741,true);drawGroup(relics,810,427,false);
  u.rect(42,449,1196,93,'rgba(10,16,30,.93)','#77634c',1);
  u.text(inspected.unitId?'流派队员   攻 '+inspected.atk:'星界秘宝',63,478,16,th.color);
  u.text(inspected.shortName,63,511,21,IVORY);
  u.line(249,467,249,525,BRASS,1);
  u.wrap(clean(inspected.desc),271,474,825,18,IVORY,23,3);
  nav(u,1108,467,111,57,'图鉴',()=>openGallery(a,id));
  u.hit(43,450,1054,91,()=>a.info(inspected.shortName,clean(inspected.desc)));
  packs.forEach((z,i)=>{
    const tx=47+i*170,ty=(idx===i?559:572)+Math.min(0,u.view.bottom-688),col=D.THEMES[z.id],lead=D.SHOP_HEROES.find(h=>h.theme===z.id);
    const label=!m.isThemeUnlocked(z.id)?z.cost+' 珠':z.id===p.coreTheme?'专属':p.bannedThemeId===z.id?'屏蔽':p.themes.includes(z.id)?next:'轮换';
    shade(u,tx,ty,161,115,[col.bg,'#090b16'],true);
    u.rect(tx,ty,161,115,null,idx===i?col.color:'#494156',idx===i?2:1);
    u.text('0'+(i+1),tx+9,ty+17,15,col.color);
    u.text(label,tx+151,ty+17,15,GOLD,'right');
    u.unit(lead.unitId,tx+80,ty+79,74,'idle',false,t+i*100,1,103);
    u.text(col.short,tx+81,ty+96,20,col.color,'center');
    u.hit(tx,ty,161,115,()=>select(z.id));
  });
  cornerMenu(a,u,()=>{v.page='';},true);
}
function asc(a,u) {
  const m=a.meta, d=m.data;
  a.G.META.ASCENSIONS.forEach((lv,i)=>{
    const x=26+i%2*620, y=106+Math.floor(i/2)*198;
    const open=d.maxAscensionUnlocked>=lv.lv, selected=d.selectedAscension===lv.lv;
    const cleared=d.clearedAscensions.includes(lv.lv);
    const color=selected?GOLD:open?JADE:SILVER;
    u.panel(x,y,605,180,selected?'#342720':NIGHT,selected?GOLD:open?BRASS:'#424f64',10);
    diamond(u,x+31,y+35,8,color);
    u.text(lv.name,x+56,y+35,26,color,'left',true);
    if(cleared) u.text('已通关',x+242,y+36,20,JADE);
    const label=selected?'当前难度':open?'选择':'通关'+m.getAscension(lv.lv-1).name+'解锁';
    if(open) {
      u.btn(label,x+393,y+13,188,49,()=>{
        if(m.setSelectedAscension(lv.lv)) {a.save();a.tmp.page='';}
      },selected?'gold':'teal',20);
    } else u.text(label,x+578,y+34,19,PALE,'right');
    u.line(x+22,y+71,x+581,y+71,open?BRASS:'#394359',1);
    u.wrap(clean(lv.desc),x+22,y+95,555,20,open?IVORY:SILVER,28,3);
  });
}
function goToCamp(a,page,heroId) {
  if(a.scene!=='camp') a.go('camp');
  a.tmp.page=page;
  if(heroId) a.tmp.heroId=heroId;
}
function growth(a,u,t) {
  const m=a.meta, d=m.data, M=a.G.META, E=M.ECONOMY, next=m.nextUnlock();
  const p=next && next.kind==='theme' && M.THEME_PACKS_META.find(pack=>pack.id===next.id);
  const h=m.getHero(next && next.kind==='hero'?next.id:p && p.grantHeroId || d.selectedHeroId);
  u.panel(28,105,516,589,NIGHT,BRASS,10);
  halo(u,286,310,161,t,h.accent);
  portrait(u,h,68,114,438,504);
  shade(u,33,338,506,335,['rgba(9,15,28,0)',NIGHT,NIGHT],true);
  u.text(next?'下个解锁目标':'宝珠解锁已完成',286,444,23,IVORY,'center',true);
  u.text(next?next.name:h.name,286,491,34,GOLD,'center',true);
  if(next) {
    u.rect(87,531,398,7,'#34405a');
    u.rect(87,531,398*Math.min(1,(d.orbs+d.shards/E.SHARDS_PER_ORB)/next.cost),7,JADE);
    u.text(d.orbs+' / '+next.cost+' 宝珠'+(next.ready?'    可解锁':'    还差 '+next.missing+' 颗'),286,569,21,SILVER,'center');
  }
  u.btn(next?'查看解锁条件':'选择主将',80,608,412,61,()=>goToCamp(a,p?'themes':'',h.id),'gold',23);
  u.panel(562,105,690,589,NIGHT,BRASS,10);
  u.text('碎片与宝珠',595,150,28,GOLD,'left',true);
  u.text(E.SHARDS_PER_ORB+' 碎片自动合成 1 宝珠',1218,150,21,JADE,'right',true);
  const rows=[
    [a.dailyLabel(),d.dailyCheckedIn?'今日已领 '+d.dailyCheckinBase*(d.dailyCheckinDoubled?2:1)+' 碎片':E.CHECKIN_MIN+' 至 '+E.CHECKIN_MAX+' 碎片'],
    ['每日首次结算',d.dailyFirstRunDone?'今日已领取':E.DAILY_FIRST_RUN+' 碎片'],
    ['每通过一章',E.SHARDS_PER_WAVE+' 碎片'],
    ['通关八章','额外 '+E.CLEAR_BONUS+' 碎片'],
    ['挑战进阶','每阶结算碎片 +'+Math.round(E.ASC_BONUS_PER_LV*100)+'%']
  ];
  rows.forEach(([name,val],i)=>{
    const y=214+50*i;
    u.line(594,y-27,1218,y-27,'#354258',1);
    u.text(name,595,y,22,IVORY);
    u.text(val,1218,y,21,SILVER,'right');
    if(i===0)u.hit(594,y-24,624,48,()=>a.openDaily());
  });
  u.line(594,453,1218,453,BRASS);
  u.text('远征进度',595,490,25,GOLD,'left',true);
  const count=m.getLiveUnlockedThemes().length+'/'+M.THEME_PACKS_META.filter(p=>p.live).length;
  u.btn('主将   '+d.unlockedHeroes.length+'/'+M.HEROES_META.length,594,527,300,59,()=>goToCamp(a,''),'normal');
  u.btn('流派   '+count,914,527,305,59,()=>goToCamp(a,'themes'),'normal');
  u.btn('已开启   '+m.getAscension(d.maxAscensionUnlocked).name,594,605,300,59,()=>goToCamp(a,'asc'),'normal');
  u.btn('成就   '+d.unlockedAchievements.length,914,605,305,59,()=>a.achievements(),'normal');
}
function settings(a,u) {
  u.panel(87,120,1106,539,NIGHT,BRASS,10);
  const list=[
    ['游戏声音','控制游戏内声音。','sound'],
    ['新手指引','在游戏中显示操作提示。','guide']
  ];
  list.forEach(([name,desc,key],i)=>{
    const y=179+i*94, on=!!a.state[key];
    u.text(name,129,y,25,IVORY,'left',true);
    u.text(desc,385,y,21,SILVER);
    u.btn(on?'已开启':'已关闭',943,y-28,202,56,()=>{
      a.state[key]=!a.state[key]; a.audio(); a.save();
    },on?'teal':'normal',22);
    u.line(129,y+48,1145,y+48,BRASS,1);
  });
  u.text('健康游戏忠告',129,377,26,GOLD,'left',true);
  u.wrap(HEALTH,129,430,1015,21,IVORY,35,2);
  u.btn('出征指南',129,541,321,70,()=>a.info('出征指南',HELP),'normal',24);
  u.btn('适龄提示   12+',477,541,321,70,()=>badge(a),'normal',24);
  u.btn('制作与许可',825,541,320,70,()=>a.credits(),'normal',24);
}

function catalogName(item){
  return item.shortName || (item.slot && item.short) || item.name;
}
function catalogStyle(D,item){
  if(item.theme) {
    const ids=item.theme.split('+');
    return {label:ids.map(k=>D.THEMES[k].short).join(' / '),color:D.THEMES[ids[0]].color};
  }
  return {label:item.slot?SLOT[item.slot]:item.title,color:item.color || GOLD};
}
function catalogDetails(D,item,isBoss){
  const style=catalogStyle(D,item);
  let stats=style.label, desc=clean(item.desc);
  if(item.tier) stats+='   ·   '+D.unitTierLabel(item.tier);
  if(item.atk!==undefined) stats+='    攻 '+item.atk+'   守 '+D.unitDefOf(item);
  if(item.pattern){
    const bulwarkPct=isBoss?D.TRAIT_NUM.bulwarkPctBoss:D.TRAIT_NUM.bulwarkPctOutpost;
    const patterns=item.pattern.map(id=>D.INTENT_LABELS[id] || id);
    stats=patterns.join(' → ');
    desc=(item.traits||[]).map(id=>{
      const tr=D.ENEMY_TRAITS[id];
      const text=id==='armor'?'每段受到的伤害减少，减伤值随章节变化':clean(D.traitText(id,{bulwarkPct}));
      return tr.name+' · '+text;
    }).join('。') || '无固定特性';
  }
  return {stats,desc};
}

// 收藏册沿用原始顺序，107 名酒馆队员和 72 件秘宝可进入一手演武。
const COVER={
  core:'u_core_twinblade',discard:'u_disc_maelstrom',poison:'t_poi_lord',frost:'t_frz_lord',
  hand:'t_hnd_lord',summon:'t_sac_lord',blood:'t_bld_lord',dice:'t_dic_lord'
};
const menus=['全部','队员','秘宝','铭文','契约','基础队员','前哨','首领'];
function atlasBackdrop(u){
  shade(u,u.view.x,u.view.y,u.view.w,u.view.h,['#12253c','#081325','#090c1a'],true);
  const c=u.ctx,g=c.createRadialGradient(290,387,0,290,387,492);
  g.addColorStop(0,'rgba(203,144,76,.24)');g.addColorStop(1,'rgba(138,82,78,0)');
  u.rect(0,0,W,H,g);
}
function terrain(v,u,id,theme,t,x,y,w,h,wide=false) {
  const key=wide?'floorCanvas':'coverCanvas',bg=v[key]||(v[key]=u.canvas(wide?320:260,wide?100:106));
  const g=bg.getContext('2d'),c=u.ctx;
  g.imageSmoothingEnabled=false;
  u.AtlasScene.landscape(g,theme,id,t*.001);
  if(wide)u.AtlasScene.motes(g,theme,id,t*.001,22);
  c.save();c.imageSmoothingEnabled=false;c.drawImage(bg,x,y,w,h);c.restore();
}
function galleryBack(v){
  if(v.externalBack)return v.externalBack();
  v.page=v.fromGallery||'';
}
function albumTile(a,u,t,item,x,y,width,collectible){
  const D=a.G.D,style=catalogStyle(D,item);
  u.rect(x,y,width,195,'#101726',style.color||BRASS,1);
  if(collectible||item.kind==='starter') u.cardArt(item,x+9,y+10,112,142,t,'portrait');
  else if(item.unitId)u.unit(item.unitId,x+67,y+147,118,'idle',true,t,1,106);
  else if(item.icon)u.img(item.icon,x+14,y+29,96,96,'contain');
  else u.icon(item.id,x+13,y+30,91);
  const note=item.tier?D.unitTierLabel(item.tier):item.title || '契约';
  u.text(note,x+64,y+174,17,GOLD,'center');
  u.text(catalogName(item),x+133,y+27,22,IVORY,'left',false,width-147);
  const val=item.atk!=null?'攻 '+item.atk+'   守 '+D.unitDefOf(item):item.cost?item.cost+' G':'';
  u.text([style.label,val].filter(Boolean).join('  ·  '),x+133,y+61,17,style.color||GOLD,'left',false,width-148);
  const desc=item.pattern?catalogDetails(D,item,a.tmp.category===7).desc:clean(item.desc);
  u.wrap(desc,x+133,y+93,width-150,17,SILVER,22,4);
}
function chip(u,name,x,y,w,on,fn,color){
  u.rect(x,y,w,41,on?'#4e3b28':'#111d31',on?GOLD:'#394d66',1);
  u.text(name,x+w/2,y+21,18,on?GOLD:color||SILVER,'center',false,w-9);
  u.hit(x,y,w,42,fn);
}
function gallery(a,u,t){
  const v=a.tmp,D=a.G.D;
  if(v.demo)return theater(a,u,t);
  const groups=[null,D.SHOP_HEROES,D.RELICS,D.INSCRIPTIONS,D.CONTRACTS,Object.values(D.STARTER_TEMPLATES),D.OUTPOST_POOL,D.BOSS_POOL];
  groups[0]=groups[1].concat(groups[2],groups[3],groups[4]);
  const set=(n,filter)=>Object.assign(v,{category:n,filter,scrollY:0});
  const items=groups[v.category].filter(z=>v.filter==='all'||(z.theme||'core').split('+').includes(v.filter));
  const all=items.filter(z=>z.theme&&!z.isStarter);
  const covers=v.category===0&&v.filter==='all',hasThemes=v.category<3||v.category===5;
  const tabY=Math.max(81,u.view.capBottom),top=tabY+(hasThemes?106:55),bottom=Math.min(687,u.view.bottom);
  const total=(covers?232:0)+Math.ceil(items.length/3)*207+37;
  const range=Math.max(0,total-bottom+top);
  v.scrollY=clip(v.scrollY||0,0,range);
  atlasBackdrop(u);
  u.rect(40,18,1200,685,'rgba(6,11,23,.82)','#75634c',1);
  nav(u,Math.max(56,u.view.left+4),28,125,43,'← 返回',()=>galleryBack(v));
  diamond(u,217,49,7,GOLD);
  u.text('全卡池图鉴',240,48,26,IVORY);
  u.text('共 '+items.length+' 项   ·   上下滑动查看',Math.min(1211,u.view.topEnd-4),49,18,SILVER,'right');
  menus.forEach((label,i)=>{
    chip(u,label+' '+groups[i].length,56+i*147,tabY,137,v.category===i,()=>set(i,'all'));
  });
  if(hasThemes)['all',...Object.keys(D.THEMES)].forEach((id,i)=>{
    const th=D.THEMES[id];
    chip(u,id==='all'?'全流派':th.short,56+i*130,tabY+52,119,v.filter===id,()=>set(v.category,id),th&&th.color);
  });
  const c=u.ctx,taps=[];
  c.save();c.beginPath();c.rect(52,top,1166,bottom-top);c.clip();
  let y=top-v.scrollY;
  if(covers){
    Object.entries(COVER).forEach(([theme,id],i)=>{
      const bx=56+i%4*291, by=y+Math.floor(i/4)*115, th=D.THEMES[theme];
      if(by+107<top)return;
      const actor=D.SHOP_HEROES.find(z=>z.id===id);
      const n=D.SHOP_HEROES.filter(z=>z.theme===theme).length;
      const n2=D.RELICS.filter(z=>z.theme.split('+').includes(theme)).length;
      terrain(v,u,id,theme,t,bx,by,280,106);
      if(actor)u.unit(actor.unitId,bx+215,by+98,91,'idle',false,t,1,116);
      shade(u,bx,by,280,106,['rgba(6,8,20,.98)','rgba(8,11,24,.68)','rgba(16,19,33,0)']);
      u.rect(bx,by,280,106,null,th.color,1);
      outlined(u,th.short+'典藏',bx+16,by+36,24,IVORY);
      u.text(n+' 队员  '+n2+' 秘宝',bx+16,by+72,17,th.color);
      taps.push([bx,by,280,106,()=>set(0,theme)]);
    });
    y+=232;
  }
  u.text(['队员与秘宝','队员图鉴','星界秘宝','铭文','契约','基础队员','前哨','首领'][v.category],59,y+16,19,GOLD);
  y+=36;
  items.forEach((item,i)=>{
    const px=56+i%3*388,py=y+Math.floor(i/3)*207;
    if(py+196<top||py>bottom)return;
    const n=all.indexOf(item);
    albumTile(a,u,t,item,px,py,376,n>=0);
    taps.push([px,py,376,195,()=>{
      if(n<0){
        const {stats,desc}=catalogDetails(D,item,v.category===7);
        a.info(catalogName(item),[stats,desc].filter(Boolean).join('\n\n'));
      }else{
        if(!v.engine)v.engine=createDemo(a.G);
        showCard(v,all,n);
      }
    }]);
  });
  c.restore();
  if(range>0){
    const barH=Math.max(34,(bottom-top)*(bottom-top)/total);
    u.rect(1225,top,4,bottom-top,'#283449');
    u.rect(1225,top+(bottom-top-barH)*v.scrollY/range,4,barH,GOLD);
  }
  u.drag(52,top,1176,bottom-top,{
    start(px,py){v.browse={x:px,y:py,scroll:v.scrollY};},
    move(px,py){
      const b=v.browse;if(!b)return;
      if(Math.abs(py-b.y)>6)b.moved=true;
      v.scrollY=clip(b.scroll+b.y-py,0,range);
    },
    cancel(){v.browse=null;},
    end(px,py){
      const b=v.browse;v.browse=null;
      if(!b||b.moved||Math.hypot(px-b.x,py-b.y)>12)return;
      const it=taps.find(([x,y,w,h])=>px>=x&&py>=y&&px<x+w&&py<y+h);
      if(it)it[4]();
    }
  });
}
function showCard(v,all,n){
  v.album=all;v.index=(n+all.length)%all.length;
  v.demo=v.engine.setup(all[v.index]);v.cardAttack=null;
}
function theater(a,u,t){
  const D=a.G.D,v=a.tmp,s=v.demo,h=s.h,eng=v.engine;
  const hero=!!h.unitId,style=catalogStyle(D,h);
  const theme=s.frost?'frost':h.theme.split('+')[0],fg=u.AtlasScene.accent(theme);
  const n=v.index,all=v.album;
  atlasBackdrop(u);
  nav(u,Math.max(52,u.view.left+4),19,145,48,'←  返回图鉴',()=>{v.demo=null;v.album=null;});
  diamond(u,519,44,9,fg);
  u.text(style.label+'典藏  /  '+(hero?'流派队员':'星界秘宝'),549,44,22,fg,'left',false,Math.min(402,u.view.topEnd-799));
  const pageShift=Math.min(0,u.view.topEnd-1229);
  nav(u,991+pageShift,19,51,48,'◀',()=>showCard(v,all,n-1));
  u.text(String(n+1).padStart(2,'0')+'  /  '+all.length,1109+pageShift,44,18,IVORY,'center');
  nav(u,1177+pageShift,19,51,48,'▶',()=>showCard(v,all,n+1));
  u.line(52,85,1229,85,'#42536a',1);
  const c=u.ctx;
  c.save();c.translate(296,398);c.rotate(Math.PI/4);
  u.rect(-214,-214,428,428,null,'#51483d',1);c.restore();
  const attack=v.cardAttack==null?null:(t-v.cardAttack)/1450;
  u.rect(79,120,434,550,'#0c0f1b','#927048',1);
  u.cardArt(h,86,126,420,536,t,'hero',attack!=null&&attack<=1?attack:undefined);
  gradient(u,102,495,388,144,[[0,'rgba(7,10,27,0)'],[.56,'rgba(7,10,27,.83)'],[1,'rgba(7,10,27,.91)']],true);
  u.text('◆   '+(hero?D.unitTierLabel(h.tier):h.tier+' 阶秘宝')+'   ◆',294,164,19,fg,'center');
  outlined(u,h.shortName,295,594,32,IVORY,'center',359);
  u.text(hero?'▶  点击卡面演示攻击':'▶  点击卡面演示特效',294,627,17,SILVER,'center');
  u.hit(79,120,434,550,()=>{v.cardAttack=t;});
  diamond(u,583,158,7,fg);
  u.text(hero?h.tag||'队员':'星界秘宝',614,158,20,fg);
  outlined(u,h.shortName,574,200,35,IVORY);
  u.text(hero?'攻击  '+h.atk:'售价  '+h.cost+' G',1207,202,19,fg,'right');
  u.wrap(clean(h.desc),575,239,640,19,'#e5e8f4',24,2);
  u.hit(569,142,652,143,()=>a.info(h.shortName,clean(h.desc)));
  u.line(576,289,1220,289,'#42536a',1);
  u.text('搭配演武',575,316,22,fg);
  const changed=s.ids.some((id,i)=>id!==s.original[i]);
  u.text(changed?'原阵 '+s.base+' 伤害   ·   演武后比较':'右侧 1 号位先手   ·   点两个位置换位',1219,316,17,SILVER,'right',false,441);
  const phase=s.started==null?-1:(t-s.started)/1360,turn=Math.floor(phase),fraction=phase-turn;
  const playing=phase>=0&&turn<s.turns.length,done=phase>=0&&!playing;
  const last=done?2:playing?(fraction<.48?turn? s.turns[turn-1]:-1:s.turns[turn]):-1;
  const st=last<0?s.report.initial:s.report.steps[last];
  terrain(v,u,s.frost?'u_frz_iceguard':h.id,theme,t,577,340,642,202,true);
  u.rect(577,340,642,202,'rgba(11,22,52,.35)');
  u.rect(577,340,642,38,'rgba(5,10,32,.87)');
  const stats=st.stats||['冰霜 '+st.frost+'/'+st.threshold,st.frozen?'已冻结':''];
  u.text('护盾 '+st.shield,594,362,17,IVORY);
  u.text(stats.join('     '),751,362,17,IVORY,'left',false,247);
  u.text('首领 '+st.hp+' / 1000',1202,362,17,IVORY,'right');
  const hit=playing&&fraction>.47&&fraction<.68;
  u.unit('boss_antiswarm',1135+(hit?Math.round(6*Math.sin(t*.075)):0),508,126,'idle',true,t,1,129);
  if(st.frozen){
    c.save();c.translate(577,340);c.scale(2,2);
    u.FrostScene.glow(c,280,61,42,'#4fffffbf');
    for(let i=-3;i<=3;i++)u.FrostScene.crystal(c,280+i*7,84,29+Math.round(16*Math.cos(i*4)),4,i<0?-1:1);
    c.restore();
  }
  for(let i=2;i>=0;i--){
    const z=eng.unit(s.ids[i]),active=playing&&s.turns[turn]===i;
    const px=578+(2-i)*136;
    if(z&&!(s.report.steps[i].skipped&&last>=i)){
      const form=u.AttackMotion.profile(z.unitId,z.vfx,false,z.id),p=Math.min(1,fraction/.96);
      const x=px+73,lunge=active?Math.sin(Math.PI*clip((p-.09)/.82,0,1)):0;
      const dx=form.ranged?12*lunge:lunge*lunge*(1050-x);
      if(active||s.selected===i)u.FrostScene.glow(c,x,504,52,'#fff6a2c9');
      u.unit(z.unitId,x+dx,507,113,active?'attack':'idle',false,t+i*110,1,136,active?p:undefined);
      if(active){
        c.save();c.beginPath();c.rect(577,377,642,165);c.clip();
        c.translate(577,340);c.scale(.5,.5);
        u.AttackMotion.draw(c,form,p,(x-577)*2,228,1120,212);
        c.restore();
      }
    }
    const slot=()=>swapDemoSlots(s,eng,i);
    u.rect(px,542,136,58,s.selected===i?'#604729':'#112438','#46627a',1);
    u.text((i+1)+'  '+(z?z.shortName:'空位'),px+68,572,17,'#e5f0ff','center',false,125);
    if(!playing)u.hit(px,542,136,58,slot);
  }
  if(hit)outlined(u,'-'+s.report.steps[s.turns[turn]].damage,1128,399,26,GOLD,'center');
  u.rect(986,542,233,58,'#0b1625','#46627a',1);
  u.text('还原站位',1101,571,18,IVORY,'center');
  if(!playing)u.hit(986,542,233,58,()=>{s.ids=s.original.slice();eng.recalc(s);});
  u.rect(577,340,642,260,null,'#455e73',2);
  let message=done?eng.verdict(s,st):playing?eng.describeStep(s.report.steps[s.turns[turn]]):s.note;
  if(done&&changed)message='比原阵 '+(s.report.damage-s.base>=0?'+':'')+(s.report.damage-s.base)+'。'+message;
  u.wrap(clean(message),575,631,440,17,'#e4edfa',21,3);
  shade(u,1046,613,173,55,playing?['#796641','#44382b']:['#fff0b4','#e6b567'],true);
  u.text(playing?'演武中':done?'▶  再演一次':'▶  开始演武',1132,641,22,playing?IVORY:'#37210d','center');
  if(!playing)u.hit(1046,610,173,64,()=>{s.selected=null;s.started=t;});
}
function swapDemoSlots(s,eng,index){
  if(s.selected==null){s.selected=index;return;}
  const first=s.selected;
  [s.ids[first],s.ids[index]]=[s.ids[index],s.ids[first]];
  eng.recalc(s);
}
const PAGES={
  asc:['挑战难度',asc],
  settings:['游戏设置',settings], growth:['远征成长',growth]
};
module.exports=function(a,u,t) {
  const v=a.tmp;
  if(v.lastDailyCheck===undefined || t-v.lastDailyCheck>=1000){
    // 统一由签到模块检查跨日并保存，避免提前刷新日期而跳过落盘。
    a.dailyLabel();
    v.lastDailyCheck=t;
  }
  if(v.page==='themes')return themes(a,u,t);
  if(v.page==='gallery')return gallery(a,u,t);
  const page=PAGES[v.page];
  if(!page) return a.scene==='camp'?camp(a,u,t):home(a,u,t);
  u.bg(1);
  u.rect(0,0,1280,720,'rgba(4,9,22,.84)');
  header(a,u,page[0],()=>{
    if(v.page==='growth') v.page=v.fromGrowth || '';
    else v.page='';
  });
  page[1](a,u,t);
};

module.exports.gallery=function(a,filter){openGallery(a,filter);};


// 来自原版 js/v15HeroMusterStage.js 的斜边流光、点按涟漪、切换闪光和流派星盘。
// 与标题共用宿主帧循环和逻辑坐标，不再从 DOM 反求画幅位置。
// 粒子使用独立的随机流，避免影响游戏内每局的随机结果。
let fxSeed=12807;
function fxRand(){
  fxSeed=(Math.imul(fxSeed,1664525)+1013904223)>>>0;
  return fxSeed/4294967296;
}
  const VW = 320;
  const VH = 180;
  const TAN_11 = Math.tan((11 * Math.PI) / 180);
  const SKEW_DX = 35; // exact -11deg slant across 180px virtual height (used by ThemeSanctumStage too)

  // Muted hero tints (uiAccent mixed 62% with white) + gold, replacing the old neon pairs
  const HERO_ACCENTS = {
    hero_01: { main: '#d38088', sec: '#d4ae68' },
    hero_02: { main: '#9cd2e6', sec: '#d4ae68' },
    hero_03: { main: '#7eb69f', sec: '#d4ae68' },
    hero_05: { main: '#e2ab7b', sec: '#d4ae68' },
    hero_07: { main: '#ad92d9', sec: '#d4ae68' },
    hero_08: { main: '#c1b0e4', sec: '#d4ae68' },
    hero_09: { main: '#7eb0d3', sec: '#d4ae68' },
    hero_10: { main: '#b97e99', sec: '#d4ae68' },
    hero_04: { main: '#cead85', sec: '#d4ae68' },
    hero_06: { main: '#de97b0', sec: '#d4ae68' }
  };

  const THEME_ACCENTS = {
    discard: { main: '#6be5ff', sec: '#b8f3ff' },
    shield:  { main: '#78b7ff', sec: '#ffe082' },
    poison:  { main: '#7ef28a', sec: '#b97aff' },
    frost:   { main: '#9cf4ff', sec: '#5ea6ff' },
    hand:    { main: '#f0b85b', sec: '#fff2b0' },
    summon:  { main: '#e288ff', sec: '#6be5c8' },
    blood:   { main: '#ff5c72', sec: '#ff9c52' },
    dice:    { main: '#ffe066', sec: '#ff7aa8' }
  };

  function hexToRgba(hex, alpha) {
    const h = String(hex || '#ffd966').replace('#', '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. HERO GALLERY — CLEAN DIRECTIONAL LIQUID-LIGHT EDGE FX
  // ═══════════════════════════════════════════════════════════════════════════
  class HeroMusterStage {
    constructor(ctx, hero) {
      this.ctx=ctx;
      this.time=0;
      this.accent=HERO_ACCENTS[hero.id]||{main:hero.accent,sec:hero.accent2};
      this.heroId=hero.id;
      this.seamsReady=true;
      this.railSurge = 0;

      this.edgeStreams = [];
      this.starMotes = [];
      this.slashes = [];
      this.rings = [];
      this.sparks = [];

      this._initStreams();
    }

    _initStreams() {
      // Directional liquid-light currents flowing UP on left & DOWN on right
      this.edgeStreams = [
        { side: 0, dir: -1, u: 0.10, speed: 0.34, tailLen: 0.29, width: 2.8, waveAmp: 4.8, waveFreq: 13.0, ph: 0.4, bright: 1.0,  sparkT: 0.10 },
        { side: 0, dir: -1, u: 0.58, speed: 0.42, tailLen: 0.20, width: 1.8, waveAmp: 6.6, waveFreq: 16.5, ph: 2.4, bright: 0.72, sparkT: 0.16 },
        { side: 1, dir:  1, u: 0.24, speed: 0.32, tailLen: 0.29, width: 2.8, waveAmp: 5.0, waveFreq: 13.5, ph: 1.5, bright: 1.0,  sparkT: 0.12 },
        { side: 1, dir:  1, u: 0.72, speed: 0.40, tailLen: 0.20, width: 1.8, waveAmp: 6.4, waveFreq: 16.0, ph: 4.2, bright: 0.72, sparkT: 0.18 }
      ];

      // Subtle rising starlight dust along outer flanks & pedestal (face completely clear)
      this.starMotes = [];
      for (let i = 0; i < 24; i++) this.starMotes.push(this._makeStarMote(true));
    }

    _makeStarMote(randomY = false) {
      const band = fxRand();
      let u;
      if (band < 0.42) u = -0.06 + fxRand() * 0.24;
      else if (band < 0.84) u = 0.82 + fxRand() * 0.24;
      else u = 0.18 + fxRand() * 0.64;

      const startY = randomY
        ? (band >= 0.84 ? 460 + fxRand() * 260 : 60 + fxRand() * 640)
        : (band >= 0.84 ? 660 + fxRand() * 60 : 560 + fxRand() * 180);

      return {
        u,
        y: startY,
        vy: -(26 + fxRand() * 48),
        swayAmp: 5 + fxRand() * 11,
        swayFreq: 1.0 + fxRand() * 1.5,
        phase: fxRand() * Math.PI * 2,
        size: fxRand() < 0.35 ? 3.0 : 1.8,
        isStar: fxRand() < 0.42,
        useSec: fxRand() < 0.46,
        maxRiseY: band >= 0.84 ? 400 + fxRand() * 80 : 32 + fxRand() * 80
      };
    }

    triggerTapPulse(screenX, screenY) {
      if (!isFinite(screenX) || !isFinite(screenY)) return;
      const sx = Math.max(24, Math.min(W - 24, screenX));
      const sy = Math.max(24, Math.min(H - 24, screenY));

      this.rings.push({
        x: sx, y: sy, r0: 10, r1: 112, life: 0.44, maxLife: 0.44,
        col: this.accent.main, diamond: true
      });
      this.rings.push({
        x: sx, y: sy, r0: 6, r1: 72, life: 0.34, maxLife: 0.34,
        col: this.accent.sec, diamond: false
      });

      for (let i = 0; i < 14; i++) {
        const ang = (Math.PI * 2 * i) / 14 + (fxRand() - 0.5) * 0.25;
        const spd = 110 + fxRand() * 185;
        this.sparks.push({
          x: sx, y: sy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 18,
          size: fxRand() < 0.35 ? 3.6 : 2.2,
          len: 9 + fxRand() * 14,
          life: 0.32 + fxRand() * 0.22,
          maxLife: 0.54,
          col: i % 3 === 0 ? '#ffffff' : (i % 2 === 0 ? this.accent.main : this.accent.sec)
        });
      }

      this.railSurge = Math.max(this.railSurge, 0.45);
    }


    frame(t,hero,x,width) {
      this.seamLeftS=x;
      this.seamRightS=x+width;
      if(this.heroId!==hero.id){
        this.accent=HERO_ACCENTS[hero.id]||{main:hero.accent,sec:hero.accent2};
        this.heroId=hero.id;
        this.pending=true;
      }
      if(this.pending&&width>410){
        this.pending=false;
        this.triggerFlourish(false);
      }
      this._update(Math.max(0,Math.min(.05,(t-(this.lastTime||t))/1000)));
      this.lastTime=t;
      this._render();
    }
    triggerFlourish(isCelebrate) {
      this.railSurge = isCelebrate ? 1.2 : 0.9;

      const midX = (this.seamLeftS + this.seamRightS) * 0.5;
      const spanW = Math.max(360, this.seamRightS - this.seamLeftS);
      const slashY = 452;

      this.slashes.push({
        x: midX, y: slashY,
        len: spanW * 1.12,
        angle: -0.32, life: 0.42, maxLife: 0.42,
        col: this.accent.main, thick: isCelebrate ? 14 : 10
      });
      this.slashes.push({
        x: midX, y: slashY + 18,
        len: spanW * 0.88,
        angle: 0.22, life: 0.36, maxLife: 0.36,
        col: this.accent.sec, thick: isCelebrate ? 10 : 8
      });

      this.rings.push({
        x: midX, y: 390, r0: 36, r1: isCelebrate ? 310 : 235,
        life: 0.54, maxLife: 0.54, col: this.accent.main, diamond: true
      });
      this.rings.push({
        x: midX, y: 390, r0: 20, r1: isCelebrate ? 245 : 184,
        life: 0.45, maxLife: 0.45, col: this.accent.sec, diamond: false
      });

      const sparkCount = isCelebrate ? 40 : 24;
      for (let i = 0; i < sparkCount; i++) {
        const isLeft = i % 2 === 0;
        const py = 96 + fxRand() * 530;
        const px = this._sxAtY(isLeft ? this.seamLeftS : this.seamRightS, py);
        const outDir = isLeft ? -1 : 1;
        this.sparks.push({
          x: px, y: py,
          vx: outDir * (60 + fxRand() * 185) + (fxRand() - 0.5) * 76,
          vy: -(40 + fxRand() * 160),
          size: fxRand() < 0.35 ? 3.8 : 2.3,
          len: 11 + fxRand() * 18,
          life: 0.38 + fxRand() * 0.34,
          maxLife: 0.72,
          col: i % 4 === 0 ? '#ffffff' : (isLeft ? this.accent.main : this.accent.sec)
        });
      }
    }

    _sxAtY(seamS, sy) {
      return seamS + (H * 0.5 - sy) * TAN_11;
    }

    _update(dt) {
      this.time += dt;
      this.railSurge = Math.max(0, this.railSurge - dt * 1.9);

      for (let i = this.starMotes.length - 1; i >= 0; i--) {
        const e = this.starMotes[i];
        e.y += e.vy * dt;
        if (e.y < e.maxRiseY) this.starMotes[i] = this._makeStarMote(false);
      }

      if (this.seamsReady) {
        for (const st of this.edgeStreams) {
          const clampedU = Math.max(0, Math.min(1, st.u));
          const speedCurve = 0.72 + 0.62 * Math.sin(clampedU * Math.PI);
          st.u += st.speed * speedCurve * (1 + this.railSurge * 0.55) * dt;
          if (st.u >= 1.24) {
            st.u -= 1.24;
            st.ph += 1.37;
          }

          st.sparkT -= dt;
          if (st.sparkT <= 0 && st.u > 0.08 && st.u < 0.92 && this.sparks.length < 56) {
            st.sparkT = st.bright > 0.9 ? (0.11 + fxRand() * 0.09) : (0.20 + fxRand() * 0.14);
            const headY = (st.dir < 0 ? (1 - st.u) : st.u) * H;
            const seamS = st.side === 0 ? this.seamLeftS : this.seamRightS;
            const outDir = st.side === 0 ? -1 : 1;
            const hx = this._sxAtY(seamS, headY) + Math.sin(st.u * st.waveFreq + st.ph) * st.waveAmp * 0.6;
            this.sparks.push({
              x: hx, y: headY,
              vx: outDir * (14 + fxRand() * 28) + (fxRand() - 0.5) * 14,
              vy: st.dir * (16 + fxRand() * 30) - 16,
              size: fxRand() < 0.35 ? 2.3 : 1.5,
              len: 6 + fxRand() * 8,
              life: 0.28 + fxRand() * 0.22,
              maxLife: 0.50,
              col: fxRand() < 0.3 ? '#ffffff' : (st.side === 0 ? this.accent.main : this.accent.sec)
            });
          }
        }
      }

      for (let i = this.slashes.length - 1; i >= 0; i--) {
        this.slashes[i].life -= dt;
        if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
      }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        this.rings[i].life -= dt;
        if (this.rings[i].life <= 0) this.rings.splice(i, 1);
      }
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.life -= dt;
        if (s.life <= 0) { this.sparks.splice(i, 1); continue; }
        s.vx *= Math.pow(0.92, dt * 60);
        s.vy = s.vy * Math.pow(0.93, dt * 60) + 110 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
      }
    }

    _drawStar4(ctx, x, y, r, col, alpha) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r * 0.22, y - r * 0.22);
      ctx.lineTo(x + r, y);
      ctx.lineTo(x + r * 0.22, y + r * 0.22);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r * 0.22, y + r * 0.22);
      ctx.lineTo(x - r, y);
      ctx.lineTo(x - r * 0.22, y - r * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // ─── DIRECTIONAL LIQUID-LIGHT EDGE CURRENTS (左升右降沿边流光) ───
    _renderDirectionalEdgeFlow(ctx) {
      const surge = this.railSurge;
      const mainCol = this.accent.main;
      const secCol = this.accent.sec;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const drawAuroraFlow = (seamS, sideSign, flowDir, primaryCol, accentCol, phaseSeed) => {
        const steps = 40;
        const yStart = 20;
        const yEnd = H - 20;
        const t = this.time;
        const ribbons = [
          { amp1: 5.0, amp2: 2.5, f1: 0.013, f2: 0.025, spd1: flowDir * 3.3, spd2: flowDir * 4.9, ph: phaseSeed,       w: 7.5 + surge * 5, a: 0.12 + surge * 0.11, col: primaryCol, outerBias: 2 },
          { amp1: 6.8, amp2: 3.2, f1: 0.016, f2: 0.031, spd1: flowDir * 4.1, spd2: flowDir * 6.2, ph: phaseSeed + 2.0, w: 1.7 + surge * 1.3, a: 0.30 + surge * 0.22, col: accentCol,  outerBias: 0 }
        ];

        for (const rb of ribbons) {
          const pts = [];
          for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const py = yStart + (yEnd - yStart) * u;
            const edgeFade = Math.sin(u * Math.PI);
            const wave =
              Math.sin(py * rb.f1 - t * rb.spd1 + rb.ph) * rb.amp1 +
              Math.cos(py * rb.f2 - t * rb.spd2 + rb.ph * 1.5) * rb.amp2;
            const px = this._sxAtY(seamS, py) + sideSign * rb.outerBias + wave * (0.24 + 0.76 * edgeFade);
            const crest = 0.16 + 0.84 * Math.pow(0.5 + 0.5 * Math.sin(py * 0.012 - t * (flowDir * 3.8) + rb.ph), 2.8);
            pts.push({ x: px, y: py, alpha: edgeFade * crest });
          }

          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[i];
            const p1 = pts[i + 1];
            const mA = (p0.alpha + p1.alpha) * 0.5;
            const segA = mA * rb.a;
            if (segA <= 0.01) continue;
            ctx.strokeStyle = hexToRgba(rb.col, segA);
            ctx.lineWidth = rb.w * (0.45 + 0.72 * mA);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
        }
      };

      drawAuroraFlow(this.seamLeftS,  -1, -1, mainCol, '#fff5d6', 0.4);
      drawAuroraFlow(this.seamRightS,  1,  1, secCol,  '#ffd9e8', 2.8);

      for (const st of this.edgeStreams) {
        const headNorm = st.u;
        const tailNorm = st.u - st.tailLen;
        if (tailNorm >= 1.02 || headNorm <= -0.02) continue;

        const seamS = st.side === 0 ? this.seamLeftS : this.seamRightS;
        const sideSign = st.side === 0 ? -1 : 1;
        const col = st.side === 0 ? mainCol : secCol;
        const segs = 22;
        const pts = [];

        for (let i = 0; i <= segs; i++) {
          const f = i / segs;
          const norm = tailNorm + (headNorm - tailNorm) * f;
          if (norm < -0.04 || norm > 1.04) continue;
          const py = (st.dir < 0 ? (1 - norm) : norm) * H;
          const flutter = Math.sin(norm * st.waveFreq + st.ph + this.time * 2.4) * st.waveAmp * (0.28 + 0.72 * (1 - f));
          const px = this._sxAtY(seamS, py) + flutter + sideSign * (1 - f) * 2.4;
          const boundsFade = Math.max(0, Math.min(1, Math.sin(Math.max(0, Math.min(1, norm)) * Math.PI) * 1.45));
          pts.push({ x: px, y: py, f, env: boundsFade });
        }

        if (pts.length >= 2) {
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let i = 1; i < pts.length; i++) {
            const p0 = pts[i - 1];
            const p1 = pts[i];
            const f = p1.f;
            const env = Math.min(p0.env, p1.env);
            const profile = Math.pow(f, 1.55) * (1 - Math.pow(Math.max(0, f - 0.92) / 0.08, 2) * 0.35);
            const a = profile * env * st.bright * (0.76 + surge * 0.25);
            if (a <= 0.01) continue;

            ctx.strokeStyle = hexToRgba(col, a * 0.34);
            ctx.lineWidth = (st.width * 3.6 + surge * 3.2) * profile + 1.1;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            ctx.strokeStyle = hexToRgba(col, a * 0.82);
            ctx.lineWidth = st.width * 1.3 * profile + 0.45;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            if (f > 0.38) {
              const wf = (f - 0.38) / 0.62;
              ctx.strokeStyle = hexToRgba('#ffffff', a * wf * 0.90);
              ctx.lineWidth = Math.max(0.6, st.width * 0.50 * wf);
              ctx.beginPath();
              ctx.moveTo(p0.x, p0.y);
              ctx.lineTo(p1.x, p1.y);
              ctx.stroke();
            }
          }

          const head = pts[pts.length - 1];
          if (head.env > 0.08 && headNorm <= 1.0 && headNorm >= 0.0) {
            const hRad = (st.bright > 0.9 ? 15 : 10) + surge * 5;
            const rg = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, hRad * 1.45);
            rg.addColorStop(0, hexToRgba('#ffffff', 0.64 * head.env * st.bright));
            rg.addColorStop(0.32, hexToRgba(col, 0.38 * head.env * st.bright));
            rg.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = rg;
            ctx.beginPath();
            ctx.arc(head.x, head.y, hRad * 1.45, 0, Math.PI * 2);
            ctx.fill();

            if (st.bright > 0.9) {
              this._drawStar4(ctx, head.x, head.y, 8 + surge * 4, '#ffffff', 0.74 * head.env);
            }
          }
        }
      }

      ctx.restore();
    }

    // ─── STARLIGHT MOTES, SWITCH CROSS-SLASHES & TAP RIPPLES ───
    _renderImpactAndSparkles(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      if (this.seamsReady) {
        for (const e of this.starMotes) {
          const lx = this._sxAtY(this.seamLeftS, e.y);
          const rx = this._sxAtY(this.seamRightS, e.y);
          const ex = lx + (rx - lx) * e.u + Math.sin(this.time * e.swayFreq + e.phase) * e.swayAmp;
          const heightFade = Math.min(1, (e.y - e.maxRiseY) / 90) * Math.min(1, (H - e.y + 40) / 110);
          const twinkle = 0.42 + 0.58 * Math.sin(this.time * 4.2 + e.phase);
          const a = Math.max(0, heightFade * twinkle);
          if (a <= 0.02) continue;

          const col = e.useSec ? this.accent.sec : this.accent.main;
          if (e.isStar) {
            this._drawStar4(ctx, ex, e.y, e.size * 2.4, col, a * 0.72);
            this._drawStar4(ctx, ex, e.y, e.size * 1.15, '#ffffff', a * 0.90);
          } else {
            ctx.fillStyle = hexToRgba(col, a * 0.72);
            ctx.beginPath();
            ctx.arc(ex, e.y, e.size * 0.72, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      for (const sl of this.slashes) {
        const prog = 1 - sl.life / sl.maxLife;
        const ease = 1 - Math.pow(1 - Math.min(1, prog * 2.2), 3);
        const fade = Math.pow(1 - prog, 1.45);
        const half = (sl.len * ease) * 0.5;
        const w = sl.thick * fade;

        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.rotate(sl.angle);

        ctx.fillStyle = hexToRgba(sl.col, 0.78 * fade);
        ctx.beginPath();
        ctx.moveTo(-half, 0);
        ctx.quadraticCurveTo(0, -w * 1.4, half, 0);
        ctx.quadraticCurveTo(0, w * 1.4, -half, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = hexToRgba('#ffffff', 0.95 * fade);
        ctx.beginPath();
        ctx.moveTo(-half * 0.9, 0);
        ctx.quadraticCurveTo(0, -w * 0.52, half * 0.9, 0);
        ctx.quadraticCurveTo(0, w * 0.52, -half * 0.9, 0);
        ctx.closePath();
        ctx.fill();

        if (fade > 0.25) {
          this._drawStar4(ctx, 0, 0, 26 * fade, '#ffffff', 0.92 * fade);
        }
        ctx.restore();
      }

      for (const r of this.rings) {
        const prog = 1 - r.life / r.maxLife;
        const ease = 1 - Math.pow(1 - prog, 2.6);
        const rad = r.r0 + (r.r1 - r.r0) * ease;
        const fade = Math.pow(1 - prog, 1.35);

        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.strokeStyle = hexToRgba(r.col, 0.84 * fade);
        ctx.lineWidth = Math.max(1, 3.0 * fade);
        if (r.diamond) {
          ctx.rotate(-0.19);
          ctx.beginPath();
          ctx.moveTo(0, -rad * 0.88);
          ctx.lineTo(rad * 0.72, 0);
          ctx.lineTo(0, rad * 0.88);
          ctx.lineTo(-rad * 0.72, 0);
          ctx.closePath();
          ctx.stroke();

          ctx.strokeStyle = hexToRgba('#ffffff', 0.62 * fade);
          ctx.lineWidth = Math.max(0.8, 1.25 * fade);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.ellipse(0, 0, rad, rad * 0.68, -0.19, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      for (const s of this.sparks) {
        const a = Math.max(0, Math.min(1, s.life / (s.maxLife * 0.55)));
        const spd = Math.hypot(s.vx, s.vy) || 1;
        const nx = s.vx / spd;
        const ny = s.vy / spd;
        const tailLen = Math.min(s.len, spd * 0.065);

        ctx.lineCap = 'round';
        ctx.strokeStyle = hexToRgba(s.col, 0.88 * a);
        ctx.lineWidth = Math.max(1.1, s.size * 0.68 * a);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - nx * tailLen, s.y - ny * tailLen);
        ctx.stroke();

        ctx.fillStyle = hexToRgba('#ffffff', 0.92 * a);
        ctx.beginPath();
        ctx.arc(s.x, s.y, Math.max(0.9, s.size * 0.42 * a), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _render() {
      const ctx = this.ctx;
      if (!ctx) return;

      if (this.seamsReady) {
        this._renderDirectionalEdgeFlow(ctx);
      }
      this._renderImpactAndSparkles(ctx);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. THEME SANCTUM STRUCTURED ASTROLABE & SPOTLIGHT STAGE (unchanged & verified!)
  // ═══════════════════════════════════════════════════════════════════════════
  class ThemeSanctumStage {

    constructor(u) {
      this.fx=u.PixelFX;
      this.ctx=u.ctx;
      this.off=u.canvas(VW,VH);
      this.offCtx=this.off.getContext('2d');
      if(this.offCtx.createImageData&&this.offCtx.putImageData){
        try{this.imgData=this.offCtx.createImageData(VW,VH);}catch(_){}
      }
      this.time=0;
      this.themeId = 'discard';
      this.accent = THEME_ACCENTS.discard;
      this.astroAngle = 0;
      this.astroSpinBoost = 0;
      this.spotTargetX = 48;
      this.spotCurX = 48;
      this.spotVisible = true;
      this.rings = [];
      this.bursts = [];
    }


    paint(t,id) {
      if(!this.imgData||!this.imgData.data||!this.fx||!this.fx.createFrame)return false;
      if(this.themeId!==id)this.setTheme(id,this.lastTime!=null);
      this._update(Math.max(0,Math.min(.05,(t-(this.lastTime||t))/1000)));
      this.lastTime=t;
      this._render();
      return true;
    }
    _ensureFrame() {
      const PFX=this.fx;
      if (!PFX) return null;
      if (!this.frame) this.frame = PFX.createFrame(VW, VH, 0, 0);
      return PFX;
    }

    setTheme(themeId, pulse = true) {
      this.themeId = themeId || 'discard';
      this.accent = THEME_ACCENTS[this.themeId] || THEME_ACCENTS.discard;
      if (pulse) {
        this.astroSpinBoost = 2.6;
        this.rings.push({ x: 96, y: 74, r: 12, maxR: 88, life: 0.56, maxLife: 0.56, col: this.accent.main });
      }
    }

    setSpotlightScreenX(screenX, show = true) {
      this.spotVisible = Boolean(show);
      if (isFinite(screenX)) {
        this.spotTargetX = Math.max(16, Math.min(VW - 16, (screenX-this.viewport.x)*VW/this.viewport.w));
      }
    }

    triggerBurst(themeId, intense = false) {
      if (themeId) this.accent = THEME_ACCENTS[themeId] || this.accent;
      this.astroSpinBoost = intense ? 4.4 : 2.8;
      const cx = 160;
      const cy = 68;
      this.rings.push({ x: cx, y: cy, r: 10, maxR: intense ? 112 : 76, life: 0.62, maxLife: 0.62, col: this.accent.main });
      const n = intense ? 32 : 18;
      for (let i = 0; i < n; i++) {
        const a = (Math.PI * 2 * i) / n;
        const spd = (intense ? 44 : 28) + fxRand() * 48;
        this.bursts.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd * 0.65,
          s: fxRand() < 0.35 ? 2 : 1,
          life: 0.38 + fxRand() * 0.32,
          col: i % 3 === 0 ? '#ffffff' : (i % 2 === 0 ? this.accent.main : this.accent.sec)
        });
      }
    }

    _update(dt) {
      this.time += dt;
      this.astroAngle += (0.14 + this.astroSpinBoost) * dt;
      this.astroSpinBoost *= Math.pow(0.88, dt * 60);
      this.spotCurX += (this.spotTargetX - this.spotCurX) * Math.min(1, dt * 10);

      for (let i = this.rings.length - 1; i >= 0; i--) {
        this.rings[i].life -= dt;
        if (this.rings[i].life <= 0) this.rings.splice(i, 1);
      }
      for (let i = this.bursts.length - 1; i >= 0; i--) {
        const b = this.bursts[i];
        b.life -= dt;
        if (b.life <= 0) { this.bursts.splice(i, 1); continue; }
        b.vx *= Math.pow(0.92, dt * 60);
        b.vy *= Math.pow(0.92, dt * 60);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
    }

    _render() {
      const ctx = this.ctx;
      const PFX = this._ensureFrame();
      if (!ctx || !PFX || !this.frame) return;

      PFX.clearFrame(this.frame);
      const p = PFX.painterFor(this.frame);
      p.place(0, 0, false, 0);
      const mainC = PFX.hex(this.accent.main);
      const secC = PFX.hex(this.accent.sec);
      const whiteC = PFX.WHITE;

      const ax = 96;
      const ay = 68;
      const breathe = 0.88 + 0.12 * Math.sin(this.time * 1.4);
      p.glow(ax, ay, 72 * breathe, mainC, 0.13);
      p.glow(246, 56, 48, secC, 0.065);

      const outerR = 58;
      const outerTicks = 36;
      for (let i = 0; i < outerTicks; i++) {
        const ang = this.astroAngle + (Math.PI * 2 * i) / outerTicks;
        const x1 = ax + Math.cos(ang) * outerR;
        const y1 = ay + Math.sin(ang) * outerR * 0.82;
        if (i % 9 === 0) {
          const x2 = ax + Math.cos(ang) * (outerR + 6);
          const y2 = ay + Math.sin(ang) * (outerR + 6) * 0.82;
          p.line(x1, y1, x2, y2, mainC, 0.24);
          p.glow(x1, y1, 2.8, mainC, 0.22);
        } else if (i % 3 === 0) {
          p.rect(Math.round(x1), Math.round(y1), 2, 1, mainC, 0.18);
        } else {
          p.rect(Math.round(x1), Math.round(y1), 1, 1, secC, 0.1);
        }
      }

      const innerR = 38;
      const innerSegs = 24;
      for (let i = 0; i < innerSegs; i++) {
        const ang = -this.astroAngle * 1.45 + (Math.PI * 2 * i) / innerSegs;
        const x = ax + Math.cos(ang) * innerR;
        const y = ay + Math.sin(ang) * innerR * 0.82;
        p.rect(Math.round(x), Math.round(y), 1, 1, i % 6 === 0 ? whiteC : secC, i % 6 === 0 ? 0.34 : 0.14);
      }

      if (this.spotVisible) {
        const sx = this.spotCurX;
        const beamPulse = 0.095 + 0.03 * Math.sin(this.time * 2.2);
        p.glowLine(sx + 5, 16, sx, 98, 13, mainC, beamPulse);
        p.glowLine(sx + 5, 16, sx, 94, 5, whiteC, beamPulse * 0.45);
      }

      const daisCx = 94;
      const daisCy = 92;
      const daisRx = 74;
      const daisRy = 11;
      for (let i = 0; i < 32; i++) {
        const ang = (Math.PI * 2 * i) / 32 + this.time * 0.36;
        const px = daisCx + Math.cos(ang) * daisRx;
        const py = daisCy + Math.sin(ang) * daisRy;
        const front = 0.25 + 0.75 * ((Math.sin(ang) + 1) * 0.5);
        p.rect(Math.round(px), Math.round(py), i % 4 === 0 ? 2 : 1, 1, i % 8 === 0 ? whiteC : mainC, 0.46 * front);
      }

      for (let i = 0; i < 3; i++) {
        const lx = ((this.time * 9 + i * 115) % (VW + 70)) - 35;
        p.glowLine(lx + SKEW_DX * 0.5, 0, lx - SKEW_DX * 0.5, VH, 4, mainC, 0.032);
      }

      for (const r of this.rings) {
        const prog = 1 - r.life / r.maxLife;
        const rad = r.r + (r.maxR - r.r) * (1 - Math.pow(1 - prog, 2.5));
        const fade = (1 - prog) * 0.58;
        const col = PFX.hex(r.col);
        for (let i = 0; i < 32; i++) {
          const a = (Math.PI * 2 * i) / 32;
          p.rect(Math.round(r.x + Math.cos(a) * rad), Math.round(r.y + Math.sin(a) * rad * 0.72), 2, 1, col, fade);
        }
      }

      for (const b of this.bursts) {
        const a = Math.max(0, Math.min(1, b.life / 0.35));
        const col = PFX.hex(b.col);
        p.rect(Math.round(b.x), Math.round(b.y), b.s, b.s, col, a);
        if (a > 0.5) p.glow(b.x, b.y, 2.4, col, 0.22 * a);
      }

      PFX.composite(this.frame, this.imgData.data, null, 1.12);
      this.offCtx.putImageData(this.imgData, 0, 0);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const v=this.viewport;
      ctx.drawImage(this.off,0,0,VW,VH,v.x,v.y,v.w,v.h);
      ctx.restore();
    }
  }

  class TitleRainFX {
    constructor(u) {
      this.ctx=u.ctx;
      this.sprites=titleSprites(u);
      // Strict virtual pixel grid: 320x180 -> exact 4x integer scale to 1280x720
      this.VW = 320;
      this.VH = 180;
      this.HORIZON_VY = 118; // y = 472px
      this.HORIZON_Y = this.HORIZON_VY * 4;

      // 1. Pre-baked static pixel sky + stars + mountains + gothic ruins + obsidian bridge (320x118)
      this.staticSky = u.canvas(this.VW,this.HORIZON_VY);
      this.staticSkyCtx = this.staticSky.getContext('2d');
      this.staticSkyCtx.imageSmoothingEnabled = false;

      // 2. Dynamic pixel overlay (clouds, eclipse corona, pixel fire braziers, embers) at 320x118
      this.dynPx = u.canvas(this.VW,this.HORIZON_VY);
      this.dynPxCtx = this.dynPx.getContext('2d');
      this.dynPxCtx.imageSmoothingEnabled = false;

      // 3. Full upper world composition buffer (1280 x 472) -> reflected live into Mirror Lake!
      this.upperBuf = u.canvas(W,this.HORIZON_Y);
      this.upperCtx = this.upperBuf.getContext('2d');
      this.upperCtx.imageSmoothingEnabled = false;

      // 4. Foreground full-screen pixel overlay (320x180) for wind embers & atmospheric rain/sparks
      this.fgPx = u.canvas(this.VW,this.VH);
      this.fgPxCtx = this.fgPx.getContext('2d');
      this.fgPxCtx.imageSmoothingEnabled = false;

      this.running = false;
      this.rafId = null;
      this.lastTs = 0;
      this.time = 0;

      // Eclipse coordinates in 320x180 grid
      this.EX = 226;
      this.EY = 48;
      this.ER = 19;

      // Twin iron brazier coordinates on the obsidian bridge (320x180 grid)
      this.braziers = [
        { x: 162, y: 109, phase: 0.4 },
        { x: 294, y: 109, phase: 2.3 }
      ];

      // 4x4 Bayer ordered dithering matrix (values 0..15)
      this.bayer4 = [
        [ 0,  8,  2, 10],
        [12,  4, 14,  6],
        [ 3, 11,  1,  9],
        [15,  7, 13,  5]
      ];

      // Deterministic hash
      this._h01 = (i, s) => {
        let n = Math.imul(i + 37, 374761393) ^ Math.imul(s + 17, 668265263);
        n = Math.imul(n ^ (n >>> 13), 1274126177);
        return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
      };

      // Organic wind-sheared pixel cloud wisps (sculpted irregular silhouettes, never ruler-flat bars!)
      this.clouds = [
        { x: 16,  y: 26, w: 68, h: 7, spd: 1.4, layer: 'back',  lit: 0.28, seed: 1.1 },
        { x: 118, y: 20, w: 76, h: 8, spd: 1.1, layer: 'back',  lit: 0.62, seed: 2.7 },
        { x: 256, y: 18, w: 66, h: 7, spd: 1.3, layer: 'back',  lit: 0.72, seed: 4.3 },
        { x: 56,  y: 66, w: 86, h: 8, spd: 2.0, layer: 'front', lit: 0.45, seed: 5.9 },
        { x: 184, y: 71, w: 96, h: 7, spd: 2.4, layer: 'front', lit: 0.88, seed: 7.4 },
        { x: 264, y: 58, w: 64, h: 6, spd: 1.9, layer: 'front', lit: 0.75, seed: 9.1 }
      ];

      // Twinkling night stars in the calm dark left sky
      this.stars = [];
      for (let i = 0; i < 42; i++) {
        const sx = Math.floor(this._h01(i, 11) * 308) + 6;
        const sy = Math.floor(this._h01(i, 23) * 72) + 4;
        const dx = sx - this.EX;
        const dy = sy - this.EY;
        if (dx * dx + dy * dy < 38 * 38) continue; // keep corona zone clean
        this.stars.push({
          x: sx,
          y: sy,
          phase: this._h01(i, 37) * Math.PI * 2,
          spd: 1.1 + this._h01(i, 43) * 2.2,
          bright: this._h01(i, 53),
          cross: i % 9 === 0
        });
      }

      // Wind-swept golden hearth embers & ash motes drifting right-to-left across the entire scene
      this.embers = [];
      for (let i = 0; i < 48; i++) {
        const fromBrazier = i < 24;
        const b = this.braziers[i % 2];
        this.embers.push({
          fromBrazier,
          bx: b.x,
          by: b.y - 10,
          x: fromBrazier ? (b.x + (this._h01(i, 61) - 0.5) * 40) : (this._h01(i, 67) * this.VW),
          y: fromBrazier ? (b.y - 10 - this._h01(i, 71) * 65) : (this._h01(i, 73) * this.VH),
          vx: -(12 + this._h01(i, 79) * 24),
          vy: -(8 + this._h01(i, 83) * 18),
          phase: this._h01(i, 89) * Math.PI * 2,
          hot: this._h01(i, 97) > 0.35,
          life: this._h01(i, 101)
        });
      }

      // Subtle atmospheric night rain streaks (sparse & refined so fire & eclipse shine)
      this.rain = [];
      for (let i = 0; i < 34; i++) {
        this.rain.push({
          x: this._h01(i, 131) * (this.VW + 40),
          y: this._h01(i, 137) * this.VH,
          spd: 115 + this._h01(i, 149) * 55,
          len: i % 3 === 0 ? 5 : 3
        });
      }

      // 3-Hero Eclipse Warband Vanguard standing on the obsidian stone bridge beneath the Eclipse!
      // Clean breathing spacing between all 3 silhouettes so weapons & staves never collide!
      this.warband = [
        { unitId: 'f1_spellbladeadept', x: 742, y: 440, scale: 1.76, flipX: true,  phase: 0.2, rim: 'rgba(255, 206, 110, 0.72)' },
        { unitId: 'f1_3rdgeneral',      x: 896, y: 440, scale: 1.86, flipX: true,  phase: 1.4, rim: 'rgba(255, 190, 92, 0.78)' },
        { unitId: 'f3_allomancer',      x: 1066, y: 440, scale: 1.72, flipX: true, phase: 2.6, rim: 'rgba(255, 176, 86, 0.72)' }
      ];

      this._bakeStaticBackdrop();
    }

    _bayerPick(x, y, t, colA, colB) {
      const thresh = (this.bayer4[y & 3][x & 3] + 0.5) / 16;
      return t > thresh ? colB : colA;
    }

    _bakeStaticBackdrop() {
      const ctx = this.staticSkyCtx;
      const VW = this.VW;
      const HY = this.HORIZON_VY;

      // Curated 7-stop Dark-Fantasy Eclipse Sky Palette (obsidian indigo -> amethyst -> crimson dusk -> amber horizon)
      const skyStops = [
        '#06060f', // 0: zenith obsidian
        '#0b0a1a', // 1: deep midnight indigo
        '#131026', // 2: royal night slate
        '#1f1430', // 3: plum dusk
        '#341935', // 4: eclipse violet-wine
        '#562235', // 5: crimson horizon haze
        '#853a36', // 6: warm molten dusk near eclipse
        '#b85c3b'  // 7: bright horizon ember right below eclipse
      ];

      // 1. Ordered Bayer-dithered sky + radial eclipse atmospheric bloom (authentic 16-bit look!)
      for (let y = 0; y < HY; y++) {
        const ny = y / (HY - 1);
        for (let x = 0; x < VW; x++) {
          // Subtle directional warmth radiating from the Eclipse center (EX, EY) and low horizon
          const dx = (x - this.EX) / 118;
          const dy = (y - (this.EY + 16)) / 86;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const eclipseBloom = Math.max(0, 1 - dist);
          const horizonWarm = Math.pow(ny, 2.2) * (0.42 + 0.58 * Math.max(0, 1 - Math.abs(x - this.EX) / 210));
          // Keep far-left sky deeper & cleaner for razor-sharp title readability
          const leftDeepen = x < 145 ? (1 - x / 145) * 0.24 : 0;

          const val = Math.max(0, Math.min(0.999,
            ny * 0.56 + eclipseBloom * eclipseBloom * 0.44 + horizonWarm * 0.36 - leftDeepen
          ));
          const scaled = val * (skyStops.length - 1);
          const idx = Math.floor(scaled);
          const frac = scaled - idx;
          ctx.fillStyle = this._bayerPick(x, y, frac, skyStops[idx], skyStops[Math.min(skyStops.length - 1, idx + 1)]);
          ctx.fillRect(x, y, 1, 1);
        }
      }

      // 2. Far misty gothic mountain range (layered atmospheric perspective)
      const drawRidge = (baseY, amp1, amp2, freq1, freq2, phase, fillCol, rimCol, rimThresh) => {
        for (let x = 0; x < VW; x++) {
          const h = Math.round(
            Math.sin(x * freq1 + phase) * amp1 +
            Math.sin(x * freq2 + phase * 1.9) * amp2 +
            Math.cos(x * 0.14 + phase) * 2
          );
          const topY = Math.max(48, Math.min(HY - 4, baseY - h));
          ctx.fillStyle = fillCol;
          ctx.fillRect(x, topY, 1, HY - topY);
          // Warm eclipse rim-light along mountain crest facing the eclipse!
          if (rimCol) {
            const distX = Math.abs(x - this.EX);
            if (distX < rimThresh) {
              const rA = 1 - distX / rimThresh;
              if (this._bayerPick(x, topY, rA * 0.85, false, true)) {
                ctx.fillStyle = rimCol;
                ctx.fillRect(x, topY, 1, 1);
              }
            }
          }
        }
      };

      // Far ridge
      drawRidge(101, 11, 5, 0.024, 0.068, 0.8, '#151124', '#7a3b42', 145);

      // Distant ruined gothic spires flanking the right eclipse horizon (keeping left title zone calm & clean!)
      ctx.fillStyle = '#120f22';
      const rightSpires = [
        { cx: 144, w: 6, h: 20 },
        { cx: 306, w: 9, h: 34 },
        { cx: 315, w: 6, h: 24 }
      ];
      for (const sp of rightSpires) {
        for (let dy = 0; dy < sp.h; dy++) {
          const p = dy / sp.h;
          const hw = Math.max(0, Math.floor((0.16 + p * 0.84) * (sp.w * 0.5)));
          ctx.fillRect(sp.cx - hw, HY - sp.h + dy - 6, hw * 2 + 1, 1);
        }
        // Subtle eclipse rim edge facing center
        ctx.fillStyle = '#733840';
        const rimSide = sp.cx > this.EX ? -1 : 1;
        ctx.fillRect(sp.cx + rimSide, HY - sp.h - 2, 1, Math.floor(sp.h * 0.55));
        ctx.fillStyle = '#120f22';
      }

      // Midground dark crags & ruined viaduct arches on right
      drawRidge(109, 7, 4, 0.036, 0.095, 2.4, '#0c0a17', '#a8533b', 110);

      // Ruined gothic aqueduct pillars emerging from the right cliff
      ctx.fillStyle = '#0a0814';
      for (const ax of [188, 224, 260, 296]) {
        ctx.fillRect(ax, 102, 7, HY - 102);
        // Arch span between pillars
        if (ax < 296) {
          for (let dx = 0; dx < 30; dx++) {
            const u = (dx - 15) / 15;
            const archBot = 109 - Math.round(Math.sqrt(Math.max(0, 1 - u * u)) * 5);
            ctx.fillRect(ax + 6 + dx, 102, 1, Math.max(1, archBot - 102));
          }
        }
      }

      // 3. Soft Bayer-dithered mist hugging the lake horizon
      for (let y = HY - 12; y < HY; y++) {
        const p = (y - (HY - 12)) / 12;
        for (let x = 0; x < VW; x++) {
          const nearE = Math.max(0, 1 - Math.abs(x - this.EX) / 145);
          if (this._bayerPick(x, y, p * (0.28 + nearE * 0.28), false, true)) {
            ctx.fillStyle = nearE > 0.35 ? '#61333b' : '#25203a';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }

      // 4. Majestic Weathered Obsidian Stone Bridge / Sanctum Pier (vx = 148..320, vy = 109..118)
      const bx0 = 152;
      const by = 110;
      // Broken carved prow steps at left edge of bridge
      ctx.fillStyle = '#07060d';
      ctx.fillRect(bx0 - 4, by + 2, 4, 6);
      ctx.fillRect(bx0 - 2, by, 2, 8);
      ctx.fillStyle = '#292238';
      ctx.fillRect(bx0 - 3, by + 2, 3, 2);

      // Main bridge deck & stone masonry courses
      ctx.fillStyle = '#080710';
      ctx.fillRect(bx0, by - 1, VW - bx0, 1); // crisp top outline
      // Eclipse & firelit bevel along bridge top surface
      for (let x = bx0; x < VW; x++) {
        const dB1 = Math.abs(x - this.braziers[0].x);
        const dB2 = Math.abs(x - this.braziers[1].x);
        const warm = Math.max(Math.max(0, 1 - dB1 / 34), Math.max(0, 1 - dB2 / 34));
        ctx.fillStyle = warm > 0.55 ? '#c78548' : warm > 0.2 ? '#734a42' : '#433852';
        ctx.fillRect(x, by, 1, 1);
      }
      ctx.fillStyle = '#221d30';
      ctx.fillRect(bx0, by + 1, VW - bx0, 3);
      ctx.fillStyle = '#14111f';
      ctx.fillRect(bx0, by + 4, VW - bx0, 4);

      // Stone block mortar joints + subtle moss/cracks
      for (let x = bx0 + 6; x < VW; x += 12) {
        ctx.fillStyle = '#090812';
        ctx.fillRect(x, by + 1, 1, 3);
        ctx.fillRect(x + 6, by + 4, 1, 4);
        ctx.fillStyle = '#362d47';
        ctx.fillRect(x + 1, by + 1, 2, 1);
      }
      // Subtle engraved gold-bronze trim along bridge fascia
      ctx.fillStyle = '#5e4334';
      ctx.fillRect(bx0 + 4, by + 4, VW - bx0 - 4, 1);
      // Heavy support piers descending into lake
      for (const px of [162, 212, 266, 308]) {
        ctx.fillStyle = '#090812';
        ctx.fillRect(px - 3, by + 5, 9, HY - (by + 5));
        ctx.fillStyle = '#1d182b';
        ctx.fillRect(px - 2, by + 5, 6, HY - (by + 5));
        ctx.fillStyle = '#382e4a';
        ctx.fillRect(px - 2, by + 5, 1, HY - (by + 5));
      }

      // 5. Twin Carved Stone Pedestals & Wrought-Iron Fire Braziers
      for (const b of this.braziers) {
        const x = b.x;
        const y = b.y;
        // Stone pedestal base
        ctx.fillStyle = '#07060d';
        ctx.fillRect(x - 5, y - 10, 11, 11);
        ctx.fillStyle = '#262034';
        ctx.fillRect(x - 4, y - 3, 9, 3);
        ctx.fillStyle = '#3b324e';
        ctx.fillRect(x - 4, y - 3, 9, 1);
        // Iron column
        ctx.fillStyle = '#1d192b';
        ctx.fillRect(x - 2, y - 9, 5, 6);
        ctx.fillStyle = '#4e4263';
        ctx.fillRect(x - 1, y - 9, 1, 6);
        // Iron fire bowl
        ctx.fillStyle = '#080710';
        ctx.fillRect(x - 6, y - 13, 13, 4);
        ctx.fillStyle = '#3b3047';
        ctx.fillRect(x - 5, y - 12, 11, 2);
        ctx.fillStyle = '#9e5c34';
        ctx.fillRect(x - 4, y - 13, 9, 1); // rim glowing from fire
      }
    }

    _drawCloudRibbon(pctx, c, t) {
      const cx = Math.floor(c.x);
      const cy = c.y;
      const w = c.w;
      const h = c.h;
      const seed = c.seed || 1;
      const centerE = this.EX;

      // Sculpted organic column-by-column pixel cloud profile (billowy stepped top, wispy feathered bottom!)
      for (let dx = 0; dx < w; dx++) {
        const px = cx + dx;
        if (px < 0 || px >= this.VW) continue;
        const u = dx / Math.max(1, w - 1); // 0..1 across width
        const env = Math.sin(u * Math.PI); // tapers cleanly to 0 at both tips
        if (env < 0.08) continue;

        const billow =
          0.52 +
          0.26 * Math.sin(u * 8.5 + seed) +
          0.16 * Math.cos(u * 17.0 - seed * 1.6) +
          0.08 * Math.sin(u * 29.0 + seed * 2.3);
        const topH = Math.max(1, Math.round(env * billow * h));
        const botH = Math.max(0, Math.round(env * (0.35 + 0.3 * Math.sin(u * 11 + seed * 0.7)) * 2));
        const yTop = cy - topH;
        const yBot = cy + botH;

        const distE = Math.abs(px - centerE);
        const lit = c.lit * Math.max(0, 1 - distE / 128);

        for (let py = yTop; py <= yBot; py++) {
          if (py < 0 || py >= this.HORIZON_VY) continue;
          const isTopRim = (py === yTop) && (cy > this.EY);
          const isBotRim = (py === yBot) && (cy <= this.EY);
          if ((isTopRim || isBotRim) && lit > 0.24) {
            if (lit > 0.62 && this._bayerPick(px, py, lit, false, true)) {
              pctx.fillStyle = '#e08248';
            } else if (this._bayerPick(px, py, lit * 0.9, false, true)) {
              pctx.fillStyle = '#7c3844';
            } else {
              pctx.fillStyle = '#1b152e';
            }
          } else {
            // Subtle inner dark-slate depth shading
            const innerNorm = (py - yTop) / Math.max(1, yBot - yTop);
            pctx.fillStyle = innerNorm < 0.45 ? '#171329' : '#0f0c1d';
          }
          pctx.fillRect(px, py, 1, 1);
        }
      }
    }

    _drawLivingEclipse(pctx, t) {
      const ex = this.EX;
      const ey = this.EY;
      const r = this.ER;

      // 1. Subtle diagonal pixel crepuscular rays radiating behind the Eclipse
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + t * 0.06;
        const len = 32 + Math.sin(t * 1.1 + i * 2.1) * 7;
        for (let d = r + 2; d < r + len; d += 2) {
          const px = Math.round(ex + Math.cos(ang) * d);
          const py = Math.round(ey + Math.sin(ang) * d);
          const a = (1 - (d - r) / len) * 0.28;
          if (a <= 0.03) continue;
          pctx.fillStyle = `rgba(255, 178, 86, ${a.toFixed(3)})`;
          pctx.fillRect(px, py, 1, 1);
        }
      }

      // 2. Animated writhing pixel solar corona (strict pixel-grid radial noise)
      const maxR = r + 13;
      for (let dy = -maxR; dy <= maxR; dy++) {
        for (let dx = -maxR; dx <= maxR; dx++) {
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < r - 0.5 || dist > maxR) continue;
          const ang = Math.atan2(dy, dx);
          // Layered animated corona tongues
          const wave =
            Math.sin(ang * 5 + t * 0.9) * 2.4 +
            Math.sin(ang * 11 - t * 1.55) * 1.6 +
            Math.cos(ang * 17 + t * 2.2) * 0.9;
          const rimExtent = 4.6 + Math.max(0, wave) * 1.35;
          const dr = dist - r;
          if (dr < 0 || dr > rimExtent) continue;

          const norm = dr / rimExtent;
          if (norm < 0.24) {
            pctx.fillStyle = '#fff9dc';
          } else if (norm < 0.50) {
            pctx.fillStyle = '#ffd05c';
          } else if (norm < 0.76) {
            pctx.fillStyle = this._bayerPick(ex + dx, ey + dy, (norm - 0.50) / 0.26, '#f58436', '#c93c34');
          } else {
            if (!this._bayerPick(ex + dx, ey + dy, 1 - (norm - 0.76) / 0.24, false, true)) continue;
            pctx.fillStyle = '#8c2432';
          }
          pctx.fillRect(ex + dx, ey + dy, 1, 1);
        }
      }

      // 3. Obsidian pitch-black eclipsed sun disc
      pctx.fillStyle = '#06050c';
      const r2 = (r - 0.4) * (r - 0.4);
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy <= r2) {
            pctx.fillRect(ex + dx, ey + dy, 1, 1);
          }
        }
      }

      // 4. Razor-sharp Diamond-Ring Flare gleaming at 8:30 o'clock (cleanly above clouds, pointing toward title!)
      const flareAng = Math.PI * 0.84;
      const fx = Math.round(ex + Math.cos(flareAng) * r);
      const fy = Math.round(ey + Math.sin(flareAng) * r);
      const pulse = 0.72 + 0.28 * Math.sin(t * 2.6);
      const arm = Math.round(5 + pulse * 4);
      pctx.fillStyle = '#ffd978';
      pctx.fillRect(fx - arm, fy, arm * 2 + 1, 1);
      pctx.fillRect(fx, fy - Math.round(arm * 0.75), 1, Math.round(arm * 1.5) + 1);
      // Subtle diagonal star-glint pixels
      pctx.fillStyle = '#ffbf54';
      pctx.fillRect(fx - 2, fy - 2, 1, 1);
      pctx.fillRect(fx + 2, fy - 2, 1, 1);
      pctx.fillRect(fx - 2, fy + 2, 1, 1);
      pctx.fillRect(fx + 2, fy + 2, 1, 1);
      pctx.fillStyle = '#ffffff';
      pctx.fillRect(fx - 1, fy - 1, 3, 3);
      pctx.fillRect(fx - 2, fy, 5, 1);
      pctx.fillRect(fx, fy - 2, 1, 5);
    }

    _drawPixelBrazierFire(pctx, bx, by, t, phase) {
      // Pure pixelfx-style procedural pixel fire inside the iron bowl (320x180 grid)
      const baseY = by - 13;
      for (let dy = 0; dy < 15; dy++) {
        const ny = dy / 14;
        const sway = Math.round(Math.sin(t * 9.5 + phase + dy * 0.55) * (0.4 + ny * 2.2) - ny * 1.4);
        const halfW = Math.max(0, Math.round((1 - ny * 0.92) * 3.8 + Math.sin(t * 14 + dy + phase) * 0.55));
        for (let dx = -halfW; dx <= halfW; dx++) {
          const edgeDist = Math.abs(dx) / Math.max(1, halfW + 0.5);
          const heat = (1 - ny * 0.85) * (1 - edgeDist * 0.45);
          if (heat < 0.14) continue;
          let col = '#b82534';
          if (heat > 0.78) col = '#fffce0';
          else if (heat > 0.58) col = '#ffd452';
          else if (heat > 0.36) col = '#ff7b29';
          pctx.fillStyle = col;
          pctx.fillRect(bx + dx + sway, baseY - dy, 1, 1);
        }
      }
      // Detached dancing flame spark tip
      const sparkT = (t * 2.4 + phase) % 1;
      const sx = Math.round(bx - sparkT * 6 + Math.sin(t * 7 + phase) * 2);
      const sy = Math.round(baseY - 12 - sparkT * 10);
      pctx.fillStyle = sparkT < 0.5 ? '#ffe078' : '#e85b30';
      pctx.fillRect(sx, sy, 1, 1);
    }

    render(dt) {
      const ctx = this.ctx;
      const uctx = this.upperCtx;
      const dctx = this.dynPxCtx;
      const fctx = this.fgPxCtx;
      if (!ctx || !uctx || !dctx || !fctx) return;

      const t = this.time;
      const VW = this.VW;
      const VH = this.VH;
      const HY = this.HORIZON_VY;

      // ═══ STEP 1: Dynamic Pixel Sky, Stars, Back Clouds, Living Eclipse, Front Clouds, Braziers (320x118) ═══
      dctx.clearRect(0, 0, VW, HY);
      dctx.drawImage(this.staticSky, 0, 0);

      // Twinkling pixel stars
      for (const st of this.stars) {
        const tw = 0.45 + 0.55 * Math.sin(t * st.spd + st.phase);
        const a = (0.28 + st.bright * 0.62) * tw;
        dctx.fillStyle = st.bright > 0.75 ? `rgba(255, 240, 204, ${a.toFixed(2)})` : `rgba(196, 214, 248, ${a.toFixed(2)})`;
        dctx.fillRect(st.x, st.y, 1, 1);
        if (st.cross && tw > 0.82) {
          dctx.fillStyle = `rgba(255, 232, 176, ${(a * 0.45).toFixed(2)})`;
          dctx.fillRect(st.x - 1, st.y, 3, 1);
          dctx.fillRect(st.x, st.y - 1, 1, 3);
        }
      }

      // Back clouds behind Eclipse
      for (const c of this.clouds) {
        c.x -= c.spd * dt;
        if (c.x + c.w < -12) c.x = VW + 12;
        if (c.layer === 'back') this._drawCloudRibbon(dctx, c, t);
      }

      // The Living Solar Eclipse!
      this._drawLivingEclipse(dctx, t);

      // Front clouds drifting softly across lower eclipse rim
      for (const c of this.clouds) {
        if (c.layer === 'front') this._drawCloudRibbon(dctx, c, t);
      }

      // Twin blazing pixel-art iron braziers on the stone bridge
      for (const b of this.braziers) {
        this._drawPixelBrazierFire(dctx, b.x, b.y, t, b.phase);
      }

      // ═══ STEP 2: Composite Upper World at 1280x472 (4x pixel sky/bridge + Live Duelyst Heroes!) ═══
      uctx.clearRect(0, 0, W, this.HORIZON_Y);
      uctx.imageSmoothingEnabled = false;
      uctx.drawImage(this.dynPx, 0, 0, VW, HY, 0, 0, W, this.HORIZON_Y);

      // Subtle breathing warm firelight pools from twin braziers onto bridge & heroes
      uctx.save();
      uctx.globalCompositeOperation = 'lighter';
      for (const b of this.braziers) {
        const flick = 0.86 + Math.sin(t * 7.8 + b.phase) * 0.10 + Math.cos(t * 13.4 + b.phase) * 0.04;
        const bx = b.x * 4;
        const by = (b.y - 15) * 4;
        const rad = 116 * flick;
        const g = uctx.createRadialGradient(bx, by, 4, bx, by, rad);
        g.addColorStop(0, `rgba(255, 210, 108, ${(0.34 * flick).toFixed(3)})`);
        g.addColorStop(0.45, `rgba(235, 114, 46, ${(0.14 * flick).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        uctx.fillStyle = g;
        uctx.fillRect(bx - rad, by - rad, rad * 2, rad * 2);
      }
      uctx.restore();

      // Live Animated Duelyst Eclipse Warband standing heroically on the bridge!
      const sprites = this.sprites;
      if (sprites && sprites.drawUnit) {
        for (const h of this.warband) {
          // Crisp dark pixel ground contact shadow on bridge slabs
          uctx.fillStyle = 'rgba(5, 4, 12, 0.78)';
          uctx.fillRect(Math.round(h.x - 28), Math.round(h.y - 2), 56, 6);
          sprites.drawUnit(uctx, h.unitId, 'idle', t + h.phase, h.x, h.y, {
            scale: h.scale,
            flipX: h.flipX,
            alpha: 1,
            outlineColor: h.rim
          });
        }
      }

      // ═══ STEP 3: Blit Upper World + Real-Time Shimmering Pixel Mirror Lake Reflection! ═══
      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.upperBuf, 0, 0);

      // Mirror Lake (y = HORIZON_Y .. H): flip upperBuf into crisp 4px-tall wavy pixel scanlines!
      const lakeH = H - this.HORIZON_Y;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, this.HORIZON_Y, W, lakeH);
      ctx.clip();

      // Deep nocturnal lake base
      ctx.fillStyle = '#070712';
      ctx.fillRect(0, this.HORIZON_Y, W, lakeH);

      // Scanline wavy reflection strips (4px = 1 virtual pixel row!)
      const stripH = 4;
      for (let sy = 0; sy < lakeH; sy += stripH) {
        const progress = sy / lakeH; // 0 at horizon -> 1 at bottom foreground
        // Sample flipped source row from upperBuf (compressed vertically so the FULL Solar Eclipse ring reflects proudly in the Mirror Lake!)
        const srcY = Math.max(0, Math.min(this.HORIZON_Y - stripH, Math.floor(this.HORIZON_Y - stripH - sy * 1.62)));
        const wave = Math.sin(t * 2.3 + sy * 0.11 + Math.sin(t * 0.9 + sy * 0.04) * 1.4);
        const shiftPx = Math.round(wave * (1.1 + progress * 3.4)) * 4; // snapped to exact 4px pixel grid!
        ctx.globalAlpha = 0.66 - progress * 0.22;
        ctx.drawImage(
          this.upperBuf,
          0, srcY, W, stripH,
          shiftPx, this.HORIZON_Y + sy, W, stripH
        );
      }
      ctx.globalAlpha = 1;

      // Subtle horizontal dark-indigo lake depth glaze + crisp water-horizon separator line
      const lakeTint = ctx.createLinearGradient(0, this.HORIZON_Y, 0, H);
      lakeTint.addColorStop(0, 'rgba(10, 10, 24, 0.28)');
      lakeTint.addColorStop(0.55, 'rgba(7, 8, 20, 0.48)');
      lakeTint.addColorStop(1, 'rgba(4, 5, 12, 0.78)');
      ctx.fillStyle = lakeTint;
      ctx.fillRect(0, this.HORIZON_Y, W, lakeH);

      // Crisp 1-virtual-pixel horizon shimmer line
      ctx.fillStyle = 'rgba(224, 152, 92, 0.26)';
      ctx.fillRect(0, this.HORIZON_Y, W, 4);
      ctx.restore();

      // ═══ STEP 4: Foreground Wind-Swept Golden Embers & Sparse Atmospheric Drizzle (320x180 -> 4x) ═══
      fctx.clearRect(0, 0, VW, VH);

      // Subtle pixel water glint bars on lake surface
      for (let i = 0; i < 16; i++) {
        const wy = HY + 4 + Math.floor(this._h01(i, 211) * (VH - HY - 8));
        const baseX = this.EX + Math.round((this._h01(i, 223) - 0.5) * 90);
        const wx = Math.round(baseX + Math.sin(t * 2.1 + i * 1.7) * 5);
        const ww = 3 + Math.floor(this._h01(i, 229) * 8);
        const a = 0.14 + 0.18 * (0.5 + 0.5 * Math.sin(t * 3.2 + i * 2.3));
        fctx.fillStyle = `rgba(255, 198, 114, ${a.toFixed(2)})`;
        fctx.fillRect(wx, wy, ww, 1);
      }

      // Sparse delicate wind-driven night drizzle (crisp 1px streaks)
      for (const r of this.rain) {
        r.x -= r.spd * 0.22 * dt;
        r.y += r.spd * dt;
        if (r.y > VH + 6) {
          r.y = -6;
          r.x = ((r.x + 173) % (VW + 36));
        }
        if (r.x < -6) r.x += VW + 36;
        const nearGlow = Math.abs(r.x - this.EX) < 62 && r.y < HY + 12;
        fctx.fillStyle = nearGlow ? 'rgba(255, 204, 134, 0.24)' : 'rgba(154, 178, 224, 0.15)';
        for (let s = 0; s < r.len; s++) {
          fctx.fillRect(Math.round(r.x + s * 0.22), Math.round(r.y - s), 1, 1);
        }
      }

      // Wind-swept glowing golden & ember-red sparks drifting right-to-left!
      for (const e of this.embers) {
        e.x += e.vx * dt;
        e.y += (e.vy + Math.sin(t * 2.6 + e.phase) * 7) * dt;
        if (e.x < -4 || e.y < -4) {
          if (e.fromBrazier) {
            e.x = e.bx + (Math.sin(t * 7 + e.phase) * 3);
            e.y = e.by;
          } else {
            e.x = VW + 2;
            e.y = 20 + ((e.y + 97) % (VH - 24));
          }
        }
        const flicker = 0.45 + 0.55 * Math.abs(Math.sin(t * 4.5 + e.phase));
        fctx.globalAlpha = Math.min(1, flicker * 0.92);
        fctx.fillStyle = e.hot ? (flicker > 0.78 ? '#fff6cc' : '#ffbe4f') : '#e85b35';
        fctx.fillRect(Math.round(e.x), Math.round(e.y), 1, 1);
      }
      fctx.globalAlpha = 1;

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.fgPx, 0, 0, VW, VH, 0, 0, W, H);
      ctx.restore();
    }
  }


// 图鉴演武沿用 js/atlasDemo.js、frostDemo.js 的独立战局和 frostGallery.js 的题面。
// 动画读取已结算的步骤，换位时重算演武，始终保留正在玩的远征。
function createDemo(G) {
  const MT={V14_DATA:G.D,V14_ENGINE:G.E};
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
})(MT);

// 图鉴里的一手演武。只在局部战局上调用实战引擎，结果不交给成就、存档或战斗界面。
(function (MT) {
  'use strict';

  // 只指定阵容和起始条件。1 号位最先出手，翻转阵容后仍然交给同一引擎。
  const tree = 't_frz_shard', wolf = 'u_frz_iceguard', golem = 'u_frz_chisel';
  const examples = {
    r_frz_scale: [0, tree, wolf, golem],
    r_frz_nova: [0, tree, wolf, golem],
    r_frz_keep: [0, tree, wolf, 'u_frz_lancer'],
    r_frz_armor: [0, tree, wolf, 'u_frz_lancer'],
    r_frz_mult: [0, tree, wolf, 'u_frz_lancer'],
    r_frz_retrig: [3, tree, golem, 'u_core_twinblade'],
    r_duo_iceknife: [2, tree, 'u_disc_juggler', golem],
    r_duo_frostvenom: [3, 'u_poi_dart', tree, golem]
  };
  const guests = new Set(['u_core_twinblade', 'u_disc_juggler', 'u_poi_dart']);
  function example(relicId) {
    if (!Object.prototype.hasOwnProperty.call(examples, relicId)) return null;
    const [initialFrost, ...ids] = examples[relicId];
    return { ids, initialFrost };
  }

  // 只在临时副本上对照带/不带秘宝的同一次反击。两个秘宝均在我方出手之后生效。
  function compareEnd(battle, relicId) {
    function end(equipped) {
      const b = JSON.parse(JSON.stringify(battle));
      if (!equipped) b.relics = [];
      const hp = b.squadHp;
      MT.V14_ENGINE.onBossActAndRoundEnd(b, b.slots, b.hand, b.intent, [...b.slots, ...b.hand]);
      return { lost: hp - b.squadHp, frost: b.bossFrost };
    }
    const before = end(false), after = end(true);
    return relicId === 'r_frz_keep'
      ? `回合末冰霜 ${before.frost}→${after.frost} 层`
      : `反击掉血 ${before.lost}→${after.lost}`;
  }

  function run(ids, relicId = null, initialFrost = 0, heldId = null) {
    const D = MT.V14_DATA;
    const E = MT.V14_ENGINE;
    if (!Array.isArray(ids) || ids.length !== 3 || !Number.isSafeInteger(initialFrost) || initialFrost < 0) {
      throw new RangeError('演武需要三个号位和非负整数的初始冰霜');
    }
    // 和演出工坊一样，使用本地 uid 和独立的计数器，避免消耗正式实例序号及随机数。
    function unit(id, i) {
      const tpl = D.SHOP_HEROES.find(h => h.id === id && (h.theme === 'frost' || guests.has(id)));
      if (!tpl) throw new RangeError('演武队员应来自极寒图鉴或指定搭档');
      return { ...tpl, tplId: id, uid: 'demo_' + i, baseAtk: tpl.atk, fx: {} };
    }
    if (heldId !== null && heldId !== 'u_frz_wisp') throw new RangeError('仅支持白翼霜龙留手演示');
    const slots = Array.from(ids, unit);
    const hand = heldId ? [unit(heldId, 'hand')] : [];
    const relics = [];
    if (relicId) {
      const tpl = D.RELICS.find(r => r.id === relicId && r.theme.split('+').includes('frost'));
      if (!tpl) throw new RangeError('演武秘宝应来自极寒图鉴');
      relics.push({ ...tpl, uid: 'demo_relic', state: tpl.initState ? tpl.initState() : {} });
    }
    const battle = {
      _bUid: 'frost_demo', wave: 1, round: 1, heroPassive: null,
      bossCfg: { traits: [] }, bossHp: 1000, bossMaxHp: 1000, bossShield: 0, bossPoison: 0,
      bossFrost: initialFrost, bossFrozen: false,
      intent: relicId === 'r_frz_armor' ? { kind: 'heavy', cat: 'hit', dmg: 100 } : { kind: 'prep', cat: 'prep', dmg: 0 },
      squadHp: 100, squadMaxHp: 100, squadShield: 0,
      slots, relics, hand, drawPile: [], discardPile: [], exhaustPile: []
    };
    const snapshot = () => ({
      hp: battle.bossHp, frost: battle.bossFrost, frozen: battle.bossFrozen, poison: battle.bossPoison,
      threshold: E.freezeAtOf(battle), shield: battle.squadShield
    });
    const initial = snapshot();
    const steps = [];
    const ends = [0];
    const result = E.executeStrike(battle, slots, hand, [...slots, ...hand], (i, eventCount) => {
      const before = steps.length ? steps[steps.length - 1] : initial;
      steps.push({ id: ids[i], ...snapshot(), damage: before.hp - battle.bossHp });
      ends.push(eventCount);
    });
    // 守值在上阵时统一到账，与出手后额外获得的护盾分开显示。
    initial.shield = result.defTotal;
    // 遇到提前击败时，保留尚未行动的号位，播放器可以直接跳过。
    while (steps.length < ids.length) {
      steps.push({ id: ids[steps.length], ...snapshot(), damage: 0, skipped: true });
    }
    steps.forEach((step, i) => {
      // 同一号位可有多次命中。按事件顺序扣除过量伤害，毒爆、冻结附伤只计一次。
      const events = step.skipped ? [] : result.events.slice(ends[i], ends[i + 1]);
      step.bonusDamage = step.poisonDamage = 0;
      step.knives = step.knifeDamage = 0;
      step.retriggers = step.retriggerDamage = 0;
      let left = step.damage;
      for (const e of events) {
        if (!['strike', 'fx_damage', 'poison_detonate'].includes(e.type)) continue;
        const dealt = Math.min(left, e.dmg);
        left -= dealt;
        if (e.type !== 'strike') {
          step.bonusDamage += dealt;
          if (e.type === 'poison_detonate') step.poisonDamage += dealt;
        } else if (e.isKnife) {
          step.knives++;
          step.knifeDamage += dealt;
        } else if (e.isRetrigger) {
          step.retriggers++;
          step.retriggerDamage += dealt;
        }
      }
      step.strikeDamage = step.damage - step.bonusDamage;
    });
    const report = { initial, steps, damage: initial.hp - battle.bossHp };
    if (battle.bossHp > 0 && (relicId === 'r_frz_keep' || relicId === 'r_frz_armor')) {
      report.endText = compareEnd(battle, relicId);
    }
    return report;
  }

  MT.FrostDemo = { run, example };
})(MT);

  const D=G.D;
  const unit=id=>D.SHOP_HEROES.find(h=>h.id===id);
  const tree='t_frz_shard',wolf='u_frz_iceguard',rock='u_frz_chisel';
  const sampleIds=[tree,wolf,rock];
  const examples={
    t_frz_shatter:[[tree,rock,'t_frz_shatter'],3],
    t_frz_lord:[[tree,wolf,'t_frz_lord']],
    t_frz_bridge:[['t_frz_bridge',tree,rock]],
    u_frz_whisper:[[tree,rock,'u_frz_whisper'],3],
    u_frz_lancer:[[tree,wolf,'u_frz_lancer']],
    u_frz_wisp:[[tree,'t_frz_shatter',rock]],
    u_frz_warden:[['u_frz_warden',tree,rock]],
    u_frz_avalanche:[[tree,rock,'u_frz_avalanche'],3],
    u_frz_queen:[[tree,rock,'u_frz_queen']]
  };
  const note={
    t_frz_lord:'放在叠冰队友之后，用掉冰霜换取更高伤害。',
    t_frz_shatter:'先冻结，再让巨犀命中，触发增伤和永久成长。',
    t_frz_bridge:'放在最右侧 1 号位，先拿护盾再叠冰。',
    u_frz_lancer:'让队友先叠冰，最后出手就能吃到更多加攻。',
    u_frz_queen:'冰剑姬在场，第一次冻结只需 4 层冰霜。',
    u_frz_avalanche:'观察冻结瞬间的额外伤害，女巫无需先出手。',
    u_frz_wisp:'白翼霜龙留在手中，每次队友命中多叠 1 层。',
    u_frz_whisper:'让岩魔先冻结，冰小鬼再出手。',
    r_frz_scale:'观察后续队友的伤害，每次施加冰霜都会加攻。',
    r_frz_mult:'先叠冰再出手，观察全队增伤。',
    r_frz_keep:'演武后对比装备前后在回合末保留的冰霜层数。',
    r_frz_armor:'首领将发动 100 点重击，演武后对比装备前后的掉血量。',
    r_frz_nova:'首领有 1000 生命，冻结时八芒星额外造成 200 伤害。',
    r_frz_retrig:'冻结后，让巨岩卫的再动获得增伤。',
    r_duo_iceknife:'观察飞刀命中时额外叠加的冰霜。',
    r_duo_frostvenom:'让短鳄先挂毒，冻结时立刻结算剧毒。'
  };
  function arrangement(h){
    if(!h.theme.split('+').includes('frost'))return MT.AtlasDemo.example(h.id);
    if(!h.unitId)return MT.FrostDemo.example(h.id);
    const [ids,initialFrost=0]=examples[h.id]||[sampleIds];
    return {ids,initialFrost};
  }
  function verdict(s,st){
    if(s.report.verdict)return s.report.verdict;
    const id=s.h.id;
    const lead='合计 '+s.report.damage+' 伤害　';
    const steps=s.report.steps;
    if(s.report.endText)return lead+'装备前后　'+s.report.endText;
    if(id==='u_frz_wisp'&&st.frozen)return lead+'霜龙留手追加冰霜，冻结成功。';
    if(id==='t_frz_lord'){
      const i=s.ids.indexOf(id);
      return lead+(i&&steps[i-1].frost?'巨剑骑消耗了 '+steps[i-1].frost+' 层冰霜。':'巨剑骑出手前缺少冰霜。');
    }
    if(st.frozen){
      const extra=steps.reduce((n,e)=>n+e.bonusDamage,0);
      return lead+(extra?'已冻结，含 '+extra+' 点附伤。':'冻结成功，首领跳过行动。');
    }
    if(!s.ids.includes(rock))return lead+'剩余 '+st.frost+' 层冰霜，配合冻结卡可控场。';
    return lead+(st.frost>=st.threshold?'岩魔出手太早，试试把它放到 3 号位。':'冻结时层数不足，换个顺序试试。');
  }
  function describeStep(step){
    if(!step)return '从右侧 1 号位开始出手';
    if(step.text)return step.text;
    if(step.skipped)return '此位未出手';
    const extra=step.poisonDamage?'毒爆 '+step.poisonDamage:step.bonusDamage?'附伤 '+step.bonusDamage:
      step.knives?'飞刀 '+step.knifeDamage:step.retriggers?'再动 '+step.retriggerDamage:'';
    return unit(step.id).shortName+'　'+step.damage+' 伤害'+(extra?'（含'+extra+'）':'');
  }

  function setup(h) {
    const spec=arrangement(h);
    const s={h,ids:spec.ids.slice(),original:spec.ids,ice:spec.initialFrost||0,
      frost:h.theme.split('+').includes('frost'),note:spec.note||note[h.id]||'右侧 1 号位先手，点击两个位置可交换站位。'};
    recalc(s);
    s.base=s.report.damage;
    return s;
  }
  function recalc(s){
    s.report=s.frost?MT.FrostDemo.run(s.ids,s.h.unitId?null:s.h.id,s.ice,s.h.id==='u_frz_wisp'?s.h.id:null)
      :MT.AtlasDemo.run(s.h.id,s.ids);
    s.turns=s.report.steps.map((step,i)=>step.skipped?-1:i).filter(i=>i>=0);
    s.selected=null;s.started=null;
  }
  return {setup,recalc,verdict,describeStep,unit};
}
