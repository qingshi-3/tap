// 由 tools/content.cjs 从 数据表/*.xlsx 生成，请勿手改（改表后运行 node tools/content.cjs build）
window.MT = window.MT || {};
window.MT.CONTENT = {
 "version": 1796102809602,
 "units": [
  {
   "id": "st_blade",
   "kind": "starter",
   "enabled": true,
   "theme": "core",
   "tier": "C",
   "shortName": "剑客",
   "name": "通用 C · 剑客",
   "atk": 55,
   "cost": 3,
   "tag": "战力",
   "short": "无特殊效果",
   "desc": "无特殊效果。",
   "isBridge": false,
   "unitId": "f1_melee",
   "vfx": "pfx_sword_slash",
   "placeholder": false,
   "effects": [],
   "note": "",
   "isStarter": true
  },
  {
   "id": "st_guard",
   "kind": "starter",
   "enabled": true,
   "theme": "core",
   "tier": "C",
   "shortName": "盾卫",
   "name": "通用 C · 盾卫",
   "atk": 35,
   "cost": 3,
   "tag": "护盾",
   "short": "出手 +40 护盾",
   "desc": "出手时获得 +40 护盾。",
   "isBridge": false,
   "unitId": "f1_silverguardsquire",
   "vfx": "pfx_blunt_hit",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "护盾",
     "value": "40",
     "param": "",
     "limit": ""
    }
   ],
   "note": "",
   "isStarter": true
  },
  {
   "id": "st_scout",
   "kind": "starter",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "破甲斥候",
   "name": "通用 B · 破甲斥候",
   "atk": 30,
   "cost": 3,
   "tag": "易伤",
   "short": "出手挂【易伤】",
   "desc": "出手命中后给 Boss 挂【易伤】。",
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
    }
   ],
   "note": "",
   "isStarter": true
  },
  {
   "id": "st_drummer",
   "kind": "starter",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "复读鼓手",
   "name": "通用 B · 复读鼓手",
   "atk": 20,
   "cost": 4,
   "tag": "复读",
   "short": "出手左侧再动",
   "desc": "出手后，让紧邻左侧的队员再出手 1 次。",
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
    }
   ],
   "note": "",
   "isStarter": true
  },
  {
   "id": "st_waiter",
   "kind": "starter",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "产钱小二",
   "name": "通用 B · 产钱小二",
   "atk": 30,
   "cost": 3,
   "tag": "产钱",
   "short": "出手/弃牌 +1G",
   "desc": "出手或换牌弃掉时，获得 +1G。",
   "isBridge": false,
   "unitId": "f1_special",
   "vfx": "pfx_coin_drop",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "金币",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "被弃",
     "cond": "",
     "action": "金币",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": "",
   "isStarter": true
  },
  {
   "id": "c_shadow_follow",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "影步补刀",
   "name": "通用 A · 影步补刀",
   "atk": 42,
   "cost": 4,
   "tag": "跟打/养成",
   "short": "左动补刀 +4攻",
   "desc": "左侧队友每次出手时补砍 1 刀，每补砍 1 次自身永久 +4 攻击。",
   "isBridge": false,
   "unitId": "f1_altgeneral",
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
   "note": ""
  },
  {
   "id": "c_lone_wolf",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "S",
   "shortName": "孤狼空位",
   "name": "通用 S · 孤狼空位",
   "atk": 55,
   "cost": 5,
   "tag": "孤狼",
   "short": "出手每空位 ×1.8",
   "desc": "本手每空 1 个出战位，自身本次伤害 ×1.8（单人上阵 ×3.24）。",
   "isBridge": false,
   "unitId": "f1_caliber-o",
   "vfx": "pfx_heavy_cleave",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "empty>0",
     "action": "倍率",
     "value": "1.8^empty",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "c_veteran",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "留手养成",
   "name": "通用 A · 留手养成",
   "atk": 40,
   "cost": 4,
   "tag": "留手/养成",
   "short": "留手每击 +8攻",
   "desc": "留在手牌时，场上每出手 1 次，自身永久 +8 攻击。",
   "isBridge": false,
   "unitId": "f1_azuritelion",
   "vfx": "pfx_double_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意命中",
     "cond": "in_hand",
     "action": "成长",
     "value": "8",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "c_amp_mage",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "S",
   "shortName": "右侧翻倍",
   "name": "通用 S · 右侧翻倍",
   "atk": 0,
   "cost": 5,
   "tag": "增幅",
   "short": "出手右侧 ×2.0",
   "desc": "自身不攻击，使紧邻右侧队员本次伤害 ×2.0。",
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
   "note": ""
  },
  {
   "id": "c_gold_broker",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "消费养成",
   "name": "通用 A · 消费养成",
   "atk": 42,
   "cost": 4,
   "tag": "经济/养成",
   "short": "出手+2G 消费+攻",
   "desc": "出手 +2G；商店每花 5G，自身永久 +12 攻击。",
   "isBridge": false,
   "unitId": "f1_elyxstormblade",
   "vfx": "pfx_coin_drop",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "金币",
     "value": "2",
     "param": "",
     "limit": ""
    },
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
     "value": "floor(花费/5)*12",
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
   "note": "原：每花 3G +12，扫描 +60.5% 全卡第一"
  },
  {
   "id": "c_grand_drummer",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "战鼓宗师",
   "name": "通用 SSS · 战鼓宗师",
   "atk": 35,
   "cost": 7,
   "tag": "复读",
   "short": "出手继左攻再动",
   "desc": "继承左侧队员 60% 攻击出手，并让左侧队员立刻再出手 1 次。",
   "isBridge": false,
   "unitId": "f1_altgeneraltier2",
   "vfx": "pfx_spin_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "left_atk>0",
     "action": "加攻",
     "value": "left_atk*0.6",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身行动后",
     "cond": "",
     "action": "再动",
     "value": "",
     "param": "左",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_disc_knife",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "S",
   "shortName": "无限飞刀",
   "name": "换牌 S · 无限飞刀",
   "atk": 40,
   "cost": 5,
   "tag": "弃牌/养成",
   "short": "弃牌蓄飞刀",
   "desc": "换牌弃掉时蓄出飞刀（初 2 把，每次换牌永久 +1 把），随本手首位队员齐射。",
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
   "note": ""
  },
  {
   "id": "t_disc_sharp",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "B",
   "shortName": "磨刃注能",
   "name": "换牌 B · 磨刃注能",
   "atk": 38,
   "cost": 4,
   "tag": "弃牌/养成",
   "short": "弃牌养身助全队",
   "desc": "换牌弃掉时永久 +12 攻击，将自身攻击力的 40%（向上取整）加给本回合全队，并 +1G。",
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
     "action": "本回合加攻",
     "value": "ceil(atk*0.4)",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "被弃",
     "cond": "",
     "action": "金币",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_disc_scav",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "A",
   "shortName": "弃牌导流",
   "name": "换牌 A · 弃牌导流",
   "atk": 42,
   "cost": 5,
   "tag": "追打",
   "short": "弃牌最左追打",
   "desc": "换牌弃掉时，手牌最左侧队员随本手首次出击免费追打 1 次。",
   "isBridge": true,
   "unitId": "f2_altgeneral",
   "vfx": "pfx_mana_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "被弃",
     "cond": "hand>0",
     "action": "首击后追打",
     "value": "",
     "param": "手牌最左",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_disc_reaper",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "SSS",
   "shortName": "洗牌死神",
   "name": "换牌 SSS · 洗牌死神",
   "atk": 52,
   "cost": 7,
   "tag": "终结",
   "short": "出手每弃 +0.4×",
   "desc": "本波换牌每弃掉 1 张牌，自身本次伤害倍率 +0.4×。",
   "isBridge": false,
   "unitId": "f2_altgeneraltier2",
   "vfx": "pfx_scythe_reap",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "wave_discards>0",
     "action": "倍率",
     "value": "1+wave_discards*0.4",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_shd_bastion",
   "kind": "shop",
   "enabled": true,
   "theme": "shield",
   "tier": "A",
   "shortName": "挨打叠盾",
   "name": "盾反 A · 挨打叠盾",
   "atk": 40,
   "cost": 4,
   "tag": "叠盾/养成",
   "short": "出手+盾 1号成长",
   "desc": "出手获得护盾（初 50）；站 1 号位挨打存活后，永久 +12 护盾与 +15 攻击。",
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
   "note": ""
  },
  {
   "id": "t_shd_spike",
   "kind": "shop",
   "enabled": true,
   "theme": "shield",
   "tier": "B",
   "shortName": "反甲重击",
   "name": "盾反 B · 反甲重击",
   "atk": 42,
   "cost": 4,
   "tag": "盾击",
   "short": "出手+25盾 盾转攻",
   "desc": "出手 +25 护盾，并将当前护盾的 120% 转为本次额外攻击。",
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
     "value": "shield*1.2",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_shd_borrow",
   "kind": "shop",
   "enabled": true,
   "theme": "shield",
   "tier": "S",
   "shortName": "借势电池",
   "name": "盾反 S · 借势电池",
   "atk": 38,
   "cost": 5,
   "tag": "蓄力",
   "short": "站1号承伤→3号",
   "desc": "站 1 号位 +28 护盾；本回合 Boss 造成的总伤害，有 60% 转为下回合 3 号位攻击。",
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
     "action": "下回合位加攻",
     "value": "dmg*0.6",
     "param": "3",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_shd_colossus",
   "kind": "shop",
   "enabled": true,
   "theme": "shield",
   "tier": "SSS",
   "shortName": "耗盾巨像",
   "name": "盾反 SSS · 耗盾巨像",
   "atk": 52,
   "cost": 7,
   "tag": "终结/养成",
   "short": "出手耗半盾重击",
   "desc": "出手消耗一半护盾，每点追加 +8 攻击；每消耗 20 护盾自身永久 +15 攻击。",
   "isBridge": false,
   "unitId": "f1_tier2general",
   "vfx": "pfx_hammer_smash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "shield>=2",
     "action": "耗盾",
     "value": "0.5",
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
     "value": "手.耗*8",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "手.耗>=20",
     "action": "成长",
     "value": "floor(手.耗/20)*15",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_poi_fang",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "B",
   "shortName": "传染毒牙",
   "name": "剧毒 B · 传染毒牙",
   "atk": 36,
   "cost": 4,
   "tag": "挂毒",
   "short": "出手挂10毒 1号传染",
   "desc": "出手挂 10 层【剧毒】；站 1 号位时，本回合后续队友命中额外 +3 层毒。",
   "isBridge": false,
   "unitId": "f5_earthwalker",
   "vfx": "pfx_acid_splash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "挂毒",
     "value": "10",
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
   "note": ""
  },
  {
   "id": "t_poi_brew",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "A",
   "shortName": "毒层翻倍",
   "name": "剧毒 A · 毒层翻倍",
   "atk": 34,
   "cost": 5,
   "tag": "翻毒/养成",
   "short": "出手挂毒 毒×1.5",
   "desc": "出手挂 6 层毒并使 Boss 毒层 ×1.5；回合末剧毒击杀 Boss 后，挂毒永久 +4 层。",
   "isBridge": false,
   "unitId": "f5_general",
   "vfx": "pfx_spore_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "挂毒",
     "value": "6+毒",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身命中",
     "cond": "poison>0",
     "action": "挂毒",
     "value": "ceil(poison*0.5)",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "毒杀",
     "cond": "",
     "action": "计数",
     "value": "4",
     "param": "毒",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_poi_blood",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "S",
   "shortName": "吞毒注能",
   "name": "剧毒 S · 吞毒注能",
   "atk": 38,
   "cost": 5,
   "tag": "吞毒/养成",
   "short": "出手挂毒/吞毒",
   "desc": "Boss 无毒时挂 12 层毒；有毒则吞掉一半，每层使自身永久 +3 攻击、全队本回合 +5 攻击。",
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
     "value": "手.吞*3",
     "param": "自身",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "手.吞>0",
     "action": "本回合加攻",
     "value": "手.吞*5",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "手.吞==0",
     "action": "挂毒",
     "value": "12",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_poi_lord",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "SSS",
   "shortName": "即时毒爆",
   "name": "剧毒 SSS · 即时毒爆",
   "atk": 48,
   "cost": 7,
   "tag": "终结",
   "short": "出手结算【剧毒】",
   "desc": "出手时立刻结算 1 次 Boss 身上的【剧毒】（无视护盾，不减层数）。",
   "isBridge": false,
   "unitId": "f5_altgeneral",
   "vfx": "pfx_venom_blast",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "poison>0",
     "action": "毒爆",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_frz_shard",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "B",
   "shortName": "寒霜叠冰",
   "name": "极寒 B · 寒霜叠冰",
   "atk": 38,
   "cost": 4,
   "tag": "叠冰",
   "short": "出手挂4【冰霜】",
   "desc": "出手给 Boss 挂 4 层【冰霜】。",
   "isBridge": false,
   "unitId": "f6_minitreant",
   "vfx": "pfx_ice_spikes",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "叠冰",
     "value": "4",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_frz_shatter",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "A",
   "shortName": "碎冰成长",
   "name": "极寒 A · 碎冰成长",
   "atk": 44,
   "cost": 5,
   "tag": "碎冰/养成",
   "short": "出手碎冰 ×1.8",
   "desc": "攻击带【冰霜】的 Boss 时伤害 ×1.8，每次触发自身永久 +8 攻击。",
   "isBridge": false,
   "unitId": "f6_arcticrhyno",
   "vfx": "pfx_ice_shatter",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "frost>0",
     "action": "成长",
     "value": "8",
     "param": "自身",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "frost>0",
     "action": "倍率",
     "value": "1.8",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_frz_bridge",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "S",
   "shortName": "冰甲导流",
   "name": "极寒 S · 冰甲导流",
   "atk": 40,
   "cost": 5,
   "tag": "盾转冰",
   "short": "站1号+盾 盾挂冰",
   "desc": "站 1 号位 +22 护盾；出手时每有 10 点护盾，额外给 Boss 挂 +1 层【冰霜】。",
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
     "cond": "shield>=10",
     "action": "叠冰",
     "value": "floor(shield/10)",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_frz_lord",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "SSS",
   "shortName": "永冬崩裂",
   "name": "极寒 SSS · 永冬崩裂",
   "atk": 52,
   "cost": 7,
   "tag": "终结",
   "short": "挂4冰引爆碎冰",
   "desc": "出手先给 Boss 挂 4 层【冰霜】，每层冰霜使本刀 +25 攻击与 +20% 伤害（已冻结额外 ×1.4），命中后清空冰霜。",
   "isBridge": false,
   "unitId": "f6_altgeneraltier2",
   "vfx": "pfx_frost_nova",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "叠冰",
     "value": "4",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "frozen",
     "action": "倍率",
     "value": "1.4",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "frost>0",
     "action": "加攻",
     "value": "frost*25",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "frost>0",
     "action": "倍率",
     "value": "1+frost*0.2",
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
   "note": ""
  },
  {
   "id": "t_hnd_steel",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "B",
   "shortName": "钢牌助威",
   "name": "留手 B · 钢牌助威",
   "atk": 36,
   "cost": 4,
   "tag": "留手",
   "short": "留手全队 ×1.25",
   "desc": "留在手牌不出时，场上所有队员伤害 ×1.25。",
   "isBridge": false,
   "unitId": "f3_glassmirage",
   "vfx": "pfx_parry",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "in_hand",
     "action": "倍率",
     "value": "1.25",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_hnd_gold",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "A",
   "shortName": "藏金养成",
   "name": "留手 A · 藏金养成",
   "atk": 38,
   "cost": 5,
   "tag": "留手/养成",
   "short": "留手 +2G +12攻",
   "desc": "留在手牌时，每回合结束 +2G 且自身永久 +12 攻击。",
   "isBridge": false,
   "unitId": "f3_general",
   "vfx": "pfx_coin_drop",
   "placeholder": false,
   "effects": [
    {
     "trigger": "手末",
     "cond": "in_hand",
     "action": "金币",
     "value": "2",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "手末",
     "cond": "in_hand",
     "action": "成长",
     "value": "12",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_hnd_bridge",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "S",
   "shortName": "场下援护",
   "name": "留手 S · 场下援护",
   "atk": 42,
   "cost": 5,
   "tag": "追打",
   "short": "最左随3号追打",
   "desc": "留在手牌最左侧时，3 号位每次出手后，自身从手牌免费追打 1 次。",
   "isBridge": true,
   "unitId": "f3_anubis",
   "vfx": "pfx_emerald_double",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意行动后",
     "cond": "in_hand && hand_pos==1 && striker==3",
     "action": "再动",
     "value": "",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_hnd_lord",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "SSS",
   "shortName": "蓄锋宗师",
   "name": "留手 SSS · 蓄锋宗师",
   "atk": 50,
   "cost": 7,
   "tag": "终结",
   "short": "出手每留手 ×1.35",
   "desc": "出手时每留有 1 张手牌，自身伤害 ×1.35（留 5 张 ×4.48）。",
   "isBridge": false,
   "unitId": "f3_altgeneral",
   "vfx": "pfx_gold_cleave",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "hand>0",
     "action": "倍率",
     "value": "1.35^hand",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_sac_devour",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "B",
   "shortName": "吞噬剑客",
   "name": "献祭 B · 吞噬剑客",
   "atk": 42,
   "cost": 4,
   "tag": "吞噬/养成",
   "short": "上阵吞左 ×1.4",
   "desc": "上阵时吞掉左侧队友（本波退场），永久继承其 25% 攻击（单次上限 +20），本次伤害 ×1.4。",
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
     "value": "0.25",
     "param": "20",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "手.吞噬>0",
     "action": "倍率",
     "value": "1.4",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_sac_legacy",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "A",
   "shortName": "遗言燃料",
   "name": "献祭 A · 遗言燃料",
   "atk": 48,
   "cost": 5,
   "tag": "遗言",
   "short": "退场全队 +15攻",
   "desc": "被吞噬或玻璃刃退场时，全牌组永久 +15 攻击并 +3G。",
   "isBridge": false,
   "unitId": "f4_daemongate",
   "vfx": "pfx_hex_sigil",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身退场",
     "cond": "",
     "action": "成长",
     "value": "15",
     "param": "全队",
     "limit": ""
    },
    {
     "trigger": "自身退场",
     "cond": "",
     "action": "金币",
     "value": "3",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_sac_bridge",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "S",
   "shortName": "空位召灵",
   "name": "献祭 S · 空位召灵",
   "atk": 40,
   "cost": 5,
   "tag": "召灵",
   "short": "出手空位招剑灵",
   "desc": "出手时若有空出战位，召唤 1 名剑灵补砍 1 刀（继承 80% 攻击且吃秘宝）。",
   "isBridge": true,
   "unitId": "f4_juggernaut",
   "vfx": "pfx_spawn_portal",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身行动后",
     "cond": "empty>0",
     "action": "召灵",
     "value": "0.8",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_sac_lord",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "SSS",
   "shortName": "冥渊魔神",
   "name": "献祭 SSS · 冥渊魔神",
   "atk": 55,
   "cost": 7,
   "tag": "终结",
   "short": "出手每退场 ×1.8",
   "desc": "本波每有 1 名队员退场，自身本次伤害 ×1.8。",
   "isBridge": false,
   "unitId": "f4_altgeneral",
   "vfx": "pfx_dark_explosion",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "wave_exhaust>0",
     "action": "倍率",
     "value": "1.8^wave_exhaust",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_bld_slash",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "B",
   "shortName": "狂血斩击",
   "name": "燃血 B · 狂血斩击",
   "atk": 46,
   "cost": 4,
   "tag": "扣血/养成",
   "short": "出手扣8血 ×1.75",
   "desc": "出手扣小队 8 血（至少留 1 血），本次伤害 ×1.75 且自身永久 +8 攻击。",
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
     "action": "倍率",
     "value": "1.75",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "成长",
     "value": "8",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_bld_leech",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "A",
   "shortName": "噬血汲取",
   "name": "燃血 A · 噬血汲取",
   "atk": 42,
   "cost": 5,
   "tag": "吸血/残血",
   "short": "出手回12血 残血×",
   "desc": "出手回复小队 12 血；当前血量 ≤60% 时，本次伤害 ×1.8。",
   "isBridge": false,
   "unitId": "f4_daemonvoid",
   "vfx": "pfx_blood_drain",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "hp_pct<=0.6",
     "action": "倍率",
     "value": "1.8",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "回血",
     "value": "12",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_bld_bridge",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "S",
   "shortName": "血盾转化",
   "name": "燃血 S · 血盾转化",
   "atk": 44,
   "cost": 5,
   "tag": "转盾",
   "short": "出手扣血+盾【易伤】",
   "desc": "出手扣小队 10 血，获得 +35 护盾并给 Boss 挂【易伤】。",
   "isBridge": true,
   "unitId": "f2_ogremonk02",
   "vfx": "pfx_blood_smite",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "扣血",
     "value": "10",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "护盾",
     "value": "35",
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
   "note": ""
  },
  {
   "id": "t_bld_lord",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "SSS",
   "shortName": "猩红战神",
   "name": "燃血 SSS · 猩红战神",
   "atk": 54,
   "cost": 7,
   "tag": "终结",
   "short": "出手损1%血+3%",
   "desc": "小队每损失 1% 血量，自身伤害 +3%（10% 血时 ×3.7）。",
   "isBridge": false,
   "unitId": "f4_altgeneraltier2",
   "vfx": "pfx_blood_cleave",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "lost_pct>0",
     "action": "倍率",
     "value": "1+lost_pct*0.03",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_dic_coin",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "B",
   "shortName": "抛币旅人",
   "name": "奇运 B · 抛币旅人",
   "atk": 45,
   "cost": 4,
   "tag": "抛币",
   "short": "出手抛币 ×2.2/+2G",
   "desc": "出手抛硬币（50% 正面）：正面伤害 ×2.2，反面 +2G。",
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
     "action": "金币",
     "value": "2",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "t_dic_dice",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "A",
   "shortName": "命运骰手",
   "name": "奇运 A · 命运骰手",
   "atk": 42,
   "cost": 5,
   "tag": "掷骰/养成",
   "short": "出手掷骰盾/攻/×",
   "desc": "出手掷骰：低点 +20 护盾，中点永久 +14 攻击，高点本次伤害 ×2.4。",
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
     "action": "倍率",
     "value": "2.4",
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
   "note": ""
  },
  {
   "id": "t_dic_bridge",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "S",
   "shortName": "赏金催动",
   "name": "奇运 S · 赏金催动",
   "atk": 44,
   "cost": 5,
   "tag": "赏金",
   "short": "有左花2G再动",
   "desc": "左侧有队友且持有 ≥2G 时自动花 2G：左侧队员立刻再出手 1 次，且 50% 返还 4G。",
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
   "note": ""
  },
  {
   "id": "t_dic_lord",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "SSS",
   "shortName": "幸运之王",
   "name": "奇运 SSS · 幸运之王",
   "atk": 52,
   "cost": 7,
   "tag": "终结",
   "short": "出手每正面 ×1.45",
   "desc": "本波每触发 1 次幸运正面/高点，自身本次伤害 ×1.45。",
   "isBridge": false,
   "unitId": "f3_altgeneraltier2",
   "vfx": "pfx_royal_crit",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "gamble_wins>0",
     "action": "倍率",
     "value": "1.45^gamble_wins",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_core_pikeman",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "长枪兵",
   "name": "通用 B · 长枪兵",
   "atk": 44,
   "cost": 4,
   "tag": "站位",
   "short": "站2号 ×1.4",
   "desc": "站在 2 号位出手时，本次伤害 ×1.4。",
   "isBridge": false,
   "unitId": "f1_support",
   "vfx": "pfx_thrust",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "slot==2",
     "action": "倍率",
     "value": "1.4",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_core_archer",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "并肩弓手",
   "name": "通用 B · 并肩弓手",
   "atk": 38,
   "cost": 4,
   "tag": "站位",
   "short": "左有队友 +22攻",
   "desc": "左侧有队友时，出手 +22 攻击。",
   "isBridge": false,
   "unitId": "neutral_beastrepulsion",
   "vfx": "pfx_double_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "has_left",
     "action": "加攻",
     "value": "22",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_core_squire",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "侍从",
   "name": "通用 B · 侍从",
   "atk": 30,
   "cost": 4,
   "tag": "辅助",
   "short": "右侧队友 +24攻",
   "desc": "紧邻右侧的队友每次出手 +24 攻击。",
   "isBridge": false,
   "unitId": "neutral_bloodstonealchemist",
   "vfx": "pfx_magic_circle",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "slot>0 && striker==slot+1 && main",
     "action": "加攻",
     "value": "24",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_core_peddler",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "行脚商",
   "name": "通用 B · 行脚商",
   "atk": 32,
   "cost": 4,
   "tag": "经济",
   "short": "出手/留手 +1G",
   "desc": "出手 +1G；留在手牌时，每回合结束 +1G。",
   "isBridge": false,
   "unitId": "neutral_captainhankheart",
   "vfx": "pfx_coin_drop",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "金币",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "手末",
     "cond": "in_hand",
     "action": "金币",
     "value": "1",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_core_recruit",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "新兵",
   "name": "通用 B · 新兵",
   "atk": 30,
   "cost": 4,
   "tag": "养成",
   "short": "每次出手 +5攻",
   "desc": "每次出手命中后，自身永久 +5 攻击。",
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
   "note": ""
  },
  {
   "id": "u_core_vanguard",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "先锋队长",
   "name": "通用 A · 先锋队长",
   "atk": 40,
   "cost": 5,
   "tag": "站位/辅助",
   "short": "站1号 后排+14攻",
   "desc": "站在 1 号位时：出手 +15 护盾，本手 2、3 号位每次出手 +14 攻击。",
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
     "value": "14",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_core_twinblade",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "双刃剑士",
   "name": "通用 A · 双刃剑士",
   "atk": 32,
   "cost": 5,
   "tag": "连击",
   "short": "每手行动 2 次",
   "desc": "每手额外行动 1 次（会触发再动类效果）。",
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
   "note": ""
  },
  {
   "id": "u_core_tactician",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "S",
   "shortName": "连击军师",
   "name": "通用 S · 连击军师",
   "atk": 44,
   "cost": 5,
   "tag": "连击",
   "short": "每段连击 +30%",
   "desc": "出手时，本手每已出手 1 次，本次伤害 +30%。排在复读、跟打之后收益最大。",
   "isBridge": false,
   "unitId": "neutral_arrowwhistler",
   "vfx": "pfx_double_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "hit>1",
     "action": "倍率",
     "value": "1+(hit-1)*0.3",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_core_conductor",
   "kind": "shop",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "指挥家",
   "name": "通用 SSS · 指挥家",
   "atk": 38,
   "cost": 7,
   "tag": "复读",
   "short": "3号指挥 前排再动",
   "desc": "站在 3 号位行动后，让 1 号位与 2 号位各再出手 1 次（每手限 1 次）。",
   "isBridge": false,
   "unitId": "neutral_astralcrusader",
   "vfx": "pfx_holy_pillar",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身行动后",
     "cond": "slot==3",
     "action": "再动",
     "value": "",
     "param": "1号",
     "limit": "每手1"
    },
    {
     "trigger": "自身行动后",
     "cond": "slot==3",
     "action": "再动",
     "value": "",
     "param": "2号",
     "limit": "每手1"
    }
   ],
   "note": ""
  },
  {
   "id": "u_disc_herald",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "B",
   "shortName": "鼓舞信使",
   "name": "换牌 B · 鼓舞信使",
   "atk": 34,
   "cost": 4,
   "tag": "弃牌",
   "short": "弃牌 全队+12攻",
   "desc": "被换牌弃掉时，本回合全队每次出手 +12 攻击。",
   "isBridge": false,
   "unitId": "f2_special",
   "vfx": "pfx_cyan_slash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "被弃",
     "cond": "",
     "action": "本回合加攻",
     "value": "12",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_disc_juggler",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "B",
   "shortName": "抛刀手",
   "name": "换牌 B · 抛刀手",
   "atk": 36,
   "cost": 4,
   "tag": "弃牌/飞刀",
   "short": "弃牌1刀 每弃+10",
   "desc": "被弃时蓄 1 把飞刀；出手时本回合每弃 1 张牌 +10 攻击。",
   "isBridge": false,
   "unitId": "f2_support",
   "vfx": "pfx_dagger_flurry",
   "placeholder": false,
   "effects": [
    {
     "trigger": "被弃",
     "cond": "",
     "action": "飞刀",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "round_discards>0",
     "action": "加攻",
     "value": "round_discards*10",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_disc_recycler",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "B",
   "shortName": "回收匠",
   "name": "换牌 B · 回收匠",
   "atk": 32,
   "cost": 4,
   "tag": "弃牌/养成",
   "short": "被弃永久 +10攻",
   "desc": "被换牌弃掉时，自身永久 +10 攻击。",
   "isBridge": false,
   "unitId": "neutral_fog",
   "vfx": "pfx_mana_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "被弃",
     "cond": "",
     "action": "成长",
     "value": "10",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_disc_gambit",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "A",
   "shortName": "弃子棋手",
   "name": "换牌 A · 弃子棋手",
   "atk": 38,
   "cost": 5,
   "tag": "弃牌/养成",
   "short": "弃牌 最左+15攻",
   "desc": "被弃时，手牌最左侧的队员永久 +15 攻击。",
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
     "param": "手牌最左",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_disc_shieldtoss",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "A",
   "shortName": "掷盾兵",
   "name": "换牌 A · 掷盾兵",
   "atk": 36,
   "cost": 5,
   "tag": "弃牌/护盾",
   "short": "弃牌+25盾 盾转攻",
   "desc": "被弃时小队 +25 护盾；出手时当前护盾的 50% 转为本次攻击。",
   "isBridge": true,
   "unitId": "f2_general",
   "vfx": "pfx_parry",
   "placeholder": false,
   "effects": [
    {
     "trigger": "被弃",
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
     "value": "shield*0.5",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_disc_bladestorm",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "S",
   "shortName": "刀雨术士",
   "name": "换牌 S · 刀雨术士",
   "atk": 36,
   "cost": 5,
   "tag": "飞刀",
   "short": "飞刀×1.6 弃牌2刀",
   "desc": "在场或在手时，所有飞刀伤害 ×1.6；被弃时蓄 2 把飞刀。",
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
   "note": ""
  },
  {
   "id": "u_disc_maelstrom",
   "kind": "shop",
   "enabled": true,
   "theme": "discard",
   "tier": "SSS",
   "shortName": "洗牌风暴",
   "name": "换牌 SSS · 洗牌风暴",
   "atk": 44,
   "cost": 7,
   "tag": "弃牌/终结",
   "short": "每换牌 全队+35%",
   "desc": "在场或在手时，本回合每换牌 1 次，全队伤害 +35%（可叠加）。",
   "isBridge": false,
   "unitId": "f2_tier2general",
   "vfx": "pfx_scythe_reap",
   "placeholder": false,
   "effects": [
    {
     "trigger": "换牌动作",
     "cond": "in_hand || slot>0",
     "action": "计数",
     "value": "0.35",
     "param": "回合.风暴",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "回合.风暴>0",
     "action": "倍率",
     "value": "1+回合.风暴",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "回合.风暴>0",
     "action": "倍率",
     "value": "1+回合.风暴",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_shd_squire",
   "kind": "shop",
   "enabled": true,
   "theme": "shield",
   "tier": "B",
   "shortName": "持盾学徒",
   "name": "盾反 B · 持盾学徒",
   "atk": 32,
   "cost": 4,
   "tag": "护盾",
   "short": "出手+30盾 有盾+18",
   "desc": "出手 +30 护盾；出手时若已有护盾，本次 +18 攻击。",
   "isBridge": false,
   "unitId": "neutral_golemnature",
   "vfx": "pfx_shield_block",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "shield>0",
     "action": "加攻",
     "value": "18",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "护盾",
     "value": "30",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_shd_tower",
   "kind": "shop",
   "enabled": true,
   "theme": "shield",
   "tier": "B",
   "shortName": "塔盾兵",
   "name": "盾反 B · 塔盾兵",
   "atk": 26,
   "cost": 4,
   "tag": "护盾/站位",
   "short": "出手+20盾 1号+45",
   "desc": "出手 +20 护盾；站在 1 号位时改为 +45 护盾。",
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
   "note": ""
  },
  {
   "id": "u_shd_paladin",
   "kind": "shop",
   "enabled": true,
   "theme": "shield",
   "tier": "B",
   "shortName": "圣盾骑士",
   "name": "盾反 B · 圣盾骑士",
   "atk": 36,
   "cost": 4,
   "tag": "护盾/回复",
   "short": "出手+20盾 回5血",
   "desc": "出手 +20 护盾，并回复小队 5 血。",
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
   "note": ""
  },
  {
   "id": "u_shd_mirror",
   "kind": "shop",
   "enabled": true,
   "theme": "shield",
   "tier": "A",
   "shortName": "镜盾卫士",
   "name": "盾反 A · 镜盾卫士",
   "atk": 36,
   "cost": 5,
   "tag": "反击",
   "short": "挡下伤害 ×2反弹",
   "desc": "出手 +20 护盾。在出战位时，Boss 攻击被护盾挡下的部分 ×2 反弹给 Boss。",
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
     "value": "blocked*2",
     "param": "不破招",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_shd_hoarder",
   "kind": "shop",
   "enabled": true,
   "theme": "shield",
   "tier": "A",
   "shortName": "囤盾者",
   "name": "盾反 A · 囤盾者",
   "atk": 34,
   "cost": 5,
   "tag": "护盾/留手",
   "short": "留手+18盾 盾转攻",
   "desc": "留在手牌时，每回合结束 +18 护盾；出手时当前护盾的 80% 转为本次攻击。",
   "isBridge": true,
   "unitId": "f1_sunstonetemplar",
   "vfx": "pfx_hammer_smash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "手末",
     "cond": "in_hand",
     "action": "护盾",
     "value": "18",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "shield>0",
     "action": "加攻",
     "value": "shield*0.8",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_shd_aegis",
   "kind": "shop",
   "enabled": true,
   "theme": "shield",
   "tier": "S",
   "shortName": "镜壁法师",
   "name": "盾反 S · 镜壁法师",
   "atk": 38,
   "cost": 5,
   "tag": "护盾",
   "short": "出手护盾翻倍",
   "desc": "出手时，小队护盾翻倍（最多 +80）。",
   "isBridge": false,
   "unitId": "neutral_dilotas_attack",
   "vfx": "pfx_zap_hit",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "shield>0",
     "action": "护盾",
     "value": "min(shield,80)",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_shd_titan",
   "kind": "shop",
   "enabled": true,
   "theme": "shield",
   "tier": "SSS",
   "shortName": "泰坦守卫",
   "name": "盾反 SSS · 泰坦守卫",
   "atk": 30,
   "cost": 7,
   "tag": "护盾/终结",
   "short": "获盾全队加攻",
   "desc": "在场或在手时，小队每获得 1 次护盾，本回合全队 +6 攻击；出手追加当前护盾 ×1.5 的攻击。",
   "isBridge": false,
   "unitId": "neutral_bonereaper",
   "vfx": "pfx_hammer_smash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "获得护盾",
     "cond": "in_hand || slot>0",
     "action": "计数",
     "value": "6",
     "param": "回合.泰坦",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "回合.泰坦>0",
     "action": "加攻",
     "value": "回合.泰坦",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "加攻",
     "value": "回合.泰坦+shield*1.5",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_poi_dart",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "B",
   "shortName": "毒镖手",
   "name": "剧毒 B · 毒镖手",
   "atk": 34,
   "cost": 4,
   "tag": "挂毒",
   "short": "挂6毒 高毒+4",
   "desc": "出手挂 6 层剧毒；Boss 已有 ≥10 层毒时额外 +4 层。",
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
   "note": ""
  },
  {
   "id": "u_poi_apothecary",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "B",
   "shortName": "药剂师",
   "name": "剧毒 B · 药剂师",
   "atk": 28,
   "cost": 4,
   "tag": "挂毒/留手",
   "short": "留手挂5毒",
   "desc": "出手挂 4 层毒；留在手牌时，每回合结束挂 5 层毒（当回合就会结算）。",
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
   "note": ""
  },
  {
   "id": "u_poi_plaguerat",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "B",
   "shortName": "瘟疫鼠",
   "name": "剧毒 B · 瘟疫鼠",
   "atk": 30,
   "cost": 4,
   "tag": "挂毒/弃牌",
   "short": "被弃挂8毒",
   "desc": "出手挂 3 层毒；被换牌弃掉时挂 8 层毒。",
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
   "note": ""
  },
  {
   "id": "u_poi_toxblade",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "A",
   "shortName": "淬毒剑士",
   "name": "剧毒 A · 淬毒剑士",
   "atk": 40,
   "cost": 5,
   "tag": "毒伤转化",
   "short": "每5毒 +12攻",
   "desc": "出手时 Boss 每有 5 层毒，本次 +12 攻击（最多 +120）。",
   "isBridge": false,
   "unitId": "f5_grimrock",
   "vfx": "pfx_venom_blast",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "poison>=5",
     "action": "加攻",
     "value": "min(120,floor(poison/5)*12)",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_poi_miasma",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "A",
   "shortName": "瘴气术士",
   "name": "剧毒 A · 瘴气术士",
   "atk": 32,
   "cost": 5,
   "tag": "毒爆/站位",
   "short": "3号位 半毒爆",
   "desc": "站在 3 号位命中后，立刻结算 50% 剧毒伤害（不减层）；之后挂 5 层毒。",
   "isBridge": false,
   "unitId": "f5_mankatorwarbeast",
   "vfx": "pfx_spore_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "slot==3 && poison>0",
     "action": "毒爆",
     "value": "0.5",
     "param": "",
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
   "note": ""
  },
  {
   "id": "u_poi_corroder",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "S",
   "shortName": "蚀骨使徒",
   "name": "剧毒 S · 蚀骨使徒",
   "atk": 36,
   "cost": 5,
   "tag": "毒伤转化",
   "short": "每层毒 +2%伤",
   "desc": "出手时 Boss 每层剧毒使本次伤害 +2%（最多 +80%）；命中后挂 8 层毒。",
   "isBridge": false,
   "unitId": "f5_kujata",
   "vfx": "pfx_acid_splash",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "poison>0",
     "action": "倍率",
     "value": "1+min(40,poison)*0.02",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "挂毒",
     "value": "8",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_poi_venomlord",
   "kind": "shop",
   "enabled": true,
   "theme": "poison",
   "tier": "SSS",
   "shortName": "万毒之主",
   "name": "剧毒 SSS · 万毒之主",
   "atk": 40,
   "cost": 7,
   "tag": "剧毒/规则",
   "short": "毒不衰减 毒伤+5",
   "desc": "在场或在手时，剧毒结算后不再衰减，且每层毒伤 +5；出手挂 6 层毒。",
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
     "value": "5",
     "param": "单层毒伤",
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
   "note": ""
  },
  {
   "id": "u_frz_whisper",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "B",
   "shortName": "霜语者",
   "name": "极寒 B · 霜语者",
   "atk": 32,
   "cost": 4,
   "tag": "叠冰",
   "short": "挂3冰 冻结×1.6",
   "desc": "出手挂 3 层冰霜；攻击已冻结的 Boss 时伤害 ×1.6。",
   "isBridge": false,
   "unitId": "f6_snowchaser",
   "vfx": "pfx_snowflake_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "frozen",
     "action": "倍率",
     "value": "1.6",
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
   "note": ""
  },
  {
   "id": "u_frz_iceguard",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "B",
   "shortName": "冰甲卫",
   "name": "极寒 B · 冰甲卫",
   "atk": 28,
   "cost": 4,
   "tag": "叠冰/护盾",
   "short": "+18盾 挂2冰",
   "desc": "出手 +18 护盾，命中后挂 2 层冰霜。",
   "isBridge": true,
   "unitId": "f6_spiritwolf",
   "vfx": "pfx_ice_spikes",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "护盾",
     "value": "18",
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
   "note": ""
  },
  {
   "id": "u_frz_wisp",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "B",
   "shortName": "寒灵",
   "name": "极寒 B · 寒灵",
   "atk": 22,
   "cost": 4,
   "tag": "叠冰/留手",
   "short": "留手 队友命中+1冰",
   "desc": "留在手牌时，队友每次命中给 Boss 挂 1 层冰霜（每手最多 4 次）。",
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
   "note": ""
  },
  {
   "id": "u_frz_lancer",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "A",
   "shortName": "冰枪手",
   "name": "极寒 A · 冰枪手",
   "atk": 40,
   "cost": 5,
   "tag": "冰霜转化",
   "short": "每冰+12攻 冻结×1.5",
   "desc": "出手时 Boss 每层冰霜 +12 攻击；攻击已冻结的 Boss 时伤害 ×1.5。",
   "isBridge": false,
   "unitId": "f6_draugarlord",
   "vfx": "pfx_ice_spikes",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "frost>0",
     "action": "加攻",
     "value": "frost*12",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "frozen",
     "action": "倍率",
     "value": "1.5",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_frz_warden",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "A",
   "shortName": "冬之守望",
   "name": "极寒 A · 冬之守望",
   "atk": 34,
   "cost": 5,
   "tag": "叠冰/弃牌",
   "short": "被弃挂4冰",
   "desc": "出手挂 2 层冰霜；被换牌弃掉时挂 4 层。",
   "isBridge": true,
   "unitId": "f6_fenrirwarmaster",
   "vfx": "pfx_frost_nova",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "叠冰",
     "value": "2",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "被弃",
     "cond": "",
     "action": "叠冰",
     "value": "4",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_frz_avalanche",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "S",
   "shortName": "雪崩术士",
   "name": "极寒 S · 雪崩术士",
   "atk": 44,
   "cost": 5,
   "tag": "冻结爆发",
   "short": "挂3冰 冻结真伤×1.8",
   "desc": "出手挂 3 层冰霜；在场或在手时，Boss 被冻结瞬间受自身攻击 ×3 真伤；攻击冻结的 Boss 伤害 ×1.8。",
   "isBridge": false,
   "unitId": "f6_justice",
   "vfx": "pfx_ice_shatter",
   "placeholder": false,
   "effects": [
    {
     "trigger": "冻结",
     "cond": "in_hand || slot>0",
     "action": "伤害",
     "value": "atk*3",
     "param": "真伤",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "frozen",
     "action": "倍率",
     "value": "1.8",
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
   "note": ""
  },
  {
   "id": "u_frz_queen",
   "kind": "shop",
   "enabled": true,
   "theme": "frost",
   "tier": "SSS",
   "shortName": "冰霜女皇",
   "name": "极寒 SSS · 冰霜女皇",
   "atk": 40,
   "cost": 7,
   "tag": "冻结/终结",
   "short": "冻结后 全队×1.5",
   "desc": "出手挂 5 层冰霜。在场或在手时 Boss 本波被冻结过，之后全队伤害 ×1.5。",
   "isBridge": false,
   "unitId": "f6_tier2general",
   "vfx": "pfx_frost_nova",
   "placeholder": false,
   "effects": [
    {
     "trigger": "冻结",
     "cond": "in_hand || slot>0",
     "action": "设定",
     "value": "1",
     "param": "波.冰封",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "波.冰封>0",
     "action": "倍率",
     "value": "1.5",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "波.冰封>0",
     "action": "倍率",
     "value": "1.5",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身命中",
     "cond": "",
     "action": "叠冰",
     "value": "5",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_hnd_bard",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "B",
   "shortName": "吟游诗人",
   "name": "留手 B · 吟游诗人",
   "atk": 24,
   "cost": 4,
   "tag": "留手",
   "short": "留手 每击+6攻",
   "desc": "留在手牌时，场上每次出手 +6 攻击。",
   "isBridge": false,
   "unitId": "f3_obelyskgoldenflame",
   "vfx": "pfx_emerald_double",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "in_hand",
     "action": "加攻",
     "value": "6",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_hnd_reserve",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "B",
   "shortName": "预备役",
   "name": "留手 B · 预备役",
   "atk": 34,
   "cost": 4,
   "tag": "留手/养成",
   "short": "留手永久 +8攻",
   "desc": "留在手牌时，每回合结束自身永久 +8 攻击。",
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
   "note": ""
  },
  {
   "id": "u_hnd_purse",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "B",
   "shortName": "钱袋子",
   "name": "留手 B · 钱袋子",
   "atk": 20,
   "cost": 4,
   "tag": "留手/经济",
   "short": "留手+1G 弃+2G",
   "desc": "留在手牌时，每回合结束 +1G；被换牌弃掉时 +2G。",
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
    },
    {
     "trigger": "被弃",
     "cond": "",
     "action": "金币",
     "value": "2",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_hnd_mentor",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "A",
   "shortName": "导师",
   "name": "留手 A · 导师",
   "atk": 30,
   "cost": 5,
   "tag": "留手/养成",
   "short": "留手 最左+12攻",
   "desc": "留在手牌时，每回合结束让手牌最左侧队员永久 +12 攻击。",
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
     "param": "手牌最左",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_hnd_ambusher",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "A",
   "shortName": "伏兵",
   "name": "留手 A · 伏兵",
   "atk": 40,
   "cost": 5,
   "tag": "场下追打",
   "short": "最左随1号追打",
   "desc": "留在手牌最左侧时，1 号位每次行动后，自身从手牌追打 1 次。",
   "isBridge": false,
   "unitId": "f3_zodiac",
   "vfx": "pfx_gold_cleave",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意行动后",
     "cond": "in_hand && hand_pos==1 && striker==1",
     "action": "再动",
     "value": "",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_hnd_borrow",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "S",
   "shortName": "借锋客",
   "name": "留手 S · 借锋客",
   "atk": 34,
   "cost": 5,
   "tag": "留手转化",
   "short": "借手牌最高 60%攻",
   "desc": "出手时，借用手牌中最高攻击的 60% 作为本次额外攻击。",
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
   "note": ""
  },
  {
   "id": "u_hnd_hiddenking",
   "kind": "shop",
   "enabled": true,
   "theme": "hand",
   "tier": "SSS",
   "shortName": "隐王",
   "name": "留手 SSS · 隐王",
   "atk": 45,
   "cost": 7,
   "tag": "留手/终结",
   "short": "留手 全队×1.4",
   "desc": "留在手牌时，场上每次出手伤害 ×1.4；手牌 ≥4 张时再 ×1.4。",
   "isBridge": false,
   "unitId": "f3_tier2general",
   "vfx": "pfx_gold_cleave",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "in_hand",
     "action": "倍率",
     "value": "1.4",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "in_hand && hand>=4",
     "action": "倍率",
     "value": "1.4",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_sac_fodder",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "B",
   "shortName": "炮灰",
   "name": "献祭 B · 炮灰",
   "atk": 30,
   "cost": 4,
   "tag": "遗言",
   "short": "退场 +3G +25盾",
   "desc": "被吞噬或退场时，+3G 并获得 25 护盾。",
   "isBridge": false,
   "unitId": "f4_engulfingshadow",
   "vfx": "pfx_dark_explosion",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身退场",
     "cond": "",
     "action": "金币",
     "value": "3",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身退场",
     "cond": "",
     "action": "护盾",
     "value": "25",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_sac_acolyte",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "B",
   "shortName": "献祭侍僧",
   "name": "献祭 B · 献祭侍僧",
   "atk": 26,
   "cost": 4,
   "tag": "养成",
   "short": "有人退场 +12攻",
   "desc": "在场或在手时，任意队员退场，自身永久 +12 攻击。",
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
   "note": ""
  },
  {
   "id": "u_sac_imp",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "B",
   "shortName": "小恶魔",
   "name": "献祭 B · 小恶魔",
   "atk": 36,
   "cost": 4,
   "tag": "吞噬/金币",
   "short": "吞左 +2G 继承15%",
   "desc": "上阵时吞掉左侧队友（本波退场），立刻 +2G 并永久继承其 15% 攻击（单次上限 +15）。",
   "isBridge": false,
   "unitId": "f4_reaperninemoons",
   "vfx": "pfx_void_scythe",
   "placeholder": false,
   "effects": [
    {
     "trigger": "上阵",
     "cond": "has_left",
     "action": "金币",
     "value": "2",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "上阵",
     "cond": "has_left",
     "action": "吞噬",
     "value": "0.15",
     "param": "15",
     "limit": ""
    }
   ],
   "note": "2026-11-30：转型为献祭产金卡，避免被吞噬剑客全面压制"
  },
  {
   "id": "u_sac_ashes",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "A",
   "shortName": "骨灰祭品",
   "name": "献祭 A · 骨灰祭品",
   "atk": 40,
   "cost": 5,
   "tag": "遗言",
   "short": "退场 全队+自身攻",
   "desc": "被吞噬或退场时，本回合全队每次出手获得它的全部攻击。",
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
   "note": ""
  },
  {
   "id": "u_sac_necro",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "A",
   "shortName": "死灵术士",
   "name": "献祭 A · 死灵术士",
   "atk": 34,
   "cost": 5,
   "tag": "退场转化",
   "short": "每退场 +28攻",
   "desc": "本波每有 1 名队员退场，出手 +28 攻击。",
   "isBridge": false,
   "unitId": "f4_shadowdancer",
   "vfx": "pfx_spawn_portal",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "wave_exhaust>0",
     "action": "加攻",
     "value": "wave_exhaust*28",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_sac_glutton",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "S",
   "shortName": "饕餮",
   "name": "献祭 S · 饕餮",
   "atk": 36,
   "cost": 5,
   "tag": "吞噬",
   "short": "吞左 继承35%",
   "desc": "上阵时吞掉左侧队友，永久继承其 35% 攻击（单次上限 +30），本次伤害 ×1.5。",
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
     "action": "吞噬",
     "value": "0.35",
     "param": "30",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "手.吞噬>0",
     "action": "倍率",
     "value": "1.5",
     "param": "",
     "limit": ""
    }
   ],
   "note": "2026-11-30：由 70% 无上限降为 35%（单次上限 +30）防 16 战互吞失控"
  },
  {
   "id": "u_sac_lich",
   "kind": "shop",
   "enabled": true,
   "theme": "summon",
   "tier": "SSS",
   "shortName": "巫妖王",
   "name": "献祭 SSS · 巫妖王",
   "atk": 44,
   "cost": 7,
   "tag": "退场/终结",
   "short": "每退场 全队×1.25",
   "desc": "在场或在手时，本波每有 1 名队员退场，全队伤害 ×1.25（叠乘）。",
   "isBridge": false,
   "unitId": "f4_blacksolus",
   "vfx": "pfx_hex_sigil",
   "placeholder": false,
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "wave_exhaust>0",
     "action": "倍率",
     "value": "1.25^wave_exhaust",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "wave_exhaust>0",
     "action": "倍率",
     "value": "1.25^wave_exhaust",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_bld_berserker",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "B",
   "shortName": "狂战士",
   "name": "燃血 B · 狂战士",
   "atk": 44,
   "cost": 4,
   "tag": "燃血",
   "short": "扣5血 +30攻",
   "desc": "出手扣小队 5 血（至少留 1 血），本次 +30 攻击。",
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
     "cond": "",
     "action": "加攻",
     "value": "30",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_bld_medic",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "B",
   "shortName": "战地医师",
   "name": "燃血 B · 战地医师",
   "atk": 24,
   "cost": 4,
   "tag": "回复",
   "short": "回8血 留手回5",
   "desc": "出手回复 8 血；留在手牌时，每回合结束回复 5 血。",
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
   "note": ""
  },
  {
   "id": "u_bld_cutthroat",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "B",
   "shortName": "割喉者",
   "name": "燃血 B · 割喉者",
   "atk": 38,
   "cost": 4,
   "tag": "残血",
   "short": "残血 ×1.6",
   "desc": "小队血量 ≤50% 时，本次伤害 ×1.6。",
   "isBridge": false,
   "unitId": "neutral_mechaz0rhelm",
   "vfx": "pfx_blood_claws",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "hp_pct<=0.5",
     "action": "倍率",
     "value": "1.6",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_bld_painbound",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "A",
   "shortName": "痛缚者",
   "name": "燃血 A · 痛缚者",
   "atk": 36,
   "cost": 5,
   "tag": "燃血/养成",
   "short": "掉血永久 +5攻",
   "desc": "在场或在手时，小队每次掉血（含自扣与挨打），自身永久 +5 攻击。",
   "isBridge": false,
   "unitId": "f4_siren",
   "vfx": "pfx_blood_smite",
   "placeholder": false,
   "effects": [
    {
     "trigger": "掉血",
     "cond": "in_hand || slot>0",
     "action": "成长",
     "value": "5",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_bld_pact",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "A",
   "shortName": "血契术士",
   "name": "燃血 A · 血契术士",
   "atk": 32,
   "cost": 5,
   "tag": "燃血/辅助",
   "short": "扣6血 右侧×1.7",
   "desc": "出手扣小队 6 血；紧邻右侧的队友本次伤害 ×1.7。",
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
     "value": "1.7",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_bld_count",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "S",
   "shortName": "血族伯爵",
   "name": "燃血 S · 血族伯爵",
   "atk": 46,
   "cost": 5,
   "tag": "吸血/残血",
   "short": "吸血 残血×2.0",
   "desc": "血量 ≤60% 时本次伤害 ×2.0；命中后回复 8 + 本次伤害 3% 的血（最多 18）。",
   "isBridge": false,
   "unitId": "neutral_hollowgrovekeeper",
   "vfx": "pfx_blood_drain",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "hp_pct<=0.6",
     "action": "倍率",
     "value": "2",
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
   "note": ""
  },
  {
   "id": "u_bld_martyr",
   "kind": "shop",
   "enabled": true,
   "theme": "blood",
   "tier": "SSS",
   "shortName": "殉道者",
   "name": "燃血 SSS · 殉道者",
   "atk": 50,
   "cost": 7,
   "tag": "燃血/终结",
   "short": "扣血 全队按损血增伤",
   "desc": "出手扣小队 12 血。在场或在手时，小队每损失 1% 血量，全队伤害 +1.5%。",
   "isBridge": false,
   "unitId": "f4_tier2general",
   "vfx": "pfx_blood_smite",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "扣血",
     "value": "12",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "lost_pct>0",
     "action": "倍率",
     "value": "1+lost_pct*0.015",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "lost_pct>0",
     "action": "倍率",
     "value": "1+lost_pct*0.015",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_dic_cardsharp",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "B",
   "shortName": "魔术师",
   "name": "奇运 B · 魔术师",
   "atk": 36,
   "cost": 4,
   "tag": "抛币",
   "short": "抛币 +3G/+25攻",
   "desc": "出手抛硬币：正面 +3G，反面本次 +25 攻击。",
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
     "action": "金币",
     "value": "3",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "!win",
     "action": "加攻",
     "value": "25",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_dic_luckycat",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "B",
   "shortName": "招财猫",
   "name": "奇运 B · 招财猫",
   "atk": 22,
   "cost": 4,
   "tag": "抛币/留手",
   "short": "留手抛币 +3G",
   "desc": "留在手牌时，每回合结束抛硬币，正面 +3G。",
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
     "value": "3",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_dic_roulette",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "B",
   "shortName": "占星骰士",
   "name": "奇运 B · 占星骰士",
   "atk": 40,
   "cost": 4,
   "tag": "掷骰",
   "short": "掷骰 +点数×12攻",
   "desc": "出手掷骰，本次 + 点数×12 攻击。",
   "isBridge": false,
   "unitId": "neutral_mercarcanelimiter",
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
     "cond": "",
     "action": "加攻",
     "value": "roll*12",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_dic_highroller",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "A",
   "shortName": "挥金剑豪",
   "name": "奇运 A · 挥金剑豪",
   "atk": 38,
   "cost": 5,
   "tag": "耗金",
   "short": "花3G 正面×3",
   "desc": "持有 ≥3G 时出手自动花 3G 抛硬币：正面本次伤害 ×3 并返还 6G。钱不够则普通出手。",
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
   "note": ""
  },
  {
   "id": "u_dic_oracle",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "A",
   "shortName": "占卜师",
   "name": "奇运 A · 占卜师",
   "atk": 30,
   "cost": 5,
   "tag": "奇运/养成",
   "short": "每次正面 +6攻",
   "desc": "在场或在手时，每次幸运正面，自身永久 +6 攻击。",
   "isBridge": false,
   "unitId": "f2_mage4winds",
   "vfx": "pfx_collect_burst",
   "placeholder": false,
   "effects": [
    {
     "trigger": "奇运",
     "cond": "win && (in_hand || slot>0)",
     "action": "成长",
     "value": "6",
     "param": "自身",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_dic_jester",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "S",
   "shortName": "弄臣",
   "name": "奇运 S · 弄臣",
   "atk": 40,
   "cost": 5,
   "tag": "连抛",
   "short": "连抛 每正面×1.5",
   "desc": "出手连续抛硬币直到反面（最多 4 次），每次正面本次伤害 ×1.5。",
   "isBridge": false,
   "unitId": "neutral_mechaz0rsuper",
   "vfx": "pfx_star_fall",
   "placeholder": false,
   "effects": [
    {
     "trigger": "自身出手",
     "cond": "",
     "action": "连抛",
     "value": "4",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "last>0",
     "action": "倍率",
     "value": "1.5^last",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "u_dic_wheel",
   "kind": "shop",
   "enabled": true,
   "theme": "dice",
   "tier": "SSS",
   "shortName": "命运之轮",
   "name": "奇运 SSS · 命运之轮",
   "atk": 44,
   "cost": 7,
   "tag": "奇运/终结",
   "short": "正面率+15% 正面加攻",
   "desc": "在场或在手时，幸运正面率 +15%；每次正面本回合全队 +15 攻击。",
   "isBridge": false,
   "unitId": "neutral_chaoselemental",
   "vfx": "pfx_royal_crit",
   "placeholder": false,
   "effects": [
    {
     "trigger": "常驻",
     "cond": "in_hand || slot>0",
     "action": "修正",
     "value": "0.15",
     "param": "幸运概率",
     "limit": ""
    },
    {
     "trigger": "奇运",
     "cond": "win && (in_hand || slot>0)",
     "action": "计数",
     "value": "15",
     "param": "回合.命运",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "回合.命运>0",
     "action": "加攻",
     "value": "回合.命运",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "自身出手",
     "cond": "回合.命运>0",
     "action": "加攻",
     "value": "回合.命运",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  }
 ],
 "relics": [
  {
   "id": "r_spend_scale",
   "enabled": true,
   "theme": "core",
   "tier": "B",
   "shortName": "消费加攻",
   "name": "通用 B · 消费加攻",
   "cost": 4,
   "cat": "scale",
   "short": "花5G+4攻",
   "desc": "商店每花 5G，全队每次出手整局永久 +4 攻击。",
   "status": "当前 +{攻} 攻",
   "init": {},
   "isBridge": false,
   "icon": "icon-d7fb4a7519b997571b4ff455",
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
   "shortName": "重触发成长",
   "name": "通用 S · 重触发成长",
   "cost": 6,
   "cat": "scale",
   "short": "再动+0.08×",
   "desc": "每次触发【再动/补刀】，全队永久 +0.08× 伤害倍率（上限 +2.0×）。",
   "status": "当前 ×{1+min(2,倍)}",
   "init": {},
   "isBridge": false,
   "icon": "icon-20f207666182d15e5dafa811",
   "vfx": "fx_f2_twilightreiki",
   "effects": [
    {
     "trigger": "再动",
     "cond": "",
     "action": "计数",
     "value": "0.08",
     "param": "倍",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "倍>0",
     "action": "倍率",
     "value": "1+min(2,倍)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "原：无上限"
  },
  {
   "id": "r_wave_scale",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "每波增倍",
   "name": "通用 A · 每波增倍",
   "cost": 5,
   "cat": "scale",
   "short": "每波+0.25×",
   "desc": "每通过 1 波，全队伤害倍率永久 +0.25×（初始 ×1.25）。",
   "status": "当前 ×{1+倍}",
   "init": {
    "倍": 0.25
   },
   "isBridge": false,
   "icon": "icon-869de204d8fbc7464e607644",
   "vfx": "fx_f1_holyimmolation",
   "effects": [
    {
     "trigger": "过波",
     "cond": "",
     "action": "计数",
     "value": "0.25",
     "param": "倍",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "",
     "action": "倍率",
     "value": "1+倍",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_first_encore",
   "enabled": true,
   "theme": "core",
   "tier": "S",
   "shortName": "1号位再动",
   "name": "通用 S · 1号位再动",
   "cost": 6,
   "cat": "retrig",
   "short": "1号位+1动",
   "desc": "1 号位队员每手额外再出手 1 次。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-c4f8e5f2138f76ed2cd8b08a",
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
   "note": ""
  },
  {
   "id": "r_loop_ring",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "3号回1号",
   "name": "通用 SSS · 3号回1号",
   "cost": 7,
   "cat": "rule",
   "short": "满阵回环追击",
   "desc": "主循环行动完后，若 1、3 号位都有人，1 号位再出手 1 次；若 2 号位也有人，2 号位也再出手 1 次。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-ef0dad030257d6d8ae167153",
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
   "theme": "core",
   "tier": "S",
   "shortName": "弃牌补打",
   "name": "通用 S · 弃牌补打",
   "cost": 6,
   "cat": "rule",
   "short": "弃牌补打",
   "desc": "每回合首个被换牌弃掉的队员，本手结束后免费追打 1 次。",
   "status": "",
   "init": {},
   "isBridge": true,
   "icon": "icon-585d48d205e145d530bfa722",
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
   "note": ""
  },
  {
   "id": "r_copy_right",
   "enabled": true,
   "theme": "core",
   "tier": "SSS",
   "shortName": "复制右侧",
   "name": "通用 SSS · 复制右侧",
   "cost": 7,
   "cat": "rule",
   "short": "复制右侧",
   "desc": "复制右侧相邻秘宝在出手计算时提供的加攻与伤害倍率。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-f4767c4065ec5a27484f02e6",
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
   "shortName": "持币加攻",
   "name": "通用 B · 持币加攻",
   "cost": 4,
   "cat": "econ",
   "short": "每G+4攻(限100)",
   "desc": "每持有 1G，每次攻击 +4 攻击（上限 +100）。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-8fe3811fcb33e8c9981eb990",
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
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "空位赏金",
   "name": "通用 A · 空位赏金",
   "cost": 5,
   "cat": "econ",
   "short": "空位+2G×1.35",
   "desc": "本手每空 1 个出战位，全队伤害 ×1.35；主循环行动完后每空 1 位获得 +2G。",
   "status": "",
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
     "value": "empty*2",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_combo_mult",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "连星",
   "name": "通用 A · 连星",
   "cost": 5,
   "cat": "mult",
   "short": "5段起递增",
   "desc": "本手第 5 次出手起，每次伤害额外 +20%，逐段递增（第 5 段 ×1.2，第 8 段 ×1.8）。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-630102b7729df69f550f894b",
   "vfx": "fx_f1_decimate",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "hit>=5",
     "action": "倍率",
     "value": "1+(hit-4)*0.2",
     "param": "",
     "limit": ""
    }
   ],
   "note": "原：5段后固定×2.0"
  },
  {
   "id": "r_vuln_mult",
   "enabled": true,
   "theme": "core",
   "tier": "A",
   "shortName": "易伤×1.6",
   "name": "通用 A · 易伤×1.6",
   "cost": 5,
   "cat": "mult",
   "short": "易伤/眩晕×1.6",
   "desc": "Boss 处于【易伤】或【眩晕】时，全队伤害 ×1.6。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-2b424f37a740631cf0edce16",
   "vfx": "fx_f4_doom",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "vuln || stunned",
     "action": "倍率",
     "value": "1.6",
     "param": "",
     "limit": ""
    }
   ],
   "note": "原 ×1.8；易伤本身已 ×1.4"
  },
  {
   "id": "r_finisher_mask",
   "enabled": true,
   "theme": "core",
   "tier": "S",
   "shortName": "压轴面具",
   "name": "通用 S · 压轴面具",
   "cost": 6,
   "cat": "mult",
   "short": "3号按连击增伤",
   "desc": "3 号位出手时，本手每已出手 1 次，伤害 +20%。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-986e4d34be4a385a6ee3b4b6",
   "vfx": "fxExplosionBigWhiteHot",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "striker==3",
     "action": "倍率",
     "value": "1+(hit-1)*0.2",
     "param": "",
     "limit": ""
    }
   ],
   "note": "原：3号位固定×2.2，与位置升级重叠且无脑"
  },
  {
   "id": "r_disc_extra",
   "enabled": true,
   "theme": "discard",
   "tier": "B",
   "shortName": "换牌+2次",
   "name": "换牌 B · 换牌+2次",
   "cost": 4,
   "cat": "rule",
   "short": "换牌+2次",
   "desc": "每波换牌次数上限 +2。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-0fb84a38631da949be569ce5",
   "vfx": "fx_f2_teleportsmoke",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "2",
     "param": "换牌次数",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_disc_scale",
   "enabled": true,
   "theme": "discard",
   "tier": "A",
   "shortName": "弃牌加攻",
   "name": "换牌 A · 弃牌加攻",
   "cost": 5,
   "cat": "scale",
   "short": "每弃+3攻",
   "desc": "换牌每弃掉 1 张牌，全队出手与飞刀整局永久 +3 攻击。",
   "status": "当前 +{攻} 攻",
   "init": {},
   "isBridge": false,
   "icon": "icon-087055c7861fe605a3ef8e73",
   "vfx": "fxImpactBigOrange",
   "effects": [
    {
     "trigger": "换牌",
     "cond": "",
     "action": "计数",
     "value": "3",
     "param": "攻",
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
   "id": "r_disc_vuln",
   "enabled": true,
   "theme": "discard",
   "tier": "A",
   "shortName": "换牌破甲",
   "name": "换牌 A · 换牌破甲",
   "cost": 5,
   "cat": "rule",
   "short": "换牌易伤",
   "desc": "每次换牌给 Boss 挂【易伤】；本回合每弃 1 张，1 号位伤害 +25%。",
   "status": "",
   "init": {},
   "isBridge": true,
   "icon": "icon-454ae99b6edbe3ab5e7f1a4c",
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
     "trigger": "换牌动作",
     "cond": "",
     "action": "计数",
     "value": "cards",
     "param": "回合.破甲",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "striker==1 && !knife && 回合.破甲>0",
     "action": "倍率",
     "value": "1+回合.破甲*0.25",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_disc_double",
   "enabled": true,
   "theme": "discard",
   "tier": "SSS",
   "shortName": "弃牌再触发",
   "name": "换牌 SSS · 弃牌再触发",
   "cost": 7,
   "cat": "retrig",
   "short": "弃牌×2次",
   "desc": "队员自身的换牌弃置技能与【弃策印】，额外再触发 1 次。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-07e4557e022e78a2dde68434",
   "vfx": "fx_crossslash",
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
   "note": ""
  },
  {
   "id": "r_disc_mult",
   "enabled": true,
   "theme": "discard",
   "tier": "S",
   "shortName": "换牌节拍",
   "name": "换牌 S · 换牌节拍",
   "cost": 6,
   "cat": "mult",
   "short": "每弃1张+20%",
   "desc": "本回合每弃掉 1 张牌，全队伤害 +20%（最多 +100%）。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-968b90f1c0f9a182b5f103f8",
   "vfx": "fx_f4_shadownova",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "round_discards>0",
     "action": "倍率",
     "value": "1+min(1,round_discards*0.2)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "原：换过牌就×1.85"
  },
  {
   "id": "r_shd_keep",
   "enabled": true,
   "theme": "shield",
   "tier": "A",
   "shortName": "留盾60%",
   "name": "盾反 A · 留盾60%",
   "cost": 5,
   "cat": "rule",
   "short": "留盾60%",
   "desc": "回合结束时，剩余护盾保留 60% 到下回合。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-01cd7f904e07647a3ea00e54",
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
   "note": ""
  },
  {
   "id": "r_shd_crown",
   "enabled": true,
   "theme": "shield",
   "tier": "SSS",
   "shortName": "荆棘盾击",
   "name": "盾反 SSS · 荆棘盾击",
   "cost": 7,
   "cat": "rule",
   "short": "盾击",
   "desc": "回合初无盾则 +12 护盾；有盾时，每次出手或换牌追加等于当前护盾值的伤害。",
   "status": "",
   "init": {},
   "isBridge": true,
   "icon": "icon-5b259d77f8eb2a13a3e620fb",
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
     "trigger": "任意命中",
     "cond": "shield>0 && !knife",
     "action": "伤害",
     "value": "shield",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "换牌动作",
     "cond": "shield>0",
     "action": "伤害",
     "value": "shield",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_shd_scale",
   "enabled": true,
   "theme": "shield",
   "tier": "B",
   "shortName": "获盾加攻",
   "name": "盾反 B · 获盾加攻",
   "cost": 4,
   "cat": "scale",
   "short": "获盾+2攻",
   "desc": "战斗中每次获得护盾，全队出手整局永久 +2 攻击。",
   "status": "当前 +{攻} 攻",
   "init": {},
   "isBridge": false,
   "icon": "icon-a0b7aea084dc9ed413b1abd6",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "获得护盾",
     "cond": "",
     "action": "计数",
     "value": "2",
     "param": "攻",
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
   "id": "r_shd_revenge",
   "enabled": true,
   "theme": "shield",
   "tier": "S",
   "shortName": "受击×4反震",
   "name": "盾反 S · 受击×4反震",
   "cost": 6,
   "cat": "rule",
   "short": "受击×4反震",
   "desc": "Boss 攻击我方时，将本次总伤害（含护盾抵挡）×4 反弹给 Boss。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-65d2a30cf05526f44e8a96c1",
   "vfx": "fxExplosionBigBall_MetalSlug",
   "effects": [
    {
     "trigger": "受击",
     "cond": "hp>0",
     "action": "伤害",
     "value": "dmg*4",
     "param": "不破招",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_shd_mult",
   "enabled": true,
   "theme": "shield",
   "tier": "S",
   "shortName": "圣盾共鸣",
   "name": "盾反 S · 圣盾共鸣",
   "cost": 6,
   "cat": "mult",
   "short": "每20盾+20%",
   "desc": "小队每有 20 点护盾，全队伤害 +20%（最多 +100%）。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-2780f621fa193b285c5582db",
   "vfx": "fx_f1_holyimmolation",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "shield>=20",
     "action": "倍率",
     "value": "1+min(1,floor(shield/20)*0.2)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "原：≥40盾×2.0"
  },
  {
   "id": "r_poi_furnace",
   "enabled": true,
   "theme": "poison",
   "tier": "SSS",
   "shortName": "毒伤炼金",
   "name": "剧毒 SSS · 毒伤炼金",
   "cost": 7,
   "cat": "econ",
   "short": "毒产金养牌",
   "desc": "回合末剧毒每扣 80 血，+1G 且手牌永久 +5 攻（单次最多 +40 攻）。",
   "status": "",
   "init": {},
   "requiresSource": "poison",
   "isBridge": true,
   "icon": "icon-130319687a750ebf796effdf",
   "vfx": "fx_flamesphere",
   "effects": [
    {
     "trigger": "毒结算",
     "cond": "tick>=80",
     "action": "金币",
     "value": "floor(tick/80)",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "毒结算",
     "cond": "tick>=80",
     "action": "成长",
     "value": "min(40,floor(tick/80)*5)",
     "param": "手牌",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_poi_keep",
   "enabled": true,
   "theme": "poison",
   "tier": "S",
   "shortName": "毒不衰减",
   "name": "剧毒 S · 毒不衰减",
   "cost": 6,
   "cat": "rule",
   "short": "毒不衰减",
   "desc": "回合末【剧毒】扣血后层数不再衰减。",
   "status": "",
   "init": {},
   "requiresSource": "poison",
   "isBridge": false,
   "icon": "icon-16f0f826e0e3c127a6048f4f",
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
   "note": ""
  },
  {
   "id": "r_poi_scale",
   "enabled": true,
   "theme": "poison",
   "tier": "B",
   "shortName": "单层毒伤+1",
   "name": "剧毒 B · 单层毒伤+1",
   "cost": 4,
   "cat": "scale",
   "short": "单层毒+1",
   "desc": "本波每施加 1 次【剧毒】，每层毒伤 +1（基础 10/层，过波清零）。",
   "status": "单层毒 +{波.层伤}",
   "init": {},
   "requiresSource": "poison",
   "isBridge": false,
   "icon": "icon-f6b708bf78dd83f0fde50df3",
   "vfx": "fxImpactGreenBig",
   "effects": [
    {
     "trigger": "施毒",
     "cond": "",
     "action": "计数",
     "value": "1",
     "param": "波.层伤",
     "limit": ""
    },
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "波.层伤",
     "param": "单层毒伤",
     "limit": ""
    }
   ],
   "note": "原：永久累积不清零，后期失控"
  },
  {
   "id": "r_poi_spread",
   "enabled": true,
   "theme": "poison",
   "tier": "A",
   "shortName": "命中+4毒",
   "name": "剧毒 A · 命中+4毒",
   "cost": 5,
   "cat": "rule",
   "short": "命中+4毒",
   "desc": "任意队员命中中毒 Boss 时，额外 +4 层【剧毒】。",
   "status": "",
   "init": {},
   "requiresSource": "poison",
   "isBridge": true,
   "icon": "icon-d5a1e331f520b2358d8639e9",
   "vfx": "fx_f4_voidpulse",
   "effects": [
    {
     "trigger": "任意命中",
     "cond": "poison>0",
     "action": "挂毒",
     "value": "4",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_poi_mult",
   "enabled": true,
   "theme": "poison",
   "tier": "S",
   "shortName": "蚀心",
   "name": "剧毒 S · 蚀心",
   "cost": 6,
   "cat": "mult",
   "short": "每10毒+15%",
   "desc": "Boss 每有 10 层剧毒，全队直伤与毒伤 +15%（最多 +90%）。",
   "status": "",
   "init": {},
   "requiresSource": "poison",
   "isBridge": false,
   "icon": "icon-2f4c06bd94dbd4cff67c8997",
   "vfx": "fx_f4_doom",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "poison>=10",
     "action": "倍率",
     "value": "1+min(0.9,floor(poison/10)*0.15)",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "常驻",
     "cond": "poison>=10",
     "action": "修正",
     "value": "1+min(0.9,floor(poison/10)*0.15)",
     "param": "毒伤倍率",
     "limit": ""
    }
   ],
   "note": "原：≥15毒×1.9"
  },
  {
   "id": "r_frz_scale",
   "enabled": true,
   "theme": "frost",
   "tier": "B",
   "shortName": "叠冰加攻",
   "name": "极寒 B · 叠冰加攻",
   "cost": 4,
   "cat": "scale",
   "short": "叠冰+2攻",
   "desc": "每给 Boss 施加 1 次【冰霜】，全队出手整局永久 +2 攻击。",
   "status": "当前 +{攻} 攻",
   "init": {},
   "requiresSource": "frost",
   "isBridge": false,
   "icon": "icon-c859b77ca06b34684765a733",
   "vfx": "fxImpactBlueBig",
   "effects": [
    {
     "trigger": "叠冰",
     "cond": "",
     "action": "计数",
     "value": "2",
     "param": "攻",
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
   "id": "r_frz_keep",
   "enabled": true,
   "theme": "frost",
   "tier": "A",
   "shortName": "冰霜永驻",
   "name": "极寒 A · 冰霜永驻",
   "cost": 5,
   "cat": "rule",
   "short": "冰霜不衰减",
   "desc": "回合末 Boss 的【冰霜】不再衰减，100% 保留到下回合。",
   "status": "",
   "init": {},
   "requiresSource": "frost",
   "isBridge": false,
   "icon": "icon-a0b7aea084dc9ed413b1abd6",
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
   "note": ""
  },
  {
   "id": "r_frz_retrig",
   "enabled": true,
   "theme": "frost",
   "tier": "S",
   "shortName": "寒气共振",
   "name": "极寒 S · 寒气共振",
   "cost": 6,
   "cat": "rule",
   "short": "再动叠冰",
   "desc": "Boss 有 ≥6 层冰霜时，每次再动/补刀额外 +2 冰霜且伤害 ×1.35。",
   "status": "",
   "init": {},
   "requiresSource": "frost",
   "isBridge": true,
   "icon": "icon-8fcb2f113aa91ce213cb7015",
   "vfx": "fx_f6_cryogenesis",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "retrig && frost>=6",
     "action": "倍率",
     "value": "1.35",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意命中",
     "cond": "retrig && frost>=6",
     "action": "叠冰",
     "value": "2",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_frz_mult",
   "enabled": true,
   "theme": "frost",
   "tier": "S",
   "shortName": "碎冰共振",
   "name": "极寒 S · 碎冰共振",
   "cost": 6,
   "cat": "mult",
   "short": "每层冰+8%",
   "desc": "Boss 每层冰霜使全队伤害 +8%；冻结时再 ×1.25。",
   "status": "",
   "init": {},
   "requiresSource": "frost",
   "isBridge": false,
   "icon": "icon-16f0f826e0e3c127a6048f4f",
   "vfx": "fx_f6_winterswake",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "frost>0",
     "action": "倍率",
     "value": "1+frost*0.08",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "frozen",
     "action": "倍率",
     "value": "1.25",
     "param": "",
     "limit": ""
    }
   ],
   "note": "原：≥8冰或冻结×2.0"
  },
  {
   "id": "r_frz_nova",
   "enabled": true,
   "theme": "frost",
   "tier": "SSS",
   "shortName": "极冬新星",
   "name": "极寒 SSS · 极冬新星",
   "cost": 7,
   "cat": "rule",
   "short": "冻结12%真伤",
   "desc": "Boss 叠满 10 层冻结时，立刻造成其最大血量 12% 的真伤（每波限 1 次）。",
   "status": "",
   "init": {},
   "requiresSource": "frost",
   "isBridge": false,
   "icon": "icon-0ad5146b7e8c79631e4322e4",
   "vfx": "fxExplosionMediumIcyWhite",
   "effects": [
    {
     "trigger": "冻结",
     "cond": "",
     "action": "伤害",
     "value": "boss_max_hp*0.12",
     "param": "真伤",
     "limit": "每波1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_hnd_scale",
   "enabled": true,
   "theme": "hand",
   "tier": "B",
   "shortName": "留手成长",
   "name": "留手 B · 留手成长",
   "cost": 4,
   "cat": "scale",
   "short": "每留+2攻",
   "desc": "回合结束时，每剩 1 张手牌，全队出手整局永久 +2 攻击（每回合最多 +6）。",
   "status": "当前 +{攻} 攻",
   "init": {},
   "isBridge": false,
   "icon": "icon-0685b892212ffb8a15890e08",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "手末",
     "cond": "hand>0",
     "action": "计数",
     "value": "min(6,hand*2)",
     "param": "攻",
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
   "id": "r_hnd_steel",
   "enabled": true,
   "theme": "hand",
   "tier": "A",
   "shortName": "全员钢牌",
   "name": "留手 A · 全员钢牌",
   "cost": 5,
   "cat": "mult",
   "short": "每留+15%伤",
   "desc": "本手每留 1 张未出战手牌，全队伤害 +15%。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-01cd7f904e07647a3ea00e54",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "hand>0",
     "action": "倍率",
     "value": "1+hand*0.15",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_hnd_bridge",
   "enabled": true,
   "theme": "hand",
   "tier": "S",
   "shortName": "手牌共享",
   "name": "留手 S · 手牌共享",
   "cost": 6,
   "cat": "rule",
   "short": "最左攻→1号",
   "desc": "未出战手牌最左侧队员的 50% 攻击，叠加到 1 号位每次出手上。",
   "status": "",
   "init": {},
   "isBridge": true,
   "icon": "icon-a25e63a0ce8d432d9024b951",
   "vfx": "fx_f1_holyimmolation",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "striker==1 && hand1_atk>0",
     "action": "加攻",
     "value": "round(hand1_atk*0.5)",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_hnd_grow",
   "enabled": true,
   "theme": "hand",
   "tier": "S",
   "shortName": "温酒养锋",
   "name": "留手 S · 温酒养锋",
   "cost": 6,
   "cat": "scale",
   "short": "留手全员+10攻",
   "desc": "回合结束时，所有未出战手牌永久 +10 攻击。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-8fe3811fcb33e8c9981eb990",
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
   "note": ""
  },
  {
   "id": "r_hnd_mult",
   "enabled": true,
   "theme": "hand",
   "tier": "SSS",
   "shortName": "满手×2.4",
   "name": "留手 SSS · 满手×2.4",
   "cost": 7,
   "cat": "mult",
   "short": "留≥4张×2.4",
   "desc": "本手留有 ≥4 张手牌（仅派 1~2 人）时，全队伤害 ×2.4。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-08578cf104b6ec7d82c8fd04",
   "vfx": "fxExplosionBigWhiteHot",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "hand>=4",
     "action": "倍率",
     "value": "2.4",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_sac_scale",
   "enabled": true,
   "theme": "summon",
   "tier": "B",
   "shortName": "祭品加攻",
   "name": "献祭 B · 祭品加攻",
   "cost": 4,
   "cat": "scale",
   "short": "每祭+8攻",
   "desc": "每有 1 名队员被吞噬或退场，全队出手整局永久 +8 攻击。",
   "status": "当前 +{攻} 攻",
   "init": {},
   "isBridge": false,
   "icon": "icon-1dde93f80d94cb80d0861041",
   "vfx": "fx_f4_shadownova",
   "effects": [
    {
     "trigger": "退场",
     "cond": "",
     "action": "计数",
     "value": "8",
     "param": "攻",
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
   "id": "r_sac_gold",
   "enabled": true,
   "theme": "summon",
   "tier": "A",
   "shortName": "血契产金",
   "name": "献祭 A · 血契产金",
   "cost": 5,
   "cat": "econ",
   "short": "退场+4G+20盾",
   "desc": "每有队员被吞噬或退场，立刻 +4G 且 +20 护盾。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-d7fb4a7519b997571b4ff455",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "退场",
     "cond": "",
     "action": "金币",
     "value": "4",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "退场",
     "cond": "",
     "action": "护盾",
     "value": "20",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_sac_bridge",
   "enabled": true,
   "theme": "summon",
   "tier": "S",
   "shortName": "替身秘偶",
   "name": "献祭 S · 替身秘偶",
   "cost": 6,
   "cat": "rule",
   "short": "首退不消失",
   "desc": "每波首个被吞噬或玻璃刃退场的队员，触发遗言后回到弃牌堆。",
   "status": "",
   "init": {},
   "isBridge": true,
   "icon": "icon-f4767c4065ec5a27484f02e6",
   "vfx": "fx_f2_teleportsmoke",
   "effects": [
    {
     "trigger": "退场",
     "cond": "",
     "action": "免退场",
     "value": "",
     "param": "",
     "limit": "每波1"
    }
   ],
   "note": ""
  },
  {
   "id": "r_sac_mult",
   "enabled": true,
   "theme": "summon",
   "tier": "S",
   "shortName": "献祭狂潮",
   "name": "献祭 S · 献祭狂潮",
   "cost": 6,
   "cat": "mult",
   "short": "每次献祭+30%",
   "desc": "本波每发生 1 次退场或召灵，全队伤害 +30%（最多 +150%）。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-2b424f37a740631cf0edce16",
   "vfx": "fx_f4_doom",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "wave_exhaust+summons>0",
     "action": "倍率",
     "value": "1+min(1.5,(wave_exhaust+summons)*0.3)",
     "param": "",
     "limit": ""
    }
   ],
   "note": "原：发生过就×2.2"
  },
  {
   "id": "r_sac_encore",
   "enabled": true,
   "theme": "summon",
   "tier": "SSS",
   "shortName": "亡魂再动",
   "name": "献祭 SSS · 亡魂再动",
   "cost": 7,
   "cat": "retrig",
   "short": "退场3号再动增伤",
   "desc": "本波已有队员退场时，3 号位每手额外再出手 1 次；本波每退场 1 人，3 号位伤害 +25%（最多 +100%）。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-ff9404191bfa84cb0d671b55",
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
     "action": "倍率",
     "value": "1+min(1,wave_exhaust*0.25)",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_bld_scale",
   "enabled": true,
   "theme": "blood",
   "tier": "B",
   "shortName": "痛觉成长",
   "name": "燃血 B · 痛觉成长",
   "cost": 4,
   "cat": "scale",
   "short": "掉血+8攻",
   "desc": "战斗中每次掉血（含自扣与挨打），全队出手永久 +8 攻击。",
   "status": "当前 +{攻} 攻",
   "init": {},
   "isBridge": false,
   "icon": "icon-1dde93f80d94cb80d0861041",
   "vfx": "fxImpactBigOrange",
   "effects": [
    {
     "trigger": "掉血",
     "cond": "",
     "action": "计数",
     "value": "8",
     "param": "攻",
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
   "id": "r_bld_heal",
   "enabled": true,
   "theme": "blood",
   "tier": "A",
   "shortName": "血瓶续命",
   "name": "燃血 A · 血瓶续命",
   "cost": 5,
   "cat": "econ",
   "short": "4段回6血",
   "desc": "每第 4 次出手回复 6 血；血量 ≤50% 过波额外 +4G。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-8fe3811fcb33e8c9981eb990",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "hit%4==0",
     "action": "回血",
     "value": "6",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "过波",
     "cond": "hp_pct<=0.5",
     "action": "金币",
     "value": "4",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_bld_bridge",
   "enabled": true,
   "theme": "blood",
   "tier": "S",
   "shortName": "血怒重击",
   "name": "燃血 S · 血怒重击",
   "cost": 6,
   "cat": "retrig",
   "short": "残血1号再动×1.35",
   "desc": "小队血量 ≤60% 时，1 号位每手额外再出手 1 次，且 1 号位伤害 ×1.35。",
   "status": "",
   "init": {},
   "isBridge": true,
   "icon": "icon-c4f8e5f2138f76ed2cd8b08a",
   "vfx": "fx_slashfrenzy",
   "effects": [
    {
     "trigger": "出手次数",
     "cond": "act_slot==1 && hp_pct<=0.6",
     "action": "额外出手",
     "value": "1",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "striker==1 && hp_pct<=0.6",
     "action": "倍率",
     "value": "1.35",
     "param": "",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_bld_mult",
   "enabled": true,
   "theme": "blood",
   "tier": "S",
   "shortName": "背水",
   "name": "燃血 S · 背水",
   "cost": 6,
   "cat": "mult",
   "short": "每损10%血+15%",
   "desc": "小队每损失 10% 血量，全队伤害 +15%（剩 10% 血时 ×2.35）。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-986e4d34be4a385a6ee3b4b6",
   "vfx": "fx_f2_heavenseclipse",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "lost_pct>=10",
     "action": "倍率",
     "value": "1+floor(lost_pct/10)*0.15",
     "param": "",
     "limit": ""
    }
   ],
   "note": "原：≤50%血×2.3"
  },
  {
   "id": "r_bld_immortal",
   "enabled": true,
   "theme": "blood",
   "tier": "SSS",
   "shortName": "不灭血契",
   "name": "燃血 SSS · 不灭血契",
   "cost": 7,
   "cat": "rule",
   "short": "免死锁1血×3",
   "desc": "每波首次受致命伤锁血 1 HP，触发后本波全队伤害 ×3.0。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-ef0dad030257d6d8ae167153",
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
   "note": ""
  },
  {
   "id": "r_dic_lucky",
   "enabled": true,
   "theme": "dice",
   "tier": "B",
   "shortName": "幸运四叶骰",
   "name": "奇运 B · 幸运四叶骰",
   "cost": 4,
   "cat": "rule",
   "short": "抛币75%·双骰取高",
   "desc": "抛币正面概率提升至 75%；掷骰改为掷两次取较高点数。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-0fb84a38631da949be569ce5",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "常驻",
     "cond": "",
     "action": "修正",
     "value": "0.25",
     "param": "幸运概率",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_dic_scale",
   "enabled": true,
   "theme": "dice",
   "tier": "A",
   "shortName": "幸运罗盘",
   "name": "奇运 A · 幸运罗盘",
   "cost": 5,
   "cat": "scale",
   "short": "每运+3攻",
   "desc": "每次触发抛币/掷骰判定（无论正反），全队出手整局永久 +3 攻击。",
   "status": "当前 +{攻} 攻",
   "init": {},
   "isBridge": false,
   "icon": "icon-d7fb4a7519b997571b4ff455",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "奇运",
     "cond": "",
     "action": "计数",
     "value": "3",
     "param": "攻",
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
   "id": "r_dic_bridge",
   "enabled": true,
   "theme": "dice",
   "tier": "S",
   "shortName": "幸运连弹",
   "name": "奇运 S · 幸运连弹",
   "cost": 6,
   "cat": "econ",
   "short": "正面+2G养牌",
   "desc": "抛币/掷骰判定为正面/高点时，+2G 并随机让 1 张手牌永久 +15 攻击。",
   "status": "",
   "init": {},
   "isBridge": true,
   "icon": "icon-20f207666182d15e5dafa811",
   "vfx": "fxBuffSimpleGold",
   "effects": [
    {
     "trigger": "奇运",
     "cond": "win",
     "action": "金币",
     "value": "2",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "奇运",
     "cond": "win",
     "action": "成长",
     "value": "15",
     "param": "随机手牌",
     "limit": ""
    }
   ],
   "note": ""
  },
  {
   "id": "r_dic_mult",
   "enabled": true,
   "theme": "dice",
   "tier": "S",
   "shortName": "命运硬币",
   "name": "奇运 S · 命运硬币",
   "cost": 6,
   "cat": "mult",
   "short": "出手抛币×2.2",
   "desc": "每次出手抛硬币，正面本次伤害 ×2.2（带【幸运四叶骰】正面率 75%）。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-968b90f1c0f9a182b5f103f8",
   "vfx": "fxExplosionBigWhiteHot",
   "effects": [
    {
     "trigger": "任意出手",
     "cond": "",
     "action": "抛币",
     "value": "",
     "param": "",
     "limit": ""
    },
    {
     "trigger": "任意出手",
     "cond": "win",
     "action": "倍率",
     "value": "2.2",
     "param": "",
     "limit": ""
    }
   ],
   "note": "原 ×2.5"
  },
  {
   "id": "r_dic_jackpot",
   "enabled": true,
   "theme": "dice",
   "tier": "SSS",
   "shortName": "鸿运当头",
   "name": "奇运 SSS · 鸿运当头",
   "cost": 7,
   "cat": "mult",
   "short": "2正面爆金×2.2",
   "desc": "本波累计 2 次幸运正面时，+6G 且本波后续伤害 ×2.2。",
   "status": "",
   "init": {},
   "isBridge": false,
   "icon": "icon-08578cf104b6ec7d82c8fd04",
   "vfx": "fx_f1_holyimmolation",
   "effects": [
    {
     "trigger": "奇运",
     "cond": "win && gamble_wins>=2 && 波.鸿运==0",
     "action": "金币",
     "value": "6",
     "param": "",
     "limit": ""
    },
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
   "note": ""
  }
 ]
};
