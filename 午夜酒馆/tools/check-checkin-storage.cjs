// node tools/check-checkin-storage.cjs [dist] — exercise actual storage routing across cold starts.
'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const vm=require('node:vm'), fs=require('node:fs'), path=require('node:path');
const scripts=['saveStorage','v14Meta'].map(name=>new vm.Script(fs.readFileSync(
  path.resolve(__dirname,'..',process.argv[2]||'.','js',name+'.js'),'utf8'),{filename:name+'.js'}));
const main='mt_v14_2_meta_v1', alternate=main+'_repaired', owner='mt_honor_owner_v1';
function device(block) {
  const web=new Map([[owner,JSON.stringify({openid:'original'})]]), host=new Map();
  const state={web,host,block};
  const localStorage={
    getItem:k=>web.get(k)??null,
    setItem(k,v){
      if(state.block==='all' || (state.block==='large' && v.length>500) ||
          (state.block==='main' && k===main)) throw Error('denied');
      web.set(k,v);
    },
    removeItem:k=>web.delete(k)
  };
  state.boot=(api='ok')=>{
    const tap=api==='absent'?{}:{
      getStorageSync(k){
        if(api==='throws')throw Error('host not ready');
        return api==='empty'?'':host.get(k)||'';
      },
      setStorageSync:(k,v)=>host.set(k,v),removeStorageSync:k=>host.delete(k)
    };
    const bridge={caps:{canCloud:true},emptyVerified:true,scheduleCloudSync(){}};
    const window={tap,MT:{V14_TAP:{bridge},V14_RNG:{rollInt:()=>5}}};
    const context=vm.createContext({window,localStorage,console});
    for(const script of scripts)script.runInContext(context);
    return window.MT.V14_META.manager;
  };
  state.start=m=>{
    assert.equal(m.claimDailyCheckin(),null);
    assert(m.pendingDailyReward());
    return m.repairFreeCheckin(m.getLocalSaveSnapshot(),{remote:null});
  };
  return state;
}
for(const block of ['main','large']){
  test(block+': bound account, stale tab, re-sign, restart and competing primary',()=>{
    const s=device(block),m=s.boot(), stale=s.boot();
    assert.equal(s.start(m).reason,'alternate');
    assert.equal(s.host.size,block==='large'?1:0);
    assert(m.claimDailyCheckin());
    assert.equal(s.boot().data.shards,5);
    assert.equal(s.boot().claimDailyCheckin(),null);
    s.block=null;
    assert(!stale.commitReward({orbs:3}));
    assert(!s.web.has(main));
    assert(m.commitReward({orbs:48}));
    assert.equal(s.boot().data.orbs,48);
    assert(!s.web.has(main+'_backup'));
    s.web.set(main,JSON.stringify({...m.data,orbs:20}));
    assert(s.boot().saveWarning);
    assert(!m.commitReward({orbs:10}));
    assert.equal(JSON.parse(s.web.get(main)).orbs,20);
  });
}
for(const api of ['absent','throws','empty']){
  test('native profile stays protected when host is '+api,()=>{
    const s=device('large'), m=s.boot();
    assert(s.start(m).ok && m.commitReward({orbs:48}));
    s.block=null;
    const disk=new Map(s.web), host=new Map(s.host), missing=s.boot(api);
    assert(missing.saveWarning);
    assert(!missing.claimDailyCheckin());
    assert(!missing.save(true));
    assert.deepEqual(s.web,disk);
    assert.deepEqual(s.host,host);
    assert.equal(s.boot().data.orbs,48);
  });
}
test('no fallback without a persistent route marker',()=>{
  const s=device('all'),m=s.boot();
  assert(!s.start(m).ok);
  assert.equal(s.host.size,0);
  assert(!s.web.has(alternate));
  assert(m.pendingDailyReward());
});
test('preserve an existing native profile even if its marker was lost during repair',()=>{
  const s=device('large'),m=s.boot();
  s.host.set('mt_repair_v1_'+main,'existing');
  assert(!s.start(m).ok);
  assert.equal(s.host.get('mt_repair_v1_'+main),'existing');
  assert(!s.web.has(alternate));
});
test('a cloud-only preview never creates a new local primary',()=>{
  const s=device('main'),m=s.boot();
  assert(!m.claimDailyCheckin());
  const remote={meta:{...m.data,orbs:48}};
  assert(m.repairFreeCheckin(m.getLocalSaveSnapshot(),{remote}).ok);
  assert.equal(m.getLocalSaveSnapshot().reason,'missing_local');
  assert.deepEqual([...s.web.keys()],[owner]);
  assert.equal(s.host.size,0);
});
for(const block of ['large','main']){
  test(block+': missing Web route with surviving save evidence blocks an empty boot',()=>{
    const s=device(block),m=s.boot();
    assert(s.start(m).ok && m.commitReward({orbs:48}));
    s.web.delete(alternate);
    s.block=null;
    const next=s.boot();
    assert(next.saveWarning);
    assert(!next.claimDailyCheckin());
    assert(!s.web.has(main));
  });
}
test('first-session tutorial progress survives a remote-only repair as a local candidate',()=>{
  const s=device('main'),m=s.boot();
  m.completeTutorial(10);
  assert(!m.claimDailyCheckin());
  const remote={meta:{...m.data,orbs:48}};
  s.block=null;
  assert(m.repairFreeCheckin(m.getLocalSaveSnapshot(),{remote}).ok);
  assert.equal(s.boot().data.orbs,11);
  assert(s.boot().data.tutorialRewarded);
  assert.equal(remote.meta.orbs,48);
});
