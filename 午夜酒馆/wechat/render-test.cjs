'use strict'
const fs=require('fs'),path=require('path'),assert=require('assert/strict')
const {createCanvas,Image}=require('@napi-rs/canvas')
const project=path.join(__dirname,'project'),qa=path.join(__dirname,'qa')
fs.mkdirSync(qa,{recursive:true})
require('@napi-rs/canvas').GlobalFonts.registerFromPath(path.join(project,'world/expedition.ttf'),'ExpeditionPixel')
const {mulberry32}=require('../sim/lib/loadGame')
const create=require('./project/app'),ui=require('./project/ui'),draw=require('./project/screens')
const profile=process.env.WX_DISPLAY||''
const phone=profile==='wide'?{windowWidth:874,windowHeight:402,safeArea:{left:62,right:812,top:0,bottom:382}}:
  profile==='compact'?{windowWidth:667,windowHeight:375,safeArea:{left:0,right:667,top:0,bottom:355}}:null
const canvas=createCanvas(phone?Math.round(phone.windowWidth*720/phone.windowHeight):1280,720),ctx=canvas.getContext('2d'),store={},pending=[],errors=[]
const drawImage=ctx.drawImage.bind(ctx);ctx.drawImage=(im,...args)=>drawImage(im.rawImage||im,...args)
const wx={
  createCanvas(){const c=createCanvas(1,1),brush=c.getContext('2d'),fn=brush.drawImage.bind(brush);brush.drawImage=(im,...args)=>fn(im.rawImage||im,...args);return c},
  createImage(){
    const im=new Image()
    let ok,no
    pending.push(new Promise((r,j)=>{ok=r;no=j}))
    return new Proxy(im,{
      set(obj,k,v){
        if(k==='src'){
          const fn=obj.onload
          obj.onload=()=>{fn();ok()}
          obj.onerror=e=>{errors.push(v);no(e)}
          obj.src=fs.readFileSync(path.join(project,v))
        }else obj[k]=v
        return true
      },get(obj,k){return k==="rawImage"?obj:obj[k]}
    })
  },
  setStorageSync(k,v){store[k]=v},getStorageSync(k){return store[k]}
}
const a=create(wx,{music(){},effect(){}},mulberry32(777)),u=ui(wx,ctx,a.G,'ExpeditionPixel')
if(phone){
  u.view=require('./project/viewport')(phone,canvas.width,canvas.height,{left:phone.windowWidth-110,top:6,bottom:38})
  u.pixelScale=u.view.scale
}
let t=4310
const drag=u.drag,btn=u.btn
let cards=[],buttons=[]
u.drag=(x,y,w,h,d)=>{if(y>480)cards.push([x+w/2,y+h/2]);drag(x,y,w,h,d)}
u.btn=(label,x,y,w,h,...args)=>{buttons.push([label,x+w/2,y+h/2]);btn(label,x,y,w,h,...args)}
async function render(name){
  for(let i=0;i<4;i++){
    cards=[];buttons=[]
    ctx.setTransform(1,0,0,1,0,0)
    ctx.fillStyle='#080e1a';ctx.fillRect(0,0,canvas.width,canvas.height)
    const {dx,dy,scale}=u.view
    ctx.setTransform(scale,0,0,scale,dx,dy)
    draw(a,u,t)
    if(!pending.length)break
    await Promise.all(pending.splice(0))
  }
  if(name&&(!profile||['01-home','01-daily','01-saved','01-themes','03-camp','04-deck','05-formation','08-shop','08-recruit','15-training-shop'].includes(name)))
    fs.writeFileSync(path.join(qa,(profile?profile+'-':'')+name+'.png'),canvas.toBuffer('image/png'))
}
async function tap(x,y,name){u.input('start',x,y);u.input('end',x,y);t+=80;await render(name)}
async function click(re,name){const match=buttons.find(row=>re.test(row[0]));assert.ok(match,String(re)+' '+buttons.map(b=>b[0]));await tap(match[1],match[2],name)}
async function run(){
  await render('01-home')
  await tap(141,597,'01-daily')
  assert.ok(a.dailyOpen&&!a.meta.data.dailyCheckedIn)
  await tap(779,483)
  assert.ok(!a.adBusy&&!a.meta.data.dailyCheckedIn)
  await tap(640,483,'01-claimed')
  assert.ok(a.meta.data.dailyCheckedIn)
  await tap(640,483)
  assert.ok(!a.dailyOpen)
  await tap(247,597,'01-themes')
  assert.equal(a.tmp.page,'themes')
  await tap(106,38)
  assert.ok(!a.tmp.page)
  await tap(459,597,'01-achievements')
  assert.equal(a.vault.tab,'achievements')
  await tap(1088,116)
  await tap(565,597,'01-board')
  assert.equal(a.vault.tab,'records')
  await tap(1088,116)
  await tap(Math.min(1264,u.view.topEnd)-219,34,'01-wiki')
  assert.equal(a.vault.tab,'wiki')
  await tap(1051,201)
  await tap(1060,278)
  assert.equal(a.tmp.filter,'discard')
  await tap(109,45)
  assert.equal(a.vault.section,4)
  await tap(1088,116)
  await tap(353,597,'02-gallery')
  assert.equal(a.tmp.page,'gallery')
  a.home();await render()
  await tap(243,400,'01-first')
  assert.ok(a.sim.run.isTutorial);a.modal=null;await render('01-tutorial');a.home();await render('03-camp')
  if(process.env.SCREENS_ONLY)return
  await tap(320,Math.min(670,u.view.bottom-26),'04-battle')
  const run=a.sim.run
  a.home();await render('01-saved')
  await tap(247,597)
  await tap(106,38)
  await tap(256,435)
  assert.equal(a.scene,'battle')
  assert.equal(a.sim.run,run)
  await tap(Math.min(1060,u.view.topEnd-192),52,'04-deck')
  assert.equal(a.tmp.deck.kind,'roster')
  await tap(Math.min(1151,u.view.topEnd-62),65)
  assert.ok(!a.tmp.deck)
  async function deploy(i,dx){
    const sx=255+154*i
    u.input('start',sx,580);u.input('move',sx-36,491);u.input('move',dx,335);u.input('end',dx,335)
    t+=150;await render()
  }
  for(let i=0;i<9&&a.scene==='battle';i++){
    const b=a.sim.battle
    for(let j=0;j<Math.min(3,b.hand.length);j++)await deploy(j,585-180*j)
    assert.equal(b.slots.filter(Boolean).length,Math.min(3,b.hand.length))
    if(!i)await render('05-formation')
    await tap(1189,625);t+=320;await render(!i?'06-strike':null)
    t+=12000;await render();await render()
  }
  t+=1200;await render('07-summary')
  assert.equal(a.state.result,'win')
  await tap(640,556,'08-shop')
  assert.equal(a.scene,'shop')
  const beforeRecruit=a.sim.run.roster.length
  await tap(636,663);await tap(636,663,'08-pack')
  assert.equal(a.state.pack.type,'hero')
  await tap(640,350);t+=2000;await render()
  await tap(535,665);t+=6000;await render('08-recruit')
  assert.ok(a.state.pack.opened)
  await tap(249,328);t+=700;await render()
  assert.equal(a.sim.run.roster.length,beforeRecruit+1)
  await tap(782,235,'09-boss')
  assert.equal(a.sim.battle.isOutpost,false)
  const s=a.sim
  s.battle.bossHp=1
  a.strike(s.battle.hand.slice(0,3));a.afterAction()
  a.next()
  await render('10-afterboss')
  if(a.scene==='shop')a.launch()
  if(a.scene==='battle'){
    for(let j=0;j<2;j++){
      s.battle.bossHp=1;a.strike(s.battle.hand.slice(0,3));a.afterAction()
      a.next();if(a.scene==='shop')a.launch()
    }
  }
  await render('11-evolution')
  assert.equal(a.scene,'evolution')
  a.records();await render('12-records');a.vault=null
  for(let k=0;k<60&&a.state.result!=='cleared';k++){
    if(a.scene==='evolution')a.evolve(a.state.evolution.options[0])
    else if(a.scene==='shop')a.launch()
    else if(a.scene==='summary')a.next()
    else if(a.scene==='battle'){
      s.battle.bossHp=1;s.battle.bossShield=0;s.battle.squadHp=20
      a.strike(s.battle.hand.slice(0,3));a.afterAction()
    }else throw Error(a.scene)
    t+=900;await render()
  }
  assert.equal(a.state.result,'cleared')
  a.notice=null;t+=900;await render('13-victory')
  a.records();await render('13-board');a.vault=null
  assert.equal(a.state.board[0].chapters,8)
  a.next();a.go('home');a.tutorialStart();await render()
  const practice=a.sim
  for(let j=0;j<3;j++)await deploy([3,1,4][j],585-180*j)
  const prediction=a.tmp.combat.pred.f.directDmg,initialHp=practice.battle.bossHp
  await tap(1189,625);t+=12000;await render();await render('14-defense')
  assert.equal(practice.battle.round,2)
  console.log('演练第一回合预估、实际扣血',prediction,initialHp-practice.battle.bossHp)
  for(let k=0;k<10&&a.scene==='battle';k++){
    a.strike(practice.battle.hand.slice(0,3));a.afterAction();await render()
  }
  assert.equal(a.scene,'shop');await render('15-training-shop')
  await tap(123,663);await tap(123,663)
  assert.equal(practice.run.relics[0].id,'r_vuln_mult')
  await tap(636,663);await tap(636,663);await tap(640,350);t+=2000;await render()
  await tap(535,665);t+=6000;await render();await tap(249,328);t+=700;await render()
  assert.equal(practice.run.roster.length,9)
  await tap(782,235,'16-training-battle')
  assert.equal(practice.battle.wave,2)
  const gi=practice.battle.hand.findIndex(h=>h.id==='st_guard')
  assert.ok(gi>=0)
  await tap(255+gi*154,580); await tap(91,618)
  t+=12000;await render();await render()
  assert.ok(practice.battle.hand.find(h=>h.id==='st_scout'))
  for(let k=0;k<6&&a.scene==='battle';k++){
    a.strike(practice.battle.hand.slice(0,3));a.afterAction();await render()
  }
  assert.ok(a.meta.data.tutorialRewarded)
  assert.deepEqual(errors,[])
  console.log('画面流程检查完成',a.scene)
}
run().catch(e=>{console.error(e);process.exitCode=1})
