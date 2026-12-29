// node tools/check-chaos-network.cjs [dist]
// Two independent simulated devices share exactly one in-memory archive.
// No real host, localStorage, network calls or clock. Seeded input can be replayed.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm');
const scripts = ['v14TapBridge', 'honorRecords', 'v14Meta'].map((name) => {
  const filename = path.resolve(__dirname, '..', process.argv[2] || '.', 'js', name + '.js');
  return new vm.Script(fs.readFileSync(filename, 'utf8'), { filename });
});
const key = 'mt_v14_2_meta_v1',
  day = 86400000,
  origin = new Date(2026, 11, 24, 23, 59, 50).getTime();
const seed = Number(process.env.CHAOS_SEED || 0x12242026);
assert(Number.isSafeInteger(seed));
function rng(state) {
  return (n) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state * n) / 4294967296);
  };
}
function world(round) {
  const random = rng(seed + round),
    old = 5 + random(98);
  const meta = {
    schemaVersion: 3,
    revision: old,
    savedAt: origin - 60000,
    orbs: old,
    shards: 123,
    dailyDate: '2026-12-24',
    dailyCheckedIn: true,
    dailyCheckinBase: 6,
    giftReceipts: ['first'],
    activeRun: { runId: 'keep-' + round, wave: 3, hero: { id: 'hero_01' }, roster: [] },
    unlockedHeroes: ['hero_01'],
  };
  const initial = { schemaVersion: 2, revision: old, savedAt: meta.savedAt, meta };
  const server = {
    data: initial,
    fileId: 1,
    requests: [],
    publish(file) {
      this.data = file;
      this.fileId++;
    },
  };
  function device(name) {
    const files = new Map(),
      storage = new Map([
        [key, JSON.stringify(meta)],
        ['mt_honor_owner_v1', JSON.stringify({ openid: 'fixture' })],
      ]);
    const timers = new Map(),
      randomHost = rng(seed + round + (name === 'A' ? 1 : 2));
    let now = origin + random(750),
      num = 0;
    const d = { name, storage, online: true, uploads: [], downloads: 0 };
    const network = {
      getArchiveList(o) {
        if (!d.online) return o.fail({ errCode: 400006 });
        const slot = {
          name: 'main_save',
          uuid: 'slot',
          fileId: server.fileId,
          modifiedTime: origin + server.fileId,
        };
        o.success({ saves: [slot] });
      },
      getArchiveData(o) {
        if (!d.online || o.archiveFileId !== server.fileId) return o.fail({ errCode: 400006 });
        const data = JSON.stringify(server.data);
        const reply = (body = data) => {
          files.set(o.targetFilePath, body);
          o.success({ filePath: o.targetFilePath });
        };
        d.downloads++;
        if (d.download) d.download(o, reply);
        else reply();
      },
      createArchive(o) {
        server.requests.push('unexpected-create');
        o.fail({});
      },
      updateArchive(o) {
        const file = JSON.parse(files.get(o.archiveFilePath));
        d.uploads.push(file);
        server.requests.push(name);
        const commit = () => server.publish(file);
        const ack = () => o.success({ uuid: 'slot' });
        if (d.update) return d.update(o, commit, ack);
        commit();
        ack();
      },
    };
    const disk = {
      writeFile(o) {
        files.set(o.filePath, o.data);
        o.success({});
      },
      readFile(o) {
        o.success({ data: files.get(o.filePath) });
      },
      unlink(o) {
        files.delete(o.filePath);
        o.success?.({});
      },
    };
    d.boot = () => {
      timers.clear();
      const ctx = vm.createContext({
        tap: {
          env: { USER_DATA_PATH: '/fake' },
          getCloudSaveManager: () => network,
          getFileSystemManager: () => disk,
        },
        localStorage: {
          getItem: (k) => storage.get(k) ?? null,
          setItem: (k, v) => storage.set(k, String(v)),
          removeItem: (k) => storage.delete(k),
        },
        Date: class extends Date {
          constructor(...args) {
            super(...(args.length ? args : [now]));
          }
          static now() {
            return now;
          }
        },
        Math: Object.assign(Object.create(Math), { random: () => randomHost(0x100000000) / 0x100000000 }),
        setTimeout(fn, ms = 0) {
          timers.set(++num, { at: now + ms, fn });
          return num;
        },
        clearTimeout: (i) => timers.delete(i),
      });
      ctx.window = ctx;
      for (const script of scripts) script.runInContext(ctx);
      d.b = ctx.MT.V14_TAP.bridge;
      d.m = ctx.MT.V14_META.manager;
      d.m.syncFromCloud();
    };
    d.tick = (ms) => {
      const until = now + ms;
      for (let i = 0; ; i++) {
        assert(i < 1000, 'unexpected retry loop');
        const task = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
        if (!task || task[1].at > until) break;
        timers.delete(task[0]);
        now = task[1].at;
        task[1].fn();
      }
      now = until;
    };
    d.play = (value) => {
      d.m.data.orbs = value;
      d.m.save();
    };
    d.check = (value) => {
      const saved = JSON.parse(storage.get(key));
      assert.equal(saved.orbs, value, name + ' durable progress');
      assert.equal(d.m.data.orbs, value, name + ' runtime progress');
      assert.equal(saved.activeRun.runId, meta.activeRun.runId);
      assert.deepEqual(saved.giftReceipts, ['first']);
      assert.equal(saved.shards, 123);
    };
    d.boot();
    return d;
  }
  const a = device('A'),
    b = device('B');
  const x = 200 + random(1000),
    y = 3000 + random(1000),
    z = 5000 + random(1000);
  const verify = (value) => {
    assert(!server.requests.includes('unexpected-create'));
    assert.equal(server.data.meta.orbs, value, 'cloud progress');
    assert.equal(server.data.meta.activeRun.runId, meta.activeRun.runId);
    assert.equal(server.data.revision, server.data.meta.revision);
    assert.equal(server.data.savedAt, server.data.meta.savedAt);
    assert.deepEqual(server.data.meta.giftReceipts, ['first']);
  };
  return { a, b, x, y, z, random, old, server, verify };
}
const cases = {
  offlineFork({ a, b, x, y, random, verify }) {
    a.online = false;
    a.play(x);
    a.tick(500 + random(5000));
    a.boot();
    b.play(y);
    b.tick(1500);
    a.online = true;
    a.tick(180000);
    a.boot();
    a.tick(180000);
    a.check(x);
    b.check(y);
    verify(y);
    assert(a.b.cloudFrozen);
  },
  midnightRestart({ a, x, random, verify }) {
    a.play(x);
    a.online = false;
    a.tick(500 + random(4000));
    a.boot();
    a.online = true;
    a.tick(14000);
    a.boot();
    a.tick(180000);
    a.check(x);
    verify(x);
    assert.equal(a.uploads.length, 1);
    assert(a.m.data.checkinReceipts.some((r) => r.date === '2026-12-24'));
  },
  delayedAck({ a, x, z, random, verify }) {
    let reply;
    a.update = (o, commit, ack) => {
      a.update = null;
      commit();
      reply = () => {
        ack();
        o.fail({});
        ack();
      };
    };
    a.play(x);
    a.tick(17000 + random(5000));
    a.play(z);
    a.tick(180000);
    reply();
    a.tick(65000);
    a.check(z);
    verify(z);
  },
  delayedCommit({ a, x, z, random, verify, server }) {
    let finish;
    a.update = (o, commit, ack) => {
      a.update = null;
      finish = () => {
        commit();
        ack();
      };
    };
    a.play(x);
    a.tick(17000 + random(3000));
    a.play(z);
    a.tick(66000 + random(10000));
    finish();
    a.tick(180000);
    a.check(z);
    assert(server.data.meta.orbs === z || a.b.cloudFrozen, 'stale late server write reported as synced');
    if (!a.b.cloudFrozen) verify(z);
    assert(a.uploads.length <= 2);
  },
  killedDuringCommit({ a, x, z, random, verify, old }) {
    let finish;
    a.update = (o, commit, ack) => {
      a.update = null;
      finish = () => {
        commit();
        if (random(2)) ack();
      };
    };
    a.play(x);
    a.tick(500 + random(13000));
    a.play(z);
    a.boot();
    a.tick(80000 + random(20000));
    verify(old);
    assert.equal(a.uploads.length, 1, 'process death must not replay an unresolved write');
    finish();
    a.tick(240000);
    a.check(z);
    verify(z);
    assert.equal(a.uploads.length, 2);
  },
  delayedPreflight({ a, b, x, y, verify }) {
    const next = a.downloads + 2;
    a.download = (o, reply) => {
      if (a.downloads === next) {
        b.play(y);
        b.tick(1000);
      }
      reply();
    };
    a.play(x);
    a.tick(180000);
    a.check(x);
    b.check(y);
    verify(y);
    assert.equal(a.uploads.length, 0);
    assert(a.b.cloudFrozen);
  },
  async manualPreflight({ a, b, x, y, verify }) {
    a.play(x);
    const preview = await a.b.inspectCloud();
    const next = a.downloads + 2;
    a.download = (o, reply) => {
      if (a.downloads === next) {
        b.play(y);
        b.tick(1000);
      }
      reply();
    };
    await assert.rejects(a.b.resolveCloud(preview, 'local', a.m.getLocalSaveSnapshot()));
    a.check(x);
    b.check(y);
    verify(y);
    assert.equal(a.uploads.length, 0);
  },
  async lateChoiceRead({ a, b, x, y, verify }) {
    a.play(x);
    const preview = await a.b.inspectCloud();
    a.download = (o, reply) => {
      a.download = null;
      b.play(y);
      b.tick(1000);
      reply();
    };
    await assert.rejects(a.b.resolveCloud(preview, 'cloud', a.m.getLocalSaveSnapshot()));
    a.check(x);
    b.check(y);
    verify(y);
  },
  // Both platforms have already accepted their calls. A non-conditional service
  // may commit either one last. Preserve both local copies; never auto-clobber
  // the winner after a reboot or claim a merged result.
  simultaneous({ a, b, x, y, random, verify }) {
    const responses = [];
    for (const d of [a, b]) d.update = (o, commit, ack) => responses.push({ commit, ack, d });
    a.play(x);
    b.play(y);
    a.tick(1000);
    b.tick(1000);
    assert.equal(responses.length, 2);
    if (random(2)) responses.reverse();
    responses.forEach((r) => r.commit());
    const winner = responses[1].d,
      loser = responses[0].d;
    if (random(2)) responses.reverse();
    responses.forEach((r) => r.ack());
    for (const d of [a, b]) {
      d.update = null;
      d.boot();
      d.tick(180000);
    }
    a.check(x);
    b.check(y);
    verify(winner === a ? x : y);
    assert(loser.b.cloudFrozen);
    assert.equal(loser.uploads.length, 1);
  },
  droppedDownload({ a, x, z, random, verify }) {
    let reply;
    a.download = (o, cb) => {
      a.download = null;
      reply = cb;
    };
    a.play(x);
    a.tick(16000 + random(5000));
    a.play(z);
    a.tick(180000);
    reply();
    a.check(z);
    verify(z);
    assert.equal(a.uploads.length, 1);
  },
  damagedTransport({ a, x, random, verify }) {
    let n = 1 + random(3);
    a.download = (o, reply) => (n-- > 0 ? reply('{bad') : reply());
    a.play(x);
    a.tick(240000);
    a.check(x);
    verify(x);
    assert.equal(a.uploads.length, 1);
  },
  duplicateLimit({ a, x, z, random, verify }) {
    a.update = (o, commit, ack) => {
      a.update = null;
      o.fail({ errCode: 400001 });
      ack();
      o.fail({});
    };
    a.play(x);
    a.tick(1200 + random(8000));
    a.play(z);
    a.tick(180000);
    a.check(z);
    verify(z);
    assert.equal(a.uploads.length, 2);
  },
  ambiguousUpdate({ a, x, z, random, old, verify }) {
    let finish;
    a.update = (o, commit) => {
      a.update = null;
      finish = commit;
      o.fail({ errCode: 400006 });
    };
    a.play(x);
    a.tick(16000 + random(5000));
    a.play(z);
    a.tick(65000 + random(10000));
    verify(old);
    assert.equal(a.uploads.length, 1, 'uncertain failure must block overlapping writes');
    finish();
    a.tick(240000);
    a.check(z);
    verify(z);
    assert.equal(a.uploads.length, 2);
  },
  async ambiguousManualUpdate({ a, x, z, random, verify }) {
    let finish;
    a.update = (o, commit) => {
      a.update = null;
      finish = commit;
      o.fail({ errCode: 400006 });
    };
    a.play(x);
    const choose = async () => a.b.resolveCloud(await a.b.inspectCloud(), 'local', a.m.getLocalSaveSnapshot());
    await assert.rejects(choose());
    a.play(z);
    a.tick(65000 + random(20000));
    await assert.rejects(choose());
    assert.equal(a.uploads.length, 1, 'manual retry must not overlap an unconfirmed update');
    finish();
    a.check(z);
    verify(x);
    a.boot();
    a.tick(240000);
    a.check(z);
    assert(a.b.cloudFrozen || a.uploads.length === 2);
    if (!a.b.cloudFrozen) verify(z);
  },
  offlineDays({ a, b, x, y, random, verify }) {
    a.online = false;
    a.play(x);
    b.play(y);
    b.tick(2000);
    for (let i = 0; i < 2 + random(2); i++) {
      a.boot();
      a.tick(day / 2);
      a.check(x);
    }
    a.online = true;
    a.boot();
    a.tick(180000);
    a.check(x);
    verify(y);
    assert(a.b.cloudFrozen);
    assert.equal(a.uploads.length, 0);
  },
};
(async () => {
  let total = 0,
    failed = 0;
  const count = Number(process.env.CHAOS_ROUNDS || 100);
  console.log('seed', seed, 'per-case', count);
  for (const [name, run] of Object.entries(cases)) {
    let bad = 0;
    for (let i = 0; i < count; i++) {
      const round = total++;
      try {
        await run(world(round));
      } catch (e) {
        if (!bad++) console.error('FIRST FAILURE', name, 'round', round, e.stack);
      }
    }
    failed += bad;
    console.log(name, count - bad + '/' + count);
  }
  console.log({ total, failed, passed: total - failed });
  if (failed) process.exitCode = 1;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
