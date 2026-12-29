/* MT.perf — one place that decides how hard the game draws.
 *
 * Decorative canvases (title sky, hero-select stage, camp backdrop, card
 * window FX, sprite previews) are pixel art animating at ~12fps, so they are
 * capped at 30fps everywhere. The battle canvas stays at 60fps unless the
 * device is weak or frames are measured to be slow, then it drops to 30.
 * `html.perf-low` lets CSS switch off purely decorative motion.
 *
 * Usage inside a rAF loop, before computing dt:
 *   if (MT.perf && !MT.perf.gate(this, 'bg')) { this.rafId = requestAnimationFrame(tick); return; }
 * Skipped frames don't touch lastTs, so dt simply covers the skipped time.
 *
 * Debug: ?perf=high or ?perf=low in the URL forces a mode.
 */
(function () {
  window.MT = window.MT || {};
  const ua = navigator.userAgent || '';
  const mobile = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua));
  const weak = mobile || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const force = (location.search.match(/[?&]perf=(high|low)/) || [])[1] || null;

  // Only game drawing callbacks opt in. Native RAF, timers, SDK callbacks,
  // transition completion and save checkpoints retain their own lifetimes.
  const blockers = new Set();
  const hosts = new Set([window.tap, window.wx].filter(Boolean));
  const lifecycle = new Set(['hidden', 'page', 'freeze', ...hosts]);
  const pending = new Set();
  const listeners = new Set();
  let baseCovered = false;
  function lifecycleHidden() {
    if (document.hidden) return true;
    for (const source of lifecycle) if (blockers.has(source)) return true;
    return false;
  }
  function visualBlocked(el) {
    if (blockers.size || document.hidden) return true;
    if (el === 'base') return baseCovered;
    return !!el?.closest?.('.visual-paused,.battle-frozen,.under-overlay');
  }
  function schedule(job) {
    if (job.id != null || visualBlocked(job.el)) return;
    // A cancelled native callback can still arrive after a WebView has thawed.
    // Only the newest callback may consume this logical drawing request.
    const run = now => {
      if (job.run !== run || !pending.has(job)) return;
      job.id = job.run = null;
      if (visualBlocked(job.el)) return;
      pending.delete(job);
      const fn = job.fn;
      fn(now);
    };
    job.run = run;
    job.queued = performance.now();
    job.id = requestAnimationFrame(run);
  }
  function unschedule(job) {
    const id = job.id;
    job.run = job.id = null;
    if (id != null) cancelAnimationFrame(id);
  }
  function requestVisualFrame(fn, el) {
    // Keep the handle stable across cancellation and resumption of native RAF.
    const job = {el, fn, id:null, run:null, queued:0};
    pending.add(job);
    schedule(job);
    return job;
  }
  function cancelVisualFrame(job) {
    if (!pending.delete(job)) return;
    unschedule(job);
  }
  function onVisualChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }
  function refreshVisuals(rearm = false) {
    for (const job of pending) {
      if (rearm || visualBlocked(job.el)) unschedule(job);
      if (job.id == null) schedule(job);
    }
    for (const fn of listeners) {
      try { fn(); } catch (err) { console.warn('Visual resume', err); }
    }
  }
  function coverVisuals(reason, covered) {
    if (blockers.has(reason) === !!covered) return;
    if (covered) blockers.add(reason);
    else blockers.delete(reason);
    // Invalidate foreground-only ad deadlines before timers can be frozen.
    if (covered && lifecycle.has(reason)) {
      try { window.MT.V14_TAP?.bridge?.suspendAdView?.(); }
      catch (err) { console.warn('Ad view suspension', err); }
    }
    document.documentElement.classList.toggle('visual-background', blockers.size > 0);
    refreshVisuals();
  }
  // A host may drop a queued RAF or skip the preceding hide event. Re-arm on
  // return even when that source had no recorded blocker. A matching show
  // releases only its own source until the game has positive focus or input.
  function foreground(reason, focused = false, trusted = false) {
    if (reason) blockers.delete(reason);
    if (document.hidden) {
      coverVisuals('hidden', true);
      return;
    }
    blockers.delete('hidden');
    if (focused) for (const source of lifecycle) blockers.delete(source);
    document.documentElement.classList.toggle('visual-background', blockers.size > 0);
    if (lifecycleHidden()) return;
    refreshVisuals(true);
    notifyAd(trusted);
  }
  function notifyAd(trusted) {
    // Rendering never determines whether a video earned a reward.
    try { window.MT.V14_TAP?.bridge?.recoverAdView?.(trusted); }
    catch (err) { console.warn('Ad view recovery', err); }
  }
  function recoverInput(event) {
    if (!event.isTrusted || document.hidden) return;
    if (lifecycleHidden()) return foreground(null, true, true);
    // Some WebViews restore a snapshot without sending any lifecycle signals.
    // A fresh gesture is enough to check pending work, without an idle timer.
    const now = performance.now();
    for (const job of pending) {
      if ((job.id == null || now - job.queued > 250) && !visualBlocked(job.el)) {
        refreshVisuals(true);
        break;
      }
    }
    notifyAd(true);
  }
  const visibility = () => document.hidden ? coverVisuals('hidden', true) : foreground('hidden');
  document.addEventListener('visibilitychange', visibility);
  document.addEventListener('freeze', () => coverVisuals('freeze', true));
  document.addEventListener('resume', () => foreground('freeze'));
  window.addEventListener('pagehide', () => coverVisuals('page', true));
  window.addEventListener('pageshow', () => foreground('page'));
  window.addEventListener('focus', event => {
    if (!document.hidden && (document.hasFocus?.() ?? event.isTrusted)) foreground(null, true);
  });
  for (const type of ['pointerdown', 'keydown', 'touchstart']) {
    window.addEventListener(type, recoverInput, {capture:true, passive:true});
  }
  if (document.hidden) coverVisuals('hidden', true);

  // Observe only scene roots. No subtree observer, layout reads or per-frame
  // queries of the card grid. Nested panels must not wake the underlying scene.
  function watchLayers() {
    const get = id => document.getElementById?.(id);
    const stage = get('stage');
    if (!stage || typeof MutationObserver !== 'function') return;
    const shown = id => {
      const el = get(id);
      return !!el && !el.hidden && !el.classList.contains('hidden');
    };
    const observed = new WeakSet();
    let previous = '';
    function sync() {
      for (const id of ['roster-modal','daily-modal','endless-chest','gift-modal','tavern-view',
                        'battle-view','hero-evo-modal','pack-ceremony-modal','pr-root','preview-studio-modal']) {
        const el = get(id);
        if (!el || observed.has(el)) continue;
        observed.add(el);
        observer.observe(el, {attributes:true,attributeFilter:['class','open','hidden']});
      }
      const gallery = !!get('frost-gallery');
      const dialog = !!get('save-manager') || !!get('player-confirm') || shown('endless-chest') || shown('daily-modal') ||
        !!get('gift-modal')?.open || shown('preview-studio-modal') || shown('hero-evo-modal');
      const book = shown('roster-modal') || gallery;
      const route = !!get('expedition-choice');
      const pack = shown('pack-ceremony-modal') || shown('pr-root') ||
        !!get('tavern-view')?.classList.contains('under-overlay');
      const frozen = !!get('battle-view')?.classList.contains('battle-frozen');
      const state = [gallery,dialog,book,route,pack,frozen].join();
      if (state === previous) return;
      previous = state;
      baseCovered = book || dialog || route;
      const pause = (id, yes) => get(id)?.classList.toggle('visual-paused', yes);
      for (const id of ['title-screen-view','deck-select-modal','battle-view']) pause(id,baseCovered);
      pause('tavern-view',baseCovered || pack);
      pause('roster-modal',gallery || dialog);
      pause('pr-root',book || dialog);
      pause('pack-ceremony-modal',book || dialog);
      pause('expedition-choice',book || dialog);
      refreshVisuals();
    }
    const observer = new MutationObserver(sync);
    observer.observe(stage,{childList:true});
    observer.observe(document.body,{childList:true});
    sync();
  }

  let busyUntil = 0, epoch = 0, lastGame = 0, slowFrames = 0;
  const perf = {
    lifecycleHidden, visualBlocked, coverVisuals, onVisualChange, requestVisualFrame, cancelVisualFrame,
    transitioning: false,
    // No permanent sampler. Reuse battle loop timestamps, including gated frames.
    get busy() { return this.transitioning || performance.now() < busyUntil; },
    interact(ms = 250) { busyUntil = Math.max(busyUntil, performance.now() + ms); },
    beginTransition() { this.transitioning = true; epoch++; },
    endTransition() {
      this.transitioning = false;
      this.interact(130);
    },
    low: force ? force === 'low' : weak,
    fps: { bg: 24, fx: 24, idle: 15, game: 60, payout: 30 },
    gate(obj, kind, maxFps = 60) {
      if (visualBlocked()) return false;
      const now = performance.now();
      if (kind === 'game' || kind === 'idle') {
        const gap = now - lastGame;
        lastGame = now;
        // A steady 30 Hz WebView is fine. Ignore the initial callback on resume.
        slowFrames = gap > 37 && gap < 230 ? slowFrames + 1 : Math.max(0,slowFrames - 1);
        if (slowFrames >= 2) {
          this.interact(850);
          slowFrames = 0;
        }
      }
      if (this.transitioning && kind !== 'game') {
        if (obj.__wipeEpoch === epoch) return false;
        obj.__wipeEpoch = epoch;
        obj.__perfT = now;
        return true;
      }
      const fps = Math.min(this.fps[kind] || 60, maxFps);
      if (obj.__perfT && now - obj.__perfT < 1000 / fps - 2) return false;
      obj.__perfT = now;
      return true;
    },
    setLow(on) {
      this.low = Boolean(on);
      this.fps.game = this.low ? 30 : 60;
      this.fps.bg = this.low ? 20 : 24;
      this.fps.fx = this.low ? 20 : 24;
      this.fps.idle = this.low ? 15 : 30;
      this.fps.payout = this.low ? 20 : 30;
      document.documentElement.classList.toggle('perf-low', this.low);
      window.MT.sprites?.startDomCanvasTicker?.();
      window.MT.livingUI?.rescan();
    }
  };
  perf.setLow(perf.low);
  // Tap and drag must get first use of the next few frames.
  if (mobile || perf.low) {
    const active = () => perf.interact();
    window.addEventListener('pointerdown', active, { passive: true, capture: true });
    window.addEventListener('pointermove', e => {
      if (e.buttons) active();
    }, { passive: true, capture: true });
  }

  // Watch real frame pacing for a few seconds while the page is visible; if the
  // median frame is slower than ~45fps, switch to low mode for the session.
  if (!force) {
    let samples = [];
    let last = 0;
    const mon = (t) => {
      if (document.visibilityState !== 'visible') { last = 0; requestVisualFrame(mon); return; }
      if (last) {
        const d = t - last;
        if (d < 200) samples.push(d);
      }
      last = t;
      if (samples.length < 150) { requestVisualFrame(mon); return; }
      samples.sort((a, b) => a - b);
      if (samples[Math.floor(samples.length / 2)] > 22 && !perf.low) perf.setLow(true);
    };
    setTimeout(() => requestVisualFrame(mon), 2500);
  }

  window.MT.perf = perf;
  watchLayers();
  // Some embedded runtimes keep the document visible when the app leaves.
  for (const host of hosts) {
    if (typeof host?.onHide !== 'function' || typeof host.onShow !== 'function') continue;
    try {
      host.onShow(() => foreground(host));
      host.onHide(() => coverVisuals(host, true));
    } catch (_) { /* The standard document lifecycle remains available. */ }
  }
})();
