"""在独立目录运行整组对照，先校验每个方案的完整性，再汇总。"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
BASE = 'relay:aware:duet:read:mixed:normal:supply:feast'
VARIANTS = [
    BASE + ':audit', BASE.replace('normal', 'hard'), BASE.replace('normal', 'nightmare'),
    *(BASE.replace('relay', name) for name in ('open', 'copies', 'reserve', 'solo', 'wild', 'legacy')),
    *(BASE.replace('read', mode) for mode in ('auto', 'mash', 'blind', 'pause')),
    *(BASE.replace('aware', style) for style in ('stats', 'keep', 'hybrid')),
    *(BASE.replace('supply', economy) for economy in ('rich', 'lean', 'forge', 'bridge', 'draft')),
    *(BASE.replace('mixed', path) for path in ('risk', 'rest')),
    *(BASE.replace('duet', pace) for pace in ('three', 'scaled', 'pact')),
]


CANDIDATE = 'veteran:aware:duet:read:mixed:normal:aid:feast'
VERIFY = [
    CANDIDATE + ':audit', CANDIDATE.replace('normal', 'hard'), CANDIDATE.replace('normal', 'nightmare'),
    *(CANDIDATE.replace('mixed', path) for path in ('risk', 'rest')),
    *(CANDIDATE.replace('veteran', market) for market in ('relay', 'late')),
    *(CANDIDATE.replace('aid', economy) for economy in ('route', 'road', 'camp')),
    *(BASE.replace('mixed', path) for path in ('mixed', 'risk', 'rest')),
    *(CANDIDATE.replace('read', mode) for mode in ('auto', 'mash', 'blind', 'pause')),
    *(CANDIDATE.replace('aware', style) for style in ('stats', 'keep')),
    *(CANDIDATE.replace('veteran', market) for market in ('open', 'copies', 'reserve', 'solo', 'wild')),
]


PICK = 'veteran:aware:cover:read:mixed:normal:aid:feast:basic:alternate'
FINAL = [
    PICK.replace('basic', 'audit'), PICK.replace('normal', 'hard'), PICK.replace('normal', 'nightmare'),
    *(PICK.replace('alternate', effect) for effect in ('always', 'opening', 'twice')),
    PICK.replace('cover', 'duet'), PICK.replace('cover', 'duet').replace('alternate', 'always'),
    *(PICK.replace('mixed', path) for path in ('risk', 'rest')),
    *(PICK.replace('read', mode) for mode in ('auto', 'mash', 'blind', 'pause')),
    *(PICK.replace('aware', style) for style in ('stats', 'keep')),
    *(PICK.replace('veteran', market) for market in ('open', 'copies', 'relay', 'reserve', 'solo', 'wild')),
    *(PICK.replace('veteran', 'relay').replace('aid', 'supply').replace('mixed', path) for path in ('risk', 'rest')),
]
STABILITY = [PICK, *FINAL[1:3], *FINAL[8:10], PICK.replace('read', 'pause')]
STUDIES = {
    'initial': (VARIANTS, 8000), 'routes': (VERIFY, 13000),
    'final': (FINAL, 21000), 'stability': (STABILITY, 30000),
}


def main():
    parser = argparse.ArgumentParser(description='三幕远征 · 同种子三英雄对照')
    parser.add_argument('--count', type=int, default=200)
    parser.add_argument('--offset', type=int)
    parser.add_argument('--stage', choices=list(STUDIES), default='final')
    parser.add_argument('--jobs', type=int, default=min(6, os.cpu_count() or 1))
    args = parser.parse_args()
    variants, default_offset = STUDIES[args.stage]
    if args.offset is None:
        args.offset = default_offset
    if min(args.jobs, args.count) < 1 or args.offset < 0:
        parser.error('并行数、种子数应为正整数，起点至少为零')
    parent = ROOT / 'output' / 'expedition'
    parent.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix='study-', dir=parent))
    print(folder, flush=True)

    def run(experiment):
        index, variant = experiment
        label = chr(65 + index)
        path = folder / (label + '.jsonl')
        with path.open('w') as out:
            subprocess.run(['pnpm', 'exec', 'vite-node', 'scripts/expedition-sim.ts', '--',
                            str(args.count), str(args.offset), variant], cwd=ROOT, stdout=out, check=True)
        n = wins = fights = 0
        with path.open() as data:
            for n, line in enumerate(data, 1):
                row = json.loads(line)
                if (row['index'], row['hero'], row['arg']) != (args.offset + (n-1)//3, (n-1)%3, variant):
                    raise ValueError(f'{path} 第 {n} 行错序')
                wins += row['win']
                fights += len(row['fights'])
        if n != args.count * 3:
            raise ValueError(f'{path} 共 {n} 行，预期 {args.count*3} 行')
        print(f'{label} {wins}/{n} ({100*wins/n:.1f}%)  {fights} 战  {variant}', flush=True)
        return path

    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        paths = list(pool.map(run, enumerate(variants)))
    report = folder / 'report.md'
    with report.open('w', encoding='utf8') as out:
        print('# 三幕远征 · 配对模拟明细\n', file=out)
        print(f'种子序号 {args.offset} 至 {args.offset + args.count - 1}，{len(paths)} 组，每组 {args.count * 3} 局。'
              '各表代号与模拟参数见文末。\n', file=out, flush=True)
        subprocess.run([sys.executable, 'scripts/expedition-report.py', *paths], cwd=ROOT, stdout=out, check=True)
    print(report)


if __name__ == '__main__':
    main()
