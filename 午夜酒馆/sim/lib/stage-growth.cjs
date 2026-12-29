// Sensitivity scenario, never applied in the base data. Count only battles since purchase.
// Approximate 1 event/fight on self-growth and 1 event/2 fights on conditional cards.
function project({run:r,log}){
 const age=[...Array(8).fill(log.length)], relicAge={};
 for(const item of log)for(const [kind,id] of item.buys){
   if(kind==='hero')age.push(log.length-item.shop);
   if(kind==='relic')relicAge[id]=log.length-item.shop;
 }
 if(age.length!==r.roster.length)throw Error('Check recruit chronology');
 const atk={c_shadow_follow:4,c_veteran:3,t_disc_sharp:12,t_frz_shatter:10,t_bld_slash:6,
  t_dic_dice:14,u_core_recruit:5,u_hnd_reserve:8,u_sac_acolyte:12,u_bld_painbound:12,u_dic_oracle:4,u_dic_jester:6};
 const slow=['t_frz_shatter','t_dic_dice','u_sac_acolyte','u_dic_jester'];
 r.roster.forEach((x,i)=>{
  const a=age[i],cnt=slow.includes(x.id)?Math.floor(a/2):a;
  x.atk+=(atk[x.id]||0)*cnt;
  if(x.id==='t_disc_knife')x.fx['刀']=cnt;
  if(x.id==='t_poi_brew')x.fx['毒']=2*Math.floor(a/3);
  if(x.id==='t_poi_blood')x.atk+=2*4*Math.floor(a/2);
  if(['t_sac_devour','u_sac_imp','u_sac_glutton'].includes(x.id))x.atk+=Math.round(40*({t_sac_devour:.15,u_sac_imp:.07,u_sac_glutton:.10}[x.id]))*Math.floor(a/2);
 });
 const sprout=r.relics.find(o=>o.id==='r_hnd_scale');
 if(sprout)sprout.state['攻']=2*relicAge[sprout.id];
}
module.exports={project};
