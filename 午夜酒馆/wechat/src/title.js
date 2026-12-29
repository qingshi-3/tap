'use strict';

// 原版首页 SVG 的整数像素块，依照源路径顺序上色。每种颜色后依次是 x、y、宽、高。
const ART={
  orb:[
    ['#229edc',4,0,4,14,2,2,2,10,8,2,2,10,0,5,2,4,10,5,2,4],
    ['#67dcff',4,0,4,7,2,2,2,5,8,2,2,5,0,5,2,2,10,5,2,2],
    ['#edffff',3,3,3,3],
  ],
  daily:[
    ['#ad4d32',1,6,18,5,2,11,16,7],
    ['#ff8056',2,7,16,3,3,12,14,4],
    ['#ffce62',4,2,4,6,12,2,4,6,3,3,1,5,8,3,1,15,11,3,1,15,16,3,1,5,9,4,2,14,1,6,2,2,17,6,2,2,2,16,6,2,12,16,6,2],
    ['#aa4b20',5,4,2,2,13,4,2,2,7,5,1,1,12,5,1,1],
    ['#fff3bb',4,2,3,1,13,2,3,1,3,6,7,2,8,8,2,8],
  ],
  themes:[
    ['#845fbf',1,5,13,4,2,9,12,4,3,13,11,4],
    ['#e3b570',6,2,12,15],
    ['#69365c',7,3,10,13],
    ['#392747',8,4,8,11],
    ['#fe9db5',11,5,2,9,10,7,1,5,13,7,1,5,9,8,1,3,14,8,1,3],
    ['#fff1bc',6,2,12,1,1,5,4,1,11,7,2,3],
  ],
  gallery:[
    ['#ad7945',1,4,17,13,18,5,1,12,8,17,4,1],
    ['#ffe2a0',2,2,5,13,13,2,5,13,7,3,2,12,11,3,2,12,9,4,2,12,8,15,1,1,11,15,1,1],
    ['#e1ab5f',9,4,2,12,3,6,4,1,12,6,5,1,3,9,5,1,12,9,4,1,3,12,4,1],
    ['#d34d49',13,11,3,6,13,17,1,1,15,17,1,1],
  ],
  achievement:[
    ['#bf7627',1,4,18,5,3,9,14,2,7,11,6,2,9,13,2,5,5,16,4,2,11,16,4,2],
    ['#1c1420',3,6,14,3],
    ['#ffbb42',5,2,10,7,6,9,8,2,8,11,4,1,6,15,8,2],
    ['#ffee9f',4,2,12,2,6,5,2,4,8,9,1,1,5,16,6,1],
  ],
  board:[
    ['#7a95ca',1,10,5,7],
    ['#efac63',7,7,6,10],
    ['#c27c60',14,12,5,5],
    ['#c0e7ff',1,10,5,2],
    ['#ffe797',9,1,2,3,7,2,2,1,11,2,2,1,8,3,1,2,11,3,1,2,7,7,6,2],
    ['#ffd2a1',9,10,2,5,14,12,5,2],
  ],
  eclipse:[
    ['#f6ce6b',7,1,4,2],
    ['#f6ce6b',4,2,3,2],
    ['#c9862c',11,2,3,2],
    ['#f6ce6b',2,4,2,3],
    ['#c9862c',14,4,2,3],
    ['#fff6d0',1,7,2,4],
    ['#a86820',15,7,2,4],
    ['#f6ce6b',2,11,2,3],
    ['#a86820',14,11,2,3],
    ['#d99a3a',4,14,3,2],
    ['#8f5418',11,14,3,2],
    ['#c9862c',7,15,4,2],
    ['#fff9df',8,8,2,2],
  ],
  arrow:[
    ['#ffe89c',2,1,2,10],
    ['#f6c75c',4,2,2,8],
    ['#e5a33d',6,3,2,6],
    ['#fff6d0',8,4,2,4],
    ['#ffffff',10,5,2,2],
  ],
};

// 已签到的礼盒与原版保持相同的饱和度和亮度。
ART.checked=ART.daily.map(([hex,...blocks])=>{
  const rgb=hex.slice(1).match(/../g).map(v=>parseInt(v,16));
  const gray=.213*rgb[0]+.715*rgb[1]+.072*rgb[2];
  return ['rgb('+rgb.map(n=>Math.round((gray*.45+n*.55)*.83)).join(',')+')',...blocks];
});
// 将像素块的两端各自对齐到物理像素，在非整数缩放下也不会出现半透明拼缝。
function paint(u,name,x,y,step,shadow=false){
  const c=u.ctx,ratio=u.pixelScale||1;
  const snap=v=>Math.round(v*ratio)/ratio;
  for(const layer of ART[name]){
    c.fillStyle=shadow?'#060514':layer[0];
    for(let i=1;i<layer.length;i+=4){
      const left=snap(x+layer[i]*step),top=snap(y+layer[i+1]*step);
      const right=snap(x+(layer[i]+layer[i+2])*step),bottom=snap(y+(layer[i+1]+layer[i+3])*step);
      c.fillRect(left,top,right-left,bottom-top);
    }
  }
}
function fade(u,x,y,w,h,colors,vertical=false){
  const g=u.ctx.createLinearGradient(x,y,vertical?x:x+w,vertical?y+h:y);
  for(const [at,color] of colors)g.addColorStop(at,color);
  u.rect(x,y,w,h,g);
}
function glow(u,x,y,r,color){
  const g=u.ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');
  u.rect(x-r,y-r,r*2,r*2,g);
}
function shadowText(u,text,x,y,size,color,align='left',max){
  u.text(text,x,y+2,size,'#030410',align,false,max);
  u.text(text,x,y,size,color,align,false,max);
}
function diamond(u,x,y,r,color){
  const c=u.ctx;
  c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);
  c.closePath();c.fillStyle=color;c.fill();
}
function wallet(a,u,x,y,openGrowth){
  const d=a.meta.data,amount=String(d.orbs||0);
  const dot=x+92+amount.length*12;
  glow(u,x+9,y,19,'rgba(46,219,255,.55)');
  paint(u,'orb',x,y-10.5,1.5);
  shadowText(u,'宝珠',x+28,y,20,'#c3d4e6');
  shadowText(u,amount,x+78,y,20,'#fff1be');
  diamond(u,dot,y,3,'#99794e');
  shadowText(u,'碎片',dot+16,y,20,'#c3d4e6');
  shadowText(u,(d.shards||0)+'/'+a.G.META.ECONOMY.SHARDS_PER_ORB,dot+66,y,20,'#fff1be');
  u.hit(x-6,y-24,dot-x+133,48,()=>openGrowth(a));
}
function tools(a,u,y,badge,switchSound){
  const list=[['12+',66,()=>badge(a)],['机制百科',102,()=>a.wiki()]];
  if(a.meta.data.tutorialDone)list.push(['教程',66,()=>a.tutorialStart()]);
  list.push(['鸣谢',66,()=>a.credits()],['音效：'+(a.state.sound?'开':'关'),102,()=>switchSound(a)]);
  const end=Math.min(1264,u.view.topEnd),width=list.reduce((n,v)=>n+v[1],0);
  let x=end-width;
  fade(u,x,y-20,width,40,[[0,'rgba(10,11,19,0)'],[.09,'rgba(10,11,19,.65)'],[.91,'rgba(10,11,19,.65)'],[1,'rgba(10,11,19,0)']]);
  for(const [name,w,fn] of list){
    shadowText(u,name,x+w/2,y,18,'#dedad2','center',w-8);
    u.hit(x,y-24,w,48,fn);
    x+=w;
    if(x<end-.5)diamond(u,x,y,2,'#a08b6c');
  }
}
function brand(u,x,dy){
  fade(u,x,189+dy,28,2,[[0,'rgba(246,206,107,.1)'],[1,'#d6a34a']]);
  fade(u,x+70,189+dy,68,2,[[0,'#d6a34a'],[1,'rgba(246,206,107,0)']]);
  glow(u,x+49,190+dy,17,'rgba(247,185,92,.2)');
  paint(u,'eclipse',x+40,181+dy,1);
  const gold=u.ctx.createLinearGradient(0,216+dy,0,292+dy);
  for(const [at,color] of [[0,'#fffdf0'],[.36,'#ffe8a3'],[.72,'#f0b648'],[1,'#c98026']])gold.addColorStop(at,color);
  const name='王女远征队';
  for(let i=0;i<name.length;i++){
    const px=x+80*i,py=254+dy;
    u.text(name[i],px,py+5,72,'#06080f');
    u.text(name[i],px,py+2,72,'#090b14');
    u.text(name[i],px,py,72,gold);
  }
  const en='PRINCESS EXPEDITION';
  for(let i=0;i<en.length;i++)shadowText(u,en[i],x+2+i*12,313+dy,14,'#bfa882');
}
function start(a,u,t,x,y){
  fade(u,x,y,318,58,[[0,'rgba(255,194,91,.41)'],[.12,'rgba(255,188,78,.20)'],[.62,'rgba(238,146,46,.08)'],[1,'rgba(238,146,46,0)']]);
  u.rect(x,y,3,58,'#f6ce6b');
  for(const offset of [0,57])u.rect(x,y+offset,318,1,'rgba(246,206,107,.42)');
  const cursor=x+19+Math.round(2.5-2.5*Math.cos(t*Math.PI/800));
  glow(u,cursor+6,y+29,15,'rgba(255,212,108,.37)');
  paint(u,'arrow',cursor,y+22,14/12);
  for(let i=0;i<4;i++)shadowText(u,'开始游戏'[i],x+49+i*31,y+30,24,'#fff6dc');
  for(let i=0;i<5;i++)shadowText(u,'ENTER'[i],x+248+i*9,y+29,11,'#b89d6b');
  u.hit(x,y,318,58,()=>!a.meta.data.tutorialDone&&!a.sim?a.tutorialStart(true):a.cut('iris',()=>a.go('camp')));
}
function saved(a,u,x,y,r){
  const stage=r.stage==='outpost'?'前哨':'首领';
  fade(u,x,y,336,44,[[0,'#221b1f'],[.75,'rgba(23,19,29,.86)'],[1,'rgba(23,19,29,0)']]);
  u.rect(x,y,3,44,'#c89f5d');
  // 画回转箭头，避免依赖部分手机像素字库没有的符号。
  const c=u.ctx;
  c.beginPath();c.arc(x+23,y+22,6,.85*Math.PI,2.52*Math.PI);
  c.strokeStyle='#f5dfaf';c.lineWidth=2;c.stroke();
  u.rect(x+15,y+18,2,7,'#f5dfaf');u.rect(x+15,y+23,7,2,'#f5dfaf');
  shadowText(u,'继续上次征程',x+36,y+22,18,'#f5dfaf');
  shadowText(u,'第 '+r.wave+'/8 章 · '+stage+' ·',x+156,y+22,16,'#b3becf','left',119);
  u.coin(x+286,y+22,16);
  shadowText(u,String(r.gold),x+299,y+22,16,'#b3becf','left',37);
  u.hit(x,y,336,44,()=>a.resume());
  shadowText(u,'放弃旧局',x+397,y+22,18,'#a7acbc','center');
  u.hit(x+346,y,102,44,()=>a.confirm('放弃旧局','第 '+r.wave+' 章 · '+stage+'的存档将被删除。',()=>{
    if(!a.sim||a.sim.run!==r)return;
    a.sim=null;
    Object.assign(a.state,{pack:null,pending:null,result:null,paid:null,evolution:null,pick:null,route:null});
    a.go('home');a.toast('已放弃旧对局');
  }));
}
function launchers(a,u,x,y,openGallery){
  const daily=a.dailyLabel(),d=a.meta.data,free=!d.dailyCheckedIn;
  const list=[
    ['daily',daily,()=>a.openDaily()],
    ['themes','主题包',()=>{
      // 只切换首页的浏览页，准备下次出征的流派。保留正在进行的战局和续局目标。
      Object.assign(a.tmp,{page:'themes',heroId:d.selectedHeroId,themeId:null,focusItem:null,menu:false});
    }],
    ['gallery','卡池图鉴',()=>openGallery(a)],
    ['achievement','荣耀成就',()=>a.achievements()],
    ['board','战绩榜',()=>a.records()]
  ];
  fade(u,x,y,530,106,[[0,'rgba(25,22,41,.64)'],[.7,'rgba(18,19,36,.42)'],[1,'rgba(18,19,36,0)']]);
  for(const offset of [0,105])u.rect(x,y+offset,530,1,'rgba(156,127,81,.35)');
  list.forEach(([icon,label,click],i)=>{
    const left=x+106*i,cx=left+53;
    if(i)fade(u,left,y+28,1,50,[[0,'rgba(174,146,94,0)'],[.5,'rgba(174,146,94,.56)'],[1,'rgba(174,146,94,0)']],true);
    const done=icon==='daily'&&!free&&label==='已签到';
    paint(u,icon,cx-20,y+21,2,true);
    paint(u,done?'checked':icon,cx-20,y+18,2);
    shadowText(u,label,cx,y+77,20,i?'#ece1c8':done?'#aeccbd':'#ffdb86','center',94);
    if(icon==='daily'&&free){
      glow(u,cx+23,y+21,18,'rgba(236,89,61,.66)');
      diamond(u,cx+23,y+21,8,'#ffd49b');
      diamond(u,cx+23,y+21,6.5,'#ff4e52');
    }
    u.hit(left,y+6,106,94,click);
  });
}
module.exports=function title(a,u,t,{badge,switchSound,openGallery,openGrowth,health}){
  const view=u.view,run=a.sim&&a.sim.run;
  const left=Math.max(88,view.left),top=34+(view.top||0),dy=run?-26:0;
  wallet(a,u,left,top,openGrowth);
  tools(a,u,top,badge,switchSound);
  brand(u,left,dy);
  start(a,u,t,left,371+dy);
  if(run)saved(a,u,left,413,run);
  launchers(a,u,left,Math.min(544,view.bottom-136),openGallery);
  u.text(health,640,Math.min(701,view.bottom-11),12,'#9a979c','center',false,970);
};
