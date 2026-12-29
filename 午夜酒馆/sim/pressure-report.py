"""Convert single-encounter probes into auditable aggregate and strike-level evidence."""
import csv,json,statistics as st
from pathlib import Path
out=Path('sim/reports/威压与养成')
out.mkdir(parents=True,exist_ok=True)
def read(s,n):
 a=[json.loads(l) for l in open('scratch/pressure'+s+'/results.jsonl')]
 assert len(a)==n
 return sorted(a,key=lambda d:(d['w'],d['lv'],d['i'],d['rank']))
a,b,r=read('',864),read('-long',288),read('-replay',576)
def key(d):return (d['w'],d['seed'],d['lv'])
base={key(d):d for d in a}
for x in b:assert base[key(x)]['measures']['untrained']==x['measures']['untrained']
for x in a+b:
 for h in x['hit']: assert abs(h[2]-h[3]-x['pen']*h[4])<0.00001
def wins(xs,k):return sum(x['measures'][k]['win'] for x in xs)
def result(xs,k):return f'{wins(xs,k)}/{len(xs)}'
def col(x):return [x['w'],x['lv'],x['team'],x['g'],x['seed'],x['name'],'、'.join(x['traits'])]
head='章 进阶 路线 采购档 种子 首领 特性'.split()
with (out/'分组单战.csv').open('w',encoding='utf-8-sig',newline='')as f:
 writer=csv.writer(f); writer.writerow(['场景']+head+['前序取样回合上限','出手规则','胜','余血','敌人余血','回合','队员（购物后→追加成长）','秘宝'])
 for name,xs in [('威压',a),('成长敏感性',b),('上轮复核',r)]:
  for x in xs:
   for k,v in x['measures'].items():
    writer.writerow(['第三章人工对照' if x['w']==3 else name]+col(x)+[x['depth'],dict(fixed='固定值',off='关威压',card='卡面20%上限50%',total='出手15%上限45%',untrained='未补战斗成长的固定值')[k],v['win'],v['hp'],v['left'],v['round'],'、'.join(f'{h[0]} {h[1]}→{h[2]}' for h in x['deck']),'、'.join(x['relics'])])
with (out/'固定威压逐次出手.csv').open('w',encoding='utf-8-sig',newline='')as f:
 writer=csv.writer(f);writer.writerow(head+['回合','单位','当时卡面','扣前攻','扣后攻','层数','倍率','相对扣幅'])
 for x in a:
  if x['w']<4:continue
  for u,atk,raw,after,n,m,turn in x['hit']:
   writer.writerow(col(x)+[turn,u,atk,raw,after,n,m,f'{(raw-after)/raw:.2%}'if raw else ''])
t=['# 威压对不同成长阶段的影响','','## 第一步　复现原来的 576 场','','现有开局、常规档。同一采购记录、首领、词缀与洗牌种子，原版 576 场的胜负、回合和双方余血全部逐场复现。两列都用上轮本地新版的固定威压。后列另加入战斗触发的养成。','','| 章 | 进阶 | 上轮胜场 | 加成长后 | 胜负改变 |','|---|---|---|---|---|']
for w in (5,8):
 for lv in (0,5):
  X=[x for x in r if x['w']==w and x['lv']==lv]
  t.append(f"| {w} | {lv} | {result(X,'untrained')} | {result(X,'fixed')} | {sum(x['measures']['fixed']['win']!=x['measures']['untrained']['win'] for x in X)} |")
t+=['','## 第二步　只换威压规则','','第 4 至 6 章固定绯鞭女王，第 7 至 8 章固定天陨暴君，每章常规档 72 组。留手减攻次数由两位首领各自的规则决定。下表只取固定值方案中恰好一层威压的队员出手，不计飞刀和主将攻击。出手攻击包含战内固定加攻，处在倍率、闪避、跟斩保底和护甲结算之前。百分比为固定扣值除以相应中位数。','','| 章 | 单层出手数 | 扣前攻击中位数 | 一层扣攻 | 相对扣幅 | 每队最高卡面攻击中位数（追加成长前→后） |','|---|---|---|---|---|---|']
for w in range(4,9):
 X=[x for x in a if x['w']==w and x['g']=='常规']
 H=[h[2]for x in X for h in x['hit'] if h[4]==1];pen=X[0]['pen']
 t.append(f"| {w} | {len(H)} | {st.median(H):g} | {pen} | {pen/st.median(H):.1%} | "+' → '.join(str(st.median(max(y[j]for y in x['deck']) for x in X)) for j in (1,2))+' |')
t+=['','## 第三步　同场对照胜场','','每层按触发时卡面攻击扣 20% 的方案封顶 50%，按本次出手攻击扣 15% 的方案封顶 45%。两种方案都只影响被威压标记的队员。保留毒跳等独立伤害。第三章无这两位首领，人工附加威压的参考组已从下表剔除。','','| 范围 | 组数 | 关闭 | 固定 | 卡面比例 | 出手比例 |','|---|---|---|---|---|---|']
for name,xs in [('常规档',a),('三档',a),('第 5、8 章常规档，每次最多 3 回合',a),('第 5、8 章常规档，每次最多 5 回合',b)]:
 X=[x for x in xs if x['w']>=4 and (name=='三档'or x['g']=='常规') and ('每次'not in name or x['w']in [5,8])]
 t.append('| '+name+' | '+str(len(X))+' | '+' | '.join(str(wins(X,k)) for k in ['off','fixed','card','total'])+' |')
t+=['','## 测试假设','','按每个阶段已有的队员、秘宝和铭文，独立抽取各次入店前阵容的前 3 回合，战斗提前结束时截止。只把战斗中实际触发的永久攻、队员和秘宝计数增量带入后续快照。金币、血量、牌组以对应商店快照为准，战斗不筛选幸存者。未还原玩家精确操作、历次实际回合、额外产金和所有跨战主将状态。第 5、8 章另以 5 回合上限对照。每组对照用相同的战斗种子，养成改变最高攻队员时，抢夺目标会跟着变化。','','固定值、卡面比例、出手比例均在本地独立测试环境运行。逐次出手记录取固定值方案，扣前攻由同一次出手加回已扣数值，按当前结算状态衡量直接影响。出手表不能直接推算整场胜负，完整胜场以重新作战的结果为准。','','## 复跑','','先生成上轮 current 采购样本，再从项目目录执行。','','```sh','node sim/stage-pressure.cjs','TURNS=5 WAVES=5,8 node sim/stage-pressure.cjs scratch/pressure-long','REPLAY=1 WAVES=5,8 node sim/stage-pressure.cjs scratch/pressure-replay','python3 sim/pressure-report.py','```']
(out/'威压复核.md').write_text('\n'.join(t)+'\n')
