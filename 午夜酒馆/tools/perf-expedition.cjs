'use strict';
const assert = require('node:assert/strict');

// Run only in a disposable local profile. Exercise real UI input, strike animations,
// victory, hero evolution, shops and saves. Shorten fights by lowering remaining enemy
// HP after deployment. This is an automated rendering workload, not a balance test.
async function expedition(page, measure, _cycles, natural = false) {
  const action = await page.evaluate(() => navigator.maxTouchPoints > 0) ? 'tap' : 'click';
  const press = selector => page.locator(selector).first()[action]();
  const visible = selector => page.locator(selector).first().waitFor({ state: 'visible' });
  const settled = () => page.waitForFunction(() => !MT.app.transition?.active);
  const stats = { fixture: natural ? "Single-card attacks, original HP and speed" : 'Enemy HP capped at 90% of forecast strike damage, 2x battle speed',
    chapters: 0, battles: 0, strikes: 0, cards: 0, shops: 0, recruits: 0, evolutions: 0 };
  let runId;

  async function drag(uid, slot) {
    const [x, y, tx, ty] = await page.evaluate(([uid, slot]) => {
      const card = [...document.querySelectorAll('#bt-cards-row .v14-card')]
        .find(el => el.dataset.uid === String(uid));
      if (!card) throw Error('手牌未渲染 ' + uid);
      const r = card.getBoundingClientRect();
      const c = document.getElementById('battle-canvas').getBoundingClientRect();
      const dest = MT.V14_DATA.SLOT_X[slot] / 1280;
      const rotated = MT.hupuViewport && innerWidth < innerHeight;
      return [r.left + r.width * (rotated ? .55 : .28), r.top + r.height * (rotated ? .28 : .45),
        c.left + c.width * (rotated ? .5 : dest), c.top + c.height * (rotated ? dest : .5)];
    }, [uid, slot]);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(tx, ty, { steps: 5 });
    await page.mouse.up();
    assert.equal(await page.evaluate(i => MT.app.battle.slots[i]?.uid, slot), uid, '出牌未落入目标位');
    stats.cards++;
  }

  async function fight(wave, stage) {
    await press(stats.battles ? '#btn-shop-next' : '#btn-prep-start');
    await page.waitForFunction(([wave, stage]) => {
      const a = MT.app, b = a.battle;
      return !a.busy && !a.transition?.active && a.run?.phase === 'battle' &&
        b?.wave === wave && b.stage === stage && b.hand?.length > 0;
    }, [wave, stage]);
    const id = await page.evaluate(() => MT.app.run.runId);
    if (!runId) runId = id;
    assert(runId && runId === id, '出征中途切换存档');
    if (!natural && await page.evaluate(() => MT.app.speed === 1)) {
      await page.evaluate(()=>{MT.app.run.speedUnlocked=true; MT.app.syncBattleSpeed?.();});
      await press('#bt-speed-btn');
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      const cards = await page.evaluate(() => {
        const b = MT.app.battle;
        return b.hand.filter(h => !h.isCurse && h.uid !== b.disarmedUid)
          .sort((a, b) => b.atk - a.atk).slice(0, b.slot3Locked ? 2 : 3).map(h => h.uid);
      });
      assert(cards.length > 0, '没有可用手牌');
      if (natural) cards.length = 1;
      for (const [i, uid] of cards.entries()) await drag(uid, i);
      const round = natural ? await page.evaluate(() => MT.app.battle.round) : await page.evaluate(() => {
        const a = MT.app, b = a.battle;
        const fc = MT.V14_ENGINE.forecast(b, b.slots, a.getRemainingHand());
        if (!Number.isFinite(fc.directDmg)) throw Error('缺少伤害预览');
        b.bossHp = Math.min(b.bossHp, Math.max(1, Math.floor(fc.directDmg * .9)));
        return b.round;
      });
      await press('#btn-bt-strike');
      stats.strikes++;
      await page.waitForFunction(r => document.querySelector('#payout-modal.po-open') ||
        (!MT.app.busy && MT.app.battle?.round > r), round, { timeout: 25000 });
      if (await page.locator('#payout-modal.po-open').count()) return;
    }
    if (natural) return;
    throw Error('未在三回合内进入结算 ' + wave + '/' + stage);
  }

  async function recruit() {
    const phase = name => page.waitForFunction(n => MT.app.packReveal?.phase === n, name);
    const size = await page.evaluate(() => MT.app.run.roster.length);
    await press('.camp-pack.hero:not(.poor):enabled');
    await press('#sdp-btn-confirm');
    await phase('sealed');
    await press('#pr-root .pr-pack');
    await phase('dealt');
    await press('#pr-root [data-act="all"]:enabled');
    await phase('pick');
    await press('#pr-root .pr-card[data-i="0"]');
    await phase('idle');
    assert.equal(await page.evaluate(() => MT.app.run.roster.length), size + 1);
    stats.recruits++;
  }

  await measure('expedition_start', async () => {
    await page.evaluate(() => {
      const a = MT.app;
      if (a.meta.data.activeRun) throw Error('请使用全新隔离存档');
      Object.assign(a.meta.data, { tutorialDone: true, tipsOff: true });
      MT.tips?.clear?.();
      a.previewHeroId = 'hero_01';
      a.updateTitleSavedSlot();
    });
    await press('#btn-title-enter');
    await visible('#btn-prep-start');
    await settled();
  });
  if (natural) {
    await measure('前三轮原血量出击', () => fight(1, 'outpost'));
    assert(stats.strikes >= 2);
    stats.state = await page.evaluate(() => {
      const b = MT.app.battle;
      return {round:b.round, squadHp:b.squadHp, bossHp:b.bossHp};
    });
    return stats;
  }
  for (let wave = 1; wave <= 8; wave++) {
    for (const stage of ['outpost', 'boss']) {
      const final = wave === 8 && stage === 'boss';
      await measure('expedition_' + stage, () => fight(wave, stage));
      await measure('expedition_payout', async () => {
        await visible(final ? '#po-card.is-final' : '#po-card.is-win');
        await page.locator('#payout-modal.po-open #po-rank-seal.is-stamped').waitFor({ state: 'attached' });
        stats.battles++;
        if (stage === 'boss') stats.chapters++;
        assert.deepEqual(await page.evaluate(() => [MT.app.run.totalKills, MT.app.run.chaptersCleared]),
          [stats.battles, stats.chapters]);
      });
      if (final) break;
      await measure('expedition_shop', async () => {
        const evolve = await page.evaluate(() => !!MT.app.run.pendingHeroEvoStage);
        await press('#po-next-btn');
        if (evolve) {
          await press('#hero-evo-modal [data-evo-idx="0"]');
          stats.evolutions++;
        }
        await visible('#btn-shop-next');
        await settled();
        assert.equal(await page.evaluate(() => MT.app.run.phase), 'shop');
        if (stats.shops === 0) await recruit();
        else {
          const cost = await page.evaluate(() => MT.app.shop.rerollCost - MT.app.shop.freeRerollLeft);
          await press('#btn-shop-reroll');
          assert.equal(await page.evaluate(() => MT.app.shop.rerollCost - MT.app.shop.freeRerollLeft), cost + 1);
        }
        stats.shops++;
      });
    }
  }
  await measure('expedition_finish', async () => {
    assert.equal(await page.evaluate(() => MT.app.run.heroEvolutions.length), 2);
    assert.equal(await page.evaluate(() => !!MT.app.meta.data.activeRun), false);
    await press('#po-next-btn');
    await visible('#btn-prep-start');
  });
  return stats;
}

module.exports = expedition;
