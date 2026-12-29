'use strict'
// 原版绘制代码以离屏 Canvas 接替网页节点，屏幕画布始终只有一张。
module.exports=function install(u,wx,G){
  const g=u.ctx, entries=new Map(),borders=new Map()
  u.canvas=(width=1,height=1)=>{
    const canvas=wx.createCanvas()
    canvas.width=width;canvas.height=height
    return canvas
  }
  u.drawPixels=require('./nearest')(u)
  const MT=require('./art')(G,u.canvas,u.drawPixels)
  const {FrostArt,AttackMotion,HeroActors,HeroChoreography,PixelFX,AceArt}=MT
  Object.assign(u,{AtlasScene:MT.AtlasScene,FrostScene:MT.FrostScene,AttackMotion,HeroActors,HeroChoreography,PixelFX,AceArt})
  const kit={
    frame(clip,ms=0){
      const {cols,count,width,height}=clip,index=Math.floor(ms/clip.ms)%count
      return {index,width,height,sx:index%cols*width,sy:Math.floor(index/cols)*height}
    }
  }
  u.map=wave=>{
    const scene=u.run&&u.run.waveScene
    if(scene&&scene.wave===wave){
      if(Number.isInteger(scene.mapNumber)&&MT.BATTLE_MAPS[scene.mapNumber-1])return scene.mapNumber
      const index=MT.BATTLE_MAPS.findIndex(m=>m.id===scene.mapId)
      if(index>=0)return index+1
    }
    return (Math.max(1,wave||1)-1)%MT.BATTLE_MAPS.length+1
  }
  // H5 让每张底图的桥面都对齐 416px。保留每章场景，在酒馆与战斗间连续。
  u.floor=()=>416
  u.enter=(a,t)=>{
    u.time=t
    u.run=a.sim&&a.sim.run
    if(!u.run||a.scene==='home'||a.scene==='camp')return
    // 胜利的数值已写入下一章时，仍需在本章场景播完击杀和进化。
    const wave=a.sim.battle?a.sim.battle.wave:u.run.wave
    if(!u.run.waveScene||u.run.waveScene.wave!==wave){
      const scene=MT.pickWaveScene(wave,Math.ceil(wave/3),u.run.waveScene)
      scene.mapNumber=MT.BATTLE_MAPS.findIndex(m=>m.id===scene.mapId)+1
      u.run.waveScene=scene
    }
  }
  u.bg=(wave=1)=>{
    const cfg=MT.BATTLE_MAPS[u.map(wave)-1],im=u.image(cfg.src)
    if(!im)return false
    g.save();g.imageSmoothingEnabled=false
    u.panorama(416,()=>{
      MT.drawBattleMapAligned(g,cfg,im,1280,720,416)
      const scene=u.run&&u.run.waveScene
      if(scene&&scene.wave===wave)MT.renderPixelWeather(g,scene.weather,u.time*.001,1280,416,{biome:cfg.biome})
    })
    g.restore();return true
  }
  u.stat=(type,x,y,size=20)=>{
    g.save();g.translate(Math.round(x-size/2),Math.round(y-size/2));g.scale(size/16,size/16)
    MT.drawPixelGlyph(g,type==='def'?'shield':type,0,0,2);g.restore()
  }
  u.coin=(x,y,size)=>u.stat('gold',x,y,size)
  function sprite(id,mode='idle'){
    const clip=u.units[id]&&u.units[id][mode],img=clip&&u.image(clip.path)
    return img&&{clip,img,kit}
  }
  u.cardArt=(h,x,y,w,height,t,look='portrait',attackProgress)=>{
    const id=h.tplId||h.id,meta=FrostArt.template(id)
    if(!meta||!meta.theme||!meta.unitId&&!meta.icon){
      u.rect(x,y,w,height,'#131321','#60577f')
      if(h.unitId)u.unit(h.unitId,x+w/2,y+height*.79,height*.55,'idle',false,t,1,w*.88)
      else if(h.icon)u.img(h.icon,x+w*.17,y+height*.2,w*.66,height*.55,'contain')
      return
    }
    const hand=look==='hand',tier=h.tier||meta.tier,rank=FrostArt.rank(tier)
    // 同原版卡面 ResizeObserver，按实际卡槽的宽高比绘制精灵。
    const artH=hand?176:look==='hero'?260:204,artW=Math.round(artH*w/height)
    const inscribed=!!(h.weaponRune||h.soulSeal),key=[look,id,tier,+inscribed,artW].join('.')
    let e=entries.get(key)
    if(!e){
      const el=u.canvas(artW,artH)
      const pad=rank===2&&meta.unitId&&!hand?5:0
      if(!borders.has(rank)){
        const cv=u.canvas(216,274)
        FrostArt.frame(cv,tier);borders.set(rank,cv)
      }
      const metal=borders.get(rank),foil=u.drawPixels.reader(u.canvas(216+pad*2,274))
      foil.drawImage(metal,pad,0)
      e={id,look,el,g:u.drawPixels.reader(el),metal,foil,rank,pad,inscribed,offset:MT.FrostScene.seeded(id)(100)/100}
    }
    entries.delete(key);entries.set(key,e)
    if(entries.size>26)entries.delete(entries.keys().next().value)
    const stamp=Math.floor(t/80)
    if(e.tick!==stamp||!e.dc){
      const icon=meta.icon&&u.image(meta.icon)
      e.dc=meta.unitId?sprite(meta.unitId):icon&&{item:true,img:icon}
      e.attack=attackProgress!=null?sprite(meta.unitId,'attack'):null
      e.attackAt=attackProgress!=null?stamp*80-1450*attackProgress:null
      FrostArt.paint(e,stamp*80)
      e.tick=stamp
      e.version=(e.version||0)+1
    }
    g.save();g.imageSmoothingEnabled=false
    u.drawPixels(g,e.el,0,0,artW,artH,x,y,w,height,1,e.version,hand||look==='hero')
    const bleed=e.pad*w/216
    // 金属边框独立于人物。仅大图放大边框，避免给所有手牌重复读回描边。
    const frame=e.foil.canvas
    if(look==='hero'&&(u.pixelScale||1)<=1.70)u.drawPixels(g,frame,0,0,frame.width,frame.height,x-bleed,y,w+2*bleed,height,1,e.version,true)
    else g.drawImage(frame,x-bleed,y,w+2*bleed,height)
    g.restore()
  }
  u.victory=(run,x,y,size)=>{
    if(!u.sunrise){u.sunrise=u.canvas(320,320);MT.sky(u.sunrise.getContext('2d'))}
    g.save();g.translate(x,y);g.scale(size/320,size/320);g.imageSmoothingEnabled=false;g.drawImage(u.sunrise,0,0)
    const ids=Array.from(new Set(run.roster.slice().sort((a,b)=>b.atk-a.atk).map(c=>c.unitId)))
    for(const i of [4,5,2,3,0,1]){
      const dc=sprite(ids[i])
      if(!dc)continue
      const [cx,cy,w,h]=[[82,231,66,70],[238,231,66,70],[34,222,52,56],[286,222,52,56],[112,211,49,52],[208,211,49,52]][i]
      g.fillStyle='#060512aa';g.fillRect(cx-w*.32,cy-2,w*.64,4)
      AceArt.drawUnit(g,dc,kit.frame(dc.clip),cx,cy,w,h,cx>160)
    }
    const image=u.image('assets/heroes/cast/'+run.hero.id+'.png')
    if(image){g.translate(160,241);HeroActors.drawFrame(g,{image,count:image.width/288},0)}
    g.restore()
  }
  u.releaseArt=()=>{entries.clear();u.drawPixels.release()}
}
