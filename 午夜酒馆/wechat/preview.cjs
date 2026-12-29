'use strict'
// 可双击的离线预览，直接运行 project 中的游戏入口。此文件及生成物均不进微信包。
const path=require('path'),fs=require('fs')
const project=path.join(__dirname,'project'),out=path.join(__dirname,'preview')
fs.mkdirSync(out,{recursive:true})
const modules=fs.readdirSync(project).filter(p=>p.endsWith('.js')).map(f=>{
  const body=fs.readFileSync(path.join(project,f),'utf8')
  return JSON.stringify('./'+f.slice(0,-3))+':function(module,require){\n'+body+'\n}'
})
fs.writeFileSync(path.join(out,'game-preview.js'),'const sources={\n'+modules.join(',\n')+'\n}\n')
fs.copyFileSync(path.join(__dirname,'browser.js'),path.join(out,'browser.js'))
fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no"><title>王女远征队 · 微信版离线预览</title><style>@font-face{font-family:ExpeditionPixel;src:url(../project/world/expedition.ttf)}body{margin:0;background:#080e1a;overflow:hidden}canvas{display:block;touch-action:none;width:100vw;height:100vh;user-select:none}</style><canvas></canvas><script src="game-preview.js"></script><script src="browser.js"></script></html>')
