"""python3 scripts/expedition-report.py BASE.jsonl [OTHER.jsonl ...] > report.md"""
import argparse
import json
import random
import re
from collections import Counter, defaultdict
from pathlib import Path
from statistics import mean

HEROES = ('疾风骑将', '筑垒工匠', '血契督军')
CORE = Path(__file__).resolve().parents[1] / 'src/core/v2'
CARD_TEXT = (CORE / 'cards.ts').read_text(encoding='utf8')
RELIC_TEXT = (CORE / 'relics.ts').read_text(encoding='utf8')
CARD_INFO = re.findall(r"card\(\{\s*id:\s*'([^']+)',\s*name:\s*'([^']+)',\s*faction:\s*'([^']+)'", CARD_TEXT)
NAMES = {i: name for i, name, _ in CARD_INFO}
FACTIONS = {i: faction for i, _, faction in CARD_INFO}
RELICS = dict(re.findall(r"id:\s*'(r_\w+)',\s*name:\s*'([^']+)'", RELIC_TEXT))
SCHOOLS = {'shield': '圣盾', 'blade': '影刃', 'abyss': '深渊', 'frost': '霜境', 'mixed': '混搭'}
TRIGGERS = ('combos', 'spells', 'spawned', 'relay')


def code(number):
    text = ''
    while number:
        number, index = divmod(number - 1, 26)
        text = chr(65 + index) + text
    return text


def pct(n, total):
    return f'{100*n/total:.1f}%' if total else '—'


def rate(n, total):
    return f'{n}/{total} ({pct(n, total)})' if total else '—'


class Group:
    def __init__(self):
        self.wins = {}
        self.count = Counter()
        self.cards = Counter()
        self.finals = Counter()
        self.relics = Counter()
        self.schools = Counter()
        self.cleared = Counter()

    def add(self, row):
        index, hero = row['index'], row['hero']
        if hero not in range(3) or (index, hero) in self.wins:
            raise ValueError(f'英雄无效或样本重复 {row["arg"]} / {index} / {hero}')
        self.wins[index, hero] = row['win']
        c = self.count
        for pick in row.get('supplies', []):
            c['picks'] += 1
            c['position', pick['position']] += 1
            c['same'] += pick.get('duplicate', False)
        # 允许在同幕后续整备购买。每次邀约和实际购买分别计数。
        offered, hired = set(), set()
        for visit in row['shops']:
            act = visit['act']
            c['upgrades'] += visit['upgrades']
            c['copies'] += visit['viaCopy']
            c['paired'] += bool(visit['pair'])
            c['hired'] += visit['hired']
            c['new'] += visit['hired'] and not visit.get('duplicate', False)
            if visit.get('choices'):
                if act in offered:
                    raise ValueError(f'同幕重复邀约 {act}')
                offered.add(act)
                c['offers', act] += 1
            if visit.get('hired'):
                if act not in offered or act in hired:
                    raise ValueError(f'邀约购买记录与幕次不匹配 {act}')
                hired.add(act)
                c['hires', act] += 1
        for f in row['fights']:
            c['fights'] += 1
            c['decisions'] += f['decisions']
            c['clipped'] += f['clipped']
            if 'audit' in f:
                audit, act = f['audit'], f['act']
                c['audit', act] += 1
                c['eligible', act] += audit['eligible']
                c['better', act] += f['auto'] and not audit['noRelay']
                c['worse', act] += not f['auto'] and audit['noRelay']
                if 'noCrown' in audit:
                    c['crown', act] += 1
                    c['crownBetter', act] += f['auto'] and not audit['noCrown']
                    c['crownWorse', act] += not f['auto'] and audit['noCrown']
                if not f['auto']:
                    c['autoFail', act] += 1
                    c['reorder', act] += any(audit['swaps'])
                if f['kind'] == 'boss' and not f['retry'] and not f['win']:
                    c['bossFail', act] += 1
                    c['reschedule', act] += any(audit['assistedSwaps'])
            for key in ('win', 'auto', 'uses'):
                c[key] += f[key]
            c['rescued'] += f['win'] and not f['auto']
            c['reversed'] += f['auto'] and not f['win']
            for key in TRIGGERS:
                c[key] += f[key] > 0
            c['trigger'] += any(f[key] > 0 for key in TRIGGERS)
            if f['kind'] == 'boss' and not f['retry']:
                act = f['act']
                c['boss', act] += 1
                c['beat', act] += f['win']
                if act == 2:
                    c['gold'] += f['gold']
                    c['relics'] += len(f['relics'])
                    c['stars'] += mean(f['levels'])
                    self.finals[tuple(sorted(f['ids']))] += 1
        last = row['fights'][-1]
        self.cards.update(set(last['ids']))
        counts = Counter(FACTIONS[i] for i in last['ids'])
        schools = [k for k in SCHOOLS if counts[k] >= 2] or ['mixed']
        relics = set(last['relics'])
        self.schools.update(schools)
        self.relics.update(relics)
        if row['win']:
            self.cleared.update(schools)
            self.cleared.update(relics)


def paired(base, other):
    # 一个种子对应三位英雄，共同重采样，保留同种子内的相关性。
    left, right = base.wins, other.wins
    shared = left.keys() & right.keys()
    seeds = sorted(i for i, h in shared if h == 0 and (i, 1) in shared and (i, 2) in shared)
    if not seeds:
        return [0, '—', '—', '—', '—']
    diffs = [[right[i, h] - left[i, h] for h in range(3)] for i in seeds]
    delta = [sum(group) for group in diffs]
    only = [sum(group.count(d) for group in diffs) for d in (1, -1)]
    n = len(seeds)
    interval = '—'
    if n > 1:
        rng = random.Random(1701)
        dist = sorted(sum(rng.choices(delta, k=n)) * 100 / (3*n) for _ in range(5000))
        interval = f'[{dist[125]:+.1f}, {dist[4874]:+.1f}]'
    return [n, f'{mean(delta)*100/3:+.1f}', interval, *only]


def table(title, header, rows, note):
    print('### ' + title, '', note, '', sep='\n')
    print('| ' + ' | '.join(header) + ' |')
    print('|---' + '|---:' * (len(header) - 1) + '|')
    for row in rows:
        print('| ' + ' | '.join(str(v).replace('|', r'\|') for v in row) + ' |')
    print()


def report(groups):
    params = {code(i): arg for i, arg in enumerate(groups, 1)}
    groups = {k: groups[arg] for k, arg in params.items()}
    first = 'A'
    base = groups[first]
    total = len(base.wins)
    z = base.count
    if z['audit', 0]:
        table('方案 A 的接力和相邻换位', ['幕', '战数', '可接力', '接力独赢', '关掉接力独赢', '自动未胜换位可赢', '首领首试未胜换位可赢'],
              ([a+1, z['audit', a], pct(z['eligible', a], z['audit', a]), z['better', a], z['worse', a],
                rate(z['reorder', a], z['autoFail', a]), rate(z['reschedule', a], z['bossFail', a])] for a in range(3)),
              '复制开局，全自动下只改变接力开关。换位另测，保持原规则，每次仅交换一对相邻上阵单位，重新结算战前效果。倒数第二列用全自动，末列用原指令策略。分子计至少一种换法获胜的原战局。')
    if any(z['crown', a] for a in range(3)):
        table('方案 A 移除双王冠', ['幕', '持有战数', '持有独赢', '移除独赢'],
              ([a+1, z['crown', a], z['crownBetter', a], z['crownWorse', a]] for a in range(3)),
              '仅在持有双王冠的战斗中，对同一上阵队伍重新开战，比较原样和空出该件遗物的自动战果。')
    main_relics = sorted(base.relics, key=lambda k: (-base.relics[k], k))[:5]
    table('方案 A 的终局流派', ['流派', '出场率', '通关率'],
          ([name, rate(base.schools[k], total), rate(base.cleared[k], base.schools[k])] for k, name in SCHOOLS.items()),
          '取每局最后一战。上阵至少两张同流派单位即计入，流派可重叠。四个流派都未满两张时计为混搭。')
    table('方案 A 的高频遗物', ['遗物', '持有率', '持有局通关率'],
          ([RELICS[k], rate(base.relics[k], total), rate(base.cleared[k], base.relics[k])] for k in main_relics),
          '按每局最后一战的持有率取前五。两表受脚本选牌和幸存偏差影响，适合描述构筑分布，单牌或遗物的因果效果需另做对照。')
    overall, combat, events, bosses, offers, cards = [], [], [], [], [], []
    for arg, g in groups.items():
        c, wins = g.count, g.wins
        n, b = c['fights'], c['boss', 2]
        by_hero = [[w for (_, h), w in wins.items() if h == hero] for hero in range(3)]
        overall.append([arg, rate(sum(wins.values()), len(wins)), *[rate(sum(v), len(v)) for v in by_hero]])
        diff = c['rescued'] - c['reversed']
        combat.append([arg, n, pct(c['auto'], n), pct(c['win'], n), c['rescued'], c['reversed'],
                       f'{diff:+d} ({100*diff/n:+.1f})', f"{c['uses']/n:.2f}", f"{c['decisions']/n:.2f}", c['clipped']])
        events.append([arg, n, *[pct(c[k], n) for k in (*TRIGGERS, 'trigger')]])
        bosses.append([arg, *[rate(c['beat', a], c['boss', a]) for a in range(3)],
                       *[f'{c[k]/b:.2f}' if b else '—' for k in ('gold', 'stars', 'relics')]])
        offers.append([arg, *[rate(c['hires', a], c['offers', a]) for a in range(3)],
                       rate(c['copies'], c['upgrades']), rate(c['paired'], c['new'])])
        top = sorted(g.cards.items(), key=lambda x: (-x[1], x[0]))[:5]
        frequent = '、'.join(f'{NAMES.get(k, k)} {pct(v, len(wins))}' for k, v in top)
        cards.append([arg, len(g.cards), frequent, f'{len(g.finals)}/{b}' if b else '—',
                      pct(b-len(g.finals), b), pct(max(g.finals.values(), default=0), b)])
    table('整局通关', ['方案', '全部', *HEROES], overall, '每格为通关局数 / 开局数及通关率。')
    if len(groups) > 1:
        table('配对通关差', ['方案', '配对种子', '差值（百分点）', '95% 区间', '方案独赢局', '基线独赢局'],
              ([a, *paired(groups[first], g)] for a, g in groups.items() if a != first),
              f'基线为 `{first}`。差值用各方案减基线。仅纳入双方三英雄均齐全的相同种子，按种子整组有放回抽样 5,000 次，取百分位区间。独赢按同种子同英雄的局计。')
    table('同阵战斗对照', ['方案', '战数', '自动胜率', '实际胜率', '实际独赢', '自动独赢', '净增胜场（百分点）', '场均指令', '场均决策轮', '连锁截断'],
          combat, '每场实际战斗含重试，与同队同开场的无指令影子战比较。平局归入未胜。')
    table('战斗触发率', ['方案', '战数', '额外攻击', '单位施法', '召唤', '接力', '任一发生'], events,
          '分母为全部实际战斗，单场每类只记是否触发。接力攻击单列，任一发生涵盖四类。施法排除爆破、血祭和血债。')
    table('各幕首领首试及经济', ['方案', '第一幕', '第二幕', '第三幕', '余金', '均星', '平均遗物数'], bosses,
          '胜场 / 到达该幕首领的局数。余金、均星和遗物数仅取第三幕首次挑战开打时的均值，每队先算上阵单位平均星级。')
    table('升星引荐', ['方案', '第一幕', '第二幕', '第三幕', '同名合成升星占比', '引荐后同队率'], offers,
          '各幕显示引荐货位购买数 / 邀约数及接受率，含同幕后续购买。末两列分别为同名合成升星数 / 整备升星总数，以及整备结束时两人同队次数 / 引荐买到新伙伴次数。')
    if z['picks']:
        table('战地补给', ['方案', '收到补给', '第一个选项', '第二个选项', '第三个选项'],
              ([k, g.count['picks'], *[pct(g.count['position', j], g.count['picks']) for j in range(3)]]
               for k, g in groups.items() if g.count['picks']),
              '依次优先给同名老兵、配合当前阵容的伙伴、中立队员。某类缺位时后续候选前移。')
    table('终局构筑', ['方案', '覆盖卡种', '出场率前五', '首领阵容种数 / 到达局数', '重复率', '最高单阵占比'], cards,
          '覆盖与出场率按所有局的最后一战统计，同卡每队只计一次。阵容取第三幕首领首试，按单位编号排序，保留重复张数，忽略星级。重复率为每种阵容首次出现后其余局数占比。')
    table('方案参数对照', ['代号', '命令参数 arg'], ([k, f'`{v}`'] for k, v in params.items()),
          '按命令行输入中方案首次出现的顺序编号。')


def main():
    parser = argparse.ArgumentParser(description='汇总远征模拟，按输入顺序选择首个方案为基线。')
    parser.add_argument('files', nargs='+', type=Path)
    groups = defaultdict(Group)
    index_seed, seed_index = {}, {}
    for path in parser.parse_args().files:
        with path.open(encoding='utf8') as stream:
            for num, line in enumerate(stream, 1):
                if not line.strip():
                    continue
                try:
                    row = json.loads(line)
                    i, seed = row['index'], row['seed']
                    if index_seed.setdefault(i, seed) != seed or seed_index.setdefault(seed, i) != i:
                        raise ValueError(f'种子与序号映射冲突 {seed} / {i}')
                    groups[row['arg']].add(row)
                except (ValueError, KeyError, TypeError, IndexError) as err:
                    parser.error(f'{path}:{num} {err}')
    if not groups:
        parser.error('输入为空')
    report(groups)


if __name__ == '__main__':
    main()
