// One renderer for codex, packs, live hand, inspector and preview. Keep sheets in
// the game's existing sprite cache. Don't tick the full collection offscreen.
(function(MT){
  'use strict';
  const D=MT.V14_DATA;
  const cards=new Map([...D.SHOP_HEROES,...D.RELICS].map(c=>[c.id,c]));
  // Starter cards share the art pipeline but do not become collectible entries.
  const template=id=>cards.get(id)||D.STARTER_TEMPLATES?.[id];
  const {dot,glow,line,star,crystal}=MT.FrostScene;
  const {themeFor,accent,landscape,motes}=MT.AtlasScene;
  const isFrost=id=>cards.has(id)&&themeFor(cards.get(id))==='frost';
  const {sin,cos,PI,round:R}=Math;
  // Keep gallery browsing out of the hand and pack warm-up cache. Mounted
  // entries retain their own dc, so eviction never invalidates live artwork.
  const pending=new Map();
  function buffer(){
    const entries=new Map();
    let bytes=0;
    function remove(key){
      const row=entries.get(key);
      if(row){bytes-=row.bytes;entries.delete(key)}
    }
    function trim(count,limit){
      while(entries.size>count||bytes>limit)remove(entries.keys().next().value);
    }
    function take(key){
      const row=entries.get(key);
      if(row){entries.delete(key);entries.set(key,row)}
      return row?.dc;
    }
    function put(key,dc,count,limit){
      const size=dc.img.naturalWidth*dc.img.naturalHeight*4 || 0;
      remove(key);
      entries.set(key,{dc,bytes:size});bytes+=size;
      trim(count,limit);
    }
    return {take,put,remove,trim};
  }
  const play=buffer(), catalog=buffer(), MiB=1024*1024;
  let catalogEpoch=0;
  function trimCatalog(){
    ++catalogEpoch;
    const low=MT.perf?.low;
    catalog.trim(low?12:20,(low?2:4)*MiB);
    MT.app?.sprites?.kit?.trimImages?.();
  }
  async function fetchArt(id,mode){
    const h=template(id);
    if(h&&!h.unitId){
      const img=new Image();
      img.src=(typeof h.icon==='string'&&/\/icons\/relic_[^?]+\.png$/.test(h.icon))?h.icon+'?v=styleA1':h.icon;
      await img.decode();
      return {img,item:true};
    }
    const kit=MT.app.sprites.initKit(),clip=kit.unit(h?.unitId||id,mode);
    if(!clip)throw Error('缺少动作 '+id+':'+mode);
    return {kit,clip,img:await kit.image(clip)};
  }
  function load(id,mode='idle',inCatalog=false){
    const key=id+':'+mode;
    const live=play.take(key);
    if(live)return Promise.resolve(live);
    const cached=catalog.take(key);
    if(cached){
      if(!inCatalog){
        catalog.remove(key);
        play.put(key,cached,MT.perf?.low?32:48,(MT.perf?.low?8:16)*MiB);
      }
      return Promise.resolve(cached);
    }
    const existing=pending.get(key);
    if(existing){
      if(!inCatalog)existing.play=true;
      existing.epoch=catalogEpoch;
      return existing.promise;
    }
    const job={play:!inCatalog,epoch:catalogEpoch,promise:fetchArt(id,mode)};
    pending.set(key,job);
    job.promise.then(dc=>{
      pending.delete(key);
      const low=MT.perf?.low;
      if(job.play)play.put(key,dc,low?32:48,(low?8:16)*MiB);
      else if(job.epoch===catalogEpoch)catalog.put(key,dc,low?48:72,(low?6:10)*MiB);
    },()=>pending.delete(key));
    return job.promise;
  }
  function drawActor(g,dc,t,x,y,w,h,flip=false,attack=null,progress=0){
    if(!dc)return;
    if(dc.item){
      const size=R(Math.min(w,h)*.9);
      g.drawImage(dc.img,R(x-size/2),R(y-h/2-size/2+2*sin(t*2)),size,size);return;
    }
    const active=attack||dc;
    const cell=active.kit.frame(active.clip,attack?progress*(active.clip.count-1)*active.clip.ms:t*1000,{loop:true});
    MT.AceArt.drawUnit(g,active,cell,x,y,w,h,flip,attack?dc:null,6);
  }
  // Draw the atmosphere first. Even the brightest moon and motes stay behind
  // the silhouette. Reuse the gradients until a hand or pack changes width.
  function backdrop(e,theme,color,t,item){
    const {el,g,id,look}=e,w=el.width,h=el.height;
    const small=look==='mini'||look==='compact',hand=look==='hand';
    landscape(g,theme,id,t);
    motes(g,theme,id,t,hand?2:small||item?4:8);
    if(e.shadeWidth!==w){
      const x=w*.5,y=h*(hand ? .375 : look==='mini' ? .48 : .51);
      const shade=g.createRadialGradient(x,y,0,x,y,Math.max(h*.65,w*.62));
      shade.addColorStop(0,item?'#08091ecc':'#09091eb2');
      shade.addColorStop(.55,item?'#090b21a1':'#0b0b2193');
      shade.addColorStop(1,'#0e0b2052');
      const light=g.createRadialGradient(x,y,0,x,y,Math.min(w,h)*.55);
      light.addColorStop(0,color+(item?'27':'40'));
      light.addColorStop(1,color+'00');
      e.shadeWidth=w;e.shade=shade;e.light=light;
    }
    dot(g,0,0,e.shade,w,h);
    dot(g,0,0,e.light,w,h);
  }

  // Grow two shared scratch surfaces only when needed. No pixel readback or
  // animation-frame atlas copies. Ink is isolated from the foil and landscape.
  function surface(w,h){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;
    return cv.getContext('2d');
  }
  const body=surface(1,1),mask=surface(1,1);
  function clearLayer(ctx,w,h){
    const cv=ctx.canvas;
    if(cv.width<w)cv.width=w;
    if(cv.height<h)cv.height=h;
    ctx.clearRect(0,0,w,h);
    ctx.imageSmoothingEnabled=false;
  }
  function stamp(target,w,h,d,color){
    clearLayer(mask,w,h);
    mask.drawImage(body.canvas,0,0,w,h,0,0,w,h);
    mask.globalCompositeOperation='source-in';
    dot(mask,0,0,'#06081a',w,h);
    target.save();target.resetTransform();target.imageSmoothingEnabled=false;
    const edge=(x,y)=>target.drawImage(mask.canvas,0,0,w,h,x*d,y*d,w,h);
    edge(0,-1);edge(-1,0);edge(1,0);edge(-1,1);edge(1,1);edge(0,1);edge(0,2);
    // Only the upper-left step catches light. Keep the dark contact edge
    // below the subject, especially where nine hand cards sit together.
    const glint=mask.createLinearGradient(0,0,w*.54,h*.73);
    glint.addColorStop(0,'#fff9dfaa');glint.addColorStop(.56,color+'78');
    glint.addColorStop(1,color+'00');
    dot(mask,0,0,glint,w,h);
    mask.globalCompositeOperation='source-over';
    edge(-1,-1);
    target.drawImage(body.canvas,0,0,w,h,0,0,w,h);
    target.restore();
  }
  function relicPortrait(e,t,color){
    if(!e.dc)return;
    const {el,g,look}=e,w=el.width,h=el.height,wide=look==='mini';
    const size=R(.9*Math.min(w*.90,h*(wide ? .88 : .76)));
    const d=Math.max(1,R(Math.min(w,h)/120)),side=size+4*d;
    // The icon itself never changes pose. Float the finished cutout with subtle pixel VFX.
    if(e.icon?.width!==side){
      const out=surface(side,side);
      clearLayer(body,side,side);
      body.drawImage(e.dc.img,2*d,2*d,size,size);
      stamp(out,side,side,d,color);
      e.icon=out.canvas;
    }
    if(MT.RelicPixelFx)MT.RelicPixelFx.drawRelic(e,t,color,template(e.id));
    else g.drawImage(e.icon,R((w-side)/2),R(h*(wide ? .485 : .48)-side/2+2*sin(t*2)));
  }
  function unitPortrait(e,front,t,color,x,y,width,height,playing,p){
    if(!e.dc)return;
    const w=front.canvas.width,h=front.canvas.height,d=Math.max(1,R(Math.min(w,h)/96));
    const transform=front.getTransform();
    // Reserve ink on both sides, including the attack lunge and foil bleed.
    const centre=x*transform.a+transform.e;
    const room=2*(Math.min(centre,w-centre)-d-1)/transform.a;
    clearLayer(body,w,h);
    body.save();body.setTransform(transform);
    drawActor(body,e.dc,t,x,y,Math.min(width,room),height,false,playing?e.attack:null,p);
    body.restore();
    stamp(front,w,h,d,color);
  }
  function ring(g,x,y,r,t,color){
    const a=12;
    for(let i=0;i<80;i++){
      const k=PI*i/40+t*.24;
      dot(g,x+r*sin(k),y+r*cos(k),color+'bc');
      if(i%5===0)line(g,x+r*sin(k),y+r*cos(k),x+1.06*r*sin(k),y+1.06*r*cos(k),'#ffffff');
    }
    for(let i=0;i<a;i++){
      const k=PI*i*2/a+t*.24,b=k+PI*.75;
      line(g,x+r*sin(k),y+r*cos(k),x+r*sin(b),y+r*cos(b),color+'59');
      if(i%3===0)star(g,x+r*sin(k),y+r*cos(k),R(r/22)+1,color);
    }
  }
  function burst(g,id,h,p,color,w,H){
    const s=Math.min(w,H)/200,x=w*.5,y=H*.61;
    if(h.unitId){
      const form=MT.AttackMotion.profile(h.unitId,h.vfx,false,id);
      g.save();g.scale(s,s);
      MT.AttackMotion.draw(g,form,p,x/s-48,y/s,x/s+48,y/s-7);
      g.restore();
    }
    if(p<.37)return;
    const f=(p-.37)/.63;
    g.globalAlpha=1-f;
    glow(g,x,y,H*.65,color+'b0');
    for(let j=0;j<36;j++){
      const k=j*2.4,r=(.25+f)*s*(42+j%7*9);
      const x1=x+cos(k)*r,y1=y+sin(k)*r*.9;
      line(g,x1,y1,x1+cos(k)*s*(j%7+3),y1+sin(k)*s*8,j%3?color:'#fffedc');
      if(j%5===0)star(g,x1,y1,2,color);
    }
    g.globalAlpha=1;
  }
  // A transparent margin around an inspected card lets the ice and star
  // fragments cross its physical rim without ever covering the description.
  function shatter(e,p){
    const g=e.margin;
    if(!g||reduced.matches)return;
    g.clearRect(0,0,276,314);
    if(p<.32||p>.96)return;
    const q=(p-.32)/.64;
    const item=e.id==='r_frz_nova',lord=e.id==='t_frz_lord';
    const ease=1-(1-q)**3;
    const x=138,y=171;
    g.globalAlpha=Math.min(1,q*10,(1-q)*2.6);
    if(!isFrost(e.id)){
      const theme=themeFor(template(e.id)),color=accent(theme);
      // 跨过画框的余效留在上半部，卡名保持可读。
      for(let i=0;i<26;i++){
        const a=i*2.4+q*.36,r=ease*(102+i%6*10);
        const u=x+r*cos(a),v=y-19+r*sin(a)*.8;
        if(theme==='discard'||theme==='hand')
          line(g,u,v,u+cos(a)*19,v+sin(a)*10,i%2?color:'#fffbcf');
        else if(theme==='poison'||theme==='summon'){
          glow(g,u,v-25*q,7,color+'ab');dot(g,u,v-25*q,color,2,2);
        }else if(theme==='blood')dot(g,u,v-q*24,i%2?color:'#ffcc79',2,3+i%6);
        else star(g,u,v,i%3+1,color);
      }
      g.globalAlpha=1;
      return;
    }
    if(lord){
      for(let i=0;i<168;i++){
        const a=i/80+q*.45-1.8;
        const r=86+ease*53;
        const xx=x+cos(a)*r,yy=y+sin(a)*r*.78;
        const wide=R(sin(i/168*PI)*8);
        line(g,xx,yy,xx-cos(a)*wide,yy-sin(a)*wide,'#358ced');
        line(g,xx,yy,xx-cos(a)*wide*.66,yy-sin(a)*wide*.66,'#8dffff');
        dot(g,xx,yy,'#ffffff',2,2);
      }
    }
    const count=item?8:34;
    for(let i=0;i<count;i++){
      const a=i*PI*2/count+(item?0:i*.6+q*.28);
      const d=(item?150:110+(i*7)%51)*ease;
      const u=cos(a),v=sin(a);
      const xx=x+u*d,yy=y+v*d*.88;
      const len=item?64:7+i%16;
      for(let k=0;k<len;k++){
        const j=R(sin(k*PI/len)*(item?4:2));
        const px=xx-u*k,py=yy-v*k;
        dot(g,px-j,py-j,k<len*.75?'#4485ff':'#1b4ca4',2*j+1,2*j+1);
        dot(g,px-j,py-j,'#84ffff',j+1,j+1);
        dot(g,px,py,'#ffffff');
      }
      if(item||i%4===1)star(g,xx,yy,3);
    }
    g.globalAlpha=1;
  }
  function paint(e,time){
    const {el,g,id,dc,look}=e,h=template(id);
    const t=time/1000,w=el.width,H=el.height,large=look==='hero'||look==='portrait'||look==='inspect'||look==='compact';
    const hand=look==='hand';
    const item=!h.unitId, x=w*.5, full=e.pad>0, pack=look==='portrait';
    const y=H*(hand ? (e.inscribed ? .55 : .601) : full ? (pack ? .778 : .79) : large ? .765 : .86);
    polish(e,t);
    g.imageSmoothingEnabled=false;
    const theme=themeFor(h),color=accent(theme);
    backdrop(e,theme,color,t,item);
    // The swordswoman's wisps rise well above the blade. Frame the visible
    // body and let that scattering of snow pass behind the rarity label.
    const queen=full&&id==='u_frz_queen';
    const scale=queen ? (pack ? .665 : .716) : full ? (pack ? .59 : .657) : e.rank===1 ? .526 : .495;
    const size=Math.min(w*(full ? 1.18 : .84),H*(hand ? (e.inscribed ? .375 : .425) : large ? scale : .78));
    const reach=look==='hero' ? 1.23 : look==='inspect' ? 1.07 : 1.033;
    const width=full?w*reach:size*1.15;
    const p=e.attackAt==null?-1:Math.max(0,(time-e.attackAt)/1450);
    const playing=p>=0&&p<1;
    if(e.attackAt!=null)shatter(e,p);
    if(!playing)e.attackAt=null;
    if(full||id==='u_frz_avalanche'||id==='u_frz_queen'){
      g.save();g.globalAlpha=.42;
      if(full)sunArc(g,x,y-size*.49,Math.min(size*.49,w*.418),t+e.offset*13,color);
      else ring(g,x,y-size*.52,size*.54,t+(playing?p*5:0),color);
      g.restore();
    }
    const thrust=playing&&h.unitId ? sin(p*PI) : 0;
    const poseOffset=queen?Math.max(0,(width-size*69/65)*.43):0;
    const move=poseOffset*(1-thrust)+thrust*size*.074;
    const front=full?e.foil:g;
    if(full){
      front.save();
      front.translate(e.pad,0);
      if(look==='hero')front.translate(6,7);
      else front.scale(216/w,274/H);
    }
    if(item)relicPortrait(e,t,color);
    else {
      const zoom=large&&!full ? 1.10 : 1;
      unitPortrait(e,front,t,color,x+move,y,full?width-2*move:width*zoom,size*zoom,playing,p);
    }
    if(id==='u_frz_iceguard'){
      for(let j=0;j<7;j++){
        const a=(t*.55+j*.05)%1;
        g.globalAlpha=.55*(1-a);dot(g,x+size*(.28+a*.25),y-size*(.44+a*.17)+sin(j+t*5)*2,'#edffff',2+j%2,1+j%3);
      }
      g.globalAlpha=1;
      for(const i of [-1,1])crystal(g,x+size*.47*i,y+1,size*(.1+.04*sin(t*2+i)),size*.033,i);
    }
    if(id==='t_frz_shatter')star(g,x+size*.36,y-size*.55,1+R((sin(t*4)+1)*1.3));
    if(playing){
      // Keep the bloom off the nameplate, the skill description and the rim.
      front.save();
      front.beginPath();
      front.rect(0,H*.12,w,H*.69);
      front.clip();
      burst(front,id,h,p,color,w,H);
      front.restore();
    }
    if(full)front.restore();
    if(dc&&!el.dataset.frostReady)el.dataset.frostReady='1';
  }

  // Each tier has a different unlit silhouette. Use the same engraving at
  // every card size; highlights travel on the metal, never across the copy.
  const rank=tier=>tier==='S'||tier==='SSS'?2:tier==='A'?1:0;
  const palettes=[
    ['#182436','#405570','#86a7c1','#c4d6de'],
    ['#251434','#6e4e9f','#bc94fc','#f1e6ff'],
    ['#422512','#ba7330','#f8c56c','#fff4ce']
  ];
  function frame(cv,tier){
    const g=cv.getContext('2d'),w=cv.width,h=cv.height,n=rank(tier);
    const [dark,metal,light,white]=palettes[n];
    const gradient=g.createLinearGradient(0,0,w*.7,h);
    [light,metal,dark,light,metal,dark,light].forEach((c,i)=>gradient.addColorStop(i/6,c));
    // Inlaid edge with a narrow cold rim on common cards.
    for(const [d,col] of [[0,dark],[1,gradient],[2,n?light:metal],[3,dark]]){
      g.fillStyle=col;
      g.fillRect(d,d,w-2*d,1);g.fillRect(d,h-1-d,w-2*d,1);
      g.fillRect(d,d,1,h-2*d);g.fillRect(w-1-d,d,1,h-2*d);
    }
    for(let k=0;k<4;k++){
      g.save();
      if(k&1){g.translate(w,0);g.scale(-1,1)}
      if(k&2){g.translate(0,h);g.scale(1,-1)}
      const cut=(a,b,col)=>line(g,a,b,b,a,col);
      const shoulder=n===0?8:n===1?16:24;
      for(let i=3;i<shoulder;i++)dot(g,3,i,'#090d1a',shoulder-i);
      cut(2,shoulder,light);
      if(!n){
        dot(g,3,1,white,25);dot(g,1,3,light,1,25);
      }else if(n===1){
        // Two staggered mitres, then a fine violet facet down each flank.
        cut(5,20,metal);cut(5,21,light);
        dot(g,21,5,metal,37);dot(g,5,21,light,1,37);
        line(g,5,57,2,64,white);
        for(let j=0;j<3;j++)line(g,1+j,78,5+j,98,j?metal:white);
        dot(g,5,98,light,2,27);
        line(g,6,125,2,134,light);
        line(g,2,125,5,117,white);
        dot(g,35,2,white,18);
      }else{
        // Gilded, feathered fillet. Open centres leave the illustration intact.
        cut(3,24,metal);cut(5,27,light);
        dot(g,28,5,metal,45);dot(g,5,28,light,1,47);
        for(let j=0;j<3;j++){
          line(g,4,14+j*5,14+j*5,4,j===1?metal:white);
          if(j!==1)line(g,7,27+j*4,27+j*4,7,j===0?light:metal);
        }
        for(let j=0;j<3;j++)line(g,5+j,41,2+j,89,j===0?white:metal);
        line(g,7,76,2,100,light);
        dot(g,4,100,metal,1,36);
        dot(g,5,105,light,1,26);
        dot(g,28,2,white,28);
        line(g,64,5,88,8,light);
        line(g,69,4,105,4,metal);
        line(g,86,4,99,8,white);
        line(g,99,8,107,4,light);
        dot(g,106,2,white,2,4);
      }
      g.restore();
    }
  }

  // Seen through the moving actor, a pair of broken solar arcs gives upright
  // characters the same sense of depth as units whose wings cross the rim.
  function sunArc(g,x,y,r,t,color){
    glow(g,x,y,r*1.25,color+'6a');
    g.save();g.translate(R(x),R(y));
    for(let i=0;i<2;i++){
      const a=(i ? .36 : -.52)+t*.062;
      g.strokeStyle=i?color+'aa':'#ffedc4c0';
      g.beginPath();g.arc(0,0,r*(i?1.06:1),a,a+PI*(i?1.41:1.85));g.stroke();
      if(!i)for(let j=0;j<24;j++){
        const theta=j*PI/12+a;
        const len=j%3===0 ? .09 : .033;
        const dx=r*cos(theta),dy=r*sin(theta);
        line(g,dx,dy,dx*(1+len),dy*(1+len),'#ffe7a494');
      }
      const k=a+t*.31+i*PI;
      const px=r*cos(k)*(i?1.06:1),py=r*sin(k)*(i?1.06:1);
      glow(g,px,py,8,'#ffae4888');star(g,px,py,2,'#fff1b9');
    }
    g.restore();
  }

  const portraitSizes={
    hand:[128,176,'hand'], pack:[160,204,'portrait'],
    inspect:[204,260,'inspect'], mini:[112,143,'compact']
  };
  // Fusing two copies raises the tier without changing the template.
  function portrait(id,look,instanceTier){
    const h=template(id);
    if(!h?.id||!Object.hasOwn(portraitSizes,look))return '';
    const [w,height,mode]=portraitSizes[look];
    const tier=['C','B','A','S','SSS'].includes(instanceTier)?instanceTier:h.tier;
    return `<span class="frost-vignette collector-art vignette-${look}" aria-hidden="true"><canvas width="${w}" height="${height}" data-frost-id="${h.id}" data-frost-tier="${tier}" data-look="${mode}"></canvas><canvas width="216" height="274" class="collector-trim"></canvas></span>`;
  }
  const borders=new Map();
  function mountFrame(e,h){
    const trim=e.el.parentElement.querySelector('.collector-trim,.fg-trim');
    if(!trim)return;
    const tier=e.el.dataset.frostTier||h.tier;
    e.rank=rank(tier);
    if(!borders.has(e.rank)){
      const cv=document.createElement('canvas');cv.width=216;cv.height=274;
      frame(cv,tier);borders.set(e.rank,cv);
    }
    e.metal=borders.get(e.rank);
    e.foil=trim.getContext('2d');
    e.offset=MT.FrostScene.seeded(e.id)(100)/100;
    // At most 2.32% extra per side, under half the tightest pack gutter.
    // Only the non-interactive foreground expands; hit targets stay put.
    const portrait=e.look==='portrait', hero=e.look==='hero';
    e.pad=e.rank===2&&h.unitId ? (hero?20:e.look==='inspect'?10:portrait?5:0) : 0;
    if(e.pad){
      trim.width=216+2*e.pad;
      const bleed=e.pad/216*100;
      trim.style.width=(100+bleed*2)+'%';
      trim.style.left=-bleed+'%';
      trim.parentElement.classList.add('foil-bleed');
    }
    if(e.packCard)e.pendingTrim=true;
    else e.foil.drawImage(e.metal,e.pad,0);
  }
  function polish(e,t){
    if(e.pendingTrim){
      e.foil.drawImage(e.metal,e.pad,0);
      e.pendingTrim=false;
    }
    if(!e.rank||e.look==='compact')return;
    const g=e.foil, gold=e.rank===2;
    const phase=(t/(gold?4.3:5.7)+e.offset)%1;
    // Phones default to low. Keep the rank cue on mobile, but shade only
    // the engraved perimeter and skip the secondary halo there.
    const lean=MT.perf?.low;
    const k=reduced.matches ? 1 : phase/(gold ? .55 : .38);
    if(!e.pad&&k>=1&&!e.lit)return;
    g.clearRect(0,0,g.canvas.width,g.canvas.height);
    g.drawImage(e.metal,e.pad,0);
    e.lit=k<1;
    if(!e.lit)return;
    const y=333-k*465;
    g.save();
    g.translate(e.pad,0);
    g.globalCompositeOperation='source-atop';
    const sheen=g.createLinearGradient(0,y-43,-36,y+43);
    sheen.addColorStop(0,'#ffffff00');
    sheen.addColorStop(.22,gold?'#ffd367c9':'#dac3ff9e');
    sheen.addColorStop(.33,'#fffef4');
    sheen.addColorStop(.42,gold?'#ffcf6ec2':'#d5a2ffab');
    sheen.addColorStop(.83,'#ffffff00');
    g.fillStyle=sheen;
    if(lean){
      g.fillRect(0,0,216,36);g.fillRect(0,238,216,36);
      g.fillRect(0,36,9,202);g.fillRect(207,36,9,202);
    }else g.fillRect(0,0,216,274);
    g.globalCompositeOperation='source-over';
    for(const x of [2,213]){
      const yy=R(y+(x+18)*36/86-17);
      if(yy<3||yy>271)continue;
      if(!lean)glow(g,x,yy,13,gold?'#ffbe4999':'#b991ff88');
      dot(g,x-2,yy,'#fffce3',5);dot(g,x,yy-5,'#fffbe6',1,11);
    }
    g.restore();
  }

  const entries=new Map(),visible=new Set();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const visualFrame=MT.perf?.requestVisualFrame || (fn=>requestAnimationFrame(fn));
  let raf=0;
  function wake(){if(!raf&&visible.size)raf=visualFrame(tick)}
  function drop(el){
    const e=entries.get(el);
    observer.unobserve(el);sizes.unobserve(el);visible.delete(el);entries.delete(el);
    if(e?.mini){
      // Release backing stores even while a pending image keeps its callback alive.
      el.width=0;
      if(e.icon)e.icon.width=0;
      e.g=e.dc=e.icon=e.shade=e.light=null;
    }
  }
  function loadPortrait(e){
    if(e.loading)return;
    e.loading=true;
    load(e.id,'idle',e.catalog).then(dc=>{
      if(entries.get(e.el)!==e||!e.el.isConnected)return;
      e.dc=dc;e.last=-Infinity;
      if(visible.has(e.el))wake();
    }).catch(()=>{e.loading=false});
  }
  // Drawing at the slot's aspect ratio keeps wide sprites undistorted as a
  // hand grows or a six-card pack makes space for longer rules.
  const sizes=new ResizeObserver(rows=>{
    for(const {target:el,contentRect:r} of rows){
      const e=entries.get(el);
      if(!e||!r.width||!r.height)continue;
      const w=R(el.height*r.width/r.height);
      if(w!==el.width){el.width=w;e.last=-Infinity;}
    }
    wake();
  });
  const observer=new IntersectionObserver(changes=>{
    for(const row of changes){
      const e=entries.get(row.target);
      if(!e)continue;
      if(!e.el.isConnected){drop(e.el);continue}
      if(!row.isIntersecting){visible.delete(e.el);continue}
      if (!e.g) {
        if(e.mini){
          try{e.g=e.el.getContext('2d')}catch(_){}
          if(!e.g||e.g.isContextLost?.()){
            MT.RuntimeHealth?.record('canvas_failed',{phase:'catalog_card'});
            e.g=null;
            continue;
          }
        }else e.g=e.el.getContext('2d');
        if(e.deferFrame)mountFrame(e,template(e.id));
      }
      visible.add(e.el);e.last=-Infinity;
      loadPortrait(e);
    }
    wake();
  });
  function tick(now){
    raf=0;
    let active=false;
    for(const el of visible){
      if(!el.isConnected){drop(el);continue}
      const e=entries.get(el);
      // A face-down card still intersects the viewport. Keep its art loaded
      // for the flip, but don't animate the front or its foil until then.
      if(e.packCard&&!e.packCard.classList.contains('flipped'))continue;
      if((MT.FrostGallery?.isOpen()&&e.look!=='hero')||document.hidden||MT.perf?.visualBlocked?.(el))continue;
      // The tutorial hand is replaced on every action. Paint on mount,
      // asset readiness and resize, leaving the drag and battle layers live.
      const stillHand=e.look==='hand'&&MT.perf?.low&&MT.app?.tutorial?.active;
      const animate=(!reduced.matches&&!stillHand)||e.attackAt!=null;
      active=active||animate;
      if(e.last===-Infinity||animate&&now-e.last>=(e.look==='hero'||e.attackAt!=null?32:e.look==='compact'?(MT.perf?.low?160:80):e.look==='hand'?100:70)){
        e.last=now;paint(e,now);
      }
    }
    if(active)wake();
  }
  function prune(){
    for(const el of entries.keys())if(!el.isConnected)drop(el);
  }
  function mount(root, canvases){
    prune();
    for(const el of canvases || root.querySelectorAll('canvas[data-frost-id]')){
      const id=el.dataset.frostId;
      if(!template(id)||entries.get(el)?.id===id)continue;
      // The catalog can have hundreds of cards. Only visible cards need a context.
      const mini=el.dataset.look==='mini' && el.parentElement.classList.contains('fc-landscape');
      // 铭文、强化目标页可滚动，主图和边框都等首次进入视口才初始化。
      const deferFrame=el.dataset.look==='compact' && !!el.closest('#pack-target-grid .pack-target-card[data-hidx]');
      const e={el,g:mini||deferFrame?null:el.getContext('2d'),mini,catalog:mini||!!el.closest('#frost-gallery'),deferFrame,id,look:el.dataset.look,last:-Infinity};
      e.packCard=el.closest('.pr-card');
      if(e.look==='hero')e.margin=el.parentElement.querySelector('.fg-shatter')?.getContext('2d');
      if(e.look==='hand')e.inscribed=!!el.closest('.v14-card')?.querySelector('.v14-card-badges');
      if(!deferFrame)mountFrame(e,template(id));
      entries.set(el,e);
      if(mini)loadPortrait(e);
      observer.observe(el);
      if(e.look==='hand'||e.look==='portrait')sizes.observe(el);
    }
    wake();
  }
  async function replay(el){
    const e=entries.get(el);if(!e)return;
    try{
      if(template(e.id).unitId)e.attack=await load(e.id,'attack',e.catalog);
    }catch{
      return false;
    }
    if(el.isConnected){e.attackAt=performance.now();wake()}
    return true;
  }
  if(MT.perf?.onVisualChange)MT.perf.onVisualChange(wake);
  else document.addEventListener('visibilitychange',wake);
  reduced.addEventListener?.('change',()=>{for(const el of visible)entries.get(el).last=-Infinity;wake()});
  MT.FrostArt={cards,frame,portrait,isFrost,has:id=>cards.has(id),load,trimCatalog,drawActor,mount,prune,replay,wake};
})(window.MT);
