// 连抛正面数供增伤、永久成长分别读取。last 在增伤后已经变成倍率。
'use strict';
module.exports = (content, {get}) => {
  const jester = get('u_dic_jester');
  for (const effect of jester.effects) {
    if (!['成长','增伤'].includes(effect.action)) continue;
    effect.cond = 'flip_wins>0';
    effect.value = effect.value.replace(/^last\*/, 'flip_wins*');
  }
  const dice = get('r_duo_echodice');
  dice.desc = '再动期间若触发抛币，正面概率提高 25 个百分点，最高 90%。';
  dice.short = '再动期间 抛币正面率+25%';
};
