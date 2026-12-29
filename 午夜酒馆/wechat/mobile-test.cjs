'use strict'
// 模拟 874×402 / DPR 3 的微信窗口。用构建入口、原图解码和实际触摸分发，禁止 WebP。
// 此测试只运行在 Node，设备的 GPU、系统叠层和真实微信图片解码仍需真机验收。
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs')
const {createCanvas,Image,GlobalFonts}=require('@napi-rs/canvas')
const media=require('./project/media')
const folder=path.join(__dirname,'project'),qa=path.join(__dirname,'qa')
fs.mkdirSync(qa,{recursive:true})
GlobalFonts.registerFromPath(path.join(folder,'world/expedition.ttf'),'ExpeditionPixel')
const store={},pending=[],events={},rejected=[],attempts=new Map(),fail=new Set(),issues=[]
let forceSmooth=false,main,frame,app,kit,now=45000
const native=console.error
console.error=(...v)=>{issues.push(v);native(...v)}
Date.now=()=>now
global.requestAnimationFrame=fn=>{frame=fn}
function capture(name,observe){
  const factory=require(name)
  require.cache[require.resolve(name)].exports=function(...args){const val=factory(...args);observe(val);return val}
}
capture('./project/app',a=>{app=a})
capture('./project/ui',u=>{kit=u})
const win={windowWidth:874,windowHeight:402,pixelRatio:3,safeArea:{left:62,right:812,top:0,bottom:382}}
global.wx={
  createCanvas(){
    const canvas=createCanvas(1,1),ctx=canvas.getContext('2d'),drawImage=ctx.drawImage.bind(ctx)
    ctx.drawImage=(img,...args)=>{
      if(forceSmooth)ctx.imageSmoothingEnabled=true
      return drawImage(img.raw||img,...args)
    }
    if(!main)main=canvas
    return canvas
  },
  createImage(){
    const im=new Image()
    return new Proxy(im,{
      get(obj,key){return key==='raw'?obj:obj[key]},
      set(obj,key,v){
        if(key!=='src'){obj[key]=v;return true}
        attempts.set(v,(attempts.get(v)||0)+1)
        if(/\.webp($|\?)/i.test(v)||fail.has(v)){rejected.push(v);obj.onerror();return true}
        const onload=obj.onload
        pending.push(new Promise((ok,no)=>{
          obj.onload=()=>{onload();ok()}
          obj.onerror=()=>no(Error('文件无法解码 '+v))
          obj.src=fs.readFileSync(path.join(folder,v))
        }))
        return true
      }
    })
  },
  loadFont:()=> 'ExpeditionPixel',
  getWindowInfo:()=>win,getMenuButtonBoundingClientRect:()=>({left:764,top:6,right:850,bottom:38}),
  setStorageSync:(k,v)=>{store[k]=v},getStorageSync:k=>store[k],loadSubpackage({success}){success()}
}
for(const key of ['TouchStart','TouchMove','TouchCancel','TouchEnd','Show','Hide','WindowResize','MemoryWarning'])wx['on'+key]=fn=>{events[key]=fn}
function gesture(points){
  for(const [i,[x,y]] of points.entries()){
    const point={identifier:1,clientX:(239+x*1.675)/3,clientY:y*402/720}
    events[i===0?'TouchStart':i===points.length-1?'TouchEnd':'TouchMove']({changedTouches:[point]})
  }
}
const tap=(x,y)=>gesture([[x,y],[x,y]])
async function render(name){
  for(let i=0;i<8;i++){
    now+=55;frame()
    assert.equal(issues.length,0)
    if(!pending.length)break
    await Promise.all(pending.splice(0))
  }
  if(name)fs.writeFileSync(path.join(qa,name+'.png'),main.toBuffer('image/png'))
}
function colorCount(x,y,w,h){
  const rgb=main.getContext('2d').getImageData(x,y,w,h).data
  return new Set(new Uint32Array(rgb.buffer,rgb.byteOffset,rgb.length/4)).size
}
async function test(){
  assert.ok(!Object.values(media.paths).some(f=>f.endsWith('.webp')))
  require('./project/game')
  await render()
  assert.deepEqual([main.width,main.height],[2622,1206])
  await render('mobile-home')
  assert.deepEqual([kit.view.dx,kit.view.dy,kit.view.scale],[239,0,1.675])
  function edges(){
    assert.ok(colorCount(0,40,166,1030)>15,'左侧风景')
    assert.ok(colorCount(2460,130,158,970)>15,'右侧风景')
    assert.ok(colorCount(420,1150,1640,54)>8,'底部风景')
  }
  edges()
  forceSmooth=true
  tap(353,597);await render()
  assert.equal(app.tmp.page,'gallery')
  tap(143,530);await render()
  assert.equal(app.tmp.index,0)
  for(let i=0;i<6;i++){tap(1189,43);await render()}
  assert.equal(app.tmp.demo.h.id,'t_disc_knife')
  const c=main.getContext('2d'),transform=c.getTransform
  c.getTransform=undefined
  // 同一待机帧，强制微信模拟层开启平滑，同时移除读取变换矩阵的能力。
  now=Math.ceil(now/5200)*5200+1080
  await render('mobile-gallery')
  edges()
  const data=c.getImageData(470,467,500,430).data
  let red=0,hard=0
  for(let y=0;y<430;y++)for(let x=0;x<499;x++){
    const p=4*(y*500+x)
    if(data[p]>205&&data[p+1]<100&&data[p+2]<120)red++
    if(Math.abs(data[p]-data[p+4])>95)hard++
  }
  assert.ok(red>5000&&hard>300,'青刃绯披风缺失或出现大面积平滑过渡 '+red+'/'+hard)
  console.log('图鉴红色披风与锐利横向色阶',red,hard)
  c.getTransform=transform
  tap(295,405);await render()
  assert.ok(app.tmp.cardAttack)
  tap(120,43);await render()
  tap(112,48);await render()
  assert.equal(app.scene,'home')
  tap(245,400);await render('mobile-battle')
  edges()
  assert.equal(app.scene,'battle')
  assert.ok(colorCount(283,34,72,61)>450,'主将头像缺失')
  gesture([[717,580],[680,483],[585,344]])
  assert.equal(app.sim.battle.slots[0].id,'st_scout')
  tap(1180,50);await render('mobile-camp')
  assert.equal(app.scene,'camp')
  edges()
  forceSmooth=false
  const list=app.G.HEROES
  for(let i=0;i<list.length;i++){
    const h=list[i]
    if(i){tap(1240,190);now+=350;await render()}
    assert.equal(app.tmp.heroId||app.meta.data.selectedHeroId,h.id)
    const im=kit.image(h.portrait)
    assert.ok(im,h.name)
    assert.deepEqual([im.width,im.height],[896,1200])
    const px=Math.round(239+(app.tmp.layout[i][0]+220)*1.675)
    assert.ok(colorCount(px,123,165,290)>1600,'选将未显示 '+h.name)
  }
  assert.deepEqual(rejected,[])
  // 在同一个设备、时钟和触控回调上跑完首页到第二章。仅在测试进程内降低敌方生命。
  const playing=[]
  const cut=app.cut
  app.cut=(kind,enter,boss)=>{playing.push(kind);return cut(kind,enter,boss)}
  function sample(kind,ms){
    now+=ms;frame()
    assert.equal(issues.length,0)
    fs.writeFileSync(path.join(qa,'mobile-'+kind+'.png'),main.toBuffer('image/png'))
  }
  async function complete(scene){
    now+=1000;await render()
    assert.equal(app.scene,scene)
  }
  async function victory(){
    const b=app.sim.battle
    b.bossHp=1;b.bossShield=0;b.squadHp=100
    app.strike(b.hand.slice(0,3));app.afterAction();await render()
    assert.equal(app.state.result,'win')
  }
  app.home();await render()
  tap(247,400);tap(141,597)
  sample('iris',183)
  assert.equal(app.scene,'home');assert.ok(!app.dailyOpen)
  await complete('camp')
  tap(300,650);tap(300,650)
  sample('sortie',158)
  assert.ok(!app.sim)
  await complete('battle')
  await victory()
  tap(640,554)
  sample('shop',130)
  await complete('shop')
  const enemy=app.nextBoss()
  assert.ok(enemy&&enemy.name)
  tap(782,235)
  now+=246;frame()
  sample('boss',180)
  assert.equal(app.sim.battle.bossCfg.name,enemy.name)
  await complete('battle')
  await victory()
  app.next();events.Hide();events.Show()
  await complete('shop')
  const run=app.sim.run
  tap(782,235);sample('enter-battle',97)
  await complete('battle')
  assert.equal(run,app.sim.run)
  assert.equal(run.wave,2)
  assert.deepEqual(playing,['iris','sortie','shop','boss','shop','battle'])
  assert.deepEqual(rejected,[])
  console.log('全屏实绘、切场防连点、退后台续局、首领名、五种转场通过')
  events.MemoryWarning()
  for(const h of list){
    if(h.cutout===h.portrait)continue
    let im
    for(let i=0;!im&&i<4;i++){
      now+=50;kit.begin(now);im=kit.image(h.cutout)
      await Promise.all(pending.splice(0))
    }
    const rgba=im.getContext('2d').getImageData(0,0,im.width,im.height).data
    let transparent=0,solid=0
    for(let j=3;j<rgba.length;j+=4){transparent+=rgba[j]===0;solid+=rgba[j]===255}
    assert.ok(transparent>3000&&solid>10000,'透明人像异常 '+h.name)
  }
  assert.deepEqual(rejected,[])
  const original='actors/assets/heroes/hero_01.jpg'
  const src=list[0].portrait,standby=media.fallbacks[original]
  now+=100;kit.begin(now);kit.trim(0)
  fail.add(original)
  const warn=console.warn
  console.warn=(label,...extra)=>{if(label!=='资源读取异常')warn(label,...extra)}
  assert.equal(kit.image(src),null)
  for(let i=0;i<10;i++)kit.image(src)
  assert.equal(rejected.length,1)
  now+=300;kit.begin(now);kit.image(src);kit.image(src)
  await Promise.all(pending.splice(0))
  assert.deepEqual(rejected,[original,original])
  assert.equal(attempts.get(standby),1)
  assert.equal(kit.image(src).width,336)
  console.warn=warn
  events.Hide();events.Show()
  Object.assign(win,{windowWidth:1366,windowHeight:1024,pixelRatio:3,safeArea:null})
  events.WindowResize()
  assert.ok(main.width<=4096&&main.width*main.height<=5004000)
  console.log('2622×1206 触控、头像、12 位全尺寸主将、10 张透明图、拒绝 WebP、强制原图失败后的备用资源与平板尺寸通过')
}
test().catch(e=>{native(e);process.exitCode=1})
