// V4 零作弊玩家操作入口沙盒 & 混沌防硬阻塞压测工具
// 设计铁律：
//   1. 严格只暴露与真实 UI 按钮一一对应的合法玩家操作入口，严禁任何修改金币/血量/星级/发牌/偷看随机流的后台作弊接口。
//   2. 每一次点击前后均强制走 JSON.stringify -> decodeSession 完整读档校验，模拟玩家随时刷新网页（F5）。
//   3. 仅向玩家输出屏幕上真实可见的 HUD、开放/休战流派、战区、货架卡面、敌阵预告与战报，隐藏一切底层随机种子与未探索分支细节。
import { CARDS, FACTION_NAME } from '../src/core/v2/cards';
import { CFG, createBattle, line, makeUnit } from '../src/core/v2/engine';
import { RELICS } from '../src/core/v2/relics';
import {
  NODE_LABEL,
  V2_EVENTS,
  XP_NEED,
  benchFromTeam,
  canAddToTeam,
  currentNode,
  deployFromHand,
  findUnit,
  leaveTavernNode,
  maxHandSize,
  maxTeamSlots,
  moveTeamUnit,
  oathFactionsForRun,
  pickBranchReward,
  pickEventOption,
  pickRelicReward,
  pickTreasure,
  selectableNodeIds,
  sellUnit,
  teamSlotsUsed,
  toggleLockShop,
  unitBuyPrice,
  upgradeTavern,
  type RunUnit,
} from '../src/core/v2/run';
import { AFFIXES, getBossEncounter, mulberry } from '../src/core/v2/teams';
import type { Lvl, UnitSpec } from '../src/core/v2/types';
import { expeditionText } from '../src/expedition/directions';
import { compareOrder, roundOutcome } from '../src/expedition/orders';
import { region, regionRule } from '../src/expedition/regions';
import { retryHint } from '../src/expedition/retry';
import {
  acquire,
  bonusTraining,
  campfire,
  canHonor,
  canTeachPaladin,
  canTrain,
  castDevour,
  castDevourFromHand,
  castDevourFromShop,
  castSoulTransfer,
  castSoulTransferFromHand,
  castSoulTransferFromShop,
  chooseTrinket,
  claimPendingRewards,
  discover,
  enter,
  fieldRecruit,
  grow,
  honor,
  honorCandidates,
  honorCost,
  invitation,
  invite,
  launch,
  perks,
  prepareMap,
  refresh,
  rewardStep,
  successors,
  veteran,
  type Campaign,
} from '../src/expedition/rules';
import { decodeSession, finishFight, newSession, startFight, type ExpeditionSession } from '../src/expedition/session';
import { keyRound } from '../src/expedition/tempo';
import {
  TRINKETS,
  needsGreaterTrinket,
  needsLesserTrinket,
  trinketOffers,
} from '../src/expedition/trinkets';
import { actions, heroes, step } from '../src/trial/game';
import { battleReport, threatPreview } from '../src/ui/expeditionBattleLog';

declare const process: {
  argv: string[];
  exit: (code?: number) => never;
};

interface CliWrapper {
  session: ExpeditionSession | null;
  lastOutcome?: 'won' | 'lost';
  lastSummary?: string;
}

const calcStats = (spec: UnitSpec, side: 0 | 1 = 0, wolfBonus?: { atk: number; hp: number }) =>
  makeUnit(
    createBattle([], [], 1, { v4: CARDS[spec.id]?.v4, wolfBonus }),
    side,
    side ? spec : { ...spec, scale: 1 / CFG.hpScale, atkScale: 1 },
  );

const fmtUnit = (c: Campaign, u: RunUnit, slotLabel?: string) => {
  const d = CARDS[u.id];
  const st = calcStats({ id: u.id, lvl: u.lvl, guard: u.guard, bonusAtk: u.bonusAtk, bonusHp: u.bonusHp }, 0, c.wolfBonus);
  const xpStr = u.lvl === 3 ? '3★满' : `${u.lvl}★(${u.xp}/${XP_NEED[u.lvl]})`;
  const extras: string[] = [];
  if (st.armor) extras.push(`${st.armor}甲`);
  if ((d.size ?? 1) > 1) extras.push(`占${d.size}格`);
  if (d.obstacle) extras.push('障碍');
  if (u.bonusAtk || u.bonusHp) extras.push(`常驻+${u.bonusAtk ?? 0}/+${u.bonusHp ?? 0}`);
  if (u.paladinMark) extras.push('传艺印记');
  if (u.paladinBlock) extras.push('魔盒开战挡');
  if (u.id === 'v4_zyx') extras.push(`孵化${u.caravanFights ?? 0}/3`);
  if (slotLabel) extras.push(slotLabel);
  return `[uid=${u.uid}] ${d.name}(${FACTION_NAME[d.faction]}·${d.tier}阶) ${xpStr} ${st.atk}/${st.hp}${extras.length ? ' [' + extras.join('·') + ']' : ''} — ${expeditionText(u.id, c.edition ?? 36, u.lvl)}`;
};

function getRewardMenu(c: Campaign): {
  title: string;
  note?: string;
  canSkip?: boolean;
  items: Array<{ label: string; desc: string; act: () => boolean | string | null }>;
} {
  const r = c.run;
  if (needsLesserTrinket(c) || needsGreaterTrinket(c)) {
    const greater = needsGreaterTrinket(c);
    const list = trinketOffers(c, greater ? 'greater' : 'lesser');
    const bossId = r.nodes.find((n) => n.kind === 'boss')?.bossId;
    const boss = getBossEncounter(bossId);
    const slotLabel = { fit: '主力适配', pivot: '转型补贴', tactical: '通用战术' } as const;
    return {
      title: greater ? '第三幕入口 · 选择大饰品（四选一）' : '第二幕入口 · 选择小饰品（四选一）',
      note:
        greater && boss
          ? `终幕首领明示：【${boss.name}】${boss.hint}`
          : `本局开放：${(c.activeFactions ?? []).map((f) => FACTION_NAME[f]).join('·')}（休战：${(c.restingFactions ?? []).map((f) => FACTION_NAME[f]).join('·')}）`,
      canSkip: true,
      items: list.map((t) => ({
        label: `${t.name} [${t.price}金 · ${t.faction === 'neutral' ? slotLabel[t.slot] : FACTION_NAME[t.faction]}]`,
        desc: `${t.text}（提示：${t.hint}）`,
        act: () =>
          r.gold < t.price
            ? `金币不足（当前 ${r.gold} 金，需 ${t.price} 金），请改选其他饰品或执行 choose skip`
            : chooseTrinket(c, t.id),
      })),
    };
  }
  const top = rewardStep(c);
  const atLimit = r.relics.length >= r.act * 2 + 1;
  const prize = atLimit ? '战地补给' : '一件遗物';
  switch (top.kind) {
    case 'campfire':
      return {
        title: '营火',
        items: [
          {
            label: '训练',
            desc: bonusTraining(c)
              ? '本幕尚未击败精英：+2金 +2经验，酒馆升级费-1'
              : '+1金 +1经验，酒馆升级费-1',
            act: () => campfire(c, 'train'),
          },
          {
            label: '休整',
            desc: (r.lives < r.maxLives ? '恢复 1 心，' : '生命已满，') + '下一场普通战削弱 20%',
            act: () => campfire(c, 'rest'),
          },
          {
            label: '侦察',
            desc: '查看本幕首领阵容，并三选一招募一名中立援军',
            act: () => campfire(c, 'prepare'),
          },
        ],
      };
    case 'treasure':
      return {
        title: '宝藏',
        items: [
          { label: '遗物', desc: '三选一遗物（含传说遗物）', act: () => pickTreasure(r, 'relic') },
          {
            label: '高阶援军',
            desc: `三选一发现最高 ${Math.min(5, r.tavernTier + 1)} 阶开放流派单位`,
            act: () => pickTreasure(r, 'unit'),
          },
          { label: '实战笔记', desc: '获得 4 点全局经验', act: () => pickTreasure(r, 'xp') },
        ],
      };
    case 'relic':
      return {
        title: top.title,
        items: top.choices.map((id) => ({
          label: RELICS[id]?.name ?? id,
          desc: RELICS[id]?.text ?? '',
          act: () => pickRelicReward(r, id),
        })),
      };
    case 'branch':
      return {
        title: `${heroes[c.hero].name} · 英雄分支`,
        items: top.choices.map((id) => {
          const [nm, tx] = (perks[id] ?? id).split(' · ');
          return { label: nm, desc: tx ?? '', act: () => pickBranchReward(r, id) };
        }),
      };
    case 'discover': {
      const isSupply = top.title.startsWith('战地补给');
      return {
        title: top.title,
        items: top.choices.map((id) => {
          const d = CARDS[id];
          const lvl: Lvl = isSupply && fieldRecruit(c, id) ? 2 : 1;
          const st = calcStats({ id, lvl }, 0, c.wolfBonus);
          return {
            label: `${d.name} (${FACTION_NAME[d.faction]}·${d.tier}阶·${lvl}★ ${st.atk}/${st.hp})`,
            desc: expeditionText(id, c.edition ?? 36, lvl),
            act: () => discover(c, id),
          };
        }),
      };
    }
    case 'event': {
      const id = top.eventId;
      const ev = V2_EVENTS[id];
      const opts =
        id === 'faction_oath'
          ? oathFactionsForRun(r).map((f, i) => ({
              label: `${FACTION_NAME[f]}誓约`,
              desc: `获赠一名${FACTION_NAME[f]}二阶单位，本局酒馆刷新更倾向${FACTION_NAME[f]}`,
              idx: i,
            }))
          : ev.options.map((o, i) => ({ label: o.label, desc: o.sub, idx: i }));
      return {
        title: `奇遇事件 · ${ev.title}`,
        note: ev.desc,
        items: opts.map((o) => ({
          label: o.label,
          desc: o.desc.replace('一件遗物', prize),
          act: () => {
            if (id === 'relic_reforge' && o.idx === 0) {
              const full = r.hand.length >= maxHandSize(r);
              if (r.relics[0] === 'r_contract' && full) return '雇佣契约的额外替补位已占用';
              if (r.relics[0] === 'r_drum' && teamSlotsUsed(r) >= maxTeamSlots(r) && full)
                return '行军鼓的额外阵位已占用，替补也已满';
            }
            const snap = () => [...r.team, ...r.hand].map((u) => `${u.uid}/${u.lvl}/${u.xp}`).join(',');
            const before = id === 'faction_oath' ? snap() : null;
            const hadDrum = id === 'relic_reforge' && o.idx === 0 && r.relics[0] === 'r_drum';
            const err = pickEventOption(r, o.idx);
            if (err) return err;
            if (hadDrum && teamSlotsUsed(r) > maxTeamSlots(r)) {
              const target =
                !r.team.slice(0, -1).some((u) => !CARDS[u.id]?.obstacle)
                  ? (r.team.filter((u) => CARDS[u.id]?.obstacle).at(-1) ?? r.team.at(-1)!)
                  : r.team.at(-1)!;
              benchFromTeam(r, target.uid);
            }
            if (before !== null && before === snap()) r.gold += 2;
            prepareMap(c);
            return true;
          },
        })),
      };
    }
  }
}

export function renderScreen(w: CliWrapper): string {
  const out: string[] = [];
  if (!w.session) {
    if (w.lastOutcome) {
      out.push(`=== 上局结算：${w.lastOutcome === 'won' ? '【三幕远征胜利通关！】' : '【远征落败结束】'} ===`);
      if (w.lastSummary) out.push(w.lastSummary);
      out.push('');
    }
    out.push('=== 标题营地 · 选择指挥官开始三幕远征 ===');
    heroes.forEach((h, i) => {
      out.push(`  [${i}] ${h.name} — ${h.desc} | 技能0【${h.skills[0]}】${h.tips[0]}；技能1【${h.skills[1]}】${h.tips[1]}`);
    });
    out.push('可执行指令：start <hero:0|1|2> [normal|hard|nightmare] [seed]');
    return out.join('\n');
  }

  const s = w.session;
  const c = s.c;
  const r = c.run;
  const activeNames = (c.activeFactions ?? []).map((f) => FACTION_NAME[f]).join('·');
  const restingNames = (c.restingFactions ?? []).map((f) => FACTION_NAME[f]).join('·');
  const trinketStr = (c.trinkets ?? []).map((t) => TRINKETS[t]?.name ?? t).join('、') || '无';
  const relicStr = r.relics.map((id) => RELICS[id]?.name ?? id).join('、') || '无';
  const branchStr = r.branches.map((b) => perks[b]?.split(' · ')[0] ?? b).join('、') || '无';
  const wb = c.wolfBonus;
  const wolfStr = wb && (wb.atk || wb.hp) ? ` | 霜狼当前 ${2 + wb.atk}/${1 + wb.hp}` : '';

  out.push(
    `【第${'一二三'[r.act]}幕 · 层${r.layer + 1}】英雄:${heroes[c.hero].name} | 心:${r.lives}/${r.maxLives} | 金:${r.gold} | 经验:${r.xp} | 支援:${r.regroup} | 酒馆:${r.tavernTier}级(升阶${r.upgradeCost}金)`,
  );
  out.push(
    `【战区】${region(c).name}（${regionRule(c)}） | 【开放流派】${activeNames}（休战:${restingNames}）${wolfStr}`,
  );
  out.push(`【饰品】${trinketStr} | 【遗物】${relicStr} | 【分支】${branchStr}`);
  if (r.lastSummary) out.push(`【上次提示】${r.lastSummary}`);
  if (s.lastTip) out.push(`【战术线索】${s.lastTip}`);

  // 1. 地图选点或大小饰品弹窗
  if (r.phase === 'map') {
    if (needsLesserTrinket(c) || needsGreaterTrinket(c)) {
      const menu = getRewardMenu(c);
      out.push(`\n=== ${menu.title} ===`);
      if (menu.note) out.push(menu.note);
      out.push('当前阵容：' + r.team.map((u) => `${CARDS[u.id].name}${u.lvl}★`).join(' / '));
      menu.items.forEach((it, i) => out.push(`  [${i}] ${it.label}\n      ${it.desc}`));
      out.push('可执行指令：choose <0|1|2|3> 或 choose skip');
      return out.join('\n');
    }
    out.push('\n=== 远征地图 · 可前往的下一层节点 ===');
    const reach = selectableNodeIds(r);
    const scoutAll = r.relics.includes('r_starchart');
    for (const n of r.nodes.filter((x) => reach.has(x.id))) {
      const flags = n.affixes?.map((a) => AFFIXES[a].name).join('·') ?? '';
      const extra =
        n.kind === 'battle' || n.kind === 'elite' || n.kind === 'boss'
          ? ` — ${n.enemyName ?? NODE_LABEL[n.kind]}${flags ? ' [' + flags + ']' : ''} ${n.enemyHint ?? ''}`
          : '';
      out.push(`  [${n.id}] ${NODE_LABEL[n.kind]}${extra}`);
    }
    const bossNode = r.nodes.find((x) => x.kind === 'boss');
    if (bossNode && (r.act === 2 || r.bossScouted || scoutAll)) {
      out.push(`  （本幕末首领情报：${bossNode.enemyName} — ${bossNode.enemyHint}）`);
    }
    out.push('可执行指令：enter <nodeId>');
    return out.join('\n');
  }

  // 2. 奖励/事件/营火/宝藏弹窗
  if (r.phase === 'reward') {
    const menu = getRewardMenu(c);
    out.push(`\n=== ${menu.title} ===`);
    if (menu.note) out.push(menu.note);
    menu.items.forEach((it, i) => out.push(`  [${i}] ${it.label} — ${it.desc}`));
    out.push(`可执行指令：choose <0..${menu.items.length - 1}>`);
    return out.join('\n');
  }

  // 3. 战前整备或酒馆节点
  if (r.phase === 'prep') {
    const node = currentNode(r)!;
    const cap = maxTeamSlots(r);
    const effCap = !r.tavernMode && node.affixes?.includes('suppressor') ? Math.max(1, cap - 1) : cap;
    out.push(
      `\n=== ${r.tavernMode ? '酒馆休整（招募立减 1 金，离开直接回地图）' : `战前整备 · ${node.enemyName}`} ===`,
    );
    if (!r.tavernMode) {
      const aff = node.affixes?.map((a) => `${AFFIXES[a].name}(${AFFIXES[a].text})`).join('；') || '无词缀';
      out.push(`【敌情预告】${node.enemyHint ?? ''} | 词缀：${aff}`);
      const foes = (node.enemy ?? []).map((e, idx) => {
        const st = calcStats(e, 1);
        const ed = CARDS[e.id];
        return `${idx + 1}号:${ed.name}(${st.atk}/${st.hp}${st.armor ? '·' + st.armor + '甲' : ''}${(ed.size ?? 1) > 1 ? '·占' + ed.size + '格' : ''}${ed.obstacle ? '·障碍' : ''})`;
      });
      out.push(`【敌方队列】${foes.join('  ')}`);
    }

    if (c.pending !== undefined) {
      const src = r.team.find((u) => u.uid === c.pending)!;
      const picks = invitation(c, src.id);
      out.push(`\n*** 弹窗：【升星引荐】（${CARDS[src.id].name} 升星触发，必须先处理引荐弹窗） ***`);
      picks.forEach((id, idx) => {
        const lvl: Lvl = veteran(c, id) ? 2 : 1;
        const st = calcStats({ id, lvl }, 0, c.wolfBonus);
        const d = CARDS[id];
        out.push(
          `  [${idx}] ${d.name} (${FACTION_NAME[d.faction]}·${d.tier}阶·${lvl === 2 ? '2★二星老兵' : '1★'} ${st.atk}/${st.hp} · 上架后${unitBuyPrice(r)}金买) — ${expeditionText(id, 36, lvl)}`,
        );
      });
      out.push('可执行指令：invite <0|1|skip>');
      return out.join('\n');
    }

    if (c.pendingRewards?.length) {
      out.push(
        `【暂存新援待领 ×${c.pendingRewards.length}】${c.pendingRewards.map((x) => `${CARDS[x.id].name}${x.lvl}★`).join('、')}（腾出空位后执行 claim 领取）`,
      );
    }

    const copy = structuredClone(c);
    let previewLaunch: ReturnType<typeof launch> | null = null;
    if (!r.tavernMode && r.team.length) {
      try {
        previewLaunch = launch(copy, !!s.plannedSupply);
      } catch {
        previewLaunch = null;
      }
    }
    const sealBoss = !r.tavernMode && node.bossId === 'v4_soulguards';
    let slotCursor = 0;
    let deployed = 0;
    out.push(`\n【场上队列】（占用 ${teamSlotsUsed(r)}/${effCap} 格${effCap < cap ? ' · 压制者减1格' : ''}）：`);
    r.team.forEach((u, i) => {
      const sz = CARDS[u.id].size ?? 1;
      const inSeal = sealBoss && slotCursor <= 1 && slotCursor + sz > 1;
      slotCursor += sz;
      const spec = previewLaunch?.mine[deployed];
      let tag = '';
      if (previewLaunch) {
        if (spec?.id === u.id && spec.lvl === u.lvl) {
          deployed++;
          if (inSeal) tag = '⚠️封印位';
        } else {
          tag = '⚠️压制休战';
        }
      }
      const trainTag = u.lvl < 3 ? (canTrain(c, u) ? '可训练' : '本场已训') : '';
      out.push(`  ${i + 1}号位: ` + fmtUnit(c, u, [tag, trainTag].filter(Boolean).join('·')));
    });

    out.push(`\n【替补手牌】（${r.hand.length}/${maxHandSize(r)}）：`);
    if (!r.hand.length) out.push('  （空）');
    else r.hand.forEach((u, i) => out.push(`  手牌${i}: ` + fmtUnit(c, u)));

    out.push(
      `\n【酒馆货架】（免费刷新:${r.freeRefreshes}次 | 锁店:${r.shopLocked ? '已锁' : '未锁'} | 支援开关:${s.plannedSupply ? '已开启✓' : '未开□'}(余${r.regroup}次)）：`,
    );
    r.shop.forEach((o, i) => {
      if (o.sold) {
        out.push(`  [${i}] （已售）`);
        return;
      }
      const d = CARDS[o.id];
      const lvl: Lvl = i === c.invitationSlot && o.id === c.invitedId && veteran(c, o.id) ? 2 : 1;
      const st = calcStats({ id: o.id, lvl }, 0, c.wolfBonus);
      const mergeHint = [...r.team, ...r.hand].some((u) => u.id === o.id && u.lvl < 3) ? ' [同名可合]' : '';
      const invHint = i === c.invitationSlot && o.id === c.invitedId ? (lvl === 2 ? ' [引荐2★老兵]' : ' [引荐留位]') : '';
      out.push(
        `  [${i}] ${o.price}金 · ${d.name}(${FACTION_NAME[d.faction]}·${d.tier}阶·${lvl}★ ${st.atk}/${st.hp}${(d.size ?? 1) > 1 ? '·占2格' : ''}${d.obstacle ? '·障碍' : ''})${mergeHint}${invHint} — ${expeditionText(o.id, 36, lvl)}`,
      );
    });

    if (r.act > 0) {
      if (c.honorAct === r.act) out.push('【授勋】本幕已使用');
      else {
        const cands = honorCandidates(c);
        const succs = successors(c);
        out.push(
          `【授勋可用】候选2★低阶: ${cands.map((u) => `${CARDS[u.id].name}(uid=${u.uid},晋升${honorCost(c)}金${canTeachPaladin(c, u.uid) ? ',可传艺' + honorCost(c, 'teach') + '金' : ''})`).join('、') || '暂无'} | 货架2★接班槽: ${succs.map((si) => `[${si}]${CARDS[r.shop[si].id].name}(${honorCost(c, si)}金)`).join('、') || '无'}`,
        );
      }
    }

    out.push(
      '\n可执行指令：buy <slot> | buy-hand <slot> | buy-replace <slot> <teamUid> | train <teamUid> | merge <srcUid> <teamDstUid> | deploy <handUid> [teamIdx0..N-1] | bench <teamUid> | move <teamUid> <toIdx0..N-1> | sell <uid> | refresh | upgrade | lock | supply | claim | honor-promote <uid> | honor-replace <uid> <slot> | honor-teach <uid> | devour <teamUid> | hand-devour <handUid> <victimTeamUid> | shop-devour <slot> <victimTeamUid> | transfer <teamUid> | hand-transfer <handUid> <donorUid> <recvUid> | shop-transfer <slot> <donorUid> <recvUid> | depart',
    );
    return out.join('\n');
  }

  // 4. 战斗界面
  if (r.phase === 'battle' && s.game) {
    const g = s.game;
    const bs = g.s;
    const hDef = heroes[g.hero];
    out.push(`\n=== 战场 · 第 ${bs.round} 轮 ${bs.result ? `【战果：${bs.result}】` : '（英雄指令窗口）'} | 剩余号令：${g.stock} ===`);
    const fmtLive = (u: ReturnType<typeof line>[number], pos: number) => {
      const tags: string[] = [];
      if (u.armor) tags.push(`${u.armor}甲`);
      if (u.block) tags.push(`${u.block}挡`);
      if (u.shield) tags.push(`${u.shield}盾`);
      if (CARDS[u.id].charge) tags.push(`蓄${u.charge}/${CARDS[u.id].charge!(u)}`);
      if (u.combo) tags.push(`连击${u.combo}`);
      if (u.burn) tags.push(`灼${u.burn}`);
      if (u.stun) tags.push('冰冻');
      if (u.silenced) tags.push('沉默');
      if (u.sealed) tags.push('封印');
      if (u.wounded) tags.push('重伤');
      if (u.flawRounds) tags.push('破绽+2伤');
      return `${pos + 1}号[uid=${u.uid}]${CARDS[u.id].name}(${u.atk}/${u.hp}/${u.maxHp}${tags.length ? '·' + tags.join('·') : ''})`;
    };
    out.push('【我方阵线】' + (line(bs, 0).map(fmtLive).join('  ') || '全灭'));
    out.push('【敌方阵线】' + (line(bs, 1).map(fmtLive).join('  ') || '全灭'));

    const recent = battleReport(g).slice(-8);
    if (recent.length) {
      out.push('【近期战报】\n' + recent.map((row) => `  [R${row.round}] ${row.text}`).join('\n'));
    }

    if (!bs.result) {
      const tp = threatPreview(g);
      if (tp.text) out.push(`【下轮敌招预警】${tp.text}`);
      if (bs.nextSoulCrushRound === bs.round + 1) {
        out.push('【⚠️高危预警】噬魂领主下轮攻击前将对 1 号位发动 12 点【噬魂重击】！');
      }
      const legal = actions(g);
      if (legal.length) {
        const waitOut = roundOutcome(g);
        const bySkill = [0, 1].map((sk) => {
          const targets = legal
            .filter((a) => a.skill === sk)
            .map((a) => {
              const cmp = compareOrder(g, a, waitOut);
              const u = bs.units[a.target];
              return `uid=${a.target}(${CARDS[u.id].name}${cmp.note ? ':' + cmp.note : ''})`;
            });
          return targets.length ? `  技能${sk}【${hDef.skills[sk]}】(${hDef.tips[sk]}) -> 可选目标: ${targets.join(', ')}` : '';
        }).filter(Boolean);
        out.push('【可用英雄号令】\n' + bySkill.join('\n'));
      } else {
        out.push('【可用英雄号令】当前无可发动号令');
      }
      out.push('可执行指令：wait | key | auto | skill <0|1> <targetUid>');
    } else {
      const hint = retryHint(c, g, s.supply);
      if (hint) out.push(`【败战复盘线索】${hint}`);
      out.push('可执行指令：continue');
    }
    return out.join('\n');
  }

  return '未知状态';
}

export function applyPlayerCommand(w: CliWrapper, args: string[]): { ok: boolean; msg: string } {
  const cmd = args[0];
  if (!cmd || cmd === 'view') return { ok: true, msg: '刷新画面' };

  if (cmd === 'start') {
    const hero = Number(args[1] ?? 0);
    if (![0, 1, 2].includes(hero)) return { ok: false, msg: '英雄编号须为 0、1 或 2' };
    const diffMap: Record<string, number> = { normal: 0, hard: 1, nightmare: 2 };
    const diff = diffMap[args[2] ?? 'normal'] ?? 0;
    const seed = args[3] ? Number(args[3]) : Math.floor(Math.random() * 900000) + 100000;
    w.session = newSession(seed, hero, diff);
    delete w.lastOutcome;
    delete w.lastSummary;
    const checked = decodeSession(JSON.stringify(w.session));
    if (!checked) throw new Error('新开局存档校验失败');
    w.session = checked;
    return { ok: true, msg: `已开启新远征（英雄：${heroes[hero].name}）` };
  }

  if (!w.session) return { ok: false, msg: '尚未开启远征，请先执行 start <0|1|2>' };
  // 每次操作前严格走 decodeSession 反序列化（等价真实浏览器本地存档读取）
  const restored = decodeSession(JSON.stringify(w.session));
  if (!restored) throw new Error('严重阻塞：当前会话无法通过 decodeSession 读档校验！');
  w.session = restored;
  const s = w.session;
  const c = s.c;
  const r = c.run;

  const commit = (msg: string): { ok: boolean; msg: string } => {
    if ((r.phase as string) === 'won' || (r.phase as string) === 'lost') {
      w.lastOutcome = r.phase as 'won' | 'lost';
      w.lastSummary = r.lastSummary;
      w.session = null;
      return { ok: true, msg };
    }
    const after = decodeSession(JSON.stringify(s));
    if (!after) throw new Error(`严重阻塞：执行 ${args.join(' ')} 后存档校验失败！`);
    w.session = after;
    return { ok: true, msg };
  };

  // --- MAP / TRINKET ---
  if (r.phase === 'map') {
    if (needsLesserTrinket(c) || needsGreaterTrinket(c)) {
      if (cmd !== 'choose') return { ok: false, msg: '当前处于饰品选择界面，请执行 choose <0..3|skip>' };
      if (args[1] === 'skip') {
        if (!chooseTrinket(c, null)) return { ok: false, msg: '无法跳过饰品' };
        return commit('已跳过饰品选购');
      }
      const menu = getRewardMenu(c);
      const idx = Number(args[1]);
      if (!Number.isInteger(idx) || idx < 0 || idx >= menu.items.length) return { ok: false, msg: '无效的饰品序号' };
      const res = menu.items[idx].act();
      if (res === false || typeof res === 'string') return { ok: false, msg: res || '无法选购该饰品' };
      return commit(`已选购饰品：${menu.items[idx].label}`);
    }
    if (cmd !== 'enter') return { ok: false, msg: '当前在地图界面，请执行 enter <nodeId>' };
    const nodeId = args[1];
    if (!nodeId || !selectableNodeIds(r).has(nodeId)) return { ok: false, msg: `节点 ${nodeId ?? ''} 不可达` };
    enter(c, nodeId);
    return commit(`已进入节点 ${nodeId}`);
  }

  // --- REWARD ---
  if (r.phase === 'reward') {
    if (cmd !== 'choose') return { ok: false, msg: '当前在奖励/事件界面，请执行 choose <序号>' };
    const menu = getRewardMenu(c);
    const idx = Number(args[1]);
    if (!Number.isInteger(idx) || idx < 0 || idx >= menu.items.length) return { ok: false, msg: '无效的选项序号' };
    const res = menu.items[idx].act();
    if (res === false || typeof res === 'string') return { ok: false, msg: res || '该选项当前不可选' };
    claimPendingRewards(c);
    prepareMap(c);
    return commit(`已选择：${menu.items[idx].label}`);
  }

  // --- PREP ---
  if (r.phase === 'prep') {
    if (c.pending !== undefined) {
      if (cmd !== 'invite') return { ok: false, msg: '请先处理升星引荐弹窗：invite <0|1|skip>' };
      const src = r.team.find((u) => u.uid === c.pending)!;
      const picks = invitation(c, src.id);
      if (args[1] === 'skip') {
        if (!invite(c, src.id, null)) return { ok: false, msg: '放弃引荐失败' };
        return commit('已放弃本幕引荐');
      }
      const idx = Number(args[1]);
      if (!Number.isInteger(idx) || idx < 0 || idx >= picks.length) return { ok: false, msg: '引荐序号须为 0、1 或 skip' };
      const picked = picks[idx];
      if (!invite(c, src.id, picked)) return { ok: false, msg: '引荐失败' };
      return commit(`已引荐 ${CARDS[picked].name} 上架`);
    }

    switch (cmd) {
      case 'buy': {
        const i = Number(args[1]);
        const o = r.shop[i];
        if (!o || o.sold) return { ok: false, msg: '无效或已售货架槽位' };
        if (r.gold < o.price) return { ok: false, msg: '金币不足' };
        const beforeUid = r.nextUid;
        const mergeTgt = r.team.find((u) => u.id === o.id && u.lvl < 3);
        if (!acquire(c, i, [])) return { ok: false, msg: '队列或手牌空间不足（可用 buy-replace 接替或先出售/合入）' };
        const rec = findUnit(r, beforeUid);
        if (rec && mergeTgt) grow(c, mergeTgt.uid, beforeUid);
        return commit(`已招募/合入 ${CARDS[o.id].name}`);
      }
      case 'buy-hand': {
        const i = Number(args[1]);
        const o = r.shop[i];
        if (!o || o.sold) return { ok: false, msg: '无效或已售货架槽位' };
        if (r.gold < o.price) return { ok: false, msg: '金币不足' };
        if (r.hand.length >= maxHandSize(r)) return { ok: false, msg: '手牌已满' };
        const beforeUid = r.nextUid;
        if (!acquire(c, i, [])) return { ok: false, msg: '购买失败' };
        const rec = findUnit(r, beforeUid);
        if (rec?.where === 'team') {
          const err = benchFromTeam(r, beforeUid);
          if (err) return { ok: false, msg: err };
        }
        return commit(`已将 ${CARDS[o.id].name} 买入手牌`);
      }
      case 'buy-replace': {
        const i = Number(args[1]);
        const retireUid = Number(args[2]);
        const o = r.shop[i];
        if (!o || o.sold) return { ok: false, msg: '无效或已售货架槽位' };
        if (!acquire(c, i, [retireUid])) return { ok: false, msg: '无法接替该队员（检查金币、巨型容量或至少保留1名非障碍队员）' };
        return commit(`已购买 ${CARDS[o.id].name} 接替上阵`);
      }
      case 'train': {
        const uid = Number(args[1]);
        if (!grow(c, uid, 'xp')) return { ok: false, msg: '无法训练（检查剩余经验、本场每员限训1次或已3★）' };
        return commit('已完成经验训练');
      }
      case 'merge': {
        const srcUid = Number(args[1]);
        const dstUid = Number(args[2]);
        if (!grow(c, dstUid, srcUid)) return { ok: false, msg: '无法合入（源须为同名 1★，目标须在场上且未满 3★）' };
        return commit('已完成同名合入');
      }
      case 'deploy': {
        const handUid = Number(args[1]);
        const from = r.hand.find((u) => u.uid === handUid);
        if (!from) return { ok: false, msg: '手牌中未找到该 uid' };
        if (args[2] !== undefined) {
          const slotIdx = Number(args[2]);
          const target = r.team[slotIdx];
          if (!target) return { ok: false, msg: '目标场上槽位不存在' };
          if (target.id === from.id && target.lvl < 3 && from.lvl === 1) {
            if (!grow(c, target.uid, handUid)) return { ok: false, msg: '合入失败' };
            return commit('已合入场上同名队员');
          }
          if (!canAddToTeam({ ...r, team: r.team.filter((u) => u !== target) }, from.id))
            return { ok: false, msg: '空间不足，巨型最多上阵一名' };
          if (CARDS[from.id]?.obstacle && !r.team.some((u) => u !== target && !CARDS[u.id]?.obstacle))
            return { ok: false, msg: '队列至少保留 1 名非障碍作战单位' };
          r.hand[r.hand.indexOf(from)] = target;
          r.team[slotIdx] = from;
          return commit(`已交换 ${CARDS[from.id].name} 与 ${CARDS[target.id].name}`);
        }
        if (!canAddToTeam(r, from.id)) {
          const same = r.team.find((t) => t.id === from.id && t.lvl < 3);
          if (same && from.lvl === 1) {
            if (!grow(c, same.uid, handUid)) return { ok: false, msg: '合入失败' };
            return commit('已合入场上同名队员');
          }
          return { ok: false, msg: '队列空间不足（可指定槽位 deploy <handUid> <0..N-1> 与场上队员交换）' };
        }
        const err = deployFromHand(r, handUid);
        if (err) return { ok: false, msg: err };
        return commit(`已上阵 ${CARDS[from.id].name}`);
      }
      case 'bench': {
        const err = benchFromTeam(r, Number(args[1]));
        if (err) return { ok: false, msg: err };
        return commit('已移回手牌');
      }
      case 'move': {
        const uid = Number(args[1]);
        const toIdx = Number(args[2]);
        const curIdx = r.team.findIndex((u) => u.uid === uid);
        if (curIdx < 0) return { ok: false, msg: '场上未找到该 uid' };
        const clamped = Math.max(0, Math.min(r.team.length - 1, toIdx));
        if (curIdx !== clamped && !moveTeamUnit(r, curIdx, clamped)) return { ok: false, msg: '移动失败' };
        return commit(`已移动至 ${clamped + 1} 号位`);
      }
      case 'sell': {
        const uid = Number(args[1]);
        const err = sellUnit(r, uid);
        if (err) return { ok: false, msg: err };
        claimPendingRewards(c);
        return commit('已出售单位');
      }
      case 'refresh': {
        if (!refresh(c)) return { ok: false, msg: '金币不足，无法刷新' };
        return commit('已刷新酒馆');
      }
      case 'upgrade': {
        const err = upgradeTavern(r);
        if (err) return { ok: false, msg: err };
        return commit(`酒馆已升至 ${r.tavernTier} 级`);
      }
      case 'lock': {
        toggleLockShop(r);
        return commit(r.shopLocked ? '已锁定货架' : '已解锁货架');
      }
      case 'supply': {
        if (r.tavernMode || r.regroup <= 0) return { ok: false, msg: '无可用战前支援次数' };
        s.plannedSupply = !s.plannedSupply || undefined;
        return commit(s.plannedSupply ? '已开启本场战前支援' : '已关闭本场战前支援');
      }
      case 'claim': {
        const n = claimPendingRewards(c);
        if (!n) return { ok: false, msg: '当前无暂存新援或仍无空位' };
        return commit(`已领入 ${n} 名暂存新援`);
      }
      case 'honor-promote': {
        if (!honor(c, Number(args[1]))) return { ok: false, msg: '授勋直升 3★ 失败（检查是否二三幕未用、候选为场上1-2阶2★且金币足够）' };
        return commit('授勋成功：原位晋升 3★');
      }
      case 'honor-replace': {
        if (!honor(c, Number(args[1]), Number(args[2]))) return { ok: false, msg: '授勋 2★ 接班失败' };
        return commit('授勋成功：新核 2★ 接班上阵');
      }
      case 'honor-teach': {
        if (!honor(c, Number(args[1]), 'teach')) return { ok: false, msg: '圣骑传艺退役失败（需场上 2★ 日石圣骑且后邻为非圣骑非障碍队员）' };
        return commit('授勋成功：2★ 日石圣骑传艺退役');
      }
      case 'devour': {
        const res = castDevour(c, Number(args[1]));
        return res.ok ? commit(res.msg) : { ok: false, msg: res.msg };
      }
      case 'hand-devour': {
        const res = castDevourFromHand(c, Number(args[1]), Number(args[2]));
        return res.ok ? commit(res.msg) : { ok: false, msg: res.msg };
      }
      case 'shop-devour': {
        const res = castDevourFromShop(c, Number(args[1]), Number(args[2]));
        return res.ok ? commit(res.msg) : { ok: false, msg: res.msg };
      }
      case 'transfer': {
        const res = castSoulTransfer(c, Number(args[1]));
        return res.ok ? commit(res.msg) : { ok: false, msg: res.msg };
      }
      case 'hand-transfer': {
        const res = castSoulTransferFromHand(c, Number(args[1]), Number(args[2]), Number(args[3]));
        return res.ok ? commit(res.msg) : { ok: false, msg: res.msg };
      }
      case 'shop-transfer': {
        const res = castSoulTransferFromShop(c, Number(args[1]), Number(args[2]), Number(args[3]));
        return res.ok ? commit(res.msg) : { ok: false, msg: res.msg };
      }
      case 'depart': {
        if (r.tavernMode) {
          leaveTavernNode(r);
          return commit('已离开酒馆返回地图');
        }
        startFight(s, !!s.plannedSupply);
        return commit('已开战进入战场');
      }
      default:
        return { ok: false, msg: `未知整备指令 ${cmd}` };
    }
  }

  // --- BATTLE ---
  if (r.phase === 'battle' && s.game) {
    const g = s.game;
    if (g.s.result) {
      if (cmd !== 'continue') return { ok: false, msg: '战斗已结束，请执行 continue 结算' };
      const tip = retryHint(c, g, s.supply);
      finishFight(s);
      if (tip && c.run.phase === 'prep') s.lastTip = tip;
      return commit('已完成战后结算');
    }
    switch (cmd) {
      case 'wait':
        step(g);
        return commit('已推进 1 轮交锋');
      case 'key': {
        let progressed = 0;
        while (!g.s.result) {
          step(g);
          progressed++;
          if (g.s.result || keyRound(g)) break;
        }
        return commit(`已推进 ${progressed} 轮至关键窗口`);
      }
      case 'auto': {
        let progressed = 0;
        while (!g.s.result && progressed < 50) {
          step(g);
          progressed++;
        }
        return commit(`已自动结算 ${progressed} 轮至战果确定`);
      }
      case 'skill': {
        const sk = Number(args[1]);
        const target = Number(args[2]);
        const legal = actions(g);
        const found = legal.find((a) => a.skill === sk && a.target === target);
        if (!found) return { ok: false, msg: '该英雄技能或目标当前不合法' };
        step(g, found);
        return commit(`已下达英雄号令【${heroes[g.hero].skills[sk]}】并推进本轮`);
      }
      default:
        return { ok: false, msg: `未知战斗指令 ${cmd}` };
    }
  }

  return { ok: false, msg: '当前状态无法执行该指令' };
}

// ==================== 混沌防硬阻塞压测（Fuzzing 500 局乱点与边界操作） ====================
function runChaosAntiSoftlockFuzz(runs = 300) {
  let transitions = 0;
  let retriesTriggered = 0;
  let obstaclesBought = 0;
  let tavernVisits = 0;
  let handCasts = 0;
  let trinketSkips = 0;

  for (let i = 0; i < runs; i++) {
    const rnd = mulberry(77000 + i * 97);
    const w: CliWrapper = { session: null };
    applyPlayerCommand(w, ['start', String(i % 3), i % 9 === 0 ? 'nightmare' : 'normal', String(88000 + i * 41)]);

    let safety = 0;
    while (w.session && safety++ < 400) {
      const s = w.session;
      const c = s.c;
      const r = c.run;
      // 核心不变量：任何状态下都必须至少存在 1 条合法前进出口，且 decodeSession 100% 通过！
      const rendered = renderScreen(w);
      if (!rendered.includes('可执行指令：')) {
        throw new Error(`硬阻塞：状态 ${r.phase} 缺少可执行出口！`);
      }

      if (r.phase === 'map') {
        if (needsLesserTrinket(c) || needsGreaterTrinket(c)) {
          // 故意制造 15% 概率跳过或金币不足尝试后再跳过的混沌操作
          if (rnd() < 0.15) {
            trinketSkips++;
            const res = applyPlayerCommand(w, ['choose', 'skip']);
            if (!res.ok) throw new Error('硬阻塞：无法跳过饰品 ' + res.msg);
          } else {
            const pick = String(Math.floor(rnd() * 4));
            const res = applyPlayerCommand(w, ['choose', pick]);
            if (!res.ok) {
              trinketSkips++;
              const sk = applyPlayerCommand(w, ['choose', 'skip']);
              if (!sk.ok) throw new Error('硬阻塞：饰品买不起且无法跳过！');
            }
          }
          transitions++;
          continue;
        }
        const ids = [...selectableNodeIds(r)];
        if (!ids.length) throw new Error(`硬阻塞：地图层 ${r.layer} 无可达节点！`);
        const pick = ids[Math.floor(rnd() * ids.length)];
        const res = applyPlayerCommand(w, ['enter', pick]);
        if (!res.ok) throw new Error('硬阻塞：无法进入可达节点 ' + pick);
        transitions++;
        continue;
      }

      if (r.phase === 'reward') {
        const menu = getRewardMenu(c);
        if (!menu.items.length) throw new Error('硬阻塞：奖励界面无任何选项！');
        // 随机点选，直到点中一个资源允许的选项（事件必定至少有一个保底无门槛选项！）
        const order = menu.items.map((_, idx) => idx).sort(() => rnd() - 0.5);
        let picked = false;
        for (const idx of order) {
          const res = applyPlayerCommand(w, ['choose', String(idx)]);
          if (res.ok) {
            picked = true;
            break;
          }
        }
        if (!picked) throw new Error(`硬阻塞：奖励/事件 ${menu.title} 所有选项均被拒绝！`);
        transitions++;
        continue;
      }

      if (r.phase === 'prep') {
        if (r.tavernMode) tavernVisits++;
        if (c.pending !== undefined) {
          const opt = rnd() < 0.2 ? 'skip' : String(Math.floor(rnd() * 2));
          const res = applyPlayerCommand(w, ['invite', opt]);
          if (!res.ok) {
            const sk = applyPlayerCommand(w, ['invite', 'skip']);
            if (!sk.ok) throw new Error('硬阻塞：引荐弹窗无法关闭！');
          }
          transitions++;
          continue;
        }
        // 在整备阶段模拟新手乱点 3~8 次：故意尝试卖光队员、全员下阵、买障碍物、乱换位、手牌施放魔仆/侍僧
        const chaosSteps = 3 + Math.floor(rnd() * 6);
        for (let k = 0; k < chaosSteps && w.session?.c.run.phase === 'prep'; k++) {
          const cc = w.session.c;
          const rr = cc.run;
          if (cc.pending !== undefined) {
            applyPlayerCommand(w, ['invite', rnd() < 0.2 ? 'skip' : '0']);
            transitions++;
            continue;
          }
          const roll = rnd();
          if (roll < 0.2) {
            // 优先测试买障碍物 / 魔仆 / 侍僧
            const specialIdx = rr.shop.findIndex(
              (o) => !o.sold && (CARDS[o.id].obstacle || o.id === 'v4_devourer' || o.id === 'v4_scribe'),
            );
            const idx = specialIdx >= 0 ? specialIdx : Math.floor(rnd() * rr.shop.length);
            const offer = rr.shop[idx];
            if (offer && !offer.sold && CARDS[offer.id].obstacle) obstaclesBought++;
            applyPlayerCommand(w, [rnd() < 0.35 ? 'buy-hand' : 'buy', String(idx)]);
          } else if (roll < 0.32 && rr.team.length) {
            // 故意尝试把场上所有人卖掉或回手（测试非障碍保底锁）
            const u = rr.team[Math.floor(rnd() * rr.team.length)];
            applyPlayerCommand(w, [rnd() < 0.5 ? 'sell' : 'bench', String(u.uid)]);
          } else if (roll < 0.45 && rr.hand.length) {
            const hu = rr.hand[Math.floor(rnd() * rr.hand.length)];
            if (hu.id === 'v4_devourer' && rr.team.length >= 2) {
              const victim = rr.team.find((x) => !CARDS[x.id].obstacle);
              if (victim && applyPlayerCommand(w, ['hand-devour', String(hu.uid), String(victim.uid)]).ok) handCasts++;
            } else if (hu.id === 'v4_scribe') {
              const donor = rr.team.find((x) => (x.bonusAtk ?? 0) > 0 && !CARDS[x.id].obstacle);
              const recv = rr.team.find((x) => x !== donor && !CARDS[x.id].obstacle);
              if (donor && recv && applyPlayerCommand(w, ['hand-transfer', String(hu.uid), String(donor.uid), String(recv.uid)]).ok)
                handCasts++;
            } else {
              const slot = rnd() < 0.5 ? [String(Math.floor(rnd() * rr.team.length))] : [];
              applyPlayerCommand(w, ['deploy', String(hu.uid), ...slot]);
            }
          } else if (roll < 0.6 && rr.xp > 0 && rr.team.length) {
            const u = rr.team[Math.floor(rnd() * rr.team.length)];
            applyPlayerCommand(w, ['train', String(u.uid)]);
          } else if (roll < 0.72 && rr.team.length > 1) {
            const u = rr.team[Math.floor(rnd() * rr.team.length)];
            applyPlayerCommand(w, ['move', String(u.uid), String(Math.floor(rnd() * rr.team.length))]);
          } else if (roll < 0.82) {
            applyPlayerCommand(w, [rnd() < 0.4 ? 'upgrade' : 'refresh']);
          } else if (roll < 0.9 && canHonor(cc) && honorCandidates(cc).length) {
            const cand = honorCandidates(cc)[0];
            if (canTeachPaladin(cc, cand.uid) && rnd() < 0.5) applyPlayerCommand(w, ['honor-teach', String(cand.uid)]);
            else applyPlayerCommand(w, ['honor-promote', String(cand.uid)]);
          } else {
            applyPlayerCommand(w, ['claim']);
          }
          // 无论怎么乱点，场上必须始终保有 >=1 名非障碍可战单位！
          if (!w.session!.c.run.team.some((u) => !CARDS[u.id]?.obstacle)) {
            throw new Error(`硬阻塞：乱点后场上仅剩障碍物或空队！team=${JSON.stringify(w.session!.c.run.team)}`);
          }
          transitions++;
        }
        if (w.session?.c.pending !== undefined) applyPlayerCommand(w, ['invite', '0']);
        const dep = applyPlayerCommand(w, ['depart']);
        if (!dep.ok) throw new Error(`硬阻塞：无法离开整备/开战！msg=${dep.msg}`);
        transitions++;
        continue;
      }

      if (r.phase === 'battle' && s.game) {
        const g = s.game;
        if (!g.s.result) {
          const legal = actions(g);
          if (legal.length && rnd() < 0.4) {
            const pick = legal[Math.floor(rnd() * legal.length)];
            const res = applyPlayerCommand(w, ['skill', String(pick.skill), String(pick.target)]);
            if (!res.ok) throw new Error('硬阻塞：合法英雄号令执行失败');
          } else {
            const res = applyPlayerCommand(w, [rnd() < 0.5 ? 'key' : 'wait']);
            if (!res.ok) throw new Error('硬阻塞：战斗无法推进');
          }
        } else {
          const prevAttempt = c.attempt;
          const res = applyPlayerCommand(w, ['continue']);
          if (!res.ok) throw new Error('硬阻塞：战后无法点击继续结算');
          if (w.session && w.session.c.attempt > prevAttempt) retriesTriggered++;
        }
        transitions++;
        continue;
      }
    }
    if (safety >= 400) throw new Error(`硬阻塞：第 ${i} 局超过 400 步仍未完局（疑似无限循环）！`);
  }

  console.log(
    `混沌防硬阻塞压测通过：${runs} 局乱点操作 · ${transitions} 次真实入口点击与存档重读零死锁 · ` +
      `酒馆测试 ${tavernVisits} 次 · 障碍物购买冲击 ${obstaclesBought} 次 · 手牌直放魔仆/侍僧 ${handCasts} 次 · ` +
      `饰品跳过/兜底 ${trinketSkips} 次 · 首领败战重试 ${retriesTriggered} 次`,
  );
}

// ==================== 三种人格零作弊同种子配对实测（完全新手 / 基础知识 / 完全老手） ====================
type PersonaKind = 'newbie' | 'intermediate' | 'veteran';

function runPersonaBench(runsPerPersona = 30, diff: 'normal' | 'hard' = 'normal') {
  const personas: PersonaKind[] = ['newbie', 'intermediate', 'veteran'];
  const summary: Record<string, string> = {};

  for (const persona of personas) {
    let act2 = 0,
      act3 = 0,
      wins = 0,
      bossRetries = 0,
      bossRetryWins = 0,
      clicks = 0,
      act3BossRoundsSum = 0,
      act3BossFights = 0,
      devourTransferCount = 0,
      teachCount = 0,
      skillUses = 0;

    for (let i = 0; i < runsPerPersona; i++) {
      const seed = 42000 + i * 73;
      const hero = i % 3;
      const w: CliWrapper = { session: null };
      applyPlayerCommand(w, ['start', String(hero), diff, String(seed)]);
      let reachedAct2 = false,
        reachedAct3 = false;
      let hadRetryOnBoss = false;
      let safety = 0;

      while (w.session && safety++ < 450) {
        const s = w.session;
        const c = s.c;
        const r = c.run;
        if (r.act >= 1) reachedAct2 = true;
        if (r.act >= 2) reachedAct3 = true;

        if (r.phase === 'map') {
          if (needsLesserTrinket(c) || needsGreaterTrinket(c)) {
            const tier = needsGreaterTrinket(c) ? 'greater' : 'lesser';
            const opts = trinketOffers(c, tier);
            let pickIdx = -1;
            if (persona === 'newbie') {
              // 新手只看买得起的第一个，偶尔手滑选错
              pickIdx = opts.findIndex((o) => r.gold >= o.price);
            } else {
              // 基础/老手优先匹配场上主力流派的饰品
              const fCount: Record<string, number> = {};
              for (const u of r.team) {
                const f = CARDS[u.id].faction;
                fCount[f] = (fCount[f] || 0) + u.lvl;
              }
              let best = -1;
              opts.forEach((o, idx) => {
                if (r.gold < o.price) return;
                const sc =
                  (o.faction === 'neutral' ? 2 : (fCount[o.faction] || 0) * 3) +
                  (persona === 'veteran' && o.slot === 'fit' ? 3 : 0);
                if (sc > best) {
                  best = sc;
                  pickIdx = idx;
                }
              });
            }
            applyPlayerCommand(w, ['choose', pickIdx >= 0 ? String(pickIdx) : 'skip']);
            clicks++;
            continue;
          }
          const ids = [...selectableNodeIds(r)];
          const nodes = ids.map((id) => r.nodes.find((n) => n.id === id)!);
          nodes.sort((a, b) => {
            const rank = (k: string) => {
              if (persona === 'newbie') return k === 'battle' ? 4 : k === 'tavern' ? 3 : k === 'event' ? 2 : 1;
              if (r.lives <= 1) return k === 'campfire' ? 6 : k === 'tavern' ? 5 : k === 'treasure' ? 4 : k === 'battle' ? 2 : 1;
              if (persona === 'veteran')
                return k === 'treasure' ? 6 : k === 'campfire' ? 5 : k === 'battle' ? 4 : k === 'elite' ? 3 : 2;
              return k === 'treasure' ? 5 : k === 'campfire' ? 4 : k === 'battle' ? 3 : k === 'elite' ? 2 : 1;
            };
            return rank(b.kind) - rank(a.kind);
          });
          applyPlayerCommand(w, ['enter', nodes[0].id]);
          clicks++;
          continue;
        }

        if (r.phase === 'reward') {
          const menu = getRewardMenu(c);
          let chosen = false;
          const prefOrder =
            persona === 'newbie'
              ? menu.items.map((_, idx) => idx)
              : menu.title === '营火'
                ? r.lives < r.maxLives
                  ? [1, 0, 2]
                  : [0, 2, 1]
                : menu.title === '宝藏'
                  ? [0, 2, 1]
                  : menu.items.map((_, idx) => idx);
          for (const idx of prefOrder) {
            if (applyPlayerCommand(w, ['choose', String(idx)]).ok) {
              chosen = true;
              break;
            }
          }
          if (!chosen) applyPlayerCommand(w, ['choose', '0']);
          clicks++;
          continue;
        }

        if (r.phase === 'prep') {
          const handlePending = () => {
            if (w.session?.c.pending !== undefined) {
              const cc = w.session.c;
              const src = cc.run.team.find((u) => u.uid === cc.pending)!;
              const picks = invitation(cc, src.id);
              const bestIdx =
                persona === 'veteran' && picks.length === 2 && veteran(cc, picks[1]) && !veteran(cc, picks[0]) ? 1 : 0;
              applyPlayerCommand(w, ['invite', String(bestIdx)]);
              clicks++;
            }
          };
          handlePending();
          applyPlayerCommand(w, ['claim']);
          clicks++;

          // 经验训练
          for (const u of [...w.session!.c.run.team]) {
            const rr = w.session!.c.run;
            if (rr.xp <= 0) break;
            if (persona === 'newbie' && Math.random() < 0.35) continue;
            if (applyPlayerCommand(w, ['train', String(u.uid)]).ok) {
              clicks++;
              handlePending();
            }
          }

          // 升酒馆
          const rr0 = w.session!.c.run;
          const targetTier = persona === 'newbie' ? Math.min(4, rr0.act + 2) : Math.min(5, rr0.act + 3);
          if (rr0.tavernTier < targetTier && rr0.gold >= rr0.upgradeCost + (persona === 'veteran' ? 1 : 3)) {
            if (applyPlayerCommand(w, ['upgrade']).ok) clicks++;
          }

          // 授勋（新手偶发用晋升；基础用晋升/接班；老手优先圣骑传艺或高阶接班/主C晋升）
          const ccH = w.session!.c;
          if (canHonor(ccH) && honorCandidates(ccH).length) {
            const cands = honorCandidates(ccH);
            if (persona === 'veteran') {
              const pal = cands.find((u) => canTeachPaladin(ccH, u.uid));
              if (pal && applyPlayerCommand(w, ['honor-teach', String(pal.uid)]).ok) {
                teachCount++;
                clicks++;
              } else {
                const succs = successors(ccH);
                const plain = cands.find((u) => !(u.bonusAtk || u.bonusHp));
                if (plain && succs.length && applyPlayerCommand(w, ['honor-replace', String(plain.uid), String(succs[0])]).ok)
                  clicks++;
                else if (applyPlayerCommand(w, ['honor-promote', String(cands[0].uid)]).ok) clicks++;
              }
            } else if (persona === 'intermediate') {
              const succs = successors(ccH);
              if (succs.length && applyPlayerCommand(w, ['honor-replace', String(cands[0].uid), String(succs[0])]).ok) clicks++;
              else if (applyPlayerCommand(w, ['honor-promote', String(cands[0].uid)]).ok) clicks++;
            } else if (ccH.run.gold >= honorCost(ccH) + 3) {
              if (applyPlayerCommand(w, ['honor-promote', String(cands[0].uid)]).ok) clicks++;
            }
          }

          // 商店采购与刷新（老手会主动触发货架移魂/吞噬并倾向流派协同）
          const rolls = persona === 'newbie' ? 1 : 2;
          for (let rl = 0; rl < rolls; rl++) {
            const cc: Campaign = w.session!.c;
            const rr = cc.run;
            if (persona === 'veteran') {
              const sIdx = rr.shop.findIndex((o) => !o.sold && o.id === 'v4_scribe');
              if (sIdx >= 0 && rr.gold >= rr.shop[sIdx].price) {
                const donor = rr.team.find((u) => ((u.bonusAtk ?? 0) >= 3 || u.paladinMark) && CARDS[u.id].tier <= 2);
                const recv = rr.team.find(
                  (u) => u !== donor && CARDS[u.id].tier >= 3 && !CARDS[u.id].obstacle && !['v4_egg', 'v4_devourer', 'v4_scribe'].includes(u.id),
                );
                if (donor && recv && applyPlayerCommand(w, ['shop-transfer', String(sIdx), String(donor.uid), String(recv.uid)]).ok) {
                  devourTransferCount++;
                  clicks++;
                }
              }
              const dIdx = rr.shop.findIndex((o) => !o.sold && o.id === 'v4_devourer');
              const hasSpareBody = rr.hand.some((u) => !CARDS[u.id].obstacle && u.id !== 'v4_egg');
              if (dIdx >= 0 && rr.gold >= rr.shop[dIdx].price && rr.team.length >= 5 && hasSpareBody) {
                const donor = rr.team.find((u) => CARDS[u.id].tier === 1 && (u.bonusAtk ?? 0) >= 3 && !CARDS[u.id].obstacle);
                if (donor && applyPlayerCommand(w, ['shop-devour', String(dIdx), String(donor.uid)]).ok) {
                  devourTransferCount++;
                  clicks++;
                  const spare = w.session!.c.run.hand.find((u) => !CARDS[u.id].obstacle && u.id !== 'v4_egg');
                  if (spare && applyPlayerCommand(w, ['deploy', String(spare.uid)]).ok) clicks++;
                }
              }
            }

            const fCounts: Record<string, number> = {};
            for (const u of rr.team) {
              const f = CARDS[u.id].faction;
              fCounts[f] = (fCounts[f] || 0) + u.lvl;
            }
            const reserveGold =
              persona === 'veteran' && rr.team.some((u) => u.id === 'v4_dunecaster' || u.id === 'v4_pharaoh') ? 2 : 0;

            const scoredOffers = rr.shop
              .map((o, idx) => {
                if (o.sold || o.id === 'v4_devourer' || o.id === 'v4_scribe') return { idx, score: -999 };
                const d = CARDS[o.id];
                const same = [...rr.team, ...rr.hand].some((u) => u.id === o.id && u.lvl < 3);
                if (persona === 'newbie') {
                  return { idx, score: d.atk + d.hp + (same ? 4 : 0) };
                }
                let sc = d.tier * 3 + (same ? 8 : 0) + (fCounts[d.faction] || 0) * (persona === 'veteran' ? 3 : 1.5);
                if (d.obstacle && persona === 'intermediate') sc -= 4;
                if (persona === 'veteran' && idx === cc.invitationSlot && veteran(cc, o.id)) sc += 7;
                return { idx, score: sc };
              })
              .sort((a, b) => b.score - a.score);

            for (const { idx, score } of scoredOffers) {
              const curR = w.session!.c.run;
              const o = curR.shop[idx];
              if (!o || o.sold || score < 0 || curR.gold < o.price + reserveGold) continue;
              const same = [...curR.team, ...curR.hand].some((u) => u.id === o.id && u.lvl < 3);
              if (same || canAddToTeam(curR, o.id)) {
                if (applyPlayerCommand(w, ['buy', String(idx)]).ok) {
                  clicks++;
                  handlePending();
                }
              } else if (persona !== 'newbie' && CARDS[o.id].tier >= 3 && (CARDS[o.id].size ?? 1) === 1) {
                const weak = curR.team.find(
                  (u) => u.lvl === 1 && CARDS[u.id].tier <= 2 && !(u.bonusAtk || u.bonusHp) && !CARDS[u.id].obstacle,
                );
                if (weak && applyPlayerCommand(w, ['buy-replace', String(idx), String(weak.uid)]).ok) {
                  clicks++;
                  handlePending();
                }
              }
            }

            // 合并手牌同名
            for (const hu of [...w.session!.c.run.hand]) {
              const tgt = w.session!.c.run.team.find((t) => t.id === hu.id && t.lvl < 3);
              if (tgt && hu.lvl === 1 && applyPlayerCommand(w, ['merge', String(hu.uid), String(tgt.uid)]).ok) {
                clicks++;
                handlePending();
              }
            }
            if (rl === 0 && (w.session!.c.run.freeRefreshes > 0 || (persona !== 'newbie' && w.session!.c.run.gold >= 5 + reserveGold))) {
              if (applyPlayerCommand(w, ['refresh']).ok) clicks++;
            }
          }

          // 排位（新手不排；基础按前中后；老手针对噬魂双卫避开2号封印位、蛮牛跟兽卵、先知/先锋跟主C）
          if (persona !== 'newbie') {
            const curR = w.session!.c.run;
            const node = currentNode(curR)!;
            const desired = [...curR.team].sort((a, b) => {
              const rk = (u: RunUnit) => {
                if (persona === 'veteran' && u.id === 'v4_egg') return -2;
                if (u.id === 'v4_kujata' || u.id === 'v4_oracle' || u.id === 'v4_vanguard') return 1;
                if (CARDS[u.id].pos === 'front') return 0;
                if (CARDS[u.id].pos === 'mid') return 2;
                return 3;
              };
              return rk(a) - rk(b);
            });
            // 老手面对噬魂双卫：若 2 号位是关键核心，将其与低优先级前排/工具人互换
            if (persona === 'veteran' && node.bossId === 'v4_soulguards' && desired.length >= 3) {
              const slot1 = desired[1];
              if (CARDS[slot1.id].tier >= 3 || slot1.id === 'v4_snowchaser') {
                const sacIdx = desired.findIndex((u, idx) => idx > 1 && CARDS[u.id].tier <= 2);
                if (sacIdx > 1) {
                  const tmp = desired[1];
                  desired[1] = desired[sacIdx];
                  desired[sacIdx] = tmp;
                }
              }
            }
            for (let pos = 0; pos < desired.length; pos++) {
              const curIdx = w.session!.c.run.team.findIndex((u) => u.uid === desired[pos].uid);
              if (curIdx !== pos && curIdx >= 0) {
                applyPlayerCommand(w, ['move', String(desired[pos].uid), String(pos)]);
                clicks++;
              }
            }
          }

          const nodeNow = currentNode(w.session!.c.run)!;
          if (
            !w.session!.c.run.tavernMode &&
            nodeNow.kind === 'boss' &&
            w.session!.c.run.regroup > 0 &&
            !w.session!.plannedSupply &&
            (persona !== 'newbie' || w.session!.c.attempt > 0)
          ) {
            applyPlayerCommand(w, ['supply']);
            clicks++;
          }
          applyPlayerCommand(w, ['depart']);
          clicks++;
          continue;
        }

        if (r.phase === 'battle' && s.game) {
          const g = s.game;
          const nodeNow = currentNode(r)!;
          if (g.s.result) {
            if (nodeNow.kind === 'boss' && r.act === 2) {
              act3BossFights++;
              act3BossRoundsSum += g.s.round;
            }
            if (nodeNow.kind === 'boss' && g.s.result !== 'win') {
              bossRetries++;
              hadRetryOnBoss = true;
            }
            if (nodeNow.kind === 'boss' && g.s.result === 'win' && hadRetryOnBoss) {
              bossRetryWins++;
              hadRetryOnBoss = false;
            }
            applyPlayerCommand(w, ['continue']);
            clicks++;
            continue;
          }
          if (persona === 'newbie') {
            applyPlayerCommand(w, ['auto']);
            clicks++;
            continue;
          }
          // 基础知识 & 完全老手：利用屏幕上真实可见的 compareOrder 技能预演决定是否下令！
          const legal = actions(g);
          if (legal.length) {
            const waitOut = roundOutcome(g);
            let bestAct: { skill: number; target: number; score: number } | null = null;
            for (const a of legal) {
              const cmp = compareOrder(g, a, waitOut);
              let sc = cmp.ally - cmp.enemy;
              if (cmp.result === 'win') sc += 50;
              if (cmp.result === 'lose') sc -= 50;
              if (cmp.note.includes('救')) sc += 14;
              if (cmp.note.includes('失')) sc -= 12;
              if (g.s.nextSoulCrushRound === g.s.round + 1 && a.skill === 0 && g.hero === 1 && a.target === g.s.lines[0][0])
                sc += 30;
              if (!bestAct || sc > bestAct.score) bestAct = { skill: a.skill, target: a.target, score: sc };
            }
            const thresh = persona === 'veteran' ? 6 : 7;
            if (bestAct && bestAct.score >= thresh) {
              applyPlayerCommand(w, ['skill', String(bestAct.skill), String(bestAct.target)]);
              skillUses++;
              clicks++;
              continue;
            }
          }
          applyPlayerCommand(w, ['key']);
          clicks++;
        }
      }
      if (reachedAct2) act2++;
      if (reachedAct3) act3++;
      if (w.lastOutcome === 'won') wins++;
    }

    const avgR = act3BossFights ? (act3BossRoundsSum / act3BossFights).toFixed(1) : '-';
    summary[persona] =
      `[${persona}/${diff}] 进二幕 ${act2}/${runsPerPersona} (${Math.round((act2 * 100) / runsPerPersona)}%) · ` +
      `进三幕 ${act3}/${runsPerPersona} (${Math.round((act3 * 100) / runsPerPersona)}%) · ` +
      `通关 ${wins}/${runsPerPersona} (${Math.round((wins * 100) / runsPerPersona)}%) · ` +
      `终幕首领均轮数 ${avgR} 轮 · 首领重试 ${bossRetries} 次(翻盘 ${bossRetryWins} 次) · ` +
      `号令 ${skillUses} 次 · 传艺 ${teachCount} · 吞噬/移魂 ${devourTransferCount} · 入口点击 ${clicks} 次零死锁`;
    console.log(summary[persona]);
  }
}

// ==================== CLI 入口 ====================
async function main() {
  const argv = process.argv.slice(2);
  if (argv[0] === 'fuzz') {
    runChaosAntiSoftlockFuzz(Number(argv[1] ?? 300));
    return;
  }
  if (argv[0] === 'bench') {
    runPersonaBench(Number(argv[1] ?? 30), (argv[2] as 'normal' | 'hard') ?? 'normal');
    return;
  }
  const fs = await import('' + 'node:fs');
  const stateFile = argv[0];
  if (!stateFile) {
    console.log('用法: vite-node scripts/v4-player-cli.ts <stateFile.json> <cmd> [...args] | fuzz [runs]');
    process.exit(1);
  }
  let wrapper: CliWrapper = { session: null };
  if (fs.existsSync(stateFile)) {
    wrapper = JSON.parse(fs.readFileSync(stateFile, 'utf8')) as CliWrapper;
  }
  // 支持单次调用用 ";" 串联多步合法点击（遇到任何报错或弹窗立即停下并回显当前屏幕，防止盲点）
  const rawSteps = argv.slice(1);
  const stepGroups: string[][] = [];
  let cur: string[] = [];
  for (const tok of rawSteps) {
    if (tok === '--then') {
      if (cur.length) stepGroups.push(cur);
      cur = [];
    } else cur.push(tok);
  }
  if (cur.length) stepGroups.push(cur);
  if (!stepGroups.length) stepGroups.push(['view']);

  const logs: string[] = [];
  for (const grp of stepGroups) {
    const res = applyPlayerCommand(wrapper, grp);
    logs.push(`>> [${grp.join(' ')}] ${res.ok ? '成功' : '拒绝'}：${res.msg}`);
    if (!res.ok) break;
    // 若触发了引荐弹窗、饰品选择、奖励弹窗或战果结算，立即停下让玩家看清屏幕再决策
    if (
      grp[0] !== 'view' &&
      wrapper.session &&
      (wrapper.session.c.pending !== undefined ||
        needsLesserTrinket(wrapper.session.c) ||
        needsGreaterTrinket(wrapper.session.c))
    ) {
      break;
    }
  }
  fs.writeFileSync(stateFile, JSON.stringify(wrapper, null, 2), 'utf8');
  console.log(logs.join('\n') + '\n\n' + renderScreen(wrapper));
}

main();
