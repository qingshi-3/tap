'use strict';
const assert=require('node:assert/strict');
// Fixed input schedule. Fail on a missed slot instead of shortening the last idle period.
module.exports=async (p,measure)=>{
  const origin=await p.evaluate(()=>performance.now());
  async function at(ms,sel){
    const delay=origin+ms-await p.evaluate(()=>performance.now());
    assert(delay>-100,'missed slot '+sel);
    if(delay>0)await p.waitForTimeout(delay);
    await measure(sel,()=>p.locator(sel).first().tap());
  }
  await at(500,'#btn-title-age');
  await at(1600,'#rm-close-btn');
  for(const t of [2500,7100]){
    await at(t,'#btn-title-hands');
    await at(t+1350,'[data-atlas-collection=frost]');
    await at(t+2350,'[data-codex-theme=all]');
    await at(t+3650,'#rm-close-btn');
  }
  await p.waitForTimeout(Math.max(0,origin+12100-await p.evaluate(()=>performance.now())));
  await p.locator('#roster-modal.hidden').waitFor({state:'attached'});
  return {origin,windowMs:12000};
};
