'use strict'
const createCore=require('./core'), storage=require('./save')
const config=require('./config')
module.exports=function createApp(wx,player,rnd){
  const prev=storage.read(wx)
  const metaJSON=prev.meta?JSON.stringify(prev.meta):null
  const G=createCore({getItem:()=>metaJSON,setItem(){}},rnd), M=G.META, meta=M.manager
  const state=Object.assign({sound:true,guide:true,pack:null,records:[]},prev.state)
  const a={G,meta,state,savedRaw:prev.savedRaw,sim:null,tmp:{},scene:'home',modal:null,adBusy:false}
  if(prev.active){
    const s=a.sim=Object.assign(new G.SimRun(G,prev.active.cfg),prev.active)
    if(s.shop)for(const o of s.shop.goodsOffers||[]){
      if(o.kind==='relic')o.tpl=G.D.RELICS.find(r=>r.id===o.tpl.id)||o.tpl
    }
  }
  a.toast=msg=>{a.notice={msg,until:Date.now()+2400}}
  if(prev.restored)a.toast('已从上一次有效备份恢复进度')
  a.info=(title,body)=>{a.modal={title,body,page:0}}
  a.confirm=(title,body,fn)=>{a.modal={title,body,fn,page:0}}
  const teaching=()=>!!(a.sim&&a.sim.run&&a.sim.run.isTutorial)
  a.save=()=>{
    if(teaching())return
    try{storage.write(wx,a);a.saveFailed=false}
    catch(e){a.saveFailed=true;console.error('本地存档失败',e)}
  }
  a.audio=()=>player.music(!a.adBusy&&a.state.sound?(a.scene==='battle'?'daybreak':'skyward'):null)
  a.sfx=name=>{if(a.state.sound&&!a.adBusy)player.effect(name)}
  a.cut=(_kind,enter)=>enter()
  a.go=scene=>{
    a.tmp={};a.scene=scene;a.modal=null;a.vault=null;a.dailyOpen=false
    if(scene!=='home'&&scene!=='camp')a.state.route=scene
    a.audio();a.save()
  }
  a.home=()=>teaching()?a.tutorialExit():a.go('home')
  a.resume=()=>{
    if(!a.sim)return
    if(a.state.pending)return a.afterAction(true)
    a.go(a.state.route||'battle')
  }
  a.hasAd=()=>Boolean(!teaching()&&config.adUnitId&&wx.createRewardedVideoAd)
  let ad
  a.reward=(fn,cancel=()=>{},valid=()=>true)=>{
    if(a.adBusy||!a.hasAd()||!valid())return cancel()
    const scene=a.scene,tmp=a.tmp,sim=a.sim
    a.adBusy=true;a.audio()
    let done=false,showing=false,timer
    const current=()=>scene===a.scene&&tmp===a.tmp&&sim===a.sim&&valid()
    const finish=(completed,discard=false)=>{
      if(done)return
      done=true;clearTimeout(timer)
      if(ad){
        try{ad.offClose(close);ad.offError(fail);if(discard&&ad.destroy)ad.destroy()}
        catch(e){console.warn('视频释放失败',e);discard=true}
        if(discard)ad=null
      }
      a.adBusy=false;a.audio()
      if(completed&&current()){
        meta.recordAdWatch()
        fn();a.save()
      }else{
        cancel()
        if(!completed)a.toast('视频未完成，未消耗次数')
      }
    }
    const close=r=>{if(showing)finish(r?.isEnded===true)},fail=()=>finish(false,true)
    try{
      if(!ad)ad=wx.createRewardedVideoAd({adUnitId:config.adUnitId})
      timer=setTimeout(fail,15000)
      ad.onClose(close);ad.onError(fail)
      ad.load().then(()=>{
        if(done)return
        if(!current())return fail()
        showing=true
        return ad.show()
      }).then(()=>{
        if(done)return
        clearTimeout(timer)
        timer=setTimeout(fail,180000)
      }).catch(fail)
    }catch(e){fail()}
  }
  function evolve(stage,initial){
    const r=a.sim.run
    const {options,badge,quote}=M.pickHeroEvolutionOptions(r.hero.id,stage,r.heroEvolutions.map(e=>e.id),r)
    if(!options.length)return initial?a.launch():shop()
    a.state.evolution={options,stage,initial,badge,quote}
    a.go('evolution')
  }
  function shop(){
    const s=a.sim
    s.openShop();s.run.phase='shop';s.battle=null
    a.go('shop')
  }
  a.evolve=choice=>{
    const s=a.sim,r=s.run,p=a.state.evolution
    if(!p||!p.options.includes(choice))return
    if(choice.id!=='contract_decline'){
      r.heroEvolutions.push(choice)
      const amount=(choice.fx||{}).immediateAllSlotsUp
      if(amount)for(const id of Object.keys(r.slotLevels))r.slotLevels[id]+=amount
      s.refreshEffectiveHero();M.applyEvolutionGrants(r,choice,G.D)
    }
    a.state.evolution=null
    p.initial?a.launch():shop()
  }
  a.start=cfg=>{
    function begin(){
      if(cfg.isTrial?!meta.markHeroTrialed(cfg.heroId):!meta.data.unlockedHeroes.includes(cfg.heroId))return a.toast('请选择可用的主将')
      if(!cfg.isTrial)meta.setSelectedPlayableHero(cfg.heroId)
      if(meta.data.prepWishTheme)meta.consumePrepWish()
      const s=a.sim=new G.SimRun(G,{heroId:cfg.heroId,themes:cfg.themes,ascension:cfg.ascension,ads:false})
      s.waveStats=[];s.startNewRun()
      s.run.isTrial=!!cfg.isTrial;s.run.randomHeroSortie=!!cfg.randomHeroBonus
      s.run.shardBonusMult=cfg.randomHeroBonus?1.25:1
      s.run.adRerollLeft=a.hasAd()?1:0
      Object.assign(a.state,{pack:null,pending:null,pick:null,evolution:null,result:null,paid:null,revive:a.hasAd(),refreshed:false})
      if(s.run.hero.evoFx&&s.run.hero.evoFx.contracts)return evolve(2,true)
      a.launch()
    }
    const depart=()=>{
      const go=()=>a.cut('sortie',begin)
      if(!cfg.isTrial||meta.heroTrialStatus(cfg.heroId)==='free')return go()
      const date=meta.data.dailyDate
      a.reward(go,undefined,()=>meta.heroTrialStatus(cfg.heroId)==='ad'&&meta.data.dailyDate===date)
    }
    if(a.sim)a.confirm('开始新的远征','将替换上次未结束的远征。已获得的宝珠、碎片和解锁内容保留。',depart)
    else depart()
  }
  a.nextBoss=()=>{
    if(a.scene!=='shop'||teaching())return null
    const {wave,stage='boss',encounterSeq}=a.sim.run
    return stage==='boss'?{...G.D.getStageEncounter(wave,stage,encounterSeq),chapter:wave}:null
  }
  a.launch=()=>{
    const s=a.sim
    if(a.state.pack)return a.toast('请先选完卡包')
    const enter=()=>{
      s.run.phase='battle';s.shop=null
      s.startWaveBattle(s.run.wave,s.run.stage)
      a.state.result=null
      a.go('battle')
      if(teaching())a.tutorialLaunched()
    }
    if(a.scene!=='shop'||teaching())return enter()
    const boss=a.nextBoss()
    a.cut(boss?'boss':'battle',enter,boss)
  }
  a.skip=()=>{
    if(a.state.pack)return
    const result=a.sim.skipOutpost()
    if(result==='stay_shop'){a.save();a.toast('跳过前哨，已领取 8 金币')}
    else if(result)a.launch()
  }
  function award(id){
    if(teaching())return
    const res=meta.unlockAchievement(id)
    if(res)a.toast('成就 · '+res.ach.name+'   +'+res.ach.shards+' 碎片')
  }
  // 在原结算函数边界采集动画事件。动画期间已落盘，再进游戏只处理未显示的结算。
  function act(method,arg){
    const s=a.sim, E=G.E,b=s.battle,events=[],bossEvents=[]
    if(a.state.pending||a.state.pick||a.scene!=='battle')return {events,bossEvents}
    function record(list){
      for(const e of list||[]){
        if(e.type==='ach_trigger'&&e.id)award(e.id)
        events.push(e)
      }
    }
    s.E=Object.assign({},E,{
      executeStrike(...args){
        const res=E.executeStrike(...args)
        record(res.events)
        for(const k of [1,5,20])if(res.directDmg>=k*1000)award('ach_hit_'+k+'k')
        if(b.squadShield>=100)award('ach_shield_100')
        return res
      },
      onBossActAndRoundEnd(...args){
        const before={squadHp:b.squadHp,slots:args[1].slice()}
        const list=E.onBossActAndRoundEnd(...args)
        if(b.squadHp<=0||b.round>=G.D.HARD_ROUND_CAP)b.lossReview=G.mainMethods._lossReview(b,list,before)
        bossEvents.push(...list)
        if(b.bossHp<=0&&list.some(e=>e.type==='poison_tick'))award('ach_poison_kill')
        return list
      },
      onDiscard(...args){
        const res=E.onDiscard(...args)
        record(res.events);return res
      },
      afterSwap(...args){
        const list=E.afterSwap(...args,{manualPick:true})
        if(list.pickCandidates)a.state.pick=list.pickCandidates.map(c=>c.uid)
        record(list);return list
      }
    })
    try{a.state.pending=s[method](arg)}
    finally{s.E=E}
    a.save()
    return {events,bossEvents,status:a.state.pending}
  }
  a.strike=slots=>act('strike',slots)
  a.discard=uids=>act('discard',uids)
  a.pick=card=>{
    const s=a.sim
    if(!a.state.pick||!a.state.pick.includes(card.uid))return
    G.E.resolvePickDraw(s.battle,card,s.run.roster)
    a.state.pick=null
    s.run.gold=s.battle.gold
    if(s.battle.bossHp<=0){a.state.pending=s.finishBattle(true);a.afterAction()}
    else a.go('battle')
  }
  function settle(clear,declinedRevive=false){
    if(a.state.paid)return
    const s=a.sim,r=s.run
    const base=meta.calcRunShards(r.chaptersCleared,clear,r.shardBonusMult,r.ascension)
    const grants=meta.addShards(base),first=meta.claimDailyFirstRun()
    const asc=clear?meta.recordAscensionClear(r.ascension):{bonusOrbs:0,unlockedHeroes:[]}
    a.state.paid={base,daily:first.shards,bonus:asc.bonusOrbs,merged:grants.mergedOrbs+first.mergedOrbs,unlocked:asc.unlockedHeroes.map(h=>h.name),declinedRevive}
    a.addRecord({themes:r.activeThemes.slice(),hero:r.hero.name,chapter:s.battle.wave,chapters:r.chaptersCleared,clear,peak:r.peakHit,asc:r.ascension,kills:r.totalKills})
    a.save()
  }
  a.canDoubleRun=()=>{
    const p=a.state.paid
    return !!(p&&p.base>0&&!p.extra&&!p.declinedRevive&&a.scene==='summary'&&a.hasAd())
  }
  a.doubleRun=()=>{
    const p=a.state.paid
    if(!a.canDoubleRun())return
    a.reward(()=>{
      p.extra=p.base
      p.merged+=meta.addShards(p.extra).mergedOrbs
      a.toast('已再领 '+p.extra+' 碎片')
    },undefined,()=>a.state.paid===p&&a.canDoubleRun())
  }
  a.canRevive=()=>a.state.result==='lose'&&!a.state.paid&&a.state.revive&&a.hasAd()&&a.sim.run.wave>=3
  a.revive=()=>{
    if(!a.canRevive())return
    a.reward(()=>{
      a.state.revive=false
      const r=a.sim.run
      r.squadHp=Math.max(1,Math.round(a.sim.battle.squadMaxHp*G.D.REVIVE_HP_PCT))
      a.launch()
    },undefined,a.canRevive)
  }
  a.afterAction=restoring=>{
    const status=a.state.pending
    if(!status)return
    a.state.pending=null
    if(teaching())return a.tutorialAfter(status)
    if(status==='continue'){
      if(a.state.pick)return a.go('pick')
      if(restoring)return a.go('battle')
      return a.save()
    }
    const s=a.sim,r=s.run,b=s.battle
    a.state.pick=null;a.state.result=status
    if(status!=='lose'&&(b.isOutpost||status==='cleared'))G.E.onHeroBattleWon(b,r)
    if(!a.state.refreshed){
      meta.data.guaranteedNextThemes=meta.data.guaranteedNextThemes.filter(id=>!r.activeThemes.includes(id))
      meta.refreshPrepPoolAfterRun(r.hero.id);a.state.refreshed=true
    }
    if(status!=='lose'){
      a.sfx('win')
      if(!b.isOutpost){
        if(b.wave===1)award('ach_first_w1')
        if(b.wave>=4)award('ach_clear_w4')
        if(b.wave>=8)award('ach_clear_w8')
      }
    }
    a.scene='summary';a.state.route='summary'
    if(status==='cleared'||(status==='lose'&&!a.canRevive()))settle(status==='cleared')
    a.go('summary')
  }
  a.next=()=>{
    const s=a.sim,b=s.battle
    if(a.state.result==='win'){
      const stage=b.isOutpost?0:M.heroEvoStageAfter(s.run.hero.id,b.wave)
      if(stage)return evolve(stage,false)
      return a.cut('shop',shop)
    }
    if(!a.state.paid){settle(false,a.canRevive());return}
    a.sim=null;a.state.route=null;a.go('camp')
  }
  a.gallery=filter=>{
    const scene=a.scene,tmp=a.tmp,vault=a.vault
    a.scene='camp';a.tmp={};a.vault=null
    require('./camp').gallery(a,typeof filter==='string'?filter:undefined)
    a.tmp.externalBack=()=>{a.tmp=tmp;a.scene=scene;a.modal=null;a.vault=vault}
  }
  a.restart=()=>{
    if(teaching())return a.tutorialExit()
    a.confirm('重新出征','结束本次远征，返回点将台重新挑选主将？',()=>{
      a.sim=null
      Object.assign(a.state,{pack:null,pick:null,pending:null,result:null,route:null,evolution:null,paid:null})
      a.go('camp')
    })
  }
  require('./vault')(a)
  require('./daily')(a)
  a.inspect=()=>{a.tmp.deck={kind:'roster'}}
  a.credits=()=>a.info('制作与许可','王女远征队    微信小游戏版\n\n原创音乐   云端来信  /  破晓航线\n部分像素素材   Duelyst · Counterplay Games\nCC0 1.0 Universal，详见资源包内 CC0.txt。\n像素字体   ExpeditionPixel，基于 TakWolf 缝合像素体（OFL 1.1）\n粒子特效   PixelFX · Patch / Hugo Duprez（MIT）\n\n游戏进度、成就与偏好保存在本机微信存储中。删除本地数据或更换设备可能丢失进度。'+(a.hasAd()?'\n激励视频由微信提供，观看由玩家自行选择。':''))
  require('./tutorial')(a)
  return a
}
