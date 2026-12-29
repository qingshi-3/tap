// Dawn over the last bridge. Composed only on a full clear, independently of
// gameplay RNG. The foreground uses the real party and standing hero frame.
(function(MT) {
  'use strict';
  const W=320,H=320;
  function sky(g) {
    let seed=1212;
    const rand=n=>{seed=(seed*1664525+1013904223)>>>0;return Math.floor(seed/4294967296*n)};
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))};
    function star(x,y,c){rect(x-2,y,5,1,c);rect(x,y-2,1,5,c);rect(x,y,1,1,'#fffdef')}
    function fade(y,z,colors) {
      const grad=g.createLinearGradient(0,y,0,z);
      colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));rect(0,y,W,z-y,grad);
    }
    fade(0,220,['#090c1d','#1d1b39','#5d3051','#ac4857','#f88754','#ffe28a']);
    const cx=160,cy=122;
    const halo=g.createRadialGradient(cx,cy,0,cx,cy,130);
    halo.addColorStop(0,'#ffefa4');halo.addColorStop(.37,'#ff995680');halo.addColorStop(1,'#ff732000');
    rect(0,0,W,218,halo);
    for(let i=0;i<260;i++) rect(rand(W),rand(161),1,1,['#f8d499','#b97260','#746688','#f1ae81'][rand(4)]);
    for(let i=0;i<9;i++)star(rand(W),rand(125),'#fff2bc');
    for(let y=56;y<188;y++)for(let x=94;x<226;x++){
      const d=Math.hypot(x-cx,y-cy), a=Math.atan2(y-cy,x-cx);
      const f=Math.cos(a*11)+2*Math.sin(a*6);
      let c;
      if(d<39)c=d>37?'#301932':'#160f24';
      else if(d<41)c='#ffffdc';
      else if(d<44+f*.7)c='#ffde7c';
      else if(d<48+f+rand(3))c='#ff8640';
      else if(d<50+f+rand(5))c='#ea573196';
      else if(d<59+rand(8)&&(x+y)%2===0)c='#fe7d321c';
      if(c)rect(x,y,1,1,c);
    }
    star(128,99,'#ffffd9');rect(113,99,31,1,'#fffad3');rect(128,93,1,13,'#ffefbc');
    for(let i=0;i<33;i++){
      const x=rand(2)?rand(90):230+rand(90),y=80+rand(105);
      const color=y<117?'#352037':'#9e4555';
      for(let j=0;j<7;j++){
        const w=rand(66)+12,h=rand(5)+1,X=x-rand(60),Y=y+rand(10);
        rect(X,Y,w,h,color);rect(X,Y+h,w*.7,1,'#ffa96c99');
      }
    }
    // Far ridges, staggered city walls, roofs and lit windows.
    for(let l=0;l<3;l++){
      const tone=['#934259','#542940','#281a34'][l];
      let h=0;
      for(let x=0;x<W;x++){
        if(x%3===0)h=Math.max(-8,Math.min(8,h+rand(7)-3));
        const y=190+l*14-Math.abs(x-160)*.31+h+Math.sin(.08*x+l)*8;
        rect(x,y,1,224-y,tone);
        if(l===1 && rand(4)===0)rect(x,y-rand(6),2,10,tone);
      }
    }
    function tower(x,y,w,c){
      const edge=x<cx?1:-1;
      rect(x-w,y,w*2,219-y,c);
      rect(x-w-1,y,w*2+2,3,c);
      for(let i=0;i<w*3;i++){
        const n=Math.floor(i/3);
        rect(x-n,y-w*3+i,2*n+1,1,c);
        rect(x+edge*n,y-w*3+i,1,1,'#c6654b');
      }
      rect(x,y-w*3-6,1,9,c);
      rect(x,y-w*3-6,8,2,'#9f3343');
      rect(x+edge*w,y,1,217-y,'#9f4952');
      for(let i=y+5;i<206;i+=9){
        rect(x-w-1,i-3,w*2+2,2,c);
        for(let j=2;j<w*2-1;j+=3)if(rand(4))rect(x-w+j,i,1,3,rand(3)?'#e99054':'#ffdf86');
      }
    }
    for(const side of [1,-1]){
      const mirror=x=>side===1?x:320-x;
      for(let i=0;i<10;i++)tower(mirror(4+rand(94)),147+rand(40),3+rand(4),'#47203b');
      tower(mirror(37),116,8,'#201830'); tower(mirror(21),124,6,'#1b122a');
      tower(mirror(67),161,5,'#191426');
      for(let i=0;i<9;i++)rect(mirror(7+i*10),167+rand(7),6,48,'#1d172d');
      // Crimson pennants frame the sky.
      const x=mirror(9);rect(x,31,2,156,'#050a18');rect(x,31,1,156,'#96704a');
      for(let j=0;j<22;j++){
        const Y=41+Math.sin(j*.23)*3;
        rect(x+side*j,Y,1,44-Math.abs(j-11)*1.2,j===1||j===20?'#e1a45c':j%12<5?'#8b2639':'#651635');
        if(j>5&&j<17)rect(x+side*j,Y+15+Math.abs(j-11),1,3,'#ffba68');
      }
    }
    // Stepped stone bridge and central plinth.
    rect(0,211,W,109,'#080b16');
    for(let j=0;j<5;j++){
      const y=211+j*7;
      for(let i=0;i<15;i++){
        const x=i*26-(j%2)*13;
        rect(x,y,25,6,['#443243','#302335','#241c31','#18162a','#13101d'][j]);
        rect(x,y,23,1,j===0?'#fda96d':'#754457');
        rect(x+rand(10),y+2,rand(13),1,'#170f2366');
      }
    }
    rect(0,244,W,2,'#ad6652');rect(0,246,W,1,'#fbb466');
    for(let i=0;i<29;i++)rect(i*12,248,9,4,'#492740');
    for(const x of [9,303]){
      rect(x,182,8,34,'#0d1021');rect(x-2,183,12,3,'#f5ab62');rect(x-4,178,16,6,'#302034');
      for(let j=0;j<24;j++){const h=rand(16)+4;rect(x-2+rand(12),178-h,2,h,'#ff7829');}
      rect(x,164,7,14,'#ffc647');rect(x+2,169,4,9,'#fffabc');
    }
    fade(245,320,['#120f1a00','#0b0d1a','#11111f']);
  }
  async function compose(canvas,sprites,run){
    const ctx=canvas.getContext('2d');
    ctx.imageSmoothingEnabled=false;
    sky(ctx);
    const kit=sprites.initKit();
    // Sort a copy before removing duplicates so a later, weaker copy of the
    // same unit won't displace the upgraded one. Never reorder the run.
    const seen=new Set();
    const members=run.roster.slice().sort((a,b)=>b.atk-a.atk).filter(h=>{
      if(seen.has(h.unitId))return false;
      seen.add(h.unitId);
      return true;
    }).slice(0,6);
    const sheet=MT.HeroActors.prepare(run.hero.id);
    const clips=await Promise.all(members.map(async h=>{
      const clip=kit?.unit(h.unitId,'idle');
      if(!clip)return null;
      try{return {clip,kit,img:await kit.image(clip)}}catch{return null}
    }));
    const actor=await sheet;
    if(!canvas.isConnected)return;
    const scene=canvas.parentElement;
    // Back row first, so the two vanguard units are never hidden by their allies.
    for(const i of [4,5,2,3,0,1]){
      const dc=clips[i];
      if(!dc)continue;
      const [x,y,w,h]=[[82,231,66,70],[238,231,66,70],[34,222,52,56],[286,222,52,56],[112,211,49,52],[208,211,49,52]][i];
      ctx.fillStyle='#060512aa';ctx.fillRect(x-w*.32,y-2,w*.64,4);
      MT.AceArt.drawUnit(ctx,dc,kit.frame(dc.clip,0),x,y,w,h,x>160);
    }
    const skin=MT.Skins?.resolve(run.hero.id);
    let drawn=false;
    if(skin?.battle.renderMode==='hd_spine2d'){
      ctx.save();
      try{
        skin.battle.createRigAdapter().draw(ctx,{x:W/2,y:241,groundY:241,unitScale:.96});
        drawn=true;
      }catch(_){ /* A lost canvas can still use the original cast strip. */ }
      finally{ctx.restore();}
    }
    if(!drawn && actor){
      ctx.save();ctx.translate(W/2,241);MT.HeroActors.drawFrame(ctx,actor,0);ctx.restore();
    }
    scene.classList.add('assembled');
  }
  MT.victoryArt={compose};
})(window.MT);
