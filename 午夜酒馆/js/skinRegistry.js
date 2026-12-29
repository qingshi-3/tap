// Cosmetics are local presentation preferences. Never put asset paths in a run or change hero data.
(function (MT) {
  'use strict';
  const catalog = new Map(), byHero = new Map(), modules = new Map(), ready = new Map();
  const pending = new Map(), failed = new Set(), choices = new Map(), requests = new Map();
  const key = heroId => 'mt_skin_v1_' + heroId;
  const list = heroId => (byHero.get(heroId) || []).slice();
  const original = heroId => byHero.get(heroId)?.[0];
  const storage = () => MT.SaveStorage || window.localStorage;

  function register(skin) {
    const { id, heroId, battle } = skin;
    if (catalog.has(id) || !heroId || !battle) throw Error('Invalid skin: '+id);
    if (!byHero.has(heroId)) byHero.set(heroId, []);
    byHero.get(heroId).push(skin);
    catalog.set(id, skin);
    // Native pixel skins use the existing HeroActors + choreography pipeline.
    if (!battle.script) {
      // A portrait-only skin inherits the native actor and FX of its hero.
      if (original(heroId) !== skin) skin.battle = { ...original(heroId).battle, ...battle };
      return;
    }
    Object.defineProperty(battle, 'partNames', { enumerable:true,
      get: () => modules.get(id)?.partNames || [] });
    Object.defineProperty(battle, 'chargeFx', { get: () => modules.get(id)?.chargeFx });
    battle.createRigAdapter = () => modules.get(id).createRigAdapter(ready.get(id).parts);
    battle.createVfxEngine = (w,h) => modules.get(id).createVfxEngine(w,h,ready.get(id).parts);
  }

  function selected(heroId) {
    const base = original(heroId);
    if (!base || byHero.get(heroId).length === 1) return base?.id;
    if (!choices.has(heroId)) {
      let saved;
      try { saved = catalog.get(storage().getItem(key(heroId))); } catch (_) {}
      choices.set(heroId, saved?.heroId === heroId ? saved.id : base.id);
    }
    return choices.get(heroId);
  }

  function resolve(heroId) {
    const id = selected(heroId);
    return ready.has(id) ? catalog.get(id) : original(heroId);
  }

  // Keep the original metadata immutable even when effective heroes are cloned for a saved battle.
  function view(hero) {
    if (!hero || !byHero.has(hero.id)) return hero;
    const id = selected(hero.id);
    if (id !== original(hero.id).id && !ready.has(id) && !failed.has(id)) load(id);
    const current = resolve(hero.id);
    if (current === original(hero.id)) return hero;
    const p = current.portrait;
    return { ...hero, portrait:p.card, cutout:p.cutout, portraitBg:null, portraitChar:null,
      avatarPos:p.avatarPos || hero.avatarPos, slicePos:p.slicePos || hero.slicePos };
  }

  function notify(skin) {
    const {heroId,id:skinId} = skin;
    // A cold resume can paint the default avatar before the optional chunk finishes.
    if (MT.app?.run?.hero?.id === heroId) {
      const p = skin.portrait;
      for (const img of document.querySelectorAll('#bt-hero-avatar, .camp-hero-ava, #bt-cutin-char, #v20-evo-portrait, .ace-reward .ace-companion img, #v20-dnf-char, #v20-dnf-ghost')) {
        const src = img.getAttribute('src');
        const prev = byHero.get(heroId).find(s=>s.portrait.card===src || s.portrait.cutout===src);
        if (!prev) continue;
        const isCutout = prev.portrait.cutout===src;
        img.src = isCutout ? p.cutout : p.card;
        if (!isCutout) img.style.objectPosition = img.matches('#v20-evo-portrait,.ace-companion img') ? p.slicePos : p.avatarPos;
      }
    }
    window.dispatchEvent(new CustomEvent('mt-skin-change', {detail:{heroId,skinId}}));
  }

  function loadModule(skin) {
    if (modules.has(skin.id)) return Promise.resolve(modules.get(skin.id));
    return new Promise((ok,fail) => {
      const script = document.createElement('script');
      const done = () => {
        clearTimeout(timer);
        script.onload = script.onerror = null;
        script.remove();
        const implementation = modules.get(skin.id);
        if (implementation) ok(implementation); else fail();
      };
      const timer = setTimeout(done, 10000);
      script.onload = script.onerror = done;
      script.src = skin.battle.script;
      document.head.append(script);
    });
  }

  function image(src) {
    return new Promise((ok,fail) => {
      const img = new Image();
      const timer = setTimeout(()=>finish(false),10000);
      function finish(valid) {
        clearTimeout(timer);
        img.onload = img.onerror = null;
        if (valid && img.naturalWidth) ok(img); else fail();
      }
      img.onload = () => finish(true);
      img.onerror = () => finish(false);
      img.decoding = 'async';
      img.src = src;
    });
  }

  async function prepare(skin) {
    const {id,heroId,portrait,battle} = skin;
    try {
      const mod = battle.script ? await loadModule(skin) : battle;
      const parts = Object.create(null);
      const [card,cutout] = await Promise.all([
        image(portrait.card), image(portrait.cutout),
        ...mod.partNames.map(async name => {
          parts[name] = await image(battle.assetBasePath + name + '.png');
        })
      ]);
      ready.set(id,{card,cutout,parts});
      failed.delete(id);
      if (selected(heroId) === id) notify(skin);
      return skin;
    } catch (_) {
      failed.add(id);
      return original(heroId);
    } finally { pending.delete(id); }
  }

  function load(id) {
    const skin = catalog.get(id);
    if (!skin || skin === original(skin.heroId) || ready.has(id)) return Promise.resolve(skin);
    if (!pending.has(id)) pending.set(id,prepare(skin));
    return pending.get(id);
  }

  async function equip(heroId,id) {
    if (!catalog.has(id) || catalog.get(id).heroId !== heroId) return false;
    const ticket = {};
    requests.set(heroId,ticket);
    const skin = await load(id);
    if (skin?.id !== id || requests.get(heroId) !== ticket) return false;
    try { storage().setItem(key(heroId),id); } catch (_) { return false; }
    choices.set(heroId,id);
    notify(skin);
    return true;
  }

  for (const h of MT.V14_META.HEROES_META) {
    register({
      id:h.id+'_default', heroId:h.id, name:h.title || h.name, tag:'默认',
      description:h.id==='hero_01' ? '剑势蓄满，拔刀斩出绯红樱花。' : h.skillName,
      portrait:{card:h.portrait, cutout:h.cutout, avatarPos:h.avatarPos, slicePos:h.slicePos},
      moves:h.id==='hero_01' ? ['拔刀斩','十字斩','三连斩'] : [h.skillName],
      battle:{renderMode:'pixel',partNames:[],assetBasePath:'./assets/heroes/cast/',
        createRigAdapter:()=>MT.HeroActors,createVfxEngine:()=>MT.vfx}
    });
  }

  const whale = './assets/skins/hero_01_whale/';
  register({
    id:'hero_01_whale', heroId:'hero_01', tag:'皮肤', name:'大肥鱼鲸鱼娘',
    description:'出手一次盛一碗，吃饱拍盆唤鲸来。', moves:['小鲸跃击','大鲸横冲','巨鲸破浪'],
    portrait:{card:whale+'portrait/portrait_card.png',cutout:whale+'portrait/portrait_cutout.png',
      avatarPos:'50% 10%',slicePos:'50% 0%'},
    battle:{renderMode:'hd_spine2d',assetBasePath:whale+'hd_parts/',script:'./js/skins/hero_01_whale.js?v=4'},
    hooks:{
      // Three normal strikes fill the three tiers at 33, 66, 100. Respect evolved thresholds.
      energy:(count,every=3)=>Math.min(100,Math.max(0,Math.floor(100*count/Math.max(1,every))))
    }
  });

  MT.Skins = {register, list, selected, resolve, view, load, equip,
    registerModule(id,impl) { if (catalog.has(id)) modules.set(id,impl); }
  };
})(window.MT);
