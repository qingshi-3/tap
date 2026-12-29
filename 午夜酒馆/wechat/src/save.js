'use strict'
// 牌堆、手牌、编队共享同一队员对象。使用索引表保留这些引用，避免读档后永久成长丢失。
function encode(value){
  const nodes=[], ids=new Map()
  function visit(v){
    if(v===null||typeof v!=='object')return v
    if(ids.has(v))return [ids.get(v)]
    const index=nodes.length,obj=Array.isArray(v)?[]:{}
    ids.set(v,index);nodes.push(obj)
    for(const key of Object.keys(v)) if(typeof v[key]!=='function')obj[key]=visit(v[key])
    return [index]
  }
  visit(value)
  return JSON.stringify({version:1,nodes})
}
function decode(raw){
  const {version,nodes}=JSON.parse(raw)
  if(version!==1||!Array.isArray(nodes)||!nodes.length)throw Error('存档版本异常')
  for(const obj of nodes){
    for(const key of Object.keys(obj)){
      const ptr=obj[key]
      if(!Array.isArray(ptr))continue
      if(ptr.length!==1||!nodes[ptr[0]])throw Error('存档索引异常')
      obj[key]=nodes[ptr[0]]
    }
  }
  return nodes[0]
}
const KEY='queen.expedition.v1'

const BACKUP=KEY+'.previous'
function parse(raw){
  const data=decode(raw)
  if(!data.meta||!data.state)throw Error('存档缺少数据')
  return data
}
module.exports={
  read(wx){
    const raw=wx.getStorageSync(KEY)
    if(raw)try{return Object.assign(parse(raw),{savedRaw:raw})}catch(e){console.warn(e)}
    const backup=wx.getStorageSync(BACKUP)
    if(backup)return Object.assign(parse(backup),{restored:true})
    if(raw)throw Error('存档损坏')
    return {}
  },
  reset(wx){
    for(const key of [KEY,BACKUP]){
      const raw=wx.getStorageSync(key)
      if(raw)wx.setStorageSync(key+'.damaged',raw)
      wx.removeStorageSync(key)
    }
  },
  write(wx,a){
    const s=a.sim
    const raw=encode({state:a.state,meta:a.meta.data,active:s?{run:s.run,cfg:s.cfg,battle:s.battle,shop:s.shop,waveStat:s.waveStat,waveStats:s.waveStats}:null})
    if(raw===a.savedRaw)return
    if(a.savedRaw)wx.setStorageSync(BACKUP,a.savedRaw)
    wx.setStorageSync(KEY,raw)
    a.savedRaw=raw
  }
}
