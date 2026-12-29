'use strict'
// 复用原版的战利品账单、进阶印章、左侧主将和右侧进化分支排列。
const gold='#f7d382',ivory='#fff4d6',soft='#c2bed1',ink='#060611',mint='#92edcb'
function shade(u,x,y,w,h,colors){
  const f=u.ctx.createLinearGradient(x,y,x,y+h)
  colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c))
  u.rect(x,y,w,h,f)
}
function frame(u,x,y,w,h,c){
  u.rect(x-3,y-3,w+6,h+8,ink)
  shade(u,x,y,w,h,['#161a2e','#090e1c','#070a14'])
  u.rect(x,y,w,h,null,c,1.6)
  u.rect(x+3,y+3,w-6,h-6,null,c+'36',1)
  const f=u.ctx.createLinearGradient(x,y,x+w,y)
  ;['#ffffff00',c,'#fff0b3',c,'#ffffff00'].forEach((c,i)=>f.addColorStop(i/4,c))
  u.rect(x+1,y+1,w-2,4,f)
}
function cta(u,x,y,w,label,fn,color='red'){
  const pal={red:['#b82840','#6e1222'],gold:['#d4962a','#855612'],dark:['#273452','#141c30']}[color]
  u.rect(x-2,y-2,w+4,56,'#030610')
  shade(u,x,y,w,48,pal)
  u.rect(x,y,w,48,null,color==='dark'?'#827969':'#cfa264',1)
  u.text(label,x+w/2,y+24,19,ivory,'center',false,w-15)
  u.hit(x,y,w,48,fn)
}
function summary(a,u,t){
  const s=a.sim,r=s.run,b=s.battle,ws=s.waveStat,paid=a.state.paid
  const win=a.state.result!=='lose',clear=a.state.result==='cleared',speed=a.G.D.speedBonusOf(b)
  const ratio=b.squadHp/b.squadMaxHp
  const rank=clear||speed>=2||(speed>=1&&ratio>=.85)?'S':(speed>=1||ratio>=.65?'A':'B')
  if(!a.tmp.start)a.tmp.start=t
  const dt=t-a.tmp.start
  u.bg(b.wave);u.rect(0,0,1280,720,'rgba(4,4,13,.76)')
  const color=win?gold:'#ff829e'
  const x=clear?498:320,w=640,top=103
  const base=Math.max(1,b.bossCfg.reward+(r.hero.rewardDelta||0))
  const {amount:interest,cap}=a.G.D.interestOf(r.gold-(ws.goldEarned||0),r.hero,s.hasContract('c_compound_ledger'))
  const per=a.G.D.RHYTHM.speedGoldPerHit
  const extra=(ws.goldEarned||0)-base-interest-speed
  const rows=win?[
    ['过关赏金','',base],
    ['存款利息','每存 5G +1G，上限 '+cap+'G',interest],
    ['速胜奖励',speed?'少承受 '+speed/per+' 次出伤 · 每次 '+per+'G':'已用完速胜奖励次数',speed]
  ]:[['通过章节','本局击败首领',r.chaptersCleared+' / 8'],['最高直伤',r.hero.name,r.peakHit+''],['本场回合',ws.capHit?'已达到回合上限':'',b.round+'']]
  if(win&&extra)rows.push(['额外收益','秘宝与队员效果',extra])
  if(!win){
    rows.push(['敌方剩余',b.bossCfg.name,Math.max(0,b.bossHp)+' 血'])
    if(b.lossReview?.title)rows.push([b.lossReview.title],[b.lossReview.tip])
    if(a.canRevive()){
      const sum=a.meta.calcRunShards(r.chaptersCleared,false,r.shardBonusMult,r.ascension)
      const daily=a.meta.data.dailyFirstRunDone?0:a.G.META.ECONOMY.DAILY_FIRST_RUN
      rows.push(['直接结算',daily?'含每日首局 +'+daily:'', '+'+(sum+daily)+' 碎片'])
    }
  }
  if(paid)rows.push(['结算碎片',[paid.daily?'每日首局 +'+paid.daily:'',paid.extra?'再领 +'+paid.extra:''].filter(Boolean).join('  '),'+'+(paid.base+paid.daily+(paid.extra||0))+' 碎片'])
  if(paid&&paid.merged)rows.push(['碎片合成','每 10 碎片合成 1 颗','+'+paid.merged+' 宝珠'])
  if(paid&&paid.unlocked&&paid.unlocked.length)rows.push(['永久解锁','新主将入队',paid.unlocked.join('、')])
  if(paid&&paid.bonus)rows.push(['进阶首通','进阶 '+r.ascension,'+'+paid.bonus+' 宝珠'])
  const next=paid&&a.meta.nextUnlock()
  if(next)rows.push([next.ready?'可以解锁了':'下一个解锁',next.name,next.ready?'可解锁':'还差 '+next.missing+' 宝珠'])
  const step=Math.min(49,Math.floor(225/rows.length)),h=306+step*rows.length,y=Math.round((720-h)/2)
  if(clear){
    frame(u,142,y,339,h,'#c49748')
    u.victory(r,152,y+15,319)
    u.text('八章凯旋',311,y+345,32,gold,'center')
    u.text(r.hero.name+'   ·   '+a.meta.getAscension(r.ascension).name,311,y+387,20,ivory,'center')
    u.text(r.totalKills+' 战告捷',311,y+423,18,soft,'center')
  }
  frame(u,x,y,w,h,win?'#ab884f':'#ae4057')
  u.rect(x+25,y+22,58,58,'#090c16','#685342',1)
  u.unit(b.bossCfg.unitId,x+54,y+73,47,'idle',true,t,1,52)
  u.text(clear?'全 8 章通关':'第 '+b.wave+' / 8 章 · '+(b.isOutpost?'前哨':'首领'),x+102,y+34,16,color)
  u.text((win?'击败 ':ws.capHit?'回合耗尽 · ':'不敌 ')+b.bossCfg.name,x+102,y+63,28,ivory)
  if(win){
    const c={S:gold,A:'#bfb0ff',B:'#81d8ff'}[rank]
    u.ctx.save();u.ctx.translate(x+w-63,y+53);u.ctx.rotate(-.095)
    u.rect(-38,-31,76,62,c+'0f',c);u.rect(-34,-27,68,54,null,c+'70',1)
    u.text(rank,0,-6,38,c,'center');u.text('评价',0,18,13,c,'center')
    u.ctx.restore()
  }
  u.line(x+25,y+95,x+w-25,y+95,color+'55',1)
  u.rect(x+24,y+110,w-48,41,'#171a2b',color+'44',1)
  const hp=win?r.squadHp:Math.max(0,b.squadHp)
  const heal=win&&!clear&&!b.isOutpost?hp-Math.max(1,b.squadHp):0
  const life=(heal>0?b.squadHp+' → ':'')+hp+'/'+b.squadMaxHp+(heal>0?' (+'+heal+')':'')
  u.text(b.round+' 回合 · 出伤 '+(b.hitsLanded||0)+' 次    ·    生命 '+life+'    ·    最高单次 '+r.peakHit,x+w/2,y+131,18,ivory,'center',false,w-62)
  rows.forEach(([label,hint,val],i)=>{
    const py=y+161+i*step
    u.rect(x+25,py,w-50,step-4,i%2?'#101727':'#151b2b')
    if(val===undefined)return u.text(label,x+41,py+step/2-2,17,soft,'left',false,w-82)
    u.text(label,x+41,py+step/2-2,18,ivory)
    u.text(hint,x+181,py+step/2-2,16,soft,'left',false,235)
    u.text(typeof val==='string'?val:(val>=0?'+':'')+val+'G',x+w-40,py+step/2-2,20,val?color:'#838597','right',false,163)
  })
  const py=y+h-133
  shade(u,x+24,py,w-48,54,['#332631','#1a1723'])
  u.coin(x+48,py+27,18)
  u.text(win?'本场合计':'持有宝珠',x+69,py+27,17,ivory)
  const count=Math.min(1,Math.max(0,dt/550))
  const shown=Math.round(count*(ws.goldEarned||0))
  u.text(win?'+'+shown+'G':a.meta.data.orbs+' 颗',x+222,py+27,28,color,'center')
  u.text(win?'现有金币':'持有碎片',x+351,py+27,17,soft)
  u.text(win?(r.gold-ws.goldEarned+shown)+'G':a.meta.data.shards+' / 10',x+w-39,py+27,25,gold,'right')
  const evo=win&&!clear&&!b.isOutpost&&a.G.META.heroEvoStageAfter(r.hero.id,b.wave)
  const label=paid?'返回选将台':!win?'直接结算':evo?(r.hero.evoFx.contracts?'签订契约':'选择主将进化（'+(evo===2?'Ⅱ':'Ⅲ')+'阶）'):'前往商店'
  const split=a.canRevive()||a.canDoubleRun()
  if(a.canRevive())cta(u,x+24,y+h-66,282,'看广告复活 · 回 '+Math.max(1,Math.round(b.squadMaxHp*a.G.D.REVIVE_HP_PCT))+' 血重试',a.revive,'gold')
  else if(split){
    const unlock=next&&!next.ready&&(next.cost-a.meta.data.orbs)*a.G.META.ECONOMY.SHARDS_PER_ORB<=a.meta.data.shards+paid.base
    cta(u,x+24,y+h-66,282,'看广告再领 '+paid.base+' 碎片'+(unlock?' · 可解锁'+next.name:''),a.doubleRun,'gold')
  }
  cta(u,split?x+320:x+24,y+h-66,split?296:w-48,label,a.next,!win?'dark':clear?'gold':'red')
}
function choices(a,u,t){
  const r=a.sim.run,b=a.sim.battle,evo=a.state.evolution
  u.bg(b?b.wave:r.wave);u.rect(0,0,1280,720,'rgba(5,5,11,.88)')
  if(!evo){
    const options=b.hand.filter(h=>a.state.pick.includes(h.uid)),width=Math.min(230,1160/options.length-16)
    u.text('挑牌  ·  选择一张新抽到的牌离场',640,105,32,ivory,'center')
    options.forEach((o,i)=>{
      const x=640+(i-options.length/2)*(width+16)+8
      frame(u,x,172,width,371,'#785d42')
      u.cardArt(o,x+2,174,width-4,242,t)
      u.rect(x+4,370,width-8,41,'#090714e0')
      u.text(o.shortName||o.name,x+width/2,390,22,ivory,'center',false,width-10)
      u.rich(o.short||o.desc,x+width/2,446,width-20,18,ivory,24,3)
      u.hit(x,172,width,371,()=>a.pick(o))
    })
    return
  }
  const hero=a.meta.getHero(r.hero.id),opts=evo.options
  frame(u,100,60,1080,600,'#b1905c')
  u.img(hero.portrait,124,82,390,385,'cover')
  shade(u,124,316,390,151,['#0c0a1000','#0c0a10f9'])
  u.rect(124,82,390,385,null,'#a9895b',1)
  u.text('NO.'+(hero.code||'01')+'   '+(hero.codename||hero.title),144,390,19,gold)
  u.text(hero.name,143,431,36,ivory)
  const prev=r.heroEvolutions.map(e=>e.name+' · '+e.desc)
  u.wrap(hero.skillName+' · '+hero.desc,126,492,382,17,ivory,23,4)
  if(prev.length)u.wrap(prev[prev.length-1],126,600,382,16,mint,21,2)
  u.hit(124,82,390,553,()=>a.info(hero.name,[hero.desc,...prev].join('\n\n')))
  u.text(evo.badge||(evo.initial?"开局契约":'第 '+b.wave+' 章突破    ·    '+(evo.stage===2?'Ⅰ → Ⅱ':'Ⅱ → Ⅲ')+' 阶'),544,104,17,gold)
  u.text(evo.initial?'开局契约':hero.id==='hero_10'?'深渊契约':'主将进化',542,143,34,ivory)
  u.text(evo.quote||'选择一项能力，本局持续生效。',544,184,18,soft,'left',false,595)
  const step=425/opts.length
  opts.forEach((o,i)=>{
    const x=542,y=211+i*step,ac=o.kind==='exclusive'||o.kind==='contract',c=ac?gold:'#9ecaff'
    shade(u,x,y,610,step-10,ac?['#392b25','#211c21']:['#1c2334','#111526'])
    u.rect(x,y,610,step-10,null,ac?'#b9965a':'#3f526c',1)
    const icon=u.AceArt.choice(o.id)
    if(typeof icon==='string')u.img(icon,x+16,y+step/2-36,60,60,'contain')
    else u.ctx.drawImage(icon,x+16,y+step/2-36,60,60)
    u.text(o.name,x+93,y+26,24,c)
    u.text(ac?'专属':'通用',x+589,y+27,16,c,'right')
    u.wrap(o.desc,x+93,y+56,482,18,ivory,23,Math.max(2,Math.floor((step-57)/23)))
    u.hit(x,y,610,step-10,()=>{
      const sale=o.fx&&o.fx.grantRelicId&&a.G.META.contractSale(r)
      if(sale)a.confirm(o.name,'秘宝栏已满，将售出'+sale.relic.name+'获得 '+sale.gold+'G。是否继续？',()=>a.evolve(o))
      else a.evolve(o)
    })
  })
}
module.exports={summary,choices}
