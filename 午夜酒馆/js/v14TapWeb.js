// TapTap Web SDK only. The host already reports login. Keep the SDK's own
// browser device identity and never invent an account or duplicate host login.
(() => {
  const MT = window.MT = window.MT || {};
  if (MT.V14_ANALYTICS) return;
  const sdk = MT.tapDBWeb;
  if (!sdk || (!globalThis.tap && /^(localhost|127\.0\.0\.1|)$/.test(location.hostname))) return;
  let launched = false;
  const build = 'h5_web_1228_recovery';
  function emit(name, fields, rejected) {
    try {
      const properties = { test_build: build };
      for (const [key, value] of Object.entries(fields)) {
        if (typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value)) properties[key] = value;
      }
      sdk.logEvent(name, properties)?.catch?.(rejected);
    } catch (_) { rejected(); }
  }
  const track=(name,fields={})=>emit(name,fields,()=>{});
  // Keep diagnostics out of the save/settlement stack and out of localStorage.
  // Separate budgets keep a noisy board or routine writes from crowding out
  // the first storage failure and the subsequent recovery.
  const budgets = new Map(), startup = [], priority = [];
  const token = value => typeof value === 'string' && /^[a-z][a-z_]{0,47}$/.test(value);
  const counters = ['code', 'attempt', 'total', 'done', 'failed', 'elapsed_ms', 'blocked_ms'];
  function health(domain, stage, result, reason, fields = {}) {
    try {
      if ((domain !== 'save' && domain !== 'honor') || !token(stage) || !token(result) || !token(reason)) return;
      const data = { stage, result, reason };
      for (const key of counters) {
        const n = fields?.[key];
        if (Number.isSafeInteger(n) && (key === 'code' || n >= 0)) data[key] = n;
      }
      const board = fields?.board;
      if (domain === 'honor' && typeof board === 'string' &&
          Object.prototype.hasOwnProperty.call(MT.HONOR_BOARD_IDS || {}, board)) data.board = board;

      const lane = result === 'recovered' ? 'recovery' :
        ['ok', 'success', 'start', 'done'].includes(result) ? 'normal' : 'issue';
      const important = domain === 'save'
        ? ['cloud_read','cloud_write','cloud_inspect','choice'].includes(stage)
        : stage === 'gate' || stage === 'sync';
      const bucket = domain + ':' + lane + (important ? ':'+stage : '');
      const now = Date.now();
      let budget = budgets.get(bucket);
      // Distinct player choices in one session must not suppress one another.
      const windowMs = stage === 'choice' ? 5000 : lane === 'normal' ? 300000 : 60000;
      if (!budget || now < budget.start || now - budget.start >= windowMs) {
        budget = { start: now, seen: new Set() };
        budgets.set(bucket, budget);
      }
      const signature = [stage, result, reason, data.board].join(':');
      if (budget.seen.size >= 48 || budget.seen.has(signature)) return;
      budget.seen.add(signature);
      // Keep app_launch first. A rejected SDK call must not consume the
      // signature for a later genuine attempt. The SDK owns transport retries.
      const send=()=>Promise.resolve().then(()=>emit(domain+'_health',data,
        ()=>budget.seen.delete(signature))).catch(()=>{});
      if (launched) send();
      else if (important && priority.length<32) priority.push(send);
      else if (startup.length<32) startup.push(send);
    } catch (_) { /* Diagnostics must never affect a save or submit decision. */ }
  }
  MT.health = health;
  function launch() {
    if (launched) return;
    try {
      sdk.init({ clientId: '9opi9ih1qitrkwnwza', channel: 'taptap_h5', appVersion: build,
        disableAutoLogDeviceLogin: true })?.catch?.(() => {});
      launched = true;
      track('app_launch', { launch_ms: Math.round(performance.now()) });
      priority.splice(0).forEach(send=>send());
      startup.splice(0).forEach(send=>send());
    } catch (_) { console.warn('[TapDB] Web SDK initialization failed'); }
  }
  MT.V14_ANALYTICS = { launch, track };
})();
