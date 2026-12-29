'use strict'

// 部分手机的 2D 上下文会接受 imageSmoothingEnabled=false，却仍把相邻
// 像素混在一起。只放大像素图，普通立绘、文字和渐变继续走原来的画布。
module.exports=function nearest(u){
  const ids=new WeakMap(),frames=new Map(),tiles=new Map()
  let serial=0,scratch=null,frameBytes=0,tileBytes=0,disabled=false
  // 只在需要读回的离屏缓冲上请求这个选项，主屏和纯绘制画布保持默认。
  function reader(canvas){
    try{
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      if(ctx)return ctx
    }catch(_){}
    return canvas.getContext('2d')
  }
  function id(image){
    if(!ids.has(image))ids.set(image,++serial)
    return ids.get(image)
  }
  function touch(cache,key){
    const value=cache.get(key)
    if(value){cache.delete(key);cache.set(key,value)}
    return value
  }
  function words(image){
    const data=image.data
    if(!data.buffer||data.BYTES_PER_ELEMENT!==1)throw Error('缺少 RGBA 字节视图')
    return new Uint32Array(data.buffer,data.byteOffset,data.length/4)
  }
  function read(image,sx,sy,w,h,version){
    // 卡面含实时天气和特效，只在重绘时取当前内容。静态图集按帧缓存，
    // 不整张展开几十帧的攻击图集，也不持有原图引用。
    if(version!=null)return words(image.getContext('2d').getImageData(sx,sy,w,h))
    const key=[id(image),sx,sy,w,h].join('/')
    let src=touch(frames,key)
    if(src)return src
    if(!scratch)scratch=u.canvas(w,h)
    if(scratch.width<w)scratch.width=w
    if(scratch.height<h)scratch.height=h
    const ctx=reader(scratch)
    ctx.clearRect(0,0,w,h)
    ctx.drawImage(image,sx,sy,w,h,0,0,w,h)
    src=words(ctx.getImageData(0,0,w,h))
    frames.set(key,src);frameBytes+=src.byteLength
    while(frameBytes>2*1024*1024||frames.size>160){
      const k=frames.keys().next().value
      frameBytes-=frames.get(k).byteLength;frames.delete(k)
    }
    return src
  }
  function indices(from,to){
    const map=new Uint16Array(to)
    for(let i=0;i<to;i++)map[i]=Math.floor((i+.5)*from/to)
    return map
  }
  function expand(src,w,tile){
    const {xs,ys,pixels}=tile,dst=words(pixels),stride=xs.length
    for(let y=0;y<ys.length;y++){
      const start=y*stride
      if(y&&ys[y]===ys[y-1]){
        dst.copyWithin(start,start-stride,start)
      }else{
        const row=ys[y]*w
        for(let x=0;x<stride;x++)dst[start+x]=src[row+xs[x]]
      }
    }
    tile.ctx.putImageData(pixels,0,0)
  }
  function tileFor(key,w,h,tw,th){
    let tile=touch(tiles,key)
    if(tile)return tile
    // 同一角色同一尺寸的所有动画帧共用一张画布及一个 ImageData。
    // 二者合并计算，最多 12 MiB，旋转窗口和放大动画也受此限制。
    const bytes=tw*th*8
    let reuse
    while(tiles.size&&(tileBytes+bytes>12*1024*1024||tiles.size>=28)){
      const k=tiles.keys().next().value,old=tiles.get(k)
      tiles.delete(k);tileBytes-=old.bytes
      if(old.cv.width===tw&&old.cv.height===th)reuse=old
    }
    const cv=reuse?reuse.cv:u.canvas(tw,th),ctx=cv.getContext('2d')
    let pixels=reuse&&reuse.pixels
    if(!pixels&&ctx.createImageData){
      try{pixels=ctx.createImageData(tw,th)}catch(_){}
    }
    if(!pixels||!pixels.data)pixels=ctx.getImageData(0,0,tw,th)
    tile={cv,ctx,pixels,bytes,xs:indices(w,tw),ys:indices(h,th)}
    tiles.set(key,tile);tileBytes+=bytes
    return tile
  }
  function release(){
    frames.clear();tiles.clear();scratch=null;tileBytes=frameBytes=0;disabled=false
  }
  function draw(ctx,image,sx,sy,w,h,x,y,dw,dh,hint=1,version,screenAligned=false){
    const native=()=>ctx.drawImage(image,sx,sy,w,h,x,y,dw,dh)
    if(disabled||!w||!h||!dw||!dh)return native()
    let matrix
    if(ctx.getTransform){
      try{matrix=ctx.getTransform()}catch(_){}
    }
    if(screenAligned&&ctx===u.ctx&&(!matrix||!Number.isFinite(matrix.a))){
      // 部分真机没有 getTransform。图鉴大图与战斗手牌处于舞台坐标，直接恢复设备像素矩阵。
      const {scale,dx,dy}=u.view
      matrix={a:scale,b:0,c:0,d:scale,e:dx,f:dy}
    }
    const axis=matrix&&matrix.b===0&&matrix.c===0&&matrix.a&&matrix.d&&
      Number.isFinite(matrix.e)&&Number.isFinite(matrix.f)
    const scale=(ctx===u.ctx?(u.pixelScale||1):1)*hint
    const tw=Math.round(dw*(axis?Math.abs(matrix.a):scale))
    const th=Math.round(dh*(axis?Math.abs(matrix.d):scale))
    if(!(tw>0&&th>0)||tw*th>1400000||tw*th<=w*h)return native()
    let tile
    try{
      tile=tileFor([id(image),w,h,tw,th].join('/'),w,h,tw,th)
      if(tile.sx!==sx||tile.sy!==sy||tile.version!==version){
        expand(read(image,sx,sy,w,h,version),w,tile)
        tile.sx=sx;tile.sy=sy;tile.version=version
      }
    }catch(error){
      release();disabled=true
      console.warn('当前设备无法读写像素，改用画布直接渲染',error)
      return native()
    }
    // 有矩阵时在设备整像素坐标 1:1 贴回，保留裁切、镜像和透明度。
    // 无矩阵或有旋转时仍使用预放大的图，沿用调用处的变换。
    if(!axis)return ctx.drawImage(tile.cv,x,y,dw,dh)
    ctx.save()
    try{
      ctx.setTransform(Math.sign(matrix.a),0,0,Math.sign(matrix.d),
        Math.round(matrix.a*x+matrix.e),Math.round(matrix.d*y+matrix.f))
      ctx.drawImage(tile.cv,0,0)
    }finally{ctx.restore()}
  }
  draw.reader=reader
  draw.release=release
  return draw
}
