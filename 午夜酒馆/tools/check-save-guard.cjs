// node tools/check-save-guard.cjs [dist]
// The VM has no network, process or disk APIs. Restarts share only the fake device
// storage and host, so a prior instance may still complete its in-flight request.
'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm');
const scripts = ['v14TapBridge', 'honorRecords', 'v14Meta'].map((file) => {
  const filename = path.resolve(__dirname, '..', process.argv[2] || '.', 'js/' + file + '.js');
  return new vm.Script(fs.readFileSync(filename, 'utf8'), { filename });
});
const key = 'mt_v14_2_meta_v1',
  backup = key + '_backup',
  seen = 'mt_cloud_seen_v1',
  owner = 'mt_honor_owner_v1';
const start = new Date(2026, 11, 24, 13).getTime();
const save = (revision = 5, orbs = revision) => ({
  schemaVersion: 3,
  revision,
  savedAt: start - 5000 + revision,
  orbs,
  shards: 33,
  giftReceipts: ['gift1'],
  unlockedHeroes: ['hero_01'],
  dailyDate: '2026-12-24',
  activeRun: { wave: 3, hero: { id: 'hero_01' }, roster: [], runId: 'test-' + orbs },
});
const envelope = (meta) => ({ schemaVersion: 2, revision: meta.revision, savedAt: meta.savedAt, meta });
function device({ local = save(), remote = save(), account } = {}) {
  const store = new Map([
    [key, JSON.stringify(local)],
    [backup, JSON.stringify(save(2))],
  ]);
  const files = new Map(),
    timers = new Map(),
    uploads = [],
    downloads = [],
    writes = [];
  let now = start,
    id = 0;
  const d = {
    store,
    uploads,
    downloads,
    writes,
    remote: remote && envelope(remote),
    slot: { name: 'main_save', uuid: 'original', fileId: 3, modifiedTime: start / 1000 },
  };
  d.account = (openid) => store.set(owner, JSON.stringify({ openid }));
  if (account) d.account(account);
  function upload(op, o) {
    const file = JSON.parse(files.get(o.archiveFilePath));
    uploads.push({ op, file });
    if (d.onUpload) return d.onUpload(o, file);
    d.remote = file;
    d.slot.fileId++;
    o.success({ uuid: d.slot.uuid });
  }
  const cloud = {
    getArchiveList(o) {
      const respond = () => o.success({ saves: d.remote ? [{ ...d.slot }] : [] });
      if (d.list) return d.list(o, respond);
      respond();
    },
    getArchiveData(o) {
      downloads.push(o.targetFilePath);
      const data = JSON.stringify(d.remote);
      const complete = (beforeCallback) => {
        files.set(o.targetFilePath, data);
        beforeCallback?.();
        o.success({ filePath: o.targetFilePath });
      };
      if (d.download) return d.download(complete);
      complete();
    },
    createArchive: (o) => upload('create', o),
    updateArchive: (o) => upload('update', o),
  };
  const fileSystem = {
    writeFile(o) {
      writes.push(o.filePath);
      const persist = () => files.set(o.filePath, o.data);
      if (d.write) return d.write(o, persist);
      persist();
      o.success({});
    },
    readFile(o) {
      if (files.has(o.filePath)) o.success({ data: files.get(o.filePath) });
      else o.fail({});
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
        getCloudSaveManager: () => cloud,
        getFileSystemManager: () => fileSystem,
      },
      localStorage: {
        getItem: (k) => store.get(k) ?? null,
        setItem: (k, v) => {
          if (!d.silent?.(k, v)) store.set(k, String(v));
        },
        removeItem: (k) => store.delete(k),
      },
      Date: class extends Date {
        constructor(...args) {
          super(...(args.length ? args : [now]));
        }
        static now() {
          return now;
        }
      },
      setTimeout(fn, ms = 0) {
        timers.set(++id, { fn, at: now + ms });
        return id;
      },
      clearTimeout: (k) => timers.delete(k),
    });
    ctx.window = ctx;
    for (const script of scripts) script.runInContext(ctx);
    d.b = ctx.MT.V14_TAP.bridge;
    d.m = ctx.MT.V14_META.manager;
    d.m.syncFromCloud();
  };
  d.tick = (ms) => {
    const end = now + ms;
    for (let limit = 300; ; limit--) {
      assert(limit > 0, 'Timer loop');
      const task = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
      if (!task || task[1].at > end) break;
      timers.delete(task[0]);
      now = task[1].at;
      task[1].fn();
    }
    now = end;
  };
  d.local = () => JSON.parse(store.get(key));
  d.play = (orbs) => {
    d.m.data.orbs = orbs;
    d.m.save();
  };
  d.choose = async (side) => d.b.resolveCloud(await d.b.inspectCloud(), side, d.m.getLocalSaveSnapshot());
  d.boot();
  return d;
}

// Simulate old saves with no sync ancestry. The very first read must not confer
// automatic upload permission on a higher local revision of unknown origin.
for (const kind of ['identical', 'older', 'newer', 'fork', 'offline', 'missing']) {
  test('legacy upgrade: five boots with ' + kind + ' cloud', () => {
    const local = save(65, 625);
    const remote =
      kind === 'missing'
        ? null
        : kind === 'older'
          ? save(64, 501)
          : kind === 'newer'
            ? save(66, 899)
            : kind === 'fork'
              ? save(65, 3)
              : save(65, 625);
    const raw = JSON.stringify(local),
      cloud = JSON.stringify(remote && envelope(remote));
    const d = device({ local, remote });
    for (let i = 0; i < 5; i++) {
      if (i) d.boot();
      d.tick(2000);
      assert.equal(d.store.get(key), raw);
      assert.equal(d.m.data.orbs, 625);
      assert.equal(d.m.data.shards, 33);
      assert.equal(d.m.data.activeRun.runId, 'test-625');
      assert.equal(d.m.data.giftReceipts[0], 'gift1');
      assert.equal(JSON.stringify(d.remote), cloud);
      assert.equal(d.uploads.length, 0);
      if (kind === 'offline') d.list = i < 2 ? (o) => o.fail({}) : null;
    }
  });
}

for (const side of ['local', 'cloud'])
  for (const loss of ['missing', 'damaged']) {
    test(side + ' choice never reverts to the pre-choice backup when primary is ' + loss, async () => {
      const d = device({ remote: save(9) });
      await d.choose(side);
      const expected = side === 'local' ? 5 : 9;
      assert.equal(d.remote.meta.orbs, expected);
      assert.equal(d.local().orbs, expected);
      if (loss === 'missing') d.store.delete(key);
      else d.store.set(key, '{');
      for (let i = 0; i < 3; i++) {
        d.boot();
        d.tick(5000);
        assert.equal(d.m.data.orbs, expected);
        assert.equal(d.m.data.activeRun.runId, 'test-' + expected);
        assert.equal(d.remote.meta.orbs, expected);
      }
    });
  }
for (const patch of [{ revision: 0 }, { savedAt: null }, { savedAt: '1234' }]) {
  test('manual upload cannot replace a readable cloud with ' + JSON.stringify(patch), async () => {
    const d = device({ local: { ...save(), ...patch }, remote: save(9) });
    const local = d.store.get(key),
      remote = JSON.stringify(d.remote);
    await assert.rejects(d.choose('local'));
    assert.equal(d.uploads.length, 0);
    assert.equal(d.store.get(key), local);
    assert.equal(JSON.stringify(d.remote), remote);
    assert.equal((await d.b.inspectCloud()).remote.meta.orbs, 9);
  });
}

for (const op of ['read', 'write']) {
  test('late ' + op + ' from a discarded instance cannot authorize an old fork', () => {
    const d = device({ remote: op === 'read' ? null : save() });
    let reply;
    if (op === 'write') {
      d.onUpload = (o, file) => {
        d.remote = file;
        reply = () => o.success({ uuid: d.slot.uuid });
      };
      d.play(50);
      d.tick(1000);
    } else {
      d.remote = envelope(save());
      d.list = (_, done) => {
        reply = done;
      };
      d.boot();
      d.list = null;
    }
    const before = JSON.stringify(d.remote),
      uploads = d.uploads.length;
    d.store.set(backup, JSON.stringify(save(101, 3)));
    d.store.delete(key);
    d.boot();
    d.play(3);
    const expected = d.store.get(seen);
    reply();
    d.boot();
    d.onUpload = null;
    d.play(3);
    d.tick(120000);
    assert.equal(JSON.stringify(d.remote), before);
    assert.equal(d.uploads.length, uploads);
    assert.equal(d.store.get(seen), expected);
  });
}

test('earlier success cannot replace a newer confirmed cloud marker', () => {
  const d = device();
  let done;
  d.onUpload = (o, file) => {
    d.remote = file;
    done = o;
  };
  d.play(6);
  d.tick(1000);
  assert(done);
  d.onUpload = null;
  d.boot();
  d.play(7);
  d.tick(1000);
  assert.equal(d.remote.meta.orbs, 7);
  const marker = d.store.get(seen);
  assert(marker);
  d.play(8);
  done.success({ uuid: d.slot.uuid });
  assert.equal(d.store.get(seen), marker);
  d.boot();
  d.tick(120000);
  assert(!d.b.cloudFrozen);
  assert.equal(d.remote.meta.orbs, 8);
});

for (const op of ['create', 'update']) {
  test('account switch during ' + op + ' staging prevents uploading', () => {
    const d = device({ remote: op === 'create' ? null : save(), account: 'A' });
    d.write = (o, persist) => {
      persist();
      d.account('B');
      o.success({});
    };
    d.play(21);
    d.tick(120000);
    assert(d.writes.length > 0);
    assert.equal(d.uploads.length, 0);
    assert.equal(d.local().orbs, 21);
    assert.equal(d.remote?.meta.orbs, op === 'create' ? undefined : 5);
  });
}

test('another device reselecting the same baseline cancels a queued upload', () => {
  const d = device();
  d.play(1);
  d.remote.selection = 'other-device-choice';
  d.tick(120000);
  assert.equal(d.uploads.length, 0);
  assert.equal(d.remote.meta.orbs, 5);
  assert.equal(d.local().orbs, 1);
  d.boot();
  d.tick(120000);
  assert.equal(d.uploads.length, 0);
});

for (const network of ['online', 'offline then reconnect']) {
  test('restart before queued upload, ' + network + ', resumes exactly once', () => {
    const d = device();
    d.play(100);
    assert.equal(d.uploads.length, 0);
    if (network !== 'online') d.list = (o) => o.fail({});
    d.boot();
    d.tick(10000);
    d.list = null;
    d.tick(600000);
    assert.equal(d.local().orbs, 100);
    assert.equal(d.remote.meta.orbs, 100);
    assert.equal(d.remote.meta.activeRun.runId, 'test-5');
    d.boot();
    d.tick(600000);
    assert.equal(d.uploads.length, 1);
  });
}

test('late disk write cannot overwrite the retry file', () => {
  const d = device();
  let first;
  d.write = (o, persist) => {
    if (!first) {
      first = () => {
        persist();
        o.success({});
      };
      return;
    }
    persist();
    first();
    o.success({});
  };
  d.play(2);
  d.tick(16000);
  d.play(100);
  d.tick(120000);
  assert.equal(d.local().orbs, 100);
  assert.equal(d.remote.meta.orbs, 100);
  assert.equal(d.uploads.length, 1);
  assert.equal(d.writes.length, 2);
  assert.notEqual(d.writes[0], d.writes[1]);
});

test('late download does not disguise a remote fork during upload preflight', () => {
  const d = device();
  let stale;
  d.download = (complete) => {
    if (!stale) {
      stale = complete;
      return;
    }
    d.download = null;
    complete(stale);
  };
  d.play(7);
  d.tick(16000);
  d.remote.meta.orbs = 33;
  d.tick(120000);
  assert.equal(d.remote.meta.orbs, 33);
  assert.equal(d.uploads.length, 0);
  assert(d.downloads.length >= 3);
  assert.notEqual(d.downloads[1], d.downloads[2]);
});

for (const mode of ['automatic', 'manual'])
  for (const op of ['create', 'update']) {
    test(mode + ' ' + op + ' must verify server content even on successful callback', async () => {
      const d = device({ remote: op === 'create' ? null : save() });
      d.onUpload = (o, file) => {
        d.remote = file;
        d.remote.meta.orbs = 71;
        d.slot.fileId++;
        o.success({ uuid: d.slot.uuid });
      };
      d.play(16);
      if (mode === 'automatic') d.tick(120000);
      else await assert.rejects(d.choose('local'));
      assert.equal(d.uploads.length, 1);
      assert.equal(d.local().orbs, 16);
      assert.equal(d.remote.meta.orbs, 71);
      assert.notEqual(d.b.syncStatus, '已同步云端');
      d.boot();
      d.tick(120000);
      assert.equal(d.uploads.length, 1);
      assert.equal(d.local().orbs, 16);
      assert.equal(d.remote.meta.orbs, 71);
    });
  }

for (const stage of ['write', 'readback']) {
  test('verified first account binding during ' + stage + ' keeps syncing', () => {
    const d = device();
    const bind = () => {
      d.account('A');
      d.m.onFirstOwnerBound();
    };
    if (stage === 'write') {
      d.write = (o, persist) => {
        d.write = null;
        persist();
        bind();
        o.success({});
      };
    } else {
      d.onUpload = (o, file) => {
        d.onUpload = null;
        d.remote = file;
        d.slot.fileId++;
        bind();
        o.success({ uuid: d.slot.uuid });
      };
    }
    d.play(17);
    d.tick(180000);
    assert(!d.b.cloudFrozen, d.b.cloudConflict);
    assert.equal(d.remote.meta.orbs, 17);
    assert.equal(d.uploads.length, 1);
    d.play(18);
    d.tick(180000);
    assert.equal(d.remote.meta.orbs, 18);
    assert.equal(d.uploads.length, 2);
  });
}

test('interrupted upload cannot resume under a different owner', () => {
  const d = device({ account: 'A' });
  d.play(15);
  d.account('B');
  d.boot();
  d.tick(120000);
  assert.equal(d.uploads.length, 0);
  assert.equal(d.local().orbs, 15);
  assert.equal(d.remote.meta.orbs, 5);
});

test('restart before initial upload to verified empty slot creates once', () => {
  const d = device({ account: 'A', remote: null });
  d.play(19);
  assert.equal(d.uploads.length, 0);
  for (let i = 0; i < 3; i++) {
    d.boot();
    d.tick(180000);
    assert.equal(d.local().orbs, 19);
    assert.equal(d.remote?.meta.orbs, 19);
    assert.deepEqual(
      d.uploads.map((x) => x.op),
      ['create'],
    );
  }
});

for (const change of ['new account', 'new remote']) {
  test('queued first upload checks ' + change + ' after restart', () => {
    const d = device({ account: 'A', remote: null });
    d.play(20);
    if (change === 'new account') d.account('B');
    else d.remote = envelope(save(12, 33));
    d.boot();
    d.tick(180000);
    assert.equal(d.uploads.length, 0);
    assert.equal(d.local().orbs, 20);
    assert.equal(d.remote?.meta.orbs, change === 'new account' ? undefined : 33);
  });
}

for (const mode of ['automatic', 'manual']) {
  test(mode + ' create requires a durable pending slot guard', async () => {
    const d = device({ remote: null });
    d.silent = (k, v) => k === 'mt_cloud_slot_v1' && v === 'pending';
    d.play(10);
    if (mode === 'automatic') d.tick(120000);
    else await assert.rejects(d.choose('local'));
    assert.equal(d.uploads.length, 0);
    assert.equal(d.local().orbs, 10);
    assert.equal(d.remote, null);
  });
  test(mode + ' throttle response cannot erase the current slot', async () => {
    const d = device({ remote: null });
    d.onUpload = (o) => {
      d.store.set('mt_cloud_slot_v1', 'replacement');
      o.fail({ errCode: 400001 });
    };
    d.play(10);
    if (mode === 'automatic') d.tick(1000);
    else await assert.rejects(d.choose('local'));
    assert.equal(d.uploads.length, 1);
    assert.equal(d.store.get('mt_cloud_slot_v1'), 'replacement');
  });
}

for (const mode of ['automatic', 'manual']) {
  test(mode + ' confirmation checks the original envelope before compatibility normalization', async () => {
    const d = device();
    d.onUpload = (o, file) => {
      d.remote = file;
      d.remote.revision--;
      d.remote.savedAt = 1;
      d.slot.fileId++;
      o.success({ uuid: d.slot.uuid });
    };
    d.play(25);
    if (mode === 'automatic') d.tick(1000);
    else await assert.rejects(d.choose('local'));
    assert.equal(d.uploads.length, 1);
    assert.equal(d.local().orbs, 25);
    assert.notEqual(d.b.syncStatus, '已同步云端');
    // Previously persisted legacy saves with a stale envelope remain readable.
    const snapshot = await d.b.inspectCloud();
    assert.equal(snapshot.remote.revision, snapshot.remote.meta.revision);
    assert.equal(snapshot.remote.savedAt, snapshot.remote.meta.savedAt);
    assert.equal(snapshot.remote.meta.orbs, 25);
  });
}

for (const mode of ['verified', 'chosen', 'first create']) {
  test(mode + ' owner survives a cold start with another binding', async () => {
    const d=device({account:'A',remote:mode==='first create'?null:save(5)});
    if (mode==='chosen') await d.choose('cloud');
    if (mode==='first create') d.play(9);
    const before=[...d.store].filter(([k])=>k.startsWith(key));
    d.account('B');
    d.boot();
    assert(d.m.saveWarning);
    d.play(80);
    d.tick(120000);
    assert.deepEqual([...d.store].filter(([k])=>k.startsWith(key)),before);
    assert.equal(d.uploads.length,0);
    d.account('A');
    d.boot();
    assert(!d.m.saveWarning);
    assert.equal(d.m.data.orbs,mode==='first create'?9:5);
  });
}
