# 时间轴排查（战斗 4 → 6 回合）

生成：tools/time-axis-audit.cjs。线性类整场总价值约 ×1.50，累积类约 ×2.10（第 r 回合累积 r 份）。

「换牌池」= 被弃 / 换牌动作触发，随每场换牌池次数增长（换牌流爆点）；冻结、退场、掉血、回血、判定这类事件触发归入「线性」。

「高频」= 累积动作挂在一手里会多次触发的时机上（出手 / 命中 / 再动），再动和多段会再放大一层，优先看。

| 类别 | 数量 |
|---|---|
| 累积（其中高频 32） | 55 |
| 换牌池 | 6 |
| 洗牌 | 4 |
| 线性 | 23 |

## 累积

| 类型 | id | 名字 | 流派 | 档 | 高频 | 相关效果行 |
|---|---|---|---|---|---|---|
| 单位 | t_bld_slash | 燃血 普通 · 紫甲噬蟹 | blood | B | 是 | 自身出手 → 成长 6 (自身) |
| 秘宝 | r_bld_immortal | 燃血 SSS · 不灭血十字 | blood | SSS | 是 | 致命 → 计数 1 (波.不灭)<br>任意出手[波.不灭>0] → 倍率 3 |
| 单位 | c_shadow_follow | 通用 稀有 · 浮空舞刃 | core | A | 是 | 任意出手后[striker==slot-1] → 成长 4 (自身) |
| 单位 | u_core_recruit | 通用 普通 · 青翼梦灵 | core | B | 是 | 自身命中 → 成长 5 (自身) |
| 秘宝 | r_retrig_scale | 通用 S · 回响晶球 | core | S | 是 | 再动 → 计数 0.06 (波.倍)<br>任意出手[波.倍>0] → 增伤 波.倍 |
| 单位 | t_dic_dice | 奇运 稀有 · 金刃白虎卫 | dice | A | 是 | 自身出手[roll>=3 && roll<=4] → 成长 14 (自身) |
| 单位 | u_dic_jester | 奇运 稀有 · 碧钢重装机 | dice | A | 是 | 自身出手[last>0] → 成长 last*6 (自身) |
| 秘宝 | r_dic_jackpot | 奇运 SSS · 金星圣樽 | dice | SSS | 是 | 奇运[win && gamble_wins>=2 && 波.鸿运==0] → 计数 1 (波.鸿运)<br>任意出手[波.鸿运>0] → 倍率 2.2 |
| 秘宝 | r_duo_iceknife | 换牌+极寒 A · 凝霜飞刃 | discard+frost | A | 是 | 任意命中[knife] → 叠冰 1 |
| 秘宝 | r_duo_venomknife | 换牌+剧毒 A · 淬毒苦无 | discard+poison | A | 是 | 任意命中[knife] → 挂毒 2 |
| 单位 | t_frz_shard | 极寒 普通 · 寒林树妖 | frost | B | 是 | 自身命中 → 叠冰 5 |
| 单位 | t_frz_shatter | 极寒 稀有 · 霜角巨犀 | frost | A | 是 | 自身出手[frozen] → 成长 10 (自身)<br>自身命中 → 叠冰 2 |
| 单位 | t_frz_bridge | 极寒 稀有 · 霜角铁枷骑 | frost | A | 是 | 自身命中[slot==1] → 叠冰 4 |
| 单位 | u_frz_whisper | 极寒 普通 · 蓝毛冰小鬼 | frost | B | 是 | 自身命中 → 叠冰 4 |
| 单位 | u_frz_iceguard | 极寒 普通 · 幽蓝雪狼 | frost | B | 是 | 自身命中 → 叠冰 3 |
| 单位 | u_frz_chisel | 极寒 普通 · 冰晶岩魔 | frost | B | 是 | 自身出手[last==0] → 叠冰 4 |
| 单位 | u_frz_wisp | 极寒 普通 · 白翼霜龙 | frost | B | 是 | 任意命中[in_hand && !knife] → 叠冰 1 |
| 单位 | u_frz_warden | 极寒 稀有 · 蓝焰狂蛮 | frost | A | 是 | 自身命中 → 叠冰 3<br>被弃 → 叠冰 6 |
| 单位 | st_app_frost | 极寒 普通 · 寒戟冰蛇女 | frost | B | 是 | 自身出手[last==0] → 叠冰 2+lv |
| 秘宝 | r_frz_scale | 极寒 B · 冰原战斧 | frost | B | 是 | 叠冰 → 计数 2 (波.攻)<br>任意出手[波.攻>0] → 加攻 波.攻 |
| 单位 | c_veteran | 留手 稀有 · 苍蓝雄狮 | hand | A | 是 | 任意命中[in_hand] → 成长 3 (自身) |
| 单位 | t_poi_fang | 剧毒 普通 · 熔棘沼兽 | poison | B | 是 | 自身命中 → 挂毒 7<br>任意命中[slot==1 && striker>1 && !knife] → 挂毒 3 |
| 单位 | t_poi_brew | 剧毒 稀有 · 古沼暴龙 | poison | A | 是 | 自身命中 → 挂毒 4+毒<br>上阵[poison>0] → 挂毒 ceil(poison*0.25) |
| 单位 | t_poi_blood | 剧毒 传说 · 绿焰剑龙 | poison | S | 是 | 自身出手[手.吞>0] → 成长 手.吞*3 (自身) |
| 单位 | u_poi_dart | 剧毒 普通 · 苔背短鳄 | poison | B | 是 | 自身命中[poison>=10] → 挂毒 4<br>自身命中 → 挂毒 6 |
| 单位 | u_poi_apothecary | 剧毒 普通 · 长尾毒蜥 | poison | B | 是 | 自身命中 → 挂毒 4<br>手末[in_hand] → 挂毒 5 |
| 单位 | u_poi_plaguerat | 剧毒 普通 · 暗脊刺兽 | poison | B | 是 | 自身命中 → 挂毒 3<br>被弃 → 挂毒 8 |
| 单位 | u_poi_miasma | 剧毒 稀有 · 獠牙毒犀 | poison | A | 是 | 自身命中 → 挂毒 5 |
| 单位 | u_poi_corroder | 剧毒 传说 · 青环巨角龙 | poison | S | 是 | 自身命中[poison>0] → 挂毒 poison |
| 单位 | st_app_poison | 剧毒 普通 · 绿杖沼泽婆 | poison | B | 是 | 自身命中 → 挂毒 min(10*lv, max(5, ceil(poison*(0.2+0.05*lv)))) |
| 秘宝 | r_poi_spread | 剧毒 A · 腐疫孢囊 | poison | A | 是 | 任意命中[poison>0] → 挂毒 4 |
| 单位 | u_sac_lich | 献祭 传说 · 蓝角冥魔后 | summon | SSS | 是 | 退场[in_hand || slot>0] → 计数 1 (波.冥后)<br>自身出手[波.冥后>0] → 增伤 0.15*波.冥后 |
| 单位 | u_bld_painbound | 燃血 稀有 · 紫影星傀 | blood | A |  | 掉血[in_hand || slot>0] → 成长 12 (自身) |
| 单位 | u_bld_martyr | 燃血 传说 · 紫袍焰杖巫 | blood | SSS |  | 自扣血[in_hand || slot>0] → 计数 lost (波.血债)<br>手末[(in_hand || slot>0) && 波.血债>0] → 伤害 波.血债*2 |
| 单位 | u_bld_healblade | 燃血 传说 · 炽焰血傀 | blood | S |  | 回血[(in_hand || slot>0) && heal_raw>0] → 计数 heal_raw (波.血傀)<br>回血[(in_hand || slot>0) && heal_raw>0] → 伤害 heal_raw*(3+floor(波.血傀/50)) |
| 秘宝 | r_bld_scale | 燃血 B · 荆棘血心 | blood | B |  | 掉血 → 本场加攻 4 |
| 秘宝 | r_bld_pact | 燃血 A · 回春圣杯 | blood | A |  | 回血 → 计数 heal (波.回)<br>回血[floor(波.回/20)>波.发] → 本场加攻 5*(floor(波.回/20)-波.发)<br>回血 → 设定 floor(波.回/20) (波.发) |
| 单位 | c_gold_broker | 通用 稀有 · 金盾岚剑 | core | A |  | 商店花费[花费>=5] → 成长 floor(花费/5)*8 (自身) |
| 单位 | u_dic_oracle | 奇运 稀有 · 白面红袍巫 | dice | A |  | 奇运[win && (in_hand || slot>0)] → 成长 10 (自身)<br>奇运[!win && (in_hand || slot>0)] → 成长 4 (自身) |
| 秘宝 | r_dic_scale | 奇运 A · 寻运罗盘 | dice | A |  | 奇运 → 本场加攻 3 |
| 秘宝 | r_dic_bridge | 奇运 S · 双星金币 | dice | S |  | 奇运[win] → 成长 15 (随机手牌) |
| 单位 | t_disc_sharp | 换牌 普通 · 金轮扇影客 | discard | B |  | 被弃 → 成长 12 (自身)<br>被弃 → 本场加攻 ceil(atk*0.25) |
| 单位 | u_disc_herald | 换牌 普通 · 铁牙战猪 | discard | B |  | 被弃 → 本场加攻 10 |
| 单位 | u_disc_gambit | 换牌 稀有 · 赤肤拳魔 | discard | A |  | 被弃[hand>0] → 成长 15 (手牌最高攻) |
| 单位 | st_app_discard | 换牌 普通 · 棘背弯刀手 | discard | B |  | 被弃 → 本场增伤 0.05+0.02*lv |
| 秘宝 | r_disc_scale | 换牌 A · 淬风刃卡 | discard | A |  | 换牌 → 本场加攻 4 |
| 单位 | u_hnd_reserve | 留手 普通 · 金轮机偶 | hand | B |  | 手末[in_hand] → 成长 8 (自身) |
| 单位 | u_hnd_mentor | 留手 稀有 · 赤发火术士 | hand | A |  | 手末[in_hand] → 成长 12 (手牌最高攻) |
| 秘宝 | r_hnd_grow | 留手 S · 温酒葫芦刃 | hand | S |  | 手末[hand>0] → 成长 10 (手牌) |
| 秘宝 | r_poi_furnace | 剧毒 SSS · 碧沼炼毒炉 | poison | SSS |  | 毒结算[tick>0] → 本场加攻 max(1,floor(tick*0.02)) |
| 单位 | t_sac_legacy | 献祭 稀有 · 黑角骨剑骑 | summon | A |  | 自身退场 → 本场加攻 20 |
| 单位 | u_sac_acolyte | 献祭 普通 · 白发红匕客 | summon | B |  | 退场[in_hand || slot>0] → 成长 12 (自身) |
| 单位 | u_sac_imp | 献祭 普通 · 独角大刀鬼 | summon | B |  | 上阵 → 献祭  (手牌最低攻)<br>上阵[last>0] → 成长 round(last*0.07) (自身) |
| 单位 | st_app_summon | 献祭 普通 · 白鳞长颈蛇 | summon | B |  | 自身退场 → 本场增伤 0.06+0.02*lv |
| 秘宝 | r_sac_scale | 献祭 B · 黑曜祭刃 | summon | B |  | 退场 → 本场加攻 5 |

## 换牌池

| 类型 | id | 名字 | 流派 | 档 | 高频 | 相关效果行 |
|---|---|---|---|---|---|---|
| 单位 | t_disc_knife | 换牌 稀有 · 青刃绯披风 | discard | A |  | 被弃 → 飞刀 2+刀<br>被弃 → 计数 1 (刀) |
| 单位 | t_disc_scav | 换牌 稀有 · 赤焰雀鹰使 | discard | A |  | 被弃[hand>0] → 首击后追打  (手牌最高攻) |
| 单位 | u_disc_juggler | 换牌 普通 · 赤尾蝎刺客 | discard | B |  | 被弃 → 飞刀 2 |
| 单位 | u_disc_shieldtoss | 换牌 稀有 · 双弯刃红卫 | discard | A |  | 被弃 → 护盾 24 |
| 秘宝 | r_ghost_invite | 换牌 S · 幽影邀约 | discard | S |  | 换牌动作 → 手末追打  (首张弃牌) |
| 秘宝 | r_disc_vuln | 换牌 A · 裂甲飞牌 | discard | A |  | 换牌动作 → 易伤  |

## 洗牌

| 类型 | id | 名字 | 流派 | 档 | 高频 | 相关效果行 |
|---|---|---|---|---|---|---|
| 单位 | u_dic_roulette | 奇运 普通 · 青火武道家 | dice | B |  | 回合开始[in_hand] → 掷运势 1<br>被抽到 → 掷运势 1 |
| 单位 | st_app_dice | 奇运 普通 · 紫铠青火卫 | dice | B |  | 回合开始[in_hand] → 掷运势 1<br>被抽到 → 掷运势 1 |
| 单位 | u_dic_astro | 奇运 稀有 · 绯刃夜行贼 | dice | A |  | 回合开始[in_hand] → 掷运势 1<br>被抽到 → 掷运势 1 |
| 单位 | u_dic_stargazer | 奇运 普通 · 金刃夜行贼 | dice | B |  | 回合开始[in_hand] → 掷运势 1 (hold)<br>被抽到 → 掷运势 1 |

## 线性

| 类型 | id | 名字 | 流派 | 档 | 高频 | 相关效果行 |
|---|---|---|---|---|---|---|
| 单位 | u_bld_medic | 燃血 普通 · 翠甲重炮机 | blood | B |  | 手末[in_hand] → 回血 5 |
| 秘宝 | r_bld_beat | 燃血 A · 血律战鼓 | blood | A |  | 掉血 → 计数 1 (手.扣) |
| 单位 | u_hnd_purse | 通用 普通 · 沙骨荒兽 | core | B |  | 手末[in_hand] → 金币 1 |
| 单位 | u_dic_luckycat | 通用 普通 · 紫翼机甲卫 | core | B |  | 手末[in_hand] → 抛币 <br>手末[in_hand && win] → 金币 1 |
| 秘宝 | r_loop_ring | 通用 SSS · 衔尾金环 | core | SSS |  | 主循环后[s1 && s3] → 再动  (1号)<br>主循环后[s1 && s2 && s3] → 再动  (2号) |
| 单位 | u_dic_chaser | 奇运 传说 · 赤发银弓姬 | dice | S |  | 奇运[in_hand || slot>0] → 再动  (自身) |
| 秘宝 | r_dic_astrolabe | 奇运 A · 转运星盘 | dice | A |  | 回合开始 → 重掷运势 1 (最低) |
| 秘宝 | r_duo_gamblershield | 奇运 A · 赌徒骰盾 | dice | A |  | 奇运[!win] → 护盾 15 |
| 单位 | u_disc_mirror | 换牌 稀有 · 彩珠幻术师 | discard | A |  | 上阵 → 复制手牌 1 |
| 单位 | u_frz_avalanche | 极寒 传说 · 冰环霜女巫 | frost | S |  | 冻结[in_hand || slot>0] → 伤害 boss_max_hp*0.08 (真伤) |
| 秘宝 | r_frz_nova | 极寒 SSS · 极冬八芒星 | frost | SSS |  | 冻结 → 伤害 boss_max_hp*0.2 (真伤) |
| 秘宝 | r_hnd_scale | 留手 B · 青芽牌种 | hand | B |  | 手末[hand>1] → 计数 (hand-1)*0.5 (攻) |
| 秘宝 | r_duo_ambushsoul | 留手+献祭 A · 伏影幽匕 | hand+summon | A |  | 退场 → 手末追打 1 (手牌最高攻) |
| 秘宝 | r_duo_frostvenom | 剧毒+极寒 A · 冰封毒锥 | poison+frost | A |  | 冻结[poison>0] → 毒爆 1 |
| 单位 | t_sac_devour | 献祭 普通 · 绯环影巫 | summon | B |  | 上阵[has_left] → 计数 1 (手.吞噬)<br>上阵[has_left] → 吞噬 0.15 |
| 单位 | u_sac_fodder | 献祭 普通 · 蓝焰影魔 | summon | B |  | 自身退场 → 加换牌 1 |
| 单位 | u_sac_ashes | 献祭 稀有 · 双角红镰女 | summon | A |  | 自身退场 → 本回合加攻 atk |
| 单位 | u_sac_necro | 献祭 稀有 · 粉刃影舞女 | summon | A |  | 退场[in_hand || slot>0] → 召灵 victim_atk/max(1,atk) |
| 单位 | u_sac_glutton | 献祭 稀有 · 炎颅祭徒 | summon | A |  | 上阵[has_left] → 计数 1 (手.吞噬)<br>上阵[has_left] → 吞噬 0.25 |
| 单位 | tok_soul | 献祭 普通 · 游荡残魂 | summon | B |  | 自身退场 → 本回合增伤 0.15 |
| 单位 | u_sac_lantern | 献祭 普通 · 捧颅苦行僧 | summon | B |  | 上阵 → 生成 1 (tok_soul) |
| 秘宝 | r_sac_gold | 献祭 A · 冥纹护灵盾 | summon | A |  | 退场 → 护盾 20 |
| 秘宝 | r_sac_bridge | 献祭 S · 亡者石门 | summon | S |  | 回合开始 → 献祭  (牌堆最低攻) |

