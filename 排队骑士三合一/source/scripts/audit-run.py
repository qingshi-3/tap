"""在独立临时目录复跑 V3.5 审核。默认只执行快速检查，--full 比对全部归档。"""
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
os.chdir(root)
vite = str(root / 'node_modules/.bin/vite-node')
files = sorted([*Path('src').rglob('*.ts'), *Path('scripts').glob('audit-*.ts'),
                Path('scripts/audit-plans.json'), Path('scripts/expedition-run.ts'),
                Path('scripts/expedition-bot.ts'), Path('scripts/trial-policy.ts'), Path('pnpm-lock.yaml')])


def digest():
    h = hashlib.sha256()
    for path in files:
        h.update(str(path).encode() + b'\x00' + hashlib.sha256(path.read_bytes()).digest())
    return h.hexdigest()


subprocess.run([vite, 'scripts/audit-test.ts'], check=True)
initial = digest()
print('源码与测试输入指纹', initial, flush=True)
baseline = Path('../docs/远征审核指纹.json')
if '--full' not in sys.argv:
    if initial != json.loads(baseline.read_text())['source']:
        sys.exit('源码或测试输入已变，请复测。')
    sys.exit()
Path('output/audit').mkdir(parents=True, exist_ok=True)
folder = Path(tempfile.mkdtemp(prefix='recheck-', dir='output/audit')).resolve()
print(folder, flush=True)
jobs = [('duel','duel',[]),('duel-max','duel',['--max']),('field','field',[]),('wolf','wolf',[])]
for i in range(4):
    jobs.append(('part'+str(i),'journey',[str(2850002+i*40),'40']))
for i in range(3):
    jobs.append(('test'+str(i),'journey',[str(5850002+i*40),'40','check']))


def run(job):
    name, program, args = job
    output = folder / (name+'.json')
    with output.open('wb') as target:
        subprocess.run([vite, 'scripts/audit-'+program+'.ts','--',*args], stdout=target,check=True)
    json.loads(output.read_bytes())
    print(name, '完成',flush=True)


with concurrent.futures.ThreadPoolExecutor(max_workers=5) as executor:
    list(executor.map(run, jobs))
if initial != json.loads(baseline.read_text())['source']:
    sys.exit('源码与旧版不同，逐局数据已保存。请建立独立候选卷。')
if initial != digest():
    sys.exit('执行中源码发生变化，结果作废。')
subprocess.run([sys.executable, 'scripts/audit-report.py', '--verify'],
               env={**os.environ, 'AUDIT_DIR':str(folder)}, check=True)
