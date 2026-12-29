// Exploration v4. A story is drawn only on arrival. All choices are rebuilt from
// the saved run at commit time. Battle-only changes live on the battle itself.
(function (MT) {
  'use strict';
  const D=MT.V14_DATA, copy=x=>JSON.parse(JSON.stringify(x));
  const ids=Array.from({length:60},(_,i)=>'story'+String(i+1).padStart(2,'0'));
  const catalog=`
雨棚下的两件行李|雨水顺着钝剑流进裂盾。铁匠把最后一块炭推进炉膛。「趁火没灭，挑一件吧。」
招募告示贴反了|「敢独自走夜路的，往这边来。」应聘者倒着念完，笑得直不起腰。
道口分汤|锅里还剩一碗热汤。伙夫朝队尾招招手，「上回没赶上席的，坐这儿！」
桥下的绳梯|桥下垂着一副绳梯。两人能抢先登岸，余下的人得绕远路。
失踪的赏金犯|卫兵往墙上钉了张画像。「三个人一齐露面，他就再也跑不了。」
借你们的旗一晚|「天一黑，他们只认得王旗。」守村人把一只旧旗筒放在火边。
旧兵器会认人|锈迹下露出一个熟悉的名字。持枪人认出握柄上那道牙印，忍不住笑了。
羊群冲散了队伍|白茫茫的羊群涌下山坡，牧童举着半截篱笆向你求助。
酒馆里的假王女|「别拆穿我！」台上的姑娘戴着纸王冠，「我还能替你们再演一场。」
猫把钱袋拖进了洞|猫坐在一摞金币上，盯着你们的行囊。它身后藏着一套小小的军械。
擂台只收新人|擂主翻到花名册最后一页。「就这两位。谁先来？」
城门口的画师|「抬头，看我。」画师把画布铺上城砖。「这张脸，应该让谁看见？」
湖里的人先眨了眼|湖面没有风，水里却有人先笑了一下。你伸出手，那人也伸出手。
收税人的手套|税吏戴上白手套。「交钱拿收据，或让我带走一样东西查一晚。」
失物招领|「当初是谁让我在刀背刻字的？」老铁匠举着放大镜，「今天我替你们挪个地方。」
狼群只盯最后一个|狼王咬住队尾的披风。猎人从背包里掏出一包带血的饵。
断桥上的两支队伍|断桥两端同时举起白旗。「借我一个会认路的人，我让学徒带你们过河。」
黑名单|墙上贴出了悬赏最高的名字。要藏起来，还是正大光明从正门走？
裂开的双生石|两块石头对在一起，恰好拼出同一个人的名字。
只收旧货的当铺|「新货我不要。」掌柜摊开一块绒布，「沾过战火的，才有故事。」
争执的两位教官|「沉得住气才是好兵！」「那得先学会随机应变！」两人同时转头看你。
无人认领的席位|弓手把一支箭搁在空凳上。「给我留个位置，或让我上城墙。」
秘密拍卖会|灯火依次熄灭。黑暗里传来木槌声。「一人一次，落槌无悔。」
守夜人忘了换岗|哨子还在响，守夜人已经睡着了。他怀里抱着一件缝满铜片的披风。
毁掉的军械库|火里只抢出一张旧网。缝在袖口，还是撑在队伍上方？
玻璃匠的最后一单|玻璃匠歪过头，听了听刀刃的声音。「天亮之前，我还能再吹一把。」
斩首令|「谁打头阵，谁来收尾？」书记官蘸了蘸墨，把羊皮卷推到你面前。
城下的盲鼓手|「别说名字，告诉我站在哪儿。」鼓手侧过耳朵，听你们走上台阶。
石像替谁受罚|石匠轻敲像座。「敌人来收兵器时，让他们找这块石头。」
升起哪面旗|两条旗绳缠在一起。升起白旗的人能调兵，升起黑旗的人能点将。
迟到的援军|马蹄声终于追上队伍。「让我们先喘口气，还是马上动身？」
城墙上的缺口|弩车推到了城墙的豁口。抱着孩子的街坊们，也在朝那里跑。
未敲响的丧钟|「等一下，」敲钟人放下绳子，「我还记得把人叫回来的调子。」
旧敌的战报|油纸上粘着干涸的血。那场最艰难的仗，有人记得冲上去的人，也有人记得等候的人。
最后的军饷|库房明天就要封门。今晚租走的东西，打完一仗原样奉还。
王女的座位|旗手擦亮了王座旁的铜环。「殿下，让我站在最前面，还是守在最后？」
纸鸟归巢|一只纸鸟落在弃牌堆里。翅膀上用小字写着两个地址。
两只药罐|一罐已盛满药，另一罐底下藏着一根细管。药师说，空的那只更值钱。
雪窖里的第三把钥匙|牢门和水闸冻成一块。钥匙能融开一边，另一边就得再等一夜。
不出鞘的刀|「刀留在鞘里也能救人。」守门人敲了敲桌子，等你下注。
纸做的替身|纸人挨个站起来，学着队员们走路。最后一张纸还没画上脸。
赊下的一滴血|撑红伞的姑娘伸出手。「这一滴，我替你付。或者，你拿它来换一面盾。」
缺角的骰盅|掷骰人把缺角推到你面前。「要个稳当的点数，还是再赌一次？」
末班渡船|摆渡人用桨把船拖回岸边。「只剩一个位置。你们的箱子，还是那个抱着鼓的小家伙？」
商队没有按时回来|商队把最后一只车轮卸了下来。「借我们一点路费，下章一定还。」
学徒的第一位徒弟|小孩把一根木棍挎在腰上，认真地问队伍里的学徒，「师傅，我第一招该学什么？」
两封互相矛盾的飞书|两封信盖着同一枚印章，写的却是不同的缺额。信鸽只肯再飞一趟。
逃跑的宝箱|箱子长出了两只脚。它闻见钱袋的味道，在通往酒馆的岔路上停了下来。
未寄的信|信上只有一句话。「我想知道，你后来站在了哪里。」
四个人的独木桥|两趟船，四份行李。把能一起过河的人分到同一船，或留下最重的铁砧。
倒着演的酒馆戏|「今晚缺个排戏的！」开演时舞台会左右翻转。观众要看破门，守桥人要看挡石。
药师的天平|三个瓶子的标签都掉了。一瓶能蚀铁，一瓶能淬毒，还有一瓶养着活鱼。
鼓楼听声|楼下三人等候调遣。钟楼还剩三格鼓声，按各自的节奏分给他们。
拆掉一根引线|三束火星正沿着引线往上爬。剪断一根，救下它连着的设施。
蒙眼挑副手|四人戴上面具。「先让剑士就位，再让他出手一次。」按出场顺序点出两人。
从没换过人的队伍|画师翻出旧底稿。「出发那天的八个人，今天一个也没少。」
城头三声|盾牌敲了三下。城头探出一张旧日的面孔。「队长，右门交给我，还是一起冲进去？」
你欠我一顿饭|「征兵时你们总说下次。」小店老板撂下围裙，「好在我把落选的人都记下来了。」
只剩一人的战报|「一个人就赢了？」说书人眯着眼睛，「那时，身后还有谁？」
队里有两个我|两人同时答应了点名。「这回给我们各取个绰号吧，总得知道喊的是谁！」
`.trim().split('\n').map(line=>line.split('|'));
  const name=h=>h?.shortName||h?.name||'队员', hero=id=>D.ALL_HERO_MAP[id];
  const gear=h=>[h.weaponRune,h.soulSeal].map(k=>D.getInscription(k)?.short).filter(Boolean).join(' · ')||'无铭文';
  const detail=h=>name(h)+' · 攻 '+h.atk+'　'+h.desc;
  const amt={shield:'护卫旗',swap:'备用军令'};
  const act=w=>w<=3?1:w<=6?2:3;
  const state=r=>r.explore.stories??={seen:[],history:[],next:[],pending:[],original:r.roster.map(h=>h.uid)};
  const lookup=(r,id)=>r.roster.find(h=>h.uid===id);
  const family=n=>n<37?'road':n<44?'theme':n<50?'chain':n<56?'game':'rare';
  const describe=id=>{
    const n=ids.indexOf(id)+1,c=catalog[n-1];
    return c&&{title:c[0],hint:c[1],reward:'奇遇 · 可离开'};
  };
  function roll(r,key,list){
    let x=r.explore.seed>>>0;
    for(const c of String(key))x=Math.imul(x^c.charCodeAt(0),16777619);
    x=Math.imul(x^(x>>>15),2246822519);
    return list[((x^(x>>>13))>>>0)%list.length];
  }
  const op=(title,text,run,extra={})=>({title,text,run,...extra});
  const coin=(title,gold,text)=>op(title,text||'当场收下路费。',()=>{}, {gold,icon:'s_bounty'});
  const supply=(title,item,gold=0,text='')=>op(title,text+'取得'+amt[item]+'。已有用品会被替换。',r=>{r.explore.supply=item},{gold,icon:item==='shield'?'w_iron':'s_tactic'});
  const later=(title,text,fx,extra={})=>op(title,text,(r,targets)=>{
    const fee=extra.gold<0?-extra.gold:0;
    state(r).next.push({title,...fx,u:targets.map(h=>h.uid),fee});
  },extra);
  function rune(id,roster,gold=0,title=null,after=null){
    const i=D.getInscription(id);
    return op(title||i.short,i.short+' · '+i.desc+' 覆盖同槽铭文。',(r,[h])=>{
      D.equipInscriptionOnHero(h,i); state(r).runes=(state(r).runes||0)+1;
      after?.(r);
    },{gold,icon:id,rune:id,targets:roster.filter(h=>!D.inscriptionBlockReason(h,i))});
  }
  const viable=o=>o&&(!o.targets||o.targets.length>=(o.count||1));
  const tradable=r=>r.relics.filter(t=>!t.contract&&!t.locked&&!t.requiresCat&&['B','A','S'].includes(t.tier)&&
    !/契约|容量|槽位/.test(t.name+t.desc)&&!state(r).next.some(f=>f.audit&&f.u.includes(t.uid)));
  function cards(r,n){
    const m=r.explore,s=state(r),a=r.roster,now=r.wave,old=m.departed||[];
    const pool=D.getActiveShopHeroes(r.activeThemes),fresh=pool.filter(t=>!a.concat(old).some(h=>h.tplId===t.id));
    const pick=(l,k=0)=>roll(r,n+'-'+k,l);
    const unit=pick(fresh.filter(t=>t.tier==='B'))||pick(pool.filter(t=>t.tier==='B'));
    const options=[],add=(...ops)=>options.push(...ops.filter(viable));
    const hire=(t,fx={},title=name(t),gold=0)=>{
      if(t.kind==='starter'){
        t={...t,journeyBaseLv:[1,3,5][act(now)-1]};
        MT.JourneyCamp?.refresh(t);
      }
      return later(title,'下战首手额外到场，本场临时同行。'+detail(t),{guest:t.id,...fx},{portrait:t.unitId,gold});
    };
    const shield=(amount,title)=>later(title,'下战开场获得 '+amount+' 盾。',{shield:amount},{icon:'w_iron'});
    const lead=(title,targets,count=1,gold=0)=>later(title,'指定 '+count+' 人，下战优先抽到，仍受敌方开场干扰。',{lead:true},{targets,count,gold});
    const nextShop=(title,text,offer,gold=0)=>op(title,text,r=>{state(r).offer=offer},{gold});
    const canBuy=now<8||m.steps?.slice(m.trail.length).some(x=>x.nodes.some(y=>['shop','tavern'].includes(y.kind)));
    const pair=a.filter(h=>a.some(k=>h.tplId===k.tplId&&k!==h));
    const trade=tradable(r);
    const relics=D.getActiveRelics(r.activeThemes,r).filter(t=>!r.relics.some(k=>t.id===k.id)&&['A','B'].includes(t.tier)&&!/利息|刷新|锁货|卡包|货架/.test(t.desc));
    const arms=a.filter(h=>h.weaponRune),rookies=a.filter(h=>h.kind==='shop').slice(-2),apprentices=a.filter(h=>h.tplId.startsWith('st_app_'));
    const original=a.filter(h=>s.original.includes(h.uid));
    const last=s.last||[],heroes=uids=>a.filter(h=>uids?.includes(h.uid));
    const stand=pick(a.filter(h=>!MT.V14_FX?.unitHasMod(h,'不攻击')))||a[0],top=a.reduce((x,y)=>x.atk>=y.atk?x:y);
    const boss=()=>r.encounterSeq&&MT.Exploration?.chapterBoss(r);
    switch(n){
      case 1:
        add(rune('w_hone',a.filter(h=>h.kind==='starter')),rune('w_iron',apprentices),supply('带走棚布','shield'));break;
      case 2:{
        const second=pick(fresh.filter(t=>t.tier==='B'&&t!==unit));
        for(const t of [unit,second].filter(Boolean))add(hire(t,{trial:true},'试用 · '+name(t)));
        for(const o of options)o.text+=' 战后可花 3 金留下。';
        add(op('翻正告示','下一次免费招募多看一位候选。',r=>{state(r).ad={}}));break}
      case 3:add(lead('请坐上席',a.filter(h=>!last.includes(h.uid))),coin('借锅给脚夫',2));break;
      case 4:add(later('走捷径','指定两名队员优先抽到，下战少 1 次换牌。',{lead:true,swap:-1},{targets:a,count:2}),later('走正桥','下战首手揭示牌堆顶两张牌。',{peek:2}));break;
      case 5:add(later('撕下画像','下战首手派出三名真实队员，获胜额外领 4 金。',{bounty:true}),coin('告诉卫兵',2));break;
      case 6:add(later('借出王旗','下战开场少抽一张。胜利可选磨锋纹或铁壁纹，刻给队员。',{less:true,forge:true}),later('民兵放哨','下战首手揭示牌堆顶三张牌。',{peek:3}));break;
      case 7:add(later('物归原主',name(stand)+'下战首次上阵时，在全队出手前施加易伤。',{vuln:stand.uid},{portrait:stand.unitId}),rune('w_vuln',a.filter(h=>h!==stand),-3,'另选继承人'));break;
      case 8:add(a.length>=10?later('派两人赶羊','两人缺席下战，胜利领 4 金。',{absent:true,pay:4},{targets:a,count:2}):later('雇牧童','下战多 1 次换牌。',{swap:1},{gold:-1}),later('赶羊冲阵','下战敌方首次直伤，第一段减 15。',{reduce:15}));break;
      case 9:add(nextShop('请她演讲','下一家酒馆可免费招募。'+detail(unit),{free:unit.id}),later('散布假消息','下战敌方首次直伤，第一段减 20。',{reduce:20}));break;
      case 10:add(later('把玩具推过去',(m.supply?'交出'+amt[m.supply]+'。':'买个玩具。')+'下战开场 +25 盾、+1 次换牌。',{shield:25,swap:1},{gold:m.supply?0:-2,consume:true}),coin('伸手取钱',2));break;
      case 11:if(rookies.length===2)add(later('单人赛','新人优先抽到，下战少 1 次换牌。若首手上阵，本人永久 +15 攻。',{lead:true,train:true,swap:-1},{targets:rookies}),later('双人赛',rookies.map(name).join('、')+'下战同一手上阵，胜利得 3 金。',{duo:rookies.map(h=>h.uid)}));break;
      case 12:add(op('画上招募旗','下次免费招募多一名同流派的不同队员。',(r,[h])=>{state(r).ad={theme:h.theme,except:h.tplId}},{targets:a.filter(h=>pool.some(t=>t.theme===h.theme&&t.id!==h.tplId))}),later('画上盾牌','下战首次主动换掉此人，获得 25 盾。',{portraitShield:true},{targets:a}));break;
      case 13:add(later('握住倒影','下战开场获得指定队员的临时基础副本，无成长和铭文。',{mirror:true},{targets:a}),later('把本尊拉出水面','下战此人第一次进入退场堆，下手归队。',{returnOne:true,lead:true},{targets:a}));break;
      case 14:add(nextShop('交钱换收据','下家酒馆首件秘宝减 5 金，最低 0 金。',{tax:true},-3),later('暂押秘宝','选一件秘宝停用一战，胜利领 4 金。',{audit:true,pay:4},{targets:trade}));break;
      case 15:{
        const legal=(h,k)=>!D.inscriptionBlockReason(k,D.getInscription(h.weaponRune));
        add(op('挪动兵纹','先选原主，再选新主人。若两人都有兵纹则互换。',(r,[h,k])=>{
          const w=h.weaponRune;D.equipWeaponRune(h,k.weaponRune);D.equipWeaponRune(k,w);
        },{targets:a,count:2,allow:(h,k)=>h.weaponRune&&legal(h,k)&&(!k.weaponRune||legal(k,h)),transfer:true}),
        op('交还兵纹','移除一枚兵纹及其加成。',(r,[h])=>{D.equipWeaponRune(h,null)},{gold:3,targets:arms}));break}
      case 16:add(later('让队尾挂饵','下战首手，三号位伤害 +60%，手末退场，洗牌归队。',{bait:true}),later('扔远一点','下战首次直伤的第一段减半。',{half:true}));break;
      case 17:{
        const t=pick(apprentices.length?apprentices:a);
        add(later('交换向导','指定一人缺席一战，借来'+detail(hero(t.tplId))+' 获胜领 2 金。',{absent:true,guest:t.tplId,pay:2},{targets:a.filter(h=>h.tplId!==t.tplId)}),supply('向商旅买军令','swap',-2));break}
      case 18:if(a.length>=9)add(later('藏起'+name(top),'最高攻击者缺席下战，获胜领 5 金。',{hide:top.uid,pay:5}),later('走正门',name(top)+'下战优先抽到，敌人获得最大生命 8% 的盾。',{show:top.uid}));break;
      case 19:if(pair.length){
        const one=pick(pair),two=pair.find(h=>h!==one&&h.tplId===one.tplId),twins=[one,two];
        add(later('借石传声','下战首次换掉指定成员时，若同名搭档在牌堆，就优先补入。',{twin:true,twins:twins.map(h=>h.uid)},{targets:twins}));
        const w=twins.find(h=>h.weaponRune&&!h.soulSeal),z=twins.find(h=>h.soulSeal&&!h.weaponRune);
        if(w&&z)add(op('合并铭文','选择一人同时持有两枚铭文，另一人清空。',(r,[h])=>{
          const k=lookup(r,h.uid===w.uid?z.uid:w.uid);
          if(k.weaponRune)D.equipWeaponRune(h,D.equipWeaponRune(k,null));else D.equipSoulSeal(h,D.equipSoulSeal(k,null));
        },{targets:twins}));
        else add(later('双生护符','两人下战同一手首次一同上阵时获得 35 盾。',{twinsShield:twins.map(h=>h.uid)}));
      }break;
      case 20:{
        const t=pick(trade.filter(k=>relics.some(i=>i.theme!==k.theme&&i.tier===k.tier)));
        if(t){const other=pick(relics.filter(i=>i.theme!==t.theme&&i.tier===t.tier));
          add(op('卖掉'+name(t),'移除效果及累计成长。'+t.desc,r=>{r.relics.splice(r.relics.findIndex(i=>i.uid===t.uid),1)},{gold:5}),
          op('旧货换新',name(t)+'及其成长换成'+name(other)+'。'+other.desc,r=>{r.relics[r.relics.findIndex(i=>i.uid===t.uid)]=D.makeRelicInstance(other)},{gold:-2}))}
        break}
      case 21:add(later('少动','下战首手至多换牌一次，胜利领护卫旗，替换旧用品。',{few:true}),later('多变','下战一手内主动换掉三名不同真人，胜利领备用军令，替换旧用品。',{many:true}));break;
      case 22:add(later('让弓手入席','下战首手恰好派两人，出手前射出一箭，造成 80 点伤害。',{archer:true}),later('登城布防','下战首次连斩的最后一段伤害归零。若没遇上连斩，胜利领 1 金。',{multi:true}));break;
      case 23:{
        const item=pick(relics);if(!item||r.relics.length>=r.maxRelicSlots)break;
        for(const [price,chance] of [[4,30],[7,70],[9,100]])add(op('出价 '+price+' 金',name(item)+' · '+item.desc+' 成功率 '+chance+'%。'+(price<9?'流拍只扣 1 金。':''),r=>{
          if(roll(r,'auction',Array.from({length:100},(_,i)=>i))>=chance){r.gold--;return '流拍 · 入场费 1 金'}
          r.gold-=price;r.relics.push(D.makeRelicInstance(item));return '拍得'+name(item)+' · −'+price+' 金';
        },{need:price}));break}
      case 24:add(later('接过哨子','指定一人优先抽到。首手留在手中且未换掉，次手加 30 攻至战斗结束。首手取胜改领 2 金。',{watch:true,lead:true},{targets:a}),later('叫醒守夜人','下战首次反伤减 20。若未触发，胜利领 1 金。',{thorn:20,charges:1}));break;
      case 25:add(later('撑开旧网','下战挡住首次焚手。未遇焚手时胜利领 1 金。',{net:true}),later('缝成护腕','下战前两次反伤各减 8。未遇反伤时胜利领 1 金。',{thorn:8,charges:2}));break;
      case 26:add(rune('w_glass',arms),arms.some(h=>h.weaponRune==='w_glass')?
        rune('w_hone',arms.filter(h=>h.weaponRune==='w_glass'),0,'磨钝刀刃，另取护卫旗',r=>{r.explore.supply='shield'}):
        later('修补旧刃','保留兵纹。下战首位真实队员退场后，下手补入一张临时基础副本。未触发得 1 金。',{shadow:true}));break;
      case 27:if(canBuy)add(later('签下两人','按顺序点选。下战同一手首末两次实际命中的队员依次为他们，胜利领 5 金。',{order:true},{targets:a.filter(h=>!MT.V14_FX?.unitHasMod(h,'不攻击')),count:2}),supply('换取军令','swap'));break;
      case 28:for(const [from,to] of [[0,1],[1,0],[1,2],[2,1]])add(later((from+1)+' 号击鼓','下战首手，'+(from+1)+' 号位行动后，让 '+(to+1)+' 号位额外出手一次。',{drum:[from,to]}));
        add(shield(25,'拆下鼓皮'));break;
      case 29:add(later('代受缴械','下战抵挡首次缴械。整战未遇缴械则胜利领 1 金。',{statue:true}),later('刻下援军的名字','下战首次被缴械时，额外加入一名临时'+name(unit)+'。若没有缴械，第二手加入。'+unit.desc,{statueAid:unit.id}));break;
      case 30:add(later('升白旗','下战前两次主动换牌各多抽一张。',{white:2}),later('升黑旗','首次洗牌时，若指定队员在新牌堆里，优先抽到。',{black:true},{targets:a}));break;
      case 31:add(hire(unit),later('在城外接应','下战第二手加入临时援军，获得 35 盾。'+detail(unit),{second:unit.id,secondShield:35}));break;
      case 32:{
        const b=boss(),warning=b?name(b)+' · '+(b.cycle||b.pattern||[]).map(k=>D.BOSS_ACTIONS[k]?.name||D.BOSS_ACTIONS[k]?.label||k).join(' / ')+'。':'';
        add(later('抢弩车',warning+'本章首领战首手恰派两人，手末追加最大生命 6% 的伤害。',{boss:true,bolt:true}),later('疏散街坊','本章首领战首手未主动换牌且留手至少两名真人，出击时获得 45 盾。',{boss:true,rescue:true}));break}
      case 33:add(later('等一等','下战首次进入退场堆的真人，下手归队一次。',{returnAny:true}),later('撞响丧钟','下战首次真人退场获得 35 盾。',{exitShield:true}));break;
      case 34:if(s.worst)add(lead('请旧将领队',heroes(s.worst.team)),lead('给后来者机会',a.filter(h=>!s.worst.team.includes(h.uid)),2));break;
      case 35:{
        const t=pick(relics);
        if(t)add(later('暂租秘宝','选一件秘宝暂停一战，租用'+name(t)+'。'+t.desc,{audit:true,rent:t.id},{targets:trade,gold:-3}));
        for(const w of ['w_vuln','w_iron'])add(later('借用'+D.getInscription(w).short,'仅下战临时替换兵纹。'+D.getInscription(w).desc,{borrow:w},{gold:-2,targets:a.filter(h=>!D.inscriptionBlockReason(h,D.getInscription(w)))}));break}
      case 36:add(later('把座位让给旗手','下战首手留空一号位，二、三号位各 +20 攻，全队获得 20 盾。',{banner:true}),later('将旗交给队尾','下战首手三号位行动后，若敌人仍存活，获得 30 盾。',{rear:true}));break;
      case 37:add(later('送它回巢','下战首次主动换掉指定队员，若他进入弃牌堆，立即送回抽牌堆顶，优先补入。',{bird:true},{targets:a}),later('去找同伴','下战首次换掉此人，优先补一名抽牌堆里不同流派的队员。',{find:true},{targets:a.filter(h=>a.some(k=>h.theme!==k.theme))}));break;
      case 38:add(later('打开满罐','下战开场挂 12 层剧毒。',{poison:12}),later('密封空罐','下战首次吞毒后返还一半，向下取整，至多 25 层。',{refund:true}));break;
      case 39:add(later('开水闸','下战首次冻结立即解除，若当回合敌方出伤则减半。战后可刻凝霜纹。',{melt:true}),later('开牢门','下战首次自然解冻，猎人射出最大生命 5% 的一箭。敌人先倒下则领 2 金。',{hunter:true}),rune('w_frost',a,-2,'各凿一道小孔'));break;
      case 40:add(later('按刀等候','指定队员优先抽到。首手留手且未主动换掉他，本手全队 +20% 伤害。',{lead:true,hold:true},{targets:a}),later('拔刀护阵','指定队员下战首次上阵，全队获得其守值两倍的盾。',{sheathe:true},{targets:a}));break;
      case 41:add(later('画出替身','下战额外带一张 0 攻纸祭品，退场时本回合全队 +15%。',{paper:true}),later('画上同伴的脸','下战首位进入退场堆的真人下手回归，另得 10 盾。',{returnAny:true,returnShield:10}));break;
      case 42:{
        const mult=r.hero?.evoFx?.bloodCostMult||r.hero?.evoFx?.bloodMult||1;
        add(later('撑开红伞','下战首次技能自扣血由红伞支付，不触发失血收益。主将扣血倍率 ×'+mult+'。',{umbrella:true}),later('以血铸盾','下战首次技能自扣血，获得实际代价四倍的盾，最多 36。主将扣血倍率 ×'+mult+'。',{blood:true}));break}
      case 43:add(later('取稳','下战首次掷运势固定 4 点。厄运必中仍为 6，后续重掷照常。',{fortune:4}),later('再赌一次','下战首次掷运势 1～6 后再掷一次取高，消耗一次换牌。厄运必中与后续重掷照常。',{fortune:2,swap:-1}));break;
      case 44:{
        const due=now<=3?4:7;
        add(op('带鼓手过河','下战临时催阵鼓手让右邻再动。第 '+due+' 章选首手合奏或领取 3 金。',r=>{
          state(r).next.push({title:'渡船上的鼓手',guest:'st_drummer',u:[]});state(r).chain={due,type:'song',n};
        }),coin('开箱取钱',4),nextShop('保留封条','下家酒馆任选一名队员减 5 金，或在用品栏空着时自选用品并取 2 金。',{crate:true}),supply('陪他们等船','shield'));break}
      case 45:add(coin('先收现款',2),op('垫付运费','下章收回 3 金加护卫旗，或借人、借秘宝一战后领 8 金。',r=>{state(r).chain={type:'caravan',due:now+1,n}},{gold:-3}));break;
      case 46:add(later('拜一位师傅','学徒下战优先抽到。首手上阵、留手、换掉决定下章的护盾、点将、换牌奖励，也可收 3 金。',{lead:true,mentor:true},{targets:apprentices}),coin('给他指路',1,'城里有更好的老师。'));break;
      case 47:for(const [label,key] of [['被换掉','被弃'],['留在手里','在手'],['走上前线','出手']]){
        const first=pick(pool.filter(h=>h.desc.includes(key)),key),other=pick(pool.filter(h=>h!==first),label);
        if(first&&other)add(op(label,'下次免费招募增加'+name(first)+'，可花 4 金和'+name(other)+'一起招入。'+first.desc,r=>{state(r).ad={pair:[first.id,other.id]}}));
      }break;
      case 48:add(supply('用金币引它回来','shield',-2),supply('用军令诱捕','swap',-2),nextShop('让它跑去酒馆','下家店首名队员可同价换成另一位，选购前可查看能力。',{chest:true}));break;
      case 49:add(later('拆开信封','下战开场从真实手牌选人。首手换掉可刻弃策印，一号位可刻先锋印，留手可刻蓄锐印。其余情况或铭文不适用得 2 金。',{letter:true}),coin('转交信使',1));break;
      case 50:case 51:case 52:case 53:case 54:case 55:return puzzle(r,n);
      case 56:if(!old.length&&original.length===8)add(lead('带上合影',original,2),later('寄回家乡','下战八名元老首次各自上阵时 +10 盾，每手最多 30 盾。',{founders:s.original}));break;
      case 57:{
        const friends=old.filter(k=>hero(k.tplId));
        const record=h=>Object.values(s.duty?.[h.uid]||{}).reduce((x,y)=>x+y,0);
        const h=pick(friends.filter(k=>record(k)===Math.max(...friends.map(record))));if(!h)break;
        const duty=s.duty?.[h.uid]||{},swap=(duty.swap||0)>Math.max(duty.play||0,duty.hold||0),hold=(duty.hold||0)>(duty.play||0);
        add(swap?later('掩护换牌',name(h)+'替你掩护。下战首次换牌多抽一张。',{white:1}):hold?later('让老友接应',name(h)+'为你领路。指定一名队员下战第二手从牌堆或弃牌堆回来。',{bring:true},{targets:a}):later('替我守侧门',name(h)+'替你挡住下战首次直伤中的 30 点。',{reduce:30}),
          hire(hero(h.tplId),{reunion:h.uid},'回来打一场'));
        options[1].friend=h;options[1].text+=' 胜利后可换一人接回。';
        if(m.supply)add({...shield(45,'交出'+amt[m.supply]),consume:true});break}
      case 58:{
        const skips=m.skippedRecruits||[];if(skips.length<2||!canBuy)break;
        const recent=[...new Set(skips.flat().reverse())].slice(0,3).map(hero).filter(Boolean);
        const t=pick(recent);if(t)add(hire(t,{},'请他吃饭',-2),op('听征兵建议','从落选者中选一人，下一家酒馆半价招募。',(r,[k])=>{state(r).offer={half:k.id}},
          {targets:recent.map(h=>({...h,uid:h.id}))}));break}
      case 59:if(s.solo)add(lead('记下独行者',heroes([s.solo.uid])),lead('写下场下英雄',heroes(s.solo.others),1,1));break;
      case 60:{
        const twins=heroes(s.twins);if(twins.length!==2)break;
        add(later('左锋与右锋',name(twins[0])+'两人下战优先抽到。',{both:s.twins}),later('轮班','选一人优先抽到，另一人次手携 30 盾归队。首手取胜改领 1 金。',{relay:s.twins,lead:true},{targets:twins}));break}
    }
    return options.filter(o=>!o.allow||o.targets.some(h=>o.targets.some(k=>h!==k&&o.allow(h,k))));
  }
  // Stage pieces are presentation-only. Only the selected outcome is committed.
  function puzzle(r,n){
    const tile=(uid,title,desc,icon)=>({uid:String(uid),name:title,desc,icon,piece:true});
    const make=(title,text,tiles,count,score,extra={})=>op(title,text,(r,chosen)=>{
      const ans=score(chosen.map(h=>h.uid));
      if(!ans)return null;
      if(ans.item)r.explore.supply=ans.item;
      if(ans.fx)state(r).next.push({title,...ans.fx,u:[]});
      r.gold+=ans.gold||0;
      return ans.text;
    },{targets:tiles,count,score,...extra});
    if(n===50){
      const limit=roll(r,'boat',[4,5]);
      return [make('分两趟运走','选两人上首船，另两人上次船。限重 '+limit+' / '+(10-limit)+'。成功得 3 金。',[1,2,3,4].map(x=>tile(x,'负重 '+x,['斗篷','汤锅','帐篷','铁砧'][x-1])),2,u=>+u[0]+ +u[1]===limit?{text:'两船平安靠岸 · +3 金',gold:3}:null,{boat:limit}),supply('留下铁砧','shield')];
    }
    if(n===51)return [make('排一场戏','点选三人排定站位。翻转后鼓手让左邻再动。破门需 80 伤，守桥需 60 盾。',[
      tile('a','剑士','造成 40 伤害','w_hone'),tile('d','鼓手','左邻再动','s_double'),tile('s','盾卫','获得 30 护盾','w_iron')
    ],3,u=>{
      const x=u[u.indexOf('d')+1],attack=x==='a',guard=x==='s';
      return {text:(attack?80:40)+' 伤 · '+(guard?60:30)+' 盾　'+(attack?'破门 · 备用军令':guard?'守桥 · 护卫旗':'谢幕 · 1 金'),item:attack?'swap':guard?'shield':null,gold:attack||guard?0:1};
    }),coin('谢幕',1)];
    if(n===52){
      const jars=roll(r,'jar',[[0,1,2],[2,1,0],[1,2,0]]),liquid=['一滴便蚀穿铁片','试纸变为深紫','小鱼游来游去'];
      return [make('试一滴','点选瓶子试药，再决定带走哪一瓶。',jars.map((k,i)=>tile(k,['左瓶','中瓶','右瓶'][i],liquid[k])),1,u=>[
        {text:'酸液 · 下战敌人护甲减 10%，无护甲改挂 6 毒',fx:{acid:true}},
        {text:'毒液 · 下战开场挂 12 毒',fx:{poison:12}},
        {text:'清水 · 交还药师得 1 金',gold:1}][u[0]])];
    }
    if(n===53)return [make('分配鼓点','最多三声。可选一人或两人。',[
      tile(1,'斥候 · ●','看牌堆顶两张'),tile(2,'铁卫 · ●●','开场 +20 盾'),tile(3,'弓手 · ●●●','首手出击前先射 60 伤的一箭，破一次闪避')
    ],2,u=>{
      const sum=u.reduce((s,x)=>s+Number(x),0);
      if(sum>3||!sum)return null;
      return {text:'下战 · '+u.map(x=>['','侦察','铁卫','弓手'][x]).join('、')+'听令',fx:{peek:u.includes('1')?2:0,shield:u.includes('2')?20:0,arrow:u.includes('3')}};
    },{min:1})];
    if(n===54)return [make('沿线剪断','从引线的下端点选一根，查看保住的设施。',[
      tile(1,'左线','◆'),tile(2,'中线','◆'),tile(3,'右线','◆')
    ],1,u=>[null,{text:'保住渡桥 · 下战开场可将一张手牌沉底再补一张，无被弃收益',fx:{bridge:true}},
      {text:'保住求救钟 · 下战第二手额外获得临时镜湖盾卫',fx:{second:'st_guard'}},
      {text:'保住弩机 · 下战首手先射 60 伤的一箭，破一次闪避',fx:{arrow:true}}][u[0]],{wires:true})];
    const troop=['st_scout','st_blade','st_drummer','st_guard'];
    const actors=troop.map((k,i)=>tile(k,'面具 '+(i+1),['命中后挂易伤','持剑跟斩','敲鼓让邻人再动','出手护卫'][i]));
    return [make('排练一遍','先选剑士，再选鼓手。排好后任选一位同行，战斗中鼓手让右邻再动。',actors,2,(u)=>u[0]==='st_blade'&&u[1]==='st_drummer'?{text:'接上了！点选一名临时同行者'}:null,{casting:true})];
  }
  function eligible(r,n){
    const s=state(r),m=r.explore,a=r.roster;
    if(n<1||n>60||s.seen.includes(ids[n-1])||n<=36&&Math.ceil(n/12)!==act(r.wave))return false;
    if([56,57].includes(n)&&r.wave<7)return false;
    if([1,6,7,26,39,49].includes(n)&&s.runes>=2)return false;
    if([2,57].includes(n)&&s.changed)return false;
    if(n>=44&&n<=49&&(s.chain||s.offer||s.ad||s.next.some(f=>f.mentor)||r.wave>=7))return false;
    // Trial, forge, ice and reunion must all have a victory screen with
    // another decision after it. Chapter eight can lead directly to the finale.
    if(r.wave===8&&[2,6,39,57].includes(n))return false;
    if((n===2||n===12)&&s.ad||[9,14,58].includes(n)&&s.offer)return false;
    if([13,33,41].includes(n)&&!a.some(h=>h.weaponRune==='w_glass'||hero(h.tplId)?.effects?.some(e=>['献祭','吞噬','退场'].includes(e.action))))return false;
    if(n===3&&!s.last||n===11&&a.filter(h=>h.kind==='shop').length<2)return false;
    const theme=['discard','poison','frost','hand','summon','blood','dice'][n-37];
    if(theme){
      if(!r.activeThemes.includes(theme)||!a.some(h=>h.theme===theme))return false;
      const action={38:'吞毒',39:'冻结',42:'扣血',43:'掷运势'}[n];
      if(action&&!a.some(h=>hero(h.tplId)?.effects?.some(e=>e.action===action)))return false;
    }
    const ops=cards(r,n).filter(o=>afford(r,o));
    return n>=50&&n<=55?ops.length>0:ops.length>=2;
  }
  const afford=(r,o)=>!(o.gold<0&&-o.gold>r.gold||o.need&&r.gold<o.need);
  // A story may be followed by a camp or a tavern. Look through those stops
  // without opening them or rolling their inventory.
  function upcoming(r,node){
    const m=r.explore,foes=[];
    if(!node.next||!r.encounterSeq||!MT.JourneyV4?.enemy)return foes;
    let keys=node.next;
    for(let i=m.trail.length;i<m.steps.length&&keys.length;i++){
      const step=m.steps[i],next=[];
      for(const n of step.nodes)if(keys.includes(n.id)){
        if(['camp','tavern','story'].includes(n.kind))next.push(...n.next);
        else foes.push(MT.JourneyV4.enemy(r,n,step.wave));
      }
      keys=next;
    }
    return foes;
  }
  function pick(r,node){
    const s=state(r);
    if(node.event&&ids.includes(node.event))return node.event;
    const bag=[],foes=upcoming(r,node);
    const has=kind=>foes.some(b=>b.cycle?.includes(kind));
    const first=kind=>foes.length&&foes.every(b=>b.cycle?.[0]===kind);
    for(let i=1;i<=60;i++){
      if(foes.length){
        if(i===22&&!has('multi')||i===25&&!has('burn')&&!has('thorns')||i===29&&!has('disarm'))continue;
        if([16,36].includes(i)&&first('lock3')||[21,30,37,49].includes(i)&&first('seal'))continue;
        if(i===39&&!foes.some(b=>b.cycle?.some(k=>D.HIT_ACTIONS.includes(k))))continue;
      }
      if(!eligible(r,i))continue;
      const group=family(i),recent=group===s.lastGroup||r.explore.recentStories?.includes(ids[i-1]);
      const weight=recent?1:({game:5,chain:6,theme:6,rare:9,road:4})[group];
      for(let j=0;j<weight;j++)bag.push(i);
    }
    const n=roll(r,node.id,bag)||[50,51,52,53,54,55,21,28,31].find(i=>!s.seen.includes(ids[i-1]));
    const id=ids[n-1];s.seen.push(id);s.lastGroup=family(n);
    return id;
  }
  function shop(r,t){
    const s=state(r),o=s.offer;if(!o)return;
    if(o.free||o.half){
      const id=o.free||o.half;
      let entry=t.units.find(h=>h.id===id);
      if(!entry){entry={id};t.units.push(entry)}
      entry.price=o.free?0:Math.ceil(({B:4,A:6,S:9,SSS:12}[hero(id).tier])/2);
      if(o.half)entry.half=true;
    }
    if(o.crate)t.crate=true;
    if(o.tax&&t.relics.length)t.relics[0].price=Math.max(0,t.relics[0].price-5);
    if(o.chest){
      const replacement=roll(r,'chest',D.getActiveShopHeroes(r.activeThemes).filter(h=>!t.units.some(k=>k.id===h.id)));
      if(replacement)t.chest={i:0,id:replacement.id};
    }
    delete s.offer;
  }
  function recruit(r,l){
    const s=state(r),o=s.ad;if(!o)return;
    if(o.pair){
      for(const id of o.pair)if(!l.units.some(h=>h.id===id))l.units.push({id,price:0});
      l.pair=o.pair;
    }else{
      const pool=D.getActiveShopHeroes(r.activeThemes).filter(h=>!l.units.some(k=>k.id===h.id)&&h.id!==o.except);
      const t=roll(r,'ad',pool.filter(h=>!o.theme||h.theme===o.theme))||roll(r,'ad',pool);
      if(t)l.units.push({id:t.id,price:0});
    }
    delete s.ad;
  }
  function follow(r,p){
    const a=r.roster,head=catalog[p.n-1][0],who=lookup(r,p.uid);
    const wrap=(text,...ops)=>({head,text,ops:ops.filter(viable)});
    switch(p.type){
      case 'song':return wrap('城楼上有人敲起熟悉的鼓点。河边那孩子带着一群伙伴来还人情了。',
        later('城楼合奏','下战首手第一位正常行动者额外出手一次。',{encore:true}),coin('沿街卖艺',3));
      case 'caravan':return wrap('商队的车轴断了。车夫捧着一袋钱，眼巴巴地望着你的队伍。',
        supply('卸货结账','shield',3),a.length>=9&&later('借个帮手','指定队员缺席一战，胜利领 8 金，含本金。',{absent:true,pay:8},{targets:a}),
        later('借出秘宝','暂停使用一件秘宝一战，胜利领 8 金，含本金。',{audit:true,pay:8},{targets:tradable(r)}));
      case 'lesson':return wrap('「'+p.name+'教我的第一课，我还记得！」孩子把木棍举得笔直。',
        p.lesson==='swap'?later('脱身','下战多 1 次换牌。',{swap:1}):p.lesson==='hold'?later('等候','指定一人下战第二手从抽牌堆或弃牌堆归来。',{bring:true},{targets:a}):later('格挡','下战开场 +30 盾。',{shield:30}),coin('去酒馆找活',3));
      case 'forge':return wrap('民兵把旗叠好还给你，旗筒里还装着两枚兵纹。',rune('w_hone',a),rune('w_iron',a));
      case 'frost':return wrap('闸门打开，铁链上只剩一枚冰晶。',rune('w_frost',a));
      case 'reply':return wrap('回信送到了。'+name(who)+'可以留下这枚印，也可以保留原印。',rune(p.ins,who?[who]:[]));
      case 'trial':return wrap(name(hero(p.id))+'在营帐外等你答复。',op('留下来',detail(hero(p.id)),r=>{r.roster.push(D.makeHeroInstance(p.id));state(r).changed=true},{gold:-3}));
      case 'reunion':return wrap('「还和以前一样顺手。」'+name(hero(p.id))+'拍了拍肩上的灰。要接他回来吗？',
        op('换防归队','以基础版本接回'+name(hero(p.id))+'。换下的人永久失去成长、训练和铭文，本次换防不记入重逢名单。',(r,[h])=>{
          r.roster.splice(r.roster.indexOf(h),1,D.makeHeroInstance(p.id));state(r).changed=true;
        },{targets:a,loss:true}));
    }
  }
  function apply(r,n,i,uids=[],p=null,cast=null){
    if(!Number.isInteger(n)||!ids[n-1]||!Number.isInteger(i)||!Array.isArray(uids))return null;
    const s=state(r),ops=p?follow(r,p).ops:cards(r,n);
    const o=ops[i];let msg='告别 · '+catalog[n-1][0];
    if(i!==-1){
      if(!o||!afford(r,o)||new Set(uids).size!==uids.length||uids.length<(o.min||o.count||(o.targets?1:0))||uids.length>(o.count||(o.targets?1:0)))return null;
      const chosen=uids.map(id=>o.targets?.find(h=>h.uid===id));
      if(chosen.some(h=>!h)||o.allow&&!o.allow(...chosen))return null;
      if(o.casting&&(!uids.includes(cast)||!o.score(uids)))return null;
      const result=o.run(r,chosen);
      if(result===null)return null;
      r.gold+=o.gold||0;
      if(o.consume)r.explore.supply=null;
      msg=result||[o.title,...chosen.filter(x=>!x.piece).map(name),o.gold?(o.gold>0?'+':'')+o.gold+' 金':''].filter(Boolean).join(' · ');
      if(o.casting){s.next.push({title:'蒙眼副手',guest:cast,u:[]});msg=name(hero(cast))+'下战同行'}
    }
    if(p){
      if(p===s.chain)delete s.chain;else s.pending.shift();
    }
    s.history.push({wave:r.wave,id:ids[n-1],option:i,follow:p?.type||'',text:msg});
    return msg;
  }
  const active=r=>r?.explore?.version===4&&!r.kings;
  function beforeBattle(r){
    if(!active(r))return;
    const s=state(r);
    // A later tavern may have changed the agreed roster or relic. Recheck
    // before saving the battle so an expired loan can never pay out on reload.
    const pledged=new Set();
    for(const [i,f] of s.next.entries()){
      const missing=f.audit ? pledged.has(f.u[0])||!r.relics.some(t=>t.uid===f.u[0]) :
        [...f.u,f.hide,f.show,f.vuln,...(f.relay||[]),...(f.both||[]),...(f.duo||[]),...(f.twins||[])].some(id=>id&&!lookup(r,id));
      const away=f.absent?f.u.length:f.hide?1:0;
      if(!missing&&(!away||r.roster.length-away+Number(!!f.guest)>=D.MIN_DECK)){
        if(f.audit)pledged.add(f.u[0]);
        continue;
      }
      const refund=f.fee||(f.pay===8?3:0);
      r.gold+=refund;
      s.next[i]={title:f.title+' · 队伍变更，委托取消'+(refund?'，退还 '+refund+' 金':''),u:[]};
    }
  }
  function promote(pile,uid){
    const i=pile.findIndex(h=>h.uid===uid);
    if(i>=0)pile.push(...pile.splice(i,1));
  }
  function shuffle(b){
    for(const f of b.story?.fx||[])if(f.black&&!f.used){promote(b.drawPile,f.u[0]);f.used=true}
  }
  function startBattle(r,b){
    if(!active(r)||b.story)return;
    const s=state(r),boss=b.stage==='boss',fx=copy(s.next.filter(f=>!f.boss||boss));
    b.story={fx,real:r.roster.map(h=>h.uid),start:b.squadHp,paid:[],hits:[],duty:{},team:[],loan:{},bonus:{},swaps:[],hands:0};
    for(const f of fx){
      if(f.absent||f.hide){
        const away=f.hide?[f.hide]:f.u;
        b.story.real=b.story.real.filter(uid=>!away.includes(uid));
        b.drawPile=b.drawPile.filter(h=>!away.includes(h.uid)&&!away.includes(h.storyOwner));
      }
      if(f.relay){
        f.other=f.relay.find(id=>id!==f.u[0]);
        const i=b.drawPile.findIndex(h=>h.uid===f.other);if(i>=0)b.drawPile.unshift(...b.drawPile.splice(i,1));
      }
      if(f.lead||f.both||f.show)for(const uid of f.both||(f.show?[f.show]:f.u))promote(b.drawPile,uid);
      if(f.less)b.handLimit--;
      if(f.show)b.bossShield+=Math.round(.08*b.bossMaxHp);
      if(f.acid){if(b.bossCfg.armor>0)b.bossCfg={...b.bossCfg,armor:Math.floor(b.bossCfg.armor*.9)};else b.bossPoison+=6}
      if(f.audit){
        const i=b.relics.findIndex(t=>t.uid===f.u[0]);
        if(i>=0){
          const swaps=()=>Math.round(MT.V14_ENGINE.relicMod(b.relics,'换牌次数'));
          const old=swaps();
          b.relics=b.relics.slice();
          const rent=f.rent&&D.RELICS.find(t=>t.id===f.rent);
          b.relics.splice(i,1,...(rent?[D.makeRelicInstance(rent)]:[]));
          const delta=swaps()-old;
          b.maxDiscards=Math.max(1,b.maxDiscards+delta);
          b.discardsLeft=Math.max(1,b.discardsLeft+delta);
        }else delete f.pay;
      }
      if(f.borrow){
        b.story.loan[f.u[0]]=f.borrow;
        if(lookup(r,f.u[0])?.weaponRune==='w_hone')b.story.bonus[f.u[0]]=-D.INS_NUM.honeAtk;
      }
      if(f.swap){b.discardsLeft=Math.max(0,b.discardsLeft+f.swap);b.maxDiscards=Math.max(0,b.maxDiscards+f.swap)}
      if(f.shield)b.squadShield+=f.shield;
      if(f.poison)b.bossPoison+=f.poison;
    }
  }
  function guest(b,id,owner){
    if(!hero(id))return;
    const h=D.makeHeroInstance(id);
    if(['u_hnd_purse','u_dic_luckycat'].includes(id)){h.journeyGoldOnce=true;MT.JourneyCamp?.refresh(h)}
    h.isTemporary=true; h.storyOwner=owner||'guest:'+id;
    if(h.kind==='starter'){h.journeyBaseLv=[1,3,5][act(b.wave)-1];MT.JourneyCamp?.refresh(h)}
    h.shortName=name(h)+'·援';b.hand.push(h);
    MT.V14_ENGINE.onCardsDrawn(b,[h]);return h;
  }
  function bring(b,uid){
    if(b.hand.some(h=>h.uid===uid))return true;
    for(const pile of [b.drawPile,b.discardPile,b.exhaustPile]){
      const i=pile?.findIndex(h=>h.uid===uid);
      if(i>=0){b.hand.push(...pile.splice(i,1));return true}
    }
    return false;
  }
  function round(r,b,events,game){
    if(!b.story)return;
    const s=b.story;
    if(s.opened===b.round)return;
    s.opened=b.round;s.swaps=[];s.actions=0;
    const labels=[],forms=[];
    for(const f of s.fx){
      const uid=f.u[0];
      if(b.round===1){
        labels.push(f.title);
        if(f.less)b.handLimit++;
        if(f.guest)guest(b,f.guest);
        if(f.mirror)guest(b,lookup(r,uid)?.tplId,uid);
        if(f.paper){const h=guest(b,'tok_soul');h.atk=0;h.shortName='纸祭品'}
        if(f.peek)forms.push({peek:b.drawPile.slice(-f.peek).reverse()});
        if(f.bridge||f.letter)forms.push(f);
      }
      if(b.round===2){
        if(f.second){guest(b,f.second);b.squadShield+=f.secondShield||0}
        if(f.relay){bring(b,f.other);b.squadShield+=30}
        if(f.bring)bring(b,uid);
        if(f.watch&&f.lesson==='hold'&&bring(b,uid))s.bonus[uid]=(s.bonus[uid]||0)+30;
      }
      if(f.back&&f.back<=b.round){
        if(f.shadow)guest(b,lookup(r,f.victim)?.tplId,f.victim);
        else if(bring(b,f.victim))b.squadShield+=f.returnShield||0;
        delete f.back;
      }
      if(f.statue&&b.disarmedUid&&!f.used){b.disarmedUid=null;f.used=true;labels.push('石像挡住缴械')}
      if(f.statueAid&&!f.used&&(b.disarmedUid||b.round>=2)){guest(b,f.statueAid);f.used=true}
    }
    if(labels.length)events.push({type:'toast',text:'奇遇 · '+labels.join('、')});
    if(forms.length&&game?.stage){
      // The burn cut-in temporarily restores the old hand for playback.
      // Open the prompt only when the real post-burn hand is interactive.
      if(events.some(e=>e.type==='hand_burn')){
        const token=game._battleToken;
        const wait=()=>{
          if(game.battle!==b||game._battleToken!==token||r.phase!=='battle')return;
          if(game.busy)requestAnimationFrame(wait);else handPrompt(game,b,forms);
        };
        requestAnimationFrame(wait);
      }else handPrompt(game,b,forms);
    }
  }
  function tally(s,id,k){
    const row=s.duty[id]??={};row[k]=(row[k]||0)+1;
  }
  function discard(bv,heroes){
    const b=bv.state,s=b.story;
    s.actions++;
    for(const h of heroes)if(s.real.includes(h.uid)){s.swaps.push(h.uid);tally(s,h.uid,'swap')}
    for(const f of s.fx){
      if(f.white>0){b.extraDrawPending=(b.extraDrawPending||0)+1;f.white--}
      if(f.many&&new Set(s.swaps).size>=3)f.won=true;
      const uid=f.u[0];
      if(!f.used&&heroes.some(h=>h.uid===uid)){
        if(f.portraitShield)bv.api.addShield(25,f.title,{raw:true});
        if(f.twin)promote(b.drawPile,f.twins.find(x=>x!==uid));
        if(f.find){
          const other=b.drawPile.find(h=>s.real.includes(h.uid)&&h.theme!==heroes.find(k=>k.uid===uid).theme);
          if(other)promote(b.drawPile,other.uid);
        }
        if(f.bird)s.recall=uid;
        if(f.portraitShield||f.twin||f.find||f.bird)f.used=true;
      }
    }
  }
  function place(b){
    const uid=b.story.recall;
    if(!uid)return;
    delete b.story.recall;
    const i=b.discardPile.findIndex(h=>h.uid===uid);
    if(i>=0)b.drawPile.push(...b.discardPile.splice(i,1));
  }
  function strike(bv,slots){
    const b=bv.state,s=b.story,real=h=>h&&s.real.includes(h.uid);
    s.hits=[];s.hands++;
    const play=slots.filter(real),u=play.map(h=>h.uid),hold=bv.hand.filter(real).map(h=>h.uid);
    s.team=[...new Set([...s.team,...u])];
    s.last={u,others:[...new Set([...s.swaps,...hold])],size:slots.filter(Boolean).length};
    for(const h of play){
      tally(s,h.uid,'play');
      const other=play.find(k=>h!==k&&h.tplId===k.tplId);
      if(other)s.twins=[h.uid,other.uid];
    }
    for(const uid of hold)tally(s,uid,'hold');
    const add=(n,f)=>bv.api.addShield(n,f.title,{raw:true});
    for(const f of s.fx){
      const uid=f.u[0];
      if(f.duo&&f.duo.every(x=>u.includes(x)))f.won=true;
      if(f.vuln&&!f.used&&u.includes(f.vuln)){b.bossVuln=true;f.used=true}
      if(f.twinsShield&&!f.used&&f.twinsShield.every(x=>u.includes(x))){add(35,f);f.used=true}
      if(f.sheathe&&!f.used&&u.includes(uid)){add(2*D.unitDefOf(play.find(h=>h.uid===uid),b),f);f.used=true}
      if(f.founders){
        f.done??=[];
        const first=u.filter(id=>f.founders.includes(id)&&!f.done.includes(id));
        if(first.length){add(Math.min(3,first.length)*10,f);f.done.push(...first)}
      }
      if(b.round!==1)continue;
      const target=f.letter?f.recipient:uid;
      f.lesson=s.swaps.includes(target)?'swap':u.includes(target)?'play':hold.includes(target)?'hold':'absent';
      if(f.letter)f.ins=f.lesson==='swap'?'s_tactic':f.lesson==='hold'?'s_temper':slots[0]?.uid===target&&target?'s_vanguard':null;
      if(f.bounty)f.won=u.length===3;
      if(f.few)f.won=s.actions<=1;
      if(f.train)f.won=u.includes(uid);
      if(f.bait&&bv.slots[2])bv.api.exitSelf({slotIdx:2,ref:bv.slots[2]});
      if(f.rescue&&!s.actions&&hold.length>=2)add(45,f);
      if(f.hold&&f.lesson==='hold')b.roundTeamPct=(b.roundTeamPct||0)+.2;
      if(f.banner&&!bv.slots[0]){
        add(20,f);
        for(const i of [1,2])b.curSlotAtk[i]=(b.curSlotAtk[i]||0)+20;
      }
      if(f.arrow||f.archer&&s.last.size===2){
        if(f.arrow)b.roundStrikesTaken=(b.roundStrikesTaken||0)+1;
        bv.api.damage(f.arrow?60:80,{label:f.title});
      }
    }
  }
  function acted(bv,i){
    const b=bv.state;if(b.round!==1)return;
    for(const f of b.story.fx){
      if(f.used)continue;
      if(f.encore||f.drum?.[0]===i){
        f.used=true;
        const j=f.encore?i:f.drum[1];
        if(bv.slots[j]&&bv.markIdx!==j)bv.api.strikeSlot(j,{isRetrigger:true,fromLayer2:true});
      }
      if(f.rear&&i===2&&b.bossHp>0){bv.api.addShield(30,f.title,{raw:true});f.used=true}
    }
  }
  function endHand(bv){
    const b=bv.state,s=b.story;
    for(const f of s.fx){
      if(f.order&&s.hits[0]===f.u[0]&&s.hits.at(-1)===f.u[1])f.won=true;
      if(f.bolt&&b.round===1&&s.last.size===2&&b.bossHp>0)bv.api.damage(Math.round(b.bossMaxHp*.06),{label:'攻城弩车'});
    }
  }
  function exit(bv,h){
    const b=bv.state;if(!b.story.real.includes(h.uid))return;
    for(const f of b.story.fx)if(!f.used){
      if(f.exitShield){bv.api.addShield(35,f.title,{raw:true});f.used=true}
      if(f.returnAny||f.shadow||f.returnOne&&f.u[0]===h.uid){f.victim=h.uid;f.back=b.round+1;f.used=true}
    }
  }
  function incoming(b,plan,consume){
    for(const f of b.story.fx){
      if(f.used)continue;
      if((f.reduce||f.half)&&(!f.first||b.round===1)){
        plan.segs[0]=f.half?Math.floor(plan.segs[0]/2):Math.max(0,plan.segs[0]-f.reduce);
        if(consume)f.used=true;
      }
      if(f.halfRound===b.round)plan.segs=plan.segs.map(n=>Math.floor(n/2));
      if(f.multi&&plan.segs.length>1){plan.segs[plan.segs.length-1]=0;if(consume)f.used=true}
    }
    plan.total=plan.segs.reduce((x,y)=>x+y,0);
  }
  function preventBurn(b,events){
    const f=b.story?.fx.find(f=>f.net&&!f.used);
    if(!f)return false;
    f.used=true;events.push({type:'toast',text:'旧网挡住了焚手'});return true;
  }
  function thorns(b,n){
    const f=b.story.fx.find(f=>f.thorn&&f.charges>0);
    if(!f)return n;
    f.charges--;f.used=true;return Math.max(0,n-f.thorn);
  }
  function freeze(b){
    const f=b.story.fx.find(f=>f.melt&&!f.used);
    if(f){f.melt=false;f.halfRound=b.round;b.bossFrozen=b.frozenSkip=false}
  }
  function thaw(bv){
    const b=bv.state,f=b.story.fx.find(f=>f.hunter&&!f.used);
    if(f&&b.bossHp>0){f.used=true;bv.api.damage(Math.round(b.bossMaxHp*.05),{label:'猎人破冰箭'})}
  }
  function swallow(b,n){
    const f=b.story.fx.find(f=>f.refund&&!f.used);
    if(f){f.used=true;b.bossPoison+=Math.min(25,Math.floor(n/2))}
  }
  function blood(bv,n){
    const f=bv.state.story.fx.find(f=>(f.blood||f.umbrella)&&!f.used);
    if(!f)return n;
    f.used=true;
    if(f.umbrella)return 0;
    bv.api.addShield(Math.min(n*4,36),f.title,{raw:true});return n;
  }
  function fortune(b,n){
    const f=b.story.fx.find(f=>f.fortune&&!f.used);
    if(!f)return n;
    f.used=true;return f.fortune===4?4:Math.max(n,(b.demoRng||MT.V14_RNG).rollInt(1,6));
  }
  function afterBattle(r,b){
    const t=b.story;if(!active(r)||!t||t.closed)return '';
    t.closed=true;
    const s=state(r),receipt=[];
    s.next=s.next.filter(f=>f.boss&&b.stage!=='boss');
    s.last=t.team;s.duty??={};
    const loss=t.start-b.squadHp;
    if(!s.worst||loss>s.worst.loss)s.worst={loss,team:t.team};
    if(t.last?.size===1&&t.last.u.length===1&&b.bossHp<=0)s.solo={uid:t.last.u[0],others:t.last.others};
    if(t.twins)s.twins=t.twins;
    for(const [uid,stats] of Object.entries(t.duty)){
      const x=s.duty[uid]??={};for(const [k,v] of Object.entries(stats))x[k]=(x[k]||0)+v;
    }
    const pay=(n,title)=>{r.gold+=n;receipt.push(title+' +'+n+' 金')};
    for(const f of t.fx){
      const h=lookup(r,f.u[0]);
      if(f.pay)pay(f.pay,f.title);
      if(f.won){
        if(f.bounty||f.duo||f.order)pay(f.bounty?4:f.duo?3:5,f.title);
        if(f.train&&h){h.atk+=15;receipt.push(name(h)+'永久 +15 攻')}
        if(f.many||f.few){r.explore.supply=f.many?'swap':'shield';receipt.push('获得'+amt[r.explore.supply])}
      }
      if((f.watch&&b.round===1)||(f.hunter&&!f.used))pay(2,f.title);
      if(f.relay&&b.round===1||!f.used&&(f.statue||f.shadow||f.net||f.thorn||f.multi))pay(1,f.title);
      if(f.mentor){
        if(f.lesson==='absent'||!h)pay(3,'徒弟交来学费');
        else s.chain={n:46,type:'lesson',lesson:f.lesson,due:b.wave+1,name:name(h)};
      }
      if(f.trial)s.pending.push({n:2,type:'trial',id:f.guest});
      if(f.reunion)s.pending.push({n:57,type:'reunion',id:f.guest});
      if(f.forge)s.pending.push({n:6,type:'forge'});
      if(f.melt||f.halfRound)s.pending.push({n:39,type:'frost'});
      if(f.letter){
        const target=lookup(r,f.recipient);
        if(f.ins&&target&&!D.inscriptionBlockReason(target,D.getInscription(f.ins)))s.pending.push({n:49,type:'reply',uid:f.recipient,ins:f.ins});
        else pay(2,'信已送达');
      }
    }
    return receipt.join(' · ');
  }
  let current;
  function close(){current?.remove();current=null}
  function element(parent,tag,cls,text){
    const e=document.createElement(tag);
    e.className=cls;if(text!=null)e.textContent=text;
    if(tag==='button')e.type='button';
    parent.appendChild(e);return e;
  }
  const stamp=(p,id)=>{
    const e=element(p,'img','jys-icon');e.src='assets/icons/ins_'+id+'.png';e.alt='';
  };
  function picture(p,id){
    const c=element(p,'canvas','jys-icon');c.width=c.height=78;c.dataset.portraitUnit=id;
  }
  function scene(game,head,text,tag){
    close();
    const root=current=element(game.stage,'section','jys'),r=game.run;
    root.id='journey-story';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
    root.tabIndex=-1;root.setAttribute('aria-label',head);
    const bg=MT.BATTLE_MAPS?.[r.wave-1]?.src;
    if(bg)root.style.setProperty('--jys-bg','url("'+new URL(bg,document.baseURI).href+'")');
    const bar=element(root,'header','jys-bar');
    element(bar,'span','','第 '+Math.min(8,r.wave)+' 章　·　'+tag);
    element(bar,'span','','队员 '+r.roster.length+'　　'+(amt[r.explore.supply]||'未携带用品'));
    element(bar,'span','','金币 '+r.gold);
    const side=element(root,'div','jys-side');
    const num=element(side,'div','jys-num','◆　旅 途 手 记　◆');
    const title=element(side,'h2','',head);
    const flavor=element(side,'p','',text);
    const info=element(side,'div','jys-info');
    const body=element(root,'div','jys-body');
    const foot=element(root,'footer','jys-foot');
    const back=element(foot,'button','jys-back','离开');
    const preview=element(foot,'div','jys-preview');preview.setAttribute('aria-live','polite');
    const ok=element(foot,'button','jys-ok','确认选择');
    root.onkeydown=e=>{
      e.stopPropagation();
      if(e.key!=='Tab')return;
      e.preventDefault();
      const buttons=Array.from(root.querySelectorAll('button:enabled'));
      const i=buttons.indexOf(document.activeElement);
      buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length]?.focus();
    };
    root.focus({preventScroll:true});
    return {root,bar,side,num,title,flavor,info,body,back,preview,ok};
  }
  function wires(p){
    const line=element(p,'div','jys-wires');
    // Static SVG, endpoints are the same mapping as puzzle 54.
    line.innerHTML='<div><span>弩机</span><span>渡桥</span><span>求救钟</span></div><svg viewBox="0 0 600 108" aria-hidden="true"><path d="M100 0 C100 80 500 30 500 108" stroke="#fabc70"/><path d="M300 0 C300 70 100 40 100 108" stroke="#7ee3cb"/><path d="M500 0 C500 70 300 40 300 108" stroke="#eb8fa5"/></svg>';
  }
  function render(game,n,commit,p){
    const r=game.run,story=p?follow(r,p):{head:catalog[n-1][0],text:catalog[n-1][1],ops:cards(r,n)};
    const {root,num,title,flavor,info,body,back,preview,ok}=scene(game,story.head,story.text,p?'旧事回音':'路上奇遇');
    const ops=story.ops;
    let index=-1,chosen=[],cast=null,busy=false;
    function send(i){
      if(busy||current!==root||game.run!==r)return;
      busy=true;
      const selected=chosen.map(h=>h.uid);
      try{
        commit(next=>{
          const s=state(next),task=p&&(p===state(r).chain?s.chain:s.pending[0]);
          if(p&&task?.type!==p.type)return null;
          return apply(next,n,i,selected,task,cast);
        });
      }finally{busy=false}
      if(current===root)preview.textContent='选择未保存，请重试';
    }
    function menu(){
      index=-1;chosen=[];cast=null;
      back.textContent=p?'道别':'离开';back.onclick=()=>send(-1);
      title.textContent=story.head;num.textContent=(p?'旧事回音':'旅途手记')+'　/　'+String(n).padStart(2,'0');
      flavor.textContent=story.text;info.textContent='';
      if(!p&&n===32){
        const boss=MT.Exploration?.chapterBoss(r);
        if(boss)element(info,'b','',name(boss)+' · '+(D.bossRuleHint(boss)||'首手可按原计划正常上阵'));
        element(info,'span','',r.roster.map(name).join('、'));
      }
      if(!p&&n===34)element(info,'span','','上次净损失 '+Math.max(0,state(r).worst.loss)+' 生命 · '+r.roster.filter(h=>state(r).worst.team.includes(h.uid)).map(name).join('、'));
      if(!p&&n===57){
        const h=ops[1].friend,record=state(r).duty?.[h.uid]||{};
        element(info,'b','',name(h)+' · 往日战报');
        element(info,'span','','上阵 '+(record.play||0)+'　换掉 '+(record.swap||0)+'　留手 '+(record.hold||0));
      }
      ok.disabled=true;ok.textContent='确认选择';preview.textContent='选一项查看结果，也可以直接离开。';
      body.textContent='';body.className='jys-body jys-options';body.scrollTop=0;
      ops.forEach((o,i)=>{
        const btn=element(body,'button','jys-action');
        if(o.portrait)picture(btn,o.portrait);else stamp(btn,o.icon||['sc_promote','s_tactic','s_bounty','sc_inherit','w_iron'][i%5]);
        const text=element(btn,'span','jys-copy');element(text,'b','',o.title);element(text,'span','',o.text);
        const price=o.gold?(o.gold>0?'+':'')+o.gold+' 金':'';
        btn.disabled=!afford(r,o);
        element(btn,'span','jys-price',btn.disabled?'金币不足':price||(o.targets?'选择 ›':'◆'));
        btn.onclick=()=>{
          index=i;
          if(o.targets){targets(o);return}
          for(const el of body.querySelectorAll('button'))el.setAttribute('aria-pressed',String(el===btn));
          preview.textContent=o.title+(price?'　'+price:'');
          ok.disabled=false;
        };
      });
      game._paintDomPortraits?.(body);
    }
    function targets(o){
      chosen=[];cast=null;title.textContent=o.title;flavor.textContent=o.text;
      if(!o.score&&o.targets&&(o.text.includes('下战')||o.text.includes('一战')))flavor.textContent+=' 若战前换走目标，约定取消并退还已付费用。';
      num.textContent=o.score?'动手试试':'选择对象';info.textContent='';
      ok.disabled=true;back.textContent='返回';back.onclick=menu;
      body.textContent='';body.scrollTop=0;body.className='jys-body jys-targets';
      if(o.wires)wires(body);
      const grid=element(body,'div',o.score?'jys-tiles':'jys-grid');
      const max=o.count||1,entries=[];
      function refresh(){
        const u=chosen.map(k=>k.uid),enough=u.length>=(o.min||max);
        let score=enough&&o.score?.(u);
        ok.disabled=!enough||!!o.score&&!score||!!o.casting&&!cast;
        for(const {h,button,badge} of entries){
          const pos=chosen.indexOf(h);
          badge.textContent=pos>=0?pos+1:'';
          button.setAttribute('aria-pressed',String(pos>=0));
          if(o.allow)button.disabled=chosen.length===1?h!==chosen[0]&&!o.allow(chosen[0],h):!o.targets.some(k=>h!==k&&o.allow(h,k))&&pos<0;
        }
        info.textContent='';
        const h=chosen.at(-1);
        if(h&&!h.piece){
          const label=h.tplId?'攻 '+h.atk+' · 守 '+D.unitDefOf(h,{chapter:r.wave})+(h.journeyTrained?' · 已训练':'')+' · '+gear(h):name(h);
          element(info,'b','',label);element(info,'span','',h.desc);
        }
        const prompt=o.min&&o.min<max?'可选 '+o.min+'～'+max+' 项，最多三声。':'选择 '+max+' 项，重复点选可取消。';
        let msg=chosen.map(name).join(' → ')||prompt;
        if(o.rune&&h){
          const old=D.getInscription(o.rune.startsWith('w_')?h.weaponRune:h.soulSeal);
          if(old)msg+=' · 将覆盖'+old.short;
        }
        if(o.transfer&&enough){
          const [a,b]=chosen.map(copy),w=a.weaponRune;
          D.equipWeaponRune(a,b.weaponRune);D.equipWeaponRune(b,w);
          msg=[a,b].map(k=>name(k)+' '+k.atk+'攻 · '+gear(k)).join('　/　');
        }
        if(o.loss&&h)msg+=' · 永久失去此人及全部成长';
        if(o.score){
          if(score){
            msg=score.text;
            if(score.item&&r.explore.supply)msg+='，替换'+amt[r.explore.supply];
          }else if(enough)msg=o.boat?'船会超载，请重选。':o.casting?'鼓点落空了。试试换人或调换顺序。':'鼓声只够三格，请重选。';
          if(n===51)info.textContent='翻转后　'+chosen.slice().reverse().map(name).join(' → ');
          if(o.boat){const sum=u.reduce((a,b)=>a+Number(b),0);info.textContent='首船 '+sum+' / '+o.boat+'　次船 '+(10-sum)+' / '+(10-o.boat)}
          if(o.casting&&score){
            for(const id of u){
              const btn=element(info,'button','jys-cast',name(hero(id))+'同行');
              btn.setAttribute('aria-pressed',String(cast===id));btn.onclick=()=>{cast=id;refresh()};
            }
            if(cast)msg=detail(hero(cast));
          }
        }
        preview.textContent=msg+(o.gold?'　'+(o.gold>0?'+':'')+o.gold+' 金':'');
      }
      o.targets.forEach(h=>{
        const button=element(grid,'button',h.piece?'jys-tile':'jys-member');
        const badge=element(button,'i','jys-badge');
        if(h.icon)stamp(button,h.icon);
        if(h.unitId)picture(button,h.unitId);
        const label=element(button,'span','jys-copy');
        element(label,'b','',name(h)+(h.baseLv?' Lv.'+h.baseLv:''));
        if(h.piece)element(label,'span','',h.desc);
        else if(h.tplId)element(label,'span','',h.atk+' 攻 · '+gear(h)+(h.journeyTrained?' · 已训练':''));
        else element(label,'span','',h.desc);
        entries.push({h,button,badge});
        button.onclick=()=>{
          cast=null;
          if(chosen.includes(h))chosen=chosen.filter(k=>k!==h);
          else if(chosen.length>=max)chosen=[h];else chosen.push(h);
          refresh();
        };
      });
      refresh();game._paintDomPortraits?.(body);
    }
    ok.onclick=()=>{if(!ok.disabled&&index>=0)send(index)};
    menu();
    if(ops.length===1&&ops[0].score){
      index=0;targets(ops[0]);back.textContent='离开';back.onclick=()=>{chosen=[];send(-1)};
    }
    return true;
  }
  function handPrompt(game,b,forms){
    if(game.battle!==b||!forms.length)return;
    const f=forms.shift(),peek=f.peek;
    const choices=peek||b.hand.filter(h=>b.story.real.includes(h.uid)&&h.uid!==b.disarmedUid);
    if(!choices.length)return handPrompt(game,b,forms);
    const {root,body,back,ok,preview,info}=scene(game,peek?'前路侦察':f.letter?'把信交给谁？':'渡桥换班',
      peek?'牌堆顶按抽取顺序排列。':f.letter?'首手换掉可刻弃策印，一号位可刻先锋印，留手可刻蓄锐印。其余情况领 2 金。':'把一人送回牌堆底，再补一张。没有被弃收益。','出击前');
    const done=()=>{close();handPrompt(game,b,forms)};
    let chosen;
    ok.disabled=!peek;ok.textContent=peek?'记住了':'确认';back.textContent=f.letter?'代送 · 2 金':'略过';back.onclick=done;
    preview.textContent=peek?'左上角为下一张牌。':'点选队员';
    const grid=element(body,'div','jys-grid');
    choices.forEach((h,i)=>{
      const btn=element(grid,'button','jys-member');
      if(h.unitId)picture(btn,h.unitId);
      const label=element(btn,'span','jys-copy');element(label,'b','',(peek?(i+1)+' · ':'')+name(h));
      element(label,'span','',h.atk+' 攻 · '+gear(h));
      btn.onclick=()=>{
        chosen=h;ok.disabled=false;info.textContent=h.desc;preview.textContent=name(h);
        for(const el of grid.querySelectorAll('button'))el.setAttribute('aria-pressed',String(el===btn));
      };
    });
    ok.onclick=()=>{
      if(game.battle!==b||current!==root)return;
      if(f.letter&&chosen)f.recipient=chosen.uid;
      if(f.bridge&&chosen&&b.hand.includes(chosen)&&b.drawPile.length){
        const next=b.drawPile.pop();b.drawPile.unshift(chosen);
        b.hand.splice(b.hand.indexOf(chosen),1,next);MT.V14_ENGINE.onCardsDrawn(b,[next],game.run.roster);game.syncBattleUI();
      }
      done();
    };
    game._paintDomPortraits?.(grid);
  }
  function open(game,node,commit){
    const n=ids.indexOf(node.event)+1;
    if(n)return render(game,n,commit);
    return false;
  }
  function pending(game,commit){
    const r=game.run;if(!active(r))return false;
    const s=r.explore.stories;if(!s)return false;
    const p=s.pending[0]||(s.chain?.due<=r.wave&&s.chain);
    return p?render(game,p.n,commit,p):false;
  }
  MT.JourneyStories={ids,describe,pick,open,pending,close,beforeBattle,startBattle,round,afterBattle,
    shop,recruit,shuffle,discard,place,strike,acted,endHand,thaw,freeze,exit,incoming,preventBurn,swallow,thorns,fortune,blood,
    eligible,cards,apply,follow};
})(window.MT=window.MT||{});
