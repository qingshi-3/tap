'use strict'
// 直接启动构建包 game.js，模拟微信窗口、生命周期和分包失败，不连接平台。
const assert=require('node:assert/strict')
const canvas=require('@napi-rs/canvas').createCanvas(1,1)
const storage={},calls=[],events={},loads=[]
let initial=true,frame,clock=20000,failed=false
const win={windowWidth:844,windowHeight:390,pixelRatio:3,safeArea:{left:47,top:0,right:797,bottom:369}}
Date.now=()=>clock
global.requestAnimationFrame=fn=>{frame=fn}
global.wx={
  createCanvas:()=>{if(initial){initial=false;return canvas}return require('@napi-rs/canvas').createCanvas(1,1)},
  getWindowInfo:()=>win,
  getMenuButtonBoundingClientRect:()=>({left:746,right:833,top:6,bottom:38}),
  getStorageSync:k=>storage[k],setStorageSync(k,v){storage[k]=v},
  createImage:()=>({}),
  createInnerAudioContext:()=>({play(){calls.push('play')},pause(){calls.push('pause')},destroy(){},stop(){}}),
  loadSubpackage({name,success,fail}){
    loads.push(name)
    if(!failed&&name==='actors'){failed=true;fail('测试中断')}
    else success()
  }
}
for(const key of ['TouchStart','TouchMove','TouchCancel','TouchEnd','Show','Hide','WindowResize','MemoryWarning']){
  wx['on'+key]=fn=>{events[key]=fn}
}
function tick(){clock+=100;frame()}
function tap(x,y){
  const scale=390/720
  const point={identifier:0,clientX:422-640*scale+x*scale,clientY:y*scale}
  for(const t of ['TouchStart','TouchEnd'])events[t]({changedTouches:[point]})
  tick()
}
const warn=console.warn,notices=[]
console.warn=m=>notices.push(m)
require('./project/game')
tick()
tap(640,400)
assert.deepEqual(loads,['world','actors','actors','sound'])
tap(250,400)
tap(1180,52)
tap(320,650)
const read=()=>require('./project/save').read(wx)
assert.equal(read().active,null)
tap(320,650)
tick()
assert.equal(read().state.route,'battle')
const id=read().active.run.hero.id
events.Hide();events.Show();tick()
assert.ok(calls.includes('pause')&&calls.includes('play'))
events.MemoryWarning()
Object.assign(win,{windowWidth:1024,windowHeight:768,pixelRatio:2,safeArea:null})
events.WindowResize();tick()
assert.equal(read().active.run.hero.id,id)
const snap=storage['queen.expedition.v1']
storage['queen.expedition.v1']='.'
assert.ok(read().restored)
storage['queen.expedition.v1']=snap
console.warn=warn
assert.equal(notices.length,2)
console.log('入口分包重试、横屏点按出征、切后台、窗口变化与损坏存档备份检查通过')
