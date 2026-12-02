// 流派凑齐上限：开局强制带 B/A/S 各 1 张核心卡 + 1 件 S 秘宝。原：流派整体强度：每个流派 + 两个固定搭档（盾反、换牌；测它们自己时用剧毒补位），同种子，比平均进度。
// node tools/sim-theme-cap.cjs <午夜酒馆根目录> <局数> <并行数> [进阶等级，默认 0]
const path = require('path');
const root = path.resolve(process.argv[2] || '.'), runs = Number(process.argv[3] || 400), W = Number(process.argv[4] || 4), ASC = Number(process.argv[5] || 0);
const { Pool } = require(path.join(root, 'sim/lib/pool.js'));
const pool = new Pool(W);
const THEMES = ['discard', 'shield', 'poison', 'frost', 'hand', 'summon', 'blood', 'dice'];
const NAME = { discard: '换牌', shield: '盾反', poison: '剧毒', frost: '极寒', hand: '留手', summon: '献祭', blood: '燃血', dice: '奇运' };
const base = { heroId: 'hero_01', ascension: ASC, ads: false, forceCards: [], forceRelics: [], banCards: [], overrides: null, aiParams: { topK: 3, discardSamples: 1 } };
const UNIT = 0.52;
const PACK = { discard: ['t_disc_sharp', 't_disc_scav', 't_disc_knife', 'r_disc_mult'], shield: ['t_shd_spike', 'u_shd_hoarder', 'u_shd_aegis', 'r_shd_mult'],
  poison: ['t_poi_fang', 't_poi_brew', 'u_poi_corroder', 'r_poi_mult'], frost: ['t_frz_shard', 't_frz_shatter', 'u_frz_avalanche', 'r_frz_mult'],
  hand: ['u_hnd_bard', 'u_hnd_ambusher', 't_hnd_bridge', 'r_hnd_steel'] /* 2026-12-02 改为空位包（旧：钢牌助威/留手养成/借锋客/手牌共享）*/, summon: ['u_sac_imp', 'u_sac_soulcaller', 'u_sac_glutton', 'r_sac_mult'],
  blood: ['t_bld_slash', 't_bld_leech', 'u_bld_count', 'r_bld_mult'], dice: ['t_dic_coin', 'u_dic_rebound', 'u_dic_jester', 'r_dic_mult'] };
(async () => {
  const rows = [];
  for (const th of THEMES) {
    const mates = ['shield', 'discard'].filter((x) => x !== th);
    if (mates.length < 2) mates.push('poison');
    const t0 = Date.now();
    const res = (await pool.run({ ...base, themes: [th, ...mates], forceCards: PACK[th].slice(0, 3), forceRelics: PACK[th].slice(3) }, runs, 7)).filter((r) => !r.error);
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
  console.log(`\n平均进度 ${mean.toFixed(2)}；1 点 = 进度 +${UNIT}；局数 ${runs}，种子 7，快速 AI，英雄01，进阶 ${ASC}，零广告。`);
})();
