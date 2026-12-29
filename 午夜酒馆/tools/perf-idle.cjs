'use strict';
module.exports=async (p,measure)=>{
  const origin=await p.evaluate(()=>performance.now());
  await measure('首页静置',()=>p.waitForTimeout(15100));
  return {origin,windowMs:15000};
};
