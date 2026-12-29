(() => {
  const {envId, publicBaseUrl}=window.QueenCloud;
  const queue=[];
  const key='hupu_queen_pending_weekly_v1';
  // Only replay events for runs already bound to an account on the server.
  // An unacknowledged start must never be assigned to the next login.
  const week=()=>Math.floor((Date.now()+8*3600000+3*86400000)/604800000);
  function save(){
    const pendingStarts=new Set(queue.filter(x=>x.action==='start').map(x=>x.run));
    try{
      localStorage.setItem(key,JSON.stringify({week:week(),events:queue.filter(x=>!pendingStarts.has(x.run)).slice(-80)}));
    }catch{}
  }
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved?.week===week() && Array.isArray(saved.events))queue.push(...saved.events.filter(e=>['submit','chapter'].includes(e?.action)).slice(-80));
  }catch{}
  let sending,retry;
  let delay=2000;
  async function request(event) {
    if(!window.ColorboxAI?.cloud?.request)throw Error('请在虎扑 App 内登录后查看全服周榜');
    let timer;
    try{
      const response=await Promise.race([window.ColorboxAI.cloud.request({
        url:publicBaseUrl+'/api/leaderboard'+(event?'/submit':''),
        method:event?'POST':'GET',data:event,envId,auth:true
      }),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('周榜连接超时，请刷新')),10000);})]);
      const body=response?.data?.code!=null?response.data:response;
      if(response?.statusCode===401)throw Error('请先登录虎扑');
      if(response?.statusCode!==200 || ![0,200].includes(body?.code)){
        const error=Error(body?.message || response?.message || '周榜加载失败，请刷新');
        error.permanent=[400,409,413].includes(response?.statusCode);
        throw error;
      }
      if(event?!body.data?.ok:!Array.isArray(body.data?.entries))throw Error('战绩数据异常，请刷新');
      return body.data;
    } finally{clearTimeout(timer);}
  }
  let warning='';
  function drain(){
    if(!sending && queue.length)sending=(async()=>{
      while(queue.length){
        const current=queue[0];
        try{await request(current);}
        catch(e){
          warning=e.message||'同步失败';
          if(!e.permanent){
            clearTimeout(retry);
            if(delay<=16000){
              retry=setTimeout(drain,delay);
              delay*=2;
            }
            return;
          }
          queue.shift();save();
          continue;
        }
        queue.shift();save();
        clearTimeout(retry);delay=2000;warning='';
      }
    })().finally(()=>{sending=null;});
    return sending;
  }
  window.addEventListener?.('online',()=>{delay=2000;void drain();});
  if(queue.length && window.ColorboxAI?.cloud?.request)void drain();
  window.QueenWeekly={
    event(action,run,chapters=0,peak=0){
      if(!run || !window.ColorboxAI?.cloud?.request)return;
      queue.push({action,run,chapters,peak:Math.min(9999,Math.max(0,Math.trunc(peak||0)))});
      save();
      void drain();
    },
    async load(){
      await drain();
      const board=await request();
      return {...board,warning:warning && '战绩未同步 · '+warning};
    }
  };
})();
