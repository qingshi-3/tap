"""Aggregate fixed-combat runs. No libraries required. Run from repository root."""
import csv,json,statistics,collections,subprocess,math,shutil,os
from pathlib import Path
src=Path(os.getenv('OUT','scratch/fixed'))
out=Path('sim/reports/固定构筑与替代性')
out.mkdir(exist_ok=True,parents=True)
def read(k):
 with open(src/(k+'.jsonl')) as f:
  for l in f:yield json.loads(l)
A=json.loads((src/'inputs.json').read_text());S=A['snapshots']
names=json.loads(subprocess.check_output(['node','-e',"""const D=require('./sim/lib/loadGame').loadGame().D;
console.log(JSON.stringify(Object.fromEntries([...Object.values(D.ALL_HERO_MAP),...D.RELICS,...D.INSCRIPTIONS,...Object.values(D.ENEMY_TRAITS)].map(x=>[x.id,x.shortName||x.short||x.name]))))"""]))
def label(k):return names.get(k,k or '')
routes=['剧毒','护盾','极寒','换牌','留手','献祭','燃血','奇运','金币雨','冰毒','盾阵再动']
tiers=['散装','初配','中配','高配','完整候选']
policy=['顺序出牌','攻防择牌','按联动排阵','有限搜索']
def mean(x):return round(statistics.mean(x),3)if x else None
def stats(v):
 wins=[x for x in v if x[0]]
 return [len(v),len(wins),round(100*len(wins)/len(v),2),mean([x[1]for x in wins]),mean([x[2]for x in wins]),mean([x[3] for x in v if not x[0]]),mean([x[4]for x in v]),mean([x[1]if x[0]else 17 for x in v])]
def csvfile(name,header,rows):
 with (out/(name+'.csv')).open('w',encoding='utf-8-sig',newline='')as f:
  wr=csv.writer(f);wr.writerow(header);wr.writerows(rows)
def base(i,w):return S[f'{i}_{w}_4_base']
def item(i,slot):
 p=base(i,8)['P'];j=int(slot[1])
 if slot[0]=='m':return label(p['units'][p['inscriptions'][j][0]])+'·'+label(p['inscriptions'][j][1])
 return label(p['units' if slot[0]=='u' else 'relics'][j])
def changes(i,x):
 return '、'.join(item(i,slot)+' → '+label(id)for slot,id in x) or '原套'
def preview(x):
 r=x['r']
 return dict(cost=x['cost'],hero=r['hero']['name'],evo=[a['name']for a in r['heroEvolutions']],gold=r['gold'],hp=r['squadHp'],rain=r.get('rainLevel',0),
  units=[[u['shortName'],u['baseAtk'],u['atk'],label(u.get('weaponRune')),label(u.get('soulSeal')),u.get('baseLv',''),u.get('fx',{})]for u in r['roster']],
  relics=[[a['shortName'],a['short'],a.get('state',{})]for a in r['relics']])
samples={k:preview(x) for k,x in S.items()if x['v']=='base'}
assert len(samples)==165
A['spec']=json.loads(subprocess.check_output(['node','-e', "console.log(JSON.stringify(require('./sim/lib/fixed-combat.cjs').spec))"]))
(out/'全部快照.json').write_text(json.dumps(A,ensure_ascii=False,separators=(',',':')))
counts=collections.Counter()
M={};V={};full={};swaps=[];encounters=[];seen=set()
for name in ['matrix','swap','ai']:
 for row in read(name):
  z,k,lv,m,v=[row[x]for x in ['z','k','lv','mode','data']];x=S[z];i,w,t=x['i'],x['w'],x['t']
  key=(name,z,k,lv,m);assert key not in seen;seen.add(key)
  counts[name]+=len(v);foe=A['foes'][str(w)][i][k]
  if name=='swap':
   if x['v']=='base':assert v==full[z,k,lv][:len(v)]
   V.setdefault((z,lv),{})[k]=v;continue
  if m==2 and t==4:full[z,k,lv]=v
  M.setdefault(f'{i}_{w}_{t}_{lv}_{m}',{})[k]=v
  encounters.append([routes[i],w,lv,tiers[t],policy[m],foe['name'],'、'.join(map(label,foe['traits']))]+stats(v))
assert counts['matrix']==432960 and counts['ai']==5280
assert len(V)==2*sum(x['t']==4 and x['w']!=3 for x in S.values())
cols='场次 胜场 胜率% 胜局平均回合 胜局余血 败局敌方余血 敌方出伤次数 失败记17的平均回合'.split()
csvfile('逐首领实测','方向 章 进阶 预设 玩法 首领 特性'.split()+cols,sorted(encounters))
def flat(y):
 assert len(y)==8
 return [x for j in range(8)for x in y[j]]
def paired(b,y):
 assert len(b)==len(y)
 return [sum(x[0]>o[0]for x,o in zip(b,y)),sum(x[0]<o[0]for x,o in zip(b,y))]
for (z,lv),v in V.items():
 x=S[z];i,w=x['i'],x['w']
 b=flat(V[f'{i}_{w}_4_base',lv]);y=flat(v)
 changeset=[(k[0]+str(j),id) for k,j,id in x.get('changes',[])]
 # Slot labels do not vary across chapters 6 and 8.
 swaps.append([routes[i],w,lv,z,changes(i,changeset),stats(b)[2]]+stats(y)+paired(b,y))
csvfile('定向单换与双换','方向 章 进阶 快照 替换 原胜率%'.split()+cols+['胜转败','败转胜'],sorted(swaps))
table={k:[stats(flat(y))]+[stats(y[j]) for j in range(8)] for k,y in M.items()}
audit={};confirm={}
for name in ('screen','confirm'):
 lst=list(read(name));ref={x['i']:sum(x['out'],[])for x in lst if not x['changes']}
 assert len(ref)==11 and len(lst)==len({(x['i'],x['label'])for x in lst})
 rows=[]
 for x in lst:
  i=x['i'];b=ref[i];v=sum(x['out'],[]);counts[name]+=len(v)
  assert len(v)==x['n'] and x['wins']==sum(y[0]for y in v)
  ch=changes(i,x['changes']);s=stats(v);a=stats(b)
  d=round(s[2]-a[2],2);dt=round(s[7]-a[7],3)
  ok=d>=-5 and dt<=0.5
  rows.append([routes[i],x['label'],ch,x['cost']]+s+[d,dt]+paired(b,v)+[int(ok)])
  if name=='confirm':
   confirm.setdefault(i,[]).append([x['label'],ch,s[2],s[3],s[7],d,dt,int(ok),*paired(b,v)])
  elif x['changes']:
   c=audit.setdefault(i,[0,0,0]);c['urm'.index(x['label'][0])]+=1
 csvfile('全池单换初筛' if name=='screen'else '独立抽牌复测','方向 位置 换件 估算费用'.split()+cols+['相差百分点','平均回合差含失败','胜转败','败转胜','保留表现'],sorted(rows))
order=[];joint={};variants=[]
for x in read('order'):
 i=x['i'];w=x['w'];u=base(i,w)['P']['units']
 order.append([routes[i],w,'、'.join(label(u[int(j)])for j in x['order']),x['n'],x['wins'],round(x['wins']*100/x['n'],2),round(x['turns']/x['n'],3)])
 counts['order']+=x['n']
assert len(order)==60
csvfile('站位对照','流派 章 一号至三号优先队员 场次 胜场 胜率% 含失败的平均回合'.split(),sorted(order))
for x in read('joint'):
 i=x['i'];p=x['P'];s=x['mask'];keep=[label(u)for j,u in enumerate(p['units']+p['relics']) if s&(1<<j)]
 wr=round(x['wins']*100/x['n'],2);tempo=round(x['time']/x['n'],3)
 counts['joint']+=x['n']
 if x['hold']:joint.setdefault(i,[]).append([x['kept'],'、'.join(keep)or'全部换掉',wr,tempo,x['wins']])
 variants.append([routes[i],s,'复测'if x['hold']else'初筛',x['kept'],'、'.join(keep),'、'.join(map(label,p['units'])),'、'.join(map(label,p['relics'])),','.join(map(str,x['atk'])),x['n'],x['wins'],wr,tempo])
assert len(joint)==11 and all(any(x[0]==8 for x in y) for y in joint.values())
csvfile('多件同时替换','方向 组合编号 阶段 保留数 保留原件 招募单位 秘宝 全队卡面攻击 场次 胜场 胜率% 含失败的平均回合'.split(),sorted(variants))
growth=[]
for a in read('growth'):
 i=a['i'];counts['growth']+=a['n']
 growth.append([routes[i],a['depth'],changes(i,[(a['slot'],a['id'])]) if a['updated'] else '原套',','.join(map(str,a['atk'])),a['n'],a['wins'],round(a['wins']*100/a['n'],2)])
assert len(growth)==66
csvfile('前期养成敏感性',['方向','前战取样回合上限','配置','三名招募队员攻击','场次','胜场','胜率%'],sorted(growth))
blade=[]
for a in read('blade'):
 counts['blade']+=a['n']
 blade.append([label(a['id']),'战狂印' if a['seal'] else '弃策印','无前期成长' if a['late'] else '早期养成',a['atk'],a['wins'],round(a['wins']*100/a['n'],2)])
assert len(blade)==8
csvfile('浮空舞刃对照',['单位','魂印','成长','战前攻击','胜场共320','胜率%'],blade)
plain=[];remove=[]
for a in read('plain'):
 counts['plain']+=a['n']
 i=a['i']
 keep='、'.join(map(label,a['keep']))
 if a['before'] is None:
  remove.append([routes[i],keep,a['wins'],a['wins']/4])
  continue
 plain.append([routes[i],a['kept'],keep,','.join(map(str,a['atk'])),a['before'],a['wins'],a['before']/4,a['wins']/4])
assert len(plain)==15
csvfile('四件再拆一件',['方向','保留三件','胜场共400','胜率%'],remove)
csvfile('去除全部铭文复测','方向 保留原件数 保留原件 无铭文三人攻击 有铭文胜场 无铭文胜场 有铭文胜率% 无铭文胜率%'.split(),plain)
three=[]
for a in read('three'):
 counts['three']+=a['n']
 three.append(['复测' if a['hold']else '初筛',item(3,a['slot']) if a['id'] else '保留原组',label(a['id']) if a['id']else '—',a['n'],a['wins'],round(100*a['wins']/a['n'],2)])
three.sort(key=lambda a:(-a[3],a[1],-a[4]))
assert sum(x[3]==400 for x in three)==10
csvfile('换牌三件核心复核','阶段 原组件 新组件 总场数 胜场 胜率%'.split(),three)
print(counts,sum(counts.values()))
for i in range(11):
 y=confirm[i];b=next(x for x in y if x[0]=='base');single=[x for x in y if '-'in x[0] and not x[0].startswith('m')];assert len(single)==16
 hard=[item(i,k)for k in sorted(set(x[0][:2] for x in single))if not any(x[7]for x in single if x[0].startswith(k))]
 print(routes[i],*[table[f'{i}_8_{t}_5_2'][0][2]for t in range(5)],'复测',b[2:4],sum(x[7]for x in single),hard,'双换',sum(x[7]for x in y if '+' in x[0]),'/',sum('+'in x[0]for x in y))
foes={w:[[[f['name'],' · '.join(map(label,f['traits']))]for f in q]for q in arr]for w,arr in A['foes'].items()}
payload=dict(three=three,remove=remove,plain=plain,blade=blade,growth=growth,joint=joint,names=routes,spec=A['spec'],foes=foes,table=table,counts=counts,samples=samples,confirm=confirm,audit=audit,policy=policy,tiers=tiers)
(src/'summary.json').write_text(json.dumps(payload,ensure_ascii=False))
template=Path('sim/lib/fixed-view.html')
if template.exists():(out/'构筑实测.html').write_text(template.read_text().replace('/*DATA*/',json.dumps(payload,ensure_ascii=False,separators=(',',':'))))
