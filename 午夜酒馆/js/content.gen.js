// 由 tools/content.cjs 从 数据表/*.xlsx 生成，请勿手改（改表后运行 node tools/content.cjs build）
window.MT = window.MT || {};
window.MT.CONTENT = {
 "version": 1798519590660,
 "units": [
  {
   "id": "st_blade",
   "kind": "starter",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "追风剑客",
   "name": "通用 普通 · 追风剑客",
   "atk": 40,
   "cost": 3,
   "tag": "基础/跟斩",
   "short": "跟斩 上一段50%",
   "desc": "跟斩：本次伤害至少为本手上一段出手实际伤害的 50%（每升 1 级 +5%；飞刀、追斩不算上一段）。本手还没人出手时按自身攻击。",
   "isBridge": false,
   "unitId": "f1_melee",
   "vfx": "pfx_sword_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "0.45+0.05*lv",
     "param": "跟斩",
     "limit": ""
    }
   ],
   "note": "2026-12-03 基础卡第二版：一卡一事、相对量（docs/设计-基础卡.md）",
   "isStarter": true
  },
  {
   "id": "st_guard",
   "kind": "starter",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "镜湖盾卫",
   "name": "通用 普通 · 镜湖盾卫",
   "atk": 30,
   "cost": 3,
   "tag": "基础/护盾",
   "short": "出伤回合 +13盾",
   "desc": "出手时：若 Boss 本回合出伤，额外获得 13 护盾（每升 1 级 +3）。",
   "isBridge": false,
   "unitId": "f1_silverguardsquire",
   "vfx": "pfx_blunt_hit",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "intent_dmg>0",
     "action": "护盾",
     "value": "10+3*lv",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2 校准：防御改固定数",
   "isStarter": true
  },
  {
   "id": "st_scout",
   "kind": "starter",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "破甲斥候",
   "name": "通用 普通 · 破甲斥候",
   "atk": 30,
   "cost": 3,
   "tag": "基础/易伤",
   "short": "挂易伤",
   "desc": "命中后：Boss 易伤（×1.4，每升 1 级它挂的易伤再 +0.05）。",
   "isBridge": false,
   "unitId": "f1_caster",
   "vfx": "pfx_thrust",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "易伤",
     "value": "",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身命中",
     "cond": "lv>1",
     "action": "易伤强化",
     "value": "0.05*(lv-1)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-03 基础卡第二版：一卡一事、相对量（docs/设计-基础卡.md）",
   "isStarter": true
  },
  {
   "id": "st_drummer",
   "kind": "starter",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "催阵鼓手",
   "name": "通用 普通 · 催阵鼓手",
   "atk": 20,
   "cost": 4,
   "tag": "基础/再动",
   "short": "右邻再动 +10%",
   "desc": "行动后：让紧邻右侧的队友再出手 1 次。右邻再动时伤害 +10%（每升 1 级再 +10%）。",
   "isBridge": false,
   "unitId": "f1_silvermanevanguard",
   "vfx": "pfx_magic_circle",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身行动后",
     "cond": "",
     "action": "再动",
     "value": "",
     "param": "左",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "retrig && slot>1 && striker==slot-1",
     "action": "增伤",
     "value": "0.1*lv",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-03 基础卡第二版：一卡一事、相对量（docs/设计-基础卡.md）",
   "isStarter": true
  },
  {
   "id": "st_waiter",
   "kind": "starter",
   "enabled": false,
   "theme": "core",
   "tier": "B",
   "shortName": "伙计",
   "name": "通用 普通 · 伙计",
   "atk": 30,
   "cost": 3,
   "tag": "基础",
   "short": "被弃 全队+10攻",
   "desc": "被弃时：本回合全队 +10 攻（每升 1 级 +5）。5 级：被弃时额外抽 1 张。",
   "isBridge": false,
   "unitId": "f1_special",
   "vfx": "pfx_coin_drop",
   "placeholder": false,
   "effects": [
    {
     "trigger": "被弃",
     "cond": "",
     "action": "本回合加攻",
     "value": "10+5*(lv-1)",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "被弃",
     "cond": "lv>=5",
     "action": "多抽",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-03 基础卡第二版删除：换牌是所有卡都能做的动作",
   "isStarter": true
  },
  {
   "id": "c_shadow_follow",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "浮空舞刃",
   "name": "通用 稀有 · 浮空舞刃",
   "atk": 42,
   "cost": 4,
   "tag": "跟打/养成",
   "short": "右邻出手 补砍永久+4",
   "desc": "在场时：紧邻右侧的队友每次出手后，自身永久 +4 攻，再补砍 1 刀。",
   "isBridge": false,
   "unitId": "neutral_monsterdancingblades",
   "vfx": "pfx_dagger_flurry",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意出手后",
     "cond": "striker==slot-1",
     "action": "成长",
     "value": "4",
     "param": "自身",
     "limit": ""
    },
    {
     "trigger": "任意出手后",
     "cond": "striker==slot-1",
     "action": "再动",
     "value": "",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "在场时：紧邻右侧的队友每次出手后，自身永久 +{1:4} 攻，再补砍 {2:1} 刀。"
  },
  {
   "id": "c_lone_wolf",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "S",
   "shortName": "孤战重甲",
   "name": "通用 传说 · 孤战重甲",
   "atk": 45,
   "cost": 5,
   "tag": "孤狼",
   "short": "每空位 +80%",
   "desc": "出手时：本回合每空 1 个出战位，本次 +80%。",
   "isBridge": false,
   "unitId": "f1_caliber-o",
   "vfx": "pfx_heavy_cleave",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "empty>0",
     "action": "增伤",
     "value": "empty*0.8",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）",
   "descTpl": "出手时：本回合每空 1 个出战位，本次 +{1:80}%。"
  },
  {
   "id": "c_veteran",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "A",
   "shortName": "苍蓝雄狮",
   "name": "留手 稀有 · 苍蓝雄狮",
   "atk": 40,
   "cost": 4,
   "tag": "留手/养成",
   "short": "留手 每命中永久+3",
   "desc": "在手时：场上每命中 1 次，自身永久 +3 攻。",
   "isBridge": false,
   "unitId": "f1_azuritelion",
   "vfx": "pfx_double_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意命中",
     "cond": "in_hand",
     "action": "成长",
     "value": "3",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "在手时：场上每命中 1 次，自身永久 +{1:3} 攻。"
  },
  {
   "id": "c_amp_mage",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "S",
   "shortName": "环符白袍巫",
   "name": "通用 传说 · 环符白袍巫",
   "atk": 0,
   "cost": 5,
   "tag": "增幅",
   "short": "不攻击 左邻×2",
   "desc": "在场时：自身不攻击，紧邻左侧的队友每次出手伤害 ×2。",
   "isBridge": false,
   "unitId": "neutral_aethermaster",
   "vfx": "pfx_holy_pillar",
   "placeholder": false,
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "不攻击",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "slot>0 && striker==slot+1 && main",
     "action": "倍率",
     "value": "2",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "在场时：自身不攻击，紧邻左侧的队友每次出手伤害 ×{2:×2}。"
  },
  {
   "id": "c_gold_broker",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "金盾岚剑",
   "name": "通用 稀有 · 金盾岚剑",
   "atk": 42,
   "cost": 4,
   "tag": "经济/养成",
   "short": "每花5G 永久+8",
   "desc": "商店里每花 5G：自身永久 +8 攻。",
   "isBridge": false,
   "unitId": "f1_elyxstormblade",
   "vfx": "pfx_coin_drop",
   "placeholder": false,
   "effects": [
    {
     "trigger": "商店花费",
     "cond": "",
     "action": "计数",
     "value": "spend",
     "param": "花费",
     "limit": ""
    },
    {
     "trigger": "商店花费",
     "cond": "花费>=5",
     "action": "成长",
     "value": "floor(花费/5)*8",
     "param": "自身",
     "limit": ""
    },
    {
     "trigger": "商店花费",
     "cond": "花费>=5",
     "action": "计数",
     "value": "-floor(花费/5)*5",
     "param": "花费",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "c_grand_drummer",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "双盾炎剑将",
   "name": "通用 稀有 · 双盾炎剑将",
   "atk": 0,
   "cost": 7,
   "tag": "复读",
   "short": "2号位 左右各再动",
   "desc": "站 2 号位出手时：自身不攻击，让左右两侧队员各再出手 1 次。",
   "isBridge": false,
   "unitId": "f1_altgeneraltier2",
   "vfx": "pfx_spin_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "slot==2",
     "action": "不攻击",
     "value": "",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身行动后",
     "cond": "slot==2",
     "action": "再动",
     "value": "",
     "param": "左",
     "limit": ""
    },
    {
     "trigger": "自身行动后",
     "cond": "slot==2",
     "action": "再动",
     "value": "",
     "param": "右",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）"
  },
  {
   "id": "t_disc_knife",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "A",
   "shortName": "青刃绯披风",
   "name": "换牌 稀有 · 青刃绯披风",
   "atk": 40,
   "cost": 5,
   "tag": "弃牌/养成",
   "short": "被弃蓄2刀 永久+1",
   "desc": "被弃时：蓄 2 把飞刀，本卡永久 +1 把。",
   "isBridge": false,
   "unitId": "f2_hammonnladeseeker",
   "vfx": "pfx_dagger_flurry",
   "placeholder": false,
   "effects": [
    {
     "trigger": "被弃",
     "cond": "",
     "action": "飞刀",
     "value": "2+刀",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "被弃",
     "cond": "",
     "action": "计数",
     "value": "1",
     "param": "刀",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）"
  },
  {
   "id": "t_disc_sharp",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "B",
   "shortName": "金轮扇影客",
   "name": "换牌 普通 · 金轮扇影客",
   "atk": 38,
   "cost": 4,
   "tag": "弃牌/养成",
   "short": "被弃 永久+12 全队加攻",
   "desc": "被弃时：自身永久 +12 攻。再取自身当前攻击的 25%（向上取整），本场全队每次出手增加这么多攻击。",
   "isBridge": false,
   "unitId": "f2_keshraifanblade",
   "vfx": "pfx_cyan_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "被弃",
     "cond": "",
     "action": "成长",
     "value": "12",
     "param": "自身",
     "limit": ""
    },
    {
     "trigger": "被弃",
     "cond": "",
     "action": "本场加攻",
     "value": "ceil(atk*0.25)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 换牌流优化：弃牌数值底盘改为本场持续"
  },
  {
   "id": "t_disc_scav",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "A",
   "shortName": "赤焰雀鹰使",
   "name": "换牌 稀有 · 赤焰雀鹰使",
   "atk": 42,
   "cost": 5,
   "tag": "追打",
   "short": "被弃 手牌最强追打",
   "desc": "被弃时：锁定剩余手牌中攻击最高的队员，本回合首次出手后由它追打 1 次。",
   "isBridge": true,
   "unitId": "f2_sparrowhawk",
   "vfx": "pfx_mana_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "被弃",
     "cond": "hand>0",
     "action": "首击后追打",
     "value": "",
     "param": "手牌最高攻",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "t_disc_reaper",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "SSS",
   "shortName": "青焰双刃将",
   "name": "换牌 传说 · 青焰双刃将",
   "atk": 40,
   "cost": 7,
   "tag": "终结",
   "short": "每次弃牌技 倍率+0.15",
   "desc": "出手时：本场每触发 1 次「被弃时」效果，本次伤害倍率增加 0.15，从 1 起算。",
   "isBridge": false,
   "unitId": "f2_altgeneraltier2",
   "vfx": "pfx_scythe_reap",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "wave_discard_fx>0",
     "action": "倍率",
     "value": "1+0.15*wave_discard_fx",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 铭文与传说（docs/设计-铭文与传说.md）",
   "descTpl": "出手时：本场每触发 1 次「被弃时」效果，本次伤害倍率增加 {1:0.15}，从 1 起算。"
  },
  {
   "id": "t_shd_bastion",
   "kind": "shop",
   "enabled": false,
   "theme": "shield",
   "tier": "A",
   "shortName": "巨刃金铠将",
   "name": "盾反 稀有 · 巨刃金铠将",
   "atk": 40,
   "cost": 4,
   "tag": "叠盾/养成",
   "short": "+50盾 1号受击成长",
   "desc": "出手时：获得 50 护盾。站 1 号位挨打后：永久 +12 护盾产量和 +15 攻。",
   "isBridge": false,
   "unitId": "f1_general",
   "vfx": "pfx_shield_block",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "护盾",
     "value": "50+盾",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "受击",
     "cond": "slot==1 && hp>0",
     "action": "成长",
     "value": "15",
     "param": "自身",
     "limit": ""
    },
    {
     "trigger": "受击",
     "cond": "slot==1 && hp>0",
     "action": "计数",
     "value": "12",
     "param": "盾",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "t_shd_spike",
   "kind": "shop",
   "enabled": false,
   "theme": "shield",
   "tier": "B",
   "shortName": "紫翼冥影",
   "name": "盾反 普通 · 紫翼冥影",
   "atk": 42,
   "cost": 4,
   "tag": "盾击",
   "short": "+25盾 按盾加攻",
   "desc": "出手时：获得 25 护盾，本次 + 当前护盾 55% 的攻击。",
   "isBridge": false,
   "unitId": "f1_sunstonemaiden",
   "vfx": "pfx_parry",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "护盾",
     "value": "25",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "shield>0",
     "action": "加攻",
     "value": "shield*0.55",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "t_shd_borrow",
   "kind": "shop",
   "enabled": false,
   "theme": "shield",
   "tier": "A",
   "shortName": "吐火棘蜥",
   "name": "盾反 稀有 · 吐火棘蜥",
   "atk": 38,
   "cost": 5,
   "tag": "蓄力",
   "short": "1号+28盾 受击+60%",
   "desc": "站 1 号位出手时：获得 28 护盾。1 号位受击后：自身下一次出手 +60%。",
   "isBridge": true,
   "unitId": "neutral_arakiheadhunter",
   "vfx": "pfx_zap_hit",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "slot==1",
     "action": "护盾",
     "value": "28",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "受击",
     "cond": "slot==1",
     "action": "设定",
     "value": "1",
     "param": "蓄势",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "蓄势>0",
     "action": "增伤",
     "value": "0.6",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "蓄势>0",
     "action": "设定",
     "value": "0",
     "param": "蓄势",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "t_shd_colossus",
   "kind": "shop",
   "enabled": false,
   "theme": "shield",
   "tier": "SSS",
   "shortName": "双盾圣铠骑",
   "name": "盾反 传说 · 双盾圣铠骑",
   "atk": 40,
   "cost": 7,
   "tag": "终结/养成",
   "short": "耗全盾 每点+6 ×1.5",
   "desc": "出手时：消耗全部护盾，每点 +6 攻，本次 ×1.5；每消耗 20 护盾，自身永久 +5 攻。",
   "isBridge": false,
   "unitId": "f1_tier2general",
   "vfx": "pfx_hammer_smash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "shield>=1",
     "action": "耗盾",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "设定",
     "value": "last",
     "param": "手.耗",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "手.耗>0",
     "action": "加攻",
     "value": "手.耗*6",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "手.耗>0",
     "action": "倍率",
     "value": "1.5",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "手.耗>=20",
     "action": "成长",
     "value": "floor(手.耗/20)*5",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动",
   "descTpl": "出手时：消耗全部护盾，每点 +{3:6} 攻，本次 ×{4:×1.5}；每消耗 20 护盾，自身永久 +5 攻。"
  },
  {
   "id": "t_poi_fang",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "B",
   "shortName": "熔棘沼兽",
   "name": "剧毒 普通 · 熔棘沼兽",
   "atk": 36,
   "cost": 4,
   "tag": "挂毒",
   "short": "挂7毒 1号传染+3",
   "desc": "命中后：Boss +7 层剧毒。站 1 号位时：2、3 号位每次命中再加 3 层，飞刀除外。",
   "isBridge": false,
   "unitId": "f5_earthwalker",
   "vfx": "pfx_acid_splash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "挂毒",
     "value": "7",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意命中",
     "cond": "slot==1 && striker>1 && !knife",
     "action": "挂毒",
     "value": "3",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "命中后：Boss +7 层剧毒。站 1 号位时：2、3 号位每次命中再加 {2:3} 层，飞刀除外。"
  },
  {
   "id": "t_poi_brew",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "A",
   "shortName": "古沼暴龙",
   "name": "剧毒 稀有 · 古沼暴龙",
   "atk": 34,
   "cost": 5,
   "tag": "翻毒/养成",
   "short": "剧毒×1.25 挂4毒",
   "desc": "开打时：Boss 剧毒 ×1.25。命中后：+4 层剧毒。每次回合末毒杀敌人，本卡挂毒永久 +2 层。",
   "isBridge": false,
   "unitId": "f5_general",
   "vfx": "pfx_spore_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "挂毒",
     "value": "4+毒",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "上阵",
     "cond": "poison>0",
     "action": "挂毒",
     "value": "ceil(poison*0.25)",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "毒杀",
     "cond": "",
     "action": "计数",
     "value": "2",
     "param": "毒",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：毒层翻倍改为开打时触发（docs/设计-流派重写-剧毒.md 2.1）"
  },
  {
   "id": "t_poi_blood",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "S",
   "shortName": "绿焰剑龙",
   "name": "剧毒 传说 · 绿焰剑龙",
   "atk": 32,
   "cost": 5,
   "tag": "吞毒/养成",
   "short": "吞半毒 加攻",
   "desc": "出手时吞掉敌人一半剧毒。每吞 1 层，自身永久 +2 攻，本回合全队 +6 攻。",
   "isBridge": true,
   "unitId": "f5_kolossus",
   "vfx": "pfx_venom_bolt",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "poison>0",
     "action": "吞毒",
     "value": "0.5",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "设定",
     "value": "last",
     "param": "手.吞",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "手.吞>0",
     "action": "成长",
     "value": "手.吞*2",
     "param": "自身",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "手.吞>0",
     "action": "本回合加攻",
     "value": "手.吞*6",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）"
  },
  {
   "id": "t_poi_lord",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "SSS",
   "shortName": "翠角戟酋",
   "name": "剧毒 传说 · 翠角戟酋",
   "atk": 36,
   "cost": 7,
   "tag": "终结",
   "short": "毒爆×1.6 保留毒层",
   "desc": "命中后：立刻造成 1.6 倍当前剧毒伤害，无视护盾，保留毒层。",
   "isBridge": false,
   "unitId": "f5_altgeneral",
   "vfx": "pfx_venom_blast",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "poison>0",
     "action": "毒爆",
     "value": "1.6",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）",
   "descTpl": "命中后：立刻造成 {1:1.6} 倍当前剧毒伤害，无视护盾，保留毒层。"
  },
  {
   "id": "t_frz_shard",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "B",
   "shortName": "寒林树妖",
   "name": "极寒 普通 · 寒林树妖",
   "atk": 38,
   "cost": 4,
   "tag": "叠冰",
   "short": "命中 +5冰霜",
   "desc": "命中后：Boss +5 层冰霜。",
   "isBridge": false,
   "unitId": "f6_minitreant",
   "vfx": "pfx_ice_spikes",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "叠冰",
     "value": "5",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "t_frz_shatter",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "A",
   "shortName": "霜角巨犀",
   "name": "极寒 稀有 · 霜角巨犀",
   "atk": 44,
   "cost": 5,
   "tag": "冰冻增伤/养成",
   "short": "打冰冻 +60% 永久+10",
   "desc": "命中后：Boss +2 层冰霜。攻击冰冻中的 Boss 时，本次伤害 +60%，自身永久 +10 攻。",
   "isBridge": false,
   "unitId": "f6_arcticrhyno",
   "vfx": "pfx_ice_shatter",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "frozen",
     "action": "成长",
     "value": "10",
     "param": "自身",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "frozen",
     "action": "增伤",
     "value": "0.6",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "叠冰",
     "value": "2",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "命中后：Boss +2 层冰霜。攻击冰冻中的 Boss 时，本次伤害 +{2:60}%，自身永久 +10 攻。"
  },
  {
   "id": "t_frz_bridge",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "A",
   "shortName": "霜角铁枷骑",
   "name": "极寒 稀有 · 霜角铁枷骑",
   "atk": 40,
   "cost": 5,
   "tag": "盾转冰",
   "short": "1号位 +22盾 +4冰",
   "desc": "站 1 号位时：出手获得 22 护盾，命中后给 Boss 加 4 层冰霜。",
   "isBridge": true,
   "unitId": "f6_altgeneral",
   "vfx": "pfx_snowflake_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "slot==1",
     "action": "护盾",
     "value": "22",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身命中",
     "cond": "slot==1",
     "action": "叠冰",
     "value": "4",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "t_frz_lord",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "SSS",
   "shortName": "寒角巨剑骑",
   "name": "极寒 传说 · 寒角巨剑骑",
   "atk": 40,
   "cost": 7,
   "tag": "终结",
   "short": "有冰×1.6 清冰解冻",
   "desc": "出手时：若 Boss 有冰霜，每层使本次 +10 攻，伤害 ×1.6。命中后：若还有冰霜，清空冰霜并解除冰冻，Boss 可恢复行动。",
   "isBridge": false,
   "unitId": "f6_altgeneraltier2",
   "vfx": "pfx_frost_nova",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "frost>0",
     "action": "加攻",
     "value": "frost*10",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "frost>0",
     "action": "倍率",
     "value": "1.6",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身命中",
     "cond": "frost>0",
     "action": "清冰",
     "value": "",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）",
   "descTpl": "出手时：若 Boss 有冰霜，每层使本次 +{1:10} 攻，伤害 ×{2:×1.6}。命中后：若还有冰霜，清空冰霜并解除冰冻，Boss 可恢复行动。"
  },
  {
   "id": "t_hnd_steel",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "B",
   "shortName": "白霜晶豹",
   "name": "留手 普通 · 白霜晶豹",
   "atk": 36,
   "cost": 4,
   "tag": "留手",
   "short": "留手 全队+25%",
   "desc": "在手时：场上队员每次出手 +25%。",
   "isBridge": false,
   "unitId": "f3_glassmirage",
   "vfx": "pfx_parry",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "in_hand",
     "action": "增伤",
     "value": "0.25",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "在手时：场上队员每次出手 +{1:25}%。"
  },
  {
   "id": "t_hnd_gold",
   "kind": "shop",
   "enabled": false,
   "theme": "hand",
   "tier": "A",
   "shortName": "藏金养成",
   "name": "留手 稀有 · 藏金养成",
   "atk": 38,
   "cost": 5,
   "tag": "留手/养成",
   "short": "留手 +1G +8攻",
   "desc": "留在手牌时，每回合结束自身永久 +8 攻击；第一次还 +1G（每场 1 次）。",
   "isBridge": false,
   "unitId": "f3_general",
   "vfx": "pfx_coin_drop",
   "placeholder": false,
   "effects": [
    {
     "trigger": "手末",
     "cond": "in_hand",
     "action": "金币",
     "value": "1",
     "param": "",
     "limit": "每波1"
    },
    {
     "trigger": "手末",
     "cond": "in_hand",
     "action": "成长",
     "value": "8",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）；删除：去掉产金后和预备役完全重复"
  },
  {
   "id": "t_hnd_bridge",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "S",
   "shortName": "金面胡狼祭",
   "name": "留手 传说 · 金面胡狼祭",
   "atk": 30,
   "cost": 5,
   "tag": "追打",
   "short": "留手 再动追打 限2次",
   "desc": "在手时：本回合每发生 1 次再动，自身从手牌出手 1 次（每回合最多 2 次）。",
   "isBridge": true,
   "unitId": "f3_anubis",
   "vfx": "pfx_emerald_double",
   "placeholder": false,
   "effects": [
    {
     "trigger": "再动",
     "cond": "in_hand",
     "action": "再动",
     "value": "",
     "param": "自身",
     "limit": "每手2"
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）",
   "descTpl": "在手时：本回合每发生 1 次再动，自身从手牌出手 1 次（每回合最多 {1:#2} 次）。"
  },
  {
   "id": "t_hnd_lord",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "SSS",
   "shortName": "双月金戟姬",
   "name": "留手 传说 · 双月金戟姬",
   "atk": 38,
   "cost": 7,
   "tag": "终结",
   "short": "每张留过的手牌 +40%",
   "desc": "出手时：当前手牌中，每有 1 张本场曾留到下一回合的牌，本次伤害 +40%。",
   "isBridge": false,
   "unitId": "f3_altgeneral",
   "vfx": "pfx_gold_cleave",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "held_cards>0",
     "action": "增伤",
     "value": "held_cards*0.4",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做 B 批（docs/设计-单位重做.md）",
   "descTpl": "出手时：当前手牌中，每有 1 张本场曾留到下一回合的牌，本次伤害 +{1:40}%。"
  },
  {
   "id": "t_sac_devour",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "B",
   "shortName": "绯环影巫",
   "name": "献祭 普通 · 绯环影巫",
   "atk": 42,
   "cost": 4,
   "tag": "吞噬/养成",
   "short": "吞右邻 继承15%",
   "desc": "开打时：吞掉紧邻右侧的队友，使其退场，永久继承它 15% 的攻击。",
   "isBridge": false,
   "unitId": "f4_bloodmoon",
   "vfx": "pfx_void_scythe",
   "placeholder": false,
   "effects": [
    {
     "trigger": "上阵",
     "cond": "has_left",
     "action": "计数",
     "value": "1",
     "param": "手.吞噬",
     "limit": ""
    },
    {
     "trigger": "上阵",
     "cond": "has_left",
     "action": "吞噬",
     "value": "0.15",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "t_sac_legacy",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "A",
   "shortName": "黑角骨剑骑",
   "name": "献祭 稀有 · 黑角骨剑骑",
   "atk": 48,
   "cost": 5,
   "tag": "退场时",
   "short": "退场 全队本场+20",
   "desc": "退场时：全队本场 +20 攻。",
   "isBridge": false,
   "unitId": "f4_daemongate",
   "vfx": "pfx_hex_sigil",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身退场",
     "cond": "",
     "action": "本场加攻",
     "value": "20",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "t_sac_bridge",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "S",
   "shortName": "幽核巨岩魔",
   "name": "献祭 传说 · 幽核巨岩魔",
   "atk": 34,
   "cost": 5,
   "tag": "召灵",
   "short": "空位和退场 召灵至多3名",
   "desc": "行动后：每个空位、本回合每名退场队员各召来 1 名剑灵，最多 3 名。每名剑灵的攻击为本卡的 80%。",
   "isBridge": true,
   "unitId": "f4_juggernaut",
   "vfx": "pfx_spawn_portal",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身行动后",
     "cond": "empty+round_exits>0",
     "action": "召灵",
     "value": "0.8",
     "param": "空位退场",
     "limit": ""
    }
   ],
   "note": "2026-12-07 奇运/献祭单卡重做"
  },
  {
   "id": "t_sac_lord",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "SSS",
   "shortName": "提灯冥女巫",
   "name": "献祭 传说 · 提灯冥女巫",
   "atk": 40,
   "cost": 7,
   "tag": "终结",
   "short": "每人退场 ×1.15 多打1次",
   "desc": "本场每退场 1 人，自身伤害 ×1.15（最终上限 ×2），每回合额外出手 1 次（最多额外 3 次）。",
   "isBridge": false,
   "unitId": "f4_altgeneral",
   "vfx": "pfx_dark_explosion",
   "placeholder": false,
   "effects": [
    {
     "trigger": "出手次数",
     "cond": "wave_exhaust>0",
     "action": "额外出手",
     "value": "min(3,wave_exhaust)",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "wave_exhaust>0",
     "action": "倍率",
     "value": "min(2,1.15^wave_exhaust)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 奇运/献祭单卡重做",
   "descTpl": "本场每退场 1 人，自身伤害 ×1.15（最终上限 ×{2:×2}），每回合额外出手 1 次（最多额外 3 次）。"
  },
  {
   "id": "t_bld_slash",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "B",
   "shortName": "紫甲噬蟹",
   "name": "燃血 普通 · 紫甲噬蟹",
   "atk": 46,
   "cost": 4,
   "tag": "扣血/养成",
   "short": "扣8血 +50% 永久+6",
   "desc": "出手时：小队扣 8 血，本次 +50%，自身永久 +6 攻。",
   "isBridge": false,
   "unitId": "f4_daemondeep",
   "vfx": "pfx_blood_claws",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "扣血",
     "value": "8",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "增伤",
     "value": "0.5",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "成长",
     "value": "6",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "出手时：小队扣 8 血，本次 +{2:50}%，自身永久 +6 攻。"
  },
  {
   "id": "t_bld_leech",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "A",
   "shortName": "裂爪紫魔",
   "name": "燃血 稀有 · 裂爪紫魔",
   "atk": 42,
   "cost": 5,
   "tag": "吸血/残血",
   "short": "血≤80% +60% 回16血",
   "desc": "出手时：若回血前小队血量 ≤ 80%，本次伤害 +60%。随后小队回复 16 血。",
   "isBridge": false,
   "unitId": "f4_daemonvoid",
   "vfx": "pfx_blood_drain",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "hp_pct<=0.8",
     "action": "增伤",
     "value": "0.6",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "回血",
     "value": "16",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "出手时：若回血前小队血量 ≤ 80%，本次伤害 +{1:60}%。随后小队回复 16 血。"
  },
  {
   "id": "t_bld_bridge",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "A",
   "shortName": "赤拳武僧",
   "name": "燃血 稀有 · 赤拳武僧",
   "atk": 44,
   "cost": 5,
   "tag": "转盾",
   "short": "扣6血 +60% +24盾",
   "desc": "出手时：小队扣 6 血，本次 +60%，获得 24 护盾。",
   "isBridge": true,
   "unitId": "f2_ogremonk02",
   "vfx": "pfx_blood_smite",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "扣血",
     "value": "6",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "护盾",
     "value": "24",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "增伤",
     "value": "0.6",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 第二轮修正",
   "descTpl": "出手时：小队扣 6 血，本次 +{3:60}%，获得 24 护盾。"
  },
  {
   "id": "t_bld_lord",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "SSS",
   "shortName": "幽镰收割姬",
   "name": "燃血 传说 · 幽镰收割姬",
   "atk": 38,
   "cost": 7,
   "tag": "终结",
   "short": "扣到30% 越残越痛",
   "desc": "出手时：先把小队血量扣到最大血量的 30%（已经低于 30% 就不扣），本次 ×(1 + 3 × 已损失血量比例)。",
   "isBridge": false,
   "unitId": "f4_altgeneraltier2",
   "vfx": "pfx_blood_cleave",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "hp_pct>0.3",
     "action": "扣血",
     "value": "0.3",
     "param": "至",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "hp_pct<1",
     "action": "倍率",
     "value": "1+3*(1-hp_pct)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 铭文与传说（docs/设计-铭文与传说.md）",
   "descTpl": "出手时：先把小队血量扣到最大血量的 30%（已经低于 30% 就不扣），本次 ×(1 + {2:3} × 已损失血量比例)。"
  },
  {
   "id": "t_dic_coin",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "B",
   "shortName": "风柱石碑",
   "name": "奇运 普通 · 风柱石碑",
   "atk": 45,
   "cost": 4,
   "tag": "抛币",
   "short": "正面×2.2 反面×1.3",
   "desc": "出手时抛币：正面本次 ×2.2；反面本次 ×1.3，厄运额外 +1。",
   "isBridge": false,
   "unitId": "f3_obelyskduskwind",
   "vfx": "pfx_coin_drop",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "抛币",
     "value": "",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "win",
     "action": "倍率",
     "value": "2.2",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "!win",
     "action": "倍率",
     "value": "1.3",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "!win",
     "action": "厄运",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 弱势流派下限（献祭起步 / 奇运反面收益）",
   "descTpl": "出手时抛币：正面本次 ×{2:×2.2}；反面本次 ×{3:×1.3}，厄运额外 +1。"
  },
  {
   "id": "t_dic_dice",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "A",
   "shortName": "金刃白虎卫",
   "name": "奇运 稀有 · 金刃白虎卫",
   "atk": 42,
   "cost": 5,
   "tag": "掷骰/养成",
   "short": "掷骰 加盾、成长或增伤",
   "desc": "出手时掷骰：1～2 点获得 20 护盾，3～4 点自身永久 +14 攻，5～6 点本次伤害 +140%。只有 5～6 点算正面。",
   "isBridge": false,
   "unitId": "f3_onyxpantheran",
   "vfx": "pfx_star_fall",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "掷骰",
     "value": "",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "roll>=5",
     "action": "增伤",
     "value": "1.4",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "roll>=3 && roll<=4",
     "action": "成长",
     "value": "14",
     "param": "自身",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "roll<=2",
     "action": "护盾",
     "value": "20",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "出手时掷骰：1～2 点获得 20 护盾，3～4 点自身永久 +14 攻，5～6 点本次伤害 +{2:140}%。只有 5～6 点算正面。"
  },
  {
   "id": "t_dic_bridge",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "金轮绯武士",
   "name": "通用 稀有 · 金轮绯武士",
   "atk": 44,
   "cost": 5,
   "tag": "赏金",
   "short": "花2G 右邻再动",
   "desc": "行动后：若右邻有队友且有至少 2G，自动花 2G 抛币，正面返还 4G。无论正反，右邻都再出手 1 次。",
   "isBridge": true,
   "unitId": "f2_stormkage",
   "vfx": "pfx_collect_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身行动后",
     "cond": "has_left",
     "action": "耗金",
     "value": "2",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身行动后",
     "cond": "has_left",
     "action": "抛币",
     "value": "",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身行动后",
     "cond": "has_left && win",
     "action": "金币",
     "value": "4",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身行动后",
     "cond": "has_left",
     "action": "再动",
     "value": "",
     "param": "左",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）"
  },
  {
   "id": "t_dic_lord",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "SSS",
   "shortName": "双刃星冠巫",
   "name": "奇运 传说 · 双刃星冠巫",
   "atk": 38,
   "cost": 7,
   "tag": "终结",
   "short": "本场正反面提高倍率",
   "desc": "出手时：本次伤害倍率从 1 起算，本场每次正面加 0.25，每次反面加 0.1。",
   "isBridge": false,
   "unitId": "f3_altgeneraltier2",
   "vfx": "pfx_royal_crit",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "gamble_wins+gamble_losses>0",
     "action": "倍率",
     "value": "1+0.25*gamble_wins+0.1*gamble_losses",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 P0 修复（v2 适配与文案/状态对齐）",
   "descTpl": "出手时：本次伤害倍率从 1 起算，本场每次正面加 {1:0.25}，每次反面加 {1:0.1}。"
  },
  {
   "id": "u_core_pikeman",
   "kind": "shop",
   "enabled": false,
   "theme": "core",
   "tier": "B",
   "shortName": "金翼晨曦女",
   "name": "通用 普通 · 金翼晨曦女",
   "atk": 44,
   "cost": 4,
   "tag": "站位",
   "short": "2号位 +40%",
   "desc": "站 2 号位出手时：本次 +40%。",
   "isBridge": false,
   "unitId": "f1_support",
   "vfx": "pfx_thrust",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "slot==2",
     "action": "增伤",
     "value": "0.4",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）"
  },
  {
   "id": "u_core_archer",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "独眼铁哨兽",
   "name": "通用 普通 · 独眼铁哨兽",
   "atk": 38,
   "cost": 4,
   "tag": "站位",
   "short": "加右邻一半攻击",
   "desc": "出手时：本次攻击加上紧邻右侧队友攻击的 50%。",
   "isBridge": false,
   "unitId": "neutral_beastrepulsion",
   "vfx": "pfx_double_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "left_atk>0",
     "action": "加攻",
     "value": "round(left_atk*0.5)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "出手时：本次攻击加上紧邻右侧队友攻击的 {1:50}%。"
  },
  {
   "id": "u_core_squire",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "红袍药巫",
   "name": "通用 普通 · 红袍药巫",
   "atk": 30,
   "cost": 4,
   "tag": "辅助",
   "short": "右邻伤害 +40%",
   "desc": "在场时：紧邻右侧的队友每次出手伤害 +40%。",
   "isBridge": false,
   "unitId": "neutral_bloodstonealchemist",
   "vfx": "pfx_magic_circle",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "slot>0 && striker==slot-1 && main",
     "action": "增伤",
     "value": "0.4",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "在场时：紧邻右侧的队友每次出手伤害 +{1:40}%。"
  },
  {
   "id": "u_core_peddler",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "白甲火枪手",
   "name": "通用 普通 · 白甲火枪手",
   "atk": 32,
   "cost": 4,
   "tag": "经济",
   "short": "每场胜利 +1G",
   "desc": "每场胜利：+1G。",
   "isBridge": false,
   "unitId": "neutral_captainhankheart",
   "vfx": "pfx_coin_drop",
   "placeholder": false,
   "effects": [
    {
     "trigger": "过波",
     "cond": "",
     "action": "金币",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "u_core_recruit",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "青翼梦灵",
   "name": "通用 普通 · 青翼梦灵",
   "atk": 30,
   "cost": 4,
   "tag": "养成",
   "short": "命中 永久+5攻",
   "desc": "命中后：自身永久 +5 攻。",
   "isBridge": false,
   "unitId": "neutral_dreamgazer",
   "vfx": "pfx_sword_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "成长",
     "value": "5",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "u_core_vanguard",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "金狮骑将",
   "name": "通用 稀有 · 金狮骑将",
   "atk": 40,
   "cost": 5,
   "tag": "站位/辅助",
   "short": "1号 +15盾 后续+25攻",
   "desc": "站 1 号位时：2、3 号位每次出手 +25 攻。自身出手时获得 15 护盾。",
   "isBridge": false,
   "unitId": "f1_grandmasterzir",
   "vfx": "pfx_holy_pillar",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "slot==1",
     "action": "护盾",
     "value": "15",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "slot==1 && striker>1",
     "action": "加攻",
     "value": "25",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "站 1 号位时：2、3 号位每次出手 +{2:25} 攻。自身出手时获得 15 护盾。"
  },
  {
   "id": "u_core_twinblade",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "金甲巨岩卫",
   "name": "通用 稀有 · 金甲巨岩卫",
   "atk": 32,
   "cost": 5,
   "tag": "连击",
   "short": "本回合 行动2次",
   "desc": "本回合自身多行动 1 次。额外行动次数不受开打时效果翻倍影响。",
   "isBridge": false,
   "unitId": "f1_ironcliffeguardian",
   "vfx": "pfx_spin_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "出手次数",
     "cond": "",
     "action": "额外出手",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "u_core_tactician",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "白衣焰弓手",
   "name": "通用 稀有 · 白衣焰弓手",
   "atk": 40,
   "cost": 5,
   "tag": "连击",
   "short": "此前每段 +25%",
   "desc": "出手时：本回合全队此前每出手 1 次，本次伤害 +25%。",
   "isBridge": false,
   "unitId": "neutral_arrowwhistler",
   "vfx": "pfx_double_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "hit>1",
     "action": "增伤",
     "value": "(hit-1)*0.25",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）",
   "descTpl": "出手时：本回合全队此前每出手 1 次，本次伤害 +{1:25}%。"
  },
  {
   "id": "u_core_conductor",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "赤氅青剑骑",
   "name": "通用 传说 · 赤氅青剑骑",
   "atk": 30,
   "cost": 7,
   "tag": "再动/规则",
   "short": "每次再动 队友倍率+0.12",
   "desc": "在场时：本回合每发生 1 次再动，其他队员的出手伤害倍率增加 0.12，从 1 起算。",
   "isBridge": false,
   "unitId": "neutral_astralcrusader",
   "vfx": "pfx_holy_pillar",
   "placeholder": false,
   "effects": [
    {
     "trigger": "再动",
     "cond": "slot>0",
     "action": "计数",
     "value": "1",
     "param": "回合.指挥",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "slot>0 && 回合.指挥>0",
     "action": "倍率",
     "value": "1+0.12*回合.指挥",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-09 去掉自身不攻击（死弱托底），再动倍率不变",
   "descTpl": "在场时：本回合每发生 1 次再动，其他队员的出手伤害倍率增加 {2:0.12}，从 1 起算。"
  },
  {
   "id": "u_disc_herald",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "B",
   "shortName": "铁牙战猪",
   "name": "换牌 普通 · 铁牙战猪",
   "atk": 34,
   "cost": 4,
   "tag": "弃牌",
   "short": "出手全队+8 被弃本场+10",
   "desc": "出手时：本回合全队 +8 攻。被弃时：本场全队 +10 攻。",
   "isBridge": false,
   "unitId": "f2_special",
   "vfx": "pfx_cyan_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "本回合加攻",
     "value": "8",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "被弃",
     "cond": "",
     "action": "本场加攻",
     "value": "10",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 换牌流优化：弃牌数值底盘改为本场持续"
  },
  {
   "id": "u_disc_juggler",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "B",
   "shortName": "赤尾蝎刺客",
   "name": "换牌 普通 · 赤尾蝎刺客",
   "atk": 36,
   "cost": 4,
   "tag": "弃牌/飞刀",
   "short": "出手1刀 被弃2刀",
   "desc": "出手时：蓄 1 把飞刀。被弃时：蓄 2 把飞刀。",
   "isBridge": false,
   "unitId": "f2_support",
   "vfx": "pfx_dagger_flurry",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "飞刀",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "被弃",
     "cond": "",
     "action": "飞刀",
     "value": "2",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "u_disc_recycler",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "B",
   "shortName": "青环幽灵灯",
   "name": "换牌 普通 · 青环幽灵灯",
   "atk": 32,
   "cost": 4,
   "tag": "弃牌/养成",
   "short": "取回弃牌中最高攻",
   "desc": "出手时：从弃牌堆取回攻击最高的 1 名队员，跳过临时卡。",
   "isBridge": false,
   "unitId": "neutral_fog",
   "vfx": "pfx_mana_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "取回",
     "value": "1",
     "param": "弃牌堆",
     "limit": ""
    }
   ],
   "note": "2026-12-07 P0 修复（v2 适配与文案/状态对齐）"
  },
  {
   "id": "u_disc_gambit",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "A",
   "shortName": "赤肤拳魔",
   "name": "换牌 稀有 · 赤肤拳魔",
   "atk": 38,
   "cost": 5,
   "tag": "弃牌/养成",
   "short": "被弃 手牌最强+15攻",
   "desc": "被弃时：剩余手牌中攻击最高的队员永久 +15 攻。",
   "isBridge": false,
   "unitId": "f2_chakriavatar",
   "vfx": "pfx_cyan_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "被弃",
     "cond": "hand>0",
     "action": "成长",
     "value": "15",
     "param": "手牌最高攻",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "u_disc_shieldtoss",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "A",
   "shortName": "双弯刃红卫",
   "name": "换牌 稀有 · 双弯刃红卫",
   "atk": 36,
   "cost": 5,
   "tag": "弃牌/护盾",
   "short": "被弃 +24盾",
   "desc": "被弃时：获得 24 护盾。",
   "isBridge": true,
   "unitId": "f2_general",
   "vfx": "pfx_parry",
   "placeholder": false,
   "effects": [
    {
     "trigger": "被弃",
     "cond": "",
     "action": "护盾",
     "value": "24",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2 校准：防御改固定数"
  },
  {
   "id": "u_disc_bladestorm",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "S",
   "shortName": "烈焰黑蝗",
   "name": "换牌 传说 · 烈焰黑蝗",
   "atk": 28,
   "cost": 5,
   "tag": "飞刀",
   "short": "飞刀×1.6",
   "desc": "在场或在手时：所有飞刀 ×1.6。",
   "isBridge": false,
   "unitId": "neutral_blacklocust",
   "vfx": "pfx_dagger_flurry",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "knife",
     "action": "倍率",
     "value": "1.6",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）",
   "descTpl": "在场或在手时：所有飞刀 ×{1:×1.6}。"
  },
  {
   "id": "u_disc_maelstrom",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "SSS",
   "shortName": "青镰绯刃将",
   "name": "换牌 传说 · 青镰绯刃将",
   "atk": 44,
   "cost": 7,
   "tag": "弃牌/终结",
   "short": "换牌洗牌 本场弃牌×15%",
   "desc": "在场或在手时：若换牌触发洗牌，本场每弃过 1 张牌，本回合自身伤害 +15%，其他队员 +15%。",
   "isBridge": false,
   "unitId": "f2_tier2general",
   "vfx": "pfx_scythe_reap",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "(in_hand || slot>0) && climax",
     "action": "增伤",
     "value": "wave_discards*0.15",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "climax",
     "action": "增伤",
     "value": "wave_discards*0.15",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 P0 修复（v2 适配与文案/状态对齐）",
   "descTpl": "在场或在手时：若换牌触发洗牌，本场每弃过 1 张牌，本回合自身伤害 +{2:15}%，其他队员 +{1:15}%。"
  },
  {
   "id": "u_shd_squire",
   "kind": "shop",
   "enabled": false,
   "theme": "shield",
   "tier": "B",
   "shortName": "青苔石像卫",
   "name": "盾反 普通 · 青苔石像卫",
   "atk": 32,
   "cost": 4,
   "tag": "护盾",
   "short": "+20盾 获盾永久+2",
   "desc": "出手时：获得 20 护盾。在场或在手时：小队每获得 1 次护盾，自身永久 +2 攻。",
   "isBridge": false,
   "unitId": "neutral_golemnature",
   "vfx": "pfx_shield_block",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "护盾",
     "value": "20",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "获得护盾",
     "cond": "in_hand || slot>0",
     "action": "成长",
     "value": "2",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "u_shd_tower",
   "kind": "shop",
   "enabled": false,
   "theme": "shield",
   "tier": "B",
   "shortName": "叠岩门魔像",
   "name": "盾反 普通 · 叠岩门魔像",
   "atk": 26,
   "cost": 4,
   "tag": "护盾/站位",
   "short": "+20盾 1号+45盾",
   "desc": "出手时：获得 20 护盾；站 1 号位时改为 45。",
   "isBridge": false,
   "unitId": "neutral_golemrunesand",
   "vfx": "pfx_shield_block",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "slot==1",
     "action": "护盾",
     "value": "45",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "slot!=1",
     "action": "护盾",
     "value": "20",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "u_shd_paladin",
   "kind": "shop",
   "enabled": false,
   "theme": "shield",
   "tier": "B",
   "shortName": "黑铁红心卫",
   "name": "盾反 普通 · 黑铁红心卫",
   "atk": 36,
   "cost": 4,
   "tag": "护盾/回复",
   "short": "+20盾 回5血",
   "desc": "出手时：获得 20 护盾，小队回复 5 血。",
   "isBridge": false,
   "unitId": "neutral_golemsteel",
   "vfx": "pfx_holy_pillar",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "护盾",
     "value": "20",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "回血",
     "value": "5",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "u_shd_mirror",
   "kind": "shop",
   "enabled": false,
   "theme": "shield",
   "tier": "A",
   "shortName": "白发耀金剑",
   "name": "盾反 稀有 · 白发耀金剑",
   "atk": 36,
   "cost": 5,
   "tag": "反击",
   "short": "+20盾 格挡反伤2%血",
   "desc": "出手时：获得 20 护盾。在场时：护盾每挡下 Boss 一次攻击，对 Boss 造成它最大血量 2% 的伤害。",
   "isBridge": false,
   "unitId": "f1_sunriser",
   "vfx": "pfx_parry",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "护盾",
     "value": "20",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "受击",
     "cond": "slot>0 && blocked>0",
     "action": "伤害",
     "value": "boss_max_hp*0.02",
     "param": "不破招",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "u_shd_hoarder",
   "kind": "shop",
   "enabled": false,
   "theme": "shield",
   "tier": "A",
   "shortName": "双杖圣殿骑",
   "name": "盾反 稀有 · 双杖圣殿骑",
   "atk": 34,
   "cost": 5,
   "tag": "护盾/留手",
   "short": "留40%盾 留手+18盾",
   "desc": "在场或在手时：回合末保留 40% 护盾。回合末在手：获得 18 护盾。",
   "isBridge": true,
   "unitId": "f1_sunstonetemplar",
   "vfx": "pfx_hammer_smash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "常驻",
     "cond": "in_hand || slot>0",
     "action": "修正",
     "value": "0.4",
     "param": "护盾保留",
     "limit": ""
    },
    {
     "trigger": "手末",
     "cond": "in_hand",
     "action": "护盾",
     "value": "18",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "u_shd_aegis",
   "kind": "shop",
   "enabled": false,
   "theme": "shield",
   "tier": "S",
   "shortName": "白镰死神",
   "name": "盾反 传说 · 白镰死神",
   "atk": 30,
   "cost": 5,
   "tag": "护盾",
   "short": "护盾翻倍 每回合1次",
   "desc": "出手时：小队护盾翻倍（每回合 1 次）。",
   "isBridge": false,
   "unitId": "neutral_dilotas_attack",
   "vfx": "pfx_zap_hit",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "shield>0",
     "action": "护盾",
     "value": "shield",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "u_shd_titan",
   "kind": "shop",
   "enabled": false,
   "theme": "shield",
   "tier": "SSS",
   "shortName": "紫骨幽灵将",
   "name": "盾反 传说 · 紫骨幽灵将",
   "atk": 26,
   "cost": 7,
   "tag": "护盾/终结",
   "short": "获盾量10% 全队加攻",
   "desc": "在场或在手时：小队每获得 1 次护盾，本回合全队 + 本次获得量的 10% 攻。",
   "isBridge": false,
   "unitId": "neutral_bonereaper",
   "vfx": "pfx_hammer_smash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "获得护盾",
     "cond": "in_hand || slot>0",
     "action": "计数",
     "value": "floor(stacks*0.1)",
     "param": "回合.泰坦",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "(in_hand || slot>0) && 回合.泰坦>0",
     "action": "加攻",
     "value": "回合.泰坦",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "回合.泰坦>0",
     "action": "加攻",
     "value": "回合.泰坦",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动",
   "descTpl": "在场或在手时：小队每获得 1 次护盾，本回合全队 + 本次获得量的 {2:10}% 攻。"
  },
  {
   "id": "u_poi_dart",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "B",
   "shortName": "苔背短鳄",
   "name": "剧毒 普通 · 苔背短鳄",
   "atk": 34,
   "cost": 4,
   "tag": "挂毒",
   "short": "挂6毒 原有≥10再+4",
   "desc": "命中后：Boss +6 层剧毒。若加毒前已有至少 10 层，再加 4 层。",
   "isBridge": false,
   "unitId": "f5_magma",
   "vfx": "pfx_venom_bolt",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "poison>=10",
     "action": "挂毒",
     "value": "4",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "挂毒",
     "value": "6",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "u_poi_apothecary",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "B",
   "shortName": "长尾毒蜥",
   "name": "剧毒 普通 · 长尾毒蜥",
   "atk": 28,
   "cost": 4,
   "tag": "挂毒/留手",
   "short": "挂4毒 留手末+5毒",
   "desc": "命中后：Boss +4 层剧毒。回合末在手：Boss +5 层剧毒。",
   "isBridge": true,
   "unitId": "f5_support",
   "vfx": "pfx_spore_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "挂毒",
     "value": "4",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "手末",
     "cond": "in_hand",
     "action": "挂毒",
     "value": "5",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "命中后：Boss +4 层剧毒。回合末在手：Boss +{2:5} 层剧毒。"
  },
  {
   "id": "u_poi_plaguerat",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "B",
   "shortName": "暗脊刺兽",
   "name": "剧毒 普通 · 暗脊刺兽",
   "atk": 30,
   "cost": 4,
   "tag": "挂毒/弃牌",
   "short": "挂3毒 被弃挂8",
   "desc": "命中后：Boss +3 层剧毒。被弃时：Boss +8 层剧毒。",
   "isBridge": true,
   "unitId": "f4_darkspine",
   "vfx": "pfx_acid_splash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "挂毒",
     "value": "3",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "被弃",
     "cond": "",
     "action": "挂毒",
     "value": "8",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "u_poi_toxblade",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "A",
   "shortName": "碧晶石魔",
   "name": "剧毒 稀有 · 碧晶石魔",
   "atk": 40,
   "cost": 5,
   "tag": "毒伤转化",
   "short": "每5层毒 +11攻",
   "desc": "出手时：Boss 每有 5 层剧毒，本次 +11 攻。",
   "isBridge": false,
   "unitId": "f5_grimrock",
   "vfx": "pfx_venom_blast",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "poison>=5",
     "action": "加攻",
     "value": "floor(poison/5)*11",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "出手时：Boss 每有 5 层剧毒，本次 +{1:11} 攻。"
  },
  {
   "id": "u_poi_miasma",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "A",
   "shortName": "獠牙毒犀",
   "name": "剧毒 稀有 · 獠牙毒犀",
   "atk": 32,
   "cost": 5,
   "tag": "毒爆/站位",
   "short": "毒爆×1.5 留半毒再挂5",
   "desc": "出手时：立刻造成 1.5 倍当前剧毒伤害，无视护盾。剧毒层数减半，向下取整。命中后：再加 5 层剧毒。",
   "isBridge": false,
   "unitId": "f5_mankatorwarbeast",
   "vfx": "pfx_spore_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "poison>0",
     "action": "毒爆",
     "value": "1.5",
     "param": "减半",
     "limit": ""
    },
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "挂毒",
     "value": "5",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "出手时：立刻造成 {1:1.5} 倍当前剧毒伤害，无视护盾。剧毒层数减半，向下取整。命中后：再加 5 层剧毒。"
  },
  {
   "id": "u_poi_corroder",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "S",
   "shortName": "青环巨角龙",
   "name": "剧毒 传说 · 青环巨角龙",
   "atk": 30,
   "cost": 5,
   "tag": "毒伤转化",
   "short": "首次命中有毒目标 翻倍",
   "desc": "命中后：若 Boss 已中毒，剧毒层数翻倍（每回合 1 次）。",
   "isBridge": false,
   "unitId": "f5_kujata",
   "vfx": "pfx_acid_splash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "poison>0",
     "action": "挂毒",
     "value": "poison",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）"
  },
  {
   "id": "u_poi_venomlord",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "SSS",
   "shortName": "碧甲裂爪龙",
   "name": "剧毒 传说 · 碧甲裂爪龙",
   "atk": 30,
   "cost": 7,
   "tag": "剧毒/规则",
   "short": "剧毒不衰减 每层+3",
   "desc": "在场或在手时：剧毒结算后不再衰减，每层剧毒伤害 +3。",
   "isBridge": false,
   "unitId": "f5_altgeneraltier2",
   "vfx": "pfx_venom_blast",
   "placeholder": false,
   "effects": [
    {
     "trigger": "常驻",
     "cond": "in_hand || slot>0",
     "action": "修正",
     "value": "1",
     "param": "毒保留",
     "limit": ""
    },
    {
     "trigger": "常驻",
     "cond": "in_hand || slot>0",
     "action": "修正",
     "value": "3",
     "param": "单层毒伤",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）",
   "descTpl": "在场或在手时：剧毒结算后不再衰减，每层剧毒伤害 +{2:3}。"
  },
  {
   "id": "u_frz_whisper",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "B",
   "shortName": "蓝毛冰小鬼",
   "name": "极寒 普通 · 蓝毛冰小鬼",
   "atk": 32,
   "cost": 4,
   "tag": "叠冰",
   "short": "挂4冰 打冰冻+60%",
   "desc": "命中后：Boss +4 层冰霜。攻击冰冻中的 Boss 时，本次伤害 +60%。",
   "isBridge": false,
   "unitId": "f6_snowchaser",
   "vfx": "pfx_snowflake_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "frozen",
     "action": "增伤",
     "value": "0.6",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "叠冰",
     "value": "4",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "命中后：Boss +4 层冰霜。攻击冰冻中的 Boss 时，本次伤害 +{1:60}%。"
  },
  {
   "id": "u_frz_iceguard",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "B",
   "shortName": "幽蓝雪狼",
   "name": "极寒 普通 · 幽蓝雪狼",
   "atk": 28,
   "cost": 4,
   "tag": "叠冰/护盾",
   "short": "+24盾 挂3冰",
   "desc": "出手时：获得 24 护盾。命中后：Boss +3 层冰霜。",
   "isBridge": true,
   "unitId": "f6_spiritwolf",
   "vfx": "pfx_ice_spikes",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "护盾",
     "value": "24",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "叠冰",
     "value": "3",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "u_frz_chisel",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "B",
   "shortName": "冰晶岩魔",
   "name": "极寒 普通 · 冰晶岩魔",
   "atk": 36,
   "cost": 4,
   "tag": "冰冻",
   "short": "冰冻或+4冰霜",
   "desc": "出手时：消耗所需冰霜使 Boss 陷入冰冻，Boss 跳过本回合行动。若未触发冰冻，改为施加 4 层冰霜。",
   "isBridge": false,
   "unitId": "f6_seismicelemental",
   "vfx": "pfx_ice_spikes",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "冻结",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "last==0",
     "action": "叠冰",
     "value": "4",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：冻结改为主动，商店里最基础的冻结卡（docs/设计-定稿卡表.md 1.1）"
  },
  {
   "id": "u_frz_wisp",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "B",
   "shortName": "白翼霜龙",
   "name": "极寒 普通 · 白翼霜龙",
   "atk": 22,
   "cost": 4,
   "tag": "叠冰/留手",
   "short": "留手 命中+1冰 限4次",
   "desc": "在手时：队友每次命中，给 Boss 叠 1 次冰霜，每次 1 层（飞刀除外，每回合最多 4 次）。",
   "isBridge": false,
   "unitId": "f6_wolfraven",
   "vfx": "pfx_snowflake_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意命中",
     "cond": "in_hand && !knife",
     "action": "叠冰",
     "value": "1",
     "param": "",
     "limit": "每手4"
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "在手时：队友每次命中，给 Boss 叠 {1:1} 次冰霜，每次 1 层（飞刀除外，每回合最多 {1:#4} 次）。"
  },
  {
   "id": "u_frz_lancer",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "A",
   "shortName": "黑甲霜魔将",
   "name": "极寒 稀有 · 黑甲霜魔将",
   "atk": 40,
   "cost": 5,
   "tag": "冰霜转化",
   "short": "每层冰 +20攻",
   "desc": "出手时：Boss 每有 1 层冰霜，本次 +20 攻。",
   "isBridge": false,
   "unitId": "f6_draugarlord",
   "vfx": "pfx_ice_spikes",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "frost>0",
     "action": "加攻",
     "value": "frost*20",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "出手时：Boss 每有 1 层冰霜，本次 +{1:20} 攻。"
  },
  {
   "id": "u_frz_warden",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "A",
   "shortName": "蓝焰狂蛮",
   "name": "极寒 稀有 · 蓝焰狂蛮",
   "atk": 34,
   "cost": 5,
   "tag": "叠冰/弃牌",
   "short": "命中+3冰 被弃+8冰",
   "desc": "命中后：Boss +3 层冰霜。被弃时：Boss +8 层冰霜。",
   "isBridge": true,
   "unitId": "f6_fenrirwarmaster",
   "vfx": "pfx_frost_nova",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "叠冰",
     "value": "3",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "被弃",
     "cond": "",
     "action": "叠冰",
     "value": "8",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "u_frz_avalanche",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "S",
   "shortName": "冰环霜女巫",
   "name": "极寒 传说 · 冰环霜女巫",
   "atk": 34,
   "cost": 5,
   "tag": "冰冻爆发",
   "short": "触发冰冻 攻击×4",
   "desc": "在场或在手时，每次触发冰冻，立即造成自身攻击力 400% 的真实伤害。",
   "isBridge": false,
   "unitId": "f6_justice",
   "vfx": "pfx_ice_shatter",
   "placeholder": false,
   "effects": [
    {
     "trigger": "冻结",
     "cond": "in_hand || slot>0",
     "action": "伤害",
     "value": "atk*4",
     "param": "真伤",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）",
   "descTpl": "在场或在手时，每次触发冰冻，立即造成自身攻击力 {1:400}% 的真实伤害。"
  },
  {
   "id": "u_frz_queen",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "SSS",
   "shortName": "狼灵冰剑姬",
   "name": "极寒 传说 · 狼灵冰剑姬",
   "atk": 30,
   "cost": 7,
   "tag": "冰冻/规则",
   "short": "冰冻所需层数×0.5",
   "desc": "在场或在手时：冰冻所需的冰霜层数 ×0.5。",
   "isBridge": false,
   "unitId": "f6_tier2general",
   "vfx": "pfx_frost_nova",
   "placeholder": false,
   "effects": [
    {
     "trigger": "常驻",
     "cond": "in_hand || slot>0",
     "action": "修正",
     "value": "0.5",
     "param": "冻结阈值倍率",
     "limit": ""
    }
   ],
   "note": "2026-12-05 铭文与传说（docs/设计-铭文与传说.md）",
   "descTpl": "在场或在手时：冰冻所需的冰霜层数 ×{1:×0.5}。"
  },
  {
   "id": "u_hnd_bard",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "B",
   "shortName": "沙暴方尖碑",
   "name": "留手 普通 · 沙暴方尖碑",
   "atk": 24,
   "cost": 4,
   "tag": "留手/空位",
   "short": "在手 每空位全队+35%",
   "desc": "在手时：本回合每空 1 个出战位，全队出手伤害 +35%。",
   "isBridge": false,
   "unitId": "f3_obelyskgoldenflame",
   "vfx": "pfx_emerald_double",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "in_hand && empty>0",
     "action": "增伤",
     "value": "empty*0.35",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "在手时：本回合每空 1 个出战位，全队出手伤害 +{1:35}%。"
  },
  {
   "id": "u_hnd_reserve",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "B",
   "shortName": "金轮机偶",
   "name": "留手 普通 · 金轮机偶",
   "atk": 34,
   "cost": 4,
   "tag": "留手/养成",
   "short": "留手回合末 永久+8",
   "desc": "回合末在手：自身永久 +8 攻。",
   "isBridge": false,
   "unitId": "f3_palacetrinketeer",
   "vfx": "pfx_parry",
   "placeholder": false,
   "effects": [
    {
     "trigger": "手末",
     "cond": "in_hand",
     "action": "成长",
     "value": "8",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "回合末在手：自身永久 +{1:8} 攻。"
  },
  {
   "id": "u_hnd_purse",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "沙骨荒兽",
   "name": "通用 普通 · 沙骨荒兽",
   "atk": 20,
   "cost": 4,
   "tag": "留手/经济",
   "short": "回合末留手 +1G",
   "desc": "回合末在手：+1G。",
   "isBridge": false,
   "unitId": "f3_sandhowler",
   "vfx": "pfx_coin_drop",
   "placeholder": false,
   "effects": [
    {
     "trigger": "手末",
     "cond": "in_hand",
     "action": "金币",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "u_hnd_mentor",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "A",
   "shortName": "赤发火术士",
   "name": "留手 稀有 · 赤发火术士",
   "atk": 30,
   "cost": 5,
   "tag": "留手/养成",
   "short": "留手 其他手牌最强+12攻",
   "desc": "回合末在手：手牌中攻击最高的另一名队员永久 +12 攻。",
   "isBridge": false,
   "unitId": "f3_pyromancer",
   "vfx": "pfx_emerald_double",
   "placeholder": false,
   "effects": [
    {
     "trigger": "手末",
     "cond": "in_hand",
     "action": "成长",
     "value": "12",
     "param": "手牌最高攻",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "回合末在手：手牌中攻击最高的另一名队员永久 +{1:12} 攻。"
  },
  {
   "id": "u_hnd_ambusher",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "A",
   "shortName": "黄金法老卫",
   "name": "留手 稀有 · 黄金法老卫",
   "atk": 40,
   "cost": 5,
   "tag": "场下追打",
   "short": "留手 1号后追打",
   "desc": "在手时：1 号位行动后，自身从手牌出手 1 次（每回合最多 1 次）。",
   "isBridge": false,
   "unitId": "f3_zodiac",
   "vfx": "pfx_gold_cleave",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意行动后",
     "cond": "in_hand && striker==1",
     "action": "再动",
     "value": "",
     "param": "自身",
     "limit": "每手1"
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "在手时：1 号位行动后，自身从手牌出手 {1:1} 次（每回合最多 {1:#1} 次）。"
  },
  {
   "id": "u_hnd_borrow",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "A",
   "shortName": "紫翼蚀月灵",
   "name": "留手 稀有 · 紫翼蚀月灵",
   "atk": 34,
   "cost": 5,
   "tag": "留手转化",
   "short": "借手牌最高攻的60%",
   "desc": "出手时：本次 + 手牌中最高攻击的 60%。",
   "isBridge": false,
   "unitId": "neutral_eclipse",
   "vfx": "pfx_double_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "hand_max_atk>0",
     "action": "加攻",
     "value": "round(hand_max_atk*0.6)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）",
   "descTpl": "出手时：本次 + 手牌中最高攻击的 {1:60}%。"
  },
  {
   "id": "u_hnd_hiddenking",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "SSS",
   "shortName": "黑金炽刃王",
   "name": "留手 传说 · 黑金炽刃王",
   "atk": 30,
   "cost": 7,
   "tag": "留手/规则",
   "short": "在手效果触发2次",
   "desc": "在场或在手时：留手队员的「在手时」效果多触发 1 次，仍受次数上限限制。",
   "isBridge": false,
   "unitId": "f3_tier2general",
   "vfx": "pfx_gold_cleave",
   "placeholder": false,
   "effects": [
    {
     "trigger": "常驻",
     "cond": "in_hand || slot>0",
     "action": "修正",
     "value": "1",
     "param": "在手时触发",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做 B 批（docs/设计-单位重做.md）",
   "descTpl": "在场或在手时：留手队员的「在手时」效果多触发 {1:1} 次，仍受次数上限限制。"
  },
  {
   "id": "u_sac_fodder",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "B",
   "shortName": "蓝焰影魔",
   "name": "献祭 普通 · 蓝焰影魔",
   "atk": 30,
   "cost": 4,
   "tag": "退场时",
   "short": "退场 本场换牌+1",
   "desc": "退场时：本场换牌次数 +1。",
   "isBridge": false,
   "unitId": "f4_engulfingshadow",
   "vfx": "pfx_dark_explosion",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身退场",
     "cond": "",
     "action": "加换牌",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 奇运/献祭单卡重做"
  },
  {
   "id": "u_sac_acolyte",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "B",
   "shortName": "白发红匕客",
   "name": "献祭 普通 · 白发红匕客",
   "atk": 26,
   "cost": 4,
   "tag": "养成",
   "short": "队友退场 永久+12攻",
   "desc": "在场或在手时：每有其他队员退场，自身永久 +12 攻。",
   "isBridge": false,
   "unitId": "f4_nightsorrow",
   "vfx": "pfx_hex_sigil",
   "placeholder": false,
   "effects": [
    {
     "trigger": "退场",
     "cond": "in_hand || slot>0",
     "action": "成长",
     "value": "12",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "在场或在手时：每有其他队员退场，自身永久 +{1:12} 攻。"
  },
  {
   "id": "u_sac_imp",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "B",
   "shortName": "独角大刀鬼",
   "name": "献祭 普通 · 独角大刀鬼",
   "atk": 36,
   "cost": 4,
   "tag": "献祭/成长",
   "short": "献祭手牌 继承7%",
   "desc": "开打时：献祭攻击最低的手牌队员，永久继承其 7% 的攻击。上阵后再点本卡可换祭品。只剩 4 名可用队员时停止献祭。",
   "isBridge": false,
   "unitId": "f2_demononi",
   "vfx": "pfx_void_scythe",
   "placeholder": false,
   "effects": [
    {
     "trigger": "上阵",
     "cond": "",
     "action": "献祭",
     "value": "",
     "param": "手牌最低攻",
     "limit": ""
    },
    {
     "trigger": "上阵",
     "cond": "last>0",
     "action": "成长",
     "value": "round(last*0.07)",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": "2026-12-07 第二轮修正"
  },
  {
   "id": "u_sac_ashes",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "A",
   "shortName": "双角红镰女",
   "name": "献祭 稀有 · 双角红镰女",
   "atk": 40,
   "cost": 5,
   "tag": "退场时",
   "short": "退场 攻赠全队",
   "desc": "被吞噬或退场时：本回合全队每次出手 + 它的攻击。",
   "isBridge": false,
   "unitId": "f4_general",
   "vfx": "pfx_dark_explosion",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身退场",
     "cond": "",
     "action": "本回合加攻",
     "value": "atk",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "u_sac_necro",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "A",
   "shortName": "粉刃影舞女",
   "name": "献祭 稀有 · 粉刃影舞女",
   "atk": 34,
   "cost": 5,
   "tag": "亡者归来",
   "short": "有人退场 召剑灵",
   "desc": "在场或在手时：每有队员退场，召唤 1 名剑灵补砍（剑灵攻击 = 退场者的攻击）。",
   "isBridge": false,
   "unitId": "f4_shadowdancer",
   "vfx": "pfx_spawn_portal",
   "placeholder": false,
   "effects": [
    {
     "trigger": "退场",
     "cond": "in_hand || slot>0",
     "action": "召灵",
     "value": "victim_atk/max(1,atk)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "在场或在手时：每有队员退场，召唤 {1:1} 名剑灵补砍（剑灵攻击 = 退场者的攻击）。"
  },
  {
   "id": "u_sac_glutton",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "A",
   "shortName": "炎颅祭徒",
   "name": "献祭 稀有 · 炎颅祭徒",
   "atk": 36,
   "cost": 5,
   "tag": "吞噬/护盾",
   "short": "吞右邻 +28盾 继承10%",
   "desc": "开打时：吞掉紧邻右侧的队友，使其退场。小队获得 28 护盾，本卡永久继承该队友 10% 的攻击。",
   "isBridge": false,
   "unitId": "neutral_firestarter",
   "vfx": "pfx_void_scythe",
   "placeholder": false,
   "effects": [
    {
     "trigger": "上阵",
     "cond": "has_left",
     "action": "计数",
     "value": "1",
     "param": "手.吞噬",
     "limit": ""
    },
    {
     "trigger": "上阵",
     "cond": "has_left",
     "action": "护盾",
     "value": "28",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "上阵",
     "cond": "has_left",
     "action": "吞噬",
     "value": "0.1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）"
  },
  {
   "id": "u_sac_lich",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "SSS",
   "shortName": "蓝角冥魔后",
   "name": "献祭 传说 · 蓝角冥魔后",
   "atk": 32,
   "cost": 7,
   "tag": "退场/终结",
   "short": "退场技+1 本场每退场+15%",
   "desc": "在场或在手时：退场者自身的「退场时」效果多触发 1 次。出手时：本场每有 1 人退场，本次伤害 +15%。",
   "isBridge": false,
   "unitId": "f4_3rdgeneral",
   "vfx": "pfx_hex_sigil",
   "placeholder": false,
   "effects": [
    {
     "trigger": "常驻",
     "cond": "in_hand || slot>0",
     "action": "修正",
     "value": "1",
     "param": "退场时触发",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "wave_exhaust>0",
     "action": "增伤",
     "value": "0.15*wave_exhaust",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 P0 修复（v2 适配与文案/状态对齐）",
   "descTpl": "在场或在手时：退场者自身的「退场时」效果多触发 {1:1} 次。出手时：本场每有 1 人退场，本次伤害 +{2:15}%。"
  },
  {
   "id": "u_sac_bomber",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "B",
   "shortName": "绯衣轻刃女",
   "name": "献祭 普通 · 绯衣轻刃女",
   "atk": 40,
   "cost": 4,
   "tag": "自爆/退场",
   "short": "×1.7后退场 可切换",
   "desc": "出手时：本次 ×1.7，本回合结束后自身退场（下一次洗牌回来）。在出战位上再点它一下可以改成「这次不退场」（也不 ×1.7）。",
   "isBridge": false,
   "unitId": "f2_caster",
   "vfx": "pfx_dark_explosion",
   "placeholder": true,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "choice==0",
     "action": "倍率",
     "value": "1.7",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "choice==0",
     "action": "退场",
     "value": "",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：玩家可以在出战位上点它切换选择",
   "descTpl": "出手时：本次 ×{1:×1.7}，本回合结束后自身退场（下一次洗牌回来）。在出战位上再点它一下可以改成「这次不退场」（也不 ×{1:×1.7}）。"
  },
  {
   "id": "u_sac_soulcaller",
   "kind": "shop",
   "enabled": false,
   "theme": "summon",
   "tier": "A",
   "shortName": "招魂师",
   "name": "献祭 稀有 · 招魂师",
   "atk": 34,
   "cost": 5,
   "tag": "招魂/换牌",
   "short": "首弃最弱 改为退场",
   "desc": "在场或在手时：每回合第一次换牌，弃掉的牌中攻击最低的 1 张改为退场（触发退场时效果）。",
   "isBridge": true,
   "unitId": "f4_3rdgeneral",
   "vfx": "pfx_spawn_portal",
   "placeholder": true,
   "effects": [
    {
     "trigger": "常驻",
     "cond": "in_hand || slot>0",
     "action": "修正",
     "value": "1",
     "param": "弃牌改退场",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）；移到双流派秘宝「换牌 + 献祭」"
  },
  {
   "id": "u_bld_berserker",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "B",
   "shortName": "青鳞龙女",
   "name": "燃血 普通 · 青鳞龙女",
   "atk": 44,
   "cost": 4,
   "tag": "燃血",
   "short": "扣5血 每失1%+3%",
   "desc": "出手时：小队扣 5 血；小队每损失 1% 血量，本次 +3%。",
   "isBridge": false,
   "unitId": "neutral_luxignis",
   "vfx": "pfx_blood_cleave",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "扣血",
     "value": "5",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "lost_pct>0",
     "action": "增伤",
     "value": "lost_pct*0.03",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "出手时：小队扣 5 血；小队每损失 1% 血量，本次 +{2:3}%。"
  },
  {
   "id": "u_bld_medic",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "B",
   "shortName": "翠甲重炮机",
   "name": "燃血 普通 · 翠甲重炮机",
   "atk": 24,
   "cost": 4,
   "tag": "回复",
   "short": "回8血 留手回5",
   "desc": "出手时：小队回复 8 血。回合末在手：回复 5 血。",
   "isBridge": false,
   "unitId": "neutral_mechaz0rcannon",
   "vfx": "pfx_blood_drain",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "回血",
     "value": "8",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "手末",
     "cond": "in_hand",
     "action": "回血",
     "value": "5",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "出手时：小队回复 8 血。回合末在手：回复 {2:5} 血。"
  },
  {
   "id": "u_bld_cutthroat",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "B",
   "shortName": "赤金机甲兵",
   "name": "燃血 普通 · 赤金机甲兵",
   "atk": 38,
   "cost": 4,
   "tag": "残血/护盾",
   "short": "血≤30% ×1.8并加24盾",
   "desc": "出手时：若小队血量 ≤ 30%，本次伤害 ×1.8，并获得 24 护盾。",
   "isBridge": false,
   "unitId": "neutral_mechaz0rhelm",
   "vfx": "pfx_blood_claws",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "hp_pct<=0.3",
     "action": "倍率",
     "value": "1.8",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "hp_pct<=0.3",
     "action": "护盾",
     "value": "24",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "出手时：若小队血量 ≤ 30%，本次伤害 ×{1:×1.8}，并获得 24 护盾。"
  },
  {
   "id": "u_bld_painbound",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "A",
   "shortName": "紫影星傀",
   "name": "燃血 稀有 · 紫影星傀",
   "atk": 36,
   "cost": 5,
   "tag": "燃血/养成",
   "short": "每次掉血 永久+12",
   "desc": "在场或在手时：小队每次掉血，自身永久 +12 攻。",
   "isBridge": false,
   "unitId": "f4_siren",
   "vfx": "pfx_blood_smite",
   "placeholder": false,
   "effects": [
    {
     "trigger": "掉血",
     "cond": "in_hand || slot>0",
     "action": "成长",
     "value": "12",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "在场或在手时：小队每次掉血，自身永久 +{1:12} 攻。"
  },
  {
   "id": "u_bld_pact",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "A",
   "shortName": "赤瞳黑影犬",
   "name": "燃血 稀有 · 赤瞳黑影犬",
   "atk": 32,
   "cost": 5,
   "tag": "燃血/辅助",
   "short": "扣6血 左邻×2",
   "desc": "在场时：紧邻左侧的队友每次出手伤害 ×2。自身出手时小队扣 6 血。",
   "isBridge": false,
   "unitId": "f2_lanternfox",
   "vfx": "pfx_blood_drain",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "扣血",
     "value": "6",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "slot>0 && striker==slot+1 && main",
     "action": "倍率",
     "value": "2",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "在场时：紧邻左侧的队友每次出手伤害 ×{2:×2}。自身出手时小队扣 6 血。"
  },
  {
   "id": "u_bld_count",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "A",
   "shortName": "青鬃红魔猿",
   "name": "燃血 稀有 · 青鬃红魔猿",
   "atk": 46,
   "cost": 5,
   "tag": "吸血/残血",
   "short": "血≤70% +80% 命中回血",
   "desc": "出手时：若小队血量 ≤ 70%，本次伤害 +80%。命中后：无论血量，回复 8 血加本次伤害的 3%，合计最多 18 血。",
   "isBridge": false,
   "unitId": "neutral_hollowgrovekeeper",
   "vfx": "pfx_blood_drain",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "hp_pct<=0.7",
     "action": "增伤",
     "value": "0.8",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "回血",
     "value": "min(18,8+floor(dealt*0.03))",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 单位重做（docs/设计-单位重做.md）",
   "descTpl": "出手时：若小队血量 ≤ 70%，本次伤害 +{1:80}%。命中后：无论血量，回复 8 血加本次伤害的 3%，合计最多 18 血。"
  },
  {
   "id": "u_bld_martyr",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "SSS",
   "shortName": "紫袍焰杖巫",
   "name": "燃血 传说 · 紫袍焰杖巫",
   "atk": 34,
   "cost": 7,
   "tag": "燃血/规则",
   "short": "主动扣血记血债 回合末结算",
   "desc": "在场或在手时：队员技能或秘宝每主动扣 1 点血，记 1 层血债（本场不清空）；每回合末，Boss 受到「血债层数 × 2」的伤害（不算命中）。",
   "isBridge": false,
   "unitId": "f4_tier2general",
   "vfx": "pfx_blood_smite",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自扣血",
     "cond": "in_hand || slot>0",
     "action": "计数",
     "value": "lost",
     "param": "波.血债",
     "limit": ""
    },
    {
     "trigger": "手末",
     "cond": "(in_hand || slot>0) && 波.血债>0",
     "action": "伤害",
     "value": "波.血债*2",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 铭文与传说（docs/设计-铭文与传说.md）",
   "descTpl": "在场或在手时：队员技能或秘宝每主动扣 1 点血，记 1 层血债（本场不清空）；每回合末，Boss 受到「血债层数 × {2:2}」的伤害（不算命中）。"
  },
  {
   "id": "u_bld_healblade",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "S",
   "shortName": "炽焰血傀",
   "name": "燃血 传说 · 炽焰血傀",
   "atk": 30,
   "cost": 5,
   "tag": "回血/规则",
   "short": "回血转伤害 越回越痛",
   "desc": "在场或在手时：小队每回复 1 点血，对 Boss 造成 3 点伤害；本场每累计回复 50 点血，倍率 +1（血满时溢出的回复也算）。这份伤害不算命中。",
   "isBridge": false,
   "unitId": "neutral_mercflamebloodwarlock",
   "vfx": "pfx_blood_cleave",
   "placeholder": false,
   "effects": [
    {
     "trigger": "回血",
     "cond": "(in_hand || slot>0) && heal_raw>0",
     "action": "计数",
     "value": "heal_raw",
     "param": "波.血傀",
     "limit": ""
    },
    {
     "trigger": "回血",
     "cond": "(in_hand || slot>0) && heal_raw>0",
     "action": "伤害",
     "value": "heal_raw*(3+floor(波.血傀/50))",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 试玩修正（sim/reports/2026-12-05-playtest-12runs.md）",
   "descTpl": "在场或在手时：小队每回复 1 点血，对 Boss 造成 {2:3} 点伤害；本场每累计回复 50 点血，倍率 +1（血满时溢出的回复也算）。这份伤害不算命中。"
  },
  {
   "id": "u_dic_cardsharp",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "B",
   "shortName": "红莲巨剑机",
   "name": "奇运 普通 · 红莲巨剑机",
   "atk": 36,
   "cost": 4,
   "tag": "抛币/护盾",
   "short": "正面+70% 反面+30%和20盾",
   "desc": "出手时抛币：正面本次伤害 +70%；反面本次伤害 +30%，并获得 20 护盾。",
   "isBridge": false,
   "unitId": "neutral_mechaz0rsword",
   "vfx": "pfx_coin_drop",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "抛币",
     "value": "",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "win",
     "action": "增伤",
     "value": "0.7",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "!win",
     "action": "增伤",
     "value": "0.3",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "!win",
     "action": "护盾",
     "value": "20",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 奇运/献祭单卡重做",
   "descTpl": "出手时抛币：正面本次伤害 +{2:70}%；反面本次伤害 +{3:30}%，并获得 20 护盾。"
  },
  {
   "id": "u_dic_luckycat",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "紫翼机甲卫",
   "name": "通用 普通 · 紫翼机甲卫",
   "atk": 22,
   "cost": 4,
   "tag": "抛币/留手",
   "short": "回合末在手 抛币正面+2G",
   "desc": "回合末在手：抛币 1 次，最后一次为正面则 +2G。",
   "isBridge": false,
   "unitId": "neutral_mechaz0rwing",
   "vfx": "pfx_coin_drop",
   "placeholder": false,
   "effects": [
    {
     "trigger": "手末",
     "cond": "in_hand",
     "action": "抛币",
     "value": "",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "手末",
     "cond": "in_hand && win",
     "action": "金币",
     "value": "2",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "回合末在手：抛币 {1:1} 次，最后一次为正面则 +2G。"
  },
  {
   "id": "u_dic_roulette",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "B",
   "shortName": "青火武道家",
   "name": "奇运 普通 · 青火武道家",
   "atk": 40,
   "cost": 4,
   "tag": "运势",
   "short": "本次 +运势×12%",
   "desc": "抽到时掷运势，回合开始再掷 1 次（取末次）。出手时：本次伤害 + 运势 × 12%。",
   "isBridge": false,
   "unitId": "neutral_mercarcanelimiter",
   "vfx": "pfx_star_fall",
   "placeholder": false,
   "effects": [
    {
     "trigger": "回合开始",
     "cond": "in_hand",
     "action": "掷运势",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "被抽到",
     "cond": "",
     "action": "掷运势",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "fortune>0",
     "action": "增伤",
     "value": "fortune*0.12",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 奇运/献祭单卡重做",
   "descTpl": "抽到时掷运势，回合开始再掷 {1:1} 次（取末次）。出手时：本次伤害 + 运势 × {3:12}%。"
  },
  {
   "id": "u_dic_highroller",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "金铠守门将",
   "name": "通用 稀有 · 金铠守门将",
   "atk": 38,
   "cost": 5,
   "tag": "耗金",
   "short": "花3G 赌×3",
   "desc": "出手时：持有 ≥ 3G 就花 3G 抛币，正面本次 ×3 并返还 6G。",
   "isBridge": false,
   "unitId": "f3_zodiac02",
   "vfx": "pfx_royal_crit",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "耗金",
     "value": "3",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "抛币",
     "value": "",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "win",
     "action": "倍率",
     "value": "3",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "win",
     "action": "金币",
     "value": "6",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）",
   "descTpl": "出手时：持有 ≥ 3G 就花 3G 抛币，正面本次 ×{3:×3} 并返还 6G。"
  },
  {
   "id": "u_dic_oracle",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "A",
   "shortName": "白面红袍巫",
   "name": "奇运 稀有 · 白面红袍巫",
   "atk": 30,
   "cost": 5,
   "tag": "奇运/养成",
   "short": "正面永久+10 反面+4",
   "desc": "在场或在手时：每次判定为正面，自身永久 +10 攻。反面则永久 +4 攻。",
   "isBridge": false,
   "unitId": "f2_mage4winds",
   "vfx": "pfx_collect_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "奇运",
     "cond": "win && (in_hand || slot>0)",
     "action": "成长",
     "value": "10",
     "param": "自身",
     "limit": ""
    },
    {
     "trigger": "奇运",
     "cond": "!win && (in_hand || slot>0)",
     "action": "成长",
     "value": "4",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": "2026-12-07 奇运/献祭单卡重做",
   "descTpl": "在场或在手时：每次判定为正面，自身永久 +{1:10} 攻。反面则永久 +{2:4} 攻。"
  },
  {
   "id": "u_dic_jester",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "A",
   "shortName": "碧钢重装机",
   "name": "奇运 稀有 · 碧钢重装机",
   "atk": 40,
   "cost": 5,
   "tag": "连抛",
   "short": "连抛 每正面+50% 永久+6攻",
   "desc": "出手时连续抛币直到反面（最多 3 次）：每次正面本次 +50%，并自身永久 +6 攻。",
   "isBridge": false,
   "unitId": "neutral_mechaz0rsuper",
   "vfx": "pfx_star_fall",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "连抛",
     "value": "3",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "flip_wins>0",
     "action": "增伤",
     "value": "flip_wins*0.5",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "flip_wins>0",
     "action": "成长",
     "value": "flip_wins*6",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": "2026-12-07 奇运/献祭单卡重做",
   "descTpl": "出手时连续抛币直到反面（最多 3 次）：每次正面本次 +{2:50}%，并自身永久 +6 攻。"
  },
  {
   "id": "u_dic_rebound",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "A",
   "shortName": "金白星灵使",
   "name": "奇运 稀有 · 金白星灵使",
   "atk": 38,
   "cost": 5,
   "tag": "厄运",
   "short": "本次×(1+0.15×本场反面)",
   "desc": "出手时：本次 ×(1 + 0.15 × 本场反面次数)。输得越多，这一刀越狠。",
   "isBridge": false,
   "unitId": "f3_nimbus",
   "vfx": "pfx_star_fall",
   "placeholder": true,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "gamble_losses>0",
     "action": "倍率",
     "value": "1+0.15*gamble_losses",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 奇运/献祭单卡重做",
   "descTpl": "出手时：本次 ×(1 + {1:0.15} × 本场反面次数)。输得越多，这一刀越狠。"
  },
  {
   "id": "u_dic_wheel",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "SSS",
   "shortName": "赤焰铁魔像",
   "name": "奇运 传说 · 赤焰铁魔像",
   "atk": 44,
   "cost": 7,
   "tag": "奇运/终结",
   "short": "厄运阈值−1 必中时易伤",
   "desc": "在场或在手时：厄运阈值 −1（默认满 3 层必中，最低 1 层）；每次厄运必中时，Boss 本回合易伤（受伤 ×1.4）。",
   "isBridge": false,
   "unitId": "neutral_chaoselemental",
   "vfx": "pfx_royal_crit",
   "placeholder": false,
   "effects": [
    {
     "trigger": "常驻",
     "cond": "in_hand || slot>0",
     "action": "修正",
     "value": "-1",
     "param": "厄运阈值",
     "limit": ""
    },
    {
     "trigger": "厄运必中",
     "cond": "in_hand || slot>0",
     "action": "易伤",
     "value": "",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 P0 修复（v2 适配与文案/状态对齐）",
   "descTpl": "在场或在手时：厄运阈值 −{1:1}（默认满 3 层必中，最低 1 层）；每次厄运必中时，Boss 本回合易伤（受伤 ×1.4）。"
  },
  {
   "id": "u_dic_chaser",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "S",
   "shortName": "赤发银弓姬",
   "name": "奇运 传说 · 赤发银弓姬",
   "atk": 34,
   "cost": 5,
   "tag": "追打",
   "short": "判定追打 每回合限3次",
   "desc": "在场或在手时：我方出手阶段每次判定后，自身追打 1 次，正反面都算（每回合最多 3 次）。",
   "isBridge": false,
   "unitId": "f1_ranged",
   "vfx": "pfx_royal_crit",
   "placeholder": false,
   "effects": [
    {
     "trigger": "奇运",
     "cond": "in_hand || slot>0",
     "action": "再动",
     "value": "",
     "param": "自身",
     "limit": "每回合3"
    }
   ],
   "note": "2026-12-07 P0 修复（v2 适配与文案/状态对齐）",
   "descTpl": "在场或在手时：我方出手阶段每次判定后，自身追打 {1:1} 次，正反面都算（每回合最多 {1:#3} 次）。"
  },
  {
   "id": "st_app_discard",
   "kind": "starter",
   "enabled": true,
   "theme": "discard",
   "tier": "B",
   "shortName": "棘背弯刀手",
   "name": "换牌 普通 · 棘背弯刀手",
   "atk": 30,
   "cost": 3,
   "tag": "学徒",
   "short": "被弃 本场全队+7%",
   "desc": "被弃时：本场全队 +7%（每升 1 级 +2%）。",
   "isBridge": false,
   "unitId": "neutral_mercneedler",
   "vfx": "pfx_sword_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "被弃",
     "cond": "",
     "action": "本场增伤",
     "value": "0.05+0.02*lv",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 换牌流优化：弃牌数值底盘改为本场持续",
   "isStarter": true
  },
  {
   "id": "st_app_hand",
   "kind": "starter",
   "enabled": true,
   "theme": "hand",
   "tier": "B",
   "shortName": "蓝骨幽影客",
   "name": "留手 普通 · 蓝骨幽影客",
   "atk": 30,
   "cost": 3,
   "tag": "学徒",
   "short": "在手 场上+8%",
   "desc": "在手时：场上队员每次出手 +8%（每升 1 级 +2%）。",
   "isBridge": false,
   "unitId": "neutral_jaxtruesight",
   "vfx": "pfx_thrust",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "in_hand",
     "action": "增伤",
     "value": "0.06+0.02*lv",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-03 基础卡第二版：一卡一事、相对量（docs/设计-基础卡.md）",
   "isStarter": true
  },
  {
   "id": "st_app_summon",
   "kind": "starter",
   "enabled": true,
   "theme": "summon",
   "tier": "B",
   "shortName": "白鳞长颈蛇",
   "name": "献祭 普通 · 白鳞长颈蛇",
   "atk": 26,
   "cost": 3,
   "tag": "学徒",
   "short": "出手后退场 全队+8%",
   "desc": "出手后于我方回合末退场，下次洗牌归队。退场时：本场全队伤害 +8%（每升 1 级 +2%）。",
   "isBridge": false,
   "unitId": "neutral_serpenti",
   "vfx": "pfx_shadow_tendrils",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "退场",
     "value": "",
     "param": "自身",
     "limit": ""
    },
    {
     "trigger": "自身退场",
     "cond": "",
     "action": "本场增伤",
     "value": "0.06+0.02*lv",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 弱势流派下限（献祭起步 / 奇运反面收益）",
   "isStarter": true
  },
  {
   "id": "st_app_shield",
   "kind": "starter",
   "enabled": false,
   "theme": "shield",
   "tier": "B",
   "shortName": "白甲誓盾兵",
   "name": "盾反 普通 · 白甲誓盾兵",
   "atk": 32,
   "cost": 3,
   "tag": "学徒",
   "short": "每10盾 +6%",
   "desc": "出手时：当前每有 10 护盾，本次 +6%（每升 1 级每 10 护盾再 +1%；不消耗护盾）。",
   "isBridge": false,
   "unitId": "neutral_mercsworndefender",
   "vfx": "pfx_blunt_hit",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "shield>=10",
     "action": "增伤",
     "value": "floor(shield/10)*(0.05+0.01*lv)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动",
   "isStarter": true
  },
  {
   "id": "st_app_blood",
   "kind": "starter",
   "enabled": true,
   "theme": "blood",
   "tier": "B",
   "shortName": "赤螯双斧女",
   "name": "燃血 普通 · 赤螯双斧女",
   "atk": 36,
   "cost": 3,
   "tag": "学徒",
   "short": "扣5%血 +40%",
   "desc": "出手时：小队扣最大血量 5% 的血（至少留 1 血），本次 +40%（每升 1 级 +5%）。",
   "isBridge": false,
   "unitId": "neutral_monsterredsynja",
   "vfx": "pfx_blood_cleave",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "扣血",
     "value": "ceil(max_hp*0.05)",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "增伤",
     "value": "0.35+0.05*lv",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-03 基础卡第二版：一卡一事、相对量（docs/设计-基础卡.md）",
   "isStarter": true
  },
  {
   "id": "st_app_poison",
   "kind": "starter",
   "enabled": true,
   "theme": "poison",
   "tier": "B",
   "shortName": "绿杖沼泽婆",
   "name": "剧毒 普通 · 绿杖沼泽婆",
   "atk": 30,
   "cost": 3,
   "tag": "学徒",
   "short": "毒+25%（5～10层）",
   "desc": "命中后：增加当前剧毒层数的 25%，至少加 5 层，最多加 10 层。每升 1 级，比例 +5%，上限 +10 层。",
   "isBridge": false,
   "unitId": "neutral_darknemesis",
   "vfx": "pfx_acid_splash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "挂毒",
     "value": "min(10*lv, max(5, ceil(poison*(0.2+0.05*lv))))",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-03 基础卡第二版：一卡一事、相对量（docs/设计-基础卡.md）",
   "isStarter": true
  },
  {
   "id": "st_app_frost",
   "kind": "starter",
   "enabled": true,
   "theme": "frost",
   "tier": "B",
   "shortName": "寒戟冰蛇女",
   "name": "极寒 普通 · 寒戟冰蛇女",
   "atk": 32,
   "cost": 3,
   "tag": "学徒",
   "short": "冰冻或+3冰霜",
   "desc": "出手时：消耗所需冰霜使 Boss 陷入冰冻，Boss 跳过本回合行动。若未触发冰冻，改为施加 3 层冰霜（每升 1 级 +1）。",
   "isBridge": false,
   "unitId": "neutral_mercfrostbonenaga",
   "vfx": "pfx_ice_spikes",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "冻结",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "last==0",
     "action": "叠冰",
     "value": "2+lv",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-03 基础卡第二版：一卡一事、相对量（docs/设计-基础卡.md）",
   "isStarter": true
  },
  {
   "id": "st_app_dice",
   "kind": "starter",
   "enabled": true,
   "theme": "dice",
   "tier": "B",
   "shortName": "紫铠青火卫",
   "name": "奇运 普通 · 紫铠青火卫",
   "atk": 34,
   "cost": 3,
   "tag": "学徒",
   "short": "运势×10%",
   "desc": "抽到时和回合开始时掷运势（1～6）。4 点以上算正面，否则算反面并 +1 厄运。出手时：每点运势使本次伤害 +10%（每升 1 级再 +2%）。",
   "isBridge": false,
   "unitId": "neutral_highhand",
   "vfx": "pfx_coin_drop",
   "placeholder": false,
   "effects": [
    {
     "trigger": "回合开始",
     "cond": "in_hand",
     "action": "掷运势",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "被抽到",
     "cond": "",
     "action": "掷运势",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "fortune>0",
     "action": "增伤",
     "value": "fortune*(0.08+0.02*lv)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 第二轮修正",
   "isStarter": true
  },
  {
   "id": "tok_soul",
   "kind": "token",
   "enabled": true,
   "theme": "summon",
   "tier": "B",
   "shortName": "游荡残魂",
   "name": "献祭 普通 · 游荡残魂",
   "atk": 10,
   "cost": 3,
   "tag": "衍生/祭品",
   "short": "退场 全队+15%",
   "desc": "临时卡（本场有效，离场即消失）。被吞噬或退场时：本回合全队 +15%。",
   "isBridge": false,
   "unitId": "neutral_shadow1",
   "vfx": "pfx_void_scythe",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身退场",
     "cond": "",
     "action": "本回合增伤",
     "value": "0.15",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 第二轮修正"
  },
  {
   "id": "u_core_echo",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "蓝浪歌姬",
   "name": "通用 普通 · 蓝浪歌姬",
   "atk": 24,
   "cost": 4,
   "tag": "连携/再动",
   "short": "左邻再动",
   "desc": "行动后：让紧邻左侧的队友立刻额外出手 1 次。",
   "isBridge": false,
   "unitId": "neutral_mercsongweaver",
   "vfx": "pfx_magic_circle",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身行动后",
     "cond": "",
     "action": "再动",
     "value": "",
     "param": "右",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "u_core_heart",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "双盾银卫骑",
   "name": "通用 稀有 · 双盾银卫骑",
   "atk": 44,
   "cost": 5,
   "tag": "王牌/站位",
   "short": "每相邻1人 +30%",
   "desc": "出手时：相邻每有 1 名队员，本次 +30%。",
   "isBridge": false,
   "unitId": "f1_tank",
   "vfx": "pfx_holy_pillar",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "adj>0",
     "action": "增伤",
     "value": "adj*0.3",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）",
   "descTpl": "出手时：相邻每有 1 名队员，本次 +{1:30}%。"
  },
  {
   "id": "u_core_marker",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "绿氅冰弓手",
   "name": "通用 普通 · 绿氅冰弓手",
   "atk": 34,
   "cost": 4,
   "tag": "易伤/铺垫",
   "short": "挂易伤 已易伤+40%",
   "desc": "出手时：若 Boss 已有易伤，本次伤害 +40%。命中后：施加易伤。",
   "isBridge": false,
   "unitId": "neutral_tribalranged1",
   "vfx": "pfx_thrust",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "vuln",
     "action": "增伤",
     "value": "0.4",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "易伤",
     "value": "",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）",
   "descTpl": "出手时：若 Boss 已有易伤，本次伤害 +{1:40}%。命中后：施加易伤。"
  },
  {
   "id": "u_core_executioner",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "巨剑赤巾客",
   "name": "通用 稀有 · 巨剑赤巾客",
   "atk": 42,
   "cost": 5,
   "tag": "易伤/再动",
   "short": "3号位 对易伤多打1次",
   "desc": "站 3 号位时：轮到本卡行动时，若 Boss 已有易伤，本卡额外出手 1 次。",
   "isBridge": false,
   "unitId": "neutral_swordofakrane",
   "vfx": "pfx_thrust",
   "placeholder": false,
   "effects": [
    {
     "trigger": "出手次数",
     "cond": "slot==3 && vuln",
     "action": "额外出手",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "u_hnd_conductor",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "A",
   "shortName": "双球蓝角巫",
   "name": "留手 稀有 · 双球蓝角巫",
   "atk": 30,
   "cost": 5,
   "tag": "在手/指挥",
   "short": "留手 全队+10%×留手",
   "desc": "在手时：场上队员每次出手 +10%；手牌中每有 1 张其他「在手时」卡，再 +10%。",
   "isBridge": false,
   "unitId": "neutral_mercazurehorn",
   "vfx": "pfx_magic_circle",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "in_hand",
     "action": "增伤",
     "value": "0.1+aura_cards*0.1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）",
   "descTpl": "在手时：场上队员每次出手 +{1:10}%；手牌中每有 1 张其他「在手时」卡，再 +{1:10}%。"
  },
  {
   "id": "u_hnd_hoard",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "A",
   "shortName": "白角长枪骑",
   "name": "留手 稀有 · 白角长枪骑",
   "atk": 38,
   "cost": 5,
   "tag": "蓄养/兑现",
   "short": "每留1回合 +30%",
   "desc": "出手时：本场它每在手里留过 1 回合，本次 +30%。",
   "isBridge": false,
   "unitId": "neutral_golemstone",
   "vfx": "pfx_holy_pillar",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "held>0",
     "action": "增伤",
     "value": "held*0.3",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）",
   "descTpl": "出手时：本场它每在手里留过 1 回合，本次 +{1:30}%。"
  },
  {
   "id": "u_disc_mirror",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "A",
   "shortName": "彩珠幻术师",
   "name": "换牌 稀有 · 彩珠幻术师",
   "atk": 30,
   "cost": 5,
   "tag": "影子牌",
   "short": "开打 复制手牌王牌",
   "desc": "开打时：复制手牌中攻击最高的另一名非临时队员（含上阵队员和 SSS）。影子保留攻击和兵纹，换掉时照常触发被弃效果。",
   "isBridge": false,
   "unitId": "neutral_prismaticillusionist",
   "vfx": "pfx_magic_circle",
   "placeholder": false,
   "effects": [
    {
     "trigger": "上阵",
     "cond": "",
     "action": "复制手牌",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "u_sac_lantern",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "B",
   "shortName": "捧颅苦行僧",
   "name": "献祭 普通 · 捧颅苦行僧",
   "atk": 26,
   "cost": 4,
   "tag": "吞噬/祭品",
   "short": "开打生成残魂 退场全队+15%",
   "desc": "开打时：手里生成 1 张临时「残魂」（攻击 10；被吞噬或退场时，本回合全队 +15%；离场即消失）。",
   "isBridge": false,
   "unitId": "neutral_tribalcaster",
   "vfx": "pfx_void_scythe",
   "placeholder": false,
   "effects": [
    {
     "trigger": "上阵",
     "cond": "",
     "action": "生成",
     "value": "1",
     "param": "tok_soul",
     "limit": ""
    }
   ],
   "note": "2026-12-07 第二轮修正"
  },
  {
   "id": "u_poi_burst",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "A",
   "shortName": "斗笠绯刀客",
   "name": "剧毒 稀有 · 斗笠绯刀客",
   "atk": 40,
   "cost": 5,
   "tag": "剧毒/再动",
   "short": "毒≥15 多打1次",
   "desc": "轮到本卡行动时：若 Boss 已有至少 15 层剧毒，本卡额外出手 1 次。保留毒层。",
   "isBridge": false,
   "unitId": "f2_melee",
   "vfx": "pfx_dagger_flurry",
   "placeholder": false,
   "effects": [
    {
     "trigger": "出手次数",
     "cond": "poison>=15",
     "action": "额外出手",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "u_dic_bitter",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "B",
   "shortName": "骨刀鬃毛怪",
   "name": "奇运 普通 · 骨刀鬃毛怪",
   "atk": 40,
   "cost": 4,
   "tag": "厄运",
   "short": "每层厄运 本次+20%",
   "desc": "出手时：每有 1 层厄运，本次 +20%（不清空）。",
   "isBridge": false,
   "unitId": "neutral_tribalmelee2",
   "vfx": "pfx_star_fall",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "bad_luck>0",
     "action": "增伤",
     "value": "bad_luck*0.2",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 奇运/献祭单卡重做",
   "descTpl": "出手时：每有 1 层厄运，本次 +{1:20}%（不清空）。"
  },
  {
   "id": "u_dic_astro",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "A",
   "shortName": "绯刃夜行贼",
   "name": "奇运 稀有 · 绯刃夜行贼",
   "atk": 34,
   "cost": 5,
   "tag": "运势/站位",
   "short": "左邻 +运势×10%",
   "desc": "抽到时掷运势，回合开始再掷 1 次（取末次）。在场时：左邻每次出手伤害 + 运势 × 10%。",
   "isBridge": false,
   "unitId": "neutral_xyle03",
   "vfx": "pfx_star_fall",
   "placeholder": false,
   "effects": [
    {
     "trigger": "回合开始",
     "cond": "in_hand",
     "action": "掷运势",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "被抽到",
     "cond": "",
     "action": "掷运势",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "fortune>0 && slot>0 && striker==slot+1",
     "action": "增伤",
     "value": "fortune*0.1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 奇运/献祭单卡重做",
   "descTpl": "抽到时掷运势，回合开始再掷 {1:1} 次（取末次）。在场时：左邻每次出手伤害 + 运势 × {3:10}%。"
  },
  {
   "id": "u_dic_stargazer",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "B",
   "shortName": "金刃夜行贼",
   "name": "奇运 普通 · 金刃夜行贼",
   "atk": 28,
   "cost": 4,
   "tag": "运势/在手",
   "short": "养运势 本次+运势×15%",
   "desc": "在手时：保留运势，每回合 +1（最高 6）。出手时：本次伤害 + 运势 × 15%。",
   "isBridge": false,
   "unitId": "neutral_xyle01",
   "vfx": "pfx_star_fall",
   "placeholder": false,
   "effects": [
    {
     "trigger": "回合开始",
     "cond": "in_hand",
     "action": "掷运势",
     "value": "1",
     "param": "hold",
     "limit": ""
    },
    {
     "trigger": "被抽到",
     "cond": "",
     "action": "掷运势",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "fortune>0",
     "action": "增伤",
     "value": "fortune*0.15",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 奇运/献祭单卡重做",
   "descTpl": "在手时：保留运势，每回合 +{1:1}（最高 6）。出手时：本次伤害 + 运势 × {3:15}%。"
  }
 ],
 "relics": [
  {
   "id": "r_spend_scale",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "行商金囊",
   "name": "通用 B · 行商金囊",
   "cost": 4,
   "cat": "scale",
   "short": "花5G+4攻",
   "desc": "商店每花 5G，全队每次出手整局永久 +4 攻击。",
   "status": "当前 +{攻} 攻",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_spend_scale.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "商店花费",
     "cond": "",
     "action": "计数",
     "value": "spend",
     "param": "花费",
     "limit": ""
    },
    {
     "trigger": "商店花费",
     "cond": "花费>=5",
     "action": "计数",
     "value": "floor(花费/5)*4",
     "param": "攻",
     "limit": ""
    },
    {
     "trigger": "商店花费",
     "cond": "花费>=5",
     "action": "计数",
     "value": "-floor(花费/5)*5",
     "param": "花费",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "攻>0",
     "action": "加攻",
     "value": "攻",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_retrig_scale",
   "enabled": true,
   "theme": "core",
   "tier": "S",
   "shortName": "回响晶球",
   "name": "通用 S · 回响晶球",
   "cost": 6,
   "cat": "scale",
   "short": "每次再动 全队本场+10%",
   "desc": "每次再动，全队本场出手伤害 +10%，可叠加。",
   "status": "本场 +{round(波.倍*100)}%",
   "shopMult": 0.55,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_retrig_scale.png",
   "vfx": "fx_f2_twilightreiki",
   "effects": [
    {
     "trigger": "再动",
     "cond": "",
     "action": "计数",
     "value": "0.1",
     "param": "波.倍",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "波.倍>0",
     "action": "增伤",
     "value": "波.倍",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 P0 修复（v2 适配与文案/状态对齐）"
  },
  {
   "id": "r_wave_scale",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "斩首圣杯",
   "name": "通用 A · 斩首圣杯",
   "cost": 5,
   "cat": "scale",
   "short": "起始+12% 首领再+12%",
   "desc": "全队出手伤害 +12%。获得后每击败 1 名首领，永久再加 12%。",
   "status": "当前 +{round(倍*100)}%",
   "shopMult": 1,
   "init": {
    "倍": 0.12
   },
   "isBridge": false,
   "icon": "./assets/icons/relic_r_wave_scale.png",
   "vfx": "fx_f1_holyimmolation",
   "effects": [
    {
     "trigger": "过波",
     "cond": "!is_outpost",
     "action": "计数",
     "value": "0.12",
     "param": "倍",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "倍>0",
     "action": "增伤",
     "value": "倍",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 P0 修复（v2 适配与文案/状态对齐）"
  },
  {
   "id": "r_first_encore",
   "enabled": true,
   "theme": "core",
   "tier": "S",
   "shortName": "先驱翼矛",
   "name": "通用 S · 先驱翼矛",
   "cost": 6,
   "cat": "retrig",
   "short": "1号位多出手1次",
   "desc": "1 号位队员每回合多出手 1 次。",
   "status": "",
   "shopMult": 0.55,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_first_encore.png",
   "vfx": "fx_slashfrenzy",
   "effects": [
    {
     "trigger": "出手次数",
     "cond": "act_slot==1",
     "action": "额外出手",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_loop_ring",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "衔尾金环",
   "name": "通用 SSS · 衔尾金环",
   "cost": 7,
   "cat": "rule",
   "short": "首尾在场1号再动，满编2号也再动",
   "desc": "全队依次出手后，若 1、3 号位都有人，1 号位再出手 1 次；若 2 号位也有人，2 号位也再出手 1 次。",
   "status": "",
   "shopMult": 0.55,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_loop_ring.png",
   "vfx": "fx_f2_heavenseclipse",
   "effects": [
    {
     "trigger": "主循环后",
     "cond": "s1 && s3",
     "action": "再动",
     "value": "",
     "param": "1号",
     "limit": ""
    },
    {
     "trigger": "主循环后",
     "cond": "s1 && s2 && s3",
     "action": "再动",
     "value": "",
     "param": "2号",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_ghost_invite",
   "enabled": true,
   "theme": "discard",
   "tier": "S",
   "shortName": "幽影邀约",
   "name": "换牌 S · 幽影邀约",
   "cost": 6,
   "cat": "rule",
   "short": "首个被弃者追打",
   "desc": "每回合第一个被换掉的队员，在我方出手结束时从场下追打 1 次。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": true,
   "icon": "./assets/icons/relic_r_ghost_invite.png",
   "vfx": "fx_f2_teleportsmoke",
   "effects": [
    {
     "trigger": "换牌动作",
     "cond": "",
     "action": "手末追打",
     "value": "",
     "param": "首张弃牌",
     "limit": "每回合1"
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_copy_right",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "双镜蓝图",
   "name": "通用 SSS · 双镜蓝图",
   "cost": 7,
   "cat": "rule",
   "short": "复制右侧",
   "desc": "右侧相邻秘宝在出手时触发的效果额外触发 1 次，共用次数上限。",
   "status": "",
   "shopMult": 0.55,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_copy_right.png",
   "vfx": "fx_f2_teleportsmoke",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "复制右侧",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_gold_chip",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "酒馆金筹",
   "name": "通用 B · 酒馆金筹",
   "cost": 4,
   "cat": "econ",
   "short": "每G+4攻(限100)",
   "desc": "每持有 1G，每次攻击 +4 攻击（上限 +100）。",
   "status": "",
   "shopMult": 0.55,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_gold_chip.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "gold>0",
     "action": "加攻",
     "value": "min(100,gold*4)",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_empty_bounty",
   "enabled": false,
   "theme": "core",
   "tier": "A",
   "shortName": "空位赏金",
   "name": "通用 A · 空位赏金",
   "cost": 5,
   "cat": "econ",
   "short": "空位×1.35 赏金",
   "desc": "本回合每空 1 个出战位，全队伤害 ×1.35；每场第一次派不满 3 人时，每个空位 +1G。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "icon-0685b892212ffb8a15890e08",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "empty>0",
     "action": "倍率",
     "value": "1.35^empty",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "主循环后",
     "cond": "empty>0",
     "action": "金币",
     "value": "empty",
     "param": "",
     "limit": "每波1"
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）；删除：和留手的空位秘宝重复，产金不符合经济层规则"
  },
  {
   "id": "r_combo_mult",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "四芒星链",
   "name": "通用 A · 四芒星链",
   "cost": 5,
   "cat": "mult",
   "short": "第4段起逐段递增",
   "desc": "本回合第 4 次出手起，每次出手 +20%，之后每多一段再 +20%。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_combo_mult.png",
   "vfx": "fx_f1_decimate",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "hit>=4",
     "action": "增伤",
     "value": "(hit-3)*0.2",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_vuln_mult",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "穿甲金箭",
   "name": "通用 A · 穿甲金箭",
   "cost": 5,
   "cat": "mult",
   "short": "易伤时 全队+30%",
   "desc": "Boss 处于易伤时，全队额外 +30%。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_vuln_mult.png",
   "vfx": "fx_f4_doom",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "vuln",
     "action": "增伤",
     "value": "0.3",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-07 P0 修复（v2 适配与文案/状态对齐）"
  },
  {
   "id": "r_finisher_mask",
   "enabled": true,
   "theme": "core",
   "tier": "S",
   "shortName": "朱金鬼面",
   "name": "通用 S · 朱金鬼面",
   "cost": 6,
   "cat": "mult",
   "short": "3号位 每段+40%",
   "desc": "3 号位出手时：本回合每已出手 1 次，本次 +40%。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_finisher_mask.png",
   "vfx": "fxExplosionBigWhiteHot",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "striker==3",
     "action": "增伤",
     "value": "(hit-1)*0.4",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_disc_extra",
   "enabled": true,
   "theme": "discard",
   "tier": "B",
   "shortName": "风行牌扇",
   "name": "换牌 B · 风行牌扇",
   "cost": 4,
   "cat": "rule",
   "short": "换牌次数+1",
   "desc": "每场换牌次数 +1。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_disc_extra.png",
   "vfx": "fx_f2_teleportsmoke",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "换牌次数",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_disc_scale",
   "enabled": true,
   "theme": "discard",
   "tier": "A",
   "shortName": "淬风刃卡",
   "name": "换牌 A · 淬风刃卡",
   "cost": 5,
   "cat": "scale",
   "short": "每弃1张 本场+4攻",
   "desc": "每弃掉 1 张牌，全队本场 +4 攻。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_disc_scale.png",
   "vfx": "fxImpactBigOrange",
   "effects": [
    {
     "trigger": "换牌",
     "cond": "",
     "action": "本场加攻",
     "value": "4",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_disc_vuln",
   "enabled": true,
   "theme": "discard",
   "tier": "A",
   "shortName": "裂甲飞牌",
   "name": "换牌 A · 裂甲飞牌",
   "cost": 5,
   "cat": "rule",
   "short": "换牌挂易伤 1号本场+15%/张",
   "desc": "每次换牌：Boss 获得易伤；本场每弃 1 张，1 号位 +15%。",
   "status": "",
   "shopMult": 0.55,
   "init": {},
   "isBridge": true,
   "icon": "./assets/icons/relic_r_disc_vuln.png",
   "vfx": "fx_fireslash",
   "effects": [
    {
     "trigger": "换牌动作",
     "cond": "",
     "action": "易伤",
     "value": "",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "striker==1 && !knife && wave_discards>0",
     "action": "增伤",
     "value": "wave_discards*0.15",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 换牌流优化：弃牌数值底盘改为本场持续"
  },
  {
   "id": "r_disc_double",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "双韵音叉",
   "name": "通用 SSS · 双韵音叉",
   "cost": 7,
   "cat": "retrig",
   "short": "被弃时效果×2",
   "desc": "换牌弃掉队员时，该队员的被弃效果再触发 1 次。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_disc_double.png",
   "vfx": "fx_crossslash",
   "requiresCat": "被弃时",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "换牌触发",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_disc_mult",
   "enabled": true,
   "theme": "discard",
   "tier": "S",
   "shortName": "疾影节拍器",
   "name": "换牌 S · 疾影节拍器",
   "cost": 6,
   "cat": "mult",
   "short": "本场每弃1张 全队+15%",
   "desc": "本场每弃掉 1 张牌，全队 +15%。",
   "status": "",
   "shopMult": 0.55,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_disc_mult.png",
   "vfx": "fx_f4_shadownova",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "wave_discards>0",
     "action": "增伤",
     "value": "wave_discards*0.15",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-04 换牌流优化：弃牌数值底盘改为本场持续"
  },
  {
   "id": "r_shd_keep",
   "enabled": false,
   "theme": "shield",
   "tier": "A",
   "shortName": "固垒金锁",
   "name": "盾反 A · 固垒金锁",
   "cost": 5,
   "cat": "rule",
   "short": "回合末留60%盾",
   "desc": "回合末保留 60% 护盾。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_shd_keep.png",
   "vfx": "fxDistortionHexShield",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "0.6",
     "param": "护盾保留",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "r_shd_crown",
   "enabled": false,
   "theme": "shield",
   "tier": "SSS",
   "shortName": "荆棘战盾",
   "name": "盾反 SSS · 荆棘战盾",
   "cost": 7,
   "cat": "rule",
   "short": "有盾 全队+盾50%攻",
   "desc": "回合开始时没有护盾则获得 12 护盾；有护盾时，全队每次出手 + 当前护盾 50% 的攻击。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": true,
   "icon": "./assets/icons/relic_r_shd_crown.png",
   "vfx": "fx_f3_cataclysmicfault",
   "effects": [
    {
     "trigger": "回合开始",
     "cond": "shield<=0",
     "action": "护盾",
     "value": "12",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "shield>0",
     "action": "加攻",
     "value": "floor(shield*0.5)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "r_shd_scale",
   "enabled": false,
   "theme": "shield",
   "tier": "B",
   "shortName": "铸盾战锤",
   "name": "盾反 B · 铸盾战锤",
   "cost": 4,
   "cat": "scale",
   "short": "每次获盾 全队本场+2",
   "desc": "小队每获得 1 次护盾，全队本场 +2 攻。",
   "status": "当前 +{攻} 攻",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_shd_scale.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "获得护盾",
     "cond": "",
     "action": "本场加攻",
     "value": "2",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "r_shd_revenge",
   "enabled": false,
   "theme": "shield",
   "tier": "S",
   "shortName": "雷鸣反震盾",
   "name": "盾反 S · 雷鸣反震盾",
   "cost": 6,
   "cat": "rule",
   "short": "完全挡下 打4%最大血",
   "desc": "护盾完全挡下 Boss 攻击时，对 Boss 造成它最大血量 4% 的伤害。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_shd_revenge.png",
   "vfx": "fxExplosionBigBall_MetalSlug",
   "effects": [
    {
     "trigger": "受击",
     "cond": "dmg>0 && lost<=0 && blocked>0",
     "action": "伤害",
     "value": "boss_max_hp*0.04",
     "param": "真伤 不破招",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "r_shd_mult",
   "enabled": false,
   "theme": "shield",
   "tier": "S",
   "shortName": "晨曦圣盾",
   "name": "盾反 S · 晨曦圣盾",
   "cost": 6,
   "cat": "mult",
   "short": "每20盾 全队+20%",
   "desc": "小队每有 20 护盾，全队 +20%。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_shd_mult.png",
   "vfx": "fx_f1_holyimmolation",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "shield>=20",
     "action": "增伤",
     "value": "floor(shield/20)*0.2",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "r_poi_furnace",
   "enabled": true,
   "theme": "poison",
   "tier": "SSS",
   "shortName": "碧沼炼毒炉",
   "name": "剧毒 SSS · 碧沼炼毒炉",
   "cost": 7,
   "cat": "econ",
   "short": "毒伤的2%转为攻击",
   "desc": "回合末每次剧毒结算后，取实际毒伤的 2%（向下取整，至少 1 点），本场全队每次出手增加这么多攻击。",
   "status": "",
   "shopMult": 0.55,
   "init": {},
   "requiresSource": "poison",
   "isBridge": true,
   "icon": "./assets/icons/relic_r_poi_furnace.png",
   "vfx": "fx_flamesphere",
   "effects": [
    {
     "trigger": "毒结算",
     "cond": "tick>0",
     "action": "本场加攻",
     "value": "max(1,floor(tick*0.02))",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_poi_keep",
   "enabled": true,
   "theme": "poison",
   "tier": "S",
   "shortName": "锁链毒瓶",
   "name": "剧毒 S · 锁链毒瓶",
   "cost": 6,
   "cat": "rule",
   "short": "剧毒不衰减",
   "desc": "回合末剧毒不再衰减。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "requiresSource": "poison",
   "isBridge": false,
   "icon": "./assets/icons/relic_r_poi_keep.png",
   "vfx": "fxImpactGreenBig",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "毒保留",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_poi_scale",
   "enabled": true,
   "theme": "poison",
   "tier": "B",
   "shortName": "翠蛇毒牙",
   "name": "剧毒 B · 翠蛇毒牙",
   "cost": 4,
   "cat": "scale",
   "short": "每层毒伤+1",
   "desc": "每层剧毒伤害 +1。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "requiresSource": "poison",
   "isBridge": false,
   "icon": "./assets/icons/relic_r_poi_scale.png",
   "vfx": "fxImpactGreenBig",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "单层毒伤",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_poi_spread",
   "enabled": true,
   "theme": "poison",
   "tier": "A",
   "shortName": "腐疫孢囊",
   "name": "剧毒 A · 腐疫孢囊",
   "cost": 5,
   "cat": "rule",
   "short": "命中中毒Boss +3毒",
   "desc": "任意队员命中中毒的 Boss 时，再 +3 层剧毒。",
   "status": "",
   "shopMult": 0.55,
   "init": {},
   "requiresSource": "poison",
   "isBridge": true,
   "icon": "./assets/icons/relic_r_poi_spread.png",
   "vfx": "fx_f4_voidpulse",
   "effects": [
    {
     "trigger": "任意命中",
     "cond": "poison>0",
     "action": "挂毒",
     "value": "3",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_poi_mult",
   "enabled": true,
   "theme": "poison",
   "tier": "S",
   "shortName": "蚀心毒核",
   "name": "剧毒 S · 蚀心毒核",
   "cost": 6,
   "cat": "mult",
   "short": "每10毒直伤+20% 最高+1000%",
   "desc": "敌人每有 10 层剧毒，全队直伤 +20%，此秘宝最高提供 +1000% 直伤。",
   "status": "",
   "shopMult": 0.55,
   "init": {},
   "requiresSource": "poison",
   "isBridge": false,
   "icon": "./assets/icons/relic_r_poi_mult.png",
   "vfx": "fx_f4_doom",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "poison>=10",
     "action": "增伤",
     "value": "min(10,floor(poison/10)*0.2)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-03 拆开同源双吃：仅放大直伤，毒伤交由剧毒专属乘区"
  },
  {
   "id": "r_frz_scale",
   "enabled": true,
   "theme": "frost",
   "tier": "B",
   "shortName": "冰原战斧",
   "name": "极寒 B · 冰原战斧",
   "cost": 4,
   "cat": "scale",
   "short": "每次施冰 全队本场+2",
   "desc": "每给 Boss 施加 1 次冰霜，全队本场 +2 攻。",
   "status": "本场 +{波.攻} 攻",
   "shopMult": 1,
   "init": {},
   "requiresSource": "frost",
   "isBridge": false,
   "icon": "./assets/icons/relic_r_frz_scale.png",
   "vfx": "fxImpactBlueBig",
   "effects": [
    {
     "trigger": "叠冰",
     "cond": "",
     "action": "计数",
     "value": "2",
     "param": "波.攻",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "波.攻>0",
     "action": "加攻",
     "value": "波.攻",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_frz_keep",
   "enabled": true,
   "theme": "frost",
   "tier": "A",
   "shortName": "永冻冰核",
   "name": "极寒 A · 永冻冰核",
   "cost": 5,
   "cat": "rule",
   "short": "冰霜不衰减",
   "desc": "回合末保留全部冰霜。遇到「融冰」特性时，冰霜仍会减半。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "requiresSource": "frost",
   "isBridge": false,
   "icon": "./assets/icons/relic_r_frz_keep.png",
   "vfx": "fxFrozenIceBlock",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "冰保留",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_frz_retrig",
   "enabled": true,
   "theme": "frost",
   "tier": "S",
   "shortName": "双棱霜晶",
   "name": "极寒 S · 双棱霜晶",
   "cost": 6,
   "cat": "rule",
   "short": "冰冻期间再动 +70%",
   "desc": "Boss 冰冻期间，每次再动伤害 +70%。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "requiresSource": "frost",
   "isBridge": true,
   "icon": "./assets/icons/relic_r_frz_retrig.png",
   "vfx": "fx_f6_cryogenesis",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "retrig && frozen",
     "action": "增伤",
     "value": "0.7",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_frz_mult",
   "enabled": true,
   "theme": "frost",
   "tier": "S",
   "shortName": "碎冰晶簇",
   "name": "极寒 S · 碎冰晶簇",
   "cost": 6,
   "cat": "mult",
   "short": "每层冰 全队+10%",
   "desc": "Boss 每有 1 层冰霜，全队 +10%。",
   "status": "",
   "shopMult": 0.55,
   "init": {},
   "requiresSource": "frost",
   "isBridge": false,
   "icon": "./assets/icons/relic_r_frz_mult.png",
   "vfx": "fx_f6_winterswake",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "frost>0",
     "action": "增伤",
     "value": "frost*0.1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_frz_nova",
   "enabled": true,
   "theme": "frost",
   "tier": "SSS",
   "shortName": "极冬八芒星",
   "name": "极寒 SSS · 极冬八芒星",
   "cost": 7,
   "cat": "rule",
   "short": "冰冻期间 首击+100%",
   "desc": "Boss 冰冻期间，每名上阵队员每回合首次常规出手伤害 +100%，再动不享受加成。",
   "status": "",
   "shopMult": 0.55,
   "init": {},
   "requiresSource": "frost",
   "isBridge": false,
   "icon": "./assets/icons/relic_r_frz_nova.png",
   "vfx": "fxExplosionMediumIcyWhite",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "frozen && main && !retrig",
     "action": "增伤",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_hnd_scale",
   "enabled": true,
   "theme": "hand",
   "tier": "B",
   "shortName": "青芽牌种",
   "name": "留手 B · 青芽牌种",
   "cost": 4,
   "cat": "scale",
   "short": "留手累积 永久加攻",
   "desc": "回合末跳过第 1 张手牌，其余手牌跨回合累计，每满 2 张，全队永久 +1 攻。",
   "status": "当前 +{floor(攻)} 攻",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_hnd_scale.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "手末",
     "cond": "hand>1",
     "action": "计数",
     "value": "(hand-1)*0.5",
     "param": "攻",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "攻>=1",
     "action": "加攻",
     "value": "floor(攻)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_hnd_steel",
   "enabled": true,
   "theme": "hand",
   "tier": "A",
   "shortName": "玄铁钢牌",
   "name": "留手 A · 玄铁钢牌",
   "cost": 5,
   "cat": "mult",
   "short": "每空位 全队+25%",
   "desc": "本回合每空 1 个出战位，全队 +25%。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_hnd_steel.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "empty>0",
     "action": "增伤",
     "value": "empty*0.25",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_hnd_bridge",
   "enabled": true,
   "theme": "hand",
   "tier": "S",
   "shortName": "同心金桥牌",
   "name": "留手 S · 同心金桥牌",
   "cost": 6,
   "cat": "rule",
   "short": "1号借手牌最高攻的80%",
   "desc": "手牌中攻击最高的队员，它 80% 的攻击加到 1 号位每次出手上。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": true,
   "icon": "./assets/icons/relic_r_hnd_bridge.png",
   "vfx": "fx_f1_holyimmolation",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "striker==1 && hand_max_atk>0",
     "action": "加攻",
     "value": "round(hand_max_atk*0.8)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_hnd_grow",
   "enabled": true,
   "theme": "hand",
   "tier": "S",
   "shortName": "温酒葫芦刃",
   "name": "留手 S · 温酒葫芦刃",
   "cost": 6,
   "cat": "scale",
   "short": "回合末 手牌永久+10",
   "desc": "回合末：所有在手队员永久 +10 攻。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_hnd_grow.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "手末",
     "cond": "hand>0",
     "action": "成长",
     "value": "10",
     "param": "手牌",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_hnd_mult",
   "enabled": true,
   "theme": "hand",
   "tier": "SSS",
   "shortName": "藏锋王牌扇",
   "name": "留手 SSS · 藏锋王牌扇",
   "cost": 7,
   "cat": "mult",
   "short": "少派人 全队×2.4",
   "desc": "本回合至少空 1 个出战位时，全队 ×2.4。",
   "status": "",
   "shopMult": 0.75,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_hnd_mult.png",
   "vfx": "fxExplosionBigWhiteHot",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "empty>=1",
     "action": "倍率",
     "value": "2.4",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_sac_scale",
   "enabled": true,
   "theme": "summon",
   "tier": "B",
   "shortName": "黑曜祭刃",
   "name": "献祭 B · 黑曜祭刃",
   "cost": 4,
   "cat": "scale",
   "short": "每人退场 本场+5攻",
   "desc": "每有队员退场，全队本场 +5 攻。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_sac_scale.png",
   "vfx": "fx_f4_shadownova",
   "effects": [
    {
     "trigger": "退场",
     "cond": "",
     "action": "本场加攻",
     "value": "5",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_sac_gold",
   "enabled": true,
   "theme": "summon",
   "tier": "A",
   "shortName": "冥纹护灵盾",
   "name": "献祭 A · 冥纹护灵盾",
   "cost": 5,
   "cat": "econ",
   "short": "每退场1人 +20盾",
   "desc": "每有队员退场，小队获得 20 护盾。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_sac_gold.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "退场",
     "cond": "",
     "action": "护盾",
     "value": "20",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_sac_bridge",
   "enabled": true,
   "theme": "summon",
   "tier": "S",
   "shortName": "亡者石门",
   "name": "献祭 S · 亡者石门",
   "cost": 6,
   "cat": "rule",
   "short": "每回合 牌堆最弱退场",
   "desc": "每回合开始，抽牌堆中攻击最低的队员退场，下次洗牌归队。只剩 4 名可用队员时停止献祭。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_sac_bridge.png",
   "vfx": "fx_f2_teleportsmoke",
   "effects": [
    {
     "trigger": "回合开始",
     "cond": "",
     "action": "献祭",
     "value": "",
     "param": "牌堆最低攻",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_sac_mult",
   "enabled": true,
   "theme": "summon",
   "tier": "S",
   "shortName": "噬魂漩涡",
   "name": "献祭 S · 噬魂漩涡",
   "cost": 6,
   "cat": "mult",
   "short": "每次退场或召灵 +30%",
   "desc": "本场每发生 1 次退场或召灵，全队 +30%。",
   "status": "",
   "shopMult": 0.75,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_sac_mult.png",
   "vfx": "fx_f4_doom",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "wave_exhaust+summons>0",
     "action": "增伤",
     "value": "(wave_exhaust+summons)*0.3",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_sac_encore",
   "enabled": true,
   "theme": "summon",
   "tier": "SSS",
   "shortName": "复仇幽颅",
   "name": "献祭 SSS · 复仇幽颅",
   "cost": 7,
   "cat": "retrig",
   "short": "有退场 3号位多出手",
   "desc": "本场已有队员退场时，3 号位每回合多出手 1 次；本场每退场 1 人，3 号位 +25%。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_sac_encore.png",
   "vfx": "fx_f2_heavenseclipse",
   "effects": [
    {
     "trigger": "出手次数",
     "cond": "act_slot==3 && wave_exhaust>0",
     "action": "额外出手",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "striker==3 && wave_exhaust>0",
     "action": "增伤",
     "value": "wave_exhaust*0.25",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_bld_scale",
   "enabled": true,
   "theme": "blood",
   "tier": "B",
   "shortName": "荆棘血心",
   "name": "燃血 B · 荆棘血心",
   "cost": 4,
   "cat": "scale",
   "short": "每次掉血 本场+4攻",
   "desc": "每次掉血，全队本场 +4 攻。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_bld_scale.png",
   "vfx": "fxImpactBigOrange",
   "effects": [
    {
     "trigger": "掉血",
     "cond": "",
     "action": "本场加攻",
     "value": "4",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_bld_heal",
   "enabled": true,
   "theme": "blood",
   "tier": "A",
   "shortName": "猩红续命瓶",
   "name": "燃血 A · 猩红续命瓶",
   "cost": 5,
   "cat": "econ",
   "short": "每第3次出手 回10血",
   "desc": "每第 3 次出手，小队回复 10 血。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_bld_heal.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "hit%3==0",
     "action": "回血",
     "value": "10",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_bld_bridge",
   "enabled": true,
   "theme": "blood",
   "tier": "S",
   "shortName": "狂怒血刃",
   "name": "燃血 S · 狂怒血刃",
   "cost": 6,
   "cat": "retrig",
   "short": "低血 1号位多出手+50%",
   "desc": "小队血量 ≤ 70% 时：1 号位每回合多出手 1 次，并 +50%。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": true,
   "icon": "./assets/icons/relic_r_bld_bridge.png",
   "vfx": "fx_slashfrenzy",
   "effects": [
    {
     "trigger": "出手次数",
     "cond": "act_slot==1 && hp_pct<=0.7",
     "action": "额外出手",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "striker==1 && hp_pct<=0.7",
     "action": "增伤",
     "value": "0.5",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_bld_mult",
   "enabled": true,
   "theme": "blood",
   "tier": "S",
   "shortName": "焚焰残旗",
   "name": "燃血 S · 焚焰残旗",
   "cost": 6,
   "cat": "mult",
   "short": "每损失10% 全队+18%",
   "desc": "小队每损失 10% 血量，全队 +18%。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_bld_mult.png",
   "vfx": "fx_f2_heavenseclipse",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "lost_pct>=10",
     "action": "增伤",
     "value": "floor(lost_pct/10)*0.18",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_bld_immortal",
   "enabled": true,
   "theme": "blood",
   "tier": "SSS",
   "shortName": "不灭血十字",
   "name": "燃血 SSS · 不灭血十字",
   "cost": 7,
   "cat": "rule",
   "short": "锁1血 之后全队×3",
   "desc": "每场第一次受到致命伤时锁 1 血，之后本场全队 ×3。",
   "status": "",
   "shopMult": 0.75,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_bld_immortal.png",
   "vfx": "fx_f1_holyimmolation",
   "effects": [
    {
     "trigger": "致命",
     "cond": "",
     "action": "锁血",
     "value": "",
     "param": "",
     "limit": "每波1"
    },
    {
     "trigger": "致命",
     "cond": "",
     "action": "计数",
     "value": "1",
     "param": "波.不灭",
     "limit": "每波1"
    },
    {
     "trigger": "任意出手",
     "cond": "波.不灭>0",
     "action": "倍率",
     "value": "3",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_dic_lucky",
   "enabled": true,
   "theme": "dice",
   "tier": "B",
   "shortName": "四叶金骰",
   "name": "奇运 B · 四叶金骰",
   "cost": 4,
   "cat": "rule",
   "short": "开局厄运+2",
   "desc": "每场开局厄运 +2。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_dic_lucky.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "2",
     "param": "开局厄运",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_dic_scale",
   "enabled": true,
   "theme": "dice",
   "tier": "A",
   "shortName": "寻运罗盘",
   "name": "奇运 A · 寻运罗盘",
   "cost": 5,
   "cat": "scale",
   "short": "每次判定 本场+3攻",
   "desc": "每次判定（正反都算），全队本场 +3 攻。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_dic_scale.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "奇运",
     "cond": "",
     "action": "本场加攻",
     "value": "3",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_dic_bridge",
   "enabled": true,
   "theme": "dice",
   "tier": "S",
   "shortName": "双星金币",
   "name": "奇运 S · 双星金币",
   "cost": 6,
   "cat": "econ",
   "short": "每次正面 手牌永久+15",
   "desc": "每次正面：随机 1 张手牌永久 +15 攻。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": true,
   "icon": "./assets/icons/relic_r_dic_bridge.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "奇运",
     "cond": "win",
     "action": "成长",
     "value": "15",
     "param": "随机手牌",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_dic_mult",
   "enabled": true,
   "theme": "dice",
   "tier": "S",
   "shortName": "鎏金日轮币",
   "name": "奇运 S · 鎏金日轮币",
   "cost": 6,
   "cat": "mult",
   "short": "首次出手抛币 正面全队+60%",
   "desc": "每回合首次出手时抛币：正面则本回合全队 +60%。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_dic_mult.png",
   "vfx": "fxExplosionBigWhiteHot",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "手.判==0",
     "action": "抛币",
     "value": "",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "手.判==0",
     "action": "设定",
     "value": "win ? 2 : 1",
     "param": "手.判",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "手.判==2",
     "action": "增伤",
     "value": "0.6",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_dic_jackpot",
   "enabled": true,
   "theme": "dice",
   "tier": "SSS",
   "shortName": "金星圣樽",
   "name": "奇运 SSS · 金星圣樽",
   "cost": 7,
   "cat": "mult",
   "short": "2次正面后 全队×2.2",
   "desc": "本场累计 2 次正面后，本场之后全队 ×2.2。",
   "status": "",
   "shopMult": 0.75,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_dic_jackpot.png",
   "vfx": "fx_f1_holyimmolation",
   "effects": [
    {
     "trigger": "奇运",
     "cond": "win && gamble_wins>=2 && 波.鸿运==0",
     "action": "计数",
     "value": "1",
     "param": "波.鸿运",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "波.鸿运>0",
     "action": "倍率",
     "value": "2.2",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_frz_armor",
   "enabled": true,
   "theme": "frost",
   "tier": "A",
   "shortName": "凛冬寒甲",
   "name": "极寒 A · 凛冬寒甲",
   "cost": 5,
   "cat": "rule",
   "short": "每层冰 Boss伤害-2%",
   "desc": "Boss 每有 1 层冰霜，它对小队的伤害额外 −2%（和原有每层 −5% 叠加，最低打到 40%）。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "requiresSource": "frost",
   "isBridge": false,
   "icon": "./assets/icons/relic_r_frz_armor.png",
   "vfx": "fxFrozenIceBlock",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "0.02",
     "param": "冰霜减伤",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_core_crown",
   "enabled": true,
   "theme": "core",
   "tier": "S",
   "shortName": "王牌冕冠",
   "name": "通用 S · 王牌冕冠",
   "cost": 6,
   "cat": "mult",
   "short": "场上与手牌最高攻 +40%",
   "desc": "在场上和手牌中攻击最高的队员，每次出手伤害 +40%，并列者都生效。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_core_crown.png",
   "vfx": "fx_f1_holyimmolation",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "striker_atk>=max_atk",
     "action": "增伤",
     "value": "0.4",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_hnd_horn",
   "enabled": true,
   "theme": "hand",
   "tier": "A",
   "shortName": "夜哨伏击角",
   "name": "留手 A · 夜哨伏击角",
   "cost": 5,
   "cat": "rule",
   "short": "从手牌出手 +50%",
   "desc": "从手牌出手的那一段 +50%。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_hnd_horn.png",
   "vfx": "fx_f1_holyimmolation",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "ghost",
     "action": "增伤",
     "value": "0.5",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_sac_stomach",
   "enabled": true,
   "theme": "summon",
   "tier": "A",
   "shortName": "饕餮魔口",
   "name": "献祭 A · 饕餮魔口",
   "cost": 5,
   "cat": "rule",
   "short": "吞噬继承+10%",
   "desc": "吞噬继承的比例 +10%。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_sac_stomach.png",
   "vfx": "fx_f4_shadownova",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "0.1",
     "param": "吞噬加成",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_shd_break",
   "enabled": false,
   "theme": "shield",
   "tier": "S",
   "shortName": "裂锋反击盾",
   "name": "盾反 S · 裂锋反击盾",
   "cost": 6,
   "cat": "rule",
   "short": "破招 打8%最大血",
   "desc": "破招成功时，对 Boss 造成它最大血量 8% 的伤害。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_shd_break.png",
   "vfx": "fx_f3_cataclysmicfault",
   "effects": [
    {
     "trigger": "破招",
     "cond": "",
     "action": "伤害",
     "value": "boss_max_hp*0.08",
     "param": "真伤 不破招",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "r_bld_beat",
   "enabled": true,
   "theme": "blood",
   "tier": "A",
   "shortName": "血律战鼓",
   "name": "燃血 A · 血律战鼓",
   "cost": 5,
   "cat": "scale",
   "short": "本回合每扣血1次 +15%",
   "desc": "本回合每扣 1 次血，之后的出手 +15%（本回合）。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_bld_beat.png",
   "vfx": "fx_slashfrenzy",
   "effects": [
    {
     "trigger": "掉血",
     "cond": "",
     "action": "计数",
     "value": "1",
     "param": "手.扣",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "手.扣>0",
     "action": "增伤",
     "value": "手.扣*0.15",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_bld_pact",
   "enabled": true,
   "theme": "blood",
   "tier": "A",
   "shortName": "回春圣杯",
   "name": "燃血 A · 回春圣杯",
   "cost": 5,
   "cat": "scale",
   "short": "实回20血 本场+5攻",
   "desc": "本场每累计实际回复 20 血，全队本场 +5 攻。满血溢出的回复不计入。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_bld_pact.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "回血",
     "cond": "",
     "action": "计数",
     "value": "heal",
     "param": "波.回",
     "limit": ""
    },
    {
     "trigger": "回血",
     "cond": "floor(波.回/20)>波.发",
     "action": "本场加攻",
     "value": "5*(floor(波.回/20)-波.发)",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "回血",
     "cond": "",
     "action": "设定",
     "value": "floor(波.回/20)",
     "param": "波.发",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_poi_fuse",
   "enabled": true,
   "theme": "poison",
   "tier": "A",
   "shortName": "炼金毒雷",
   "name": "剧毒 A · 炼金毒雷",
   "cost": 5,
   "cat": "rule",
   "short": "引爆 +30% 可削 Boss 读条",
   "desc": "引爆类效果（立刻结算剧毒）的伤害算作本回合伤害，可削减 Boss 蓄力 / 回复 / 蓄怒，并且 +30%。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "requiresSource": "poison",
   "isBridge": false,
   "icon": "./assets/icons/relic_r_poi_fuse.png",
   "vfx": "fxImpactGreenBig",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "0.3",
     "param": "引爆加成",
     "limit": ""
    }
   ],
   "note": "2026-12-07 P0 修复（v2 适配与文案/状态对齐）"
  },
  {
   "id": "r_dic_astrolabe",
   "enabled": true,
   "theme": "dice",
   "tier": "A",
   "shortName": "转运星盘",
   "name": "奇运 A · 转运星盘",
   "cost": 5,
   "cat": "rule",
   "short": "回合开始 重掷最低运势",
   "desc": "每回合开始：手牌中运势最低的 1 张重掷运势。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_dic_astrolabe.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "回合开始",
     "cond": "",
     "action": "重掷运势",
     "value": "1",
     "param": "最低",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_duo_soulpact",
   "enabled": true,
   "theme": "discard+summon",
   "tier": "A",
   "shortName": "招魂紫符",
   "name": "换牌+献祭 A · 招魂紫符",
   "cost": 5,
   "cat": "rule",
   "short": "首次换牌 最弱弃牌改退场",
   "desc": "每回合第一次换牌：弃掉的牌里攻击最低的 1 张改为退场（触发退场时效果）。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_duo_soulpact.png",
   "vfx": "fx_f2_teleportsmoke",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "弃牌改退场",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_duo_ambushsoul",
   "enabled": true,
   "theme": "hand+summon",
   "tier": "A",
   "shortName": "伏影幽匕",
   "name": "留手+献祭 A · 伏影幽匕",
   "cost": 5,
   "cat": "rule",
   "short": "退场后 手牌最高攻追打",
   "desc": "手末追打前每有队员退场，留手中攻击最高的队员在手末从场下追打 1 次，按 3 号位计算。每回合最多 2 次，手末退场不追加追打。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_duo_ambushsoul.png",
   "vfx": "fx_f4_shadownova",
   "effects": [
    {
     "trigger": "退场",
     "cond": "",
     "action": "手末追打",
     "value": "1",
     "param": "手牌最高攻",
     "limit": "每手 2 次"
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_duo_painshield",
   "enabled": false,
   "theme": "shield+blood",
   "tier": "A",
   "shortName": "血纹圆盾",
   "name": "盾反+燃血 A · 血纹圆盾",
   "cost": 5,
   "cat": "rule",
   "short": "挡下的伤害也算掉血",
   "desc": "护盾挡下的伤害也算作「掉血」（触发掉血效果），但不真的扣血。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_duo_painshield.png",
   "vfx": "fxDistortionHexShield",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "挡伤算掉血",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "r_duo_vanwall",
   "enabled": false,
   "theme": "core+shield",
   "tier": "A",
   "shortName": "先锋金枪盾",
   "name": "通用+盾反 A · 先锋金枪盾",
   "cost": 5,
   "cat": "rule",
   "short": "1号位获盾 3号位等量加攻",
   "desc": "1 号位每次出手获得的护盾，同时加给 3 号位等量的攻击（本回合）。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_duo_vanwall.png",
   "vfx": "fxDistortionHexShield",
   "effects": [
    {
     "trigger": "获得护盾",
     "cond": "striker==1",
     "action": "计数",
     "value": "stacks",
     "param": "手.壁",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "striker==3 && 手.壁>0",
     "action": "加攻",
     "value": "手.壁",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "r_duo_oldnew",
   "enabled": true,
   "theme": "discard+hand",
   "tier": "A",
   "shortName": "轮回金丝牌",
   "name": "换牌+留手 A · 轮回金丝牌",
   "cost": 5,
   "cat": "rule",
   "short": "留过手的牌 被弃触发2次",
   "desc": "在手里留过 1 回合以上的队员，被弃时效果触发 2 次。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_duo_oldnew.png",
   "vfx": "fx_f2_teleportsmoke",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "留手弃置再触发",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_duo_venomknife",
   "enabled": true,
   "theme": "discard+poison",
   "tier": "A",
   "shortName": "淬毒苦无",
   "name": "换牌+剧毒 A · 淬毒苦无",
   "cost": 5,
   "cat": "rule",
   "short": "飞刀命中 +4毒",
   "desc": "每把飞刀命中后，Boss +4 层剧毒。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_duo_venomknife.png",
   "vfx": "fxImpactGreenBig",
   "effects": [
    {
     "trigger": "任意命中",
     "cond": "knife",
     "action": "挂毒",
     "value": "4",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_duo_iceknife",
   "enabled": true,
   "theme": "discard+frost",
   "tier": "A",
   "shortName": "凝霜飞刃",
   "name": "换牌+极寒 A · 凝霜飞刃",
   "cost": 5,
   "cat": "rule",
   "short": "飞刀命中 +2冰",
   "desc": "每把飞刀命中后，Boss +2 层冰霜。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_duo_iceknife.png",
   "vfx": "fxImpactBlueBig",
   "effects": [
    {
     "trigger": "任意命中",
     "cond": "knife",
     "action": "叠冰",
     "value": "2",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_duo_frostvenom",
   "enabled": true,
   "theme": "poison+frost",
   "tier": "A",
   "shortName": "冰封毒锥",
   "name": "剧毒+极寒 A · 冰封毒锥",
   "cost": 5,
   "cat": "rule",
   "short": "触发冰冻 结算1次毒",
   "desc": "触发冰冻时，立即引爆 1 倍毒伤，保留毒层。回合末的剧毒另行结算。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_duo_frostvenom.png",
   "vfx": "fxImpactGreenBig",
   "effects": [
    {
     "trigger": "冻结",
     "cond": "poison>0",
     "action": "毒爆",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_duo_coldiron",
   "enabled": false,
   "theme": "shield+frost",
   "tier": "A",
   "shortName": "寒铁冰盾",
   "name": "盾反+极寒 A · 寒铁冰盾",
   "cost": 5,
   "cat": "rule",
   "short": "每获得20盾 +1冰",
   "desc": "小队每获得 20 护盾，Boss +1 层冰霜。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_duo_coldiron.png",
   "vfx": "fxFrozenIceBlock",
   "effects": [
    {
     "trigger": "获得护盾",
     "cond": "",
     "action": "计数",
     "value": "stacks",
     "param": "波.铁",
     "limit": ""
    },
    {
     "trigger": "获得护盾",
     "cond": "floor(波.铁/20)>波.冰",
     "action": "叠冰",
     "value": "floor(波.铁/20)-波.冰",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "获得护盾",
     "cond": "",
     "action": "设定",
     "value": "floor(波.铁/20)",
     "param": "波.冰",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "r_duo_gamblershield",
   "enabled": true,
   "theme": "dice",
   "tier": "A",
   "shortName": "赌徒骰盾",
   "name": "奇运 A · 赌徒骰盾",
   "cost": 5,
   "cat": "rule",
   "short": "反面 +15盾",
   "desc": "判定为反面时，获得 15 护盾。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_duo_gamblershield.png",
   "vfx": "fxDistortionHexShield",
   "effects": [
    {
     "trigger": "奇运",
     "cond": "!win",
     "action": "护盾",
     "value": "15",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动"
  },
  {
   "id": "r_duo_starstay",
   "enabled": true,
   "theme": "dice+hand",
   "tier": "A",
   "shortName": "留星沙漏",
   "name": "奇运+留手 A · 留星沙漏",
   "cost": 5,
   "cat": "rule",
   "short": "在手运势不重掷 每回合+1",
   "desc": "在手里的牌运势不重掷，每回合 +1（最高 6）。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_duo_starstay.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "运势留驻",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_duo_echodice",
   "enabled": true,
   "theme": "dice+core",
   "tier": "A",
   "shortName": "回响双骰",
   "name": "奇运+通用 A · 回响双骰",
   "cost": 5,
   "cat": "rule",
   "short": "再动期间 抛币正面率+25%",
   "desc": "再动期间若触发抛币，正面概率提高 25 个百分点，最高 90%。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_duo_echodice.png",
   "vfx": "fx_f2_twilightreiki",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "0.25",
     "param": "再动幸运",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_l2_chime",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "晨钟金铃",
   "name": "通用 SSS · 晨钟金铃",
   "cost": 7,
   "cat": "retrig",
   "short": "开打时效果×2",
   "desc": "队员的「开打时」技能触发 2 次。自身额外行动次数不变。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_l2_chime.png",
   "vfx": "fx_crossslash",
   "requiresCat": "开打时",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "开打时触发",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_l2_night",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "永夜提灯",
   "name": "通用 SSS · 永夜提灯",
   "cost": 7,
   "cat": "retrig",
   "short": "回合末效果×2",
   "desc": "队员和秘宝的回合末效果、剧毒结算各触发 2 次。铭文和强化词条次数不变。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_l2_night.png",
   "vfx": "fx_crossslash",
   "requiresCat": "回合末",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "回合末触发",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_l2_requiem",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "安魂紫炉",
   "name": "通用 SSS · 安魂紫炉",
   "cost": 7,
   "cat": "retrig",
   "short": "退场者的退场技×2",
   "desc": "每名队员退场时，自己的「退场时」效果多触发 1 次。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_l2_requiem.png",
   "vfx": "fx_crossslash",
   "requiresCat": "退场时",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "退场时触发",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_l2_deepchill",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "冰毒双晶杯",
   "name": "通用 SSS · 冰毒双晶杯",
   "cost": 7,
   "cat": "retrig",
   "short": "剧毒冰霜翻倍 易伤+20%",
   "desc": "给 Boss 施加的剧毒、冰霜翻倍；Boss 易伤时额外 +20%。",
   "status": "",
   "shopMult": 0.75,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_l2_deepchill.png",
   "vfx": "fx_crossslash",
   "requiresCat": "Boss负面",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "负面翻倍",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_l2_bulwark",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "黄金堡垒盾",
   "name": "通用 SSS · 黄金堡垒盾",
   "cost": 7,
   "cat": "retrig",
   "short": "额外护盾翻倍",
   "desc": "获得的护盾翻倍。上阵守值和克莱尔「壁垒」提供的护盾按原值计算。",
   "status": "",
   "shopMult": 0.75,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_l2_bulwark.png",
   "vfx": "fx_crossslash",
   "requiresCat": "护盾",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "护盾翻倍",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_l2_bloodoath",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "猩红火漆卷",
   "name": "通用 SSS · 猩红火漆卷",
   "cost": 7,
   "cat": "retrig",
   "short": "自扣血和本次伤害翻倍",
   "desc": "队员技能或秘宝主动扣血时，扣血量和本次出手伤害翻倍，至少留 1 血。扣至指定血量时只翻倍伤害。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_l2_bloodoath.png",
   "vfx": "fx_crossslash",
   "requiresCat": "自扣血",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "血誓",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_l2_destiny",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "天命星轮",
   "name": "通用 SSS · 天命星轮",
   "cost": 7,
   "cat": "retrig",
   "short": "抛币概率翻倍 掷骰取高",
   "desc": "抛币正面概率翻倍，最高 90%。掷骰时掷两次，取较高点数。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_l2_destiny.png",
   "vfx": "fx_crossslash",
   "requiresCat": "判定",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "概率翻倍",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_l2_chain",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "炽金连环链",
   "name": "通用 SSS · 炽金连环链",
   "cost": 7,
   "cat": "retrig",
   "short": "首次指定再动再加1次",
   "desc": "每回合首次指定出战位上的队员再动时，该队员额外出手 1 次。自身多行动不计。",
   "status": "",
   "shopMult": 0.75,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_l2_chain.png",
   "vfx": "fx_crossslash",
   "requiresCat": "额外出手",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "连环",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_l2_engrave",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "刻骨铭凿",
   "name": "通用 SSS · 刻骨铭凿",
   "cost": 7,
   "cat": "retrig",
   "short": "6种兵纹收益×1.5",
   "desc": "铁壁纹的护盾、淬毒纹和凝霜纹的层数、破绽纹、幸运纹和血刃纹的增伤 ×1.5。",
   "status": "",
   "shopMult": 1,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_l2_engrave.png",
   "vfx": "fx_crossslash",
   "requiresCat": "铭文",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "1",
     "param": "铭文增幅",
     "limit": ""
    }
   ],
   "note": "2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）"
  },
  {
   "id": "r_gap_bow",
   "enabled": true,
   "theme": "core",
   "tier": "S",
   "shortName": "缺月长弓",
   "name": "通用 S · 缺月长弓",
   "cost": 6,
   "cat": "mult",
   "short": "空中位，首攻传尾",
   "desc": "只上 1、3 号位时，3 号位每次出手加上 1 号位的攻击。",
   "status": "",
   "shopMult": 0.75,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_gap_bow.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "main&&striker==3&&s1&&!s2",
     "action": "加攻",
     "value": "lead_atk",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_solo_drum",
   "enabled": true,
   "theme": "core",
   "tier": "S",
   "shortName": "独奏战鼓",
   "name": "通用 S · 独奏战鼓",
   "cost": 6,
   "cat": "retrig",
   "short": "独守中路，多动加盾",
   "desc": "只上 2 号位时，多行动 1 次，首次出手获得 35 护盾。",
   "status": "",
   "shopMult": 0.8,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_solo_drum.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "出手次数",
     "cond": "act_slot==2&&!s1&&!s3",
     "action": "额外出手",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "main&&striker==2&&!s1&&!s3",
     "action": "护盾",
     "value": "35",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_relay_baton",
   "enabled": true,
   "theme": "core",
   "tier": "S",
   "shortName": "接力短杖",
   "name": "通用 S · 接力短杖",
   "cost": 6,
   "cat": "mult",
   "short": "满阵，接上击伤害",
   "desc": "满阵时，2、3 号位每回合首次常规出手各获得上一击伤害的 35% 作为额外攻击，最多各加 90 攻。",
   "status": "",
   "shopMult": 0.7,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_relay_baton.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "main&&!retrig&&striker==2&&s1&&s2&&s3",
     "action": "加攻",
     "value": "min(90,floor(prev_dealt*0.35))",
     "param": "",
     "limit": "每回合1"
    },
    {
     "trigger": "任意出手",
     "cond": "main&&!retrig&&striker==3&&s1&&s2&&s3",
     "action": "加攻",
     "value": "min(90,floor(prev_dealt*0.35))",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_shield_anvil",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "铸盾砧",
   "name": "通用 A · 铸盾砧",
   "cost": 5,
   "cat": "mult",
   "short": "尾位熔盾换攻",
   "desc": "3 号位每回合首次常规出手消耗一半护盾（最多 40 点），每点消耗换 3 攻。",
   "status": "",
   "shopMult": 0.85,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_shield_anvil.png",
   "vfx": "fxBuffSimpleGold",
   "requiresCat": "护盾",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "main&&!retrig&&striker==3",
     "action": "耗盾",
     "value": "0.5",
     "param": "40",
     "limit": "每回合1"
    },
    {
     "trigger": "任意出手",
     "cond": "last>0",
     "action": "加攻",
     "value": "last*3",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_coin_purse",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "漏底钱袋",
   "name": "通用 B · 漏底钱袋",
   "cost": 4,
   "cat": "def",
   "short": "少于6金挂易伤加盾",
   "desc": "金币少于 6 时，每回合首次常规命中后施加易伤，获得 20 护盾。",
   "status": "",
   "shopMult": 0.8,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_coin_purse.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "任意命中",
     "cond": "main&&!retrig&&gold<6",
     "action": "易伤",
     "value": "1",
     "param": "",
     "limit": "每回合1"
    },
    {
     "trigger": "任意命中",
     "cond": "last>0",
     "action": "护盾",
     "value": "20",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_counter_spike",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "棘轮盾",
   "name": "通用 A · 棘轮盾",
   "cost": 5,
   "cat": "def",
   "short": "格挡反刺",
   "desc": "受击后若仍存活，反击造成格挡量 4 倍的真伤，最高 240 点。",
   "status": "",
   "shopMult": 0.9,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_counter_spike.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "受击",
     "cond": "blocked>0&&hp>0",
     "action": "伤害",
     "value": "min(blocked*4,240)",
     "param": "真伤",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_rest_banner",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "静风旗",
   "name": "通用 A · 静风旗",
   "cost": 5,
   "cat": "def",
   "short": "不换牌，首击加盾增伤",
   "desc": "本回合没换牌时，首次常规出手伤害 +50%，获得 35 护盾。",
   "status": "",
   "shopMult": 0.85,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_rest_banner.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "main&&!retrig&&!used_discard",
     "action": "护盾",
     "value": "35",
     "param": "",
     "limit": "每回合1"
    },
    {
     "trigger": "任意出手",
     "cond": "main&&!retrig&&!used_discard",
     "action": "增伤",
     "value": "0.5",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_last_lance",
   "enabled": true,
   "theme": "core",
   "tier": "S",
   "shortName": "殿后银枪",
   "name": "通用 S · 殿后银枪",
   "cost": 6,
   "cat": "retrig",
   "short": "空首位，尾位再动",
   "desc": "1 号位空缺时，3 号位每回合首次出手后再动 1 次。",
   "status": "",
   "shopMult": 0.75,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_last_lance.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "任意出手后",
     "cond": "!s1&&striker==3",
     "action": "再动",
     "value": "1",
     "param": "3号",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_twin_blade",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "雌雄双刃",
   "name": "通用 A · 雌雄双刃",
   "cost": 5,
   "cat": "mult",
   "short": "前强后弱，借攻破甲",
   "desc": "2 号位攻击低于 1 号位时，每次出手加上 1 号位的攻击，命中后施加易伤。",
   "status": "",
   "shopMult": 0.85,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_twin_blade.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "main&&striker==2&&lead_atk>striker_atk",
     "action": "加攻",
     "value": "lead_atk",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意命中",
     "cond": "main&&striker==2&&lead_atk>striker_atk",
     "action": "易伤",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_book",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "新兵战典",
   "name": "通用 B · 新兵战典",
   "cost": 4,
   "cat": "scale",
   "short": "留强练弱",
   "desc": "每回合首个出手时攻击低于手牌最高攻击的上阵队员永久 +4 攻，小队获得 24 护盾。",
   "status": "",
   "shopMult": 0.85,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_book.png",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "main&&striker_atk<hand_max_atk",
     "action": "护盾",
     "value": "24",
     "param": "",
     "limit": "每回合1"
    },
    {
     "trigger": "任意出手",
     "cond": "last>0",
     "action": "成长",
     "value": "4",
     "param": "出手者",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_needle",
   "enabled": true,
   "theme": "discard",
   "tier": "A",
   "shortName": "穿云针",
   "name": "换牌 A · 穿云针",
   "cost": 5,
   "cat": "rule",
   "short": "单换返还次数",
   "desc": "每回合第一次只换 1 张牌时，返还 1 次换牌并获得 12 护盾。",
   "status": "",
   "shopMult": 0.75,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_needle.png",
   "vfx": "fx_crossslash",
   "effects": [
    {
     "trigger": "换牌动作",
     "cond": "cards==1",
     "action": "加换牌",
     "value": "1",
     "param": "",
     "limit": "每回合1"
    },
    {
     "trigger": "换牌动作",
     "cond": "cards==1",
     "action": "护盾",
     "value": "12",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_fan_blade",
   "enabled": true,
   "theme": "discard",
   "tier": "A",
   "shortName": "飞羽扇",
   "name": "换牌 A · 飞羽扇",
   "cost": 5,
   "cat": "retrig",
   "short": "弃三张，留手追击",
   "desc": "本回合累计弃牌至少 3 张，首次常规命中时锁定手牌最左队员，手末追打 1 次。",
   "status": "",
   "shopMult": 0.85,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_fan_blade.png",
   "vfx": "fx_crossslash",
   "effects": [
    {
     "trigger": "任意命中",
     "cond": "main&&!retrig&&round_discards>=3&&reserve_count",
     "action": "手末追打",
     "value": "1",
     "param": "最左队员",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_return_hook",
   "enabled": true,
   "theme": "discard",
   "tier": "B",
   "shortName": "回旋钩",
   "name": "换牌 B · 回旋钩",
   "cost": 4,
   "cat": "rule",
   "short": "换后捞回高攻",
   "desc": "本回合换过牌时，手末从弃牌堆取回攻击最高的 1 名非临时队员。",
   "status": "",
   "shopMult": 0.9,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_return_hook.png",
   "vfx": "fx_crossslash",
   "effects": [
    {
     "trigger": "手末",
     "cond": "used_discard",
     "action": "取回",
     "value": "1",
     "param": "弃牌堆",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_discard_flint",
   "enabled": true,
   "theme": "discard",
   "tier": "S",
   "shortName": "星火燧石",
   "name": "换牌 S · 星火燧石",
   "cost": 6,
   "cat": "retrig",
   "short": "弃两张，中位再动",
   "desc": "本回合恰好弃了 2 张牌，2 号位首次出手后再动 1 次。",
   "status": "",
   "shopMult": 0.75,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_discard_flint.png",
   "vfx": "fx_crossslash",
   "effects": [
    {
     "trigger": "任意出手后",
     "cond": "striker==2&&round_discards==2",
     "action": "再动",
     "value": "1",
     "param": "2号",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_asp",
   "enabled": true,
   "theme": "poison",
   "tier": "A",
   "shortName": "蛇吞盏",
   "name": "剧毒 A · 蛇吞盏",
   "cost": 5,
   "cat": "mult",
   "short": "尾位吞毒换攻",
   "desc": "3 号位每回合首次常规出手吞掉一半剧毒（最多 15 层），每层换 10 攻。",
   "status": "",
   "shopMult": 0.8,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_asp.png",
   "vfx": "fxImpactGreenBig",
   "requiresCat": "施毒组合",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "main&&!retrig&&striker==3",
     "action": "吞毒",
     "value": "0.5",
     "param": "15",
     "limit": "每回合1"
    },
    {
     "trigger": "任意出手",
     "cond": "last>0",
     "action": "加攻",
     "value": "last*10",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_venom_bell",
   "enabled": true,
   "theme": "poison",
   "tier": "B",
   "shortName": "疫铃",
   "name": "剧毒 B · 疫铃",
   "cost": 4,
   "cat": "def",
   "short": "重毒生盾",
   "desc": "单次施加至少 6 层剧毒时，获得 16 护盾。每回合最多 2 次。",
   "status": "",
   "shopMult": 0.95,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_venom_bell.png",
   "vfx": "fxImpactGreenBig",
   "requiresCat": "施毒组合",
   "effects": [
    {
     "trigger": "施毒",
     "cond": "stacks>=6",
     "action": "护盾",
     "value": "16",
     "param": "",
     "limit": "每回合2"
    }
   ],
   "note": ""
  },
  {
   "id": "r_toxin_sieve",
   "enabled": true,
   "theme": "poison",
   "tier": "A",
   "shortName": "药筛",
   "name": "剧毒 A · 药筛",
   "cost": 5,
   "cat": "scale",
   "short": "毒伤换下回合攻击",
   "desc": "回合末结算剧毒，每造成 20 点实际毒伤，下回合全队 +4 攻。每次结算最多加 60 攻。",
   "status": "",
   "shopMult": 0.85,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_toxin_sieve.png",
   "vfx": "fxImpactGreenBig",
   "requiresCat": "Boss负面",
   "effects": [
    {
     "trigger": "毒结算",
     "cond": "tick>=20",
     "action": "下手加攻",
     "value": "min(floor(tick/20)*4,60)",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_viper_spear",
   "enabled": true,
   "theme": "poison",
   "tier": "S",
   "shortName": "青蝰矛",
   "name": "剧毒 S · 青蝰矛",
   "cost": 6,
   "cat": "status",
   "short": "首位引爆，毒层减半",
   "desc": "1 号位每回合首次常规命中至少有 10 层剧毒的敌人时，引爆 1 倍毒伤，毒层减半。",
   "status": "",
   "shopMult": 0.7,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_viper_spear.png",
   "vfx": "fxImpactGreenBig",
   "requiresCat": "施毒组合",
   "effects": [
    {
     "trigger": "任意命中",
     "cond": "main&&!retrig&&striker==1&&poison>=10",
     "action": "毒爆",
     "value": "1",
     "param": "减半",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_snow_mirror",
   "enabled": true,
   "theme": "frost",
   "tier": "B",
   "shortName": "雪镜",
   "name": "极寒 B · 雪镜",
   "cost": 4,
   "cat": "def",
   "short": "带盾施冰再加盾",
   "desc": "每回合首次带盾施冰时，获得 18 护盾。",
   "status": "",
   "shopMult": 0.85,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_snow_mirror.png",
   "vfx": "fxImpactBlueBig",
   "effects": [
    {
     "trigger": "叠冰",
     "cond": "shield>0",
     "action": "护盾",
     "value": "18",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_ice_pick",
   "enabled": true,
   "theme": "frost",
   "tier": "A",
   "shortName": "碎霜镐",
   "name": "极寒 A · 碎霜镐",
   "cost": 5,
   "cat": "status",
   "short": "尾位清霜打真伤",
   "desc": "3 号位常规命中后，若敌人未被冰冻且冰霜至少 6 层，清空冰霜，每层造成 35 真伤。每回合 1 次。",
   "status": "",
   "shopMult": 0.85,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_ice_pick.png",
   "vfx": "fxImpactBlueBig",
   "requiresCat": "叠冰组合",
   "effects": [
    {
     "trigger": "任意命中",
     "cond": "main&&!retrig&&striker==3&&!frozen&&frost>=6",
     "action": "清冰",
     "value": "1",
     "param": "",
     "limit": "每回合1"
    },
    {
     "trigger": "任意命中",
     "cond": "last>0",
     "action": "伤害",
     "value": "last*35",
     "param": "真伤",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_snow_globe",
   "enabled": true,
   "theme": "frost",
   "tier": "S",
   "shortName": "雪境球",
   "name": "极寒 S · 雪境球",
   "cost": 6,
   "cat": "status",
   "short": "不换牌，首位尝试冰冻",
   "desc": "本回合没换牌时，1 号位首次常规命中后尝试冰冻敌人。若未触发冰冻，改为施加 4 层冰霜。",
   "status": "",
   "shopMult": 0.65,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_snow_globe.png",
   "vfx": "fxImpactBlueBig",
   "effects": [
    {
     "trigger": "任意命中",
     "cond": "main&&!retrig&&striker==1&&!used_discard",
     "action": "冻结",
     "value": "1",
     "param": "",
     "limit": "每回合1"
    },
    {
     "trigger": "任意命中",
     "cond": "main&&!retrig&&striker==1&&!used_discard&&last==0",
     "action": "叠冰",
     "value": "4",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_thaw_lamp",
   "enabled": true,
   "theme": "frost",
   "tier": "A",
   "shortName": "解冻灯",
   "name": "极寒 A · 解冻灯",
   "cost": 5,
   "cat": "retrig",
   "short": "触发冰冻后追打",
   "desc": "每回合首次触发冰冻时，手牌最左队员在手末追打 1 次。",
   "status": "",
   "shopMult": 0.85,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_thaw_lamp.png",
   "vfx": "fxImpactBlueBig",
   "requiresCat": "Boss负面",
   "effects": [
    {
     "trigger": "冻结",
     "cond": "reserve_count",
     "action": "手末追打",
     "value": "1",
     "param": "最左队员",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_page",
   "enabled": true,
   "theme": "hand",
   "tier": "B",
   "shortName": "金页书签",
   "name": "留手 B · 金页书签",
   "cost": 4,
   "cat": "scale",
   "short": "左手藏锋，下手加攻",
   "desc": "手牌最左队员的攻击为手中最高时，2 号位首次常规命中后使其永久 +4 攻，下回合全队 +24 攻。",
   "status": "",
   "shopMult": 0.9,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_page.png",
   "vfx": "fx_f2_twilightreiki",
   "effects": [
    {
     "trigger": "任意命中",
     "cond": "main&&!retrig&&striker==2&&reserve_count&&reserve_atk==hand_max_atk",
     "action": "成长",
     "value": "4",
     "param": "最左队员",
     "limit": "每回合1"
    },
    {
     "trigger": "任意命中",
     "cond": "last>0",
     "action": "下手加攻",
     "value": "24",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_quiver",
   "enabled": true,
   "theme": "hand",
   "tier": "A",
   "shortName": "旧箭囊",
   "name": "留手 A · 旧箭囊",
   "cost": 5,
   "cat": "mult",
   "short": "留手蓄箭",
   "desc": "留手中每有 1 名本场曾留手过的队员，3 号位每次出手 +22 攻，最多 +88 攻。",
   "status": "",
   "shopMult": 0.9,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_quiver.png",
   "vfx": "fx_f2_twilightreiki",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "main&&striker==3&&held_cards",
     "action": "加攻",
     "value": "min(88,held_cards*22)",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_bench_horn",
   "enabled": true,
   "theme": "hand",
   "tier": "S",
   "shortName": "后阵角",
   "name": "留手 S · 后阵角",
   "cost": 6,
   "cat": "retrig",
   "short": "双人阵，留手援攻",
   "desc": "只上 2 人且手中至少留 2 名队员时，首次常规命中后，手牌最左队员永久 +6 攻，并在手末追打 1 次。",
   "status": "",
   "shopMult": 0.7,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_bench_horn.png",
   "vfx": "fx_f2_twilightreiki",
   "effects": [
    {
     "trigger": "任意命中",
     "cond": "main&&!retrig&&empty==1&&reserve_count>=2",
     "action": "成长",
     "value": "6",
     "param": "最左队员",
     "limit": "每回合1"
    },
    {
     "trigger": "任意命中",
     "cond": "last>0",
     "action": "手末追打",
     "value": "1",
     "param": "最左队员",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_kept_seed",
   "enabled": true,
   "theme": "hand",
   "tier": "A",
   "shortName": "青莲蓬",
   "name": "留手 A · 青莲蓬",
   "cost": 5,
   "cat": "def",
   "short": "留手光环生盾",
   "desc": "每回合首次常规出手时，手中每名拥有在手效果的队员提供 14 护盾，最多 56。",
   "status": "",
   "shopMult": 0.9,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_kept_seed.png",
   "vfx": "fx_f2_twilightreiki",
   "requiresCat": "在手组合",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "main&&!retrig&&aura_cards",
     "action": "护盾",
     "value": "min(aura_cards*14,56)",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_bone_flute",
   "enabled": true,
   "theme": "summon",
   "tier": "A",
   "shortName": "骨笛",
   "name": "献祭 A · 骨笛",
   "cost": 5,
   "cat": "scale",
   "short": "退场传力",
   "desc": "每回合首名退场队员将一半攻击留给下回合全队，最多加 50 攻。",
   "status": "",
   "shopMult": 0.9,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_bone_flute.png",
   "vfx": "fx_f4_shadownova",
   "requiresCat": "退场组合",
   "effects": [
    {
     "trigger": "退场",
     "cond": "",
     "action": "下手加攻",
     "value": "min(50,floor(victim_atk/2))",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_funeral_mask",
   "enabled": true,
   "theme": "summon",
   "tier": "B",
   "shortName": "送葬面具",
   "name": "献祭 B · 送葬面具",
   "cost": 4,
   "cat": "def",
   "short": "退场化盾",
   "desc": "每回合首名退场队员提供等同于其攻击的护盾，最多 70。",
   "status": "",
   "shopMult": 0.95,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_funeral_mask.png",
   "vfx": "fx_f4_shadownova",
   "effects": [
    {
     "trigger": "退场",
     "cond": "",
     "action": "护盾",
     "value": "min(70,victim_atk)",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_ash_urn",
   "enabled": true,
   "theme": "summon",
   "tier": "A",
   "shortName": "灰烬瓮",
   "name": "献祭 A · 灰烬瓮",
   "cost": 5,
   "cat": "rule",
   "short": "召回退场队员",
   "desc": "回合开始时，从退场区取回攻击最高的 1 名非临时队员。每场限 1 次。",
   "status": "",
   "shopMult": 0.8,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_ash_urn.png",
   "vfx": "fx_f4_shadownova",
   "requiresCat": "退场来源",
   "effects": [
    {
     "trigger": "回合开始",
     "cond": "can_recall",
     "action": "取回",
     "value": "1",
     "param": "",
     "limit": "每波1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_wraith_hook",
   "enabled": true,
   "theme": "summon",
   "tier": "S",
   "shortName": "缚魂钩",
   "name": "献祭 S · 缚魂钩",
   "cost": 6,
   "cat": "retrig",
   "short": "退场空位，中位再动",
   "desc": "本场已有人退场且阵中有空位时，2 号位每回合首次出手后再动 1 次。",
   "status": "",
   "shopMult": 0.7,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_wraith_hook.png",
   "vfx": "fx_f4_shadownova",
   "requiresCat": "退场组合",
   "effects": [
    {
     "trigger": "任意出手后",
     "cond": "striker==2&&empty&&wave_exhaust",
     "action": "再动",
     "value": "1",
     "param": "2号",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_scar_ring",
   "enabled": true,
   "theme": "blood",
   "tier": "A",
   "shortName": "血痕戒",
   "name": "燃血 A · 血痕戒",
   "cost": 5,
   "cat": "def",
   "short": "以血铸盾",
   "desc": "每回合队员技能或秘宝首次主动扣血后，获得扣血量 3 倍的护盾，最多 45。",
   "status": "",
   "shopMult": 0.85,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_scar_ring.png",
   "vfx": "fx_fireslash",
   "requiresCat": "自扣血",
   "effects": [
    {
     "trigger": "自扣血",
     "cond": "lost>0",
     "action": "护盾",
     "value": "min(45,lost*3)",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_vein_knife",
   "enabled": true,
   "theme": "blood",
   "tier": "A",
   "shortName": "刺脉刀",
   "name": "燃血 A · 刺脉刀",
   "cost": 5,
   "cat": "mult",
   "short": "半血以上，首位燃血",
   "desc": "生命高于一半时，1 号位每回合首次常规出手消耗 6 点生命，本击伤害 +80%。",
   "status": "",
   "shopMult": 0.8,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_vein_knife.png",
   "vfx": "fx_fireslash",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "main&&!retrig&&striker==1&&hp_pct>0.5",
     "action": "扣血",
     "value": "6",
     "param": "",
     "limit": "每回合1"
    },
    {
     "trigger": "任意出手",
     "cond": "last>0",
     "action": "增伤",
     "value": "0.8",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_suture",
   "enabled": true,
   "theme": "blood",
   "tier": "B",
   "shortName": "银缝线",
   "name": "燃血 B · 银缝线",
   "cost": 4,
   "cat": "def",
   "short": "燃血后尾位缝合",
   "desc": "本回合队员技能或秘宝主动扣过血时，3 号位常规命中回复 9 点生命。每回合 1 次。",
   "status": "",
   "shopMult": 0.9,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_suture.png",
   "vfx": "fx_fireslash",
   "effects": [
    {
     "trigger": "自扣血",
     "cond": "lost>0",
     "action": "设定",
     "value": "1",
     "param": "回合.开伤",
     "limit": "每回合1"
    },
    {
     "trigger": "任意命中",
     "cond": "main&&!retrig&&striker==3&&回合.开伤",
     "action": "回血",
     "value": "9",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_red_scale",
   "enabled": true,
   "theme": "blood",
   "tier": "S",
   "shortName": "赤衡",
   "name": "燃血 S · 赤衡",
   "cost": 6,
   "cat": "scale",
   "short": "回血反攻",
   "desc": "每回合首次实际回血后，本回合全队加上回复量 4 倍的攻击，最多加 60 攻。",
   "status": "",
   "shopMult": 0.8,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_red_scale.png",
   "vfx": "fx_fireslash",
   "requiresCat": "回血来源",
   "effects": [
    {
     "trigger": "回血",
     "cond": "heal>0",
     "action": "本回合加攻",
     "value": "min(60,heal*4)",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_tails",
   "enabled": true,
   "theme": "dice",
   "tier": "A",
   "shortName": "逆面铜钱",
   "name": "奇运 A · 逆面铜钱",
   "cost": 5,
   "cat": "status",
   "short": "失手破甲",
   "desc": "每回合首次判定失败时，对敌人施加易伤。",
   "status": "",
   "shopMult": 0.9,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_tails.png",
   "vfx": "fx_f1_holyimmolation",
   "effects": [
    {
     "trigger": "奇运",
     "cond": "!win",
     "action": "易伤",
     "value": "1",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_lead_die",
   "enabled": true,
   "theme": "dice",
   "tier": "B",
   "shortName": "铅心骰",
   "name": "奇运 B · 铅心骰",
   "cost": 4,
   "cat": "rule",
   "short": "中位掷币攻守",
   "desc": "2 号位每回合首次常规出手抛币，正面本击伤害 +70%，反面获得 28 护盾。",
   "status": "",
   "shopMult": 0.9,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_lead_die.png",
   "vfx": "fx_f1_holyimmolation",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "main&&!retrig&&striker==2",
     "action": "抛币",
     "value": "1",
     "param": "",
     "limit": "每回合1"
    },
    {
     "trigger": "任意出手",
     "cond": "win",
     "action": "增伤",
     "value": "0.7",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "rolled&&!win",
     "action": "护盾",
     "value": "28",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_luck_bag",
   "enabled": true,
   "theme": "dice",
   "tier": "A",
   "shortName": "逆运签囊",
   "name": "奇运 A · 逆运签囊",
   "cost": 5,
   "cat": "mult",
   "short": "失手给尾位蓄力",
   "desc": "本场每有 1 次判定失败，3 号位每次出手 +20 攻，最多加 100 攻。",
   "status": "",
   "shopMult": 0.85,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_luck_bag.png",
   "vfx": "fx_f1_holyimmolation",
   "requiresCat": "判定",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "main&&striker==3&&gamble_losses",
     "action": "加攻",
     "value": "min(100,gamble_losses*20)",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_oracle_eye",
   "enabled": true,
   "theme": "dice",
   "tier": "S",
   "shortName": "预见之眼",
   "name": "奇运 S · 预见之眼",
   "cost": 6,
   "cat": "scale",
   "short": "厄运必中后全队强化",
   "desc": "每回合首次触发厄运必中后，本回合全队 +45 攻。",
   "status": "",
   "shopMult": 0.8,
   "init": {},
   "isBridge": false,
   "icon": "./assets/icons/relic_r_oracle_eye.png",
   "vfx": "fx_f1_holyimmolation",
   "requiresCat": "连续判定",
   "effects": [
    {
     "trigger": "厄运必中",
     "cond": "",
     "action": "本回合加攻",
     "value": "45",
     "param": "",
     "limit": "每回合1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_blood_ice",
   "enabled": true,
   "theme": "blood+frost",
   "tier": "A",
   "shortName": "赤冰锥",
   "name": "燃血+极寒 A · 赤冰锥",
   "cost": 5,
   "cat": "status",
   "short": "燃血叠冰",
   "desc": "队员技能或秘宝主动扣血时，给敌人施加 3 层冰霜，每回合最多 2 次。",
   "status": "",
   "shopMult": 0.85,
   "init": {},
   "isBridge": true,
   "icon": "./assets/icons/relic_r_blood_ice.png",
   "vfx": "fx_fireslash",
   "effects": [
    {
     "trigger": "自扣血",
     "cond": "lost>0",
     "action": "叠冰",
     "value": "3",
     "param": "",
     "limit": "每回合2"
    }
   ],
   "note": ""
  },
  {
   "id": "r_poison_fang",
   "enabled": true,
   "theme": "poison+summon",
   "tier": "A",
   "shortName": "腐骨獠牙",
   "name": "剧毒+献祭 A · 腐骨獠牙",
   "cost": 5,
   "cat": "status",
   "short": "退场投毒",
   "desc": "队员退场时，每 10 攻击施加 2 层剧毒，单次最多 16 层，每回合最多 2 次。",
   "status": "",
   "shopMult": 0.85,
   "init": {},
   "isBridge": true,
   "icon": "./assets/icons/relic_r_poison_fang.png",
   "vfx": "fxImpactGreenBig",
   "effects": [
    {
     "trigger": "退场",
     "cond": "victim_atk>=10",
     "action": "挂毒",
     "value": "min(16,floor(victim_atk/10)*2)",
     "param": "",
     "limit": "每回合2"
    }
   ],
   "note": ""
  },
  {
   "id": "r_ghost_coin",
   "enabled": true,
   "theme": "dice+summon",
   "tier": "A",
   "shortName": "招魂钱",
   "name": "奇运+献祭 A · 招魂钱",
   "cost": 5,
   "cat": "rule",
   "short": "退场抛币",
   "desc": "每回合首名队员退场时抛币，正面下回合全队 +40 攻，反面获得 30 护盾。",
   "status": "",
   "shopMult": 0.85,
   "init": {},
   "isBridge": true,
   "icon": "./assets/icons/relic_r_ghost_coin.png",
   "vfx": "fx_f1_holyimmolation",
   "requiresCat": "退场组合",
   "effects": [
    {
     "trigger": "退场",
     "cond": "",
     "action": "抛币",
     "value": "1",
     "param": "",
     "limit": "每回合1"
    },
    {
     "trigger": "退场",
     "cond": "win",
     "action": "下手加攻",
     "value": "40",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "退场",
     "cond": "rolled&&!win",
     "action": "护盾",
     "value": "30",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_ink_vial",
   "enabled": true,
   "theme": "blood+hand",
   "tier": "S",
   "shortName": "赤墨瓶",
   "name": "燃血+留手 S · 赤墨瓶",
   "cost": 6,
   "cat": "retrig",
   "short": "燃血唤援",
   "desc": "每回合队员技能或秘宝首次主动扣血时，手牌最左队员永久 +6 攻，在手末追打 1 次。",
   "status": "",
   "shopMult": 0.7,
   "init": {},
   "isBridge": true,
   "icon": "./assets/icons/relic_r_ink_vial.png",
   "vfx": "fx_fireslash",
   "effects": [
    {
     "trigger": "自扣血",
     "cond": "reserve_count&&lost>0",
     "action": "成长",
     "value": "6",
     "param": "最左队员",
     "limit": "每回合1"
    },
    {
     "trigger": "自扣血",
     "cond": "last>0",
     "action": "手末追打",
     "value": "1",
     "param": "最左队员",
     "limit": ""
    }
   ],
   "note": ""
  }
 ]
};
