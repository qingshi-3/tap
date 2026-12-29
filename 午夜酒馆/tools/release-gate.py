#!/usr/bin/env python3
"""Local TapTap H5 release checks. No upload, no access to player data."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import stat
from statistics import median
import subprocess
import tempfile
import zipfile

TOOLS = Path(__file__).resolve().parent
CHECKS = ('art-cache', 'sprite-cache', 'fx-surfaces', 'save-protection', 'save-choice',
          'local-backup', 'chaos-rewards', 'checkpoint-retry', 'runtime-health')
PAIRED = ('peak', 'packs')
REQUIRED = ('发布范围与未开放内容', '首屏首战与预热', '战斗商店与视觉对照', '长局内存与后台恢复',
            '跨版存档与失败恢复', '稳定性、报测与真机覆盖')
FIELDS = ('scenario', 'metrics', 'optimization', 'evidence')


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n', encoding='utf8')


def read(path):
    return json.loads(path.read_text(encoding='utf8'))


def unpack(archive, dest):
    files = {}
    with zipfile.ZipFile(archive) as z:
        for item in z.infolist():
            name = item.filename.rstrip('/')
            require(name.split('/')[0] == 'dist' and '\\' not in name and
                    not {'', '.', '..'}.intersection(name.split('/')) and
                    not stat.S_ISLNK(item.external_attr >> 16), f'异常路径 {name}')
            if item.is_dir():
                continue
            target = dest / name
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open('xb') as f:
                f.write(z.read(item))
            files[name] = (digest(target), item.file_size)
    require('dist/index.html' in files, '缺少 dist/index.html')
    return files


def delta(old, new):
    changes = {}
    for path in sorted(old.keys() | new.keys()):
        if old.get(path) != new.get(path):
            kind = '新增' if path not in old else '删除' if path not in new else '修改'
            changes[path] = dict(change=kind, bytes=new.get(path, ('', 0))[1]-old.get(path, ('', 0))[1])
    return changes


def check(name, args, out, env=None, timeout=360, log=None):
    log = out / (log or name+'.log')
    print('检查', log.name, flush=True)
    with log.open('x') as f:
        subprocess.run(['node', str(TOOLS / (name+'.cjs')), *args], check=True,
                       stdout=f, stderr=subprocess.STDOUT, timeout=timeout,
                       env={**os.environ, 'PERF_BASELINE':'', **(env or {})})


def run_tests(old, new, out, quick):
    for name in CHECKS:
        check('check-'+name, [new], out)
    check('check-release-upgrade', [old, new], out)
    n = 2 if quick else 6
    check('perf-startup', [old, new, str(n)], out)
    samples = [json.loads(s) for s in (out/'perf-startup.log').read_text().splitlines() if s.startswith('{')]
    times = {}
    for v in ('before', 'after'):
        rows = [s['ms'] for s in samples if s['version'] == v]
        require(len(rows) == n and min(rows)>0, '启动样本缺失')
        times[v] = median(rows)
    times['warning'] = times['after']-times['before'] > max(50, .15*times['before'])
    write(out/'startup.json', times)
    pairs = 1 if quick else 3
    for i in range(pairs):
        for v in (['old','new'] if i%2 == 0 else ['new','old']):
            folder = f'{i+1}-{v}'
            check('perf-run', [old if v=='old' else new, out/folder, ','.join(PAIRED), '4', '1'],
                  out, {'PERF_QUALITY':'low', 'PERF_BASELINE':'1' if v=='old' else ''}, log=folder+'.log')
    alerts = ['startup'] if times['warning'] else []
    for scene in PAIRED:
        files = [out/f'{i+1}-{v}'/(scene+'.json') for i in range(pairs) for v in ('old','new')]
        log = scene+'-comparison.json'
        try:
            check('perf-compare', files, out, log=log)
        except subprocess.CalledProcessError:
            # A measured regression must block release. Still collect unrelated diagnostics.
            if not read(out/log).get('warnings'):
                raise
            alerts.append(scene)
    if alerts:
        print('超出性能阈值，继续采集其余项', alerts, flush=True)
    launches = 3 if quick else 60
    check('perf-run', [new, out/'stress', 'stability', '1', str(launches)], out,
          timeout=900, log='stability.log')
    coverage = []
    for trial in range(launches):
        result = read(out/'stress'/f'stability-{trial}.json')
        require(result['extra']['trial']==trial and not result['errors'], '启动样本缺失或异常')
        coverage.append(result['extra'])
    require(sum(r['freeze'] for r in coverage)==launches//3, '冻结恢复样本不足')
    require(sum(r['low'] for r in coverage)==2*launches//3, '画质覆盖异常')
    write(out/'coverage.json', coverage)
    cycles = 7 if quick else 84
    check('perf-run', [new, out/'retention', 'transitions', '1', str(cycles)], out,
          {'PERF_QUALITY':'low'}, log='transitions.log')
    require(len(read(out/'retention/transitions.json')['extra'])==cycles, '长局样本缺失')
    for quality, scenes, cycles in [('low','portraits,catalog',1), ('high','memory,static',2 if quick else 12)]:
        check('perf-run', [new, out/quality, scenes, '4', str(cycles)], out,
              {'PERF_QUALITY':quality}, timeout=600, log=quality+'.log')
    for scene in ('memory','static'):
        rows = read(out/'high'/(scene+'.json'))['memory']
        require(len(rows)==(2 if quick else 12) and all(r['saveChars']>2 for r in rows), '内存或存档样本缺失')
    require(not alerts, '耗时超标，请定位并复测 '+str(alerts))


def case(name, files):
    return dict(name=name, files=files, **dict.fromkeys(FIELDS,''), passed=False)


def suggest(path):
    """Seed review groups. Unrecognized files still require their own review."""
    path = path.lower()
    if path.endswith(('.webp','.png','.jpg','.svg','.avif')) or any(
            k in path for k in ('sprite','catalog','gallery','frostart','duelyst')):
        return '逐项首显、预热、翻页退出回收、重取与战斗切换'
    if path.endswith(('.mp3','.ogg','.wav','.m4a')) or 'audio' in path:
        return '首次解锁、并发播放峰值、切后台与停止释放'
    if any(k in path for k in ('save','meta','reward','shop','bridge','checkin','sign')):
        return '跨版、打断恢复、重复领取与写入量'
    if any(k in path for k in ('battle','engine','boss','weather','damage','effect')):
        return '最重连锁、逐击结算、长帧、动效与残留'
    if path.endswith(('.html','.css')) or 'tapdb' in path:
        return '加载顺序、首屏可操作、界面适配与异常上报'
    return '按实际行为设计专项，含峰值与异常恢复'


def run(old_zip, new_zip, out, quick):
    out.mkdir(parents=True, exist_ok=False)
    with tempfile.TemporaryDirectory() as tmp:
        old, new = Path(tmp)/'old', Path(tmp)/'new'
        hashes = [digest(p) for p in (old_zip,new_zip)]
        changes = delta(unpack(old_zip,old), unpack(new_zip,new))
        (out/'evidence').mkdir()
        write(out/'diff.json', changes)
        review = [case(name,[]) for name in REQUIRED]
        for kind in ('新增','修改','删除'):
            groups = {}
            for file, change in changes.items():
                if change['change']==kind:
                    groups.setdefault(suggest(file), []).append(file)
            for hint, files in groups.items():
                review.append(dict(case('',files), hint=kind+' · '+hint))
        write(out/'review.json', dict(packages=hashes, cases=review))
        print('实际文件变更', len(changes), '请按功能拆分 review.json 中的变更并补充专项。', flush=True)
        run_tests(old/'dist',new/'dist',out,quick)
        require(hashes == [digest(p) for p in (old_zip,new_zip)], '运行期间包体变化')
        artifacts = {str(p.relative_to(out)):digest(p) for p in out.rglob('*')
                     if p.is_file() and p.name!='review.json' and 'evidence' not in p.relative_to(out).parts}
        write(out/'tests.json', dict(packages=hashes, quick=quick, artifacts=artifacts))
    print('演练完成，仅供调试' if quick else '自动项完成，待专项核验。')


def verify(old_zip, new_zip, out):
    (out/'passed.json').unlink(missing_ok=True)
    tests, review = read(out/'tests.json'), read(out/'review.json')
    require(tests['quick'] is False, '演练结果不可用于发布')
    hashes = [digest(p) for p in (old_zip,new_zip)]
    require(tests['packages']==review['packages']==hashes, '版本变化，请重新检测')
    for file, sha in tests['artifacts'].items():
        require(digest(out/file)==sha, '测试记录变化 '+file)
    cases = review['cases']
    require([c['name'] for c in cases[:len(REQUIRED)]] == list(REQUIRED), '缺少固定复核项')
    changes = set(read(out/'diff.json'))
    pending = changes.copy()
    special = set()
    evidence = {}
    for i, c in enumerate(cases):
        name = c['name'].strip()
        require(name and c['passed'] is True and all(c[f].strip() for f in FIELDS),
                f'第 {i+1} 项 {name} 尚未验证')
        path = (out/c['evidence']).resolve()
        require(out in path.parents and path.is_file() and path.stat().st_size>0 and
                path.name not in ('review.json','diff.json','tests.json','passed.json'), '缺少实测附件 '+name)
        evidence[c['evidence']] = digest(path)
        if i>=len(REQUIRED):
            require(out/'evidence' in path.parents and evidence[c['evidence']] not in special
                    and evidence[c['evidence']] not in tests['artifacts'].values(), '请附独立的专项实测记录 '+name)
            special.add(evidence[c['evidence']])
            require(isinstance(c['files'],list) and set(c['files'])<=changes, '变更路径不匹配 '+name)
            pending.difference_update(c['files'])
    require(not pending, '缺少专项 '+str(sorted(pending)[:8]))
    write(out/'passed.json', dict(packages=hashes, review=digest(out/'review.json'),
         tests=digest(out/'tests.json'), evidence=evidence))
    print('发布前检查通过，候选包 SHA-256', hashes[1])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['run','verify','smoke'])
    parser.add_argument('baseline', type=Path)
    parser.add_argument('candidate', type=Path)
    parser.add_argument('out', type=Path)
    a = parser.parse_args()
    out = a.out.resolve()
    if a.action=='verify':
        verify(a.baseline, a.candidate, out)
    else:
        run(a.baseline, a.candidate, out, a.action=='smoke')


if __name__=='__main__':
    try:
        main()
    except (ValueError, KeyError, OSError, subprocess.SubprocessError, zipfile.BadZipFile) as e:
        raise SystemExit('检查未通过，请核对结果目录中的日志。'+str(e))
