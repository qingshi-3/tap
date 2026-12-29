// 蓄刀、施毒只占各自一行。所有动画共用战斗帧，结算不等动画。
(() => {
  'use strict';
  const MT = window.MT = window.MT || {};
  const compact = n => MT.DamageNumbers.compact(n);
  const clamp = n => Math.max(0, Math.min(1, n));
  const ease = t => 1 - (1 - clamp(t)) ** 3;
  const life = [.64, .72, .82, .92];
  const maxIcons = [1, 2, 3, 5];
  const level = (kind, n) => kind === 'knife'
    ? (n >= 50 ? 3 : n >= 10 ? 2 : n >= 4 ? 1 : 0)
    : (n >= 200 ? 3 : n >= 50 ? 2 : n >= 10 ? 1 : 0);

  // 静态四档配色与排版表（零每帧对象分配、零 filter / shadowBlur）
  const TIER_SIZE = [29, 33, 37, 44];
  const TIER_WIDTH = [220, 236, 254, 278];
  const TIER_PUNCH = [0.09, 0.15, 0.22, 0.30];
  const KNIFE_FILL   = ['#d8fbff', '#6cf0ff', '#4cebff', '#ffe56b'];
  const KNIFE_SHADE  = ['#1a567a', '#0c4f82', '#0a6e9e', '#d96b14'];
  const KNIFE_STROKE = ['#080d22', '#07122a', '#061430', '#1c0b2b'];
  const KNIFE_DETAIL = ['#d4f4ff', '#c9f8ff', '#a8f6ff', '#ffe89c'];
  const KNIFE_TRAIL  = ['#6ceeff', '#3ee6ff', '#7bf5ff', '#ffdf6b'];
  const POISON_FILL   = ['#b2ff8f', '#6bff5e', '#b4ff3d', '#e8ff59'];
  const POISON_SHADE  = ['#16522e', '#0f5c28', '#3e1857', '#4a1263'];
  const POISON_STROKE = ['#071910', '#061d10', '#160926', '#140622'];
  const POISON_DETAIL = ['#d7ffd0', '#c7ffbe', '#e5ff9c', '#fff09e'];

  // 纯像素硬描边文字：高档叠加 2px 彩色像素底影，低画质 0/1 档省去底影保持轻量。
  function label(c, text, x, y, size, color, width, strokeCol, shadeCol) {
    c.font = size + 'px FusionPixel, monospace';
    c.lineWidth = size >= 40 ? 8 : size >= 30 ? 7 : 5;
    c.strokeStyle = strokeCol || '#08081b';
    if (shadeCol) {
      c.strokeText(text, x, y + 3, width);
      c.strokeText(text, x, y, width);
      c.fillStyle = shadeCol;
      c.fillText(text, x, y + 2, width);
    } else {
      c.strokeText(text, x, y, width);
    }
    c.fillStyle = color;
    c.fillText(text, x, y, width);
  }

  // 像素菱形点（用于徽标与星芒，纯整数 fillRect，零路径开销）
  function pxDiamond(c, cx, cy, r, fill, core) {
    const x = Math.round(cx), y = Math.round(cy), s = Math.max(1, Math.round(r));
    c.fillStyle = fill;
    c.fillRect(x - s, y - 1, s * 2 + 1, 3);
    c.fillRect(x - 1, y - s, 3, s * 2 + 1);
    if (s >= 4) {
      const m = s >> 1;
      c.fillRect(x - m, y - m, m * 2 + 1, m * 2 + 1);
    }
    if (core && s >= 3) {
      c.fillStyle = core;
      c.fillRect(x - 1, y - 1, 3, 3);
    }
  }

  // 镂空像素棱框（只画四角切边与细横棱，零大面积遮挡）
  function pxCrestBrackets(c, halfW, halfH, arm, thick, col, accent) {
    const w = Math.round(halfW), h = Math.round(halfH), a = Math.round(arm), k = Math.max(2, Math.round(thick));
    c.fillStyle = col;
    // 左上/左下/右上/右下像素折角
    c.fillRect(-w, -h, a, k); c.fillRect(-w, -h, k, a >> 1);
    c.fillRect(-w, h - k, a, k); c.fillRect(-w, h - (a >> 1), k, a >> 1);
    c.fillRect(w - a, -h, a, k); c.fillRect(w - k, -h, k, a >> 1);
    c.fillRect(w - a, h - k, a, k); c.fillRect(w - k, h - (a >> 1), k, a >> 1);
    if (accent) {
      c.fillStyle = accent;
      c.fillRect(-w - 2, -1, 4, 3);
      c.fillRect(w - 2, -1, 4, 3);
    }
  }

  // 蓄刀四档爆发徽饰（遮住数字也能在 1x/2x/低画质一眼分辨 G0/G1/G2/G3）
  function drawKnifeAura(c, g, t, lite) {
    if (g === 0) {
      // G0: 极短单线寒光（干脆利落）
      if (t >= 0.45) return;
      const u = t / 0.45;
      const hw = Math.round(28 + 18 * ease(u));
      c.save();
      c.globalAlpha *= (1 - u);
      c.fillStyle = '#c8fbff';
      c.fillRect(-hw, -1, hw * 2, 2);
      c.restore();
      return;
    }
    if (g === 1) {
      // G1: 双翼疾风刃线 + 轻菱形脉冲
      if (t >= 0.68) return;
      const u = t / 0.68;
      const reach = Math.round(52 + 24 * ease(u));
      c.save();
      c.globalAlpha *= (1 - u);
      c.fillStyle = '#5ceeff';
      c.fillRect(-reach, -10, 26, 3);
      c.fillRect(reach - 26, 8, 26, 3);
      c.fillStyle = '#e5feff';
      c.fillRect(-reach + 6, -9, 14, 1);
      c.fillRect(reach - 20, 9, 14, 1);
      pxDiamond(c, -reach - 4, -9, 3, '#7af5ff', '#ffffff');
      pxDiamond(c, reach + 4, 9, 3, '#7af5ff', '#ffffff');
      c.restore();
      return;
    }
    if (g === 2) {
      // G2: 锐利十字剑闪 + 镂空青金棱角 + 左右菱形刃徽 + 飞星
      const fade = t < 0.85 ? clamp((0.85 - t) * 2.2) : 0;
      if (fade <= 0) return;
      const e = ease(t);
      c.save();
      c.globalAlpha *= fade;
      if (t < 0.36) {
        const sl = Math.round(88 + 44 * ease(t / 0.36));
        const sv = Math.round(24 + 14 * ease(t / 0.36));
        c.fillStyle = '#53ebff';
        c.fillRect(-sl, -2, sl * 2, 4);
        c.fillRect(-2, -sv, 4, sv * 2);
        c.fillStyle = '#ffffff';
        c.fillRect(-sl + 16, -1, (sl - 16) * 2, 2);
      }
      pxCrestBrackets(c, 84 + 10 * e, 24, 18, 3, '#4aeaff', '#eaffff');
      const sx = 96 + 16 * e;
      pxDiamond(c, -sx, 0, Math.round(7 * (1 - t * 0.55)), '#56ecff', '#ffffff');
      pxDiamond(c, sx, 0, Math.round(7 * (1 - t * 0.55)), '#56ecff', '#ffffff');
      if (!lite && t < 0.72) {
        for (let i = 0; i < 6; i++) {
          const a = i * 1.047 + 0.35;
          const r = 46 + 44 * ease(t / 0.72);
          const px = Math.round(Math.cos(a) * r * 1.45);
          const py = Math.round(Math.sin(a) * r * 0.55);
          c.fillStyle = i & 1 ? '#ffffff' : '#6af0ff';
          c.fillRect(px - 1, py - 1, 3, 3);
        }
      }
      c.restore();
      return;
    }
    // G3 (>=50): 耀金王刃冠闪 — 贯穿金白十字斩 + 双层金青棱框 + 顶部三芒王冠星 + 飞屑
    const fade = clamp((1 - t) * 2.6);
    const e = ease(t);
    c.save();
    c.globalAlpha *= fade;
    if (t < 0.44) {
      const u = t / 0.44;
      const sl = Math.round(94 + 27 * ease(u));
      const sv = Math.round(34 + 22 * ease(u));
      c.fillStyle = '#ffb838';
      c.fillRect(-sl, -3, sl * 2, 6);
      c.fillRect(-3, -sv, 6, sv * 2);
      c.fillStyle = '#fffce0';
      c.fillRect(-sl + 18, -1, (sl - 18) * 2, 2);
      c.fillRect(-1, -sv + 8, 2, (sv - 8) * 2);
    }
    pxCrestBrackets(c, 98 + 14 * e, 29, 24, 3, '#ffd954', '#72f3ff');
    // 顶部像素王冠三芒（即使低画质/2x 也一眼锁定最高档！）
    const cy = Math.round(-33 - 6 * e);
    pxDiamond(c, 0, cy - 3, Math.max(4, Math.round(8 * (1 - t * 0.45))), '#ffdf5e', '#ffffff');
    pxDiamond(c, -22, cy + 2, Math.max(3, Math.round(5 * (1 - t * 0.45))), '#6af0ff', '#fff9d1');
    pxDiamond(c, 22, cy + 2, Math.max(3, Math.round(5 * (1 - t * 0.45))), '#6af0ff', '#fff9d1');
    // 左右耀金主徽
    const sx = 112 + 18 * e;
    pxDiamond(c, -sx, 0, Math.max(4, Math.round(10 * (1 - t * 0.5))), '#ffda57', '#ffffff');
    pxDiamond(c, sx, 0, Math.max(4, Math.round(10 * (1 - t * 0.5))), '#ffda57', '#ffffff');
    const sparks = lite ? 4 : 8;
    if (t < 0.78) {
      const su = ease(t / 0.78);
      for (let i = 0; i < sparks; i++) {
        const a = i * (6.283 / sparks) + 0.28;
        const rx = (58 + 62 * su) * 1.45;
        const ry = (30 + 36 * su) * 0.85;
        const px = Math.round(Math.cos(a) * rx);
        const py = Math.round(Math.sin(a) * ry);
        c.fillStyle = i & 1 ? '#ffe36e' : '#6ef2ff';
        c.fillRect(px - 2, py - 2, 4, 4);
        c.fillStyle = '#ffffff';
        c.fillRect(px - 1, py - 1, 2, 2);
      }
    }
    c.restore();
  }

  // 叠毒四档爆发徽饰（翠绿 -> 荧光绿蚀条 -> 紫绿毒框双牙 -> 紫金翠毒冠星芒）
  function drawPoisonAura(c, g, t, doubled, lite) {
    if (g === 0) {
      if (t >= 0.45) return;
      const u = t / 0.45;
      c.save();
      c.globalAlpha *= (1 - u);
      c.fillStyle = '#9eff78';
      c.fillRect(-26, 16, 52, 2);
      c.restore();
      return;
    }
    if (g === 1) {
      if (t >= 0.68) return;
      const u = t / 0.68;
      const hw = Math.round(48 + 16 * ease(u));
      c.save();
      c.globalAlpha *= (1 - u);
      c.fillStyle = '#1c6b36';
      c.fillRect(-hw, 17, hw * 2, 4);
      c.fillStyle = '#7dff66';
      c.fillRect(-hw + 4, 18, (hw - 4) * 2, 2);
      // 2 颗升腾毒泡
      const rise = Math.round(22 * ease(u));
      c.fillStyle = '#b4ff8a';
      c.fillRect(-hw + 8, 8 - rise, 5, 5);
      c.fillRect(hw - 13, 4 - Math.round(rise * 1.15), 4, 4);
      c.restore();
      return;
    }
    if (g === 2) {
      const fade = t < 0.88 ? clamp((0.88 - t) * 2.2) : 0;
      if (fade <= 0) return;
      const e = ease(t);
      c.save();
      c.globalAlpha *= fade;
      pxCrestBrackets(c, 84 + 10 * e, 24, 18, 3, '#9aff3b', '#c66bff');
      const sx = 96 + 14 * e;
      pxDiamond(c, -sx, 0, Math.max(3, Math.round(7 * (1 - t * 0.5))), '#b8ff42', '#f2ffd1');
      pxDiamond(c, sx, 0, Math.max(3, Math.round(7 * (1 - t * 0.5))), '#b8ff42', '#f2ffd1');
      if (doubled && t < 0.52) {
        // 翻倍专属：双道荧光毒闪横切
        const dl = Math.round(92 + 32 * ease(t / 0.52));
        c.fillStyle = '#d4ff66';
        c.fillRect(-dl, -12, dl * 2, 3);
        c.fillRect(-dl + 12, 10, (dl - 12) * 2, 3);
      }
      if (!lite && t < 0.72) {
        for (let i = 0; i < 4; i++) {
          const rx = (i < 2 ? -1 : 1) * (46 + 24 * (i & 1) + Math.round(16 * e));
          const ry = Math.round(14 - (24 + 12 * (i & 1)) * e);
          c.fillStyle = i & 1 ? '#b45cff' : '#8cff4f';
          c.fillRect(rx - 2, ry - 2, 5, 5);
        }
      }
      c.restore();
      return;
    }
    // G3 (>=200): 紫金翠毒冠爆散 — 镂空毒芒 + 紫金棱框 + 顶部三尖毒冠
    const fade = clamp((1 - t) * 2.6);
    const e = ease(t);
    c.save();
    c.globalAlpha *= fade;
    if (t < 0.44) {
      const u = t / 0.44;
      const sl = Math.round(96 + 32 * ease(u));
      const sv = Math.round(32 + 20 * ease(u));
      c.fillStyle = '#a84dff';
      c.fillRect(-sl, -3, sl * 2, 6);
      c.fillRect(-3, -sv, 6, sv * 2);
      c.fillStyle = '#ecff7a';
      c.fillRect(-sl + 16, -1, (sl - 16) * 2, 2);
    }
    pxCrestBrackets(c, 98 + 14 * e, 29, 24, 3, '#dcff4d', '#c366ff');
    const cy = Math.round(-33 - 6 * e);
    pxDiamond(c, 0, cy - 3, Math.max(4, Math.round(8 * (1 - t * 0.45))), '#e5ff59', '#ffffff');
    pxDiamond(c, -22, cy + 2, Math.max(3, Math.round(5 * (1 - t * 0.45))), '#c263ff', '#f7ffd1');
    pxDiamond(c, 22, cy + 2, Math.max(3, Math.round(5 * (1 - t * 0.45))), '#c263ff', '#f7ffd1');
    const sx = 112 + 18 * e;
    pxDiamond(c, -sx, 0, Math.max(4, Math.round(10 * (1 - t * 0.5))), '#dcff52', '#ffffff');
    pxDiamond(c, sx, 0, Math.max(4, Math.round(10 * (1 - t * 0.5))), '#dcff52', '#ffffff');
    const bubbles = lite ? 4 : 8;
    if (t < 0.80) {
      const su = ease(t / 0.80);
      for (let i = 0; i < bubbles; i++) {
        const a = i * (6.283 / bubbles) + 0.4;
        const px = Math.round(Math.cos(a) * (54 + 58 * su) * 1.45);
        const py = Math.round(Math.sin(a) * (28 + 34 * su) * 0.85 - 12 * su);
        c.fillStyle = i % 3 === 0 ? '#bd5cff' : i % 3 === 1 ? '#eaff66' : '#69ff59';
        c.fillRect(px - 2, py - 2, 5, 5);
        c.fillStyle = '#f8ffe0';
        c.fillRect(px - 1, py - 1, 2, 2);
      }
    }
    c.restore();
  }

  // 一帧内仅修改累计值。下一次绘制前最多播放一次声音、启动一次粒子脉冲。
  class StackFeedback {
    constructor() {
      this.items = [];
      this.knifeX = 379;
      this.knifeY = 250;
      this.poisonY = 269;
      this.cool = { knife: 0, poison: 0 };
    }
    clear() {
      this.items.length = 0;
      this.cool.knife = this.cool.poison = 0;
    }
    remove(kind) {
      const i = this.items.findIndex(p => p.kind === kind);
      if (i >= 0) this.items.splice(i, 1);
    }
    gain(kind, amount, total, group, multiplier = false, origin, before) {
      if (!(amount > 0)) return;
      if (kind === 'poison') this.remove('spent');
      const factor = multiplier === true ? 2 : multiplier;
      let p = this.items.find(q => q.kind === kind);
      if (!p) {
        p = { kind };
        this.items.push(p);
      }
      // group 是本次换牌、出击或一轮齐射的轻量标识，不保留事件或战斗快照。
      if (!p.origins || p.group !== group || factor || p.remainder != null) {
        Object.assign(p, { group, amount:0, hideTotal:false, remainder:null, factor, doubleBase:factor ? (before ?? total - amount) : 0, origins:[], pulse:p.pulse ?? 1, age:0, lift:0 });
      }
      p.amount += amount;
      p.total = total;
      p.grade = Math.max(p.doubleBase ? 2 : 0, level(kind, p.amount));
      p.age = 0;
      p.duration = life[p.grade];
      p.dirty = true;
      if (origin && p.origins.length < 4 && !p.origins.includes(origin)) p.origins.push(origin);
    }
    spend(amount, total, group, receiverX = 480) {
      // 已经显示过的加层交给吞毒接替。若同帧直接消费，保留增量，避免闪过旧总数。
      const gain = this.items.find(q => q.kind === 'poison');
      if (gain && !gain.dirty) this.remove('poison');
      else if (gain) gain.hideTotal = !gain.doubleBase;
      let p = this.items.find(q => q.kind === 'spent');
      if (!p) { p = { kind:'spent' }; this.items.push(p); }
      p.amount = p.amount && p.group === group && p.total === total + amount ? p.amount + amount : amount;
      Object.assign(p, { group, total, receiverX, age:0, pulse:0, lift:0, duration:.65, grade:0,
        text:'吞毒 ' + compact(p.amount), detail:'剩 ' + compact(total) + ' 层' });
    }
    settlePoison(total, before) {
      const p = this.items.find(q => q.kind === 'poison');
      if (p && total !== (before ?? p.total)) {
        p.remainder = total;
        p.hideTotal = false;
        p.detail = '结算 ' + compact(before ?? p.total) + ' → ' + compact(total) + ' 层';
        p.age = 0;
      }
    }
    growth(ev, group) {
      const kind = ev.kind + 'Growth';
      let p = this.items.find(q => q.kind === kind);
      if (!p) {
        p = { kind };
        this.items.push(p);
      }
      if (!p.cards || p.group !== group) Object.assign(p, { group, cards:new Map(), name:ev.name, duration:.98 });
      if (p.name !== ev.name) p.name = null;
      const prev = p.cards.get(ev.heroUid) || 0;
      p.cards.set(ev.heroUid, prev + ev.amount);
      p.dirty = true;
      p.age = 0;
    }
    formatGrowth(p) {
      // 同帧永久成长也只排版一次，避免每次新增卡牌都重扫整批。
      const unit = p.kind === 'knifeGrowth' ? '蓄刀' : '挂毒';
      const amounts = Array.from(p.cards.values());
      const same = amounts.every(n => n === amounts[0]);
      const value = same ? (amounts.length > 1 ? '各' : '') + '+' + compact(amounts[0])
        : '合计+' + compact(amounts.reduce((a,b) => a+b, 0));
      const title = p.name ? p.name + (amounts.length > 1 ? '×' + amounts.length : '') : amounts.length + '张牌';
      p.text = title + '  永久' + unit + value;
      p.dirty = false;
    }
    update(dt, stage) {
      this.cool.knife -= dt;
      this.cool.poison -= dt;
      // 退场随倍速加快，声音和闪光的限频仍按真实秒数。
      const visualDt = stage.speed > 1 ? dt * 1.38 : dt;
      for (let i = this.items.length - 1; i >= 0; i--) {
        const p = this.items[i];
        p.age += visualDt;
        if (p.age >= p.duration) { this.items.splice(i, 1); continue; }
        if (p.cards) {
          if (p.dirty) this.formatGrowth(p);
          continue;
        }
        p.pulse += visualDt;
        p.lift += visualDt;
        if (!p.dirty) continue;
        p.dirty = false;
        const knife = p.kind === 'knife';
        if (this.cool[p.kind] <= 0) {
          this.cool[p.kind] = stage.speed > 1 || stage.renderScale < 1 ? .18 : .14;
          p.pulse = 0;
          const a = MT.audio;
          if (knife) a?.playKnifeGain?.(p.grade);
          else a?.playPoisonApply?.(p.grade);
        }
        if (p.doubleBase) {
          const extra = p.amount - p.doubleBase * (p.factor - 1);
          p.text = '剧毒 ×' + p.factor + (extra ? ' +' + compact(extra) : '');
          if (p.remainder == null) p.detail = compact(p.doubleBase) + ' → ' + compact(p.total);
        } else {
          p.text = (knife ? '飞刀 +' : '剧毒 +') + compact(p.amount);
          if (p.remainder == null) p.detail = p.total == null ? '' : '共 ' + compact(p.total) + (knife ? ' 把' : ' 层');
        }
      }
    }
    draw(c, stage) {
      const lite = stage.renderScale < 1 || stage.speed > 1;
      // 二号位有队员时，把蓄刀提示让到敌我之间，避开攻击标签和角色。
      const occupied = !!stage.slotUnits?.[1];
      const kx = occupied ? 777 : this.knifeX;
      const ky = occupied ? 277 : this.knifeY;
      const px0 = (stage.boss?.homeX ?? 955) + 145;
      const py0 = this.poisonY;
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.imageSmoothingEnabled = false;
      for (const p of this.items) {
        const knife = p.kind.startsWith('knife');
        const spent = p.kind === 'spent';
        const x = knife ? kx : px0;
        const baseY = knife ? ky : py0;
        const u = clamp(p.age / p.duration);
        const alpha = clamp((1 - u) * 4.2);
        c.save();
        c.globalAlpha *= alpha;
        if (p.cards) {
          // 主字在最高档会放大 30%，给总数和成长各留独立的一行。
          const gy = baseY + 85 - 19 * ease(u);
          label(c, p.text, knife ? x : x - 105, gy, 23, '#ffe27a', 278, '#140c1f', '#8c4e12');
          c.restore();
          continue;
        }
        const g = p.grade;
        const t = clamp(p.pulse / (g === 3 ? 0.36 : 0.31));
        const liftSpan = spent ? 16 : (20 + g * 3);
        const y = (spent && this.items.some(q => q.kind === 'poison') ? baseY + 51 : baseY) - liftSpan * ease(p.lift / p.duration);

        // 刀影从弃牌原位置沿弧线收束到主字中心 (x, y)，大额增加扇面、金青双轨与王冠闪，不按总把数循环。
        if (knife && t < 1) {
          const blade = MT.KnifeVolley?.gainSprite?.();
          const n = Math.min(maxIcons[g], lite ? 3 : 5);
          const trailCol = KNIFE_TRAIL[g];
          const trailLen = 42 + g * 10;
          const bScale = g === 3 ? 1.16 : g === 2 ? 1.08 : 1.0;
          for (let i = 0; blade && i < n; i++) {
            const pos = p.origins.length ? p.origins[i % p.origins.length] : null;
            const fan = i - (n - 1) / 2;
            const f = ease(t * (1.28 + g * 0.08));
            const fromX = pos?.cx ?? (x - 116 + fan * 48);
            const fromY = pos ? 472 : (y + 88);
            const toX = x + fan * (6 + g * 2.5);
            const toY = y + Math.abs(fan) * 3;
            const arcY = Math.sin(Math.PI * f) * (18 + g * 7);
            const bx = fromX + (toX - fromX) * f;
            const by = fromY + (toY - fromY) * f - arcY;
            const ang = Math.atan2((toY - fromY) - (1 - 2 * f) * (18 + g * 7) * 2.2, (toX - fromX) || 1);
            c.save();
            c.globalAlpha *= clamp((1 - t) * 3.8);
            c.translate(bx, by);
            c.rotate(ang);
            if (g === 3) {
              c.fillStyle = '#4ceeff';
              c.fillRect(-trailLen - 16, -3, trailLen, 6);
            }
            c.fillStyle = trailCol;
            c.fillRect(-trailLen - 14, -2, trailLen, g >= 2 ? 4 : 3);
            c.drawImage(blade, -32 * bScale, -12 * bScale, 68 * bScale, 24 * bScale);
            c.restore();
          }
        }
        if (!knife && t < 1) {
          // 毒液像素滴在 Boss 身上炸开，吞毒时反向回流；零独立粒子对象。
          c.save();
          c.globalAlpha *= clamp((1 - t) * 4);
          const n = lite ? (g >= 2 ? 5 : 3) : (4 + g * 3);
          for (let i = 0; i < n; i++) {
            const a = i * 2.399;
            const radius = (22 + g * 11 + (i % 3) * 10) * ease(t);
            const dx = spent ? 940 - (940 - p.receiverX) * ease(t) : 944;
            const px = Math.round(dx + Math.cos(a) * radius);
            const py = Math.round((spent ? 348 : 338) + Math.sin(a) * radius - (spent ? 96 : 52) * Math.sin(Math.PI * t));
            const r = (g === 3 && (i % 3 === 0)) ? 5 : (3 + (i % 2));
            c.fillStyle = g >= 2 && (i % 3 === 0) ? '#32104a' : '#124a2e';
            c.fillRect(px - r - 1, py - r - 1, 2 * r + 2, 2 * r + 2);
            c.fillStyle = g === 3 && (i % 3 === 0) ? '#e8ff59' : (g >= 2 && (i % 3 === 1) ? '#c263ff' : (i & 1 ? '#5ce858' : '#bfff73'));
            c.fillRect(px - r, py - r, 2 * r, 2 * r);
            c.fillStyle = '#f4ffe0';
            c.fillRect(px - r, py - r, 2, 2);
          }
          c.restore();
        }
        // 最高档极短 2px 硬震颤，增强重手质感但不抖糊
        const jx = (g === 3 && !spent && t < 0.24) ? ((Math.floor(t * 90) & 1) ? 2 : -2) : 0;
        c.translate(Math.round(x + jx), Math.round(y));
        const punch = 1 + TIER_PUNCH[g] * Math.sin(Math.PI * clamp(t * 2.2));
        c.scale(punch, punch);
        if (!spent && t < 0.92) {
          if (knife) drawKnifeAura(c, g, t, lite);
          else drawPoisonAura(c, g, t, Boolean(p.doubleBase), lite);
        }
        if (spent) {
          label(c, p.detail ? p.text + ' · ' + p.detail : p.text, 0, 0, 23, '#d6ffa8', 228, '#170a26', '#2c6634');
        } else if (p.text) {
          const sz = TIER_SIZE[g];
          const mw = TIER_WIDTH[g];
          const fill = t < 0.12 ? '#fffef0' : (knife ? KNIFE_FILL[g] : POISON_FILL[g]);
          const stroke = knife ? KNIFE_STROKE[g] : POISON_STROKE[g];
          const shade = (!lite || g >= 2) ? (knife ? KNIFE_SHADE[g] : POISON_SHADE[g]) : null;
          label(c, p.text, 0, 0, sz, fill, mw, stroke, shade);
          if (p.detail && !p.hideTotal) {
            const dy = Math.round(sz * 0.56 + 13);
            const dCol = knife ? KNIFE_DETAIL[g] : POISON_DETAIL[g];
            label(c, p.detail, 0, dy, g === 3 ? 24 : 23, dCol, mw, stroke, null);
          }
        }
        c.restore();
      }
      c.restore();
    }
  }
  MT.StackFeedback = StackFeedback;
})();
