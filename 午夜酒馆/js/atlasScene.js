// 卡片、封面和演武共用同一幅像素布景。只缓存静景，镜头前的风、萤火、灰烬每帧单独画。
(function (MT) {
  'use strict';
  const {dot, line, glow, star, seeded} = MT.FrostScene;
  const {sin, cos, round:R, PI} = Math;
  const themes = {
    core:    ['#141738','#814662','#ffbf76','#b36353','#4c2a43','#1b1529','#ffda95'],
    discard: ['#080e32','#1e5594','#7adbe6','#387599','#18365c','#090f2a','#8ef5ff'],
    poison:  ['#041722','#0c514d','#a5d768','#3a7650','#124339','#041920','#b1ff72'],
    hand:    ['#421841','#d45742','#ffe491','#db8646','#84384a','#321934','#ffce6c'],
    summon:  ['#0d0623','#532284','#f6a9ef','#7b499f','#331f60','#100c2c','#edaaff'],
    blood:   ['#14091f','#771c3c','#ff7650','#a3253e','#4a1734','#190c22','#ff8667'],
    dice:    ['#0d1037','#363088','#ffafa1','#875c95','#402c68','#16132f','#ffea91'],
    frost:   ['#071632','#174770','#80f8ff','#369de0','#13396c','#101731','#98edff']
  };
  const themeFor = h => h.theme.split('+').includes('frost') ? 'frost' : h.theme.split('+')[0];
  const accent = theme => themes[theme][6];
  function disc(g,x,y,r,c) {
    for(let j=-r;j<=r;j++) {
      const d=R(Math.sqrt(r*r-j*j));
      dot(g,x-d,y+j,c,d*2+1);
    }
  }
  function build(g,theme,id) {
    const {width:w,height:h}=g.canvas, p=themes[theme],rand=seeded(id);
    const s=h/100, floor=R(h*.83), sky=g.createLinearGradient(0,0,0,floor);
    [0,.44,.84,1].forEach((v,i)=>sky.addColorStop(v,p[i]));
    dot(g,0,0,sky,w,h);
    const mx=R(w*(rand(2)?.23:.76)),my=R(h*(.22+rand(14)/100));
    const radius=R(s*(theme==='blood'?16:9+rand(6)));
    for(let j=0;j<w*h/187;j++)dot(g,rand(w),rand(my+5),p[6]+(rand(4)?'77':'ca'));
    glow(g,mx,my,radius*2.6,p[2]+'a3');
    if(theme!=='poison'){
      disc(g,mx,my,radius,theme==='blood'?'#ff5438':'#fff1ba');
      if(theme==='summon'||theme==='dice'||theme==='blood')
        disc(g,mx+(theme==='dice'?R(s*4):0),my-R(s),radius-R(2*s),p[0]);
    }
    // 薄云和远山。每张牌局部取种，关闭后再打开仍是同一构图。
    for(let i=0;i<28;i++){
      const x=rand(w),y=R(h*.23)+rand(h*.3);
      dot(g,x,y,p[2]+'3e',rand(w*.26),1+rand(1+s));
      dot(g,x+4,y+2,p[1]+'64',rand(w*.19));
    }
    for(let layer=0;layer<2;layer++){
      const phase=rand(64);
      let slope=0;
      for(let x=0;x<w;x++){
        slope=Math.min(4,Math.max(-4,slope+rand(3)-1));
        const y=R(h*(.58+layer*.12-.085*sin(x/h*9+phase)-.05*cos(x/h*15))+slope*s*.46);
        dot(g,x,y,p[3+layer],1,floor-y);
        if(theme==='blood'&&rand(9)===0)dot(g,x,y,'#ff7239',1,rand(4*s));
        if(theme==='hand')dot(g,x,y,p[2]+'99',1,2);
      }
    }
    const tower=(x,y,a,r,c,spire)=>{
      dot(g,x-r,y-a,c,2*r+1,a);
      dot(g,x-r-1,y-a,c,2*r+3,2);
      if(spire){
        for(let k=0;k<=r;k++)dot(g,x-k,y-a-2*r+k*2,c,2*k+1,2);
        dot(g,x,y-a-2*r-5,p[6],1,5);
      } else {
        for(let k=-r;k<=r;k+=4)dot(g,x+k,y-a-3,c,2,4);
      }
      for(let j=4;j<a-3;j+=5)for(let k=-r+2;k<r;k+=4)if(!rand(3))dot(g,x+k,y-a+j,p[6],1,2);
    };
    for(const side of [-1,1]){
      const edge=side===1?0:w-1;
      if(theme==='core'||theme==='summon'||theme==='dice'){
        for(let j=0;j<9;j++){
          const x=edge+side*rand(w*.45),a=R(s*(12+rand(34)));
          tower(x,floor,a,2+rand(5*s),j<5?p[4]:p[5],theme!=='core');
        }
        if(theme==='summon'){
          for(let j=0;j<6;j++){
            const x=edge+side*rand(w*.24),y=rand(h*.54);
            for(let i=-4;i<5;i++)dot(g,x-4+Math.abs(i),y+i,p[4],9-2*Math.abs(i));
            dot(g,x,y-3,p[6],1,5);
          }
        }
        if(theme==='dice'){
          const x=edge+side*R(w*.22),y=R(h*.19);
          for(let i=0;i<5;i++){
            const u=x+side*i*6*s,v=y+sin(i*4)*6*s;
            if(i)line(g,u,v,u-6*side*s,y+sin((i-1)*4)*6*s,'#ffea915b');
            star(g,u,v,i%2?1:2,p[6]);
          }
        }
      } else if(theme==='hand'){
        const a=R((19+rand(19))*s),x=edge+side*R(w*.18);
        for(let j=0;j<a;j++){
          dot(g,x-j,floor-a+j,p[4],j+1);
          dot(g,x,floor-a+j,side===1?'#f3a855':p[3],j*.75);
          if(j%6===0)dot(g,x-j,floor-a+j,p[5]+'69',j);
        }
        for(let j=0;j<3;j++){
          const z=edge+side*rand(w*.14),top=floor-(22+rand(24))*s;
          dot(g,z,top,p[5],3*s,floor-top);
          dot(g,z-2,top,p[5],3*s+4,3);dot(g,z,top+5,p[6],3*s);
        }
      } else if(theme==='poison'){
        // 沼林、垂藤与荧光菌盖
        for(let j=0;j<14;j++){
          const x=edge+side*rand(w*.33),a=rand(h*.46);
          dot(g,x,0,p[4],1,a);
          for(let k=2;k<a;k+=5)dot(g,x+rand(3)-1,k,p[4],2,2);
          disc(g,x,rand(9),4+rand(7*s),p[5]);
        }
        for(let j=0;j<6;j++){
          const x=edge+side*rand(w*.32),y=floor-rand(h*.24),r=2+rand(5*s);
          dot(g,x,y,p[5],2,floor-y);
          for(let i=0;i<r;i++)dot(g,x-i,y-r+i,p[5],i*2+1);
          dot(g,x-r,y,p[6],2*r);
        }
      } else if(theme==='discard'){
        // 悬崖间的长桥与风旗
        const x=edge+side*R(w*.18),y=R(h*.31);
        dot(g,x,y,p[5],2,floor-y);
        for(let j=0;j<17*s;j++)dot(g,x-j,y+sin(j*.28)*s,'#972a49',1,10*s-j*.48);
        line(g,x,y+5,w/2,floor-5,p[5]);
        line(g,x,y+6,edge,floor-19,p[5]);
        for(let i=0;i<7;i++)dot(g,edge+side*rand(w*.23),floor-rand(h*.12),p[5],4,12*s);
      } else if(theme==='blood'){
        const x=side===1?0:w-1;
        for(let i=0;i<16;i++){
          const u=x+side*rand(w*.28),a=(10+rand(35))*s;
          for(let j=0;j<a;j++){
            const k=R(u+j*side*.14);
            dot(g,k,floor-a+j,p[5],1+j*.23);if(j%5)dot(g,k,floor-a+j,'#ca3d30');
          }
        }
      }
    }
    dot(g,0,floor,p[5],w,h-floor);
    dot(g,0,floor,p[6]+'9e',w);
    for(let j=0;j<w*h/140;j++)dot(g,rand(w),floor+rand(h-floor),p[3]+'80',rand(11*s),rand(2)+1);
    glow(g,w/2,h*.59,h*.38,p[2]+'91');
    glow(g,w/2,floor,h*.18,p[6]+'67');
  }
  const cache=new Map();
  function landscape(g,theme,id,t){
    if(theme==='frost')return MT.FrostScene.landscape(g,id,t);
    const {width:w,height:h}=g.canvas,key=theme+'/'+id+'/'+w+'x'+h;
    if(!cache.has(key)){
      const img=document.createElement('canvas');img.width=w;img.height=h;
      build(img.getContext('2d'),theme,id);
      if(cache.size>=52)cache.delete(cache.keys().next().value);
      cache.set(key,img);
    }
    g.drawImage(cache.get(key),0,0);
    if(theme==='poison'||theme==='summon'){
      for(let j=0;j<3;j++)glow(g,w*(.23+j*.31)+sin(t+j*5)*w*.14,h*.71,h*.22,accent(theme)+'30');
    }
  }
  function motes(g,theme,id,t,n){
    if(theme==='frost')return MT.FrostScene.snow(g,id,t,n);
    const {width:w,height:h}=g.canvas,c=accent(theme);
    for(let i=0;i<n*.57;i++){
      const speed=6+(i*17)%24;
      const wind=theme==='discard'||theme==='hand';
      const y=h-((i*59.3+t*speed*(wind?.18:1))%h);
      const x=((i*97.47+w*4-(wind?t*speed*2:0)%w+sin(i*7+t)*4)%w);
      g.globalAlpha=(.66+.32*sin(i+t*2))*sin(y/h*PI);
      if(theme==='dice'&&i%5===0)star(g,x,y,2,c);
      else if(theme==='poison'&&i%3===0){glow(g,x,y,4,c);dot(g,x,y,'#fff7bf')}
      else dot(g,x,y,c,wind?i%5+1:1,theme==='blood'?3:1);
    }
    g.globalAlpha=1;
  }
  MT.AtlasScene={themeFor,accent,landscape,motes};
})(window.MT);
