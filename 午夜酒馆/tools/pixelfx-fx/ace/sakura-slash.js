// 露西娅 · 斜落、回挑、横向居合。坐标原点是首领胸口。
import { Particles, Lights, P, Rng, fit, sparkle, flare, WHITE, TAU } from "../../core/index.js";
import { clamp, smooth, ease } from "../../core/math.js";
import { Petals, blossom, CRIMSON, SAKURA, EMBER } from "./_sakura.js";

export const meta = {
  name: "Ace sakura slash",
  desc: "A descending cut, rising riposte and foreshortened draw cut scatter cherry petals.",
  tags: ["melee", "slash", "sword", "sakura", "crimson", "one-shot", "ace"],
  size: [252, 188],
  origin: [126, 100],
  duration: 1.7,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: CRIMSON, petals: SAKURA, sparks: EMBER, level: 1, seed: 3 },
};

// 每一刀都经过胸口 (0,0)。前景大、掠过侧面时窄，出刃和收锋沿弧线分别推进。
// 第一刀按 x 扫落，第二刀换成按 y 向上挑，居合沿最浅的斜面切过。
function swing(p, h, dt, C) {
  if (dt < -.04 || dt >= .205) return;
  const up=h.index===1, fin=h.index===2;
  const reach=fin?100:up?68:66;
  const v0=smooth(-.04,.08,dt+.02*smooth(-.04,0,dt));
  const head=(up && v0<.5) ? .41*(2*v0-1) : 2*v0-1;
  const start=up?-.41:-1;
  const tail=start+(1-start)*smooth(.038,.202,dt);
  const flex=smooth(-.04,.11,dt);
  const fade=1-smooth(.063,.178,dt);
  const width=(fin?9:13)*(.22+.78*Math.sin(Math.PI*clamp((dt+.046)/.21)));
  const arc=q=>fin? q*(-5+5*flex)+q*q*(10-27*flex):
    up? q*(78-23*flex)-q*q*(19+21*flex): q*(45-20*flex)-q*q*(30-16*flex);
  const peak=arc(head), tip=head*reach;
  const x=up?peak:tip,y=up?-tip:peak;
  // 分离深色刀背、绯色余焰、白色刃口。细痕只占一段，沿刃锋抽走。
  p.shade(up?-89:-reach,up?-reach:fin?-30:-82,up?80:reach,up?reach:fin?31:58,(xx,yy,out)=>{
    const q=(up?-yy:xx)/reach;
    if(q<tail||q>head)return;
    const v=clamp((q-tail)/(head-tail||1));
    const bell=Math.sin(Math.PI*v);
    const angle=up?-1:1;
    const dist=((up?xx:yy)-arc(q))*angle;
    const w=width*Math.pow(bell,.68)*(.43+v*.94);
    const d=dist/(w+.35);
    out.a=fade;
    if(d<.09&&d>-.29){out.k=fade*.52;return WHITE}
    if(d>=.09&&d<.28)return C[6];
    if(d>-.56&&d<-.29)return C[5];
    if(d<-.56&&d>-1)return C[4];
    if(d>=.28&&d<.46)return C[3];
    if(d< -1&&d> -1.6){out.a*=.95;return C[2]}
    if(d< -1.83&&d> -2.02&&v>.08&&v<.79)return C[4];
    if(Math.abs(dist-w*.55-3*bell)<.65&&v>.2&&v<.92)return C[5];
    const glow=1-Math.min(1,Math.abs(dist)/(w*1.8+3));
    if(glow>0){out.l=C[4];out.k=glow*.44*fade}
  });
  // 挥过受击点的尖锐亮丝沿切线拖出，末刀只在近处留一道金白闪线。
  if (dt>0 && dt<.125) {
    const k=dt/.125;
    const angle=fin?-.025:up?-.94:.56;
    for(let j=0;j<7;j++){
      const a=angle+(j-3)*.101;
      const side=j%3===0?-1:1;
      const len=(j%2?53:75)*side*(.67+.33*k);
      const dx=Math.cos(a)*len,dy=Math.sin(a)*len;
      if(dy>29)continue;
      p.line(dx*k,dy*k,dx,dy,j%2?C[5]:WHITE,(1-k)*.85);
    }
  }
  if (dt < .058) {
    const k=1-smooth(.014,.055,dt);
    p.glow(x,y,14,C[4],.8*k);
    sparkle(p,x,y,9*k,WHITE,C[5],k);
  }
}

export function create(o) {
  const C = fit(o.palette, 8), S = fit(o.petals, 5), Rg = new Rng(o.seed);
  const level = clamp(Math.round(o.level || 1), 1, 3);
  const ps = new Particles({ rng: Rg, ground: () => 70, sparks: o.sparks });
  const petals = new Petals(Rg, { gravity: 46, drag: 3.4, sway: 16, floor: 70 });
  const lights = new Lights();
  const hits = (o.hitTimes || [.04,.15,.26]).slice(0,level).map((t,index)=>({ t,index,done:false }));
  const last = hits[hits.length - 1].t;
  let t = 0;

  const burst = (n, spd, big) => {
    for (let i = 0; i < n; i++) {
      const a = Rg.range(0, TAU), sp = Rg.range(spd * 0.35, spd);
      petals.add(Rg.range(-4, 4), Rg.range(-4, 4), Math.cos(a) * sp * 1.15, Math.sin(a) * sp * 0.85 - Rg.range(10, 50), Rg.range(0.8, 1.35), big ? Rg.range(0.6, 1.25) : Rg.range(0.3, 0.9), Rg.range(0, 0.05));
    }
  };

  return {
    update(dt) {
      t += dt;
      for (const h of hits) {
        if (h.done || t < h.t) continue;
        h.done = true;
        const final = h.t === last;
        lights.add(0, 0, final ? 46 : 29, C[4], final ? .68 : .42, final ? .28 : .15);
        const angle=[.58,-1.07,-.04][h.index];
        for (let i=0;i<(final?17:9);i++) {
          const a=angle+Rg.range(-.52,.52)+(i%4===0?Math.PI:0);
          const sp=Rg.range(110,395);
          ps.spawn(P.SPARK, 0,0,Math.cos(a)*sp, Math.sin(a)*sp,Rg.range(.12,.29));
        }
        burst(final ? 10 + level * 4 : 4, final ? 150 + level * 25 : 110, final);
        for (let i = 0; i < (final ? 10 : 4); i++) {
          const a = Rg.range(0, TAU), sp = Rg.range(40, 120);
          ps.spawn(P.MOTE, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp - 20, Rg.range(0.3, 0.6), Rg.pick([C[5], C[6], S[3]]), 0.6);
        }
      }
      ps.update(dt);
      petals.update(dt);
      lights.update(dt);
    },
    drawBack(p) {
      // 斩中瞬间身后一团绯红光
      const k = 1 - smooth(last, last + 0.5, t);
      if (t > hits[0].t) p.glow(0, 0, 56 + level * 8, C[3], 0.35 * k);
    },
    draw(p) {
      for (const h of hits) swing(p,h,t-h.t,C);
      const age=t-last;
      if(age>=0&&age<.17) flare(p,0,0,22*(1-age/.17),.92*(1-age/.17),[C[4],C[5],C[6],WHITE]);
      // 最后一刀散开后才露出淡淡的花纹，留出命中时的剪影。
      if(age>.075&&age<.42){
        const k=smooth(.075,.18,age)*(1-smooth(.18,.42,age));
        blossom(p,0,0,(18+level*4)*ease.outCubic(clamp(age/.27)),age*1.9,C[5],.57*k,S[2],.1*k);
      }
      // 白色闪点
      const g = t - hits[0].t;
      if (g > 0 && g < 0.18) sparkle(p, 0, 0, 12 * ease.outBack(Math.min(1, g / 0.04)) * (1 - g / 0.18), WHITE, C[5], 0.7);

      petals.draw(p, S);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
