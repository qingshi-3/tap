// One strike fills one bowl. Each grain has its own path within the same flight clock.
import { createRiceGauge, riceSlot } from './rice-gauge.js';

const grain = [
  '     ddddd   ',
  '   ddwwwwwdd ',
  '  dwwwwwwwwhd',
  ' dwwwwwwwwwhd',
  'dwwwwwwwwhhcd',
  'dwwwwwwhhccd ',
  'dhwwwhcccdd  ',
  ' dcccdddd    ',
  '  ddd        '
];
const colors = { d:'#173758', c:'#9ad8ed', h:'#fff0b5', w:'#fffffc' };

function pearl(ctx, x, y, angle, scale) {
  ctx.save();
  ctx.translate(Math.round(x),Math.round(y));
  ctx.rotate(angle);
  ctx.scale(scale,scale);
  for (let row=0;row<grain.length;row++) {
    const line = grain[row];
    for (let i=0; i<line.length;) {
      let j=i+1;
      while (line[j]===line[i]) j++;
      if (line[i]!==' ') {
        ctx.fillStyle=colors[line[i]];
        ctx.fillRect(i-6,row-4,j-i+.18,1.18);
      }
      i=j;
    }
  }
  ctx.restore();
}

function star(ctx,x,y,r) {
  x=Math.round(x); y=Math.round(y); r=Math.round(r);
  ctx.fillRect(x-1,y-r,3,2*r+1);
  ctx.fillRect(x-r,y-1,2*r+1,3);
  if (r>4) ctx.fillRect(x-2,y-2,5,5);
}

function scatter(ctx,x,y,p,full) {
  const radius = (full ? 44 : 32)*Math.sqrt(p);
  ctx.globalAlpha=1-p;
  for(let i=0;i<9;i++){
    const angle=i*2*Math.PI/9;
    ctx.fillStyle=['#ffdb75','#fffdf0','#6cf0ff'][i%3];
    star(ctx,x+radius*Math.cos(angle),y+radius*.8*Math.sin(angle)-9*p,2+4*(1-p));
  }
}

// Departure, arrival, arc offset in stage pixels, size, initial tilt and spin.
// The stagger is fixed so the spread is stable across frames and independent of game RNG.
const grains = [
  [0,   .78,  -9, 1.18,  .2,  1.6],
  [.04, .83, -39,  .99, -.7,  1.2],
  [.03, .88,  28, 1.26,  .9, -1.7],
  [.09, .84,   3, 1.11, -.4, -1.2],
  [.07, .94, -19, 1.31,  .4,  1.8],
  [.12, .90,  42,  .95, 1.3, -1.2],
  [.15, .89, -46, 1.06,  .6, -1.4],
  [.13, .97,  12, 1.24, -.5,  1.6],
  [.19, .95,  -8, 1.04, -.7,  1.8],
  [.22, .93,  32, 1.18,  .7,  1.2],
  [.21, 1,   -30, 1.16,  .1, -1.1],
  [.26, .99,   4,  .97,  .8, -1.5]
];

function draw(ctx, flight) {
  const {t,dur,sx,sy,tx,ty,ready}=flight;
  if(t<0) return;
  ctx.save();
  ctx.globalCompositeOperation='source-over';
  if (t>=dur) {
    scatter(ctx,tx,ty,Math.min(1,(t-dur)/.22),ready);
  } else {
    if(t<.15) scatter(ctx,sx,sy,t/.15,false);
    const phase=t/dur;
    const distance=sx-tx;
    const reach=Math.min(1,distance/750);
    const lift=distance*.058;
    const tint=ready?'#ffdb75':'#74eaff';
    // Keep the silhouettes separate. Just a few flecks follow each grain, no solid trail.
    for (let i=0;i<grains.length;i++) {
      const [start,end,offset,size,tilt,spin]=grains[i];
      const p=(phase-start)/(end-start);
      if(p<0 || p>=1) continue;
      const u=p*(.55+p*(1.35-.9*p));
      const arc=4*u*(1-u);
      const arcHeight=lift-offset*reach;
      const x=sx-distance*u;
      const y=sy+(ty-sy)*u-arcHeight*arc;
      const scale=size*(.72+.28*arc);
      ctx.fillStyle=tint;
      for(let j=1;j<=2;j++) {
        const v=Math.max(0,u-j*.021);
        ctx.globalAlpha=arc*(j === 1 ? .78 : .38);
        const r=j===1?3:2;
        ctx.fillRect(Math.round(sx-distance*v),Math.round(sy+(ty-sy)*v-4*v*(1-v)*arcHeight),r,r);
      }
      ctx.globalAlpha=1;
      pearl(ctx,x,y,tilt+spin*p,scale);
      if(i%4===1 && arc>.5) {
        ctx.fillStyle='#fff4c7';
        star(ctx,x+10,y-8,3*arc);
      }
    }
  }
  ctx.restore();
}

export const riceCharge = {
  label:'米饭', className:'rice-gauge', mount:createRiceGauge, slot:riceSlot,
  duration:.46, draw
};
