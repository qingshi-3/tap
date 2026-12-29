'use strict'
const createApp=require('./app'),ui=require('./ui'),draw=require('./screens')
const viewport=require('./viewport')
const player=require('./player')(wx)
const canvas=wx.createCanvas(),ctx=canvas.getContext('2d')
let a,u,view,cuts,hidden=false,last=0,active=null,scale,dx,dy,rx,ry,w,h,progress=0,error='',retry
function resize(){
  const win=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()
  w=win.windowWidth;h=win.windowHeight
  // 先按设备像素渲染，避免把手机画面降到 2048 宽再由系统插值拉伸。
  // 特大平板限制在约 5 百万像素，单张 RGBA 主画布最高约 19 MiB。
  const dpr=win.pixelRatio || (wx.getSystemInfoSync&&wx.getSystemInfoSync().pixelRatio) || 1
  const density=Math.min(dpr,4096/Math.max(w,h),Math.sqrt(5000000/(w*h)))
  const cw=Math.round(w*density),ch=Math.round(h*density)
  if(canvas.width!==cw)canvas.width=cw
  if(canvas.height!==ch)canvas.height=ch
  const cap=wx.getMenuButtonBoundingClientRect&&wx.getMenuButtonBoundingClientRect()
  view=viewport(win,canvas.width,canvas.height,cap)
  ;({rx,ry,dx,dy,scale}=view)
  if(u){u.view=view;u.pixelScale=scale}
  if(active!=null){active=null;if(u)u.input('cancel',0,0)}
}
const lake=wx.createImage()
let lakeReady=false
lake.onload=()=>{lakeReady=true}
lake.src='assets/battle/map_01_mirror_lake.jpg'
function loading(){
  if(lakeReady){
    const zoom=Math.max(view.w/1280,view.h/720)
    ctx.drawImage(lake,640-640*zoom,360-360*zoom,1280*zoom,720*zoom)
    ctx.fillStyle='rgba(6,9,22,.68)';ctx.fillRect(view.x,view.y,view.w,view.h)
  }
  ctx.fillStyle='#f0c582';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='bold 54px sans-serif';ctx.fillText('王 女 远 征 队',640,269)
  ctx.fillStyle='#28394b';ctx.fillRect(404,365,472,7)
  ctx.fillStyle='#85dfbc';ctx.fillRect(404,365,472*progress,7)
  ctx.font='23px sans-serif';ctx.fillText(error||('正在准备远征   '+Math.floor(progress*100)+'%'),640,425)
}
function render(){
  if(hidden)return
  ctx.setTransform(1,0,0,1,0,0)
  ctx.fillStyle='#080e1a';ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.setTransform(scale,0,0,scale,dx,dy)
  ctx.save()
  try{if(a&&u&&!error)cuts.frame(Date.now(),draw);else loading()}
  finally{ctx.restore()}
}
// 绘制或触摸失败时保留最近一次落盘的进度，重新进入首页后可续局。
function recover(e){
  console.error(e)
  active=null;error='画面中断，轻触重新进入游戏'
  retry=()=>{a=null;u=null;cuts=null;resize();start()}
}
function guarded(task){
  try{task()}catch(e){recover(e)}
}
function loop(){
  const now=Date.now()
  if(!hidden&&now-last>=32){last=now;guarded(render)}
  requestAnimationFrame(loop)
}
function touch(type,e){
  if(!error&&(hidden||a?.adBusy||cuts?.busy())){
    if(active!==null&&u)u.input('cancel',0,0)
    active=null
    return
  }
  const inputs=Array.from(e.changedTouches||e.touches||[])
  if(type==='start'&&active===null&&inputs[0])active=inputs[0].identifier
  const p=inputs.find(t=>t.identifier===active)
  if(type==='cancel'){active=null;if(u)u.input('cancel',0,0);return}
  if(!p||hidden)return
  if(type==='end')active=null
  if(error&&retry&&type==='end'){const fn=retry;retry=null;fn();return}
  if(!a||!u||a.adBusy||error)return
  u.input(type,(p.clientX*rx-dx)/scale,(p.clientY*ry-dy)/scale)
  if(type==='end'){a.save();render()}
}
wx.onTouchStart(e=>guarded(()=>touch('start',e)));wx.onTouchMove(e=>guarded(()=>touch('move',e)))
wx.onTouchEnd(e=>guarded(()=>touch('end',e)));wx.onTouchCancel(e=>guarded(()=>touch('cancel',e)))
wx.onHide(()=>{
  hidden=true;active=null
  if(u)u.input('cancel',0,0)
  if(a&&!error)guarded(()=>{if(cuts)cuts.finish();a.save()})
  player.hide()
})
wx.onShow(()=>{hidden=false;resize();if(u)u.retryImages();if(a)a.meta.checkDailyReset();player.show()})
if(wx.onWindowResize)wx.onWindowResize(resize)
if(wx.onMemoryWarning)wx.onMemoryWarning(()=>{if(u){u.trim(0);u.releaseArt()}})
function start(){
  try{a=createApp(wx,player)}
  catch(e){
    console.error(e)
    error='本机进度读取失败，轻触处理'
    const offer=()=>wx.showModal({title:'本机进度读取失败',content:'是否备份异常数据并重新开始？取消将重试读取。',confirmText:'重新开始',cancelText:'重试',
      success(res){
        try{
          if(res.confirm)require('./save').reset(wx)
          start()
        }catch(err){console.error(err);retry=offer}
      },fail(){retry=offer
      }})
    retry=offer
    return
  }
  let font
  try{font=wx.loadFont&&wx.loadFont('world/expedition.ttf')}catch(e){console.warn('像素字体加载失败',e)}
  guarded(()=>{
    error='';u=ui(wx,ctx,a.G,font||'sans-serif')
    u.view=view;u.pixelScale=scale
    cuts=require('./cuts')(a,u)
    // 开始游戏前先解码首战人物和当前选中的主将。
    u.image(a.meta.getHero('hero_01').portrait)
    const selected=a.meta.getHero(a.meta.data.selectedHeroId)
    if(selected)u.image(selected.portrait)
    a.audio()
  })
}
const groups=['world','actors']
function load(i){
  error='';progress=i/groups.length
  if(i===groups.length){
    start()
    wx.loadSubpackage({name:'sound',success:()=>player.ready(),fail:()=>{if(a)a.toast('音频暂未加载，游戏可继续')}})
    return
  }
  const task=wx.loadSubpackage({name:groups[i],success:()=>load(i+1),fail(e){
    console.warn(e);error='资源加载中断，轻触重试';retry=()=>load(i)
  }})
  if(task&&task.onProgressUpdate)task.onProgressUpdate(p=>{progress=Math.max(progress,(i+p.progress/100)/groups.length)})
}
resize();loop();load(0)
