// Hand-pixelled porcelain bowls. Art and the flight target share a 112 × 34 grid.
const W = 112, H = 34;
const center = (index, every) => Math.round(W * (Math.min(index, every - 1) + .5) / every);
export function riceSlot(index, every = 3) {
  return { x:center(index, every) / W, y:14 / H };
}

// Each row is centred on the bowl. The same wave crest is glazed in two palettes.
const bowl = [
  'KKGGGYYYYYYYYYYYYYYYYYYGGGKK',
  'KBGGGGGGGGGGGGGGGGGGGGGGGGBK',
  'KBDCCLLLLLLLLLLLLLLLLCCDBK',
  'KBCLLWWLLCCCLLLLWWWLLLCDBK',
  'KBCWWLCLLWLLLLWWLCCCCDBK',
  'KBLWCLWWLCCLLWWCLLLCCDBK',
  'KBLLWLCCCLWWLCCLCCDBBK',
  'KBDLCCCLLCCCLCCDBK',
  'KBDCCCLLCCCDBK',
  'KBBBBBBBBBBK',
  'KDGYYYYYYGDK',
  'KKKKKKKKKKKK'
];
const empty = [
  'KKKKKKKKKKKKKKKKKKKK',
  'KGGYYYYYYYYYYYYYYYYYYGGK',
  'KYGGBBBBBBBBBBBBBBBBBBGGYK',
  'KYGKKKKKKKKKKKKKKKKKKKKKKGYK',
  'KYGBBBBBBBBBBBBBBBBBBBBBBGYK'
];
const rice = [
  'KKKKKK',
  'KKWWWWWWKKKK',
  'KKWWWWWWTWWWWWKK',
  'KWWTWWWWWWWWWWWTTK',
  'KKWWWWWWWWWWWTWWWWTTKK',
  'KWWWWWWTWWWWWWWWWWWTTJK',
  'KWWTWWWWWWWWWWWWTWWTTTJK',
  'KKWWWWWWWWTWWWWWWWWTTTTJJK',
  'KWWWWTWWWWWWWWWTWWWWTJJTJK',
  'KTWWWWWWWWWWWWWWWWTTTTJJJK',
  'KGTWWWWWTWWWWWWWTTTTJJJJJJGK',
  'KYGTTTTWWWWWTTTTJJJJJJJJJGYK',
  'KYYGGJJJJJJJJJJJJJJJJJJGGYYK'
];
const fullGlaze = {
  K:'#0a1735', B:'#143879', D:'#1c5ca3', C:'#268bcd', L:'#49c8ec',
  W:'#fffefa', T:'#e1f4fd', J:'#9fc7ec', G:'#e09736', Y:'#ffed99'
};
const coolGlaze = {
  K:'#0a1427', B:'#152845', D:'#223657', C:'#314b70', L:'#47688a',
  W:'#7496ac', G:'#60809b', Y:'#a0bad2'
};

function rows(ctx, art, palette, top) {
  for (let i = 0; i < art.length; i++) {
    const line = art[i], left = -(line.length >> 1);
    for (let x = 0; x < line.length;) {
      let end = x + 1;
      while (line[end] === line[x]) end++;
      ctx.fillStyle = palette[line[x]];
      ctx.fillRect(left + x, top + i, end - x, 1);
      x = end;
    }
  }
}

// The hand-end evolution can collect more bowls than fit on the counter.
const digits = [0x7b6f,0x2c97,0x73e7,0x73cf,0x5bc9,0x79cf,0x79ef,0x7249,0x7bef,0x7bcf];
function surplus(ctx, amount) {
  const text = String(amount);
  const w = (text.length+1)*8;
  const x = 16 - w;
  ctx.fillStyle = '#101b39';
  ctx.fillRect(x-2, 18, w+4, 14);
  ctx.fillStyle = '#ffdb76';
  ctx.fillRect(x-1, 19, w+2, 12);
  ctx.fillStyle = '#112449';
  ctx.fillRect(x, 20, w, 10);
  ctx.fillStyle = '#fff5b2';
  for (let i = -1; i < text.length; i++) {
    const glyph = i < 0 ? 0x0aa8 : digits[Number(text[i])];
    for (let b = 0; b < 15; b++) {
      if (glyph & (1 << (14-b))) ctx.fillRect(x+1+(i+1)*8+2*(b%3), 20+2*Math.floor(b/3), 2, 2);
    }
  }
}

function twinkle(ctx, x, y, r) {
  ctx.fillStyle = '#ffd765';
  ctx.fillRect(x-r, y, r*2+1, 1);
  ctx.fillRect(x, y-r-1, 1, r*2+3);
  ctx.fillStyle = '#ffffec';
  ctx.fillRect(x-1, y-1, 3, 3);
}

function drawBowl(ctx, filled, full, extra, landing, spent) {
  const glaze = filled ? fullGlaze : coolGlaze;
  const glow = Math.max(full ? .48 : 0, landing, spent);
  if (glow) {
    const halo = ctx.createRadialGradient(0, 17, 8, 0, 17, 18);
    halo.addColorStop(0, spent ? '#ffe98e' : '#62ebff');
    halo.addColorStop(1, 'rgba(78,189,255,0)');
    ctx.globalAlpha = glow;
    ctx.fillStyle = halo;
    ctx.fillRect(-18, 0, 36, 34);
    ctx.globalAlpha = 1;
  }
  const bounce = Math.round(3 * landing * Math.sin(landing * Math.PI * 1.7));
  ctx.translate(0, -bounce);
  rows(ctx, filled ? rice : empty, glaze, filled ? 5 : 13);
  rows(ctx, bowl, glaze, 18);
  if (extra) surplus(ctx, extra);
  if (full || landing) {
    // Heat wisps travel up from the snowy crest and disappear into the air.
    for (let k = -1; k <= 1; k++) {
      const y = Math.round(3 * landing) + Math.abs(k);
      ctx.fillStyle = '#96d8ed';
      ctx.fillRect(k*5, y+2, 1, 2);
      ctx.fillStyle = '#e2ffff';
      ctx.fillRect(k*5-1, y, 1, 2);
    }
  }
  if (landing || spent) {
    const fade = Math.max(landing, spent);
    const x = 16 - Math.round(fade * 6);
    ctx.globalAlpha = Math.min(1, fade * 2);
    twinkle(ctx, -x, 5+Math.round(fade*6), 3);
    twinkle(ctx, x, 9+Math.round(fade*5), 2);
    if (spent) twinkle(ctx, 0, 3+Math.round(spent*12), 3);
    ctx.globalAlpha = 1;
  }
}

export function createRiceGauge(canvas, opts = {}) {
  canvas.width = W*2;
  canvas.height = H*2;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  let raf = 0, started = 0, count = 0, every = 0, previous = 0;
  function render(now) {
    const fade = Math.max(0, 1 - (now-started) / 380);
    const active = Math.min(count, every) - 1;
    ctx.save();
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < every; i++) {
      ctx.save();
      ctx.translate(center(i, every), 0);
      drawBowl(ctx, i < count, count >= every,
        i === every-1 && count > every ? count-every+1 : 0,
        count > previous && i === active ? fade : 0,
        i >= count && i < previous ? fade : 0);
      ctx.restore();
    }
    ctx.restore();
    raf = fade > 0 && count !== previous ? requestAnimationFrame(render) : 0;
  }
  function start() {
    const next = opts.count || 0, slots = opts.every || 3;
    opts.flash = 0;
    if (next === count && slots === every) return;
    if (raf) cancelAnimationFrame(raf);
    previous = every === slots ? count : next;
    every = slots;
    count = next;
    started = performance.now();
    render(started);
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = every = 0;
  }
  start();
  return { opts, start, stop };
}
