// 普通攻击的形态按实际 attack 图集选择。逻辑层的 vfx 仍可用于未收录的模型。
// 实战和点播使用同一个时钟。p=.5 时触及目标，镜头、动作帧、伤害与格挡由舞台驱动。
(function () {
  'use strict';

  const melee = {
    cut:'斜斩', rise:'挑斩', cleave:'重劈', cross:'双刃交错', spin:'回旋斩', flurry:'疾刺',
    reap:'弧镰', thrust:'突刺', bash:'盾撞', breach:'破甲', punch:'拳劲', horn:'角冲', claw:'爪击',
    bite:'咬合', crush:'震地', spike:'破岩', whirl:'旋风'
  };
  const ranged = {
    arrow:'弧射', gun:'速射', cannon:'炮击', fan:'飞刃', comet:'星矢', fire:'流火',
    orb:'灵弹', splash:'溅射', swarm:'飞簇', wave:'音浪', beam:'射线', bolt:'电弧',
    frost:'霜息', icicle:'冰锥', meteor:'陨落', column:'涌泉', pulse:'震波', twin:'双星'
  };

  // 背光暗边、暗面、中间色、亮面、反光。
  const colors = {
    steel: ['#1e2449','#436099','#81b6ed','#c3eeff','#fffef6'],
    honey: ['#36142e','#a3472e','#f19737','#ffe36f','#fffce0'],
    flame: ['#491032','#ba1643','#ff5323','#ffb53d','#fffbc0'],
    coral: ['#360f33','#99213c','#f64854','#ff9675','#fff3d9'],
    wine:  ['#2d0d35','#811856','#e12048','#ff6387','#ffe3cf'],
    rose:  ['#2c103e','#992472','#fc5baf','#ffa3d1','#fff6f3'],
    night: ['#1f0b3b','#542b86','#9860ed','#db91ff','#ffeeff'],
    storm: ['#181050','#423cac','#686aff','#acbaff','#f8fbff'],
    ocean: ['#091d47','#2354aa','#239bfe','#70e2ff','#e4fbff'],
    rime:  ['#0c2b51','#206db3','#2dc8ff','#98f6ff','#f7ffff'],
    jade:  ['#13274a','#0d6f74','#09c696','#6cfccf','#e6fff3'],
    toxin: ['#152239','#387338','#78c538','#cdf969','#feffe0']
  };

  // 每个名字是模型 ID，同一套形态按施法材质和外形共用。先检查敌人的替身例外。
  const byModel = Object.create(null);
  function assign(kind, hue, ids) {
    for (const id of ids.split(' ')) byModel[id] = { kind, hue };
  }
  assign('cut',    'steel','f1_melee neutral_tribalmelee2');
  assign('cut',    'ocean','neutral_astralcrusader');
  assign('cut',    'jade', 'f2_hammonnladeseeker');
  assign('cut',    'toxin','f2_melee');
  assign('cut',    'night','neutral_shadow1');
  assign('rise',   'honey','f1_elyxstormblade f1_grandmasterzir');
  assign('rise',   'rime', 'f3_glassmirage f3_onyxpantheran');
  assign('rise',   'wine', 'f2_support');
  assign('cleave', 'flame','f1_caliber-o f2_demononi f3_tier2general neutral_mechaz0rsword');
  assign('cleave', 'rime', 'f6_altgeneraltier2 f6_fenrirwarmaster');
  assign('cleave', 'honey','neutral_swordofakrane');
  assign('cleave', 'jade', 'f5_altgeneral');
  assign('cleave', 'coral','f2_stormkage');
  assign('cross',  'jade', 'neutral_mercneedler');
  assign('cross',  'honey','f3_altgeneraltier2');
  assign('cross',  'wine', 'f2_general neutral_monsterredsynja');
  assign('spin',   'honey','f1_altgeneraltier2');
  assign('spin',   'coral','f4_daemongate');
  assign('spin',   'rime', 'f6_snowchaser f6_altgeneral');
  assign('spin',   'rose', 'f4_shadowdancer');
  assign('spin',   'toxin','f5_support');
  assign('flurry', 'wine', 'neutral_blacklocust');
  assign('flurry', 'honey','neutral_monsterdancingblades');
  assign('reap',   'jade', 'f2_altgeneraltier2 f2_tier2general');
  assign('reap',   'wine', 'f4_altgeneraltier2 f4_general');
  assign('reap',   'rose', 'f4_3rdgeneral');
  assign('reap',   'ocean','f3_altgeneral');
  assign('thrust', 'honey','neutral_golemstone');
  assign('thrust', 'rime', 'f6_tier2general');
  assign('thrust', 'rose', 'f2_caster');
  assign('bash',   'honey','f1_tank f1_silverguardsquire');
  assign('breach', 'steel','f1_caster');
  assign('punch',  'flame','f2_chakriavatar');
  assign('punch',  'wine', 'f2_ogremonk02');
  assign('punch',  'jade', 'neutral_mercarcanelimiter');
  assign('horn',   'coral','f2_special');
  assign('horn',   'toxin','f5_mankatorwarbeast');
  assign('horn',   'rime', 'f6_arcticrhyno');
  assign('claw',   'steel','f1_azuritelion');
  assign('claw',   'wine', 'f4_daemonvoid f4_daemondeep neutral_mechaz0rhelm');
  assign('claw',   'jade', 'f5_general f5_altgeneraltier2');
  assign('claw',   'rime', 'f6_wolfraven f6_spiritwolf');
  assign('bite',   'coral','f2_lanternfox neutral_serpenti');
  assign('bite',   'toxin','f5_magma f5_earthwalker');
  assign('crush',  'honey','f1_silvermanevanguard f1_ironcliffeguardian');
  assign('crush',  'night','f4_juggernaut');
  assign('crush',  'jade', 'neutral_hollowgrovekeeper');
  assign('spike',  'rime', 'f6_seismicelemental f6_draugarlord');
  assign('spike',  'jade', 'f5_grimrock');
  assign('whirl',  'honey','f3_sandhowler');

  assign('arrow',  'honey','f1_ranged');
  assign('arrow',  'rime', 'neutral_tribalranged1');
  assign('arrow',  'flame','neutral_arrowwhistler');
  assign('gun',    'ocean','neutral_captainhankheart');
  assign('gun',    'toxin','neutral_mechaz0rwing');
  assign('cannon', 'wine', 'neutral_mechaz0rcannon');
  assign('cannon', 'honey','neutral_mechaz0rsuper');
  assign('fan',    'honey','f2_keshraifanblade');
  assign('cross',  'rose',  'neutral_xyle03');
  assign('cross',  'coral', 'neutral_xyle01');
  assign('fan',    'rime', 'f6_frostdrake');
  assign('comet',  'coral','f2_sparrowhawk neutral_tribalcaster');
  assign('comet',  'rime', 'neutral_highhand');
  assign('fire',   'flame','f3_pyromancer');
  assign('fire',   'wine', 'f4_engulfingshadow');
  assign('orb',    'rose', 'neutral_bloodstonealchemist');
  assign('orb',    'night','f4_siren');
  assign('orb',    'ocean','f3_palacetrinketeer');
  assign('orb',    'jade', 'neutral_dreamgazer');
  assign('splash', 'toxin','neutral_darknemesis');
  assign('splash', 'jade', 'f5_kujata');
  assign('swarm',  'toxin','f4_darkspine');
  assign('swarm',  'night','neutral_fog');
  assign('swarm',  'coral','f2_mage4winds');
  assign('swarm',  'jade', 'neutral_aethermaster');
  assign('wave',   'ocean','neutral_mercsongweaver f3_nimbus');
  assign('wave',   'steel','neutral_luxignis');
  assign('beam',   'rose', 'neutral_beastrepulsion');
  assign('beam',   'rime', 'f6_justice');
  assign('reap',   'flame', 'f4_tier2general');
  assign('bolt',   'jade', 'f5_primordialgazer');
  assign('icicle', 'rime', 'neutral_mercfrostbonenaga f6_minitreant');
  assign('meteor', 'honey','f3_zodiac f3_zodiac02');
  assign('spin',   'coral', 'f4_nightsorrow');
  assign('cleave', 'wine',  'f4_altgeneral');
  assign('column', 'flame','neutral_firestarter neutral_mercflamebloodwarlock');
  assign('column', 'wine', 'neutral_chaoselemental');
  assign('pulse',  'honey','f3_obelyskgoldenflame f3_obelyskduskwind');
  assign('pulse',  'ocean','neutral_jaxtruesight f3_anubis');
  assign('pulse',  'rose', 'f4_bloodmoon');
  assign('twin',   'rose', 'neutral_eclipse');
  assign('twin',   'ocean','neutral_mercazurehorn');
  assign('twin',   'storm','neutral_prismaticillusionist');

  assign('twin',   'flame','neutral_mercarchonspellbinder');
  assign('column', 'flame','f5_grandmasterkraigon');
  assign('fan',    'ocean','neutral_mercgambitgirl');
  assign('reap',   'rime', 'neutral_bonereaper');
  assign('whirl',  'night','boss_antiswarm');
  assign('bolt',   'night','boss_decepticleprime');
  assign('punch',  'flame','boss_solfist');
  assign('bash',   'honey','f1_3rdgeneral');
  assign('cross',  'jade', 'f2_grandmasterzendo');
  assign('bolt',   'ocean', 'f3_grandmasternoshrak');
  assign('cleave', 'rime', 'f6_grandmasterembla');
  assign('twin',   'wine', 'boss_vampire');
  assign('whirl',  'rime', 'boss_borealjuggernaut');
  assign('fire',   'flame','boss_cindera');
  assign('gun',    'ocean','f3_sister');
  assign('pulse',  'jade', 'f5_rancour f5_kolossus');
  assign('punch',  'jade',  'f5_sister');
  assign('column', 'ocean','f3_allomancer');
  assign('column', 'wine',  'boss_chaosknight');
  assign('meteor', 'storm','boss_skyfalltyrant');
  assign('bolt',   'toxin','boss_invader');
  assign('cross',  'night','boss_shinkagezendo');
  assign('rise',   'honey','boss_wujin');
  assign('wave',   'storm','boss_manaman');
  assign('reap',   'rime', 'f6_3rdgeneral');
  assign('spike',  'rime', 'f6_ghostseraphim');

  // 分路远征使用正身图集，按武器和施法方式匹配动作。
  assign('bash',   'steel','boss_wolfpunch neutral_primusshieldmaster');
  assign('beam',   'honey','boss_protector');
  assign('cross',  'jade', 'boss_skurge');
  assign('bolt',   'storm','boss_umbra');
  assign('cleave', 'rime', 'boss_kane');
  assign('wave',   'wine', 'boss_malyk');
  assign('gun',    'honey','boss_sandpanther');
  assign('pulse',  'jade', 'boss_taskmaster f5_unstableleviathan');
  assign('punch',  'night','boss_wraith');
  assign('column', 'ocean','boss_emp');
  assign('reap',   'rime', 'boss_gol');
  assign('spike',  'rime', 'boss_unhallowed');
  assign('comet',  'coral','f2_flareslinger');
  assign('orb',    'night','f2_twilightfox neutral_ashmephyt');
  assign('cross',  'flame','neutral_merctwinbladewarmonger');
  assign('fire',   'flame','neutral_monsterflamewing neutral_merccaster1');
  assign('thrust', 'jade', 'f5_molokihuntress');
  assign('claw',   'toxin','neutral_monstershreddingmantis');
  assign('horn',   'rime', 'f6_elklodon');
  assign('punch',  'steel','neutral_mechaz0rchassis');
  assign('column', 'honey','f3_aymarahealer');
  assign('cross',  'steel','f1_windbladecommander');
  assign('cut',    'honey','neutral_mercpirate');
  assign('twin',   'ocean','neutral_mirrormancer');
  assign('crush',  'flame','neutral_moltengolem');
  assign('pulse',  'honey','neutral_timekeeper');
  assign('bash',   'honey','boss_valiant');
  assign('bite',   'toxin','boss_serpenti');
  assign('flurry', 'rose', 'f2_spellthief');
  assign('claw',   'night','f4_arcanedevourer');
  assign('crush',  'honey','boss_kron');
  assign('cross',  'night','boss_shadowlord');
  assign('swarm',  'storm','boss_legion');
  assign('wave',   'night','f4_deathknell');

  // 同模型的不同前哨按遭遇 ID 选择不同的发力或弹道。
  const variants = {
    o_snowfiend: {kind:'frost',hue:'rime'}, o_seraphim: {kind:'icicle',hue:'rime'},
    o_wyvern: {kind:'fan',hue:'rime'}, o_lizardvet: {kind:'pulse',hue:'jade'},
    o_blighter: {kind:'flurry',hue:'rime'}, o_rook: {kind:'beam',hue:'flame'},
    o_widow: {kind:'swarm',hue:'ocean'}, o_purgatos: {kind:'meteor',hue:'rose'},
    o_siren: {kind:'meteor',hue:'night'}, o_spellblade: {kind:'arrow',hue:'steel'},
    o_ogremonk: {kind:'punch',hue:'coral'}, o_voidfiend: {kind:'claw',hue:'night'},
    o_solus: {kind:'twin',hue:'flame'}, o_allomancer: {kind:'wave',hue:'honey'}
  };

  // 从 attack 图集读出的出手方向。只在同类中调整笔势，射程、行动和结算仍由原动作决定。
  const strokes = {
    cut: { neutral_tribalmelee2:'hook', neutral_shadow1:'hook', f2_hammonnladeseeker:'hook' },
    cleave: { f3_tier2general:'sweep', f6_fenrirwarmaster:'sweep', neutral_mechaz0rsword:'sweep', f5_altgeneral:'sweep',
      f4_altgeneral:'plunge', f2_demononi:'plunge', f6_altgeneraltier2:'plunge' },
    spin: { f4_nightsorrow:'low', f5_support:'tail' },
    cross: { neutral_xyle01:'return', neutral_xyle03:'return', neutral_mercneedler:'shear', neutral_monsterredsynja:'shear', f3_altgeneraltier2:'shear' },
    bite: { neutral_serpenti:'fangs', f5_earthwalker:'fangs' },
    claw: { f4_daemondeep:'pincer', f5_general:'rake', f5_altgeneraltier2:'rake',
      f4_daemonvoid:'rake', f6_wolfraven:'rake', neutral_mechaz0rhelm:'rake' },
    bash: { f1_silverguardsquire:'tilt', f1_3rdgeneral:'ram' },
    crush: { f1_silvermanevanguard:'split' },
    comet: { neutral_tribalcaster:'needle' },
    pulse: { neutral_jaxtruesight:'helix', f4_bloodmoon:'helix' },
    wave: { neutral_mercsongweaver:'echo' }
  };

  function profile(unitId, vfx, isEnemy, templateId) {
    const form = (isEnemy && Object.prototype.hasOwnProperty.call(variants, templateId) && variants[templateId]) || byModel[unitId];
    const kind = form ? form.kind : /bolt|magic|mana/.test(vfx) ? 'orb' : /thrust/.test(vfx) ? 'thrust' : 'cut';
    const hue = form ? form.hue : 'steel';
    return { kind, hue, label: melee[kind] || ranged[kind], ranged: !!ranged[kind],
      stroke: strokes[kind]?.[unitId] || '', isEnemy: !!isEnemy, fallback: !form };
  }

  const PI = Math.PI;
  const clamp = x => Math.max(0,Math.min(1,x));
  const phase = (t,a,b) => clamp((t-a)/(b-a));
  const ease = t => 1-(1-clamp(t))**3;
  const dust = Array.from({length:256}, (_,i) => {
    const z=Math.sin(i*128.7+573.2)*1598.89;
    return z-Math.floor(z);
  });
  const rnd = i => dust[i & 255];

  // 仅绘制桥面以上的 640×208 像素层，水面倒影由舞台生成。目标中心为坐标原点，出手者始终在左。
  // 共享一张即时合成画布，逐次清空，无独立计时器，也不保存上一帧的粒子。
  let layer, c;
  const round = Math.round;
  function polygon(col,...xy) {
    c.fillStyle=col;
    c.beginPath();
    for (let i=0; i<xy.length; i+=2) c.lineTo(round(xy[i]),round(xy[i+1]));
    c.closePath();
    c.fill();
  }
  function line(col,x,y,xx,yy,w=1) {
    const steps=Math.ceil(Math.max(1,Math.abs(xx-x),Math.abs(yy-y)));
    c.fillStyle=col;
    for (let i=0;i<=steps;i++) c.fillRect(round(x+(xx-x)*i/steps),round(y+(yy-y)*i/steps),w,w);
  }
  function glow(col,x,y,r,intensity) {
    if (intensity<.01 || r<1) return;
    const light=c.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,col); light.addColorStop(1,col+'00');
    c.save();
    c.globalCompositeOperation='lighter';
    c.globalAlpha*=clamp(intensity);
    c.fillStyle=light; c.fillRect(x-r,y-r,r*2,r*2);
    c.restore();
  }
  // 小球逐行画，避免小尺寸时圆弧模糊。
  function disc(col,x,y,r) {
    if (r<.4) return;
    c.fillStyle=col;
    for(let i=-Math.floor(r); i<=r;i++){
      const h=round(Math.sqrt(r*r-i*i));
      c.fillRect(round(x)-h,round(y)+i,h*2+1,1);
    }
  }
  function glint(C,x,y,r) {
    if(r<.5) return;
    line(C[3],x-r,y,x+r,y);
    line(C[4],x,y-r*1.3,x,y+r*1.3);
    if(r>3) disc(C[4],x,y,1.5);
  }
  // 有截面的碎片，也用于远程弹头。轴由尾指向尖端。
  function fleck(C,x,y,dx,dy,w) {
    const len=Math.max(.01,Math.hypot(dx,dy)), a=-dy*w/len,b=dx*w/len;
    const u=x-dx*.72,v=y-dy*.72;
    polygon(C[1],x,y,u+a,v+b,x-dx,y-dy,u-a,v-b);
    polygon(C[3],x,y,u-a,v-b,x-dx,y-dy);
    line(C[4],u,v,x,y);
  }
  // 弧带沿运动方向逐渐变尖，亮边与暗脊分别描绘。
  function ribbon(C, sample, low, high, width) {
    if(high-low<.005 || width<.04) return;
    const n=20, l=[],r=[];
    for (let i=0;i<=n;i++) {
      const k=i/n, f=low+(high-low)*k;
      const [x,y]=sample(f), [u,v]=sample(f+.005);
      const w=width*Math.sin(Math.PI*k)**.64*(.45+k*.95)/Math.max(.0001,Math.hypot(x-u,y-v));
      l.push(x+(v-y)*w, y+(x-u)*w);
      r.push(x-(v-y)*w, y-(x-u)*w);
    }
    function band(col,a,b) {
      c.beginPath();
      for (let i=0;i<=n*2;i+=2) c.lineTo(round(l[i]+(r[i]-l[i])*a),round(l[i+1]+(r[i+1]-l[i+1])*a));
      for (let i=n*2;i>=0;i-=2) c.lineTo(round(l[i]+(r[i]-l[i])*b),round(l[i+1]+(r[i+1]-l[i+1])*b));
      c.closePath(); c.fillStyle=col; c.fill();
    }
    band(C[1],-.16,1.16); band(C[2],0,1); band(C[3],.46,.97); band(C[4],.74,.91);
    for (let i=2;i<=n*2;i+=2) line(C[4],r[i-2],r[i-1],r[i],r[i+1]);
  }
  function arc(C,t,x,y,xx,yy,bow,width) {
    if(t<=0||t>=1) return;
    const d=Math.hypot(xx-x,yy-y);
    // 弦线中点与刀光接触点重合，曲率在收尾时显露。
    const point=f=>{
      const b=(Math.sin(PI*f)-1)*bow/d;
      return [x+(xx-x)*f-(yy-y)*b,y+(yy-y)*f+(xx-x)*b];
    };
    const h=clamp(t*1.87),l=phase(t,.36,1);
    ribbon(C,point,l,h,width*Math.sin(PI*t)**.6);
    if (width>5) {
      c.save(); c.globalAlpha*=.64;
      ribbon(C,f=>{
        const [px,py]=point(f);
        const k=Math.sin(PI*f)*1.42*width/d;
        return [px+(yy-y)*k,py-(xx-x)*k];
      },clamp(l+.064),clamp(h-.082),width*.15);
      c.restore();
    }
  }
  function ring(C,t,x,y,w,h,slant=0) {
    if(t<=0||t>=1) return;
    c.save(); c.globalAlpha*=1-t;
    const r=ease(t);
    const p=f=>[x+Math.cos(PI*2*f)*w*r+slant*Math.sin(PI*2*f)*r,y+Math.sin(PI*2*f)*h*r];
    ribbon(C,p,.02,.48,2.4*(1-t)); ribbon(C,p,.53,.96,2*(1-t));
    c.restore();
  }
  // 命中才出现的定向碎屑。下坠和衰减跟随舞台时钟，顿帧时完全停住。
  function scatter(C,u,quantity,angle,spread,strength,chunk=false,ox=0,oy=0) {
    if(u<=0 || u>=1) return;
    for(let i=0;i<quantity;i++){
      const k=u*(1+rnd(i+40)*.85);
      if(k>=1) continue;
      const a=angle+(rnd(i+98)-.5)*spread;
      const d=(.46+.54*rnd(i+15))*strength;
      const dx=Math.cos(a)*d, dy=Math.sin(a)*d;
      const x=ox+dx*ease(k), y=oy+dy*ease(k)+k*k*(chunk?44:16);
      const size=(.6+rnd(i+52))*(1-k);
      if(chunk && i%3!==0){
        const b=i*2+k*6, r=6*size;
        fleck(C,x,y,r*Math.cos(b),r*Math.sin(b),r*.46);
      } else if(i%4) {
        line(C[i%3+2],x-dx*.26*size,y-dy*.26*size,x,y);
        if(size>.75) disc(C[4],x,y,1);
      } else glint(C,x,y,2.8*size);
    }
  }

  function contact(C,u,bearing,size) {
    if(u<0||u>.55) return;
    const light=(1-u/.55)**2;
    glow(C[2],0,0,35*size,.72*light);
    // 细小的受力裂光，沿击打方向延伸。留出单位本体和受击抖动。
    const r=size*(1-u/.55);
    for(let i=0;i<5;i++){
      const a=bearing+(i-2)*.71;
      const dx=Math.cos(a),dy=Math.sin(a),h=[12,8,23,14,9][i]*r;
      polygon(C[i%2?3:4],-dy*2*r,dx*2*r,dx*h,dy*h,dy*2*r,-dx*2*r);
    }
    disc(C[4],0,0,r*3.8);
  }
  // 棱晶沿地面依次顶出，尖端先裂开。变窄时碎片保持原来的朝向飞走。
  function rock(C,u,center,high,width,lean) {
    if(u<=0 || u>=.91) return;
    const collapse=phase(u,.34,.91);
    const h=high*ease(u*3.3)*(1-collapse**1.4), y=39-h;
    const w=width*(1-collapse**1.4);
    const x=center+lean*h/high, l=center-w,r=center+w;
    const split=37-h*.36;
    if(h>2) {
      polygon(C[0],l-1,39,x-1,y-1,r+1,y+h*.42+1,r+1,39);
      polygon(C[2],l,39,x,y,r,y+h*.42,r,39);
      polygon(C[3],l,39,x,y,center,split);
      polygon(C[1],center,split,r,y+h*.42,r,39);
      polygon(C[4],x,y,r,y+h*.42,center,split);
      line(C[3],x,y,r,y+h*.42); line(C[4],l,39,x,y);
      if(h>18) {
        line(C[0],l+2,35,center+1,28);
        line(C[3],center+1,28,r-1,30);
      }
    }
    if(collapse>0) {
      const k=ease(collapse), f=1-collapse;
      const tipX=center+lean*(1+k), tipY=39-high+k*12;
      fleck(C,tipX,tipY,lean*f,15*f,3*f);
      glint(C,tipX-5,tipY+collapse*8,2*f);
    }
  }
  // 中段穿过目标。刃尖先行，亮边紧跟，尾部卷走时才从断口剥落火星。
  // 传入穿身方向和两端弯曲量即可共用同一把笔，不依赖历史帧。
  function sweep(C,t,dx,dy,bx,by,width,hit=.5,wind=.25,run=.15,offset=0) {
    const release=hit-wind, end=hit+run, finish=end+.18;
    if(t<=release||t>=finish) return;
    const point=z=>{
      const k=z*2-1;
      return [k*(dx+bx*k)+offset,k*(dy+by*k)];
    };
    const head=tick=>tick<hit ? .5*phase(tick,release,hit)**1.72 :
      1-.5*(1-phase(tick,hit,end))**2;
    const front=head(t), back=head(t-.18);
    const pressure=Math.sin(PI*phase(t,release,finish))**.68;
    const w=width*pressure;
    ribbon(C,point,back,front,w);
    const [x,y]=point(front);
    glow(C[2],x,y,7+w,.51*pressure);
    if(width<5) return;
    // 副线位于弧内，沿切线带走一截刀风，随尾缘收拢。
    const length=Math.hypot(dx,dy);
    const drift=z=>{
      const [x,y]=point(z);
      const d=Math.sin(PI*z)*w*1.52/length;
      return [x-dy*d,y+dx*d];
    };
    const h=head(t-.034);
    if(h>back) ribbon(C,drift,back,h,w*.15);
    if(t<hit) return;
    for(let i=0;i<8;i++) {
      const k=phase(t,hit+.018*i,hit+.15+.016*i);
      if(k===0||k===1) continue;
      const [px,py]=point(.19+i*.087);
      const lift=(rnd(i+76)-.5)*36;
      const vx=dx*.38, vy=dy*.28+lift;
      const x=px+vx*ease(k),y=py+vy*ease(k)+k*k*7;
      line(C[i%2?3:2],x,y,x-vx*.35*(1-k),y-vy*.35*(1-k));
      if(i%3===0) glint(C,x,y,2*(1-k));
    }
  }

  function slash(C,kind,t,u,x,floor,stroke) {
    let angle=.78;
    const f=phase(t,.27,.81);
    switch(kind){
      case 'cut':
        if(stroke==='hook') {
          sweep(C,t,33,-29,-18,-9,5.6);
          angle=-.68;
        } else {
          sweep(C,t,52,17,-5,14,5.8,.5,.212,.106);
          angle=.31;
        }
        break;
      case 'rise':
        sweep(C,t,34,-41,-17,-9,6.5,.5,.20,.165);
        angle=-.94; break;
      case 'cleave': {
        const flat=stroke==='sweep', drop=stroke==='plunge';
        if(flat) {
          sweep(C,t,57,8,-6,-16,8.6,.5,.255,.154);
          angle=.14;
        } else {
          if(drop) sweep(C,t,8,46,-12,-9,9,.5,.185,.115);
          else sweep(C,t,26,47,-23,-12,9.5,.5,.27,.139);
          angle=drop?1.42:1.06;
          // 触地晚于穿身。碎屑从落刃处向前翻滚。
          const impact=phase(t,.576,.91);
          ring(C,impact,4,floor-3,41,6);
          scatter(C,impact,10,-1.3,2.45,32,true,4,floor-4);
        }
        break;
      }
      case 'cross':
        if(stroke==='return') {
          // 两名夜行贼用同一套起跳、落刃动作，收刀时沿第二道弧线回切。
          sweep(C,t,21,-38,-26,6,5.2,.45,.19,.11);
          sweep(C,t,14,42,-31,-6,6.4,.55,.15,.14);
          angle=1.24;
        } else if(stroke==='shear') {
          for (const s of [-1,1]) sweep(C,t,33,36*s,-20,4*s,4.7,.5,.214,.14);
          angle=0;
        } else {
          sweep(C,t,32,-34,-7,-6,4.4,.474,.225,.124);
          sweep(C,t,41,32,-9,3,5.9,.526,.172,.155);
        }
        break;
      case 'spin': {
        if(stroke==='low' || stroke==='tail') {
          // 短匕贴地回旋，长尾从下方扫起。两者都在目标处收束。
          const tail=stroke==='tail';
          sweep(C,t,tail?51:38,tail?-23:4,tail?-13:0,-21,tail?6.3:4.6,.5,.24,.14);
          if(!tail) sweep(C,t,-34,4,1,14,3.6,.55,.18,.13,3);
          angle=tail?-.42:.1;
          break;
        }
        const k=phase(t,.17,.86);
        const orbit=z=>[-21+57*Math.cos(z*2*PI),Math.sin(z*2*PI)*17-11*Math.cos(z*2*PI)];
        ribbon(C,orbit,k*1.5-.93,k*1.5-.24,8*Math.sin(k*PI));
        arc(C,f,-71,14,46,-13,6,3.6);
        angle=-.16;
        break;
      }
      case 'reap':
        // 前端贴身下压，末端勾回出手者一侧。
        sweep(C,t,8,44,-54,-9,7.9,.5,.293,.189);
        sweep(C,t,6,37,-41,-8,2.4,.528,.233,.196,-5);
        angle=1.39;
        break;
      case 'thrust':
      case 'flurry': {
        const count=kind==='thrust'?1:3;
        for(let i=0;i<count;i++){
          const impact=count===1 ? .5 : .446+i*.054;
          const z=phase(t,impact-.18,impact+.16);
          if(z<=0||z>=1) continue;
          const dy=count===1?-9:(i-1)*24;
          const from=Math.max(x+14,-78);
          const a=from*(1-phase(t,impact-.18,impact)**1.56)+18*ease(phase(t,impact,impact+.16));
          const b=Math.sin(z*PI);
          const endY=dy*a/74;
          fleck(C,a,endY,b*86,b*dy*1.2,count===1?6:3.6);
          line(C[4],a-28*b,endY-3*b,a,endY);
        }
        angle=0;
        break;
      }
      case 'claw': {
        if(stroke==='pincer') {
          // 钳爪由两侧夹进，留下两条相向的短痕。
          for(const h of [-1,1]) sweep(C,t,26*h,21,-6*h,-7,4.6,.5,.163,.089);
          angle=-.24;
        } else {
          const s=stroke==='rake'?-1:1;
          for(let i=-1;i<=1;i++) {
            sweep(C,t,28-i*3,s*(32+4*i),-12,2*s,i===0?4:2.95,
              .5+i*.022,.179,.115,i*11);
          }
          angle=s*.84;
        }
        break;
      }
      case 'bite': {
        // 咬合从后颚转动，长牙较早露出，合拢后从尖端开始消退。
        const close=phase(t,.245,.5)**2.7, fade=phase(t,.54,.754);
        const fangs=stroke==='fangs', jaw=1-close;
        const show=ease(phase(t,.21,.41))*(1-fade);
        if(show>.03) for(const s of [-1,1]) {
          const arc=z=>[-35+58*z,4+5*Math.sin(z*PI)+jaw*(3+z*24)];
          c.save();
          c.translate(-20*jaw+fade*11,0);
          c.scale(1,s);
          c.globalAlpha*=Math.min(1,show*1.75);
          ribbon(C,arc,fade*.67,.95,show*3.25);
          for(let i=1;i<=4;i++){
            if(i/5<fade*.67) continue;
            const [px,py]=arc(i*.2);
            const h=show*(fangs?(i===4?17:5):6+i);
            fleck(C,px+(s<0?5:1),py-h,4,-h,show*3.3);
          }
          c.restore();
        }
        angle=0;
        break;
      }
      case 'breach': {
        const k=phase(t,.25,.62);
        if(k>0 && k<1){
          const dx=Math.max(-67,x+12);
          const px=dx*(1-phase(t,.25,.5)**1.74)+16*ease(phase(t,.5,.62));
          const h=Math.sin(k*PI);
          fleck(C,px,-px*.32,41*h,-14*h,4.5*h);
        }
        if (u>=0) {
          for(let i=0;i<6;i++){
            const a=i*PI/3+.2, f=ease(u), r=(10+12*rnd(i))*(1-u);
            c.save(); c.translate(Math.cos(a)*39*f,Math.sin(a)*39*f+u*u*27);
            c.rotate(a+(i%2?1:-1)*u*PI);
            polygon(C[1],0,-r*.6,r*.72,-r*.28,r*.39,r*.36,-r*.4,r*.24);
            polygon(C[3],0,-r*.6,r*.72,-r*.28,r*.39,r*.36);
            line(C[4],0,-r*.6,r*.72,-r*.28);
            c.restore();
          }
          scatter(colors.honey,u,12,-.81,4.9,39);
        }
        angle=-.32;
        break;
      }
      case 'bash':
      case 'horn':
      case 'punch': {
        const isHorn=kind==='horn',isBash=kind==='bash';
        const r=phase(t,.24,.68);
        const reach=phase(t,.24,.5)**1.7;
        const at=Math.max(-66,x+12)*(1-reach)+10*ease(phase(t,.5,.66));
        if (r>0 && r<1){
          const w=Math.sin(PI*r);
          if (isBash) {
            const tilt=stroke==='tilt', ram=stroke==='ram';
            const span=ram?19:tilt?26:33;
            const front=q=>{
              const z=2*q-1;
              return [at+z*(tilt?13:0)-z*z*(ram?16:8),span*z];
            };
            ribbon(C,front,0,1,5.2*w);
            for(let i=-2;i<=2;i++) {
              const [px,py]=front(.5+i*.166);
              const length=i%2?18:ram?42:32;
              fleck(C,px-4,py,length*w,-py*.18-(tilt?10:0),1.8*w);
            }
            if(!tilt&&!ram) {
              for(const s of [-1,1]) line(C[3],at-19,29*s*w,at-6,26*s*w,2);
            }
          } else if(isHorn) {
            ribbon(C,q=>[at-(1-q)*59,27-q*q*56],0,1,9*w);
            fleck(C,at+12,-16,51*w,-34*w,5*w);
          } else {
            for(let i=-1;i<=1;i++){
              const j=i*9+Math.sin(i*90)*2;
              fleck(C,at+12,j*.5,(i?42:66)*w,-j,4.5*w);
            }
          }
        }
        ring(C,u,0,0,isBash?16:10,isBash?35:28,isHorn||stroke==='tilt'?12:0);
        angle=isHorn?-.6:stroke==='tilt'?-.35:0;
        break;
      }
      case 'crush':
      case 'spike': {
        const isIce=kind==='spike';
        c.save();
        c.translate(0,floor-39);
        const at=phase(t,.15,.49);
        if(at>0 && at<1) glow(C[2],Math.min(-9,x+10)*(1-at),36,20,.7*at);
        if (isIce) {
          for(let i=-2;i<=2;i++){
            const k=phase(t,.413+.025*(i+2),.857+.025*i);
            rock(C,k,i*14,63-15*Math.abs(i),6.6,i*5+6);
          }
        } else if(t>.27){
          // 拳落地面，裂缝先从出手处扩散到目标，再把石块向两边掀起。
          const front=x+(-x+46)*phase(t,.27,.57);
          for(let k=x+10;k<=front;k+=8){
            if(k<front-115) continue;
            const n=round((k-x)/8), y=34-rnd(n)*4;
            line(C[3],k-8,34-rnd(n-1)*4,k,y,2);
            if(n%2) line(C[1],k,y,k-7,y-4);
          }
          const k=phase(t,.47,.87);
          if (k>0 && k<1) {
            const q=Math.sin(k*PI);
            for(let i=-4;i<=4;i++){
              const split=stroke==='split';
              const z=(i*11)*ease(k*2.1), dx=i*3;
              const h=(6+rnd(i+7)*17)*(split?Math.abs(i)*.36:1)*q;
              polygon(C[0],z-8,39,z-7+dx,39-h,z-3+dx,33-h,z+8+dx,36-h,z+10,39);
              polygon(C[2],z-7+dx,39-h,z-3+dx,33-h,z+8+dx,36-h,z+4+dx,40-h);
              line(C[4],z-3+dx,33-h,z+8+dx,36-h);
              line(C[3],z+4+dx,40-h,z+9,39);
            }
            glow(C[2],0,31,37,q*.6);
            if(stroke==='split') {
              for(const side of [-1,1]) {
                const pulse=z=>[side*(6+41*z),37-36*z*z];
                ribbon(C,pulse,phase(k,.18,.93),ease(k*2.2),q*4.8);
              }
            }
          }
        }
        ring(C,u,0,35,61,9);
        scatter(C,u,21,-PI*.5,2.88,61,true,0,37);
        c.restore();
        angle=-1.42; break;
      }
      case 'whirl': {
        const k=phase(t,.19,.86);
        for(let i=0;i<4;i++){
          const a=t*9+i*1.6;
          ribbon(C,z=>{
            const b=z*PI*1.64+a, r=12+i*6+9*z;
            return [Math.cos(b)*r,31-i*15-19*z+Math.sin(b)*8];
          },0,1,(2.2+i*.35)*Math.sin(k*PI));
        }
        angle=-.9; break;
      }
    }
    if (u>=0) {
      contact(C,u,angle,kind==='cleave'||kind==='bash'?1.23:.88);
      scatter(C,u,kind==='claw'?17:12,angle,2.7,55,kind==='bash'||kind==='horn');
    }
  }

  function missile(C,kind,t,u,x,y) {
    const isArrow=kind==='arrow', isHeavy=kind==='cannon';
    const f=phase(t,isArrow ? .16:.24,.50);
    const loft=isArrow?Math.min(36,-x*.105):isHeavy?9:0;
    const launch=k=>[x*(1-k),y*(1-k)-4*k*(1-k)*loft];
    const [a,b]=launch(f);
    const [prevX,prevY]=launch(f-.02);
    const angle=Math.atan2(b-prevY,a-prevX);
    const w=isHeavy?5:isArrow?2.2:1.8;
    if(!isArrow) {
      const muzzle=phase(t,.15,.42);
      if(muzzle>0 && muzzle<1) {
        const k=Math.sin(muzzle*PI);
        glow(C[2],x,y,26,k*.95);
        const radius=isHeavy?28:16;
        for(let i=-2;i<=2;i++){
          const dx=radius*(i%2 ? .56:1)*k*Math.cos(.49*i), dy=radius*k*Math.sin(.49*i);
          fleck(C,x+dx,y+dy,dx,dy,3);
        }
      }
    }
    if(f>0 && t<.62) {
      const tail=phase(t,.28,.62);
      ribbon(C,launch,Math.max(tail,f-.76),f,w);
      if (isHeavy||isArrow) {
        for(let i=1;i<16;i++){
          const r=f-(i*.041);
          if (r<tail) break;
          const [px,py]=launch(r);
          const dy=(rnd(i+21)-.5)*i*1.4;
          if(isHeavy) {
            const r=(1-i/16)*5.2;
            disc(C[1],px,py+dy,r);
            line(C[3],px,py+dy,px-5-r,py+dy-r);
          }
          else if(i%3) line(C[i%2+2],px-6,py+dy,px,py+dy);
          else glint(C,px,py+dy,1.3);
        }
      }
    }
    if(f>0 && u<.12) {
      c.save(); c.translate(a,b); c.rotate(angle);
      if (isArrow) {
        line(C[0],-34,-1,-6,-1,3);
        line(C[3],-33,0,-5,0);
        polygon(C[3],0,0,-12,-5,-9,0,-12,5);
        polygon(C[4],0,0,-12,-5,-8,0);
        for(const s of [-1,1]) polygon(C[2],-24,0,-30,s*4,-36,s*4,-32,0);
        glow(C[2],-4,0,11,.6);
      } else {
        glow(C[2],0,0,isHeavy?18:11,.92);
        fleck(C,4,0,isHeavy?17:11,0,isHeavy?6:3);
        disc(C[4],-2,0,isHeavy?3:1.5);
      }
      c.restore();
    }
    if (u>=0){
      if(isHeavy) blast(C,u);
      else {
        contact(C,u,angle,.66);
        scatter(C,u,16,angle,2.5,48,isArrow);
        if(isArrow) {
          ring(C,u,0,0,10,24,-6);
          if(C===colors.rime) {
            // 冰箭沿入射方向碎裂；地面生冰留给冰锥与霜息。
            const fade=1-phase(u,.19,.79);
            for(let i=-2;i<=2&&fade>0;i++) {
              const a=angle+i*.56, r=(29-5*Math.abs(i))*ease(u*2.65);
              fleck(C,Math.cos(a)*r,Math.sin(a)*r,Math.cos(a)*18*fade,Math.sin(a)*18*fade,3.1*fade);
            }
          }
          if (C===colors.flame) scatter(C,u,15,-1.5,1.9,37,true);
        } else {
          fleck(C,33*ease(u),0,25*(1-u),0,2.5*(1-u));
        }
      }
    }
  }
  function blast(C,u) {
    const fade=1-phase(u,.19,.77);
    if(fade>0){
      c.save(); c.globalAlpha*=fade;
      const burst=ease(u*2.1);
      for(let i=0;i<10;i++){
        const ang=i*2*PI/10;
        const d=(12+rnd(i+55)*16)*burst;
        const x=Math.cos(ang)*d, y=Math.sin(ang)*d-8*u;
        const r=(4+rnd(i)*7)*(1-.74*burst);
        disc(C[0],x,y,r+1); disc(C[1],x,y,r);
        disc(C[2],x*.89,y*.89,r*.76); disc(C[3],x*.74,y*.74,r*.53);
      }
      glow(C[2],0,0,35,.72);
      c.restore();
    }
    contact(C,u,-.39,1.16);
    scatter(C,u,21,-.8,5.7,55,true);
  }
  function stream(C,kind,t,u,x,y) {
    const k=phase(t,.16,.5);
    const s=phase(t,.32,.77);
    if(k<=0 || s===1) return;
    const path=z=>[x*(1-z),y*(1-z)];
    if(kind==='bolt') {
      for(let j=0;j<3;j++){
        let [ax,ay]=path(s);
        const n=Math.max(6,Math.ceil((k-s)*(-x)/15));
        for(let i=1;i<=n;i++){
          const r=s+(k-s)*(i/n);
          const [bx,by]=path(r);
          const cy=by+(rnd(i+31*j+Math.floor(t*12)*19)-.5)*Math.sin(i/n*PI)*(j===0?22:34);
          const v=1-phase(t,.54,.77);
          if(!j) {
            line(C[1],ax-1,ay-1,bx-1,cy-1,4);
            line(C[3],ax,ay,bx,cy,2);
            if(i%3===2) {
              const side=i%2?11:-11;
              line(C[3],ax,ay,ax-9,ay+side); line(C[2],ax-9,ay+side,ax-6,ay+side*1.74);
            }
          }
          c.save(); c.globalAlpha*=v;
          line(C[j===0?4:2],ax,ay,bx,cy);
          c.restore();
          ax=bx;ay=cy;
        }
      }
    } else if(kind==='beam') {
      const width=5.5*Math.sin(PI*phase(t,.16,.77));
      ribbon(C,path,s,k,width);
      for(const side of [-1,1]) ribbon(C,z=>[x*(1-z),y*(1-z)+side*(7+4*Math.sin(z*16-t*17))],s,k,1.1);
      const [a,b]=path(k);
      glow(C[2],a,b,20,.88);
    } else if (kind==='frost') {
      for(let j=0;j<4;j++){
        ribbon(C,z=>[x*(1-z),y*(1-z)+Math.sin(z*13+j*3.63-t*18)*(2+z*13)],s,k,(k-s)*4);
      }
      for(let i=0;i<32;i++){
        const z=s+(k-s)*rnd(i+28);
        const [px,py]=path(z);
        fleck(C,px,py+(rnd(i+17)-.5)*z*46,4+z*7,Math.sin(i)*5,2);
      }
    }
  }
  function streamImpact(C,kind,u,floor) {
    if(kind==='frost'){
      c.save(); c.translate(0,floor-39);
      for(let i=-1;i<=1;i++) rock(C,phase(u,.04*(i+1),.8),i*15,36+12*rnd(i),6.8,i*8-4);
      c.restore();
    } else if(kind==='bolt'){
      for(let i=0;i<5;i++){
        const a=i*PI*.4, r=45*ease(u);
        const x=Math.cos(a)*r,y=Math.sin(a)*r;
        c.save(); c.globalAlpha*=1-u;
        line(C[4],.42*x,.42*y,.71*x-4,.71*y+5);
        line(C[3],.71*x-4,.71*y+5,x,y);
        c.restore();
      }
    } else {
      ring(C,u,0,0,19,36,-10);
      ring(C,phase(u,.12,1),12,0,12,24,-9);
    }
    contact(C,u,-.12,1);
    scatter(C,u,18,.04,3.9,47,kind==='frost');
  }

  // 弹道类仅改变轨迹上正在行进的那一段，不缩放整幅图。
  function volley(C,kind,t,u,x,y,stroke,floor) {
    const needle=stroke==='needle';
    const count=kind==='swarm'?7:kind==='fan'?3:kind==='twin'?2:1;
    const f=phase(t,.11,.5);
    const span=kind==='splash'?42:kind==='comet'?25:kind==='fan'?29:kind==='swarm'?46:kind==='twin'?34:10;
    for(let j=0;j<count;j++){
      const bias=count===1?-1:(j/(count-1)*2-1);
      const head=f**(needle?1.73:1+j*.16), tail=phase(t,.27,.65)**(1+j*.12);
      if(head<=0 || head<=tail) continue;
      const track=z=>{
        if(kind==='twin') return [x*(1-z),y*(1-z)+bias*22*Math.sin(z*2*PI)];
        if(needle) return [x*(1-z),y*(1-z)-4*Math.sin(PI*z)];
        const bend=kind==='orb'?Math.sin(PI*z*2.5)*12:kind==='comet'?-z*11:0;
        return [x*(1-z),y*(1-z)+Math.sin(z*PI)*(span*bias+bend)];
      };
      const [a,b]=track(head);
      const [ax,ay]=track(head-.01);
      const angle=Math.atan2(b-ay,a-ax);
      const low=Math.max(head-.45,tail);
      if(kind==='fire'||kind==='splash'){
        c.save(); c.globalAlpha*=1-phase(t,.51,.65);
        const n=kind==='fire'?23:14;
        for(let i=n;i>0;i--){
          const frac=i/n;
          const q=head-frac*(kind==='fire' ? .32:.17);
          if(q<low) continue;
          const [bx,by]=track(q),w=(1-frac)*7;
          const r=kind==='splash'?i%5?1:3:Math.max(1,w);
          const off=(rnd(i)-.5)*12-frac*(kind==='fire'?13:-12);
          disc(C[1+i%2],bx,by+off,r);
          if(kind==='fire') polygon(C[3],bx,by+off-r,bx-5-r*1.6,by+off-r-4,bx+r,by+off+2);
        }
        c.restore();
      } else {
        const w=kind==='swarm'?1:kind==='fan'?1.6:3.4;
        ribbon(C,track,low,head,w);
        if(needle) {
          for (const h of [-1,1]) {
            ribbon(C,z=>[x*(1-z),track(z)[1]+h*8*Math.sin(PI*(head-z)*2.3)],
              low,head,1.25);
          }
        } else if(kind==='comet'||kind==='orb'){
          for(let i=0;i<14;i++){
            const q=head-i*.023; if(q<low) break;
            const [bx,by]=track(q);
            const off=i*(rnd(i+31)-.5)*1.85;
            glint(C,bx,by+off,1+(i%4===0?2:0));
          }
        }
      }
      if(t>.51) continue;
      c.save();
      c.translate(a,b); c.rotate(angle);
      if(kind==='fan') {
        c.rotate(f*PI*4+j*.4);
        arc(C,.42,-10,-8,7,6,-10,3.5); line(C[3],-6,0,4,0); glint(C,0,0,2);
      } else if(kind==='comet'||kind==='icicle'||kind==='swarm'){
        const w=kind==='swarm'?3:6;
        fleck(C,5,0,w*4.8,0,w);
        if(kind==='icicle') {
          fleck(C,-5,6,18,1,3); fleck(C,0,-5,15,-2,3);
        }
        if(kind==='comet') {
          if(needle) fleck(C,9,0,43,0,3.2);
          else {
            for(const h of [-1,1]) fleck(C,0,0,19,h*9,2.2);
            glint(C,2,0,7);
          }
        }
      } else {
        const w=count===1?7.8:4.7;
        disc(C[1],0,0,w+1);
        disc(C[2],0,0,w);
        disc(C[3],1,-1,w*.72);
        disc(C[4],3,-2,w*.39);
        if(kind==='orb') {
          // 两缕绕流各走半周，避免弹头成为固定的亮球。
          for(const side of [-1,1]) {
            const path=z=>{
              const a=PI*z+t*11;
              return [side*(Math.cos(a)*10+Math.sin(a)*6),side*Math.sin(a)*13];
            };
            ribbon(C,path,.04,.91,1.6);
            glint(C,...path(.88),2.5);
          }
        }
      }
      glow(C[2],0,0,count===1?21:12,.68);
      c.restore();
    }
    if(u<0) return;
    if(kind==='fire') {
      for(let i=-2;i<=2;i++){
        const k=phase(u,.01*Math.abs(i),.87);
        ribbon(C,z=>[i*8+Math.sin(z*7+i)*5-i*3*z,10-z*(44-6*Math.abs(i))],k,ease(k*4),6*(1-k));
      }
      blast(C,u); return;
    }
    if(kind==='icicle') {
      c.save(); c.translate(0,floor-39);
      for(let j=0;j<3;j++) rock(C,phase(u,j*.056,.86),-12+j*13,55-10*j,6,6+j*3);
      c.restore();
      scatter(C,u,17,-.74,4,51,true); return;
    }
    if(kind==='splash') {
      for(let i=0;i<15;i++){
        const k=clamp(u+rnd(i)*.17);
        const dx=(rnd(i+17)-.44)*86;
        const dy=33*k*k-Math.sin(k*PI)*rnd(i+42)*51;
        const r=(2+5*rnd(i+97))*(1-k);
        disc(C[1],dx*k,dy,r+1-k); disc(C[2],dx*k,dy,r);
        disc(C[4],dx*k-1,dy-1,r*.44);
      }
      ring(C,u,0,9,33,11);
    } else if(kind==='twin'){
      for(const h of [-1,1]) {
        const curl=z=>[h*(22*Math.sin(z*PI*1.4)),h*23*(1-Math.cos(z*PI*1.4))*.7];
        ribbon(C,curl,phase(u,.22,.85),ease(u*2.3),3.5*(1-u));
      }
    } else if(kind==='fan') {
      arc(C,phase(t,.46,.81),-23,-23,25,25,-8,3.6);
      arc(C,phase(t,.5,.87),-26,21,23,-22,10,3.6);
    } else if(kind==='orb') ring(C,u,0,0,36,35);
    if(kind==='comet') {
      if(needle) {
        const k=1-phase(u,.08,.6);
        if(k>0) fleck(C,39*ease(u*2),0,44*k,-3*k,2.5*k);
      } else {
        for(let i=0;i<5;i++) {
          const a=i*PI*.4+.38, r=ease(u)*34;
          glint(C,r*Math.cos(a),r*Math.sin(a),4*(1-u));
        }
      }
    }
    contact(C,u,.17,.9); scatter(C,u,needle?9:14,.34,needle?1.5:4.25,49,kind==='swarm');
  }

  // 震波只送出一道收放的压力面，音浪按三个拍点扩散。首拍与伤害同帧。
  function wave(C,kind,t,u,x,y,stroke) {
    if(kind==='pulse') {
      const spiral=stroke==='helix';
      const front=phase(t,.118,.5)**1.21, back=phase(t,.28,.655);
      if(front>back) {
        const px=x*(1-front),py=y*(1-front);
        const k=Math.sin(PI*phase(t,.118,.655)), r=11+front*13;
        const twist=z=>Math.sin(z*PI*3-t*9);
        for(const side of [-1,1]) {
          const stream=z=>{
            const sway=spiral ? twist(z)*16 : Math.sin(z*PI)*6;
            return [x*(1-z),y*(1-z)+side*sway];
          };
          ribbon(C,stream,Math.max(back,front-.45),front,spiral?3.8:1.8);
          const [x0,y0]=stream(front);
          if(spiral) glint(C,x0,y0,k*4);
        }
        // 椭圆压缩成窄边，过目标后才放开。
        const surface=z=>[px+Math.cos(2*PI*z)*r*.48+(spiral?8:0)*Math.sin(2*PI*z),py+r*Math.sin(2*PI*z)];
        ribbon(C,surface,-.25,.25,4.6*k);
        ribbon(C,surface,.28,.72,1.8*k);
        glow(C[2],px,py,r,.5*k);
        if(!spiral) for(const h of [-1,0,1]) fleck(C,px+4,py+6*h,26*k,0,h?1.5:3);
      }
      if(u>=0) {
        ring(C,u,0,0,34,32,spiral?13:0);
        ring(C,phase(u,.09,.75),0,0,18,26,spiral?-9:0);
      }
    } else {
      const echo=stroke==='echo';
      for(let i=0;i<3;i++){
        const q=phase(t,.105+.07*i,.5+.07*i);
        if(!q || q===1) continue;
        const px=x*(1-q),py=y*(1-q);
        const r=(6+20*q)*(1-i*.15), phaseOffset=PI*(2.5*q-.33*i);
        const crest=echo ? Math.sin(phaseOffset)*13*(1-q) : 0;
        // 临近目标时收拢，最后一道细波在扣血后约 60ms 消散。
        const w=(3.2-.6*i)*(1-phase(q,.91,1));
        const surface=z=>[px-12*(1-Math.sin(PI*z)),py+(z-.5)*r*2+crest];
        ribbon(C,surface,0,1,w);
        if(echo) {
          const a=Math.max(0,q-.34);
          const path=z=>[x*(1-z),y*(1-z)+Math.sin(PI*(2.5*z-.33*i))*13*(1-z)
            +Math.sin(z*19+i)*(q-z)*38];
          ribbon(C,path,a,q,w*.54);
        } else {
          for (const h of [-1,1]) glint(C,px-11,py+h*r,2.3);
        }
      }
      if(u>=0) {
        for(let i=-2;i<=2;i++) {
          const k=phase(u,Math.abs(i)*.046,.84);
          const h=Math.sin(PI*k)*(23-5*Math.abs(i));
          if(h>0) {
            const px=i*(3+9*ease(k));
            fleck(C,px,-h,0,-2*h,2.6);
            glint(C,px,h,2*ease(1-k));
          }
        }
      }
    }
    if(u>=0) {
      contact(C,u,0,.67);
      scatter(C,u,11,0,4.8,44);
    }
  }
  function deluge(C,kind,t,u,x,y) {
    const meteor=kind==='meteor';
    // 施法者举手后，星屑 / 火流划过战线，引出落点。
    const f=phase(t,.07,meteor ? .29 : .46), tail=phase(t,.2,meteor ? .34 : .56);
    if(f>tail) {
      const arcPath=k=>[x*(1-k)-(meteor?43*k:0),y*(1-k)+(meteor?-Math.sin(PI*k*.5)*71:ease(k)*33)];
      ribbon(C,arcPath,Math.max(tail,f-.32),f,2.8);
      const [a,b]=arcPath(f);
      glint(C,a,b,4);
    }
    if(meteor) {
      for(let i=-1;i<=1;i++){
        const k=phase(t,.29+Math.abs(i)*.045,.5+Math.abs(i)*.055);
        if(!k||k===1) continue;
        const x=i*19-43*(1-k),y=-71*(1-k);
        const w=i?3:8;
        fleck(C,x,y,w*2.6,w*4.6,w); glow(C[2],x,y,16,.72); glint(C,x,y,w);
      }
      if(u>=0) { blast(C,u); ring(C,u,0,32,46,8); }
    } else {
      ring(C,phase(t,.31,.8),0,34,45,9);
      for(let i=-2;i<=2;i++){
        const k=phase(t,.403+Math.abs(i)*.033,.853-Math.abs(i)*.026);
        if(!k||k===1) continue;
        const x=i*9, high=78-11*Math.abs(i)+rnd(i)*11;
        const edge=phase(k,.26,1);
        const top=ease(k*1.8);
        const shine=z=>[x+Math.sin(z*6+i)*z*12+z*i*3,37-z*high];
        ribbon(C,shine,edge,top,4.9-Math.abs(i));
        const [px,py]=shine(top);
        glint(C,px,py,3*(1-k));
      }
      if(u>=0) scatter(C,u,25,-1.57,1.84,74,false,0,23);
    }
  }
  function cast(C,kind,t,u,x,y,stroke,floor) {
    const a=Math.sin(PI*phase(t,0,.35));
    if(a>.02 && !['arrow','gun','cannon'].includes(kind)){
      glow(C[2],x,y,24,a*.75);
      for(let i=0;i<8;i++){
        const angle=i*PI*.25+t*5,d=18*(1-a*.74);
        glint(C,x+d*Math.cos(angle),y+d*Math.sin(angle),a*(i%2?1:2));
      }
    }
    switch(kind) {
      case 'arrow': case 'gun': case 'cannon':
        missile(C,kind,t,u,x,y); break;
      case 'bolt': case 'beam': case 'frost':
        stream(C,kind,t,u,x,y);
        if(u>=0) streamImpact(C,kind,u,floor);
        break;
      case 'wave': case 'pulse':
        wave(C,kind,t,u,x,y,stroke); break;
      case 'meteor': case 'column':
        deluge(C,kind,t,u,x,y); break;
      default: volley(C,kind,t,u,x,y,stroke,floor);
    }
  }

  function draw(ctx,form,p,x,y,tx,ty) {
    if (!form || !(p>0 && p<1)) return;
    if (!layer) {
      layer=document.createElement('canvas');
      layer.width=640; layer.height=208;
      c=layer.getContext('2d');
    }
    const dir=tx>=x?1:-1;
    const toX=round(tx/2), toY=round(ty/2);
    const left=Math.max(0,round(Math.min(x,tx)/2)-110);
    const top=Math.max(0,round(Math.min(y,ty)/2)-115);
    const w=Math.min(layer.width,round(Math.max(x,tx)/2)+110)-left;
    const h=layer.height-top;
    if (w<=0 || h<=0) return;
    const C=colors[form.hue]||colors.steel;
    const u=(p-.5)*2;
    c.clearRect(left,top,w,h);
    c.save(); c.translate(toX,toY); c.scale(dir,1);
    const ox=-Math.abs(tx-x)/2,oy=(y-ty)/2;
    if(form.ranged) {
      const start=Math.min(-18,ox+(form.isEnemy?26:18));
      cast(C,form.kind,p,u,start,oy,form.stroke,layer.height-toY);
    } else slash(C,form.kind,p,u,ox,layer.height-toY,form.stroke);
    c.restore();
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.globalAlpha*=phase(p,0,.11)*(1-phase(p,.76,1));
    if(form.muted) ctx.globalAlpha*=1-.81*phase(p,.46,.54);
    ctx.drawImage(layer,left,top,w,h,left*2,top*2,w*2,h*2);
    ctx.restore();
  }
  window.MT.AttackMotion = { profile, draw };
})();
