'use strict';
const assert = require('node:assert/strict');

// Run first on a fresh title page. Browser timings overlap (ensure includes _initGraph).
module.exports = async function(page, measure) {
  const result = {};
  const wait = test => page.waitForFunction(test, null, {timeout: 12000, polling: 20});
  const touch = await page.evaluate(() => {
    const a = window.MT.audio;
    if (a._unlocked || a.ctx || a.muted || document.hidden) throw Error('需在尚未交互的前台首页测量首触');
    const p = window.__perfAudio = { calls: {}, undo: [], buffers: [] };
    for (const key of ['ensure', '_initGraph', '_buildNoisePool', '_loadBgm', '_trackVoice']) {
      const original = a[key];
      if (typeof original !== 'function') continue;
      const own = Object.hasOwn(a, key);
      p.undo.push(() => { if (own) a[key] = original; else delete a[key]; });
      a[key] = function(...args) {
        const start = performance.now();
        const value = original.apply(this, args);
        const record = () => (p.calls[key] ||= []).push(performance.now() - start);
        if (key === '_loadBgm') value.then(record, record);
        else record();
        if (key === 'ensure' && p.calls.ensure.length === 1) {
          p.noiseMs = (p.calls._buildNoisePool || []).reduce((n,ms) => n + ms, 0);
        }
        if (key === '_trackVoice' && args[0].buffer) p.buffers.push(args[0].buffer);
        return value;
      };
    }
    for (const type of ['pointerdown','click']) {
      const sample = e => { if (e.isTrusted) p[type] = performance.now(); };
      window.addEventListener(type, sample, { capture:true, once:true });
      p.undo.push(() => window.removeEventListener(type, sample, true));
    }
    return navigator.maxTouchPoints > 0;
  });
  const press = selector => touch ? page.tap(selector) : page.click(selector);
  try {
    await measure('音频 · 真实首触打开适龄提示', async () => {
      await press('#btn-title-age');
      await page.waitForSelector('#roster-modal:not(.hidden)');
    });
    await measure('音频 · 解锁与首页音乐就绪', async () => {
      await wait(() => MT.audio._unlocked && MT.audio.ctx?.state === 'running' &&
        (MT.audio._bgmPlayer || MT.audio._bgmTimer));
      result.unlock = await page.evaluate(() => {
        const p = __perfAudio, a = MT.audio, c = p.calls;
        return { trusted: p.click >= p.pointerdown, pointerToClickMs: p.click - p.pointerdown,
          ensureMs: c.ensure?.[0], graphMs: c._initGraph?.[0],
          noiseMs: p.noiseMs, fetchAndDecodeMs: c._loadBgm?.[0],
          sampleRate: a.ctx.sampleRate, track:a._bgmTrack, loop:!!a._bgmPlayer?.source.loop };
      });
      assert(result.unlock.trusted && result.unlock.loop && result.unlock.track === 'camp');
    });
    await press('#rm-close-btn');

    async function sound(noise) {
      const info = await page.evaluate(noise => {
        const a = MT.audio, p = __perfAudio;
        const analyzer = p.analyzer = a.ctx.createAnalyser();
        analyzer.fftSize = 8192;
        p.samples = new Float32Array(analyzer.fftSize);
        a.sfxBus.connect(analyzer);
        const before = a.activeVoices;
        p.buffers = [];
        const t = performance.now();
        a.playPickup();
        if (noise) for (const kind of ['white','pink','brown']) a.noise(.16, .03, 1100, 0, {kind});
        return { scheduleMs:performance.now()-t, voices:a.activeVoices-before,
          buffers:new Set(p.buffers).size, lengths:p.buffers.map(b=>b.duration) };
      }, noise);
      assert.equal(info.voices, noise ? 5 : 2);
      assert.equal(info.buffers, noise ? 3 : 0);
      await wait(() => {
        const p = __perfAudio;
        if (!(p.peak > .0001)) {
          p.analyzer.getFloatTimeDomainData(p.samples);
          let peak = 0;
          for (let i = 0; i < p.samples.length; i += 4) peak = Math.max(peak, Math.abs(p.samples[i]));
          p.peak = peak;
        }
        return p.peak > .0001 && MT.audio.activeVoices === 0;
      });
      info.peak = await page.evaluate(() => {
        const p = __perfAudio, peak = p.peak;
        MT.audio.sfxBus.disconnect(p.analyzer);
        p.analyzer = null; p.peak = 0;
        return peak;
      });
      return info;
    }
    await measure('音频 · 首次音效与三种噪声', async () => { result.sfx = await sound(true); });
    await measure('音频 · 模拟切后台', async () => {
      await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
      await wait(() => MT.audio._backgrounded && MT.audio.ctx.state === 'suspended' && !MT.audio._bgmPlayer);
      result.pausedAt = await page.evaluate(() => {
        const a = MT.audio;
        a.playPickup();
        if (a.activeVoices) throw Error('后台仍新建音效');
        return a._bgmOffsets.camp;
      });
    });
    await measure('音频 · 模拟返回与续播', async () => {
      await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
      await wait(() => !MT.audio._backgrounded && MT.audio.ctx.state === 'running' && MT.audio._bgmPlayer?.source.loop);
      result.resumedAt = await page.evaluate(() => MT.audio._bgmPlayer.offset);
      assert.equal(result.resumedAt, result.pausedAt);
    });
    await measure('音频 · 恢复后音效', async () => { result.afterResume = await sound(false); });
    return result;
  } finally {
    await page.evaluate(() => {
      const p = window.__perfAudio;
      if (p.analyzer) MT.audio.sfxBus.disconnect(p.analyzer);
      for (const undo of p.undo) undo();
      if (MT.audio._backgrounded) window.dispatchEvent(new Event('pageshow'));
      delete window.__perfAudio;
    });
  }
};
