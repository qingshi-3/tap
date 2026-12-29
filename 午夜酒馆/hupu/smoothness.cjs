'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const id='repair_task_fd760bd9e77612c9a788884068c33421';
function mark(html) {
  const tag=/<script\b(?=[^>]*\bid=["']shaper-repair["'])[^>]*>([\s\S]*?)<\/script>\n?/gi;
  const ids=new Set(), extra={};
  const clean=html.replace(tag,(_,body)=>{
    const data=JSON.parse(body);
    assert(Array.isArray(data.repairTaskIds));
    data.repairTaskIds.forEach(x=>ids.add(x));
    Object.assign(extra,data);
    return '';
  });
  assert.equal(clean.match(/<\/head>/gi)?.length,1);
  ids.add(id);
  const json=JSON.stringify({...extra,repairTaskIds:[...ids]}).replace(/</g,'\\u003c');
  return clean.replace(/<\/head>/i,()=>'<script type="application/json" id="shaper-repair">'+json+'</script>\n</head>');
}
function apply(dir) {
  const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
  const write=(f,s)=>fs.writeFileSync(path.join(dir,f),s);
  const main=read('js/v14Main.js'), catalog=read('js/frostCatalog.js');
  const reset="      $('rm-body').scrollTop = 0;";
  const duplicate='    body.scrollTop = 0;\n';
  const fixedReset=`      const vaultBody = $('rm-body');
      if (vaultBody.querySelector('.fc-grid')) vaultBody.replaceChildren();
      vaultBody.scrollTop = 0;`;
  assert(main.includes("this._setVaultHeader('codex');") && main.includes('MT.FrostCatalog?.render('));
  // Only the archived v1 release still needs the two code edits. Reject partial
  // updates instead of shipping a second scroll reset from an inconsistent pair.
  const legacy=main.includes(reset);
  assert.equal(main.split(legacy ? reset : fixedReset).length,2);
  assert.equal(catalog.split(duplicate).length,legacy ? 2 : 1);
  if (legacy) {
    assert(!main.includes(fixedReset));
    write('js/v14Main.js',main.replace(reset,()=>fixedReset));
    write('js/frostCatalog.js',catalog.replace(duplicate,''));
  }
  write('index.html',mark(read('index.html')));
}
module.exports={apply,mark};
