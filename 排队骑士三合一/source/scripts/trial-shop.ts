import { buy, merge, price, reroll, type Journey } from '../src/trial/journey';

// 只看当前商店和队伍。不调整站位，不换陌生单位。升二优先，同级先补有经验的单位。
export function shop(j: Journey) {
  const budget = j.gold;
  for (let i = 0; i <= budget; i++) {
    const wanted = j.team.filter((u) => u.lvl < 3).sort((a, b) => a.lvl - b.lvl || b.xp - a.xp);
    if (!wanted.length) return;
    const cost = price(wanted[0].id);
    if (cost <= 0) throw new Error('队伍存在无效商品');
    if (j.gold < cost) return;
    const pick = wanted.find((u) => j.offers.includes(u.id) && j.gold >= price(u.id));
    // 不牺牲本轮购买次数，用余钱刷新以补到优先级更高的同名卡。
    const better = pick && (pick.lvl > wanted[0].lvl || pick.xp < wanted[0].xp);
    if ((!pick || better) && j.gold % cost > 0) {
      reroll(j);
      continue;
    }
    if (!pick) return;
    buy(j, j.offers.indexOf(pick.id));
    if (j.bench[0]?.id !== pick.id) throw new Error('购买失败');
    merge(j, 5, j.team.indexOf(pick));
    if (j.bench.length) throw new Error('同名卡合成失败');
  }
  throw new Error('整备次数超过金币预算');
}
