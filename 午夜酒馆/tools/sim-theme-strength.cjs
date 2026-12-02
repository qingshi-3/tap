// 流派整体强度：每个流派 + 两个固定搭档（盾反、换牌；测它们自己时用剧毒补位），同种子，比平均进度。
// node theme_strength.js <午夜酒馆根目录> <局数> <并行数>
const path = require('path');
const root = path.resolve(process.argv[2] || '.'), runs = Number(process.argv[3] || 400), W = Number(process.argv[4] || 4);
const { Pool } = require(path.join(root, 'sim/lib/pool.js'));
const pool = new Pool(W);
const THEMES = ['discard', 'shield', 'poison', 'frost', 'hand', 'summon', 'blood', 'dice'];
const NAME = { discard: '换牌', shield: '盾反', poison: '剧毒', frost: '极寒', hand: '留手', summon: '献祭', blood: '燃血', dice: '奇运' };
const base = { heroId: 'hero_01', ascension: 0, ads: false, forceCards: [], forceRelics: [], banCards: [], overrides: null, aiParams: { topK: 3, discardSamples: 1 } };
const UNIT = 0.52;
(async () => {
  const rows = [];
  for (const th of THEMES) {
    const mates = ['shield', 'discard'].filter((x) => x !== th);
    if (mates.length < 2) mates.push('poison');
    const t0 = Date.now();
    const res = (await pool.run({ ...base, themes: [th, ...mates] }, runs, 7)).filter((r) => !r.error);
    const prog = res.reduce((a, r) => a + r.progress, 0) / res.length;
    const sd = Math.sqrt(res.reduce((a, r) => a + (r.progress - prog) ** 2, 0) / res.length) / Math.sqrt(res.length);
    const clear = res.filter((r) => r.won).length / res.length;
    rows.push({ th, name: NAME[th], combo: [th, ...mates].map((x) => NAME[x]).join('+'), prog, se: sd, clear, n: res.length });
    console.error(`${NAME[th]} 完成 ${((Date.now() - t0) / 1000).toFixed(0)}s 进度 ${prog.toFixed(2)} 通关 ${(clear * 100).toFixed(1)}%`);
  }
  pool.close();
  const mean = rows.reduce((a, r) => a + r.prog, 0) / rows.length;
  rows.sort((a, b) => b.prog - a.prog);
  console.log('| 流派 | 组合 | 平均进度 | ± | 通关率 | 相对平均（点） |\n|---|---|---|---|---|---|');
  for (const r of rows) console.log(`| ${r.name} | ${r.combo} | ${r.prog.toFixed(2)} | ${(1.96 * r.se).toFixed(2)} | ${(r.clear * 100).toFixed(1)}% | ${((r.prog - mean) / UNIT >= 0 ? '+' : '')}${((r.prog - mean) / UNIT).toFixed(1)} |`);
  console.log(`\n平均进度 ${mean.toFixed(2)}；1 点 = 进度 +${UNIT}；局数 ${runs}，种子 7，快速 AI，英雄01，进阶 0，零广告。`);
})();
