'use strict'
const camp=require('./camp'),battle=require('./battle'),shop=require('./shop')
const gold='#f6cc86',mint='#8be7c9',ivory='#fff2db',grey='#bdc5d5'
const {summary,choices}=require('./rewards')
function overlay(a,u){
  const m=a.modal
  if(m){
    u.block()
    u.rect(0,0,1280,720,'rgba(3,7,17,.82)')
    if(!m.lines)m.lines=u.lines(m.body,836,23)
    const pages=Math.max(1,Math.ceil(m.lines.length/11))
    const h=Math.min(11,m.lines.length)*34+195,y=(720-h)/2
    u.rect(170,y-5,940,h+10,'#090609','#423021',1)
    u.rect(173,y-2,934,h+4,'#17121a','#d4ae68',2)
    u.rect(178,y+3,924,h-6,null,'#5c4830',1)
    u.text(m.title,222,y+49,31,gold,'left',true,820)
    u.line(222,y+85,1058,y+85,'#876544')
    m.lines.slice(m.page*11,m.page*11+11).forEach((s,i)=>u.text(s,222,y+118+i*34,23,ivory,'left',false,836))
    const by=y+h-82
    if(pages>1){
      u.btn('上一页',222,by,126,57,m.page>0?()=>m.page--:null)
      u.text((m.page+1)+' / '+pages,417,by+29,23,grey,'center')
      u.btn('下一页',483,by,126,57,m.page+1<pages?()=>m.page++:null)
    }
    if(m.fn)u.btn('取消',667,by,165,57,()=>{a.modal=null})
    u.btn(m.fn?'确认':'关闭',853,by,205,57,()=>{a.modal=null;if(m.fn)m.fn()},'gold')
  }
  const msg=a.saveFailed?'存档失败，请检查微信可用空间':a.notice&&a.notice.until>Date.now()?a.notice.msg:''
  if(msg){
    u.panel(267,19,746,60,'#18131ef5',a.saveFailed?'#ff7968':'#c49b60',4)
    u.text(msg,640,49,23,ivory,'center',true,706)
  }
  if(a.adBusy){u.block();u.rect(0,0,1280,720,'rgba(3,7,19,.84)');u.text('视频加载中…',640,360,30,ivory,'center')}
}
const scenes={home:camp,camp,battle,shop,summary,evolution:choices,pick:choices}
module.exports=function draw(a,u,t){
  u.begin(t);u.enter(a,t)
  const before=a.scene
  scenes[before](a,u,t)
  if(before!==a.scene){u.begin(t);u.enter(a,t);scenes[a.scene](a,u,t)}
  if(a.scene==='shop'&&a.sim.run.isTutorial)require('./coach').shop(a,u,t)
  if(a.tmp.deck)require('./deck')(a,u,t)
  if(a.vault)a.drawVault(u)
  if(a.dailyOpen)a.drawDaily(u,t)
  overlay(a,u)
}
