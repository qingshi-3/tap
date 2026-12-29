// One foreground clock for the active expedition. Intervals are real elapsed
// milliseconds, including at 2x and 4x speed. Only counters survive a reload.
(() => {
  'use strict';
  const MT = window.MT = window.MT || {};
  if (MT.RunClock) return;

  const IDLE_MS = 90000;
  const SAVE_MS = 30000;
  const now = () => Math.floor(performance.now());
  let current = null, battle = false, fast = false;
  let paused = false, ad = false, away = false, hidden = document.hidden;
  let cursor = 0, deadline = 0, timer = null, dirty = false, checkpoint = null;

  function counters(saved, wave) {
    const ms = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
    const active_ms = ms(saved?.active_ms);
    const fast_ms = Math.min(active_ms, ms(saved?.fast_ms));
    const same = saved && saved.wave === wave;
    const chapter_ms = same ? Math.min(active_ms, ms(saved.chapter_ms)) : 0;
    const chapter_fast_ms = same ? Math.min(chapter_ms, fast_ms, ms(saved.chapter_fast_ms)) : 0;
    return { active_ms, chapter_ms, fast_ms, chapter_fast_ms };
  }

  function running() {
    return current && !paused && !ad && !hidden && !away;
  }

  function settle(t) {
    if (!current) return;
    const c = current.playClock;
    const dt = running() ? Math.max(0, Math.min(t, deadline) - cursor) : 0;
    cursor = t;
    if (dt) {
      c.active_ms += dt;
      c.chapter_ms += dt;
      if (battle && fast) {
        c.fast_ms += dt;
        c.chapter_fast_ms += dt;
      }
      dirty = true;
    }
    // The controller can advance run.wave before opening the next shop.
    if (c.wave !== current.wave) {
      c.wave = current.wave;
      c.chapter_ms = c.chapter_fast_ms = 0;
      dirty = true;
    }
  }

  function flush() {
    clearTimeout(timer);
    timer = null;
    if (!dirty || !current || !checkpoint) return;
    dirty = false;
    try { checkpoint(current); } catch (_) { dirty = true; }
  }

  function schedule() {
    if (timer !== null || !checkpoint || !running() || cursor >= deadline) return;
    timer = setTimeout(() => {
      settle(now());
      flush();
      schedule();
    }, SAVE_MS);
  }

  function activate(t) {
    cursor = t;
    deadline = t + IDLE_MS;
    schedule();
  }

  // Independent blockers prevent pageshow, ad close or a manual resume from
  // reactivating time while another blocker still holds.
  function changeBlocker(update) {
    const before = running(), t = now();
    settle(t);
    update();
    if (before && !running()) flush();
    else if (!before && running()) activate(t);
  }

  function stop() {
    settle(now());
    flush();
    current = null;
    paused = battle = fast = dirty = false;
  }

  function start(run, inBattle = false) {
    if (!run || run.isTutorial) return stop();
    if (current !== run) {
      const prior = current && current.runId && current.runId === run.runId ? current.playClock : null;
      stop();
      const saved = prior && prior.active_ms >= (run.playClock?.active_ms || 0) ? prior : run.playClock;
      run.playClock = { wave: run.wave, ...counters(saved, run.wave) };
      current = run;
      fast = run.battleSpeed === 2 || run.battleSpeed === 4;
    } else settle(now());
    hidden = document.hidden;
    paused = false;
    battle = !!inBattle;
    activate(now());
  }

  function activity(event) {
    // A missing pageshow/visibilitychange must not pause the next chapter.
    // Restart from this gesture, without counting the time spent away.
    if (event?.isTrusted && !document.hidden && (away || hidden)) {
      changeBlocker(() => { away = hidden = false; });
    }
    if (!running()) return;
    const t = now();
    settle(t);
    activate(t);
  }
  for (const type of ['pointerdown', 'touchstart', 'keydown', 'wheel']) {
    document.addEventListener(type, activity, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => changeBlocker(() => { hidden = document.hidden; }));
  window.addEventListener('pagehide', () => changeBlocker(() => { away = true; }));
  window.addEventListener('pageshow', () => changeBlocker(() => { away = false; hidden = document.hidden; }));

  MT.RunClock = {
    start, stop,
    setBattle(value) { settle(now()); battle = !!value; },
    setSpeed(value) { settle(now()); fast = value === 2 || value === 4; },
    setAd(value) { changeBlocker(() => { ad = !!value; }); },
    pause() { changeBlocker(() => { paused = true; }); },
    resume() { changeBlocker(() => { paused = false; }); },
    read(run = current) {
      if (run && run === current) settle(now());
      return counters(run && !run.isTutorial ? run.playClock : null, run?.wave);
    },
    onCheckpoint(fn) {
      checkpoint = typeof fn === 'function' ? fn : null;
      if (!checkpoint) { clearTimeout(timer); timer = null; }
      else schedule();
    }
  };
})();
