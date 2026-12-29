'use strict'
const {paths,units,fallbacks,cutouts}=require('./media')
// 将网页样式标记和不同系统下易缺字的符号转为普通文本。
const plain=s=>String(s==null?'':s).replace(/[\uE000\uE001\uFE0F]/g,'').replace(/−/g,'-').replace(/‹/g,'<').replace(/›/g,'>').replace(/✓/g,'已选')
const palettes={
 normal:['#1d2b41','#8e754f','#fff1cf'],gold:['#e6b467','#ffe0a0','#281924'],
 red:['#732b38','#ec9a84','#fff2db'],teal:['#184647','#6ec7ac','#c4ffe3'],
 muted:['#202638','#515468','#9da5b1']
}
module.exports=function toolkit(wx,ctx,G,font='sans-serif'){
  const cache=new Map(),stand={},widths=new Map()
  for(const enemy of G.D.BOSS_POOL.concat(G.D.OUTPOST_POOL))stand[enemy.unitId]=enemy.stand
  let now=0,bytes=0,regions=[],down=null,lastFont
  const u={ctx,units,font,pixelScale:1,view:require('./viewport')({windowWidth:1280,windowHeight:720},1280,720)}
  // 只扩展风景。围绕桥面做等比缩放，角色脚底与桥面的逻辑位置保持一致。
  u.panorama=(horizon,draw)=>{
    const v=u.view
    const z=Math.max(1,v.w/1280,1-v.y/horizon,1+(v.y+v.h-720)/(720-horizon))
    ctx.save()
    ctx.translate(640*(1-z),horizon*(1-z));ctx.scale(z,z)
    try{draw()}finally{ctx.restore()}
  }
  // 在布局局部平移或缩放按钮时，命中框和拖拽坐标随之变换。
  let group=null
  u.group=(x,y,paint,sx=1,sy=1)=>{
    const prev=group
    if(!x&&!y&&sx===1&&sy===1)return paint()
    group=prev?{x:prev.x+x*prev.sx,y:prev.y+y*prev.sy,sx:sx*prev.sx,sy:sy*prev.sy}:{x,y,sx,sy}
    ctx.save();ctx.translate(x,y);ctx.scale(sx,sy)
    try{return paint()}finally{ctx.restore();group=prev}
  }
  u.idleHeight=id=>{const set=units[id]||units[stand[id]];return set&&set.idle?set.idle.height:68}
  u.trim=(limit=48*1024*1024)=>{
    for(const [key,entry] of cache){
      if(bytes<=limit)break
      if(!entry.done||entry.last===now)continue
      cache.delete(key);bytes-=entry.bytes
    }
  }
  function resolve(src){
    let entry=cache.get(src)
    if(!entry){
      entry={im:null,last:now,bytes:0,done:false,attempt:0,next:0}
      cache.set(src,entry)
    }else{
      cache.delete(src);cache.set(src,entry);entry.last=now
    }
    if(entry.done&&entry.im)return entry.im
    if(now<entry.next||entry.loading)return null
    const backup=fallbacks[src],address=entry.attempt>=2&&backup?backup:src
    const im=wx.createImage()
    entry.loading=im;entry.attempt++;entry.done=false
    const fail=()=>{
      if(entry.loading!==im)return
      entry.loading=null;entry.done=true
      // 首次失败后再取一次原图，仍失败则切到独立分包的小图。
      entry.next=entry.attempt===1?now+200:entry.attempt===2&&backup?now:Infinity
      console.warn('资源读取异常',address,entry.attempt)
    }
    im.onload=()=>{
      if(entry.loading!==im)return
      if(!im.width||!im.height)return fail()
      entry.im=im;entry.done=true;entry.loading=null
      entry.bytes=im.width*im.height*4;bytes+=entry.bytes
    }
    im.onerror=fail
    try{im.src=address}catch(e){fail()}
    return entry.im
  }
  u.image=path=>{
    const key=String(path||'').replace(/^\.?\//,'').split('?')[0],src=paths[key]
    if(!src)return null
    const part=cutouts[key]
    if(!part)return resolve(src)
    // 只有宝珠成长页需要透明人像。用同一张主图与原始 Alpha 合成一次。
    const cached=cache.get(key)
    if(cached){cached.last=now;return cached.im}
    const color=resolve(paths[part.rgb]),mask=resolve(paths[part.mask])
    if(!color||!mask||color.width<mask.width+part.x||color.height<mask.height+part.y)return null
    const im=u.canvas(mask.width,mask.height),brush=im.getContext('2d')
    brush.drawImage(color,-part.x,-part.y)
    brush.globalCompositeOperation='destination-in'
    brush.drawImage(mask,0,0)
    brush.globalCompositeOperation='source-over'
    const size=im.width*im.height*4
    cache.set(key,{im,last:now,bytes:size,done:true});bytes+=size
    return im
  }
  u.retryImages=()=>{
    for(const [key,e] of cache)if(e.done&&!e.im)cache.delete(key)
  }
  // 12 张 896×1200 的立绘全部解码约 49 MiB。营地只常驻一张头像画布。
  const faces=new Map()
  let sheet,brush
  u.avatar=(h,x,y,w,height)=>{
    const n=faces.size
    if(!sheet&&wx.createCanvas){
      sheet=wx.createCanvas()
      sheet.width=672;sheet.height=504
      brush=sheet.getContext('2d')
    }
    if(!faces.has(h.id)){
      const im=u.image(h.portrait)
      if(!im||!im.width||!im.height)return
      const [cx,cy]=(h.avatarPos||'50% 24%').split(' ').map(v=>parseFloat(v)*.01)
      const sw=im.width*.67,sh=Math.min(im.height,sw*height/w)
      const sx=Math.max(0,Math.min(im.width-sw,im.width*cx-sw*.5))
      const sy=Math.max(0,Math.min(im.height-sh,im.height*cy-sh*.46))
      if(!brush||n>=12){ctx.drawImage(im,sx,sy,sw,sh,x,y,w,height);return}
      brush.drawImage(im,sx,sy,sw,sh,n%4*168,Math.floor(n/4)*168,168,168)
      faces.set(h.id,n)
    }
    const i=faces.get(h.id)
    ctx.drawImage(sheet,i%4*168,Math.floor(i/4)*168,168,168,x,y,w,height)
  }
  u.img=(path,x,y,w,h,fit='cover',alpha=1)=>{
    const im=u.image(path)
    if(!im||!im.width||!im.height)return false
    const iw=im.width,ih=im.height
    ctx.save();ctx.globalAlpha*=alpha
    if(fit==='cover'){
      const k=Math.max(w/iw,h/ih),sw=Math.min(iw,w/k),sh=Math.min(ih,h/k)
      ctx.drawImage(im,(iw-sw)/2,(ih-sh)/2,sw,sh,x,y,w,h)
    }else if(fit==='contain'){
      const k=Math.min(w/iw,h/ih)
      ctx.drawImage(im,x+(w-k*iw)/2,y+(h-k*ih)/2,k*iw,k*ih)
    }else ctx.drawImage(im,x,y,w,h)
    ctx.restore()
    return true
  }
  u.unit=(id,cx,foot,h,action='idle',flip=false,ms=now,alpha=1,maxWidth=Infinity,progress)=>{
    const group=units[id]||units[stand[id]]
    if(!group||!group.idle)return false
    const idle=group.idle,clip=group[action]||idle,im=u.image(clip.path)
    if(!im)return false
    const f=progress==null?Math.floor(Math.max(ms,0)/clip.ms)%clip.count:Math.min(clip.count-1,Math.floor(progress*clip.count))
    const k=Math.min(h/idle.height,maxWidth/idle.width)
    const dx=-idle.width/2+idle.anchorX-clip.anchorX,dy=-idle.height+idle.anchorY-clip.anchorY
    ctx.save();ctx.translate(Math.round(cx),Math.round(foot));ctx.scale(flip?-k:k,k)
    ctx.imageSmoothingEnabled=false;ctx.globalAlpha*=alpha
    u.drawPixels(ctx,im,f%clip.cols*clip.width,Math.floor(f/clip.cols)*clip.height,clip.width,clip.height,dx,dy,clip.width,clip.height,k)
    ctx.restore();return true
  }
  u.icon=(id,x,y,size)=>{
    for(const key of [id,'relic_'+id,'ins_'+id,'contract_'+String(id).replace(/^c_/,'')]){
      const path='assets/icons/'+key+'.png'
      if(paths[path])return u.img(path,x,y,size,size,'contain')
    }
    u.text('◆',x+size/2,y+size/2,size*.6,'#ecc480','center')
  }
  u.rect=(x,y,w,h,fill,stroke,lw=2)=>{
    if(!group&&x===0&&y===0&&w===1280&&h===720)({x,y,w,h}=u.view)
    if(fill){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)}
    if(stroke){ctx.lineWidth=lw;ctx.strokeStyle=stroke;ctx.strokeRect(x,y,w,h)}
  }
  u.panel=(x,y,w,h,fill='#111a2a',stroke='#896641',cut=8)=>{
    const c=Math.max(0,Math.min(w/2,h/2,cut))
    ctx.beginPath();ctx.moveTo(x+c,y);ctx.lineTo(x+w-c,y);ctx.lineTo(x+w,y+c);ctx.lineTo(x+w,y+h-c)
    ctx.lineTo(x+w-c,y+h);ctx.lineTo(x+c,y+h);ctx.lineTo(x,y+h-c);ctx.lineTo(x,y+c);ctx.closePath()
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.lineWidth=2;ctx.strokeStyle=stroke;ctx.stroke()}
  }
  u.line=(x,y,x2,y2,c,lw=2)=>{
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.lineWidth=lw;ctx.strokeStyle=c;ctx.stroke()
  }
  function setFont(size,bold){
    lastFont=(bold&&font==='sans-serif'?'bold ':'')+Math.round(size)+'px '+font
    ctx.font=lastFont
  }
  function measure(s){
    const key=lastFont+'|'+s
    if(widths.has(key))return widths.get(key)
    const w=ctx.measureText(s).width
    if(widths.size>3500)widths.clear()
    widths.set(key,w);return w
  }
  u.text=(str,x,y,size=22,color='#fff2ce',align='left',bold=false,max)=>{
    const s=plain(str)
    if(!s)return
    setFont(size,bold)
    if(max&&measure(s)>max)setFont(Math.floor(size*max/measure(s)),bold)
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(s,x,y)
  }
  u.lines=(str,w,size)=>{
    setFont(size,false)
    const out=[]
    for(const para of plain(str).split('\n')){
      let line='',used=0
      for(const ch of para.match(/[+-]?[0-9]+(?:[.][0-9]+)?[%％]?|./gu)||[]){
        const cw=measure(ch)
        if(line&&used+cw>w&&!/^[，、。！？）】]/.test(ch)){out.push(line);line='';used=0}
        line+=ch;used+=cw
      }
      out.push(line)
    }
    return out
  }
  u.wrap=(str,x,y,w,size=20,color='#eadfc9',lh=26,max=3)=>{
    const list=u.lines(str,w,size)
    list.slice(0,max).forEach((s,i)=>{
      u.text(i===max-1&&list.length>max?s.slice(0,-1)+'…':s,x,y,size,color,'left',false,w);y+=lh
    })
    return y
  }
  function region(x,y,w,h,fn,drag){
    if(!group&&x===0&&y===0&&w===1280&&h===720)({x,y,w,h}=u.view)
    if(group){x=x*group.sx+group.x;y=y*group.sy+group.y;w*=group.sx;h*=group.sy}
    regions.push({x,y,w,h,fn,drag,group})
  }
  u.hit=(x,y,w,h,fn)=>region(x,y,w,h,fn)
  u.drag=(x,y,w,h,drag)=>region(x,y,w,h,null,drag)
  u.block=()=>{regions=[]}
  u.begin=t=>{u.block();u.trim();now=t}
  u.btn=(label,x,y,w,h,fn,style='normal',size=22)=>{
    const [bg,line,fg]=palettes[fn?style:'muted']||palettes.normal
    const active=!!down&&down.x===(group?x*group.sx+group.x:x)&&down.y===(group?y*group.sy+group.y:y)&&down.w===(group?w*group.sx:w)
    u.panel(x,y,w,h,bg,active?'#fff3cc':line,Math.min(8,h*.14))
    u.line(x+8,y+3,x+w-8,y+3,'rgba(255,255,255,.13)',2)
    u.line(x+8,y+h-3,x+w-8,y+h-3,'rgba(0,0,0,.24)',3)
    u.text(label,x+w/2,y+h/2+(active?2:0),size,fg,'center',true,w-14)
    u.hit(x,y,w,h,fn)
  }
  function inside(r,x,y){return x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h}
  u.input=(type,x,y)=>{
    if(type==='start'){
      if(down)return
      for(let i=regions.length-1;i>=0;i--)if(inside(regions[i],x,y)){down=regions[i];break}
    }
    const item=down
    if(!item)return
    if(type==='end'||type==='cancel')down=null
    if(item.drag){
      const g=item.group
      if(item.drag[type])item.drag[type](g?(x-g.x)/g.sx:x,g?(y-g.y)/g.sy:y)
    }else if(type==='end'&&item.fn&&inside(item,x,y)){
      const g=item.group
      item.fn(g?(x-g.x)/g.sx:x,g?(y-g.y)/g.sy:y)
    }
  }
  require('./pixel')(u,wx,G)
  u.rich=require('./rich')(u,measure,setFont,plain)
  return u
}
