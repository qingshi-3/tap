// 主将的战斗像素人。舞台负责位移、淡入淡出、命中和倒影。
// 坐标以脚底为原点，绘制时向上为正。所有姿势只依赖舞台传来的进度，无独立动画时钟。
(() => {
  'use strict';

  const colors = s => s.split(' ').map(hex => '#' + hex);
  const ink = '#100f25', shine = '#fff8d9', white = '#ffffff';
  const skin = colors('864259 c67576 f5af92 ffdbac fff1d2');
  const pale = colors('733e68 b96985 f39d9b ffd2bf fff3db');
  const amber = colors('703244 ae5c41 e0884a fccb67 fff3b4');
  const pearl = colors('4c4369 8c819b c2b5bc f8e3dd fffff2');
  const coal = colors('150f26 262138 403952 685a75 b7a5b5');
  const red = colors('410f29 78112c c6243b ff5358 ffc69d');
  const silk = colors('722253 ad3659 de5863 ff9675 ffd8a0');
  const mint = colors('12404c 146360 1bb699 67ffce ecffbc');
  const ocean = colors('111335 24234d 344085 5378ba 87ebff');
  const lilac = colors('2d1b51 5d387c 8c5db4 d0a5f3 fbe1ff');
  const rose = colors('391332 821d4f c63069 ff5189 ffbbc5');
  const lava = colors('591631 a03c29 e96732 ffac45 fff180');
  const silverHair = colors('6d394e 975867 ce9594 f4d4bc fffbee');
  const greenHair = colors('15424e 286369 4da394 8ae0bb dcffd6');
  const blond = colors('8a4641 bb764d eab46a f8da97 fff5ce');
  const rust = colors('661d38 a43b34 da6343 f79954 ffdb73');
  const dusk = colors('321b4d 583775 8c70a9 c4abd8 ede3ff');
  const moon = colors('59436f 8f70b5 c2abe3 e5d6ff fff8ff');
  const shadow = colors('120f24 241932 492346 952141 f64458');
  const berry = colors('24112a 4c1633 842842 c53753 ff797b');

  const round = Math.round, sin = Math.sin, cos = Math.cos, PI = Math.PI;
  const clamp = t => Math.max(0, Math.min(1,t));
  const mix = (a,b,t) => a + (b-a)*t;
  const ease = x => x*x*(3-2*x);
  const ramp = (a,b,t) => ease(clamp((t-a)/(b-a)));
  const pulse = (a,b,d,t) => ramp(a,b,t)*(1-ramp(b,d,t));
  const point = (x,y,r,a) => [x+r*cos(a),y+r*sin(a)];

  // 用逐行整数扫描保留单像素的勾线、挑染和衣纹，避免画面缩放时出现灰边。
  function brushes(ctx) {
    function dot(col,x,y,w=1,h=w) {
      ctx.fillStyle=col;
      ctx.fillRect(round(x)-Math.floor(w/2),-round(y)-Math.floor(h/2),w,h);
    }
    function oval(col,x,y,w,h) {
      ctx.fillStyle=col;
      for(let i=-h;i<=h;i++) {
        const d=round(w*Math.sqrt(1-(i/h)**2));
        ctx.fillRect(round(x)-d,-round(y)-i,2*d+1,1);
      }
    }
    function line(col,x1,y1,x2,y2,w=1) {
      const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x2),Math.abs(y1-y2))));
      const d=Math.floor(w/2);
      ctx.fillStyle=col;
      for(let i=0;i<=n;i++) ctx.fillRect(round(mix(x1,x2,i/n))-d,-round(mix(y1,y2,i/n))-d,w,w);
    }
    function poly(col,...pts) {
      let lo=Infinity, hi=-Infinity;
      for(let i=1;i<pts.length;i+=2) {
        lo=Math.min(lo,pts[i]); hi=Math.max(hi,pts[i]);
      }
      ctx.fillStyle=col;
      for(let y=Math.ceil(lo);y<hi;y++) {
        const xs=[];
        for(let i=0,j=pts.length-2;i<pts.length;j=i,i+=2) {
          const a=pts[i+1], b=pts[j+1];
          if((a>y)!==(b>y)) xs.push(round(mix(pts[i],pts[j],(y-a)/(b-a))));
        }
        if(xs.length>2) xs.sort((a,b)=>a-b);
        for(let i=0;i<xs.length;i+=2) {
          const a=xs[i],b=xs[i+1];
          ctx.fillRect(Math.min(a,b),-y,Math.abs(a-b)+1,1);
        }
      }
    }
    function edge(col,...pts) {
      for(let i=2;i<pts.length;i+=2) line(col,pts[i-2],pts[i-1],pts[i],pts[i+1]);
    }
    function gem(p,x,y,r=3) {
      poly(ink,x-r-1,y,x,y+r+2,x+r+1,y,x,y-r-1);
      poly(p[1],x-r,y,x,y+r+1,x+r,y,x,y-r);
      poly(p[3],x-r,y,x,y+r,x+1,y-1);
      edge(p[4],x-r+1,y,x,y+r,x+1,y+1);
      dot(p[2],x,y-1); dot(white,x,y);
    }
    function star(col,x,y,r=3) {
      if(r<=0) return;
      line(col,x-r,y,x+r,y); line(col,x,y-r-1,x,y+r+1);
      dot(white,x,y);
    }
    function bezier(col,x0,y0,cx,cy,x1,y1,w=1) {
      let x=x0,y=y0;
      for(let i=1;i<=8;i++) {
        const u=i/8,v=1-u;
        const ax=v*v*x0+2*u*v*cx+u*u*x1, ay=v*v*y0+2*u*v*cy+u*u*y1;
        line(col,x,y,ax,ay,w); x=ax; y=ay;
      }
    }
    // 弯曲发束、飘带、尾羽。在曲线上根据法向采样宽度，重叠层形成明暗面。
    function plume(p,x0,y0,cx,cy,x1,y1,w=4) {
      let last;
      for(let i=0;i<=12;i++) {
        const u=i/12,v=1-u;
        const x=v*v*x0+2*u*v*cx+u*u*x1, y=v*v*y0+2*u*v*cy+u*u*y1;
        const tx=mix(cx-x0,x1-cx,u),ty=mix(cy-y0,y1-cy,u);
        const a=Math.atan2(ty,tx), dx=sin(a), dy=-cos(a);
        const r=(.56+.6*sin(PI*u))*v**.48*w;
        const next=[x,y,r*dx,r*dy];
        if(last) {
          const [lx,ly,lw,lh]=last;
          poly(p[1],lx-lw,ly-lh,x-r*dx,y-r*dy,x+r*dx,y+r*dy,lx+lw,ly+lh);
          poly(p[2],lx,ly,x,y,x+r*dx,y+r*dy,lx+lw,ly+lh);
          line(p[0],lx-lw,ly-lh,x-r*dx,y-r*dy);
          line(p[3],lx+lw,ly+lh,x+r*dx,y+r*dy);
          if(i>=3&&i<=6) line(p[4],lx+.6*lw,ly+.6*lh,x+.6*r*dx,y+.6*r*dy);
        }
        last=next;
      }
    }
    function rosebud(p,x,y) {
      dot(ink,x,y,6); dot(p[1],x,y,5);
      edge(p[3],x-2,y+1,x,y+2,x+2,y+1,x+2,y-1,x,y-2);
      dot(p[4],x,y+1); dot(p[2],x-1,y); dot(p[0],x,y-1);
    }
    return {dot,oval,line,poly,edge,gem,star,bezier,plume,rosebud};
  }

  // 每行控制一段骨架，依次为时点、髋、肩、前肘、前手、后肘、后手。
  function pose(keys,t) {
    let i=1;
    while(i<keys.length-1 && t>keys[i][0]) i++;
    const a=keys[i-1],b=keys[i],u=clamp((t-a[0])/(b[0]-a[0]));
    const f=mix(u,ease(u),.7);
    const out=[];
    for(let j=1;j<a.length;j++) out.push(round(mix(a[j],b[j],f)));
    return out;
  }

  // 细部用关节硬边，肩、膝和腕节分开受光。
  function limb(b,p,x0,y0,x1,y1,width,light=true) {
    const {line,dot}=b;
    line(ink,x0,y0,x1,y1,width+2);
    line(p[1],x0,y0,x1,y1,width);
    line(p[2],x0,y0,x1,y1,width-2);
    if(light) {
      const dx=Math.abs(x1-x0)<Math.abs(y1-y0) ? Math.floor(width/2) : 0;
      const dy=dx===0 ? Math.floor(width/2) : 0;
      line(p[3],x0+dx,y0+dy,x1+dx,y1+dy);
      dot(p[4],x0+dx,y0+dy);
    }
  }
  function arm(b,s,x,y,u,v,upper,lower,hand,brace=amber) {
    const {line,dot}=b;
    limb(b,upper,...s,x,y,5);
    limb(b,lower,x,y,u,v,4);
    const px=mix(x,u,.76), py=mix(y,v,.76);
    dot(brace[1],px,py,5); dot(brace[3],px,py,4); dot(brace[4],px-1,py+1,2);
    dot(ink,u+1,v,5); dot(hand[1],u+1,v,4); line(hand[3],u,v+1,u+2,v+1,2);
    dot(hand[4],u+2,v+1); dot(hand[2],u+2,v-1);
  }
  function leg(b,hip,knee,foot,upper,boot,trim,far=false) {
    const {line,poly,dot}=b, [x,y]=foot;
    limb(b,upper,...hip,...knee,6,!far);
    limb(b,boot,...knee,x,y+3,5,!far);
    poly(ink,x-3,y+5,x+2,y+5,x+7,y+1,x+7,y,x-3,y);
    poly(boot[1],x-2,y+4,x+1,y+4,x+5,y+1,x-2,y+1);
    line(trim[far?1:3],x+1,y+4,x+4,y+2);
    dot(trim[1],...knee,6,3); dot(trim[3],knee[0]+1,knee[1]+1,3,1);
  }
  function bodice(b,px,py,x,y,p,trim,collar=pearl,skinTone=skin) {
    const {poly,edge,line,gem}=b;
    line(ink,x,y,x+1,y+6,6);
    line(skinTone[2],x,y,x+1,y+6,4);
    poly(ink,px-8,py-3,px-5,py+5,x-9,y,x-5,y+3,x+5,y+2,x+10,y-5,x+9,y-9,px+5,py+5,px+8,py-3);
    poly(p[1],px-7,py-2,px-4,py+5,x-8,y,x-4,y+2,x+5,y+1,x+9,y-5,x+8,y-9,px+3,py+4,px+6,py-2);
    poly(p[2],px+1,py+1,x-2,y-4,x+5,y,x+9,y-5,x+5,y-8);
    edge(p[3],x-7,y,x-3,y+1,x+3,y-5,x+7,y-3,x+8,y-6);
    poly(collar[2],x-5,y+2,x+2,y-5,x+6,y+1);
    edge(collar[4],x-4,y+2,x+2,y-4,x+5,y+1);
    line(trim[1],px-6,py+3,px+6,py+1,3);
    line(trim[3],px-6,py+4,px+6,py+2);
    gem(p===coal?amber:p,px+2,py+2,2);
  }
  function skirt(b,x,y,p,hem,w,h,drift=0) {
    const {poly,edge,line}=b;
    const l=x-w-drift,r=x+w-drift*.35,d=Math.max(2,y-h);
    poly(ink,x-6,y+3,l-2,d+2,x-drift,d-2,r+1,d+3,x+6,y+2);
    poly(p[1],x-6,y+2,l,d+3,x-drift,d-1,r,d+3,x+6,y+1);
    for(let i=-1;i<=1;i++) {
      const tx=mix(l,r,.5+.33*i),ty=d+(i===0?0:2);
      poly(p[2],x+i*4,y+1,tx-2,ty,tx+4,ty+1);
      line(p[3],x+i*4,y,tx-1,ty+1);
    }
    edge(hem[3],l,d+4,x-drift,d+1,r,d+4);
  }
  function face(b,x,y,hair,eye,skinTone=skin,blink=false) {
    const {poly,edge,line,dot}=b;
    poly(ink,x-8,y-5,x-10,y+4,x-7,y+10,x-2,y+12,x+5,y+11,x+10,y+6,x+10,y-2,x+7,y-7,x+3,y-9,x-4,y-8);
    poly(hair[1],x-8,y-5,x-9,y+3,x-6,y+9,x,y+11,x+5,y+10,x+9,y+5,x+9,y-1,x+6,y-6,x-4,y-7);
    poly(skinTone[1],x-3,y+4,x+8,y+6,x+9,y-3,x+6,y-7,x+3,y-8,x-3,y-5);
    poly(skinTone[3],x-2,y+3,x+8,y+3,x+9,y-3,x+6,y-6,x+2,y-7,x-1,y-4);
    dot(skinTone[4],x+6,y-3,2,1); dot(skinTone[1],x+5,y-5,2,1);
    dot(skinTone[2],x+1,y-4,2,1);
    if(hair===greenHair||hair===berry) {
      line(skinTone[0],x+3,y-4,x+6,y-5);
      line(white,x+4,y-4,x+6,y-4);
    }
    if(hair===blond||hair===shadow) dot(red[2],x+5,y-5,3,1);
    if(blink) {
      line(ink,x+1,y-1,x+4,y-2); dot(ink,x+8,y-1);
    } else {
      line(ink,x,y+1,x+4,y); line(ink,x+1,y,x+5,y);
      line(ink,x+7,y,x+9,y+1);
      dot(ink,x+3,y-1,4,2); dot(eye[2],x+3,y-2,3,2);
      dot(eye[4],x+4,y-2); dot(white,x+2,y-1);
      dot(ink,x+8,y-1,2,2); dot(eye[3],x+8,y-2);
      line(hair[0],x+1,y+3,x+4,y+2);
      if(hair===silverHair||hair===coal||hair===shadow) {
        line(hair[0],x,y+2,x+4,y+1);
        line(eye[3],x+2,y-2,x+3,y-2);
      }
      if(hair===moon||hair===greenHair||hair===berry) {
        dot(eye[3],x+3,y-3,2,1); dot(white,x+4,y-2);
        dot(eye[3],x+8,y-2,2,1);
      }
    }
    poly(hair[2],x-9,y+4,x-5,y+9,x-1,y+11,x+5,y+9,x+8,y+6,x+10,y+2,x+6,y+5,x+5,y+1,x,y+5,x-5,y-5);
    edge(hair[3],x-9,y+4,x-6,y+8,x-2,y+10,x+4,y+9,x+8,y+6,x+9,y+4);
    edge(hair[3],x-3,y+9,x-1,y+6,x+4,y+2);
    edge(hair[3],x+1,y+8,x+4,y+6,x+6,y+2);
    edge(hair[4],x-5,y+7,x-4,y+8,x-1,y+8); dot(hair[4],x+3,y+7,2,1);
    edge(hair[1],x-3,y+7,x-2,y+3,x+1,y);
    poly(hair[1],x-6,y+3,x-2,y+4,x-3,y-5,x-1,y-9,x-6,y-6);
    edge(hair[3],x-4,y+4,x-5,y,x-4,y-5,x-2,y-8);
    dot(hair[4],x-4,y+3); dot(hair[4],x-5,y+2);
    dot(skinTone[1],x-6,y-2,2,3);
    if(hair===greenHair || hair===moon) {
      edge(hair[3],x+5,y+8,x+9,y+4,x+10,y-4,x+8,y-9);
      line(hair[4],x+9,y+5,x+10,y+3);
    } else if(hair===blond || hair===silverHair) {
      edge(hair[4],x-3,y+9,x-1,y+7,x+4,y+3);
      edge(hair[2],x-2,y+10,x-1,y+8,x+5,y+4,x+8,y+3);
    }

  }

  function rig(b,keys,t) {
    const [hx,hy,x,y,ex,ey,u,v,ax,ay,a,d]=pose(keys,t);
    const headX=x+1+round((x-hx)*.23),headY=y+11;
    return {hx,hy,x,y,ex,ey,u,v,a,d,headX,headY,
      legs(l,r,upper,boot,trim,knee=0) {
        leg(b,[hx+3,hy],[mix(hx,r[0],.6)+4+knee,mix(hy,r[1],.5)],r,upper,boot,trim,true);
        leg(b,[hx-3,hy],[mix(hx,l[0],.55)+knee,mix(hy,l[1],.52)],l,upper,boot,trim);
      },
      back(top,glove,hand,trim) { arm(b,[x+5,y],ax,ay,a,d,top,glove,hand,trim); },
      front(top,glove,hand,trim) { arm(b,[x-5,y],ex,ey,u,v,top,glove,hand,trim); },
      chest(p,trim,collar,tone) { bodice(b,hx,hy,x,y,p,trim,collar,tone); },
      head(hair,eye,tone,blink) { face(b,headX,headY,hair,eye,tone,blink); }
    };
  }

  // 露西娅：压低肩膀蓄势，右手离鞘后刀光先竖后横，抬腕归鞘。
  function lucia(b,t,ev) {
    const r=rig(b,[
      [0,0,27,0,45,-6,32,7,30,10,35,0,29],
      [.23,-4,20,-1,35,-11,27,4,24,10,26,-4,22],
      [.35,0,21,5,38,-2,29,15,33,9,28,-4,23],
      [.435,4,23,12,40,14,51,24,54,6,31,-4,29],
      [.50,8,17,20,31,25,34,37,35,12,23,-3,25],
      [.62,8,17,18,31,25,29,36,23,11,24,-3,25],
      [.78,4,24,10,40,18,36,26,30,14,31,0,24],
      [.9,2,26,3,43,1,32,14,36,12,33,1,27],
      [1,0,27,0,45,-6,32,7,30,10,35,0,29]
    ],t);
    const {x,y,hx,hy,u,v,a,d,headX:X,headY:Y}=r;
    const {line,dot,poly,edge,gem,plume,rosebud,star}=b;
    const wind=pulse(.14,.52,.98,t);
    const returning=t>.7;
    const burst=ev.idx>1;
    plume(red,x-4,y,-19,y+wind*10,-38-8*wind,y-16+wind*24,10);
    plume(coal,x-4,y,-21,y-2,-36,y-23+wind*25,7);
    plume(red,x-4,y-3,-14,y-9,-35,y-30+wind*26,4);
    r.legs([-18,0],[23,0],coal,red,amber,round(5*wind));
    plume(red,hx,hy,-18,hy-7,-28,3+15*wind,7);
    skirt(b,hx,hy,red,amber,13,11,wind*7);
    r.back(coal,red,coal);
    r.chest(pearl,red,red);
    poly(red[1],hx-5,hy+4,x-8,y-3,x+4,y-7,hx+5,hy+2,hx+1,hy+5);
    edge(amber[3],hx-5,hy+4,x-8,y-3,x+4,y-7);
    gem(red,x+2,y-5,2);
    for(let i=0;i<4;i++) {
      const tipX=-22-i*4, tipY=Y+5+wind*8-i*7;
      plume(silverHair,X-3,Y+5,-15-i*3,Y-3-i*3,tipX,tipY,4);
      b.bezier(i===2?pearl[4]:silverHair[2],X-2,Y+4,-12-i*4,Y-6-i*3,tipX-4,tipY+2);
    }
    // 左手始终扣着鞘口，出刀之后留出空隙。
    const scX=a-34,scY=d-7;
    limb(b,coal,a,d,scX,scY,4);
    line(red[2],a,d,scX,scY); line(amber[3],a,d+2,a-2,d-2,2);
    dot(amber[2],scX,scY,3);
    const unsheathed=ramp(.23,.41,t)*(1-ramp(.85,1,t));
    // 角度保留亚像素精度，最终绘制才取整。
    const theta=returning ? -.38+.94*pulse(.72,.88,1,t)+.58*ramp(.88,1,t)
      : .2+1.30*ramp(.235,.409,t)-1.39*ramp(.409,.51,t)-.49*ramp(.51,.64,t);
    const dx=cos(theta),dy=sin(theta);
    const tip=(l,w=0)=>[u+l*dx-w*dy,v+l*dy+w*dx];
    if(unsheathed>.05) {
      const len=10+36*unsheathed;
      if(t>.435&&t<.62) {
        const sweep=pulse(.43,.5,.62,t);
        const rim=(n,l)=>point(u,v,l,theta+n*.15*sweep);
        for(let i=1;i<=6;i++) {
          poly(i>3?red[1]:red[2],...rim(i-1,13+i*4),...rim(i-1,len-i),...rim(i,len-i-1),...rim(i,17+i*4));
          line(i<=2?red[3]:red[2],...rim(i-1,len-i),...rim(i,len-i-1));
        }
      }
      poly(ink,...tip(4,-4),...tip(len-9,-4),...tip(len+1,2),...tip(len-8,4),...tip(4,4));
      poly(red[2],...tip(4,-3),...tip(len-9,-3),...tip(len,2),...tip(len-8,3),...tip(4,3));
      poly(red[1],...tip(7,0),...tip(len-9,0),...tip(len-7,2),...tip(7,2));
      edge(burst?amber[4]:red[4],...tip(7,2),...tip(len-8,2),...tip(len,2));
      edge(white,...tip(4,-3),...tip(len-9,-3),...tip(len,2));
      line(red[4],...tip(9,-1),...tip(len-8,-1));
      star(white,...tip(len-4,1),round(5*pulse(.425,.5,.615,t)));
    }
    limb(b,coal,...tip(-10),...tip(4),3);
    line(amber[2],...tip(4,-6),...tip(4,6),2); gem(red,...tip(4),3);
    for(let i=-9;i<0;i+=3) dot(red[3],...tip(i),2);
    r.front(coal,red,coal,pearl);
    poly(red[1],x-12,y-2,x-10,y+3,x-4,y+5,x+2,y-1,x-5,y-5);
    edge(pearl[3],x-12,y-2,x-10,y+3,x-4,y+5,x+2,y-1);
    line(red[3],x-9,y+1,x-3,y+1,2);
    r.head(silverHair,red,pale,t>.19&&t<.24);
    plume(red,X-5,Y+4,X-19,Y+10,X-28,Y+3+8*wind,2);
    line(pearl[3],X-6,Y+2,X-11,Y+11); line(pearl[3],X-5,Y+3,X-7,Y+12);
    rosebud(red,X-7,Y+4);
    line(amber[3],X-7,Y-2,X-7,Y-6);
    dot(white,X-7,Y-6);
  }

  // 琳恩：兽耳下压、后脚蹬起，沉重的黑刃越肩扫下。呼唤同伴时仰头举刃。
  function lynn(b,t,ev,kind) {
    const howl=kind==='eclipse_howl';
    const r=rig(b,howl?[
      [0,0,23,4,40,-3,33,10,38,14,34,23,28],
      [.27,-2,19,5,33,-5,26,9,32,13,26,19,32],
      [.5,0,28,-5,45,-16,49,-18,61,11,49,22,57],
      [.72,0,28,-4,45,-16,47,-18,59,10,47,20,52],
      [1,0,23,4,40,-3,33,10,38,14,34,23,28]
    ]:[
      [0,-3,22,5,38,-5,43,-12,50,13,33,21,28],
      [.22,-4,15,8,27,-5,36,-15,44,20,23,22,11],
      [.39,1,26,9,42,6,54,19,58,2,29,-10,27],
      [.51,6,18,20,28,26,29,38,24,10,20,-4,23],
      [.63,6,16,19,27,24,24,32,16,9,19,-6,18],
      [.84,2,22,12,39,16,35,26,31,2,32,-10,29],
      [1,-3,22,5,38,-5,43,-12,50,13,33,21,28]
    ],t);
    const {x,y,hx,hy,u,v,headX:X,headY:Y}=r;
    const {line,dot,poly,edge,gem,plume,star}=b;
    const leap=howl?0:pulse(.2,.405,.51,t);
    const wind=pulse(.16,.46,.89,t);
    plume(coal,hx,hy,-24,4+12*wind,-40,35+12*wind,7);
    plume(lava,hx,hy,-19,19,-34,25+13*wind,3);
    r.legs([-17,round(11*leap)],[20,round(8*leap)],coal,coal,lava,5);
    for(let i=0;i<4;i++) plume(coal,X-5,Y+5,-5-i*7,Y-11,-20-i*6,Y+12*wind-i*6,6);
    plume(lava,X-3,Y-2,-11,Y-19,-38,Y-23+wind*28,2);
    r.back(skin,coal,coal,lava);
    r.chest(coal,amber,skin);
    for(let i=0;i<3;i++) line(amber[2],hx-4,hy+6+i*3,hx+5,hy+4+i*3);
    gem(lava,hx-4,hy+3,3);
    const theta=howl?PI-.74-.97*wind:2.95-1.71*ramp(.26,.4,t)-1.39*ramp(.4,.536,t)+3.10*ramp(.77,1,t);
    const at=(l,w=0)=>[u+cos(theta)*l-sin(theta)*w,v+sin(theta)*l+cos(theta)*w];
    poly(ink,...at(3,6),...at(38,5),...at(48,-3),...at(33,-5),...at(3,-5));
    poly(coal[2],...at(5,4),...at(38,4),...at(46,-3),...at(36,-1),...at(5,0));
    edge(lava[3],...at(4,5),...at(38,5),...at(47,-3));
    line(lava[2],...at(7,-4),...at(46,-3));
    for(let i=0;i<4;i++) edge(amber[3],...at(8+i*5,-1),...at(11+i*5,2),...at(15+i*5,1));
    limb(b,coal,...at(-10),...at(3),3);
    line(amber[2],...at(4,7),...at(4,-7),3);
    gem(lava,...at(4),3);
    star(amber[4],...at(44,-1),round(5*pulse(.43,.52,.66,t)));
    r.front(skin,coal,coal,lava);
    r.head(coal,lava,skin,howl&&wind>.7);
    for(const side of [-1,1]) {
      const a=X+side*6;
      const top=Y+19-4*pulse(.05,.23,.43,t);
      poly(ink,a-4,Y+6,a+side*6,top,a+6,Y+5);
      poly(coal[2],a-2,Y+7,a+side*5,top-2,a+4,Y+7);
      edge(lava[3],a-4,Y+6,a+side*6,top,a+6,Y+5);
      line(lava[2],a,Y+8,a+side*3,top-4);
    }
    edge(lava[3],X-9,Y+4,X-6,Y+8,X-1,Y+10);
    gem(amber,X-6,Y-4,2);
    edge(lava[2],X-5,Y+8,X-7,Y+3,X-13,Y-1);
    edge(amber[3],x-5,y+3,x-9,y+2,x-10,y-2);
    line(lava[2],x-1,y-4,hx,hy+7);
    if(ev.lynnMode) {
      for(let i=0;i<2;i++) line(lava[4],...at(8,2+i),...at(34,2+i));
    }
  }

  // 莱拉：左手托牌、右手扇开，抽出一张甩向目标。高潮把牌扇整副抛出。
  function lyra(b,t,ev,kind) {
    const throwAll=kind!=='deal_shuffle';
    const r=rig(b,[
      [0,-2,27,2,43,-7,32,7,36,13,35,19,35],
      [.22,-3,24,-3,41,-14,37,-6,45,7,34,11,34],
      [.4,-1,26,1,44,7,40,19,44,4,32,-6,33],
      [.5,1,25,6,43,14,44,27,42,4,34,-8,31],
      [.68,1,25,7,41,14,38,24,33,4,32,-5,33],
      [1,-2,27,2,43,-7,32,7,36,13,35,19,35]
    ],t);
    const {x,y,hx,hy,a,d,u,v,headX:X,headY:Y}=r;
    const {line,poly,dot,edge,gem,plume,star}=b;
    const flip=pulse(.08,.5,.98,t);
    function card(x,y,s,p) {
      poly(ink,x-4,y+s,x+3,y-s,x+s+4,y+10-s,x+s-4,y+10+s);
      poly(p[3],x-3,y+1+s,x+2,y+1-s,x+s+3,y+9-s,x+s-3,y+9+s);
      poly(p[1],x-2,y+2+s,x+1,y+2-s,x+s+2,y+8-s,x+s-2,y+8+s);
      dot(amber[3],x+s*.5,y+5,3); dot(white,x+s*.5,y+5);
    }
    plume(coal,x-4,y,-16,y-2,-22-6*flip,y-22+flip*13,7);
    plume(greenHair,X-4,Y,-20,Y-12,X-9-11*flip,Y-17+flip*5,7);
    r.legs([-11,0],[13,0],coal,coal,mint,2);
    r.back(coal,skin,coal);
    card(a,d,-1,mint);
    r.chest(mint,amber,mint);
    line(skin[3],hx-5,hy+6,hx+5,hy+5,3);
    dot(coal[1],hx,hy-1,15,6);
    line(amber[3],hx-7,hy+2,hx+6,hy+2);
    const fling=ramp(.41,.61,t);
    for(let j=-1;j<=1;j++) {
      const fly=throwAll||!j;
      if(fly&&fling>.98) continue;
      const fx=fly?fling:0;
      card(u+3+j*5+fx*31,v+Math.abs(j)*2+fx*(3+j*8),j*3,ev.encore?amber:mint);
      if(fx>0) star(mint[4],u+4+j*5+fx*31,v+fx*(3+j*8),2);
    }
    r.front(coal,coal,coal);
    edge(mint[3],x-9,y+2,r.ex-3,r.ey+4,r.ex,r.ey+3);
    r.head(greenHair,mint,pale,t>.17&&t<.21);
    plume(greenHair,X-6,Y+7,X-16,Y,X-9-5*flip,Y-11,4);
    edge(greenHair[3],X-12,Y+1,X-14,Y-6,X-10,Y-9,X-7,Y-8);
    line(mint[2],x-8,y+1,x-3,y-5);
    line(coal[3],x-11,y+3,x-8,y-7);
    poly(ink,X-4,Y+11,X-3,Y+17,X+9,Y+14,X+8,Y+7);
    line(coal[2],X-2,Y+15,X+7,Y+13,3);
    line(amber[3],X-4,Y+11,X+8,Y+9,2);
    line(coal[0],X-7,Y+11,X+12,Y+6,3);
    gem(mint,X+7,Y+10,2);
  }

  // 维奥拉双指弹起金币，再反手一压落金。铸印演出只在手中翻面。
  function viola(b,t,ev,kind) {
    const rain=kind==='goldRain', coin=ev.debt?red:amber;
    const r=rig(b,[
      [0,0,27,0,45,-9,34,-3,39,14,34,19,40],
      [.22,-2,26,-3,43,-12,36,1,37,11,34,15,30],
      [.38,0,28,0,46,-9,35,-1,43,16,47,19,60],
      [.52,1,27,3,45,-11,39,-2,46,17,44,28,rain?37:48],
      [.73,1,27,2,44,-10,37,-4,43,15,39,25,rain?30:42],
      [1,0,27,0,45,-9,34,-3,39,14,34,19,40]
    ],t);
    const {x,y,hx,hy,a,d,headX:X,headY:Y}=r;
    const {line,dot,poly,plume,bezier,rosebud,gem,star,edge}=b;
    const wind=pulse(.19,.54,.96,t);
    for(let i=0;i<4;i++) plume(blond,X-3,Y, -13-7*i,Y-12,-8-4*i-9*wind,15+i*6+wind*9,6);
    r.legs([-6,0],[13,0],coal,coal,amber);
    skirt(b,hx,hy,ocean,amber,16,25,wind*9);
    plume(ocean,hx,hy,-10,6,-28-8*wind,2+7*wind,8);
    r.back(pale,coal,coal);
    r.chest(ocean,amber,ocean);
    for(let j=0;j<2;j++) bezier(amber[3],x-6,y,x+3,y-16+j*7,x+7,y-2);
    r.front(coal,coal,coal);
    for(let j=0;j<6;j++) {
      const q=x-8-j*3,m=y-3-j*3+wind*j*2;
      b.oval(pearl[1],q,m,4,4);
      b.oval(pearl[3],q,m+2,4,3);
      dot(pearl[4],q-1,m+4,3,2);
      dot(pearl[2],q-2,m-1,2);
      dot(pearl[3],q-3,m-4,2,3);
    }
    for(let j=0;j<3;j++) b.bezier(blond[4],X-6,Y-4,-23-j*3,Y-7,-17-j*6,Y-20+4*wind);
    line(amber[2],hx-2,hy,hx-8,hy-17);
    r.head(blond,amber,pale);
    rosebud(coal,X-7,Y+5); gem(amber,X-8,Y+6,2);
    line(amber[3],X-6,Y-2,X-6,Y-7); dot(pearl[4],X-6,Y-8,2);
    const h=rain?18*pulse(.29,.46,.7,t):8*pulse(.27,.46,.77,t);
    const cy=d+10+h, cx=a+3;
    const w=1+round(Math.abs(cos(t*PI*4))*5);
    b.oval(coin[0],cx,cy,w+1,7);
    b.oval(coin[3],cx,cy,w,6);
    b.oval(coin[1],cx,cy,w-1,5);
    b.oval(coin[2],cx,cy,w-1,4);
    edge(coin[4],cx-w,cy,cx-w*.66,cy+4,cx,cy+6,cx+w*.54,cy+5);
    dot(coin[4],cx,cy,2,5);
    if(w>3) line(coin[4],cx-2,cy,cx+2,cy);
    if(wind>.2) bezier(coin[3],cx-11,cy-3,cx+6,cy-6,cx+11,cy+4);
    star(white,cx+w,cy+5,round(4*wind));
  }

  // 尤莉的长袖在身后交叉，双腕反向画弧，足尖起落。
  function yuri(b,t,ev,kind) {
    const r=rig(b,[
      [0,0,25,-1,43,-11,36,-6,45,15,35,18,44],
      [.21,-3,24,-6,42,-9,31,3,36,7,38,17,31],
      [.4,0,28,3,46,-16,45,-27,51,16,45,22,56],
      [.52,2,30,5,47,-12,56,-6,68,17,51,29,53],
      [.74,2,28,3,46,-16,45,-25,39,16,44,26,36],
      [1,0,25,-1,43,-11,36,-6,45,15,35,18,44]
    ],t);
    const {x,y,hx,hy,a,d,u,v,headX:X,headY:Y}=r;
    const {line,poly,dot,plume,edge,gem,star}=b;
    const turn=pulse(.08,.51,.99,t);
    for(let i=0;i<4;i++) plume(rust,X-5,Y,-13-6*i,Y-21,-23-i*5,20+i*5+turn*16,6);
    for(let i=0;i<3;i++) plume(silk,hx,hy,-38,12+i*7,-31,40+16*turn-i*12,6);
    r.legs([-10-round(turn*9),round(turn*13)],[6,0],skin,red,amber,2);
    skirt(b,hx,hy,pearl,amber,12,13,9*turn);
    r.back(skin,skin,skin);
    plume(silk,r.a,r.d,12,25,25+6*turn,22+turn*13,5);
    r.chest(pearl,amber,amber);
    r.front(skin,skin,skin);
    plume(silk,u,v,u-15,v-15,u-18,19+turn*26,6);
    edge(amber[3],x-7,y-3,x-3,y-7,hx+3,hy+6);
    r.head(rust,red,skin,t>.39&&t<.54);
    for(let j=-2;j<=2;j++) {
      const x0=X+3*j,y0=Y+7-Math.abs(j);
      poly(amber[2],x0-3,y0,x0+3*j,Y+19-2*Math.abs(j),x0+3,y0);
      line(amber[4],x0-2,y0,x0+3*j,Y+19-2*Math.abs(j));
    }
    gem(red,X,Y+10,4);
    const rays=ev.trio?3:1;
    for(let i=0;i<rays;i++) {
      const cx=a+i*5,cy=d+7+sin(t*8+i)*3;
      plume(lava,cx,cy,cx-6,cy+5,cx+1,cy+10,3);
      star(amber[4],cx,cy+2,2);
    }
  }

  // 薇洛：将药瓶由胸前仔细倒转，另一只手接住落下的药液。
  function willow(b,t,ev,kind) {
    // 催化的飞瓶由场景接管，角色只在瓶离手前绘制。
    const casting=kind==='catalyze';
    const r=rig(b,casting?[
      [0,0,26,-1,43,-9,35,-1,36,13,44,17,49],
      [.16,-1,26,3,44,-7,31,6,38,16,49,26,53],
      [.45,0,26,6,43,2,32,13,36,16,45,27,43],
      [.62,0,26,6,42,5,34,18,37,15,38,23,37],
      [1,0,27,-1,44,-7,34,3,40,13,34,16,39]
    ]:[
      [0,0,27,-1,44,-7,34,3,40,13,34,16,39],
      [.21,-1,25,-4,42,-10,32,0,35,9,40,15,46],
      [.43,0,26,1,44,2,34,16,34,15,47,22,56],
      [.54,0,26,4,42,6,33,20,32,16,46,26,54],
      [.75,0,26,3,42,4,34,18,32,15,43,23,49],
      [1,0,27,-1,44,-7,34,3,40,13,34,16,39]
    ],t);
    const {hx,hy,x,y,u,v,a,d,headX:X,headY:Y}=r;
    const {dot,line,poly,edge,gem,plume,rosebud,star}=b;
    const turn=pulse(.2,.52,.92,t);
    for(let j=0;j<4;j++) {
      plume(dusk,X-4,Y,-20,Y-6-6*j,-30-4*j,6+j*10+16*turn,7);
      if(j%2) rosebud(rose,-20-5*j,11+j*10+13*turn);
    }
    r.legs([-4,0],[10,0],coal,coal,lilac,2);
    skirt(b,hx,hy,rose,coal,14,10,4*turn);
    line(coal[1],hx-10,hy-3,hx+9,hy-3);
    for(let j=-2;j<=2;j++) line(coal[2],hx+4*j,hy,hx+j*6,hy-8);
    r.back(pearl,coal,coal,lilac);
    r.chest(coal,pearl,pearl,pale);
    gem(rose,x+2,y-4,3);
    r.front(pearl,coal,coal,lilac);
    r.head(dusk,mint,pale,t>.16&&t<.23);
    for(let j=0;j<4;j++) line(dusk[3],X-1+j*2,Y+6,X+j*2,Y+2+j%2);
    rosebud(rose,X-6,Y+4); rosebud(coal,X-10,Y);
    if(casting && t>=.15) {
      rosebud(rose,u,v+3);
      for(let i=0;i<6;i++) {
        const angle=i*PI/3+7*t;
        star(mint[4],...point(a+2,d+3,6+3*turn,angle),round(2*turn));
      }
      return;
    }
    const q=PI*.5+turn*PI;
    const [cx,cy]=point(a,d,5,-PI+q);
    const [nx,ny]=point(a,d,5,q);
    line(lilac[4],cx,cy,nx,ny,4);
    line(mint[2],cx,cy,nx,ny,2);
    poly(ink,cx-6,cy-2,cx-4,cy+5,cx+3,cy+6,cx+6,cy+2,cx+4,cy-5,cx-3,cy-5);
    b.oval(mint[1],cx,cy,5,5); b.oval(mint[3],cx,cy-1,4,3);
    line(lilac[4],nx-2,ny,nx+2,ny);
    edge(white,cx-4,cy,cx-3,cy+3,cx,cy+4); dot(mint[4],cx+1,cy-1,2);
    if(turn>.7) {
      line(mint[3],nx,ny,u+2,v+4);
      for(let i=0;i<5;i++) star(mint[4],u+2+sin(i*4+t)*7,v+4+((i*3+t*25)%11),i%2+1);
    }
    rosebud(rose,u,v+3);
  }

  // 塞拉：九尾先后展开，垂下提灯，手指在空中划出刻位的路径。
  function sera(b,t,ev,kind) {
    const r=rig(b,[
      [0,0,25,-2,43,-10,34,4,39,16,37,16,45],
      [.21,-1,23,-5,41,-9,31,-4,30,12,44,13,50],
      [.44,0,26,2,44,6,40,19,46,16,51,24,56],
      [.56,1,26,4,43,5,38,19,33,17,46,28,50],
      [.76,0,26,1,44,-7,36,8,34,16,39,23,44],
      [1,0,25,-2,43,-10,34,4,39,16,37,16,45]
    ],t);
    const {x,y,hx,hy,a,d,u,v,headX:X,headY:Y}=r;
    const {dot,line,plume,poly,edge,gem,star}=b;
    const open=pulse(.11,.52,.99,t);
    for(let i=0;i<9;i++) {
      const k=i/8,q=1.76+k*2.44;
      const tx=-5+cos(q)*(25+14*open), ty=Math.max(4,33+sin(q)*(22+13*open)+3*sin(t*7+i));
      plume(i%2?moon:lilac,hx,hy,-38+9*cos(i*4),hy+sin(q)*21,tx,ty,7);
      if(i%2===0) star(moon[4],tx,ty,round(2*open));
    }
    plume(moon,X-4,Y,-23,37,-15,13,6);
    r.legs([-6,round(3*open)],[12,0],pale,lilac,amber);
    skirt(b,hx,hy,lilac,amber,14,18,open*7);
    r.back(moon,lilac,pale);
    r.chest(lilac,amber,moon,pale);
    r.front(moon,lilac,pale);
    plume(moon,r.ex,r.ey,r.ex-8,hy,r.ex-2,hy-10,6);
    r.head(moon,lilac,pale);
    for(const j of [-1,1]) {
      const q=X+j*6;
      poly(moon[1],q-5,Y+6,q+j*4,Y+20,q+5,Y+6);
      poly(lilac[3],q-3,Y+7,q+j*4,Y+17,q+2,Y+7);
      line(moon[4],q-4,Y+7,q+j*4,Y+20);
    }
    gem(amber,X-8,Y+4,2); line(lilac[3],X-8,Y,X-10,Y-10); dot(amber[3],X-10,Y-10,2);
    const lx=a+6+round(sin(t*9)*4),ly=d-15;
    edge(amber[4],lx-6,ly+6,a,d,lx+6,ly+6);
    gem(lilac,lx,ly,6);
    for(const j of [-5,0,5]) {
      line(amber[3],lx+j,ly+5,lx+j,ly-5);
      line(lilac[3],lx+j,ly-5,lx+j+sin(t*9)*3,ly-12);
    }
    line(amber[4],lx-6,ly+5,lx+6,ly+5); line(amber[3],lx-6,ly-5,lx+6,ly-5);
    star(white,lx,ly,3); star(lilac[4],u+2,v,round(4*open));
  }

  // 艾达：左手托秘匣，右手旋钥，星盘随开锁逐圈转动。
  function ada(b,t,ev,kind) {
    const r=rig(b,[
      [0,0,26,-1,44,-6,34,6,32,14,36,17,43],
      [.23,0,25,-3,42,-8,31,6,30,13,33,13,38],
      [.43,0,27,2,45,1,34,15,36,15,45,22,55],
      [.55,0,27,3,45,4,35,17,34,17,47,26,60],
      [.73,0,26,1,44,-1,34,13,34,15,43,21,56],
      [1,0,26,-1,44,-6,34,6,32,14,36,17,43]
    ],t);
    const {hx,hy,x,y,u,v,a,d,headX:X,headY:Y}=r;
    const {dot,line,poly,edge,gem,plume,star}=b;
    const open=pulse(.18,.52,1,t);
    for(let j=0;j<2;j++) {
      const rad=15+j*4;
      for(let i=0;i<24;i++) {
        const q=2*PI*i/24+open*(j?1:-1);
        const pt=(z,l=rad)=>point(X,Y-2,l,z);
        line(j?amber[2]:amber[1],...pt(q),...pt(q+PI/12));
        if(i%3===0) {
          line(amber[3],...pt(q),...pt(q,rad+2));
          if(j&&i%6===0) star(ocean[4],...pt(q),2);
        }
      }
    }
    plume(ocean,X,Y+5,-25,47,-26-12*open,10,10);
    for(let j=0;j<3;j++) plume(blond,X-3,Y,-16-j*5,27,-13-j*4-9*open,6+j*6,5);
    r.legs([-6,0],[9,0],coal,ocean,amber);
    skirt(b,hx,hy,ocean,amber,16,25,8*open);
    r.back(ocean,ocean,skin);
    r.chest(ocean,amber,skin);
    edge(amber[3],x-6,y+2,x+1,y-10,x+6,y+1);
    gem(ocean,hx+2,hy+2,3);
    r.front(ocean,ocean,skin);
    r.head(blond,ocean,skin);
    poly(ocean[1],X-10,Y+3,X-5,Y+11,X+3,Y+12,X-2,Y+9,X-10,Y-6);
    edge(amber[3],X-10,Y-4,X-9,Y+4,X-4,Y+10,X+4,Y+12);
    for(const q of [-1,1]) edge(amber[3],X,Y+10,X+q*5,Y+13,X+q*6,Y+17);
    gem(ocean,X+1,Y+10,3);
    const bx=u+6, by=v+4;
    dot(ink,bx,by,20,10); dot(amber[3],bx,by,18,8); dot(ocean[1],bx,by,16,6);
    line(ocean[4],bx-8,by+3,bx+8,by+3);
    gem(ocean,bx,by,3);
    const hinge=point(bx+9,by+4,18,PI-open*2.0);
    line(ink,bx+9,by+4,...hinge,5);
    line(amber[2],bx+9,by+4,...hinge,3);
    line(ocean[4],bx+9,by+4,...hinge);
    const kx=a-2*open;
    line(amber[4],a,d,kx,d-12); line(amber[3],kx-2,d-8,kx+3,d-10,2);
    gem(ocean,kx,d-13,3);
    if(ev.pair) gem(red,kx+6,d-10,3);
    star(white,bx+2,by+5,round(open*4));
  }

  // 卡米拉：受缚时拢翼，缔约时张翼。赎罪时净火顺着腕上的链条褪向羽尖。
  function camilla(b,t,ev,kind) {
    const r=rig(b,[
      [0,0,27,1,44,-8,34,4,37,11,34,16,34],
      [.23,-3,25,-3,41,-6,32,6,45,12,32,0,40],
      [.41,0,27,1,44,-16,36,-23,39,15,42,22,46],
      [.53,2,29,5,47,-15,46,-23,53,18,50,27,57],
      [.7,2,27,5,44,-12,40,-24,39,16,42,26,39],
      [1,0,27,1,44,-8,34,4,37,11,34,16,34]
    ],t);
    const {hx,hy,x,y,a,d,u,v,headX:X,headY:Y}=r;
    const {dot,line,plume,poly,edge,gem,star,bezier}=b;
    const power=pulse(.08,.53,1,t),gold=ev.atone;
    const p=gold?amber:rose;
    for(let j=0;j<2;j++) {
      const side=j?-1:1, elbow=x+side*(8+18*power),top=y+16+18*power;
      for(let i=0;i<7;i++) {
        const tx=elbow+side*(9+11*power-i*2);
        const ty=top-15-i*6+(5-i)*4*power;
        plume(gold&&power>.5?pearl:shadow,x,y+1,elbow,top-i*2,tx,ty,7);
        line(p[1],tx,ty,tx-side*4,ty+3);
        if(i%2===0&&power>.72) star(p[3],tx,ty,1);
      }
      edge(p[2],x,y+2,elbow,top-5,elbow+side*19*power,top+4);
    }
    for(let j=0;j<4;j++) plume(shadow,X-3,Y,-14-6*j,Y-9,-17-6*j,Y-23+j*8+power*10,7);
    r.legs([-8,0],[13,0],pale,coal,p);
    skirt(b,hx,hy,shadow,p,14,16,power*6);
    plume(shadow,hx-3,hy,-15,8,-25,2+power*9,8);
    r.back(coal,shadow,pale,p);
    r.chest(shadow,p,pale,pale);
    r.front(coal,shadow,pale,p);
    gem(p,x+2,y-4,3);
    r.head(shadow,p,pale,t>.18&&t<.3);
    for(let j=-2;j<=2;j++) {
      const q=X+j*4;
      poly(shadow[1],q-3,Y+7,q+j,Y+19-3*Math.abs(j),q+3,Y+7);
      line(p[3],q-3,Y+7,q+j,Y+19-3*Math.abs(j));
    }
    gem(p,X,Y+10,3);
    for(let i=0;i<2;i++) {
      const xx=i?a:u,yy=i?d:v;
      const nx=xx+(i?8:-5),ny=yy-17;
      bezier(p[1],xx,yy,xx-4,yy-14,nx,ny,2);
      for(let j=0;j<4;j++) dot(p[3],mix(xx,nx,j/4)-2,yy-j*4,2);
      star(p[4],xx+2,yy+1,round(5*power));
    }
  }

  // 红叶：绯袖和长发先随转身落后，再向前回摆。致命伤时转腕展开纸伞。
  function momiji(b,t,ev,kind) {
    const protect=ev.higanLock||kind==='boss_attack'||kind==='higan_parasol';
    const r=rig(b,[
      [0,0,25,0,44,-9,33,5,40,11,34,16,38],
      [.22,-3,22,-4,40,-12,34,-1,44,7,34,12,37],
      [.39,0,22,4,40,-3,32,10,33,15,41,22,46],
      [.51,3,20,8,39,4,30,17,33,20,40,30,41],
      [.71,3,21,7,40,4,29,15,33,18,38,28,38],
      [1,0,25,0,44,-9,33,5,40,11,34,16,38]
    ],t);
    const {hx,hy,x,y,a,d,u,v,headX:X,headY:Y}=r;
    const {line,dot,poly,edge,gem,plume,rosebud,star}=b;
    const turn=pulse(.12,.54,.97,t);
    for(let i=0;i<4;i++) {
      plume(shadow,X-4,Y,-11-5*i,Y-16,-11-i*6-turn*5,4+turn*(6+i*4),7);
      plume(red,-9-i*4,Y-24,-13-3*i,18+turn*17,-11-i*6-turn*5,4+turn*(6+i*4),3);
    }
    r.legs([-9,0],[15,0],pale,red,amber);
    skirt(b,hx,hy,coal,red,13,19,turn*10);
    plume(coal,hx,hy,-7,5,-26,3+turn*14,8);
    r.back(red,coal,pale);
    r.chest(coal,red,red,pale);
    line(red[2],hx-7,hy+5,hx+7,hy+5,6);
    line(amber[3],hx-7,hy+6,hx+7,hy+6);
    gem(amber,hx+1,hy+5,3);
    plume(coal,r.ex,r.ey,0,13,-12-turn*9,9+turn*10,8);
    r.front(coal,coal,pale);
    rosebud(red,r.ex,r.ey-2);
    r.head(shadow,red,pale);
    for(let i=0;i<4;i++) line(coal[2],X-2+2*i,Y+6,X+2*i,Y+2);
    rosebud(red,X-8,Y+5); gem(amber,X-7,Y+5,2);
    line(amber[3],X-7,Y+4,X-13,Y+12); line(red[3],X-10,Y+2,X-12,Y-11);
    if(ev.higanLock && t>=.18) return;
    const opening=protect?ramp(.24,.47,t)*(1-ramp(.76,.99,t)):0;
    // 迎敌时伞轴前倾，伞沿向观众转出，露出正面的红色油纸和内侧伞骨。
    const angle=mix(Math.atan2(d-v,a-u),.25,opening);
    const at=(l,w=0)=>[a+opening*6+cos(angle)*l-sin(angle)*w,d+sin(angle)*l+cos(angle)*w];
    const width=3+34*opening;
    const hub=19+8*opening;
    const rim=(f,side)=>{
      const c=cos(f*PI*.5),s=sin(f*PI*.5);
      return at(-19+22*opening+side*14*c*opening,width*s);
    };
    // 深色背面与撑杆
    if(opening>.02) {
      for(let i=-7;i<7;i++) {
        const p=rim(i/7,1),q=rim((i+1)/7,1);
        poly(i%2?red[0]:ink,...at(4),...p,...q);
        line(amber[1],...p,...at(4));
      }
    }
    line(ink,...at(-20),...at(hub+3),4);
    line(amber[3],...at(-20),...at(hub+3),2);
    const center=at(hub);
    for(let i=-7;i<7;i++) {
      const f=i/7,g=(i+1)/7;
      const p=rim(f,-1),q=rim(g,-1);
      const rib=(pt,t)=>[mix(pt[0],center[0],t)+5*opening*sin(PI*t),
        mix(pt[1],center[1],t)+opening*(pt[1]-center[1])*.22*sin(PI*t)];
      const facet=i<-3?1:i<3?2:3;
      const color=red[i%2===0?facet:facet-1];
      const m=rib(p,.55),n=rib(q,.55);
      poly(color,...center,...m,...p,...q,...n);
      poly(i%2?red[1]:red[2],...p,...q,...rib(q,.19),...rib(p,.19));
      edge(i%2?red[3]:red[0],...p,...m,...center);
      line(amber[3],...p,...q);
      if(opening>.52) {
        line(amber[2],...rib(p,.19),...rib(q,.19));
        line(red[4],...rib(p,.26),...rib(q,.26));
        if(i%3===0) {
          const [xx,yy]=rib(p,.4);
          for(let j=0;j<5;j++) dot(amber[3],...point(xx,yy,2,j*1.257),2);
          dot(red[0],xx,yy,2);dot(shine,xx,yy);
        }
      }
    }
    const end=rim(1,-1);
    edge(amber[3],...end,mix(end[0],center[0],.55)+5*opening,mix(end[1],center[1],.34),...center);
    gem(amber,...center,3);
    star(red[4],...at(hub+3),round(4*turn));
  }

  // 洛蒂：蹲下时握骰，抛起时跳步，骰子在指尖越过最高点后回落。
  function lottie(b,t,ev,kind) {
    const r=rig(b,[
      [0,-3,19,3,35,-10,27,-14,21,16,27,22,24],
      [.09,0,25,6,42,-13,32,-23,30,15,42,26,48],
      [.32,1,30,4,48,-14,45,-22,52,18,51,26,61],
      [.51,2,28,7,46,-13,38,-22,44,19,48,31,47],
      [.76,3,24,9,40,-9,34,-18,29,19,38,28,32],
      [1,0,26,1,44,-11,38,-6,43,13,35,21,39]
    ],t);
    const {x,y,hx,hy,a,d,headX:X,headY:Y}=r;
    const {plume,line,dot,edge,poly,star,gem,rosebud}=b;
    const jump=pulse(.02,.32,.75,t);
    for(const j of [-1,1]) {
      plume(berry,X+j*7,Y+4,X+j*28,Y+15*jump,X+j*33,Y-22+jump*19,5);
      plume(red,X+j*7,Y+3,X+j*25,Y+8*jump,X+j*36,Y-25+jump*19,2);
    }
    r.legs([-12-round(jump*6),round(jump*16)],[15,round(jump*4)],coal,coal,rose,3);
    skirt(b,hx,hy,coal,pearl,12,9,jump*3);
    r.back(red,red,coal);
    r.chest(coal,pearl,coal);
    line(skin[3],hx-6,hy+5,hx+5,hy+4,3);
    r.front(red,red,coal,pearl);
    r.head(berry,red,pale,t>.19&&t<.24);
    for(const j of [-1,1]) {
      rosebud(berry,X+j*8,Y+7);
      b.oval(berry[1],X+j*9,Y+8,4,4); b.oval(berry[2],X+j*9,Y+9,3,2);
      line(pearl[4],X+j*6,Y+8,X+j*8,Y+4);
    }
    edge(red[3],x-8,y+1,x-2,y-6,x-6,y-9);
    edge(red[2],x+6,y,x+7,y-9,x+5,y-11);
    gem(rose,x+1,y+1,2);
    const lucky=ev.chosen||ev.jackpotStrike||kind==='dice_chosen';
    // 骰子在场景里只有一枚，点数取自战斗事件，手上留下丝线的回弹。
    for(let i=0;i<3;i++) {
      const q=i*.55+t*3;
      const [tx,ty]=point(a+3,d+3,round(5+jump*9),q);
      b.bezier(lucky?amber[2]:red[2],a,d,a+12,d+4,tx,ty);
      star(lucky?amber[4]:rose[4],tx,ty,round(jump*2));
    }
  }

  // 原图集每格 288×208，(136,200) 落在桥面。时间点是动作进度，和战斗共用时钟。
  // 同一姿势可在不同技能间重排。例如克莱尔向前推掌筑墙，反过来收掌聚霜。
  const clips = {
    hero_01: { main:[0, .132,1, .284,2, .766,3] },
    hero_02: { cast:[0, .093,1, .20,2, .796,0],
      gather:[0, .126,2, .45,1, .843,0], slam:[0, .082,1, .212,3, .816,1] },
    hero_03: { main:[0, .131,1, .342,2, .815,0], deal_shuffle:[0, .22,1, .74,0] },
    hero_04: { main:[0, .102,1, .243,2], gilded_mint:[0, .24,1, .739,0] },
    hero_05: { main:[0, .125,1, .265,2, .672,1, .842,0], eclipse_howl:[0, .176,1, .495,0] },
    hero_06: { main:[0, .11,1, .268,2, .789,0] },
    hero_07: { main:[0, .176,1, .808,0], catalyze:[0, .119,1, .287,2] },
    hero_08: { main:[0, .104,1, .244,2, .861,0] },
    hero_09: { main:[0, .135,1, .319,2, .873,0] },
    hero_10: {
      main:[0, .09,1, .192,3, .354,4, .631,2, .889,0],
      atone:[2, .132,1, .31,3, .637,2, .869,0],
      strike:[1, .103,3, .28,4, .6,2, .846,0]
    },
    hero_11: { main:[0, .196,1, .547,4], block:[0, .076,1, .18,2, .664,3] },
    hero_12: { main:[0, .123,1, .294,2] }
  };
  function sequence(id,kind,ev) {
    const set=clips[id];
    const key=ev.higanLock?'block':ev.atone?'atone':kind;
    return set[key] || set.main;
  }
  function frameAt(clip,p) {
    let i=0;
    while(i+1<clip.length && p>=clip[i+1]) i+=2;
    return clip[i];
  }
  // 残影与本体按各自采样时刻换帧。避免跨帧混合造成重叠的眼睛和手指。
  function drawFrame(ctx,sheet,frame) {
    ctx.save();
    ctx.scale(.5,.5);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(sheet.image,frame*288,0,288,208,-136,-200,288,208);
    ctx.restore();
  }
  const sheets=new Map();
  function prepare(id) {
    if(!clips[id]) return null;
    if(!sheets.has(id)) {
      const image=new Image();
      const count=['hero_10','hero_11'].includes(id)?5:['hero_01','hero_02'].includes(id)?4:3;
      const ready=new Promise(resolve=>{
        const fail=()=>{sheets.delete(id);resolve(null);};
        image.onload=()=>{
          if(image.naturalWidth!==count*288 || image.naturalHeight!==208) return fail();
          resolve({image,count});
        };
        image.onerror=fail;
        image.src='./assets/heroes/cast/'+id+'.png?v=3';
      });
      sheets.set(id,ready);
    }
    return sheets.get(id);
  }

  const cast = {
    hero_01:lucia, hero_03:lyra, hero_04:viola, hero_05:lynn,
    hero_06:yuri, hero_07:willow, hero_08:sera, hero_09:ada,
    hero_10:camilla, hero_11:momiji, hero_12:lottie
  };
  // 舞台会以不同透明度采样早几帧的动作作为残影。
  // 整个角色先在小画布拼合，再整体叠一次，避免描边和脸部的重叠像素不透明。
  let ghost;
  window.MT.HeroActors = {
    prepare, sequence, frameAt, drawFrame,
    draw(ctx,id,kind,p,ev={},sheet=null) {
      if(sheet) return drawFrame(ctx,sheet,frameAt(sequence(id,kind,ev),p));
      const fn=cast[id];
      if(!fn || ctx.globalAlpha===0) return;
      if(ctx.globalAlpha<1 && typeof document!=='undefined') {
        if(!ghost) {
          const sheet=document.createElement('canvas');
          sheet.width=176; sheet.height=116;
          ghost=sheet.getContext('2d');
          ghost.translate(72,114);
        }
        ghost.clearRect(-72,-114,176,116);
        fn(brushes(ghost),clamp(p),ev,kind);
        ctx.drawImage(ghost.canvas,-72,-114);
      } else {
        ctx.save();
        fn(brushes(ctx),clamp(p),ev,kind);
        ctx.restore();
      }
    }
  };
})();
