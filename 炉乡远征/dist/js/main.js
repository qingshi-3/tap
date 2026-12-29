import { createBattleHistory } from './battle-history.js';
import { bossRules } from './boss-mechanics.js';
import { getBattleSpeed, setBattleSpeed, cycleBattleSpeed, battleSpeedScale, onBattleSpeedChange } from './battle-motion.js';
import { encounterRules, encounterUnitInfo, encounterAnnouncement } from './encounter-system.js';
import { adventureRules, adventureUnitInfo, adventureAnnouncement } from './adventure-system.js';
import { createAdventureControls } from './adventure-ui.js';
import { AdventurePreviewSession, ADVENTURE_PREVIEW_ENABLED, createAdventurePreviewPicker } from './adventure-preview.js';
import { createAdventureGift } from './adventure-gift-ui.js';
const scenarioRules = state => state?.adventure ? adventureRules(state) : state?.boss?.id === 'frost-queen' ? bossRules(state) : encounterRules(state).length ? encounterRules(state) : bossRules(state);
import { GiftCodeUI } from './gift-code-ui.js';
import {MenuMusic} from './menu-music.js';
import {AudioSettings} from './audio-settings.js';
import { createBattleFlow } from './battle-flow.js';
import { createBattleDrawController } from './battle-draw-controller.js';
import { createBattleTips } from './battle-tips.js';
import { getTrialBackground } from './trial-backgrounds.js';
import './touch-ui.js';
import './qibing-ui.js';
import { createHandDrag } from './hand-drag.js';
import { createPressInspect } from './press-inspect.js';
import { battleRuleSections, battleObjectiveCopy } from './battle-help.js';
import { CARDS, getCard } from './cards.js';
import { createHandLayout } from './hand-layout.js';
import { cardRuleSections } from './card-rules.js';
import { renderBattleDetailRules } from './battle-detail-content.js';
import { closeHeroEffectDialog, isHeroEffectDialogOpen } from './hero-effect-dialog.js';
import { cardAttackRange } from './attack-range.js';
import { getCardRarity } from './card-rarity.js';
import { createGameCard } from './game-card.js';
import { createBattleCommandPreview } from './battle-command-preview.js';
import { getHero, getFaction } from './factions.js';
import { LEVELS, TRIAL_GROUPS, isTrialUnlocked, nextTrialLevel } from './levels.js';
import {
  attackPositions, attackUnit, castSpell, confirmMulligan, createChallengeMatch, endTurn,
  effectiveAttack, findGeneral, getLevel, movementPath, moveUnit, occupiedUnit, playCard, restoreMatch, spellTargets,
  startBotTurn, summonPositions, toggleMulligan, useBattleCommand, battleCommandTargets, spellPositions, getBattleCard, getUnitBattleCard, canUseHandCard, replaceHandCard, canReplaceHandCard
} from './engine.js';
import { createExpeditionMatch, boardOf, objectiveText, isTacticalMatch } from './engine.js';
import * as battleRules from './engine.js';
import { hasAvailablePlayerAction } from './battle-available-actions.js';
import { EXPEDITION_LEVELS, trainingBonus, DEPLOYMENT_BUDGET, deploymentCost } from './expedition-data.js';
import { ExpeditionProgress } from './expedition-progress.js';
import { ExpeditionUI } from './expedition-ui.js';
import { RecruitmentUI } from './recruitment-ui.js';
import { ResourceRewardsUI } from './resource-rewards-ui.js';
import { RewardPresentation } from './reward-presentation.js';
import { renderBattleRewardSummary } from './battle-reward-summary.js';
import { createPlatformProgress } from './platform-progress.js';
import { PlatformProgressUI } from './platform-progress-ui.js';
import { RANKED_CHALLENGE, RankedChallengeSession } from './ranked-challenge.js';
import { RoguelikeSession, ROGUELIKE_KEY } from './roguelike-session.js';
import { RoguelikeUI } from './roguelike-ui.js';
import { RELICS } from './roguelike-rules.js';
import { RELIC_ICONS } from './roguelike-icons.js';
import { prepareRoguelikeRewardFx, playRoguelikeRewardFx, cancelRoguelikeRewardFx } from './roguelike-reward-fx.js';
import { BoardRenderer } from './renderer.js';
import { SceneLoading } from './scene-loading.js';
import { changeScene } from './qibing-motion.js';
import { assetImage, assetFetch } from './asset-loading.js';
import { SaveManager } from './save-manager.js';
import { CampaignProgress } from './campaign-progress.js';
import { MetagameUI } from './metagame-ui.js';
import { PlayerCloud } from './player-cloud.js';
import { createAdSelfTest } from './ad-self-test.js';
import { rewardedAd } from './rewarded-ad.js';
import { parsePlist, framesWithPrefix, drawAtlasFrame } from './atlas.js';
import { getUnitSpecializations } from './campaign-rules.js';

const handLayout = createHandLayout(document.getElementById('hand'), document.getElementById('hand-count'));
const commandIconFrames = new Map();
const commandIcons = { 1:'f1_roar',23:'f1_afterglow',101:'f2_blink',123:'f2_twilightsurge',201:'f3_psionicrecall',223:'f3_windshroud2',301:'f4_shadowspawn',323:'f4_taint',401:'f5_overload',418:'f5_seekingeye',501:'f6_warbird',527:'f6_kinectcoil' };
const commandIconMotion = { timer: 0, canvas: null, iconName: '', active: false, aiming: false, index: 0, data: null };
function loadCommandIcon(iconName) {
  if (!commandIconFrames.has(iconName)) {
    const request = Promise.all([
      assetImage(`./assets/ui/generalspell_${iconName}.png`),
      assetFetch(`./assets/ui/generalspell_${iconName}.plist`)
    ]).then(async ([image, response]) => {
      const frames = framesWithPrefix(parsePlist(await response.text()), `generalspell_${iconName}_`);
      if (!image || !frames.length) throw new Error('Command icon atlas unavailable');
      return { image, frame: frames[0], frames };
    }).catch(error => { commandIconFrames.delete(iconName); throw error; });
    commandIconFrames.set(iconName, request);
  }
  return commandIconFrames.get(iconName);
}
function paintCommandIconFrame(canvas, image, frame) {
  const ctx = canvas.getContext('2d');
  if (!ctx || !image || !frame) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  const scale = Math.max(1, Math.floor((canvas.width * 0.94) / Math.max(frame.canvasWidth || frame.width, frame.canvasHeight || frame.height)));
  const finalScale = scale >= 2 ? scale : 0.92 * Math.min(canvas.width / frame.canvasWidth, canvas.height / frame.canvasHeight);
  drawAtlasFrame(ctx, image, frame, Math.round(canvas.width / 2), Math.round(canvas.height / 2), { scale: finalScale });
}
function syncCommandIconLoop() {
  if (commandIconMotion.timer) { clearInterval(commandIconMotion.timer); commandIconMotion.timer = 0; }
  const { canvas, data, active, aiming } = commandIconMotion;
  if (!canvas || !data?.frames?.length) return;
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!active || reduced || data.frames.length < 2) {
    paintCommandIconFrame(canvas, data.image, data.frames[0]);
    return;
  }
  paintCommandIconFrame(canvas, data.image, data.frames[commandIconMotion.index % data.frames.length]);
  commandIconMotion.timer = setInterval(() => {
    if (!commandIconMotion.canvas || !commandIconMotion.active || document.hidden || ui.match?.hidden) return;
    const frames = commandIconMotion.data?.frames;
    if (!frames?.length) return;
    commandIconMotion.index = (commandIconMotion.index + 1) % frames.length;
    paintCommandIconFrame(commandIconMotion.canvas, commandIconMotion.data.image, frames[commandIconMotion.index]);
  }, aiming ? 75 : 130);
}
function drawCommandIcon(canvas, iconName, { active = true, aiming = false } = {}) {
  const changed = canvas.dataset.commandIcon !== iconName;
  commandIconMotion.canvas = canvas;
  commandIconMotion.active = active;
  commandIconMotion.aiming = aiming;
  if (changed) {
    canvas.dataset.commandIcon = iconName;
    commandIconMotion.iconName = iconName;
    commandIconMotion.index = 0;
    commandIconMotion.data = null;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
  }
  loadCommandIcon(iconName).then((data) => {
    if (canvas.dataset.commandIcon !== iconName) return;
    commandIconMotion.data = data;
    syncCommandIconLoop();
  }).catch(() => { if (canvas.dataset.commandIcon === iconName) delete canvas.dataset.commandIcon; });
}

const $ = (id) => document.getElementById(id);
const ui = {
  lobby: $('lobby'), match: $('match'), start: $('new-game'), levelList: $('level-list'), resumeLocal: $('resume-local'),
  resumeCloud: $('resume-cloud'), cloudStatus: $('cloud-status'), syncCloud: $('sync-cloud'),
  leave: $('leave-match'), turn: $('turn-label'), phase: $('phase-label'), mana: $('mana-count'),
  levelKicker: $('level-kicker'), levelTitle: $('level-title'), levelGoal: $('level-goal'),
  manaOrbs: $('mana-orbs'), bbs: $('bbs-button'), endTurn: $('end-turn'), playerHp: $('player-hp'),
  enemyHp: $('enemy-hp'), playerDeck: $('player-deck-count'), enemyDeck: $('enemy-deck-count'),
  hand: $('hand'), instruction: $('hand-instruction'), selectedUnit: $('selected-unit-label'),
  replaceCard: $('replace-hand-card'), drawStatus: $('draw-hand-status'),
  battleLog: $('battle-log'), matchSync: $('match-sync'), board: $('board'), hint: $('board-hint'),
  battleRow: document.querySelector('.battle-row'), unitInspect: $('unit-inspect'),
  inspectCast: $('inspect-cast'), objective: $('objective-dialog'), objectiveOpen: $('objective-open'),
  objectiveClose: $('objective-close'), objectiveTitle: $('objective-title'), objectiveGoal: $('objective-goal'),
  objectiveLimit: $('objective-limit'),
  moveCancelZone: $('move-cancel-zone'),
  unitInspectCost: $('unit-inspect-cost'), unitInspectRange: $('unit-inspect-range'), unitInspectArt: $('unit-inspect-art'), unitInspectName: $('unit-inspect-name'),
  unitInspectType: $('unit-inspect-type'), unitInspectAttack: $('unit-inspect-attack'),
  unitInspectHealth: $('unit-inspect-health'), unitInspectDescription: $('unit-inspect-description'),
  result: $('game-result'), resultTitle: $('result-title'), resultCopy: $('result-copy'),
  resultReward: $('result-reward'), resultProgress: $('result-progress'),
  resultAd: $('result-ad-reward'), resultAdStatus: $('result-ad-status'),
  backToLobby: $('back-to-lobby'), playAgain: $('play-again'), nextLevel: $('next-level'), confirmScreen: $('confirm-screen'),
  confirmCopy: $('confirm-copy'), confirmCancel: $('confirm-cancel'), confirmAccept: $('confirm-accept')
};

const battleHistory = createBattleHistory({
  root: $('battle-history'), trigger: $('battle-history-open'), panel: $('battle-history-panel'),
  list: $('battle-history-list'), state: () => match,
  drawArt: (canvas, id) => renderer.drawCardArt(canvas, id),
  beforeOpen: () => {
    selectedCardIndex = inspectedHandIndex = null;
    cardFollowup = null; commandMode = false; commandPreview?.close();
    closeInspect(); closeMapOverview(false); refreshMatch(); drawBoard();
  }
});

const battleTips = createBattleTips({ root: document.querySelector('.battle-top-center') });
const speedButton = $('battle-speed');
const eventBanner = $('battle-event-banner');
const telegraphPopover = $('telegraph-popover');
const telegraphLocate = $('telegraph-locate');
const settingsSpeedButtons = [...document.querySelectorAll('[data-battle-speed]')];
let eventBannerTimer = null, telegraphPopoverTimer = null;

function syncSpeedUI(level = getBattleSpeed()) {
  if (speedButton) {
    speedButton.textContent = `${level}x`;
    speedButton.dataset.speed = String(level);
    speedButton.setAttribute('aria-label', `战斗倍速 ${level}倍，点按切换`);
  }
  for (const btn of settingsSpeedButtons) {
    btn.setAttribute('aria-pressed', String(Number(btn.dataset.battleSpeed) === level));
  }
}
syncSpeedUI();
onBattleSpeedChange(syncSpeedUI);
speedButton?.addEventListener('click', () => { cycleBattleSpeed(); });
for (const btn of settingsSpeedButtons) {
  btn.addEventListener('click', () => { setBattleSpeed(Number(btn.dataset.battleSpeed)); });
}

function cleanAnnouncementText(text) {
  if (!text) return '';
  return String(text)
    .replace(/标记（d+,d+）（?:、（d+,d+））*/g, '标记了冰封格')
    .replace(/标记(?:（d+,d+）[、]?)+/g, '标记了冰封格')
    .replace(/（d+,d+）/g, '');
}

function showBattleEventBanner(rawText) {
  if (!eventBanner || !rawText) return;
  const text = cleanAnnouncementText(rawText);
  eventBanner.textContent = text;
  eventBanner.hidden = false;
  requestAnimationFrame(() => eventBanner.classList.add('visible'));
  clearTimeout(eventBannerTimer);
  eventBannerTimer = setTimeout(() => {
    eventBanner.classList.remove('visible');
    setTimeout(() => { if (!eventBanner.classList.contains('visible')) eventBanner.hidden = true; }, 220);
  }, Math.max(1500, Math.round(2800 / battleSpeedScale())));
}

function hideTelegraphPopover() {
  clearTimeout(telegraphPopoverTimer);
  telegraphPopoverTimer = null;
  if (telegraphPopover) telegraphPopover.hidden = true;
}

function describeTelegraph(marker) {
  if (!marker) return null;
  if (marker.kind === 'boss-mark') return { title: '冰封预告', body: '下回合女王开始时，格上单位受3伤并冻结，空格长出冰棱。' };
  if (marker.intent === 'stormStrike') return { title: `雷击预告 · ${marker.amount ?? 3}伤`, body: '下回合敌方开始劈落雷击。导雷卫可吸收并反射给附近敌人。' };
  if (marker.intent === 'meteor') return { title: `陨击预告 · ${marker.amount ?? 6}伤`, body: '下回合敌方开始砸落陨星，请提前移出范围或借敌清场。' };
  if (marker.intent === 'beam') return { title: `重炮预告 · ${marker.amount ?? 6}伤`, body: '下回合敌方开始沿直线贯射，移出射线可规避。' };
  if (marker.kind === 'gravity') return { title: '引力预告', body: '下回合敌方开始向中心格牵引范围内随从。' };
  if (marker.kind === 'damage') return { title: `危险预告 · ${marker.amount ?? 1}伤`, body: '下回合敌方开始对该格结算伤害，可提前移开。' };
  if (marker.kind === 'portal') return { title: '传送入口', body: '下回合敌方开始将从此格增援，站上此格可封堵。' };
  if (marker.kind === 'corpse') return { title: '残骸标记', body: '倒计时结束将复生敌军，可提前占位或处理来源。' };
  return null;
}

function showTelegraphPopoverAt(cell, marker) {
  if (!telegraphPopover || !cell || !marker) return;
  const desc = describeTelegraph(marker);
  if (!desc) return;
  const rect = ui.board.getBoundingClientRect();
  const matchRect = ui.match.getBoundingClientRect();
  const metrics = renderer.boardMetrics(rect.width, rect.height);
  const pt = renderer.cellGeometry(metrics, cell.x, cell.y).center;
  telegraphPopover.innerHTML = '';
  const strong = document.createElement('strong'); strong.textContent = desc.title;
  const span = document.createElement('span'); span.textContent = desc.body;
  telegraphPopover.append(strong, span);
  telegraphPopover.hidden = false;
  const pw = telegraphPopover.offsetWidth || 220, ph = telegraphPopover.offsetHeight || 56;
  const left = Math.max(12, Math.min(matchRect.width - pw - 12, pt.x - pw / 2));
  const top = Math.max(58, Math.min(matchRect.height - ph - 130, pt.y - ph - 18));
  telegraphPopover.style.left = `${Math.round(left)}px`;
  telegraphPopover.style.top = `${Math.round(top)}px`;
  clearTimeout(telegraphPopoverTimer);
  telegraphPopoverTimer = setTimeout(hideTelegraphPopover, 3200);
}

telegraphLocate?.addEventListener('click', () => {
  if (!match) return;
  renderer.focusTelegraphs(match);
  drawVisibleOverview();
  telegraphLocate.hidden = true;
});

function syncHandOverflow() {
  if (!ui.hand) return;
  const hasMore = ui.hand.scrollWidth > ui.hand.clientWidth + 4 && ui.hand.scrollLeft + ui.hand.clientWidth < ui.hand.scrollWidth - 4;
  ui.hand.dataset.overflowRight = String(hasMore);
}
ui.hand?.addEventListener('scroll', syncHandOverflow, { passive: true });
const battleFlow = createBattleFlow(ui.match, { onSelect: onHandCard, onConfirm: advanceTurn, getCard: id => getBattleCard(match, id), makeCard: (id, index) => cardButton(getBattleCard(match, id), index) });
let announcedTurn = '', pendingTurn = null;
let shownBossAnnounce = 0;
let shownEncounterAnnounce = 0;
let botRunToken = 0;
async function announceTurn() {
  if (!match || ui.match.hidden || ui.objective.open || ['mulligan', 'over'].includes(match.phase)) return;
  const target = match, epoch = matchEpoch;
  const key = `${epoch}:${match.round}:${match.currentPlayer}`;
  if (announcedTurn === key) { await pendingTurn; return; }
  announcedTurn = key;
  closeInspect(); commandPreview?.close();
  const complete = pendingTurn = battleFlow.announce(match.currentPlayer === 0 ? '你的回合' : `${match.players[match.currentPlayer].name}的回合`);
  refreshMatch();
  await complete;
  if (pendingTurn === complete) pendingTurn = null;
  if (match === target && matchEpoch === epoch && !ui.match.hidden) refreshMatch();
}

const renderer = new BoardRenderer(ui.board, {
  backCanvas: $('battle-fx-back'), frontCanvas: $('battle-fx-front'),
  onVisualFrame: refreshVisibleHealth
});

const drawController = createBattleDrawController(ui.match, ui.hand, {
  state: () => match, epoch: () => matchEpoch,
  card: (id, owner) => {
    const card=getBattleCard(match,id,owner);
    if(owner!==0||match.mode!=='expedition'||!card)return card;
    // Frozen roguelike cards already include their local upgrades. The draw
    // controller's Lv badge describes permanent training and must stay absent.
    if (Object.hasOwn(match, 'roguelike')) return { ...card, trainingLevel: undefined };
    const trainingLevel=card.type==='spell'?match.loadout?.spellTraining?.[id]??0:match.training?.[id]??0;
    const growth=card.type==='unit'?(match.unitGrowth?.[id]??trainingBonus(id,trainingLevel)):{attack:0,health:0};
    return {...card,trainingLevel,attack:card.attack+growth.attack,health:card.health+growth.health};
  },
  drawArt: (canvas, id) => renderer.drawCardArt(canvas, id),
  onBusyChange: () => { if (match && !ui.match.hidden) refreshMatch(); },
  onSettled: () => { if (match && !ui.match.hidden) refreshMatch(); }
});

const menuMusic=new MenuMusic({context:renderer.effects.audioContext});
const audioSettings=new AudioSettings(menuMusic, { effects:renderer.effects });
const syncMenuMusic=()=>menuMusic.setHomeVisible(!$('expedition-home').hidden&&$('expedition-home').dataset.page==='menu'&&ui.match.hidden);
const musicVisibility=new MutationObserver(syncMenuMusic);
musicVisibility.observe($('expedition-home'),{attributes:true,attributeFilter:['hidden','data-page']});
musicVisibility.observe(ui.match,{attributes:true,attributeFilter:['hidden']});
menuMusic.subscribe(()=>expeditionUI?.refreshMusicControl());
const sceneLoading = new SceneLoading({
  renderer,
  // Command text remains usable if an optional icon cannot be downloaded.
  prepareUI: state => Promise.allSettled((state?.players ?? []).map(player => commandIcons[player.generalId]).filter(Boolean).map(loadCommandIcon))
});

// The saved result is immediate; visible health follows each original attack's impact.
function refreshVisibleHealth(units) {
  for (const [owner, label] of [[0, ui.playerHp], [displayedEnemy(units), ui.enemyHp]]) {
    const general = units.find((unit) => unit.owner === owner && getCard(unit.cardId)?.type === 'general');
    const health = Math.max(0, general?.health ?? 0);
    const maximum = Math.max(1, (general?.maxHealth ?? 25) + (general?.healthBuff ?? 0));
    const value = `${health} / ${maximum}`;
    const fill = $(owner === 0 ? 'player-hp-fill' : 'enemy-hp-fill');
    fill.style.width = `${Math.min(100, health / maximum * 100)}%`;
    if (label.textContent !== value) label.textContent = value;
  }
}
function displayedEnemy(units = match?.units ?? []) {
  if (!isTacticalMatch(match)) return 1;
  const living = units.filter(unit=>unit.owner!==0 && unit.health>0 && getCard(unit.cardId)?.type==='general');
  return living.find(unit=>unit.owner===match.currentPlayer)?.owner ?? living.find(unit=>unit.owner===focusedEnemyOwner)?.owner ?? living[0]?.owner ?? 1;
}
let match = null;
let overviewBoardKey = '';
let selectedCardIndex = null;
let cardFollowup = null;
let handDragPointer = null;
let inspectedHandIndex = null;
let inspectOpen = false;
let inspectHandSourceIndex = null;
let inspectHandCardId = null;
let handPresentationMatch = null;
let handPresentationKey = '';
let selectedLevelId = LEVELS[0].id;
let commandMode = false;
let commandPreview = null;
let adventureControls = null;
let hoveredUnitId = null;
let inspectedUnitId = null;
let inspectArtFrame = null;
let inspectLayoutFrame = null;
let inspectArtCardId = null;
function stopInspectArt() { cancelAnimationFrame(inspectArtFrame); inspectArtFrame = null; inspectArtCardId = null; }
function animateInspectArt(cardId) {
  if (inspectArtCardId === cardId) return;
  stopInspectArt(); inspectArtCardId = cardId;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frame = time => {
    if (!inspectOpen || ui.unitInspect.hidden || ui.match.hidden) { stopInspectArt(); return; }
    renderer.drawCardIdle(ui.unitInspectArt, cardId, reduced ? 0 : time);
    if (!reduced) inspectArtFrame = requestAnimationFrame(frame);
  };
  frame(performance.now());
}
let keyboardInspectUnitId = null;
let cardPreviewPosition = null;
let moveGesture = null;
let movePanFrame = null;
let boardPointerId = null;
let movementPlayback = false;
let actionPlayback = false;
let hintTimer = null;
let matchEpoch = 0;
let replacingPlayerSave = false;
let playerCloud = null;
let cloudChoice = null;
let cloudBusy = false;
let cloudReturnFocus = null;
let cloudActionError = '';
let cloudSyncingLatest = false;
let cloudLatestQueued = false;
let confirmResolver = null;
let confirmReturnFocus = null;
let metagame = null;
let lastSettlement = null;
let adRewardSession = null;
let resultRewardDay = null;
let expeditionUI = null;
let roguelikeUI = null;
let roguelikeSaveNotice = '';
let recruitmentUI = null;
let resourceRewardsUI = null;
let trialError = '';
let cameraGesture = null;
let botRunning = false;
let botFailure = '';
let focusedEnemyOwner = 1;
let enemyFocusIndex = 0;
playerCloud = new PlayerCloud({
  onChange: () => { cloudActionError = ''; refreshCloudUI(); },
  onRestore: () => {
    replacingPlayerSave = true;
    invalidateCampAds();
    cancelBattleAd();
    matchEpoch += 1;
    match = null;
    window.location.reload();
  }
});
const playerStorage = {
  getItem: (key) => localStorage.getItem(key),
  removeItem: (key) => {
    if (playerCloud.state.blocked) throw new Error('存档恢复未完成，已暂停写入以保护进度。');
    localStorage.removeItem(key);
  },
  setItem: (key, value) => {
    if (playerCloud.state.blocked) throw new Error('存档恢复未完成，已暂停写入以保护进度。');
    localStorage.setItem(key, value);
  }
};
const expedition = new ExpeditionProgress(playerStorage);
const rankedChallenge = new RankedChallengeSession();
const isRankedMatch = (state = match) => !!state && rankedChallenge.owns(state);
const adventurePreview = new AdventurePreviewSession();
let adventurePreviewContext = false;
let adventurePreviewCloudPaused = false;
const isAdventurePreview = (state = match) => adventurePreview.attempted(state);
const ROGUELIKE_ENABLED = false;
const roguelikeSession = ROGUELIKE_ENABLED ? new RoguelikeSession() : null;
const hasRoguelikeMarker = (state = match) => !!state && Object.hasOwn(state, 'roguelike');
const isRoguelikeMatch = (state = match) => !!state && Boolean(roguelikeSession?.owns(state));
const isIndependentMatch = (state = match) => isRankedMatch(state) || hasRoguelikeMarker(state) || isAdventurePreview(state);
const isRoguelikeActive = () => Boolean(roguelikeUI?.visible) || hasRoguelikeMarker();
// A detached challenge must fail closed rather than fall through to the player
// expedition ledger after cancellation, replacement or an asynchronous callback.
const rankedAttempts = new WeakSet();
const platformProgress = createPlatformProgress({ readState: () => expedition.state, readChallengeResult: () => rankedChallenge.bestResult });
const platformProgressUI = new PlatformProgressUI({ service: platformProgress,
  onChallengeStart: openRankedPreparation, onChallengeResume: resumeRankedChallenge,
  readChallenge: () => ({ bestResult: rankedChallenge.bestResult, hasResume: rankedChallenge.hasResume }),
  readProgress: () => expedition.state
});
let rankedSubmitBusy = false;
let rankedResultNotice = '';
const rankedSubmit = document.createElement('button');
rankedSubmit.id = 'result-ranked-submit'; rankedSubmit.type = 'button'; rankedSubmit.className = 'button button-primary';
rankedSubmit.textContent = '提交成绩'; rankedSubmit.hidden = true;
const rankedStatus = document.createElement('p'); rankedStatus.id = 'result-ranked-status'; rankedStatus.hidden = true;
rankedStatus.setAttribute('role', 'status'); rankedStatus.setAttribute('aria-live', 'polite');
ui.nextLevel.before(rankedSubmit);
ui.result.querySelector('.result-body').append(rankedStatus);
const platformResultStatus = document.createElement('p');
platformResultStatus.id = 'result-platform-status'; platformResultStatus.hidden = true;
platformResultStatus.setAttribute('role', 'status');
ui.result.querySelector('.result-body').append(platformResultStatus);
rankedSubmit.addEventListener('click', () => void submitRankedResult());
let platformProgressSignature = '';
function refreshPlatformResultFeedback() {
  platformResultStatus.hidden = !match || match.mode !== 'expedition' || isIndependentMatch() || match.phase !== 'over' || match.winner !== 0 || !!expedition.error;
  if (platformResultStatus.hidden) return;
  const score = platformProgress.score(), status = platformProgress.getStatus().leaderboard;
  const feedback = status.state === 'unconfigured' ? '排行待开通'
    : !platformProgress.getCapabilities().leaderboard ? 'TapTap内可同步排行'
      : status.state === 'error' ? '排行同步失败，可在排行榜重试'
        : status.state === 'synced' && platformProgress.getStatus().submittedScore >= score ? '排行已同步'
          : '排行待同步';
  platformResultStatus.textContent = `远征总进度 ${score} / ${EXPEDITION_LEVELS.length * 6} 关 · ${feedback}`;
}
function syncPlatformProgress({ force = false } = {}) {
  if (replacingPlayerSave || playerCloud.state.blocked || expedition.error || isRoguelikeActive() || adventurePreviewContext) return;
  const signature = JSON.stringify([expedition.state.factionCompleted, expedition.state.inventory]);
  if (!force && signature === platformProgressSignature) return;
  platformProgressSignature = signature;
  void platformProgress.sync().then(() => { platformProgressUI.refresh(); refreshPlatformResultFeedback(); });
}
expedition.subscribe(syncPlatformProgress);
window.addEventListener('online', () => syncPlatformProgress({ force:true }));
window.addEventListener('pageshow', () => syncPlatformProgress({ force:true }));
const giftCodeUI = new GiftCodeUI({ progress: expedition, onClose: () => {
  audioSettings.open(audioSettings.opener);
  audioSettings.giftCode.focus();
}, onReward: () => expeditionUI?.refresh() });
audioSettings.onGiftCode = () => giftCodeUI.open();
const campaign = new CampaignProgress(LEVELS, playerStorage);
expedition.subscribe(() => playerCloud.notifyLocalChange());

const saves = new SaveManager((message, status) => {
  ui.cloudStatus.textContent = message === '浏览器本地存档已就绪' ? '进度自动保存' : message;
  refreshSaveButtons(status);
}, playerStorage);

// Permanent chapter progress survives replacing or restoring a battle snapshot.
campaign.observe(saves.localSnapshot);
selectedLevelId = saves.localSnapshot?.mode === 'challenge' && saves.localSnapshot.phase !== 'over'
  ? saves.localSnapshot.levelId
  : LEVELS.find((level) => !campaign.completed.has(level.id))?.id ?? LEVELS.at(-1).id;
metagame = new MetagameUI({
  levels: LEVELS, cards: CARDS,
  drawCardArt: (canvas, id) => renderer.drawCardArt(canvas, id),
  drawCardIdle: (canvas, id, time) => renderer.drawCardIdle(canvas, id, time),
  onSelectLevel: (id) => { selectedLevelId = id; }
});
const adSelfTest = createAdSelfTest($('ad-self-test-dialog'));
const rewardPresentation = new RewardPresentation();
recruitmentUI = new RecruitmentUI({
  progress: expedition,
  drawCardArt: (canvas, id) => renderer.drawCardArt(canvas, id),
  onClose: () => expeditionUI?.refresh(),
  onReward: receipt => rewardPresentation.show(receipt)
});
resourceRewardsUI = new ResourceRewardsUI({ progress: expedition, onClose: () => expeditionUI?.refresh(), onReward: receipt => rewardPresentation.show(receipt) });
expeditionUI = new ExpeditionUI({
  root: $('expedition-home'), progress: expedition,
  drawCardArt: (canvas, id) => renderer.drawCardArt(canvas, id),
  drawCardIdle: (canvas, id, time) => renderer.drawCardIdle(canvas, id, time),
  onStart: (id) => void startExpedition(id), onResume: resumeExpedition,
  onRoguelike: ROGUELIKE_ENABLED ? openRoguelike : null,
  onAdventurePreview: ADVENTURE_PREVIEW_ENABLED ? openAdventurePreview : null,
  onCloud: openPlayerCloud,
  onLeaderboard: target => platformProgressUI.open('leaderboard', target),
  onAchievements: target => platformProgressUI.open('achievements', target),
  onAudioSettings: (target) => audioSettings.open(target),
  onMusicToggle: (event) => menuMusic.toggle(event),
  musicPreferences: () => menuMusic.preferences,
  onAdSelfTest: () => adSelfTest.open(),
  onRecruitment: () => { resourceRewardsUI.invalidate(); recruitmentUI.open(); },
  onResourceRewards: () => { recruitmentUI.invalidate(); resourceRewardsUI.open(); },
  trials: {
    levels: LEVELS,
    read: () => ({
      completed: completedLevels(),
      resumeLevelId: saves.localSnapshot?.mode === 'challenge' && saves.localSnapshot.phase !== 'over' ? saves.localSnapshot.levelId : null,
      cloudAvailable: saves.cloudAvailable, hasCloudArchive: Boolean(saves.archive),
      hasLocal: saves.localSnapshot?.mode === 'challenge',
      error: campaign.error || saves.localError?.message || trialError
    }),
    start: (id) => {
      if (saves.localSnapshot?.mode === 'challenge' && saves.localSnapshot.phase !== 'over' && saves.localSnapshot.levelId === id) resumeLocal();
      else void startLevel(id);
    },
    resumeCloud: () => void resumeCloud(), sync: () => void syncNow(saves.localSnapshot)
  }
});
if (ROGUELIKE_ENABLED) roguelikeUI = new RoguelikeUI({
  session: roguelikeSession,
  drawArt: (canvas, id) => renderer.drawCardArt(canvas, id),
  onBattle: startRoguelikeBattle,
  onClose: () => {
    cancelRoguelikeRewardFx(); roguelikeSession.leave();
    playerCloud.paused = false; showExpeditionHome();
  },
  confirm: options => askConfirmation(options.message, options.confirmText || '确认', { title: options.title, cancelFirst: true, intent: 'roguelike' }),
  playRewardFx: target => void playRoguelikeRewardFx(target)
});
const adventureGift = createAdventureGift({
  progress: expedition,
  canShow: () => ui.match.hidden && !roguelikeUI?.visible && !sceneLoading.busy && !adventurePreviewContext,
  onPlay() {
    expeditionUI.chapterId = 'storm-front';
    expeditionUI.levelId = 'storm-01';
    expeditionUI.navigate('expedition');
  }
});
expeditionUI.show();
adventureGift.check();
syncPlatformProgress();

function showExpeditionHome() {
  roguelikeUI?.hide(); cancelRoguelikeRewardFx();
  adventureControls?.cancel(false);
  invalidateCampAds();
  commandPreview?.close();
  closeMapOverview(false);
  ui.lobby.hidden = true; ui.match.hidden = true;
  metagame.closeOverlays(); expeditionUI.show();
  adventureGift.check();
}

const adventurePreviewPicker = ADVENTURE_PREVIEW_ENABLED ? createAdventurePreviewPicker({
  onChoose: levelId => void startAdventurePreview(levelId),
  onClose: () => { adventurePreview.leave(); releaseAdventurePreview(); }
}) : null;
const previewSwitch = ADVENTURE_PREVIEW_ENABLED ? document.createElement('button') : null;
if (previewSwitch) {
  previewSwitch.type = 'button'; previewSwitch.className = 'button button-secondary';
  previewSwitch.textContent = '切换测试'; previewSwitch.hidden = true;
  ui.playAgain.after(previewSwitch);
  previewSwitch.addEventListener('click', () => {
    if (!isAdventurePreview()) return;
    void returnToLobby({ afterReturn: openAdventurePreview });
  });
}
function releaseAdventurePreview() {
  if (!adventurePreviewContext) return;
  adventurePreviewContext = false;
  playerCloud.paused = adventurePreviewCloudPaused;
}
function openAdventurePreview() {
  if (!ADVENTURE_PREVIEW_ENABLED || sceneLoading.busy || adventurePreviewContext || cloudBusy || replacingPlayerSave || playerCloud.state.blocked || playerCloud.state.operationBusy || playerCloud.state.cacheBusy || !ui.match.hidden) return;
  adventurePreviewContext = true; adventurePreviewCloudPaused = playerCloud.paused;
  playerCloud.paused = true; invalidateCampAds();
  adventurePreviewPicker.open();
}
async function startAdventurePreview(levelId) {
  if (!ADVENTURE_PREVIEW_ENABLED || !adventurePreviewContext || sceneLoading.busy || replacingPlayerSave) return;
  const candidate = adventurePreview.prepare(levelId), capturedEpoch = matchEpoch;
  let committed = false;
  try {
    await sceneLoading.run(() => {
      if (!adventurePreview.commit(candidate)) return false;
      committed = true; matchEpoch++; lastSettlement = null; match = candidate.match;
      enterMatch(true);
    }, { title: '准备测试战场', battle: candidate.match,
      isCurrent: () => adventurePreviewContext && !replacingPlayerSave && matchEpoch === capturedEpoch && adventurePreview.isPending(candidate) });
  } catch (error) {
    expeditionUI.flash(`测试未进入：${error.message}`);
  } finally {
    if (!committed && adventurePreview.isPending(candidate)) {
      // A cancelled retry may leave the previous test on screen. Keep it owned;
      // initial entry cancellation returns to the untouched formal home.
      adventurePreview.pending = null;
      if (!adventurePreview.owns(match)) { adventurePreview.leave(); releaseAdventurePreview(); }
    }
  }
}

function openRoguelike() {
  if (!ROGUELIKE_ENABLED || sceneLoading.busy || cloudBusy || replacingPlayerSave || playerCloud.state.blocked || !ui.match.hidden) return;
  invalidateCampAds(); metagame.closeOverlays();
  expeditionUI.hide(); ui.lobby.hidden = true;
  playerCloud.paused = true;
  roguelikeUI.show();
  // Optional reward art never delays choosing a hero or preparing a battle.
  void prepareRoguelikeRewardFx();
}

async function startRoguelikeBattle() {
  if (!ROGUELIKE_ENABLED) return { ok: false, error: '秘境暂未开放。' };
  if (sceneLoading.busy || cloudBusy || replacingPlayerSave || playerCloud.state.blocked) return { ok: false, error: '当前操作尚未完成，请稍后再试。' };
  const restoring = roguelikeSession.record.run?.phase === 'battle';
  const prepared = restoring ? roguelikeSession.restoreBattle() : roguelikeSession.prepareBattle();
  if (!prepared.ok) return prepared;
  const target = prepared.match, capturedEpoch = matchEpoch, expectedRaw = roguelikeSession.raw;
  let entered = false;
  cancelRoguelikeRewardFx();
  try {
    entered = await sceneLoading.run(() => {
      if (!restoring) {
        const saved = roguelikeSession.commitBattle(target);
        if (!saved.ok) throw new Error(saved.error || '秘境未保存，请重试。');
      }
      roguelikeSaveNotice = '';
      roguelikeUI.hide(); cancelRoguelikeRewardFx();
      matchEpoch++; lastSettlement = null; match = target;
      playerCloud.paused = true;
      enterMatch(true);
    }, { title: restoring ? '继续秘境' : '准备秘境', battle: target,
      isCurrent: () => !replacingPlayerSave && capturedEpoch === matchEpoch && roguelikeSession.raw === expectedRaw && roguelikeUI.visible });
    return entered ? { ok: true, match: target } : { ok: false, error: '已取消开战，进度已保留。' };
  } catch (error) {
    return { ok: false, error: `无法进入秘境：${error.message}` };
  } finally {
    if (!entered) {
      // Cancelled preparation leaves the frozen route intact. A commit followed
      // by a presentation failure leaves its saved battle available to resume.
      roguelikeSession.leave();
      if (match === target) { matchEpoch++; match = null; ui.match.hidden = true; battleFlow.cancel(); drawController.cancel(); }
      if (!replacingPlayerSave) { playerCloud.paused = true; roguelikeUI.show(); }
    }
  }
}

function cloudSummaryText(element, summary, unavailable = false, protectedLocal = false, unread = false) {
  element.replaceChildren();
  if (!summary || unavailable) {
    const empty = document.createElement('div');
    empty.className = 'cloud-empty';
    const title = document.createElement('strong');
    title.textContent = protectedLocal ? '本机存档受保护' : unavailable ? '尚未连接' : unread ? '暂未读取' : element.id === 'cloud-local-summary' ? '暂无本机存档' : '暂无云存档';
    const hint = document.createElement('span');
    hint.textContent = protectedLocal ? '暂无法读取进度，请查看上方提示；原件不会被覆盖' : unavailable ? '在 TapTap 内可备份和恢复进度' : unread ? '刷新后查看云端进度' : element.id === 'cloud-local-summary' ? '开始远征后自动保存' : '备份本机进度即可建立';
    empty.append(title, hint); element.append(empty); return;
  }
  const metrics = document.createElement('dl'); metrics.className = 'cloud-metrics';
  for (const [label, value] of [
    ['远征', `${summary.completed ?? 0}/${EXPEDITION_LEVELS.length}`],
    ['金币', summary.coins ?? 80],
    ['培养', `${summary.training ?? 0} 阶`],
    ['试炼', `${summary.trials ?? 0}/${LEVELS.length}`]
  ]) {
    const row = document.createElement('div');
    const term = document.createElement('dt');

    term.append(document.createTextNode(label));
    const amount = document.createElement('dd'); amount.textContent = String(value);
    row.append(term, amount); metrics.append(row);
  }
  element.append(metrics);
  if (summary.hasBattle) {
    const battle = document.createElement('span'); battle.className = 'cloud-battle-badge';
    battle.dataset.active = 'true'; battle.textContent = '可续战';
    element.append(battle);
  }
  if (summary.savedAt) {
    const date = document.createElement('small'); date.className = 'cloud-updated';
    date.textContent = `更新 ${new Date(summary.savedAt).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
    element.append(date);
  }
}

function refreshCloudUI() {
  if (!playerCloud) return;
  const state = playerCloud.state;
  document.querySelectorAll('[data-action="cloud"]').forEach(button => {
    button.dataset.cloudStatus = state.status;
    button.setAttribute('aria-label', `存档：${state.label || '保存在本机'}`);
  });
  const errorText = cloudActionError || state.error || '';
  const quotaError = state.errorCode === 'STORAGE_QUOTA' || /Total file size exceeds 100MB|maximum size of the file storage limit|1300202/i.test(errorText);
  $('cloud-dialog').dataset.cacheFull = String(quotaError);
  $('player-cloud-status').textContent = cloudLatestQueued ? '当前操作结束后同步最新进度…'
    : cloudSyncingLatest ? '正在核对并同步最新进度…'
    : (quotaError ? '同步缓存空间不足（100MB 上限），点击“同步最新进度”清理后重试。'
    : /^读取云存档失败/.test(errorText)
    ? '云存档读取失败，请稍后刷新'
    : errorText || (!state.available ? '进度自动保存在本机' : state.label) || '进度保存在本机');
  $('cloud-dialog').querySelector('footer').hidden = !state.available;
  // A failed/protected read is different from a successfully read empty slot.
  cloudSummaryText($('cloud-local-summary'), state.localSummary, false, !state.localSummary && Boolean(state.blocked || state.error));
  cloudSummaryText($('cloud-remote-summary'), state.cloudSummary, !state.available, false, Boolean(state.error));
  $('player-cloud-status').dataset.error = String(!cloudSyncingLatest && !cloudLatestQueued && Boolean(errorText));
  $('player-cloud-status').dataset.success = String(state.status === 'synced' && !cloudBusy && !errorText);
  const choosing = cloudChoice !== null;
  $('player-cloud-status').hidden = choosing;
  $('cloud-choice-copy').hidden = !choosing;
  $('cloud-choice-copy').textContent = cloudChoice === 'local'
    ? '先备份云端原件，再上传本机进度。'
    : '先备份本机进度，再载入云端存档。';
  $('cloud-refresh').hidden = !state.available || choosing;
  $('cloud-clear-cache').hidden = !state.available || choosing;
  $('cloud-clear-cache').textContent = cloudLatestQueued ? '等待同步…' : cloudSyncingLatest ? '同步中…' : '同步最新进度';
  $('cloud-clear-cache').setAttribute('aria-busy', String(cloudSyncingLatest || cloudLatestQueued));
  $('cloud-use-local').hidden = !state.available || choosing || state.blocked || !state.conflict;
  $('cloud-use-local').textContent = '使用本机进度';
  $('cloud-use-remote').hidden = !state.available || !state.hasRemote || choosing || state.blocked;
  $('cloud-choice-back').hidden = !choosing;
  $('cloud-choice-confirm').hidden = !choosing;
  $('cloud-choice-confirm').textContent = cloudChoice === 'local' ? '确认使用本机' : '确认使用云端';
  const operationBusy = cloudBusy || state.operationBusy || state.cacheBusy;
  for (const id of ['cloud-refresh', 'cloud-use-local', 'cloud-use-remote', 'cloud-choice-back', 'cloud-choice-confirm']) $(id).disabled = Boolean(operationBusy);
  // A manual sync request remains available when optional cache APIs are absent.
  // The action handler coalesces clicks while the current operation finishes.
  $('cloud-clear-cache').disabled = false;
  if (state.blocked && expeditionUI) {
    expeditionUI.root.inert = true;
    if (!$('cloud-dialog').open) $('cloud-dialog').showModal();
  }
  $('cloud-close').disabled = state.blocked;
}

function openPlayerCloud() {
  if (isIndependentMatch() || roguelikeUI?.visible || adventurePreviewContext) { showHint('请先返营再管理云存档。'); return; }
  invalidateCampAds();
  cloudReturnFocus = document.activeElement;
  cloudChoice = null;
  cloudActionError = '';
  playerCloud.paused = true;
  refreshCloudUI();
  if (!$('cloud-dialog').open) $('cloud-dialog').showModal();
  $('cloud-close').focus();
  if (playerCloud.state.available) void runCloudAction('refresh');
}

async function runCloudAction(action) {
  if (isIndependentMatch() || roguelikeUI?.visible || adventurePreviewContext) return;
  if (cloudBusy) {
    if (action === 'latest' && !cloudSyncingLatest) { cloudLatestQueued = true; refreshCloudUI(); }
    return;
  }
  if (action === 'latest') cloudLatestQueued = false;
  cloudBusy = true;
  cloudActionError = '';
  cloudSyncingLatest = action === 'latest';
  refreshCloudUI();
  try {
    let result;
    if (action === 'refresh') result = await playerCloud.refresh();
    else if (action === 'local') result = await playerCloud.sync({ useLocal: playerCloud.state.hasRemote });
    else if (action === 'remote') result = await playerCloud.restore();
    else if (action === 'latest') result = await playerCloud.syncLatest();
    if (result?.ok === false && !result.pending && result.error) cloudActionError = result.error;
  } catch (error) {
    cloudActionError = `云端操作未完成，本机进度保留：${error.message}`;
  } finally {
    cloudBusy = false;
    cloudSyncingLatest = false;
    cloudChoice = null;
    refreshCloudUI();
    if (cloudLatestQueued) { cloudLatestQueued = false; void runCloudAction('latest'); }
  }
}

$('cloud-close').addEventListener('click', () => $('cloud-dialog').close());
$('cloud-dialog').addEventListener('cancel', event => { if (playerCloud.state.blocked) event.preventDefault(); });
$('cloud-dialog').addEventListener('close', () => {
  playerCloud.paused = false;
  cloudChoice = null;
  if (cloudReturnFocus?.isConnected) cloudReturnFocus.focus({ preventScroll: true });
});
$('cloud-refresh').addEventListener('click', () => void runCloudAction('refresh'));
$('cloud-clear-cache').addEventListener('click', () => void runCloudAction('latest'));
$('cloud-use-local').addEventListener('click', () => {
  if (playerCloud.state.hasRemote) { cloudChoice = 'local'; refreshCloudUI(); $('cloud-choice-confirm').focus(); }
  else void runCloudAction('local');
});
$('cloud-use-remote').addEventListener('click', () => { cloudChoice = 'remote'; refreshCloudUI(); $('cloud-choice-confirm').focus(); });
$('cloud-choice-back').addEventListener('click', () => {
  const opener = cloudChoice === 'remote' ? $('cloud-use-remote') : $('cloud-use-local');
  cloudChoice = null;
  refreshCloudUI();
  (opener.hidden ? $('cloud-clear-cache') : opener).focus();
});
$('cloud-choice-confirm').addEventListener('click', () => void runCloudAction(cloudChoice));

// Never let an older in-memory battle overwrite another tab's newly saved progress.
window.addEventListener('storage', (event) => {
  if (!ROGUELIKE_ENABLED && event.key === ROGUELIKE_KEY) return;
  if (!['duelyst-h5.safe-v1.expedition', 'duelyst-h5.safe-v1.campaign', 'duelyst-h5.safe-v1.match', ROGUELIKE_KEY].includes(event.key)) return;
  replacingPlayerSave = true;
  invalidateCampAds();
  sceneLoading.cancelRequest?.(); cancelRoguelikeRewardFx(); roguelikeSession?.leave();
  drawController.cancel(); battleFlow.cancel(); botRunToken++; botRunning = false;
  matchEpoch += 1;
  match = null;
  playerCloud.dispose();
  window.location.reload();
});
window.addEventListener('online', () => void playerCloud.refresh());

function showRankedError(message) {
  expeditionUI.flash(message); expeditionUI.refresh();
  if (platformProgressUI.dialog.open) platformProgressUI.status.textContent = message;
}

function openRankedPreparation() {
  if (sceneLoading.busy || cloudBusy || replacingPlayerSave || isRoguelikeActive()) return;
  platformProgressUI.close();
  invalidateCampAds();
  expeditionUI.openChallengePreparation({
    challengeId: RANKED_CHALLENGE.id, title: RANKED_CHALLENGE.title,
    heroId: RANKED_CHALLENGE.heroId, levelId: RANKED_CHALLENGE.levelId,
    inventory: RANKED_CHALLENGE.inventory, initialDeck: rankedChallenge.deck,
    onStart: ({ deck }) => void startRankedChallenge(deck),
    onExit: () => { expeditionUI.closeChallengePreparation(); platformProgressUI.open('challenge'); }
  });
}

async function startRankedChallenge(deck) {
  if (sceneLoading.busy || cloudBusy || replacingPlayerSave || playerCloud.state.blocked || isRoguelikeActive()) return;
  if (isRankedMatch()) {
    if (!persist()) { refreshMatch(); return; }
    await returnToLobby();
    if (isRankedMatch()) return;
  }
  const capturedEpoch = matchEpoch;
  if (rankedChallenge.hasResume && !isRankedMatch()
    && !await askConfirmation('开始挑战将替换上次未完成的挑战。普通远征保持不变。', '开始挑战', { intent:'replace-ranked' })) return;
  if (sceneLoading.busy || capturedEpoch !== matchEpoch) return;
  const attempt = rankedChallenge.createAttempt(deck);
  if (!attempt.ok) { showRankedError(attempt.error); return; }
  rankedAttempts.add(attempt.match);
  platformProgressUI.close();
  try {
    const entered = await sceneLoading.run(() => {
      expeditionUI.closeChallengePreparation();
      rankedResultNotice = ''; rankedSubmitBusy = false;
      matchEpoch++; lastSettlement = null; match = attempt.match;
      playerCloud.paused = true;
      enterMatch(true);
    }, { title:'准备挑战', isCurrent: () => capturedEpoch === matchEpoch, battle: attempt.match });
    // A cancelled/failed load preserves the independently saved attempt for resume.
    if (!isRankedMatch()) rankedChallenge.leave();
    return entered;
  } catch (error) { rankedChallenge.leave(); showRankedError(`无法开始挑战：${error.message}`); }
}

async function resumeRankedChallenge() {
  if (sceneLoading.busy || cloudBusy || replacingPlayerSave || playerCloud.state.blocked || isRoguelikeActive()) return;
  if (isRankedMatch()) return;
  const restored = rankedChallenge.restore();
  if (!restored) { showRankedError(rankedChallenge.error || '没有可继续的挑战。'); return; }
  rankedAttempts.add(restored);
  platformProgressUI.close();
  const capturedEpoch = matchEpoch;
  try {
    await sceneLoading.run(() => {
      expeditionUI.closeChallengePreparation();
      rankedResultNotice = ''; rankedSubmitBusy = false;
      matchEpoch++; lastSettlement = null; match = restored;
      playerCloud.paused = true;
      enterMatch(true);
    }, { title:'继续挑战', isCurrent: () => capturedEpoch === matchEpoch, battle: restored });
    if (!isRankedMatch()) rankedChallenge.leave();
  } catch (error) { rankedChallenge.leave(); showRankedError(`无法继续挑战：${error.message}`); }
}

async function submitRankedResult() {
  if (rankedSubmitBusy || !isRankedMatch() || match.phase !== 'over' || match.winner !== 0) return;
  const target = match, epoch = matchEpoch;
  if (!persist(target)) { refreshMatch(); return; }
  rankedSubmitBusy = true; rankedResultNotice = '正在提交最佳成绩…'; refreshMatch();
  try {
    const response = await platformProgress.syncChallengeLeaderboard({ force:true });
    if (match === target && epoch === matchEpoch && isRankedMatch(target)) rankedResultNotice = response.ok ? '最佳成绩已提交。' : `提交未完成：${response.error || '请稍后重试。'}`;
  } catch (error) {
    if (match === target && epoch === matchEpoch && isRankedMatch(target)) rankedResultNotice = `提交未完成：${error.message}`;
  } finally {
    if (match === target && epoch === matchEpoch && isRankedMatch(target)) { rankedSubmitBusy = false; refreshMatch(); }
  }
}

async function startExpedition(levelId) {
  if (sceneLoading.busy || isRoguelikeActive() || !expedition.isUnlocked(levelId)) return;
  const capturedEpoch = matchEpoch;
  const snapshot = expedition.state.activeBattle;
  if (snapshot && snapshot.phase !== 'over') {
    if (!await askConfirmation('开始新战斗将替换未完成的远征棋局。已获得金币、培养和通关记录会保留。', '开始战斗', { intent: 'replace-battle' })) return;
  }
  if (sceneLoading.busy || capturedEpoch !== matchEpoch) return;
  try {
    const profile = expedition.state;
    const next = createExpeditionMatch(levelId, profile.training, profile.squad, profile.selectedHeroId, expedition.getBattleLoadout());
    await sceneLoading.run(() => {
      const saved = expedition.saveBattle(next);
      if (!saved.ok) throw new Error(saved.error || '战斗未保存，尚未进入战场。');
      matchEpoch += 1; lastSettlement = null; match = next;
      enterMatch();
    }, { title: '准备战场', isCurrent: () => capturedEpoch === matchEpoch, battle: next });
  } catch (error) { expeditionUI.page = 'prep'; expeditionUI.flash(`无法出征：${error.message}`); expeditionUI.refresh(); }
}

async function resumeExpedition() {
  if (sceneLoading.busy || isRoguelikeActive()) return;
  const capturedEpoch = matchEpoch;
  const snapshot = expedition.state.activeBattle;
  const restored = snapshot && restoreMatch(snapshot);
  if (!restored) { expeditionUI.refresh(); return; }
  await sceneLoading.run(() => {
    const selected = expedition.selectHero(restored.players[0].generalId);
    if (!selected.ok) { expeditionUI.flash(selected.error); expeditionUI.refresh(); return false; }
    expeditionUI.codexFaction = getHero(restored.players[0].generalId).faction;
    matchEpoch += 1; lastSettlement = null; match = restored;
    enterMatch(true);
  }, { title: '准备战场', isCurrent: () => capturedEpoch === matchEpoch, battle: restored });
}

function refreshSaveButtons(status = { cloudAvailable: saves.cloudAvailable, hasCloudArchive: Boolean(saves.archive) }) {
  const canResumeLocal = Boolean(saves.localSnapshot?.mode === 'challenge' && saves.localSnapshot.phase !== 'over');
  ui.resumeLocal.hidden = !canResumeLocal;
  if (canResumeLocal) ui.resumeLocal.textContent = `继续：${getLevel(saves.localSnapshot.levelId).title}`;
  ui.resumeCloud.hidden = !status.cloudAvailable || !status.hasCloudArchive;
  ui.syncCloud.hidden = !status.cloudAvailable || !saves.localSnapshot;
  ui.matchSync.hidden = !status.cloudAvailable || !match || match.mode === 'expedition';
  refreshLevelChoices();
}

function completedLevels() {
  const saved = saves.localSnapshot?.mode === 'challenge' ? saves.localSnapshot.completedLevels : [];
  return new Set([...campaign.completed, ...(saved ?? []), ...(match?.mode === 'challenge' ? match.completedLevels : [])]);
}

function refreshLevelChoices() {
  metagame?.refresh({
    completed: completedLevels(), attempted: campaign.attempted, selectedLevelId,
    resumeSnapshot: saves.localSnapshot, progressError: campaign.error
  });
  if (expeditionUI?.page === 'trials' && !expeditionUI.root.hidden) expeditionUI.refresh();
}

function showHint(message) {
  ui.hint.textContent = message;
  ui.hint.classList.add('visible');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => ui.hint.classList.remove('visible'), Math.min(4500, Math.max(2500, message.length * 65))); 
}

function askConfirmation(message, acceptText, { title = '确认操作', cancelFirst = false, intent = '' } = {}) {
  if (confirmResolver) return Promise.resolve(false);
  $('confirm-title').textContent = title;
  ui.confirmScreen.dataset.intent = intent;
  confirmReturnFocus = document.activeElement;
  ui.confirmCopy.textContent = message;
  ui.confirmAccept.textContent = acceptText;
  ui.confirmScreen.hidden = false;
  (cancelFirst ? ui.confirmCancel : ui.confirmAccept).focus();
  return new Promise((resolve) => { confirmResolver = resolve; });
}

function settleConfirmation(accepted) {
  if (!confirmResolver) return;
  const resolve = confirmResolver;
  confirmResolver = null;
  ui.confirmScreen.hidden = true;
  if (confirmReturnFocus?.isConnected) confirmReturnFocus.focus();
  resolve(accepted);
}

function activeTurn() {
  // AI can switch the engine back to playing before its final draws/announce
  // finish. Keep all player actions locked until that presentation owner exits.
  return Boolean(match && !botRunning && !ui.objective.open && !battleFlow.busy && !drawController.busy && !movementPlayback && !actionPlayback && !moveGesture?.dragging && match.phase === 'playing' && match.currentPlayer === 0);
}

function drawBoard() {
  if (!match) return;
  if (hoveredUnitId && !match.units.some((unit) => unit.unitId === hoveredUnitId)) hoveredUnitId = null;
  const selectedId = selectedCardIndex === null ? null : match.players[0].hand[selectedCardIndex];
  const selectedSpell = selectedId == null ? null : getBattleCard(match, selectedId);
  const primaryTargets = ['occupiedCell', 'areaCell'].includes(selectedSpell?.target) ? { type: 'cell', cells: spellPositions(match, selectedSpell, 0), unitIds: [] } : null;
  const cardBounds = selectedCardIndex === null ? null : ui.hand.children[selectedCardIndex]?.getBoundingClientRect();
  const general = commandMode ? findGeneral(match, 0) : null;
  const skillBounds = ui.bbs.getBoundingClientRect();
  const cardSourcePoint = general ? {x:skillBounds.left+skillBounds.width/2,y:skillBounds.top+skillBounds.height/2}
    : cardBounds ? { x: cardBounds.left + cardBounds.width / 2, y: cardBounds.top + 2 } : null;
  renderer.draw(match, {
    observedUnitId: inspectOpen && inspectHandSourceIndex === null && match.units.some(unit => unit.unitId === inspectedUnitId && unit.owner !== 0) ? inspectedUnitId : null,
    selectedUnitId: match.selectedUnitId, selectedCardId: selectedId, hoveredUnitId,
    commandTargets: cardFollowup ? { type: cardFollowup.type, cells: cardFollowup.cells || [], unitIds: cardFollowup.unitIds || [] } : commandMode ? battleCommandTargets(match, 0) : primaryTargets,
    cardFollowupActive: Boolean(cardFollowup),
    cardPreviewPosition, cardSourcePoint, handDragPointer, handDragging:ui.hand.dataset.dragging === 'true' || Boolean(commandMode && handDragPointer),
    movementPreview: moveGesture?.dragging ? moveGesture : null,
    ...adventureControls?.renderOptions()
  });
  adventureControls?.sync();
  refreshUnitInspect();
}

function refreshUnitInspect() {
  const drawControls = $('draw-hand-controls');
  drawControls.style.left = '';
  drawControls.style.right = '';
  if (inspectHandSourceIndex !== null && match?.players[0].hand[inspectHandSourceIndex] !== inspectHandCardId) { inspectHandSourceIndex = null; inspectOpen = false; }
  const handCard = inspectHandSourceIndex === null ? null : getBattleCard(match, match?.players[0].hand[inspectHandSourceIndex]);
  const unit = match?.units.find((entry) => entry.unitId === inspectedUnitId);
  let card = handCard ?? (unit ? getUnitBattleCard(match, unit) : null);
  if (handCard && match.mode === 'expedition' && card?.type === 'unit') {
    const bonus=match.unitGrowth?.[card.id] ?? trainingBonus(card.id,match.training[card.id]);
    card={...card,attack:card.attack+bonus.attack,health:card.health+bonus.health,
      description:card.description.replace(/^\d+\s*\/\s*\d+[。.]?\s*/, '')};
  }
  if (!inspectOpen || ui.hand.dataset.dragging === 'true' || !card || ui.match.hidden || ui.objective.open || moveGesture?.dragging || match.phase === 'over') {
    closeHeroEffectDialog({restoreFocus:false});
    if (!card || ui.match.hidden || ui.objective.open || match?.phase === 'over') inspectOpen = false;
    stopInspectArt();
    ui.unitInspect.hidden = true;
    ui.unitInspect.setAttribute('aria-hidden', 'true');
    return;
  }
  ui.unitInspect.hidden = false;
  ui.unitInspect.setAttribute('aria-hidden', 'false');
  ui.unitInspect.classList.toggle('hand-preview', Boolean(handCard));
  ui.unitInspect.classList.toggle('spell-preview', card.type === 'spell');
  ui.unitInspect.style.setProperty('--inspect-frame', `url('./assets/card-backgrounds/${card.faction === 0 ? 'neutral-unit' : `f${card.faction || 1}-${card.type === 'spell' ? 'spell' : 'unit'}`}.png')`);
  const encounterInfo = !handCard && unit ? adventureUnitInfo(match, unit) ?? encounterUnitInfo(match, unit) : null;
  const mechanismObject = card.type === 'unit' && encounterInfo?.rooted;
  ui.unitInspectCost.textContent = card.cost == null ? '' : String(card.cost);
  ui.unitInspectCost.hidden = card.cost == null || mechanismObject;
  ui.unitInspectCost.setAttribute('aria-label', `${card.cost ?? 0}法力`);
  const attackRange = cardAttackRange(!handCard && unit?.silenced ? { ...card, ranged:false, blast:false } : card);
  ui.unitInspectRange.hidden = attackRange === null || mechanismObject;
  ui.unitInspectRange.textContent = attackRange === null ? '' : Number.isFinite(attackRange) ? String(attackRange) : '∞';
  ui.unitInspectRange.setAttribute('aria-label', Number.isFinite(attackRange) ? `攻击射程${attackRange}格` : '无限射程');
  ui.unitInspectName.textContent = encounterInfo?.name ?? card.name;
  ui.unitInspectType.textContent = mechanismObject ? '关卡物件' : ({ general: '主将', spell: '法术', unit: '随从' })[card.type];
  ui.unitInspect.dataset.faction = String(card.faction ?? 0);
  const inspectFace = ui.unitInspect.querySelector('.unit-inspect-card');
  inspectFace.dataset.faction = String(card.faction ?? 0);
  inspectFace.className = `unit-inspect-card game-card game-card-${card.type}${card.type !== 'spell' ? ' is-entity' : ''}`;
  inspectFace.style.setProperty('--card-frame', 'var(--inspect-frame)');
  const rarity = card.type !== 'general' && !unit?.token ? getCardRarity(card.id) : null;
  if (rarity) {
    const rarityLabel = document.createElement('span');
    rarityLabel.className = 'inspect-rarity';
    rarityLabel.style.setProperty('--rarity-color', rarity.color);
    rarityLabel.style.setProperty('--rarity-icon', `url('./assets/ui/rarity/${rarity.key === 'basic' ? 'common' : rarity.key}.png')`);
    rarityLabel.textContent = rarity.label;
    ui.unitInspectType.append(rarityLabel);
  }
  const showTraining = match.mode === 'expedition' && !isIndependentMatch() && card.type !== 'general'
    && !unit?.token && (handCard || (unit.controlledFromOwner ?? unit.owner) === 0);
  if (showTraining) {
    const rank = card.type === 'spell' ? match.loadout?.spellTraining?.[card.id] ?? 0 : match.training?.[card.id] ?? 0;
    const level = document.createElement('span');
    level.className = 'inspect-level';
    level.textContent = `Lv.${rank}`;
    level.setAttribute('aria-label', `培养等级${rank}`);
    ui.unitInspectType.append(level);
  }
  const localRank = hasRoguelikeMarker() && !unit?.token && (handCard || (unit?.controlledFromOwner ?? unit?.owner) === 0) ? match.roguelike.upgrades[card.id] ?? 0 : 0;
  if (localRank) {
    const level = document.createElement('span'); level.className = 'inspect-level';
    level.textContent = `强化 ${localRank}`; level.setAttribute('aria-label', `本局强化${localRank}阶`); ui.unitInspectType.append(level);
  }
  ui.unitInspectAttack.parentElement.hidden = card.type === 'spell';
  ui.unitInspectAttack.textContent = card.type === 'spell' ? '' : String(handCard ? card.attack : effectiveAttack(match, unit));
  ui.unitInspectHealth.textContent = card.type === 'spell' ? '' : String(handCard ? card.health : Math.max(0, unit.health));
  const hero = card.type === 'general' && match.schemaVersion >= 4 ? getHero(card.id) : null;
  ui.unitInspect.classList.toggle('hero-preview', Boolean(hero));
  const choice = handCard ? match.loadout?.specializations?.[card.id] : unit?.specialization;
  const specialty = match.schemaVersion >= 5 && card.type === 'unit' ? getUnitSpecializations(card.id, match?.loadout?.growthVersion?.[card.id]).find(item => item.id === choice) : null;
  renderBattleDetailRules(ui.unitInspectDescription, { card, hero, silenced:!handCard && unit?.silenced, specialty,
    unit:handCard?null:unit, encounterInfo, battleState:match,
    supply: handCard && match.campaignSupply ? match.campaignSupply.remaining[inspectHandSourceIndex] : null,
    supplyCommand: hero?.id === 418 && Boolean(match.campaignSupply), drawArt:(canvas,id) => renderer.drawCardArt(canvas,id) });
  ui.unitInspectDescription.tabIndex = 0;
  ui.inspectCast.hidden = true;
  ui.inspectCast.textContent = `施放${card.name}`;
  ui.inspectCast.disabled = !activeTurn() || match.players[0].mana < card.cost || !canUseHandCard(match, inspectedHandIndex);
  $('inspect-followup-skip').hidden = !cardFollowup?.deployment || !cardFollowup.optional;
  $('inspect-followup-skip').disabled = !activeTurn();
  animateInspectArt(card.id);
  const bounds = ui.match.getBoundingClientRect();
  const safeStyle = getComputedStyle(document.documentElement);
  const inset = edge => Math.max(0, parseFloat(safeStyle.getPropertyValue(`--device-safe-${edge}`)) || 0);
  const sideFloor = Math.max(0, parseFloat(safeStyle.getPropertyValue('--safe-side-floor')) || 0);
  const safeLeft = Math.max(sideFloor, inset('left')) + 8;
  const safeRight = Math.max(sideFloor, inset('right')) + 8;
  const topEdge = Math.max(inset('top')+8,54);
  const availableHeight = Math.max(0,bounds.height-topEdge-inset('bottom')-8);
  const width = Math.min(224,availableHeight*224/296,bounds.width-safeLeft-safeRight);
  const height = width*296/224;
  const handBounds = handCard && ui.hand.children[inspectHandSourceIndex]?.getBoundingClientRect();
  const anchor = handCard ? {x:handBounds ? handBounds.left+handBounds.width/2 : bounds.left+bounds.width/2} : renderer.getUnitAnchor(unit);
  // Inspect opposite its source, preserving the source card for the next drag.
  const right = anchor.x < bounds.left+bounds.width/2;
  ui.unitInspect.style.width=`${width}px`;
  ui.unitInspect.style.height=`${height}px`;
  ui.unitInspect.style.maxHeight=`${height}px`;
  ui.unitInspect.style.setProperty('--inspect-card-height',`${height}px`);
  ui.unitInspect.style.left=`${right?bounds.width-safeRight-width:safeLeft}px`;
  ui.unitInspect.style.top=`${topEdge}px`;
  // The opposite-side reader must not cover the touch-only hand replacement.
  if (handCard && right) {
    drawControls.style.left = `${safeLeft}px`;
    drawControls.style.right = 'auto';
  }
  cancelAnimationFrame(inspectLayoutFrame);

}

let objectiveRulesView = false;
let objectiveFromHome = false;
let objectiveReturnFocus = null;
let activeRuleSection = 'keywords';

function renderRuleSection(id) {
  const sections = battleRuleSections(objectiveFromHome ? null : match);
  const section = sections.find(item => item.id === id) ?? sections[0];
  activeRuleSection = section.id;
  for (const tab of $('rule-tabs').querySelectorAll('[role="tab"]')) {
    const selected = tab.dataset.ruleTab === section.id;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  $('battle-rules-panel').setAttribute('aria-labelledby', `rule-tab-${section.id}`);
  $('battle-rules').replaceChildren(...section.entries.map(([name, text]) => {
    const row = document.createElement('div');
    const title = document.createElement('dt'); title.textContent = name;
    const description = document.createElement('dd'); description.textContent = text;
    row.append(title, description); return row;
  }));
  ui.objective.querySelector('.objective-body').scrollTop = 0;
}

$('rule-tabs').addEventListener('click', event => {
  const tab = event.target.closest('[data-rule-tab]');
  if (tab) renderRuleSection(tab.dataset.ruleTab);
});
$('rule-tabs').addEventListener('keydown', event => {
  const tabs = [...$('rule-tabs').querySelectorAll('[role="tab"]')];
  const current = tabs.indexOf(document.activeElement);
  if (current < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
    : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
  renderRuleSection(tabs[next].dataset.ruleTab);
  tabs[next].focus({ preventScroll: true });
});

function setObjectiveView(rulesView) {
  objectiveRulesView = rulesView;
  ui.objective.dataset.view = rulesView ? 'rules' : 'goal';
  ui.objective.querySelector('.objective-actions').hidden = objectiveFromHome;
  ui.objectiveTitle.textContent = rulesView ? '战斗规则' : '本局目标';
  ui.objective.querySelector('.objective-heading img').hidden = objectiveFromHome;
  ui.objectiveGoal.hidden = rulesView;
  ui.objectiveLimit.hidden = rulesView;
  $('objective-boss').hidden = rulesView || !scenarioRules(match).length || objectiveFromHome;
  $('objective-relics').hidden = rulesView || objectiveFromHome || !hasRoguelikeMarker() || !match.roguelike.relics.length;
  $('trial-lesson').hidden = rulesView || match?.mode !== 'challenge' || !getLevel(match.levelId)?.lesson;
  $('rule-tabs').hidden = !rulesView;
  $('battle-rules-panel').hidden = !rulesView;
  ui.objective.querySelector('.objective-body').tabIndex = rulesView ? -1 : 0;
  if (rulesView) renderRuleSection(activeRuleSection);
  $('objective-rules').hidden = objectiveFromHome;
  $('objective-rules').textContent = rulesView ? '本局目标' : '战斗规则';
  ui.objective.setAttribute('aria-describedby', rulesView ? 'battle-rules' : 'objective-goal objective-limit');
  ui.objective.querySelector('.objective-body').scrollTop = 0;
  ui.objectiveTitle.focus({ preventScroll: true });
}

function showBattleRulesFromHome() {
  if (!ui.match.hidden || ui.objective.open) return;
  objectiveFromHome = true;
  objectiveReturnFocus = document.activeElement;
  setObjectiveView(true);
  ui.objectiveClose.textContent = '关闭';
  ui.objective.showModal();
  ui.objectiveTitle.focus({ preventScroll: true });
}

function showObjective() {
  if (!match || match.phase === 'over' || movementPlayback || actionPlayback) return;
  cancelMoveGesture();
  selectedCardIndex = inspectedHandIndex = null; cardFollowup = null;
  commandMode = false;
  hoveredUnitId = inspectedUnitId = null;
  const level = hasRoguelikeMarker() ? match.roguelikeTemplate ?? getLevel(match.levelId) : match.mode !== 'local-ai' ? getLevel(match.levelId) : null;
  const lesson = match.mode === 'challenge' ? level?.lesson : null;
  objectiveFromHome = false;
  objectiveReturnFocus = ui.objectiveOpen;
  $('trial-lesson').hidden = !lesson;
  $('trial-lesson-summary').textContent = lesson?.summary ?? '';
  $('trial-lesson-steps').replaceChildren(...(lesson?.steps ?? []).map(text => {
    const item = document.createElement('li'); item.textContent = text; return item;
  }));
  $('trial-lesson-details').open = Boolean(lesson && level.group === 'basics' && !match.lastAction);
  const brief = battleObjectiveCopy(match, level);
  ui.objectiveGoal.textContent = brief.goal;
  ui.objectiveLimit.textContent = brief.limit;
  $('objective-boss').setAttribute('aria-label', '关卡规则');
  $('objective-boss').replaceChildren(...scenarioRules(match).flatMap(rule => {
    const term = document.createElement('dt'), detail = document.createElement('dd');
    term.textContent = rule.title; detail.textContent = rule.text;
    return [term, detail];
  }));
  $('objective-relics').replaceChildren(...(hasRoguelikeMarker() ? match.roguelike.relics : []).flatMap(id => {
    const relic = RELICS.find(value => value.id === id); if (!relic) return [];
    const term = document.createElement('dt'), detail = document.createElement('dd');
    const icon = document.createElement('img');
    icon.className = 'roguelike-relic-icon'; icon.src = RELIC_ICONS[id]; icon.alt = '';
    term.append(icon, document.createTextNode(relic.name));
    detail.textContent = relic.description; return [term, detail];
  }));
  setObjectiveView(false);
  ui.objectiveClose.textContent = match.lastAction ? '返回战场' : '进入战场';
  ui.objectiveOpen.setAttribute('aria-expanded', 'true');
  ui.objective.showModal();
  refreshMatch();
  ui.objective.querySelector('.objective-body').scrollTop = 0;
  // Reading starts at the heading; the action receives a focus ring only on keyboard navigation.
  ui.objectiveTitle.focus({ preventScroll: true });
}

function closeObjective() {
  ui.objective.close();
  ui.objectiveOpen.setAttribute('aria-expanded', 'false');
  objectiveReturnFocus?.focus({ preventScroll: true });
  if (!objectiveFromHome) { refreshMatch(); void announceTurn().then(runBotIfNeeded); }
}

function persist(state = match) {
  if (isAdventurePreview(state)) return adventurePreview.checkpoint(state).ok;
  if (!state || replacingPlayerSave) return false;
  if (isRoguelikeMatch(state)) {
    const outcome = roguelikeSession.checkpoint(state);
    if (state === match) {
      roguelikeSaveNotice = outcome.ok ? '' : `秘境未保存：${outcome.error}`;
      if (roguelikeSaveNotice) { ui.battleLog.textContent = roguelikeSaveNotice; if (state.phase !== 'over') showHint(roguelikeSaveNotice); }
    }
    return outcome.ok;
  }
  // Marker ownership may be lost after cancellation or a competing page.
  // Even malformed/unknown markers must never reach the permanent profile.
  if (Object.hasOwn(state, 'roguelike')) {
    if (state === match) { roguelikeSaveNotice = '秘境棋局归属已失效，请重新进入。'; ui.battleLog.textContent = roguelikeSaveNotice; }
    return false;
  }
  if (isRankedMatch(state)) {
    const outcome = rankedChallenge.checkpoint(state);
    if (state === match) {
      if (!outcome.ok) {
        rankedResultNotice = `挑战未保存：${outcome.error}`; ui.battleLog.textContent = rankedResultNotice;
        if (state.phase === 'over') clearHint(); else showHint(rankedResultNotice);
      } else if (rankedResultNotice.startsWith('挑战未保存：')) {
        rankedResultNotice = ''; clearHint();
      }
    }
    return outcome.ok;
  }
  if (rankedAttempts.has(state)) return false;
  if (state.mode === 'expedition') {
    const outcome = state.phase === 'over' && state.winner === 0 ? expedition.settle(state) : expedition.saveBattle(state);
    if (outcome.ok && state.phase === 'over' && state.winner === 0 && (!outcome.duplicate || lastSettlement?.runId !== state.runId)) lastSettlement = { runId: state.runId, ...outcome };
    if (!outcome.ok && match === state) { ui.battleLog.textContent = outcome.error; showHint(outcome.error); }
    return outcome.ok;
  }
  if (state.mode === 'challenge') {
    state.completedLevels = [...new Set([...state.completedLevels, ...campaign.completed,
      ...(state.phase === 'over' && state.winner === 0 ? [state.levelId] : [])])];
  }
  if (!saves.saveLocal(state)) {
    ui.battleLog.textContent = saves.localError?.message ?? '本地棋局未能保存。';
    showHint(ui.battleLog.textContent);
    return false;
  }
  const outcome = campaign.observe(state);
  if (outcome.firstClear) lastSettlement = { runId: state.runId, ...outcome };
  if (campaign.error) { ui.battleLog.textContent = campaign.error; showHint(campaign.error); return false; }
  playerCloud.notifyLocalChange();
  return true;
}

function enterMatch(restored = false) {
  roguelikeUI?.hide(); cancelRoguelikeRewardFx();
  drawController.cancel(); battleFlow.cancel(); announcedTurn = ""; pendingTurn = null; shownBossAnnounce = 0; shownEncounterAnnounce = 0; botRunToken += 1; botRunning = false; battleTips.setVisible(true);
  invalidateCampAds();
  cancelBattleAd();
  metagame.closeOverlays();
  expeditionUI?.hide();
  botFailure = ''; focusedEnemyOwner = 1;
  resetMovementInteraction();
  clearHint();
  ui.lobby.hidden = true;
  ui.match.hidden = false;
  ui.match.dataset.mode = match.mode;
  ui.match.dataset.roguelike = String(hasRoguelikeMarker());
  const backdrop = match.mode === 'challenge' ? getTrialBackground(match.levelId) : null;
  for (const [property, field] of [['--trial-background','background'],['--trial-middleground','middleground'],['--trial-foreground-left','foregroundLeft'],['--trial-foreground-right','foregroundRight']]) {
    if (backdrop) ui.match.style.setProperty(property, backdrop[field] ? `url("${backdrop[field]}")` : 'none');
    else ui.match.style.removeProperty(property);
  }
  closeMapOverview(false);
  updateMapNavigation();
  ui.matchSync.hidden = match.mode === 'expedition' || !saves.cloudAvailable;
  selectedCardIndex = null; cardFollowup = null;
  inspectedHandIndex = null;
  commandMode = false;
  hoveredUnitId = null;
  inspectedUnitId = null;
  cardPreviewPosition = null;
  ui.result.hidden = true;
  refreshMatch();
  if (isTacticalMatch(match)) {
    const general = findGeneral(match, 0);
    if (general) renderer.focusCell(general.x, general.y);
    drawVisibleOverview();
  }
  if (!restored) persist();
  showObjective();
  runBotIfNeeded();
}

async function startLevel(levelId = selectedLevelId) {
  if (sceneLoading.busy || isRoguelikeActive()) return;
  const capturedEpoch = matchEpoch;
  const levelIndex = LEVELS.findIndex((level) => level.id === levelId);
  if (levelIndex < 0) return;
  const completed = completedLevels();
  if (!isTrialUnlocked(levelId, completed)) return;
  // Expedition battles have their own save slot and are not replaced by a trial.
  const hasUnfinishedLocal = Boolean(saves.localSnapshot && saves.localSnapshot.phase !== 'over');
  if (hasUnfinishedLocal) {
    const localLabel = saves.localSnapshot?.mode === 'local-ai' ? '旧版对局存档' : '当前本地试炼';
    const confirmed = await askConfirmation(`进入新关卡会结束${localLabel}中的未完成战斗；已通关的关卡进度会保留。`, '进入关卡', { intent: 'replace-battle' });
    if (!confirmed) return;
  }
  if (sceneLoading.busy || capturedEpoch !== matchEpoch) return;
  const next = createChallengeMatch(levelId, [...completed]);
  await sceneLoading.run(() => {
    matchEpoch += 1;
    lastSettlement = null;
    selectedLevelId = levelId;
    match = next;
    trialError = '';
    enterMatch();
  }, { title: '准备战场', isCurrent: () => capturedEpoch === matchEpoch, battle: next });
}

async function resumeLocal() {
  if (sceneLoading.busy || isRoguelikeActive()) return;
  const capturedEpoch = matchEpoch;
  const snapshot = saves.localSnapshot && JSON.parse(JSON.stringify(saves.localSnapshot));
  const restored = snapshot ? restoreMatch(snapshot) : null;
  if (!restored) {
    ui.cloudStatus.textContent = saves.localError?.message ?? '没有可继续的本地棋局。';
    refreshSaveButtons();
    return;
  }
  await sceneLoading.run(() => {
    match = restored;
    matchEpoch += 1;
    lastSettlement = null;
    if (match.mode === 'challenge') selectedLevelId = match.levelId;
    campaign.observe(match);
    if (match.mode === 'challenge') match.completedLevels = [...completedLevels()];
    if (!campaign.error) playerCloud.notifyLocalChange();
    enterMatch(true);
  }, { title: '准备战场', isCurrent: () => capturedEpoch === matchEpoch, battle: restored });
}

function resumeCloud() { openPlayerCloud(); }

function returnToLobby({ requireSave = false, afterReturn = null } = {}) {
  const ranked = isRankedMatch(), rogue = hasRoguelikeMarker();
  if ((requireSave || ranked || rogue) && match && !persist()) { if (ranked || rogue) refreshMatch(); return; }
  drawController.cancel();
  battleFlow.cancel();
  botRunToken += 1;
  botRunning = false;
  // Freeze visible controls during the burn-in. Commit remains visual/state
  // cleanup only; the required save check above still runs synchronously.
  const leave = () => {
    finishReturnToLobby(requireSave, ranked, rogue);
    afterReturn?.();
  };
  return match ? changeScene(leave) : leave();
}

function finishReturnToLobby(requireSave, ranked, rogue) {
  battleTips.setVisible(false);
  hideTelegraphPopover();
  if (eventBanner) { eventBanner.classList.remove('visible'); eventBanner.hidden = true; }
  if (telegraphLocate) telegraphLocate.hidden = true;
  invalidateCampAds();
  commandPreview?.close();
  closeMapOverview(false);
  cancelBattleAd();
  matchEpoch += 1;
  ui.objective.close();
  resetMovementInteraction();
  if (match && !requireSave && !ranked && !rogue) persist();
  ui.match.hidden = true;
  if (isAdventurePreview()) {
    adventurePreview.leave(); match = null; releaseAdventurePreview();
    expeditionUI.page = "menu"; showExpeditionHome(); return;
  }
  if (rogue) {
    cancelRoguelikeRewardFx(); roguelikeSession.leave(); match = null;
    playerCloud.paused = true; ui.lobby.hidden = true; expeditionUI.hide(); roguelikeUI.show(); return;
  }
  if (ranked) {
    rankedChallenge.leave(); match = null; rankedSubmitBusy = false;
    playerCloud.paused = false;
    expeditionUI.closeChallengePreparation(); expeditionUI.page = 'menu';
    showExpeditionHome(); platformProgressUI.open('challenge'); return;
  }
  if (match?.mode === 'expedition') { expedition.selectHero(match.players[0].generalId); expeditionUI.page = 'menu'; showExpeditionHome(); return; }
  ui.lobby.hidden = true;
  selectedCardIndex = null; cardFollowup = null;
  inspectedHandIndex = null;
  commandMode = false;
  hoveredUnitId = null;
  inspectedUnitId = null;
  cardPreviewPosition = null;
  refreshLevelChoices();
  refreshSaveButtons();
  expeditionUI.page = 'trials';
  expeditionUI.pendingFocus = { action: 'trial', levelId: match?.levelId ?? selectedLevelId };
  showExpeditionHome();
}

function syncNow() { openPlayerCloud(); }

// Invalidate playback evidence before changing routes or replacing the profile.
function invalidateCampAds() {
  rewardPresentation.close();
  recruitmentUI?.invalidate();
  resourceRewardsUI?.invalidate();
}

function cancelBattleAd() {
  const session = adRewardSession;
  adRewardSession = null;
  if (!session) return;
  rewardedAd.cancel();
  if (!session.granted && !replacingPlayerSave) expedition.cancelDailyAd('gold', session.requestId);
}

function refreshAdReward() {
  const eligibleBattle = !isIndependentMatch() && match?.mode === 'expedition' && match.phase === 'over' && match.winner === 0;
  const offer = eligibleBattle ? expedition.dailyAdOffer('gold') : null;
  const session = adRewardSession?.runId === match?.runId ? adRewardSession : null;
  ui.resultAd.hidden = !eligibleBattle;
  ui.resultAd.disabled = Boolean(session?.busy || (!offer?.eligible && !session?.completed));
  ui.resultAd.textContent = session?.busy ? '广告播放中…' : session?.completed && !session.granted
    ? '重试保存奖励' : offer?.eligible ? `看广告，再领${offer.min}～${offer.max}金币` : offer?.claimed ? '今日金币已领取' : '暂时无法领取';
  ui.resultAdStatus.textContent = session?.message || (!offer?.eligible && !offer?.claimed ? offer?.reason : '') || '';
  ui.resultAdStatus.hidden = !eligibleBattle || !ui.resultAdStatus.textContent;
}

async function claimBattleAdReward() {
  if (ui.result.hidden || ui.match.hidden || adRewardSession?.busy || replacingPlayerSave) return;
  if (isIndependentMatch() || match?.mode !== 'expedition' || match.phase !== 'over' || match.winner !== 0) return;
  if (!expedition.dailyAdOffer('gold').eligible && !adRewardSession?.completed) return;
  const target = match, epoch = matchEpoch;
  let session = adRewardSession;
  if (!session || session.runId !== target.runId || !session.completed) {
    session = { runId: target.runId, requestId: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, busy: false, completed: false, granted: false, message: '' };
    adRewardSession = session;
  }
  const valid = () => adRewardSession === session && match === target && matchEpoch === epoch
    && !isIndependentMatch(target) && target.mode === 'expedition' && target.phase === 'over' && target.winner === 0
    && !ui.match.hidden && !ui.result.hidden && !replacingPlayerSave && !playerCloud.state.blocked;
  const begin = expedition.beginDailyAd('gold', session.requestId);
  if (!begin.ok) { session.message = begin.error; refreshAdReward(); return; }
  session.busy = true;
  session.message = '';
  refreshAdReward();
  try {
    if (!session.completed) {
      const result = await rewardedAd.show({ isContextValid: valid });
      if (!valid()) return;
      if (result.status !== 'completed') {
        const cancelled = expedition.cancelDailyAd('gold', session.requestId);
        session.message = cancelled.ok ? (result.message || '未完整观看，未领取额外奖励。') : cancelled.error;
        return;
      }
      // Keep completion evidence in this session if the atomic save needs retrying.
      session.completed = true;
    }
    if (!valid()) return;
    const reward = expedition.completeDailyAd('gold', session.requestId);
    session.granted = reward.ok;
    session.message = reward.ok ? `已获得 ${reward.amount} 金币` : `奖励尚未保存：${reward.error}`;
    if (reward.ok && !reward.duplicate) rewardPresentation.show({ kind:'gold', amount:reward.amount, requestId:session.requestId });
  } catch (error) {
    if (valid()) session.message = `广告未完成：${error?.message || '请稍后再试'}`;
    if (!session.completed && !replacingPlayerSave) expedition.cancelDailyAd('gold', session.requestId);
  } finally {
    session.busy = false;
    if (adRewardSession === session && match === target && matchEpoch === epoch && !ui.match.hidden) refreshMatch();
  }
}

function cardButton(card, index) {
  if (match.mode === 'expedition' && card.type === 'unit') {
    const bonus = match.unitGrowth?.[card.id] ?? trainingBonus(card.id, match.training[card.id]);
    card = { ...card, attack:card.attack+bonus.attack, health:card.health+bonus.health,
      description:card.description.replace(/^\d+\s*\/\s*\d+[。.]?\s*/, '') };
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.faction=String(card.faction??0);
  refreshHandCardState(button, card, index);
  const attackRange = cardAttackRange(card);
  const rangeLabel = attackRange === null ? '' : Number.isFinite(attackRange) ? `，射程${attackRange}格` : '，无限射程';
  button.setAttribute('aria-label', `${card.name}, 法力 ${card.cost}${card.attack === undefined ? '' : `, ${card.attack} 攻击, ${card.health} 生命`}${rangeLabel}. ${card.description}`);
  button.title = card.description;

  const face = createGameCard(card, { drawArt:(canvas,id) => renderer.drawCardArt(canvas,id) });
  face.setAttribute('aria-hidden','true');
  const rarity = getCardRarity(card.id);
  if (rarity) {
    const gem = document.createElement('span'); gem.className = 'battle-card-rarity';
    gem.style.backgroundImage = `url('./assets/ui/rarity/${rarity.key === 'basic' ? 'common' : rarity.key}.png')`;
    gem.title = rarity.label; face.append(gem);
  }
  if (hasRoguelikeMarker()) {
    const rank = match.roguelike.upgrades[card.id] ?? 0;
    if (rank) {
      const level = document.createElement('span'); level.className = 'battle-card-level';
      level.textContent = `强化 ${rank}`; level.setAttribute('aria-label', `本局强化${rank}阶`); face.append(level);
    }
  } else if (match.mode === 'expedition' && !isRankedMatch()) {
    const rank = card.type === 'spell' ? match.loadout?.spellTraining?.[card.id] ?? 0 : match.training?.[card.id] ?? 0;
    const level = document.createElement('span'); level.className = 'battle-card-level';
    level.textContent = `Lv.${rank}`; face.append(level);
  }
  button.append(face);
  const replacement = document.createElement('span'); replacement.className = 'mulligan-mark'; replacement.textContent = '待换'; replacement.setAttribute('aria-hidden', 'true'); button.append(replacement);
  if (match.campaignSupply) {
    const stock = document.createElement('span'); stock.className = 'supply-count';
    stock.textContent = `余${match.campaignSupply.remaining[index]}`;
    button.append(stock);
    refreshHandCardState(button, card, index);
  }
  button.addEventListener('click', event => { if (!event.detail) { if (match?.phase === 'mulligan') onHandCard(index); else inspectHandCard(index); } });
  return button;
}

// Card art/content only changes with the hand or its training. Selection and turn locks do not rebuild canvases.
function refreshHandCardState(button, card, index) {
  const isMulligan = match.phase === 'mulligan';
  const attackRange = cardAttackRange(card);
  const rangeLabel = attackRange === null ? '' : Number.isFinite(attackRange) ? `，射程${attackRange}格` : '，无限射程';
  const playable = activeTurn() && match.players[0].mana >= card.cost && canUseHandCard(match, index);
  button.className = `hand-card${card.type === 'spell' ? ' spell' : ''}${inspectedHandIndex === index ? ' selected' : ''}${!playable && !isMulligan ? ' unplayable' : ''}${isMulligan && match.mulligan.includes(index) ? ' replacing' : ''}`;
  button.setAttribute('aria-pressed', String(isMulligan ? match.mulligan.includes(index) : inspectedHandIndex === index));
  button.removeAttribute('aria-describedby');
  if (isMulligan) button.setAttribute('aria-label', `${card.name}，${card.cost}法力${rangeLabel}，${match.mulligan.includes(index) ? '已选待换，再点取消' : '点击选择起手换牌'}。${card.description}`);
  button.disabled = false;
  button.setAttribute('aria-disabled', 'false');
  if (match.campaignSupply) {
    const remaining = match.campaignSupply.remaining[index];
    const stock = button.querySelector('.supply-count');
    if (stock) stock.textContent = remaining ? `余${remaining}` : '用尽';
    button.classList.toggle('supply-empty', remaining === 0);
    button.setAttribute('aria-label', `${card.name}，${card.cost}法力${rangeLabel}，本场剩余${remaining}次。${card.description}`);
  }
}
function setPortraitSource(image, source) {
  if (image.getAttribute('src') !== source) image.src = source;
}

function cardTargetInstruction(card) {
  if (cardFollowup) return cardFollowup.type === 'unit' ? '拖出同张牌，选择高亮目标；拖回红区取消' : '拖出同张牌，选择高亮格子；拖回红区取消';
  if (match.campaignSupply && !canUseHandCard(match, match.players[0].hand.indexOf(card.id))) return '本局使用次数已用尽，补给可恢复次数';
  if (match.players[0].mana < card.cost) return `法力不足：需要${card.cost}点，当前${match.players[0].mana}点`;
  if (isUntargetedSpell(card)) return '拖到战场松手施放，拖回红区取消';
  if (card.target === 'areaCell') return '拖到高亮区域松手施放';
  if (['cell', 'occupiedCell'].includes(card.target)) return spellPositions(match, card, 0).length ? card.target === 'occupiedCell' ? '将指示线指向高亮格子驱散；敌军受伤害' : '将指示线指向高亮召唤格' : '没有合法目标格';
  if (card.type === 'unit') {
    return summonPositions(match, 0, card.id).length
      ? card.airdrop ? '空投：拖到任意高亮空格松手召唤' : '拖到友军周围的高亮空格松手召唤'
      : '没有空闲的合法召唤格';
  }
  // Legal targets follow the current board, including the general's position after moving.
  if (!spellTargets(match, card, 0).length) {
    return ({
      roar: '主将周围一格内没有友方随从',
      heal: '场上没有受伤的单位',
      strike: '场上没有可指定的随从',
      bond: '场上没有可指定的随从'
    })[card.effect] ?? '当前没有合法目标';
  }
  return ({
    roar: '将指示线指向主将周围一格内的友方随从',
    heal: '将指示线指向高亮的受伤单位',
    strike: '将指示线指向高亮的随从',
    bond: '将指示线指向高亮的随从'
  })[card.effect] ?? '将指示线指向高亮目标，松手施放';
}

function refreshDrawControls() {
  const isDraw = [6, 7].includes(match.schemaVersion), mulligan = match.phase === 'mulligan', player = match.players[0];
  $('draw-hand-controls').hidden = Boolean(cardFollowup) || !isDraw || match.phase === 'over' || (!mulligan && (inspectedHandIndex === null || !activeTurn()));
  if (!isDraw) return;
  ui.drawStatus.hidden = true;
  ui.replaceCard.hidden = mulligan;
  ui.replaceCard.disabled = mulligan || inspectedHandIndex === null || !activeTurn() || !canReplaceHandCard(match, inspectedHandIndex, 0);
  const used = !mulligan && player.hand.length > 0 && player.deck.length > 0 && activeTurn() && player.hand.every((_, index) => !canReplaceHandCard(match, index, 0));
  ui.drawStatus.textContent = mulligan ? `选 ${match.mulligan.length}/2 张待换，确认后才能行动` : !player.deck.length ? '牌库已空，抽牌会使主将受到2点伤害' : !activeTurn() ? `牌库 ${player.deck.length} · 等待己方回合` : used ? `本回合已换牌 · 牌库 ${player.deck.length}` : `每回合换1 · 牌库 ${player.deck.length}`;
  ui.replaceCard.textContent = used ? '本回合已换' : !player.deck.length ? '无法换牌' : inspectedHandIndex === null ? '先选手牌' : '换选中牌';
}

function refreshMatch() {
  battleHistory.sync();
  $('inspect-followup-skip').hidden = !cardFollowup?.deployment || !cardFollowup.optional;
  $('inspect-followup-skip').disabled = !activeTurn();
  boardInspect?.invalidate();
  handDrag?.invalidate();
  if (!match) return;
  const focusedHandIndex = [...ui.hand.children].indexOf(document.activeElement);
  const human = match.players[0], enemyId = displayedEnemy(), bot = match.players[enemyId];
  const challenge = match.mode === 'challenge';
  const isExpedition = match.mode === 'expedition';
  const ranked = isRankedMatch();
  const rogue = hasRoguelikeMarker();
  const tactical = isTacticalMatch(match);
  const level = rogue ? match.roguelikeTemplate ?? getLevel(match.levelId) : challenge || isExpedition ? getLevel(match.levelId) : LEVELS[0];
  const isMulligan = match.phase === 'mulligan';
  const encounterNote = adventureAnnouncement(match) ?? encounterAnnouncement(match);
  if (encounterNote && encounterNote.serial !== shownEncounterAnnounce) { shownEncounterAnnounce = encounterNote.serial; if (!isMulligan) showBattleEventBanner(encounterNote.text); }
  const bossNote = encounterNote ? null : match.boss?.announce;
  if (bossNote && bossNote.serial !== shownBossAnnounce) { shownBossAnnounce = bossNote.serial; if (!isMulligan) showBattleEventBanner(bossNote.text); }
  const isOver = match.phase === 'over';
  const isHumanTurn = activeTurn();
  const myGeneral = findGeneral(match, 0);

  ui.levelKicker.textContent = challenge ? `战术试炼 · ${match.turnLimit} 回合` : '旧版演武';
  ui.levelTitle.textContent = challenge ? level.title : '本地对局';
  ui.levelGoal.textContent = challenge ? level.goal : '击败敌方主将';
  if (isExpedition) {
    ui.levelKicker.textContent = rogue ? `秘境 ${match.roguelike.stage}/6 · 难度${match.roguelike.difficulty}` : ranked ? '远征挑战' : `远征 · ${boardOf(match).columns} × ${boardOf(match).rows}`;
    ui.levelTitle.textContent = level.title;
    ui.levelGoal.textContent = objectiveText(match);
  }
  ui.turn.textContent = isMulligan ? '起手准备' : challenge ? `第 ${Math.max(match.round, 1)} / ${match.turnLimit} 回合` : `第 ${Math.max(match.round, 1)} 回合`;
  ui.phase.textContent = movementPlayback ? '移动中' : actionPlayback ? ({ summon: '召唤中', attack: '攻击中', spell: '施法中', bbs: '施法中' })[match.lastAction?.kind] ?? '行动中' : isMulligan ? '选择替换手牌' : match.phase === 'ai' ? `${match.players[match.currentPlayer].name}行动` : isOver ? (match.winner === 0 ? '试炼完成' : '试炼失败') : '你的回合';
  if (tactical && !movementPlayback && !actionPlayback) ui.phase.textContent = isMulligan ? `起手换牌 ${match.mulligan.length}/2` : isOver ? (match.winner === 0 ? challenge ? '试炼完成' : '远征获胜' : '战斗失利') : match.currentPlayer === 0 ? '你的回合' : `${match.players[match.currentPlayer].name}行动`;
  if (isExpedition) ui.turn.textContent = isMulligan ? '起手准备' : `第 ${match.round} / ${match.turnLimit} 回合`;
  const manaCapacity = tactical ? Math.min(9, human.maxMana + Object.values(match.outposts).filter(owner=>owner===0).length) : human.maxMana;
  ui.mana.textContent = `${human.mana} / ${Math.max(manaCapacity,human.mana)}`;
  const orbCount = Math.min(9, Math.max(manaCapacity, human.mana));
  if (ui.manaOrbs.children.length !== orbCount) {
    ui.manaOrbs.replaceChildren(...Array.from({ length: orbCount }, () => document.createElement('i')));
  }
  [...ui.manaOrbs.children].forEach((orb, index) => orb.classList.toggle('filled', index < human.mana));
  refreshVisibleHealth(match.units);
  ui.playerDeck.textContent = String(match.campaignSupply ? match.campaignSupply.resupply : human.deck.length);
  ui.playerDeck.parentElement.title = match.campaignSupply ? '抽牌效果消耗1补给点，恢复一张牌1次使用次数。' : [6, 7].includes(match.schemaVersion) ? '牌库为空后，每次抽牌使主将受到2点伤害。满手时新抽到的牌会被弃掉。' : '剩余牌库';
  ui.playerDeck.parentElement.querySelector('img').alt = match.campaignSupply ? '补给' : '牌库';
  ui.enemyDeck.textContent = String(bot.deck.length);
  const enemyPanel = document.querySelector('.general-enemy');
  enemyPanel.dataset.enemyOwner = String(enemyId);
  enemyPanel.querySelector('.general-name').textContent = match.boss?.owner === enemyId ? bot.name : tactical && enemyId === 2 ? `紫方 · ${bot.name}` : bot.name;
  setBattlePortrait(enemyPanel.querySelector('.portrait-frame img'), bot.generalId);
  const playerPanel = document.querySelector('.general-player');
  playerPanel.querySelector('.general-name').textContent = getCard(human.generalId).name;
  setPortraitSource(playerPanel.querySelector('.portrait-frame img'), heroPortrait(human.generalId));
  setPortraitSource(ui.objective.querySelector('.objective-heading img'), heroPortrait(human.generalId));
  ui.endTurn.textContent = isMulligan ? '确认起手' : '结束回合';
  ui.endTurn.hidden = isMulligan;
  ui.endTurn.disabled = battleFlow.busy || drawController.busy || !(isMulligan || isHumanTurn);
  const showEndTurnHint = isHumanTurn && !ui.match.hidden && !ui.objective.open
    && !cardFollowup && !moveGesture?.dragging && !hasAvailablePlayerAction(match);
  $('end-turn-hint').hidden = !showEndTurnHint;
  ui.endTurn.parentElement.classList.toggle('has-end-turn-hint', showEndTurnHint);
  if (botFailure && match.phase === 'ai') { ui.endTurn.disabled = false; ui.endTurn.textContent = '继续敌军行动'; }
  ui.objectiveOpen.disabled = battleFlow.busy || drawController.busy || movementPlayback || actionPlayback || isOver || match.phase === 'ai';
  ui.objectiveOpen.textContent = '本局目标';
  ui.bbs.hidden = isMulligan || isOver;
  const command = battleCommandTargets(match, 0);
  const hero = getHero(human.generalId);
  ui.bbs.disabled = battleFlow.busy || drawController.busy || movementPlayback || actionPlayback || ui.objective.open;
  const bbsReady = isHumanTurn && command.available && !ui.bbs.disabled;
  ui.bbs.classList.toggle('is-unavailable', !isHumanTurn || !command.available);
  ui.bbs.dataset.targetKind = hero?.target === 'self' ? 'self' : 'target';
  $('bbs-name').textContent = hero?.activeName ?? '战术指令';
  drawCommandIcon($('bbs-icon'), commandIcons[human.generalId] ?? 'f1_roar', { active: bbsReady, aiming: commandMode });
  ui.bbs.setAttribute('aria-label', `${hero?.activeName ?? '战术指令'}，${hero?.target === 'self' ? '点击使用，长按查看' : '点击查看，拖动使用，回车选择目标'}`);
  setPortraitSource($('focus-general').querySelector('img'), hero?.portrait ?? './assets/generals/general_portrait_image_f1.png');
  ui.bbs.setAttribute('aria-pressed', String(commandMode));
  ui.bbs.title = hero?.target === 'self' ? '点击使用 · 长按查看' : '点击查看 · 拖动使用';
  commandPreview?.sync();
  const handKey = human.hand.map((id) => `${id}:${isExpedition ? match.training[id] ?? 0 : 0}`).join('|');
  if (handPresentationMatch !== match || handPresentationKey !== handKey) {
    ui.hand.replaceChildren(...human.hand.map((id, index) => {
      const card = getBattleCard(match, id);
      return card ? cardButton(card, index) : document.createElement('span');
    }));
    handPresentationMatch = match;
    handPresentationKey = handKey;
  } else {
    human.hand.forEach((id, index) => { const card = getBattleCard(match, id); if (card) refreshHandCardState(ui.hand.children[index], card, index); });
  }
  drawController.applyHand();
  ui.hand.dataset.supplyMode = String(Boolean(match.campaignSupply));
  ui.hand.dataset.drawTiming = match.contentVersion === 'campaign-2026-10-15-v4' ? 'start' : 'end';
  ui.hand.dataset.drawMode = String([6, 7].includes(match.schemaVersion));
  ui.hand.dataset.mulliganMode = String(isMulligan);
  ui.hand.dataset.mulliganCount = String(match.mulligan.length);
  ui.hand.dataset.supplyRemaining = String(match.campaignSupply?.remaining.reduce((a,b) => a+b, 0) ?? 0);
  handLayout.refresh();
  battleFlow.sync(match, ui.objective.open);
  [...ui.match.children].forEach(node => { if (!node.classList.contains('opening-hand') && !node.classList.contains('turn-toast') && node !== ui.objective && node.id !== 'battle-history') node.inert = battleFlow.busy || drawController.busy || (isMulligan && !ui.objective.open); });
  battleTips.setContext(cardFollowup ? cardFollowup.type === 'unit' ? '选择一名高亮单位' : '选择高亮格子' : null);
  battleTips.setVisible(Boolean(cardFollowup) && !ui.match.hidden && !ui.objective.open && !isMulligan && !isOver && !battleFlow.busy && !drawController.busy);
  refreshDrawControls();
  syncHandOverflow();
  if (telegraphLocate) {
    const off = isHumanTurn && !ui.objective.open && !isMulligan && !isOver ? renderer.getOffscreenTelegraph(match) : null;
    telegraphLocate.hidden = !off;
  }
  const focusedCard = ui.hand.children[focusedHandIndex];
  if (focusedCard && !focusedCard.disabled) focusedCard.focus({ preventScroll: true });
  ui.instruction.textContent = isMulligan
    ? ''
    : movementPlayback || actionPlayback ? '' : commandMode ? (command.type === 'cell' ? '选择召唤格' : '选择高亮目标')
      : inspectedHandIndex !== null ? cardTargetInstruction(getBattleCard(match, human.hand[inspectedHandIndex])) : '';
  const selectedUnit = match.units.find((unit) => unit.unitId === match.selectedUnitId);
  ui.selectedUnit.textContent = selectedUnit ? getCard(selectedUnit.cardId)?.name ?? '' : '';
  ui.battleLog.textContent = actionPlayback && isOver ? '正在完成最后一击…' : match.lastAction ? match.log.at(-1) ?? '' : '';
  if (rogue && (roguelikeSaveNotice || roguelikeSession.error)) ui.battleLog.textContent = roguelikeSaveNotice || `秘境未保存：${roguelikeSession.error}`;
  else if (ranked && rankedChallenge.error) ui.battleLog.textContent = `挑战未保存：${rankedChallenge.error}`;
  else if (isExpedition && !isIndependentMatch() && expedition.error) ui.battleLog.textContent = expedition.error;
  if (botFailure) ui.battleLog.textContent = '敌军行动中断，可点击「继续敌军行动」恢复。';
  const resultWasVisible = !ui.result.hidden;
  ui.result.hidden = !isOver || actionPlayback;
  rankedSubmit.hidden = rankedStatus.hidden = !ranked || !isOver;
  if (previewSwitch) previewSwitch.hidden = !isAdventurePreview() || !isOver;
  ui.playAgain.hidden = rogue;
  if (isOver) {
    ui.resultTitle.textContent = match.winner === 0 ? '胜利' : '战败';
    ui.resultCopy.textContent = challenge
      ? match.winner === 0 ? level.lesson?.takeaway ?? level.solution : `${match.resultReason === 'turn-limit' ? '超过了回合限制。' : match.resultReason === 'general-defeated' ? '己方主将已倒下。' : '本次未完成目标。'}`
      : match.winner === 0 ? '敌方主将已被击败。' : '阿杰农已被击败。';
    const next = challenge ? nextTrialLevel(match.levelId) : null;
    ui.nextLevel.hidden = !challenge || match.winner !== 0 || !next;
    ui.resultCopy.hidden = challenge && match.winner === 0;
    ui.resultReward.hidden = challenge && !campaign.error;
    ui.resultReward.textContent = challenge && campaign.error ? '进度保存失败，请稍后重试。' : '';
    const group = challenge ? TRIAL_GROUPS.find(item => item.id === level.group) : null;
    const groupLevels = challenge ? LEVELS.filter(item => item.group === level.group) : [];
    ui.resultProgress.textContent = challenge ? `${group?.title ?? '战术试炼'}　${groupLevels.filter(item => completedLevels().has(item.id)).length} / ${groupLevels.length}关` : '';
    ui.resultProgress.hidden = !challenge;
    $('trial-result-guide').hidden = !challenge || match.winner === 0;
    if (!resultWasVisible) $('trial-result-guide').open = false;
    $('trial-result-solution').textContent = challenge ? level.solution : '';
    ui.nextLevel.textContent = '下一关';
    if (isAdventurePreview()) {
      ui.resultTitle.textContent = match.winner === 0 ? '测试胜利' : '测试结束';
      ui.resultCopy.hidden = false; ui.resultCopy.textContent = '测试进度仅本次有效，不计奖励。';
      ui.resultReward.hidden = true; ui.resultProgress.hidden = true; ui.nextLevel.hidden = true;
      ui.backToLobby.textContent = '返回主菜单';
    } else if (rogue) {
      const savingError = roguelikeSaveNotice || roguelikeSession.error;
      const finishedRun = ['won', 'lost'].includes(roguelikeSession.record.run?.phase);
      ui.resultTitle.textContent = match.winner === 0 ? finishedRun ? '秘境通关' : '胜利' : '远征结束';
      ui.resultCopy.hidden = !savingError;
      ui.resultCopy.textContent = savingError ? `${savingError} 点击下方按钮重试。` : '';
      ui.resultReward.hidden = true; ui.resultProgress.hidden = true; ui.nextLevel.hidden = true;
      ui.backToLobby.textContent = savingError ? '重试保存并返回' : finishedRun ? '查看结果' : '领取奖励';
    } else if (ranked) {
      const outcome = rankedChallenge.result(match);
      ui.resultTitle.textContent = match.winner === 0 ? '挑战完成' : '挑战失败';
      ui.resultCopy.hidden = false;
      ui.resultCopy.textContent = outcome
        ? `${outcome.round} 回合 · 战损 ${outcome.deaths} · 主将生命 ${outcome.health}`
        : '成绩尚未保存，请重试保存。';
      ui.resultReward.hidden = false;
      ui.resultReward.textContent = outcome?.won ? `${outcome.score} 分` : '本次未通关';
      ui.resultReward.removeAttribute('data-reward-status');
      ui.resultProgress.hidden = true; ui.nextLevel.hidden = true;
      ui.backToLobby.textContent = '返回挑战';
      rankedSubmit.disabled = rankedSubmitBusy;
      rankedSubmit.textContent = rankedChallenge.error ? '重试保存成绩' : rankedSubmitBusy ? '提交中…' : '提交成绩';
      rankedSubmit.hidden = match.winner !== 0;
      rankedStatus.textContent = rankedChallenge.error ? `挑战未保存：${rankedChallenge.error}` : rankedResultNotice;
      rankedStatus.hidden = !rankedStatus.textContent;
    } else if (isExpedition) {
      const index = EXPEDITION_LEVELS.findIndex(item => item.id === match.levelId);
      const payout = lastSettlement?.runId === match.runId ? lastSettlement : null;
      const reason = ({'enemies-eliminated':'敌方主将已被击败。','survived':'已完成坚守。','survived-rounds':'已完成坚守。','general-defeated':'己方主将已倒下。','player-defeated':'己方主将已倒下。','turn-limit':'未能在回合限制内完成目标。'})[match.resultReason];
      ui.resultCopy.textContent = match.winner === 0 ? (reason || '已完成目标。') : `${reason || '本次战斗失利。'} ${level.hint}`;
      renderBattleRewardSummary(ui.resultReward, { match, payout, profile: expedition.state, error: expedition.error },
        (canvas, id) => renderer.drawCardArt(canvas, id));
      const factionId = getHero(match.players[0].generalId).faction;
      const progress = expedition.getFactionProgress(factionId);
      const factionName = getFaction(factionId).name;
      if (match.winner === 0 && progress.completed.length === EXPEDITION_LEVELS.length) ui.resultCopy.textContent = `${factionName}远征已全部完成。`;
      ui.resultCopy.hidden = match.winner === 0 && progress.completed.length !== EXPEDITION_LEVELS.length;
      ui.nextLevel.hidden = match.winner !== 0 || !EXPEDITION_LEVELS[index + 1] || Boolean(expedition.error);
      ui.backToLobby.textContent = progress.completed.length === EXPEDITION_LEVELS.length ? '选择其他阵营' : '返回主菜单';
    } else ui.backToLobby.textContent = challenge ? '返回试炼' : '返回章节';
    ui.playAgain.textContent = ranked ? '重新挑战' : match.winner === 0 ? '重玩本关' : isExpedition ? '重新出征' : '重新试炼';
    refreshAdReward();
    if (!ui.result.hidden && !resultWasVisible) (rogue ? ui.backToLobby : ranked && !rankedSubmit.hidden ? rankedSubmit : ui.nextLevel.hidden ? ui.playAgain : ui.nextLevel).focus();
  }
  $('result-collection').hidden = isAdventurePreview() || ranked || rogue || !isOver || !isExpedition || match.winner === 0;
  $('result-prep').hidden = isAdventurePreview() || ranked || rogue || !isOver || !isExpedition || match.winner === 0;
  refreshPlatformResultFeedback();
  drawBoard();
  updateMapNavigation();
  if (tactical) {
    drawVisibleOverview();
    $('faction-status').textContent = match.players.map((player) => `${['蓝','红','紫'][player.id]}方 ${findGeneral(match,player.id)?.health ?? 0} 生命`).join('　');
  }
  refreshSaveButtons();
}

function cardHint(card) {
  const mana = match.players[0].mana;
  return mana < card.cost ? `法力不足 · 需要 ${card.cost}，当前 ${mana}` : `${card.name}：${cardTargetInstruction(card)}。`;
}

function closeInspect() {
  closeHeroEffectDialog({restoreFocus:false});
  stopInspectArt();
  inspectOpen = false;
  inspectHandSourceIndex = inspectHandCardId = null;
  inspectedUnitId = null;
  refreshUnitInspect();
}
function inspectHandCard(index) {
  adventureControls?.cancel(false);
  if (!match || battleFlow.busy || drawController.busy || ui.match.hidden || !getBattleCard(match, match.players[0].hand[index])) return;
  clearHint();
  selectedCardIndex = null; inspectedHandIndex = index; cardFollowup = null; commandMode = false; commandPreview?.close();
  hoveredUnitId = null;
  inspectHandSourceIndex = index;
  inspectHandCardId = match.players[0].hand[index];
  inspectedUnitId = null;
  inspectOpen = true;
  refreshMatch();
}
function onHandCard(index) {
  closeInspect();
  cardFollowup = null;
  commandPreview?.close();
  if (!match) return;
  if (match.phase === 'mulligan') {
    toggleMulligan(match, index);
    persist();
    refreshMatch();
    return;
  }
  if (!activeTurn()) return;
  const card = getBattleCard(match, match.players[0].hand[index]);
  if (!card) return;
  cardPreviewPosition = null;
  if (inspectedHandIndex === index) {
    selectedCardIndex = inspectedHandIndex = null; cardFollowup = null;
    clearHint();
    refreshMatch();
    return;
  }
  commandMode = false;
  hoveredUnitId = inspectedUnitId = null;
  match.selectedUnitId = null;
  inspectedHandIndex = index;
  selectedCardIndex = null;
  clearHint();
  refreshMatch();
}

// Every release is checked against the visible battlefield, never a HUD overlay.
function handCancelBoundary() { const cards = [...ui.hand.children]; return cards.length ? Math.min(...cards.map(card => card.getBoundingClientRect().top)) : ui.hand.getBoundingClientRect().bottom - 80; }
function handDropPosition(event) {
  if (event.clientY >= handCancelBoundary()) return null;
  const hit = document.elementFromPoint(event.clientX, event.clientY);
  if (!hit || !(hit === ui.board || hit.closest('.board-wrap')) || hit.closest('button, .general-panel, .unit-inspect, .hand-zone')) return null;
  return renderer.positionFromPointer(event, cardPointerOptions());
}
function handDropValid(event,index=selectedCardIndex) {
  if (!activeTurn()) return false;
  const position=handDropPosition(event); if (!position) return false;
  const card=getBattleCard(match,match.players[0].hand[index]); if (!card) return false;
  const target=occupiedUnit(match,position.x,position.y);
  if (cardFollowup?.type === 'cell') return cardFollowup.cells.some(c=>c.x===position.x&&c.y===position.y);
  if (cardFollowup) return Boolean(target && cardFollowup.unitIds.includes(target.unitId));
  if (card.type === 'unit') return summonPositions(match,0,card.id).some(c=>c.x===position.x&&c.y===position.y);
  if (isUntargetedSpell(card)) return true;
  if (['cell','occupiedCell','areaCell'].includes(card.target)) return spellPositions(match,card,0).some(c=>c.x===position.x&&c.y===position.y);
  return Boolean(target && spellTargets(match,card,0).some(u=>u.unitId===target.unitId));
}
function handUsesTargetLine() {
  if (cardFollowup) return true;
  const card = getBattleCard(match, match?.players[0].hand[selectedCardIndex]);
  return card?.type === 'unit' || (card?.type === 'spell' && !isUntargetedSpell(card));
}
const handDrag = createHandDrag(ui.hand, {
  token: () => `${matchEpoch}:${match?.phase}:${match?.currentPlayer}:${match?.players[0].hand.join(',')}:${match?.players[0].mana}:${ui.match.hidden}:${ui.objective.open}:${Boolean(actionPlayback || movementPlayback)}`,
  boundary: handCancelBoundary,
  tap(index) { if (match?.phase === 'mulligan') onHandCard(index); else inspectHandCard(index); },
  inspect: inspectHandCard,
  ready:handDropValid,
  targeted:handUsesTargetLine,
  begin(index) {
    adventureControls?.cancel(false);
    closeInspect();
    if (!activeTurn()) return false;
    const card = getBattleCard(match, match.players[0].hand[index]);
    if (!card || match.players[0].mana < card.cost || !canUseHandCard(match,index)) return false;
    if (selectedCardIndex !== index || !cardFollowup) cardFollowup = null;
    selectedCardIndex = inspectedHandIndex = index;
    commandPreview?.close(); commandMode = false; inspectedUnitId = hoveredUnitId = null; match.selectedUnitId = null;
    ui.hand.dataset.dragging = 'true';
    clearHint();
    drawBoard(); return true;
  },
  preview(event,cancelled) { handDragPointer = handUsesTargetLine() ? { x:event.clientX, y:event.clientY, cancelled } : null; cardPreviewPosition = cancelled ? null : handDropPosition(event); drawBoard(); },
  cancel() { delete ui.hand.dataset.dragging; handDragPointer = null; selectedCardIndex = inspectedHandIndex = null; cardFollowup = null; cardPreviewPosition = null; refreshMatch(); },
  drop(event,index) {
    delete ui.hand.dataset.dragging; handDragPointer = null;
    if (!activeTurn() || !handDropPosition(event)) { this.cancel(); return; }
    const card = getBattleCard(match,match.players[0].hand[index]);
    const valid=handDropValid(event,index);
    if (!valid) { this.cancel(); return; }
    if (isUntargetedSpell(card)) void executeCombatAction(() => castSpell(match,index));
    else onBoardInput(event);
    cardPreviewPosition = null;
    // Invalid primary drops cancel without spending; a valid staged drop retains its prompt.
    if (!cardFollowup && match.players[0].hand[index] === card?.id && !actionPlayback) this.cancel();
    else refreshMatch();
  }
});

function onBoardInput(event) {
  if (!match || !activeTurn()) return;
  if (adventureControls?.active) { adventureControls.aimAt(event, true); return; }
  if (selectedCardIndex === null) inspectedHandIndex = null;
  const selectedCard = selectedCardIndex === null ? null : getBattleCard(match, match.players[0].hand[selectedCardIndex]);
  const deploying = cardFollowup ? cardFollowup.type === 'cell' : selectedCard?.type === 'unit' || ['cell', 'occupiedCell', 'areaCell'].includes(selectedCard?.target) || commandMode && battleCommandTargets(match, 0).type === 'cell';
  const position = renderer.positionFromPointer(event, cardPointerOptions(!deploying));
  if (!position) {
    closeInspect();
    if (selectedCardIndex === null && !commandMode) { match.selectedUnitId = null; hoveredUnitId = null; clearHint(); }
    drawBoard(); return;
  }
  const target = occupiedUnit(match, position.x, position.y);

  if (selectedCardIndex !== null) {
    const card = getBattleCard(match, match.players[0].hand[selectedCardIndex]);
    if (!card) { selectedCardIndex = inspectedHandIndex = null; cardFollowup = null; refreshMatch(); return; }
    if (cardFollowup) {
      const pending = cardFollowup;
      const valid = pending.type === 'cell' ? pending.cells.some(cell => cell.x === position.x && cell.y === position.y) : target && pending.unitIds.includes(target.unitId);
      if (!valid) { showHint(cardTargetInstruction(card)); return; }
      const index = selectedCardIndex;
      if (pending.deployment) {
        if (pending.type === 'unit') {
          const next = battleRules.getOpeningFollowup(match, card.id, pending.deployment, 0, target.unitId);
          if (next?.type === 'cell' && next.cells?.length) {
            cardFollowup = { ...next, deployment: pending.deployment, primaryId: target.unitId };
            clearHint(); refreshMatch(); return;
          }
        }
        const openingTarget = pending.type === 'unit' ? {unitId:target.unitId}
          : pending.primaryId != null ? {unitId:pending.primaryId,cell:position} : position;
        void executeCombatAction(() => playCard(match, index, pending.deployment.x, pending.deployment.y, 0, openingTarget), '目标已变化，请重新选择。');
      }
      else void executeCombatAction(() => castSpell(match, index, pending.type === 'cell' ? { unitId: pending.primaryId, cell: position } : { unitIds: [pending.primaryId, target.unitId] }, 0), '目标已变化，请重新选择。');
      return;
    }
    if (card.type === 'unit') {
      if (battleRules.getOpeningFollowup) {
        if (!summonPositions(match, 0, card.id).some(cell => cell.x === position.x && cell.y === position.y)) { showHint(cardTargetInstruction(card)); return; }
        const next = battleRules.getOpeningFollowup(match, card.id, position, 0);
        if (next?.cells?.length || next?.unitIds?.length) { cardFollowup = { ...next, deployment: position }; clearHint(); refreshMatch(); return; }
      }
      void executeCombatAction(() => playCard(match, selectedCardIndex, position.x, position.y), `${cardTargetInstruction(card)}。`);
      return;
    }
    if (['cell', 'occupiedCell', 'areaCell'].includes(card.target)) {
      void executeCombatAction(() => castSpell(match, selectedCardIndex, position, 0), '请选择高亮格子。');
      return;
    }
    const valid = target && spellTargets(match, card, 0).some((unit) => unit.unitId === target.unitId);
    if (valid && battleRules.getSpellFollowup) {
      const next = battleRules.getSpellFollowup(match, card, target.unitId, 0);
      if (next) { cardFollowup = { ...next, primaryId: target.unitId }; clearHint(); refreshMatch(); return; }
    }
    if (valid) void executeCombatAction(() => castSpell(match, selectedCardIndex, target.unitId), '请选择该法术高亮的目标。');
    else showHint(cardHint(card));
    return;
  }

  if (commandMode) {
    const command = battleCommandTargets(match, 0);
    const destination = command.type === 'cell' ? position : target?.unitId;
    const valid=command.type==='cell'?command.cells.some(p=>p.x===position.x&&p.y===position.y):command.unitIds.includes(target?.unitId);
    if(valid)void executeCombatAction(() => useBattleCommand(match, destination, 0));
    else {commandMode=false;cardPreviewPosition=null;handDragPointer=null;clearHint();refreshMatch();}
    return;
  }

  const selected = match.units.find((unit) => unit.unitId === match.selectedUnitId && unit.owner === 0);
  if (target && target.owner !== 0) {
    if (selected) {
      const valid = attackPositions(match, selected).some(unit => unit.unitId === target.unitId);
      match.selectedUnitId = null;
      hoveredUnitId = null;
      closeInspect(); clearHint();
      if (valid) void executeCombatAction(() => attackUnit(match, selected.unitId, target.unitId, 0));
      else refreshMatch();
      return;
    }
    hoveredUnitId = null;
    inspectHandSourceIndex = inspectHandCardId = null; inspectedUnitId = target.unitId; inspectOpen = true;
    clearHint();
    drawBoard();
    return;
  }
  inspectedUnitId = null;
  refreshUnitInspect();
  if (target?.owner === 0) {
    match.selectedUnitId = target.unitId;
    clearHint();
    refreshMatch();
    return;
  }
  match.selectedUnitId = null;
  hoveredUnitId = null;
  clearHint();
  const tele = position && renderer.getTelegraphCells(match).find(item => item.x === position.x && item.y === position.y);
  if (tele) showTelegraphPopoverAt(position, tele.marker);
  else hideTelegraphPopover();
  refreshMatch();
}

function onBoardPointerDown(event) {
  if (!event.isPrimary || event.button !== 0 || boardPointerId !== null || !activeTurn()) return;
  boardPointerId = event.pointerId;
  ui.board.setPointerCapture(event.pointerId);
  if (adventureControls?.active) {
    cameraGesture = { x: event.clientX, y: event.clientY, moved: false };
    return;
  }
  if (selectedCardIndex !== null || commandMode) {
    updateCardPreview(event);
    return;
  }
  const position = renderer.positionFromPointer(event);
  const target = position && occupiedUnit(match, position.x, position.y);
  keyboardInspectUnitId = target?.unitId ?? null;
  if (isTacticalMatch(match) && !target) {
    inspectedUnitId = null;
    refreshUnitInspect();
    cameraGesture = { x:event.clientX, y:event.clientY, moved:false };
    return;
  }
  if (target && target.owner !== 0) return;
  const unit = target?.owner === 0 ? target : match.units.find((entry) => entry.unitId === match.selectedUnitId && entry.owner === 0);
  if (!unit) return;
  match.selectedUnitId = unit.unitId;
  clearHint();
  moveGesture = {
    pointerId: event.pointerId, unitId: unit.unitId, startX: event.clientX, startY: event.clientY,
    epoch: matchEpoch, dragging: false, cancelled: false, path: []
  };
  refreshMatch();
}

function updateCardPreview(event) {
  const card = getBattleCard(match, match?.players[0].hand[selectedCardIndex]);
  if (!card && !commandMode) return;
  // Press/drag uses the same target position as hover; preview never spends cards or mana.
  const position = event.clientY < ui.battleRow.getBoundingClientRect().bottom
    ? renderer.positionFromPointer(event, cardPointerOptions()) : null;
  const changed = position?.x !== cardPreviewPosition?.x || position?.y !== cardPreviewPosition?.y;
  cardPreviewPosition = position;
  const hadInspect = hoveredUnitId !== null || inspectedUnitId !== null;
  hoveredUnitId = inspectedUnitId = null;
  if (changed || hadInspect) drawBoard();
}

function cardPointerOptions(preferUnits = true) {
  if (cardFollowup) return { preferUnits:cardFollowup.type === 'unit', unitIds:cardFollowup.unitIds || [] };
  if (commandMode) {
    const targets = battleCommandTargets(match, 0);
    return { preferUnits: targets.type !== 'cell', unitIds: targets.unitIds };
  }
  const card = selectedCardIndex === null ? null : getBattleCard(match, match?.players[0].hand[selectedCardIndex]);
  if (card?.type === 'spell') return { preferUnits: !['cell', 'occupiedCell', 'areaCell'].includes(card.target), unitIds: spellTargets(match, card, 0).map(unit => unit.unitId) };
  return { preferUnits: card?.type === 'unit' ? false : preferUnits };
}

function updateMoveGesture(event) {
  if (!moveGesture || event.pointerId !== moveGesture.pointerId) return;
  if (moveGesture.epoch !== matchEpoch || match?.phase !== 'playing' || match.currentPlayer !== 0 || ui.match.hidden || ui.objective.open || movementPlayback || actionPlayback) { cancelMoveGesture(); return; }
  if (!moveGesture.dragging && Math.hypot(event.clientX - moveGesture.startX, event.clientY - moveGesture.startY) <= 9) return;
  moveGesture.dragging = true;
  $('draw-hand-controls').hidden = true;
  moveGesture.clientX = event.clientX;
  moveGesture.clientY = event.clientY;
  ui.endTurn.disabled = ui.bbs.disabled = true;
  hoveredUnitId = null;
  inspectedUnitId = null;
  const unit = match?.units.find((entry) => entry.unitId === moveGesture.unitId);
  // Pointer capture delivers coordinates over HUDs too; those never accept a drop.
  const inCancelRail = event.clientY >= handCancelBoundary();
  const overBoard = document.elementFromPoint(event.clientX, event.clientY) === ui.board;
  const position = renderer.positionFromPointer(event, { preferUnits: false });
  const atOrigin = position && unit && position.x === unit.x && position.y === unit.y;
  moveGesture.cancelled = inCancelRail || !overBoard || atOrigin || !unit;
  const tileOccupant = position && occupiedUnit(match, position.x, position.y);
  // Dragging owns movement only; enemy attacks require a separate tap.
  moveGesture.path = !moveGesture.cancelled && !tileOccupant && position && unit
    ? movementPath(match, unit, position.x, position.y) : [];
  ui.moveCancelZone.hidden = false;
  ui.moveCancelZone.style.top = `${handCancelBoundary() - ui.match.getBoundingClientRect().top}px`;
  ui.moveCancelZone.classList.toggle('active', inCancelRail);
  ui.moveCancelZone.textContent = inCancelRail ? '松手取消' : '';
  drawBoard();
  startMoveEdgePan();
}

// A captured finger can hold at the edge to reveal a distant landing cell.
// Keep this separate from the lower HUD cancel area and stop on every exit path.
function startMoveEdgePan() {
  if (movePanFrame !== null || !isTacticalMatch(match)) return;
  let previous = performance.now();
  const tick = (now) => {
    if (!moveGesture?.dragging || ui.match.hidden) { stopMoveEdgePan(); return; }
    const { clientX:x, clientY:y, pointerId, cancelled } = moveGesture;
    const rect = ui.board.getBoundingClientRect();
    const edge = 32;
    const edgeSpeed = (point, low, high) => point < low + edge ? Math.min(1, (low + edge - point) / edge)
      : point > high - edge ? -Math.min(1, (point - high + edge) / edge) : 0;
    const elapsed = Math.min(40, now - previous) / 1000; previous = now;
    if (!cancelled && x >= rect.left && x <= rect.right && y >= rect.top && y < rect.bottom) {
      const dx = edgeSpeed(x, rect.left, rect.right) * 280 * elapsed;
      const dy = edgeSpeed(y, rect.top, rect.bottom) * 280 * elapsed;
      if (dx || dy) {
        renderer.pan(dx, dy);
        updateMoveGesture({ pointerId, clientX:x, clientY:y });
        drawVisibleOverview();
      }
    }
    movePanFrame = requestAnimationFrame(tick);
  };
  movePanFrame = requestAnimationFrame(tick);
}

function stopMoveEdgePan() {
  if (movePanFrame !== null) cancelAnimationFrame(movePanFrame);
  movePanFrame = null;
}

function releaseBoardPointer(pointerId) {
  if (pointerId !== null && ui.board.hasPointerCapture(pointerId)) ui.board.releasePointerCapture(pointerId);
}

function onBoardPointerUp(event) {
  if (event.pointerId !== boardPointerId) return;
  if (cameraGesture) {
    const dragged = cameraGesture.moved;
    cameraGesture = null; boardPointerId = null; releaseBoardPointer(event.pointerId);
    if (!dragged) onBoardInput(event);
    return;
  }
  if (moveGesture) updateMoveGesture(event);
  const gesture = moveGesture;
  // updateMoveGesture may cancel because this gesture belongs to an old scene.
  if (boardPointerId !== event.pointerId) return;
  stopMoveEdgePan();
  moveGesture = null;
  boardPointerId = null;
  if (cardPreviewPosition) { cardPreviewPosition = null; drawBoard(); }
  ui.moveCancelZone.hidden = true;
  releaseBoardPointer(event.pointerId);
  if (!gesture?.dragging) {
    onBoardInput(event);
    return;
  }
  const unit = match?.units.find((entry) => entry.unitId === gesture.unitId);
  if (gesture.cancelled) clearHint();
  else if (gesture.path.length && unit) {
    void executeMovement(unit, gesture.path.at(-1));
    return;
  } else clearHint();
  match.selectedUnitId = null;
  refreshMatch();
}

function cancelMoveGesture() {
  stopMoveEdgePan();
  const pointerId = boardPointerId;
  moveGesture = null;
  cameraGesture = null;
  boardPointerId = null;
  cardPreviewPosition = null;
  ui.moveCancelZone.hidden = true;
  releaseBoardPointer(pointerId);
  if (match && !ui.match.hidden) refreshMatch();
}

function resetMovementInteraction() {
  adventureControls?.cancel(false);
  closeInspect();
  handDrag.cancel();
  cancelMoveGesture();
  renderer.finishMovement();
  renderer.finishAction();
  movementPlayback = false;
  actionPlayback = false;
}

async function executeMovement(unit, destination) {
  if (!activeTurn()) return;
  closeInspect();
  const path = movementPath(match, unit, destination.x, destination.y);
  if (!path.length || !moveUnit(match, unit.unitId, destination.x, destination.y, 0)) return;
  const targetMatch = match, epoch = matchEpoch;
  movementPlayback = true;
  hoveredUnitId = inspectedUnitId = null;
  clearHint();
  // Save only the committed grid destination. Animation never writes intermediate positions into the snapshot.
  persist();
  const completed = renderer.animateMovement(unit.unitId, path);
  refreshMatch();
  await completed;
  if (match !== targetMatch || matchEpoch !== epoch || ui.match.hidden) return;
  movementPlayback = false;
  afterAction();
  await drawController.playPending();
}

async function executeCombatAction(operation, invalidMessage = '') {
  if (!activeTurn()) return;
  closeInspect();
  // Keep only a render snapshot outside the save model, so removed targets can finish hit/death frames.
  const beforeUnits = match.units.map((unit) => ({ ...unit }));
  if (!operation()) {
    if (invalidMessage) showHint(invalidMessage);
    return;
  }
  const targetMatch = match, epoch = matchEpoch;
  actionPlayback = true;
  adventureControls?.cancel(false);
  selectedCardIndex = null; cardFollowup = null;
  inspectedHandIndex = null;
  commandMode = false;
  cardPreviewPosition = null;
  hoveredUnitId = inspectedUnitId = null;
  clearHint();
  // Commit the legal result before playback; reload resumes this result without replaying costs or damage.
  drawController.capture();
  persist();
  try {
    const completed = renderer.animateAction(match.lastAction, beforeUnits);
    refreshMatch();
    await completed;
  } finally {
    if (match === targetMatch && matchEpoch === epoch && !ui.match.hidden) {
      actionPlayback = false;
      afterAction();
      await drawController.playPending();
    }
  }
}

function onBoardPointerMove(event) {
  if (cameraGesture && event.pointerId === boardPointerId) {
    const dx=event.clientX-cameraGesture.x, dy=event.clientY-cameraGesture.y;
    if (cameraGesture.moved || Math.hypot(dx,dy)>5) {
      cameraGesture.moved=true; renderer.pan(dx,dy);
      cameraGesture.x=event.clientX; cameraGesture.y=event.clientY;
      adventureControls?.sync();
      drawVisibleOverview();
    }
    return;
  }
  if (moveGesture) { updateMoveGesture(event); return; }
  if (movementPlayback || actionPlayback) return;
  if (adventureControls?.active) return;
  if (match && activeTurn() && (selectedCardIndex !== null || commandMode)) {
    updateCardPreview(event);
    return;
  }
  if (!match || event.pointerType === 'touch' || !['playing', 'ai'].includes(match.phase)) return;
  const position = renderer.positionFromPointer(event);
  const unit = position ? occupiedUnit(match, position.x, position.y) : null;
  const nextHoverId = unit?.unitId ?? null;
  if (nextHoverId === hoveredUnitId) return;
  hoveredUnitId = nextHoverId;
  drawBoard();
}

function onBoardPointerLeave() {
  if (boardPointerId !== null || moveGesture || movementPlayback || actionPlayback) return;
  if (hoveredUnitId === null && cardPreviewPosition === null) return;
  hoveredUnitId = null;
  cardPreviewPosition = null;
  drawBoard();
}

function afterAction() {
  drawController.capture();
  clearHint();
  commandMode = false;
  persist();
  refreshMatch();
}

function clearHint() {
  clearTimeout(hintTimer);
  hintTimer = null;
  ui.hint.classList.remove('visible');
  ui.hint.textContent = '';
}

function runBotIfNeeded() {
  if (!match || match.phase !== 'ai' || botRunning || ui.objective.open) return;
  const targetMatch = match;
  const epoch = matchEpoch;
  const runToken = ++botRunToken;
  botRunning = true;
  botFailure = '';
  const cancelled = () => runToken !== botRunToken || match !== targetMatch || matchEpoch !== epoch || ui.match.hidden;
  void (async () => {
    await announceTurn();
    if (cancelled()) return;
    await drawController.playPending();
    if (cancelled()) return;
    await startBotTurn(targetMatch, async (beforeUnits, action) => {
    if (cancelled()) return;
    drawController.capture();
    persist(targetMatch);
    const actor = action && targetMatch.units.find(unit=>unit.unitId === (action.unitId ?? action.sourceId ?? action.attackerId));
    if (actor && isTacticalMatch(targetMatch)) renderer.focusCell(actor.x,actor.y);
    if (action?.kind === 'move' && action.path?.length > 1) {
      movementPlayback = true;
      const animation = renderer.animateMovement(action.unitId, action.path);
      refreshMatch(); await animation;
      movementPlayback = false;
    } else if (action && ['attack','summon','spell','bbs','end-turn','adventure'].includes(action.kind)) {
      actionPlayback = true;
      const animation = renderer.animateAction(action, beforeUnits ?? []);
      refreshMatch(); await animation;
      actionPlayback = false;
    }
    if (cancelled()) return;
    refreshMatch();
    if (action?.kind === 'end-turn') {
      await drawController.playPending({stage:'turnEnd'});
      if (cancelled()) return;
      await announceTurn();
      if (cancelled()) return;
    }
    if (cancelled()) return;
    await drawController.playPending();
  }, { isCancelled: cancelled, delayMs: () => Math.max(85, Math.round(320 / battleSpeedScale())) });
  })().catch(error => {
    if (!cancelled()) botFailure = error.message || '行动中断';
  }).finally(() => {
    if (runToken !== botRunToken) return;
    botRunning = false;
    if (!cancelled() && match.phase === 'ai') {
      botFailure ||= '行动暂停';
      renderer.finishMovement(); renderer.finishAction(); movementPlayback = actionPlayback = false;
      refreshMatch();
    } else if (!cancelled() && match.phase === 'playing') {
      // Auto-frame offscreen telegraphs before handing control back to the player.
      if (renderer.focusTelegraphs(match)) drawVisibleOverview();
      refreshMatch();
    }
    if (!ui.match.hidden && match?.phase === 'ai' && (match !== targetMatch || matchEpoch !== epoch)) runBotIfNeeded();
  });
}

async function advanceTurn() {
  adventureControls?.cancel(false);
  commandPreview?.close();
  if (!match || battleFlow.busy || drawController.busy || ui.objective.open) return;
  if (botFailure && match.phase === 'ai') { runBotIfNeeded(); return; }
  if (match.phase === 'mulligan') {
    const openingMatch=match,openingEpoch=matchEpoch;
    const stale=()=>match!==openingMatch||matchEpoch!==openingEpoch||ui.match.hidden;
    confirmMulligan(match);
    afterAction();
    await drawController.playPending({stage:'action'});
    if(stale())return;
    await announceTurn();
    if(stale())return;
    await drawController.playPending();
    if(stale())return;
    runBotIfNeeded();
    return;
  }
  if (!activeTurn()) return;
  const beforeUnits = match.units.map(unit => ({...unit}));
  const targetMatch = match, epoch = matchEpoch;
  endTurn(match, 0);
  drawController.capture();
  selectedCardIndex = null; cardFollowup = null;
  inspectedHandIndex = null;
  inspectedUnitId = null;
  commandMode = false;
  cardPreviewPosition = null;
  actionPlayback = true;
  persist();
  try {
    const complete = renderer.animateAction(match.lastAction, beforeUnits);
    refreshMatch();
    await complete;
  } finally {
    if (match === targetMatch && matchEpoch === epoch) actionPlayback = false;
  }
  if (match !== targetMatch || matchEpoch !== epoch || ui.match.hidden) return;
  afterAction();
  await drawController.playPending({stage:'turnEnd'});
  if(match!==targetMatch||matchEpoch!==epoch||ui.match.hidden)return;
  await announceTurn();
  if(match!==targetMatch||matchEpoch!==epoch||ui.match.hidden)return;
  await drawController.playPending();
  if(match!==targetMatch||matchEpoch!==epoch||ui.match.hidden)return;
  runBotIfNeeded();
}

function battleCommandPreviewModel() {
  if (!match) return null;
  const player = match.players[0], hero = getHero(player.generalId);
  const cost = battleRules.battleCommandCost?.(match, 0) ?? hero?.cost ?? 1;
  const command = battleCommandTargets(match, 0);
  const available = activeTurn() && command.available;
  let reason = '';
  if (movementPlayback || actionPlayback) reason = '正在结算行动';
  else if (match.currentPlayer !== 0 || match.phase !== 'playing') reason = '等待你的回合';
  else if (player.bbsUsed) reason = '本回合已使用，下回合可用';
  else if (player.mana < cost) reason = `法力不足 · 需要 ${cost}，当前 ${player.mana}`;
  else if (!command.available) reason = '当前没有符合条件的目标或空格';
  let description = cardRuleSections(getCard(player.generalId))[0].text;
  if (match.schemaVersion < 4 && player.generalId === 201) description = description.replace('2/3铁甲沙魔', '2/2铁甲沙魔');
  description = description.replace(/每个己方回合限用一次。$/, '每回合1次。');
  return {
    interactionKey: `${matchEpoch}:${match.round}:${match.phase}:${match.currentPlayer}`, selected: commandMode,
    battleKey: match, visible: !ui.match.hidden && !ui.objective.open && !ui.bbs.hidden,
    name: hero?.activeName ?? '战术指令', cost, faction: getCard(player.generalId)?.faction ?? 1,
    description: description + (match.campaignSupply && player.generalId === 418 ? '本局抽牌改为消耗1补给点，恢复第一张尚未补满的牌1次使用次数。' : ''),
    available, reason, targetType: command.type
  };
}

function prepareBattleCommandPreview() {
  adventureControls?.cancel(false);
  closeInspect();
  selectedCardIndex = null; cardFollowup = null;
  inspectedHandIndex = null;
  inspectedUnitId = null;
  commandMode = false;
  cardPreviewPosition = null;
  match.selectedUnitId = null;
  clearHint();
  refreshMatch();
}

function confirmBattleCommand() {
  if (!activeTurn()) return;
  const command = battleCommandTargets(match, 0);
  if (!command.available) return;
  commandMode = true;
  if (command.type === 'self') {
    void executeCombatAction(() => useBattleCommand(match, null, 0));
    return;
  }
  refreshMatch();
  showHint(command.type === 'cell' ? '选择高亮空格' : '选择高亮目标');
}

function heroPortrait(id) {
  const hero = getHero(id);
  return hero?.portrait ?? `./assets/generals/general_portrait_image_f${getCard(id)?.faction ?? 1}${[23,123,223,323,418,527].includes(id) ? 'alt' : ''}.png`;
}

function setBattlePortrait(image, cardId) {
  const card = getCard(cardId);
  let canvas = image.parentElement.querySelector('.adventure-portrait');
  image.hidden = Boolean(card?.adventure);
  if (card?.adventure) {
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'adventure-portrait'; canvas.width = canvas.height = 128;
      canvas.setAttribute('role', 'img'); image.after(canvas);
    }
    canvas.hidden = false;
    canvas.setAttribute('aria-label', card.name);
    renderer.drawCardArt(canvas, cardId);
  } else {
    if (canvas) canvas.hidden = true;
    setPortraitSource(image, heroPortrait(cardId));
  }
}

function isUntargetedSpell(card) { return card?.type === 'spell' && (card.effect === 'tempest' || card.id === 20122 || ['self', 'enemyArea', 'none', 'allMinions'].includes(card.target)); }

ui.start.addEventListener('click', () => { metagame.closeOverlays(); void startLevel(); });
ui.objectiveOpen.addEventListener('click', showObjective);
document.addEventListener('open-battle-rules', showBattleRulesFromHome);
$('objective-rules').addEventListener('click', () => setObjectiveView(!objectiveRulesView));
$('inspect-close').addEventListener('click', () => {
  closeInspect();
  refreshMatch();
  ui.board.focus({ preventScroll: true });
});
ui.objectiveClose.addEventListener('click', closeObjective);
ui.objective.addEventListener('cancel', (event) => { event.preventDefault(); closeObjective(); });
ui.inspectCast.addEventListener('click', () => {
  if (inspectedHandIndex !== null && isUntargetedSpell(getBattleCard(match, match?.players[0].hand[inspectedHandIndex]))) {
    void executeCombatAction(() => castSpell(match, inspectedHandIndex));
  }
});
$('inspect-followup-skip').addEventListener('click', () => {
  if (!cardFollowup?.deployment || !cardFollowup.optional || selectedCardIndex === null) return;
  const index = selectedCardIndex, cell = cardFollowup.deployment;
  void executeCombatAction(() => playCard(match, index, cell.x, cell.y, 0, null), '当前无法部署。');
});
ui.resumeLocal.addEventListener('click', resumeLocal);
ui.resumeCloud.addEventListener('click', resumeCloud);
ui.syncCloud.addEventListener('click', () => syncNow(saves.localSnapshot));
ui.matchSync.addEventListener('click', () => syncNow());
let leaveConfirmationPending = false;
ui.leave.addEventListener('click', () => audioSettings.open(ui.leave, { battle:true }));
$('settings-leave-battle').addEventListener('click', async () => {
  if (leaveConfirmationPending || confirmResolver || !match || ui.match.hidden) return;
  audioSettings.close();
  leaveConfirmationPending = true;
  const battle = match, epoch = matchEpoch;
  const destination = isAdventurePreview(battle) ? '主菜单' : hasRoguelikeMarker(battle) ? '秘境' : isRankedMatch(battle) ? '挑战入口' : battle.mode === 'expedition' ? '主菜单' : '试炼';
  try {
    const accepted = await askConfirmation(isAdventurePreview(battle) ? '测试进度将丢弃，返回主菜单？' : `当前战斗会保留，之后可继续。是否返回${destination}？`, '确认返回', { title: `返回${destination}？`, cancelFirst: true, intent: 'leave' });
    if (accepted && match === battle && matchEpoch === epoch && !ui.match.hidden) returnToLobby({ requireSave: true });
  } finally { leaveConfirmationPending = false; }
});
ui.endTurn.addEventListener('click', advanceTurn);
ui.replaceCard.addEventListener('click', () => {
  if (!match || inspectedHandIndex === null || !canReplaceHandCard(match, inspectedHandIndex, 0)) return;
  const index = inspectedHandIndex;
  if (!replaceHandCard(match, index, 0)) { showHint('当前无法换牌。'); refreshMatch(); return; }
  selectedCardIndex = inspectedHandIndex = null; cardFollowup = null; inspectedUnitId = null;
  afterAction(); void drawController.playPending(); ui.hand.children[index]?.focus({ preventScroll: true });
});
adventureControls = createAdventureControls({
  read: () => match, renderer, board: ui.board, host: ui.match, ready: activeTurn,
  refresh: refreshMatch, execute: executeCombatAction, hint: showHint, cancelBoundary: handCancelBoundary,
  prepare() {
    closeInspect(); commandPreview?.close();
    selectedCardIndex = inspectedHandIndex = null;
    cardFollowup = null; commandMode = false;
    cardPreviewPosition = null; hoveredUnitId = inspectedUnitId = null;
    clearHint();
  }
});
commandPreview = createBattleCommandPreview({
  button: ui.bbs, read: battleCommandPreviewModel,
  onOpen: prepareBattleCommandPreview, onConfirm: confirmBattleCommand,
  onCancel() { commandMode=false;handDragPointer=null;cardPreviewPosition=null;clearHint();refreshMatch(); },
  onAim(event) {
    if (!commandMode || !activeTurn()) return;
    cardPreviewPosition = handDropPosition(event);
    handDragPointer = {x:event.clientX,y:event.clientY,cancelled:!cardPreviewPosition};
    drawBoard();
  },
  onDrop(event) {
    const position=handDropPosition(event), targets=battleCommandTargets(match,0);
    const unit=position&&occupiedUnit(match,position.x,position.y);
    const valid=position&&(targets.type==='cell'?targets.cells.some(p=>p.x===position.x&&p.y===position.y):targets.unitIds.includes(unit?.unitId));
    handDragPointer=null;cardPreviewPosition=null;
    if(valid)onBoardInput(event);
    else {commandMode=false;clearHint();refreshMatch();}
  }
});
// Resume the audio context inside the trusted activation stack, before a later action starts playback.
function unlockBattleAudio(event) {
  if (event.isTrusted) { renderer.effects.unlockAudio(); menuMusic.unlock(event,!event.target.closest?.('[data-action="music-toggle"],#settings-music-toggle')); }
}
document.addEventListener('pointerdown', unlockBattleAudio, { capture: true, passive: true });
document.addEventListener('keydown', unlockBattleAudio, { capture: true });
const boardInspect = createPressInspect(ui.board, {
  token: () => `${matchEpoch}:${match?.phase}:${match?.currentPlayer}:${ui.match.hidden}:${battleFlow.busy}`,
  resolve(event) {
    if (!match || battleFlow.busy || drawController.busy || ui.match.hidden || ui.objective.open || !['playing','ai'].includes(match.phase)) return null;
    const position = renderer.positionFromPointer(event, { preferUnits:true });
    const unit = position && occupiedUnit(match, position.x, position.y);
    if (selectedCardIndex !== null || commandMode || adventureControls?.active || moveGesture?.dragging || ui.hand.dataset.dragging === 'true') return null;
    return unit ? {unitId:unit.unitId, owner:unit.owner, selectedUnitId:match.selectedUnitId} : null;
  },
  tap(reading) {
    if (reading.owner === 0 || match?.units.some(unit => unit.owner === 0 && unit.unitId === match.selectedUnitId)) return false;
    this.show(reading); drawBoard(); return true;
  },
  show(reading) {
    if (!match || battleFlow.busy || drawController.busy || ui.match.hidden) return;
    clearHint();
    cancelMoveGesture();
    match.selectedUnitId = reading.selectedUnitId;
    inspectHandSourceIndex = inspectHandCardId = null; inspectedUnitId = reading.unitId; inspectOpen = true;
    refreshUnitInspect();
  },
  moved() { closeInspect(); }
});
// Closing a reading panel must leave the new gesture available to the board or rail.
document.addEventListener('pointerdown', event => {
  if (isHeroEffectDialogOpen()) return;
  if (!inspectOpen || ui.unitInspect.contains(event.target) || $('draw-hand-controls').contains(event.target)) return;
  closeInspect(); drawBoard();
}, true);
ui.board.addEventListener('pointerdown', onBoardPointerDown);
ui.board.addEventListener('pointerup', onBoardPointerUp);
ui.board.addEventListener('pointermove', onBoardPointerMove);
ui.board.addEventListener('pointerleave', onBoardPointerLeave);
ui.board.addEventListener('pointercancel', (event) => { if (event.pointerId === boardPointerId) cancelMoveGesture(); });
ui.board.addEventListener('lostpointercapture', (event) => { if (event.pointerId === boardPointerId) cancelMoveGesture(); });
document.addEventListener('pointerdown', (event) => { if (!event.isPrimary && boardPointerId !== null) cancelMoveGesture(); }, true);
ui.match.addEventListener('keydown', (event) => {
  if (battleFlow.busy || drawController.busy) { event.preventDefault(); return; }
  if (adventureControls?.keydown(event)) { event.preventDefault(); return; }
  if (event.key === 'Escape' && inspectOpen) { event.preventDefault(); closeInspect(); return; }
  if (event.target === ui.board && ['Enter',' '].includes(event.key)) {
    event.preventDefault();
    const unit = match?.units.find(unit => unit.unitId === (keyboardInspectUnitId ?? match.selectedUnitId));
    if (unit) { inspectHandSourceIndex = inspectHandCardId = null; inspectedUnitId = unit.unitId; inspectOpen = true; refreshUnitInspect(); }
    return;
  }
  if (event.key === 'Escape' && !$('map-panel').hidden) { event.preventDefault(); closeMapOverview(); return; }
  if (event.key !== 'Escape' || ui.objective.open) return;
  if (moveGesture) { event.preventDefault(); cancelMoveGesture(); }
  else if (selectedCardIndex !== null || inspectedHandIndex !== null || inspectedUnitId !== null || match?.selectedUnitId != null || commandMode) {
    event.preventDefault();
    cancelMoveGesture();
    selectedCardIndex = null; cardFollowup = null;
    inspectedHandIndex = null;
    inspectedUnitId = null;
    commandMode = false;
    if (match) match.selectedUnitId = null;
    hoveredUnitId = null;
    clearHint();
    refreshMatch();
  }
});
// A touch released on the board can finish combat before its compatibility
// click is hit-tested. Newly revealed result controls must own the press too.
let resultPress = null;
document.addEventListener('pointerdown', event => {
  const button = event.target.closest?.('button');
  resultPress = !ui.result.hidden && button && ui.result.contains(button)
    ? { button, pointerId:event.pointerId } : null;
}, { capture:true, passive:true });
document.addEventListener('pointercancel', event => {
  if (resultPress?.pointerId === event.pointerId) resultPress = null;
}, { capture:true, passive:true });
ui.result.addEventListener('click', event => {
  const button = event.target.closest?.('button');
  if (!button) return;
  // Keyboard and accessibility activation have no pointer press (detail 0).
  if (event.detail !== 0 && (resultPress?.button !== button
      || (event.pointerId !== undefined && event.pointerId !== resultPress.pointerId))) {
    event.preventDefault(); event.stopImmediatePropagation();
  }
  resultPress = null;
}, { capture:true });
ui.backToLobby.addEventListener('click', returnToLobby);
$('result-collection').addEventListener('click', () => {
  if (isIndependentMatch()) return;
  const faction = getHero(match.players[0].generalId).faction;
  void returnToLobby({ afterReturn: () => {
    expeditionUI.codexFaction = faction;
    expeditionUI.navigate('codex');
  } });
});
$('result-prep').addEventListener('click', () => {
  if (isIndependentMatch()) return;
  const levelId = match.levelId;
  void returnToLobby({ afterReturn: () => {
    expeditionUI.returnMission = levelId;
    expeditionUI.navigate('prep');
  } });
});
ui.resultAd.addEventListener('click', () => void claimBattleAdReward());
ui.result.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') { event.preventDefault(); returnToLobby(); }
  if (event.key === 'Tab') {
    const controls = [...ui.result.querySelectorAll('button:not(:disabled), summary, [tabindex="0"]')]
      .filter(control => !control.hidden && control.getClientRects().length > 0);
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
});
ui.playAgain.addEventListener('click', () => { if (isAdventurePreview()) { void startAdventurePreview(match.levelId); return; } if (hasRoguelikeMarker()) return; if(isRankedMatch()) { if (persist()) void startRankedChallenge(rankedChallenge.deck); else refreshMatch(); } else if(match?.mode === 'expedition') void startExpedition(match.levelId); else void startLevel(match?.levelId ?? selectedLevelId); });
ui.nextLevel.addEventListener('click', () => {
  if (isIndependentMatch()) return;
  if (match?.mode === 'expedition') {
    const index = EXPEDITION_LEVELS.findIndex(level=>level.id===match.levelId);
    if (EXPEDITION_LEVELS[index + 1]) {
      const id = EXPEDITION_LEVELS[index + 1].id;
      void returnToLobby({ afterReturn: () => {
        expeditionUI.returnMission = id;
        expeditionUI.levelId = id;
        expeditionUI.navigate('prep');
      } });
    }
    return;
  }
  const next = nextTrialLevel(match?.levelId);
  if (next) void startLevel(next.id);
});
ui.confirmCancel.addEventListener('click', () => settleConfirmation(false));
ui.confirmAccept.addEventListener('click', () => settleConfirmation(true));
ui.confirmScreen.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') { event.preventDefault(); settleConfirmation(false); }
  if (event.key === 'Tab') {
    const controls = [ui.confirmCancel, ui.confirmAccept];
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
});
window.addEventListener('resize', () => { cancelMoveGesture(); closeMapOverview(false); if (match) refreshMatch(); });
$('return-expedition').addEventListener('click', showExpeditionHome);
function closeMapOverview(restoreFocus = true) {
  const wasOpen = !$('map-panel').hidden;
  $('map-panel').hidden = true;
  $('map-open').setAttribute('aria-expanded', 'false');
  if (wasOpen && restoreFocus && !$('map-controls').hidden && !ui.match.hidden) $('map-open').focus({preventScroll:true});
}
function updateMapNavigation() {
  const board = match && boardOf(match);
  const key = board ? `${match.runId ?? match.levelId}:${board.columns}:${board.rows}` : '';
  const available = isTacticalMatch(match) && (board.columns > 9 || board.rows > 5);
  if (key !== overviewBoardKey || !available) closeMapOverview(false);
  overviewBoardKey = key;
  $('map-controls').hidden = !available;
  ui.match.classList.toggle('has-map-navigation', available);
}
function drawVisibleOverview() {
  // Opening the panel renders it immediately; hidden maps need no canvas or layout work.
  if (!ui.match.hidden && !$('map-panel').hidden) renderer.drawOverview($('map-overview'));
}
$('map-open').addEventListener('click', () => {
  if (!$('map-panel').hidden) { closeMapOverview(); return; }
  $('map-panel').hidden = false;
  $('map-open').setAttribute('aria-expanded', 'true');
  drawVisibleOverview();
  $('map-overview').focus({preventScroll:true});
});
$('map-close').addEventListener('click', () => closeMapOverview());
$('focus-general').addEventListener('click', () => {
  const unit = match && findGeneral(match,0);
  if(unit) {renderer.focusCell(unit.x,unit.y);drawVisibleOverview();}
});
$('focus-enemy').addEventListener('click', () => {
  const generals = match?.units.filter(unit=>unit.owner!==0&&unit.health>0&&getCard(unit.cardId)?.type==='general') ?? [];
  // During an enemy turn the portrait represents the acting general.
  const unit=generals.find(unit=>unit.owner===match.currentPlayer) ?? generals[enemyFocusIndex++ % generals.length];
  if(unit) {focusedEnemyOwner=unit.owner;renderer.focusCell(unit.x,unit.y);refreshMatch();}
});
$('map-overview').addEventListener('pointerdown', event => {
  if (!match) return;
  const canvas=event.currentTarget, rect=canvas.getBoundingClientRect(), board=boardOf(match);
  // Use drawable map pixels, excluding any CSS border.
  const x=(event.clientX-rect.left-canvas.clientLeft)/canvas.clientWidth;
  const y=(event.clientY-rect.top-canvas.clientTop)/canvas.clientHeight;
  renderer.focusCell(Math.max(0,Math.min(board.columns-1,Math.floor(x*board.columns))),Math.max(0,Math.min(board.rows-1,Math.floor(y*board.rows))));
  closeMapOverview();
});
$('map-overview').addEventListener('keydown', event => {
  const d={ArrowLeft:[64,0],ArrowRight:[-64,0],ArrowUp:[0,44],ArrowDown:[0,-44]}[event.key];
  if(d){event.preventDefault();renderer.pan(...d);drawVisibleOverview();}
});
window.addEventListener('blur', cancelMoveGesture);
document.addEventListener('visibilitychange', () => { if (document.hidden) cancelMoveGesture(); });
window.addEventListener('pagehide', () => {
  cancelMoveGesture();
  sceneLoading.cancelRequest?.();
  cancelBattleAd();
  cancelRoguelikeRewardFx();
});
window.addEventListener('beforeunload', () => { cancelBattleAd(); if (match && !replacingPlayerSave) persist(); playerCloud.dispose(); });

setInterval(() => {
  if (!document.hidden && !ui.match.hidden && !ui.result.hidden && !isIndependentMatch() && match?.mode === 'expedition') {
    const day = expedition.dailyAdOffer('gold').day;
    if (day !== resultRewardDay) { resultRewardDay = day; refreshAdReward(); }
  }
  if (!match || sceneLoading.busy || ui.match.hidden || document.hidden || !['playing', 'ai'].includes(match.phase)) return;
  match.playtimeSeconds = (match.playtimeSeconds || 0) + 1;
  if (match.playtimeSeconds % 10 === 0) persist();
}, 1000);

refreshSaveButtons();
// A single manager owns all cloud SDK calls and its one-upload-per-minute budget.
void playerCloud.initialize();
// Text and stats are immediately available. Failed visible card art can be
// retried without preparing the whole collection or touching player progress.
const artRetry = document.createElement('button');
artRetry.id = 'art-retry'; artRetry.type = 'button'; artRetry.hidden = true;
artRetry.textContent = '部分画面未加载 · 点按重试';
artRetry.addEventListener('click', () => { artRetry.hidden = true; renderer.assets.retryVisible(); });
document.body.append(artRetry);
ui.board.addEventListener('card-art-error', () => { if (!sceneLoading.busy) artRetry.hidden = false; });
ui.board.addEventListener('card-art-ready', () => {
  if (!renderer.assets.failed.size) artRetry.hidden = true;
  metagame.syncIdleAnimation();
  expeditionUI.syncIdle();
});
