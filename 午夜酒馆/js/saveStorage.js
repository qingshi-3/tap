// Only a confirmed first-save repair can select a fallback. Keep all account,
// cloud and receipt keys in the original store, including after a restart.
(() => {
  'use strict';
  const mt = window.MT = window.MT || {};
  const main = 'mt_v14_2_meta_v1', backup = main+'_backup', alternate = main+'_repaired';
  const host = window.tap, prefix = 'mt_repair_v1_', marker = 'tap-v1';
  const native = ['getStorageSync','setStorageSync','removeStorageSync'].every(k=>typeof host?.[k]==='function') ? {
    getItem(k) {
      const v = host.getStorageSync(prefix+k);
      if (v == null || v === '') return null;
      if (typeof v !== 'string') throw Error('Invalid device save');
      return v;
    },
    setItem: (k,v) => host.setStorageSync(prefix+k,v),
    removeItem: k => host.removeStorageSync(prefix+k)
  } : null;
  const altBackup = alternate+'_backup';
  const guards = [main,alternate,altBackup,backup,main+'_selected',main+'_has_choice',main+'_reward_retry',
    'mt_v14_1_meta_v1','mt_cloud_seen_v1','mt_cloud_slot_v1','mt_cloud_create_intent_v1',
    'mt_cloud_update_pending_v1'];
  let mode;
  function locate() {
    const alt = localStorage.getItem(alternate);
    if (alt == null) {
      if (localStorage.getItem(altBackup)!=null) throw Error('Missing alternate save');
      if (!mode && native) {
        // Web data may be evicted independently of host data. Do not import
        // an orphan across accounts or create a new profile over it.
        let orphan;
        try { orphan = native.getItem(main) || native.getItem(backup); }
        catch (_) { /* Some browsers expose an unsupported API without any marker. */ }
        if (orphan) throw Error('Unlinked device save');
      }
      return 'web';
    }
    if (localStorage.getItem(main)!=null) throw Error('Conflicting save locations');
    if (alt !== marker) return 'alternate';
    // Never mistake a missing or temporarily unreadable host API for a new game.
    if (!native || !native.getItem(main)) throw Error('Device save unavailable');
    return 'native';
  }
  function access(method,k,v) {
    if (k!==main && k!==backup) return localStorage[method](k,v);
    const current=locate();
    if (!mode) mode=current;
    if (current!==mode) throw Error('Save location changed');
    if (mode==='native') return native[method](k,v);
    const key = mode==='alternate' ? (k===main ? alternate : altBackup) : k;
    return localStorage[method](key,v);
  }
  mt.SaveStorage = {
    getItem: k => access('getItem',k),
    setItem: (k,v) => access('setItem',k,v),
    removeItem: k => access('removeItem',k),
    recoverFirst(raw) {
      const occupied = () => guards.some(k=>localStorage.getItem(k)!=null);
      if (mode!=='web' || occupied()) return false;
      try { localStorage.setItem(alternate,raw); } catch (_) { /* Check the result below. */ }
      if (localStorage.getItem(alternate)===raw && locate()==='alternate') {
        mode='alternate';
        return true;
      }
      if (occupied() || !native || native.getItem(main)!=null || native.getItem(backup)!=null) return false;
      // A small, durable Web marker is mandatory even when full saves only fit
      // in host storage. A host write alone cannot safely select a save on boot.
      try {
        native.setItem(main,raw);
        if (native.getItem(main)!==raw || occupied()) return false;
        localStorage.setItem(alternate,marker);
        if (locate()!=='native') return false;
        mode='native';
        return true;
      } finally {
        if (localStorage.getItem(alternate)==null && native.getItem(main)===raw) native.removeItem(main);
      }
    }
  };
})();
