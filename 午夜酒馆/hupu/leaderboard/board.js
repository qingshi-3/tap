// Shared rendering for the game and the standalone preview, adapted from colorbox-leaderboard-template.
(() => {
  function el(tag,cls,text) {
    const node=document.createElement(tag);
    node.className=cls;
    if(text!=null)node.textContent=text;
    return node;
  }
  function button(text,fn) {
    const b=el('button','wr-button',text);
    b.type='button'; b.onclick=fn; return b;
  }
  function renderLeaderboard(board,entries,weekly,endless=false) {
    const table=el('div',endless?'wr-table wr-endless':'wr-table');
    const row=(fields,cls)=>{
      const line=el('div','wr-row '+cls);
      for (const x of fields) line.append(el('span','',x));
      table.append(line);
    };
    row(endless?['排名','主将','进阶','已攻克层数']:['排名',weekly?'远征队':'主将','通关章数','单手最高直伤','荣耀分'],'wr-head');
    for(const item of entries){
      const r=item.rank;
      row(endless?[r,item.heroName,item.asc,item.floor+' 层']:[r,item.displayName+(item.isCurrent?' · 我':''),item.kills+' 章',
        item.peakHit.toLocaleString('zh-CN'),item.score.toLocaleString('zh-CN')],
        'wr-place-'+r+(item.isCurrent?' wr-mine':''));
    }
    board.replaceChildren(table);
  }
  window.QueenBoard = function({summary,body,load,local,endless,preview=false}){
    const records=Array.isArray(endless) ? endless
      .filter(x=>x && Number.isSafeInteger(x.floor) && x.floor>0)
      .sort((a,b)=>b.floor-a.floor || b.asc-a.asc).slice(0,10) : [];
    const bar=el('div','wr-bar'), mine=el('strong','wr-rank');
    const panel=el('div','wr-panel');
    const weekly=button('全服周榜',()=>select('weekly'));
    const history=button('本机战绩',()=>select('local'));
    const retry=button('刷新',()=>select('weekly'));
    const rules=el('div','wr-rules');
    const personal=button('无尽战绩',()=>select('endless'));
    bar.append(weekly, history);
    if(records.length)bar.append(personal);
    bar.append(mine, retry);
    summary.replaceChildren(bar,rules);
    body.replaceChildren(panel);
    let serial=0;
    function showStatus(text){panel.replaceChildren(el('p','wr-status',text));}
    async function select(mode){
      const remote=mode==='weekly';
      const n=++serial;
      body.scrollTop=0;
      weekly.setAttribute('aria-pressed',String(remote));
      history.setAttribute('aria-pressed',String(mode==='local'));
      personal.setAttribute('aria-pressed',String(mode==='endless'));
      retry.hidden=!remote;
      if(mode==='endless'){
        rules.textContent='按已攻克层数排名，同层进阶高者优先　·　保留本机前 10 局';
        mine.textContent='个人最高　'+records[0].floor+' 层';
        renderLeaderboard(panel,records.map((x,i)=>({...x,rank:i+1})),false,true);
        return;
      }
      rules.textContent='每章 10,000 分 ＋ 单手最高直伤（上限 9,999）'+(remote?'　同分先到优先 · 北京时间周一 00:00 重置':'　保留本机前 10 局');
      mine.textContent=remote?'正在加载…':'本机最佳战绩';
      showStatus('正在加载战绩…');
      try {
        const {entries,me,warning}=remote ? await load() : {entries:local().map((x,i)=>({...x,rank:i+1,displayName:x.heroName}))};
        if(n!==serial || !panel.isConnected)return;
        if(remote)mine.textContent=(preview?'演示数据　':'')+(me?'我的排名　'+me.rank+' 名　·　'+me.score.toLocaleString('zh-CN')+' 分':'本周暂未上榜');
        if(warning)rules.textContent=warning;
        if(!entries.length)showStatus(remote?'本周暂无成绩，通关至少一章并结算后即可上榜。':'本机尚无战绩，完成一局后再来看看。');
        else renderLeaderboard(panel,entries,remote);
      } catch(error){
        if(n!==serial || !panel.isConnected)return;
        mine.textContent='周榜暂不可用';
        showStatus(error.message || '加载失败，请稍后刷新');
      }
    }
    select('weekly');
  };
})();
