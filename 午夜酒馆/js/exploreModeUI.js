// The choice belongs to this visit to hero selection. Resuming uses the saved run.
(() => {
  'use strict';
  const MT = window.MT = window.MT || {};

  const tier = lv => lv ? '进阶 ' + lv : '标准';

  // A resumed map belongs to the saved run. News and hero selection always
  // preview a fresh expedition, even if game.run still points to an old one.
  function rewardChart(meta, run) {
    const selected = run ? run.ascension || 0 : meta.data.selectedAscension || 0;
    const shards = (lv, mult) => run?.explore?.version === 1
      ? meta.calcRunShards(8, true, mult, lv)
      : MT.Exploration.clearShards(meta, lv, mult);
    const row = (heading, value) => `<span role="row"><strong role="rowheader">${heading}</strong>${
      MT.V14_META.ASCENSIONS.map(a => {
        const active = selected === a.lv ? ' class="current"' : '';
        return `<span role="cell"${active}>${value(a)}</span>`;
      }).join('')
    }</span>`;
    return `<span class="em-rewards" role="table" aria-label="第八章通关奖励">
      ${row('通关碎片', a => tier(a.lv))}
      ${row('自选或试用', a => shards(a.lv, 1))}
      ${row('随机主将', a => shards(a.lv, 1.25))}
      ${row('首通宝珠', a => !a.firstClearOrbs ? '—' :
        meta.data.clearedAscensions.includes(a.lv) ? '已领' : '+' + a.firstClearOrbs)}
    </span>`;
  }

  function mapGuide(version) {
    if (version == null || version === 4) return `<span><strong>三幕八章</strong>共 33 站，沿线选路。奇遇会影响后续战斗、招募或酒馆。</span>
      <span><strong>招募和消费</strong>每章首场路战免费选人，第 2、3 章多一次。精英另给秘宝。五家酒馆可直接购买。</span>
      <span><strong>营地二选一</strong>战后保留生命。营地可恢复 30 点生命，或训练一名队员，每人限一次。</span>
      <span><strong>整编</strong>基础卡和学徒按幕升至 1、3、5 级，训练再升 3 级。第 3、6 章过关可换人。</span>`;
    if (version === 1 || version === 2) {
      const map = version === 1
        ? '<span><strong>旧版八章</strong>沿用旧地图和奖励。选路后揭晓敌人，问号奇遇在前哨战胜利后揭晓。</span>'
        : `<span><strong>三幕八章</strong>26～30 战，首领逐幕增强。左右拖动看路线，问号在前哨战胜利后揭晓。</span>
          <span><strong>第 2 章起</strong>先遣 → 支援 → 前哨 → 首领。救援招募 2 金，轮换 3 金，均可放弃。</span>`;
      return map + '<span><strong>删牌机会</strong>第 3 章的送别营和第 6 章的边境换防可让队员离队，至少保留 8 人。</span>';
    }
    return `<span><strong>三幕八章</strong>26～30 战。各路共用章首领，战后沿原路前进。问号奇遇抵达后揭晓。</span>
      <span><strong>沿途商店</strong>行商随路线移动，走完标「店」的地点就进店。前七章章末另有商店。</span>
      <span><strong>删牌机会</strong>第 3、6 章首领战后，可在送别营、边境换防让队员离队，至少保留 8 人。</span>`;
  }

  function explain(game, choose, backLabel, run) {
    if (document.getElementById('player-confirm')) return;
    // The standard dialog owns focus, Escape and save-manager exclusion.
    // In read-only help its empty options list leaves just the return button.
    game.askPlayer(backLabel==='返回首页'?'版本更新 · 探索远征体验版':'探索远征 · 体验版', '', '选择探索远征', choose,
      choose ? null : [], backLabel);
    const dialog = document.getElementById('player-confirm');
    dialog.classList.add('explore-mode-help');
    if(!run||run.explore?.version===4)dialog.classList.add('journey-guide');
    dialog.querySelector('#player-confirm-desc').innerHTML = `
      ${mapGuide(run?.explore?.version)}
      <span><strong>十王连战</strong>打赢第 8 章就能领奖。可用通关阵容再战十王，胜后回血，途中无成长。</span>
      ${rewardChart(game.meta, run)}
      <span><strong>共用进度</strong>主将、进阶和首通奖励与经典共用。新开局会替换旧存档。</span>
      <small>体验版将根据游玩数据持续调整。经典远征保留，冲榜、无尽和每日宝箱请选经典。</small>`;
  }

  function preview(game, output) {
    const {meta, previewHeroId} = game;
    output.hidden = !game._exploreNext || meta.isPreviewHero(previewHeroId);
    if (output.hidden) return;
    const {selectedAscension: lv = 0, unlockedHeroes, clearedAscensions} = meta.data;
    const trial = !meta.isHeroUnlocked(previewHeroId);
    const standard = MT.Exploration.clearShards(meta, lv, 1);
    const random = !trial && unlockedHeroes.length >= 2
      ? ' · 随机 ' + MT.Exploration.clearShards(meta, lv, 1.25) : '';
    const orbs = !clearedAscensions.includes(lv) && meta.getAscension(lv).firstClearOrbs;
    output.innerHTML = `<strong>${tier(lv)}</strong><span>${trial ? '试用' : ''}通关 ${standard} 碎片${random}
      ${orbs ? `<span>首通另得 ${orbs} 宝珠</span>` : ''}</span>`;
  }

  function mount(game) {
    const back = document.getElementById('v17-corner-back');
    if (!back) return;
    let group = document.getElementById('explore-mode');
    if (!group) {
      group = document.createElement('div');
      group.id = 'explore-mode';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', '远征模式');
      group.innerHTML = `
        <button type="button" id="mode-classic">经典远征</button>
        <button type="button" id="mode-explore">探索远征<small>体验版</small></button>
        <button type="button" id="mode-explain" aria-label="探索远征玩法与奖励" title="探索远征玩法与奖励">?</button>
        <output id="mode-rewards" hidden></output>`;
      back.after(group);
      function select(explore) {
        game._exploreNext = explore;
        game.audio?.playPickup();
        mount(game);
      }
      group.querySelector('#mode-classic').onclick = () => {
        if (game._exploreNext) select(false);
      };
      group.querySelector('#mode-explore').onclick = () => {
        if (!game._exploreNext) explain(game, () => select(true), '保留经典远征');
      };
      group.querySelector('#mode-explain').onclick = () => explain(game, null, '返回选将');
    }
    group.querySelector('#mode-classic').setAttribute('aria-pressed', String(!game._exploreNext));
    group.querySelector('#mode-explore').setAttribute('aria-pressed', String(!!game._exploreNext));
    preview(game, group.querySelector('#mode-rewards'));
  }

  MT.ExploreModeUI = {
    mount,
    reset(game) { game._exploreNext = false; },
    news(game) { explain(game, null, '返回首页'); },
    help(game) { explain(game, null, '返回地图', game.run); }
  };
})();
