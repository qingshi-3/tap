from pathlib import Path
import csv,json,sys,collections
root=Path('scratch/final-balance')
out=Path('sim/reports/最终优化方案')
out.mkdir(exist_ok=True,parents=True)
live='--partial' in sys.argv
op={r['i']:r for r in json.loads((root/'opening.json').read_text())}
tasks={x['i']:x for j in range(8) for x in json.loads((root/f'{j}.json').read_text())}
seen=set()
stats=collections.defaultdict(lambda:[0,0,0,0,set()])
snapshots=[]
detail=[]
def pct(a):return f'{100*a[1]/a[0]:.1f}%' if a[0] else '—'
def add(key):
 a=stats[key]
 for j,v in enumerate([nt,nw,rd,fast]):a[j]+=v
 a[4].add(i)
def save(name,header,rows):
 if not live:
  with (out/(name+'.csv')).open('w',encoding='utf-8-sig',newline='') as f:
   wr=csv.writer(f);wr.writerow(header);wr.writerows(rows)
kinds={'boss':'首领','elite':'精英','post':'普通前哨'}
for j in range(8):
 for line in (root/f'{j}.jsonl').read_text().splitlines():
  if not line.endswith('}'):continue
  r=json.loads(line);i=r['i']
  assert i not in seen
  seen.add(i)
  main='main' in tasks[i]['labels']
  if main:
   r['rows']=op[i]['rows']+[x for x in r['rows'] if x[0]!=0]
   assert len(r['snaps'])==16
  tree={2*s['w']-2+int(s['stage']=='boss'):s for s in r['snaps']}
  for t,s in tree.items():
   assert s['main']==main
   if t:assert tasks[i]['shops'][t-1]['g']==s['g']
   units='、'.join(' '.join([u,str(atk),we or '',so or '',json.dumps(fx,ensure_ascii=False) if fx else '']).strip() for u,atk,we,so,fx in s['units'])
   rel='、'.join(n+(json.dumps(st,ensure_ascii=False) if st else '') for n,st in s['relics'])
   snapshots.append([i,main,s['w'],'首领前' if t%2 else '前哨前',s['h'],s['group'],'、'.join(s['tag']),s['g'],len(s['units']),units,rel,'、'.join(s['evo']),'/'.join(map(str,s['slots'].values()))])
  for pos,lv,k,name,nt,nw,rd,hp,fast in r['rows']:
   s=tree[pos];w=s['w']
   assert 0<=fast<=nw<=nt and rd>=nt
   detail.append([i,main,w,s['h'],s['group'],lv,kinds[k],name,nt,nw,rd,fast])
   if main:
    add(('全体',w,lv,kinds[k]))
    add(('逐敌',w,lv,kinds[k],name))
    if k=='boss':
     add(('配合',w,lv,s['group']))
     add(('主将',w,lv,s['h']))
   if k=='boss':
    for tag in s['tag']:add(('持有',w,lv,tag))
   add(('总计',))
if not live:
 assert seen==set(tasks)
 assert len(op)==96
 assert all(stats['全体',w,lv,'首领'][0]==1536 for lv in [0,5] for w in range(1,9))
 assert all(stats['全体',w,lv,'普通前哨'][0]==192 for lv in [0,5] for w in range(1,9))
 assert all(stats['全体',w,lv,'精英'][0]==384 for lv in [0,5] for w in range(2,9))
assert all(not any(l.endswith('完整三人五宝') for l in t['labels']) for t in tasks.values() if 'main' in t['labels'])
save('经营快照',['样本','主样本','章节','时点','主将','配合','定向取样标签','余额','人数','姓名 攻击 兵纹 魂印 计数','秘宝及计数','进化','一二三手等级'],snapshots)
save('战斗明细',['样本','主样本','章节','主将','配合','难度','类型','对手','场次','胜场','总回合','两回合内胜场'],detail)
save('分组结果',['统计范围','章节','难度','类别','敌人','阵容数','场次','胜场','胜率','平均回合','两回合内胜场'],[[*key[:4],key[4] if len(key)>4 else '',len(a[4]),a[0],a[1],pct(a),round(a[2]/a[0],2),a[3]] for key,a in sorted(stats.items()) if len(key)>1 and a[0]])
print('样本与总场次',len(seen),stats['总计',][0])
for w in range(1,9):print(w,' '.join(pct(stats['全体',w,lv,k]) for lv in (0,5) for k in ('普通前哨','精英','首领')))
for w in (6,8):
 for m in ('配合','持有'):
  for key,a in sorted(stats.items()):
   if key[:3]==(m,w,0):print(w,m,key[3],len(a[4]),pct(a),pct(stats[m,w,5,key[3]]))
if not live:
 print('已核对逐店余额、分母、补样及两档配对')
if live:sys.exit()
def table(labels,rows):
 return '\n'.join(['| '+' | '.join(map(str,row))+' |' for row in [labels,['---']*len(labels)]+list(rows)])
def show(t):return pct(t) if t[0] else '—'
def combo(w,lv,k):return show(stats['全体',w,lv,k])
stage=table(['章','普通','精英','首领','进阶 5 普通','进阶 5 精英','进阶 5 首领'],[[w]+[combo(w,lv,k) for lv in [0,5] for k in ['普通前哨','精英','首领']] for w in range(1,9)])
def line(title,w,k):
 a,b=[stats[title,w,lv,k] for lv in (0,5)]
 return [len(a[4]),show(a),show(b)]
tags=['剧毒','冰盾','冻结','换牌','留手','献祭','燃血','奇运','追击','高攻再动','盾阵再动','冰毒','毒刀','冰刀','换牌三件','换牌加星链','剧毒四件','冰毒五件','燃血六件','完整三人五宝']
routes=table(['所持组件','六章阵容','标准','进阶 5','八章阵容','标准','进阶 5'],[[t,*line('持有',6,t),*line('持有',8,t)] for t in tags])
levels=table(['搭配情况','六章阵容','标准','进阶 5','八章阵容','标准','进阶 5'],[[t,*line('配合',6,t),*line('配合',8,t)] for t in ['零散','三件配合','基本联动','指定核心']])
def opponent(w,name,lv):return show(stats['逐敌',w,lv,'首领',name])
enemies=table(['首领','章节','标准','进阶 5'],[[name,w,opponent(w,name,0),opponent(w,name,5)] for w in [3,6,8] for name in sorted(k[4] for k in stats if k[:4]==('逐敌',w,0,'首领'))])
info={'stage':stage,'routes':routes,'levels':levels,'enemies':enemies,'all':f"{stats['总计',][0]:,}"}
for w in [3,6,8]:
 for lv in [0,5]:
  for k in ['首领','普通前哨','精英']:info[k+str(w)+str(lv)]=combo(w,lv,k)
for k in ['完整三人五宝','换牌三件','换牌加星链','剧毒四件','基本联动']:
 info[k]=line('配合' if k=='基本联动' else '持有',8,k)[-1]
template=Path('sim/lib/final-plan.md').read_text()
(out/'优化定稿.md').write_text(template.format_map(info))
