'use strict';

// 战场和手牌共用同一份站位。动画只读出手前的快照，游戏进度以 SimRun 的结算为准。
const GOLD = '#ffdb83', IVORY = '#fff1d4', JADE = '#87f0cc';
const ICE = '#91d8ff', RED = '#ff9a90', DIM = '#abc0d5';
const STAND = [585,405,225], ENEMY = 955, FOOT = 416;
const clamp = n => Math.min(1, Math.max(0, n));
const nameOf = h => h.shortName || h.name || '队员';
const remaining = b => b.hand.filter(h => slotOf(b, h) < 0);
const slotOf = (b,h) => b.slots.findIndex(s => s && s.uid === h.uid);
const limit = b => b.slot3Locked ? 2 : 3;
const dec = v => Math.round(v * 10) / 10;
const skillText = (D,h) => ((h.isCurse ? h.desc : D.unitDescMarked(h)) || h.desc || h.short || '').replace(/[\uE000\uE001]/g,'');

function choiceKind(G,h) {
  const es = G.FX.effectsOf(h) || [];
  if (es.some(e => e.action === '献祭' && String(e.param || '手牌').startsWith('手牌'))) return 'sac';
  if (es.some(e => e.action === '退场' && e.param === '自身' && /choice/.test(e.cond))) return 'exit';
  return '';
}

function choiceLabel(b,h,k) {
  if (k === 'exit') return h.battleChoice ? '留场' : '×1.7 退场';
  if (k === 'sac') {
    const target = remaining(b).find(c => c.uid === h.sacTargetUid);
    return '献祭 ' + (target ? nameOf(target) : '最低攻');
  }
  return '';
}

function details(a,b,h) {
  const D = a.G.D, choice = choiceKind(a.G,h);
  const rows = [
    h.isCurse ? '诅咒' : [D.themeOf(h.customTheme || h.theme).name, D.unitTierLabel(h.tier),
      h.baseLv ? 'Lv.'+h.baseLv : '', '攻 '+h.atk, '守 '+D.unitDefOf(h,b)].filter(Boolean).join('   '),
    skillText(D,h)
  ];
  if (h.fortune) rows.push('运势 '+h.fortune);
  if (h.fightAtkPenalty) rows.push('威压减攻 '+h.fightAtkPenalty);
  if (h.heldRounds) rows.push('已在手中保留 '+h.heldRounds+' 回合');
  if (h.uid === b.disarmedUid) rows.push('缴械 · 本回合无法上阵');
  if (choice) rows.push('点场上的队员切换选择，拖回手牌可以撤下。当前选择 '+choiceLabel(b,h,choice));
  for (const ins of D.getHeroInscriptions(h)) rows.push('【'+ins.name+'】'+(ins.desc || ins.short || ''));
  a.info(nameOf(h),rows.filter(Boolean).join('\n'));
}


// 复用原版 v14Battle.js 的像素图标、效果标签和 v14Main.js 的换牌与出击提示。
function chipsFor(D,h) {
  const chips = [];
  
  const ui = h.ui || ((D.ALL_HERO_MAP[h.tplId || h.id] || {}).ui) || {};
  const wRune = h.weaponRune || (h.glassBlade ? 'w_glass' : h.ironPlated ? 'w_iron' : null);
  const IN = D.INS_NUM;
  const sSeal = h.soulSeal || (h.redSeal ? 's_double' : h.greedBadge ? 's_bounty' : null);
  const multTag =
    (sSeal === 's_double' ? '×2' : '') +
    (wRune === 'w_glass' ? `×${IN.glassMult}` : '') +
    (sSeal === 's_solar' ? `×${IN.solarMult}` : '');
  if (h.atk > 0) chips.push({ icon: 'atk', text: `${h.atk}${multTag}`, color: '#ffe266' });
  const shd = (ui.shield || 0) + (wRune === 'w_iron' ? IN.ironShield : 0);
  if (shd > 0) chips.push({ icon: 'shield', text: `+${shd}`, color: '#7be8ff' });
  const psn = (ui.poison || 0) + (wRune === 'w_poison' ? IN.poison : 0);
  if (psn > 0) chips.push({ icon: 'poison', text: `+${psn}`, color: '#7ef28a' });
  const frs = (ui.frost || 0) + (wRune === 'w_frost' ? IN.frost : 0);
  if (frs > 0) chips.push({ icon: 'frost', text: `+${frs}`, color: '#9ef2ff' });
  const gold = (ui.gold || 0) + (sSeal === 's_bounty' ? 2 : 0);
  if (gold > 0) chips.push({ icon: 'gold', text: `+${gold}`, color: '#ffd966' });
  if (ui.vuln || wRune === 'w_vuln') chips.push({ icon: 'vuln', text: '易伤', color: '#ff9ce6' });
  if (sSeal === 's_vanguard') chips.push({ text: `先锋+${IN.vanguardAtk}`, color: '#79d2ff' });
  if (sSeal === 's_frenzy') chips.push({ text: `命中+${IN.frenzyAtk}`, color: '#ff785a' });
  if (wRune === 'w_lucky') chips.push({ text: '奇运', color: '#ffe066' });
  if (ui.retrigLeft) chips.push({ text: '再动→', color: '#ffe89e' });
  if (ui.ampRight) chips.push({ text: `←×${ui.ampRight}`, color: '#ff9666' });
  if (ui.devour) chips.push({ text: '吞噬→', color: '#d896ff' });
  if (ui.follow) chips.push({ text: '补刀', color: '#7be8ff' });
  if (ui.emptyScale) chips.push({ text: '孤狼', color: '#ff8a5c' });
  if (ui.handScale) chips.push({ text: '留手×', color: '#7ef28a' });
  if (ui.selfHp) chips.push({ text: `-${ui.selfHp}血`, color: '#ff6e8a' });
  if (ui.heal) chips.push({ text: `+${ui.heal}血`, color: '#7ef28a' });
  if (ui.knives) chips.push({ text: '飞刀', color: '#6be5ff' });
  return chips.slice(0, 3);
}

function swapForecast(G,b,picks,brief=false) {
  const fx = G.E.forecastDiscard(b, picks);
  if (brief) {
    if (!fx) return '';
    if (fx.purified) return '净化诅咒';
    if (fx.shield) return `护盾+${fx.shield}`;
    if (fx.frost) return `冰霜+${fx.frost}`;
    if (fx.poison) return `剧毒+${fx.poison}`;
    if (fx.teamPct) return `全队+${fx.teamPct}%`;
    if (fx.teamAtk) return `全队+${fx.teamAtk}攻`;
    if (fx.knives) return `飞刀×${fx.knives}`;
    return '';
  }
  if (!fx) return '再点选中的牌可取消';
  const notes = [
    b.hand.some(h => picks.has(h.uid) && G.E.hasHoldBenefit(h)) && '换走留手牌',
    fx.purified && `净化诅咒×${fx.purified}`,
    fx.exhausted && `退场×${fx.exhausted}`,
    fx.vulnerable && '挂易伤',
    fx.shield && `护盾+${fx.shield}`,
    fx.frost && `冰霜+${fx.frost}`,
    fx.poison && `剧毒+${fx.poison}`,
    fx.knives && `蓄飞刀×${fx.knives}`,
    fx.followUps && `追打×${fx.followUps}`,
    fx.roundPct && `本手全队+${fx.roundPct}%`,
    fx.teamPct && `本场全队+${fx.teamPct}%`,
    fx.teamAtk && `本场全队+${fx.teamAtk}攻`,
    fx.roundAtk && `本手全队+${fx.roundAtk}攻`,
    fx.refunded && `换牌+${fx.refunded}次`,
    ...fx.growth.map(g => `${g.name}永久+${g.atk}攻`)
  ].filter(Boolean);
  if (notes.length) return notes.slice(0,3).join(' · ') + (notes.length > 3 ? ' 等' : '');
  if (b.hand.some(h => picks.has(h.uid) && G.FX.effectsOf(h).some(e => e.trigger === '被弃'))) return '被弃条件未满足';
  return picks.size > b.drawPile.length ? '抽牌堆将见底，可能抽回弃牌' : '保留阵位 · 再点选中的牌可取消';
}

function forecastResponse(D,b,f) {
  const k = b.intent?.kind;
  const carry = f.retainedShield > 0 && f.survivesHit && !f.willPoisonKill ? `留盾 ${f.retainedShield}` : '';
  const row = (text,warn=false) => ({text:[text,carry].filter(Boolean).join(" · "),warn});
  if (f.willDirectKill) return '';
  if (k === 'thorns') return row(`反刺 · 护盾挡 ${f.thornBlocked} · ${f.thornLost ? '掉 ' + f.thornLost : '无伤'}`, f.thornLost > 0);
  if (f.enemySkip) return row('敌人跳过行动');
  if (b.intent?.cat === 'hit' || k === 'weak') {
    const breach = f.shieldTotal > 0 && f.beforeHitHp <= b.squadMaxHp * (D.TRAIT_NUM.breachHpPct || 0.25);
    const danger = !f.survivesHit ? ' · 致命' : f.incomingLost >= f.beforeHitHp ? ' · 锁血' : '';
    const outcome = f.incomingLost ? `掉 ${f.incomingLost}${danger}` : f.incomingDmg ? '全挡' : '无伤';
    const recovery = f.incomingHealed && f.survivesHit ? ` · 回 ${f.incomingHealed}` : '';
    const shield = breach ? `残血 · 挡下 ${f.incomingBlocked}` : `${f.shieldTotal} 盾`;
    return row(`${shield} / ${k === 'weak' ? '反击' : '来袭'} ${f.incomingDmg} · ${outcome}${recovery}`, f.incomingLost > 0);
  }
  if (f.chargeLeft != null) return row(f.chargeLeft > 0 ? `再打 ${f.chargeLeft} 可清空蓄力` : '已清空蓄力');
  if (k === 'channel' && b.intent.channelEnd) return row(f.channelHeal > 0 ? `首领先回 ${f.channelHeal} 血` : '已阻止回复', f.channelHeal > 0);
  if (k === 'siege') {
    const empty = f.emptySlots;
    return row(empty ? `空 ${empty} 格 · 下次来袭 +${Math.round(100 * D.RHYTHM.siegePct * empty)}%` : '满员 · 围堵无效', !!empty);
  }
  if (k === 'mirror') return row('扰阵 · 3 号位先出手');
  return carry ? row(`${f.shieldTotal} 盾`) : '';
}

function response(f) {
  if (f.willDirectKill) return '预计击败';
  if (f.willBreak) return '预计破招';
  if (f.enemySkip) return '敌人停手';
  if (f.survivesHit === false) return '濒危';
  if (f.willPoisonKill) return '毒伤击败';
  return f.incomingLost ? '受伤 '+f.incomingLost : f.incomingBlocked ? '全部格挡' : '无伤';
}

function forecastInfo(a,p) {
  const summary = f => [
    '直伤 '+f.directDmg+'   出手 '+f.hits+' 次   毒伤 '+(f.poisonEndDmg || 0),
    '护盾 '+f.shieldTotal+'   格挡 '+(f.incomingBlocked || 0)+'   反伤损血 '+(f.thornLost || 0),
    f.catalyzed && '催化蓄毒 +'+dec(f.catalyzeGain),
    '敌方伤害 '+(f.incomingDmg || 0)+'   实际受伤 '+(f.incomingLost || 0)+'   '+response(f),
    ...(f.links || [])
  ].filter(Boolean).join('\n');
  const text = p.lucky ? '奇运全反面\n'+summary(p.f)+'\n奇运全正面\n'+summary(p.lucky)+'\n实际结果随每次判定而变。' : summary(p.f);
  a.info('本回合推演',text);
}


// 原手牌触摸规则。轻点抬牌，拖到桥面才上阵，桥上队员下拖撤回。
function predict(a,m,b) {
  if (m.pred) return m.pred;
  const {D,E} = a.G, rest = remaining(b), f = E.forecast(b,b.slots,rest);
  const lucky = f.hasGamble && E.forecast(b,b.slots,rest,{luck:'win'});
  const spare = m.picks.size || a.sim.run.isTutorial ? [] : E.sparePicks(b);
  const brief = spare.length && !f.willDirectKill && !f.willPoisonKill
    ? swapForecast(a.G,b,new Set(spare.map(h => h.uid)),true) : '';
  m.pred = {
    f,lucky,spare,brief,skill:E.heroSkillInfo(b,f),active:b.slots.filter(Boolean).length,
    hint:m.picks.size ? swapForecast(a.G,b,m.picks) : '',
    cleanse:rest.some(h => h.isCurse && !h.unpurifiable),
    cards:b.hand.map(h => ({
      h,theme:D.themeOf(h.customTheme || h.theme),def:D.unitDefOf(h,b),
      level:h.kind === 'starter' ? 'Lv'+(h.baseLv || 1) : D.unitTierLabel(h.tier),
      ins:D.getHeroInscriptions(h),chips:chipsFor(D,h),desc:skillText(D,h),slot:slotOf(b,h)
    }))
  };
  return m.pred;
}

function invalidate(a,m,persist) {
  m.pred = null;
  a.sfx('tap');
  if (persist) a.save();
}
function slotAt(b,x,y) {
  if (y < 180 || y >= 485) return -1;
  let dist=110, at=-1;
  for (let i=0;i<limit(b);i++) {
    const d = Math.abs(x-STAND[i]);
    if (d < dist) { dist=d; at=i; }
  }
  return at;
}
function choose(a,m,b,h,field) {
  const inSlot=slotOf(b,h)>=0, selected=m.tip && m.tip.uid===h.uid && m.tip.field===field;
  if (field) {
    const k = choiceKind(a.G,h);
    if (selected && k) {
      if (k==='exit') h.battleChoice = h.battleChoice ? 0 : 1;
      else {
        const pool=remaining(b).filter(c=>!c.isCurse);
        if (!pool.length) return a.toast('手里没有可献祭的队员');
        const n=pool.findIndex(c=>c.uid===h.sacTargetUid);
        h.sacTargetUid=pool[(n+1)%pool.length].uid;
      }
      a.toast(choiceLabel(b,h,k));
      return invalidate(a,m,true);
    }
    if (k) a.toast(choiceLabel(b,h,k)+'（再点一下切换）');
    m.tip=selected ? null : {uid:h.uid,field:true};
  } else if (inSlot || b.discardSealed || b.discardsLeft<=0) {
    m.tip=selected ? null : {uid:h.uid,field:false};
  } else {
    if (m.picks.has(h.uid)) m.picks.delete(h.uid);
    else if (m.picks.size>=4) return a.toast('单次换牌已达上限（4/4 张），再点已选牌可取消');
    else m.picks.add(h.uid);
    const ids=Array.from(m.picks);
    m.tip=ids.length ? {uid:ids[ids.length-1],field:false} : null;
  }
  invalidate(a,m,false);
}
function touch(a,m,b,h,field) {
  const move = (x,y) => {
    const d=m.drag;
    if (!d || d.h!==h) return;
    d.x=x; d.y=y;
    if (Math.hypot(x-d.sx,y-d.sy)>10 && (field || slotOf(b,h)<0)) {
      d.moved=true;
      m.tip=null;
    }
  };
  return {
    start(x,y) { if (!m.anim) m.drag={x,y,sx:x,sy:y,h,field}; },
    move,
    cancel() { m.drag=null; },
    end(x,y) {
      move(x,y);
      const d=m.drag;
      if (!d || d.h!==h || m.anim) return;
      m.drag=null;
      if (!d.moved) return choose(a,m,b,h,field);
      const idx=slotAt(b,x,y), from=slotOf(b,h);
      if (field && from>=0) {
        if (y>465) b.slots[from]=null;
        else if (idx>=0 && idx!==from) {
          b.slots[from]=b.slots[idx]; b.slots[idx]=h;
          m.tip={uid:h.uid,field:true};
        } else return;
      } else if (idx>=0) {
        if (b.disarmedUid===h.uid) return a.toast('【'+nameOf(h)+'】被缴械，本回合不能上场');
        b.slots[idx]=h;
        m.picks.delete(h.uid);
      } else {
        if (y<485) a.toast(b.slot3Locked && Math.abs(x-STAND[2])<120 ?
          '3 号位已封锁，请换一个站位' : '请拖到桥上的 1、2、3 号位');
        return;
      }
      invalidate(a,m,true);
    }
  };
}
function discard(a,m,b,p) {
  if (m.anim) return;
  if (b.discardSealed) return a.toast('首领施放禁换，本回合不能换牌');
  if (!b.discardsLeft) return;
  m.tip=null;
  if (m.picks.size) return animate(a,m,b,true);
  if (!p.spare.length) return a.toast('点选 1~4 张手牌再确认。先上阵，能保住想用的队员。');
  m.picks=new Set(p.spare.map(h=>h.uid));
  invalidate(a,m,false);
}
function useSkill(a,m,b) {
  const events=a.G.E.heroSkillClick(b) || [];
  const msg=events.find(e=>e.type==='toast');
  if (msg) a.toast(msg.text);
  m.tip=null;
  m.skillFx=events.find(e=>e.type==='hero_fx') || null;
  m.skillStart=m.now;
  invalidate(a,m,true);
}

// 手势触发时先结算并落盘。时间轴持有出手前的画面，结束后才显示下一回合。
function specialCue(ev) {
  const idx = ev.slotIdx ?? 1;
  const x = STAND[idx] ?? STAND[1];
  const name = ev.kind || ev.type;
  const relics = ev.relicNames?.join('、') || (ev.pair ? '相邻两件' : '选中秘宝');
  const echo = ev.trio && ev.otherIdx >= 0 ? `${idx+1}、${ev.otherIdx+1} 号再动` : `${idx+1} 号再动`;
  const dice = ev.reroll ? (ev.chosen ? '重掷 · 正面' : '重掷 · 反面') :
    ev.value ? `${idx < 0 && ev.targetName ? ev.targetName + ' · ' : ''}运势 ${ev.prevValue} → ${ev.value}` : '下次反面重掷';
  const pact = ev.atone ? '赎罪 · 旧约代价已解除' : ev.abyssPct ? `深渊 · 全队 +${Math.round(ev.abyssPct*100)}%` : `契约 ×${ev.pacts || 1}`;
  // 时长、提示、色调、落点。常规点击尽快让出操作权。
  return {
    goldRain: [.98, `${ev.debt ? '透支' : '金币雨'} · ${ev.gold}G`, '#ffe590', ENEMY],
    gilded_mint: [.69, ev.debt ? '负债' : '', '#ffe590', 280],
    catalyze: [.94, '伤害转毒 · 暂停毒伤', '#b7ff72', ENEMY],
    climax: [.86, `${ev.encore ? '满堂彩' : '洗牌高潮'}${ev.bonusAtk ? ' · 每击 +'+ev.bonusAtk+' 攻' : ''}`, '#93ffe4', 316],
    deal_shuffle: [.54, '', '#93ffe4', 300],
    eclipse_howl: [.58, '头狼 · 邻位再动', '#ffd087', x],
    echo_pick: [.49, `回声位 · ${idx+1} 号`, '#ffdb99', x],
    echo_ribbon: [.70, echo, '#ffdc90', x],
    vault_rotate: [.68, `${relics} ×${ev.count || 2}`, '#9ff7ff', 319],
    abyss_seal: [1.07, pact, ev.atone ? '#ffe596' : '#ffa6da', 608],
    dice_roll: [.68, dice, '#ffcaeb', x],
    dice_chosen: [.61, '天命所归 · 再动', '#ffe598', x],
    higan_pact: [.59, ev.shield ? `血盾 +${ev.cost}` : ev.mult > 1 ? `燃血 ×${ev.mult}` : `消耗 ${ev.cost} 生命`, '#ff9baf', x],
    higan_extra_act: [.55, '残血再动', '#ffdca5', x]
  }[name];
}

function animate(a,m,b,swap) {
  if (m.anim) return;
  const snap = Object.assign({},b,{
    hand:b.hand.map(h => Object.assign({},h)),
    slots:b.slots.map(h => h && Object.assign({},h)), intent:Object.assign({},b.intent)
  });
  // 结算会直接修改常驻队员的攻、铭文和留手状态。
  m.pred.cards.forEach((c,i)=>{ c.h=snap.hand[i]; });
  if (!swap && a.state.guide) a.state.guide = false;
  const result = swap ? a.discard(Array.from(m.picks)) : a.strike(b.slots.slice());
  const events = [...(result.events || []),...(result.bossEvents || [])];
  const frames = [];
  let sum=0, lastStrike=null;
  let duration = 0, boss = snap.bossHp, squad = snap.squadHp, shield = snap.squadShield;
  let armor = snap.bossShield || 0, blade = snap.bladePower || 0, chain = snap.bladeCount || 0;
  for (const e of events) {
    let ms = 280, value = '', label = e.label || '', color = GOLD, allied = false;
    const damage = e.dmg || 0;
    switch (e.type) {
      case 'strike':
        ms = e.isKnife ? 210 : e.isHeroUnit ? 680 : 530;
        label = e.isKnife ? '飞刀' : e.isGhost ? '幻影' : e.isRetrigger ? '再动' : e.echoStrike ? '回声' : e.heroName;
        if (e.statusMultLabel && !e.dodged) label = (label || '')+' · '+e.statusMultLabel;
        value = e.dodged ? '闪避' : e.catalyzed ? '毒 +'+dec(e.poisonGain) : '−'+damage;
        if (e.catalyzed) color = JADE;
        break;
      case 'hero_slash': ms = 820; color = RED; label = ['一斩','二斩','三斩'][Math.min(e.idx || 1,3)-1]; value = '−'+damage; break;
      case 'fx_damage': value = '−'+damage; break;
      case 'poison_tick': label = '剧毒'; value = '−'+damage; color = JADE; ms = 420; break;
      case 'poison_detonate': label = '引爆 '+e.stacks+' 层毒'; value = '−'+damage; color = JADE; break;
      case 'poison_apply': value = '毒 +'+dec(e.stacks); color = JADE; ms = 225; break;
      case 'freeze': value = '冻结'; color = ICE; break;
      case 'boss_break': value = '破招'; ms = 360; break;
      case 'boss_vuln': value = '易伤'; color = RED; ms = 215; break;
      case 'sacrifice':
      case 'self_exit':
        label = e.name; value = e.saved ? '替身' : e.type === 'sacrifice' ? '献祭' : '退场';
        allied = true; color = RED; break;
      case 'hero_fx':
      case 'higan_extra_act':
      case 'higan_pact': {
        const cue=specialCue(e);
        if (!cue) continue;
        ms=cue[0]*1000;value=cue[1];color=cue[2];allied=true;
        if(e.type==='higan_pact')squad-=e.cost;
        break;
      }
      case 'boss_attack':
        ms = 580; allied = true;
        value = e.hpLost ? '−'+e.hpLost : '格挡';
        if (e.blocked) label += '   抵挡 '+e.blocked;
        color = e.hpLost ? RED : ICE;
        squad = e.hpAfter;
        shield = e.shieldAfter;
        break;
      case 'thorns_hit':
        allied = true; color = RED; label = '反伤'; value = '−'+e.lost; squad -= e.lost; shield -= e.blocked || 0;
        break;
      case 'boss_heal': value = '恢复 +'+e.amount; color = JADE; boss += e.amount; break;
      case 'boss_shield': value = '盾 +'+e.amount; color = ICE; armor += e.amount; break;
      case 'shield_consume': value = '盾 −'+e.amount; allied = true; color = ICE; shield = e.total; ms = 220; break;
      case 'hero_skill':
        if (e.kind==='goldRain') { ms=980;value='−'+damage;label='金币雨';break; }
        if (e.kind==='catalyze'||e.kind==='climax') {
          const cue=specialCue(e);
          ms=cue[0]*1000;value=cue[1];color=cue[2];allied=true;break;
        }
        if (e.kind !== 'aegis_wall') continue;
        label = '壁垒'; value = '盾 +'+e.amount; color = ICE; allied = true; shield = e.total; break;
      case 'shield_gain': color = ICE; value = '盾 +'+e.amount; allied = true; shield = e.total; ms = 220; break;
      default: continue;
    }
    if (!allied && damage > 0) {
      const bypass = e.ignoreShield || e.type === 'poison_tick' || e.type === 'poison_detonate';
      const blocked = bypass ? 0 : Math.min(damage,armor);
      armor -= blocked;
      boss = Math.max(0,boss-damage+blocked);
    }
    if (e.bladeAfter != null) { blade = e.bladeAfter; chain = e.bladeCountAfter; }
    if (e.type==='strike') lastStrike=e;
    if (!allied) sum+=damage;
    frames.push({e,ms,sum,lastStrike,start:duration,boss,squad,shield,armor,blade,chain,allied,value,color,label,damage});
    duration += ms;
  }
  if (!frames.length) {
    frames.push({e:{type:'swap'},start:0,ms:360,blade,chain,
      value:swap ? '换牌 ×'+m.picks.size : '回合结束',allied:true,color:JADE});
    duration = 360;
  }
  Object.assign(frames[frames.length-1],{boss:b.bossHp,squad:b.squadHp,shield:b.squadShield,armor:b.bossShield});
  m.drag = null;
  m.tip = null;
  m.anim = {snap,frames,start:null,speed:Math.max(1,duration/7500) * (a.state.fastBattle ? 2 : 1),duration,swap};
}

function finish(a,m) {
  if (!m.anim) return;
  m.anim = null;
  a.tmp.combat = null;
  a.afterAction();
}

function playback(a,m,t) {
  const anim = m.anim;
  if (anim.start == null) anim.start = t;
  const time = (t-anim.start)*anim.speed;
  const at = anim.frames.findIndex(frame => time < frame.start+frame.ms);
  if (at < 0) {
    const last = anim.frames[anim.frames.length-1];
    return {frame:last,phase:1,hp:last,progress:1,done:true};
  }
  const frame = anim.frames[at], phase = clamp((time-frame.start)/frame.ms);
  const hitAt=frame.e.type==='hero_slash' ? .52 : .46;
  const hp = phase >= hitAt ? frame : anim.frames[at-1];
  if (phase >= hitAt && !frame.heard) {
    frame.heard = true;
    a.sfx(frame.damage || frame.e.type === 'boss_attack' ? 'hit' : 'tap');
  }
  return {frame,phase,hp,progress:clamp(time/anim.duration)};
}


function heroNote(id, fx, b) {
  const slots = b.slots || [];
  switch (id) {
    case 'hero_03': {
      const extra = Math.round((b.roundExileAtk || 0) * (fx.climaxPct || 0));
      if (!extra) return '';
      return b.roundClimax ? `本回合每击 +${extra} 攻` : `触发洗牌后每击 +${extra} 攻`;
    }
    case 'hero_05': {
      const empty = 3 - slots.filter(Boolean).length;
      if (!empty) return '试试留空让琳恩补位';
      if (empty === 3) return '';
      return `琳恩补位 ${fx.lynnSoloTriple && empty === 2 ? 3 : empty} 次`;
    }
    case 'hero_06': {
      if (b.slot3Locked || ['lock3','mirror','mark'].includes(b.intent?.kind)) return '';
      const idx = fx.echoPick && b.echoSlotIdx === 0 ? 0 : 1;
      if (!slots[2] && !slots[idx]) return '';
      if (!slots[2]) return '派上 3 号位可触发回声';
      if (!slots[idx]) return `派上 ${idx+1} 号位接回声`;
      const other = fx.echoTrio && slots[1-idx] ? `、${2-idx}` : '';
      return `3 号${fx.echoAll ? '每次' : '首次'}出手后，${idx+1}${other} 号再动`;
    }
    case 'hero_08':
      if (fx.fullEngravePct && [0,1,2].every(i => b.slotRunes?.[i]?.w || b.slotRunes?.[i]?.s)) {
        return `阵纹 · 全队 +${Math.round(fx.fullEngravePct*100)}%`;
      }
      break;
    case 'hero_10':
      if (fx.abyssPct && !fx.atonement && fx.teamDmgPctAdd) return `全队伤害 +${Math.round(fx.teamDmgPctAdd*100)}%`;
      break;
    case 'hero_11': {
      const notes = [];
      if (fx.bloodLock && !b.fightBloodLockUsed) notes.push('可挡一次致命伤');
      if (fx.oneHpMult > 1 && b.squadHp === 1) notes.push(`全队伤害 ×${fx.oneHpMult}`);
      if (fx.bloodLowExtraAct && b.squadHp > 0 && b.squadHp <= b.squadMaxHp * fx.bloodLowExtraAct) notes.push('残血再动');
      return notes.join(' · ');
    }
  }
  return '';
}


function text(u,s,x,y,size,color=IVORY,w,align='center') {
  u.text(s,x+1,y+1,size,'#07050f',align,false,w);
  u.text(s,x,y,size,color,align,false,w);
}
function big(u,s,x,y,size,color,w) {
  for (const [dx,dy] of [[2,0],[-2,0],[0,2],[0,-2]]) u.text(s,x+dx,y+dy,size,'#08050b','center',false,w);
  u.text(s,x,y,size,color,'center',false,w);
}
function fade(u,x,y,w,h,stops,vertical=false) {
  const g=u.ctx.createLinearGradient(x,y,x+(vertical?0:w),y+(vertical?h:0));
  stops.forEach((col,i)=>g.addColorStop(i/(stops.length-1),col));
  u.rect(x,y,w,h,g);
}
function glow(u,x,y,r,color) {
  const g=u.ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');
  u.rect(x-r,y-r,2*r,2*r,g);
}
function plate(u,cx,bottom,w,h,edge,fill='#191b22',tail=true) {
  const x=Math.round(cx-w/2),y=Math.round(bottom-h);
  u.rect(x+2,y-2,w-4,h+6,'#08070a'); u.rect(x-2,y+2,w+4,h-2,'#08070a');
  u.rect(x+2,y,w-4,h,edge); u.rect(x,y+2,w,h-4,edge);
  u.rect(x+2,y+2,w-4,h-4,fill); u.rect(x+2,y+h-4,w-4,2,'#0e1015');
  if (tail) for (let i=0;i<4;i++) {
    u.rect(cx-8+2*i,bottom+i*2,16-i*4,2,'#08070a');
    if (i<2) u.rect(cx-4+2*i,bottom+i*2,8-i*4,2,edge);
  }
}
function hudPanel(u,x,y,w,h) {
  u.panel(x,y,w,h,'rgba(16,16,28,.9)','#282638',6);
  fade(u,x+6,y,w-12,1,['#3e3426',GOLD,'#3e3426']);
  fade(u,x+6,y+h-1,w-12,1,['#3e3426','#96836c','#3e3426']);
}
function pixelFx(u,holder,id,ms,opts,x,y,w,h) {
  // 与 vfxPlayer.js 一样，复用像素帧和 ImageData，不在每帧新建画布。
  const kit=u.PixelFX, mod=kit && kit.EFFECTS[id];
  if (!mod || holder.failed) return false;
  if (!holder.fx) {
    const [cw,ch]=mod.meta.size,[ox,oy]=mod.meta.origin || [0,0];
    const cv=u.canvas(cw,ch),ctx=cv.getContext('2d');
    if (!ctx.createImageData || !ctx.putImageData) { holder.failed=true;return false; }
    Object.assign(holder,{cv,ctx,frame:kit.createFrame(cw,ch,-ox,-oy),data:ctx.createImageData(cw,ch),
      fx:kit.createFx(mod,{light:1.15,...opts}),time:0});
  }
  const {fx,ctx,cv,frame,data}=holder;
  if (holder.time===0 || ms-holder.time>=30) {
    Object.assign(fx.options,opts);
    fx.update(Math.min(.15,(ms-holder.time)/1000));
    holder.time=ms;
    kit.clearFrame(frame); fx.draw(frame);
    kit.composite(frame,data.data,null,1.15);ctx.putImageData(data,0,0);
  }
  u.ctx.save();u.ctx.imageSmoothingEnabled=false;u.ctx.drawImage(cv,x,y,w,h);u.ctx.restore();
  return true;
}
function health(u,x,y,w,h,hp,max,enemy,shield=0) {
  const bar=Math.round((w-6)*clamp(hp/max));
  u.rect(x-2,y-2,w+4,h+4,'#060610');
  u.rect(x,y,w,h,'#050610',enemy?'#963d40':'#d7b367',2);
  if (bar>0) fade(u,x+3,y+3,bar,h-6,enemy?['#ff9386','#ec5b56','#ae2c3b']:['#c6f4b3','#59d48c','#17845b'],true);
  if (shield) u.rect(x+3,y+3,Math.round((w-6)*clamp(shield/max)),h-6,'rgba(110,220,255,.78)');
}
function heroPanel(a,u,m,b,p,play) {
  const hero=b.heroPassive, hp=play && play.hp, fx=hero.evoFx || {}, skill=p.skill;
  const life=hp?hp.squad:b.squadHp, shield=hp?hp.shield:b.squadShield;
  const rank=['','Ⅰ','Ⅱ','Ⅲ','Ⅳ'][hero.evoTier || 1] || 'Ⅰ';
  const icon=u.image(hero.portrait);
  u.group(Math.max(0,u.view.left-17),0,()=>{
  glow(u,56,48,61,'rgba(255,195,104,.22)');
  if (icon) {
    const size=Math.min(icon.width,icon.height),ctx=u.ctx;
    ctx.save();ctx.beginPath();ctx.moveTo(31,16);ctx.lineTo(80,16);ctx.lineTo(88,24);
    ctx.lineTo(88,73);ctx.lineTo(80,81);ctx.lineTo(31,81);ctx.lineTo(23,73);ctx.lineTo(23,24);
    ctx.closePath();ctx.clip();
    ctx.drawImage(icon,(icon.width-size)/2,(icon.height-size)*.22,size,size,23,16,65,65);ctx.restore();
  }
  u.panel(65,58,19,18,'#191317','#87674a',2);
  text(u,rank,75,67,12,GOLD);
  text(u,hero.name,92,35,15,GOLD,86,'left');
  const gx=102+hero.name.length*15;
  u.panel(gx,25,48,20,'#171520','#483a2a',2);
  u.coin(gx+14,35,14);text(u,b.gold+'G',gx+32,35,14,GOLD,24);
  const themes=a.sim.run.activeThemes || [];
  let next=gx+53;
  if (b.waveExhaustCount || themes.includes('summon')) {
    text(u,'献祭 '+(b.waveExhaustCount||0),next,35,14,'#e288ff',58,'left');
    next+=62;
  }
  if (b.waveBadLuck || themes.includes('dice')) {
    const max=a.G.E.badLuckThresholdOf?.(b)||3;
    text(u,'厄运 '+(b.waveBadLuck||0)+'/'+max,next,35,14,'#ffe066',74,'left');
  }
  const bw=shield?153:205;
  health(u,93,55,bw,13,life,b.squadMaxHp,false,shield);
  text(u,life+'/'+b.squadMaxHp+(shield?' (+'+shield+'盾)':''),93+bw+16,62,15,JADE,shield?147:95,'left');
  u.hit(19,11,350,75,()=>{m.tip=m.tip?.hero?null:{hero:true};});
  const n=a.sim.run.maxRelicSlots || 5;
  for (let i=0;i<n;i++) {
    const x=34+i*68, r=b.relics[i];
    u.line(x,155,x+60,155,'rgba(189,163,117,.36)',1);
    if (r) {
      if (m.tip?.relic===r) glow(u,x+30,118,45,'rgba(249,199,80,.6)');
      u.icon(r.id,x+5,94,50);u.hit(x,89,62,66,()=>{m.tip=m.tip?.relic===r?null:{relic:r,x:x+31};});
    } else {
      const g=u.ctx;g.save();g.translate(x+30,119);g.rotate(Math.PI/4);
      u.rect(-5,-5,10,10,'#182332','#080913',2);u.rect(-3,-3,6,6,'#101727','#293347',1);g.restore();
    }
  }
  if (fx.bladeDance) {
    const power=hp?hp.blade:b.bladePower, count=(hp?hp.chain:b.bladeCount)||0, every=fx.bladeEvery||3;
    const ready=+(count>=every-1 && count>0);
    fade(u,36,155,222,32,['rgba(20,16,24,.92)','rgba(20,16,24,.65)','rgba(20,16,24,0)']);
    if (!pixelFx(u,m.gauge,'ace/sakura-gauge',m.now-m.since,{count,every,ready,fill:clamp(count/every)},38,147,168,51)) {
      u.rect(44,169,151,5,'#a6a6be','#292135',1);u.rect(45,170,149*clamp(count/every),3,'#ff7880');
      u.rect(42,165,3,14,'#e7bf69');
      for (let i=0;i<every;i++) u.rect(99+i*15,183,6,4,i<count?'#ee7b97':'#58313a');
    }
    text(u,String(Math.round(power||0)),213,172,18,ready?'#ffe4ea':GOLD,62,'left');
  } else {
    const note=heroNote(hero.id,fx,b);
    if (note) text(u,note,35,173,15,GOLD,314,'left');
  }
  });
  if (skill && !(a.sim.run.isTutorial && b.wave===1)) {
    const enabled=skill.enabled && !(skill.kind==='rotation' && skill.armed && b.relics.length===1);
    const sheet=u.image('assets/ui/battle-commands.png');
    const frame={shieldBash:2,goldRain:3,catalyze:4,rotation:5,starDice:6,echoPick:7}[skill.kind];
    const armed=skill.armed && !['echoPick','rotation'].includes(skill.kind);
    u.group(Math.min(0,u.view.right-1269),0,()=>{
    if (armed) glow(u,1203,424,86,'rgba(250,185,73,.62)');
    u.panel(1138,389,130,91,'#10121d',armed?GOLD:'#917651',6);
    if (sheet && frame) {u.ctx.save();u.ctx.imageSmoothingEnabled=false;u.drawPixels(u.ctx,sheet,48*frame,0,48,48,1185,368,36,36);u.ctx.restore();}
    text(u,skill.title,1203,414,17,enabled?GOLD:DIM,124);
    const sub=skill.sub.replace('点击在 1 号 / 2 号之间切换','点击切换 · 1 号 / 2 号').split(' · ');
    sub.slice(0,3).forEach((line,i)=>text(u,line,1203,433+i*17,14,enabled?IVORY:DIM,123));
    u.hit(1138,368,130,112,enabled?()=>useSkill(a,m,b):null);
    });
  }
}
function topBar(a,u,m,b) {
  fade(u,390,16,500,54,['rgba(7,7,16,0)','rgba(7,7,16,.88)','rgba(7,7,16,0)']);
  const total=a.sim.run.maxWaves||8;
  for (let i=0;i<total;i++) {
    const x=479+i*46, current=i===b.wave-1;
    if (current) u.rect(x-9,23,18,18,'rgba(111,77,31,.64)',GOLD,1);
    const last=i===total-1, done=i<b.wave-1;
    const col=last?(current?'#ff6478':done?'#a88a52':'#9c3644'):(current?'#f4f2ec':done?'#8c7a5b':'#4a4754');
    if (last) {
      u.rect(x-4,27,2,2,col);u.rect(x+2,27,2,2,col);
      u.rect(x-4,29,8,6,col);u.rect(x-3,35,6,2,col);
    } else {
      u.rect(x-3,28,6,5,col);u.rect(x-4,29,8,3,col);u.rect(x-2,33,4,3,col);
    }
    u.rect(x-3,31,2,2,'#08070a');u.rect(x+1,31,2,2,'#08070a');
    if (i<total-1) for (const d of [20,30]) u.rect(x+d,33,2,2,'#6c6373');
  }
  const D=a.G.D,left=D.HARD_ROUND_CAP-b.round+1;
  const marks=left<=3 ? [] : b.cycleKinds || [];
  const intent=b.intent || {};
  const warning=intent.kind==='weak'?'回合末反击':intent.kind==='thorns'?'每段反伤':
    intent.kind==='mark'?'点名 '+(intent.markIdx+1)+' 号位':intent.cat==='hit'?intent.skillName:'';
  const next=D.BOSS_ACTIONS[b.nextIntentKind];
  const note=warning || (next?.cat==='hit'?'下回合'+next.name:'');
  const rhythm=left===1?'最后一回合':left<=3?'还剩 '+left+' 回合':'第 '+b.round+' 回合';
  const cx=640-Math.min(53,marks.length*8);
  const title='第 '+b.wave+' / '+total+' 章  ·  '+(b.isOutpost?'前哨':'首领')+'  ·  ';
  const w=note?330:257;
  text(u,title+(note?note+' · ':'')+rhythm,cx,55,15,left<=3?RED:IVORY,w);
  marks.slice(0,6).forEach((kind,i)=>{
    const x=cx+w/2+9+i*18, attack=D.BOSS_ACTIONS[kind]?.cat==='hit';
    if (i===b.cyclePos) u.panel(x-8,49,16,16,'#161824','#d7b472',2);
    const ctx=u.ctx;ctx.beginPath();ctx.arc(x,57,5.7,0,Math.PI*2);
    if (attack) {ctx.fillStyle='#ff6478';ctx.fill();}
    else {ctx.strokeStyle='#a2b6e6';ctx.lineWidth=1.4;ctx.stroke();}
  });
  const tools=[['牌组',()=>a.inspect()],['图鉴',()=>a.gallery()],
    [a.state.fastBattle?'2×':'1×',()=>{a.state.fastBattle=!a.state.fastBattle;a.save();}],
    [a.sim.run.isTutorial?'跳过':'首页',()=>a.home()]];
  const toolX=Math.min(1038,u.view.topEnd-214);
  hudPanel(u,toolX,26,213,50);
  tools.forEach(([label,fn],i)=>{
    const x=toolX+i*53;
    if (i) u.line(x,40,x,60,'#62534a',1);
    text(u,label,x+26,51,15,IVORY,48);u.hit(x,26,53,50,fn);
  });
}
function enemyPanel(a,u,m,b,p,hp) {
  const cfg=b.bossCfg,life=hp?hp.boss:b.bossHp,armor=hp?hp.armor:b.bossShield;
  const traits=(cfg.traits || []).map(id=>a.G.D.ENEMY_TRAITS[id]).filter(Boolean);
  const width=Math.min(106,cfg.name.length*15);
  text(u,cfg.name,848,92,15,IVORY,width,'left');
  if (traits.length) {
    const th=traits[0], x=856+width;
    u.rect(x,87,29,13,'#12202b',th.color||ICE,1);
    text(u,th.name,x+14,93,12,th.color||ICE,28);
    if (traits.length>1) text(u,'+'+(traits.length-1),x+37,93,12,GOLD,16);
  }
  text(u,life+' / '+b.bossMaxHp,1080,92,14,'#ffb8ae',93,'right');
  health(u,849,110,231,12,life,b.bossMaxHp,true,armor);
  const boss=()=>{m.tip=m.tip?.boss?null:{boss:true};};
  u.hit(837,80,262,51,boss);u.hit(840,134,232,320,boss);
}


function forecastPanel(a,u,m,b,p,play) {
  const {active,f,lucky}=p;
  if (play) {
    if (!play.frame.lastStrike) return;
    const e=play.frame.lastStrike;
    const base=e.finalBaseAtk??e.baseAtk, mult=e.finalMult || 1;
    if (e.statusMultLabel) text(u,e.statusMultLabel,640,119,13,IVORY,201);
    u.rect(514,128,252,47,'#100f18','#0c0710',3);
    u.rect(516,130,248,43,'#100f18',GOLD,2);
    for (let i=0;i<2;i++) {
      const x=524+i*128;
      u.rect(x,136,104,32,i?'#8b193b':'#164c8a',i?'#ff8098':'#7adeff',2);
      big(u,String(i?mult:base||0),x+52,151,21,IVORY,91);
    }
    text(u,'×',639,151,16,GOLD);
    for (let i=0;i<31;i++) {
      const h=Math.round((2+Math.abs(Math.sin(m.now/116+i*3.6))*10)*(1-Math.abs(i-15)/19));
      u.rect(546+i*6,194-h,5,h,'#df821f');
      u.rect(546+i*6,193-h,5,2,'#ffd75a');
    }
    big(u,String(play.hp?.sum||0),640,196,30,'#ffe266',143);
    return;
  }
  if (active) {
    const row=forecastResponse(a.G.D,b,f);
    const poison=f.catalyzed?'蓄毒 +'+dec(f.catalyzeGain):f.poisonEndDmg?'毒伤 '+f.poisonEndDmg:'';
    const line=lucky?'全反面 '+f.directDmg+' · 全正面 '+lucky.directDmg : String(f.directDmg);
    const width=Math.min(464,Math.max(166,(row.text||'').length*18+30,136+line.length*13+poison.length*15));
    const x=640-width/2;
    hudPanel(u,x,66,width,row?74:43);
    const total=lucky?260:100+line.length*15;
    let left=640-(total+poison.length*17)/2;
    u.stat('atk',left+14,88,28);
    text(u,line,left+31,88,lucky?17:31,'#ffe477',total-100,'left');
    left+=total-58;
    u.stat('atk',left+6,87,14);
    text(u,f.hits+'段',left+34,89,19,IVORY,44);
    if (poison) text(u,poison,left+61,88,16,JADE,122,'left');
    if (row) {
      u.line(x+13,108,x+width-13,108,'#3c4352',1);
      text(u,row.text,640,123,18,row.warn?RED:'#8ec7ff',width-14);
    }
    u.hit(x,66,width,row?74:43,()=>forecastInfo(a,p));
  }
  if (m.picks.size) {
    const y=active?150:82, n=m.picks.size;
    const w=Math.min(624,239+p.hint.length*14);
    hudPanel(u,640-w/2,y,w,37);
    text(u,'换牌预估',652-w/2,y+18,15,ICE,70,'left');
    for (let i=0;i<4;i++) u.rect(722-w/2+i*12,y+15,8,8,i<n?ICE:'#243044');
    text(u,n+' / 4 张',777-w/2,y+18,15,GOLD,66,'left');
    text(u,'·  '+p.hint,845-w/2,y+18,15,IVORY,w-216,'left');
  }
}

function slotBadge(a,u,m,b,i,h,c,play) {
  const x=STAND[i],locked=i>=limit(b), selected=h&&m.tip?.field&&m.tip.uid===h.uid;
  const key='slot'+(i+1),lv=b.slotLevels?.[key]||1,up=lv>1;
  const bg=['#102238','#2e220b','#361318'][i];
  const hi=['#c9e8ff','#fff4c2','#ffd0c9'][i], edge=['#5c9ee6','#d9ab43','#d95c50'][i];
  const w=locked?74:up?88:58,ink=locked?'#7ce6ff':h||up?hi:edge;
  u.rect(x-38,414,76,4,'#07060e');u.rect(x-36,415,72,2,ink);
  plate(u,x,444,w,20,ink,locked?'#0e2838':bg,false);
  for (const j of [-1,1]) u.rect(x+j*(w/2-5)-1,433,2,2,ink);
  text(u,locked?'3号封锁':(i+1)+'号位'+(up?' Lv.'+lv:''),x,434,12,h?IVORY:ink,w-12);
  const bonus=up && a.G.D.formatSlotModsSummary?.(b.slotMods,key,lv);
  if (bonus) text(u,bonus,x,h?227:392,14,GOLD,174);
  const rune=b.slotRunes?.[i],mods=[rune?.w,rune?.s].filter(Boolean).map(id=>a.G.D.getInscription(id)?.short);
  const note=b.roundMarkIdx===i?'点名':mods.length?mods.join(' · '):b.echoSlotIdx===i?'回声':'';
  if (note) text(u,note,x,458,13,JADE,134);
  if (!h || play) return;
  if (m.drag?.moved && m.drag.h.uid===h.uid) return;
  const bottom=272+Math.round(Math.sin(m.now*.0028+i*.9)*1.5);
  const chips=(c.chips.length?c.chips:[{icon:'atk',text:'0'}]).map(it=>({
    ...it,width:(it.icon?17:0)+Array.from(it.text).reduce((n,z)=>n+(/[ -~]/.test(z)?7:14),0)
  }));
  const len=()=>chips.reduce((n,it)=>n+it.width+8,-8);
  if (chips.length>2 && len()>136) chips.pop();
  const width=len();
  plate(u,x,bottom,Math.max(54,width+18),28,selected?'#ebd078':'#5c667a');
  let left=Math.round(x-width/2);
  chips.forEach(it=>{
    if (it.icon) u.stat(it.icon,left+7,bottom-14,14);
    text(u,it.text,left+(it.icon?17:0),bottom-13,14,it.icon==='atk'?IVORY:it.color,it.width,'left');
    left+=it.width+8;
  });
}
function intentPanel(u,m,b,p,hp) {
  const intent=b.intent||{}, hit=intent.cat==='hit';
  const types={thorns:'thorns',rage:'skull',weak:'vuln',channel:'poison',charge:'flame',prep:'stun',shield:'shield'};
  const icon=hit?'atk':types[intent.kind] || (intent.cat==='slot'?'frost':'stun');
  const num=hit?String(p.active?p.f.incomingDmg:intent.dmg):'';
  const title=b.bossStunned?'眩晕':hit&&!p.active?'基础':(intent.skillName || '');
  const w=32+title.length*15+num.length*10+20,x=ENEMY-w/2;
  const y=167+Math.round(Math.sin(m.now*.0028)*1.5);
  plate(u,ENEMY,y+20,w,39,hit?'#e64258':'#5c7fa8');
  u.rect(x+10,y-9,title.length*15+6,19,'#0d0e15');
  text(u,title,x+13,y,14,GOLD,title.length*15,'left');
  u.stat(icon,x+29+title.length*15,y-1,16);
  if (num) text(u,num,x+w-10,y,19,RED,w*.4,'right');
  const statuses=[b.bossPoison&&'剧毒 '+dec(b.bossPoison),b.bossFrost&&'冰霜 '+b.bossFrost,
    b.bossFrozen&&'冻结',b.bossVuln&&'易伤',b.bossThorns&&'反刺',b.bossEnraged&&'狂暴',
    (hp?hp.armor:b.bossShield)>0&&'护盾 '+(hp?hp.armor:b.bossShield)].filter(Boolean);
  if (statuses.length) {
    const label=statuses.join('  '),tw=Math.min(274,18+label.length*13);
    u.rect(ENEMY-tw/2,199,tw,17,'rgba(10,10,20,.9)','#6b4e70',1);
    text(u,label,ENEMY,207,13,'#ffa8d0',tw-5);
  }
}

function scenery(u,b) {
  // pixel.js 按当章保留原地图及天气，并从路面高度校正到 y = 416。
  u.rect(0,0,1280,720,'#070912');
  u.bg(b.wave);
  const v=u.view;
  fade(u,v.x,v.y,v.w,129-v.y,['rgba(8,9,15,.54)','rgba(5,5,12,0)'],true);
  fade(u,v.x,458,v.w,v.h+v.y-458,['rgba(10,10,18,.29)','rgba(10,10,18,.84)','rgba(9,8,17,.94)'],true);
}
function unit(u,id,x,y,enemy,ms,alpha=1,progress) {
  const idle=u.units[id]?.idle, scale=(enemy?2.75:2.08)*1.18;
  const height=idle?idle.height*scale:enemy?188:118;
  const dx=idle?(idle.width/2-idle.anchorX)*scale*(enemy?-1:1):0;
  u.unit(id,Math.round(x+dx),Math.round(y+2*scale),height,progress==null?'idle':'attack',enemy,ms,alpha,Infinity,progress);
}
function shadow(u,x,r=37) {
  const g=u.ctx;g.save();g.fillStyle='rgba(5,5,12,.61)';
  g.translate(x,418);g.scale(r,6);g.beginPath();g.arc(0,0,1,0,Math.PI*2);g.fill();g.restore();
}

// 原版桥面以下的倒影。重复绘制立绘，避免从微信主画布同步读回像素。
function lake(u,m,b,boss,bx) {
  const g=u.ctx,t=m.now*.001;
  const water=[477,457,451,465,488,459,475,478][u.map(b.wave)-1] || 457;
  g.save();
  g.beginPath();g.rect(0,water,1280,720-water);g.clip();
  g.translate(Math.round(2*Math.sin(t*3.6)),water+FOOT);
  g.scale(1,-1);
  b.slots.forEach((h,i)=>{
    if (h) unit(u,h.unitId,STAND[i],FOOT,false,m.now+i*177,.16);
  });
  unit(u,boss,bx,FOOT,true,m.now,.16);
  g.restore();
  for (let j=0;j<12;j++) {
    const y=water+j*5,w=68-j*3;
    u.rect(640-w/2+Math.sin(t*3.5+j)*15,y,w,2,'rgba(220,237,255,.12)');
  }
  for (let i=0;i<3;i++) if (b.slots[i]) for (let k=0;k<4;k++) {
    const w=46-k*7+Math.sin(t*3.4+i+k)*8;
    u.rect(STAND[i]-w/2+Math.sin(t*2.5+i+k)*9,water+4+k*14,w,2,'rgba(255,222,154,.11)');
  }
}

function relations(a,u,m,b,boxes) {
  const i=m.tip?.field?b.slots.findIndex(h=>h?.uid===m.tip.uid):-1;
  if (i<0) return;
  const x=STAND[i],unit=b.slots[i], stats=h=>h?.ui||a.G.D.ALL_HERO_MAP[h?.tplId]?.ui||{};
  const ui=stats(unit),next=b.slots[i-1],prev=b.slots[i+1];
  const arc=(x1,y1,x2,y2,col,label,lift)=>{
    const shift=(m.now%740)/740;
    for (let j=0;j<12;j++) {
      const p=(j+shift)/12;
      const xx=x1+(x2-x1)*p,yy=y1+(y2-y1)*p-4*p*(1-p)*lift;
      u.rect(xx-2,yy-2,4,4,col,'#10151d',1);
    }
    text(u,label,(x1+x2)/2,(y1+y2)/2-lift-12,14,col,120);
  };
  if (next) {
    if (ui.retrigLeft||ui.devour) arc(x,220,x+180,220,GOLD,ui.devour?'吞噬继承':'复读再动',42);
    else if (ui.follow) arc(x+180,220,x,220,ICE,'顺手补刀',50);
    else if (stats(next).ampRight) arc(x+180,220,x,220,RED,'受增伤 ×'+stats(next).ampRight,42);
  }
  if (prev) {
    if (ui.ampRight) arc(x,220,x-180,220,RED,'增伤 ×'+ui.ampRight,42);
    else if (stats(prev).retrigLeft) arc(x-180,220,x,220,GOLD,'触发再动',42);
  }
  if (ui.poison || ui.frost || ui.vuln) {
    const label=ui.poison?'挂毒 +'+ui.poison:ui.frost?'叠冰 +'+ui.frost:'挂易伤 ×1.4';
    arc(x+14,214,935,212,ui.poison?JADE:ui.frost?ICE:RED,label,37);
  }
  let count=0;
  b.hand.forEach((h,j)=>{
    if (slotOf(b,h)>=0) return;
    const scale=ui.handScale && count++<3;
    if (!scale && !stats(h).handAura) return;
    const box=boxes[j],color=scale?JADE:ICE;
    u.rect(box.x,box.y,box.visible,214,null,color,2);
    arc(x,422,box.x+box.visible/2,box.y,color,scale?'留手增伤':'场下联动',16);
  });
  b.relics.forEach((r,j)=>{
    const matches=a.G.FX.effectsOf(r).some(e=>new RegExp('(?:striker|act_slot)\\s*==\\s*'+(i+1)+'(?!\\d)').test(e.cond||''));
    const label=matches?(i+1)+'号加成':r.theme===unit.theme&&unit.theme!=='core'?'主题联动':
      r.requiresSource&&ui.sources?.[r.requiresSource]?'流派联动':'';
    if (label) arc(x,220,65+j*68,160,'#d896ff',label,28);
  });
}


function heroCue(u,m,b,ev,p) {
  const id=b.heroPassive.id, image=u.image('assets/heroes/cast/'+id+'.png');
  if (!ev || p>=1) return;
  const layer=m.layer;
  if (id!=='hero_02' && u.HeroChoreography) {
    if (!layer.actor) {
      layer.clock={time:0};
      layer.actor=new u.HeroChoreography(layer.clock,id,ENEMY,FOOT);
    }
    if (layer.event!==ev) {
      layer.event=ev;
      layer.clock.time=0;
      if (image) layer.actor.sheet={image,count:image.width/288};
      layer.actor.cue(ev,1);
    }
    layer.clock.time=p;
    layer.actor.draw(u.ctx);
  } else if (image && u.HeroActors) {
    const action=u.HeroActors.sequence(id,id==='hero_02'?'cast':ev.kind||ev.type,ev);
    const g=u.ctx;g.save();g.translate(113,FOOT);g.scale(2,2);
    g.globalAlpha=clamp(p*6)*clamp((1-p)*5);
    u.HeroActors.drawFrame(g,{image},u.HeroActors.frameAt(action,p));g.restore();
  }
}
function stage(a,u,m,b,p,play) {
  const ev=play?.frame.e||{}, phase=play?.phase||0, t=m.now;
  const enemy=ev.type==='boss_attack', slash=ev.type==='hero_slash';
  const strike=ev.type==='strike', cfg=b.bossCfg;
  const id=cfg.artUnitId || cfg.stand || cfg.unitId;
  const drag=m.drag?.moved&&m.drag;
  const hover=drag && !(drag.field && drag.y>465) ? slotAt(b,drag.x,drag.y) : -1;
  const shake=phase>.46 && phase<.7 ? Math.round(6*Math.sin(80*phase)) : 0;
  const movement=Math.sin(Math.PI*clamp(phase*1.14));
  const form=(strike||enemy)&&u.AttackMotion?.profile(enemy?id:ev.unitId,enemy?cfg.vfx:ev.vfx,enemy,ev.templateId);
  const bx=ENEMY+(enemy?-(form?.ranged?42:276)*movement:shake);
  const idx=ev.heroUid?b.slots.findIndex(h=>h?.uid===ev.heroUid):-1;
  const start=STAND[idx] || STAND[ev.slotIdx] || 405;
  const ax=start+(form?.ranged||ev.isKnife?27:ENEMY-123-start)*movement;
  lake(u,m,b,id,bx);
  const cue=slash || ev.type==='hero_skill' || ev.type==='hero_fx'||ev.type==='higan_pact' || ev.type==='higan_extra_act' || ev.higanLock ||
    (strike && (ev.isHeroUnit||ev.higanSlashLv||ev.echoStrike||ev.climaxStrike||ev.slotRuneTriggered||
      ev.vaultStrike||ev.abyssStrike||ev.jackpotStrike||ev.catalyzed));
  const hole=drag?.field?slotOf(b,drag.h):-1;
  if (drag) for (let i=0;i<limit(b);i++) {
    const x=STAND[i],hi=i===hover;
    glow(u,x,381,77,hi?'rgba(255,225,102,.82)':'rgba(135,205,255,.29)');
    if (hi) u.rect(x-61,413,122,5,GOLD);
  }
  if (m.tip?.boss) glow(u,bx,342,145,'rgba(255,184,89,.48)');
  shadow(u,bx,54);
  for (let i=2;i>=0;i--) {
    const x=STAND[i],h=b.slots[i];
    if (!h) continue;
    const selected=m.tip?.field && m.tip.uid===h.uid;
    if (selected) {
      glow(u,x,367,101,'rgba(255,217,96,.58)');
      const pul=5+Math.round(Math.sin(t/200)*3);
      text(u,'◆',x,294+pul,17,GOLD);
    }
    if (i!==hole && !(strike&&idx===i && !ev.isKnife && !ev.isHeroUnit)) {
      shadow(u,x);unit(u,h.unitId,x+(enemy?shake:0),FOOT,false,t+i*177);
    }
    u.drag(x-76,245,152,212,touch(a,m,b,h,true));
  }
  unit(u,id,bx,FOOT,true,t,1,enemy?phase:undefined);
  if (strike && !ev.isKnife && !ev.isHeroUnit && ev.unitId) {
    shadow(u,ax);
    unit(u,ev.unitId,ax,FOOT-14*movement,false,t,1,phase);
  }
  if (form && !ev.isKnife && !ev.isHeroUnit) {
    u.AttackMotion.draw(u.ctx,form,phase,enemy?bx:ax,FOOT-51,enemy?STAND[0]:ENEMY,FOOT-65);
  }
  // 所有演出采样同一时间轴。主将追斩保持三个常规站位不动。
  if (cue) heroCue(u,m,b,ev,phase);
  else if (!play && m.skillFx) heroCue(u,m,b,m.skillFx,(m.now-m.skillStart)/720);
  else if (!play) u.image('assets/heroes/cast/'+b.heroPassive.id+'.png');
  if (slash && phase>=.5) {
    const level=Math.min(3,ev.idx||1);
    const fx=play.frame.slash || (play.frame.slash={});
    const rendered=pixelFx(u,fx,'ace/sakura-slash',Math.max(1,(phase-.5)*820),
      {level,hitTimes:[.04,.15,.26].slice(0,level)},ENEMY-371,FOOT-378,730,545);
    if (!rendered) {
      const k=clamp(1-(phase-.55)*3.5);
      for (const [sz,col] of [[28,'#b0154c'],[17,'#ff487e'],[9,'#ffbbd3'],[4,'#fffcfc']]) {
        u.line(764,151,1044,368,col,Math.max(1,k*sz));
      }
    }
  }
  for (let i=0;i<3;i++) {
    const h=b.slots[i],c=h&&p.cards.find(c=>c.h.uid===h.uid);
    slotBadge(a,u,m,b,i,h,c,play);
  }
  intentPanel(u,m,b,p,play?.hp);
  if (play) impact(u,play);
  if (drag?.field) unit(u,drag.h.unitId,drag.x,Math.min(680,Math.max(180,drag.y+32)),false,t,.92);
}
function impact(u,play) {
  const {frame,phase}=play,{e,color,value,label,allied}=frame;
  const x=allied?405:ENEMY,y=FOOT-88,slash=e.type==='hero_slash';
  const q=clamp((phase-(slash ? .51 : .43))*2);
  if (e.isKnife && phase<.48) {
    const x=430+phase*1060;
    u.line(x-59,352,x,338,'#ffe484',4);u.line(x-23,340,x,338,'#ffffff',5);
  }
  if (!q || e.type==='swap' || !value) return;
  if (frame.damage || e.type==='boss_attack') {
    for (let i=0;i<24;i++) {
      const r=Math.sqrt(q)*(30+i%5*19), size=Math.round(7-6*q);
      const xx=x+Math.cos(i*2.41)*r,yy=y+Math.sin(i*2.41)*r+30*q*q;
      u.rect(xx,yy,size,size,i%3?color:'#ffedb5');
    }
  }
  if (label && e.type!=='strike') big(u,label,x,231-24*q,slash?41:21,GOLD,312);
  big(u,value,x+13,284-47*q,slash?23:32,slash?'#ff8baa':color,220);
}

function wing(u,x,attack,title,sub,badge,active,t) {
  const y=attack?625:617, color=attack?'#ffbe5c':'#91efff';
  if (active) glow(u,x,y,98,attack?'rgba(255,164,67,.78)':'rgba(80,211,255,.52)');
  const sheet=u.image('assets/ui/battle-commands.png'), g=u.ctx;
  g.save();g.imageSmoothingEnabled=false;g.globalAlpha=active?1:.66;
  if (sheet) u.drawPixels(g,sheet,attack?0:48,0,48,48,x-48,y-48,96,96);
  else u.stat(attack?'atk':'def',x,y,54);
  g.restore();
  u.rect(x+28,y-48,32,22,'#0b0a14','#87724e',1);
  text(u,badge,x+44,y-37,14,IVORY,29);
  const top=attack?663:655,w=attack?108:132,h=attack?28:45;
  fade(u,x-w/2,top,w,h,['#00000000',attack?'#711931':'#143b52','#00000000']);
  for (const yy of [top,top+h]) fade(u,x-w/2,yy,w,1,['#00000000',color,'#00000000']);
  text(u,title,x,top+14,17,IVORY,w-10);
  if (sub) text(u,sub,x,top+33,13,active?color:DIM,w-4);
}
function piles(a,b,draw) {
  a.tmp.deck={kind:draw?'draw':'discard'};
  a.sfx('tap');
}
function controls(a,u,m,b,p,t) {
  for (let i=0;i<2;i++) {
    const x=36+i*64, n=i?b.discardPile.length:b.drawPile.length;
    u.rect(x,501,10,13,i?'#67507d':'#80b2dd','#10121b',1);
    u.rect(x+2,503,6,9,i?'#453549':'#5a84be','#c6c9d8',1);
    u.rect(x+3,506,4,3,'#ffe89d');
    text(u,i?'弃':'抽',x+23,508,16,IVORY);text(u,String(n),x+43,508,15,GOLD);
    u.hit(x-6,488,64,45,()=>piles(a,b,!i));
  }
  if (b.exhaustPile.length) text(u,'退场 '+b.exhaustPile.length,91,529,12,DIM);
  let title='换牌',sub='点牌选1~4张',badge=b.discardsLeft+'次';
  if (b.discardSealed) { title='禁换';sub='本回合不能换牌';badge='—'; }
  else if (!b.discardsLeft) sub='次数已尽';
  else if (m.picks.size) { title='确认换牌';sub=(m.picks.size===4?'已满 ':'已选 ')+m.picks.size+'/4 张'; }
  else if (p.spare.length) {
    title='预选换牌';
    sub=p.brief?'换'+p.spare.length+'张 · '+p.brief:'留住上阵 · 选'+p.spare.length+'张';
  } else if (p.cleanse) sub='弃诅咒可净化';
  const v=u.view,dy=Math.min(0,v.bottom-703),lx=Math.max(0,v.left-16),rx=Math.min(0,v.right-1262);
  m.buttons={dy,lx,rx};
  u.group(lx,dy,()=>{
    wing(u,91,false,title,sub,badge,m.picks.size>0,t);
    u.hit(16,554,152,149,()=>discard(a,m,b,p));
  });
  u.group(rx,dy,()=>{
  wing(u,1189,true,p.f.willDirectKill&&!p.lucky?'斩杀':'出击','',p.active+'/3',!!p.active,t);
  u.hit(1116,554,146,149,()=>{
    if (!p.active) return a.toast('请至少派出 1 名队员上阵！');
    animate(a,m,b,false);
  });
  });
}


// 与 layoutBattleHand 相同的固定宽度及扇形偏移。七张及以上向右叠放，
// 查看某张时为它让出一整张牌的位置，触摸层级与实际可见区域一致。
function layout(m,b,u) {
  const n=b.hand.length,count=Math.max(1,n-1),mid=(n-1)/2;
  const aisle=Math.max(m.buttons.lx,-m.buttons.rx);
  const gap=Math.min(4,(920-2*aisle-n*150)/count);
  const focus=m.tip && !m.tip.field ? b.hand.findIndex(h=>h.uid===m.tip.uid) : -1;
  const selected=gap<0 && focus>=0 && focus<n-1;
  const step=selected?gap*count/Math.max(1,count-1):gap;
  let x=640-(150*n+gap*(n-1))/2;
  return b.hand.map((h,i)=>{
    const fan=n>6?Math.round(20*((i-mid)/mid)**2-11):Math.round(Math.abs(i-mid)*2.2);
    const raised=m.picks.has(h.uid)||i===focus&&slotOf(b,h)<0;
    const y=488+Math.max(-18,Math.min(0,u.view.bottom-696))+(raised?(gap<0&&i===focus?-27:-18):fan);
    const box={x:Math.round(x),y,visible:i===n-1||i===focus?150:Math.min(150,150+step)};
    x+=150+(selected&&i===focus?0:step);
    return box;
  });
}
function card(u,m,b,c,x,y,width,floating=false) {
  const h=c.h, picked=!floating&&m.picks.has(h.uid), inSlot=c.slot>=0;
  const disarmed=b.disarmedUid===h.uid, shadowed=h.isShadow||h.isPhantom;
  const tight=width<118, dense=width<140, hasIns=c.ins.length;
  const bound=Math.round(width),cx=x+bound/2;
  u.rect(x-2,y-2,154,218,'#06060e');
  u.cardArt(h,x,y,150,214,m.now,'hand');
  const g=u.ctx,fadeLayer=g.createLinearGradient(0,y,0,y+214);
  for (const [offset,color] of [[0,'rgba(5,6,18,.86)'],[.11,'rgba(5,6,21,.57)'],[.24,'rgba(5,6,21,0)'],
    [.49,'rgba(7,8,23,0)'],[.58,'rgba(7,8,23,.45)'],[.68,'rgba(9,9,20,.97)'],[1,'#0b0a16']]) {
    fadeLayer.addColorStop(offset,color);
  }
  u.rect(x+3,y+3,144,208,fadeLayer);
  fade(u,x+6,y+10,138,23,['rgba(8,8,24,.72)','rgba(12,12,27,.56)','rgba(8,8,24,.72)']);
  if (!tight) text(u,c.level,x+11,y+23,dense?11:12,h.kind==='starter'?DIM:(c.theme.color||IVORY),34,'left');
  text(u,c.theme.short,x+(tight?18:dense?56:67),y+22,dense?12:13,c.theme.color,Math.min(38,bound-40));
  const atkSize=dense?15:18, right=x+bound-10;
  const aw=Math.min(40,String(h.atk||0).length*atkSize*.48);
  u.stat('atk',right-aw-8,y+22,14);
  text(u,String(h.atk||0),right,y+22,atkSize,GOLD,aw+1,'right');
  u.rect(right-29,y+34,30,18,'rgba(10,13,32,.9)');
  u.stat('def',right-19,y+43,14);
  text(u,String(c.def),right-2,y+43,14,'#dcefff',12,'right');
  if (h.fortune) text(u,'运 '+h.fortune,x+10,y+44,13,GOLD,44,'left');
  if (shadowed) {
    u.rect(cx-13,y-10,26,18,'#1c2235',ICE,1);
    text(u,h.isPhantom?'残影':'影',cx,y,13,ICE,25);
  }
  const nameY=y+(hasIns?128:138);
  text(u,nameOf(h),cx,nameY,tight?12:dense?13:16,'#fff4d8',bound-12);
  if (hasIns) text(u,c.ins.map(item=>item.short).join(' / '),cx,y+146,12,GOLD,bound-14);
  fade(u,x+9,nameY+(hasIns?27:15),bound-18,1,['#00000000','#a58b67','#00000000']);
  const short=h.short||h.tag||'';
  const size=dense?12:13, lh=dense?15:16;
  const lines=short.replace(/[ -~]/g,'').length*size+(short.match(/[ -~]/g)||[]).length*size*.55;
  u.rich(short,cx,y+(hasIns?184:181)-(lines>bound-20?8:0),bound-15,size,'#f4f1ff',lh,3);
  if (inSlot || disarmed || !picked&&m.picks.size>=4&&!floating) {
    u.rect(x+2,y+2,146,210,inSlot?'rgba(12,11,17,.66)':'rgba(20,13,23,.48)');
    if (disarmed) {u.rect(x+12,y+80,bound-24,27,'#241522');text(u,'缴械',cx,y+94,16,RED);}
  }
  if (picked || floating || m.tip?.uid===h.uid&&!inSlot) {
    u.rect(x,y,150,214,null,picked?'#8df5ff':GOLD,2);
    if (picked) {
      u.rect(x+6,y-11,20,18,'#8df5ff','#071722',2);
      u.line(x+10,y-3,x+15,y+2,'#082031',3);
      u.line(x+15,y+2,x+23,y-7,'#082031',3);
    }
  }
}
function hand(a,u,m,b,p,play) {
  const boxes=layout(m,b,u);
  const drag=m.drag?.moved && !m.drag.field && m.drag;
  const left=p.cards.some(c=>c.h.ui?.marksLeftmost&&(m.tip?.uid===c.h.uid || m.picks.has(c.h.uid)))
    ?p.cards.findIndex(c=>c.slot<0&&!m.picks.has(c.h.uid)):-1;
  boxes.forEach((box,i)=>{
    const c=p.cards[i],h=b.hand[i],x=box.x,swapping=m.anim?.swap&&m.picks.has(h.uid);
    const alpha=swapping?clamp(1-1.8*play.progress):drag && drag.h===h ? .3 : 1;
    const y=box.y+(swapping?Math.floor(play.progress*165):0);
    if (alpha>0) {
      u.ctx.save();u.ctx.globalAlpha*=alpha;
      card(u,m,b,c,x,y,box.visible);
      if (left===i) text(u,'最左(追打目标)',x+box.visible/2,y-12,12,GOLD,box.visible);
      u.ctx.restore();
    }
    u.drag(x,y,150,214,touch(a,m,b,h,false));
  });
  if (drag) {
    const c=p.cards.find(c=>c.h.uid===drag.h.uid);
    if (c) {
      const x=Math.max(0,Math.min(1130,drag.x-75)),y=Math.max(0,Math.min(506,drag.y-108));
      u.ctx.save(); u.ctx.globalAlpha=.89;
      card(u,m,b,c,x,y,150,true);
      u.ctx.restore();
    }
  }
  return boxes;
}

function bossText(D,b) {
  const boss=b.bossCfg,intent=b.intent||{}, action=k=>D.BOSS_ACTIONS[k]||{};
  const notes=[(intent.label||intent.skillName||'')+'  '+(action(intent.kind).desc||'')];
  if (b.nextIntentKind) notes.push('下回合 · '+(action(b.nextIntentKind).name||b.nextIntentKind));
  for (const id of boss.traits||[]) {
    const r=D.ENEMY_TRAITS[id];
    if (r) notes.push('【'+r.name+'】'+r.desc.replace('{armor}',boss.armor||0)
      .replace('{capPct}',Math.round(100*boss.bulwarkPct)).replace('{oppressAtk}',D.TRAIT_NUM.oppressAtk));
  }
  if (b.bossCharging || intent.kind==='charge') notes.push('破招 '+(b.chargeDealt||0)+' / '+b.bossBreakThreshold);
  notes.push((b.cycleKinds||boss.cycle||[]).map(k=>action(k).name||k).join(' → '));
  return notes.filter(Boolean).join('\n');
}
function bubble(a,u,m,b,p,boxes) {
  const tip=m.tip;
  if (!tip || m.drag?.moved || m.anim) return;
  let title,sub,body,cardInfo,center,bottom=465;
  if (tip.boss) {
    title=b.bossCfg.name;sub=b.bossHp+' / '+b.bossMaxHp;center=755;bottom=438;
    body=bossText(a.G.D,b);
  } else if (tip.relic) {
    const r=tip.relic;
    title=r.shortName||r.name;sub=a.G.D.themeOf(r.theme).short+'秘宝';body=r.desc;center=tip.x;bottom=420;
  } else if (tip.hero) {
    const h=b.heroPassive;title=h.name+' · '+h.title;sub=h.skillName;
    body=[h.desc,...(h.evoList || []).map(e=>typeof e==='string'?e:e.desc)].filter(Boolean).join('\n');
    center=199;bottom=420;
  } else {
    const i=b.hand.findIndex(h=>h.uid===tip.uid);
    if (i<0) return;
    const h=b.hand[i],c=p.cards[i];
    title=nameOf(h);cardInfo=h;
    sub=[tip.field?(c.slot+1)+' 号位 · 下拖撤回':'',c.theme.short,c.level,'攻 '+h.atk,'守 '+c.def,
      h.isShadow?'影子牌':h.isTemporary?'临时':''].filter(Boolean).join(' · ');
    const choice=tip.field && choiceLabel(b,h,choiceKind(a.G,h));
    body=[c.desc,choice,...c.ins.map(ins=>ins.short+' · '+ins.desc)].filter(Boolean).join('\n');
    center=tip.field?915:boxes[i].x+75;bottom=tip.field?468:boxes[i].y-15;
  }
  const w=312,cx=Math.max(w/2+12,Math.min(1268-w/2,center));
  const n=Math.min(11,u.lines(body||'',w-24,16).length);
  const h=Math.max(120,83+21*n), y=bottom-h;
  const x=cx-w/2;
  u.rect(x-3,y-3,w+6,h+7,'#07060a');
  u.rect(x,y,w,h,'#161820','#dfd8c8',2);
  u.line(x+12,y+23,x+55,y+23,'#88714d',1);u.line(x+w-55,y+23,x+w-12,y+23,'#88714d',1);
  text(u,title,cx,y+23,19,GOLD,193);text(u,sub,cx,y+48,15,IVORY,w-15);
  u.rich(body,cx,y+76,w-25,16,'#f2eee6',21,n);
  if (tip.uid && !tip.field) {
    const x0=Math.min(x+w-16,Math.max(x+16,center));
    for (let i=0;i<5;i++) u.rect(x0-10+i*2,bottom+i*2,20-i*4,2,'#dfd8c8');
  }
  if (cardInfo) {
    const right=cx<790,px=right?x+w+8:x-126,py=bottom-151;
    u.cardArt(cardInfo,px,py,118,151,m.now,'portrait');
    u.hit(px,py,118,151,()=>details(a,b,cardInfo));
  }
  u.hit(x,y,w,h,()=>{
    m.tip=null;
    if (n===11) a.info(title,sub+'\n'+body);
  });
}
function guide(a,u,m,b,p,boxes) {
  if(a.sim.run.isTutorial && !playBusy(a,m) && !m.drag?.moved && !a.tmp.deck) require('./coach').battle(a,u,m,b,p,boxes);
}
function playBusy(a,m) { return !!(m.anim || a.modal); }
module.exports = function battle(a,u,t) {
  const current=a.sim.battle;
  let m=a.tmp.combat;
  if (!m || (!m.anim && m.b!==current)) {
    const layer=a.tmp.battleLayer || (a.tmp.battleLayer={gauge:{},since:t});
    m=a.tmp.combat={b:current,picks:new Set(),tip:null,drag:null,anim:null,pred:null,layer,
      gauge:layer.gauge,since:layer.since};
  }
  m.now=t;
  const play=m.anim && playback(a,m,t);
  const b=play?m.anim.snap:current, p=predict(a,m,b);
  u.hit(0,0,1280,720,()=>{m.tip=null;});
  scenery(u,b);
  stage(a,u,m,b,p,play);
  heroPanel(a,u,m,b,p,play);
  topBar(a,u,m,b);
  enemyPanel(a,u,m,b,p,play?.hp);
  forecastPanel(a,u,m,b,p,play);
  controls(a,u,m,b,p,t);
  const boxes=hand(a,u,m,b,p,play);
  relations(a,u,m,b,boxes);
  bubble(a,u,m,b,p,boxes);
  guide(a,u,m,b,p,boxes);
  if (play) {
    u.block();
    u.hit(1107+m.buttons.rx,548+m.buttons.dy,163,162,()=>finish(a,m));
    if (play.done) finish(a,m);
  }
};

