// Build only from the submitted v1 archive. Keep unrelated shared-source edits out.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {execFileSync:exec}=require('node:child_process');
const {apply,mark}=require('./smoothness.cjs');
const archived=path.join(__dirname,'qa/smooth-1214/v1.zip');
const source=process.argv[2] || (fs.existsSync(archived)?archived:path.join(__dirname,'王女远征队-虎扑.zip'));
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
assert.equal(digest(source),'2f2522e3bbdebe1a687ac9fe2fbbeebbeb797846adf9138a06964ca6c55bada4','请指定上次提交的虎扑 v1 ZIP');
const work=fs.mkdtempSync(path.join(__dirname,'.stage-smooth-'));
try{
  const dir=path.join(work,'game');
  exec('unzip',['-q',source,'-d',dir]);
  const files=fs.readdirSync(dir,{recursive:true}).filter(f=>fs.statSync(path.join(dir,f)).isFile()).sort();
  assert.equal(files.length,472);
  const hash=f=>digest(path.join(dir,f));
  const before=files.map(hash);
  apply(dir);
  assert.deepEqual(files.filter((f,i)=>hash(f)!==before[i]),['index.html','js/frostCatalog.js','js/v14Main.js']);
  const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.equal(mark(html),html);
  assert.match(html,/<head\b[^>]*>[\s\S]*?id="shaper-repair">[^<]*repair_task_fd760bd9e77612c9a788884068c33421[^<]*<\/script>\s*<\/head>/);
  const zip=path.join(work,'repair.zip');
  exec('zip',['-Xq','-9',zip,'-@'],{cwd:dir,input:files.join('\n')+'\n'});
  exec('unzip',['-tq',zip]);
  const out=path.join(__dirname,'王女远征队-虎扑-v1-图鉴流畅度修复.zip');
  fs.renameSync(zip,out);
  console.log(out,digest(out));
}finally{fs.rmSync(work,{recursive:true,force:true});}
