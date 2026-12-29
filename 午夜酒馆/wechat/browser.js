'use strict'
const screenCanvas=document.querySelector('canvas'),cache={}
function require(id){
  if(cache[id])return cache[id].exports
  const module=cache[id]={exports:{}}
  sources[id](module,require);return module.exports
}
function resource(el){
  Object.defineProperty(el,'src',{set(src){el.setAttribute('src','../project/'+src)}})
  return el
}
const listen=event=>fn=>screenCanvas.addEventListener(event,e=>{
  if(event==='pointerdown')screenCanvas.setPointerCapture(e.pointerId)
  fn({changedTouches:[{clientX:e.clientX,clientY:e.clientY,identifier:e.pointerId}]})
})
let first=true
const wx={
  loadFont:()=> 'ExpeditionPixel',
  createCanvas:()=>{if(first){first=false;return screenCanvas}return document.createElement('canvas')},createImage:()=>resource(new Image()),
  getWindowInfo:()=>({windowWidth:innerWidth,windowHeight:innerHeight,pixelRatio:devicePixelRatio}),
  getStorageSync:key=>localStorage.getItem(key),setStorageSync:(k,v)=>localStorage.setItem(k,v),
  removeStorageSync:k=>localStorage.removeItem(k),
  showModal(opts){opts.success({confirm:window.confirm(opts.content)})},
  loadSubpackage({success}){success()},
  onTouchStart:listen('pointerdown'),onTouchEnd:listen('pointerup'),
  onTouchMove:listen('pointermove'),onTouchCancel:listen('pointercancel'),
  onHide(fn){document.addEventListener('visibilitychange',()=>{if(document.hidden)fn()})},
  onShow(fn){document.addEventListener('visibilitychange',()=>{if(!document.hidden)fn()})},
  onWindowResize(fn){window.addEventListener('resize',fn)},
  createInnerAudioContext(){
    const el=resource(new Audio())
    const play=el.play.bind(el)
    let waiting=false
    el.play=()=>{waiting=true;play().then(()=>{waiting=false}).catch(()=>{
      if(waiting&&el.loop)screenCanvas.addEventListener('pointerdown',()=>{if(waiting)el.play()},{once:true})
    })}
    el.stop=()=>{waiting=false;el.pause();el.currentTime=0}
    el.destroy=()=>{el.stop();el.removeAttribute('src')}
    return el
  }
}
document.fonts.load('24px ExpeditionPixel').catch(()=>{}).then(()=>require('./game'))
