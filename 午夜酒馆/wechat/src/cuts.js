'use strict'
// 使用游戏同一个帧时钟。换景帧只提交一次，后台切换时立即补完并落盘。
module.exports=function install(a,u){
  const fx=require('./transition')(u)
  let active=null,warmed
  function warm(){
    const key=a.scene==='shop'?a.scene+'-'+a.sim.run.stage:a.scene
    if(key===warmed)return
    warmed=key
    if(key==='home')fx.preload('iris')
    if(key==='camp')fx.preload('sortie')
    if(key==='summary'&&a.state.result==='win')fx.preload('shop')
    if(a.scene==='shop'&&!a.sim.run.isTutorial)fx.preload('battle',a.nextBoss())
  }
  a.cut=(kind,enter,boss)=>{
    if(active)return
    fx.preload(kind,boss)
    active={kind,boss,start:Date.now(),enter}
    u.block()
  }
  function commit(){
    const fn=active.enter
    active.enter=null
    if(fn)fn()
  }
  function finish(){
    if(!active)return
    try{commit()}finally{active=null}
  }
  function frame(t,draw){
    let ms
    if(active){
      const {kind,start}=active
      ms=Math.max(0,t-start)
      if(ms>=fx.duration(kind))finish()
      else if(active.enter&&ms>=fx.midpoint(kind)){
        // 低帧率时也完整画出遮挡帧，避免在半透明的边缘看到跳变。
        ms=fx.midpoint(kind)
        commit()
      }
    }
    warm()
    draw(a,u,t)
    if(active){
      u.block()
      try{fx.paint(active.kind,ms||0,active.boss)}
      catch(e){console.warn('转场绘制中断',e);finish()}
    }
  }
  return {frame,finish,busy:()=>!!active}
}
