'use strict'
const accents={
  剧毒:'#7ef49a',中毒:'#7ef49a',冰霜:'#89efff',冻结:'#89efff',极寒:'#89efff',护盾:'#8dbaff',破盾:'#8dbaff',
  易伤:'#ff9fcf',退场:'#d3a5ff',献祭:'#ff9b81',召唤:'#d6b7ff',被弃时:'#83eeff',换牌:'#83eeff',
  命中后:'#ffe1a5',出手时:'#ffe1a5',留手:'#ffd391',回合末:'#e8d4a5',回合开始:'#e8d4a5',再动:'#ffe1a5'
}
const tokens=new RegExp(Object.keys(accents).join('|')+'|[×+\\-]?\\d+(?:[.]\\d+)?[%％层次点]?|[A-Za-z]+|.','gu')
module.exports=function rich(u,measure,setFont,plain){
  return function(str,cx,y,w,size=18,color='#f8f1e4',lh=size+5,max=3){
    setFont(size,false)
    let line=[],width=0
    const rows=[]
    const flush=()=>{rows.push({line,width});line=[];width=0}
    for(const para of plain(str).split('\n')){
      for(const text of para.match(tokens)||[]){
        const border=accents[text],cw=measure(text)+(border?6:0)
        if(line.length&&cw+width>w)flush()
        line.push({text,border,cw});width+=cw
      }
      flush()
    }
    const n=Math.min(max,rows.length)
    for(let i=0;i<n;i++){
      const row=rows[i]
      let x=cx-row.width/2
      for(const item of row.line){
        const {text,border,cw}=item
        if(border)u.rect(x+1,y-size/2-1,cw-2,size+2,border+'1a',border+'83',1)
        const last=i===n-1&&n<rows.length&&item===row.line[row.line.length-1]
        u.text(last?'…':text,x+cw/2,y,size,border||(/[0-9]/.test(text)?'#ffdf8c':color),'center')
        x+=cw
      }
      y+=lh
    }
    return y
  }
}
