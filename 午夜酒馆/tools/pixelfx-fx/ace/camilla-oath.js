// 卡米拉 · 契约降临。坐标与舞台相同，手腕由实际姿态传入。所有弧线可逐帧重采样。
import { clamp, seg, smooth, ease, fit, lerp, rand, sparkle, WHITE } from "../../core/index.js";

export const meta = {
  name: "Camilla • Oath and absolution",
  desc: "A hot roll races along an obsidian chain before the lash cracks into crimson thorns. Absolution pulls the chain taut and breaks the links into gold.",
  tags: ["ace","camilla","melee","shadow","chain","one-shot"],
  size: [420,240], origin: [0,0], duration: 1, fps: 30, loop: false, bg: "dark",
  options: {
    seed: 1604, handX: 97, handY: 138, pacts: 3, atone: false,
    palette: ["#18051f","#42113d","#871038","#bc1448","#f4235c","#ff6080","#ffb9bf","#fff2db"],
    shade: ["#0e051c","#211138","#422365","#7032a3","#a246e6","#c787ff","#e7bbff","#fff5ff"],
    gold: ["#291126","#5b1929","#893523","#ba531a","#f98e1e","#ffc840","#ffec87","#fffdda"],
  },
};

const { sin, cos, PI }=Math;
const SNAP=.53, X=259, Y=139;

// 等弧长取样。只改变曲线，链环沿切线转向，正反面交错。
function chain(p,pts,heat,C,V,retract=0) {
  const lengths=[0];
  for(let i=1;i<pts.length;i++) {
    const [x,y]=pts[i], [a,b]=pts[i-1];
    lengths.push(lengths[i-1]+Math.hypot(x-a,y-b));
  }
  let j=1;
  const length=lengths[lengths.length-1];
  const at=d=>{
    while(j<pts.length-1 && d>lengths[j]) j++;
    const k=(d-lengths[j-1])/(lengths[j]-lengths[j-1]||1);
    return [lerp(pts[j-1][0],pts[j][0],k),lerp(pts[j-1][1],pts[j][1],k)];
  };
  let [x,y]=pts[0];
  for(let i=1;i*9<length+8;i++) {
    const d=Math.min(length,i*9);
    const [tx,ty]=at(d);
    const u=d/length;
    if(u>=retract) {
      const a=Math.atan2(ty-y,tx-x);
      // 靠近玩家的链头更粗，金属光泽绕链节滚动。
      const z=.8+.43*sin(PI*u*.82), w=(i%2?4.2:2.4)*z;
      const dx=w*sin(a),dy=-w*cos(a);
      const hot=clamp(1-Math.abs(u-heat)*5);
      const M=hot>.03||u<heat ? C:V;
      p.beam(x,y,tx,ty,2*w+2,V[0]);
      p.beam(x,y,tx,ty,2*w,M[hot>.56?5:3]);
      if(i%2) p.beam(x,y,tx,ty,3,V[0]);
      p.line(x+dx,y+dy,tx+dx,ty+dy,hot>.5 ? WHITE:M[6]);
      p.line(x-dx,y-dy,tx-dx,ty-dy,M[hot>.3?6:4]);
      if(hot>0) {
        p.glow(tx,ty,23,C[4],.79*hot);
        p.line(x+dx*1.6,y+dy*1.6,tx+dx*1.6,ty+dy*1.6,C[6],hot);
      }
      if(i%4===1) p.tri(x+dx,y+dy,x+dx*3,y+dy*3,tx+dx,ty+dy,M[4]);
    }
    x=tx; y=ty;
  }
}

// 起手先画卷起的回环，俯冲时环顶脱离手腕，回折部分加速翻到前方并拉直。
function roll(t,hx,hy,tipOnly=false) {
  const wind=smooth(.192,.354,t), fly=seg(t,.354,SNAP);
  const open=1-smooth(.39,SNAP,t), bend=wind*open;
  const x=lerp(lerp(hx,176,wind),X,ease.inQuad(fly));
  const y=lerp(lerp(hy,47,wind),Y,ease.inQuad(fly));
  const radius=46*bend;
  const angle=PI*(1.36-1.03*fly);
  if(tipOnly) return [x+radius*sin(angle),y+radius*(1-cos(angle))];
  const pts=[];
  for(let i=0;i<=30;i++) {
    const u=i/30;
    pts.push([lerp(hx,x,u),lerp(hy,y,u)+(y-hy)*u*(1-u)*open]);
  }
  for(let i=1;i<=32;i++) {
    const a=angle*i/32;
    pts.push([x+radius*sin(a),y+radius*(1-cos(a))]);
  }
  return pts;
}

// 双层绯色残影。角度差随回环张开而变化，让腕部甩下时的弧线更易读。
function sweep(p,t,pts,C) {
  const k=smooth(.21,.365,t)*(1-smooth(.4,.53,t));
  if(k<=0) return;
  for(let i=8;i<60;i++) {
    const [x,y]=pts[i], [tx,ty]=pts[i+1];
    const a=Math.atan2(ty-y,tx-x);
    const w=sin((i-8)/52*PI)*k;
    const dx=sin(a)*w, dy=-cos(a)*w;
    p.beam(x+dx*10,y+dy*10,tx+dx*10,ty+dy*10,6*w,C[3],k);
    p.beam(x+dx*12,y+dy*12,tx+dx*12,ty+dy*12,3*w,C[6],k);
    p.line(x+dx*17,y+dy*17,tx+dx*17,ty+dy*17,C[4],w);
    if(i%5===0) p.glow(x+dx*10,y+dy*10,16,C[4],w*.61);
  }
}

// 赎罪从低位提起沉重的旧链，金光顺着锁环逐节解开。断开的金属碎片旋转落地。
function absolve(p,t,hx,hy,C,V,seed) {
  const crack=smooth(.537,.615,t);
  if(t>.135 && t<.615) {
    const lift=smooth(.205,SNAP,t), pts=[];
    const reveal=1-smooth(.135,.307,t);
    for(let i=0;i<=40;i++) {
      const u=i/40;
      const sag=(1-lift)*sin(PI*u);
      pts.push([lerp(hx,X,u),lerp(hy,Y,u)+38*sag-19*sin(2*PI*u)*lift*(1-lift)]);
    }
    chain(p,pts,ease.inQuad(seg(t,.305,SNAP)),C,V,Math.max(reveal,crack));
    const [x,y]=pts[Math.round(40*reveal)];
    if(reveal>0) sparkle(p,x,y,6,C[6],C[5],.65);
  }
  if(t<.535) return;
  for(let i=0;i<14;i++) {
    const k=j=>rand(seed,96,i,j), f=i/14;
    const u=seg(t,.537+.065*f,.81+.164*k(0));
    if(u<=0 || u>=.947) continue;
    const w=1-smooth(.53,1,u), a=5*k(1)+u*(i%2?6:-9);
    // 断开后起点留在展翼的最高点，不随人物落地。
    const x=lerp(90,X,f)+(15+72*(k(2)-.5))*u;
    const y=lerp(89,Y,f)+63*u*u-(5+39*k(3))*sin(PI*u);
    const dx=cos(a)*w*4,dy=sin(a)*w*4;
    p.beam(x-dx,y-dy,x+dx,y+dy,7*w,C[2]);
    p.beam(x-dx,y-dy,x+dx,y+dy,5*w,C[5]);
    p.beam(x-dx,y-dy,x+dx,y+dy,2*w,V[1]);
    p.line(x-dx+dy*.6,y-dy-dx*.6,x+dx+dy*.6,y+dy-dx*.6,C[7]);
    p.glow(x,y,10,C[5],w*.5);
  }
}

// 沿鞭尾过去的真实位置拉出短暂刃光。
function flareTail(p,t,hx,hy,C) {
  const edge=[];
  for(let i=0;i<=20;i++) {
    const past=Math.max(.192,t-.058*(1-i/20));
    edge.push(roll(past,hx,hy,true));
  }
  for(let i=1;i<edge.length;i++) {
    const k=i/20;
    p.beam(...edge[i-1],...edge[i],k*7,C[3]);
    p.beam(...edge[i-1],...edge[i],k*4,C[5]);
    p.line(...edge[i-1],...edge[i],C[7]);
  }
}

// 以甩鞭末端的速度确定朝向。钩羽由深色羽轴和两侧倒刺组成。
function hookedTip(p,t,hx,hy,C,V) {
  const tip=roll(t,hx,hy,true), [x,y]=tip;
  const [a,b]=roll(Math.max(.192,t-.019),hx,hy,true);
  const r=smooth(.192,.27,t)*(1-smooth(.49,.53,t));
  if(r<.05)return;
  const angle=Math.atan2(y-b,x-a), dx=cos(angle)*r,dy=sin(angle)*r;
  const pt=(u,v)=>[x+u*dx-v*dy,y+v*dx+u*dy];
  p.poly([pt(-16,-3),pt(-5,-7),pt(11,-4),pt(22,4),pt(8,2),pt(1,5),pt(-9,4)],V[0]);
  p.tri(...pt(-12,-3),...pt(-2,-6),...pt(19,3),C[3]);
  p.tri(...pt(19,3),...pt(-3,-2),...pt(-6,4),V[3]);
  p.polyline([pt(-12,-3),pt(-3,-6),pt(11,-3),pt(20,3)],C[6]);
  for(let i=0;i<3;i++){
    const u=5-i*6;
    p.tri(...pt(u,1),...pt(u-8,10-i*2),...pt(u-4,0),C[2]);
    p.line(...pt(u,1),...pt(u-8,10-i*2),C[5]);
  }
  p.line(...pt(-7,0),...pt(20,3),WHITE);
}

// 契约落在地面后，暗羽从两端倒卷合拢。赎罪反向展开金羽，锁环从两翼之间弹开。
function pinions(p,t,gold,C,V) {
  const grow=ease.outCubic(seg(t,SNAP,.685)), end=smooth(.667,.88,t);
  if(grow<=.02 || end>=.98)return;
  for(const side of [-1,1]){
    const reach=grow*(1-end);
    const root=X+side*(2+11*end), y=Y+(gold?-1:1)*(6*grow+17*end);
    const width=reach*(gold?80:74), rise=reach*(gold?-57:15);
    for(let j=0;j<6;j++){
      const u=j/5, lead=(1-u*.56);
      const f=clamp((grow-u*.22)/.78);
      const x1=root+side*width*.49*(1-.32*u);
      const y1=y+(gold?-42:-10)*reach+27*u*reach;
      const x2=root+side*width*lead*f;
      const y2=y+rise+((gold?-13:-27)+(gold?59:47)*u)*reach;
      const size=reach*(j?6:8);
      const light=gold ? C : V;
      p.poly([[root,y],[x1,y1-size],[x2,y2],[x1,y1+size]],light[0],f);
      p.tri(root,y,x1,y1-size*.75,x2,y2,light[j%2?3:2],f);
      p.tri(x1,y1-size*.4,x1,y1+size*.6,x2,y2,C[j%2?2:3],f);
      p.polyline([[root,y],[x1,y1-size],[x2,y2]],C[j%2?4:5],f);
      p.line(x1,y1-size,x2,y2,C[6],.62*f);
      if(j%2===0) p.glow(x1,y1,9,C[3],reach*.4);
    }
  }
}

// 契约落下，赎罪升腾。紧贴爆点的高光先消退，羽片和余烬继续沿受力方向运动。
function burst(p,t,n,gold,C,V,seed) {
  const q=t-SNAP;
  if(q<0) return;
  pinions(p,t,gold,C,V);
  const s=gold ? -1:1;
  const flash=1-smooth(0,.118,q);
  if(flash>0) {
    p.glow(X,Y,55,C[4],.9*flash);
    p.glow(X,Y,19,WHITE,1.3*flash);
    for(let i=0;i<8;i++) {
      const a=i*PI/4-.14;
      const dx=cos(a),dy=sin(a);
      const r=(i%2?19:i%4?42:74)*flash;
      p.tri(X+dy*4,Y-dx*4,X+dx*r,Y+dy*r,X-dy*4,Y+dx*4,C[6]);
      p.line(X,Y,X+dx*r*.85,Y+dy*r*.85,WHITE);
    }
    sparkle(p,X,Y,16*flash,WHITE,C[6],.83);
  }
  for(let j=0;j<n;j++) {
    const k=j-(n-1)*.5;
    const u=seg(q,.008*j,.14+.008*j);
    const fade=1-smooth(.113,.253,q);
    const path=f=>[X+k*65*f+(gold?-18:18)*sin(PI*f),Y+s*((gold?83:52)-7*Math.abs(k))*f];
    if(u>0 && fade>0) {
      const pts=Array.from({length:21},(_,i)=>path(u*(1-fade+i/20*fade)));
      for(const [w,color] of [[13,V[1]],[9,C[4]],[4,C[6]],[1,WHITE]]) {
        for(let i=1;i<=20;i++) {
          const width=sin(i/20*PI)*w*fade;
          p.beam(...pts[i-1],...pts[i],width,color);
          if(w===9 && i%5===0) p.glow(...pts[i],13,C[4],fade*.43);
        }
      }
      sparkle(p,...pts[20],7*fade,WHITE,C[5],.9);
    }
  }
  for(let i=0;i<29;i++) {
    const r=k=>rand(seed,i,k);
    const u=seg(q,.056*r(0),.23+.233*r(1));
    if(u<=0||u>=1) continue;
    const d=ease.outQuart(u), dx=(i%2?1:-1)*(10+111*r(2));
    const dy=gold ? -96*r(3) : 34-118*r(3);
    const x=X+dx*d, y=Y+dy*d+25*u*u;
    const w=1-smooth(.47,1,u), M=i%3||gold?C:V;
    const l=.26*(1-u)**3;
    if(i<10) {
      const a=i+u*5, vx=cos(a)*w*8,vy=sin(a)*w*8;
      p.tri(x+vx,y+vy,x-vx*.7-vy*.38,y-vy*.7+vx*.38,x-vx,y-vy,M[gold?4:1]);
      p.line(x+vx,y+vy,x-vx,y-vy,M[5]);
      p.px(x+vx,y+vy,M[7]);
    } else {
      p.line(x,y,x-dx*l,y-dy*l,M[5],w);
      p.dot(x,y,M[7],w);
      p.glow(x,y,6,M[4],.6*w);
    }
  }
}

export function draw(p,t,o) {
  if(t<=0 || t>=1) return;
  const gold=o.atone, C=fit(gold?o.gold:o.palette,8), V=fit(o.shade,8);
  const hx=o.handX,hy=o.handY;
  const charge=smooth(.06,.18,t)*(1-smooth(.345,.465,t));
  if(charge>0) {
    p.glow(hx,hy,26,C[4],.85*charge);
    sparkle(p,hx,hy,8*charge,WHITE,C[6],.52);
    for(let i=0;i<12;i++) {
      const a=t*8+i*2.4, r=(.8+.52*sin(i*3.1))*28*(1-smooth(.12,.365,t));
      p.line(hx+r*cos(a),hy+r*sin(a),hx+r*.7*cos(a),hy+r*.7*sin(a),C[i%2?5:7],charge);
    }
  }
  // 换姿态的一瞬用手腕上个落点扫向新落点，翻腕时不拖走鞭尖。
  const flick=gold ? .31 : .354;
  if(t>=flick && t<flick+.075) {
    const phase=seg(t,flick,flick+.075);
    const pt=u=>[lerp(gold?78:90,hx,u)+12*sin(u*PI),lerp(gold?119:89,hy,u)];
    for(let i=18;i>18*phase;i--) {
      const a=pt(i/18),b=pt((i-1)/18);
      p.beam(...a,...b,6*sin(i/18*PI),C[4],1-phase);
      p.line(...a,...b,C[7],1-phase);
      if(i%5===0) p.glow(...a,12,C[4],.7*(1-phase));
    }
  }
  if(gold) absolve(p,t,hx,hy,C,V,o.seed);
  else if(t>.192 && t<.621) {
    const heat=ease.inQuad(seg(t,.238,SNAP)), retract=smooth(.548,.621,t);
    const pts=roll(t,hx,hy);
    sweep(p,t,pts,C);
    chain(p,pts,heat,C,V,retract);
    if(t<SNAP) {
      const [x,y]=pts[pts.length-1];
      flareTail(p,t,hx,hy,C);
      hookedTip(p,t,hx,hy,C,V);
      p.glow(x,y,19,C[4],.61);
      sparkle(p,x,y,6,WHITE,C[6],.45);
    }
  }
  burst(p,t,clamp(o.pacts,1,4),gold,C,V,o.seed);
}
