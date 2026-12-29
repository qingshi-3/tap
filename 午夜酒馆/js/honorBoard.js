(() => {
  const groups=['巅峰竞技','主将殿堂','远征功勋','个人战绩'];
  const labels=['永久','本月'];
  const defs=[
    [['无尽之王','无尽最高通关层数',[0],'层'],['极速通关','八章主线最短通关时间',[0],''],['常胜将军','主线最高连续通关次数',[0],'连胜']],
    [['主将无尽榜','指定主将最高通关层数',[0],'层']],
    [['远征达人','累计通关八章主线',[0,1],'次'],['屠龙勇士','累计击败章末首领',[1],'次'],['无尽征服者','累计攻克无尽层数',[1],'层']],
    [['主线战绩','本机保存的主线成绩',[],'章'],['无尽战绩','本机保存的无尽成绩',[],'层']]
  ];
  const icons=[
    'M3 5l5 3 4-6 4 6 5-3-2 12H5L3 5ZM6 21h12M12 9v4',
    'M12 2l9 4v6q-1 6-9 10-8-4-9-10V6L12 2ZM12 6l3 5-3 5-3-5Z',
    'M6 3h12v6q0 6-6 6T6 9V3ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5m-5 1h10',
    'M5 3h14v18H5zM9 3v18m3-13h4m-4 4h4',
    'M15 5l-7 7 7 7',
    'M12 2a10 10 0 1 0 .01 0M9 9a3 3 0 1 1 5 2.2Q12 12 12 14m0 3v.1'
  ];
  const icon=i=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[i]}"/></svg>`;
  function medal(n){
    if(n>3)return '<span class="plain">'+n+'</span>';
    const [hi,lo,base]=[['#fff2b0','#c77720','#9a2c28'],['#fff','#86a6cb','#394d70'],['#ffd2aa','#b65e3b','#613729']][n-1];
    return `<svg class="medal" viewBox="0 0 78 64"><defs><linearGradient id="m${n}" x2="0" y2="1"><stop stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></linearGradient></defs>
    <path fill="${base}" stroke="${lo}" d="M25 31l-7 28 10-5 6 7 5-20 5 20 6-7 10 5-7-28Z"/>
    <g fill="url(#m${n})" stroke="${lo}" stroke-width=".7">${['','translate(78 0) scale(-1 1)'].map(t=>`<path transform="${t}" d="M29 21Q14 20 2 10q3 13 15 17l-11-3q3 9 15 11l-10-1q3 8 17 9Z"/>`).join('')}
    <path d="M39 2l6 10 11-5-3 13H25L22 7l11 5Z"/><path d="M39 10l19 11-3 19-16 13-16-13-3-19Z"/></g>
    <path fill="${base}" stroke="${hi}" d="M39 14l15 9-3 15-12 10-12-10-3-15Z"/><text x="39" y="39" fill="${hi}" text-anchor="middle" font-family="Georgia" font-size="24" font-weight="bold">${n}</text></svg>`;
  }
  const esc=x=>String(x).replace(/[&<>"]/g,s=>'&#'+s.charCodeAt(0)+';');
  const btn=(key,i,t,on=false)=>`<button data-${key}="${i}" class="${on?'on':''}" aria-pressed="${on}">${t}</button>`;
  function formatTime(ms) {
    const digits=(n,width=2)=>String(n).padStart(width,'0');
    return digits(Math.floor(ms/60000))+':'+digits(Math.floor(ms/1000)%60)+'.'+digits(ms%1000,3);
  }
  const families=[['endless','speed','streak'],[],['wins','boss','floors']];
  // 只调整巅峰竞技的入口顺序，保留各榜的成绩键、单位与背景图编号。
  const arenaOrder=['streak','endless','speed'].map(id=>families[0].indexOf(id));
  const firstMetric=group=>group===0?arenaOrder[0]:0;
  const scope=['all','month'];
  window.addEventListener('DOMContentLoaded',()=>{
    const app=MT.app, heroes=MT.V14_META.HEROES_META;
    const panel=document.createElement('div');
    panel.style.cssText='position:absolute;inset:0;z-index:2147483600;display:none;pointer-events:auto';
    document.querySelector('#stage').append(panel);
    const root=panel.attachShadow({mode:'open'});
    root.innerHTML='<link rel="stylesheet" href="./css/honor.css?v=1"><section></section>';
    const screen=root.querySelector('section');
    let g=0,k=firstMetric(g),h=0,p=defs[g][k][2][0];
    const look = id => MT.Skins?.view(heroes[id]) || heroes[id];
    const face=id=>{
      const h=look(id);
      return `<img src="${h.portrait}" alt="" style="object-position:${h.avatarPos}">`;
    };
    let generation=0;
    const oldBoard=app.openLeaderboardModal.bind(app);
    const demo = MT.honorPreview;
    let refresh;
    function render(){
      refresh=null;
      const seq=++generation;
      const [title,rule,periods,unit]=defs[g][k],personal=g===3;
      const metrics=g===0?arenaOrder:defs[g].map((_,i)=>i);
      const hero=look(h);
      const key=personal?null:(g===1?hero.id:families[g][k])+'.'+scope[p];
      const scoreHere=()=> (MT.HonorRecords.backfill || MT.HonorRecords.snapshot)(app.meta.data,Date.now())[key];
      let localScore=key && scoreHere();
      const value=n=>key==='speed.all' ? formatTime(n) : n;
      const history = personal && (k ? app.meta.data.endlessRecords : app.tap.getLocalBoard());
      const records = personal && Array.isArray(history) ? history.filter(r=>r && typeof r.heroName==='string') : [];
      if(personal && k) records.sort((a,b)=>b.floor-a.floor||b.asc-a.asc);
      const rows=personal?records.map(r=>({
        name:r.heroName, score:k?r.floor:r.kills, detail:k?'进阶 '+(r.asc||0):r.date
      })):demo?demo(g,k,h,p,localScore):[];
      function row(r,i,mine=false){
        const name=String(r.name||'旅人');
        const initial=esc(Array.from(name)[0]);
        const portrait=r.avatar && /^https:\/\//.test(r.avatar)?'<img alt="" src="'+esc(r.avatar)+'">':initial;
        return `<div class="row place${i} ${mine?'mine':''}"><div>${mine?'<b>'+esc(i)+'</b>':medal(i)}</div>
          <div class="player"><i style="--tone:${(name.codePointAt(0)||0)%360}">${portrait}</i><span>${esc(name)}</span>${mine?'<small>我</small>':''}${r.detail?'<sub>'+esc(r.detail)+'</sub>':''}</div>
          <div class="score">${esc(r.score??'—')}<em>${r.score?unit:''}</em></div></div>`;
      }
      const me=rows.findIndex(x=>x.me);
      const art=g===1?`<div class="orbit"></div><img class="art ${hero.cutout.includes('jpg')?'card':''}" src="${hero.cutout}" alt="${hero.name}">`:
        `<div class="painting ${g===2||g===3&&k?'quest':'arena'} tile${personal?3:k}" role="img" aria-label="${title}"></div>`;
      const mine=()=>row({name:'我的成绩',score:localScore?value(localScore):null},'—',true);
      screen.innerHTML=`<div class="scene">${art}</div>
      <header><button data-back aria-label="返回游戏">${icon(4)}</button><strong>荣耀殿堂</strong><nav>${groups.map((x,i)=>btn('group',i,icon(i)+x,g===i)).join('')}</nav></header>
      <aside class="${g===1?'heroes':''}"><div class="orn">${icon(0)}</div>
      <h1>${g===1?hero.name:title}</h1><div class="rule">${g===1?'主将专属 · ':''}${rule}</div>
      ${g===1?'<div class="faces">'+heroes.map((x,i)=>btn('hero',i,face(i)+'<span>'+x.name+'</span>',h===i)).join('')+'</div>':`<div class="sigil">${personal?'本机记录':'进阶 5 专属'}</div>`}</aside>
      <main><div class="bar">${metrics.map(i=>btn('metric',i,defs[g][i][0],k===i)).join('')}<div class="period">${periods.map(i=>periods.length===1?'<span>'+labels[i]+'榜</span>':btn('period',i,labels[i],p===i)).join('')}</div></div>
      <div class="table">
      <div class="head"><div>排名</div><div>${personal?'主将':'玩家'}</div><div>${personal?'通关进度':g===0?['最高层数','通关用时','最高连胜'][k]:g===1?'最高层数':['通关次数','击败首领','累计层数'][k]}</div></div>
      <div class="list">${rows.length?rows.map((r,i)=>row(r,i+1)).join(''):'<div class="empty">'+icon(3)+(personal?'暂无本机战绩':'正在读取榜单…')+'</div>'}</div>
      ${personal?'<div class="local">所有难度<button data-detail>查看详细战绩 ›</button></div>':me<0?mine():row(rows[me],me+1,true)}
      </div><footer>${personal?'本机战绩仅保存在当前设备':(p===1?'每月 1 日 00:00 更新':'永久榜 · 长期保留')+'<span>进阶 5　·　'+(demo?'模拟数据':'本机成绩')+'</span>'}</footer></main>`;
      if (personal || demo) return;
      const list=screen.querySelector('.list');
      const status=screen.querySelector('footer span');
      const empty=t=>{list.innerHTML='<div class="empty">'+icon(3)+t+'</div>';};
      const player=r=>({name:r.user?.name,avatar:r.user?.avatar?.url,score:value(r.score)});
      let ranked=false, reading=false, reread=false, lastStatus;
      function showStatus(sync=MT.HonorSync.state()){
        const label=ranked?'全服前 100':'下方为本机成绩';
        const next=label+'|'+sync;
        if(next===lastStatus && !status.querySelector('button:disabled'))return;
        lastStatus=next;
        status.textContent='进阶 5　·　'+(sync || label);
        const conflict=sync.includes('云档冲突') && typeof app.openSaveManager==='function';
        if(conflict || sync.includes('重试')){
          const action=document.createElement('button');
          if(conflict) {
            action.textContent='进阶 5 · 云档冲突 · 处理存档';
            action.dataset.resolveSave='';
          } else {
            action.textContent='进阶 5　·　'+sync;
            action.dataset.resend='';
          }
          status.replaceChildren(action);
        }
      }
      async function load(){
        if(reading){reread=true;return;}
        reading=true;
        try {
          const page=await MT.HonorSync.read(key);
          if(seq!==generation)return;
          if(!page)return empty('全服榜尚未开放');
          if(page.rows.length)list.innerHTML=page.rows.map((r,j)=>row(player(r),r.rank||j+1)).join('');
          else empty('本期暂无上榜成绩');
          ranked=page.me?.rank>0;
          screen.querySelector('.mine').outerHTML=ranked?row(player(page.me),page.me.rank,true):mine();
        } catch {
          if(seq===generation)empty('榜单暂时不可用<button data-retry>重新加载</button>');
        } finally {
          reading=false;
          if(seq===generation){
            showStatus();
            if(reread){reread=false;load();}
          }
        }
      }
      // Storage changes and unsuccessful submissions only need a local update.
      refresh=confirmedKeys=>{
        showStatus();
        const score=scoreHere();
        if(score!==localScore){
          localScore=score;
          if(!ranked)screen.querySelector('.mine').outerHTML=mine();
        }
        if(confirmedKeys?.has?.(key))load();
      };
      showStatus();
      load();
    }
    function close(){generation++;refresh=null;panel.style.display='none';panel.inert=true;app.titleRain?.cover?.(panel,false);}
    root.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      const d=b.dataset;
      if('back' in d)return close();
      if('resolveSave' in d){close();return app.openSaveManager();}
      if('resend' in d){
        const seq=generation;
        b.disabled=true;
        b.textContent='进阶 5　·　正在同步…';
        const job=MT.HonorSync.retry();
        job.finally(()=>{if(seq===generation && b.isConnected) refresh?.();});
        return;
      }
      if('detail' in d){close();return oldBoard();}
      if('group' in d){g=+d.group;k=firstMetric(g);p=defs[g][k][2][0]}
      if('metric' in d){k=+d.metric;p=defs[g][k][2][0]}
      if('hero' in d)h=+d.hero;
      if('period' in d)p=+d.period;
      render();
    });
    window.addEventListener('keydown',e=>{if(panel.style.display==='none')return;if(e.key==='Escape')close();e.stopImmediatePropagation()},true);
    if (MT.HonorSync) MT.HonorSync.onSettled=keys=>refresh?.(keys);
    app.openLeaderboardModal=()=>{
      g=0;k=firstMetric(g);p=defs[g][k][2][0];
      panel.inert=false;panel.style.display='block';render();
      app.titleRain?.cover?.(panel,true);
    };
    if(demo||location.hash==='#honor')app.openLeaderboardModal();
  });
})();
