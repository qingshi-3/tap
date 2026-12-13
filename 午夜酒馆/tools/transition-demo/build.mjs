// Run from project root after capture-transition-scenes.cjs and render.mjs.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const dir = 'scratch/transition-scenes/';
const read = path => readFileSync(path, 'utf8');
const url = (path, mime='image/png') => 'data:'+mime+';base64,'+readFileSync(path).toString('base64');
const images = Object.fromEntries(['title','muster','battle','win','shop','camp','outpost','boss'].map(k=>[k,url(dir+k+'.png')]));
for(const sheet of ['iris','diamond-wipe','slash-wipe']){
  images[sheet]=url('assets/vfx/transitions/'+sheet+'.webp','image/webp');
}
images.guard = url('assets/duelyst/assets/units/f1_3rdgeneral_idle.png');
const html=read('tools/transition-demo/stage.html')
 .replace('/*NOTICES*/',()=>read('assets/vfx/PIXELFX-LICENSE.txt')+'\n'+read('assets/fonts/OFL.txt'))
 .replace('FONT_URL',url('assets/fonts/fusion-pixel-12px-proportional-zh_hans.ttf.woff2','font/woff2'))
 .replace('/*SHARED_FX*/',()=>read('js/sceneTransition.js'))
 .replace('/*DATA*/',()=>JSON.stringify({images}));
const target=resolve(process.argv[2] || dir+'王女远征队-转场样板.html');
writeFileSync(target,html);
console.log(target);
