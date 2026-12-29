'use strict'
// 本地构建，仅读取原工程。微信包内所有逻辑都是静态 CommonJS。
const fs = require('fs'), path = require('path')
const base = __dirname, root = path.resolve(base,'..'), out = path.join(base,'project')
const assets = path.join(root,'pv/王女远征队-1213/dist/assets')
const read = p => fs.readFileSync(p,'utf8')
const source = name => read(path.join(root,'js',name+'.js'))
const localPath=path.join(base,'local.json')
const local=fs.existsSync(localPath)?JSON.parse(read(localPath)):{}
const savedConfig=path.join(out,'project.config.json')
const ide=fs.existsSync(savedConfig)?JSON.parse(read(savedConfig)):{}
const appid=process.env.WX_APPID||local.appid||ide.appid||''
if(appid&&!/^wx[a-f0-9]{16}$/i.test(appid))throw Error('AppID 格式错误')
const adUnitId=local.adUnitId||''
if(adUnitId&&!/^adunit-\w+$/.test(adUnitId))throw Error('广告位 ID 格式错误')
function file(p, data){
  const f=path.join(out,p)
  fs.mkdirSync(path.dirname(f),{recursive:true})
  if(!fs.existsSync(f)||!fs.readFileSync(f).equals(Buffer.from(data)))fs.writeFileSync(f,data)
}
function code(p,obj){file(p+'.js','module.exports='+JSON.stringify(obj)+'\n')}
function* walk(dir,sub=''){
  for(const d of fs.readdirSync(path.join(dir,sub),{withFileTypes:true})){
    const name=path.posix.join(sub,d.name)
    if(d.isDirectory())yield* walk(dir,name)
    else if(d.isFile())yield name
  }
}
const main=source('v14Main').split('\n')
function extract(name,indent='    ',prefix=''){
  const at=main.findIndex(l=>l.startsWith(indent+prefix+name+'(')),end=main.indexOf(indent+'}',at)
  if(at<0||end<=at)throw Error('原工程接口有变化 '+name)
  return main.slice(at,end+1).join('\n')
}
const methods=['prepareBossIntent','drawToHandSize','getRemainingHand','rollShopOffers','_rollSingleGoodsOffer','getPackCost','_lossReview']
const ach=source('v14TapBridge').match(/const ACHIEVEMENTS = \[[\s\S]+?\n  \];/)[0]
const sim=read(path.join(root,'sim/lib/flow.js'))
const flow=sim.slice(sim.indexOf('class SimRun'),sim.indexOf('  heroEvolutionStep('))
  .replace(/    \/\/ —— 模拟器专用[\s\S]+?\n  }\n/, '  }\n')
  .replace('{ forceBoss: cfg.forceBoss, noAffix: cfg.noAffix, themes }','{ themes }')
const rules=['v14Rng','v14Meta','v14Effects','content.gen','v14Data','v14Engine']
 .map(name=>source(name).replace(/V14_TAP/g,'LOCAL_AWARDS')).join('\n;\n')
const core=`'use strict'
const mathBase = Math
module.exports = function createCore(localStorage, rnd){
 const Math=Object.create(mathBase)
 Math.random=rnd||mathBase.random
 ${ach}
 const window={MT:{KEEP_PREVIEW_HERO_IDS:[],LOCAL_AWARDS:{ACHIEVEMENTS}}}
 ;${rules}
 const MT=window.MT, D=MT.V14_DATA, E=MT.V14_ENGINE, META=MT.V14_META
 ${extract('shuffle','  ','function ')}
 ${flow}
 }
 return {D,E,META,RNG:MT.V14_RNG,FX:MT.V14_FX,HEROES:META.HEROES_META,shuffle,SimRun,ACHIEVEMENTS,random:Math.random,
 mainMethods:{${methods.map(n=>extract(n)).join(',\n')}}}
}
`
if(/\beval\s*\(|new Function\(|\bdocument\./.test(core))throw Error('发现网页依赖')
file('core.js',core)
// 百科与两端共用同一份纯数据，保留原始条目和流派 ID。
const wikiAt=main.findIndex(l=>l.includes("const wikiSec = this.wikiSection"))
const wikiEnd=main.indexOf('        ];',wikiAt)
if(wikiAt<0||!main[wikiAt+1].includes('const sections = [')||wikiEnd<0)throw Error('请核对百科数据结构')
file('wiki.js',"module.exports=[\n"+main.slice(wikiAt+2,wikiEnd+1).join('\n')+'\n')
file('art.js',require('./art.cjs')(name=>read(path.join(assets,'..','js',name+'.js'))))
code('config',{adUnitId})
for(const f of walk(path.join(base,'src')))if(f.endsWith('.js'))file(f,read(path.join(base,'src',f)))
async function bundle(){
const paths={},units={},groups=['world','actors','sound']
for(const group of groups)file(group+'/game.js',"'use strict'\n")
// 当前战后酒馆沿用桥面和 ui/tavern_counter.png。v15 的旧内景不参与绘制。
// 仅清理先前构建复制过且内容仍与原资源相同的四个文件。
for(const name of ['room_lv1.png','room_lv2.png','room_lv3.png','landlady_pixel.png']){
 const old=path.join(out,'world/assets/tavern',name)
 if(fs.existsSync(old)&&fs.readFileSync(old).equals(fs.readFileSync(path.join(assets,'tavern',name))))fs.unlinkSync(old)
}
for(const p of walk(assets)){
 if(!/^(audio|battle|duelyst|gear|heroes|icons|ui)\//.test(p)||!/\.(webp|png|jpe?g|mp3)$/i.test(p))continue
 if(/heroes\/(cast\/|cutout\/)?(backup_0[16]|exp_(03|14|17))/.test(p))continue
 const group=p.startsWith('audio/')?'sound':/^(heroes|duelyst)\//.test(p)?'actors':'world'
 const key='assets/'+p
 paths[key]=p==='battle/map_01_mirror_lake.jpg'?key:group+'/'+key
 if(!/^heroes\/(cutout\/)?[^/]+\.(webp|jpg)$/.test(p))file(paths[key],fs.readFileSync(path.join(assets,p)))
}
for(const [id,d] of Object.entries(JSON.parse(read(path.join(assets,'duelyst/assets/manifest.json'))).units)){
 for(const action of ['idle','attack']){
  const clip=d.actions[action]
  if(!clip)continue
  const {width,height,ms,count,cols,anchorX,anchorY}=clip,p='assets/duelyst/'+clip.path
  if(paths[p]) (units[id]||(units[id]={}))[action]={path:p,width,height,ms,count,cols,anchorX,anchorY}
 }
}
file('actors/CC0.txt',read(path.join(assets,'duelyst/UPSTREAM-CC0.txt')))
const portraits=await require('./portraits.cjs')({root,assets,out,file,paths})
await require('./transition-assets.cjs')({root,file,paths})
code('media',{paths,units,...portraits})
if(!process.argv.includes('--reuse-font')||!fs.existsSync(path.join(out,'world/expedition.ttf')))require('child_process').execFileSync('python3',[path.join(base,'font.py'),path.join(assets,'fonts/fusion-pixel-12px-proportional-zh_hans.ttf.woff2')])
file('world/OFL.txt',read(path.join(assets,'fonts/OFL.txt')))
file('world/PIXELFX-LICENSE.txt',read(path.join(assets,'vfx/PIXELFX-LICENSE.txt')))
// 短音效在本地合成，音频播放只需微信 InnerAudioContext。
for (const [name,notes] of Object.entries({tap:[620],hit:[140,78],win:[523,659,784,1046],buy:[785,1046]})){
 const n=name==='tap'?1400:2450,size=2*n*notes.length,b=Buffer.alloc(44+size)
 b.write('RIFF'); b.writeUInt32LE(36+size,4); b.write('WAVEfmt ',8); b.writeUInt32LE(16,16)
 b.writeUInt16LE(1,20); b.writeUInt16LE(1,22); b.writeUInt32LE(22050,24); b.writeUInt32LE(44100,28)
 b.writeUInt16LE(2,32); b.writeUInt16LE(16,34); b.write('data',36); b.writeUInt32LE(size,40)
 notes.forEach((freq,j)=>{for(let i=0;i<n;i++)b.writeInt16LE(Math.round(7000*Math.sin(i*freq*2*Math.PI/22050)*Math.min(i/45,1)*(1-i/n)**2),44+2*(n*j+i))})
 file('sound/'+name+'.wav',b)
}
file('game.json',JSON.stringify({deviceOrientation:'landscape',subpackages:groups.map(name=>({name,root:name+'/'}))},null,2))
file('project.config.json',JSON.stringify({...ide,appid,compileType:'game',projectname:'王女远征队',setting:{...ide.setting,es6:true,minified:true,postcss:false,urlCheck:true,uploadWithSourceMap:false}},null,2))
const sizes={main:0,world:0,actors:0,sound:0}
for(const p of walk(out)){
 const group=p.split('/')[0]
 sizes[groups.includes(group)?group:'main']+=fs.statSync(path.join(out,p)).size
}
const total=Object.values(sizes).reduce((a,b)=>a+b,0)
console.log({sizes,total,units:Object.keys(units).length,assets:Object.keys(paths).length})
if(sizes.main>4*1024**2||total>30*1024**2)throw Error('请检查分包大小')

}
bundle().catch(e=>{console.error(e);process.exitCode=1})
