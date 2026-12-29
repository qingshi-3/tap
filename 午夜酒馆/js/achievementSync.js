// TapTap only mirrors local receipts. No SDK callback writes to the save or wallet.
(() => {
  'use strict';
  const MT=window.MT, ids=MT.ACHIEVEMENT_IDS;
  const display=new Map(Object.entries(ids).map(([name,id])=>[id,name]));
  const key='mt_achievement_sync_v1';
  const primary='mt_v14_2_meta_v1';
  const supported=()=>typeof window.tap?.createAchievementManager==='function' &&
    Object.keys(ids).length===40 && MT.V14_TAP.ACHIEVEMENTS.every(a=>ids[a.id]);
  let api, active, running=false, timer, message='', retry=0, epoch=0;
  const manualSent=new Set();
  const change=text=>{message=text;MT.AchievementSync.onChange?.();};
  function manager(){
    if (api) return api;
    const mgr=window.tap.createAchievementManager({toastEnable:false});
    mgr.registerListener({
      onAchievementSuccess(code,info){finish(info?.achievementId,true);},
      onAchievementFailure(id,code){finish(id,false,code);}
    });
    api=mgr;
    return mgr;
  }
  function finish(id,ok,code){
    if (!active || (String(id)!==active.id && id!==display.get(active.id))) return;
    clearTimeout(active.timeout);
    const done=active.done;
    active=null;
    done({ok,code});
  }
  function unlock(id,requestId=id){
    return new Promise(done=>{
      active={id,done,timeout:setTimeout(()=>finish(id,false,'timeout'),9000)};
      try {manager().unlockAchievement({achievementId:requestId});}
      catch {finish(id,false,'sdk');}
    });
  }
  function committed(){
    const b=MT.V14_TAP.bridge,m=MT.V14_META?.manager;
    if(!m?._lastGood || m._settling || m._unsupportedRun || b.localWriteFailed ||
       b.cloudFrozen || (b.caps?.canCloud && (!b.cloudBase || b.initialRead)) ||
       (window.MT.SaveStorage || window.localStorage).getItem(primary)!==m._lastGood)return null;
    const data=JSON.parse(m._lastGood);
    if(data.achievementCatalog!==1 || !Array.isArray(data.unlockedAchievements))return null;
    return [...new Set(data.unlockedAchievements.filter(id=>Object.hasOwn(ids,id)).map(id=>ids[id]))];
  }
  function link(){
    const saved=JSON.parse(window.localStorage.getItem(key)||'null');
    if(saved!==null && (!saved?.owner || !Array.isArray(saved.sent)))throw Error('invalid receipt');
    return saved;
  }
  function state(){
    if(!supported())return null;
    try {
      const list=committed();
      if(!list?.length)return {text:list===null&&MT.V14_META?.manager?._lastGood?'等待存档确认':'',disabled:true};
      const bound=link(),sent=bound?new Set(bound.sent):manualSent;
      if(running)return {text:message,disabled:true};
      if(!bound && MT.HonorSync.hasOwner() && manualSent.size)return {text:'开启自动同步',disabled:false};
      if(list.every(x=>sent.has(x)))return {text:'已同步',disabled:true};
      return {text:message||'同步成就',disabled:false};
    }catch{return {text:'同步已暂停',disabled:true};}
  }
  function schedule(){
    if (!supported() || running || timer) return;
    try {
      const saved=link();
      if(!saved || !committed()?.some(id=>!saved.sent.includes(id)))return;
      timer=setTimeout(()=>flush(false),Math.min(120000,800*2**retry));
    } catch { /* Retain game data and allow a manual retry. */ }
  }
  async function flush(manual){
    if(running || !supported())return;
    clearTimeout(timer);
    timer=null;
    const session=epoch;
    running=true;
    let issue='',transient=false;
    try{
      const all=committed();
      if(!all?.length)return;
      const bound=link();
      if(!manual&&!bound)return;
      change('核对账号…');
      const owner=await MT.HonorSync.verifiedOwner();
      if(owner===false || (bound && bound.owner!==owner)) {
        issue='请切回原账号';return;
      }
      if(!owner&&!manual)return;
      // Without a verified account, only the explicitly confirmed list may run,
      // and only while this page stays in the foreground.
      const sent=owner?new Set(bound?.sent||[]):manualSent;
      if(owner && !bound)window.localStorage.setItem(key,JSON.stringify({owner,sent:[]}));
      const todo=all.filter(id=>!sent.has(id));
      for(const [i,id] of todo.entries()){
        if(i && owner && await MT.HonorSync.verifiedOwner()!==owner){
          issue='请切回原账号';break;
        }
        if(epoch!==session || document.hidden || !committed()?.includes(id) ||
           (owner?link()?.owner!==owner:link() || MT.HonorSync.hasOwner())){
          issue='同步已暂停';break;
        }
        change('同步中 '+(i+1)+' / '+todo.length);
        let result=await unlock(id);
        // Some hosts take the developer's display ID. Only retry an explicit
        // invalid-ID error, never a timeout or an ambiguous service failure.
        if(!result.ok && Number(result.code)===80020 && display.has(id)){
          if(await MT.HonorSync.verifiedOwner()!==owner || epoch!==session || document.hidden ||
             !committed()?.includes(id)){issue='同步已暂停';break;}
          result=await unlock(id,display.get(id));
        }
        if(epoch!==session){issue='同步已暂停';break;}
        if(result.ok){
          if(owner && (await MT.HonorSync.verifiedOwner()!==owner ||
             link()?.owner!==owner || session!==epoch)){issue='同步已暂停';break;}
          sent.add(id);
          if(owner)window.localStorage.setItem(key,JSON.stringify({owner,sent:[...sent]}));
        } else {
          issue=Number.isInteger(Number(result.code))?'重试 · '+result.code:'重试同步';
          transient=Number(result.code)!==80020;
          if(result.code!=='timeout' && transient)break;
        }
        if(i+1<todo.length)await new Promise(r=>setTimeout(r,300));
      }
    }catch{issue='重试同步';transient=true;}
    finally{
      running=false;
      change(issue);
      if(!issue){retry=0;schedule();}
      else if(transient && retry<6 && !document.hidden){retry++;schedule();}
    }
  }
  MT.AchievementSync={state,schedule,confirm:()=>flush(true),open(){
    try{manager().showAchievements();return true;}catch{return false;}
  }};
  window.addEventListener('DOMContentLoaded',schedule);
  window.addEventListener('online',schedule);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){epoch++;manualSent.clear();}
    else schedule();
  });
})();
