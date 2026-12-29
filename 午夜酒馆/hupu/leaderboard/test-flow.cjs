// NODE_PATH should include a development install of @electric-sql/pglite.
const assert=require('node:assert/strict');
const {PGlite}=require('@electric-sql/pglite');
const fs=require('node:fs'),vm=require('node:vm'),http=require('node:http'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
(async()=>{
  const pg=new PGlite();
  await pg.exec(read('migrations/weekly.sql'));
  const context={require:name=>name==='@cloudbase/node-sdk'?{init:()=>({auth:()=>({getClientCredential:()=> 'test'})})}:require(name),
    module:{exports:{}},Buffer,console,URL,AbortSignal,process:{env:{}},
    fetch:async(url,options)=>{
      const args=JSON.parse(options.body);
      const {rows}=await pg.query('select * from public.queen_weekly($1,$2,$3,$4,$5)',
        [args.p_user,args.p_action,args.p_run,args.p_chapters,args.p_peak]);
      return {ok:true,json:async()=>rows};
    }};
  vm.runInNewContext(read('cloudfunctions/activity_api/index.js'),context);
  const server=http.createServer(context.module.exports.handle);
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  try {
    const publicBaseUrl='http://127.0.0.1:'+server.address().port;
    const url=publicBaseUrl+'/api/leaderboard';
    assert.equal((await fetch(url)).status,401);
    const headers={'x-cloudbase-context':Buffer.from(JSON.stringify({customUserId:'qt'})).toString('base64')};
    assert.equal((await fetch(url+'/submit',{headers,method:'POST',body:'{"score":89999}'})).status,400);
    let offline=true;
    const window={QueenCloud:{publicBaseUrl,envId:'test'},ColorboxAI:{cloud:{request:async options=>{
      assert.equal(options.auth,true);
      if(offline)throw Error('offline');
      const r=await fetch(options.url,{headers,method:options.method,body:JSON.stringify(options.data)});
      return {statusCode:r.status,data:await r.json()};
    }}}};
    vm.runInNewContext(read('client.js'),{window,setTimeout,clearTimeout});
    const client=window.QueenWeekly,run='run_1790000000000_9a2b';
    client.event('start',run);
    await assert.rejects(client.load(),/offline/);
    offline=false;
    for(let i=1;i<=8;i++)client.event('chapter',run,i,11900);
    client.event('submit',run,8,11900);
    client.event('submit',run,8,11900);
    const result=await client.load();
    assert.equal(result.me.score,89999);
    assert.equal(result.me.rank,1);
    assert.equal(result.entries.length,1);
    assert.equal(result.warning,'');
    console.log('PASS weekly SDK adapter → HTTP → PostgreSQL, auth, retry, eight chapters, capped score and duplicate settlement');
  }finally{server.close();await pg.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
