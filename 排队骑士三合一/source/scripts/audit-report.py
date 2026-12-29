"""从原始逐场数据生成可审阅的 Markdown。仅使用标准库。"""
from collections import Counter, defaultdict
from pathlib import Path
import os
import hashlib
import json
import random
import sys

ROOT = Path(__file__).resolve().parents[1]
folder = Path(os.environ.get('AUDIT_DIR', ROOT / 'output' / 'audit'))
plans = json.loads((ROOT / 'scripts/audit-plans.json').read_text())
grades = 'SABCD'
ids = [p['id'] for p in plans]


def check(ok, msg):
    if not ok:
        raise ValueError(msg)


def data(name):
    return json.loads((folder / (name + '.json')).read_text())


def grade(p):
    return grades[sum(p < v for v in [.80, .65, .50, .35])]


def ci(pairs):
    # 一张图的所有英雄或两场快照一起有放回重抽。允许不同的分母。
    rng = random.Random(350112)
    seq = list(pairs)
    samples = []
    for _ in range(2000):
        a, b = zip(*rng.choices(seq, k=len(seq)))
        samples.append(sum(a) / sum(b))
    samples.sort()
    return samples[49], samples[1949]


def difference(rows):
    groups = defaultdict(lambda: [0, 0])
    up = down = 0
    for seed, base, alternative in rows:
        up += alternative and not base
        down += base and not alternative
        groups[seed][0] += alternative - base
        groups[seed][1] += 1
    n = sum(t[1] for t in groups.values())
    if not n:
        return '—'
    lo, hi = ci(groups.values())
    delta = (up - down) / n
    flag = '★' if len(groups) >= 60 and abs(delta) >= .05 and lo * hi > 0 else ''
    return f'{up}/{down} | {delta*100:+.1f} [{lo*100:+.1f}, {hi*100:+.1f}]{flag}'


lines = []


def put(s=''):
    lines.append(s)


def table(header):
    put()
    put('| ' + header + ' |')
    put('|' + '---|' * (header.count('|') + 1))


def row(*values):
    put('| ' + ' | '.join(map(str, values)) + ' |')


def save(name):
    dest = folder / name
    dest.write_text('\n'.join(lines) + '\n')
    lines.clear()
    if '--verify' in sys.argv:
        check(dest.read_bytes() == (ROOT.parent / 'docs' / name).read_bytes(), '归档结论漂移 ' + name)
    print(dest)


d = data('duel')
m = data('duel-max')
f = data('field')
check(d['scenes'] == m['scenes'] and len(set(d['blocks'])) == 168 and m['allLevel'] == 3, '压力卷串样')
check(len(f['test']) == 192 and all(a['seed'] == b['seed'] and b['enemy'] == 'decepticle'
      for a, b in zip(f['test'][::2], f['test'][1::2])), '实战卷配对错误')
used = {x['seed'] for x in f['train'] + f['test']} | set(map(int, d['blocks']))
check(len(used) == 276, '对战样本重叠')
for trial in [d, m, f]:
    check([t['id'] for t in trial['routes']] == ids, '路线错配')
check([x['act'] for x in d['scenes']] == [1]*72+[2]*96 and all(
    len(set(d['enemies'][i:i+24])) == 1 for i in range(0,168,24)), '压力卷分组漂移')
for batch in [d, m]:
    for t in batch['routes']:
        for v in [*t['teams'].values(), t['swap'], t['replace'], t['search']] + ([t['low'], t['high']] if batch is d else []):
            for x in [v, v['read']]:
                check(len(x['results']) == 168 and x['results'].count('W') == x['win']
                      and set(x['results']) <= set('WDL'), '战绩异常')
for p, r, z, field in zip(plans, d['routes'], m['routes'], f['routes']):
    for k in grades:
        check(r['teams'][k]['ids'] == z['teams'][k]['ids'] == field['scores'][k]['ids'] == p['teams'][k], '阵容错配')
    for k in ['swap', 'replace', 'search']:
        check(r[k]['ids'] == z[k]['ids'] and r[k]['budget'] == r['teams']['S']['budget'], '挑战者错配')
    check(sorted(field['scores']['order']['ids']) == sorted(p['teams']['S']), '换位改变队员')

put('# V3.5 阵容实测分级')
put()
put('按[审核标准](远征测试审核标准.md)生成。先查[预判攻略](远征构筑攻略.md)了解阵容目的，再按下表决定哪些假设值得保留。')
put()
put('**主表采用独立队列复验卷**。96 张基线到达终首领的地图，每图两场独立快照，共 192 战。保留该图实际遗物、职业分支和敌情，固定二级战法、两名三星、其余二星，允许读招。首战结果不传到首领。三星按核心、搭档、其余从前向后补足。巨型占两格。阵容按队首到队尾，★ 标三星。')
put()
put('S/A/B/C/D 分界为 80%、65%、50%、35%。按图重抽 2,000 次的 95% 区间跨档标 ＊。区间只描述抽图波动，首领固定为机甲主宰。各阵列明胜场与[路线信号](远征测试审核标准.md)，随队获胜和靠该配合获胜要分读。预判列的“换位”来自另 12 张图上的无指令全排列选拔，验证才改用读招。')
put()
sensitive = sum(grade(x['results'][::2].count('W') / 96) != grade(x['results'][1::2].count('W') / 96)
                for r in f['routes'] for k,x in r['scores'].items() if k in grades)
put(f'**{sensitive}/60 套按首战和首领分别评级会跨档。** 选择终局阵容先读首领列。两场等权是设计取舍，评级的统计区间也只覆盖这套权重。信号统计要求指定双件在场，替代件完成同类动作时可能记零。')
put()
put('## 每条路线的五套原阵与一套换位')
put()
put('分项均为胜场，首战与首领各 96 场。信号按双件同场且命中事件计，分母 192。救回/反向相对该路线原 S。')
for p, field in zip(plans, f['routes']):
    put()
    put('### ' + p['name'])
    table('预判 | 实测 | 总胜率及区间 | 首战 | 首领 | 信号 | 救回/反向 | 队列')
    ref = field['scores']['S']['results']
    for g, x in field['scores'].items():
        w = x['results']
        check(len(w) == len(x['ready']) == len(x['signals']) == 192 and set(w)<=set('WDL')
              and set(x['signals']+x['ready'])<=set('10') and w.count('W') == x['win'] and x['signals'].count('1') == x['hits'], '复验卷计数')
        low, high = ci([(w[i:i+2].count('W'), 2) for i in range(0, 192, 2)])
        rate = x['win'] / 192
        gain = sum(a != 'W' and b == 'W' for a,b in zip(ref,w))
        lost = sum(a == 'W' and b != 'W' for a,b in zip(ref,w))
        row('换位' if g == 'order' else g, grade(rate) + ('＊' if grade(low) != grade(high) else ''),
            f'{rate:.1%} [{low:.1%}, {high:.1%}]', w[::2].count('W'), w[1::2].count('W'), x['hits'],
            f'{gain}/{lost}', ' → '.join(name+('★' if uid in x['stars'] else '') for uid,name in zip(x['ids'],x['names'])))

put()
put('## 校验第一张试卷的分辨率')
put()
put('以下沿用[固定压力卷](远征对战实验.md)的七种敌人各 24 场，条件不同，勿与上表拼接。每支按 168 场计。逐一剔除敌人后改变等级的支数单列。')
table('星级与控制 | S | A | B | C | D | 剔一敌跨档 | 判断')
for batch, name in [(d,'二星'),(m,'三星')]:
    for read in [False, True]:
        scores = [(x['read'] if read else x) for t in batch['routes'] for x in t['teams'].values()]
        nums = Counter(grade(x['win']/168) for x in scores)
        unstable = sum(any(grade(x['win']/168) != grade((x['win']-x['results'][i:i+24].count('W'))/144)
                           for i in range(0,168,24)) for x in scores)
        row(name+('读招' if read else '自动'), *[nums[g] for g in grades], unstable,
            '端档堆积，停用总分定级' if max(nums['S'],nums['D'])>30 else '供敏感性检查')
put()
put('## 强化核心与替换对照')
put()
put('以下只看预判 S，均无指令。核心一/二/三星时，其他人固定二星。最后一列为全员三星时第三幕胜数。')
table('路线 | 单改核心 1/2/3 星（各 168） | 全三星（168） | 二星第三幕（96） | 三星第三幕（96）')
for p,r,t in zip(plans,d['routes'],m['routes']):
    a,b = r['teams']['S'],t['teams']['S']
    row(p['name'], '/'.join(str(x['win']) for x in (r['low'],a,r['high'])), b['win'],
        a['results'][72:].count('W'),b['results'][72:].count('W'))
put()
put('探索集挑出的换核心、换位和两步变阵，比较各自相对原 S 的同场胜差。二星净提升 ≥5 点列作挑战，逐一剔除每类敌人后仍正向标“稳”。换掉关键搭档后可能已经转入其他路线。')
table('路线 | 实验 | 二星胜 | 救回/反向 | 三星胜 | 二星挑战 | 队列')
for p,r,t in zip(plans,d['routes'],m['routes']):
    for k,label in [('replace','换核'),('swap','换位'),('search','变阵')]:
        v,b = r[k],r['teams']['S']
        diff = v['win'] - b['win']
        check(diff == v['gain'] - v['lost'], '胜差不守恒')
        stable = all(diff > v['results'][i:i+24].count('W') - b['results'][i:i+24].count('W') for i in range(0,168,24))
        row(p['name'], label, v['win'], f"{v['gain']}/{v['lost']}", t[k]['win'],
            ('稳' if stable else '依赖敌型') if diff/168 >= .05 else '—', ' → '.join(v['names']))
save('远征阵容实测分级.md')


def load_series(prefix, start, count, mode):
    chunks = [data(prefix + str(i)) for i in range(count)]
    rows = []
    for i, chunk in enumerate(chunks):
        check((chunk['start'], chunk['count'], chunk['mode']) == (start+i*40,40,mode), '批次错误')
        rows.extend(chunk['rows'])
    check(len(rows) == count*120 and len({(r['seed'],r['h']) for r in rows}) == len(rows), '缺局或重局')
    group = {r['seed'] for r in rows}
    check(len(group) == count*40 and not group & used, '地图重叠')
    used.update(group)
    qualifying = [r for r in rows if not r['early']]
    for r in qualifying:
        check(len(r['paths']) == 3 and [x['id'] for x in r['focus']] == ids, '缺少路线')
        for x in r['focus']:
            b = next(p['branches'] for p in r['paths'] if p['drill']==x['drill'])
            check(x['control']['win'] == bool(b and b[0]['win']), '留任错配')
            for k in ['control','target','adapted']:
                if k not in x:
                    continue
                t=x[k]
                check((not t['ready'] or t['pair']) and (not t['pair'] or t['firstField'])
                      and (not t['fire'] or (t['pair'] and t['repeat'])) and
                      (not t['firstBoss'] or t['win']) and (not t['win'] or t['firstField']), '漏斗错配')
        if r.get('honor'):
            b=r['paths'][0]['branches']
            check(r['honor']['paths'][0]['win']==bool(b and b[0]['win']), '授勋对照漂移')
    return qualifying, sum(x['turns'] for x in chunks)


orig, n1 = load_series('part',2850002,4,'base')
fresh, n2 = load_series('test',5850002,3,'check')


def fraction(a,b):
    return f'{a}/{b}（{a/b:.1%}）' if b else '—'


put('# V3.5 完整远征与选择复测')
put()
put(f'首批 160 图 × 3 将，480 局中 {len(orig)} 局到第二幕。复验 120 张新图 × 3 将，360 局中 {len(fresh)} 局到第二幕。分别结算 {n1:,}、{n2:,} 场分支实战，包含重试，公共前缀只计一次，排除校验重演。所有分支保留死亡。固定种子、机器人和[配齐定义](远征测试审核标准.md)。')
put()
put('救回/反向为原方案未通关而新方案通关的局数及反方向局数。差值单位为百分点，方括号为按地图聚类重抽 2,000 次的 95% 区间。★ 表示达到预设方向门槛，跨路线筛查仍需独立复验。')
put()
put('## 从第二幕追双件，到第三幕第一场战前锁定')
put()
put('各行分母都是首批进入第二幕的全部旅程。获选项指目标战法可选。未出现时选首项。先判到达与配齐，再看同一组样本的实际信号和通关。两次信号指当幕任意两场非重试均命中，允许后续才凑齐。')
table('路线 | 获选项 | 到三幕 | 同场双件 | 结构配齐 | 配齐且首战命中 | 当幕至少两次信号 | 配齐后通关 | 未配齐或未抵达通关')
for i,p in enumerate(plans):
    xs=[r['focus'][i] for r in orig]
    ts=[x['target'] for x in xs]
    ready=[t for t in ts if t['ready']]
    row(p['name'],sum(x['offered'] for x in xs),sum(bool(t['firstField']) for t in ts),
        sum(t['pair'] for t in ts),len(ready),sum(t['fire'] for t in ready),sum(t['repeat']>=2 for t in ts),
        fraction(sum(t['win'] for t in ready),len(ready)),
        fraction(sum(t['win'] and not t['ready'] for t in ts),len(ts)-len(ready)))
put()
put('## 对照同战法下的普通经营')
put()
put('对照与定向组的战法相同。首胜指最终首领首次挑战获胜，未抵达算未胜。通关含重试。')
for title,group in [('首批',orig),('新图复验',fresh)]:
    put()
    put(f'### {title} · {len(group)} 局')
    table('路线 | 配齐 对照→定向 | 首胜 对照→定向 | 通关 对照→定向 | 救回/反向 | 净差和区间')
    for i,p in enumerate(plans):
        pairs=[(r['seed'],r['focus'][i]['control'],r['focus'][i]['target']) for r in group]
        def change(k):
            return str(sum(a[k] for _,a,b in pairs))+' → '+str(sum(b[k] for _,a,b in pairs))
        row(p['name'],change('ready'),change('firstBoss'),change('win'),
            difference((s,a['win'],b['win']) for s,a,b in pairs))
put()
put('## 不同地区的样本与配齐')
put()
put('格内为定向策略的配齐数/第二幕入口数。地区由地图决定，地图构成与强度也在变，跨列差异用于定位供给线索。')
table('首批 | 铁壁关 | 风车镇 | 月港 | 雪原')
for i,p in enumerate(plans):
    zones=[[r['focus'][i]['target'] for r in orig if r['area']==a] for a in range(4)]
    row(p['name'],*[str(sum(x['ready'] for x in zone))+'/'+str(len(zone)) for zone in zones])
put()
put('## 修正缺件时的站位与追牌策略')
put()
put('只在新图上同时比较原模板与修正版。前排补位只改站位，其他方案会改变购买、升星或最终出战。')
table('路线 | 原配齐 | 新配齐 | 新配齐通关 | 原通关 | 新通关 | 救回/反向 | 净差和区间')
for i,p in enumerate(plans):
    xs=[(r['seed'],r['focus'][i]) for r in fresh if 'adapted' in r['focus'][i]]
    if not xs:
        continue
    pairs=[(s,x['target'],x['adapted']) for s,x in xs]
    row(p['name'],sum(a['ready'] for s,a,b in pairs),sum(b['ready'] for s,a,b in pairs),
        sum(b['ready'] and b['win'] for s,a,b in pairs),sum(a['win'] for s,a,b in pairs),
        sum(b['win'] for s,a,b in pairs),difference((s,a['win'],b['win']) for s,a,b in pairs))
put()
put('## 实际转型与三选一')
put()
put('第二幕按界面顺序分别开局，固定第三幕留任时比较第二幕选择。第三幕开始前按同一入口逐项分叉。第三幕转型收益相对该行留任。未进第三幕算三条路径都未通关。')
table('批次及第二幕选项 | 到第三幕 | 留任通关 | 转第二项 | 救回/反向 | 净差和区间 | 转第三项 | 救回/反向 | 净差和区间')
for name,group in [('首批',orig),('复验',fresh)]:
    for i in range(3):
        grid=[(r['seed'],[b['win'] for b in r['paths'][i]['branches']]) for r in group]
        wins=[sum(bool(bs) and bs[j] for _,bs in grid) for j in range(3)]
        def compare(j):
            return difference((s,bs[0],bs[j]) for s,bs in grid if bs)
        row(name+str(i+1),sum(bool(bs) for _,bs in grid),wins[0],wins[1],compare(1),wins[2],compare(2))
put()
put('净差仅在抵达相应第三幕分叉的地图上估计。下表始终留任，以第二幕首项为基准，按第二幕全部进入者估计。')
table('批次 | 第二幕分支 | 可比较 | 救回/反向 | 净差和区间')
for name,group in [('首批',orig),('复验',fresh)]:
    for i in [1,2]:
        def stay(r,j):
            bs=r['paths'][j]['branches']
            return bool(bs and bs[0]['win'])
        row(name,i+1,len(group),difference((r['seed'],stay(r,0),stay(r,i)) for r in group))
put()
put('## 事后知道全部结果时还可救回多少局')
put()
put('每局只计一次。左侧只看第二幕首项且已到第三幕的局，右侧看全部第二幕入口。后两列为事后信息上限。')
table('批次 | 已进第三幕 | 留任独赢 | 留任未胜而至少一种转型赢 | 九路任一能赢 | 相对首项留任多赢')
for name,group in [('首批',orig),('复验',fresh)]:
    third=[[b['win'] for b in r['paths'][0]['branches']] for r in group if r['paths'][0]['branches']]
    any_win=sum(any(b['win'] for a in r['paths'] for b in a['branches']) for r in group)
    row(name,len(third),sum(w[0] and not any(w[1:]) for w in third),sum(not w[0] and any(w[1:]) for w in third),
        fraction(any_win,len(group)),any_win-sum(w[0] for w in third))
put()
put('## 同一商店，三金留人或接班')
put()
put('默认战法首项、第三幕留任。选首个合格老兵与首个同价接班人。暂缓组沿用普通经营，可自然卖掉或升星。授勋后也允许换人，结果衡量当下决定及后续反应。')
table('批次 | 选择 | 样本 | 眼前胜 | 通关 | 相对暂缓救回/反向 | 净差和区间')
for name,group in [('首批',orig),('复验',fresh)]:
    xs=[(r['seed'],r['honor']['paths']) for r in group if r.get('honor')]
    for j,label in enumerate(['暂缓','升三星','换二星']):
        row(name,label,len(xs),sum(b[j]['first'] for _,b in xs),sum(b[j]['win'] for _,b in xs),
            difference((s,b[0]['win'],b[j]['win']) for s,b in xs))
put()
put('## 灵狼留格与满阵')
put()
wolves=data('wolf')
check(not used & {w['seed'] for w in wolves} and len({(w['seed'],w['h']) for w in wolves})==len(wolves),'灵狼串样')
put('180 张新图共 540 局，每局只取第一次可操作且名单满足条件的战斗。满阵按开战前占格判定，吞噬、放逐等仍可在结算中腾格。按单战而非通关计算。')
table('阶段 | 有效地图 | 可比战斗 | 满阵胜 | 留格胜 | 满阵信号 | 留格信号 | 救回/反向 | 净差和区间')
for act,name in [(1,'第二幕'),(2,'第三幕'),(0,'全部')]:
    xs=[w for w in wolves if not act or w['act']==act]
    row(name,len({w['seed'] for w in xs}),len(xs),sum(w['full']['win'] for w in xs),sum(w['room']['win'] for w in xs),
        sum(w['full']['signal'] for w in xs),sum(w['room']['signal'] for w in xs),difference((w['seed'],w['full']['win'],w['room']['win']) for w in xs))
put()
put('## 复现实例')
put()
put('映射到 part0 至 part3 的逐局数据，用地图种子与指挥官索引定位。每类取文件顺序遇到的第一个样本。')
table('场景 | 种子 | 指挥官 | 第二幕首项的第三幕结果（留任/第二项/第三项）')
for title,bits in [('留任独赢','100'),('第二项独赢','010'),('第三项独赢','001'),('三项都输','000')]:
    for r in orig:
        if ''.join(str(int(b['win'])) for b in r['paths'][0]['branches'])==bits:
            row(title,r['seed'],r['h'],' / '.join(b['drill']+('胜' if b['win'] else '败') for b in r['paths'][0]['branches']))
            break
save('远征成长与转型实测.md')

if '--verify' in sys.argv:
    archive = json.loads((ROOT.parent / 'docs/远征审核指纹.json').read_text())
    for name, expected in archive['files'].items():
        actual = hashlib.sha256((folder / (name + '.json')).read_bytes()).hexdigest()
        check(actual == expected, '逐局数据漂移 ' + name)
    print('归档表格与逐局指纹一致')
