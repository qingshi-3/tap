'use strict'

// index.html 的签到宝箱。按原 SVG 的 64×36 方格分层，Canvas 每格 4px。
const chest = [
  ['rgba(9,9,18,.8)',11,31,42,2,17,33,30,1],
  ['#251320',15,14,34,18,17,12,30,2,19,10,26,2],
  ['#9d352a',17,14,30,15,19,12,26,2],
  ['#dc5533',18,14,28,3,20,22,24,3],
  ['#ff9652',20,12,24,2,19,15,25,1],
  ['#682032',20,23,24,1,20,27,24,1,15,18,34,3],
  ['#b66b31',16,16,32,3,16,20,32,2,17,28,30,3,20,12,4,17,40,12,4,17],
  ['#ffd36a',16,17,32,1,16,20,32,1,16,28,32,2,19,12,4,5,41,12,4,5,20,22,2,6,42,22,2,6],
  ['#fff1b2',19,11,26,1,19,12,3,2,41,12,3,2,16,17,8,1,16,28,7,1],
  ['#1e182a',27,16,10,8,29,24,6,2],
  ['#ffcb5a',28,17,8,6,30,23,4,2],
  ['#136294',30,18,4,5,29,19,6,2],
  ['#61f7ff',30,18,4,3]
]
const sparks = [
  ['#ffe28a',9,9,1,2,7,11,5,1,9,12,1,2,54,18,1,2,52,20,5,1,54,21,1,2,50,5,1,1,13,24,1,1,26,4,1,1],
  ['#41bde6',31,1,2,2,29,3,6,4,31,7,2,2,20,5,3,4,41,4,3,4],
  ['#ecffff',31,2,2,2,30,4,2,2,20,5,2,2,41,4,2,2]
]
function paint(c,layers,dy=0){
  for(const row of layers){
    c.fillStyle=row[0]
    for(let i=1;i<row.length;i+=4)c.fillRect(512+row[i]*4,200+row[i+1]*4+dy,row[i+2]*4,row[i+3]*4)
  }
}
function ellipse(c,x,y,rx,ry,box,center,edge){
  c.save()
  c.translate(x,y);c.scale(1,ry/rx)
  const fill=c.createRadialGradient(0,0,0,0,0,rx)
  fill.addColorStop(0,center);fill.addColorStop(1,edge)
  c.fillStyle=fill
  c.fillRect(box.x-x,(box.y-y)*rx/ry,box.w,box.h*rx/ry)
  c.restore()
}
function label(u,str,x,y,size,color,width,shadow='#080714',offset=2){
  if(shadow)u.text(str,x,y+offset,size,shadow,'center',false,width)
  u.text(str,x,y,size,color,'center',false,width)
}
function frame(u,t){
  const c=u.ctx
  ellipse(c,640,360,905,509,u.view,'rgba(10,10,21,.67)','rgba(5,5,16,.92)')
  c.save()
  c.shadowColor='rgba(0,0,0,.73)';c.shadowBlur=48;c.shadowOffsetY=16
  u.rect(324,123,632,474,'#0b0914')
  c.restore()
  u.rect(327,126,626,468,'#dbb36e')
  u.rect(329,128,622,464,'#0a0a15')
  u.rect(334,133,612,454,'#836442')
  const bg=c.createLinearGradient(0,126,0,594)
  bg.addColorStop(0,'#231e2e');bg.addColorStop(.65,'#111222');bg.addColorStop(1,'#191724')
  u.rect(335,134,610,452,bg)
  ellipse(c,640,299,252,238,{x:335,y:134,w:610,h:452},'rgba(86,51,45,.4)','rgba(86,51,45,0)')
  ellipse(c,640,272,204,111,{x:371,y:199,w:538,h:146},'rgba(255,194,80,.145)','rgba(255,194,80,0)')
  for(const side of [-1,1]){
    const g=c.createLinearGradient(640+190*side,0,640+90*side,0)
    g.addColorStop(0,'rgba(215,166,87,0)');g.addColorStop(1,'#d7a657')
    u.rect(side<0?450:730,178,100,2,g)
  }
  for(let i=0;i<4;i++)label(u,'每日签到'[i],584+i*36,180,32,'#ffe4a5',34)
  paint(c,chest)
  const step=Math.floor((1-Math.abs((t%3600)/1800-1))*7)/7
  c.save();c.globalAlpha*=.72+.28*step
  paint(c,sparks,Math.round(4-8*step))
  c.restore()
}
function button(u,x,text,kind,enabled,pressed){
  const c=u.ctx,y=pressed?451:449,video=kind==='video',taken=kind==='taken'
  if(taken){
    u.rect(x,y,260,68,'#335448');u.rect(x+2,y+2,256,64,'#102526')
    return label(u,text,x+130,y+35,22,'#abebc5',244,null)
  }
  const [line,top,bottom,color]=!enabled?['#707787','#3a3e4a','#242734','#b5bac6']
    :video?['#ffdf8c','#ffe499','#e8a448','#321909']:['#85b5cf','#294665','#1c2c4c','#e3f5ff']
  const fill=c.createLinearGradient(0,y,0,y+68)
  fill.addColorStop(0,top);fill.addColorStop(1,bottom)
  u.rect(x,y+4,260,68,'#080912');u.rect(x,y,260,68,line)
  u.rect(x+2,y+2,256,64,'#131424');u.rect(x+4,y+4,252,60,fill)
  const cx=x+(video?140:130),width=video?222:244
  label(u,text,cx,y+35,24,color,width,video&&enabled?'#fff3b8':'#10131e',video?1:2)
  if(video){
    const left=cx-Math.min(width,c.measureText(text).width)/2-20
    c.beginPath();c.moveTo(left,y+28);c.lineTo(left+12,y+36);c.lineTo(left,y+44)
    c.closePath();c.fillStyle=color;c.fill()
  }
}

module.exports=function installDaily(a){
  const {CHECKIN_MIN:min,CHECKIN_MAX:max,SHARDS_PER_ORB:per}=a.G.META.ECONOMY
  let pending=null,receipt=null,pressed=null
  a.dailyOpen=false
  function read(){
    const date=a.meta.data.dailyDate
    a.meta.checkDailyReset()
    const d=a.meta.data
    if(date!==d.dailyDate)a.save()
    if(receipt&&(receipt.data!==d||receipt.date!==d.dailyDate))receipt=null
    return d
  }
  a.dailyLabel=()=>{
    const d=read()
    return !d.dailyCheckedIn?'每日签到':d.dailyCheckinDoubled||!a.hasAd()?'已签到':'签到翻倍'
  }
  a.openDaily=()=>{
    if(a.adBusy||pending||a.dailyOpen)return
    read()
    pressed=receipt=null
    a.dailyOpen=true
  }
  function close(){
    if(pending||a.adBusy)return
    a.dailyOpen=false
    pressed=receipt=null
  }
  function received(result){
    const d=a.meta.data
    if(!result||!(result.base||result.extra))return
    receipt={data:d,date:d.dailyDate,merged:result.mergedOrbs}
    a.save();a.sfx('buy')
  }
  function claim(video){
    if(!a.dailyOpen||a.adBusy||pending)return
    const d=read(),date=d.dailyDate,claimed=d.dailyCheckedIn,scene=a.scene,origin=a.tmp
    if(d.dailyCheckinDoubled||(!video&&claimed))return
    if(!video)return received(a.meta.claimDailyCheckin())
    if(!a.hasAd())return
    // 每次请求单独验证。取消后的迟到回调也不能消耗下一次机会。
    const token=pending={}
    const current=()=>pending===token&&a.dailyOpen&&a.scene===scene&&a.tmp===origin&&
      d===read()&&d.dailyDate===date&&d.dailyCheckedIn===claimed&&!d.dailyCheckinDoubled
    const cancel=()=>{if(pending===token)pending=null}
    a.reward(()=>{
      if(!current())return cancel()
      pending=null
      received(claimed?a.meta.doubleDailyCheckin():a.meta.claimDailyCheckin(true))
    },cancel,current)
  }
  a.drawDaily=(u,t)=>{
    if(!a.dailyOpen)return
    const d=read(),free=!d.dailyCheckedIn,done=d.dailyCheckinDoubled
    const base=d.dailyCheckinBase||min,available=a.hasAd(),busy=!!pending||a.adBusy
    u.block()
    u.hit(0,0,1280,720,busy?null:close)
    u.hit(327,126,626,468,null)
    frame(u,t)
    function control(id,x,y,w,h,fn){
      if(!fn||busy)return
      const inside=(px,py)=>px>=x&&px<x+w&&py>=y&&py<y+h
      u.drag(x,y,w,h,{
        start(){pressed=id},move(px,py){pressed=inside(px,py)?id:null},
        end(px,py){pressed=null;if(inside(px,py))fn()},cancel(){pressed=null}
      })
    }
    label(u,'×',908,pressed==='close'?175:173,34,busy?'#8b8490':'#e2caa3',50,null)
    control('close',879,144,58,58,close)
    const amount=free?'宝珠碎片  × '+min+'～'+max:done?'今日共获得 '+base*2+' 碎片':'已领取 '+base+' 碎片'
    const detail=pending?'正在等待广告结果…':done?'双倍奖励已到账，明天再来吧！'
      :!available?(free?'每天可免费领取一次':'今天的奖励已到账，明天再来吧！')
      :free?'看完广告可领双倍，共 '+min*2+'～'+max*2+' 碎片':'看完广告还能再领 '+base+' 碎片，今天随时可补领'
    label(u,amount,640,365,30,'#ffe397',538)
    label(u,detail,640,409,21,'#d8d4df',538)
    if(!available&&free){
      button(u,510,'免费领取','free',!busy,pressed==='free')
      control('free',510,449,260,68,()=>claim(false))
    }else if(done||!available){
      button(u,510,'知道了','done',!busy,pressed==='done')
      control('done',510,449,260,68,close)
    }else{
      button(u,371,free?'免费领取':'免费奖励已领',free?'free':'taken',free&&!busy,pressed==='free')
      button(u,649,free?'看广告领双倍':'看广告再领 '+base+' 碎片','video',available&&!busy,pressed==='video')
      control('free',371,449,260,68,free&&(()=>claim(false)))
      control('video',649,449,260,68,available&&(()=>claim(true)))
    }
    const wallet='宝珠 '+d.orbs+'　·　碎片 '+(d.shards||0)+'/'+per+
      (receipt&&receipt.merged?'　·　已合成 '+receipt.merged+' 宝珠':'　·　每 '+per+' 碎片合成 1 宝珠')
    label(u,wallet,640,551,18,'#b9c1d9',538)
  }
}
