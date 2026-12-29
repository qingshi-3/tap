// 从提交审核版本中移植可独立运行的原画面模块。所有替换发生在构建期间。
'use strict'
module.exports=function art(read){
  function section(s,a,b){
    const i=s.indexOf(a),j=s.indexOf(b,i+1)
    if(i<0||j<0)throw Error('原版画面模块有变动 '+a+' / '+b)
    return s.slice(i,j)
  }
  const map=read('v14Battle')
  const stage=section(map,'  const BW =','  const PROP_PAL')+
    section(map,'  const GLYPH_MAT','  const BATTLE_MAP_IMGS')+
    section(map,'  function pickWaveScene','  window.MT.BATTLE_MAPS =')
  const ace=read('aceArt').replace('return cv.toDataURL();','return cv;')
    .replace('    drawUnit,','    drawUnit,icon,')
    .replace('ctx.drawImage(dc.img,cell.sx,cell.sy,cell.width,cell.height,',
      'drawPixels(ctx,dc.img,cell.sx,cell.sy,cell.width,cell.height,')
    .replace('const pixels=g.getImageData(0,0,36,36).data;', 'if(!g.getImageData)return cv;const pixels=g.getImageData(0,0,36,36).data;')
  if(!ace.includes('drawPixels(ctx,dc.img,'))throw Error('原版主将图集绘制接口已改变')
  const actor=read('heroActors').replace(/  function prepare\(id\) \{[\s\S]*?\n  \}/,'  function prepare(id){return Promise.resolve(null)}')
  const frost=read('frostArt')
  const paint=section(frost,'(function(MT){','  const loaded=')+
    section(frost,'  function drawActor','  const portraitSizes=')+
    section(frost,'  function polish','  const entries=new Map')+
    '  const reduced={matches:false};MT.FrostArt={paint,rank,frame,template};\n})(window.MT);'
  const victory=section(read('victoryArt'),'(function(MT)','  async function compose')+
    'MT.sky=sky;\n})(window.MT);'
  const lib=[read('pixelfxBundle'),read('attackMotion'),actor,read('heroChoreography'),ace,read('frostScene'),read('atlasScene'),paint,victory]
    .join('\n;\n').replace(/document\.createElement\(['"]canvas['"]\)/g,'makeSurface()')
    .replace("typeof document!=='undefined'",'true')
    .replace(/(mapImg)\.natural(Width|Height)/g,'$1.$2')
    .replaceAll('target.resetTransform();','target.setTransform(1,0,0,1,0,0);')
    .replace('body.drawImage(e.dc.img,2*d,2*d,size,size);',
      'drawPixels(body,e.dc.img,0,0,e.dc.img.width,e.dc.img.height,2*d,2*d,size,size);')
    .replace('const transform=front.getTransform();','const transform={a:1,e:0};')
    .replace('body.setTransform(transform);','body.setTransform(1,0,0,1,0,0);')
    .replace("if(dc&&!el.dataset.frostReady)el.dataset.frostReady='1';",'')
    .replace('const front=full?e.foil:g;','const front=g;')
    .replace('if(full)front.restore();','')
    .replace('if(full){\n      front.save();','if(false){\n      front.save();')
  const out=[
    "'use strict'\nmodule.exports=function art(G,makeSurface,drawPixels=(ctx,...args)=>ctx.drawImage(...args)){const window={MT:{V14_DATA:G.D,perf:{low:true}}};",
    lib,
    stage.replaceAll('mapImg.naturalWidth','mapImg.width').replaceAll('mapImg.naturalHeight','mapImg.height'),
    'return Object.assign(window.MT,{BATTLE_MAPS,pickWaveScene,renderPixelWeather,drawPixelGlyph,drawBattleMapAligned})\n}'
  ].join('\n;\n')
  if(/document\.|\bnew Image\(|\beval\(/.test(out))throw Error('原画面中发现浏览器依赖')
  return out
}
