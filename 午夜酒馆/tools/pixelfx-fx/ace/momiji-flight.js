// 红叶 · 迎风。坐标以战场半分辨率计，伞尖从放手帧沿同一条弧线飞到拦截点。
import { TAU, WHITE, fit, ramp, Rng, seg, smooth, ease, lerp, bump, sparkle, flare } from "../../core/index.js";
import { drawHiganbana, quadCurve, GILDED } from "./_higan.js";

export const meta = {
  name: "Momiji · Scarlet wind", desc: "A spinning paper parasol opens against the blow, shedding petals and gilt sparks.",
  tags: ["ace","parasol","petals","parry","one-shot"],
  size: [480,240], origin: [0,0], duration: 1, loop: false, fps: 30, bg: "dark",
  options: {seed: 111, target:347, palette:["#260925","#530e2a","#8d0b2a","#c61237","#fa3041","#ff714e","#ffb66d","#fff7cd"]},
};

const {sin,cos,PI} = Math, G=ramp(GILDED);
const toss=.18, contact=.48;
function path(u,target) {
  const f = 1-(1-u)*(1-u*.34);
  return [lerp(111,target,f),lerp(127,153,f)-sin(f*PI)*54];
}

// 独立投影伞轴与伞骨。转动时，金箔随纸面起伏依次掠过受光方向。
function canopy(p,t,target,C) {
  const [x0,y0]=path(seg(t,toss,contact),target);
  const age=Math.max(0,t-contact), recoil=sin(age*32)*Math.exp(-age*13);
  // 迎击时先迎面受力，伞布被风推平。反弹越过原位，花瓣随转向被带离。
  const catchWind=bump(t,.405,.552), lift=smooth(.64,.95,t);
  const x=x0-19*recoil-49*lift*lift, y=y0-43*lift;

  const open=smooth(.273,.447,t);
  const radius=5+open*(40+5*catchWind+2*recoil)*(1-.32*lift);
  const tilt=-.4+.68*smooth(.18,.406,t)-.56*smooth(.366,.51,t)-.35*recoil-.9*lift;
  const ca=cos(tilt),sa=sin(tilt);
  const spin=t*9-6*age+1.4*lift;
  const pt=(l,w)=>[x+ca*l-sa*w,y+sa*l+ca*w];
  const h=30-17*open-5*catchWind;
  const depth=radius*(.16+open*(.49+.16*sin(t*23-.9)-.14*recoil));
  const rim=(a,r=1)=>pt((cos(a)*depth-h)*r,sin(a)*radius*r);
  const k=1-smooth(.68,.775,t);
  if(k<=0 && t>.84)return;
  const [hx,hy]=pt(-39,0);
  p.beam(hx,hy,x,y,3,C[0],k);
  p.line(hx,hy,x,y,G[3],k);
  const wind=1-open+recoil*.5;
  for(const s of [-1,1]) {
    const tx=hx-17*wind+s*4+sin(26*t)*4, ty=hy+16-10*wind+s*2;
    quadCurve(p,hx,hy,hx-12*wind+s*3,hy+5,tx,ty,s>0?C[5]:C[3],k);
    p.circle(tx,ty,1.4,G[4],k);
  }
  const n=16, step=TAU/n;
  // 投影轮廓外沿，透视变换途中用深色背面垫底。
  const tips=Array.from({length:n},(_,i)=>rim(spin+i*step));
  if(t<.64) p.poly(tips,C[1],k);
  for(let i=0;i<n;i++) {
    const a=spin+i*step, b=a+step, m=a+step*.5;
    if(depth<h && cos(m)>depth/h)continue;
    const furl=smooth(.673+.045*sin(m),.817+.022*cos(m),t);
    const fade=1-furl;
    if(fade<=0)continue;
    const light=sin(m+.35), shine=cos(m+2.08);
    const ink=(light<-.7?4:light<.14?3:2)+(i&1);
    const wedge=(r,s,col)=>p.poly([rim(a,r),rim(b,r),rim(b,s),rim(a,s)],col,fade);
    if(furl>.05) {
      // 一片纸扇收成一瓣，沿着切线散开。
      const [u,v]=rim(m,.8);
      petal(p,u+sin(m)*furl*26,v-(14+12*cos(m))*furl,m+furl*2,8*fade,C,fade);
      continue;
    }
    wedge(0,1,C[ink]);
    const ripple=sin(m*3-spin*1.63);
    if(open>.43 && ripple>.02) wedge(.3,.7,C[ink+1]);
    if(open>.52){
      wedge(.18,.28,C[1]);wedge(.72,.84,C[ink-1]);wedge(.89,.98,C[1]);
      p.line(...rim(a,.81),...rim(b,.81),shine>.57?G[5]:G[3],fade);
      p.line(x,y,...rim(a),C[1],fade*.86);
      p.line(...rim(a,.24),...rim(a,.75),light<0?C[6]:C[5],fade*.7);
      p.line(...rim(a),...rim(b),G[shine>.4?4:2],fade);
      const bead=rim(m,.69);
      p.circle(...bead,i%2 ? .7 : 1.3,G[4],fade);
      if(shine>.94) sparkle(p,...rim(m,.84),4*fade,WHITE,G[4],.7);
    } else p.line(x,y,...rim(a),i%3===0?C[2]:C[4],fade);
    p.dot(...rim(a,1.035),G[5],fade);
  }
  if(open>.83 && t<.665) {
    // 金线绣花，随伞面转动。
    const [u,v]=rim(spin+PI,.5);
    drawHiganbana(p,u,v,11,spin,C,G,k,{clusters:4,hot:.62});
  }
  p.circle(x,y,2+3*open,C[0],k);
  p.circle(x,y,1+2*open,G[3],k);
  p.circle(x+1,y-1,1.5,WHITE,k);
  p.glow(x,y,12,C[6],k*.48);
}

function petal(p,x,y,a,r,C,k) {
  const dx=cos(a)*r,dy=sin(a)*r,w=.12+.37*Math.abs(sin(a*1.4));
  p.tri(x-dx,y-dy,x+dy*w,y-dx*w,x+dx,y+dy,C[5],k);
  p.tri(x-dx,y-dy,x-dy*w,y+dx*w,x+dx,y+dy,C[3],k);
  p.line(x,y,x+dx,y+dy,C[6],k);
}

// 朱砂尾迹从伞柄回采，细金线与飞花滞后，留出人物的面部。
function slipstream(p,t,target,C) {
  const u=seg(t,toss,contact),from=seg(t-.19,toss,contact);
  if(u<=from)return;
  for(let i=-1;i<=1;i++){
    let prev;
    for(let j=0;j<=64;j++){
      const f=lerp(from,u,j/64),[x,y]=path(f,target);
      const k=1-(t-lerp(toss,contact,f))/.19;
      const flutter=sin(PI*f)*sin(f*8-t*12);
      const pos=[x-33,y+14*(1-f)+i*flutter*20];
      if(prev){
        p.beam(...prev,...pos,i?1:1+5*k,C[i?6:4],k*.82);
        if(!i) {
          p.line(...prev,...pos,C[7],k);
          if(j%4===0) p.glow(...pos,11,C[4],k*.38);
        }
      }
      prev=pos;
    }
  }
}

export function draw(p,t,o) {
  if(t<=0||t>=1)return;
  const C=fit(o.palette,8), target=o.target, rng=new Rng(o.seed);
  const launch=bump(t,.095,.25);
  if(launch>0) {
    sparkle(p,79,143,8*launch,WHITE,G[4]);
    p.glow(79,143,24,C[5],launch*.62);
  }
  if(t<toss)return;
  slipstream(p,t,target,C);
  const age=t-contact, pulse=1-smooth(0,.24,age);
  // 被挡开的冲击沿伞沿往两侧分流，亮弧裂开后才落花。
  if(age>=0 && pulse>0) {
    // 攻击撞在伞尖，沿纸面上挑、下泄。弧头先劈开，再分成彼岸花的细金蕊。
    const travel=ease.outCubic(seg(age,0,.17));
    const tail=smooth(.027,.225,age);
    for (const side of [-1,1]) {
      const curve=u=>[target+13+28*sin(u*PI)-59*u*u,
        153+side*(side<0?72:50)*sin(u*1.87)];
      let prev=curve(tail);
      for(let i=1;i<=32;i++){
        const f=i/32,u=lerp(tail,travel,f),pos=curve(u);
        const size=sin(f*PI)*pulse;
        p.beam(...prev,...pos,8*size,C[4],pulse);
        p.beam(...prev,...pos,3*size,C[6],pulse);
        p.line(...prev,...pos,WHITE,pulse);
        prev=pos;
      }
      const [x,y]=prev;
      if(pulse>.5) sparkle(p,x,y,6*pulse,WHITE,G[4],pulse);
      for(let j=0;j<5;j++){
        const f=seg(age,.008*j,.13+.018*j);
        const k=1-smooth(.42,1,f);
        if(k<=.03||f<=0)continue;
        const u=ease.outQuad(f),[x,y]=curve(u*.77);
        const tipX=x+11*j*u,tipY=y+side*(side<0?13-5*j:3-3*j)*u;
        quadCurve(p,target+10,153,target+10+(43+j*8)*u,153+side*8*u,tipX,tipY,
          j%2?G[4]:C[5],v=>v*v*k);
        p.circle(tipX,tipY,1.5*k,G[5],k);
      }
    }
  }
  const halo=bump(t,.32,.96);
  p.glow(target-10,149,75,C[4],halo*.42);
  canopy(p,t,target,C);
  if(age>=0) {
    const blink=1-smooth(0,.105,age);
    if(blink>0) {
      p.glow(target+9,151,49,G[4],blink*.8);
      flare(p,target+9,151,31*blink,blink,G);
    }
  }
  for(let i=0;i<63;i++){
    const trail=i<23, f=rng.next(), a=rng.range(-PI,PI);
    const start=trail?lerp(.182,.454,f):i<44?contact+f*.043:.604+f*.132;
    const q=seg(t,start,Math.min(1,start+rng.range(.23,.46)));
    const [x,y]=trail?path(f,target):[target-11+cos(a)*22,145+sin(a)*31];
    const d=rng.range(33,96),spin=rng.range(-6,7),sz=rng.range(3,7);
    if(q<=0||q>=1)continue;
    const k=1-smooth(.52,1,q),h=ease.outQuad(q);
    const X=x+(trail?-16:cos(a)*d)*h+sin(q*7+spin)*7-34*q*q;
    const Y=y-(trail?d*.35:Math.abs(sin(a))*d)*h+q*q*38;
    if(i%3===0 || (i>=44 && i%2===0)) petal(p,X,Y,a+spin*q,sz*k,C,k);
    else if(i%3===1)sparkle(p,X,Y,sz*.55*bump(q,0,1),G[5],G[3],k*.64);
    else {
      p.line(X,Y,X-cos(a)*7*k,Y+7*k,C[6],k);
      p.glow(X,Y,6,C[4],k*.52);
    }
  }
}
