// Shared inventory and choice artwork. Rasterize the small faceted shapes once
// on an integer grid so that the badge and the full card share the same pixels.
(function(MT){
  'use strict';
  const icons = new Map();
  const palettes = {
    gold:['#67302e','#b55d29','#ed9e39','#ffe284','#fffadb'],
    ruby:['#661638','#ac123e','#ee2445','#ff8062','#fff6ba'],
    ice:['#1b3566','#1166a0','#24beed','#90f6ff','#f7ffff'],
    jade:['#114039','#15714b','#49cd58','#c6fa50','#f7ffba'],
    violet:['#32225d','#6841a0','#a377ff','#f29cff','#fff7ff'],
    steel:['#2d365e','#4c6790','#94bad6','#d3f2f5','#ffffff']
  };
  const shades={atk:'gold',shield:'ice',mult:'ruby',poison:'jade',frost:'ice',knife:'gold',blood:'ruby',hand:'violet',blade:'ruby',wind:'ice',cards:'violet',heart:'ruby',ward:'ice',formation:'jade'};
  function draw(type) {
    const cv=document.createElement('canvas');
    cv.width=cv.height=36;
    const g=cv.getContext('2d'), ink='#0e0f24';
    const {gold:G,steel:S,ice:I,ruby:R}=palettes, C=palettes[shades[type]]||G;
    const dot=(x,y,c,w=1,h=1)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)};
    function line(c,x,y,u,v,w=1) {
      const n=Math.max(Math.abs(u-x),Math.abs(v-y),1);
      for(let i=0;i<=n;i++)dot(x+(u-x)*i/n,y+(v-y)*i/n,c,w,w);
    }
    function poly(c,...p) {
      for(let y=0;y<36;y++){
        const xs=[];
        for(let i=0;i<p.length;i+=2){
          const j=(i+2)%p.length;
          if((p[i+1]>y)!==(p[j+1]>y))xs.push(p[i]+(y-p[i+1])*(p[j]-p[i])/(p[j+1]-p[i+1]));
        }
        xs.sort((a,b)=>a-b);
        for(let i=0;i<xs.length;i+=2)dot(xs[i],y,c,Math.round(xs[i+1])-Math.round(xs[i]),1);
      }
    }
    function gem(x,y,r,c) {
      poly(c[0],x,y-r,x+r,y,x,y+r+1,x-r,y);
      poly(c[2],x,y-r+1,x+r-1,y,x,y+r,x-r+1,y);
      poly(c[3],x,y-r+1,x,y+2,x-r+1,y);
      dot(x-1,y-r+2,c[4],2);
    }
    function glint(x,y,c){dot(x-2,y,c[3],5);dot(x,y-3,c[3],1,7);dot(x-1,y-1,c[4],3,3);dot(x+1,y+1,c[2]);}
    const blade=()=>{
      line(ink,4,28,12,20,4);line(G[2],5,29,13,21,2);line(G[0],6,30,14,22);
      poly(S[0],8,20,25,3,34,1,31,11,15,27);
      poly(C[2],9,20,26,4,33,2,15,25);
      poly(C[4],10,19,26,4,33,2,27,6,11,22);
      poly(C[1],12,22,32,3,30,10,15,25);
      line(C[3],15,24,30,9);line(C[4],20,16,26,10);
      poly(G[0],3,16,13,20,18,26,19,32,15,30,4,19);
      line(G[2],4,17,16,29,2);line(G[4],4,17,9,21);line(G[3],12,22,17,27);
      gem(11,24,4,G);gem(11,24,2,I);gem(4,31,3,G);
    };
    switch(type) {
      case 'formation':
        for(let i=0;i<3;i++){
          const x=2+i*11;
          dot(x,21,S[0],10,9);dot(x,20,S[2],10,6);dot(x+1,21,S[1],8,4);
          if(i===2)continue;
          poly(C[1],x-1,16,x+5,6,x+11,16,x+8,16,x+8,25,x+2,25,x+2,16);
          poly(C[3],x,15,x+5,6,x+10,15,x+7,15,x+7,23,x+3,23,x+3,15);
          line(C[4],x,15,x+5,6);line(C[2],x+6,13,x+6,21);
        }
        glint(18,8,C);break;
      case 'wind':
        for(const [x,y] of [[1,2],[7,9]]){
          poly(C[1],x,y+24,x+3,y+15,x+10,y+7,x+17,y+4,x+27,y+2,x+15,y+9,x+6,y+17);
          poly(C[3],x,y+24,x+4,y+14,x+11,y+6,x+19,y+3,x+27,y+2,x+16,y+6,x+6,y+15);
          line(C[4],x+4,y+14,x+12,y+6);
        }
        glint(24,12,C);dot(2,11,C[2],2,2);break;
      case 'blade':case 'atk':
        line(C[1],2,15,13,4);line(C[3],7,13,17,3);line(C[2],20,26,30,16);
        line(C[3],21,28,29,20);blade();glint(23,7,C);dot(31,15,C[4]);break;
      case 'mult':
        for(let i=0;i<10;i++) {
          const a=i*Math.PI/5-.24, r=i%2?13:17;
          const ray=(theta,d)=>[18+Math.cos(theta)*d,18+Math.sin(theta)*d];
          poly(i%2?R[2]:G[2],...ray(a-.42,6),...ray(a,r),...ray(a+.35,6));
        }
        gem(18,18,11,R);gem(18,18,8,G);glint(18,18,G);
        line(S[0],3,32,15,20,2);line(S[4],4,31,15,20);line(G[3],19,13,28,4);break;
      case 'ward':case 'shield':
        poly(G[1],3,8,18,2,33,8,30,22,25,28,18,34,8,26,5,20);
        poly(G[3],4,8,18,2,32,8,28,22,18,32,8,22);
        poly(S[0],6,10,18,5,30,10,27,21,18,30,9,21);
        poly(I[1],8,11,18,6,18,28,10,20);
        poly(I[2],8,11,18,7,11,15,11,21);
        line(G[4],4,8,18,3);line(S[2],19,27,26,20);
        line(G[2],17,8,17,25,2);line(G[3],10,14,25,14,2);gem(18,15,6,G);
        gem(18,15,4,type==='ward'?I:R);glint(9,6,G);break;
      case 'poison':case 'heart': {
        dot(14,2,G[1],9,4);dot(13,5,G[3],11,2);dot(14,7,S[0],9,6);
        poly(S[2],14,10,23,10,30,15,32,24,26,32,10,32,4,24,6,15);
        poly(C[0],15,11,22,11,29,16,30,23,25,30,11,30,6,23,7,17);
        poly(C[2],7,18,16,19,29,15,29,24,24,29,11,29,7,23);
        line(C[3],9,19,28,16);dot(14,27,C[3],8);dot(9,15,S[4],2,5);dot(11,14,S[4],3);
        if(type==='poison'){
          dot(14,17,C[0],9,6);dot(16,22,C[0],5,3);dot(15,19,C[3],2,2);dot(20,19,C[3],2,2);
          dot(5,9,C[2],2,2);dot(8,4,C[3],3,3);
        }else{dot(17,15,S[4],3,11);dot(13,19,S[4],11,3)}
        glint(28,11,C);break;
      }
      case 'frost':
        for(const [x,y] of [[5,13],[10,9],[28,6],[33,15],[18,1]]) {
          poly(I[0],x,y,x+4,y+9,18,33,x-4,y+10);
          poly(I[2],x,y,x+3,y+9,18,31);
          poly(I[3],x,y,x-3,y+9,18,27);
          line(I[4],x,y,x-2,y+8);
        }
        gem(17,23,6,I);glint(25,12,I);glint(7,20,I);break;
      case 'knife':
        for(const [x,y] of [[1,21],[18,31],[7,30]]){
          line(G[2],x,y,x+4,y-5,2);
          poly(S[1],x+2,y-6,x+15,y-18,x+9,y-4,x+4,y-2);
          line(S[4],x+3,y-6,x+14,y-17);line(I[3],x+6,y-3,x+13,y-14);
          line(G[2],x+1,y-7,x+7,y-1,2);dot(x+3,y-5,G[4],2,2);gem(x+1,y,2,R);
        }glint(21,12,G);break;
      case 'blood':
        poly(R[0],19,1,25,12,31,20,30,27,24,32,12,32,5,25,6,18,13,12);
        poly(R[2],19,2,21,14,28,20,27,26,22,30,13,30,7,24,8,18,15,11);
        poly(R[3],17,9,15,19,10,25,9,19);
        line(R[4],10,21,13,16,2);line(R[3],17,28,25,23);
        gem(30,9,4,R);gem(5,12,3,R);glint(22,25,R);break;
      case 'cards':
        for(const [x,y] of [[3,9],[10,6],[17,3]]){
          dot(x,y,ink,16,22);dot(x+1,y+1,G[3],14,20);dot(x+2,y+2,C[0],12,18);
          gem(x+8,y+11,6,C);gem(x+8,y+11,3,G);
        }glint(29,6,G);break;
      default:
        for(const s of [-1,1]){
          const p=(c,...v)=>poly(c,...v.map((x,i)=>i%2?x:18+x*s));
          p(G[1],0,25,8,11,17,6,13,18,10,17,12,20,8,24,4,24);
          for(let i=0;i<3;i++)p(i===0?G[4]:G[2],4,21+i*2,16-i*2,7+i*5,12-i*2,15+i*4);
        }
        gem(18,18,15,C);gem(18,17,10,C);glint(18,14,C);break;
    }
    // One-pixel silhouette, including the inside edges of separated feathers.
    const pixels=g.getImageData(0,0,36,36).data;
    g.globalCompositeOperation='destination-over';
    for(let y=0;y<36;y++)for(let x=0;x<36;x++)if(pixels[(y*36+x)*4+3]) dot(x-1,y-1,ink,3,3);
    return cv.toDataURL();
  }
  function icon(type){
    if(!icons.has(type))icons.set(type,draw(type));
    return icons.get(type);
  }
  const motif={
    evo_h01_w3:'blade',evo_h01_w6:'wind',evo_h01_w6b:'./assets/icons/ins_w_glass.png',
    evo_h02_w3:'ward',evo_h02_w6:'./assets/icons/relic_r_frz_armor.png',evo_h02_w6b:'heart',
    evo_h03_w3:'cards',evo_h03_w6:'./assets/icons/relic_r_disc_extra.png',evo_h03_w6b:'./assets/icons/relic_r_disc_mult.png',
    evo_h04_w3:'./assets/icons/relic_r_spend_scale.png',evo_h04_w6:'./assets/icons/contract_compound_ledger.png',evo_h04_w6b:'./assets/icons/relic_r_sac_gold.png',
    evo_h05_w3:'./assets/icons/role_assassin.png',evo_h05_w3b:'./assets/icons/role_warrior.png',evo_h05_w6:'blade',evo_h05_w6b:'./assets/icons/relic_r_hnd_horn.png',
    evo_h06_w3:'./assets/icons/relic_r_l2_chime.png',evo_h06_w6:'./assets/icons/relic_r_retrig_scale.png',evo_h06_w6b:'./assets/icons/relic_r_l2_chain.png',
    evo_h07_w3:'poison',evo_h07_w6:'./assets/icons/relic_r_poi_spread.png',evo_h07_w6b:'./assets/icons/relic_r_poi_furnace.png',
    evo_h08_w3:'./assets/icons/ins_sc_rubbing.png',evo_h08_w6:'./assets/icons/ins_w_solar.png',evo_h08_w6b:'./assets/icons/relic_r_l2_engrave.png',
    evo_h09_w3:'./assets/icons/contract_relic_cabinet.png',evo_h09_w6:'./assets/icons/contract_extra_shelf.png',evo_h09_w6b:'./assets/icons/relic_r_loop_ring.png',
    evo_h10_abyss:'./assets/icons/el_dark.png',evo_h10_atone:'./assets/icons/el_light.png',contract_decline:'./assets/icons/ins_sc_banish.png',
    evo_h11_w3:'blood',evo_h11_w6:'blade',evo_h11_w6b:'./assets/icons/relic_r_bld_immortal.png',
    evo_h12_w3:'./assets/icons/relic_r_dic_lucky.png',evo_h12_w6:'./assets/icons/relic_r_dic_mult.png',evo_h12_w6b:'./assets/icons/relic_r_dic_astrolabe.png',
    gen_hand_plus1:'cards',gen_extra_discard:'./assets/icons/relic_r_disc_extra.png',gen_all_slots_lv1:'formation',
    gen_full_squad_mult:'./assets/icons/relic_r_hnd_horn.png',gen_few_squad:'./assets/icons/role_warrior.png',
    gen_start_shield:'shield',gen_boss_vuln_open:'mult',gen_max_hp_heal:'heart',gen_wave_bounty:'./assets/icons/relic_r_wave_scale.png',
    gen3_chime:'./assets/icons/relic_r_l2_chime.png',gen3_echo:'./assets/icons/relic_r_retrig_scale.png',
    gen3_night:'./assets/icons/relic_r_l2_night.png',gen3_requiem:'./assets/icons/relic_r_l2_requiem.png',
    gen3_deep:'./assets/icons/relic_r_l2_deepchill.png',gen3_bulwark:'./assets/icons/relic_r_l2_bulwark.png',
    gen3_oath:'./assets/icons/relic_r_l2_bloodoath.png',gen3_destiny:'./assets/icons/relic_r_l2_destiny.png',
    gen3_chain:'./assets/icons/relic_r_l2_chain.png',gen3_engrave:'./assets/icons/relic_r_l2_engrave.png'
  };
  // Cache the opaque footprint of each sheet. Idle poses share a baseline.
  // Attack poses need headroom for long trails, including the frames before impact.
  const silhouettes=new WeakMap();
  function measure(dc) {
    if(silhouettes.has(dc.img))return silhouettes.get(dc.img);
    const {width:w,height:h,count,ms}=dc.clip;
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;
    const ctx=cv.getContext('2d',{willReadFrequently:true});
    const full={x:0,y:0,w,h};
    const frames=[];
    let left=w,top=h,right=0,bottom=0;
    try{
      for(let i=0;i<count;i++){
        const f=dc.kit.frame(dc.clip,i*ms,{loop:true});
        ctx.clearRect(0,0,w,h);
        ctx.drawImage(dc.img,f.sx,f.sy,w,h,0,0,w,h);
        const px=ctx.getImageData(0,0,w,h).data;
        let x0=w,y0=h,x1=-1,y1=-1;
        for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(px[4*(y*w+x)+3]>48){
          x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
        }
        if(x1<0){frames.push(null);continue}
        frames.push({x:x0,y:y0,w:x1-x0+1,h:y1-y0+1});
        left=Math.min(left,x0);top=Math.min(top,y0);right=Math.max(right,x1+1);bottom=Math.max(bottom,y1+1);
      }
    }catch{ /* A cross-origin sheet can still be drawn at its native bounds. */ }
    const box=right?{x:left,y:top,w:right-left,h:bottom-top}:full;
    const result={box,frames};
    silhouettes.set(dc.img,result);
    return result;
  }
  function drawUnit(ctx,dc,cell,x,y,w,h,mirror=false,idle=null,maxScale=2.3){
    const {box,frames}=measure(dc);
    const body=idle?measure(idle).box:box;
    let scale=Math.min(w/body.w,h/body.h,maxScale);
    let cx=box.x+box.w/2,base=box.y+box.h;
    if(idle){
      const first=frames[0]||box;
      const current=frames[cell.index]||first;
      // Ease out to the full arc once per attack. Avoid following each
      // individual spark, which would make the camera vibrate.
      const t=Math.min(1,cell.index/5,(frames.length-1-cell.index)/5);
      const blend=t*t*(3-2*t);
      const wide=Math.min(scale,w/box.w,(h+10)/box.h);
      scale=Math.min(scale+(wide-scale)*blend,w/current.w,(h+10)/current.h);
      const half=w/(2*scale);
      const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
      cx=clamp(cx*blend+(first.x+first.w/2)*(1-blend),current.x+current.w-half,current.x+half);
      base=clamp(base*blend+(first.y+first.h)*(1-blend),current.y+current.h,current.y+(h+10)/scale);
    }
    ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.translate(Math.round(x),Math.round(y));
    if(mirror)ctx.scale(-1,1);
    ctx.drawImage(dc.img,cell.sx,cell.sy,cell.width,cell.height,
      -Math.round(cx*scale),-Math.round(base*scale),
      Math.round(cell.width*scale),Math.round(cell.height*scale));
    ctx.restore();
  }
  MT.AceArt={
    drawUnit,
    warm(dc){if(dc?.clip)measure(dc)},
    upgrade(id){return icon(id.replace(/^uu_/,''))},
    choice(id){const src=motif[id]||'hand';return src.startsWith('./')?src:icon(src)}
  };
})(window.MT);
