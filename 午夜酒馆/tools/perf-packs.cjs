'use strict';
const assert = require('node:assert/strict');
module.exports = async (page, measure) => {
  const origin = await page.evaluate(() => performance.now());
  const metrics = await require('./perf-shop.cjs')(page, measure, 2);
  const windowMs = 16000;
  const slack = origin + windowMs - await page.evaluate(() => performance.now());
  assert(slack > 0, 'Two purchases did not fit the measurement window');
  await page.waitForTimeout(slack + 100);
  return { origin, windowMs, ...metrics };
};
