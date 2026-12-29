#!/usr/bin/env node
// Run once. Re-runs verify existing CSV files and never rotate published codes.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomBytes } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const dir = path.join(require('node:os').homedir(), 'Library', 'Application Support', 'Tower-expedition-2027-a');
const index = path.join(root, 'js', 'expeditionCodes.js');
const days = [1, 7, 14];
const csv = day => path.join(dir, 'tap-day-' + day + '.csv');
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const count = 2000;
const refuse = reason => { throw Error(reason + '。请检查并保留原始私有码文件。'); };
function secure(file, directory = false) {
  const stat = fs.lstatSync(file);
  if (directory ? !stat.isDirectory() : !stat.isFile() || stat.nlink !== 1) refuse('文件类型异常');
  fs.chmodSync(file, directory ? 0o700 : 0o600);
}
function issue() {
  // Each character uses 5 independent bits, excluding I, O, 0, 1.
  return 'TPE' + Array.from(randomBytes(16), n => alphabet[n & 31]).join('');
}
function main() {
  process.umask(0o077);
  if (!fs.lstatSync(path.dirname(dir)).isDirectory()) refuse('私有码父目录无效');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir,{mode:0o700});
  secure(dir,true);
  const ignore = path.join(dir,'.gitignore');
  if (!fs.existsSync(ignore)) fs.writeFileSync(ignore,'*\n',{flag:'wx',mode:0o600});
  secure(ignore);
  const files = days.map(csv);
  const existing = files.filter(file=>fs.existsSync(file)).length;
  if (existing !== days.length && (existing || fs.existsSync(index))) refuse('私有码文件缺失');
  const codes = new Set();
  const batches = {};
  for (const day of days) {
    let batch;
    if (existing) {
      secure(csv(day));
      batch = fs.readFileSync(csv(day),'utf8').replace(/\r?\n$/,'').split(/\r?\n/);
      if (batch.length !== count) refuse('库存数量异常');
      for (const code of batch) {
        if (!/^TPE[A-HJ-NP-Z2-9]{16}$/.test(code) || codes.has(code)) refuse('格式或唯一性异常');
        codes.add(code);
      }
    } else {
      batch = [];
      while (batch.length < count) {
        const code = issue();
        if (codes.has(code)) continue;
        codes.add(code);
        batch.push(code);
      }
      fs.writeFileSync(csv(day), batch.join('\r\n')+'\r\n',{flag:'wx', mode:0o600});
    }
    batches[day] = batch.map(code=>createHash('sha256').update(code).digest('hex')).sort();
  }
  const source = 'window.MT.expeditionCodes = ' + JSON.stringify(batches,null,1) + ';\n';
  if (fs.existsSync(index)) {
    if (fs.readFileSync(index,'utf8') !== source) refuse('摘要与已有索引不一致');
  } else {
    fs.writeFileSync(index,source,{flag:'wx',mode:0o644});
    fs.chmodSync(index,0o644);
  }
  console.log(existing ? 'Verified existing inventory.' : 'Created private inventory.', days.length, 'tiers,', codes.size, 'unique codes.');
}
if (require.main === module) main();
