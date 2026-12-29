#!/usr/bin/env node
// Real private inventory, ephemeral player data. Never log voucher values.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {createHash, webcrypto, randomBytes} = require('node:crypto');
const root = path.resolve(__dirname,'..');
const src = path.resolve(root,process.argv[2] || '.');
const read = file => fs.readFileSync(path.join(src,'js',file+'.js'),'utf8');
const meta = new vm.Script(read('v14Meta'));
const redeemSource = read('v14Compensation');
const redeem = new vm.Script(redeemSource);
const inventory = new vm.Script(read('expeditionCodes'));
const start = Date.parse('2027-01-01T12:00:00+08:00');
const midnight = Date.parse('2027-01-01T00:00:00+08:00');
const dayMs = 86400000, end = midnight + 21*dayMs, redeemEnd = end + 7*dayMs;
const config = {id:'expedition-2027-a',start,end,redeemEnd,tapUrl:''};
const key = 'mt_v14_2_meta_v1';
const batches = {}, tiers = [[1,2],[7,3],[14,5]];
const hash = code => createHash('sha256').update(code).digest('hex');
const dir = path.join(require('node:os').homedir(), 'Library', 'Application Support', 'Tower-expedition-2027-a');
const all = new Set();
assert.equal(fs.statSync(dir).mode & 0o777,0o700);
for (const [d] of tiers) {
  const file = path.join(dir,'tap-day-'+d+'.csv');
  assert.equal(fs.statSync(file).mode & 0o777,0o600);
  const text = fs.readFileSync(file,'utf8');
  assert(/^(?:TPE[A-HJ-NP-Z2-9]{16}\r\n){2000}$/.test(text),'invalid CSV');
  batches[d] = text.trim().split('\r\n');
  for (const code of batches[d]) all.add(code);
}
assert.equal(all.size,6000);
let now = end;
class Clock extends Date {
  constructor(...args) {super(...(args.length ? args : [now]));}
  static now(){return now;}
}
function fixture(store = new Map()) {
  const f = {store, pending:[], blocked:false};
  const bridge = f.bridge = {caps:{canCloud:true},cloudBase:{},scheduleCloudSync(payload){
    f.pending.push(JSON.parse(JSON.stringify(payload.meta)));
  }};
  const localStorage = {getItem:k=>store.get(k)??null,removeItem:k=>store.delete(k),
    setItem(k,v){if (!f.blocked || k!==key) store.set(k,v);}};
  const mt = f.mt = {V14_TAP:{bridge}, expeditionConfig:{...config},V14_RNG:{rollInt:()=>7}};
  const context = f.context = vm.createContext({window:{MT:mt},Date:Clock,console,localStorage,crypto:webcrypto,TextEncoder});
  for (const script of [meta,inventory,redeem]) script.runInContext(context);
  f.m = mt.V14_META.manager;
  return f;
}
const codeAt = (d,i=0)=>batches[d][i];
async function check() {
  const f = fixture();
  const initial = f.m.data.orbs;
  const prior = hash(randomBytes(32));
  f.m.data.giftReceipts = [prior,'expedition-sign:'+config.id+':2027-01-01'];
  f.m.data.unknownFutureField = {keep:true};
  f.m.data.shards = 8;
  f.m.save(true);
  const expected = [...f.m.data.giftReceipts];
  let paid = 0;
  for (const [d,n] of tiers) {
    const indexed = f.mt.expeditionCodes[d];
    assert.equal(indexed.length,2000);
    const digests = new Set(indexed);
    for (const [i,code] of batches[d].entries()) {
      assert(digests.has(hash(code)),'digest under wrong tier');
      const result = await f.m.redeemGift(code);
      if (!i) {
        assert(result.ok && result.amount===n,'wrong tier payout');
        paid += n;
        expected.push('tap:'+config.id+':'+d);
      } else assert(!result.ok && result.message.includes('已经领取'),'same-tier protection');
    }
    assert.equal(f.m.data.orbs,initial+paid);
    assert.equal(f.m.data.shards,8);
    assert.deepEqual([...f.m.data.giftReceipts],expected);
    assert.deepEqual(f.pending.at(-1),JSON.parse(f.store.get(key)));
  }
  assert.equal(f.pending.length,3);
  const loaded = fixture(f.store);
  assert.equal(loaded.m.data.unknownFutureField.keep,true);
  for (const [d] of tiers) assert(!(await loaded.m.redeemGift(codeAt(d))).ok);
  assert.equal(loaded.m.data.orbs,initial+10);
  for (const [d,n] of tiers) {
    const eligible = d===1 ? start : midnight+(d-1)*dayMs;
    now = eligible-1;
    const t = fixture();
    assert(!(await t.m.redeemGift(codeAt(d))).ok);
    now = eligible;
    const formatted = codeAt(d).toLowerCase().replace(/(.{4})/g,'$1- ');
    assert.equal((await t.m.redeemGift(formatted)).amount,n);
  }
  for (const at of [end-1,end,redeemEnd-1,redeemEnd]) {
    now = at;
    assert.equal((await fixture().m.redeemGift(codeAt(14))).ok,at<redeemEnd);
  }
  now = end;
  for (const patch of [{initialRead:true},{cloudBase:null},{cloudFrozen:true},{choiceBusy:true},{cloudUncertain:true}]) {
    const t = fixture();
    Object.assign(t.bridge,patch);
    assert(!(await t.m.redeemGift(codeAt(1))).ok);
    assert.equal(t.pending.length,0);
  }
  for (const failure of ['silent','invalid','stale','restore','settling','owner','expired','config']) {
    const t = fixture();
    t.m.save(true);
    const before = t.m.data.orbs;
    const action = t.m.redeemGift(codeAt(7));
    if (failure==='silent') t.blocked=true;
    if (failure==='invalid') t.m.data.giftReceipts={};
    if (failure==='stale') t.store.set(key,t.store.get(key)+' ');
    if (failure==='restore') t.m.data={...t.m.data};
    if (failure==='settling') t.m._settling=true;
    if (failure==='owner') t.m._loadedOwner='changed';
    if (failure==='expired') now=redeemEnd;
    if (failure==='config') t.mt.expeditionConfig=null;
    assert(!(await action).ok,failure);
    assert.equal(t.m.data.orbs,before);
    assert.equal(t.pending.length,0);
    now=end;
  }
  const concurrent = fixture(), m = concurrent.m, old=m.data.orbs;
  const inFlight = [codeAt(1),codeAt(1,1),codeAt(7),codeAt(14)].map(x=>m.redeemGift(x));
  assert(m.commitReward({orbs:old+1,giftReceipts:['another-reward']}));
  const results = await Promise.all(inFlight);
  assert.equal(results.filter(x=>x.ok).length,3);
  assert.equal(m.data.orbs,old+11);
  assert.equal(m.data.giftReceipts.length,4);
  assert(m.data.giftReceipts.includes('another-reward'));
  assert(!(await m.redeemGift('')).ok);
  assert(!(await m.redeemGift('TPE'+randomBytes(8).toString('hex'))).ok);
  // Legacy plaintext is deliberately unavailable. Exercise all 12 existing
  // digest mappings and receipt semantics with a mocked WebCrypto return value.
  const legacy = fixture();
  delete legacy.mt.expeditionConfig;
  delete legacy.mt.expeditionCodes;
  const oldEntries = [...redeemSource.matchAll(/\['([0-9a-f]{64})', (\d+)\]/g)];
  assert.equal(oldEntries.length,12);
  const stub = 'WNE'+randomBytes(8).toString('hex');
  for (const [,digest,amount] of oldEntries) {
    legacy.context.crypto = {subtle:{digest:async()=>Buffer.from(digest,'hex')}};
    assert.equal((await legacy.m.redeemGift(stub)).amount,Number(amount));
    assert(legacy.m.data.giftReceipts.includes(digest));
    assert(!(await legacy.m.redeemGift(stub)).ok);
  }
  console.log('PASS 6000 CSV entries, 3 receipt tiers, dates, same-day claims, reload, cloud guards, storage, concurrent grants and 12 legacy digest fixtures.');
}
check().catch(error=>{console.error('FAIL',error.name,error.stack.split('\n').find(s=>s.includes('check-expedition-codes.cjs:')));process.exitCode=1;});
