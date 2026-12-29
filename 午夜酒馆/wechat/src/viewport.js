'use strict'
// 16:9 是玩法坐标系。屏幕可以向两侧或上下延展，只有交互控件需要避开系统区域。
module.exports=function viewport(win,cw,ch,cap){
  const w=win.windowWidth,h=win.windowHeight,rx=cw/w,ry=ch/h
  const scale=Math.min(cw/1280,ch/720)
  const dx=Math.round((cw-1280*scale)/2),dy=Math.round((ch-720*scale)/2)
  const X=v=>(v*rx-dx)/scale,Y=v=>(v*ry-dy)/scale
  const safe=win.safeArea||{}
  const left=Math.max(0,X(safe.left||0)),right=Math.min(1280,X(safe.right||w))
  const bottom=Math.min(720,Y((safe.bottom||h)-(safe.bottom<h?2:0)))
  const top=Math.max(0,Y(safe.top||0))
  const capBottom=cap&&cap.left>0&&cap.bottom>0?Math.max(0,Y(cap.bottom+4)):0
  const topEnd=capBottom>8?Math.min(right,X(cap.left-5)):right
  return {rx,ry,dx,dy,scale,x:X(0),y:Y(0),w:cw/scale,h:ch/scale,top,bottom,left,right,topEnd,capBottom}
}
