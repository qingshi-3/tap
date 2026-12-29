// Run with @electric-sql/pglite installed locally or available via NODE_PATH.
// node --test hupu/leaderboard/test-weekly.cjs
'use strict';
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PGlite } = require('@electric-sql/pglite');
const migration = readFileSync(join(__dirname, 'migrations', 'weekly.sql'), 'utf8');

test('王女远征队周榜（内存 PostgreSQL）', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const run = n => 'run_1797100000000_' + n.toString(36).padStart(4, '0');
  const rpc = async (user, action, id = null, chapters = null, peak = null) => {
    const { rows } = await db.query('select * from public.queen_weekly($1,$2,$3,$4,$5)',
      [user, action, id, chapters, peak]);
    assert.equal(rows.length, 1);
    return rows[0].payload;
  };
  const ok = async (...args) => assert.deepEqual(await rpc(...args), { ok: true });
  const invalid = async (...args) => assert.match((await rpc(...args)).error, /[一-龥]/);
  const score = async (user, id, chapters, peak) => {
    await ok(user, 'start', id);
    for (let k = 1; k <= chapters; k++) await ok(user, 'chapter', id, k);
    await ok(user, 'submit', id, chapters, peak);
  };
  const empty = { entries: [], me: null };
  await t.test('兼容缺少服务角色、托管库默认授权及重复迁移', async () => {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role app_client;
      create table public.demo_items(id integer);
      insert into public.demo_items values (99);
      alter default privileges in schema public grant all on tables to anon, authenticated;
      alter default privileges in schema public grant all on sequences to authenticated;
      alter default privileges in schema public grant execute on functions to app_client, authenticated;
    `);
    await db.exec(migration);
    assert.deepEqual(await rpc('test', 'read'), empty);
    await db.exec('create role service_role');
    await db.exec(migration);
    assert.deepEqual((await db.query('select * from public.demo_items')).rows, [{ id: 99 }]);
    const policies = await db.query(`select relrowsecurity from pg_class
      where oid in ('public.queen_weekly_runs'::regclass, 'public.queen_weekly_bests'::regclass)`);
    assert.deepEqual(policies.rows.map(x => x.relrowsecurity), [true, true]);
    for (const role of ['anon', 'authenticated', 'app_client', 'service_role']) {
      await db.exec('set role ' + role);
      for (const sql of ['select * from public.queen_weekly_runs',
        'select * from public.queen_weekly_bests', "select nextval('public.queen_weekly_bests_id_seq')"]) {
        await assert.rejects(db.query(sql), { code: '42501' });
      }
      if (role !== 'service_role') await assert.rejects(rpc('test', 'read'), { code: '42501' });
      else assert.deepEqual(await rpc('test', 'read'), empty);
      await db.exec('reset role');
    }
    await db.exec('set role service_role');
  });
  await t.test('用户和对局绑定、通关顺序、提交边界、幂等重试', async () => {
    for (const user of [null, '', '   ', 'x'.repeat(513)]) await invalid(user, 'read');
    for (const id of [null, 'run_2024_abcd', run(0)+'x', 'run_1797100000000_abc!']) {
      await invalid('A', 'start', id);
    }
    await invalid('A', 'unknown', run(1));
    await invalid('A', 'chapter', run(1), 1);
    await invalid('A', 'submit', run(1), 1, 1);
    await ok('A', 'start', run(1));
    for (const act of ['start', 'chapter', 'submit']) await invalid('B', act, run(1), 1, 1);
    for (const k of [null, -1, 0, 2, 9]) await invalid('A', 'chapter', run(1), k);
    await invalid('A', 'submit', run(1), 0, 5);
    await ok('A', 'chapter', run(1), 1);
    await ok('A', 'chapter', run(1), 1);
    await ok('A', 'start', run(1));
    await ok('A', 'chapter', run(1), 2);
    await invalid('A', 'chapter', run(1), 1);
    for (const k of [null, 0, 1, 3, 9]) await invalid('A', 'submit', run(1), k, 1);
    for (const p of [null, -1, 10000]) await invalid('A', 'submit', run(1), 2, p);
    assert.deepEqual(await rpc('A', 'read'), empty);
    await ok('A', 'submit', run(1), 2, 0);
    await ok('A', 'start', run(1));
    await ok('A', 'submit', run(1), 2, 0);
    await invalid('A', 'submit', run(1), 2, 9999);
    await invalid('A', 'chapter', run(1), 3);
    assert.equal((await rpc('A', 'read')).me.score, 20000);
    await score('A', run(2), 1, 9999);
    assert.equal((await rpc('A', 'read')).me.score, 20000);
    await score('A', run(3), 8, 9999);
    const best = await rpc('A', 'read');
    assert.equal(best.entries.length, 1);
    assert.deepEqual(best.entries[0], best.me);
    assert.equal(best.me.score, 89999);
    assert.equal(best.me.peakHit, 9999);
    assert.equal(best.me.kills, 8);
  });
  await t.test('北京时间周一零点切换，跨周对局按首次结算计分', async () => {
    // Substitute a test clock only in this in-memory copy. Use a non-Beijing session zone.
    await db.exec("reset role; set time zone 'America/New_York'");
    await db.exec(migration.replaceAll('clock_timestamp()', "current_setting('test.clock')::timestamptz"));
    assert.equal((await db.query('select count(*)::int n from public.queen_weekly_bests')).rows[0].n, 1);
    await db.exec("set role service_role; set test.clock = '2030-01-06 15:59:59.999+00'");
    await score('Sunday', run(4), 1, 9);
    await ok('Monday', 'start', run(5));
    await ok('Monday', 'chapter', run(5), 1);
    assert.equal((await rpc('Sunday', 'read')).me.score, 10009);
    await db.exec("set test.clock = '2030-01-06 16:00:00+00'");
    await ok('Sunday', 'submit', run(4), 1, 9);
    assert.deepEqual(await rpc('Sunday', 'read'), empty);
    await ok('Monday', 'submit', run(5), 1, 9);
    assert.equal((await rpc('Monday', 'read')).me.rank, 1);
    await score('Sunday', run(6), 1, 10);
    assert.equal((await rpc('Sunday', 'read')).me.score, 10010);
  });
  await t.test('同分按时间和 ID 排序，前 50 名及榜外本人均使用匿名代号', async () => {
    await db.exec("set test.clock = '2030-01-13 16:00:00+00'");
    await score('private-0', run(10), 1, 0);
    await score('private-1', run(11), 1, 99);
    await db.exec("set test.clock = '2030-01-13 16:00:01+00'");
    await score('private-0', run(12), 1, 99);
    for (let i = 2; i < 52; i++) await score('private-'+i, run(12+i), 1, 99);
    await score('private-1', run(70), 1, 99);
    const board = await rpc('private-1', 'read');
    assert.equal(board.entries.length, 50);
    assert.deepEqual(board.me, board.entries[0]);
    assert.equal(board.entries.filter(x => x.isCurrent).length, 1);
    assert.equal(new Set(board.entries.map(x => x.displayName)).size, 50);
    assert.equal(JSON.stringify(board).includes('private-'), false);
    board.entries.forEach((entry, i) => {
      assert.match(entry.displayName, /^远征队 [0-9]+$/);
      assert.deepEqual(entry, { rank: i+1, score: 10099, kills: 1, peakHit: 99,
        displayName: entry.displayName, isCurrent: i === 0 });
    });
    assert.equal((await rpc('private-0', 'read')).me.rank, 2);
    assert.equal((await rpc('private-49', 'read')).me.rank, 50);
    const outside = await rpc('private-51', 'read');
    assert.equal(outside.me.rank, 52);
    assert.equal(outside.me.isCurrent, true);
    assert.equal(outside.entries.some(x => x.isCurrent), false);
    assert.equal((await rpc('unranked', 'read')).me, null);
  });
});
