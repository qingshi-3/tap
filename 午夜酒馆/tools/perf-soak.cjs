// A continuous foreground soak, with normal animation timing at in-game speed 2x.
module.exports = (page, measure, count) => require('./perf-combat.cjs')(page, measure, count, true);
