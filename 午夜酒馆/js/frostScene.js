// Layered, integer-grid ice landscapes. All random choices are local to a card.
(function(MT){
  'use strict';
  const profiles={
    t_frz_shard:'forest',u_frz_iceguard:'moon',u_frz_chisel:'cave',t_frz_lord:'keep',
    t_frz_shatter:'peaks',u_frz_lancer:'keep',t_frz_bridge:'keep',u_frz_queen:'moon',
    u_frz_wisp:'peaks',u_frz_whisper:'forest',u_frz_warden:'cave',u_frz_avalanche:'stars',
    r_frz_scale:'peaks',r_frz_keep:'cave',r_frz_retrig:'moon',r_frz_mult:'cave',
    r_frz_nova:'nova',r_frz_armor:'keep',r_duo_frostvenom:'forest',r_duo_iceknife:'peaks'
  };
  const colors={
    moon:['#080f36','#164480','#638fc5','#b5fbff','#2d4686','#142655','#071433'],
    forest:['#06152c','#095264','#35a29f','#b9fff4','#246476','#0d3a50','#041b30'],
    cave:['#08072c','#272876','#3a7db5','#5cebf5','#264085','#221a59','#100e34'],
    keep:['#110b2a','#382a73','#bf6496','#ffc59c','#684480','#312959','#151330'],
    peaks:['#0c1936','#325985','#5585ab','#dcfaff','#375879','#162e54','#091831'],
    nova:['#080918','#201957','#43397b','#766ddd','#244388','#161845','#070e2d'],
    stars:['#0f0939','#412181','#9276e0','#ffdaaf','#42387f','#1d255c','#0c0e30']
  };
  function seeded(key){
    let n=247;
    for(const c of key)n=(Math.imul(n,31)+c.charCodeAt(0))>>>0;
    return max=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return Math.floor(n*max/4294967296)};
  }
  const R=Math.round, sin=Math.sin, cos=Math.cos;
  function dot(g,x,y,c,w=1,h=1){
    g.fillStyle=c;g.fillRect(R(x),R(y),R(w),R(h));
  }
  function line(g,x,y,u,v,c){
    const n=Math.max(1,R(Math.max(Math.abs(u-x),Math.abs(v-y))));
    for(let i=0;i<=n;i++)dot(g,x+(u-x)*i/n,y+(v-y)*i/n,c);
  }
  function star(g,x,y,r,c='#8dfbff'){
    dot(g,x-r,y,c,r*2+1);dot(g,x,y-r*1.45,c,1,r*2.9+1);
    dot(g,x-1,y-1,'#e1fcff',3,3);dot(g,x,y,'#ffffff');
  }
  function fade(g,y,h,palette){
    const grad=g.createLinearGradient(0,y,0,y+h);
    palette.forEach((c,i)=>grad.addColorStop(i/(palette.length-1),c));return grad;
  }
  function glow(g,x,y,r,c){
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,c);grad.addColorStop(1,c.slice(0,7)+'00');dot(g,x-r,y-r,grad,r*2,r*2);
  }
  function crystal(g,x,y,h,d,side){
    for(let i=0;i<h;i++){
      const f=i/h, w=R(Math.min(1,f*4)*d*(1-f*.42)),a=x+side*d*(1-f)*1.4;
      dot(g,a-w,y-h+i,f<.24?'#a4fbff':'#187bc6',w);
      dot(g,a,y-h+i,f<.26?'#53cdf0':'#16398e',w+1);
      dot(g,a-w,y-h+i,'#bcffff'); dot(g,a,y-h+i,'#3aaff2');
    }
  }
  function pine(g,x,y,h,c,lit){
    dot(g,x,y-h,c,2,h);
    for(let i=2;i<h*.93;i++){
      const w=R(i*.23*(.6+(i%7)/14));
      dot(g,x-w,y-h+i,c,2*w+1);
      if(lit && i%7===5)dot(g,x-w,y-h+i,lit,w*.8+1);
    }
  }
  function spire(g,x,y,h,w,c,rand){
    const top=y-h;
    dot(g,x-w,top,c,w*2,h);
    for(let j=0;j<w*3;j++)dot(g,x-j/3,top-w*3+j,c,1+2*Math.floor(j/3));
    dot(g,x,top-w*4,c,1,4*w);
    dot(g,x-w-1,top,c,w*2+2,2);dot(g,x-w,top,'#ea97b0',1,h);
    for(let j=4;j<h-3;j+=5)for(let k=-w+2;k<w;k+=3)if(rand(3))dot(g,x+k,top+j,rand(3)?'#ffa783':'#d680af',1,2);
  }
  function build(id,w,h){
    const type=profiles[id]||'stars',p=colors[type],rand=seeded(id);
    const img=document.createElement('canvas');img.width=w;img.height=h;
    const g=img.getContext('2d'),ground=R(h*.825),scale=h/100;
    dot(g,0,0,fade(g,0,h*.69,p.slice(0,4)),w,h);
    // Curtains of aurora, glowing lower edge, discrete vertical ribbons.
    const aur=fade(g,0,h*.32,['#74edff00','#72ffff8a','#72ffc600']);
    for(let x=0;x<w;x++){
      const y=h*(.19+.086*sin(6*x/w+1.7)+.032*sin(x/w*10+2));
      g.globalAlpha=.51+rand(50)/100;
      g.save();g.translate(x,R(y-h*.17));dot(g,0,0,aur,1,h*.31);g.restore();
      if(type!=='cave')dot(g,x,y+h*.03,'#91fcff2a',1,rand(5)+1);
    }
    g.globalAlpha=1;
    for(let j=0;j<w*h/146;j++)dot(g,rand(w),rand(h*.47),rand(3)?'#edfcff72':'#fff7c9');
    const mx=R(w*(type==='keep'?.42:.7)),my=R(h*(type==='keep'?.32:.24));
    const mr=R(h*(type==='keep'?.175:.112));
    if(type!=='cave'&&type!=='nova'){
      glow(g,mx,my,mr*2.3,p[3]+'9b');
      for(let j=-mr;j<=mr;j++){
        const d=R(Math.sqrt(mr*mr-j*j));
        dot(g,mx-d,my+j,type==='keep'?'#ffe8ba':'#e4ffff',2*d+1);
        if(type==='keep'&&d>2&&Math.abs(j)<mr-2){
          const inner=Math.sqrt((mr-2)**2-j*j);
          dot(g,mx-inner,my+j,'#251942',R(2*inner));
        }
      }
      for(let j=0;j<17;j++)dot(g,mx-mr*2+rand(4*mr),my+rand(1.4*mr),p[1]+'80',rand(2*mr));
    }
    for(let layer=0;layer<3;layer++){
      const far=p[4+layer],seed=rand(22);
      let drift=0;
      for(let x=0;x<w;x++){
        if(x%2===0)drift=Math.max(-5,Math.min(5,drift+rand(3)-1));
        const ridge=1-Math.abs(sin(seed+x/h*5));
        const y=R(h*(.51+layer*.11-.17*ridge)+drift);
        const cap=R(1+ridge*(rand(5)+1)*scale);
        dot(g,x,y,far,1,ground-y);
        if(layer===0)dot(g,x,y,sin(seed+x/h*10)>0?'#c2e1f9':'#739bc6',1,cap);
        if(layer===1&&x%3===0)pine(g,x,y+5,rand(8)+5,far);
      }
    }
    for(const side of [-1,1]){
      const edge=side===1?0:w-1;
      if(type==='nova'){
        for(let i=0;i<22;i++){
          const x=edge+side*rand(w*.35);
          const y=rand(h*.49);
          star(g,x,y,1+rand(2),'#a79dff');
          if(i%3===0)line(g,x,y,x+rand(9),y-rand(18),'#9ad0ff7a');
        }
        for(let i=0;i<5;i++)crystal(g,edge+side*rand(w*.28),ground,h*.17+rand(h*.2),3,side);
      }else if(type==='keep'||type==='stars'){
        for(let i=0;i<11;i++){
          const a=rand(w*.39);
          spire(g,edge+side*a,ground,rand(h*.24)+h*.13,R(scale)+rand(3),p[5],rand);
        }
        spire(g,edge+side*w*.13,ground,h*.33,Math.max(3,R(4*scale)),p[6],rand);
      }else if(type==='cave'){
        for(let i=0;i<w*.5;i++){
          const len=R(h*(.035+.32*(1-i/(w*.5))**4)+rand(4));
          dot(g,edge+side*i,0,p[6],1,len);dot(g,edge+side*i,len,p[4],1,rand(h*.09));
        }
      }else{
        for(let i=0;i<12;i++)pine(g,edge+side*rand(w*.38),ground,h*.09+rand(h*.31),p[5],p[4]);
        for(let i=0;i<5;i++)pine(g,edge+side*rand(w*.18),ground,h*.29+rand(h*.38),p[6],'#4074a0');
      }
    }
    dot(g,0,ground-3,fade(g,ground-3,h-ground+3,['#76bddd','#315593','#131d47','#060d20']),w,h);
    for(let i=0;i<w*.81;i++)dot(g,rand(w),ground+rand(h-ground),rand(3)?'#8eeaff6a':p[6],rand(w/9));
    for(const s of [-1,1]){
      const x=s===1?0:w-1;
      for(let i=0;i<8;i++){
        const len=h*(type==='cave'?.37:.14);
        crystal(g,x+s*rand(w*.14),ground+rand(h*.075),4+rand(len),1+scale*rand(3),s);
      }
    }
    // The central pool of light separates even dark silhouettes from the skyline.
    glow(g,w/2,h*.59,h*.37,'#71def492');
    glow(g,w/2,h*.7,h*.22,'#97ecff9a');
    return img;
  }
  const cache=new Map();
  function landscape(g,id,t){
    const {width:w,height:h}=g.canvas,key=id+'-'+w+'x'+h;
    if(!cache.has(key)){
      if(cache.size>=48)cache.delete(cache.keys().next().value);
      cache.set(key,build(id,w,h));
    }
    g.drawImage(cache.get(key),0,0);
    const z=h/160;
    for(let i=0;i<Math.max(3,w/29);i++){
      const br=sin(t*1.9+i*17);
      if(br>.76){g.globalAlpha=(br-.76)*4;star(g,((i+.6)*.618*w)%w,(.07+(i*.257)% .36)*h,Math.max(1,R(z+1)))}
    }
    g.globalAlpha=1;
  }
  function snow(g,id,t,n){
    const {width:w,height:h}=g.canvas;
    const storm=id==='t_frz_shatter';
    for(let i=0;i<n;i++){
      const speed=8+(i*13)%23;
      const y=(i*73.47+t*speed)%h;
      const x=((i*91.21+w*4-(t*speed*(storm?2.1:.3))%w+sin(i*11+t)*3)%w);
      dot(g,x,y,i%3?'#acdcffb8':'#ffffff',storm?3:i%9?1:2,1);
      if(storm)dot(g,x-2,y+1,'#dffaff73',2);
    }
  }
  MT.FrostScene={landscape,snow,star,glow,crystal,dot,line,seeded};
})(window.MT);
