import { mulberry } from '../src/core/v2/teams';
import { V2_DIFFS } from '../src/core/v2/run';
import { markets } from '../src/expedition/rules';
import { runOne, type Config } from './expedition-run';

const proc = (globalThis as unknown as { process: { argv: string[] } }).process;
const [n, start, ...opts] = proc.argv.slice(2).filter((a) => a !== '--');
const count = Number(n ?? 10),
  offset = Number(start ?? 0);
if (
  !Number.isSafeInteger(count) ||
  count <= 0 ||
  !Number.isSafeInteger(offset) ||
  offset < 0 ||
  count + offset > 2 ** 32
)
  throw Error('请使用 种子数 起点 方案');

const fields = [
  Object.keys(markets),
  ['combo', 'hybrid', 'scout', 'stats', 'keep', 'aware'],
  ['scaled', 'three', 'two', 'craft', 'duet', 'pact', 'cover'],
  ['read', 'blind', 'auto', 'pause', 'mash', 'rescue'],
  ['mixed', 'risk', 'rest'],
  Object.keys(V2_DIFFS),
  ['lean', 'rich', 'forge', 'bridge', 'draft', 'supply', 'route', 'camp', 'road', 'aid'],
  ['natural', 'byCard', 'guard', 'march', 'feast'],
  ['', 'audit', 'trace', 'basic'],
  ['always', 'opening', 'twice', 'alternate'],
];
const args = opts.length ? opts : ['veteran:aware:cover:read:mixed:normal:aid:feast:basic:alternate'];
for (const arg of args) {
  const parts = arg.split(':');
  if (parts.some((value, i) => !fields[i]?.includes(value)))
    throw Error('未知参数 ' + arg + '。可选值 ' + fields.map((x) => x.join('/')).join(':'));
  const [
    market,
    build = 'combo',
    pace = 'scaled',
    control = 'read',
    path = 'mixed',
    diff = 'normal',
    economy = 'lean',
    arrange = 'natural',
    detail = '',
    crown = 'always',
  ] = parts;
  const config = {
    market,
    build,
    pace,
    control,
    path,
    diff,
    economy,
    arrange,
    crown: crown === 'always' ? undefined : crown,
    audit: detail === 'audit',
  } as Config;
  for (let i = 0; i < count; i++) {
    const seed = Math.floor(mulberry((0x9817 ^ Math.imul(offset + i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
    for (let hero = 0; hero < 3; hero++) {
      try {
        const trace = detail === 'trace' ? [] : undefined;
        const r = runOne(seed, hero, config, trace);
        console.log(JSON.stringify({ arg, index: offset + i, ...r, trace }));
      } catch (e) {
        throw Error('方案 ' + arg + ' 种子序号 ' + (offset + i) + ' 英雄 ' + hero + ' ' + e, { cause: e });
      }
    }
  }
}
