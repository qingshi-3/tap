// Engraved enamel badges for the Hall of Honor. All coordinates use a 100-unit die.
(() => {
  'use strict';
  const MT = window.MT = window.MT || {};
  let serial = 0;
  const repeat = (count, draw) => Array.from({length: count}, (_,i) => draw(i)).join('');
  const turn = (a,s) => `<g transform="rotate(${a} 50 50)">${s}</g>`;
  const mirror = s => s + `<g transform="translate(100 0) scale(-1 1)">${s}</g>`;
  const palettes = {
    ruby:['#ff7873','#ac243d','#370e23'], amber:['#ffda70','#c26c16','#48211a'],
    blue:['#84ddff','#2065be','#121f52'], mint:['#79fff7','#168f93','#082945'],
    violet:['#e1adff','#8847c7','#2e145f'], leaf:['#d3ff7f','#4d9d3c','#073932'],
    pink:['#ffb5e7','#bc3374','#421035']
  };
  // Solid silhouette, recessed inlay. Shared beveled outline keeps the glyphs legible on phones.
  const symbols = {
    ach_first_w1:['ruby','M34 74V27l5-4 5 4-3 4Q48 26 57 32T76 31L68 43 75 52Q66 58 56 53T40 53V74Z','M48 36l4 5 6 2-5 2-4 5-1-6-5-3 5-1Z'],
    ach_clear_w4:['blue','M27 33h6v6h6v-6h6v15h10V33h6v6h6v-6h6v19l-4 4 4 13H27l4-13-4-4Z','M44 71V60a6 6 0 0 1 12 0v11ZM33 45h6v7h-6Zm28 0h6v7h-6Z'],
    ach_clear_w8:['amber','M23 36l16 10 11-20 11 20 16-10-7 25H30ZM30 65h40v6H30Z','M50 39l6 11-6 8-6-8Z'],
    ach_hit_1k:['blue','M71 25l-3 15-23 20-6-6 20-24ZM29 48l23 23-8-1-7-6-9 9-4-4 9-9-6-7Z','M42 57l25-27-3 8Z'],
    ach_hit_5k:['violet','M49 24h19L52 46h17L33 77l12-24H30Z','M32 53h17L35 74l24-24H42Z'],
    ach_hit_20k:['ruby','M50 20l6 19 18-11-11 18 16 6-18 4 8 16-15-10-4 18-6-19-18 10 11-17-17-5 19-5-9-17 16 11Z','M50 39l8 12-8 10-8-10Z'],
    ach_shield_100:['blue','M28 34l22-8 22 8Q73 62 50 75 27 62 28 34Z','M50 32v35q15-11 16-29ZM37 39h8l-2 17-5-8Z'],
    ach_poison_kill:['leaf','M40 25h20v7h-4v7c23 9 18 34-6 34S21 48 44 39v-7h-4Z','M35 50Q42 46 50 50T65 50Q68 67 50 68T35 50Z'],
    ach_sac_eat:['pink','M28 27Q40 36 37 46L50 34 63 46Q60 36 72 27Q80 47 67 58L61 55 50 74 39 55 33 58Q20 47 28 27Z','M50 42l7 10-7 11-7-11Z'],
    ach_pack_unlock:['violet','M22 38l11-4 4 30-6 3ZM78 38l-11-4-4 30 6 3ZM37 29h26v42H37Z','M50 35l9 15-9 15-9-15Z'],
    ach_streak_3:['ruby','M46 22Q65 32 60 47L70 38Q82 65 50 75 19 66 30 42L39 51Q37 41 46 36Z','M50 45Q67 65 50 72 37 66 50 45Z'],
    ach_wins_30:['amber','M36 29h28q0 24-11 28v7h8l4 6H35l4-6h8v-7Q36 53 36 29ZM32 33H22q0 18 16 21l-3-7-7-9h5ZM68 33h10q0 18-16 21l3-7 7-9h-5Z','M50 32l6 10-6 8-6-8Z'],
    ach_one_hp:['ruby','M50 73L28 50C14 30 41 21 50 37 59 21 86 30 72 50Z','M50 33l-8 17h9l-4 19 12-25h-9l5-11Z'],
    ach_rich:['amber','M36 27l10 4 4-6 5 6 10-4-7 12H42ZM41 42h18C94 80 6 80 41 42Z','M50 45l9 12-9 10-9-10Z'],
    ach_no_relic:['mint','M25 42l12-13h26l12 13-25 30Z','M29 43h42l-7 7H36ZM40 42l10-13 10 13-10 26Z'],
    ach_million:['violet','M20 30q25-3 34 11l23-3-14 12q13 7 1 21L50 58l-3 18-8-23Q25 48 20 30Z','M29 34l19 8 13 21-17-13Z'],
    mystery:['violet','M33 39C34 20 69 20 67 40 66 50 55 50 54 57H45Q44 49 54 43C62 32 44 29 43 41ZM50 61l7 7-7 7-7-7Z']
  };

  MT.AchievementBadge = function(ach, unlocked) {
    const secret = ach.hidden && !unlocked;
    const id = secret ? 'mystery' : ach.id;
    const hero = MT.V14_META?.HEROES_META?.find(h => h.id === ach.heroId || id === 'ach_clear_' + h.id);
    const level = +id.match(/^ach_asc_(\d+)$/)?.[1];
    const floor = +id.match(/^ach_endless_(\d+)$/)?.[1];
    const tier = level || [10,20,30,50,100].indexOf(floor)+1;
    let [color,shape,shade] = symbols[id] || symbols.mystery;
    if (tier) color = ['mint','blue','violet','ruby','amber'][tier-1];
    if (id === 'ach_hero_3') color = 'pink';
    if (id === 'ach_freeze_boss') color = 'mint';
    const [light,mid,dark] = hero ? [hero.accent,hero.uiAccent,'#11142c'] : palettes[color];
    const uid = 'mtMedal' + (++serial);
    const ref = key => 'url(#' + uid + key + ')';
    const gold = ref('rim'), ivory = ref('face'), ink = '#23162b';
    const gradient = (name,stops,radial=false) => {
      const tag = radial ? 'radialGradient' : 'linearGradient';
      return `<${tag} id="${uid+name}" ${radial?'cx=".5" cy=".35" r=".66"':'x2=".26" y2="1"'}>` +
        stops.map((c,i)=>`<stop offset="${i/(stops.length-1)}" stop-color="${c}"/>`).join('') + `</${tag}>`;
    };
    const path = (d,fill,stroke='none',width=1) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
    const ring = (r,fill,stroke='none',width=1) => `<circle cx="50" cy="50" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
    const relief = d => path(d,ivory,ink,2.4) + path(d,'none','#fff5bf',1);
    let face;
    if (hero) {
      face = `<clipPath id="${uid}mask">${ring(34,'white')}</clipPath>
        <image href="${hero.portrait}" x="-12" y="-6" width="124" height="124" preserveAspectRatio="xMidYMin slice" clip-path="${ref('mask')}"/>`;
    } else if (level) {
      const roman = ['I','II','III','IV','V'][level-1];
      face = mirror(path('M25 51L33 36 31 48 40 43 29 66Z',mid)) +
        `<text x="50" y="62" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="36" fill="${ivory}" stroke="${ink}" stroke-width="4" paint-order="stroke">${roman}</text>`;
    } else if (floor) {
      face = relief('M50 21l12 16H38ZM39 40h22l7 30H32Z') +
        path('M38 45h24l6 23H32Z',dark) +
        `<text x="50" y="64" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="${floor===100?19:23}" fill="${ivory}">${floor}</text>`;
    } else if (id === 'ach_freeze_boss') {
      face = repeat(6,i => turn(60*i,path('M50 49V25M41 32l9 8 9-8','none',ivory,4.5))) + ring(7,mid,ivory,3);
    } else if (id === 'ach_hero_3') {
      face = mirror(path('M25 58Q25 49 32 49a7 7 0 1 1 5 0Q43 49 44 58Z',ivory)) +
        relief('M33 69Q33 54 46 51a11 11 0 1 1 8 0Q67 54 67 69Z');
    } else {
      face = relief(shape) + (shade ? path(shade,dark) : '');
      if (id==='ach_no_relic') face += path('M28 72L72 28','none',ink,10)+path('M28 72L72 28','none',ivory,5);
    }
    const wings = mirror(path('M22 34L1 20Q4 40 19 46L5 41Q10 56 21 57L11 56 23 72Z',gold,ink,1.5)
      + path('M6 29l14 10v4ZM11 46l9 4v3Z','#8d512b'));
    const outer = hero || level || ach.group===4 ? wings :
      repeat(floor || ach.hidden ? 8 : 4, i => turn(i*(floor || ach.hidden ? 45 : 90),
        path('M35 16L50 2 65 16Z',gold,ink,1.6)));
    const stars = tier ? repeat(tier,i=>turn((i-(tier-1)/2)*18,path('M50 77l4 5-4 5-4-5Z',ivory,ink))) :
      turn(180,path('M50 82l8 7-8 9-8-9Z',gold,ink)+path('M50 85l4 4-4 5-4-5Z',mid));
    return `<svg class="achievement-badge" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="100%" height="100%" viewBox="0 0 100 100"
      style="display:block;filter:${unlocked?'none':'saturate(.34) brightness(.78)'}">
      <defs>
        ${gradient('rim',['#ffedba','#b77235','#ffeb9b','#fff5ce','#b45c1c','#744021','#f4c777'])}
        ${gradient('face',['#fffce8','#ffe39e','#fdba54'])}
        ${gradient('gem',[light,mid,dark],true)}
      </defs>
      ${outer + ring(42,gold,'#120f1a',2) + ring(38,dark,'#fff1bc',1) + ring(34,ref('gem'),gold,2.5)}
      ${face + stars}
      ${path('M39 12L50 1l11 11-11 11Z',gold,ink) + path('M50 5l6 7-6 7-6-7Z',mid,ink) + path('M44 12l6-7v7Z',light)}
      ${mirror(path('M2 50l9-6 7 6-7 6Z',gold,ink) + path('M6 50l5-3 3 3-3 3Z',mid))}
    </svg>`;
  };
})();
