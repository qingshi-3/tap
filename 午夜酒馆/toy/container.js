// Load only in Bilibili. Ordinary browsers keep the game's rotation prompt.
(() => {
  async function init() {
    const sdk = window.toy;
    if (!sdk?.isSupport) return;
    const apply = state => {
      const inset = state?.safeArea;
      if (!inset) return;
      const probe = document.getElementById('safe-area-probe');
      for (const side of ['top','right','bottom','left']) {
        const value = Math.max(0, Number(inset[side]) || 0);
        probe.style.setProperty('padding-'+side, 'max(env(safe-area-inset-'+side+',0px), '+value+'px)');
      }
      window.MT?.app?.fitViewport();
    };
    const supported = key => sdk.isSupport(key).catch(()=>false);
    if (await supported('onContainerChange')) {
      try { sdk.onContainerChange(apply); } catch {}
    }
    if (await supported('setContainerMode')) {
      await sdk.setContainerMode({orientation:'landscape', immersive:true}).catch(()=>{});
    }
    if (await supported('getContainerState')) await sdk.getContainerState().then(apply);
  }
  const start = () => init().catch(()=>{});
  if (window.toy) return start();
  if (!/bili(?:bili|app)|BiliDroid/i.test(navigator.userAgent) && !/(^|\.)bilibili\.com$/.test(location.hostname)) return;
  const script = document.createElement('script');
  script.src = 'https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js';
  script.async = true;
  script.onload = start;
  document.head.appendChild(script);
})();
