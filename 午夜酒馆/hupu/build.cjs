#!/usr/bin/env node
// Build the Hupu distribution in isolation. Never clean the shared TapTap dist.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const root = path.dirname(__dirname);
const stage = fs.mkdtempSync(path.join(__dirname, '.stage-'));
const dist = path.join(stage, 'dist');
const filename = '秘宝传说：无尽之塔-虎扑.zip';
const local = s => path.join(dist, s);
const read = s => fs.readFileSync(local(s), 'utf8');
const write = (s, data) => fs.writeFileSync(local(s), data);
const remove = s => fs.unlinkSync(local(s));

// Require a unique match so a changed upstream release never silently falls back to another platform.
function replace(text, pattern, value) {
  const count = typeof pattern === 'string' ? text.split(pattern).length - 1 :
    [...text.matchAll(new RegExp(pattern.source, 'g'))].length;
  assert.equal(count, 1, '源文件结构已变化，请核对 ' + pattern);
  return text.replace(pattern, () => value);
}
function prepare() {
  fs.mkdirSync(path.join(stage, 'tools'));
  for (const p of ['index.html','assets','js','css']) fs.cpSync(path.join(root,p), path.join(stage,p),{recursive:true});
  const release = 'tools/build-dist.cjs';
  fs.copyFileSync(path.join(root,release),path.join(stage,release));
  execFileSync(process.execPath, [release], {cwd:stage,stdio:'inherit'});
}
async function resources() {
  // The Hupu upload budget applies to the encoded image size. Preserve the source resolution.
  const sharp = require('sharp');
  const shop = 'js/v15TavernShopStage.js';
  let scene = read(shop);
  for (let i=1; i<=3; i++) {
    const src = 'assets/tavern/room_lv' + i + '.png';
    const target = src.replace('.png','.webp');
    const result = await sharp(local(src)).webp({quality:85,effort:5}).toFile(local(target));
    assert(result.size <= 1.5*1048576 && result.width === 1664 && result.height === 936);
    scene = replace(scene,src,target);
    remove(src);
  }
  write(shop,scene);
  // Inline the small strips used on every boot. Keep larger attack sheets external.
  const base = 'assets/duelyst/';
  const file = base + 'assets/manifest.js';
  const ctx = {};
  vm.runInNewContext(read(file),ctx);
  const manifest = ctx.DuelystH5Manifest;
  let count = 0;
  for (const [id,unit] of Object.entries(manifest.units)) {
    const clip = unit.actions.idle;
    if (!clip || !fs.existsSync(local(base + clip.path))) {
      assert(!Object.values(unit.actions).some(a => fs.existsSync(local(base + a.path))), '缺少待机图 ' + id);
      delete manifest.units[id];
      continue;
    }
    for (const [action, rec] of Object.entries(unit.actions)) {
      assert(fs.existsSync(local(base + rec.path)), '缺少动作 ' + id + '/' + action);
    }
    const source = base + clip.path;
    assert.match(source,/^assets\/duelyst\/assets\/units\/[\w-]+_idle\.png$/);
    const buf = fs.readFileSync(local(source));
    clip.path = 'data:image/png;base64,' + buf.toString('base64');
    assert(buf.equals(Buffer.from(clip.path.split(',')[1], 'base64')));
    remove(source);
    count++;
  }
  assert(count > 0);
  // Meet the 500-file upload limit with the smallest attack strips first.
  const attacks = Object.values(manifest.units).map(unit => unit.actions.attack).filter(Boolean)
    .map(clip => ({clip, size:fs.statSync(local(base + clip.path)).size}))
    .sort((a,b) => a.size - b.size);
  const files = fs.readdirSync(dist,{recursive:true}).filter(f => fs.statSync(local(f)).isFile());
  // manifest.json, five credits files and the original bridge are removed below.
  const needed = Math.max(0, files.length - 7 - 500);
  for (const {clip} of attacks.slice(0, needed)) {
    const source = base + clip.path;
    assert.match(source, /^assets\/duelyst\/assets\/units\/[\w-]+_attack\.png$/);
    clip.path = 'data:image/png;base64,' + fs.readFileSync(local(source)).toString('base64');
    remove(source);
  }
  console.log('无损内嵌攻击图集',needed);
  write(file, 'globalThis.DuelystH5Manifest = ' + JSON.stringify(manifest) + ';\n');
  remove(base + 'assets/manifest.json');
  console.log('无损内嵌待机图集',count);
  // Preserve the complete third-party notices in the distributed entry point.
  let credits = '';
  for (const file of ['assets/audio/ATTRIBUTION.md','assets/duelyst/UPSTREAM-CC0.txt',
                       'assets/vfx/PIXELFX-LICENSE.txt','assets/fonts/OFL.txt','assets/fonts/intel-sans-OFL.txt']) {
    credits += '\n' + file + '\n' + read(file).replaceAll('王牌小队','秘宝传说：无尽之塔') + '\n';
    remove(file);
  }
  assert(!credits.includes('*/'));
  write('js/audio.js','/*!'+credits+'*/\n'+replace(read('js/audio.js'),
    'await fetch(BGM_FILES[target])', "await fetch(target === 'battle' ? BGM_FILES.battle : BGM_FILES.camp)"));
}
function platform() {
  const bridgeFile = 'js/v14TapBridge.js';
  const ctx = {window:{MT:{}}};
  vm.runInNewContext(read(bridgeFile),ctx);
  const achievements = ctx.window.MT.V14_TAP.ACHIEVEMENTS;
  assert.equal(achievements.length,12);
  const scripts = [
    'window.MT.HUPU_ACHIEVEMENTS=' + JSON.stringify(achievements) + ';',
    'window.QueenCloud=' + JSON.stringify(require('./leaderboard/public.json')) + ';',
    ...['viewport.js', 'bridge.js','leaderboard/board.js','leaderboard/client.js'].map(f => fs.readFileSync(path.join(__dirname,f),'utf8'))
  ].join('\n');
  assert(!/<\/script/i.test(scripts));
  const skills = ['colorbox-leaderboard-template','colorbox-cloud-request','colorbox-fullscreen-safe-top','colorbox-vatask-get-activity-task-state','colorbox-vatask-complete-reward-video'];
  let html = read('index.html');
  html = replace(html,'</head>', '  <script type="application/json" id="colorbox-skill-usage">' +
    JSON.stringify({skills}) + '</script>\n</head>');
  html = replace(html,/<script src="\.\/js\/v14TapBridge\.js[^"]*"><\/script>/, '<script>\n' + scripts + '\n</script>');
  // Remove only the local simulator. The following scene layer changes independently.
  html = replace(html,/<!-- ═══ REWARDED AD SIMULATOR[^>]*-->\s*<div id="ad-sim-modal"[^>]*>[\s\S]*?<div id="ad-sim-countdown">[^<]*<\/div>\s*<\/div>\s*<\/div>/,'');
  // The six dynamic portraits receive their first URL when the player picks a hero.
  html = html.replace(/(<img\b[^>]*?)\s+src=""/g,'$1');
  html = html.replaceAll('<script src="./','<script defer src="./');
  write('index.html',html);
  remove(bridgeFile);
  let meta = read('js/v14Meta.js').replace('TapTap Cloud Save Sync','local progress');
  meta = replace(meta, "'mt_v14_2_meta_v1'", "'hupu_queen_meta_v1'");
  meta = replace(meta, /  const LEGACY_KEY = '[^']+';/, '');
  meta = replace(meta, '[STORAGE_KEY, BACKUP_KEY, LEGACY_KEY]','[STORAGE_KEY, BACKUP_KEY]');
  write('js/v14Meta.js',meta);
  const gift = 'js/v14Compensation.js';
  write(gift,read(gift).replace('TapTap','虎扑 App').replace('bridge?.caps.canCloud','bridge?.caps?.canCloud')
    .replace('mt_v14_2_meta_v1','hupu_queen_meta_v1'));
  write('js/packReveal.js',read('js/packReveal.js').replaceAll('mt_card_back','hupu_queen_card_back'));

  let main = read('js/v14Main.js');
  main = replace(main,/    \/\/ Unified Rewarded Ad Bridge[\s\S]*?(?=    tryUnlockAch\()/,
`    playRewardedAd({ title }, onReward, contextCheck = null, onCancel = null) {
      if (!this.tap) {
        onCancel?.();
        return this.toast('请在虎扑 App 内登录后观看激励视频');
      }
      if (this.tap.adBusy) return onCancel?.();
      const scene = this._battleToken;
      this.tap.requestRewardedAd({
        title, contextCheck: () => scene === this._battleToken && (!contextCheck || contextCheck()),
        onGranted: () => {
          this.meta.recordAdWatch();
          onReward();
        },
        onCancelled: reason => { onCancel?.(); this.toast(reason || '未获得视频奖励'); }
      });
    }

`);
  main = replace(main,", #ad-sim-modal:not(.hidden)","");
  main = replace(main,"if ($('player-confirm') || document.querySelector('#hero-evo-modal:not(.hidden)'))",
    "if (this.tap?.adBusy || $('player-confirm') || document.querySelector('#hero-evo-modal:not(.hidden)'))");
  main = replace(main,"this.previewHeroId === curHero.id);",
    "this.previewHeroId === curHero.id && this.meta.heroTrialStatus(curHero.id) === 'ad');");
  main = replace(main, 'chooseRunTheme(heroId, targetId, refresh) {',
`chooseRunTheme(heroId, targetId, refresh) {
      // A preview-only hero uses the last playable hero's theme pool.
      const viewed = this.previewHeroId, tab = this.prepTab, theme = this.previewThemeId;`);
  main = replace(main,"&& this.meta.previewRunThemes(heroId).canUnlockWish);",
    "&& this.previewHeroId === viewed && this.prepTab === tab && (!targetId || theme === this.previewThemeId) && this.meta.previewRunThemes(heroId).canUnlockWish);");
  main = replace(main, "() => this.canAdReroll('pack') && this.activePackState === pack);",
    `() => this.canAdReroll('pack') && this.activePackState === pack &&
        (!this.packReveal || (this.packReveal.phase === 'pick' && !this.packReveal.busy &&
          !this.packReveal.root.classList.contains('hidden'))));`);
  main = replace(main,/const isLocalDev = location\.hostname[\s\S]*?(?=      if \(preloader\) \{)/,
    'this.showTitleScreen();\n      this.tap.ready();\n\n');
  main = replace(main,"setTimeout(() => preloader.classList.add('hidden'), 360);",
`let signaled = false;
        const reportReady = () => {
          if (signaled || !this.sprites?.ready || !this.stage.isConnected ||
              !preloader.classList.contains('hidden') || !$('btn-title-enter')?.onclick ||
              !this._preloadedPortraits.every(img => img.complete && img.naturalWidth)) return;
          if (typeof window.ShaperPerformance?.markReady === 'function') {
            signaled = true;
            window.ShaperPerformance.markReady();
          }
        };
        window.addEventListener('shaper:performance:reset', () => {
          signaled = false;
          reportReady();
        });
        preloadAll.then(reportReady, () => {});
        // The preloader stays above the menu during its existing fade-out.
        setTimeout(() => {
          preloader.classList.add('hidden');
          requestAnimationFrame(reportReady);
        }, 360);`);
  html=replace(html,'</head>','<style>'+fs.readFileSync(path.join(__dirname,'leaderboard/board.css'),'utf8')+'</style></head>');
  write('index.html',html);
  const start='if (L) L.initRun(this.run);';
  main=replace(main,start,start+"\n      if (!this.run.isTutorial) window.QueenWeekly.event('start',this.run.runId);");
  const chapter='this.run.chaptersCleared = (this.run.chaptersCleared || 0) + 1;';
  main=replace(main,chapter,chapter+"\n          if (!this.run.isTutorial) window.QueenWeekly.event('chapter',this.run.runId,this.run.chaptersCleared,this.run.peakHit);");
  main=replace(main,/    openLeaderboardModal\(\) \{[\s\S]*?(?=    openAchievementsModal\(\))/,
`    openLeaderboardModal() {
      $('roster-modal').classList.remove('hidden');
      this._setVaultHeader('board', '战绩榜', 'WEEKLY RANKING', 'crown');
      window.QueenBoard({endless:this.meta.data.endlessRecords,summary:$('rm-summary'),body:$('rm-body'),
        local:()=>this.tap.getLocalBoard(),load:()=>window.QueenWeekly.load()});
    }

`);
  write('js/v14Main.js',main);
}
function verifyAndPack() {
  const html = read('index.html');
  assert(html.includes('<title>秘宝传说：无尽之塔</title>'));
  assert(!/\b(?:src|href)\s*=\s*["']["']|<script src=/.test(html));
  assert.equal(read('js/v14Main.js').match(/this\.playRewardedAd\(/g)?.length, 8);
  for (const call of ['vatask.completeRewardVideo','vatask.getActivityTaskState','getFullscreenSafeTop'])
    assert(html.includes('window.ColorboxAI.' + call + '()'), '缺少虎扑调用 ' + call);
  for (const [,src] of html.matchAll(/(?:src|href)="\.\/([^"?]+)/g)) assert(fs.existsSync(local(src)),src);
  for (const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(code);
  const files = fs.readdirSync(dist,{recursive:true}).filter(f => fs.statSync(local(f)).isFile()).sort();
  let total = 0;
  for (const f of files) {
    const size = fs.statSync(local(f)).size;
    total += size;
    assert(/^(?:index\.html|(?:js|css|assets)\/[\w./-]+\.(?:js|css|jpg|webp|png|mp3|woff2))$/.test(f),f);
    assert(size <= (/\.(?:js|css|html)$/.test(f) ? 10 : 25)*1048576, f);
    if (f.endsWith('.js')) new vm.Script(read(f),{filename:f});
    if (/\.(?:js|html)$/.test(f)) assert(!/createRewardedVideoAd|globalThis\.tap\b|TapTap|ad-sim-modal|onMockShow|local_mock|1109595|1065044|credentials\.json/.test(read(f)),f);
  }
  assert(total <= 250*1048576 && files.length <= 500);
  const zip = path.join(stage,filename);
  execFileSync('zip',['-Xq','-9',zip,'-@'],{cwd:dist,input:files.join('\n')+'\n'});
  execFileSync('unzip',['-tq',zip]);
  const out = path.join(__dirname, 'dist');
  // Replace only our own last successful build.
  if (fs.existsSync(out)) fs.renameSync(out,path.join(stage,'previous'));
  fs.renameSync(dist,out);
  fs.renameSync(zip,path.join(__dirname,filename));
  console.log('虎扑发布包',files.length,'个文件，解压',total,'字节，ZIP',fs.statSync(path.join(__dirname,filename)).size,'字节');
}
async function build() {
  prepare();
  await resources();
  platform();
  require('./ui.cjs')(dist,replace);
  require('./pack-dom.cjs')(dist);
  require('./viewport.cjs')(dist);
  require('./smoothness.cjs').apply(dist);
  verifyAndPack();
}
build().finally(() => fs.rmSync(stage,{recursive:true,force:true}));
