// Use a fresh browser so the first snowflake has not warmed the font cache.
module.exports = (page, measure, count) => require('./perf-combat.cjs')(page, measure, count, false, true);
