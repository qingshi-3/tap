// Two halves wind around the merchandise. Draw the far and near sides on
// separate transparent planes so the actual shop art occludes the rear links.
(function () {
  const clamp = t => Math.min(1, Math.max(0, t));
  const TAU = Math.PI * 2;
  function plane(side) {
    const layer = window.MT.createFxSurface('shop_chain', 360, 320, null, 'shop-chain chain-' + side);
    if (!layer) return null;
    layer.canvas.setAttribute('aria-hidden','true');
    layer.ctx.setTransform(2, 0, 0, 2, 180, 0);
    return layer;
  }

  function link(c, x, y, angle, length, roll, near) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    const h = 1 + 4.4 * Math.abs(Math.cos(roll));
    c.beginPath();
    c.ellipse(0, 0, length, h, 0, 0, TAU);
    const band = (w, color, dy) => {
      c.translate(0, dy);
      c.strokeStyle = color;
      c.lineWidth = w;
      c.stroke();
      c.translate(0, -dy);
    };
    band(6.8, '#090815', 1);
    band(4.3, '#505475', .6);
    band(3, near ? '#a6bad6' : '#70839e', -.6);
    if (near) {
      band(1.2, '#f5fbff', -1.5);
      c.fillStyle = '#fff';
      c.fillRect(-3, -h-2, 5, 1.6);
    }
    c.restore();
  }

  function clasp(c, y, time, opening) {
    const t = opening ? clamp(time / 205) : clamp((time-255) / 285);
    const rise = opening ? t*t : (1-t)**3;
    if (rise >= 1) return;
    c.save();
    c.globalAlpha = clamp((1-rise)*2);
    c.translate(0, y - rise*34 + (opening ? 0 : Math.sin(t*TAU)*6*(1-t)));
    c.rotate(opening ? -t*.55 : Math.sin(t*TAU)*.19*(1-t));
    const scale = opening ? 1-t*.25 : 1+rise*.42;
    c.scale(scale, scale);
    c.save();
    c.translate(0, opening ? -8*clamp(t*3) : -8*clamp(1-t*3));
    c.beginPath();
    c.moveTo(-10, 8); c.lineTo(-10,-4);
    c.arc(0,-4,10,Math.PI,TAU); c.lineTo(10,2);
    for (const [w,color] of [[10,'#170f1b'],[6,'#738299'],[3,'#f4fbff']]) {
      c.lineWidth=w; c.strokeStyle=color; c.stroke(); c.translate(-.5,-.5);
    }
    c.restore();
    const rect = (color,x,y,w,h) => { c.fillStyle=color; c.fillRect(x,y,w,h); };
    rect('#180e14',-19,-2,38,28); rect('#180e14',-16,-5,32,34);
    rect('#88431b',-16,0,32,24); rect('#cca04b',-13,0,26,26);
    rect('#ffc34d',-16,-1,32,21); rect('#dc7623',-14,12,28,9);
    rect('#ffed9c',-13,-3,26,4); rect('#fff7c9',-16,1,3,14);
    rect('#ffde74',-12,20,24,2); rect('#ac5823',13,1,3,18);
    rect('#301527',-5,4,10,8); rect('#301527',-3,3,6,15);
    rect('#ffeb8b',-3,18,6,1.5);
    c.restore();
  }

  function sparkle(c, y, t) {
    if (t <= 0 || t >= 1) return;
    c.save();
    c.fillStyle = '#ffdf84';
    c.globalAlpha = 1-t;
    for (let j=0; j<9; ++j) {
      const a = TAU*j/9;
      const r = 16 + (1-(1-t)**2)*(j%2 ? 23 : 37);
      const x = Math.sin(a)*r, v = y + Math.cos(a)*r + 16*t*t;
      c.fillRect(x-1, v-4, 2, 8);
      c.fillRect(x-4, v-1, 8, 2);
    }
    c.restore();
  }

  function wind(button, mode) {
    button.querySelectorAll('.shop-chain').forEach(c => c.remove());
    const opening = mode === 'out';
    const still = !mode || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still && opening) return;
    // The lock label already reflects the transaction. Attach both decorative
    // planes together so a failed front layer never leaves a stray rear chain.
    const rear = plane('back'), near = rear && plane('front');
    if (!near) return;
    button.append(rear.canvas, near.canvas);
    const back = rear.ctx, front = near.ctx;
    const slot = button.classList.contains('camp-goods-slot');
    const foil = button.querySelector('.camp-pack-foil');
    const radius = slot ? 47 : foil ? foil.offsetWidth/2 + 4 : 55;
    const waist = slot ? 63 : 76;
    const count = slot ? 9 : 11;
    const start = performance.now();
    function frame(now) {
      if (!near.canvas.isConnected) return;
      const ms = still ? 650 : now-start;
      if (opening && ms >= 490) {
        rear.canvas.remove(); near.canvas.remove(); return;
      }
      back.clearRect(-90,0,180,160); front.clearRect(-90,0,180,160);
      const snap = Math.sin((ms-300)/25) * clamp(1-Math.abs(ms-330)/95);
      for (const side of [-1,1]) {
        const progress = opening ? 1-clamp((ms-90-(side+1)*22)/340) : clamp((ms-(side+1)*18)/302);
        const loose = 1-progress;
        const rx = radius + loose*19 - (opening ? 0 : snap*2);
        // Project a tilted ring. Alternate the roll of neighboring metal links.
        for (let i=count-1; i>=0; --i) {
          const a = Math.PI*(.72*loose+(i+.5)/count);
          if (a > Math.PI) continue;
          const z = Math.cos(a), x = side*rx*Math.sin(a);
          const y = waist + z*19 - x*.11 + loose*(opening ? 27 : -26) + (opening ? 0 : snap*2);
          const dx = rx*z, dy = -19*Math.sin(a)*side - dx*.11;
          const angle = Math.atan2(dy, dx);
          link(z<0 ? back : front, x, y, angle, 4.1+Math.abs(z)*5, i*Math.PI/2+loose*4+.23, z>=0);
        }
      }
      clasp(front, waist+19, ms, opening);
      sparkle(front, waist+19, opening ? ms/205 : (ms-313)/286);
      if (ms < 600) requestAnimationFrame(frame);
    }
    frame(start);
  }

  function sound(audio, on) {
    if (!audio?.noise || !audio.tone) return;
    for (let i=0; i<5; ++i) {
      audio.noise(.041, .078, on ? 2800+i*340 : 4150-i*370, (on ? 0 : .06)+i*.048,
        {kind:'white',filterType:'bandpass',Q:4,attack:.001});
    }
    audio.tone(on ? 420 : 510, .068, 'triangle', .11, on ? .31 : 0, on ? 210 : 910, {attack:.001});
    audio.noise(.057, .12, 1800, on ? .31 : 0, {filterType:'bandpass',Q:2,attack:.001});
  }
  window.MT.ShopChain = {wind, sound};
})();
