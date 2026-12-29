// 塞拉 · 灯中星。时间直接取自战斗事件，暂停、预览定位与倍速共用这一条轨迹。
import { TAU, WHITE, ramp, fit, Rng, seg, smooth, lerp, ease, bump, band, flare, sparkle } from "../../core/index.js";

export const meta = {
  name: "Sera · Starlight",
  desc: "A lantern wakes an astral seal. Its star sweeps overhead and falls in a shower of gold and amethyst.",
  tags: ["ace", "sera", "star", "rune", "arcane", "one-shot"],
  size: [576, 256], origin: [0, 0], duration: 1, loop: false, fps: 30, bg: "dark",
  options: {
    palette: ["#1c0b41","#351571","#5724ae","#8240ee","#b871ff","#dcadff","#fff0ff","#ffffff"],
    seed: 83, cast: true, slot: 202.5, boss: 477.5, guard: false, amp: false, dual: false, formation: false,
  },
};

const gold = ramp(["#410e4d","#822645","#ce5256","#fa8550","#ffb455","#ffda7b","#fff5bb","#ffffff"]);
const rose = ramp(["#350944","#751558","#b22676","#e44294","#ff76b2","#ffaacf","#ffebed","#ffffff"]);
const { cos, sin, PI, ceil, abs } = Math;
const slots = [112.5, 202.5, 292.5];
const rise = .244, release = .344, hit = .5;

// 以八个双色切面雕出四尖星，中心镶一颗异色宝石。碎晶只画一对切面。
function jewel(p, x, y, r, angle, C, k, arms = 4) {
  if (r < 1 || k < .05) return;
  const w = r * (arms === 4 ? .22 : .37);
  for (let i = 0; i < arms; i++) {
    const a = angle + i * TAU / arms, c = cos(a), s = sin(a);
    const u = x + c * r, v = y + s * r;
    p.tri(x, y, x - s*w, y + c*w, u, v, C[i % 2 ? 6 : 4], k);
    p.tri(x, y, x + s*w, y - c*w, u, v, C[i % 2 ? 3 : 5], k);
    p.line(x, y, u, v, C[6], k);
  }
  p.dot(x, y, WHITE, k);
}

// 弧形金边的星盘，弧头厚、尾端收尖，留缺口给星珠。
function crescent(p, x, y, r, a, span, w, C, k) {
  const n = ceil(abs(span) * r * 1.25);
  for (let i = 0; i <= n; i++) {
    const u = i/n, b = a + span*u, c = cos(b), s = sin(b);
    const d = w * sin(PI*u) * (1.5 - u);
    for (let j = 0; j <= d; j++) {
      const color = j === 0 ? 6 : j < d*.5 ? 5 : j < d*.85 ? 4 : 2;
      p.blend(x+c*(r-j), y+s*(r-j), C[color], k);
    }
  }
}

// 双层金线从背面卷上星盘，星珠穿到近景时拖出丝光。星纹聚合后整束脉冲向外弹开。
function orbit(p,t,x,y,r,V,dual,front) {
  const rise=smooth(.08,.295,t), pulse=smooth(.33,.55,t);
  const k=rise*(1-smooth(.39,.61,t));
  if(k<=.018)return;
  const tilt=-.87+.62*rise+.57*pulse, ct=cos(tilt),st=sin(tilt);
  const wide=r*(1.62+.8*pulse);
  for(let j=0;j<2;j++){
    const C=j===1?(dual?rose:V):gold;
    const phase=j*PI-3.1+3.35*rise+4.9*pulse;
    let prev;
    for(let i=0;i<=46;i++){
      const f=i/46,a=phase-(1-f)*2.93;
      const h=sin(a);
      const dx=cos(a)*wide,dy=h*r*.56, pos=[x+ct*dx-st*dy,y+st*dx+ct*dy];
      if(prev && (h>0)===front){
        const w=(1.76+h)*f*k;
        if(w>1)p.beam(...prev,...pos,w,C[4],k);
        p.line(...prev,...pos,C[6],k*f);
        if(i===46){
          p.glow(...pos,14,C[4],.78*k);
          jewel(p,...pos,(6+2*h)*k,a,C,k);
        }
      }
      prev=pos;
    }
  }
}
function seal(p, t, x, y, V, amp, dual, side) {
  const open = ease.outCubic(seg(t, .02, .29)), fade = 1 - smooth(.44, .77, t);
  const k = open * fade, flash = bump(t, .235, .43);
  if (k < .025) return;
  const r = (side ? 15 : amp ? 36 : 31) * (open + flash*.1) * (.75 + .25*fade);
  const a = -PI*.5 - (1-open)*2.2 + t*.38, C = dual ? rose : gold;
  if(!side) orbit(p,t,x,y,r,V,dual,false);
  p.glow(x, y, r*1.42, V[3], k*.44);
  p.disc(x, y, r*.85, V[1], .68*k);
  band(p, x, y, r*.86, 1, 3, k*.91, V);
  for (let i = 0; i < 4; i++) {
    const f = a + i*PI*.5;
    crescent(p, x, y, r, f+.09, 1.37, side ? 2 : 4, i%2 ? V : gold, k);
    jewel(p, x+cos(f)*r, y+sin(f)*r, r*.22, f, i%2 ? gold : V, k, 2);
    if (side) continue;
    for (let j = 1; j <= 5; j++) {
      const b = f+j*PI/12, d = r*.74;
      p.line(x+cos(b)*d, y+sin(b)*d, x+cos(b)*(d-(j===3?4:1)), y+sin(b)*(d-(j===3?4:1)), V[5], k);
    }
    if (amp) crescent(p, x, y, r+6, -f-t*3, 1.11, 3, gold, k);
  }
  if (dual && !side) {
    for (const sign of [-1,1]) {
      const f = t*7 + sign*PI*.5;
      crescent(p, x, y, r*1.19, f, -1.34, 3, rose, k);
      jewel(p, x+cos(f)*r*1.19, y+sin(f)*r*1.19, side ? 4 : 8, f, rose, k);
    }
  }
  const heart = (.59 + .41*smooth(.16,.32,t))*(1-.74*smooth(.34,.45,t));
  jewel(p, x, y, r*.62, PI*.25 - t*1.6, V, k);
  jewel(p, x, y, r*.81*heart, a, gold, k);
  jewel(p, x, y, r*.37*heart, a, V, k, 2);
  p.glow(x, y, r*.85, C[5], (flash*.24+.14)*k);
  if (flash > .1) flare(p, x, y, r*.62*flash, k, gold);
  if (!side) {
    orbit(p,t,x,y,r,V,dual,true);
    // 金叶由星盘两侧生长，垂下两枚随盘转动的星坠。
    for (const sign of [-1,1]) {
      const edge = x+sign*r*.82, m = amp ? 3 : 2;
      for (let i = 0; i < m; i++) {
        const len = r*(.61-i*.12), top = y-r*.34+i*6;
        crescent(p,edge,y-r+i*6,r*1.06,PI*.5,-sign*(.68-.12*i),4,i===1 ? V:gold,k);
        jewel(p,edge+sign*len,top+5+i*3,3,0,gold,k);
      }
      const u = a+sign*.65+PI;
      const dx=x+cos(u)*r, dy=y+sin(u)*r;
      const h=9+4*cos(t*15+sign);
      p.line(dx,dy,dx,dy+h,gold[4],k);
      jewel(p,dx,dy+h+3,5,PI*.5,gold,k,2);
    }
  }
}

// 刻位从脚下升起。阵纹的左右副星盘各自接力点亮。
function engraving(p, t, x, V, o, side) {
  if (t <= 0 || t > .85) return;
  const riseK = ease.outQuad(seg(t, 0, .31)), k = smooth(0,.1,t)*(1-smooth(.44,.83,t));
  const r = (side ? 25 : 34)*(.46+.54*riseK);
  band(p, x, 228, r, .23, 5, k, V, a => sin(a*3+t*7)<.91);
  band(p, x, 228, r*.75, .23, 2, k, gold);
  for (let i = 0; i < (side ? 9 : 17); i++) {
    const q = (i*.618+t*1.53)%1, a = i*4.24 + t*2;
    const X = x+cos(a)*r*(1-.43*q), Y = 228 - 78*q + sin(a)*6;
    const s = sin(q*PI)*k;
    p.line(X, Y, X, Y+s*(i%4 ? 3 : 12), V[4], s*.68);
    if (i%4 === 0) sparkle(p, X, Y, s*3, gold[5], V[5], .34);
    else p.dot(X, Y, V[6], s);
  }
  seal(p, t, x, (side ? 160 : 143) + (1-riseK)*26, V, o.amp, o.dual, side);
}

// 将轨迹沿法线分成外焰、内焰与发白的星核，金丝在两侧回旋。
function stream(p, t, start, end, tail, path, C, w, seed) {
  const from = seg(t-tail, start, end), to = seg(t, start, end);
  if (from >= to) return;
  // 灯到首格只有几十像素，按弧长取样，避免在短轨上重复叠色。
  let [px,py] = path(from);
  const [mx,my] = path((from+to)*.5), [ex,ey] = path(to);
  const n = ceil((Math.hypot(mx-px,my-py) + Math.hypot(ex-mx,ey-my))*1.24);
  for (let j = 1; j <= n; j++) {
    const u = lerp(from,to,j/n), [x,y] = path(u);
    const d = Math.hypot(x-px,y-py) || 1, nx = (py-y)/d, ny = (x-px)/d;
    px=x; py=y;
    const h = 1-(t-lerp(start,end,u))/tail;
    const twirl = u*18 - t*23;
    const speed = w>5 ? .69+u*.69 : 1;
    const width = w * speed * (.09+.91*h*h) * (.92+.08*cos(twirl*2));
    for (let i = -ceil(width); i <= ceil(width); i++) {
      const f = abs(i)/width;
      p.blend(x+nx*i, y+ny*i, C[f<.22?7:f<.48?5:f<.78?4:3], h*(1.22-.61*f));
    }
    if (j%13===0) p.glow(x,y,width*2.1,C[3],h*.45);
    const twist = (width+sin(j/n*PI)*11)*sin(twirl);
    p.blend(x+nx*twist,y+ny*twist,gold[6],h);
    if(w>5) p.blend(x-nx*twist,y-ny*twist,C[6],h*.74);
  }
  const R = new Rng(seed);
  for (let i = 0; i < (w < 4 ? 21 : 64); i++) {
    const u = R.next(), f = (t-lerp(start,end,u))/tail;
    const dx = R.range(w<4 ? -3 : -12,12), dy = R.range(-22,22);
    if (f <= 0 || f >= 1.52) continue;
    const [x,y] = path(u), k = sin(f*PI/1.52);
    const Y = y + Math.min(dy,(234-y)*.65)*f;
    if (i%4===0) sparkle(p,x+dx*f,Y,k*3,gold[5],C[5],.4);
    else p.dot(x+dx*f,Y,C[6],k);
  }
  // 近景朝着落点拉长的流星。让外壳在进入受击点时先破裂，内核精准命中。
  if (t<=end && w>5) {
    const [x0,y0]=path(Math.max(0,to-.023));
    const theta=Math.atan2(ey-y0,ex-x0);
    const scale=smooth(.05,.4,to)*(1-smooth(.87,1,to));
    const dx=cos(theta)*scale,dy=sin(theta)*scale;
    const vertex=(d,h)=>[ex+w*(dx*d-dy*h),ey+w*(dy*d+dx*h)];
    for(const s of [-1,1]){
      p.tri(...vertex(-4.8,0),...vertex(-.6,s*1.44),...vertex(1.86,0),C[s<0?3:5]);
      p.tri(...vertex(-3.2,0),...vertex(-.51,s*.85),...vertex(1.86,0),gold[s<0?4:6]);
      p.line(...vertex(-.6,s*1.44),...vertex(1.86,0),WHITE);
    }
  }
  if (t <= end) {
    p.glow(px,py,3.4*w,C[4],.51);
    jewel(p,px,py,w*(w>5?1.3:2.06),t*10,gold,1);
    sparkle(p,px,py,w,WHITE,C[6]);
  }
}

function shatter(p, t, x, V, o) {
  const y = 191, flash = smooth(.485, hit, t)*(1-smooth(hit,.615,t));
  if (flash > 0) {
    const r = flash * (o.amp ? 49 : 38);
    p.glow(x,y,r*1.34,V[4],.86);
    jewel(p,x,y,r,-1.07+t-hit,V,1);
    jewel(p,x,y,r*.86,-.22+t-hit,gold,1);
    p.disc(x,y,11*flash,WHITE,.95);
    flare(p,x,y,r*1.65,flash,V);
  }
  if (t < hit) return;
  const u = seg(t, hit, .77);
  // 破碎前，星核的长短晶棱逆着落势向上撕开。
  if (u < .75) {
    const spread = ease.outQuad(u/.75), k = 1-smooth(.19,.66,u);
    const n = o.amp ? 9 : 6;
    for (let i = 0; i < n; i++) {
      const a = PI*(.05+.90*i/(n-1)) + .13*sin(3*i+u);
      const r = (i%2 ? 49:74) * spread, dx=cos(a), dy=-sin(a)*(o.amp ? 1.65 : 1.26);
      const X=x+dx*r, Y=y+dy*r, w=k*(i%2 ? 3:6);
      const C = i%2 ? gold : (i%4 && o.dual ? rose:V);
      p.tri(x,y,x+dy*w+dx*r*.36,y-dx*w+dy*r*.36,X,Y,C[3],k);
      p.tri(x,y,x-dy*w+dx*r*.36,y+dx*w+dy*r*.36,X,Y,C[5],k);
      p.line(x,y,X,Y,C[6],k);
      jewel(p,X,Y,4*k,a,C,k);
    }
  }
  // 落点冲开两扇短暂的星尘，碎星沿不同俯角抛出。
  if (u<1) {
    const r = 11 + ease.outQuad(u)*60;
    band(p,x,y,r,.32,6,1-u,V,a=>sin(a*3+u*5)<.68);
    band(p,x,229,r*.89,.16,4,1-u,gold);
  }
  const R = new Rng(o.seed ?? meta.options.seed);
  for (let i = 0; i < (o.amp ? 51 : 36); i++) {
    const f = seg(t,hit,hit+R.range(.23,.5)), k = 1-smooth(.47,1,f);
    const a = R.range(.08,PI-.08), d = R.range(32,90), g = R.range(32,49);
    const spin = R.range(-5,5), size = R.range(3,10);
    const X = x+cos(a)*d*ease.outQuad(f), Y = y-sin(a)*d*1.73*ease.outQuad(f)+g*f*f;
    const C = i%3 ? V : o.dual && i%2 ? rose : gold;
    if (i%4===0) {
      jewel(p,X,Y,size*k,a+spin*f,C,k,2);
      p.glow(X,Y,size*1.45,C[4],k*.55*smooth(.04,.24,f));
    } else if (i%4===1) sparkle(p,X,Y,size*.5*k,C[5],C[4],k*.43*smooth(.04,.24,f));
    else p.line(X,Y,X-cos(a)*6*k,Y+sin(a)*8*k,C[5],k);
  }
}

// 铁壁的能量从星盘沿穹顶落回战位。两侧亮线展开后留在原位，星屑逆向升起。
function mantle(p,t,x,V,o) {
  if(t<.28 || t>=.95)return;
  const grow=ease.outQuad(seg(t,.28,.53)), hold=1-smooth(.58,.95,t);
  const flash=bump(t,.33,.56), width=o.amp?51:42;
  const C=o.dual?rose:gold;
  p.glow(x,176,68,V[4],.38*grow*hold);
  for(const side of [-1,1]){
    const arc=u=>[x+side*width*sin(PI*u*.62),143+85*(1-cos(PI*u*.5))];
    // 铁壁凝成折射的星幕。斜切面由穹顶逐片垂下，朝脚下的法阵收拢。
    for(let i=0;i<6;i++){
      const u=i/6, edge=(i+1)/6, [ax,ay]=arc(u), [bx,by]=arc(edge);
      const q=smooth(.335+u*.106,.56+u*.09,t), width0=(12+6*sin(u*PI))*hold;
      const cx=lerp(ax,bx,.78)+side*width0*q, cy=lerp(ay,by,.78)+(22-12*u*u)*q;
      const alpha=q*hold;
      if(alpha<.02)continue;
      p.tri(ax,ay,bx,by,cx,cy,V[3],.5*alpha);
      p.line(ax,ay,cx,cy,C[5],alpha);
      p.line(bx,by,cx,cy,V[6],alpha);
      if(i%2===1) jewel(p,cx,cy,4*alpha,t*4,C,alpha);
    }
    stream(p,t,.34,.515,.195,arc,side>0?V:C,4,o.seed);
    for(let j=0;j<16;j++){
      const u=(j+.4)/16, [X,Y]=arc(u), k=hold*smooth(u-.22,u,grow);
      const len=Math.min(239-Y,(.2+sin(u*PI)*.8)*k*(j%3?11:26));
      if(k<=0) continue;
      p.line(X,Y,X,Y+len,V[5],q=>k*.72*(1-q));
      if(j%4===2) jewel(p,X,Y,5*k,u+t*3,C,k);
    }
  }
  if(flash>0) {
    flare(p,x,143,46*flash,flash,C);
    p.glow(x,143,27,V[6],.67*flash);
  }
  if(t>.485) {
    const u=seg(t,.485,.92);
    band(p,x,226,width*(.84+.56*ease.outQuad(u)),.13,4,1-u,C);
    for(let i=0;i<18;i++) {
      const f=seg(t,.485+.014*(i%6),.78+.025*(i%7)), k=sin(f*PI);
      const X=x+cos(i*2.4)*width*(.84+.6*f), Y=225-(24+i%5*18)*ease.outQuad(f);
      if(k>0) sparkle(p,X,Y,4*k,C[6],V[5],k*.6);
    }
  }
}

export function draw(p,t,o) {
  if (t <= 0 || t >= 1) return;
  const V = fit(o.palette ?? meta.options.palette,8), x = o.slot ?? 202.5, b = o.boss ?? 477.5;
  if (o.formation) for (const q of slots) {
    if (abs(q-x)>1) {
      engraving(p,t-.04*abs(q-x)/90,q,V,o,true);
      stream(p,t,.181,.33,.103,u=>[lerp(q,x,u),lerp(160,143,u)-23*sin(PI*u)],gold,2.2,o.seed);
    }
  }
  engraving(p,t,x,V,o,false);
  if (o.cast) {
    const k = bump(t,.04,.37);
    // 提灯姿态逐帧切换，起手的亮点锁在灯芯上。
    const X=t<.125?64:t<rise?58:77, Y=t<.125?213:t<rise?198:194;
    p.glow(X,Y,16*k,V[4],k);
    sparkle(p,X,Y,5*k,gold[5],V[5]);
    stream(p,t,rise,release,.12,u=>[lerp(77,x,u),lerp(194,143,u)-sin(PI*u)*21],V,3.4,o.seed);
  }
  if(o.guard) {
    mantle(p,t,x,V,o);
    return;
  }
  const arc = u => {
    // 升空时拉开横向距离，最高点短暂悬停，最后一段近乎垂直坠下。
    const f=u+.076*sin(u*2*PI);
    return [lerp(x,b,1-(1-f)*(1-f*.82)),lerp(143,191,f)-sin(PI*f)*94];
  };
  if (o.dual) stream(p,t,release-.02,hit,.148,u=>{
    const [X,Y] = arc(u);
    return [X-30*sin(u*PI),Y+35*sin(u*PI)];
  },rose,5,42);
  stream(p,t,release,hit,.176,arc,V,o.amp ? 10 : 7,o.seed);
  shatter(p,t,b,V,o);
}
