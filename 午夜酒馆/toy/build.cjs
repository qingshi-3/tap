'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict'), {execFileSync:run} = require('node:child_process');
const sharp = require('../hupu/node_modules/sharp');
const root = path.dirname(__dirname);
const stage = fs.mkdtempSync(path.join(__dirname,'.stage-'));
const dist = path.join(stage,'dist');
const file = name => path.join(dist,name);
const read = name => fs.readFileSync(file(name),'utf8');
const write = (name,s) => fs.writeFileSync(file(name),s);
function patch(s,re,value){
  assert.match(s,re);
  return s.replace(re,()=>value);
}
async function build(){
  for(const name of ['index.html','assets','js','css','tools/build-dist.cjs'])
    fs.cpSync(path.join(root,name),path.join(stage,name),{recursive:true});
  run(process.execPath,['tools/build-dist.cjs'],{cwd:stage});
  const ctx={window:{MT:{}}};
  vm.runInNewContext(read('js/v14TapBridge.js'),ctx);
  const badges=ctx.window.MT.V14_TAP.ACHIEVEMENTS;
  assert.equal(badges.length,12);
  write('js/toy.js','window.MT.V14_TAP='+JSON.stringify({bridge:null,ACHIEVEMENTS:badges})+';');
  fs.unlinkSync(file('js/v14TapBridge.js'));
  let html=patch(read('index.html'),/js\/v14TapBridge\.js/,'js/toy.js');
  html=patch(html,/<!-- ═══ REWARDED AD SIMULATOR[^>]*-->[\s\S]*?<div id="ad-sim-countdown">[^<]*<\/div>\s*<\/div>\s*<\/div>/,'');
  write('index.html',html.replaceAll('看广告','免费').replaceAll('已保存</span>','本机存档</span>'));
  let main=patch(read('js/v14Main.js'),/    \/\/ Unified Rewarded Ad Bridge[\s\S]*?(?=    tryUnlockAch\()/,
`    claimBonus(title, onReward, contextCheck = null, onCancel = null) {
      if (contextCheck && !contextCheck()) return onCancel?.();
      return onReward();
    }

`);
  main=main.replaceAll('playRewardedAd','claimBonus').replaceAll('正在等待广告结果','正在领取')
    .replaceAll('看完广告可领双倍','可直接领取双倍').replaceAll('看完广告还能','还能')
    .replaceAll('看广告','免费').replaceAll('，仅包含自愿观看的激励视频广告','')
    .replaceAll('TapTap 全服荣耀排行','本机荣耀战绩榜').replaceAll(', #ad-sim-modal:not(.hidden)','');
  write('js/v14Main.js',main);
  write('js/packReveal.js',read('js/packReveal.js').replaceAll('看广告','免费').replaceAll('mt_card_back','toy_queen_card_back'));
  write('js/v14Meta.js',read('js/v14Meta.js').replace('mt_v14_2_meta_v1','toy_queen_meta_v1')
    .replace(/  const LEGACY_KEY = .*;/,'').replace('if (!raw) raw = localStorage.getItem(LEGACY_KEY);',''));
  let shop=read('js/v15TavernShopStage.js');
  for(let i=1;i<=3;i++){
    const png='assets/tavern/room_lv'+i+'.png',webp=png.replace('.png','.webp');
    assert(shop.includes(png));
    await sharp(file(png)).webp({quality:88}).toFile(file(webp));
    shop=shop.replaceAll(png,webp);
    fs.unlinkSync(file(png));
  }
  write('js/v15TavernShopStage.js',shop);
  let notices='';
  for(const f of ['assets/audio/ATTRIBUTION.md','assets/duelyst/UPSTREAM-CC0.txt','assets/vfx/PIXELFX-LICENSE.txt','assets/fonts/OFL.txt','assets/fonts/intel-sans-OFL.txt']){
    notices+='\n'+f+'\n'+read(f);
    fs.unlinkSync(file(f));
  }
  assert(!notices.includes('*/'));
  write('js/toy.js',read('js/toy.js')+fs.readFileSync(path.join(__dirname,'container.js'),'utf8')+'\n/*!'+notices+'*/\n');
  const files=fs.readdirSync(dist,{recursive:true}).filter(f=>fs.statSync(file(f)).isFile());
  assert(files.length<2000 && fs.statSync(file('index.html')).size<1e6);
  for(const f of files){
    assert(/\.(html|css|js|woff2|png|webp|jpg|mp3|json|svg|gif)$/i.test(f),f);
    if(f.endsWith('.js')) new vm.Script(read(f),{filename:f});
    if(/\.(html|js)$/.test(f))assert.doesNotMatch(read(f),/看广告|看完广告|requestRewardedAd|激励视频|tapdb\.com/i);
  }
  const out=path.resolve(process.argv[2]||'王女远征队-Toy.zip');
  run('zip',['-X','-q','-9',path.join(stage,'game.zip'),...files],{cwd:dist});
  fs.copyFileSync(path.join(stage,'game.zip'),out);
  console.log(out,files.length,fs.statSync(out).size);
}
build().finally(()=>fs.rmSync(stage,{recursive:true,force:true}));
