// node tools/check-chaos-local.cjs [dist] [rounds]. All persistence is a fresh Map per round.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const scripts = ['honorRecords', 'v14Meta'].map(name => new vm.Script(
  fs.readFileSync(path.resolve(__dirname, '..', process.argv[2] || '.', 'js', name+'.js'), 'utf8'),
  { filename: name+'.js' }));
const key='mt_v14_2_meta_v1', backup=key+'_backup', legacy='mt_v14_1_meta_v1';
const choice=key+'_selected', owner='mt_honor_owner_v1';
const account=openid=>JSON.stringify({openid});
const start=new Date(2026,11,24,12).getTime(), seed=0x24a73255;
let state=seed, attempts=0, hits=0, boots=0;
const rand=n=>Math.floor((state=(Math.imul(1664525,state)+1013904223)>>>0)*n/2**32);
const quota=()=>{throw Object.assign(Error('full'),{name:'QuotaExceededError'})};
function boot(disk,clock=start,inject={}) {
  boots++;
  const uploads=[];
  const localStorage={
    getItem(k){ if(inject.read?.(k))throw Error('unavailable'); return disk.get(k)??null; },
    setItem(k,v){
      if(inject.write?.(k,v))return;
      disk.set(k,v);
      inject.after?.(k,v);
    },
    removeItem(k){ disk.delete(k);inject.removed?.(k); }
  };
  const bridge={setSyncStatus(){},scheduleCloudSync(p){uploads.push(JSON.stringify(p))}};
  const c=vm.createContext({MT:{V14_TAP:{bridge}},localStorage,
    Date:class extends Date{ constructor(...a){super(...(a.length?a:[clock]))}static now(){return clock;} }});
  c.window=c;
  for(const script of scripts)script.runInContext(c);
  const m=c.MT.V14_META.manager;
  return {m,disk,bridge,uploads,inject,prepare:(side,p)=>m.prepareSaveChoice(m.getLocalSaveSnapshot(),p,side)};
}
function player(branch,revision){
  return {schemaVersion:3,revision,savedAt:start-rand(86400000),orbs:1+rand(5000),shards:rand(10),
    unlockedHeroes:['hero_01'],giftReceipts:['gift-'+branch],tutorialDone:true,dailyDate:'2026-12-24',
    activeRun:{hero:{id:'hero_01'},runId:'run-'+branch,roster:[],wave:1+rand(8),gold:rand(100)},
    oldField:branch};
}
function check(actual,expected) {
  for(const field of ['orbs','shards','oldField','revision','savedAt'])
    assert.equal(actual[field],expected[field],field);
  for(const field of ['giftReceipts','activeRun'])
    assert.equal(JSON.stringify(actual[field]),JSON.stringify(expected[field]),field);
}
const modes=['choice','lost-marker','quota-silent','quota-race','failure-owner','cancel',
 'foreign','partial','stale','first-restore','stale-preview','rotation','no-space','read-error','cross-day'];
const failures={}, counts={}, picks={local:0,cloud:0};
const rounds=Number(process.argv[3]||1500);
assert(Number.isSafeInteger(rounds) && rounds>=modes.length);
for(let i=0;i<rounds;i++){
  // Reset per case so a failing trial or changed write count never shifts later inputs.
  state=(seed+Math.imul(i,0x9e3779b9))>>>0;
  const mode=modes[i%modes.length], cursor=state;
  counts[mode]=(counts[mode]||0)+1;
  try {
    const local=player('local'+i,rand(99)+1), cloud=player('cloud'+i,rand(99)+1);
    const obsolete=player('obsolete'+i,500+rand(500));
    const raw=JSON.stringify(local),old=JSON.stringify(obsolete);
    const remote={schemaVersion:2,revision:cloud.revision,savedAt:cloud.savedAt,meta:cloud};
    const disk=new Map([[key,raw],[backup,old],[legacy,old],[owner,account('A')]]);
    const h=boot(disk),side=rand(2)?'cloud':'local', selected=side==='cloud'?cloud:local;
    const choose=()=>{
      picks[side]++;
      const tx=h.prepare(side,remote);
      return tx.ok && (side==='cloud'?tx.apply():tx.commitLocal());
    };
    const save=()=>{h.m.data.orbs+=25;h.m.save()};
    const reboot=(next=disk)=>boot(next,start+rand(5)*86400000);
    const pauseOrRecover=(expected)=>{
      const original=disk.get(key),n=reboot();
      if(n.m.saveWarning) {
        n.m.save();assert.equal(disk.get(key),original);assert(!n.uploads.length);
      } else check(n.m.data,expected);
    };
    switch(mode) {
      case 'quota-silent':
      case 'quota-race': {
        let count=0;
        h.inject.write=k=>{if(k===key){if(!count++)quota();return mode==='quota-silent';}};
        if(mode==='quota-race')h.inject.removed=k=>{
          if(k===backup){disk.set(key,JSON.stringify(cloud));disk.set(backup,raw);}
        };
        save();
        assert.equal(disk.get(key),mode==='quota-race'?JSON.stringify(cloud):raw,'retry overwrote primary');
        assert.equal(disk.get(backup),mode==='quota-race'?raw:old,'backup lost after retry');
        assert(!h.uploads.length); break;
      }
      case 'failure-owner': {
        h.inject.write=k=>{if(k===key)return true;};
        h.inject.removed=k=>{if(k===choice)disk.set(owner,account('B'));};
        h.bridge.savedOwner=()=>disk.get(owner)===account('A')?'':'other-account';
        const tx=h.prepare('cloud',remote);
        assert(tx.ok);assert.equal(tx.apply(),false);
        assert.equal(disk.get(key),raw);break;
      }
      case 'lost-marker':
        assert(choose());disk.delete(choice);disk.delete(key);
        pauseOrRecover(selected);break;
      case 'choice':
      case 'cross-day':
        assert(choose());
        if(mode==='choice') {
          if(rand(2))disk.delete(key);else disk.set(key,'{broken-'+i);
        }
        for(let j=0;j<3;j++)check(boot(disk,start+(j+1)*86400000).m.data,selected);
        break;
      case 'cancel': {
        const tx=h.prepare(side,remote);
        assert(tx.ok);assert.equal(disk.get(key),raw);
        check(reboot().m.data,local);break;
      }
      case 'foreign':
        assert(choose());disk.set(owner,account('B'));
        save();assert(!h.uploads.length);
        assert(boot(disk).m.saveWarning);disk.set(owner,account('A'));
        check(reboot().m.data,selected);break;
      case 'partial': {
        // Crash at each synchronous write boundary without subsequent rollback.
        const cuts=[];
        h.inject.after=()=>cuts.push(new Map(disk));assert(choose());
        for(const cut of cuts){
          const prior=cut.get(key)===raw?local:selected;
          const n=reboot(cut);
          if(!n.m.saveWarning)check(n.m.data,prior);
          assert.equal(cut.get(legacy),old);
        }
        attempts+=cuts.length;break;
      }
      case 'stale': {
        const loser=boot(disk);assert(choose());
        const head=disk.get(key);
        loser.m.data.orbs=8000;loser.m.save();
        assert.equal(disk.get(key),head);assert(!loser.uploads.length);break;
      }
      case 'first-restore': {
        const broken='{broken-'+i;
        disk.set(key,broken);
        const corrupt=boot(disk,start,{write:k=>k.startsWith(key+'_choice_')});
        assert(corrupt.m.saveWarning);corrupt.m.save();
        assert.equal(disk.get(key),broken);assert.equal(disk.get(backup),old);break;
      }
      case 'stale-preview': {
        const tx=h.prepare(side,remote);assert(tx.ok);
        disk.set(key,JSON.stringify(cloud));
        assert(!tx.apply());assert(!tx.commitLocal());
        assert.equal(disk.get(key),JSON.stringify(cloud));break;
      }
      case 'rotation': {
        assert(choose());save();const first=JSON.parse(disk.get(key));save();
        disk.delete(key);check(reboot().m.data,first);break;
      }
      case 'no-space': {
        const stop=1+rand(5),drop=rand(2);let n=0;
        h.inject.write=()=>{if(++n===stop){hits++;if(drop)return true;quota();}};
        const ok=choose(), expected=disk.get(key)===raw?local:selected;
        if(ok)check(JSON.parse(disk.get(key)),selected);
        assert.equal(disk.get(backup),old);check(reboot().m.data,expected);break;
      }
      case 'read-error': {
        const fault=rand(2)?key:choice;
        const damaged=boot(disk,start,{read:k=>k===fault});
        assert(damaged.m.saveWarning);damaged.m.save();
        assert.equal(disk.get(key),raw);assert(!damaged.uploads.length);break;
      }
    }
    assert.equal(disk.get(legacy),old);
  } catch(err) {
    if(!failures[mode]){failures[mode]=0;console.error('FAIL',mode,'i',i,'state',cursor,err.stack.slice(0,340));}
    failures[mode]++;
  }
}
console.log(JSON.stringify({seed,rounds,boots,crashCuts:attempts,quotaOrSilentHits:hits,picks,counts,failures}));
if(Object.keys(failures).length)process.exitCode=1;
