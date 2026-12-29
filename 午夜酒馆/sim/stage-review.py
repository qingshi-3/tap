"""Build a local, offline review after stage-combos, stage-enemies, stage-fields."""
import json,csv,collections,statistics as stats,sys,html
from pathlib import Path
out=Path('sim/reports/敌人机制复核')
out.mkdir(exist_ok=True,parents=True)
def read(p):
 return [json.loads(l) for l in open('scratch/stage-'+p+'/data.jsonl')]
C,E,F,V,S=map(read,['combos','enemies','fields','confirm','snake'])
if '--partial' not in sys.argv:
 assert (len(C),len(E),len(F),len(V))==(360,3024,432,6),(len(C),len(E),len(F),len(V))
assert len(S)==144
assert all(d['variants'] and all(len(v['results'])==d['n'] for v in d['variants']) for d in C+V)
assert all(len(set((v.get('sale'),v['left']) for v in d['variants']))==1 for d in V)
assert len(set(d['id'] for d in E))==24
assert all(len(d['kits'])==4 for d in F)
assert len({(d['i'],d['lv'],d['shop'],d['rank']) for d in C})==len(C)
def group(data,fn):
 a=collections.defaultdict(list)
 for x in data:a[fn(x)].append(x)
 return a
def csvout(name,rows):
 with open(out/(name+'.csv'),'w',newline='',encoding='utf-8-sig') as f:csv.writer(f).writerows(rows)
def text(v):
 return html.escape(str(v))
def mean(x):return stats.mean(x)
def rate(x):return f'{mean(x)*100:.1f}%'
def diff(x):return f'{mean(x)*100:+.1f}'
def fmt(x):return f'{mean(x):+.1f}'
def table(head,rows):
 return '<div class="t"><table><thead><tr>'+''.join('<th>'+text(c)+'</th>' for c in head.split())+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+text(c)+'</td>' for c in r)+'</tr>' for r in rows)+'</tbody></table></div>'
def title(s,body):
 return '<h2>'+s+'</h2><p>'+body+'</p>'
def wins(v):return sum(y[0] for y in v['results'])
def tier(l):return '进阶 5' if l else '标准'
def place(x):return str(x['w'])+(' 首领' if x['shop']%2 else ' 前哨')
def export(d,v):
 return [d['team'],tier(d['lv']),d['band'],place(d),d['seed'],d['enemy'],' / '.join(d['traits']),' / '.join(d['deck']),' / '.join(d['relics']),d['wallet'],v.get('sale',''),v['refund'],v.get('u',''),'/'.join(v['mark']),d.get('pack',{}).get('cost',0) if v.get('u') else 0,v.get('g',''),next((g['cost'] for g in d['goods'] if g['id']==v.get('gid')),0),v['left'],wins(v),d['n'],round(mean(y[1] for y in v['results']),2),round(mean(y[2] for y in v['results']),2)]
csvout('同店搭配',[['路线','难度','进店档','章与敌种','采购种子','敌人','词缀','已有队员','已有秘宝','进店金币','出售','收入','选队员','附带铭文','招募包价','买入秘宝','秘宝价格','余金','胜场','抽牌次数','平均余血','平均回合']]+[export(d,v) for d in sorted(C+V,key=lambda x:(x['n'],x['shop'],x['lv'],x['i'],x['rank'])) for v in d['variants']])
actions=dict(zip('heavy multi chargehit drain sweep mark burn disarm curse rob oppress lock3 mirror seal siege shield thorns rage weak channel charge prep'.split(),'重击 连斩 蓄力斩 吸血斩 横扫 点名斩 焚手 缴械 诅咒 抢夺 威压 封位 扰阵 禁换 围堵 魔盾 反刺 蓄怒 破绽 读条 蓄力 蓄势'.split()))
def impact(a,k):
 b=[x['res']['base'] for x in a];c=[x['res'][k] for x in a]
 return [len(a),sum(x['win'] for x in b),sum(x['win'] for x in c),sum(x['win']<y['win'] for x,y in zip(b,c)),sum(x['win']>y['win'] for x,y in zip(b,c)),diff(y['win']-x['win'] for x,y in zip(b,c)),fmt(y['hp']-x['hp'] for x,y in zip(b,c))]
def overview(rows):
 op=[d for d in rows if 'oppress' in d['res']]
 a=[]
 for (w,b),r in sorted(group(op,lambda x:(x['w'],x['enemy'])).items()):
  a.append([w,b,len(r),*[sum(x['res'][k]['win'] for x in r) for k in ['base','oppress','passiveOff','noBoth','shorter']]])
 regular=[x['res'] for x in op if x['rank'] in [35,45]]
 s=''
 if regular:
  s+=f'''<p><b>常规档单看</b>　{len(regular)} 组中，原样、主动空过、删主动回合分别胜 {sum(x['base']['win'] for x in regular)}、{sum(x['oppress']['win'] for x in regular)}、{sum(x['shorter']['win'] for x in regular)} 场。把主动换成空过有 {sum(x['base']['win']!=x['oppress']['win'] for x in regular)} 组胜负改变。下表包含全部三档。</p>'''
 s+=table('章 首领 对照组数 原样 主动空过 去被动 两者都关 删主动回合',a)
 b=[];c=[]
 for (w,name),r in sorted(group([x for x in rows if not x['j'] and x['w'] in [3,5,8]],lambda x:(x['w'],x['enemy'])).items()):
  cy=r[0]['cycle']
  eff=[]
  for k in dict.fromkeys(cy):
   if k in r[0]['res']:
    z=impact(r,k)
    eff.append(actions[k]+' '+z[-2])
    c.append([w,name,actions[k],*z])
  b.append([w,name,' → '.join(actions[k] for k in cy),rate(x['res']['base']['win'] for x in r),rate(x['res']['base']['win'] and not x['res']['base']['hits'] for x in r),'　'.join(eff)])
 s+=title('02　24 位首领','各取第 3、5、8 章。抢先击杀率为玩家在首领首次常规出伤结算前获胜的场次占比，反刺和破绽反击另算。末列为移除该技能后玩家胜率的变化，单位为百分点。正数越大，原技能造成的压力越大。')
 s+=table('章 首领 出招顺序 玩家胜率 抢先击杀率 移除技能后的变化',b)
 s+=title('03　哪些技能改变了输赢','保留出招顺序，把一个技能换成空过。连续读条整段关闭，蓄力和蓄力斩改为蓄势和重击。两种改法都保留首击时点。解围表示关闭技能后由败转胜，反向表示由胜转败，余血差按战败剩余零血计算。')
 s+=table('章 首领 关闭技能 场数 原胜 关后胜 解围 反向 胜率差（点） 余血差',c)
 return s,c
def elite(fields):
 kits='夺金海盗 照影师 熔甲巨人 守钟人 金盾禁卫 蜕鳞巨蛇 窃咒者 噬法魔 破城锤 追影剑主 幽火军团 丧钟祭司'.split()
 a=[]
 for k in range(12):
  y=[q for d in fields for q in d['kits'] if q['k']==k]
  if not y:continue
  a.append([kits[k],len(y),rate(q['stats'][0] for q in y),rate(q['base'][0] for q in y),diff(q['base'][0]-q['stats'][0] for q in y),fmt(q['base'][1]-q['stats'][1] for q in y),sum(q['base']!=q['stats'] for q in y)])
 return table('草案精英 组数 玩家胜率 改为重击后 胜率差（点） 余血差 结果变化组',a),a
posts=collections.defaultdict(list)
pattern=[0,4,1,3,0,0,2,1,2,4,4,7,9,1,5,8,3,2,8,7,6,8,9,3,5,8,2,4,7,1]
with open('scratch/stage-v2/results.jsonl') as f:
 for l in f:
  d=json.loads(l);a,b=d['rows'][:2]
  posts[pattern[b['index']]].append((d['t']['lv'],a['win'],b['win'],a['end'],b['end']))
def outposts(lv):
 rows=[]
 for k,name in enumerate('蓄势重击 围堵重击 蓄力斩 扰阵重击 蓄势点名 缴械重击 焚手重击 禁换重击 蓄势连斩 封位重击'.split()):
  r=[a for a in posts[k] if lv is None or lv==a[0]]
  if r:rows.append([name,len(r),rate(a[1] for a in r),rate(a[2] for a in r),diff(a[1]-a[2] for a in r),fmt(a[3]-a[4] for a in r)])
 return table('前哨草案 组数 现有胜率 草案胜率 压力增加（点） 余血少了多少',rows),rows
for w in [4,5,6,7,8]:
 z=[x for x in E if x['w']==w and 'oppress' in x['res']]
 if z:print('oppress',w,len(z),*[sum(x['res'][k]['win'] for x in z) for k in ['base','oppress','passiveOff','noBoth','shorter']])
print('totals',len(C),len(E),len(F),len(V))
print('bosses',*[a[:3]+a[-2:] for a in overview(E)[1] if a[0]==8])
print('elite',*[a[:1]+a[-3:] for a in elite(F)[1]])
print('post',*[a[:1]+a[-2:] for a in outposts(None)[1]])
for d in V:
 print(d['team'],d['seed'],d['lv'],[(v['u'],v['g'],wins(v)) for v in d['variants']])
def stores(data):
 a=[]
 for shop,ds in sorted(group(data,lambda d:d['shop']).items()):
  both=equal=0;counts=[]
  for d in ds:
   v=[v for v in d['variants'] if v.get('u') and v.get('g')]
   both+=int(bool(v));counts.append(len(v))
   groups=group(v,lambda x:(x.get('sale'),x['left']))
   equal+=int(any(len(set(y['gid'] for y in g))>=2 for g in groups.values()))
  a.append([place(ds[0]),len(ds),both,equal,sum(counts)])
 return table('章节与位置 店数 可买一包一宝 有同价秘宝可选 单位与秘宝组合数',a)
def examples(ds):
 s=''
 for d in sorted(ds,key=lambda d:(d['seed']!=20281275,d['seed'])):
  sale=d['verify']['sale'];cost=d['verify']['cost'];p=d['pack']['cost']
  a=group(d['variants'],lambda v:v['pos'])
  s+=f"""<h3>{d['team']} · {tier(d['lv'])} · 第 {place(d)} · {d['enemy']}</h3>
  <p>{d['band']}档　进店 {d['wallet']} 金　{('售出'+sale+' +'+str(d['variants'][0]['refund'])+' 金　') if sale else ''}招募 {p} 金　秘宝 {cost} 金　剩 {d['variants'][0]['left']} 金　采购种子 {d['seed']}<br>队员　{'、'.join(d['deck'])}<br>秘宝　{'、'.join(d['relics'])}</p>"""
  s+=table('选队员 '+' '.join(x['g'] for x in a[0]),[[r[0]['u']]+[str(wins(x))+' / 48' for x in r] for r in a.values()])
 return s
top="""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>敌人机制与商店搭配复核</title><style>
*{box-sizing:border-box}body{margin:0;background:#10151e;color:#e5e8ef;font:16px/1.7 system-ui,-apple-system,"PingFang SC",sans-serif}
main{max-width:1160px;margin:auto;padding:40px 4% 100px}h1{font-size:clamp(26px,4vw,42px);margin:8px 0}h2{margin:40px 0 8px;font-size:22px;color:#ffda97}
h3{font-size:18px;margin:26px 0 4px}b{color:#8adccc}p{color:#bdc7d7;margin:6px 0 15px;max-width:65em}.t{overflow:auto;border-radius:8px;border:1px solid #334256;margin:12px 0 20px}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums;font-size:14px;white-space:nowrap}
td,th{padding:9px 12px;text-align:right}td:first-child,th:first-child{text-align:left}th{background:#263248;color:#cfe2ed;font-weight:600}tr:nth-child(odd){background:#171f2d}tr:hover{background:#283547}
nav{display:flex;gap:10px;flex-wrap:wrap;margin-top:24px}a,button{color:#9ee5d2;font:inherit;text-decoration:none;padding:6px 12px;border:1px solid #364c5c;border-radius:6px;background:#162131;cursor:pointer}a:hover,button[aria-pressed=true]{background:#9ee5d2;color:#101520}
small{color:#9ee5d2}strong{color:#fff}#status{margin-top:10px}</style><main><small>秘宝传说：无尽之塔　/　战斗设计复核</small>
<h1>给首领一回合，它做了什么？</h1><p>本地独立单战　·　9 条构筑路线　·　3 档采购　·　标准与进阶 5</p>
<p><b>优先改威压和围堵。</b>主动威压放在出招表里，少量减攻换给玩家一整轮输出。满编队正常出牌就能避开围堵。两者都可整合进其他行动，保留玩家主动应对的机会。</p>
<p><b>留住有价值的反制。</b>把蓄力斩打到零伤可以是一次成功的破招。值得检查的是玩家是否需要留爆发、换牌或牺牲防守。封位、抢夺和魔盾可作为参照。</p>
<p><b>暂缓压平章节血量。</b>先核对同价可替代的组合和应对成本，分开处理商店没有合适选择、拿到组件仍难过关、成型后一路碾压三类情况。</p>
<nav><button aria-pressed="true" onclick="show(0)">两档合看</button><button onclick="show(1)">标准</button><button onclick="show(2)">进阶 5</button><a href="#post">普通前哨</a><a href="#elite">精英</a><a href="#market">同价搭配</a></nav>
<p id="status"></p><div id="display"></div>"""
sheets=[]
for lv in [None,0,5]:
 def sel(data):return [x for x in data if lv is None or x['lv']==lv]
 st=title('01　威压占用的回合','表中为玩家胜场数。原样与主动空过对比，看这次减攻有多大影响。主动空过与删主动回合对比，看延长整个循环的代价。去被动保留主动，两者都关仍保留空回合。天陨暴君固定带威压被动，绯鞭女王偶尔随机获得。')
 b,bc=overview(sel(E));st+=b
 st+='<div id="post">'+title('04　普通前哨 · 30 个敌人按 10 种出招分组','按同一采购、敌人、战斗种子配对，对比原先的蓄势重击与前哨草案。压力增加按原版玩家胜率减草案胜率计算。负数表示更容易过。每种动作分布在不同章节，请按行查看。')+outposts(lv)[0]+'</div>'
 st+='<div id="elite">'+title('05　精英草案 · 12 套机制','每种精英保留首条血量与基础攻击，对照组改为蓄势、重击交替。比较整套技能、节奏及复活的合计影响。结果变化组按胜负、双方余血、回合数任一变化计。夺金的跨战损失另计。')+elite(sel(F))[0]+'</div>'
 snake=[d['kits'][0] for d in sel(S)]
 st+='<h3>蜕鳞巨蛇 · 第 5 章</h3><p>保留相同血量和阵容。蜕皮在第 3 回合毒伤后才减毒，下一轮普攻类出手对巨蛇伤害提高 25%。连斩分四段，每段各自享受半份护盾。逐项关闭时其余条件保留，差值有重叠。</p>'
 st+=table('变体 组数 玩家胜场 平均余血',[[label,len(snake),sum(q[k][0] for q in snake),round(mean(q[k][1] for q in snake),1)] for k,label in [('stats','原草案'),('heavy','只改连斩为重击'),('noWeak','只去掉蜕皮易伤'),('noShed','只去掉减毒'),('noSkill','保留连斩，去掉减毒和易伤'),('base','仅蓄势和重击')]])
 st+='<div id="market">'+title('06　商店里实际买得到什么','按进店前采购情况分档。每店按价格选最便宜的一包招募包，逐一尝试包内各队员和当期各件秘宝。满栏时枚举卖掉哪件旧宝。组合数按店累计，包含不同出售选择。单买、保留金币的结果也在同店搭配 CSV 中。')+stores(sel(C))+'</div>'
 st+=title('07　同价组合 · 新种子复测','选取初筛差异较大的 6 个货架，换 48 组全新战斗种子复测。每个格子为所选队员搭配该秘宝的胜场。组内商店、原牌组、出售项、余金、敌人及词缀相同。案例用于比较具体组合，全部商店的分布见上表。')+examples(sel(V))
 sheets.append(st)
 if lv is None:
  csvout('首领技能',[['章','首领','关闭技能','组数','原版胜','关闭后胜','败转胜','胜转败','玩家胜率增加百分点','玩家平均余血增加']]+bc)
bottom="""<h2>测试口径</h2><p>各章独立开战，起始生命为上限的 80%。按章节结算收入和利息，首领预计速胜 2 金。按本地权重生成货架，上一战的永久成长、精英掉落、广告与复活未计。三档按购物记录里核心件与相关组件分位取样，偏缺、常规、顺手按 1∶2∶1 分配。分档只描述采购情况，强度由实际战斗衡量。</p>
<p>每位首领取 9 个方向，每方向每难度 4 套阵容，出牌由有限搜索策略决定。威压专项每套共测 4 组随机词缀与洗牌，组内完全配对。表 02 和 03 为保持各首领同样本量，只用第一组。关闭技能可能改变后续抽牌和出牌。样本少时优先看趋势与具体机制。</p>
<p>精英每方向每难度取 8 套，普通前哨沿用分章单战记录。普通前哨和精英使用本地设计草案，战斗胜率均为抵达该场后的模拟结果。前期采购沿用旧策略，换宝枚举仅覆盖目标店的一次买卖。</p></main>"""
script="""<script>const sheets="""+json.dumps(sheets,ensure_ascii=False)+""";function show(k){document.getElementById('display').innerHTML=sheets[k];document.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',i===k));document.getElementById('status').textContent='当前查看　'+['两档等权','标准','进阶 5'][k]}show(0)</script></html>"""
(out/'敌人和构筑对照.html').write_text(top+bottom+script)
