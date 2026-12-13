// 主将演出随战场时钟推进。舞台负责事件顺序、血量和顿帧，这里只画角色与场景。
// 使用 640×208 坐标。带精细人物图集的场景以双倍分辨率合成，倒影统一交给舞台。
(function () {
  const PI = Math.PI, TAU = 2*PI, {sin,cos,round} = Math;
  const clamp = x => Math.max(0,Math.min(1,x));
  const ease = x => 1-(1-clamp(x))**3;
  const smooth = x => (x=clamp(x),x*x*(3-2*x));
  const span = (p,a,b) => clamp((p-a)/(b-a));
  const mix = (a,b,p) => a+(b-a)*p;
  const rand = i => { const n=sin(i*7.924+1.08)*9354; return n-Math.floor(n); };
  const ink='#100e23', white='#fffce9', gold='#ffca48', pink='#ff497b', lilac='#c191ff', mint='#55ffd0';
  function box(c,col,x,y,w=1,h=w) {
    c.fillStyle=col;
    c.fillRect(round(x),round(y),round(w),round(h));
  }
  function poly(c,col,...coords) {
    c.beginPath();
    for(let i=0;i<coords.length;i+=2) c.lineTo(round(coords[i]),round(coords[i+1]));
    c.closePath(); c.fillStyle=col; c.fill();
  }
  function path(c,col,w,...coords) {
    c.strokeStyle=col; c.lineWidth=w;
    c.beginPath();
    for(let i=0;i<coords.length;i+=2) c.lineTo(round(coords[i])+.5,round(coords[i+1])+.5);
    c.stroke();
  }
  function light(c,x,y,r,col,alpha) {
    if(alpha<=0||r<=0) return;
    c.save();
    c.globalCompositeOperation='lighter'; c.globalAlpha*=clamp(alpha);
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col);g.addColorStop(1,col+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
    c.restore();
  }
  function twinkle(c,x,y,r,col) {
    if(r<.6) return;
    r=round(r);
    box(c,col,x-r,y,2*r+1,1);box(c,col,x,y-r-1,1,2*r+3);
    if(r>3) box(c,white,x-1,y-1,3);
  }
  function mote(c,x,y,r,col) {
    box(c,col,x-r,y-r+1,2*r+1,2*r-1);
    box(c,col,x-r+1,y-r,2*r-1,2*r+1);
    box(c,white,x-r+1,y-r+1);
  }
  function flecks(c,x,y,p,col,n,wide,petals=false) {
    if(p<=0||p>=1) return;
    c.save(); c.globalAlpha*=1-smooth((p-.6)/.4);
    for(let i=0;i<n;i++) {
      const a=i*2.4,r=(.25+.75*rand(i))*wide*ease(p);
      const xx=x+cos(a)*r, yy=y+sin(a)*r*.72-26*p+48*p*p;
      if(petals){
        c.save();c.translate(round(xx),round(yy));c.rotate(i+5*p);
        poly(c,i%3?col:'#ffdada',-4,1,-1,-2,2,-2,1,-1,4,0,1,2,-2,2);
        box(c,white,1,0);c.restore();
      } else if(i%5) {
        path(c,i%3?col:white,1+i%2,xx,yy,xx+cos(a)*7*(1-p),yy+sin(a)*6*(1-p));
      } else twinkle(c,xx,yy,sin(p*PI)*3,col);
    }
    c.restore();
  }

  // 弧线的端点按时间推进，出手与收势都有物体可追踪。
  function ribbon(c,point,p,col,tail=.23,width=3) {
    if(p<0||p>1+tail) return;
    let prev=point(clamp(p-tail));
    for(let j=1;j<=18;j++) {
      const u=j/18, next=point(clamp(p-(1-u)*tail));
      path(c,u>.85?white:col,Math.max(1,round(width*u)),...prev,...next);
      prev=next;
    }
  }
  function arc(x,y,xx,yy,height) {
    return t=>[mix(x,xx,t),mix(y,yy,t)-sin(PI*t)*height];
  }

  // 切面首尾沿同一条轨迹分别推进。宽度在法线方向上取样，急转弯仍有尖锋。
  function facet(c,curve,begin,end,width,col) {
    const a=clamp(begin), b=clamp(end);
    if(b-a<.003 || width<=0) return;
    const points=[], back=[];
    let prev=curve(a), pt=prev;
    for(let i=0;i<=20;i++){
      const k=i/20, t=mix(a,b,k);
      const next=curve(mix(a,b,Math.min(1,k+.05)));
      const dx=next[0]-prev[0], dy=next[1]-prev[1];
      const d=width*sin(k*PI)*(.52+k)/Math.max(.01,Math.sqrt(dx*dx+dy*dy));
      points.push(pt[0]-d*dy,pt[1]+d*dx);
      back.push(pt[1]-d*dx,pt[0]+d*dy);
      prev=pt; pt=next;
    }
    poly(c,col,...points,...back.reverse());
  }

  // 莱拉：翻牌露出异色牌背，普通换牌分两叠交错入袖，高潮先展扇再飞向三个位。
  function card(c,x,y,turn,rot,back,size=1) {
    c.save();c.translate(round(x),round(y));c.rotate(rot);c.scale(size,size);
    const face=back!==(cos(turn)<0);
    const w=1+round(Math.abs(cos(turn))*6), a=face?'#ff659f':mint;
    box(c,ink,-w-1,-11,2*w+3,23);
    box(c,face?'#ffbc87':'#c5ffeb',-w,-10,2*w+1,21);
    if(w>=3) {
      box(c,face?'#411948':'#144954',1-w,-9,2*w-1,19);
      poly(c,a,0,-7,w-2,0,0,7,2-w,0);
      box(c,white,-1,-2,3,4);box(c,a,2-w,-8,2);box(c,a,w-3,7,2);
    }
    box(c,white,-w,-10,2*w,1);
    c.restore();
  }
  function deal(c,p,ev,slot,boss,actor) {
    const shot=ev.type==='strike', fan=ev.kind==='climax';
    const sx=actor?.x??(fan?80:57),sy=actor?.y??157;
    const release=actor?.release??(fan ? .34 : .13);
    if(shot) {
      // 三枚牌刃走不同弧线，在 impactAt 同时切过。
      for(let i=-1;i<=1;i++){
        const u=(p-.08-Math.abs(i)*.04)/(.42-Math.abs(i)*.04);
        if(u<=0||u>=1.43)continue;
        const at=t=>[mix(slot,boss,t),167-sin(t*PI)*(32+36*i)];
        const color=i===0?pink:mint;
        const t=u**1.45;
        facet(c,at,t-.52,t,4,i===0?'#ff398689':'#15ffd675');
        ribbon(c,at,t,color,.43,2);
        if(t<=1)card(c,...at(t),t*PI,PI*(i+t*2+.4),i===0);
      }
      const h=span(p,.5,.92);
      if(h>0) {
        light(c,boss,162,49,mint,.73*(1-h));
        for(let i=0;i<6;i++){
          const a=i*PI/3-.52, r=11+50*ease(h);
          const x=boss+cos(a)*r,y=162+sin(a)*r*.6;
          poly(c,i%2?mint:pink,x,y-7*(1-h),x+4*(1-h),y,x,y+7*(1-h),x-4*(1-h),y);
        }
        flecks(c,boss,162,h,mint,15,45);
      }
      return;
    }
    if(p<=release)return;
    const u=span(p,release,fan ? .91 : .87),n=fan?9:6;
    const fold=smooth(span(u,.48,.82));
    if(fan){
      const rim=t=>[152+77*sin((t-.5)*2.62),159-57*cos((t-.5)*2.62)];
      facet(c,rim,fold,ease(u/.5),8,'#038e9bbe');
      facet(c,rim,fold,ease(u/.5),1.8,mint);
    }
    for(let i=0;i<n;i++){
      const f=i/(n-1),a=(f-.5)*2.32,side=i%2?1:-1;
      const open=ease(span(u,f*.17,.43+f*.1)), k=open*(1-fold);
      const x=mix(sx,150,open)+k*(fan?58*sin(a):side*(23+f*11)*cos(PI*u));
      const y=mix(sy,151,open)-k*(fan?41*cos(a):28+f*21)-sin(PI*fold)*side*14;
      if(!open) continue;
      c.save(); c.globalAlpha*=1-smooth(span(u,.72,.89));
      card(c,x,y,PI*(u*2-f*.35),k*a+side*fold*PI,ev.encore?i%3===0:side>0,
        (.6+.6*open)*(1-.48*fold));c.restore();
    }
    light(c,150,150,49,ev.encore?pink:mint,sin(PI*span(u,.44,1))*.76);
    twinkle(c,150,149,10*sin(PI*span(u,.59,.97)),white);
    if(!fan)return;
    for(let i=0;i<3;i++){
      const k=(p-.695)/.24;
      const fly=arc(150,150,window.MT.V14_DATA.SLOT_X[i]/2,188,36+i*6);
      ribbon(c,fly,k,ev.encore?pink:mint,.49,3);
      if(k>0&&k<1)card(c,...fly(k),k*PI,k*PI*2,false,.91);
    }
  }
  // 维奥拉：按实际消费逐枚起铸、坠落、弹起，不用固定六段。
  function coin(c,x,y,turn,r,debt) {
    c.save();c.translate(round(x),round(y));c.rotate(-.32);
    const w=Math.max(2,round(r*Math.abs(cos(turn))));
    const a=debt?'#ff466f':gold;
    for(let j=-r;j<=r;j++){
      const d=round(w*Math.sqrt(1-j*j/(r*r)));
      box(c,'#582138',-d-1,j,2*d+3,2);
      box(c,j<-r*.55?white:j<r*.48?a:'#da632d',-d,j,2*d+1,1);
      if(d>2 && Math.abs(j)<r-2) box(c,debt?'#a21d55':'#c26922',2-d,j,2*d-3,1);
    }
    if(w>3) poly(c,white,0,-r*.62,w*.52,0,0,r*.62,-w*.52,0);
    c.restore();
  }
  function bullion(c,p,ev,slot,boss,actor) {
    const rain=ev.kind==='goldRain', n=rain?(ev.gold||1):3, a=ev.debt?pink:gold;
    if(rain){
      const crest=arc(actor?.x??80,actor?.y??140,boss,44,31);
      const k=(p-(actor?.release??.24))/.205;
      facet(c,crest,k-.58,k,5,ev.debt?'#ff215f75':'#ff972685');
      ribbon(c,crest,k,a,.44,3);
      if(k>0 && k<1)coin(c,...crest(k),k*TAU,8,ev.debt);
      // 铸印展开时飞出第 1 枚，.633 落地对应 .46 × .98s + .17s 的实际扣血。
      const stamp=span(p,.4,.73), open=ease(stamp*3.3);
      c.save();c.globalAlpha*=1-smooth(span(stamp,.39,1));
      for(let j=0;j<2;j++){
        const rim=t=>[boss+(78-j*13)*open*cos(t*TAU),44+(12-j*2)*open*sin(t*TAU)];
        facet(c,rim,0,.5,2.2,a);facet(c,rim,.5,1,1.5,white);
      }
      for(let j=-2;j<=2;j++)twinkle(c,boss+j*31*open,45+8*cos(j),4*open,white);
      light(c,boss,44,53,a,.56*open);
      c.restore();
    }
    for(let i=0;i<n;i++){
      const f=(i+.5)/n;
      // 由中向外，两翼略向内收。近景弹币更宽，越过弧顶时翻为侧面。
      const sign=i%2?1:-1;
      const offset=sign*(Math.floor(i/2)+(n%2===0 ? .5 : i%2))*132/n;
      const fall=span(p,.437+i/n*.139,.633+i/n*.165);
      const rebound=span(p,.633+i/n*.165,.89+i/n*.1);
      const mintU=span(p,.03+f*.18,.74+f*.23);
      if(rain ? !fall || rebound>=1 : !mintU || mintU>=1)continue;
      const v=fall*fall;
      const x=rain?boss+offset*(1-.34*v)+sign*rebound*22:76+f*57+50*mintU;
      const y=rain?mix(44,181,v)-(28+10*sin(i*5))*4*rebound*(1-rebound):
        mix(163,191,mintU)-sin(mintU*PI)*(54+f*21);
      const r=rain?round(6+6*v-4*rebound):8;
      if(rain && fall<1) {
        const sx=x+offset*.18*v, sy=Math.max(44,y-86);
        poly(c,ev.debt?'#d6124799':'#ff9d2299',x-r,y,sx,sy,x+r,y);
        path(c,a,4,x,y,sx,sy+5);path(c,white,2,x+1,y,sx,sy+8);
      }
      light(c,x,y,r*2.4,a,.55);
      coin(c,x,y,i+(rain?fall*6+rebound*5:mintU*9),r,ev.debt);
      if(rain&&rebound>0){
        const sx=boss+.66*offset;
        const hot=1-span(rebound,0,.46);
        poly(c,white,sx-18,182,sx,181-hot*37,sx+17,182,sx,185);
        flecks(c,sx,178,rebound,a,9,31);
      }
    }
  }
  // 尤莉：指尖拨弦，五线谱先绷紧再随声波扭转。三重奏第二声部向另一队员展开。
  function echo(c,p,ev,slot,boss,actor) {
    const shot=ev.type==='strike', pick=ev.kind==='echo_pick';
    const sx=actor?.x??62,sy=actor?.y??165;
    const start=shot?slot:pick?sx:window.MT.V14_DATA.SLOT_X[2]/2;
    const release=shot ? .05 : (actor?.release??.24);
    if(p<release)return;
    if(!pick&&!shot){
      const k=(p-release)/.126;
      const strike=arc(sx,sy,start,163,23);
      ribbon(c,strike,k,gold,.76);
      twinkle(c,start,163,7*sin(PI*span(k,.47,1.8)),white);
    }
    const ends=[shot?boss:slot];
    if(ev.otherIdx>=0)ends.push(window.MT.V14_DATA.SLOT_X[ev.otherIdx]/2);
    ends.forEach((end,j)=>{
      const begin=release+(pick||shot?0:.095)+j*.046;
      const arrival=shot ? .5 : pick ? .697 : .735+j*.044;
      const u=(p-begin)/(arrival-begin);
      if(u<=0)return;
      const col=j||ev.echoTrio?mint:'#ffa14f';
      const high=shot?37:pick?42:j?51:26;
      const curve=(t,i)=>{
        const spin=t*TAU-u*4;
        const pitch=sin(t*PI);
        return [mix(start,end,t)+i*2*sin(spin)*pitch,
          mix(pick?sy:164,164,t)-pitch*(high+sin(spin)*9)+i*(2+3*pitch)*cos(spin)];
      };
      const tail=1.7*(u-.65);
      for(let i=-2;i<=2;i++){
        const line=t=>curve(t,i);
        facet(c,line,tail,u,i===0?3.6:1.4,i===0?col+'77':col);
        if(i===0)facet(c,line,tail,u,.98,white);
      }
      for(let i=0;i<3;i++){
        const v=u-i*.18;
        if(v<=0 || v>=1)continue;
        const [x,y]=curve(v,i-1);
        c.save();c.translate(round(x),round(y));c.rotate(.2-.39*cos(PI*v));
        light(c,0,0,18,col,.56);
        mote(c,0,0,3,col);
        path(c,white,1.6,3,0,3,-13,9,-10,10,-6,7,-5);
        c.restore();
      }
      if(u<1)return;
      const hit=span(u,1,shot?1.85:1.52);
      light(c,end,162,shot?53:37,col,.7*(1-hit));
      for(let i=0;i<3;i++){
        const s=span(hit,i*.15,1);
        const rise=shot?0:32*ease(s);
        const radius=shot?42*ease(s):30*ease(s);
        const wave=t=>[end+radius*cos(TAU*t)*(shot ? .42 : 1),shot?162+radius*sin(TAU*t):199-rise+radius*.27*sin(TAU*t)];
        facet(c,wave,s,1,(1-s)*3,i%2?white:col);
      }
      twinkle(c,end,161,9*(1-hit),white);
    });
  }

  // 薇洛：药瓶落地后溅起玻璃与毒液，蓄毒往里收，结算时荆棘开出毒蔷薇。
  function venom(c,p,ev,slot,boss,actor) {
    const cast=ev.kind==='catalyze',hit=ev.type==='strike';
    const green='#baff4c',jade='#2fcb69';
    const land=hit ? .5 : cast ? .64 : .48;
    if(cast||hit){
      const start=hit ? .07 : (actor?.release??.29);
      const u=(p-start)/(land-start);
      if(u<=0)return;
      const fly=arc(hit?slot:actor?.x??81,hit?166:actor?.y??144,boss,171,hit?39:102);
      facet(c,fly,u-.31,u,5,'#39ff6477');
      ribbon(c,fly,u,green,.19,3);
      if(u<1){
        const [x,y]=fly(u);
        light(c,x,y,25,green,.49);
        if(hit) {
          mote(c,x,y,5,jade);mote(c,x,y,3,green);
        } else {
          c.save();c.translate(round(x),round(y));c.rotate(u*TAU*1.35);
          const size=.55+.55*ease(u*4)+.28*sin(PI*u);
          c.scale(size,size);
          poly(c,'#d1fffe',-4,-16,4,-16,4,-6,12,6,9,10,-9,10,-12,6,-4,-6);
          poly(c,'#25445d',-3,-15,3,-15,3,-5,10,6,8,9,-8,9,-10,6,-3,-5);
          const tilt=3*sin(u*13);
          poly(c,'#39bf55',-5,tilt,5,-tilt,10,6,7,8,-7,8,-10,6);
          path(c,green,2,-5,tilt,5,-tilt);box(c,gold,-4,-18,9,4);box(c,white,-7,3,3);
          c.restore();
        }
      }
    }
    const h=span(p,land,.98);
    const grow=span(p,cast?land:.055,cast ? .89 : land);
    if(!hit && grow>0){
      const hold=ev.rootStacks?1:1-smooth(span(h,.34,1));
      const reach=ease(grow)*hold;
      for(const side of [-1,1]){
        const ivy=t=>[boss+side*(30+sin(t*7+grow)*17+18*h),205-t*(cast?76:93)];
        facet(c,ivy,0,reach,5,'#0c653e');
        facet(c,ivy,0,reach,2,jade);
        for(let i=1;i<8 && i/8<reach;i++){
          const [x,y]=ivy(i/8),edge=i%2?side:-side;
          poly(c,i%2?green:jade,x-3,y,x+edge*15,y-14,x+edge*6,y+1);
        }
      }
      if(!cast){
        const open=smooth(span(grow,.37,1));
        const color=ev.temperAtk?'#ffa5ea':'#ce91ff';
        c.save(); c.globalAlpha*=1-h;
        for(let i=0;i<9;i++){
          const a=i*2.4+.68*grow+1.17*h;
          const len=(i<5?31:19)*open, offset=76*ease(h);
          c.save();c.translate(round(boss+offset*cos(a)),round(162+offset*.75*sin(a)+37*h*h));
          c.rotate(a);
          poly(c,'#6227a7',0,0,len*.66,-len*.48,len,-len*.3,len*.84,len*.42,len*.4,len*.48);
          poly(c,color,len*.63,-len*.46,len*1.03,-len*.36,len*.84,len*.41,len*.81,-len*.15);
          path(c,lilac,1,0,0,len*.58,len*.11);
          c.restore();
        }
        c.restore();
        light(c,boss,162,67,color,.77*open*(1-h));
      }
    }
    if(h<=0)return;
    light(c,boss,169,53,green,.78*(1-h));
    const n=hit?12:22;
    for(let i=0;i<n;i++){
      const side=i%2?1:-1;
      const d=(17+52*rand(i+13))*(hit?1-ease(h):ease(h));
      const x=boss+side*d, y=171-(25+rand(i+41)*74)*4*h*(1-h)+28*h*h;
      const r=round((1+rand(i+3)*3)*sin(PI*h));
      if(!r)continue;
      if(cast&&i%4===0)poly(c,white,x,y,x+side*9,y-r*4,x+side*5,y+r);
      else {mote(c,x,y,r+1,'#163443');mote(c,x,y,r,i%4?green:lilac)}
    }
    if(ev.temperAtk){
      for(const target of window.MT.V14_DATA.SLOT_X){
        ribbon(c,arc(boss,164,target/2,190,53),h*1.37,lilac,.23,3);
      }
    }
  }
  // 直接采样战斗进度，复用像素缓冲。顿帧时连伞骨、星尘和链节也一起停住。
  const buffers=new Map();
  function pixelScene(c,name,t,x,y,options) {
    const fx=window.MT.PixelFX, mod=fx.EFFECTS['ace/'+name];
    const [u,v]=mod.meta.origin;
    let buf=buffers.get(name);
    if(!buf) {
      const [w,h]=mod.meta.size, canvas=document.createElement('canvas');
      canvas.width=w; canvas.height=h;
      const ctx=canvas.getContext('2d');
      buf={canvas,ctx,frame:fx.createFrame(w,h,-u,-v),image:ctx.createImageData(w,h)};
      buffers.set(name,buf);
    }
    const {canvas,ctx,frame,image}=buf;
    fx.clearFrame(frame);
    mod.draw(fx.painterFor(frame),t,{...mod.meta.options,...options});
    fx.composite(frame,image.data);
    ctx.putImageData(image,0,0);
    c.save(); c.imageSmoothingEnabled=false;
    c.drawImage(canvas,round(x-u),round(y-v)); c.restore();
  }
  function constellation(c,p,ev,slot,boss,actor) {
    pixelScene(c,'sera-starlight',p,0,-32,{slot,boss,cast:!!actor,amp:!!ev.runeAmp,
      guard:!!ev.runeGuard,dual:!!ev.runeDual,formation:!!ev.runeFormation});
  }
  // 艾达：两座反转的轮值星仪，内环翻至正面锁定，棱镜把光束分成实际倍率条。
  function vault(c,p,ev,slot,boss,actor) {
    const shot=ev.type==='strike',tier=ev.count||2;
    const first=shot ? .025 : actor?.release??.24;
    for(let j=0;j<(ev.pair?2:1);j++){
      const begin=first+j*.045;
      const k=smooth(span(p,begin,shot ? .262 : .53));
      if(!k)continue;
      const tuck=1-smooth(span(p,shot ? .62 : .75,.99));
      const side=j?-1:1;
      const x=mix(shot?slot:actor?.x??66,shot?slot+18+j*52:134+74*j,k);
      const y=mix(shot?166:actor?.y??164,shot?111+j*14:135-j*12,k)-14*sin(k*PI);
      const r=(shot?21:29)*k*tuck;
      if(r<1)continue;
      const align=smooth(span(p,begin,shot ? .335 : .607));
      const theta=side*(2.64*align+.34*p);
      const squash=.22+.78*align;
      const glow=sin(PI*span(p,shot ? .19 : .38,shot ? .7 : .94));
      light(c,x,y,r*1.9,'#39dfff',.22+glow*.55);
      c.save();c.translate(round(x),round(y));c.scale(squash,1);
      for(let i=0;i<12;i++) {
        const a=theta+i*PI/6;
        const sx=r*cos(a),sy=r*sin(a),dx=r*cos(a+PI/6),dy=r*sin(a+PI/6);
        path(c,'#853d26',4,sx,sy,dx,dy);
        path(c,gold,1.5,sx,sy,dx,dy);
        path(c,i%3?'#74cefd':white,1,sx*.82,sy*.82,dx*.82,dy*.82);
        if(i%3===0){
          path(c,gold,1,sx*.62,sy*.62,sx*1.22,sy*1.22);
          mote(c,sx,sy,2,gold);
        }
      }
      c.restore();
      const a=r*.63;
      poly(c,ink,x,y-a-2,x+a,y,x,y+a+2,x-a,y);
      poly(c,'#43f4ff',x,y-a,x+a*.83,y,x,y+a,x-a*.83,y);
      const split=x+sin(theta*3)*a*.42;
      poly(c,'#216db2',x-a*.83,y,x,y+a,x+a*.83,y,split,y-3);
      poly(c,white,x-a*.82,y,x,y-a,split,y-3);
      twinkle(c,x,y,glow*r*.5,white);
      if(!shot) continue;
      const u=(p-.257-j*.02)/(.243-j*.02);
      if(u<0||u>1.9)continue;
      for(let i=0;i<tier;i++){
        const v=i-(tier-1)/2;
        const beam=t=>[mix(x,boss,t),mix(y,165,t)+v*26*(1-Math.abs(2*t-1))];
        const tail=1.45*(u-1.01);
        const col=i%2?gold:'#64f8ff';
        facet(c,beam,tail,u,5,col+'70');
        facet(c,beam,tail,u,2,col);
        facet(c,beam,tail,u,.87,white);
        if(u>0&&u<1)twinkle(c,...beam(u),5*sin(u*PI),white);
      }
    }
    if(shot && p>=.5){
      const h=span(p,.5,.97);
      light(c,boss,165,65,'#52eeff',.8*(1-h));
      for(let i=0;i<10;i++){
        const a=i*TAU/10, distance=(40+i%3*14)*ease(h);
        const x=boss+cos(a)*distance,y=165+sin(a)*distance*.63;
        const w=4*(1-h);
        poly(c,i%3?'#74e7ff':gold,x-w,y,x,y+w*2,x+w,y,x,y-w*2);
      }
    }
  }
  function abyss(c,p,ev,slot,boss,actor) {
    if(ev.type==='strike') {
      // 首次挥链时，链身从手腕到达目标左端。后续追加攻击只保留双镰。
      if(actor && p>.28 && p<.58){
        const u=span(p,.28,.44), tail=ease(span(p,.46,.58));
        const chain=arc(actor.x,actor.y,boss-99,185,43*(1-u)+13);
        for(let j=0;j<27;j++){
          const k=j/27;
          if(k>=u||k<tail)continue;
          const a=chain(k),b=chain(Math.min(u,k+.032));
          path(c,'#230d35',j%2?3:5,...a,...b);
          path(c,j%2?'#ffb494':'#ef3163',2,...a,...b);
          if(!(j%2))box(c,white,a[0],a[1]-1,2,1);
        }
        const tip=chain(u);
        light(c,...tip,18,pink,1-tail);
      }
      pixelScene(c,'camilla-rend',p,boss,163);
    } else {
      pixelScene(c,'camilla-oath',p,0,0,{pacts:ev.pacts||1,atone:!!ev.atone,
        handX:actor?.x??74,handY:actor?.y??155});
    }
  }
  // 赤伞独自飞向拦截点。普通燃血仍从目标抽出血线。
  function higan(c,p,ev,slot,boss) {
    if(ev.higanLock) {
      pixelScene(c,'momiji-flight',p,0,0,{target:slot});
      return;
    }
    const shot=ev.type==='strike',extra=ev.type==='higan_extra_act';
    const x=shot?boss:slot, y=165, col=ev.shield||ev.higanSlashLv===2?gold:'#ff3860';
    if(!shot){
      // 献血随红线收回；血盾与再动从手中返给出手者。
      for(let j=0;j<3;j++){
        const curve=extra ? arc(74,158,slot,y,38-j*9) : arc(slot,y,74,159,43-j*18);
        const t=(p-j*.04)*1.85;
        ribbon(c,curve,t,j%2?pink:'#e92242',.4,4);
        if(t>0&&t<1){
          const [px,py]=curve(t);
          light(c,px,py,13,pink,.65);
          twinkle(c,px,py,3,white);
        }
        if(ev.shield) ribbon(c,arc(74,160,slot,183,12+j*9),(p-.4)*2.2,gold);
      }
      light(c,extra?slot:74,159,29,pink,sin(PI*span(p,.38,.89))*.65);
    } else {
      // 旋开的绯色花刃。刃口从外向内交错掠过，在命中点折向外侧。
      for(let j=0;j<3;j++){
        const q=span(p,.17+.035*j,.78+.035*j), a=j*TAU/3+q*.95;
        if(q<=0||q>=1)continue;
        const point=t=>{
          const r=76*(1-2*t), h=sin(PI*t*2)*19;
          return [x+r*cos(a)-h*sin(a),y+(r*sin(a)+h*cos(a))*.69];
        };
        const head=ease(q),tail=smooth(span(q,.23,1));
        for(const [w,shade] of [[8,'#9d102f'],[5,col],[1.7,'#fff3cb']]){
          const pts=[];
          for(let k=0;k<=32;k++){
            const t=(k<=16?k:32-k)/16;
            const [px,py]=point(mix(tail,head,t));
            const d=w*sin(PI*t)*(k<=16?1:-.35)*sin(PI*q);
            pts.push(px-d*sin(a),py+d*cos(a));
          }
          poly(c,shade,...pts);
        }
      }
      light(c,x,y,46,col,.71*sin(PI*span(p,.35,.69)));
    }
    flecks(c,x,y,span(p,.43,1),col,shot?22:12,shot?86:47,true);
  }
  // 洛蒂：骰子绕两轴翻转，按深度筛出朝外三面。停转后正面只显示实际点数。
  function die(c,x,y,r,spin,value,chosen) {
    const col=chosen?gold:'#ff76c2',rim=chosen?'#995131':'#892777';
    const turn=spin*TAU-.32, lean=spin*PI+.28;
    const ct=cos(turn),st=sin(turn),cl=cos(lean),sl=sin(lean);
    const project=(a,b,d)=>{
      const dx=a*ct+d*st, dz=d*ct-a*st;
      const z=dz*cl+b*sl, scale=r*6/(6-z);
      return [x+dx*scale,y+(b*cl-dz*sl)*scale];
    };
    const faces=[value,1,2,3].filter((d,i)=>!i||d!==value&&d!==7-value);
    const normals=[ct*cl,-st*cl,sl];
    for(let i=0;i<3;i++){
      if(Math.abs(normals[i])*6<=1)continue;
      const sign=normals[i]>0?1:-1;
      const at=(a,b)=>i===0?project(a,b,sign):i===1?project(sign,b,a):project(a,sign,b);
      const square=(k,color)=>poly(c,color,...at(-k,-k),...at(k,-k),...at(k,k),...at(-k,k));
      square(1,i===0?col:rim);
      square(.82,i===0?'#311e57':'#231636');
      path(c,i===0?white:col,1,...at(-1,-1),...at(1,-1));
      const face=sign>0?faces[i]:7-faces[i];
      if(!value && i===0){
        poly(c,col,...at(0,-.69),...at(.19,-.18),...at(.63,0),...at(.19,.17),
          ...at(0,.69),...at(-.19,.17),...at(-.63,0),...at(-.19,-.18));
      } else {
        const pip=(a,b)=>poly(c,i===0?white:col,...at(a-.128,b-.128),...at(a+.128,b-.128),
          ...at(a+.128,b+.128),...at(a-.128,b+.128));
        if(face%2)pip(0,0);
        for(const s of [-.43,.43]){
          if(face>1)pip(s,s);
          if(face>3)pip(s,-s);
          if(face===6)pip(s,0);
        }
      }
    }
  }
  function fortune(c,p,ev,slot,boss,actor) {
    const hit=ev.type==='strike', end=hit?boss:slot;
    const release=hit ? .06 : actor?.release??.29;
    if(p<=release)return;
    const land=hit ? .5 : .66;
    const u=span(p,release,land), bounce=span(p,land,.92);
    const sx=hit?slot:actor?.x??78,sy=hit?164:actor?.y??140;
    const flight=t=>[mix(sx,end,t),mix(sy,166,t)-4*t*(1-t)*(hit?52:67)];
    const [x,y0]=flight(u), y=y0-26*4*bounce*(1-bounce);
    const bright=!!(ev.chosen||hit||ev.type==='pity'||ev.kind==='dice_chosen');
    const col=bright?gold:'#ff70b4';
    const travel=(p-release)/(land-release);
    for(const sign of [-1,1]){
      const strand=t=>{const [xx,yy]=flight(t);return [xx,yy+sign*16*sin(PI*t)*cos(t*TAU)]};
      facet(c,strand,travel-.57,travel,3.4,sign>0?col:'#ca65f9');
      facet(c,strand,travel-.46,travel,1,white);
    }
    light(c,x,y,36,col,.57);
    const r=7+6*ease(u*4)+3*sin(u*PI)-3*sin(bounce*TAU);
    // 重掷的是硬币，星骰才有点数。必中时没有掷骰结果，用星刻面。
    if(ev.reroll)coin(c,x,y,PI*(3*u+.1),round(r),!bright);
    else if(!hit || u<1)die(c,x,y,r,1-smooth(u)+sin(bounce*PI)*.029,ev.value||0,bright);
    const h=span(p,land,.98);
    if(h<=0)return;
    light(c,end,166,58,col,.9*(1-h));
    const points=bright?8:5;
    for(let j=0;j<points;j++){
      const a=(j+.5)*TAU/points;
      const radius=(j%2?49:72)*ease(h);
      const tx=end+cos(a)*radius,ty=166+sin(a)*radius*.57;
      const tw=sin(PI*h)*(j%2?5:7);
      twinkle(c,tx,ty,tw,j%2?pink:col);
      if(bright && h<.5)path(c,col,1,end+cos(a)*20,166+sin(a)*17,tx,ty);
    }
  }
  // 用放手时的固定位置发射，收招不会把飞行中的物体拉回手上。
  const releasePoints={hero_03:[32,-54],hero_04:[32,-67],hero_06:[14,-42],
    hero_07:[33,-63],hero_08:[29,-45],hero_09:[18,-43],hero_12:[30,-67]};
  function releasePoint(id,ev,x,y,p) {
    if(id==='hero_10') {
      const poses=window.MT.HeroActors;
      const f=poses.frameAt(poses.sequence(id,ev.kind||ev.type,ev),p);
      const [dx,dy]=[[21,-51],[8,-43],[30,-53],[18,-69],[38,-28]][f];
      return {x:x+dx,y:y+dy,release:ev.type==='strike' ? .28 : .354};
    }
    if(!releasePoints[id] || (ev.type==='strike' && !ev.slotRuneTriggered)
      || ev.kind==='gilded_mint' || (id==='hero_07' && ev.kind!=='catalyze')) return;
    const [dx,dy]=ev.kind==='deal_shuffle'?[9,-48]:releasePoints[id];
    const clip=window.MT.HeroActors.sequence(id,ev.kind||ev.type,ev);
    // 通常是第 3 张图放手，普通换牌只用前两张。
    const release=ev.kind==='deal_shuffle'?clip[1]:clip[3];
    return {x:x+dx,y:y+dy,release};
  }
  const scenes={hero_03:deal,hero_04:bullion,hero_06:echo,hero_07:venom,hero_08:constellation,
    hero_09:vault,hero_10:abyss,hero_11:higan,hero_12:fortune};
  const colors={hero_01:pink,hero_03:mint,hero_04:gold,hero_05:'#ff903a',hero_06:'#ffbb72',hero_07:'#9cff65',
    hero_08:lilac,hero_09:'#6dedff',hero_10:'#ff467e',hero_11:'#ff464a',hero_12:'#ff7fdc'};
  // 琳恩：蹬地时从空位扬起熔屑，跃至最高点才亮爪。爪痕顺前臂翻下，
  // 三指各有起落，末端先变细再熄灭。补位与头狼的落点分别跟随首领、队友。
  function huntTrail(c,origin,x,y,p) {
    const k=span(p,.18,.55);
    if(k<=0||p>.7)return;
    c.save();
    c.globalAlpha*=1-smooth(span(p,.42,.7));
    for(let i=0;i<13;i++){
      const f=clamp(k*1.15-rand(i)*.23);
      const dx=(rand(i+44)-.77)*60;
      const point=v=>[origin+dx*v,206-sin(v*PI)*(6+rand(i+24)*27)];
      path(c,i%3?'#ff7228':gold,1,...point(Math.max(0,f-.11)),...point(f));
    }
    const extent=Math.max(0,x-origin);
    if(extent>10){
      for(let i=0;i<3;i++){
        const end=y-19-i*7, len=extent*(.98-.19*i);
        poly(c,['#a5241fa8','#ff6415c9','#ffdf85'][i],x-len,202-i*8,
          x-len*.4,end-7,x,end+2,x-len*.4,end-3+i,x-len*.73,end+8);
      }
    }
    c.restore();
  }

  function rake(c,boss,p,ev){
    if(p<.405||p>.87||ev.dodged)return;
    const boost=ev.lynnMode||0;
    for(let j=-1;j<=1;j++){
      const age=p-.42-j*.023, head=smooth(age/.146), tail=smooth(span(age,.115,.376));
      if(tail>=head)continue;
      const point=u=>[boss-42+80*u+10*sin(PI*u)+j*(7+u*6),
        95+101*u-8*sin(PI*u)+j*(8-4*u)];
      const verts=[];
      for(let i=0;i<=24;i++){
        const u=i/24;
        const [x,y]=point(mix(tail,head,u));
        const width=(4.6+boost*.93)*sin(PI*u)*(.48+u);
        verts.push([x,y,width]);
      }
      c.save();
      c.globalAlpha*=1-smooth(span(age,.16,.39));
      for(const [l,r,col] of [[-1.75,1.12,'#83141d'],[-1.32,.86,'#ff5713'],[-.65,.66,gold],[-.12,.45,white]]){
        const pts=[];
        for(let i=0;i<=48;i++){
          const [x,y,w]=verts[i<=24?i:48-i], h=w*(i<=24?l:r);
          pts.push(x+h,y-h*.62);
        }
        poly(c,col,...pts);
      }
      const [tx,ty]=point(head);
      light(c,tx,ty,18,'#ff6e1c',.72);
      if(j===0) twinkle(c,tx,ty,5,white);
      c.restore();
    }
    const t=span(p,.49,.855);
    if(t>0&&t<1){
      light(c,boss,156,43,'#ff621a',.69*(1-t));
      for(let i=0;i<12+boost*4;i++){
        const angle=rand(i+260)*2.3-1.15;
        const r=(20+rand(i)*55)*ease(t);
        const x=boss+r*cos(angle),y=154+r*sin(angle)+11*t*t;
        path(c,i%3?'#fb7232':'#fff8b0',1,x,y,x+cos(angle)*12*(1-t),y+sin(angle)*12*(1-t));
      }
    }
  }

  function howl(c,p,ev){
    const from=window.MT.V14_DATA.SLOT_X[ev.slotIdx]/2;
    if(!Number.isFinite(from))return;
    const pulse=sin(PI*span(p,0,.85));
    light(c,from,159,42,'#ff8126',pulse*.7);
    // 从补过的空位向两侧分流，两个落点先后点燃。
    for(const [j,dest] of (ev.targets||[]).entries()){
      const end=window.MT.V14_DATA.SLOT_X[dest]/2;
      const q=(p-.08-j*.065)*1.95;
      for(let i=0;i<3;i++){
        ribbon(c,arc(from,164,end,190,56-7*i),q-i*.052,i?gold:'#ff5e15',.48,i?2:4);
      }
      const t=clamp((q-.91)/.63);
      if(t<=0||t>=1)continue;
      for(const side of [-1,1]){
        const x=end+side*(32-11*t), y=199-61*ease(t);
        poly(c,gold,x,y,x-side*5*(1-t),y+26*(1-t),end+32*side,198);
        twinkle(c,x,y,4*sin(PI*t),white);
      }
      light(c,end,179,31,'#ff913d',sin(PI*t)*.57);
    }
  }

  // 跟随拔刀帧的刀尖。露西娅趋近目标时，背后的绯色拖尾翻至前景，细到几乎消失。
  function drawSakuraWake(c,p,x,y) {
    if(p<=.27 || p>=.57) return;
    const u=span(p,.27,.51), fade=1-smooth(span(p,.44,.57));
    const tipX=x+65,tipY=y-20;
    const len=(tipX-66)*(.72+.26*sin(u*PI))*fade;
    const sweep=(offset,width,col,from,to)=>{
      const points=[];
      for(const side of [1,-1]) for(let j=0;j<=40;j++){
        const k=side===1?j/40:1-j/40,v=mix(from,to,k);
        const depth=sin(v*PI)*(1-.6*v);
        const lift=(37-51*u)*sin(PI*v)+21*v*v;
        const thickness=width*sin(k*PI)*(.35+depth)*(.7+sin(u*PI));
        points.push(tipX-len*v,tipY-lift+offset*depth+side*thickness);
      }
      poly(c,col,...points);
    };
    c.save(); c.globalAlpha*=fade*smooth(span(p,.27,.31));
    sweep(0,6,'#ab003a99',0,1);
    sweep(-1,3,'#ff2859',0,.94);
    sweep(-4,1.15,'#ffae9f',0,.83);
    sweep(-4,.6,white,0,.66);
    sweep(11,1,'#ff5277',.13,.8);
    sweep(-14,.6,'#ff879d',.23,1);
    light(c,tipX,tipY,23,pink,.62);
    twinkle(c,tipX,tipY,5,white);
    c.restore();
  }
  // 主动作和附带强化各保留一条，连动时新动作可接管前一段收势，避免特效排队。
  class Choreography {
    constructor(stage,id,bossX,ground) {
      this.stage=stage; this.id=id; this.boss=bossX/2; this.floor=ground/2;
      const loading=window.MT.HeroActors.prepare(id);
      this.ready=loading?.then(sheet=>{ this.sheet=sheet; });
      const scale=loading?2:1;
      this.layer=document.createElement('canvas');
      this.layer.width=640*scale; this.layer.height=this.floor*scale;
      this.c=this.layer.getContext('2d');
      this.c.scale(scale,scale);
    }
    cue(ev,duration,opts={}) {
      if (!colors[this.id]) return;
      const pos=window.MT.V14_DATA.SLOT_X[ev.slotIdx??1] ?? 405;
      // 资源迟到时本次动作沿用原绘制方式，下一次才切换，防止中途换造型。
      const take={ev,slot:(opts.targetX??pos)/2,start:this.stage.time,duration,sheet:this.sheet};
      if(opts.accent) this.accent=take;
      else this.action=take;
    }
    // 只在特效横穿战力牌时淡出牌面。脚下的号位、首领意图和生命条保持常亮。
    get plateAlpha() {
      const a=this.id==='hero_08' && this.accent && (!this.action || this.accent.start>this.action.start)
        ? this.accent : this.action;
      if (!a) return 1;
      const p=(this.stage.time-a.start)/a.duration;
      if (p<=0 || p>=1) return 1;
      const cross=a.ev.higanLock || this.id==='hero_05' || this.id==='hero_01' || this.id==='hero_08' || this.id==='hero_06'
        || this.id==='hero_12' || this.id==='hero_10' && a.ev.kind==='abyss_seal';
      return cross ? 1-smooth(p/.2)*smooth((1-p)/.22) : 1;
    }
    get active() {
      const t=this.stage.time;
      return [this.action,this.accent].some(a=>a && t-a.start<a.duration);
    }
    draw(ctx) {
      if(!this.active) return;
      const c=this.c;
      c.clearRect(0,0,640,this.floor);
      if(this.action) this.frame(c,this.action,true);
      if(this.accent) this.frame(c,this.accent,false);
      ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(this.layer,0,0,1280,this.floor*2);ctx.restore();
    }
    frame(c,{ev,slot,start,duration,sheet},showActor) {
      const p=(this.stage.time-start)/duration;
      if(p>=1||p<0) return;
      const id=this.id, col=colors[id], boss=this.boss;
      const alpha=clamp(p/.085)*clamp((1-p)/.18);
      const lucia=id==='hero_01', wolf=id==='hero_05', leap=wolf&&ev.isHeroUnit;
      const dash=lucia||leap, origin=leap?slot:48;
      const reach=lucia ? (sheet?66:72) : (sheet?48:68);
      const to=boss-reach;
      const advance=smooth((p-.245)/.256);
      // 振翅上挑，掷链时俯冲，展翼悬停后落地。赎罪时直升，让碎链从身下落去。
      const wing=id==='hero_10', at=ev.type==='strike' ? .28 : .354;
      const rise=wing?smooth(span(p,at-.22,at)):0;
      const dive=wing&&!ev.atone?smooth(span(p,at-.026,at+.111)):0;
      const glide=wing?1-smooth(span(p,.57,.92)):0;
      // 连斩期间维持拔刀帧，回挑时后撤、再前送，居合后才收剑。
      const last=lucia ? Math.min(3,ev.idx||1) : 1;
      const recoil=lucia && last>1 ? sin(PI*span(p,.58,.78)) : 0;
      const thrust=lucia && last>2 ? sin(PI*span(p,.76,.99)) : 0;
      const x=round(dash?mix(origin,to,advance)-recoil*6+thrust*9:origin+(24*rise+31*dive)*glide);
      const liftAt=(t,k)=>leap && sheet ? 24*sin(k*PI)+12*smooth(span(t,.27,.5))*(1-smooth(span(t,.5,.67)))
        :(leap?42:lucia?8:0)*sin(k*PI);
      const height=(49*rise-41*dive+12*smooth(span(p,.56,.695)))*glide;
      const y=round(this.floor-1-liftAt(p,advance)-height-recoil*5);
      c.save();
      c.globalAlpha=alpha;
      if(showActor){
        if(dash||ev.higanLock||ev.type==='hero_skill'){
          box(c,'#100a2338',0,0,640,this.floor);
        }
        if(dash) {
          // 残影跟随角色之前的姿态，而非静态贴图平移。
          for(let i=3;i>=1;i--) {
            const t=p-i*.036;
            if(t<.22||t>.49) continue;
            const k=smooth((t-.245)/.256);
            const xx=mix(origin,to,k),yy=this.floor-1-liftAt(t,k);
            c.save();c.globalAlpha*=.14*(4-i);c.translate(round(xx),round(yy));
            window.MT.HeroActors.draw(c,id,ev.kind||ev.type,t,ev,sheet);
            c.restore();
          }
          if(leap) huntTrail(c,origin,x,y,p);
          if(lucia) drawSakuraWake(c,p,x,y);
          if(lucia) flecks(c,origin+26,171,span(p,.18,.8),pink,25,66,true);
        }
        light(c,x,y-27,48,col,.29);
        box(c,'#10091fa8',x-21,this.floor-4,43,4);
        c.save();c.translate(x,y);
        const pose=lucia && last>1 && p<(last===2?.85:.94) ? Math.min(p,.75) : p;
        window.MT.HeroActors.draw(c,id,ev.kind||ev.type,pose,ev,sheet);
        if(sheet && lucia && p<.284) {
          const glint=sin(PI*span(p,.132,.284));
          light(c,9,-28,15,gold,.64*glint);
          twinkle(c,9,-28,6*glint,white);
        }
        c.restore();
      }
      if(wolf) {
        if(leap) rake(c,boss,p,ev);
        else if(ev.kind==='eclipse_howl') howl(c,p,ev);
      } else if(lucia) {
        flecks(c,boss,158,span(p,.45,1),pink,31,112,true);
      } else {
        if(!showActor && id!=='hero_08') c.globalAlpha*=.76;
        const actor=showActor && sheet ? releasePoint(id,ev,x,y,p) : null;
        if(actor && !ev.atone) {
          const cast=sin(PI*span(p,actor.release,actor.release+.135));
          light(c,actor.x,actor.y,13,col,.58*cast);
        }
        scenes[id]?.(c,p,ev,slot,boss,actor);
      }
      c.restore();
    }
  }
  window.MT.HeroChoreography=Choreography;
})();
