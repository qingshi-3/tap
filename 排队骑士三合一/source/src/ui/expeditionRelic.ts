import { RELICS } from '../core/v2/relics';
import { rewrites, v4Rewrites } from '../expedition/rules';

export const relicArt: Record<string, string> = {
  r_dawn: 'eq_halo',
  r_bandage: 'f_amulet',
  r_scroll: 'sp_haste',
  r_twin: 'eq_duel',
  r_bonebell: 'f_bone',
  r_pact: 'sp_soul',
  r_frostht: 'sp_freeze',
  r_horn: 'f_horn',
  r_magma_drum: 'rl_drums',
  r_dragon_ember: 'rl_ember',
  r_sand_scale: 'coin',
  r_sundial: 'eq_hourglass',
  r_drum: 'rl_drums',
  r_lantern: 'f_lamp',
  r_rearguard: 'rl_rear',
  r_vanguard: 'rl_vanguard',
  r_sandtable: 'rl_relay',
  r_urgent: 'order',
  r_starchart: 'rl_medal',
  r_ring: 'eq_guard',
  r_pouch: 'rl_pouch',
  r_member: 'tavern',
  r_bounty: 'n_elite',
  r_contract: 'ev_quest',
  r_shelf: 'rl_reserve',
  r_manual: 'eq_tome',
  r_compass: 'rl_quick',
  r_ouroboros: 'sp_revive',
  r_tailgrave: 'eq_ankh',
  r_soul_echo: 'sp_soul',
  r_twincrown: 'x_crown',
};
export function relic(id: string, edition?: number) {
  const def = RELICS[id];
  const map = edition === 36 ? v4Rewrites : rewrites;
  const [name, text] = map[id]?.split(' · ') ?? [def.name, def.text];
  return { name, text, art: relicArt[id] ?? 'rl_runebox' };
}
