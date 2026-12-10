// 遊戲資料：屬性、武器、盾牌、護甲、怪物
// 所有數值集中於此，方便調整平衡。

const DMG = { slash: '斬', pierce: '刺', blunt: '鈍' };

const ATTRS = [
  { id: 'str', name: '力量', note: '負重上限、武器傷害、重武器需求' },
  { id: 'con', name: '體質', note: '生命值、耐力上限、少量耐力回復' },
  { id: 'agi', name: '敏捷', note: '閃避、先攻、命中' },
  { id: 'skl', name: '技巧', note: '命中、暴擊（找到護甲縫隙）' },
  { id: 'wil', name: '意志', note: '理智上限、耐力上限、耐力回復' },
];
const ATTR_BASE = 8, ATTR_MIN = 5, ATTR_MAX = 16, ATTR_FREE = 10;

// 護甲欄位（整備畫面用）
const LOCS = [
  { id: 'head', name: '頭部' }, { id: 'torso', name: '軀幹' },
  { id: 'arms', name: '手臂' }, { id: 'legs', name: '腿部' },
];

// 身體部位：每個部位有自己的血量，打到 0 就斬斷或打碎。
// slot = 對應的護甲欄位；w = 隨機命中權重；aim = 指定此部位的命中修正
// body = 打在此部位時，有多少比例算進總生命；hp = 部位血量佔總生命的比例
const PARTS = [
  { id: 'head',  name: '頭部', slot: 'head',  w: 10, aim: -20, body: 1.0, hp: 0.45 },
  { id: 'torso', name: '軀幹', slot: 'torso', w: 40, aim: 0,   body: 1.0, hp: 0 },
  { id: 'armR',  name: '右臂', slot: 'arms',  w: 13, aim: -5, body: 0.5, hp: 0.25 },
  { id: 'armL',  name: '左臂', slot: 'arms',  w: 12, aim: -5, body: 0.5, hp: 0.25 },
  { id: 'legR',  name: '右腿', slot: 'legs',  w: 13, aim: -5, body: 0.5, hp: 0.3 },
  { id: 'legL',  name: '左腿', slot: 'legs',  w: 12, aim: -5, body: 0.5, hp: 0.3 },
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
  mace:       { name: '釘頭錘',   weight: 1.8, base: 8, type: 'blunt',  hands: 1, req: 9,  acc: 0,   crit: 0,  critPen: 0.5, note: '鈍擊穿透護甲，骨頭的剋星' },
  axe:        { name: '戰斧',     weight: 1.9, base: 8, type: 'slash',  hands: 1, req: 10, acc: -5,  crit: 8,  critPen: 0.5, note: '劈砍沉重，容易造成大量出血' },
  rondel:     { name: '穿甲短劍', weight: 0.5, base: 7, type: 'pierce', hands: 1, req: 5,  acc: 10,  crit: 15, critPen: 1.0, note: '輕快精準，暴擊時完全無視護甲' },
  greatsword: { name: '雙手巨劍', weight: 3.2, base: 9, type: 'slash',  hands: 2, req: 13, acc: 0,   crit: 5,  critPen: 0.5, note: '巨大威力，但極耗體力且無法持盾' },
  warhammer:  { name: '長柄戰錘', weight: 3.0, base: 7, type: 'blunt',  hands: 2, req: 12, acc: -5,  crit: 5,  critPen: 0.5, note: '專為擊碎板甲而生' },
  // 特殊武器：不能在開局選，要在地牢裡撿、或跟鐵匠買。sp 裡是特殊效果（寫在 engine.js）
  falchion:   { name: '彎刀',     weight: 1.6, base: 8, type: 'slash',  hands: 1, req: 9,  acc: 0,   crit: 8,  critPen: 0.5, rare: true, sp: { limb: 1.25 }, note: '彎刃專挑手腳：攻擊四肢傷害 +25%' },
  spear:      { name: '長矛',     weight: 2.4, base: 7, type: 'pierce', hands: 2, req: 10, acc: 5,   crit: 10, critPen: 0.75, rare: true, sp: { reach: 6 }, note: '長度就是防禦：閃避 +6，出手又準' },
  flail:      { name: '連枷',     weight: 2.3, base: 9, type: 'blunt',  hands: 1, req: 11, acc: -3,  crit: 5,  critPen: 0.5, rare: true, sp: { stun: 20, unblock: true }, note: '鏈球會繞過盾牌（格擋減半），暈眩機率 +20%' },
  halberd:    { name: '斧槍',     weight: 3.4, base: 8, type: 'slash', hands: 2, req: 13, acc: -5,  crit: 8,  critPen: 0.5, rare: true, sp: { reach: 3, limb: 1.1 }, note: '斧刃加槍尖：閃避 +3，攻擊四肢傷害 +10%' },
  blessed:    { name: '聖別長劍', weight: 1.5, base: 8, type: 'slash',  hands: 1, req: 9,  acc: 5,   crit: 5,  critPen: 0.5, rare: true, sp: { holy: 1.4 }, note: '在灰燼鎮的教堂祝聖過：對不死者與邪教徒傷害 +40%' },
  morningstar:{ name: '晨星錘',   weight: 2.0, base: 9, type: 'blunt',  hands: 1, req: 10, acc: -3,  crit: 5,  critPen: 0.5, rare: true, sp: { stun: 10 }, note: '鐵球上一圈尖刺：暈眩機率 +10%' },
  warpick:    { name: '戰鎬',     weight: 1.8, base: 8, type: 'pierce', hands: 1, req: 10, acc: 0,   crit: 8,  critPen: 1.0, rare: true, note: '尖嘴能鑿穿板甲：暴擊時完全無視護甲' },
  sabre:      { name: '騎兵軍刀', weight: 1.2, base: 7, type: 'slash',  hands: 1, req: 7,  acc: 10,  crit: 12, critPen: 0.5, rare: true, sp: { limb: 1.1 }, note: '又輕又快：命中高、暴擊高，砍手腳傷害 +10%' },
  bardiche:   { name: '長柄大刀', weight: 3.2, base: 9, type: 'slash',  hands: 2, req: 12, acc: -5,  crit: 8,  critPen: 0.5, rare: true, sp: { bleed: 35 }, note: '月牙形的大刀片：砍中時額外造成出血的機率 +35%' },
  headsman:   { name: '斬首劍',   weight: 3.6, base: 10, type: 'slash', hands: 2, req: 14, acc: -5,  crit: 10, critPen: 0.5, rare: true, sp: { head: 1.35 }, note: '劍尖是平的，只為了砍頭：攻擊頭部傷害 +35%' },
};

// 盾牌：block 格擋率（防禦姿態再 +20）
const SHIELDS = {
  none:  { name: '無盾',   weight: 0,   block: 0 },
  round: { name: '圓木盾', weight: 3.0, block: 15 },
  buckler: { name: '小圓盾', weight: 1.2, block: 10, look: 'round' },
  kite:  { name: '鳶形盾', weight: 5.5, block: 25 },
  tower: { name: '塔盾',   weight: 9.0, block: 34, look: 'kite' },
};

// 護甲：prot = 對 斬/刺/鈍 的減傷；acc = 命中修正（視野受限）
const ARMOR = {
  head: {
    none:   { name: '無',       weight: 0,   prot: { slash: 0, pierce: 0, blunt: 0 } },
    cap:    { name: '皮帽',     weight: 0.8, prot: { slash: 2, pierce: 1, blunt: 2 } },
    coif:   { name: '鎖子頭巾', weight: 2.5, prot: { slash: 6, pierce: 3, blunt: 2 } },
    sallet: { name: '輕盔',     weight: 3.0, prot: { slash: 7, pierce: 5, blunt: 3 }, acc: -2, look: 'helm' },
    hood:      { name: '獵人兜帽',   weight: 1.0, prot: { slash: 3, pierce: 2, blunt: 2 }, set: 'hunter', look: 'coif', tint: 'HUNT' },
    scalecoif: { name: '鱗片頭巾',   weight: 3.0, prot: { slash: 6, pierce: 4, blunt: 3 }, set: 'scale', look: 'coif', tint: 'BRONZE' },
    greathelm: { name: '聖殿大盔',   weight: 4.2, prot: { slash: 9, pierce: 7, blunt: 4 }, acc: -6, set: 'templar', look: 'helm', tint: 'BRIGHT' },
    blackhelm: { name: '黑鐵面盔',   weight: 4.8, prot: { slash: 10, pierce: 8, blunt: 5 }, acc: -7, set: 'blackiron', look: 'helm', tint: 'BLACK' },
    gothhelm:  { name: '哥德式頭盔', weight: 4.0, prot: { slash: 11, pierce: 9, blunt: 5 }, acc: -4, set: 'gothic', look: 'helm', tint: 'GOTH' },
    helm:   { name: '桶盔',     weight: 4.0, prot: { slash: 9, pierce: 7, blunt: 4 }, acc: -6 },
  },
  torso: {
    gambeson: { name: '棉甲',         weight: 3.0,  prot: { slash: 3,  pierce: 2, blunt: 3 } },
    brig:     { name: '鑲釘皮甲',     weight: 6.5,  prot: { slash: 5,  pierce: 4, blunt: 4 }, look: 'gambeson', tint: 'LEATHER' },
    huntjack:   { name: '硬皮甲',     weight: 4.5,  prot: { slash: 5,  pierce: 3, blunt: 3 }, set: 'hunter', look: 'gambeson', tint: 'HUNT' },
    scale:      { name: '鱗甲',       weight: 12.0, prot: { slash: 8,  pierce: 5, blunt: 5 }, set: 'scale', look: 'mail', tint: 'BRONZE', tab: 'BRONZE' },
    templar:    { name: '聖殿罩袍',   weight: 11.0, prot: { slash: 7,  pierce: 5, blunt: 4 }, set: 'templar', look: 'mail', tab: 'WHITE' },
    blackplate: { name: '黑鐵胸甲',   weight: 16.0, prot: { slash: 11, pierce: 9, blunt: 6 }, set: 'blackiron', look: 'plate', tint: 'BLACK' },
    gothplate:  { name: '哥德式胸甲', weight: 13.0, prot: { slash: 12, pierce: 10, blunt: 6 }, set: 'gothic', look: 'plate', tint: 'GOTH' },
    mail:     { name: '鎖子甲＋棉甲', weight: 11.0, prot: { slash: 7,  pierce: 4, blunt: 4 } },
    plate:    { name: '板甲胸甲',     weight: 14.0, prot: { slash: 10, pierce: 8, blunt: 5 } },
  },
  arms: {
    none:  { name: '無',       weight: 0,   prot: { slash: 0, pierce: 0, blunt: 0 } },
    leath: { name: '皮護臂',   weight: 1.0, prot: { slash: 2, pierce: 1, blunt: 1 } },
    mail:  { name: '鎖甲袖',   weight: 3.0, prot: { slash: 6, pierce: 3, blunt: 2 } },
    plate: { name: '板甲臂鎧', weight: 4.5, prot: { slash: 9, pierce: 7, blunt: 4 } },
    huntarm:    { name: '硬皮護臂',   weight: 1.2, prot: { slash: 3, pierce: 2, blunt: 2 }, set: 'hunter', look: 'leath', tint: 'HUNT' },
    scalearm:   { name: '鱗甲袖',     weight: 3.4, prot: { slash: 7, pierce: 4, blunt: 3 }, set: 'scale', look: 'mail', tint: 'BRONZE' },
    templararm: { name: '聖殿鎖甲袖', weight: 3.0, prot: { slash: 6, pierce: 4, blunt: 2 }, set: 'templar', look: 'mail' },
    blackarm:   { name: '黑鐵臂鎧',   weight: 5.2, prot: { slash: 10, pierce: 8, blunt: 5 }, set: 'blackiron', look: 'plate', tint: 'BLACK' },
    gotharm:    { name: '哥德式臂鎧', weight: 4.2, prot: { slash: 11, pierce: 9, blunt: 5 }, set: 'gothic', look: 'plate', tint: 'GOTH' },
  },
  legs: {
    none:  { name: '無',       weight: 0,   prot: { slash: 0, pierce: 0, blunt: 0 } },
    leath: { name: '皮護腿',   weight: 1.5, prot: { slash: 2, pierce: 1, blunt: 1 } },
    mail:  { name: '鎖甲褲',   weight: 4.0, prot: { slash: 6, pierce: 3, blunt: 2 } },
    plate: { name: '板甲腿鎧', weight: 6.0, prot: { slash: 9, pierce: 7, blunt: 4 } },
    huntleg:    { name: '硬皮護腿',   weight: 1.8, prot: { slash: 3, pierce: 2, blunt: 2 }, set: 'hunter', look: 'leath', tint: 'HUNT' },
    scaleleg:   { name: '鱗甲褲',     weight: 4.4, prot: { slash: 7, pierce: 4, blunt: 3 }, set: 'scale', look: 'mail', tint: 'BRONZE' },
    templarleg: { name: '聖殿鎖甲褲', weight: 4.0, prot: { slash: 6, pierce: 4, blunt: 2 }, set: 'templar', look: 'mail' },
    blackleg:   { name: '黑鐵腿鎧',   weight: 7.2, prot: { slash: 10, pierce: 8, blunt: 5 }, set: 'blackiron', look: 'plate', tint: 'BLACK' },
    gothleg:    { name: '哥德式腿鎧', weight: 5.6, prot: { slash: 11, pierce: 9, blunt: 5 }, set: 'gothic', look: 'plate', tint: 'GOTH' },
  },
};

// 怪物
// parts：覆寫部位名稱、血量比例（hp）、是否致命（vital，預設只有頭）
// attacks：每招綁定一個或多個部位（part），部位被斬斷或打碎就不能再用
//   w = AI 選用權重；target = 偏好攻擊的部位；fx = 附加效果
// terror = 照面時扣的理智；traits: undead 不耗耐力不流血、bones 骨頭（鈍擊直接打碎）、big 巨大
const MONSTERS = {
  ghoul: {
    name: '食屍鬼', level: '易', terror: 8,
    desc: '佝僂的屍食者，皮膚灰白發皺，嘴裂到耳根。牠沒有護甲，卻快得驚人。',
    hint: '兩隻爪子各是一次攻擊。砍掉牠的手，牠就只剩牙齒。',
    attrs: { str: 9, con: 8, agi: 13, skl: 10, wil: 6 },
    armor: {}, hide: null, traits: {}, ai: 'feral',
    parts: { armR: { name: '右爪' }, armL: { name: '左爪' } },
    attacks: [
      { name: '爪擊', part: 'armR', w: 3, say: '{A}的右爪橫掃而來', weapon: { name: '利爪', weight: 0.5, base: 7, type: 'slash', acc: 5, crit: 12, critPen: 0.75 } },
      { name: '爪擊', part: 'armL', w: 3, say: '{A}的左爪撲向你', weapon: { name: '利爪', weight: 0.5, base: 7, type: 'slash', acc: 5, crit: 12, critPen: 0.75 } },
      { name: '撕咬', part: 'head', w: 1, hit: '{A}的利齒咬進{D}的{L}', say: '{A}張開裂到耳根的嘴撲了上來', fx: { sanity: -3, why: '那張嘴離你的臉只有一寸。' }, target: ['armR', 'armL', 'torso'], weapon: { name: '利齒', weight: 0.3, base: 7, type: 'pierce', acc: -5, crit: 15, critPen: 0.75 } },
    ],
  },
  skeleton: {
    name: '骷髏衛兵', level: '中', terror: 10,
    desc: '仍在守著早已陷落的墓門。打碎頭骨也不會讓它停下，只會讓它看不見。',
    hint: '刀刃從骨縫穿過，刺擊幾乎無效。鈍器能直接把骨頭打成碎片。',
    attrs: { str: 10, con: 9, agi: 9, skl: 11, wil: 10 },
    shield: 'round', armor: { torso: 'mail' }, hide: null,
    resist: { slash: 0.6, pierce: 0.35, blunt: 1.4 },
    traits: { undead: true, bones: true }, ai: 'steady',
    parts: { head: { name: '頭骨', vital: false }, torso: { name: '胸廓' }, armR: { name: '持劍臂' }, armL: { name: '持盾臂' } },
    attacks: [
      { name: '揮劍', part: 'armR', w: 4, say: '{A}舉起鏽劍', weapon: { name: '鏽蝕闊劍', weight: 1.5, base: 7, type: 'slash', acc: 0, crit: 5, critPen: 0.5 } },
      { name: '盾擊', part: 'armL', w: 1, say: '{A}用盾牌猛撞過來', hit: '{A}的盾牌撞在{D}的{L}上', weapon: { name: '圓木盾', weight: 3, base: 3, type: 'blunt', acc: 5, crit: 0, critPen: 0 } },
      { name: '啃咬', part: 'head', w: 0.2, say: '{A}的下顎喀喀作響地咬來', weapon: { name: '牙', weight: 0.2, base: 4, type: 'pierce', acc: -10, crit: 5, critPen: 0.5 } },
    ],
  },
  fallen: {
    name: '墮落騎士', level: '難', terror: 12,
    desc: '曾與你同誓的騎士。盔甲縫隙裡滲出黑水，他的巨劍仍記得每一個招式。',
    hint: '一身板甲，唯獨腿部只有鎖甲。砍斷一條腿，他就再也站不穩。',
    attrs: { str: 13, con: 12, agi: 8, skl: 11, wil: 11 },
    weapon: 'greatsword', armed: true,
    armor: { head: 'helm', torso: 'plate', arms: 'plate', legs: 'mail' }, hide: null,
    traits: {}, ai: 'smart',
    parts: {},
    attacks: [
      { name: '巨劍斬', part: ['armR', 'armL'], w: 4, say: '{A}掄起巨劍', weapon: 'greatsword' },
      { name: '踢擊', part: ['legR', 'legL'], w: 1, say: '{A}一腳踹來', hit: '{A}的鐵靴踹中{D}的{L}', target: ['legR', 'legL', 'torso'], weapon: { name: '鐵靴', weight: 2, base: 4, type: 'blunt', acc: 0, crit: 0, critPen: 0 } },
    ],
  },
  goblin: {
    name: '哥布林', level: '易', terror: 4,
    desc: '只到你腰那麼高，綠皮、尖耳朵、一嘴爛牙。單打獨鬥很弱，但牠快，而且專挑你看不到的地方捅。',
    hint: '牠的刀很容易暴擊，但身體很脆。砍掉持刀的手，牠就只能用咬的。',
    attrs: { str: 6, con: 6, agi: 14, skl: 11, wil: 5 },
    armor: {}, hide: null, traits: {}, ai: 'feral',
    parts: { armR: { name: '持刀手' }, armL: { name: '左手' }, head: { hp: 0.55 } },
    attacks: [
      { name: '捅刺', part: 'armR', w: 4, say: '{A}壓低身子，小刀往你的{L}捅過來', target: ['legR', 'legL', 'torso', 'armL'], weapon: { name: '生鏽小刀', weight: 0.4, base: 6, type: 'pierce', acc: 5, crit: 20, critPen: 0.75 } },
      { name: '抓撓', part: 'armL', w: 1, say: '{A}伸出指甲往你臉上抓', fx: { sanity: -2, why: '指甲差點挖到你的眼睛。' }, target: ['head'], weapon: { name: '指甲', weight: 0.2, base: 3, type: 'slash', acc: 0, crit: 5, critPen: 0.5 } },
      { name: '撕咬', part: 'head', w: 1, say: '{A}跳到你身上張嘴就咬', weapon: { name: '爛牙', weight: 0.2, base: 4, type: 'pierce', acc: -5, crit: 10, critPen: 0.5 } },
    ],
  },
  zombie: {
    name: '殭屍', level: '中', terror: 10,
    desc: '從墓園裡爬出來的死人，皮膚發青發灰，壽衣爛成一條一條。牠走得很慢，但不會累、不會流血，也不知道痛。',
    hint: '砍手砍腳只會讓牠爬得更慢。打爛牠的頭才會真的倒下。',
    attrs: { str: 12, con: 13, agi: 4, skl: 6, wil: 14 },
    armor: {}, hide: null, traits: { undead: true }, ai: 'feral',
    parts: { armR: { name: '右手' }, armL: { name: '左手' }, head: { name: '腐爛的頭', hp: 0.45 } },
    attacks: [
      { name: '抓', part: 'armR', w: 3, say: '{A}伸直雙手往你的{L}抓過來', weapon: { name: '僵硬的手', weight: 1.0, base: 6, type: 'blunt', acc: 0, crit: 5, critPen: 0.5 } },
      { name: '抓', part: 'armL', w: 2, say: '{A}的手指扣向你的{L}', weapon: { name: '僵硬的手', weight: 1.0, base: 6, type: 'blunt', acc: 0, crit: 5, critPen: 0.5 } },
      { name: '啃咬', part: 'head', w: 1.5, say: '{A}張開黑色的嘴往你身上啃', hit: '{A}的牙齒啃進{D}的{L}', target: ['armR', 'armL', 'torso'], fx: { sanity: -5, why: '牠在嚼你的肉。' }, weapon: { name: '黑牙', weight: 0.3, base: 8, type: 'pierce', acc: -5, crit: 10, critPen: 0.75 } },
    ],
  },
  orc: {
    name: '獸人', level: '中', terror: 9,
    desc: '比你高一個頭，肩膀寬得像門板。灰綠色的皮膚上全是刀疤，下巴伸出兩根獠牙，手裡是一把缺口的戰斧。',
    hint: '皮厚、力氣大，一斧下來很痛，但動作慢。廢掉持斧的手臂，牠就只剩拳頭。',
    attrs: { str: 15, con: 14, agi: 7, skl: 9, wil: 10 },
    armor: { head: 'cap', arms: 'leath' }, hide: { slash: 1, pierce: 1, blunt: 0 }, traits: {}, ai: 'steady',
    parts: { armR: { name: '持斧臂' }, armL: { name: '左臂' } },
    attacks: [
      { name: '斧劈', part: 'armR', w: 4, say: '{A}雙腳一沉，戰斧從頭頂劈向你的{L}', weapon: { name: '缺口戰斧', weight: 2.4, base: 8, type: 'slash', acc: -5, crit: 8, critPen: 0.5 } },
      { name: '重拳', part: 'armL', w: 2, say: '{A}一拳往你臉上砸', hit: '{A}的拳頭砸在{D}的{L}上', target: ['head', 'torso'], weapon: { name: '拳頭', weight: 1.2, base: 5, type: 'blunt', acc: 5, crit: 5, critPen: 0.5 } },
      { name: '頭槌', part: 'head', w: 0.6, say: '{A}低頭撞了過來', hit: '{A}的額頭撞在{D}的{L}上', target: ['head', 'torso'], weapon: { name: '額頭', weight: 1.5, base: 4, type: 'blunt', acc: 0, crit: 10, critPen: 0.5 }, fx: { sanity: -2, why: '眼前一陣發白。' } },
    ],
  },
  cultist: {
    name: '修道士', level: '中', terror: 11,
    desc: '兜帽底下的臉被針線縫住了嘴，只剩一雙發黃的眼睛。牠一手拿著收割用的鐮刀，一手拖著自己抽打自己用的鐵鏈。',
    hint: '動作快、刀很利，但身體跟你一樣是血肉。牠的禱文會啃你的理智，速戰速決。',
    attrs: { str: 10, con: 10, agi: 11, skl: 12, wil: 14 },
    armor: {}, hide: null, traits: { unholy: true }, ai: 'smart',
    parts: { armR: { name: '持鐮手' }, armL: { name: '持鏈手' }, head: { name: '兜帽下的頭' } },
    attacks: [
      { name: '鐮刀', part: 'armR', w: 4, say: '{A}的鐮刀從下往上勾向你的{L}', target: ['legR', 'legL', 'armR', 'armL', 'torso', 'head'], weapon: { name: '鐮刀', weight: 0.9, base: 7, type: 'slash', acc: 5, crit: 15, critPen: 0.75 } },
      { name: '鐵鏈', part: 'armL', w: 2, say: '{A}甩起鐵鏈抽向你', hit: '鐵鏈纏上{D}的{L}', fx: { sanity: -3, why: '鏈子上還黏著牠自己的皮。' }, weapon: { name: '苦修鐵鏈', weight: 1.4, base: 5, type: 'blunt', acc: 0, crit: 5, critPen: 0.5 } },
      { name: '禱文', part: 'head', w: 1, say: '{A}貼到你耳邊，從縫住的嘴裡擠出禱文', hit: '那些字鑽進{D}的腦子裡', target: ['head'], fx: { sanity: -9, why: '你聽懂了其中一句。' }, weapon: { name: '低語', weight: 0.1, base: 2, type: 'blunt', acc: 15, crit: 0, critPen: 0 } },
    ],
  },
  bishop: {
    name: '主教', level: '極難', terror: 20,
    desc: '他還穿著主持彌撒的白袍和金冠，只是眼睛被自己縫上了。他一開口，整張臉就從中間裂開。',
    hint: '權杖很重，但他是老人。廢掉持杖的手，他就只剩那隻枯手和那張嘴；他的話比他的手更危險。',
    attrs: { str: 14, con: 16, agi: 7, skl: 13, wil: 20 },
    armor: { torso: 'gambeson' }, hide: { slash: 1, pierce: 1, blunt: 0 },
    traits: { big: true, unholy: true }, ai: 'smart',
    parts: { head: { name: '戴冠的頭', hp: 0.55 }, armR: { name: '持杖手' }, armL: { name: '枯手' } },
    attacks: [
      { name: '權杖', part: 'armR', w: 3, say: '{A}高舉金色權杖，朝你的{L}砸下', weapon: { name: '主教權杖', weight: 3.2, base: 9, type: 'blunt', acc: 0, crit: 8, critPen: 0.5 } },
      { name: '枯手', part: 'armL', w: 2, say: '{A}伸出那隻又長又細的手，掐向你的{L}', target: ['head', 'torso', 'armR'], fx: { sanity: -5, why: '那隻手冷得像井水。' }, weapon: { name: '枯手', weight: 0.6, base: 6, type: 'slash', acc: 10, crit: 10, critPen: 0.75 } },
      { name: '裂口', part: 'head', w: 1.2, say: '{A}的臉從中間裂開，咬向你的{L}', hit: '那張直立的嘴咬住了{D}的{L}', target: ['armR', 'armL', 'torso', 'head'], fx: { sanity: -10, why: '你看到他嘴裡還有一張臉。' }, weapon: { name: '裂口', weight: 0.4, base: 10, type: 'pierce', acc: -5, crit: 15, critPen: 0.75 } },
    ],
  },
  butcher: {
    name: '屠宰者', level: '極難', terror: 18,
    desc: '頭上套著浸透血的麻袋，一手是剁骨刀，一手是穿過手腕的肉鉤。它不想殺你，它想把你分成好幾塊。',
    hint: '它專砍手腳。先廢掉持刀的手臂，或者被它鉤住之前先倒下的是它。',
    attrs: { str: 17, con: 15, agi: 6, skl: 8, wil: 10 },
    armor: {}, hide: { slash: 2, pierce: 1, blunt: 0 },
    traits: { big: true }, ai: 'butcher',
    parts: { head: { name: '麻袋頭', hp: 0.6 }, armR: { name: '持刀臂', hp: 0.17 }, armL: { name: '鉤臂', hp: 0.17 }, legR: { hp: 0.22 }, legL: { hp: 0.22 } },
    attacks: [
      { name: '剁', part: 'armR', w: 3, say: '{A}高舉剁骨刀，朝你的{L}剁下', target: ['armR', 'armL', 'legR', 'legL', 'torso'], weapon: { name: '剁骨刀', weight: 4, base: 5, type: 'slash', acc: 0, crit: 8, critPen: 0.5 } },
      { name: '鉤', part: 'armL', w: 2, say: '{A}甩出肉鉤', fx: { hook: true, sanity: -6, why: '鐵鉤在你的肉裡轉動。' }, target: ['torso', 'legR', 'legL'], weapon: { name: '肉鉤', weight: 1.5, base: 6, type: 'pierce', acc: 10, crit: 10, critPen: 0.5 } },
      { name: '踐踏', part: ['legR', 'legL'], w: 0.5, say: '{A}抬起腳往你身上踩', hit: '{A}一腳踩在{D}的{L}上', weapon: { name: '赤腳', weight: 1.5, base: 3, type: 'blunt', acc: -5, crit: 0, critPen: 0 } },
    ],
  },
};

// 天賦：開局選一個，之後每升 3 級（4、7、10…級）從三個裡挑一個。效果寫在 engine.js，用 id 判斷
const TALENTS = {
  grapple: { name: '角力大師', note: '刀劍相抵時「壓過去」成功率 +25%；擒拿機率 +8%' },
  exec:    { name: '劊子手',   note: '對失去平衡或倒地的敵人必定暴擊' },
  knee:    { name: '鐵膝',     note: '膝撞不耗耐力、傷害加倍，而且讓牠的耐力大減' },
  counter: { name: '反擊架勢', note: '閃身讓蓄力落空時，立刻還手砍牠一刀' },
  parry:   { name: '格擋大師', note: '防禦時閃避再 +10，架住攻擊（刀劍相抵）的機率 +20%' },
  brute:   { name: '蠻力',     note: '重擊傷害再 +25%' },
  limbs:   { name: '斷肢者',   note: '攻擊手腳時傷害 +20%' },
  butcher: { name: '屠夫之手', note: '每砍斷或打廢敵人一條肢體，回復 8 生命' },
  grip:    { name: '鐵握',     note: '擒拿機率 +12%；擒拿後割斷肢體的傷害 ×1.7（原本 ×1.4）' },
  quick:   { name: '迅捷',     note: '先攻 +4；閃身不耗耐力' },
  cold:    { name: '冷血',     note: '所有理智損失減半' },
  thick:   { name: '皮糙肉厚', note: '生命上限 +15%' },
  medic:   { name: '戰地醫護', note: '包紮時同時回復 10 生命' },
  thirst:  { name: '嗜血',     note: '每打贏一場戰鬥，回復 15% 生命' },
};

// 出身：決定起始屬性（總和 50）和一點起始物資
const ORIGINS = {
  noble:    { name: '落魄貴族', note: '家道中落的次子，劍術是家教打下的底子。什麼都會一點。', attrs: { str: 11, con: 11, agi: 9, skl: 10, wil: 9 }, weapon: 'longsword', talent: 'parry', gold: 40, perk: '起始錢幣 +20' },
  veteran:  { name: '傭兵老兵', note: '打過三場不屬於自己的戰爭。力氣大、耐打，但腦子裡的聲音從沒停過。', attrs: { str: 13, con: 12, agi: 8, skl: 9, wil: 8 }, weapon: 'axe', talent: 'brute', potions: 2, perk: '多帶一瓶藥水' },
  zealot:   { name: '教會審判官', note: '奉主教之命而來。見過太多不該存在的東西，所以不怕。', attrs: { str: 10, con: 10, agi: 8, skl: 10, wil: 12 }, weapon: 'mace', talent: 'cold', bandages: 5, perk: '多帶兩卷繃帶' },
  hunter:   { name: '獵人', note: '在山裡追過熊，也被狼追過。快、準，但不太經打。', attrs: { str: 9, con: 9, agi: 13, skl: 11, wil: 8 }, weapon: 'rondel', talent: 'quick', perk: '敏捷與技巧特別高' },
};
const INTRO = [
  '灰燼鎮在山谷最底下。三十年前那場瘟疫之後，這裡就再也沒有真正乾淨過。',
  '上個月，墓園的守夜人失蹤了。接著是兩個孩子，然後是一個神父。夜裡，關了十年的舊屠宰場又傳出剁肉的聲音。',
  '鎮長用鎮上最後一點錢貼出了告示：徵求騎士，生死不論。',
  '你是唯一一個來的。',
];

const ENDING = [
  '鐘聲停了。',
  '你在祭壇底下找到了失蹤的守夜人、那兩個孩子，還有那個神父。他們還在呼吸，但已經不會說話了。主教一直在用他們餵那些東西——墓園裡的、屠宰場裡的，全都是。',
  '天亮的時候，你拖著那頂金冠走回灰燼鎮。那是三十年來，山谷裡第一個沒有霧的早晨。',
  '鎮長說要給你一座房子。你沒有要。你只是坐在教堂的台階上，等自己的手不再發抖。',
];

// 成套護甲：頭、軀幹、手、腿四件都是同一套時有額外效果（寫在 engine.js）
const ARMOR_SETS = {
  hunter:    { name: '獵人皮甲',   note: '墨綠色的硬皮，輕、不出聲。', bonus: '整套：閃避 +8' },
  scale:     { name: '鱗甲',       note: '一片片青銅鱗片縫在皮革上，走起來沙沙響。', bonus: '整套：每回合出血 -1' },
  templar:   { name: '聖殿騎士',   note: '白罩袍、紅十字。穿上它，好像真的有人在看著你。', bonus: '整套：理智上限 +20，每場戰鬥開始理智 +10' },
  blackiron: { name: '黑鐵板甲',   note: '又厚又重，黑得像在火裡燒過。', bonus: '整套：生命上限 +20' },
  gothic:    { name: '哥德式板甲', note: '有凹槽的亮鋼，每一片都貼合身體。貴得離譜。', bonus: '整套：攻擊的體力消耗 -20%' },
};
// 外觀：每件護甲借用一種基本畫法（look），再換顏色（tint）；罩袍顏色是 tab
const lookEq = eq => {
  const o = { ...eq, _r: {}, _k: [eq.head, eq.torso, eq.arms, eq.legs, eq.shield].join() };
  for (const s of ['head', 'torso', 'arms', 'legs']) {
    const it = ARMOR[s][eq[s]];
    if (it && it.look) { o[s] = it.look; if (it.tint) o._r[s] = it.tint; if (it.tab) o._tab = it.tab; }
  }
  const sh = SHIELDS[eq.shield];
  if (sh && sh.look) o.shield = sh.look;
  return o;
};

const DEFAULT_BUILD = {
  attrs: { str: 11, con: 11, agi: 9, skl: 10, wil: 9 },
  eq: { weapon: 'longsword', shield: 'none', head: 'coif', torso: 'mail', arms: 'mail', legs: 'mail' },
};
