// 遊戲資料：屬性、武器、盾牌、護甲、怪物
// 所有數值集中於此，方便調整平衡。

const DMG = { slash: '斬', pierce: '刺', blunt: '鈍' };

const ATTRS = [
  { id: 'str', name: '力量', note: '負重上限、武器傷害、重武器需求' },
  { id: 'con', name: '體質', note: '生命值、耐力上限、少量耐力回復' },
  { id: 'agi', name: '敏捷', note: '閃避、先攻、命中' },
  { id: 'skl', name: '技巧', note: '命中、暴擊（找到護甲縫隙）' },
  { id: 'wil', name: '意志', note: '耐力上限、耐力回復' },
];
const ATTR_BASE = 8, ATTR_MIN = 5, ATTR_MAX = 16, ATTR_FREE = 10;

// 命中部位：w = 隨機命中權重，mult = 傷害倍率，aim = 瞄準時的命中修正
const LOCS = [
  { id: 'head',  name: '頭部', w: 10, mult: 1.5,  aim: -30 },
  { id: 'torso', name: '軀幹', w: 45, mult: 1.0,  aim: -5 },
  { id: 'arms',  name: '手臂', w: 25, mult: 0.8,  aim: -15 },
  { id: 'legs',  name: '腿部', w: 20, mult: 0.85, aim: -15 },
];

// 負重等級：負重比例 = 裝備總重 / 負重上限
// eva = 閃避倍率，sta = 耐力消耗倍率（也降低回復），init = 先攻修正
const LOAD_TIERS = [
  { max: 0.35, name: '輕裝', eva: 1.0,  sta: 1.0,  init: 0 },
  { max: 0.60, name: '中裝', eva: 0.75, sta: 1.15, init: -2 },
  { max: 0.85, name: '重裝', eva: 0.45, sta: 1.35, init: -4 },
  { max: 1.00, name: '極重', eva: 0.2,  sta: 1.6,  init: -6 },
  { max: 99,   name: '超載', eva: 0,    sta: 2.2,  init: -10 },
];

// 武器：weight 公斤；base 基礎傷害；傷害 = base + 重量 × 力量 × 0.25
// req 力量需求（每差 1 點：命中 -5、耐力消耗 +10%）
// critPen 暴擊時無視的護甲比例
const WEAPONS = {
  longsword:  { name: '長劍',     weight: 1.4, base: 8, type: 'slash',  hands: 1, req: 8,  acc: 5,   crit: 5,  critPen: 0.5, note: '均衡可靠，對無甲目標致命' },
  mace:       { name: '釘頭錘',   weight: 1.8, base: 6, type: 'blunt',  hands: 1, req: 9,  acc: 0,   crit: 0,  critPen: 0.5, note: '鈍擊穿透護甲，骨頭的剋星' },
  axe:        { name: '戰斧',     weight: 1.9, base: 8, type: 'slash',  hands: 1, req: 10, acc: -5,  crit: 8,  critPen: 0.5, note: '劈砍沉重，容易造成大量出血' },
  rondel:     { name: '穿甲短劍', weight: 0.5, base: 7, type: 'pierce', hands: 1, req: 5,  acc: 10,  crit: 15, critPen: 1.0, note: '輕快精準，暴擊時完全無視護甲' },
  greatsword: { name: '雙手巨劍', weight: 3.2, base: 9, type: 'slash',  hands: 2, req: 13, acc: 0,   crit: 5,  critPen: 0.5, note: '巨大威力，但極耗體力且無法持盾' },
  warhammer:  { name: '長柄戰錘', weight: 3.0, base: 7, type: 'blunt',  hands: 2, req: 12, acc: -5,  crit: 5,  critPen: 0.5, note: '專為擊碎板甲而生' },
};

// 盾牌：block 格擋率（防禦姿態再 +20）
const SHIELDS = {
  none:  { name: '無盾',   weight: 0,   block: 0 },
  round: { name: '圓木盾', weight: 3.0, block: 15 },
  kite:  { name: '鳶形盾', weight: 5.5, block: 25 },
};

// 護甲：prot = 對 斬/刺/鈍 的減傷；acc = 命中修正（視野受限）
const ARMOR = {
  head: {
    none:   { name: '無',       weight: 0,   prot: { slash: 0, pierce: 0, blunt: 0 } },
    cap:    { name: '皮帽',     weight: 0.8, prot: { slash: 2, pierce: 1, blunt: 2 } },
    coif:   { name: '鎖子頭巾', weight: 2.5, prot: { slash: 6, pierce: 3, blunt: 2 } },
    helm:   { name: '桶盔',     weight: 4.0, prot: { slash: 9, pierce: 7, blunt: 4 }, acc: -6 },
  },
  torso: {
    gambeson: { name: '棉甲',         weight: 3.0,  prot: { slash: 3,  pierce: 2, blunt: 3 } },
    mail:     { name: '鎖子甲＋棉甲', weight: 11.0, prot: { slash: 7,  pierce: 4, blunt: 4 } },
    plate:    { name: '板甲胸甲',     weight: 14.0, prot: { slash: 10, pierce: 8, blunt: 5 } },
  },
  arms: {
    none:  { name: '無',       weight: 0,   prot: { slash: 0, pierce: 0, blunt: 0 } },
    leath: { name: '皮護臂',   weight: 1.0, prot: { slash: 2, pierce: 1, blunt: 1 } },
    mail:  { name: '鎖甲袖',   weight: 3.0, prot: { slash: 6, pierce: 3, blunt: 2 } },
    plate: { name: '板甲臂鎧', weight: 4.5, prot: { slash: 9, pierce: 7, blunt: 4 } },
  },
  legs: {
    none:  { name: '無',       weight: 0,   prot: { slash: 0, pierce: 0, blunt: 0 } },
    leath: { name: '皮護腿',   weight: 1.5, prot: { slash: 2, pierce: 1, blunt: 1 } },
    mail:  { name: '鎖甲褲',   weight: 4.0, prot: { slash: 6, pierce: 3, blunt: 2 } },
    plate: { name: '板甲腿鎧', weight: 6.0, prot: { slash: 9, pierce: 7, blunt: 4 } },
  },
};

// 怪物。armor 用 ARMOR 的 id；hide = 天生皮甲（每個部位都加上）
// resist = 承受傷害倍率；traits: undead 不耗耐力、不流血、不暈眩；regen 每回合回血
const MONSTERS = {
  ghoul: {
    name: '食屍鬼', level: '易',
    desc: '佝僂的屍食者，指爪漆黑。牠沒有護甲，卻快得驚人，專咬護甲縫隙。',
    hint: '牠很難命中，但一擊就痛。輕裝與高技巧有利。',
    attrs: { str: 9, con: 7, agi: 15, skl: 10, wil: 6 },
    weapon: { name: '利爪', weight: 0.6, base: 8, type: 'slash', hands: 2, req: 0, acc: 5, crit: 12, critPen: 0.75, natural: true },
    shield: 'none', armor: {}, hide: null,
    traits: {}, ai: 'feral',
  },
  skeleton: {
    name: '骷髏衛兵', level: '中',
    desc: '仍在守著早已陷落的墓門。鏽蝕的鎖甲掛在肋骨上，空洞的眼窩不會疲倦。',
    hint: '刀刃從骨縫穿過，刺擊幾乎無效。帶上鈍器。',
    attrs: { str: 10, con: 9, agi: 9, skl: 11, wil: 10 },
    weapon: { name: '鏽蝕闊劍', weight: 1.5, base: 7, type: 'slash', hands: 1, req: 8, acc: 0, crit: 5, critPen: 0.5 },
    shield: 'round', armor: { torso: 'mail' }, hide: null,
    resist: { slash: 0.6, pierce: 0.35, blunt: 1.4 },
    traits: { undead: true }, ai: 'steady',
  },
  fallen: {
    name: '墮落騎士', level: '難',
    desc: '曾與你同誓的騎士，如今盔甲下只剩腐朽。他的巨劍仍記得每一個招式。',
    hint: '一身板甲，唯獨腿部只有鎖甲。瞄準弱點，或用鈍器硬砸。',
    attrs: { str: 13, con: 11, agi: 8, skl: 10, wil: 11 },
    weapon: 'greatsword',
    shield: 'none', armor: { head: 'helm', torso: 'plate', arms: 'plate', legs: 'mail' }, hide: null,
    traits: {}, ai: 'smart',
  },
  ogre: {
    name: '食人魔', level: '極難',
    desc: '洞穴深處的巨物，扛著整截樹幹。厚皮下的傷口會慢慢癒合。',
    hint: '牠笨拙但一棍就能打碎骨頭。重甲擋不住鈍擊，靈活點。',
    attrs: { str: 16, con: 13, agi: 6, skl: 4, wil: 8 },
    weapon: { name: '巨木棍棒', weight: 4.5, base: 3, type: 'blunt', hands: 2, req: 0, acc: -5, crit: 3, critPen: 0.5, natural: true },
    shield: 'none', armor: {}, hide: { slash: 2, pierce: 1, blunt: 0 },
    traits: { regen: 2, big: true }, ai: 'brute',
  },
};

const DEFAULT_BUILD = {
  attrs: { str: 11, con: 11, agi: 9, skl: 10, wil: 9 },
  eq: { weapon: 'longsword', shield: 'kite', head: 'coif', torso: 'mail', arms: 'mail', legs: 'mail' },
};
