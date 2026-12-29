'use strict'
const path=require('node:path')
const sharp=require('sharp')
const transition=require('./src/transition')

// 保留原始像素尺寸。光圈与斩击用无损 PNG，体积较大的菱形转场用索引 PNG。
module.exports=async function transitionAssets({root,file,paths}){
  let total=0
  const done=new Set()
  for(const {sheet,count,mid} of Object.values(transition.clips)){
    if(done.has(sheet))continue
    done.add(sheet)
    const key=transition.path(sheet)
    const src=path.join(root,key.replace(/\.png$/,'.webp'))
    const options=sheet==='diamond-wipe'?{palette:true,dither:0,effort:8}:{}
    const bytes=await sharp(src).png({...options,compressionLevel:9}).toBuffer()
    // 检查最终解码结果，避免调色板量化使换景帧出现半透明孔洞。
    const {data,info}=await sharp(bytes).ensureAlpha().extractChannel('alpha').raw().toBuffer({resolveWithObject:true})
    if(info.width!==1280||info.height!==count/4*180)throw Error('请核对转场图集尺寸 '+sheet)
    for(let y=0;y<180;y++){
      const from=(Math.floor(mid/4)*180+y)*info.width+mid%4*320
      for(let x=0;x<320;x++)if(data[from+x]!==255)throw Error('转场换景帧未完全遮挡 '+sheet)
    }
    paths[key]='world/'+key
    file(paths[key],bytes)
    total+=bytes.length
  }
  return total
}
