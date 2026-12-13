// 克莱尔 · 霜晶壁垒。舞台的时间、演员、坐标和事件是唯一输入。
// 半分辨率像素层跟随战斗时钟，实战和预览均经 V14BattleStage 合成（含水面倒影）。
(function () {
  const W = 640, H = 208;
  const clamp = x => Math.max(0, Math.min(1, x));
  const out = x => 1 - (1 - clamp(x)) ** 3;
  const fade = (t, start, end) => clamp((end - t) / (end - start));
  const noise = n => { const x = Math.sin(n * 17.67 + 5.4) * 4457; return x - Math.floor(x); };
  const ice = ['#0c173e','#142962','#23559b','#2688c7','#46d6f7','#b0fbff','#f4ffff'];
  const gold = ['#392344','#633d40','#ac6441','#eb9852','#ffce78','#fff0bc','#fffef2'];
  const frost = ['#09204a','#16406b','#20747c','#24ad9a','#6af9bf','#bdffde','#fcfff6'];

  // 用整数坐标绘制冰晶，明暗面沿同一条棱线闭合。
  function poly(c, col, ...xy) {
    c.fillStyle = col;
    c.beginPath();
    for (let i = 0; i < xy.length; i += 2) c.lineTo(Math.round(xy[i]), Math.round(xy[i+1]));
    c.closePath();
    c.fill();
  }
  function line(c, col, x, y, x2, y2, w = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2-x), Math.abs(y2-y))));
    c.fillStyle = col;
    for (let i = 0; i <= n; i++) c.fillRect(Math.round(x+(x2-x)*i/n), Math.round(y+(y2-y)*i/n), w, w);
  }
  function gleam(c, x, y, r, col) {
    x = Math.round(x); y = Math.round(y); r = Math.round(r);
    if (r <= 0) return;
    line(c, col, x-r, y, x+r, y);
    line(c, col, x, y-r-1, x, y+r+1);
    if (r > 3) { c.fillStyle = '#fff'; c.fillRect(x-1,y-1,3,3); }
  }
  function glow(c, x, y, radius, color, intensity) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color); g.addColorStop(1, color+'00');
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= clamp(intensity);
    c.fillStyle = g; c.fillRect(x-radius, y-radius, radius*2, radius*2);
    c.restore();
  }
  function shard(c,x,y,h,w,s,p) {
    const a = x+s, b = y-h, m = y-h*.72;
    poly(c,p[0],x-w-1,y,x-w-1,m,a,b-2,x+w+1,m+2,x+w+1,y);
    poly(c,p[2],x-w,y,x-w,m,a,b,x+w,m+2,x+w,y);
    poly(c,p[4],x-w,m,a,b,x+1,m+5,x-w*.5,y-4);
    poly(c,p[5],a,b,x+1,m+5,x+w,m+2);
    poly(c,p[3],x+w,m+2,x+1,m+5,x+1,y);
    line(c,p[6],x-w,m,a,b); line(c,p[4],x+w,m+2,x+w,y);
    line(c,p[5],x+1,m+5,x+1,y-h*.24);
    poly(c,p[1],x-w,y,x+w,y,x+w,y-h*.36,x-w*.3,y-h*.1);
  }
  function jewel(c,x,y,w,h,p) {
    poly(c,p[0],x-w-1,y,x,y-h-2,x+w+1,y,x,y+h+2);
    poly(c,p[5],x-w,y,x,y-h,x+w,y,x,y+h);
    poly(c,p[3],x-w,y,x,y+h,x+w,y);
    poly(c,p[2],x,y+h,x+w,y,x,y-1);
    poly(c,p[6],x-w+1,y,x,y-h,x,y-1);
  }

  // 施法的光从指尖落向桥面，队员背后的冰依次顶起。
  function wake(c,t,hand) {
    const p = (t-.23)/.24;
    if (p<=0 || p>1.42) return;
    c.save();
    c.globalAlpha *= fade(p,1,1.42);
    for (let j=0;j<3;j++) {
      let last;
      for(let i=0;i<=24;i++) {
        const f=i/24, k=clamp(p-(1-f)*.40-.035*j);
        const x=hand.x+(331-hand.x)*k, y=hand.y+(204-hand.y)*k-37*Math.sin(Math.PI*k)+j*7*Math.sin(Math.PI*2*k);
        if(last) line(c,ice[i<8?3:i<16?4:5],last.x,last.y,x,y,j===0 && i>17?2:1);
        last={x,y};
      }
      if(!j) glow(c,last.x,last.y,18,ice[4],.84);
    }
    c.restore();
  }

  function rampart(c,slots,t,d) {
    for (const pos of slots) {
      const x=pos/2, age=t-.25-(x-112)/1070;
      if (age<=0) continue;
      const a=fade(t,d-.32,d);
      glow(c,x,H-34,72,ice[3],.68*a*out(age/.2));
      c.save(); c.globalAlpha *= .53*a;
      for (let j=-3;j<=3;j++) {
        const seed=pos+j, dx=j*13;
        const h=(j===0?70:Math.abs(j)===2?65:30)+noise(seed)*19;
        const f=out((age-.07*noise(seed+3))/.26);
        if (f<.02) continue;
        const lean=(noise(seed+4)-.36)*18+j*3;
        shard(c,x+dx,H+3,h*f,9,lean*f,ice);
        if(f>.8) gleam(c,x+dx+lean,H+3-h*f,Math.sin(age*15+j)*3,ice[6]);
      }
      c.restore();
    }
  }

  // 冰层扎在最前方队员与首领之间。受力时尖端向后让，根部固定在桥面。
  function spur(c,x,w,h,lean,p) {
    const tip=x+lean, y=H-h, l=x-w, r=x+w;
    const left=x+lean*.45-w, right=x+lean*.73+w;
    const top=y+h*.27, mid=y+h*.48, base=y+h*.82;
    poly(c,p[0],l,H,left-1,mid,tip,y-2,right+1,top,r+1,H);
    poly(c,p[2],l,H,left,mid,tip,y,right,top,r,H);
    poly(c,p[3],left,mid,tip,y,tip-2,mid,l,H);
    poly(c,p[5],left,mid,tip,y,tip-2,top);
    poly(c,p[4],tip,y,right,top,tip-2,mid);
    poly(c,p[1],tip-2,mid,right,top,r,H,x,base);
    poly(c,p[4],tip-2,mid,right,top,r-1,base);
    poly(c,p[3],x,base,r,base,r,H,l,H);
    if (h>28) {
      poly(c,p[3],tip-2,mid,right,top,r-1,base);
      poly(c,p[4],tip-2,mid,right,top,right-1,top+h*.11);
      poly(c,p[2],left,mid,tip-2,mid,x,base);
      poly(c,p[5],left,mid,tip-2,top,tip-2,top+h*.1);
      line(c,p[5],left,mid,tip-2,top);
      line(c,p[4],x,base,tip-2,mid);
    }
    line(c,p[6],left,mid,tip,y); line(c,p[5],tip,y,right,top);
    line(c,p[5],right,top,r,H);
    line(c,p[4],tip-2,top,x,base);
    line(c,p[5],left,mid,l,H);
    line(c,p[6],right-1,top+2,right-2,top+h*.12);
  }

  // 让反光从冰的切面穿过。每块棱柱按自己的起势单独扫过一次。
  function refraction(c,x,w,h,lean,u,hot=false){
    if(u<=0||u>=1||h<14)return;
    c.save();
    c.beginPath();
    c.moveTo(x-w,H); c.lineTo(x+lean*.45-w,H-h*.52);
    c.lineTo(x+lean,H-h); c.lineTo(x+lean*.73+w,H-h*.73);
    c.lineTo(x+w,H); c.closePath(); c.clip();
    const y=H+28-u*(h+56), left=x-2*w-18, right=x+2*w+18;
    c.globalAlpha*=Math.sin(Math.PI*u);
    c.globalCompositeOperation='lighter';
    for(const [a,b,col] of [[-10,12,'#08698a73'],[-3,2,hot?'#ffcf708f':'#8ffbff82'],[9,10,'#b6ffffb0']]){
      poly(c,col,left,y+22+a,right,y-22+a,right,y-22+b,left,y+22+b);
    }
    c.restore();
  }

  // 沿墙面冲出弯折的冰屑。在墙脚出生，随气浪翻面、回落。
  function updraft(c,t,heavy){
    if(t<0||t>.81)return;
    const n=heavy?23:14;
    for(let i=0;i<n;i++){
      const u=clamp((t-noise(i+97)*.19)/(.32+.28*noise(i+278)));
      if(u<=0||u>=1)continue;
      const side=i%2?1:-1, x=342+side*(16+u*(18+noise(i+91)*54));
      const y=205-4*u*(1-u)*(25+noise(i+30)*(heavy?122:87));
      const r=2+noise(i+32)*4, a=side*(u*6+noise(i+118)*2);
      const w=r*.52*Math.sin(a*2);
      c.save(); c.translate(Math.round(x),Math.round(y)); c.rotate(a);
      c.globalAlpha*=fade(u,.48,1);
      const pal=heavy && i%4===0?gold:ice;
      poly(c,pal[3],-w,1,0,-r*1.7,w,0,1,r);
      poly(c,pal[6],-w,1,0,-r*1.7,0,r);
      c.restore();
    }
  }

  function front(c,k,bend,t,height=1,sheen=-1) {
    const growth=out(k);
    glow(c,343,172,65,ice[3],growth*.65);
    // 各簇的先后与偏转不同，避免整块平移。最高一片向来袭方向倾斜。
    for(const [x,w,h,s,lag] of [[325,11,86,-4,.03],[341,13,103,18,.14],[351,9,67,22,.22],
                                 [333,15,121,7,.1],[323,9,66,-9,.16],[345,10,81,17,.23],
                                 [331,9,51,10,.28],[357,8,42,20,.35],[319,6,27,-3,.22]]) {
      const f=out((k-lag)/(1-lag));
      if(f<=.01) continue;
      const lean=(s-bend*h/110)*f;
      c.save(); c.globalAlpha *= .84;
      spur(c,x,w,h*f*height,lean,ice);
      refraction(c,x,w,h*f*height,lean,sheen-lag*.49);
      c.restore();
      if (f>.84) gleam(c,x+lean,H-h*f*height,Math.sin(t*15+x)*3,ice[6]);
    }
    for(let i=0;i<14;i++){
      const x=315+i*4;
      const h=(5+noise(i+88)*24)*growth;
      if(h>1) shard(c,x,H,h,4,(x-336)*.36,ice);
    }
    glow(c,342,204,48,ice[4],growth*.52);
  }

  // 冰面上的折线既是可见裂口，也是碎块的分界，格挡成功时只有浅裂纹。
  const seams=[ [357,156,348,150,344,153,332,139,325,138,306,114],
                [357,156,345,162,337,159,329,173,318,172,304,188],
                [357,156,353,170,359,174,353,186,362,193,369,212] ];
  function fracture(c,t,broken){
    const p=out(t/.105)*(broken?1:.45);
    for(const path of seams) {
      for(let i=2;i<path.length;i+=2) {
        const k=clamp(p*(path.length/2-1)-(i/2-1));
        if(!k) break;
        const x=path[i-2], y=path[i-1], xx=x+(path[i]-x)*k, yy=y+(path[i+1]-y)*k;
        line(c,ice[1],x,y+1,xx,yy+1,broken?2:1);
        line(c,ice[6],x,y,xx,yy);
      }
    }
  }

  function contact(c,t,broken) {
    const recoil= Math.sin(Math.PI*clamp(t/.31))*(broken?9:5);
    if(!broken || t<=.105) {
      front(c,1,recoil,t,1,broken?-1:t/.31);
      fracture(c,t,broken);
    } else {
      const u=clamp((t-.105)/.52);
      // 根部短暂残留，顶部向受力方向崩落。
      const pieces=[
        [[...seams[0],286,113,286,189,304,188,318,172,329,173,337,159,345,162],-39,-10,-.66],
        [[...seams[0],286,49,397,49,397,156],-23,-47,-.49],
        [[...seams[2],397,216,397,156],14,-23,.75],
        [[...seams[1],286,218,369,218,362,193,353,186,359,174,353,170],-4,0,.1]
      ];
      for(const [mask,dx,dy,rot] of pieces){
        c.save();
        c.translate(343+dx*u,157+dy*u+105*u*u); c.rotate(rot*u); c.translate(-343,-157);
        c.beginPath();
        for(let j=0;j<mask.length;j+=2) c.lineTo(mask[j],mask[j+1]);
        c.closePath(); c.clip();
        front(c,1,8,t); fracture(c,.105,true);
        c.restore();
      }
    }
    const u=clamp(t/.55);
    for(let n=0;n<(broken?33:18);n++){
      const dx=(noise(n+44)-.58)*195, dy=-25-noise(n+98)*98;
      c.save();
      c.globalAlpha *= fade(u,.35,1);
      c.translate(355+u*dx,156+dy*u+149*u*u);
      c.rotate(n+u*8);
      const r=(1+noise(n+17)*3)*(broken?1.5:.78);
      poly(c,ice[4],-r,2,0,-r*2,r,0,1,r);
      line(c,ice[6],-r,2,0,-r*2);
      c.restore();
    }
    // 全挡将冲力向敌方弹开，击穿则只保留破碎的冰片。
    if(!broken && t<.32){
      const q=out(t/.32);
      c.save(); c.globalAlpha*=1-q*q;
      for(let j=-4;j<=4;j++){
        const dx=Math.cos(j*.27), dy=Math.sin(j*.27);
        const len=q*(39+noise(j+33)*41);
        poly(c,ice[5],357+dx*len,156+dy*len,357+dx*len*.42,154+dy*len*.42,357+dx*len*.25,156+dy*len*.25);
      }
      c.restore();
    }
    glow(c,355,156,62,'#befbff',fade(t,.015,.185));
  }

  // 霜晶：指尖把高处的霜收回，留下的晶体向桥面压实。
  function gather(c,t,hand,ratio) {
    const pull=out((t-.23)/.39);
    const height=1-pull*(1-ratio);
    front(c,clamp(t/.21),0,t,height,1.22-(t-.22)/.44);
    // 晶核随回收的流束凝结在掌心，保留下来的半面冰墙始终可见。
    const nucleus=Math.sin(Math.PI*clamp((t-.25)/.72));
    if(nucleus>.1){
      const size=9*nucleus;
      jewel(c,hand.x,hand.y,size*.5,size,ice);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3+pull*1.25;
        const r=size*(1.6+1.2*(1-pull)),x=hand.x+Math.cos(a)*r,y=hand.y+Math.sin(a)*r;
        line(c,ice[5],x,y,x+Math.cos(a)*nucleus*4,y+Math.sin(a)*nucleus*4);
      }
    }
    for(let i=0;i<34;i++){
      const u=clamp((t-.19-noise(i+81)*.29)/.44);
      if(u<=0 || u>=1) continue;
      const x=322+noise(i+12)*38, y=H-44-noise(i+79)*61;
      const arc=28+noise(i+15)*36;
      const pos=k=>[x+(hand.x-x)*k, y+(hand.y-y)*k-arc*Math.sin(Math.PI*k)];
      const [px,py]=pos(u), [ex,ey]=pos(Math.max(0,u-.02-.055*noise(i)));
      c.save();
      c.globalAlpha*=Math.sin(Math.PI*u)**.5;
      line(c,ice[3],ex,ey,px,py);
      if(i%3) line(c,ice[5],(ex+px)/2,(ey+py)/2,px,py);
      else gleam(c,px,py,2,ice[6]);
      c.restore();
    }
    glow(c,hand.x,hand.y,33,ice[4],.78*Math.sin(Math.PI*pull));
  }

  // 盾山：按地的力先沿桥面传出去，再从前排向后层层隆起；金色留在岩脊上。
  function mountain(c,slots,t,back) {
    const surge=out((t-.28)/.23);
    if (!surge) return;
    if (!back) {
      glow(c,73,H-2,54,ice[4],fade(t,.32,.53));
      glow(c,72+surge*286,H-3,47,gold[4],fade(t,.46,.68));
      for (let j=0;j<3;j++) {
        for(let x=74;x<74+surge*286;x+=6){
          const y=H-2-Math.round(noise(x*3+j)*6);
          line(c,j===0?gold[5]:ice[4],x,y,x+5,H-3-noise(x+j)*4);
        }
      }
    }
    const peaks=back ? [[294,39,91,-17],[251,34,72,13],[199,41,95,22],[149,33,56,-7],[108,25,62,4]]
                     : [[350,24,132,15],[331,15,98,-5],[363,16,87,18],[322,10,53,-3],[366,12,45,21]];
    for(let j=0;j<peaks.length;j++){
      const [x,w,h,slant]=peaks[j];
      if(back && !slots.some(sx=>Math.abs(sx/2-x)<59)) continue;
      const age=t-(back ? .48 : .38)-j*(back ? .051 : .029);
      if(age<=0) continue;
      const k=out(age/.28);
      const ht=h*k+Math.sin(Math.PI*k)*5;
      const tx=x+slant*k, ty=H-ht;
      c.save();
      if(back) c.globalAlpha*=.56;
      glow(c,tx,ty+22,w*2,ice[4],.56*fade(age,.17,.44));
      spur(c,x,w,ht,slant*k,ice);
      if (ht>22) {
        // 暗面由岩脚向上分岔，窄小的次峰在主峰之后升起。
        const mx=x+slant*k*.57, my=H-ht*.6, rx=x+w+slant*k*.73;
        poly(c,ice[2],mx,my,x-w+3,H-ht*.23,x+2,H);
        poly(c,ice[1],mx,my,x+2,H,x+w*.5,H-ht*.24);
        poly(c,ice[3],mx,my,rx-2,ty+ht*.36,x+w*.5,H-ht*.24);
        line(c,ice[5],tx,ty,mx,my);
        line(c,ice[4],mx,my,x-w+3,H-ht*.23);
        const edge=out((age-.095)/.21);
        if(edge>.12) shard(c,x-w*.63,H,ht*(.32+.38*noise(j+38))*edge,w*.36,-w*.42,ice);
      }
      // 发亮的矿脉沿斜面延伸，封顶后依次闪烁。
      const f=out((age-.08)/.25);
      if (f>0) {
        const ax=x-w+slant*k*.45, ay=H-ht*.52;
        const bx=x+w+slant*k*.73, by=H-ht*.73;
        line(c,gold[3],ax,ay,ax+(tx-ax)*f,ay+(ty-ay)*f,2);
        line(c,gold[5],ax,ay,ax+(tx-ax)*f,ay+(ty-ay)*f);
        line(c,gold[4],tx,ty,tx+(bx-tx)*f,ty+(by-ty)*f);
        if(f>.9) gleam(c,tx,ty,Math.sin(Math.PI*clamp((age-.21)/.35))*5,gold[6]);
      }
      refraction(c,x,w,ht,slant*k,(age-.11)/.39,true);
      c.restore();
    }
    if(back) return;
    updraft(c,t-.42,true);
    for(let i=0;i<10;i++){
      const x=318+i*6, h=out((t-.56-i*.01)/.24)*(11+noise(i+12)*23);
      if (h>1) shard(c,x,H,h,6,(x-345)*.38,ice);
    }
    for (let i=0;i<34;i++){
      const x=79+noise(i+82)*290, u=clamp((t-.29-(x-79)*.00069)/.64);
      if(!u||u===1) continue;
      const py=H-Math.sin(u*Math.PI)*(noise(i+92)*58+12);
      const px=x+u*(noise(i)-.5)*62;
      if (i%3) shard(c,px,py,6,2,2,ice);
      else gleam(c,px,py,3,gold[5]);
    }
    glow(c,341,194,57,ice[3],.56*surge);
  }

  // 银发、羽饰和菱晶取自克莱尔的立绘。分开绘制衣摆、头发和手臂，按施法拍点运动。
  const face = [
    '      kkkkkkk      ',
    '    kkwwwiiiwkk    ',
    '   kwiiwwwwwiwwk   ',
    '  kwiwiiwwwwwwiwk  ',
    '  kwiiwwwwwiiwwik  ',
    ' kwiwiiwwiwiwiwik  ',
    ' kwiiwwiwiiwiwiik  ',
    ' kiiiwiwibbiiiiwk  ',
    ' kibiiwibsbsibibk  ',
    'kibbiibbspppsbspk  ',
    'kibbiibspprkkpspk  ',
    'kbbibibpppwappspk  ',
    'kbibibsspppcpppppk ',
    'kibibibsppppppppk  ',
    'kibbiibbsspppsppk  ',
    'kbibbiibbssppppk   ',
    'kibbbibkbsskkk     ',
    ' kbibibksspk       '
  ];
  const paint = {k:'#121733',b:'#6076ad',i:'#b5d3eb',w:'#f0ffff',s:'#ca8388',
    p:'#ffddc0',r:'#723d63',c:'#28ccef',a:'#166294'};
  function claire(c,t,pose='cast') {
    const gathering=pose==='gather', slam=pose==='slam';
    const reach=out(t/.23), fold=out((t-.3)/.39);
    const down=out((t-.16)/.15)*fade(t,.54,1.02);
    const lean=slam ? Math.round(9*down) : 0;
    const raise=out((t-.08)/.3), cast=out((t-.29)/.18);
    const drift=Math.sin(6*t), gust=Math.sin(Math.PI*clamp((t-.15)/.91));
    const lift = Math.round(slam ? 3*reach-17*down : gathering ? 5*reach-4*fold : 5*raise-2*cast);
    const hx=Math.round(44-8*(1-out(t/.16))+(slam?0:gathering?2:3*cast));
    const {k,b,i,w,s} = paint;
    c.save();
    c.translate(hx,H-1);
    c.globalAlpha *= out(t/.11);
    glow(c,0,-36,54,ice[3],.75);
    // 分层飘带有不同的拖尾，施法时向后扬起
    for(let n=0;n<4;n++){
      const h=-47+n*9;
      const tail=-25-3*n-8*gust;
      const end=-7-n*4+5*Math.sin(t*8+n)-18*gust;
      poly(c,k,-4,h,tail+8,h+7,tail,end,tail-5,end+5,-11,-8,-1,-18);
      poly(c,n%2?b:i,-4,h,tail+9,h+8,tail+1,end-1,tail-2,end+3,-10,-11,-2,-20);
      line(c,w,-5,h,tail+9,h+8); line(c,i,tail+9,h+8,tail,end);
    }
    for(const side of [-1,1]) {
      const foot=side>0?11:-10, knee=(side>0?8:-4)+(slam ? Math.round(side*down*6) : 0);
      poly(c,k,-4,-24,knee+4,-22,foot+2,-4,foot+7,-2,foot+7,0,foot-4,0,foot-3,-6,knee-4,-14);
      poly(c,b,knee-3,-18,knee+3,-19,foot+1,-4,foot+4,-2,foot-1,-2);
      line(c,w,knee+2,-17,foot,-5,2);
      line(c,ice[4],knee-2,-14,knee+3,-15);
    }
    c.translate(lean,-lift);
    // 后发与长外袍
    poly(c,k,1,-62,-10,-59,-15,-43,-26,-32,-25,-17,-29,-12,-9,-22,-2,-43);
    poly(c,i,0,-61,-10,-58,-14,-42,-25,-31,-24,-20,-26,-15,-8,-26);
    for (let j=0;j<5;j++){
      const x=-10+j*2, end=-24+3*j+drift*3;
      line(c,j%2?b:w,x,-54,end,-31,2);
      line(c,j%2?b:w,end,-31,end-3*gust,-22+j,2);
    }
    poly(c,k,-6,-49,4,-49,9,-42,6,-32,16,-16,8,-19,5,-10,-3,-15,-11,-9,-16,-14,-25,-8,-9,-32,-13,-43);
    poly(c,b,-6,-48,3,-48,8,-42,5,-32,13,-19,7,-22,5,-12,-2,-19,-11,-11,-14,-17,-22,-11,-8,-32,-12,-43);
    poly(c,w,-7,-45,7,-45,6,-40,-5,-39);
    poly(c,i,-10,-42,0,-38,5,-32,9,-23,-6,-18,-8,-29);
    poly(c,w,-6,-30,2,-33,-3,-20,-14,-15);
    poly(c,ice[1],-6,-41,2,-36,7,-42,4,-32,1,-28,-4,-32);
    line(c,gold[4],-7,-32,1,-28); line(c,w,1,-28,6,-32);
    jewel(c,1,-36,2,4,ice);
    // 伸手托起晶核，光环在触发时向前展开
    const palm=Math.round(slam ? 13+6*down : gathering ? 17+10*reach-22*fold : 18+10*cast);
    const py=Math.round(slam ? -41-22*reach+46*down+15*out((t-.61)/.42) : gathering ? -40-8*reach+13*fold : -36-18*raise+9*cast);
    poly(c,k,5,-47,13,-41,palm-2,py-1,palm+5,py-2,palm+3,py+2,13,-34,6,-39);
    line(c,s,7,-44,13,-39,4); line(c,paint.p,8,-45,14,-39,3);
    line(c,b,13,-39,palm-2,py,4); line(c,w,13,-39,palm-1,py,2);
    line(c,paint.p,palm-1,py,palm+4,py-1,2);
    jewel(c,13,-39,3,4,ice);
    const offX=slam ? -14-Math.round(16*down) : gathering ? -14+Math.round(13*fold) : -14;
    const offY=slam ? -25-Math.round(12*down) : gathering ? -25-Math.round(9*fold) : -25;
    line(c,k,-8,-43,offX-1,offY,5); line(c,i,-7,-42,offX,offY,3);
    line(c,w,-9,-42,offX-1,offY-2,2); jewel(c,offX,offY+1,2,3,gold);
    for(let y=0;y<face.length;y++) for(let x=0;x<face[y].length;x++){
      const col=paint[face[y][x]];
      if(col) { c.fillStyle=col; c.fillRect(x-9,y-64,1,1); }
    }
    for(let j=0;j<3;j++){
      line(c,b,-5,-53,-14+j*3,-60-j*4,2); line(c,w,-5,-54,-14+j*3,-61-j*4);
    }
    jewel(c,-5,-54,3,3,ice);
    const cy = slam ? py-12+Math.round(11*down) : py-13+Math.round(drift*2);
    glow(c,palm+2,cy,26,ice[4],.86);
    jewel(c,palm+2,cy,4,7,ice);
    const r=8+7*gust;
    for(let j=0;j<22;j++) {
      const angle=j*.29+t*6;
      const x=Math.cos(angle)*r;
      c.fillStyle=j%4?ice[4]:w;
      c.fillRect(Math.round(palm+2+x),Math.round(cy+Math.sin(angle)*3-x*.25),2,1);
    }
    gleam(c,palm+2,cy-7,3,w);
    c.restore();
    return { x:hx+lean+palm+2, y:H-1-lift+cy };
  }

  // 按图集姿势定位掌心。推掌、回收与按地各有不同的落点，持续跟随战斗时钟。
  const palms=[[20,-51],[8,-51],[25,-52],[7,-2]];
  class Aegis {
    constructor(stage) {
      this.stage = stage;
      this.sheet = document.createElement('canvas');
      this.sheet.width = W*2; this.sheet.height = H*2;
      this.c = this.sheet.getContext('2d');
      this.c.scale(2,2);
      this.ready=window.MT.HeroActors.prepare('hero_02').then(sheet=>{this.loaded=sheet;});
    }
    actor(c,t,pose) {
      if(!this.actorSheet) return claire(c,t,pose);
      const actors=window.MT.HeroActors;
      const clip=actors.sequence('hero_02',pose,this.ev);
      const frame=actors.frameAt(clip,t/(pose==='cast'?1.15:this.duration));
      const x=48+Math.round((pose==='slam'?17:3)*out(t/.28)), y=H-1;
      const [dx,dy]=palms[frame];
      c.save(); c.globalAlpha*=out(t/.105);
      glow(c,x,y-38,51,ice[3],.53);
      c.translate(x,y);
      actors.drawFrame(c,this.actorSheet,frame);
      glow(c,dx,dy,15,ice[4],.72);
      gleam(c,dx,dy,3,ice[6]);
      c.restore();
      return {x:x+dx,y:y+dy};
    }
    start(mode, ev) {
      const s = this.stage;
      // 紧接施法的来袭沿用已经升起的冰墙，独立格挡才从地面重新起冰。
      this.raised = mode === 'guard' && this.mode === 'cast' && s.time-this.at < this.duration;
      this.mode = mode; this.ev = ev; this.at = s.time;
      this.actorSheet=this.loaded;
      this.duration = { cast:1.48, guard:1.25, hit:.66, keep:ev.keepAll ? 1.32 : 1.10 }[mode];
      this.slots = window.MT.V14_DATA.SLOT_X.filter((_,i) => s.slotUnits[i]);
      if (!this.slots.length) this.slots = [405];
    }
    async retain(ev,hooks,audio) {
      const s=this.stage;
      this.start('keep',ev);
      if (ev.keepAll) {
        audio?.tone(174,.26,'triangle',.075,0,392);
        await s.waitSec(.29);
        if (!s.running) return;
        s.triggerZoomPunch(1.028,555,369,.28);
        audio?.tone(142,.27,'triangle',.1,0,58);
        await s.waitSec(.34);
      } else {
        audio?.tone(880,.34,'sine',.045,0,587);
        await s.waitSec(.56);
      }
      if (!s.running) return;
      hooks.onRetain?.(ev);
      audio?.tone(ev.keepAll ? 784 : 587,.24,'sine',.065,0,ev.keepAll ? 1568 : 880);
      await s.waitSec(Math.max(0,this.duration-.04-(s.time-this.at)));
    }
    async cast(ev, hooks, audio) {
      const s = this.stage;
      this.start('cast',ev);
      const med = s._hud('bt-hero-medallion');
      if (med) { med.classList.remove('hero-skill-pulse'); void med.offsetWidth; med.classList.add('hero-skill-pulse'); }
      audio?.tone(196,.23,'triangle',.065,0,392);
      await s.waitSec(.23);
      if (!s.running) return;
      audio?.tone(587,.15,'sine',.065,0,880);
      await s.waitSec(.24);
      if (!s.running) return;
      hooks.onShieldGain?.(ev.amount);
      hooks.onHeroGaugeFlash?.();
      s.triggerZoomPunch(1.032,480,338,.32);
      audio?.tone(147,.21,'triangle',.085,0,73);
      audio?.tone(1175,.27,'sine',.048,0,1318);
      await s.waitSec(.62);
    }
    draw(ctx,back) {
      const s=this.stage, t=s.time-this.at, mode=this.mode, d=this.duration;
      if (!mode || t<0 || t>=d) return;
      const c=this.c, hit=mode==='hit', guard=mode==='guard', cast=mode==='cast', keep=mode==='keep';
      const mountainKeep=keep && this.ev.keepAll;
      const a=cast ? fade(t,.94,1.15) : fade(t,d-.19,d);
      c.clearRect(0,0,W,H); c.save();
      if(back) {
        c.fillStyle = '#021039';
        const shade=keep ? (mountainKeep ? .47 : .27) : .2;
        c.globalAlpha = cast ? (.27*a+.2*fade(t,1.29,d))*out(t/.14) : a*shade*(hit || this.raised ? 1 : out(t/.14));
        c.fillRect(0,0,W,H);
        c.globalAlpha = a;
        if (mountainKeep) mountain(c,this.slots,t,true);
        if (cast) rampart(c,this.slots,t,1.15);
        if (hit) glow(c,355,156,80,ice[4],fade(t,0,.45));
      } else {
        c.globalAlpha = a;
        if (cast) {
          const hand=this.actor(c,t,'cast');
          wake(c,t,hand);
          for (let j=0;j<54;j++) {
            const x=67+noise(j)*280, age=t-.1-(x-67)/880;
            if(age<0) continue;
            const y=H-((age*1.1+noise(j+109))%1)*(42+noise(j+91)*68);
            if(j%5) { c.fillStyle=ice[j%3+3]; c.fillRect(Math.round(x),Math.round(y),1,2+j%3); }
            else gleam(c,x,y,Math.sin(age*13+j)*2,ice[6]);
          }
          const k=clamp((t-.32)/.29);
          c.globalAlpha=fade(t,d-.19,d);
          if(k>0) {
            front(c,k,0,t,1,(t-.41)/.4);
            updraft(c,t-.36,false);
          }
        } else if (mountainKeep) {
          this.actor(c,t,'slam');
          mountain(c,this.slots,t,false);
        } else if (keep) {
          const hand=this.actor(c,t,'gather');
          gather(c,t,hand,this.ev.shield/this.ev.beforeShield);
        }
        if(guard || hit) {
          if (guard) front(c,this.raised?1:clamp(t/.215),0,t);
          if (hit) {
            contact(c,t,this.ev.hpLost>0);
            if(this.ev.healed>0){
              for(const sx of this.slots) {
                const k=clamp(t/.56), xx=sx/2;
                glow(c,xx,H-27,49,frost[3],.75*Math.sin(k*Math.PI));
                for (let i=0;i<5;i++) {
                  const z=(k+i/5)%1, px=Math.round(xx+Math.sin(i*5)*24), py=Math.round(H-z*68);
                  c.fillStyle=frost[5]; c.fillRect(px-2,py,5,1); c.fillRect(px,py-2,1,5);
                }
              }
            }
          }
        }
      }
      c.restore();
      ctx.save(); ctx.imageSmoothingEnabled=false;
      ctx.drawImage(this.sheet,0,0,1280,416);
      // 固定在战位上方，避开顶栏的剑势槽、连段计分和队员头顶标签。
      if (!back && keep) {
        const start=mountainKeep ? .63 : .56;
        const k=out((t-start)/.10);
        if(k>0) {
          const name=mountainKeep ? '盾山 · 全留' : '霜晶 · 留半';
          ctx.save();
          ctx.globalAlpha=a*k;
          ctx.textAlign='center'; ctx.textBaseline='middle';
          ctx.font='bold 23px "PingFang SC",sans-serif';
          ctx.lineWidth=5; ctx.strokeStyle=ice[0]; ctx.fillStyle=mountainKeep?gold[5]:ice[5];
          const msg=`${name}   ${this.ev.beforeShield} → ${this.ev.shield} 盾`;
          ctx.strokeText(msg,300,202-10*k); ctx.fillText(msg,300,202-10*k);
          ctx.restore();
        }
      }
      if (!back && cast && t >= .47) {
        ctx.save();
        ctx.globalAlpha = a*out((t-.47)/.09);
        ctx.translate(345,203);
        poly(ctx,ice[5],-112,0,-94,-17,94,-17,112,0,94,17,-94,17);
        poly(ctx,ice[0],-109,0,-93,-15,93,-15,109,0,93,15,-93,15);
        for (const x of [-94,94]) jewel(ctx,x,0,4,8,gold);
        ctx.textAlign='center'; ctx.textBaseline='middle';
        ctx.font='bold 20px "PingFang SC",sans-serif';
        ctx.fillStyle=ice[5]; ctx.fillText(`守值 ×2   +${this.ev.amount} 护盾`,0,1);
        ctx.restore();
      }
      ctx.restore();
    }
  }
  window.MT.Aegis = Aegis;
})();
