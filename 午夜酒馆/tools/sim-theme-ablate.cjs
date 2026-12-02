// 核心包逐件拆解：每个流派先跑完整核心包，再每次拿掉 1 件，看提升掉多少（同种子成对比较）。
// node tools/sim-theme-ablate.cjs <午夜酒馆根目录> <局数> <并行数> [流派,流派...]
// 搭档、AI、种子与 sim-theme-cap.cjs 相同，结果可直接和 9.5 对照。
const path = require('path');
const root = path.resolve(process.argv[2] || '.'), runs = Number(process.argv[3] || 400), W = Number(process.argv[4] || 3);
const { Pool } = require(path.join(root, 'sim/lib/pool.js'));
const pool = new Pool(W);
const NAME = { discard: '换牌', shield: '盾反', poison: '剧毒', frost: '极寒', hand: '留手', summon: '献祭', blood: '燃血', dice: '奇运' };
const base = { heroId: 'hero_01', ascension: 0, ads: false, forceCards: [], forceRelics: [], banCards: [], overrides: null, aiParams: { topK: 3, discardSamples: 1 } };
const UNIT = 0.52;
// 每包：前 3 件是卡，最后 1 件是秘宝。hand 为「空位」新包。
const PACK = {
  summon: { cards: ['u_sac_imp', 'u_sac_soulcaller', 'u_sac_glutton'], relics: ['r_sac_mult'] },
  poison: { cards: ['t_poi_fang', 't_poi_brew', 'u_poi_corroder'], relics: ['r_poi_mult'] },
  shield: { cards: ['t_shd_spike', 'u_shd_hoarder', 'u_shd_aegis'], relics: ['r_shd_mult'] },
  hand: { cards: ['u_hnd_bard', 'u_hnd_ambusher', 't_hnd_bridge'], relics: ['r_hnd_steel'] },
};
const NICK = { u_sac_imp: '小恶魔', u_sac_soulcaller: '招魂师', u_sac_glutton: '饕餮', r_sac_mult: '献祭狂潮', t_poi_fang: '传染毒牙', t_poi_brew: '毒层翻倍', u_poi_corroder: '蚀骨使徒', r_poi_mult: '蚀心',
  t_shd_spike: '反甲重击', u_shd_hoarder: '囤盾者', u_shd_aegis: '镜壁法师', r_shd_mult: '圣盾共鸣', u_hnd_bard: '吟游诗人', u_hnd_ambusher: '伏兵', t_hnd_bridge: '场下援护', r_hnd_steel: '全员钢牌' };
const themes = (process.argv[5] || 'summon,poison,shield,hand').split(',');
const stat = (res) => {
  const n = res.length, prog = res.reduce((a, r) => a + r.progress, 0) / n;
  return { prog, n, clear: res.filter((r) => r.won).length / n, prs: res.map((r) => r.progress) };
};
(async () => {
  for (const th of themes) {
    const mates = ['shield', 'discard'].filter((x) => x !== th);
    if (mates.length < 2) mates.push('poison');
    const cfg = (cards, relics) => ({ ...base, themes: [th, ...mates], forceCards: cards, forceRelics: relics });
    const P = PACK[th];
    const variants = [{ label: '（无包）', cards: [], relics: [] }, { label: '完整包', cards: P.cards, relics: P.relics }];
    for (const x of [...P.cards, ...P.relics]) variants.push({ label: `− ${NICK[x]}`, cards: P.cards.filter((c) => c !== x), relics: P.relics.filter((c) => c !== x) });
    const out = [];
    for (const v of variants) {
      const t0 = Date.now();
      const res = (await pool.run(cfg(v.cards, v.relics), runs, 7)).filter((r) => !r.error);
      out.push({ ...v, ...stat(res) });
      console.error(`${NAME[th]} ${v.label} ${((Date.now() - t0) / 1000).toFixed(0)}s 进度 ${out.at(-1).prog.toFixed(2)} 通关 ${(out.at(-1).clear * 100).toFixed(1)}%`);
    }
    const none = out[0], full = out[1];
    console.log(`\n### ${NAME[th]}（${[th, ...mates].map((x) => NAME[x]).join('+')}）\n`);
    console.log('| 配置 | 进度 | 通关率 | 相对完整包（点） | 占包提升 |\n|---|---|---|---|---|');
    for (const r of out) {
      // 成对差的标准误（同种子同局号）
      const d = r.prs.map((p, i) => p - full.prs[i]).filter((x) => !Number.isNaN(x));
      const md = d.reduce((a, x) => a + x, 0) / d.length;
      const se = Math.sqrt(d.reduce((a, x) => a + (x - md) ** 2, 0) / d.length / d.length);
      const lift = full.prog - none.prog;
      const share = r === full || r === none ? '' : `${(((full.prog - r.prog) / lift) * 100).toFixed(0)}%`;
      console.log(`| ${r.label} | ${r.prog.toFixed(2)} | ${(r.clear * 100).toFixed(1)}% | ${r === full ? '—' : `${md / UNIT >= 0 ? '+' : ''}${(md / UNIT).toFixed(1)} ±${((1.96 * se) / UNIT).toFixed(1)}`} | ${share} |`);
    }
  }
  pool.close();
  console.log(`\n局数 ${runs}，种子 7，快速 AI，英雄01，进阶 0，零广告；1 点 = 进度 +${UNIT}；± 为成对差 95% 区间。`);
})();
