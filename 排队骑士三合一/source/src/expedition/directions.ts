import { CARDS } from '../core/v2/cards';
import { paths, type Path } from './paths';

// 阵型只用作线索，不要求凑齐同色。已拥有至少一个组件，才推荐能补齐这条路线的牌。
export function direction(id: string, team: string[], mentor?: string): Path | undefined {
  return choices(id, team, mentor)[0]?.path;
}

function choices(id: string, team: string[], mentor?: string) {
  const owned = new Set(team);
  return paths
    .flatMap((path) => {
      const all = [...path.core, ...path.partners];
      if (!all.includes(id)) return [];
      const pieces = all.filter((p) => p !== id && owned.has(p));
      if (!pieces.length) return [];
      const core = path.core.filter((p) => owned.has(p) || p === id);
      if (!core.length) return [];
      const score =
        2 * pieces.length +
        Number(path.core.includes(id)) +
        3 * Number(core.length === path.core.length) +
        2 * Number(mentor && pieces.includes(mentor));
      return [{ path, score }];
    })
    .sort((a, b) => b.score - a.score);
}

// 首选保留原有的直接配合，第二个位置优先提供不同打法。相同权重沿用本次引荐的确定顺序。
export function alternateChoice(pool: string[], team: string[], mentor: string) {
  const first = direction(pool[0], team, mentor);
  return pool
    .slice(1)
    .flatMap((id) => {
      const option = choices(id, team, mentor)[0];
      return option && option.path !== first ? [{ id, score: option.score }] : [];
    })
    .sort((a, b) => b.score - a.score)[0]?.id;
}

export type Ruleset = 26 | 27 | 28 | 29 | 30 | 31 | 32 | 33 | 34 | 35 | 36;
export function expeditionText(id: string, edition: Ruleset, lvl?: 1 | 2 | 3) {
  if (CARDS[id]?.v4) {
    return lvl && CARDS[id].lvlText ? CARDS[id].lvlText!(lvl) : CARDS[id].text;
  }
  if (edition >= 33) {
    if (id === 'beetle')
      return '受击反冻一次，先锋紧跟时立得 2 护盾。追猎者满阵召狼失败时，队首甲虫获格挡。反冻成功战后永久 +1/+1，一星限一次，二星起共两次，重试除外。';
    if (id === 'vanguard') return '前邻甲虫反冻成功时立即给它 2 点护盾。前邻友军受伤存活时，本场生命 +1。';
    if (id === 'ninemoons')
      return '战备结束吞噬后邻单格友军，触发亡语并获得其攻血和技能。吞二星以上新兵额外获得 1 层格挡。';
    if (id === 'recruit')
      return '消耗格挡加 1 攻。自己或前邻格挡时，未冰冻则反击或援击（各一次）。二星起被收割者吞噬时给它 1 层格挡。';
  }
  if (edition >= 32 && id === 'fox')
    return '补位时对敌方队首施法，法伤等于自身攻击。若是换位到队首，另施放一次狐火，法伤等于攻击加星级。';
  if (edition >= 31 && id === 'squire')
    return '开战给自己和后邻各 1 层格挡。自己和另一名初始队员都格挡过，战后永久 +1/+1。二星上限 1 次，三星 2 次，重试除外。';
  if (edition >= 31 && id === 'whistler')
    return '后排每轮交锋后充能 1，队友格挡再充 1（每场一次）。满 2 点狙击队尾，首发攻击减 1，后续减 2，可被援护。';
  if (edition >= 30 && id === 'stepper')
    return '交锋后有伤就与后邻换位一次。二星起开战获星级等量护盾，仅在队首换位，挡住攻击也能换。未冰冻时换下追击一次。';
  if (edition >= 30 && id === 'fox')
    return '补位时向敌方队首施法 1 点。换位到队首时，另施放狐火，法伤为自身攻击加星级。';
  if (edition >= 30 && id === 'whistler')
    return '在后排时，交锋后充能 1，队友格挡再充 1（每场一次）。充满 2 点狙击队尾，攻击减 1，可被援护。';
  if (edition >= 29) {
    if (id === 'recruit') return '自身消耗格挡加 1 攻击。自身或前邻消耗格挡时，未冰冻就立即攻击敌方队首（各限一次）。';
    if (id === 'whistler')
      return '在后排时，每轮交锋后充能 1。其他队员消耗格挡还能充能 1（每场一次）。充满 2 点，狙击敌方队尾，可被援护。';
    if (id === 'beetle') return '受击时冰冻攻击者一次。满阵时雪原追猎者召狼失败，队首的甲虫获得 1 层格挡（每场一次）。';
  }
  if (edition >= 28) {
    switch (id) {
      case 'recruit':
        return '消耗格挡时本场攻击 +1。未冰冻时消耗格挡，还会反击敌方队首（每场一次）。';
      case 'fox':
        return '补位时对敌方队首施法 1 点。与队友交换到队首时，另施放狐火，造成自身星级 +1 点法伤。';
      case 'fanblade':
        return '补位时下次常规攻击获得连击。与队友交换到队首时若未冰冻，立即突袭一次（每场一次）。';
      case 'shadowdancer':
        return '友军每触发一次亡语，对敌方队首施法，伤害为 2 加触发者的星级。';
      case 'wolfraven':
        return '每当友方召唤物阵亡，对敌方队首施法，伤害为狼鸦的星级 +1。';
      case 'siren':
        return '友军满格召唤失败时，对敌方队首施法 2 点。失败时敌方队首已冰冻，再施法一次（每场一次）。';
    }
  }
  const base = CARDS[id].text;
  if (edition === 26 || (id !== 'snowchaser' && id !== 'voice')) return base;
  if (edition >= 29 && id === 'snowchaser')
    return '开战召唤 1/1 灵狼。配风之声，首狼另得格挡和追猎者星级的攻血。满格失败时自身获得格挡，队首的甲虫也得 1 层（甲虫每场一次）。';
  return base + '。追猎者与风之声同场时，追猎者召出的首只灵狼获得 1 层格挡，追猎者每有一星，再加 1 攻 1 血。';
}

// 仅提示一张牌即可集齐的核心。站位、等级与其他搭档仍由玩家决定。
export function completesPath(id: string, owned: string[]) {
  if (owned.includes(id)) return;
  return paths.find(
    (path) => path.core.includes(id) && path.core.every((piece) => piece === id || owned.includes(piece)),
  );
}

export function thirdStar(id: string, edition: Ruleset) {
  if (CARDS[id]?.v4) return CARDS[id].lv3;
  if (edition >= 30 && id === 'squire') return '开战格挡改为自身和身后最近两人各 1 层';
  if (edition >= 30 && id === 'stepper') return '可换两次，追击一次。有补位技能的搭档换上时得 2 层格挡';
  if (edition >= 32 && id === 'fox') return '换位狐火造成自身攻击加 3 点法伤';
  if (edition >= 30 && id === 'fox') return '补位施法 2 点，狐火仍随攻击提高';
  if (edition >= 29 && id === 'recruit') return '自身每次消耗格挡加 2 攻击，反击和援击仍各限一次';
  if (edition >= 29 && id === 'beetle') return '反冻可用两次，满阵格挡仍限一次';
  if (edition >= 28) {
    switch (id) {
      case 'wolfraven':
        return '每次施法 4 点';
      case 'shadowdancer':
        return '基础伤害改为 3，仍加触发者星级';
      case 'recruit':
        return '每次消耗格挡加 2 攻击，反击仍限一次';
      case 'fox':
        return '补位施法 2 点，换位狐火 4 点';
      case 'siren':
        return '每次施法 3 点，满格召唤失败时随机一名友方队员 +1 攻击';
    }
  }
  return CARDS[id].lv3;
}

// 商店里的猎手与寻刃者仍然能互相补齐，独立于图鉴中推荐的狐火起手。
export function shopPlan(p: Path, edition: Ruleset) {
  return edition >= 32 && p.id === 'ambush' ? p.plan : pathPlan(p, edition);
}
export function pathPlan(p: Path, edition: Ruleset) {
  if (edition >= 32 && p.id === 'ambush')
    return '忍徒在前，狐紧跟。换到队首可打两次法伤。前排扛不住时，可让血月祭司站在狐前，先传功加攻，再由狐补位施法。';
  if (edition >= 30) {
    if (p.id === 'ambush')
      return '三星忍徒领队，灯笼狐紧随其后。带队加攻也会提高狐火伤害。高阶寻刃者上场后，可换成第二位协同攻击。';
    if (p.id === 'rotation')
      return '忍徒升二星后放队首，挡住攻击也会换位追击。把刺客放第二位接突袭，留风暴影在后排等补位。';
    if (p.id === 'guard') return '侍从放队首，射手留后排。三星侍从能多护一人。遇到拉拽或狙击时把盾墙卫士放射手身边。';
  }
  if (edition >= 29) {
    switch (p.id) {
      case 'dawn':
        return '新兵紧跟侍从，前邻格挡就能援击。中间插入圣骑，格挡多传一人，让晨曦骑士更快施法。';
      case 'guard':
        return '侍从格挡帮射手提前蓄力，狙击队尾。后期换誓盾佣兵守队首，先锋补血、战狮补盾。';
      case 'rotation':
        return '忍徒受伤存活，换刺客上前突袭。怕重击就换熊猫顶在前面，后排风暴影靠补位充能。';
      case 'ambush':
        return '忍徒换狐上前，狐火穿甲。后期让猎手拉来敌方队尾，换寻刃者站第 2 格协同集火。';
      case 'legacy':
        return '幽影追猎者吃夜哀，开场先打法伤。后期收割者吃祭司，巨兽紧随，先拿两次传功。';
      case 'revival':
        return '让夜哀先倒下，暗脊魔加攻。后期影舞者跟着亡语追击，恶魔之门留在后排复活夜哀。';
      case 'pack':
        return '留一格给灵狼，配风之声拿格挡。后期战主阵亡再召狼，狼鸦等召唤物阵亡时追击。';
      case 'overflow':
        return '五格全部上满，召狼失败给队首甲虫格挡。让霜龙排在追猎者前先冰冻，塞壬再追加冰爆。';
    }
  }
  if (edition === 26 && p.id === 'pack') return '留一格召狼，风之声强化灵狼，战主阵亡再召一只。';
  if (edition >= 28) {
    if (p.id === 'overflow')
      return '五格全部上满。让霜龙在追猎者前面先手冰冻。召狼失败时若敌方队首已冰冻，塞壬会追加一次冰爆。';
    if (p.id === 'rotation')
      return '熊猫受伤后与扇刃刺客换位，刺客立即突袭，下次常规攻击还有连击。风暴影留在后排等补位充能。';
    if (p.id === 'revival') return '让夜哀刺客先倒下，星级越高，影舞者追击越痛。恶魔之门留在后排，趁有空位把刺客召回。';
  }
  return p.plan;
}
export function pathExample(p: Path, edition: Ruleset) {
  if (edition >= 32 && p.id === 'ambush') return ['stepper', 'fox', 'talon', 'stormkage'];
  return edition >= 28 && p.id === 'overflow' ? ['beetle', 'drake', 'snowchaser', 'fox', 'siren'] : p.example;
}
