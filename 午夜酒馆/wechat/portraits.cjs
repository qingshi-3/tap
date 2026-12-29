'use strict'
// 旧存档里也有 .webp 地址。保留逻辑键，只给微信图片解码器传 JPEG 和 PNG。
// 连续色立绘直接使用工程的原尺寸 JPEG，成长页额外保存透明度，不复制十张大图。
const fs=require('node:fs'),path=require('node:path')
const sharp=require('sharp')
module.exports=async function portraits({root,assets,out,file,paths}){
  const fallbacks={},cutouts={}
  const source=path.join(root,'角色立绘/基础16人/main_10')
  // 透明图在 896×1200 原立绘中的起点。尤莉的透明图来自早期构图，单独保留。
  const offset={hero_01:[56,55],hero_05:[0,81],hero_10:[0,41]}
  for(const key of Object.keys(paths)){
    if(!/^assets\/heroes\/[^/]+\.(webp|jpg)$/.test(key))continue
    const id=path.parse(key).name
    const jpg='assets/heroes/'+id+'.jpg'
    const src=key===jpg?path.join(assets,key.slice(7)):path.join(source,id+'.jpg')
    const bytes=fs.readFileSync(src)
    const {width,height,format}=await sharp(bytes).metadata()
    if(width!==896||height!==1200||format!=='jpeg')throw Error('请核对主将立绘 '+id)
    // 四张超大 JPEG 保留原像素尺寸，其余主图原样复制。
    const main=bytes.length>600000?await sharp(bytes).jpeg({quality:96,mozjpeg:true,chromaSubsampling:'4:2:0'}).toBuffer():bytes
    file('actors/'+jpg,main)
    paths[jpg]=paths[key]='actors/'+jpg
    // 仅在大图多次读取失败时使用，放入另一分包，避免依赖同一文件。
    const backup='world/standby/'+id+'.jpg'
    file(backup,await sharp(bytes).resize(336,450).jpeg({quality:88,mozjpeg:true}).toBuffer())
    fallbacks[paths[key]]=backup
    if(!id.startsWith('hero_'))continue
    const transparent='assets/heroes/cutout/'+id+'.webp'
    const input=path.join(assets,transparent.slice(7))
    const {data,info}=await sharp(input).extractChannel('alpha').raw().toBuffer({resolveWithObject:true})
    const [x,y]=offset[id]||[0,0]
    if(x+info.width>width||y+info.height>height)throw Error('透明图坐标超出主将立绘 '+id)
    const alpha=Buffer.alloc(data.length*4)
    for(let i=0;i<data.length;i++)alpha[4*i+3]=data[i]
    const mask='assets/heroes/cutout/'+id+'.png'
    const pixels=sharp(alpha,{raw:{width:info.width,height:info.height,channels:4}})
    const indexed=await pixels.clone().png({palette:true,quality:100,effort:9,dither:0,compressionLevel:9}).toBuffer()
    // 仅在解码后每一个透明度数值仍相同时采用索引色。
    const exact=(await sharp(indexed).extractChannel('alpha').raw().toBuffer()).equals(data)
    file('actors/'+mask,exact?indexed:await pixels.png({compressionLevel:9}).toBuffer())
    paths[mask]='actors/'+mask
    let rgb=jpg
    if(id==='hero_06'){
      rgb='assets/heroes/cutout/'+id+'.jpg'
      file('actors/'+rgb,await sharp(input).removeAlpha().jpeg({quality:95,mozjpeg:true}).toBuffer())
      paths[rgb]='actors/'+rgb
    }
    paths[transparent]=paths[rgb]
    cutouts[transparent]={rgb,mask,x,y}
  }
  if(Object.keys(fallbacks).length!==12||Object.keys(cutouts).length!==10)throw Error('主将图片数量有变化，请复核')
  // 只移除旧版构建复制的 WebP，保留原作与手工修改的文件。
  for(const key of Object.keys(paths).filter(k=>k.endsWith('.webp'))){
    const f=path.join(out,'actors',key)
    if(fs.existsSync(f)&&fs.readFileSync(f).equals(fs.readFileSync(path.join(assets,key.slice(7)))))fs.unlinkSync(f)
  }
  return {fallbacks,cutouts}
}
