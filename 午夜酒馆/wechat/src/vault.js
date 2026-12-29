'use strict'
const sections=require('./wiki')
const gold='#f4cd86',cream='#fff1d7',grey='#bbbcd2',mint='#80e0cc',dim='#8c8d9e'
const titles={records:'战绩榜',achievements:'荣耀成就',wiki:'机制百科'}
function cleared(r){return r.chapters??(r.clear?8:Math.max(0,r.chapter-1))}
function score(r){return cleared(r)*10000+Math.min(9999,Math.floor(r.peak||0))}
function rank(rows){return rows.filter(r=>cleared(r)>0).sort((a,b)=>score(b)-score(a)).slice(0,10)}

module.exports=function vault(a){
  const {state,G}=a,d=a.meta.data
  if(!state.board)state.board=rank(state.records)
  a.addRecord=r=>{
    state.records=[r,...state.records].slice(0,20)
    state.board=rank([...state.board,r])
  }
  for(const tab of Object.keys(titles))a[tab]=()=>{a.vault={tab,section:0,page:0}}
  const close=()=>{a.vault=null}
  a.drawVault=u=>{
    const {tab,page,section}=a.vault
    const {x,y,w,h}=u.view
    u.block()
    u.rect(x,y,w,h,'rgba(3,5,15,.81)')
    u.hit(0,0,1280,720,close)
    u.hit(82,68,1116,590,null)
    const bg=u.ctx.createLinearGradient(0,68,0,658)
    bg.addColorStop(0,'#211d2d');bg.addColorStop(.35,'#101325');bg.addColorStop(1,'#090b16')
    u.rect(82,68,1116,590,bg,'#d1a869',2)
    u.rect(87,73,1106,580,null,'#635043',1)
    u.text('◆',125,117,23,gold)
    u.text(titles[tab],166,116,32,cream)
    u.line(119,158,1160,158,'#695542',1)
    u.btn('返回',1020,92,140,49,close,'normal',20)
    const count=tab==='records'?records():tab==='achievements'?achievements():wiki()
    if(count>1){
      u.btn('上一页',387,584,157,48,page?()=>a.vault.page--:null,'normal',20)
      u.text((page+1)+'  /  '+count,640,608,21,gold,'center')
      u.btn('下一页',736,584,157,48,page+1<count?()=>a.vault.page++:null,'normal',20)
    }
    function records(){
      const board=state.board
      u.text('本机荣耀战绩榜   ·   前十名',323,119,18,gold)
      const top=board[0],peak=Math.max(0,...state.records.concat(board).map(r=>r.peak||0))
      const stats=[['最高通关章数',top?cleared(top)+' / 8':'--',gold],['单手峰值直伤',peak||'--','#ff909d'],
        ['已解锁主将',d.unlockedHeroes.length+' / '+G.HEROES.length,'#88daef'],['荣耀成就',d.unlockedAchievements.length+' / '+G.ACHIEVEMENTS.length,mint]]
      stats.forEach(([name,n,c],i)=>{
        const xx=119+i*263
        u.rect(xx,179,252,65,'#191e30','#414459',1)
        u.text(name,xx+16,211,18,grey)
        u.text(n,xx+235,211,24,c,'right',false,99)
      })
      u.text('通关章数 × 10000 ＋ 单手峰值直伤（最多计 9999）',640,274,18,grey,'center')
      if(!board.length){
        u.text('◇   ◆   ◇',640,369,36,gold,'center')
        u.text('荣耀碑尚未铭刻战绩',640,429,29,cream,'center')
        u.text('完成至少一章后，结算时将记录主将、流派与单手峰值直伤。',640,482,20,grey,'center')
        return 0
      }
      board.slice(page*4,page*4+4).forEach((r,i)=>{
        const yy=303+i*67,k=page*4+i,hero=G.HEROES.find(h=>h.name===r.hero)
        u.rect(119,yy,1041,59,k===0?'#302327':'#161b2b',k===0?'#9a754a':'#37374a',1)
        u.text('#'+(k+1),149,yy+30,21,k<3?gold:grey)
        if(hero)u.unit(hero.unitId,236,yy+53,50,'idle',false,0,1,53)
        u.text(r.hero,284,yy+30,22,cream)
        u.text((r.themes||[]).map(id=>G.D.THEMES[id]?.short).join(' / ')||'进阶 '+r.asc,415,yy+30,18,grey)
        u.text(cleared(r)+' 章',681,yy+30,20,mint)
        u.text('峰值 '+r.peak,785,yy+30,19,grey)
        u.text(score(r),1121,yy+30,26,gold,'right')
      })
      return Math.ceil(board.length/4)
    }
    function achievements(){
      const got=new Set(d.unlockedAchievements),all=G.ACHIEVEMENTS
      u.text('已获得   '+got.size+' / '+all.length,362,118,19,gold)
      u.text('达成后自动领取碎片',984,118,18,grey,'right')
      all.slice(page*8,page*8+8).forEach((ach,i)=>{
        const xx=119+i%2*528,yy=179+Math.floor(i/2)*100,ok=got.has(ach.id)
        u.rect(xx,yy,513,90,ok?'#28202a':'#15192a',ok?'#906945':'#3e4055',1)
        u.text(ok?'◆':'◇',xx+18,yy+26,19,ok?gold:dim)
        u.text(ach.name,xx+54,yy+26,22,ok?gold:cream,'left',false,272)
        u.text((ok?'已获得  ':'')+'+'+ach.shards+' 碎片',xx+491,yy+26,17,ok?mint:grey,'right')
        u.wrap(ach.desc,xx+20,yy+56,474,17,grey,21,2)
      })
      return Math.ceil(all.length/8)
    }
    function wiki(){
      const {items,isThemes}=sections[section]
      u.text('专有名词与机制速查',366,118,18,gold)
      sections.forEach(({title},i)=>u.btn(title,119+i*210,178,201,48,()=>{
        a.vault.section=i;a.vault.page=0
      },section===i?'gold':'normal',20))
      items.slice(page*4,page*4+4).forEach((item,i)=>{
        const yy=244+82*i
        u.rect(119,yy,1041,77,'#161b2b','#38394c',1)
        u.text(item.term,141,yy+38,21,isThemes?G.D.THEMES[item.id].color:gold,'left',false,157)
        const lines=u.lines(item.desc,isThemes?665:810,18)
        lines.forEach((line,n)=>u.text(line,316,yy+38+(n-(lines.length-1)/2)*22,18,cream))
        if(isThemes)u.btn('图鉴 →',1004,yy+15,136,47,()=>a.gallery(item.id),'teal',19)
      })
      return Math.ceil(items.length/4)
    }
  }
}
