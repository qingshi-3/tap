// v14 效果系统：把单位 / 秘宝的效果从「代码里硬写 if」变成「数据行」。
//
// 一条效果 = 时机 + 条件 + 动作 + 数值 + 参数 + 限次，全部来自 数据表/*.xlsx（经 tools/content.cjs 导出到 js/content.gen.js）。
//   · 时机 trigger：引擎在固定节点广播（出手前、命中后、换牌、受击、过波……），见 TRIGGERS。
//   · 条件 cond / 数值 value：小表达式，如 `poison>=15`、`1.8^empty`、`floor(spend/5)*12`，变量见 VARS。
//   · 动作 action：注册在 ACTIONS 里的处理函数；新增机制 = 在这里加一个动作，表格就能用。
//   · 参数 param：动作的目标 / 计数名 / 修正键（每个动作自己解释）。
//   · 限次 limit：`每手1` `每回合1` `每波2` `每局1`。
// 计数器：动作「计数」写入拥有者自己的计数（秘宝存在 r.state，单位存在 h.fx）。
//   计数名以 `手.` `回合.` `波.` 开头时，会在新的一手 / 回合 / 波自动归零（惰性：读时比对时间戳）。
// 引擎（v14Engine.js）只负责流程骨架与广播，不认识任何具体单位或秘宝 id。
(function () {
  window.MT = window.MT || {};
  const RNG = () => window.MT.V14_RNG;

  // ---------------------------------------------------------------------------
  // 1. 表达式：数字、变量、+ - * / % ^、比较、&& || !、三元 ?:、函数
  // ---------------------------------------------------------------------------
  const FUNCS = {
    min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil,
    round: Math.round, abs: Math.abs, pow: Math.pow,
    clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v))
  };

  function tokenize(src) {
    const out = [];
    let i = 0;
    while (i < src.length) {
      const ch = src[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9.]/.test(ch) && !(ch === '.' && !/[0-9]/.test(src[i + 1] || ''))) {
        let j = i;
        while (j < src.length && /[0-9.]/.test(src[j])) j++;
        out.push({ t: 'num', v: parseFloat(src.slice(i, j)) });
        i = j; continue;
      }
      if (/[\p{L}_]/u.test(ch)) {
        let j = i;
        while (j < src.length && /[\p{L}\p{N}_.]/u.test(src[j])) j++;
        out.push({ t: 'id', v: src.slice(i, j) });
        i = j; continue;
      }
      const two = src.slice(i, i + 2);
      if (['==', '!=', '>=', '<=', '&&', '||'].includes(two)) { out.push({ t: 'op', v: two }); i += 2; continue; }
      if ('+-*/%^()<>!?:,'.includes(ch)) { out.push({ t: 'op', v: ch }); i++; continue; }
      // 全角符号容错（表格里常被输入法带出来）
      const fw = { '（': '(', '）': ')', '，': ',', '＞': '>', '＜': '<', '＝': '=', '！': '!', '＊': '*', '×': '*', '＋': '+', '－': '-', '／': '/' }[ch];
      if (fw) { src = src.slice(0, i) + fw + src.slice(i + 1); continue; }
      throw new Error(`无法识别的字符「${ch}」`);
    }
    return out;
  }

  // Pratt 解析 → 闭包。优先级：?: < || < && < 比较 < +- < */% < ^ < 一元
  function parseExpr(src) {
    const toks = tokenize(String(src));
    let p = 0;
    const peek = () => toks[p];
    const eat = (v) => {
      const t = toks[p];
      if (!t || t.v !== v) throw new Error(`缺少「${v}」`);
      p++;
    };
    const BP = { '?': 1, '||': 2, '&&': 3, '==': 4, '!=': 4, '>=': 4, '<=': 4, '>': 4, '<': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6, '^': 7 };
    const vars = new Set();

    function nud() {
      const t = toks[p++];
      if (!t) throw new Error('表达式不完整');
      if (t.t === 'num') return () => t.v;
      if (t.t === 'id') {
        if (peek() && peek().v === '(') {
          const fn = FUNCS[t.v];
          if (!fn) throw new Error(`未知函数「${t.v}」`);
          p++;
          const args = [];
          if (peek() && peek().v !== ')') {
            args.push(expr(0));
            while (peek() && peek().v === ',') { p++; args.push(expr(0)); }
          }
          eat(')');
          return (g) => fn(...args.map((a) => a(g)));
        }
        if (t.v === 'true') return () => 1;
        if (t.v === 'false') return () => 0;
        vars.add(t.v);
        const name = t.v;
        return (g) => g(name);
      }
      if (t.v === '(') { const e = expr(0); eat(')'); return e; }
      if (t.v === '-') { const e = expr(8); return (g) => -e(g); }
      if (t.v === '+') return expr(8);
      if (t.v === '!') { const e = expr(8); return (g) => (e(g) ? 0 : 1); }
      throw new Error(`意外的「${t.v}」`);
    }

    function expr(rbp) {
      let left = nud();
      while (peek() && peek().t === 'op' && (BP[peek().v] || 0) > rbp) {
        const op = toks[p++].v;
        if (op === '?') {
          const a = expr(0); eat(':'); const b = expr(0);
          const c = left; left = (g) => (c(g) ? a(g) : b(g));
          continue;
        }
        const l = left;
        const r = expr(op === '^' ? BP[op] - 1 : BP[op]); // ^ 右结合
        switch (op) {
          case '+': left = (g) => l(g) + r(g); break;
          case '-': left = (g) => l(g) - r(g); break;
          case '*': left = (g) => l(g) * r(g); break;
          case '/': left = (g) => { const d = r(g); return d === 0 ? 0 : l(g) / d; }; break;
          case '%': left = (g) => { const d = r(g); return d === 0 ? 0 : l(g) % d; }; break;
          case '^': left = (g) => Math.pow(l(g), r(g)); break;
          case '==': left = (g) => (l(g) === r(g) ? 1 : 0); break;
          case '!=': left = (g) => (l(g) !== r(g) ? 1 : 0); break;
          case '>=': left = (g) => (l(g) >= r(g) ? 1 : 0); break;
          case '<=': left = (g) => (l(g) <= r(g) ? 1 : 0); break;
          case '>': left = (g) => (l(g) > r(g) ? 1 : 0); break;
          case '<': left = (g) => (l(g) < r(g) ? 1 : 0); break;
          case '&&': left = (g) => (l(g) && r(g) ? 1 : 0); break;
          case '||': left = (g) => (l(g) || r(g) ? 1 : 0); break;
          default: throw new Error(`未知运算「${op}」`);
        }
      }
      return left;
    }

    const fn = expr(0);
    if (p < toks.length) throw new Error(`多余的「${toks[p].v}」`);
    return { fn, vars: Array.from(vars) };
  }

  const _exprCache = new Map();
  function compile(src) {
    const key = String(src);
    let c = _exprCache.get(key);
    if (!c) { c = parseExpr(key); _exprCache.set(key, c); }
    return c;
  }

  // ---------------------------------------------------------------------------
  // 2. 词典：时机 / 变量 / 动作 / 修正键 / 目标（导表工具也读这里做校验和生成「字典」页）
  // ---------------------------------------------------------------------------
  // scope：self = 只对拥有者本人触发；all = 对秘宝 + 出战单位 + 手牌单位广播；deck = 秘宝 + 整个牌组
  const TRIGGERS = {
    '自身出手':   { id: 'self_strike',  scope: 'self', calc: true, desc: '拥有者自己出手、算伤害前。可用 加攻/倍率 改本次伤害，也可加盾、扣血等。飞刀不触发自身效果。' },
    '自身命中':   { id: 'self_hit',     scope: 'self', desc: '拥有者自己出手、伤害结算后。挂毒、叠冰、易伤、成长等。变量 dealt=本次伤害。' },
    '自身行动后': { id: 'self_after',   scope: 'self', desc: '拥有者在出战位完成一次「行动」后（含其跟打链）。再动右侧、召灵、耗金等。' },
    '上阵':       { id: 'deploy',       scope: 'self', cat: '开打时', desc: '本手开始结算前，对每个出战单位触发一次。吞噬在这里。' },
    '出手次数':   { id: 'acts',         scope: 'self+relic', desc: '决定出战位本手行动几次。单位只对自己生效；秘宝用 act_slot 判断位置。动作：额外出手。' },
    '被弃':       { id: 'discarded',    scope: 'self', cat: '被弃时', desc: '拥有者被换牌弃掉时（每张、每次触发）。' },
    '被抽到':     { id: 'drawn',        scope: 'self', desc: '拥有者被抽到手里时（补牌、换牌补牌都算）。' },
    '自身退场':   { id: 'self_exhaust', scope: 'self', cat: '退场时', desc: '拥有者退场时（被吞噬、玻璃刃、献祭等）。退场 = 进入离场区，到下一次洗牌回来。' },
    '任意出手':   { id: 'any_strike',   scope: 'all', calc: true, desc: '任何一次出手算伤害时（不含拥有者自己）。秘宝的加攻/倍率基本都挂这里。变量 striker=出手者位置。' },
    '任意命中':   { id: 'any_hit',      scope: 'all', desc: '任何一次出手伤害结算后（不含拥有者自己）。' },
    '任意出手后': { id: 'any_after_strike', scope: 'all', desc: '出战位任意一次出手（含再动）结束后。影步跟打：条件 striker==slot-1。' },
    '任意行动后': { id: 'any_after_act', scope: 'all', desc: '出战位每次「行动」结束后（主循环）。手牌援护：条件 in_hand && hand_pos==1 && striker==3。' },
    '主循环后':   { id: 'loop_end',     scope: 'all', desc: '三个出战位都行动完、手末结算前。' },
    '手末':       { id: 'hand_end',     scope: 'all', cat: '回合末', desc: '本手出手全部结束后。留手成长、留手产金。' },
    '换牌':       { id: 'discard_card', scope: 'all', desc: '每弃掉一张牌触发一次（不含被弃者自己）。变量 cards=本次弃牌数。' },
    '换牌动作':   { id: 'discard_act',  scope: 'all', desc: '每按一次换牌触发一次。变量 cards=本次弃牌数。' },
    '回合开始':   { id: 'round_start',  scope: 'all', desc: '每回合开始。' },
    '破招':       { id: 'boss_break',   scope: 'all', desc: '打断 Boss 蓄力（破招成功）时。' },
    '回血':       { id: 'heal',         scope: 'all', desc: '小队回血后。变量 heal=实际回复量。' },
    '受击':       { id: 'squad_hit',    scope: 'all', desc: 'Boss 攻击我方后。变量 dmg=原始伤害，blocked=护盾挡下，lost=实际掉血。' },
    '致命':       { id: 'lethal',       scope: 'all', desc: '小队血量将归零时。动作：锁血。' },
    '毒结算':     { id: 'poison_tick',  scope: 'all', desc: '回合末剧毒扣血后。变量 tick=实际扣血。' },
    '毒杀':       { id: 'poison_kill',  scope: 'deck', desc: 'Boss 被回合末剧毒毒死时（对整个牌组触发）。' },
    '获得护盾':   { id: 'gain_shield',  scope: 'all', desc: '小队每次获得护盾。变量 stacks=获得量。不会被自己再次触发。' },
    '施毒':       { id: 'gain_poison',  scope: 'all', desc: '每次给 Boss 挂毒。变量 stacks=层数。不会被自己再次触发。' },
    '叠冰':       { id: 'gain_frost',   scope: 'all', desc: '每次给 Boss 挂冰霜。变量 stacks=层数。不会被自己再次触发。' },
    '冻结':       { id: 'freeze',       scope: 'all', desc: 'Boss 冰霜叠满 10 层被冻结的瞬间。' },
    '退场':       { id: 'exhaust',      scope: 'all', cat: '退场时', desc: '任意队员退场时（被吞噬、玻璃刃、献祭等）。' },
    '掉血':       { id: 'hp_loss',      scope: 'all', desc: '小队掉血（含自扣与挨打）。变量 lost=掉血量。' },
    '自扣血':     { id: 'self_hp_loss', scope: 'all', desc: '队员主动扣血（动作「扣血」真的扣到血）后。挨打不算。变量 lost=扣血量。（单位重做：紫袍焰杖巫）' },
    '奇运':       { id: 'gamble',       scope: 'all', desc: '每次抛币/掷骰判定后。变量 win=1/0。' },
    '厄运必中':   { id: 'pity_win',     scope: 'all', desc: '厄运满阈值、判定必定正面的那一次（2026-12-07 奇运单卡重做）。' },
    '再动':       { id: 'retrigger',    scope: 'all', desc: '每次发生再动/跟打/追打/召灵。' },
    '过波':       { id: 'wave_clear',   scope: 'deck', desc: '打赢一波后结算奖励时。动作 金币 计入过波收入。' },
    '商店花费':   { id: 'shop_spend',   scope: 'deck', desc: '商店每次花钱。变量 spend=金额。' },
    '常驻':       { id: 'passive',      scope: 'all', desc: '不主动触发，只配合动作「修正」被引擎查询（出战或在手时生效；秘宝始终生效）。' }
  };
  const TRIGGER_BY_ID = {};
  Object.entries(TRIGGERS).forEach(([k, v]) => { v.label = k; TRIGGER_BY_ID[v.id] = v; });

  const VARS = {
    atk: '拥有者当前攻击（单位）', base_atk: '拥有者模板攻击',
    slot: '拥有者所在出战位 1~3，不在场为 0', in_hand: '拥有者在手牌中=1', hand_pos: '拥有者在手牌中的位置（1=最左）',
    has_left: '拥有者右侧（前一号位）有队友=1', has_right: '拥有者左侧（后一号位）有队友=1',
    s1: '1 号位有人=1', s2: '2 号位有人=1', s3: '3 号位有人=1',
    striker: '当前出手者所在位置 1~3', self: '当前出手者就是拥有者=1', main: '本次是出战位的正常/再动出手（非飞刀、召灵、追打）=1',
    left_atk: '当前出手者右侧队友的攻击', striker_atk: '当前出手者攻击',
    lead_atk: '1 号位攻击', reserve_count: '手牌队员数，跳过厄咒', reserve_atk: '手牌最左队员攻击，跳过厄咒',
    can_recall: '退场区有可取回的非临时队员',
    act_slot: '「出手次数」时机里正在询问的位置 1~3',
    hand: '剩余手牌数（未上阵）', hand1_atk: '手牌最左侧队员攻击', hand_max_atk: '手牌中最高攻击',
    empty: '本手空出战位数', hit: '本手第几次出手', retrig: '本次是再动/跟打=1', knife: '本次是飞刀=1', ghost: '本次是场下追打=1',
    poison: 'Boss 剧毒层数', frost: 'Boss 冰霜层数', frozen: 'Boss 已冻结=1', vuln: 'Boss 易伤=1', stunned: 'Boss 眩晕=1',
    boss_hp: 'Boss 当前血量', boss_max_hp: 'Boss 最大血量', boss_hp_pct: 'Boss 血量比例 0~1', boss_shield: 'Boss 护盾',
    shield: '小队护盾', hp: '小队血量', max_hp: '小队最大血量', hp_pct: '小队血量比例 0~1', lost_pct: '小队已损失血量百分比 0~100',
    gold: '当前金币', round: '第几回合', wave: '第几波', relics: '秘宝数量', deck: '牌组人数',
    wave_discards: '本波已弃牌数', round_discards: '本回合已弃牌数', used_discard: '本回合换过牌=1',
    wave_exhaust: '本波退场人数', round_exits: '本回合退场人数', summons: '本波召灵次数', gamble_wins: '本波幸运正面次数', gamble_losses: '本波反面次数',
    victim_atk: '[退场 / 自身退场] 退场队员的攻击',
    bad_luck: '本场厄运层数（每次奇运判定输了 +1，满阈值下一次必中并清零）',
    is_outpost: '本场是前哨战=1（首领战=0）',
    fortune: '拥有者本回合的运势 1~6（掷运势后才有）', adj: '拥有者相邻出战位上的队员数 0~2', max_atk: '场上和手牌中最高的攻击', aura_cards: '手牌中其他「在手时」卡的张数', held: '拥有者本场在手里留过的回合数', prev_dealt: '本手时间轴上一段出手的实际伤害（飞刀、追斩不算；剑客·跟斩）', choice: '玩家在出战位上点选的模式（殉爆死士：1 = 这次不退场）', heal: '[回血] 实际回复量', exile: '离场区张数', climax: '本回合换牌触发洗牌了（洗牌高潮）=1', lv: '基础卡等级 1~8（每打赢一个首领升 1 级）', hand_dealt: '本手到目前为止造成的伤害', intent_dmg: 'Boss 本回合意图的伤害', freeze_at: '当前冻结阈值', fight_strikes: '本场已出手段数（连段计数）', frost_ready: 'Boss 冰霜达到冻结阈值=1',
    dmg: '[受击] Boss 原始伤害', blocked: '[受击] 护盾挡下的伤害', lost: '[受击/掉血] 实际掉血',
    held_cards: '剩余手牌中上回合就在手里（本场留过 ≥1 回合）的张数（单位重做：双月金戟姬）',
    wave_discard_fx: '本波「被弃时」效果触发的次数（被弃的牌有被弃时效果才算；单位重做：青焰双刃将）',
    heal_raw: '[回血] 本次想回复的量（含血满溢出的部分）',
    dealt: '[命中] 本次造成的伤害', spend: '[商店花费] 金额', stacks: '[获得护盾/施毒/叠冰] 数量', tick: '[毒结算] 实际扣血',
    cards: '[换牌] 本次弃牌数', win: '[抛币/掷骰之后] 是否正面 1/0', roll: '[掷骰之后] 点数 1~6',
    rolled: '本次效果链已抛币', flip_wins: '[连抛之后] 本次连续正面次数',
    last: '同一拥有者本次触发里，上一个动作的返回值（耗盾量、吞毒量、连抛正面数……）'
  };

  // 修正键：mode=add 求和 / mult 连乘 / max 取最大 / flag 任一即真
  const MODS = {
    '护盾保留': { mode: 'max', def: 0, desc: '回合结束保留护盾的比例（0~1）' },
    '毒保留':   { mode: 'max', def: 0.6, desc: '回合末剧毒结算后保留的比例（默认 0.6）' },
    '冰保留':   { mode: 'max', def: 0.8, desc: '回合结束保留冰霜的比例（默认 0.8；体系重做：让「攒着冰霜」可行）' },
    '单层毒伤': { mode: 'add', def: 0, desc: '每层剧毒额外伤害（基础 10）' },
    '毒伤倍率': { mode: 'mult', def: 1, desc: '回合末毒伤与毒爆的倍率' },
    '幸运概率': { mode: 'add', def: 0, desc: '抛币正面概率加成（基础 0.5，上限 0.9）；掷骰 ≥0.25 时取两次较高' },
    '冰霜减伤': { mode: 'add', def: 0, desc: 'Boss 每层冰霜额外降低它的伤害（寒甲）' },
    '吞噬加成': { mode: 'add', def: 0, desc: '吞噬继承比例额外增加' },
    '引爆加成': { mode: 'add', def: 0, desc: '立刻结算剧毒（毒爆）的伤害 +X' },
    '开打时触发': { mode: 'add', def: 0, desc: '第 2 层·鸣响：所有开打时效果多触发 1 次' },
    '回合末触发': { mode: 'add', def: 0, desc: '第 2 层·长夜：所有回合末效果（含毒结算）多触发 1 次' },
    '退场时触发': { mode: 'add', def: 0, desc: '第 2 层·安魂：所有退场时效果多触发 1 次' },
    '在手时触发': { mode: 'add', def: 0, desc: '所有「在手时」效果（拥有者在手牌里、条件写了 in_hand 的效果）多触发 1 次（单位重做：黑金炽刃王）' },
    '冻结阈值倍率': { mode: 'mult', def: 1, desc: '冻结阈值 ×数值（狼灵冰剑姬 0.5；共鸣印下平方）。阈值最低 1' },
    '冻结阈值减半': { mode: 'flag', def: 0, desc: '冻结阈值减半（冻结要的冰霜层数和消耗都减半；单位重做：狼灵冰剑姬）' },
    '负面翻倍': { mode: 'add', def: 0, desc: '第 2 层·深寒剧毒：施加的剧毒、冰霜翻倍，易伤额外 +20%' },
    '护盾翻倍': { mode: 'add', def: 0, desc: '第 2 层·坚壁：获得的护盾翻倍' },
    '血誓': { mode: 'add', def: 0, desc: '第 2 层·血誓：自扣血翻倍，那次出手伤害也翻倍' },
    '概率翻倍': { mode: 'add', def: 0, desc: '第 2 层·天命：判定正面概率翻倍（上限 0.9），掷骰取两次较高' },
    '连环': { mode: 'add', def: 0, desc: '第 2 层·连环：每手第一次额外出手之后再追加 1 次' },
    '铭文增幅': { mode: 'add', def: 0, desc: '第 2 层·刻骨：铭文的数值效果 ×1.5' },
    '运势加成': { mode: 'add', def: 0, desc: '掷运势的结果 +数值（最高 6；敌人特性「阴天」用负数）' },
    '跟斩': { mode: 'max', def: 0, desc: '单位自身：本次最终伤害至少为本手上一段实际伤害的 X（不再吃加成，避免重复相乘；剑客）' },
    '换牌触发': { mode: 'add', def: 0, desc: '弃牌触发的效果额外再触发几次' },
    '留手弃置再触发': { mode: 'add', def: 0, desc: '双流派·旧物新用：在手里留过 1 回合以上的队员，被弃时效果多触发几次' },
    '挡伤算掉血': { mode: 'flag', def: 0, desc: '双流派·痛盾：护盾挡下的 Boss 伤害也触发「掉血」（不真的扣血）' },
    '运势留驻': { mode: 'flag', def: 0, desc: '双流派·星辰留驻：在手里的牌运势不重掷，每回合 +1（最高 6）' },
    '再动幸运': { mode: 'add', def: 0, desc: '双流派·回响之骰：再动那一段的判定正面概率 +X' },
    '厄运阈值': { mode: 'add', def: 0, desc: '厄运满多少层必中：3 + 本修正（最低 1）' },
    '开局厄运': { mode: 'add', def: 0, desc: '每场开局的厄运层数' },
    '弃牌改退场': { mode: 'flag', def: 0, desc: '每回合第一次换牌时，弃掉的牌里攻击最低的一张改为退场（触发退场时效果）' },
    '换牌次数': { mode: 'add', def: 0, desc: '每波换牌次数上限加成（开波时读取）' },
    '不攻击':   { mode: 'flag', def: 0, desc: '拥有者出手时不造成伤害（只放效果）' },
    '复制右侧': { mode: 'flag', def: 0, desc: '秘宝：复制右侧相邻秘宝的出手加成' }
  };

  // 表中‘左’/‘右’为历史 DSL 参数，分别指前一号位/后一号位。桥面从右向左出手，手牌和秘宝仍从左向右。
  const TARGET_WORDS = ['自身', '左', '右', '1号', '2号', '3号', '全队', '手牌', '手牌最左', '最左队员', '出手者', '手牌最高攻', '随机手牌', '出战', '首张弃牌'];

  // ---------------------------------------------------------------------------
  // 3. 计数器与限次（惰性按时间戳归零）
  // ---------------------------------------------------------------------------
  function store(owner) {
    if (owner.kind === 'relic') {
      if (!owner.ref.state) owner.ref.state = {};
      return owner.ref.state;
    }
    if (!owner.ref.fx) owner.ref.fx = {};
    return owner.ref.fx;
  }

  function stampFor(name, st) {
    const bTag = st._bUid || ((st.wave || 0) + '_' + (st.stage || (st.isOutpost ? 'o' : 'b')));
    if (name.startsWith('手.')) return 'h' + bTag + '_' + (st.handSeq || 0);
    if (name.startsWith('回合.')) return 'r' + bTag + '_' + (st.round || 0);
    if (name.startsWith('波.')) return 'w' + bTag;
    return null;
  }

  function getCounter(owner, name, st) {
    const s = store(owner);
    const stamp = stampFor(name, st || {});
    if (stamp) {
      const rec = s['@' + name];
      return rec && rec.s === stamp ? rec.v : 0;
    }
    return Number(s[name]) || 0;
  }

  function setCounter(owner, name, v, st) {
    const s = store(owner);
    const stamp = stampFor(name, st || {});
    const val = +Number(v).toFixed(4);
    if (stamp) s['@' + name] = { s: stamp, v: val };
    else s[name] = val;
  }

  const LIMIT_RE = /^每(手|回合|波|局)\s*(\d+)?\s*次?$/;
  function limitScopeName(limit) {
    const m = LIMIT_RE.exec(String(limit).trim());
    if (!m) return null;
    return { scope: m[1] === '局' ? '' : m[1] + '.', max: m[2] ? Number(m[2]) : 1 };
  }

  // 卡面计数格子（docs/设计-单位重做.md R6 第 4 条）：带限次的「再动 / 额外出手」显示 已用 / 上限
  function limitPips(ref, st) {
    const out = [];
    effectsOf(ref).forEach((e, i) => {
      if (!e.limit || (e.action !== '再动' && e.action !== '额外出手')) return;
      const lim = limitScopeName(e.limit);
      if (!lim) return;
      const slotIdx = st?.slots?.findIndex(h => h && h.uid === ref.uid) ?? -1;
      const max = lim.max * (inResonanceScope(e) ? 1 + resonanceOf({ state: st }, { kind: 'unit', ref, slotIdx }) : 1);
      if (max < 2) return;
      out.push({ used: Math.min(max, getCounter({ kind: 'unit', ref }, lim.scope + '#' + i, st)), max });
    });
    return out;
  }

  // ---------------------------------------------------------------------------
  // 4. 内容注册
  // ---------------------------------------------------------------------------
  const TPL = {};       // id -> 单位或秘宝模板
  function register(list) {
    for (const t of list || []) TPL[t.id] = t;
  }
  function tplOf(ref) {
    if (ref.journeyTrained) { const t=window.MT.JourneyCamp?.trainedTemplate(ref); if(t)return t; }
    return TPL[ref.tplId || ref.id] || ref;
  }
  function effectsOf(ref) {
    const t = tplOf(ref);
    return (t && t.effects) || [];
  }

  // ---------------------------------------------------------------------------
  // 5. 拥有者与变量
  // ---------------------------------------------------------------------------
  // 战斗视图 bv：{ state, slots[3], hand[], roster[], events[], isDryRun, api, strike? }
  function ownerFromRelic(r, idx) { return { kind: 'relic', ref: r, rackIdx: idx }; }
  function ownerFromUnit(h, bv) {
    const slotIdx = bv.slots ? bv.slots.findIndex((x) => x && x.uid === h.uid) : -1;
    const handIdx = slotIdx < 0 && bv.hand ? bv.hand.findIndex((x) => x && x.uid === h.uid) : -1;
    return { kind: 'unit', ref: h, slotIdx, handIdx };
  }

  function listOwners(bv, scope) {
    const out = [];
    const relics = (bv.state && bv.state.relics) || bv.relics || [];
    relics.forEach((r, i) => out.push(ownerFromRelic(r, i)));
    if (scope === 'deck') {
      for (const h of bv.roster || []) out.push(ownerFromUnit(h, bv));
      return out;
    }
    const slottedUids = new Set();
    (bv.slots || []).forEach((h, i) => {
      if (h) {
        slottedUids.add(h.uid);
        out.push({ kind: 'unit', ref: h, slotIdx: i, handIdx: -1 });
      }
    });
    (bv.hand || []).forEach((h, i) => {
      if (h && !slottedUids.has(h.uid)) {
        out.push({ kind: 'unit', ref: h, slotIdx: -1, handIdx: i });
      }
    });
    return out;
  }

  function makeGetter(bv, owner, ev, chain) {
    const st = bv.state || {};
    const sk = bv.strike;
    const hand = bv.hand || [];
    const slots = bv.slots || [null, null, null];
    return function get(name) {
      if (Object.prototype.hasOwnProperty.call(chain, name)) return chain[name];
      if (ev && Object.prototype.hasOwnProperty.call(ev, name)) return Number(ev[name]) || 0;
      switch (name) {
        case 'atk': return owner.kind === 'unit' ? (owner.ref.atk || 0) : 0;
        case 'base_atk': return owner.kind === 'unit' ? (owner.ref.baseAtk || tplOf(owner.ref).atk || 0) : 0;
        case 'slot': return owner.slotIdx >= 0 ? owner.slotIdx + 1 : 0;
        case 'in_hand': return owner.handIdx >= 0 ? 1 : 0;
        case 'hand_pos': return owner.handIdx >= 0 ? owner.handIdx + 1 : 0;
        case 'has_left': return owner.slotIdx > 0 && slots[owner.slotIdx - 1] ? 1 : 0;
        case 'has_right': return owner.slotIdx >= 0 && owner.slotIdx < 2 && slots[owner.slotIdx + 1] ? 1 : 0;
        case 's1': return slots[0] ? 1 : 0;
        case 's2': return slots[1] ? 1 : 0;
        case 's3': return slots[2] ? 1 : 0;
        case 'striker': return sk ? (sk.noSlot ? 0 : sk.slotIdx + 1) : 0;
        case 'self': return sk && owner.kind === 'unit' && sk.hero && sk.hero.uid === owner.ref.uid ? 1 : 0;
        case 'main': return sk && sk.main ? 1 : 0;
        case 'left_atk': return sk && sk.leftHero ? (sk.leftHero.atk || 0) : 0;
        case 'striker_atk': return sk && sk.hero ? (sk.hero.atk || 0) : 0;
        case 'lead_atk': return slots[0]?.atk || 0;
        case 'reserve_count': return hand.filter(h => h && !h.isCurse).length;
        case 'reserve_atk': return hand.find(h => h && !h.isCurse)?.atk || 0;
        case 'can_recall': return st.exhaustPile?.some(h => h && !h.isTemporary && !h.isCurse) ? 1 : 0;
        case 'act_slot': return ev && ev.act_slot ? ev.act_slot : 0;
        case 'hand': return hand.length;
        case 'hand1_atk': return hand[0] ? (hand[0].atk || 0) : 0;
        case 'hand_max_atk': return hand.reduce((m, h) => Math.max(m, h.atk || 0), 0);
        case 'empty': return bv.emptySlots != null ? bv.emptySlots : slots.filter((x) => !x).length;
        case 'hit': return sk ? sk.hitIndex : (bv.hitIndex || 0);
        case 'retrig': return sk && sk.isRetrigger ? 1 : 0;
        case 'knife': return sk && sk.isKnife ? 1 : 0;
        case 'ghost': return sk && sk.isGhost ? 1 : 0;
        case 'poison': return st.bossPoison || 0;
        case 'frost': return st.bossFrost || 0;
        case 'frozen': return st.bossFrozen ? 1 : 0;
        case 'vuln': return st.bossVuln ? 1 : 0;
        case 'stunned': return st.bossStunned ? 1 : 0;
        case 'boss_hp': return st.bossHp || 0;
        case 'boss_max_hp': return st.bossMaxHp || 0;
        case 'boss_hp_pct': return st.bossMaxHp ? (st.bossHp || 0) / st.bossMaxHp : 0;
        case 'boss_shield': return st.bossShield || 0;
        case 'shield': return st.squadShield || 0;
        case 'hp': return st.squadHp || 0;
        case 'max_hp': return st.squadMaxHp || 0;
        case 'hp_pct': return st.squadMaxHp ? (st.squadHp || 0) / st.squadMaxHp : 0;
        case 'fortune': return owner && owner.ref ? (owner.ref.fortune || 0) : 0;
        case 'lv': return owner && owner.ref ? (owner.ref.baseLv || 1) : 1;
        case 'exile': return Array.isArray(st.exhaustPile) ? st.exhaustPile.length : 0;
        case 'adj': { const si = owner ? owner.slotIdx : -1; if (si < 0) return 0; return (slots[si - 1] ? 1 : 0) + (slots[si + 1] ? 1 : 0); }
        case 'max_atk': return [...slots.filter(Boolean), ...hand].reduce((m, x) => Math.max(m, x.atk || 0), 0);
        case 'aura_cards': return hand.filter((x) => x && (!owner || x !== owner.ref) && effectsOf(x).some((e) => /in_hand/.test(e.cond || ''))).length;
        case 'held': return owner && owner.ref ? (owner.ref.heldRounds || 0) : 0;
        case 'prev_dealt': return bv.prevDealt || 0;
        case 'choice': return owner && owner.ref ? (owner.ref.battleChoice || 0) : 0;
        case 'heal': return ev && ev.heal ? ev.heal : 0;
        case 'heal_raw': return ev && ev.heal_raw ? ev.heal_raw : 0;
        case 'held_cards': return hand.filter((h) => h && (h.heldRounds || 0) >= 1).length;
        case 'wave_discard_fx': return st.waveDiscardFxCount || 0;
        case 'climax': return st.roundClimax ? 1 : 0;
        case 'hand_dealt': return bv.totalDealt || 0;
        case 'intent_dmg': return st.intent && st.intent.dmg ? st.intent.dmg : 0;
        case 'freeze_at': return bv.api && bv.api.freezeAtNow ? bv.api.freezeAtNow() : 8;
        case 'fight_strikes': return st.fightStrikes || 0;
        case 'frost_ready': return bv.api && bv.api.frostReady ? (bv.api.frostReady() ? 1 : 0) : 0;
        case 'lost_pct': return st.squadMaxHp ? Math.max(0, Math.round(((st.squadMaxHp - st.squadHp) / st.squadMaxHp) * 100)) : 0;
        case 'gold': return st.gold || 0;
        case 'round': return st.round || 0;
        case 'wave': return st.wave || 0;
        case 'relics': return ((st.relics || bv.relics) || []).length;
        case 'deck': return (bv.roster || []).length;
        case 'wave_discards': return st.waveDiscardsCount || 0;
        case 'round_discards': return st.roundDiscardsCount || 0;
        case 'used_discard': return st.roundUsedDiscard ? 1 : 0;
        case 'wave_exhaust': return st.waveExhaustCount || 0;
        case 'round_exits': return st.roundExitCount || 0;
        case 'summons': return st.waveSummonCount || 0;
        case 'gamble_wins': return st.waveGambleWins || 0;
        case 'gamble_losses': return st.waveGambleLosses || 0;
        case 'bad_luck': return st.waveBadLuck || 0;
        case 'is_outpost': return st.isOutpost ? 1 : 0;
        default:
          if (VARS[name]) return 0; // 事件变量在别的时机里读，视为 0
          return getCounter(owner, name, st);
      }
    };
  }

  // ---------------------------------------------------------------------------
  // 6. 动作
  // ---------------------------------------------------------------------------
  const HALT = { halt: true };

  function ownerName(owner) {
    const t = tplOf(owner.ref);
    return owner.kind === 'relic' ? (t.short || t.name || '') : (owner.ref.shortName || t.shortName || '');
  }

  function resolveUnits(bv, owner, param) {
    const slots = bv.slots || [];
    const hand = bv.hand || [];
    const p = String(param || '自身').trim();
    switch (p) {
      case '自身': return owner.kind === 'unit' ? [owner.ref] : [];
      case '左': return owner.slotIdx > 0 && slots[owner.slotIdx - 1] ? [slots[owner.slotIdx - 1]] : [];
      case '右': return owner.slotIdx >= 0 && owner.slotIdx < 2 && slots[owner.slotIdx + 1] ? [slots[owner.slotIdx + 1]] : [];
      case '1号': return slots[0] ? [slots[0]] : [];
      case '2号': return slots[1] ? [slots[1]] : [];
      case '3号': return slots[2] ? [slots[2]] : [];
      case '出战': return slots.filter(Boolean);
      case '手牌': return hand.slice();
      case '出手者': return bv.strike?.hero ? [bv.strike.hero] : [];
      case '最左队员': {
        const first = hand.find(h => h && !h.isCurse);
        return first ? [first] : [];
      }
      case '手牌最左': return hand[0] ? [hand[0]] : [];
      case '手牌最高攻': {
        let best = null;
        for (const h of hand) if (h && !h.isCurse && !(owner.kind === 'unit' && h.uid === owner.ref.uid) && (!best || (h.atk || 0) > (best.atk || 0))) best = h;
        return best ? [best] : [];
      }
      case '随机手牌': { if (bv.isDryRun) return []; // 预览不猜测永久成长的随机目标，保留实战随机序列。
        const pick = (bv.state.demoRng || RNG()).pickOne(hand); return pick ? [pick] : []; }
      case '全队': return (bv.roster && bv.roster.length) ? bv.roster.slice() : slots.filter(Boolean).concat(hand);
      default: return [];
    }
  }

  function slotOfTarget(bv, owner, param) {
    const p = String(param || '').trim();
    if (p === '左') return owner.slotIdx > 0 ? owner.slotIdx - 1 : -1;
    if (p === '右') return owner.slotIdx >= 0 && owner.slotIdx < 2 ? owner.slotIdx + 1 : -1;
    if (p === '自身') return owner.slotIdx;
    const m = /^([123])号$/.exec(p);
    return m ? Number(m[1]) - 1 : -1;
  }

  function pushEv(bv, e) { if (!bv.isDryRun && bv.events) bv.events.push(e); }

  function gambleRate(bv) {
    const echo = bv.strike && bv.strike.isRetrigger ? queryMod(bv, '再动幸运') : 0; // 回响之骰
    return Math.min(0.9, 0.5 + queryMod(bv, '幸运概率') + echo);
  }

  const ACTIONS = {
    '加攻': { calc: true, desc: '本次出手攻击 +数值', run(bv, o, v) {
      const sk = bv.strike; if (!sk || !v) return 0;
      sk.add(o, Math.round(v), 1); return v;
    } },
    '倍率': { calc: true, desc: '本次出手伤害 ×数值', run(bv, o, v) {
      const sk = bv.strike; if (!sk || !v || v === 1) return 0;
      sk.add(o, 0, +Number(v).toFixed(3)); return v;
    } },
    // 体系重做 · 规则 4（docs/设计-体系框架.md 1.5 节）：「+X%」类加成先相加、再乘进去；「×」之间才相乘
    '增伤': { calc: true, desc: '本次出手伤害 +数值（小数：0.25 = +25%）。同一次出手的所有「增伤」先相加再乘', run(bv, o, v) {
      const sk = bv.strike; if (!sk || !v) return 0;
      if (sk.addPct) sk.addPct(o, +Number(v).toFixed(3)); else sk.add(o, 0, 1 + Number(v));
      return v;
    } },
    '不攻击': { desc: '本次出手不造成伤害（用于纯辅助单位，配合 自身出手）', run(bv) {
      if (bv.strike) bv.strike.cancelled = true; return 1;
    } },
    '护盾': { desc: '小队获得护盾', run(bv, o, v) { const n = Math.round(v); bv.api.addShield(n, ownerName(o)); return n; } },
    '挂毒': { desc: '给 Boss 挂剧毒', run(bv, o, v, param, ev, chain, row) {
      const n = Math.round(v);
      // 只有按当前毒层原样追加的效果才标倍率，固定数值碰巧相同仍显示加法。
      bv.api.addPoison(n, String(row?.value).trim() === 'poison');
      return n;
    } },
    '叠冰': { desc: '给 Boss 挂冰霜', run(bv, o, v) { const n = Math.round(v); bv.api.addFrost(n); return n; } },
    '冻结': { desc: '主动冻结（冰封时间）：冰霜达到阈值 × 数值（默认 1）时，消耗这么多层冻结 Boss，返回 1；不够返回 0（下一行可用 last==0 改为叠冰）', run(bv, o, v) {
      if (!bv.api.freezeBoss) return 0;
      return bv.api.freezeBoss(v > 0 ? v : 1) ? 1 : 0;
    } },
    '易伤': { desc: '给 Boss 挂易伤（本回合，伤害 ×1.4）。参数「持续」：易伤多留一回合', run(bv, o, v, p) {
      const st = bv.state; if (!st.bossVuln) { st.bossVuln = true; pushEv(bv, { type: 'boss_vuln' }); }
      if (String(p || '').includes('持续')) st.vulnHold = Math.max(st.vulnHold || 0, 1);
      return 1;
    } },
    '本回合增伤': { desc: '本回合全队之后每次出手 +数值（小数，0.1 = +10%；规则 4 并入「+X%」）', run(bv, o, v) {
      const n = +Number(v).toFixed(3); if (!n) return 0;
      bv.state.roundTeamPct = (bv.state.roundTeamPct || 0) + n;
      pushEv(bv, { type: 'team_atk', scope: 'round', pct: n });
      pushEv(bv, { type: 'toast', text: `${ownerName(o)}：本回合全队伤害 +${Math.round(n * 100)}%` }); return n;
    } },
    '本场增伤': { desc: '本场战斗内全队之后每次出手 +数值（小数；规则 2：全队按事件的成长只在本场）', run(bv, o, v) {
      const n = +Number(v).toFixed(3); if (!n) return 0;
      bv.state.fightTeamPct = (bv.state.fightTeamPct || 0) + n;
      pushEv(bv, { type: 'team_atk', scope: 'fight', pct: n });
      pushEv(bv, { type: 'toast', text: `${ownerName(o)}：本场全队伤害 +${Math.round(n * 100)}%` }); return n;
    } },
    '易伤强化': { desc: '本次挂上的易伤倍率额外 +数值（易伤结束时清零；斥候升级）', run(bv, o, v) {
      const st = bv.state; const n = Number(v) || 0;
      if (n > 0 && st.bossVuln) st.vulnExtra = Math.max(st.vulnExtra || 0, n);
      return n;
    } },
    '本场加攻': { desc: '本场战斗内，全队之后每次出手 +数值 攻击（规则 2：全队按事件的成长只在本场）', run(bv, o, v) {
      const n = Math.round(v); if (!n) return 0;
      bv.state.fightTeamAtkBonus = (bv.state.fightTeamAtkBonus || 0) + n;
      pushEv(bv, { type: 'team_atk', scope: 'fight', amount: n });
      return n;
    } },
    '取回': { desc: '从离场区（参数填 弃牌堆 则从弃牌堆）取回 数值 张牌到手里（攻击最高的优先；临时卡不取）', run(bv, o, v, p) {
      const st = bv.state;
      const fromDiscard = String(p || '').trim() === '弃牌堆';
      const pile = fromDiscard ? st.discardPile : st.exhaustPile;
      if (bv.isDryRun || !Array.isArray(pile) || !Array.isArray(st.hand)) return 0;
      let n = Math.max(1, Math.round(v || 1)); let got = 0;
      while (n-- > 0) {
        let bi = -1;
        pile.forEach((h, i) => { if (h && !h.isTemporary && !h.isCurse && (bi < 0 || (h.atk || 0) > (pile[bi].atk || 0))) bi = i; });
        if (bi < 0) break;
        const [c] = pile.splice(bi, 1);
        st.hand.push(c); got += 1;
        pushEv(bv, { type: 'toast', text: `${ownerName(o)}：从${fromDiscard ? '弃牌堆' : '离场区'}取回【${c.shortName || c.name}】` });
      }
      return got;
    } },
    '下手加攻': { desc: '下一手全队每次出手 +数值 攻击（回合开始时兑现）', run(bv, o, v) {
      const n = Math.max(0, Math.round(v)); if (!n) return 0;
      bv.state.nextRoundTeamAtk = (bv.state.nextRoundTeamAtk || 0) + n;
      pushEv(bv, { type: 'toast', text: `${ownerName(o)}：下一手全队 +${n} 攻` });
      return n;
    } },
    '加换牌': { desc: '本场换牌次数 +数值（2026-12-07 献祭单卡重做）', run(bv, o, v) {
      const n = Math.max(0, Math.round(v)); if (!n) return 0;
      bv.state.discardsLeft = (bv.state.discardsLeft || 0) + n; return n;
    } },
    '多抽': { desc: '（被弃 等换牌时机）换牌补牌后额外再抽 数值 张（不触发洗牌）', run(bv, o, v) {
      const n = Math.max(0, Math.round(v)); if (!n) return 0;
      bv.state.extraDrawPending = (bv.state.extraDrawPending || 0) + n; return n;
    } },
    '金币': { desc: '获得金币（过波时机里计入过波收入）', run(bv, o, v) {
      const n = Math.round(v); if (!n) return 0;
      // Only passive, recurring payouts are limited. Paid wagers still charge and return their stakes.
      if (bv.state.story && ['u_hnd_purse','u_dic_luckycat'].includes(o.ref.tplId || o.ref.id)) {
        const paid=bv.state.story.paid, uid=o.ref.storyOwner || o.ref.uid;
        if (paid.includes(uid)) return 0;
        paid.push(uid);
      }
      bv.state.gold = (bv.state.gold || 0) + n;
      pushEv(bv, { type: 'gold_gain', amount: n, heroUid: o.kind === 'unit' ? o.ref.uid : undefined, label: ownerName(o) });
      return n;
    } },
    '回血': { desc: '小队回血（触发「回血」时机）', run(bv, o, v) {
      const st = bv.state; const before = st.squadHp;
      const noheal = st.bossCfg && st.bossCfg.traits && st.bossCfg.traits.includes('noheal'); // 禁疗：回血减半
      const raw = Math.max(0, Math.round(v * (noheal ? 0.5 : 1)));
      st.squadHp = Math.min(st.squadMaxHp, st.squadHp + raw);
      const healed = st.squadHp - before;
      if (healed > 0 || raw > 0) fire(bv, '回血', { heal: healed, heal_raw: raw }); // heal_raw 含血满溢出（血转刃）
      return healed;
    } },
    '扣血': { desc: '小队扣血（至少留 1 血），会触发「掉血」「自扣血」。参数「至」：扣到最大血量的 数值 比例为止（血誓、红叶不再放大扣血量，只放大伤害；收割姬）', run(bv, o, v, p) {
      const st = bv.state;
      const toFloor = String(p || '') === '至';
      let want = toFloor ? Math.max(0, st.squadHp - Math.ceil(st.squadMaxHp * v)) : Math.round(v);
      if (queryMod(bv, '血誓') > 0) { if (!toFloor) want *= 2; if (bv.strike) bv.strike.bloodOath = true; } // 第 2 层·血誓
      const hfx = (st.heroPassive && st.heroPassive.evoFx) || {};
      if (hfx.bloodMult > 1) { if (!toFloor) want = Math.round(want * (hfx.bloodCostMult || hfx.bloodMult)); if (bv.strike) bv.strike.bloodHero = hfx.bloodMult; } // 红叶·燃血凝刃（2026-12-07：扣血 ×1.25、伤害仍 ×1.5）
      let cost = Math.min(Math.max(0, st.squadHp - 1), want);
      if (cost && st.story) cost=window.MT.JourneyStories.blood(bv,cost);
      if (cost > 0) { st.squadHp -= cost; bv.api.hpLoss(cost); fire(bv, '自扣血', { lost: cost }); }
      if (cost > 0 && hfx.bloodShield) bv.api.addShield(cost, '血盾'); // 红叶 Ⅲ·血盾
      if (cost > 0 && hfx.bloodMult > 1) {
        pushEv(bv, {
          type: 'higan_pact',
          heroUid: o && o.kind === 'unit' && o.ref ? o.ref.uid : null,
          slotIdx: o && typeof o.slotIdx === 'number' ? o.slotIdx : -1,
          cost, mult:bv.strike?.bloodHero || 1,
          shield: Boolean(hfx.bloodShield)
        });
      }
      return cost;
    } },
    '生成': { desc: '在手牌里生成 数值 张临时卡（参数 = 衍生卡模板 ID）。临时卡本场有效，离场即消失', run(bv, o, v, p) {
      const st = bv.state; const D = window.MT.V14_DATA;
      if (bv.isDryRun || !Array.isArray(st.hand) || !D || !D.ALL_HERO_MAP || !D.ALL_HERO_MAP[String(p || '').trim()]) return 0;
      const n = Math.max(1, Math.round(v || 1));
      for (let k = 0; k < n; k++) { const c = (st.demoUnit || D.makeHeroInstance)(String(p).trim()); c.isTemporary = true; st.hand.push(c); }
      pushEv(bv, { type: 'toast', text: `${ownerName(o)}：生成 ${n} 张【${D.ALL_HERO_MAP[String(p).trim()].shortName}】` });
      return n;
    } },
    '复制手牌': { desc: '把手牌中攻击最高的 1 张复制成临时卡（本场有效，离场即消失；保留攻击和兵纹）', run(bv, o, v) {
      const st = bv.state; const D = window.MT.V14_DATA;
      if (bv.isDryRun || !Array.isArray(st.hand) || !D) return 0;
      let best = null;
      for (const h of st.hand) if (h && !h.isTemporary && h !== o.ref && (!best || (h.atk || 0) > (best.atk || 0))) best = h;
      if (!best) return 0;
      const c = (st.demoUnit || D.makeHeroInstance)(best.tplId || best.id, { weaponRune: best.weaponRune || null });
      c.atk = best.atk; D.inheritJourneySkill?.(best,c);
      if (st.story) c.storyOwner=best.storyOwner||best.uid;
      c.isTemporary = true; c.isShadow = true; c.shortName = (best.shortName || best.name) + '·影';
      st.hand.push(c);
      pushEv(bv, { type: 'toast', text: `${ownerName(o)}：复制【${best.shortName || best.name}】的影子` });
      return 1;
    } },
    '重掷运势': { desc: '手牌中运势最低的 1 张重掷运势（参数「最低」）', run(bv, o) {
      if (bv.isDryRun) return 0;
      const hand = bv.state.hand || [];
      let low = null;
      for (const h of hand) if (h && h.fortune > 0 && (!low || h.fortune < low.fortune)) low = h;
      if (!low) return 0;
      low.fortune = (bv.state.demoRng || RNG()).rollInt(1, 6);
      pushEv(bv, { type: 'fortune', heroUid: low.uid, value: low.fortune });
      return low.fortune;
    } },
    '伤害': { desc: '直接对 Boss 造成伤害。参数：真伤（无视护盾）/ 不破招（不计入打断蓄力），可用空格同时写', run(bv, o, v, param) {
      const p = String(param || '');
      return bv.api.damage(Math.round(v), { ignoreShield: p.includes('真伤'), isEndPoison: p.includes('不破招'), label: ownerName(o) });
    } },
    '毒爆': { desc: '立刻结算 数值×当前剧毒伤害（无视护盾，默认不减层）。参数 消耗 = 结算后清空剧毒，减半 = 保留一半（向下取整）', run(bv, o, v, param) {
      const st = bv.state; if (!(st.bossPoison > 0)) return 0;
      const dmg = Math.round(st.bossPoison * bv.api.poisonPerStack() * (v || 1) * queryMod(bv, '毒伤倍率') * (1 + queryMod(bv, '引爆加成')));
      // 即时毒爆自带命中事件，避免额外生成一次通用追击和重复扣血动画。
      const stacks = st.bossPoison;
      const poisonAfter = param === '减半' ? Math.floor(stacks/2) : String(param || '').includes('消耗') ? 0 : stacks;
      bv.api.damage(dmg, {ignoreShield:true, event:{type:'poison_detonate', stacks, poisonAfter}});
      st.bossPoison = poisonAfter;
      return dmg;
    } },
    '耗盾': { desc: '消耗 数值 比例的小队护盾，返回消耗量（给下一行用 last）。参数可限定最多消耗点数', run(bv, o, v, cap) {
      const st = bv.state; const n = Math.min(Number(cap) || Infinity, Math.floor((st.squadShield || 0) * Math.min(1, v || 0)));
      if (n <= 0) return 0; st.squadShield -= n;
      pushEv(bv, { type: 'shield_consume', amount: n, total: st.squadShield }); return n;
    } },
    '吞毒': { desc: '吞掉 数值 比例的 Boss 剧毒（至少 1 层），返回吞掉层数。参数可限定最多吞掉层数', run(bv, o, v, cap) {
      const st = bv.state; if (!(st.bossPoison > 0)) return 0;
      const n = Math.min(Number(cap) || Infinity, Math.max(1, Math.floor(st.bossPoison * Math.min(1, v || 0)))); st.bossPoison -= n;
      if (st.story) window.MT.JourneyStories.swallow(st,n);
      pushEv(bv, { type: 'boss_status', poison: st.bossPoison, poisonSpent: n, heroUid: o.ref?.uid });
      return n;
    } },
    '清冰': { desc: '清空 Boss 冰霜（解除冻结），返回清掉层数', run(bv) {
      const st = bv.state; const n = st.bossFrost || 0; if (!n) return 0;
      st.bossFrost = 0; st.bossFrozen = false;
      pushEv(bv, { type: 'boss_status', frost: 0, frozen: false });
      pushEv(bv, { type: 'ach_trigger', id: 'ach_freeze_boss' }); return n;
    } },
    '成长': { desc: '永久 +攻击。参数=目标：自身/左/右/1号/2号/3号/出战/手牌/手牌最左/随机手牌/全队（默认自身）', run(bv, o, v, param) {
      const n = Math.round(v); if (!n) return 0;
      const targets = resolveUnits(bv, o, param);
      for (const h of targets) {
        h.atk = (h.atk || 0) + n;
        const held = (bv.hand || []).some((x) => x.uid === h.uid);
        pushEv(bv, {
          type: held ? 'hand_grow' : 'hero_grow', heroUid: h.uid, amount: n,
          name: h.shortName || h.name, isTemporary: !!h.isTemporary, text: `+${n}永久攻`
        });
      }
      return n * targets.length;
    } },
    '本回合加攻': { desc: '本回合全队之后每次出手 +数值 攻击', run(bv, o, v) {
      const n = Math.round(v); if (!n) return 0;
      bv.state.roundTeamAtkBonus = (bv.state.roundTeamAtkBonus || 0) + n;
      pushEv(bv, { type: 'team_atk', scope: 'round', amount: n });
      pushEv(bv, { type: 'toast', text: `${ownerName(o)}：本回合全队 +${n} 攻` }); return n;
    } },
    '下回合位加攻': { desc: '下回合 参数 号位每次出手 +数值 攻击（参数填 1/2/3）', run(bv, o, v, param) {
      const slot = Math.max(1, Math.min(3, Number(String(param).replace('号', '')) || 3));
      const n = Math.round(v); if (!n) return 0;
      const st = bv.state; st.nextSlotAtk = st.nextSlotAtk || [0, 0, 0];
      st.nextSlotAtk[slot - 1] += n;
      pushEv(bv, { type: 'toast', text: `${ownerName(o)}：下回合 ${slot} 号位战力 +${n}` }); return n;
    } },
    '计数': { desc: '拥有者的计数器 +数值。参数=计数名（默认 n）；`手.` `回合.` `波.` 开头自动按期归零', run(bv, o, v, param) {
      const name = String(param || 'n').trim() || 'n';
      const nv = getCounter(o, name, bv.state) + (Number(v) || 0);
      setCounter(o, name, nv, bv.state);
      if (!bv.isDryRun && o.kind === 'unit' && !o.ref.isTemporary && v > 0 && (name === '刀' || name === '毒')) {
        // 按牌表里的蓄刀或命中挂毒公式显示下次基础值，和本次已获得的层数分开。
        const action = name === '刀' ? '飞刀' : '挂毒';
        const effect = effectsOf(o.ref).find(e => e.action === action && String(e.value).includes(name));
        if (effect) {
          const total = Math.round(compile(effect.value).fn(makeGetter(bv, o, null, {})));
          pushEv(bv, { type: 'stack_growth', kind: name === '刀' ? 'knife' : 'poison',
            heroUid: o.ref.uid, name: ownerName(o), amount: v, total });
        }
      }
      if (o.kind === 'relic' && v) pushEv(bv, { type: 'relic_grow', relicUid: o.ref.uid, counter: name, amount: v, text: `${ownerName(o)} ${v > 0 ? '+' : ''}${+Number(v).toFixed(2)}` });
      return nv;
    } },
    '设定': { desc: '把计数器设为数值。参数=计数名', run(bv, o, v, param) {
      setCounter(o, String(param || 'n').trim() || 'n', Number(v) || 0, bv.state); return v;
    } },
    '再动': { desc: '让目标立刻再出手 1 次。参数：左/右/自身/1号/2号/3号（出战位）；拥有者在手牌时「自身」= 从手牌追打', run(bv, o, v, param) {
      if (!bv.api.strikeSlot) return 0;
      const p = String(param || '自身').trim();
      if (p === '自身' && o.kind === 'unit' && o.handIdx >= 0) {
        bv.api.ghostStrike(o.ref, bv.strike ? bv.strike.slotIdx : 2); return 1;
      }
      const idx = slotOfTarget(bv, o, p);
      if (idx < 0 || !bv.slots[idx]) return 0;
      bv.api.strikeSlot(idx, { isRetrigger: true }); return 1;
    } },
    '额外出手': { desc: '（出手次数 时机）本手额外行动 数值 次', run(bv, o, v, param, ev) {
      if (ev) ev.extraActs = (ev.extraActs || 0) + Math.round(v); return v;
    } },
    '首击后追打': { desc: '目标在本手第一次出手后追加出手 1 次。参数：手牌最左/自身', run(bv, o, v, param) {
      if (!bv.api.queueAfterFirst) return 0;
      const t = resolveUnits(bv, o, param || '手牌最左')[0]; if (!t) return 0;
      bv.api.queueAfterFirst(t, ownerName(o)); return 1;
    } },
    '手末追打': { desc: '目标在本手最后从场下追打 1 次。参数：首张弃牌/手牌最左/自身', run(bv, o, v, param, ev) {
      if (!bv.api.queueHandEnd) return 0;
      const p = String(param || '自身');
      const t = p === '首张弃牌' ? (ev && ev._firstDiscard) : resolveUnits(bv, o, p)[0];
      if (!t) return 0; bv.api.queueHandEnd(t, ownerName(o)); return 1;
    } },
    '飞刀': { desc: '蓄 数值 把飞刀（复制拥有者），随本手首位出手者齐射', run(bv, o, v) {
      const n = Math.round(v); if (!n || o.kind !== 'unit' || !bv.api.queueKnives) return 0;
      bv.api.queueKnives(o.ref, n); return n;
    } },
    '吞噬': { desc: '（上阵）吞掉右侧队友使其本波退场，永久继承其 数值 比例攻击，返回继承量。参数：单次上限，可加「退场时×2」（旧写法「遗言×2」也认）让被吞者的退场时效果多触发（如 30 退场时×2）', run(bv, o, v, p) {
      if (!bv.api.devourLeft || o.kind !== 'unit') return 0;
      const ps = String(p || '');
      const m = /(?:遗言|退场时)\s*[×xX*]?\s*(\d+)/.exec(ps);
      return bv.api.devourLeft(o, v, parseFloat(ps) || 0, m ? Math.max(1, Number(m[1])) : 1);
    } },
    '退场': { desc: '（出手时）拥有者在本手结束时退场（触发退场时效果）。参数：自身', run(bv, o) {
      if (!bv.api.exitSelf || o.kind !== 'unit') return 0;
      return bv.api.exitSelf(o) ? 1 : 0;
    } },
    '献祭': { desc: '让一名队员退场（触发退场时效果）。参数：手牌最低攻 / 牌堆最低攻（抽牌堆）。可用队员只剩 4 名或更少时停止献祭。返回被献祭者攻击（至少 1，没献祭到返回 0）', run(bv, o, v, p) {
      if (!bv.api.sacrifice) return 0;
      return bv.api.sacrifice(o, String(p || '手牌最低攻').trim());
    } },
    '召灵': { desc: '召唤剑灵补砍 1 刀（攻击 = 拥有者攻击×数值，吃秘宝加成）。参数「空位退场」：按 本回合空位数 + 本回合退场人数 召唤，最多 3 名', run(bv, o, v, p) {
      if (!bv.api.summon || o.kind !== 'unit') return 0;
      let n = 1;
      if (String(p || '') === '空位退场') n = Math.min(3, Math.max(0, (bv.emptySlots || 0) + (bv.state.roundExitCount || 0)));
      for (let i = 0; i < n; i++) bv.api.summon(o, v);
      return n;
    } },
    '抛币': { desc: '奇运判定（正面概率 0.5 + 修正 幸运概率；厄运满了必中）。之后的行用 win 判断。模拟预估时除必中外按反面算', run(bv, o, v, p, ev, chain) {
      const win = bv.api.rollWin ? bv.api.rollWin(gambleRate(bv)) : (bv.state.demoRng || RNG()).chance(gambleRate(bv), { dryRun: bv.isDryRun });
      chain.rolled = 1; chain.win = win ? 1 : 0; bv.api.gamble(win);
      if (bv.isDryRun && bv.forecastFlags) bv.forecastFlags.gamble = true;
      return chain.win;
    } },
    '连抛': { desc: '连续抛币直到反面，最多 数值 次，返回正面次数（last）', run(bv, o, v, p, ev, chain) {
      let wins = 0; const max = Math.max(1, Math.round(v || 3));
      for (let i = 0; i < max; i++) {
        const win = bv.api.rollWin ? bv.api.rollWin(gambleRate(bv)) : (bv.state.demoRng || RNG()).chance(gambleRate(bv), { dryRun: bv.isDryRun });
        bv.api.gamble(win); if (!win) break; wins++;
      }
      chain.flip_wins = wins;
      chain.win = wins > 0 ? 1 : 0;
      if (bv.isDryRun && bv.forecastFlags) bv.forecastFlags.gamble = true;
      return wins;
    } },
    '掷骰': { desc: '掷 1~6 点（幸运概率修正 ≥0.25 时掷两次取高），5~6 点算幸运正面。之后的行用 roll 判断', run(bv, o, v, p, ev, chain) {
      const adv = queryMod(bv, '幸运概率') >= 0.25 || queryMod(bv, '概率翻倍') > 0;
      let roll = bv.isDryRun ? (bv.previewRoll ? bv.previewRoll(6) : bv.state._fcLuck === 'win' ? 6 : 1) : (bv.state.demoRng || RNG()).rollInt(1, 6, { advantage: adv }); // 预估：反面按 1 点、正面按 6 点
      // 厄运满了：必定 6 点（预估也算）
      const pityAt = bv.api.badLuckThreshold ? bv.api.badLuckThreshold() : 99;
      if ((bv.state.waveBadLuck || 0) >= pityAt) { bv.state.waveBadLuck = 0; roll = 6; pushEv(bv, { type: 'pity', dice: true }); fire(bv, '厄运必中', {}); }
      chain.roll = roll; chain.win = roll >= 5 ? 1 : 0; bv.api.gamble(roll >= 5);
      if (bv.isDryRun && bv.forecastFlags) bv.forecastFlags.gamble = true;
      return roll;
    } },
    // 运势（体系重做 · 奇运，docs/设计-流派重写-奇运.md）：回合开始（或被抽到时）给拥有者掷 1~6，显示在卡上，玩家看着运势决定派谁
    '掷运势': { desc: '给拥有者掷运势 1~6（幸运概率修正 ≥0.25 时掷两次取高；参数 hold = 留在手里时不重掷、改为 +1），结果记在卡上，变量 fortune 读取。每次真正掷出算 1 次判定（4~6 正面），厄运满时必定 6 点', run(bv, o, v, p) {
      if (bv.isDryRun || !o || o.kind !== 'unit' || !o.ref) return o && o.ref ? (o.ref.fortune || 0) : 0;
      const keep = (String(p || '').includes('hold') || queryMod(bv, '运势留驻') > 0) && o.ref.fortune > 0 && o.handIdx >= 0;
      let f;
      if (keep) f = Math.min(6, o.ref.fortune + 1);
      else {
        f = (bv.state.demoRng || RNG()).rollInt(1, 6, { advantage: queryMod(bv, '幸运概率') >= 0.25 });
        const cloudy = bv.state.bossCfg && bv.state.bossCfg.traits && bv.state.bossCfg.traits.includes('cloudy') ? -1 : 0; // 阴天
        const fb = Math.round(queryMod(bv, '运势加成')) + cloudy; if (fb) f = Math.max(1, Math.min(6, f + fb));
        // 2026-12-07 奇运子资源接通：每次掷运势算 1 次判定——4~6 算正面、1~3 算反面（反面照常 +1 厄运）；
        // 厄运满了时，这次运势必定 6 点并清空厄运（触发「厄运必中」）
        if (bv.state.story) f=window.MT.JourneyStories.fortune(bv.state,f);
        const pityAt = bv.api.badLuckThreshold ? bv.api.badLuckThreshold() : 99;
        if ((bv.state.waveBadLuck || 0) >= pityAt) { bv.state.waveBadLuck = 0; f = 6; pushEv(bv, { type: 'pity', dice: true }); fire(bv, '厄运必中', {}); }
        if (bv.api.gamble) bv.api.gamble(f >= 4);
      }
      o.ref.fortune = f;
      pushEv(bv, { type: 'fortune', heroUid: o.ref.uid, value: f });
      return f;
    } },
    '厄运': { desc: '厄运层数 +数值（输了以外的额外加层）', run(bv, o, v) {
      const n = Math.round(v); if (!n) return 0;
      bv.state.waveBadLuck = Math.max(0, (bv.state.waveBadLuck || 0) + n); return n;
    } },
    '清厄运': { desc: '清空厄运，返回清掉的层数（给下一行用 last）', run(bv) {
      const n = bv.state.waveBadLuck || 0; bv.state.waveBadLuck = 0; return n;
    } },
    '耗金': { desc: '花 数值 金币；钱不够则本拥有者本次后续动作全部跳过', run(bv, o, v) {
      const n = Math.round(v); if ((bv.state.gold || 0) < n) return HALT;
      bv.state.gold -= n; return n;
    } },
    '锁血': { desc: '（致命 时机）血量锁定为 1', run(bv) { bv.state.squadHp = 1; if (bv.lethal) bv.lethal.saved = true; return 1; } },
    '免退场': { desc: '（退场 时机）本次退场的队员改为回到弃牌堆（退场时效果照常触发）', run(bv, o, v, p, ev) {
      if (ev) ev.saved = true; pushEv(bv, { type: 'toast', text: `${ownerName(o)}：队员触发退场时效果后回到弃牌堆！` }); return 1;
    } },
    '修正': { desc: '（常驻 时机）声明一个被引擎查询的修正。参数=修正键，见字典', run() { return 0; } },
    '提示': { desc: '飘一条提示文字（参数=文字）', run(bv, o, v, param) { pushEv(bv, { type: 'toast', text: String(param || '') }); return 0; } }
  };

  // ---------------------------------------------------------------------------
  // 7. 分发
  // ---------------------------------------------------------------------------
  const _firing = new Set(); // 防止「获得护盾 → 加盾 → 获得护盾」这类自激
  const _firingOwners = new Set(); // 针对「任意出手后」按拥有者防环，保留 1号→2号→3号 向左递进跟打链

  // ---- 铭文算子（docs/设计-铭文与传说.md 第 3 节）----
  // 曜金刃：只放大「自身出手 / 自身命中」行里给这一刀的加成；倍率只放大超出 1 的部分
  const SOLAR_ACT = { '加攻': 'x', '增伤': 'x', '伤害': 'x', '毒爆': 'x', '倍率': 'm' };
  function solarAmp(action, v) {
    const k = SOLAR_ACT[action];
    if (k === 'x') return v > 0 ? v * 2 : v;
    if (k === 'm') return v > 1 ? 1 + (v - 1) * 2 : v;
    return v;
  }
  function solarRow(e) { return Boolean(e) && (e.trigger === '自身出手' || e.trigger === '自身命中') && Boolean(SOLAR_ACT[e.action]); }
  function solarScope(bv, owner, trigLabel, e) {
    return (trigLabel === '自身出手' || trigLabel === '自身命中') && Boolean(SOLAR_ACT[e.action]) && owner && owner.kind === 'unit' &&
      Boolean(bv.strike && bv.strike.solar && bv.strike.hero === owner.ref);
  }
  // 共鸣印：「在场或在手时」被动行 = 时机作用范围是 all（场上和手里的牌都会收到的事件，含常驻）；不含自身时机、计数 / 设定、金币（经济层）
  function resonanceOf(bv, owner) {
    if (!owner || owner.kind !== 'unit' || !owner.ref || owner.ref.isTemporary) return 0;
    if (owner.ref.soulSeal === 's_resonance') return 1;
    const sr = owner.slotIdx >= 0 && bv.state && bv.state.slotRunes ? bv.state.slotRunes[owner.slotIdx] : null;
    return sr && sr.s === 's_resonance' ? 1 : 0;
  }
  function inResonanceScope(e) {
    if (!e || e.action === '计数' || e.action === '设定' || e.action === '金币') return false;
    // 重复同一取最大值或开关修正没有收益。仅靠这类行的卡不应成为刻印目标（如跟斩）。
    if (e.action === '修正' && ['max', 'flag'].includes(MODS[String(e.param).trim()]?.mode)) return false;
    const t = TRIGGERS[e.trigger];
    return Boolean(t && t.scope === 'all');
  }

  // 这五件的累计值还会在出手时按轮值次数读取。每个真实事件只写一次，
  // 保留存档里的原值、取整时点和每件仿品各自的计数。
  const rotationReadBoost = new Set([
    'r_retrig_scale', 'r_wave_scale', 'r_frz_scale', 'r_hnd_scale', 'r_bld_beat'
  ]);

  function runOwner(bv, owner, trigLabel, ev, rotationRepeat = false) {
    const effs = effectsOf(owner.ref);
    if (!effs.length) return;
    const chain = { last: 0 };
    for (let i = 0; i < effs.length; i++) {
      const e = effs[i];
      if (e.trigger !== trigLabel) continue;
      if (e.action === '修正') continue;
      if (rotationRepeat && e.action === '计数' && rotationReadBoost.has(tplOf(owner.ref).id)) continue;
      // 抽牌和开局掷运势时没有出手队列，保留追打次数给出手阶段。
      if (e.action === '再动' && !bv.api.strikeSlot) continue;
      const get = makeGetter(bv, owner, ev, chain);
      // 限次
      const res = inResonanceScope(e) ? resonanceOf(bv, owner) : 0;
      let limitKey = null; let lim = null; let limMax = 0;
      if (e.limit) {
        lim = limitScopeName(e.limit);
        if (lim) {
          limitKey = lim.scope + '#' + i;
          limMax = lim.max * (1 + res); // 共鸣印：这一行的配额一起翻倍
          if (getCounter(owner, limitKey, bv.state) >= limMax) continue;
        }
      }
      if (e.cond && !compile(e.cond).fn(get)) continue;
      const act = ACTIONS[e.action];
      if (!act) continue;
      // 黑金炽刃王：拥有者在手牌里、条件写了 in_hand 的效果多触发（每次都重新读数值、重新检查限次）
      // 重复来源相加不相乘（W4-5）；临时卡不吃重复（断「生成在手卡」回路）；不再写死最多 +1（R6.1）
      const inHandFx = owner.kind === 'unit' && owner.handIdx >= 0 && !owner.ref.isTemporary && e.cond && /\bin_hand\b/.test(e.cond);
      const times = 1 + res + (inHandFx ? Math.max(0, Math.round(queryMod(bv, '在手时触发'))) : 0);
      const solar = solarScope(bv, owner, trigLabel, e);
      let halted = false;
      for (let t = 0; t < times; t++) {
        if (t > 0 && limitKey && getCounter(owner, limitKey, bv.state) >= limMax) break;
        let v = e.value === '' || e.value == null ? 1 : compile(e.value).fn(get);
        if (solar) v = solarAmp(e.action, v);
        // 只限制轮值追加的直接倍率。原触发、双镜复制、普通增伤和单位共鸣照常。
        if (rotationRepeat && e.action === '倍率') v = Math.min(v, 2);
        const ret = act.run(bv, owner, v, e.param, ev, chain, e);
        if (ret === HALT) { halted = true; break; }
        chain.last = typeof ret === 'number' ? ret : 0;
        if (limitKey) setCounter(owner, limitKey, getCounter(owner, limitKey, bv.state) + 1, bv.state);
      }
      if (halted) break;
    }
  }

  function fireOwner(bv, trigLabel, owner, ev) {
    // 青焰双刃将：统计本波「被弃时」效果触发次数（被弃的牌自己有被弃时效果才算）
    if (trigLabel === '被弃' && owner && owner.ref && bv.state && effectsOf(owner.ref).some((e) => e.trigger === '被弃')) {
      bv.state.waveDiscardFxCount = (bv.state.waveDiscardFxCount || 0) + 1;
    }
    runOwner(bv, owner, trigLabel, ev);
  }

  // 广播：按 秘宝(左→右) → 出战位 → 手牌 的顺序；exclude = 出手者本人（任意* 时机不含自己）
  function fire(bv, trigLabel, ev, opts = {}) {
    const trig = TRIGGERS[trigLabel];
    if (!trig) return ev;
    if (_firing.has(trigLabel) && trigLabel.match(/^(获得护盾|施毒|叠冰|掉血|奇运|再动|退场|任意行动后|回血|破招)$/)) return ev;
    _firing.add(trigLabel);
    try {
      let owners = listOwners(bv, trig.scope === 'deck' ? 'deck' : 'all');
      const relics = owners.filter((o) => o.kind === 'relic');
      // 计算类时机：先算单位光环，再按秘宝栏左→右（秘宝飘字显示的是累计后的数）
      if (trig.calc) owners = owners.filter((o) => o.kind === 'unit').concat(relics);
      for (const o of owners) {
        if (opts.excludeUid && o.kind === 'unit' && o.ref.uid === opts.excludeUid) continue;
        if (opts.relicsOnly && o.kind !== 'relic') continue;
        if (opts.unitsOnly && o.kind !== 'unit') continue;
        const ownerKey = trigLabel === '任意出手后' ? `${trigLabel}:${o.ref.uid || o.rackIdx}` : null;
        if (ownerKey && _firingOwners.has(ownerKey)) continue;
        if (ownerKey) _firingOwners.add(ownerKey);
        try {
          // 复制右侧：只复制「计算」类时机，用右侧秘宝自己的计数
          if (o.kind === 'relic' && trig.calc && hasModOnOwner(bv, o, '复制右侧')) {
            const right = relics[o.rackIdx + 1];
            if (right && !hasModOnOwner(bv, right, '复制右侧')) {
              const saved = bv.strike && bv.strike.copyFrom;
              if (bv.strike) bv.strike.copyFrom = o;
              runOwner(bv, right, trigLabel, ev);
              if (bv.strike) bv.strike.copyFrom = saved;
            }
            continue;
          }
          // 单位的共鸣已在 runOwner 内逐行处理，整卡重播会让光环翻四倍，还会重复发金币。
          const rk = o.kind === 'relic' ? rotationK(bv, o) : 1;
          for (let t = 0; t < rk; t++) runOwner(bv, o, trigLabel, ev, t > 0);
        } finally {
          if (ownerKey) _firingOwners.delete(ownerKey);
        }
      }
    } finally {
      _firing.delete(trigLabel);
    }
    return ev;
  }

  // ---------------------------------------------------------------------------
  // 8. 修正查询
  // ---------------------------------------------------------------------------
  // 艾达·轮值：包含原触发在内共 K 次，各次共享效果行的限次。
  function rotationK(bv, o) {
    const st = bv.state; const fx = st && st.heroPassive && st.heroPassive.evoFx;
    if (!fx || fx.skill !== 'rotation' || o.rackIdx == null) return 1;
    const idx = st.rotationIdx == null ? 0 : st.rotationIdx;
    return (o.rackIdx === idx || (fx.rotationPair && o.rackIdx === idx + 1)) ? (fx.rotationK || 2) : 1;
  }

  function hasModOnOwner(bv, owner, key) {
    return effectsOf(owner.ref).some((e) => e.trigger === '常驻' && e.action === '修正' && String(e.param).trim() === key);
  }

  function queryMod(bv, key) {
    const def = MODS[key] || { mode: 'add', def: 0 };
    let acc = def.def;
    let found = false;
    const owners = listOwners(bv, 'all');
    for (const o of owners) {
      for (const e of effectsOf(o.ref)) {
        if (e.trigger !== '常驻' || e.action !== '修正' || String(e.param).trim() !== key) continue;
        const get = makeGetter(bv, o, null, { last: 0 });
        if (e.cond && !compile(e.cond).fn(get)) continue;
        const v = e.value === '' || e.value == null ? 1 : compile(e.value).fn(get);
        found = true;
        // 常驻修正不经过 runOwner。共鸣放大加法与乘法，取最大值与开关维持原值。
        const rk = o.kind === 'relic' ? rotationK(bv, o) : 1 + resonanceOf(bv, o);
        if (def.mode === 'add') acc += v * rk;
        else if (def.mode === 'mult') acc *= Math.pow(v, rk);
        else if (def.mode === 'max') acc = Math.max(acc, v);
        else if (def.mode === 'flag') acc = acc || (v ? 1 : 0);
      }
    }
    // 英雄进化授予的修正（Ⅲ 阶通用进化接第 2 层：evoFx.mods）
    const hm = bv.state && bv.state.heroPassive && bv.state.heroPassive.evoFx && bv.state.heroPassive.evoFx.mods;
    if (hm && hm[key] != null) {
      if (def.mode === 'add') { acc = (found ? acc : def.def) + hm[key]; found = true; }
      else if (def.mode === 'max') { acc = Math.max(found ? acc : def.def, hm[key]); found = true; }
    }
    return found ? acc : def.def;
  }

  // 单位自身的修正值（按拥有者算 lv 等变量），例如剑客的「跟斩」比例
  function unitModValue(bv, owner, key) {
    let v = 0;
    for (const e of effectsOf(owner.ref)) {
      if (e.trigger !== '常驻' || e.action !== '修正' || String(e.param).trim() !== key) continue;
      const get = makeGetter(bv, owner, null, { last: 0 });
      if (e.cond && !compile(e.cond).fn(get)) continue;
      v = Math.max(v, e.value === '' || e.value == null ? 1 : compile(e.value).fn(get));
    }
    return v;
  }

  function unitHasMod(h, key) {
    return effectsOf(h).some((e) => e.trigger === '常驻' && e.action === '修正' && String(e.param).trim() === key);
  }

  // ---------------------------------------------------------------------------
  // 9. 给界面 / AI 用的派生信息（从效果行推出来，表格不用额外维护）
  // ---------------------------------------------------------------------------
  function constVal(e) {
    try {
      const c = compile(e.value === '' || e.value == null ? '1' : e.value);
      if (c.vars.length) return null;
      return c.fn(() => 0);
    } catch (err) { return null; }
  }

  // Resolve level-only values for a single instance, never mutate the shared template.
  function unitDisplayUi(h, ui) {
    if (!ui.freezeFallback || ui.frost) return ui;
    const fallback = effectsOf(h).find(e => e.action === '叠冰' && /^last\s*==\s*0$/.test(e.cond));
    if (!fallback) return ui;
    const value = compile(fallback.value);
    if (value.vars.some(k => k !== 'lv')) return ui;
    return { ...ui, frost: value.fn(() => h.baseLv || 1) };
  }
  function deriveUi(tpl) {
    const ui = { shield: 0, poison: 0, frost: 0, gold: 0, vuln: false, retrigLeft: false, ampRight: 0, follow: false, devour: false,
      emptyScale: 0, handScale: false, handAura: false, handGrow: false, selfHp: 0, heal: 0, knives: 0, onDiscard: false, noAttack: false, marksLeftmost: false,
      sources: {} };
    for (const e of tpl.effects || []) {
      const cv = constVal(e);
      const cond = String(e.cond || '');
      const t = e.trigger; const a = e.action;
      if (t === '自身出手' && a === '护盾' && cv) ui.shield += cv;
      if ((t === '自身命中' || t === '自身出手') && a === '挂毒' && cv) ui.poison += cv;
      if ((t === '自身命中' || t === '自身出手') && a === '叠冰' && cv) ui.frost += cv;
      if ((t === '自身出手' || t === '自身命中') && a === '金币' && cv) ui.gold += cv;
      if (a === '易伤' && t.startsWith('自身')) ui.vuln = true;
      if (a === '再动' && String(e.param).trim() === '左') ui.retrigLeft = true;
      if (t === '任意出手' && a === '倍率' && /striker\s*==\s*slot\s*\+\s*1/.test(cond)) ui.ampRight = cv || ui.ampRight || 1;
      if (t === '任意出手后' && a === '再动' && /striker\s*==\s*slot\s*-\s*1/.test(cond)) ui.follow = true;
      if (a === '吞噬') ui.devour = true;
      if (t === '自身出手' && a === '倍率' && /empty/.test(String(e.value) + cond)) ui.emptyScale = 1;
      if (t === '自身出手' && a === '倍率' && /\bhand\b/.test(String(e.value) + cond)) ui.handScale = true;
      if ((t === '任意出手' || t === '任意命中') && /in_hand/.test(cond)) ui.handAura = true;
      if (t === '手末' && /in_hand/.test(cond)) ui.handGrow = true;
      if (a === '扣血' && t === '自身出手' && cv) ui.selfHp += cv;
      if (a === '回血' && t === '自身出手' && cv) ui.heal += cv;
      if (a === '飞刀') ui.knives += cv || 1;
      if (t === '被弃') ui.onDiscard = true;
      if (a === '不攻击' || (a === '修正' && String(e.param).trim() === '不攻击')) ui.noAttack = true;
      if (a === '首击后追打' && (!e.param || String(e.param).trim() === '手牌最左')) ui.marksLeftmost = true;
      if (a === '挂毒' || a === '吞毒') ui.sources.poison = true;
      if (a === '护盾') ui.sources.shield = true;
      if (a === '叠冰') ui.sources.frost = true;
      if (t === '被弃') ui.sources.discard = true;
    }
    ui.freezeFallback = (tpl.effects || []).some((e, i, all) =>
      e.action === '叠冰' && /^last\s*==\s*0$/.test(e.cond) && all[i - 1]?.action === '冻结');
    return ui;
  }

  // 秘宝状态文字：模板里的 {表达式} 用该秘宝的计数求值，如「当前 +{攻} 攻」
  // st：当前战斗状态（可选）；不传时 手./回合./波. 计数显示为 0
  function statusText(relic, st) {
    const t = tplOf(relic);
    if (!t || !t.status) return '';
    const owner = { kind: 'relic', ref: relic };
    const get = (name) => getCounter(owner, name, st || {});
    return String(t.status).replace(/\{([^}]+)\}/g, (m, src) => {
      try { const v = compile(src).fn(get); return String(+Number(v).toFixed(2)); } catch (e) { return m; }
    });
  }

  // 初始计数：「倍=0.25; 攻=0」
  function initCounters(text) {
    const out = {};
    String(text || '').split(/[;；,，\n]/).forEach((seg) => {
      const m = /^\s*([^=＝]+?)\s*[=＝]\s*(-?[0-9.]+)\s*$/.exec(seg);
      if (m) out[m[1]] = Number(m[2]);
    });
    return out;
  }

  // 校验一条效果（导表工具使用）：返回错误字符串数组
  function validateEffect(e) {
    const errs = [];
    if (!TRIGGERS[e.trigger]) errs.push(`未知时机「${e.trigger}」`);
    if (!ACTIONS[e.action]) errs.push(`未知动作「${e.action}」`);
    if (ACTIONS[e.action] && ACTIONS[e.action].calc && TRIGGERS[e.trigger] && !TRIGGERS[e.trigger].calc) {
      errs.push(`动作「${e.action}」只能用在「自身出手 / 任意出手」时机`);
    }
    if (e.action === '修正' && !MODS[String(e.param).trim()]) errs.push(`未知修正键「${e.param}」`);
    if (e.action === '修正' && e.trigger !== '常驻') errs.push('修正 只能写在 常驻 时机');
    if (e.action === '额外出手' && e.trigger !== '出手次数') errs.push('额外出手 只能写在 出手次数 时机');
    if (e.action === '献祭' && e.param && !['手牌最低攻', '牌堆最低攻'].includes(String(e.param).trim())) errs.push(`献祭 的参数只能是 手牌最低攻 / 牌堆最低攻`);
    if (e.action === '退场' && e.param && String(e.param).trim() !== '自身') errs.push('退场 的参数只能是 自身');
    for (const [field, src] of [['条件', e.cond], ['数值', e.value]]) {
      if (src === '' || src == null) continue;
      try { compile(src); } catch (err) { errs.push(`${field}「${src}」写法有误：${err.message}`); }
    }
    if (e.limit && !limitScopeName(e.limit)) errs.push(`限次「${e.limit}」应写成 每手1 / 每回合1 / 每波2 / 每局1`);
    return errs;
  }

  window.MT.V14_FX = {
    TRIGGERS, TRIGGER_BY_ID, VARS, ACTIONS, MODS, TARGET_WORDS,
    compile, register, unitDisplayUi, tplOf, effectsOf, fire, fireOwner, ownerFromUnit, ownerFromRelic, listOwners,
    queryMod, unitHasMod, unitModValue, getCounter, setCounter, limitPips, deriveUi, statusText, initCounters, validateEffect, gambleRate,
    SOLAR_ACT, solarRow, inResonanceScope
  };
})();
