// 卡米拉·深渊追击。链头收拢，错拍的双镰在首领胸口交绞，余势将黑羽带向上方。
// 不持有粒子状态，暂停、随机跳转、残影采样都只取决于当前战斗进度。
import { clamp, seg, smooth, ease, fit, lerp, rand, sparkle, WHITE } from "../../core/index.js";

export const meta = {
  name: "Camilla • Raven rend",
  desc: "Twin hooked chains close around the target. A crimson and a violet sweep shear them apart, releasing a spray of black feathers.",
  tags: ["ace", "camilla", "abyss", "shadow", "slash", "one-shot"],
  size: [240, 208], origin: [120, 148], duration: 1, loop: false, fps: 30, bg: "ground",
  options: {
    seed: 107,
    palette: ["#0c0619","#2a0c33","#6b123b","#b21a4a","#ed225c","#ff5782","#ffacbc","#fff3db"],
    shade: ["#080720","#221034","#491968","#8034b5","#a354de","#c789ff","#e4c0ff","#fff6ff"],
  },
};

const { sin, cos, PI } = Math;
const HIT = .5;

// 链节沿绷紧中的曲线逐节露出，落点离中心还有一掌宽，给后面的绞斩留出轮廓。
function snare(p,t,s,C) {
  const u=seg(t,s<0 ? .01 : .045,.36), pull=smooth(.24,.46,t);
  if(u<=0 || t>=.58) return;
  const tip= .78*ease.outCubic(u)+.22*pull;
  const recoil=ease.outCubic(seg(t,.47,.58));
  const A=1-recoil;
  const chain=f=>[s*(99-83*f+46*recoil), 22-45*f+sin(PI*f)*(27*pull-43)+6*sin(9*f-t*14)*(1-pull)];
  for(let j=0; j<10; j++){
    const f=j*.097;
    if(f>=tip || f<recoil) continue;
    const [x,y]=chain(f),[tx,ty]=chain(Math.min(f+.087,tip));
    const shine=clamp(1-7*Math.abs(f-t*2.9+.4));
    const w=j%2 ? 4 : 7;
    p.beam(x,y,tx,ty,w+2,C[0],A);
    p.beam(x,y,tx,ty,w,shine>.2 ? C[5] : C[3],A);
    if(!(j%2)) p.beam(x,y,tx,ty,w-3,C[0],A);
    p.line(x,y-w*.4,tx,ty-w*.4,shine>.5?WHITE:C[6],A);
  }
  const [x,y]=chain(tip);
  p.glow(x,y,17,C[4],.82*A);
  const q=seg(t,.04,.27)*A;
  for(let j=1;j<=6;j++) {
    if(tip*(1-.12*j)<recoil) break;
    const [cx,cy]=chain(tip*(1-.12*j));
    const l=(7-j)*q;
    p.tri(cx-s*l,cy-1,cx+s*l*2,cy-l*3,cx+s*l*.3,cy+l,C[1],q);
    p.line(cx-s*l,cy-1,cx+s*l*2,cy-l*3,C[4],q);
    p.px(cx+s*l*2,cy-l*3,C[6],q);
  }
  p.tri(x+s*5,y-10,x-s*9,y+2,x+s*4,y+4,C[1],A);
  p.line(x+s*5,y-10,x-s*9,y+2,C[6],A);
  sparkle(p,x-s*8,y+2,5*A,WHITE,C[5],.6);
}

// 用沿轨迹的横截面控制弧光厚度，近端黑脊、背光红棱和白刃错开。
function reap(p,t,s,C) {
  const lead=s<0 ? -.046 : .004;
  const h=t-lead;
  const tip=h<HIT ? .5*ease.inQuad(seg(h,.23,HIT)):.5+.5*ease.outCubic(seg(h,HIT,.67));
  const tail=smooth(.51,.83,h);
  if(tip<=tail) return;
  const size=seg(h,.22,.43)*(1-smooth(.54,.81,h));
  // 斩弧经过受击点后抬高。前景钩镰较宽，后景反手以更陡的角度撕开。
  const flex=smooth(.455,.68,h);
  const reach=s<0 ? 94 : 84;
  const rise=(s<0?110:145)+23*flex;
  const path=u=>[s*reach*(1-2*u),22+(rise*.5-44)*u-rise*u*u];
  const n=Math.ceil(332*(tip-tail));
  for(let i=0;i<=n;i++) {
    const f=i/n,u=lerp(tail,tip,f);
    const [x,y]=path(u);
    const a=Math.atan((2*rise*u-rise*.5+44)/(reach*2));
    const w=(s<0?28:22)*size*Math.sqrt(Math.sin(PI*f*f))*(1.23-u*.41);
    if(w<.4) continue;
    const dx=-s*sin(a),dy=cos(a);
    const pt=k=>[x+dx*k,y+dy*k];
    const across=(a,b,col)=>p.line(...pt(a*w),...pt(b*w),col);
    across(-.74,.33,C[0]);
    across(-.58,.28,C[2]);
    across(-.38,.13,C[4]);
    across(-.18,.06,C[5]);
    across(-.08,0,f>.24 ? C[7] : C[6]);
    if(f>.3) across(-.052,.02,WHITE);
    if(f>.1 && f<.89) p.px(...pt(-w*1.01),C[4]);
    const spur=sin(f*36-h*28);
    if(spur>0 && f<.86) across(-.8-.35*spur,-.68,C[2]);
    if(f>.24 && f<.75) p.px(...pt(.55*w),C[4]);
    if(i%18===0) p.glow(x,y,16,C[4],.3*size);
  }
  const [x,y]=path(tip);
  // 钩尖越过首领后翻出外侧刃，缩入飞散的鸦羽。
  if(h>.42 && size>.16){
    const [ax,ay]=path(Math.max(0,tip-.08));
    const a=Math.atan2(y-ay,x-ax);
    const dx=cos(a)*size,dy=sin(a)*size;
    const pt=(u,v)=>[x+u*dx-v*s*dy,y+u*dy+v*s*dx];
    p.poly([pt(-23,4),pt(-12,16),pt(2,17),pt(17,6),pt(6,8),pt(0,4),pt(-4,0)],C[0]);
    p.tri(...pt(-13,14),...pt(0,16),...pt(15,7),C[3]);
    p.polyline([pt(-23,4),pt(-12,16),pt(2,17),pt(17,6)],C[5]);
    p.line(...pt(2,16),...pt(16,6),C[7]);
  }
  sparkle(p,x,y,7*size,WHITE,C[6],.55);
}

function feather(p,x,y,a,r,C) {
  const dx=cos(a)*r,dy=sin(a)*r;
  const pt=(u,v)=>[x+dx*u-dy*v,y+dy*u+dx*v];
  const rim=[[-.65,0],[-.24,-.29],[-.23,-.13],[-.10,-.31],[.33,-.34],[1,-.13],[.37,.15],[.31,.09],[.26,.2],[-.16,.22]].map(([u,v])=>pt(u,v));
  p.poly(rim,C[0]);
  p.tri(...pt(-.39,-.05),...pt(.3,-.27),...pt(.93,-.15),C[2]);
  p.polyline(rim.slice(0,6),C[3]);
  p.line(...pt(-1,.08),...pt(.5,-.10),C[2]);
  p.line(...pt(.34,-.33),...pt(.68,-.23),C[5]);
}

function scatter(p,t,seed,R,V) {
  for(let i=0;i<41;i++) {
    const k=j=>rand(seed,i,j);
    const plume=i<11, u=seg(t,.48+.075*k(0),plume ? .83+.17*k(1):.66+.21*k(1));
    if(u<=0||u>=1) continue;
    const s=i%2?-1:1, d=ease.outQuart(u), C=i%3?R:V;
    const x=s*(14+78*k(2))*d;
    const y=-(i%5===0 ? -21 : 19+90*k(3))*d+(i%5===0 ? 5 : 41)*u*u;
    const r=1-smooth(.55,1,u);
    if(r<.06) continue;
    if(plume) {
      feather(p,x+5*sin(u*9+i),y,s*(5*u+i),r*(9+7*k(4)),C);
    } else {
      const v=.29*(1-u)**2;
      p.line(x,y,x*(1-v),y*(1-v),C[4],r);
      p.dot(x,y,C[7],r);
      p.glow(x,y,5,C[4],.58*r);
    }
  }
}

export function draw(p,t,o) {
  if(t<=0 || t>=1) return;
  const R=fit(o.palette,8),V=fit(o.shade,8);
  snare(p,t,-1,V); snare(p,t,1,R);
  reap(p,t,1,V); reap(p,t,-1,R);
  const hit=seg(t,.465,HIT)*(1-smooth(HIT,.59,t));
  if(hit>0) {
    p.glow(0,0,43,R[4],.86*hit);
    p.glow(0,0,19,WHITE,1.2*hit);
    for(const side of [-1,1]) {
      p.tri(-3,-4*hit,side*76*hit,-side*5*hit,3,4*hit,R[6]);
      p.line(0,0,side*54*hit,-side*3*hit,WHITE);
    }
    // 白热的核心只在交错一拍出现，细长的竖向碎芒强调上挑。
    const lift=hit*hit;
    p.tri(-3*lift,0,-10*lift,-66*lift,3*lift,0,R[5]);
    p.line(0,0,-8*lift,-52*lift,WHITE);
    sparkle(p,0,0,17*hit,WHITE,R[5],.66);
  }
  if(t>.48) scatter(p,t,o.seed,R,V);
}
