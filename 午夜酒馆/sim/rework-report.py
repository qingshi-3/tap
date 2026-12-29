"""Render the paired study as an offline interactive report and full CSV."""
import sys,json,csv,collections,statistics
from pathlib import Path
path=Path('scratch/rework')
out=Path('sim/reports/主线敌人改版')
out.mkdir(parents=True,exist_ok=True)
def read(mode):
 return [json.loads(line) for line in (path/(mode+'.jsonl')).open()]
data={}
for name,n in [('current',4608),('main',4608),('field',2592),('growth',1152),('market',0),('validate',3456),('isolate',192)]:
 if '--preview' in sys.argv and not (path/(name+'.jsonl')).exists():data[name]=[];continue
 rows=read(name)
 rows.sort(key=lambda x:(x['w'],x['lv'],x['i'],x['rank'],x['kind'],x['enemy'],x['deal']))
 if '--preview' not in sys.argv:
  if n:assert len(rows)==n,(name,len(rows))
  assert all(r['gold']>=0 and len(r['relics'])<=5 and r['a']['win'] in (0,1) and r['b']['win'] in (0,1) for r in rows)
 data[name]=rows
def key(x):return (x['w'],x['lv'],x['i'],x['rank'])
def groups(rows,getkey):
 d=collections.defaultdict(list)
 for r in rows:d[getkey(r)].append(r)
 return d
if '--preview' not in sys.argv:
 for mode in ['current','main']:
  for v in groups(data[mode],lambda r:(r['w'],r['lv'],r['i'],r['g'])).values():
   assert len(set(q['enemy'] for q in v))==8
   assert len(v)==(16 if v[0]['g']=='常规' else 8)
 for v in groups(data['validate'],key).values():
  assert len(v)==16 and len(set(r['enemy'] for r in v))==8
  for q in groups(v,lambda r:r['deal']).values():
   assert len(q)==2 and q[0]['enemy']==q[1]['enemy'] and q[0]['traits']==q[1]['traits']
 by={key(r):r for r in data['main']}
 for r in data['growth']:
  other=by[key(r)]
  assert all(r[k]==other[k] for k in ('seed','deal','enemy','traits','units','relics','spent'))
 shops=groups(data['market'],key)
 assert len(shops)==216
 for v in shops.values():assert len(set(x['spent']+x['gold'] for x in v))==1
names={'isolate':'八章同价换宝','current':'现有开局','main':'选卡草案','growth':'选卡加成长','market':'同店初筛','validate':'异敌复测','field':'前哨与精英'}
kinds={'boss':'首领','post':'普通前哨','elite':'精英','choice':'候选采购','default':'常用采购','shop':'采购试战'}
with (out/'逐场构筑与结果.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f);w.writerow('测试项 关卡类型 进阶 章 方向 采购档 采购种子 战斗种子 敌人 词缀 购买选择 累计净支出 余额 牌组 秘宝 原胜 新胜 原余血 新余血 原回合 新回合 原敌人余血 新敌人余血'.split())
 for k,rows in data.items():
  for x in rows:
   w.writerow([names[k],kinds[x['kind']],x['lv'],x['w'],x['team'],x['g'],x['seed'],x['deal'],x['enemy'],'、'.join(x['traits']),x['label'],x['spent'],x['gold'],'、'.join(x['units']),'、'.join(x['relics'])]+[x[ab][p] for p in ('win','hp','round','left') for ab in 'ab'])
def row(r):
 return [r[k]for k in ('w','lv','team','g','enemy','kind')]+[r[ab][k]for k in ('win','hp','round')for ab in 'ab']+[r['spent'],len(r['units']),len(r['relics'])]
compact={m:[row(x)for x in rows]for m,rows in data.items() if m not in ('market','validate','isolate')}
examples=[]
for key0,rows in groups(data['validate'],key).items():
 variants=[]
 for mode in ['default','choice']:
  cases=[x for x in rows if x['kind']==mode]
  if not cases:break
  x=cases[0]
  variants.append([x['label'],x['spent'],x['gold'],x['units'],x['relics'],sum(r['b']['win']for r in cases),[r['enemy']for r in cases if r['b']['win']]])
 if len(variants)==2:examples.append([x['w'],x['lv'],x['team'],x['g'],x['seed'],*variants])
compact['examples']=examples
compact['isolate']=[]
for label,rows in groups(data['isolate'],lambda x:x['label']).items():
 compact['isolate'].append([label,len(rows),sum(r['a']['win'] for r in rows),sum(r['b']['win'] for r in rows)])
if '--preview' not in sys.argv:
 assert len(compact['isolate'])==2
 for r in groups(data['isolate'],lambda x:x['deal']).values():
  assert len(r)==2 and all(r[0][k]==r[1][k] for k in ['gold','units','spent','traits','enemy','seed'])
  assert r[0]['relics'][:-1]==r[1]['relics'][:-1]
compact['count']=sum(map(len,data.values()))*2
compact['market']=len(data['market'])
s=Path('sim/lib/rework-report.html').read_text().replace('__STUDY__',json.dumps(compact,separators=(',',':'),ensure_ascii=False).replace('</','<\\/'))
(out/'首领与构筑实测.html').write_text(s)
print(compact['count'],compact['market'],len(examples))
for n in ['current','main','growth']:
 for lv in [0,5]:
  for w in [5,6,7,8]:
   a=[x for x in data[n] if x['w']==w and x['lv']==lv and x['g']=='常规']
   print(n,lv,w,len(a),sum(x['a']['win'] for x in a),sum(x['b']['win'] for x in a))
