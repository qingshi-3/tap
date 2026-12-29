'use strict'
// 与 js/sceneTransition.js 共用原始帧序。每行四帧，每帧 320×180。
const clips={
  iris:  {sheet:'iris',        ms:600,count:20,mid:10},
  sortie:{sheet:'slash-wipe',  ms:550,count:20,mid:8},
  shop:  {sheet:'diamond-wipe',ms:450,count:16,mid:7},
  battle:{sheet:'slash-wipe',  ms:400,count:20,mid:8},
  boss:  {sheet:'slash-wipe',  ms:900,count:20,mid:8}
}
const headroom={
  b_manaman:-86,b_protector:34,b_skyfall:-86,b_decepticle:-56,b_wolfpunch:-42,
  b_antiswarm:-44,b_taskmaster:-44,b_boreal:-22,b_shinkage:-20,
  b_vampire:36,b_gol:38,b_unhallowed:34,b_umbra:24,b_invader:24
}
const clamp=n=>Math.min(1,Math.max(0,n))
const path=sheet=>'assets/vfx/transitions/'+sheet+'.png'
const duration=kind=>clips[kind].ms
function midpoint(kind){
  const {ms,count,mid}=clips[kind]
  return kind==='boss'?ms*.24:ms*mid/count
}
function frameIndex(kind,t){
  const {count}=clips[kind]
  // 首领横幅展开期间停在第一帧完全遮挡的斩击上。
  const p=kind!=='boss'?t:t<.24?t/.24*.4:t<.65?.4:.4+(t-.65)/.35*.6
  return Math.min(count-1,Math.floor(p*count))
}

module.exports=function transition(u){
  const c=u.ctx
  function idle(boss){
    const unit=u.units&&(u.units[boss.unitId]||u.units[boss.stand])
    return unit&&unit.idle
  }
  function preload(kind,boss){
    if(boss){
      const clip=idle(boss)
      if(clip)u.image(clip.path)
    }
    if(kind)return !!u.image(path(clips[kind].sheet))
    let ready=true
    for(const sheet of new Set(Object.values(clips).map(k=>k.sheet))){
      if(!u.image(path(sheet)))ready=false
    }
    return ready
  }
  function banner(t,boss){
    const entry=1-(1-clamp((t-.18)/.16))**3,fade=1-clamp((t-.65)/.09)
    if(!entry||!fade)return
    // 文字和立绘保持舞台坐标，斜边延伸至真实屏幕两端。
    const v=u.view,x0=v.x-1,x1=v.x+v.w+1,y0=420-x0*3/32,y1=420-x1*3/32
    const spread=136*entry*fade
    c.globalAlpha=entry*fade
    c.beginPath()
    c.moveTo(x0,y0-spread);c.lineTo(x1,y1-spread)
    c.lineTo(x1,y1+spread);c.lineTo(x0,y0+spread);c.clip()
    const bg=c.createLinearGradient(0,400,1280,280)
    ;['#100e19','#381522','#711f2b','#a34029','#170f1b'].forEach((s,i)=>bg.addColorStop(i/4,s))
    c.fillStyle=bg;c.fillRect(x0,v.y,x1-x0,v.h)
    for(let j=0;j<Math.ceil(42*v.w/1280);j++){
      c.fillStyle=j%3?'rgba(255,217,138,.153)':'rgba(36,15,34,.50)'
      const x=(j*277+Math.floor(t*150)*4)%(v.w+360)+v.x-360
      const y=225+j*63%260-x*.094
      c.fillRect(x,Math.floor(y/4)*4,16+j*43%290,j%7===0?6:2)
    }
    const clip=idle(boss),im=clip&&u.image(clip.path)
    if(im){
      const {width,height,cols,ms,count}=clip
      const frame=Math.floor(t*900/ms)%count,k=Math.min(548/width,482/height)
      const w=Math.round(width*k),h=Math.round(height*k)
      const top=Math.max(165,345-h/2)+(headroom[boss.id]||0)
      c.save()
      try{
        c.translate(Math.round(1155-entry*185-t*60+w/2),Math.round(top));c.scale(-1,1)
        u.drawPixels(c,im,frame%cols*width,Math.floor(frame/cols)*height,width,height,0,0,w,h)
      }finally{c.restore()}
    }
    c.fillStyle='#150b16';c.globalAlpha*=.24
    c.fillRect(x0,v.y,x1-x0,v.h);c.globalAlpha=entry*fade
    for(const side of [-1,1]){
      c.beginPath();c.moveTo(x0,y0+side*(spread-3));c.lineTo(x1,y1+side*(spread-3))
      c.lineWidth=4;c.strokeStyle='#f1b96e';c.stroke()
    }
    const left=(im?282:470)-(1-entry)*160+Math.round(t*24)
    const chapter=boss.chapter||boss.wave||1
    const label=/^第/.test(chapter)?chapter:'第'+('一二三四五六七八'[chapter-1]||chapter)+'章 · 首领'
    c.textAlign='left';c.textBaseline='alphabetic'
    c.font='36px '+u.font;c.fillStyle='#ffce83';c.fillText(label,left+3,333)
    c.font='84px '+u.font;c.fillStyle='#200e1a';c.fillText(boss.name,left+5,435,365)
    c.fillStyle='#fff3d5';c.fillText(boss.name,left,428,365)
  }
  function paint(kind,elapsedMs,boss){
    const {sheet,ms,mid}=clips[kind],t=clamp(elapsedMs/ms)
    if(t>=1)return
    const image=u.image(path(sheet)),i=frameIndex(kind,t),v=u.view
    c.save()
    try{
      c.imageSmoothingEnabled=false
      // 素材尚未解码时用暗场过渡。切换帧补齐滤镜可能漏出的屏幕最边缘。
      if(!image||i===mid){
        const cut=midpoint(kind)
        c.globalAlpha=i===mid?1:clamp(Math.min(elapsedMs/cut,(ms-elapsedMs)/(ms-cut)))
        c.fillStyle='#100e19';c.fillRect(v.x-1,v.y-1,v.w+2,v.h+2)
      }
      c.globalAlpha=1
      if(image){
        const z=Math.max(v.w/320,v.h/180),w=z*320,h=z*180
        c.drawImage(image,i%4*320,Math.floor(i/4)*180,320,180,
          v.x+(v.w-w)/2,v.y+(v.h-h)/2,w,h)
      }
      if(kind==='boss'&&boss)banner(t,boss)
    }finally{c.restore()}
  }
  return {preload,paint,duration,midpoint}
}
module.exports.clips=clips
module.exports.path=path
