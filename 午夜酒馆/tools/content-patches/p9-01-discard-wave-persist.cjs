// 2026-12-04 换牌流手感优化（方案 A）：
// 换牌次数仍按整场 2 次，但弃牌流核心数值底盘从「本回合清零」改为「本场持续」（对标《小丑牌》Hit the Road 模型），
// 同时适度回调系数防止 R1 过爆；飞刀、追打、护盾、洗牌高潮等即时操作效果维持当回合爆发。
module.exports = (C, h) => {
  const E = h.eff;
  const NOTE = '2026-12-04 换牌流优化：弃牌数值底盘改为本场持续';
  const set = (id, o) => Object.assign(h.get(id), { note: NOTE }, o);

  set('t_disc_reaper', {
    short: '本场每弃1张 +20%',
    desc: '出手时：本场每弃掉 1 张牌，本次 +20%。',
    effects: [E('自身出手', '增伤', 'wave_discards*0.2', 'wave_discards>0')]
  });

  set('r_disc_mult', {
    short: '本场每弃1张 全队+15%',
    desc: '本场每弃掉 1 张牌，全队 +15%。',
    effects: [E('任意出手', '增伤', 'wave_discards*0.15', 'wave_discards>0')]
  });

  set('r_disc_vuln', {
    short: '换牌挂易伤 1号本场+15%/张',
    desc: '每次换牌：Boss 获得易伤；本场每弃 1 张，1 号位 +15%。',
    effects: [
      E('换牌动作', '易伤'),
      E('任意出手', '增伤', 'wave_discards*0.15', 'striker==1 && !knife && wave_discards>0')
    ]
  });

  set('st_app_discard', {
    short: '被弃 本场全队+7%',
    desc: '被弃时：本场全队 +7%（每升 1 级 +2%）。',
    effects: [E('被弃', '本场增伤', '0.05+0.02*lv')]
  });

  set('t_disc_sharp', {
    short: '被弃 永久+12 本场全队+25%',
    desc: '被弃时：自身永久 +12 攻，本场全队 + 本卡攻击的 25%。',
    effects: [
      E('被弃', '成长', 12, '', '自身'),
      E('被弃', '本场加攻', 'ceil(atk*0.25)')
    ]
  });

  set('u_disc_herald', {
    short: '出手全队+8 被弃本场+10',
    desc: '出手时：本回合全队 +8 攻。被弃时：本场全队 +10 攻。',
    effects: [
      E('自身出手', '本回合加攻', 8),
      E('被弃', '本场加攻', 10)
    ]
  });
};
