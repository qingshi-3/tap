// 普通蓝盾。以桥面为原点，每格 2px，按战斗时钟采样。加盾在人物背后，受击在迎敌侧。
(function () {
  const blue = '#367eec', aqua = '#53d6ff', ice = '#a0f7ff', white = '#f6ffff';
  const clamp = t => Math.max(0, Math.min(1, t));
  const out = t => 1 - (1-clamp(t)) ** 3;
  function dot(c, x, y, col, w=1, h=1) {
    c.fillStyle = col;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function glint(c, x, y, r) {
    if (r < 1) return;
    x = Math.round(x); y = Math.round(y);
    const light = c.createRadialGradient(x,y,0,x,y,2.3*r);
    light.addColorStop(0, '#50f5ffda');
    light.addColorStop(.38, '#2694ff66');
    light.addColorStop(1, '#1378ff00');
    dot(c, x-3*r,y-3*r,light,6*r,6*r);
    for (let i = -r; i <= r; i++) {
      const w = Math.floor((r-Math.abs(i))**2 / (r*2.5));
      dot(c, x-w,y+i, Math.abs(i) > r*.65 ? aqua : ice,2*w+1);
    }
    const a = Math.ceil(r*.64);
    dot(c,x-a,y,ice,2*a+1);
    dot(c,x,y-1,white,1,3);
  }

  // 加盾时沿人物两侧升起的护边。
  function bevel(k) {
    return 4*k*k + 7*Math.max(0,(k-.56)/.44);
  }

  // 星屑沿两侧的护边升起。中间留给角色轮廓。
  const stars = [[-1,0,29,41,4],[1,.08,28,34,3],[1,.21,22,51,4],
    [-1,.23,21,28,2]];
  function gain(c, t) {
    for (const side of [-1,1]) {
      const top = out((t-.05)*1.9);
      for (let j=0; j<44*top; j++) {
        const k = j/44;
        const edge = side*(31-bevel(Math.abs(2*k-1))*.72);
        const y = -5-j;
        const shine = clamp(1-6*(top-k));
        c.globalAlpha = clamp((top-k)*12)*clamp((.93-t)*3)*clamp(5*k)*clamp(8*(1-k));
        dot(c,edge-(side===1 ? 5 : 0),y,'#247aff55',6);
        dot(c,edge-side,y,blue,2);
        dot(c,edge,y,shine>.35 ? white : aqua);
        if (k>.24 && k<.72) dot(c,edge-side*4,y,'#a0f7ff99');
      }
      const p = out(t*1.85);
      for (let i=0;i<30;i++) {
        const k = i/30;
        const f = clamp(1-Math.abs(p-k)*2.3)*clamp((.68-t)*4);
        if (!f) continue;
        c.globalAlpha = f;
        const y = -3-5*k**4;
        dot(c,side*i,y-1,blue,1,3);
        dot(c,side*i,y,f>.7 ? white : aqua);
      }
    }
    for (const [side,delay,radius,height,size] of stars) {
      const p = (t-delay)/(1-delay);
      if (p<=0 || p>=1) continue;
      const x = side*(radius - 6*(1-p)**3 - 3*p*p);
      const y = -4-height*(p*(1.72-.72*p));
      const f = clamp(p*6)*clamp((1-p)*3.4);
      for (let j=1; j<=10 && y+j < -3; j++) {
        c.globalAlpha = f*(1-j/11)*(1-p);
        dot(c,x-side*(j/8),y+j,j<4 ? aqua : blue, j<4 ? 2 : 1);
      }
      c.globalAlpha = f;
      glint(c,x,y,Math.round(1+size*Math.sin(Math.PI*p)**4));
    }
  }

  // 斜向玩家的筝形盾。上沿分出两肩，下沿收成一个尖角。预先把盾面分成三块像素行。
  const plate = [];
  for (let y=-23; y<=23; y++) {
    let run;
    for (let x=-18; x<=15; x++) {
      const u = Math.abs(x)/(x<0 ? 18 : 15);
      const top = -23 + Math.round(4*Math.min(1,u*1.35));
      const bottom = 23 - Math.round(10*u+14*u**4);
      const rim = Math.min(y-top, (bottom-y)*.72, (1-u)*16);
      if (rim<0) continue;
      const seam = Math.round(y*.18) + (y < -11 ? 2 : y < -6 ? -1 : y < -2 ? 2 : 0);
      const cut = -2 + Math.round(Math.abs(x)*.43) + (Math.abs(x)>8 ? -3 : 0);
      const piece = y>=cut ? 2 : x<seam ? 0 : 1;
      const split = y===cut || (y<cut && x===seam);
      const lit = x>=0;
      const stud = Math.abs(x)+Math.abs(y+3);
      let color;
      if (rim<.65) color = '#103575';
      else if (rim<1.6) color = y-top<2 || lit ? white : aqua;
      else if (rim<3) color = lit ? aqua : blue;
      else if (rim<4) color = '#0a4595';
      else if (rim<5) color = '#85e8ff';
      else if (stud<=4) color = stud===4 ? '#123777' : y<-3 ? white : lit ? aqua : blue;
      else if (x===0) color = ice;
      else if (x===-1) color = blue;
      else if (y<-3-Math.abs(x)*.72) color = lit ? '#54cbfbdf' : '#2f98e5de';
      else color = lit ? '#1a82d8de' : '#1252abc9';
      if (run && run.piece===piece && run.color===color && run.split===split) run.w++;
      else {
        run = {x,y,w:1,piece,color,split};
        plate.push(run);
      }
    }
  }

  const drift = [[-5,-9],[13,-6],[3,7]];
  function impact(c, t, broken) {
    const push = 4*out(t*6) - 6*out((t-.17)*3.6) + 2*out((t-.5)*3);
    const x = 9-Math.round(push);
    const crack = broken && t>.09;
    const open = broken ? out((t-.2)*1.85) : 0;
    const fade = clamp((broken ? .72-t : 1-t)*4);
    c.globalAlpha = fade;
    for (const row of plate) {
      const [dx,dy] = drift[row.piece];
      const sx = x+row.x+Math.round(dx*open-row.y*.11), sy = row.y+dy*open;
      dot(c,sx,sy,crack && row.split ? white : row.color,row.w);
      // 受力后反光从右肩扫向左下沿。
      if (!crack) {
        const shine = Math.round((row.y+32-100*t)/.65)-row.x;
        const left = Math.max(0,shine-3), right = Math.min(row.w,shine+4);
        if (right>left) dot(c,sx+left,sy,'#c8faff88',right-left);
      }
    }
    c.globalAlpha = clamp(1-3.8*t);
    glint(c,x+9,-3,Math.round(11*(1-3.8*t)));
    const count = broken ? 9 : 6;
    for (let i=0; i<count; i++) {
      const a = -1.72+i*3.44/(count-1);
      const d = (5+out(t)*(i%2 ? 18 : 30))*(broken ? 1 : .72);
      const sx = x+10+Math.cos(a)*d, sy = -3+Math.sin(a)*d+(broken ? 17*t*t-5*t : 0);
      c.globalAlpha = clamp((1-t)*2.4);
      if (!broken) {
        const tail = .52+.48*out(t*1.5);
        for (let f=tail; f<1; f+=.04) dot(c,x+10+(sx-x-10)*f,sy*f,aqua);
        dot(c,sx,sy,white,2,2);
        continue;
      }
      const len = Math.ceil((i%3+2)*(1-t*t));
      const spin = a + t*(i%2 ? 4 : -5);
      for (let j=-len;j<=len;j++) {
        const px=sx+j*Math.cos(spin), py=sy+j*Math.sin(spin);
        const w=Math.round((len-Math.abs(j))*.55);
        dot(c,px-w,py,blue,w*2+1,2);
        dot(c,px-w,py,j<0 ? ice : aqua,w+1);
      }
    }
  }
  window.MT.GuardFx = {
    draw(c, cue, time, floor) {
      const t = (time-cue.at)/(cue.end-cue.at);
      if (t<0 || t>=1) return;
      c.save();
      c.translate(Math.round(cue.x),floor);
      c.scale(2,2);
      if (cue.kind==='gain') gain(c,t);
      else {
        c.translate(0,-32);
        impact(c,t,cue.kind==='break');
      }
      c.restore();
    }
  };
})();
