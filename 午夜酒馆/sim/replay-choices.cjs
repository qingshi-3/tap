// 相同种子同一套买牌策略，比较首次招募和达成进化的分支。仅用于发现重复，非强度排名。
'use strict';
const {loadGame} = require('./lib/loadGame');
const {Pool} = require('./lib/pool');
const {HEROES,D} = loadGame({});
const seeds = 12;
async function compare(){
  const pool = new Pool(3);
  try {
    const summary=[];
    for (const hero of HEROES) {
      const themes = ['discard','frost','poison'];
      if (hero.boundTheme && !themes.includes(hero.boundTheme)) themes[2]=hero.boundTheme;
      const rs = await pool.run({heroId:hero.id, themes, ascension:0, ads:false, aiParams:{level:'novice',openingSwap:true}}, seeds, 4000);
      const error = rs.find(r=>r.error);
      if(error) throw Error(error.error);
      const recruits = rs.map(r=>r.picks.find(p=>p.type==='hero')?.id).filter(Boolean);
      const evolutions = rs.map(r=>r.evos.find(p=>p.stage===2)?.chosen).filter(Boolean);
      const branches = new Set(rs.map(r=>r.picks.filter(p=>p.wave<=3 && ['hero','relic'].includes(p.type)).map(p=>p.id).sort().join('|')).filter(Boolean));
      summary.push({主将:hero.name, 流派:themes.map(t=>D.THEMES[t].short).join('/'), 招募局数:recruits.length, 首招种类:new Set(recruits).size, 前三章队员秘宝组合:branches.size, 二阶进化种类:new Set(evolutions).size});
    }
    console.table(summary);
  } finally {pool.close();}
}
compare().catch(e=>{ console.error(e); process.exitCode=1; });
