'use strict'
// 对照原版 tutorial.js 与 tutorial.css。在实际卡牌坐标上画指引，不接管布阵输入。
function note(u,x,y,title,body,w=403){
  const h=body?66:40
  u.rect(x-5,y-5,w+10,h+10,'#0a0806')
  u.rect(x-3,y-3,w+6,h+6,null,'#d4ae68',2)
  u.rect(x,y,w,h,'rgba(20,16,12,.97)')
  u.text(title,x+14,y+20,17,'#f2dba2','left',false,w-28)
  if(body)u.text(body,x+14,y+46,16,'#ece4d4','left',false,w-28)
}
function ring(u,x,y,w,h){
  u.rect(x-2,y-2,w+4,h+4,null,'#0a0806',5)
  u.rect(x-2,y-2,w+4,h+4,null,'#f2dba2',3)
}
function finger(u,t,x,y,dx,dy){
  const tap=dx==null,q=(t%(tap?1100:1650))/(tap?1100:1650)
  if(tap){
    const g=u.ctx
    g.save();g.beginPath();g.arc(x,y,8+q*18,0,Math.PI*2)
    g.lineWidth=3;g.globalAlpha*=1-q;g.strokeStyle='#f2dba2';g.stroke();g.restore()
    y+=Math.floor(5*Math.sin(q*Math.PI*2))
  }else{
    const s=(1-Math.cos(Math.PI*Math.min(1,Math.max(0,(q-.12)*1.4))))*.5
    x=Math.round(x+(dx-x)*s);y=Math.round(y+(dy-y)*s)
  }
  u.rect(x-7,y-2,14,24,'#0a0806');u.rect(x-13,y+16,30,22,'#0a0806')
  u.rect(x-5,y,10,22,'#fff6dc');u.rect(x-11,y+18,26,16,'#fff6dc')
}
function battle(a,u,m,b,p,boxes){
  const t=m.now,n=m.picks.size,visible=m.tip&&!n
  if(visible||m.drag)return
  const f=p.f,def=b.wave===1&&b.round===2,first=b.wave===1&&b.round===1,rematch=b.wave===2&&b.round===1
  const idx=id=>p.cards.findIndex(c=>c.slot<0&&(c.h.tplId||c.h.id)===id)
  const tell=(line,sub)=>note(u,371,157,line,sub,420)
  if(!p.active&&b.discardsLeft>0&&((b.wave===1&&b.round===3&&a.tmp.swapsAtThird===b.discardsLeft)||(rematch&&idx('st_scout')<0&&a.tmp.startSwaps===b.discardsLeft))){
    if(n){
      tell('已选 '+n+' 张，再点可以取消。','点「换牌」补满手牌，消耗 1 次机会。')
      ring(u,24+m.buttons.lx,548+m.buttons.dy,135,150);finger(u,t,103+m.buttons.lx,635+m.buttons.dy)
    }else{
      const i=idx(rematch?'st_guard':'st_app_discard')
      tell(rematch?'先留住新人，换一张牌找破甲斥候。':'还可以换牌 '+b.discardsLeft+' 次，每次最多换 4 张。',i<0?'轻点勾选暂时用不上的手牌，再点「换牌」。':rematch?'前哨在蓄势，点选暂时用不上的镜湖盾卫。':'试着点选棘背弯刀手，换掉他全队增伤。')
      if(i>=0){ring(u,boxes[i].x,boxes[i].y,150,214);finger(u,t,boxes[i].x+99,boxes[i].y+83)}
    }
    return
  }
  if(n)return
  if(!first&&!def&&!rematch){
    if(!p.active&&b.round<=4)tell('看首领意图，拖牌上桥。往下拖可撤回。')
    return
  }
  const slot=(def?[2,0,1]:[0,1,2]).find(i=>!b.slots[i])
  if(slot==null){
    if(def)tell('预估 '+f.shieldTotal+' 盾 / 来袭 '+f.incomingDmg+'。', (f.incomingLost?'先扣盾，再掉 '+f.incomingLost+' 血。':'全挡，这次不掉血。')+'点「出击」验证一下。')
    else tell('预估 '+f.hits+' 段，共 '+f.directDmg+' 伤害。点「出击」。',first?'队员每打满 3 段，露西娅就追斩一次。':'观察易伤、秘宝和新人带来的伤害变化。')
    ring(u,1121+m.buttons.rx,553+m.buttons.dy,136,146);finger(u,t,1204+m.buttons.rx,635+m.buttons.dy);return
  }
  let i=first?idx(['st_scout','st_blade','st_drummer'][slot]):def?(slot===2?idx('st_guard'):-1):
    slot===0?idx('st_scout'):slot===1?p.cards.findIndex(c=>c.slot<0&&c.h.kind!=='starter'):idx('st_drummer')
  const dx=585-slot*180
  const subject=i>=0?b.hand[i].shortName:'任选一名队员'
  const lines=['斥候先打出易伤，队友就能打出 1.4 倍伤害。','剑客紧跟斥候，就能吃到易伤加成。','他让右邻剑客再打一次，看上方段数怎么变。']
  const detail=def?(i>=0?'卡面蓝盾是守值。这回合盾卫额外加 13 盾。':'现有 '+f.shieldTotal+' 盾，来袭 '+f.incomingDmg+'。上阵队员的守值都能加盾。'):
    first&&i>=0?lines[slot]:rematch&&i>=0?['斥候先打出易伤，队友再输出。','紧跟斥候，观察伤害变化。','鼓手能让右邻再打一次。'][slot]:'从右往左依次出手。拖动桥上队员可以换位。'
  tell((i>=0?'把'+subject:'任选一名队员')+'拖到'+['最右边的','中间的','最左边的'][slot]+' '+(slot+1)+' 号位。',detail)
  ring(u,dx-72,281,144,166)
  if(i<0)i=p.cards.findIndex(c=>c.slot<0)
  if(i>=0){const q=boxes[i];ring(u,q.x,q.y,150,214);finger(u,t,q.x+75,q.y+86,dx,350)}
}
function shop(a,u,t){
  const s=a.sim,offers=s.shop,r=s.run
  if(a.state.pack||a.tmp.inspectKey||a.tmp.deck||!offers||!r.isTutorial)return
  const left=Math.max(37,u.view.left),sx=(Math.min(1243,u.view.right)-left)/1206
  function hint(x,w,px,y){
    const dy=Math.min(0,u.view.bottom-694)
    u.group(left-37*sx,0,()=>{ring(u,x,414,w,278+dy);finger(u,t,px,y+dy)},sx)
  }
  const arrow=offers.goodsOffers[0],pack=offers.packOffers[0]
  const n=offers.goodsOffers.length,gw=1197*n/(n+4)
  if(arrow&&arrow.tpl&&arrow.tpl.id==='r_vuln_mult'&&!arrow.sold&&r.gold>=s.getGoodsOfferCost(arrow)){
    note(u,171,137,'点开「穿甲金箭」，再点一次买入。','斥候打出易伤后，这件秘宝能让全队额外增伤。')
    hint(37,(gw+9)/n-9,123,649)
  }else if(pack&&!pack.sold&&pack.packId==='pack_hero'&&r.gold>=s.getPackCost(s.D.PACKS.find(z=>z.id===pack.packId),pack)){
    note(u,171,137,'点「普通招募包」，再点「开包」。','撕开卡包，翻牌后选一名队员入队。')
    hint(46+gw,(1206-gw)/4.2-9,119+gw,648)
  }else{
    note(u,171,137,'点右侧红色按钮，挑战前哨。','试试新阵容，看看谁适合跟在斥候后面。')
    ring(u,642,212,290,46);finger(u,t,880,241)
  }
}
module.exports={battle,shop}
