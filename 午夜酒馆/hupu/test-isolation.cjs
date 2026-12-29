// Exercise both real build scripts on a disposable copy, never on the user's TapTap dist.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const root = path.dirname(__dirname);
const sandbox = fs.mkdtempSync(path.join(__dirname, '.stage-check-'));
const local = name => path.join(sandbox, name);
const run = script => execFileSync(process.execPath, [script], {cwd:sandbox, stdio:'inherit'});

function snapshot(dir, skipHupu = false) {
  const files = new Map();
  function visit(rel) {
    for (const entry of fs.readdirSync(path.join(dir, rel), {withFileTypes:true})) {
      const key = path.join(rel, entry.name);
      if (skipHupu && key === 'hupu') continue;
      if (entry.isDirectory()) visit(key);
      else {
        assert(entry.isFile(), '预期普通文件 ' + key);
        files.set(key, createHash('sha256').update(fs.readFileSync(path.join(dir,key))).digest('hex'));
      }
    }
  }
  visit('');
  return files;
}
function unchanged(before, after) {
  for (const [name, digest] of before) assert.equal(after.get(name), digest, '文件变化 ' + name);
  for (const name of after.keys()) assert(before.has(name), '多出文件 ' + name);
}
try {
  const tapBuild = 'tools/build-dist.cjs';
  for (const name of ['index.html','assets','js','css',tapBuild]) {
    fs.cpSync(path.join(root,name),local(name),{recursive:true,dereference:true});
  }
  run(tapBuild);
  const baseline = snapshot(sandbox);
  const tapCount = [...baseline.keys()].filter(k => k.startsWith('dist/')).length;
  assert(baseline.has('dist/js/v14TapBridge.js'));

  fs.mkdirSync(local('hupu'));
  for (const name of fs.readdirSync(__dirname).filter(f => /\.c?js$/.test(f))) {
    fs.copyFileSync(path.join(__dirname,name),local('hupu/'+name));
  }
  fs.cpSync(path.join(__dirname,'leaderboard'),local('hupu/leaderboard'),{recursive:true});
  run('hupu/build.cjs');
  unchanged(baseline, snapshot(sandbox, true));
  const adapted = snapshot(local('hupu'));
  assert(!adapted.has('dist/js/v14TapBridge.js'));
  assert.match(fs.readFileSync(local('hupu/dist/index.html'),'utf8'), /ColorboxAI\.vatask\.completeRewardVideo/);
  console.log('通过：打虎扑包后，原工程副本及 TapTap 产物共 %d 个文件内容相同。', baseline.size);

  run(tapBuild);
  unchanged(baseline, snapshot(sandbox, true));
  unchanged(adapted, snapshot(local('hupu')));
  console.log('通过：加入虎扑目录前后，TapTap 两次构建的 %d 个文件逐一相同，虎扑文件也保持原样。',tapCount);
} finally {
  fs.rmSync(sandbox,{recursive:true,force:true});
}
