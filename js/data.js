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
  { id: 'under', name: '內襯', on: 'torso' }, { id: 'coat', name: '外衣', on: 'torso' },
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
  longsword:  { name: '長劍',     weight: 1.4, base: 8, type: 'slash',  hands: 1, req: 8,  acc: 5,   crit: 5,  critPen: 0.5, blade: 'bal', grade: 2, note: '均衡可靠，對無甲目標致命' },
  mace:       { name: '釘頭錘',   weight: 1.8, base: 8, type: 'blunt',  hands: 1, req: 9,  acc: 0,   crit: 0,  critPen: 0.5, fam: 'blunt', grade: 2, note: '鈍擊穿透護甲，骨頭的剋星' },
  axe:        { name: '戰斧',     weight: 1.9, base: 8, type: 'slash',  hands: 1, req: 10, acc: -5,  crit: 8,  critPen: 0.5, fam: 'axe', grade: 2, note: '劈砍沉重，容易造成大量出血' },
  rondel:     { name: '穿甲短劍', weight: 0.5, base: 7, type: 'pierce', hands: 1, req: 5,  acc: 10,  crit: 15, critPen: 1.0, note: '輕快精準，暴擊時完全無視護甲' },
  greatsword: { name: '雙手巨劍', weight: 3.2, base: 9, type: 'slash',  hands: 2, req: 13, acc: 0,   crit: 5,  critPen: 0.5, blade: 'str', grade: 2, note: '巨大威力，但極耗體力且無法持盾' },
  warhammer:  { name: '長柄戰錘', weight: 3.0, base: 7, type: 'blunt',  hands: 2, req: 12, acc: -5,  crit: 5,  critPen: 0.5, fam: 'blunt', grade: 2, note: '專為擊碎板甲而生' },
  // ---------- 劍：三條路線，每條從便宜到名匠打造 ----------
  // blade：bal 均衡、str 力量（越重越痛）、agi 敏捷（fin：傷害看敏捷，reqAgi 敏捷需求）；grade 1–4 是做工等級
  oldarming:  { name: '生鏽的武裝劍', weight: 1.3, base: 6, type: 'slash', hands: 1, req: 7, acc: 0, crit: 3, critPen: 0.5, rare: true, blade: 'bal', grade: 1, years: '1100–1350', note: '從某個死人手上拔下來的，刃口都是缺口。總比空手好。' },
  arming:     { name: '武裝劍', weight: 1.1, base: 7, type: 'slash', hands: 1, req: 7, acc: 6, crit: 5, critPen: 0.5, rare: true, blade: 'bal', grade: 1, years: '1050–1350', note: '騎士最普通的單手劍（Oakeshott X 型），寬血槽、圓餅柄頭，配盾牌用。' },
  finelong:   { name: '精鋼長劍', weight: 1.4, base: 9, type: 'slash', hands: 1, req: 9, acc: 7, crit: 6, critPen: 0.5, rare: true, blade: 'bal', grade: 3, years: '1350–1500', note: '菱形斷面的好鋼，劍尖收得細，砍刺都行（XVIIIa 型）。' },
  passau:     { name: '帕紹狼紋長劍', weight: 1.4, base: 10, type: 'slash', hands: 1, req: 10, acc: 9, crit: 9, critPen: 0.6, rare: true, blade: 'bal', grade: 4, years: '1400–1550', note: '劍身上嵌著帕紹城的奔狼標記，名匠打的劍。平衡得像手的延伸：命中、暴擊都高。' },
  warsword:   { name: '寬刃戰劍', weight: 1.7, base: 9, type: 'slash', hands: 1, req: 11, acc: 0, crit: 5, critPen: 0.5, rare: true, blade: 'str', grade: 2, years: '1150–1350', note: '比一般的劍長又寬（XIIa 型「大戰劍」），要有力氣才揮得動，一劍下去很重。' },
  bastard:    { name: '手半劍', weight: 1.9, base: 10, type: 'slash', hands: 1, req: 12, acc: 0, crit: 6, critPen: 0.5, rare: true, blade: 'str', grade: 3, years: '1350–1550', note: '握把長到可以單手、也可以兩手握，所以叫「一手半」。單手用，還能拿盾。' },
  claymore:   { name: '克萊莫爾雙手劍', weight: 2.8, base: 10, type: 'slash', hands: 2, req: 13, acc: 2, crit: 7, critPen: 0.5, rare: true, blade: 'str', grade: 3, years: '1400–1600', note: '蘇格蘭高地的雙手劍，護手斜向下、末端是四瓣的鐵環。比巨劍輕、出手快。' },
  zweihander: { name: '德式雙手大劍', weight: 3.4, base: 11, type: 'slash', hands: 2, req: 15, acc: -3, crit: 7, critPen: 0.6, rare: true, blade: 'str', grade: 4, years: '1500–1600', note: '德意志傭兵（Landsknecht）的大劍，劍根有一段不開刃的握位和一對副護手。只有最壯的人拿得動。' },
  estoc:      { name: '破甲錐劍', weight: 1.6, base: 8, type: 'pierce', hands: 1, req: 11, acc: 3, crit: 10, critPen: 1.0, rare: true, blade: 'str', grade: 3, years: '1350–1550', note: '沒有刃口，只有一根又硬又尖的四稜劍身，專刺板甲的縫：暴擊時完全無視護甲。' },
  messer:     { name: '德式長刀', weight: 1.2, base: 5, type: 'slash', hands: 1, req: 7, reqAgi: 9, fin: true, acc: 2, crit: 6, critPen: 0.5, rare: true, blade: 'agi', grade: 1, years: '1350–1550', note: '單刃的刀，刀根有一根護釘（Nagel）。平民也能合法佩帶。傷害看敏捷。' },
  sidesword:  { name: '側劍', weight: 1.1, base: 6, type: 'slash', hands: 1, req: 7, reqAgi: 11, fin: true, acc: 7, crit: 9, critPen: 0.5, rare: true, blade: 'agi', grade: 2, years: '1500–1600', note: '義大利的 spada da lato，護手多了護指環，劍身細長。傷害看敏捷。' },
  rapier:     { name: '刺劍', weight: 1.2, base: 7, type: 'pierce', hands: 1, req: 7, reqAgi: 13, fin: true, acc: 10, crit: 14, critPen: 0.75, rare: true, blade: 'agi', grade: 3, years: '1550–1650', note: '纏繞的護手籃包住整隻手，劍身又長又細，專門刺。傷害看敏捷。' },
  smallsword: { name: '宮廷小劍', weight: 0.7, base: 8, type: 'pierce', hands: 1, req: 6, reqAgi: 15, fin: true, acc: 15, crit: 18, critPen: 0.9, rare: true, blade: 'agi', grade: 4, years: '1650–1780', note: '紳士佩帶的細劍，三稜劍身輕得像根針，快到看不見。傷害看敏捷，暴擊幾乎無視護甲。' },
  // ---------- 斧：越好的斧刃越寬、越容易砍出血 ----------
  hatchet:    { name: '手斧', weight: 1.0, base: 6, type: 'slash', hands: 1, req: 7, acc: 2, crit: 6, critPen: 0.5, rare: true, fam: 'axe', grade: 1, years: '800–1500', sp: { bleed: 10 }, note: '劈柴用的小斧頭，什麼人家裡都有一把。輕、便宜。砍中時額外出血 +10%。' },
  woodaxe:    { name: '伐木斧', weight: 1.8, base: 6, type: 'slash', hands: 1, req: 9, acc: -6, crit: 5, critPen: 0.5, rare: true, fam: 'axe', grade: 1, sp: { bleed: 10 }, note: '樵夫的斧頭，斧頭很厚，不是拿來打仗的。笨重但便宜。' },
  bearded:    { name: '鬍鬚斧', weight: 1.5, base: 8, type: 'slash', hands: 1, req: 9, acc: 0, crit: 8, critPen: 0.5, rare: true, fam: 'axe', grade: 2, years: '700–1200', sp: { bleed: 15, unblock: true }, note: '斧刃下緣往下垂成「鬍子」，可以勾住盾牌往下扯（格擋減半）。維京人的愛用。' },
  horseman:   { name: '騎兵戰斧', weight: 1.6, base: 9, type: 'slash', hands: 1, req: 10, acc: 2, crit: 9, critPen: 0.6, rare: true, fam: 'axe', grade: 3, years: '1350–1550', sp: { bleed: 20 }, note: '窄刃加背刺的單手斧，騎士從馬上往下劈。出血 +20%。' },
  daneaxe:    { name: '丹麥長斧', weight: 2.6, base: 10, type: 'slash', hands: 2, req: 12, acc: -3, crit: 10, critPen: 0.5, rare: true, fam: 'axe', grade: 3, years: '1000–1300', sp: { bleed: 25 }, note: '長柄上一片又寬又薄的月形斧刃，哈斯丁戰役裡英格蘭親衛一斧能劈倒一匹馬。出血 +25%。' },
  gildedaxe:  { name: '鍍金騎士斧', weight: 1.7, base: 10, type: 'slash', hands: 1, req: 11, acc: 4, crit: 10, critPen: 0.6, rare: true, fam: 'axe', grade: 4, years: '1450–1550', sp: { bleed: 25 }, note: '刃面蝕刻、柄上包著鍍金銅片，王公的戰斧。又準又利，出血 +25%。' },
  pollaxe:    { name: '波拉斧', weight: 2.8, base: 11, type: 'slash', hands: 2, req: 13, acc: 0, crit: 10, critPen: 0.75, rare: true, fam: 'axe', grade: 4, years: '1400–1550', sp: { bleed: 20, stun: 10 }, note: '騎士徒步決鬥用的長柄斧：前面斧刃、背面錘頭、頂端長刺，柄上有鐵條護著。出血 +20%、暈眩 +10%。' },
  // ---------- 錘：越好的錘頭越能把力道送進板甲裡 ----------
  cudgel:     { name: '包鐵木棍', weight: 1.4, base: 6, type: 'blunt', hands: 1, req: 7, acc: 0, crit: 0, critPen: 0.5, rare: true, fam: 'blunt', grade: 1, note: '一根硬木棍，頭上釘了幾圈鐵箍。窮人的武器。' },
  maul:       { name: '大木槌', weight: 3.4, base: 4, type: 'blunt', hands: 2, req: 12, acc: -12, crit: 3, critPen: 0.5, rare: true, fam: 'blunt', grade: 1, sp: { stun: 10 }, note: '打木樁用的大槌子，弓箭手也拿來敲木樁。慢得要命，打中就倒。暈眩 +10%。' },
  hhammer:    { name: '騎兵錘', weight: 1.4, base: 7, type: 'blunt', hands: 1, req: 8, acc: 3, crit: 8, critPen: 0.5, rare: true, fam: 'blunt', grade: 2, years: '1400–1600', sp: { stun: 8 }, note: '小小的錘面加一根背刺，單手就能揮得很快。暈眩 +8%。' },
  flanged:    { name: '鐵翼錘', weight: 1.7, base: 9, type: 'blunt', hands: 1, req: 10, acc: 2, crit: 4, critPen: 0.5, rare: true, fam: 'blunt', grade: 3, years: '1300–1500', sp: { stun: 12 }, note: '錘頭是一圈鐵翼，力量集中在窄邊上，能把板甲打凹。暈眩 +12%。' },
  gothicmace: { name: '哥德式凸緣錘', weight: 1.6, base: 11, type: 'blunt', hands: 1, req: 11, acc: 4, crit: 6, critPen: 0.5, rare: true, fam: 'blunt', grade: 4, years: '1470–1500', sp: { stun: 15 }, note: '整支鐵打的，凸緣剪成哥德式的尖拱，跟哥德式盔甲是一對。暈眩 +15%。' },
  lucerne:    { name: '琉森錘', weight: 3.0, base: 10, type: 'blunt', hands: 2, req: 13, acc: -2, crit: 8, critPen: 0.75, rare: true, fam: 'blunt', grade: 4, years: '1400–1600', sp: { stun: 15, reach: 3 }, note: '瑞士的長柄錘：三爪錘面、背後長鉤、頂端長刺。暈眩 +15%，長度讓閃避 +3。' },
  // ---------- 長柄：用長度換安全（閃避加成），越好的越準、越能破甲 ----------
  pitchfork:  { name: '農叉', weight: 2.2, base: 6, type: 'pierce', hands: 2, req: 9, acc: -5, crit: 5, critPen: 0.5, rare: true, fam: 'pole', thrust: true, grade: 1, sp: { reach: 4 }, note: '把乾草叉的齒打直、磨尖，農民起義時人手一把。長度讓閃避 +4。' },
  billhook:   { name: '鉤鐮', weight: 2.4, base: 5, type: 'slash', hands: 2, req: 10, acc: -8, crit: 6, critPen: 0.5, rare: true, fam: 'pole', grade: 1, years: '1300–1600', sp: { reach: 3, unblock: true }, note: '修樹枝的鉤刀裝在長柄上，英格蘭步兵的看家武器。鉤子能把盾牌扯開（格擋減半）。' },
  glaive:     { name: '格雷夫長刀', weight: 2.8, base: 6, type: 'slash', hands: 2, req: 11, acc: -7, crit: 8, critPen: 0.5, rare: true, fam: 'pole', grade: 2, years: '1300–1600', sp: { reach: 4, limb: 1.15 }, note: '長柄上裝一把單刃大刀，背上有一根小鉤。掃腿砍手很順：四肢傷害 +15%。' },
  voulge:     { name: '沃爾格斧', weight: 3.0, base: 7, type: 'slash', hands: 2, req: 12, acc: -9, crit: 8, critPen: 0.5, rare: true, fam: 'pole', grade: 2, years: '1350–1500', sp: { reach: 3, bleed: 20 }, note: '像一把綁在長棍上的屠刀，用兩個鐵環套住柄。出血 +20%。' },
  partisan:   { name: '寬刃矛', weight: 2.6, base: 8, type: 'pierce', hands: 2, req: 11, acc: -1, crit: 10, critPen: 0.75, rare: true, fam: 'pole', thrust: true, grade: 3, years: '1450–1650', sp: { reach: 5 }, note: '又寬又長的三角矛頭，根部兩片小翼擋住刺進去太深。閃避 +5。' },
  ranseur:    { name: '三叉戟矛', weight: 2.7, base: 8, type: 'pierce', hands: 2, req: 11, acc: -3, crit: 8, critPen: 0.75, rare: true, fam: 'pole', thrust: true, grade: 3, years: '1400–1600', sp: { reach: 5, unblock: true }, note: '中間長刺、兩邊斜叉，叉住對方的武器和盾往旁邊撥（格擋減半）。閃避 +5。' },
  becdecorbin:{ name: '鴉喙錘', weight: 2.9, base: 8, type: 'pierce', hands: 2, req: 12, acc: -5, crit: 10, critPen: 1.0, rare: true, fam: 'pole', grade: 3, years: '1400–1550', sp: { reach: 3 }, note: '「烏鴉的嘴」：一邊是彎喙、一邊是錘面，頂上一根刺。喙能鑿穿板甲：暴擊時完全無視護甲。' },
  ahlspiess:  { name: '錐槍', weight: 2.6, base: 10, type: 'pierce', hands: 2, req: 12, acc: 1, crit: 14, critPen: 1.0, rare: true, fam: 'pole', thrust: true, grade: 4, years: '1450–1550', sp: { reach: 4 }, note: '一根一尺多長的四稜鋼錐，底下一片圓盤護手。專刺板甲的縫：又準，暴擊時完全無視護甲。' },
  guardglaive:{ name: '衛隊禮儀長刀', weight: 2.9, base: 9, type: 'slash', hands: 2, req: 13, acc: -3, crit: 10, critPen: 0.6, rare: true, fam: 'pole', grade: 4, years: '1550–1650', sp: { reach: 4, limb: 1.2, bleed: 15 }, note: '王侯衛隊的長刀，刀面蝕刻鍍金、柄上綁著紅流蘇。不只是好看：四肢傷害 +20%、出血 +15%。' },
  // 特殊武器：不能在開局選，要在地牢裡撿、或跟鐵匠買。sp 裡是特殊效果（寫在 engine.js）
  falchion:   { name: '彎刀',     weight: 1.6, base: 8, type: 'slash',  hands: 1, req: 9,  acc: 0,   crit: 8,  critPen: 0.5, rare: true, blade: 'str', grade: 2, sp: { limb: 1.25 }, note: '彎刃專挑手腳：攻擊四肢傷害 +25%' },
  spear:      { name: '長矛',     weight: 2.4, base: 6, type: 'pierce', hands: 2, req: 10, acc: 0,   crit: 10, critPen: 0.75, rare: true, fam: 'pole', thrust: true, grade: 2, sp: { reach: 6 }, note: '最古老的長柄武器：一根木桿加一個鐵尖。長度就是防禦：閃避 +6' },
  flail:      { name: '連枷',     weight: 2.3, base: 9, type: 'blunt',  hands: 1, req: 11, acc: -3,  crit: 5,  critPen: 0.5, rare: true, fam: 'blunt', grade: 3, sp: { stun: 20, unblock: true }, note: '鏈球會繞過盾牌（格擋減半），暈眩機率 +20%' },
  halberd:    { name: '斧槍',     weight: 3.4, base: 7, type: 'slash', hands: 2, req: 13, acc: -10,  crit: 8,  critPen: 0.5, rare: true, fam: 'pole', grade: 3, sp: { reach: 3, limb: 1.1 }, note: '斧刃加槍尖：閃避 +3，攻擊四肢傷害 +10%' },
  blessed:    { name: '聖別長劍', weight: 1.5, base: 8, type: 'slash',  hands: 1, req: 9,  acc: 5,   crit: 5,  critPen: 0.5, rare: true, blade: 'bal', grade: 3, sp: { holy: 1.4 }, note: '在灰燼鎮的教堂祝聖過：對不死者與邪教徒傷害 +40%' },
  morningstar:{ name: '晨星錘',   weight: 2.0, base: 9, type: 'blunt',  hands: 1, req: 10, acc: -3,  crit: 5,  critPen: 0.5, rare: true, fam: 'blunt', grade: 2, sp: { stun: 10 }, note: '鐵球上一圈尖刺：暈眩機率 +10%' },
  warpick:    { name: '戰鎬',     weight: 1.8, base: 8, type: 'pierce', hands: 1, req: 10, acc: 0,   crit: 8,  critPen: 1.0, rare: true, fam: 'blunt', grade: 3, note: '尖嘴能鑿穿板甲：暴擊時完全無視護甲' },
  sabre:      { name: '騎兵軍刀', weight: 1.2, base: 6, type: 'slash',  hands: 1, req: 7,  acc: 10,  crit: 12, critPen: 0.5, rare: true, blade: 'agi', fin: true, reqAgi: 10, grade: 2, sp: { limb: 1.1 }, note: '又輕又快：命中高、暴擊高，砍手腳傷害 +10%' },
  bardiche:   { name: '長柄大刀', weight: 3.2, base: 9, type: 'slash',  hands: 2, req: 12, acc: -5,  crit: 8,  critPen: 0.5, rare: true, fam: 'axe', grade: 3, sp: { bleed: 35 }, note: '月牙形的大刀片：砍中時額外造成出血的機率 +35%' },
  headsman:   { name: '斬首劍',   weight: 3.6, base: 10, type: 'slash', hands: 2, req: 14, acc: -5,  crit: 10, critPen: 0.5, rare: true, blade: 'str', grade: 4, sp: { head: 1.35 }, note: '劍尖是平的，只為了砍頭：攻擊頭部傷害 +35%' },
};

// ================================================================
// 護甲：依歐洲中世紀到文藝復興的實際形制考究（年代是該形制流行的大約區間）
// 欄位：head 頭盔、under 內襯（穿在最裡面）、torso 身甲、coat 外衣（罩在最外面）、arms 臂甲、legs 腿甲
// prot = 該欄位對 斬/刺/鈍 的防護；covers = 這件同時護住的其他部位（例如鎖子長甲的長袖與下襬）
// 防護會疊加：真實的騎士就是一層一層穿上去的（襯甲 → 鎖甲 → 板甲 → 外衣）
// ================================================================
const P = (slash, pierce, blunt) => ({ slash, pierce, blunt });

// 盾牌：block 格擋率（防禦姿態再 +20）
const SHIELDS = {
  none:    { name: '無盾', weight: 0, block: 0 },
  buckler: { name: '小圓盾', en: 'Buckler', years: '1250–1600', weight: 1.2, block: 10, note: '拳頭大小的鐵盾，劍術手冊《I.33》裡和單手劍一起用。' },
  round:   { name: '圓木盾', en: 'Round shield', years: '800–1200', weight: 3.0, block: 15, note: '木板拼成、中間一個鐵盾心。步兵用了好幾百年。' },
  kite:    { name: '鳶形盾', en: 'Kite shield', years: '1050–1200', weight: 5.0, block: 24, note: '貝葉掛毯上諾曼騎士拿的長盾，上圓下尖，能護住騎馬時的左腿。' },
  heater:  { name: '三角盾', en: 'Heater shield', years: '1230–1400', weight: 3.5, block: 20, note: '鳶形盾縮短成熨斗的形狀，正好畫上家族紋章。' },
  pavise:  { name: '大型立盾', en: 'Pavise', years: '1350–1500', weight: 9.0, block: 34, note: '弩手用的大盾，可以立在地上躲在後面上弦。拿著打很笨重。' },
};

const ARMOR = {
  head: {
    none:          { name: '無', weight: 0, prot: P(0, 0, 0) },
    arming_cap:    { name: '加襯軟帽', en: 'Arming cap', years: '1150–1450', weight: 0.3, prot: P(1, 0, 2), note: '縫了好幾層亞麻的帽子，戴在鎖子頭巾或頭盔底下吸收撞擊。' },
    coif:          { name: '鎖子頭巾', en: 'Mail coif', years: '1050–1300', weight: 2.0, prot: P(5, 2, 1), note: '鐵環編成的頭套，連著披肩護住脖子。底下要墊軟帽。' },
    nasal:         { name: '鼻護盔', en: 'Nasal helm', years: '1050–1200', weight: 1.6, prot: P(6, 4, 3), note: '尖頂的錐形盔，前面一條鐵片護住鼻樑。諾曼征服時的標準頭盔。' },
    cervelliere:   { name: '鐵圓帽', en: 'Cervelliere', years: '1220–1320', weight: 1.2, prot: P(5, 4, 3), note: '貼著頭頂的半球形鐵帽，可以單戴，也可以戴在大盔底下。' },
    kettle:        { name: '鐵壺帽', en: 'Kettle hat', years: '1250–1500', weight: 1.8, prot: P(6, 5, 4), note: '寬帽簷像一頂鐵草帽，從上面砍下來的刀會被帽簷擋開。視野完全不受影響。' },
    greathelm:     { name: '平頂大盔', en: 'Great helm', years: '1220–1300', weight: 3.0, prot: P(9, 7, 5), note: '整個頭罩在一個平頂鐵桶裡，只留一條視縫和通氣孔。十字軍騎士的形象。' },
    sugarloaf:     { name: '糖塊大盔', en: 'Sugarloaf helm', years: '1270–1350', weight: 3.2, prot: P(10, 7, 5), note: '大盔的頂改成尖圓形，砍下來的刀會滑開。' },
    bascinet:      { name: '巴西內盔＋鎖子護頸', en: 'Bascinet with aventail', years: '1330–1400', weight: 2.6, prot: P(7, 5, 3), note: '尖頂的開面盔，下緣掛著一圈鎖子護頸（aventail）垂到肩膀。' },
    hounskull:     { name: '豬面巴西內盔', en: 'Hounskull bascinet', years: '1380–1420', weight: 3.2, prot: P(10, 8, 4), note: '巴西內盔加上往前突出的尖嘴面甲，像豬鼻子，刺過來的劍尖會滑開。可以掀起來。' },
    greatbascinet: { name: '大巴西內盔', en: 'Great bascinet', years: '1410–1450', weight: 4.2, prot: P(11, 9, 5), note: '鎖子護頸換成鐵板護喉，頭盔直接固定在胸甲上。轉頭要轉整個身體。' },
    barbute:       { name: '巴布特盔', en: 'Barbute', years: '1440–1480', weight: 2.4, prot: P(8, 6, 4), note: '義大利的盔，正面開一個 T 或 Y 字形的口，像古希臘的科林斯盔。' },
    sallet:        { name: '薩雷特盔＋護頦', en: 'Sallet with bevor', years: '1440–1500', weight: 3.4, prot: P(10, 8, 5), note: '德意志式，後面拖著長長的護頸尾，臉下半部另外戴一片護頦（bevor）。' },
    armet:         { name: '阿梅特盔', en: 'Armet', years: '1440–1500', weight: 3.6, prot: P(11, 9, 5), note: '義大利的全罩盔，兩片頰板從側面合起來，貼著頭的形狀。米蘭盔甲匠的傑作。' },
    close:         { name: '閉合盔', en: 'Close helm', years: '1510–1600', weight: 3.8, prot: P(12, 9, 6), note: '面甲、護頦、頭殼三片都用樞軸轉動，整個頭封起來。' },
    burgonet:      { name: '勃艮地盔', en: 'Burgonet', years: '1520–1620', weight: 2.4, prot: P(8, 6, 5), note: '開面、有帽簷和頂脊，輕騎兵和黑騎兵最愛用。' },
  },
  under: {
    none:     { name: '亞麻襯衣', weight: 0, prot: P(0, 0, 0) },
    gambeson: { name: '加襯軟甲', en: 'Gambeson', years: '1100–1450', weight: 3.0, prot: P(3, 2, 3), covers: { arms: P(1, 1, 1), legs: P(1, 0, 1) }, note: '好幾層亞麻縫成的棉甲。窮人當外甲穿，騎士穿在鎖甲底下吸收鈍擊。' },
    doublet:  { name: '武裝緊身衣', en: 'Arming doublet', years: '1400–1550', weight: 1.8, prot: P(2, 1, 2), covers: { arms: P(1, 1, 0) }, eva: 3, note: '合身的襯衣，腋下和手肘縫著鎖子片，上面有綁帶可以把板甲綁上去。穿全身板甲時用這個。' },
    jack:     { name: '硬布夾甲', en: 'Jack of plates', years: '1450–1600', weight: 5.0, prot: P(5, 3, 4), covers: { arms: P(2, 1, 2) }, note: '二十幾層亞麻，裡面縫著小鐵片。弓箭手和傭兵的主力護甲，便宜又耐用。' },
  },
  torso: {
    none:         { name: '無', weight: 0, prot: P(0, 0, 0) },
    haubergeon:   { name: '鎖子短甲', en: 'Haubergeon', years: '1100–1450', weight: 7.0, prot: P(5, 3, 2), covers: { arms: P(2, 1, 0) }, note: '只到臀部、短袖的鎖子甲。比長甲輕得多。' },
    hauberk:      { name: '鎖子長甲', en: 'Hauberk', years: '1050–1300', weight: 12.0, prot: P(6, 3, 2), covers: { arms: P(5, 2, 1), legs: P(3, 1, 0) }, note: '長到膝蓋、長袖連著鎖子手套，下襬前後開衩方便騎馬。一件要三萬多個鐵環。' },
    coatofplates: { name: '板片甲', en: 'Coat of plates', years: '1250–1350', weight: 8.0, prot: P(6, 5, 4), note: '布或皮的外套裡鉚著一片片鐵板，穿在鎖子甲外面。板甲的前身。' },
    brigandine:   { name: '鑲釘甲', en: 'Brigandine', years: '1350–1550', weight: 9.0, prot: P(7, 6, 4), note: '天鵝絨外層、裡面鉚著幾百片小鐵片，外面只看得到一排排鍍金的鉚釘頭。' },
    globose:      { name: '球形胸甲＋板裙', en: 'Globose breastplate', years: '1380–1420', weight: 9.0, prot: P(9, 8, 5), covers: { legs: P(1, 1, 0) }, note: '圓鼓鼓的一整片胸甲，下面接著一圈圈的板裙（fauld）。白甲時代的開始。' },
    milanese:     { name: '米蘭式胸甲', en: 'Milanese cuirass', years: '1440–1470', weight: 12.0, prot: P(11, 9, 6), covers: { legs: P(2, 2, 1) }, note: '胸甲外再疊一片下腹甲（plackart），腿前掛著大塊的腿裙（tassets）。圓滑、厚實、沒有多餘的裝飾。' },
    gothic:       { name: '哥德式胸甲', en: 'Gothic cuirass', years: '1470–1495', weight: 10.5, prot: P(11, 9, 6), covers: { legs: P(2, 2, 1) }, note: '德意志南部的樣式，腰身收得很細，表面打出放射狀的凹槽，邊緣剪成花邊。凹槽讓鐵板更硬也更輕。' },
    maximilian:   { name: '馬克西米利安胸甲', en: 'Maximilian cuirass', years: '1510–1530', weight: 12.0, prot: P(12, 10, 6), covers: { legs: P(2, 2, 1) }, note: '以神聖羅馬皇帝命名。整片打滿平行的凹槽，胸口圓鼓。' },
    munition:     { name: '黑甲半身甲', en: 'Munition corselet', years: '1540–1620', weight: 9.5, prot: P(9, 8, 5), covers: { legs: P(2, 2, 1) }, note: '大量生產的士兵用甲，表面燻黑防鏽，省掉了打磨。德意志黑騎兵就穿這個。' },
  },
  coat: {
    none:    { name: '無', weight: 0, prot: P(0, 0, 0) },
    surcoat: { name: '紋章罩袍', en: 'Surcoat', years: '1200–1340', weight: 1.0, prot: P(1, 0, 0), san: 5, note: '套在鎖子甲外面的長罩袍，無袖、前後開衩，繡著家族紋章。戰場上靠它認人。' },
    templar: { name: '聖殿白袍', en: 'Templar mantle', years: '1129–1312', weight: 1.0, prot: P(1, 0, 0), san: 10, note: '聖殿騎士團的白色罩袍，胸前一個紅十字。穿上它就是發了誓的人。' },
    jupon:   { name: '緊身紋章短袍', en: 'Jupon', years: '1360–1410', weight: 1.5, prot: P(2, 1, 1), san: 3, note: '合身、加襯的短外衣，緊緊包住底下的板片甲和胸甲。' },
    tabard:  { name: '紋章外衣', en: 'Tabard', years: '1420–1600', weight: 1.0, prot: P(1, 0, 0), san: 5, note: '前後兩片、短袖的外衣，傳令官和騎士穿在白甲外面。' },
  },
  arms: {
    none:       { name: '無', weight: 0, prot: P(0, 0, 0) },
    leather:    { name: '煮皮護臂', en: 'Cuir bouilli vambraces', years: '1250–1400', weight: 1.2, prot: P(3, 2, 2), note: '用熱蠟煮硬的皮革塑成的護臂，輕又意外地堅固。' },
    splinted:   { name: '夾板護臂', en: 'Splinted vambraces', years: '1320–1360', weight: 2.2, prot: P(5, 4, 2), note: '一條條鐵片鉚在皮革上，手肘加一個圓護肘（couter）。' },
    earlyplate: { name: '板甲臂鎧', en: 'Arm harness', years: '1380–1420', weight: 3.8, prot: P(8, 6, 4), note: '上臂甲、護肘、前臂甲整套板甲，配沙漏形的鐵手套。' },
    milanese:   { name: '米蘭式臂鎧', en: 'Milanese arms', years: '1440–1470', weight: 4.2, prot: P(9, 7, 4), note: '左右不對稱：左肩甲和左護肘特別大，用來代替盾牌。連指的鐵手套。' },
    gothic:     { name: '哥德式臂鎧', en: 'Gothic arms', years: '1470–1495', weight: 3.8, prot: P(9, 7, 4), note: '扇形的護肘、尖指的鐵手套，每一片邊緣都打出凹槽和花邊。' },
    maximilian: { name: '馬克西米利安臂鎧', en: 'Maximilian arms', years: '1510–1530', weight: 4.5, prot: P(10, 8, 5), note: '凹槽一路打到手指，大肩甲、連指鐵手套。' },
    munition:   { name: '黑甲臂鎧', en: 'Munition arms', years: '1540–1620', weight: 3.2, prot: P(7, 6, 4), note: '燻黑的肩甲和臂甲，只做到手肘以下一點，便宜量產。' },
  },
  legs: {
    none:       { name: '無', weight: 0, prot: P(0, 0, 0) },
    chausses:   { name: '鎖子護腿', en: 'Mail chausses', years: '1100–1300', weight: 4.0, prot: P(5, 2, 1), note: '鎖子甲編成的長襪，綁在腰帶上，連腳底都包住。' },
    poleyns:    { name: '加襯大腿甲＋護膝', en: 'Gamboised cuisses & poleyns', years: '1250–1330', weight: 2.5, prot: P(3, 2, 3), note: '縫著棉襯的大腿護甲，膝蓋上一片鐵護膝（poleyn）。最早出現的腿部板甲。' },
    splinted:   { name: '夾板護脛＋護膝', en: 'Splinted greaves', years: '1320–1360', weight: 3.6, prot: P(6, 4, 3), note: '小腿前面鉚著鐵條，加上圓護膝。' },
    earlyplate: { name: '板甲腿鎧', en: 'Leg harness', years: '1380–1420', weight: 5.5, prot: P(8, 6, 4), note: '大腿甲、護膝、整圈的脛甲和鐵靴（sabatons），整條腿都是鐵。' },
    milanese:   { name: '米蘭式腿鎧', en: 'Milanese legs', years: '1440–1470', weight: 6.0, prot: P(9, 7, 4), note: '護膝兩側有大翼片護住膝窩，圓頭的鐵靴。' },
    gothic:     { name: '哥德式腿鎧', en: 'Gothic legs', years: '1470–1495', weight: 5.5, prot: P(9, 7, 4), note: '尖尖的長鐵靴（poulaine），走路前要先把尖頭拆掉。' },
    maximilian: { name: '馬克西米利安腿鎧', en: 'Maximilian legs', years: '1510–1530', weight: 6.5, prot: P(10, 8, 5), note: '寬頭的「熊掌」鐵靴，配合當時寬頭鞋的流行。' },
    tassets:    { name: '黑甲腿裙', en: 'Munition tassets', years: '1540–1620', weight: 3.0, prot: P(5, 4, 3), note: '從腰垂到膝蓋的燻黑鐵片，膝蓋以下穿長馬靴。' },
  },
};

// 年代套裝：在同一個年代的形制都穿齊了才生效（各年代要的欄位不同，諾曼騎士還沒有臂甲）
const ERAS = {
  norman:       { name: '諾曼騎士', year: 1066, need: { head: ['nasal'], torso: ['hauberk'], legs: ['chausses'] }, bonus: '持盾時格擋 +10', note: '貝葉掛毯上的樣子：鼻護盔、鎖子長甲、鳶形盾。' },
  crusader:     { name: '十字軍騎士', year: 1250, need: { head: ['greathelm', 'sugarloaf'], torso: ['hauberk'], legs: ['chausses', 'poleyns'], coat: ['surcoat', 'templar'] }, bonus: '理智上限 +20，每場戰鬥開始理智 +10', note: '平頂大盔、鎖子長甲外面罩著紋章罩袍。' },
  transitional: { name: '過渡期騎士', year: 1330, need: { head: ['bascinet'], torso: ['coatofplates'], arms: ['splinted'], legs: ['splinted'] }, bonus: '每回合出血 -1', note: '鎖甲外面開始加上一片片的鐵板：板片甲、夾板護臂、護膝。' },
  sergeant:     { name: '傭兵軍士', year: 1400, need: { head: ['kettle'], under: ['jack', 'gambeson'], torso: ['brigandine'] }, bonus: '閃避 +8', note: '鐵壺帽、夾甲、鑲釘甲：不是騎士，但活得比較久。' },
  white:        { name: '白甲騎士', year: 1400, need: { head: ['hounskull', 'greatbascinet'], torso: ['globose'], arms: ['earlyplate'], legs: ['earlyplate'] }, bonus: '生命上限 +15', note: '全身第一次被整片的亮鐵包起來，不再需要盾牌。' },
  milanese:     { name: '米蘭式全身甲', year: 1450, need: { head: ['armet', 'barbute'], torso: ['milanese'], arms: ['milanese'], legs: ['milanese'] }, bonus: '受到的傷害 -10%', note: '米蘭的米薩利亞家族打造，出口到整個歐洲。' },
  gothic:       { name: '哥德式全身甲', year: 1480, need: { head: ['sallet'], torso: ['gothic'], arms: ['gothic'], legs: ['gothic'] }, bonus: '攻擊的體力消耗 -20%', note: '奧格斯堡和紐倫堡的盔甲匠，鐵板上的凹槽像教堂的肋拱。' },
  maximilian:   { name: '馬克西米利安全身甲', year: 1525, need: { head: ['close'], torso: ['maximilian'], arms: ['maximilian'], legs: ['maximilian'] }, bonus: '生命上限 +10，受到的傷害 -10%', note: '騎士盔甲的最後高峰。之後火槍就讓它變得多餘了。' },
  reiter:       { name: '黑騎兵', year: 1550, need: { head: ['burgonet', 'close'], torso: ['munition'], arms: ['munition'], legs: ['tassets'] }, bonus: '閃避 +6', note: '燻黑的半身甲、勃艮地盔，腰上插著兩把手槍。' },
};
// 舊存檔的護甲 id 換成新的
const GEAR_MIGRATE = {
  head: { cap: 'arming_cap', helm: 'hounskull', hood: 'coif', scalecoif: 'coif', blackhelm: 'close', gothhelm: 'sallet' },
  torso: { gambeson: 'none', brig: 'brigandine', mail: 'hauberk', plate: 'globose', huntjack: 'none', scale: 'haubergeon', templar: 'hauberk', blackplate: 'munition', gothplate: 'gothic' },
  arms: { leath: 'leather', mail: 'splinted', plate: 'earlyplate', huntarm: 'leather', scalearm: 'splinted', templararm: 'splinted', blackarm: 'munition', gotharm: 'gothic' },
  legs: { leath: 'poleyns', mail: 'chausses', plate: 'earlyplate', huntleg: 'poleyns', scaleleg: 'chausses', templarleg: 'chausses', blackleg: 'tassets', gothleg: 'gothic' },
  shield: { tower: 'pavise' },
};
const ARMOR_SLOTS = ['head', 'under', 'torso', 'coat', 'arms', 'legs'];

// 怪物
// parts：覆寫部位名稱、血量比例（hp）、是否致命（vital，預設只有頭）
// attacks：每招綁定一個或多個部位（part），部位被斬斷或打碎就不能再用
//   w = AI 選用權重；target = 偏好攻擊的部位；fx = 附加效果
// terror = 照面時扣的理智；traits: undead 不耗耐力不流血、bones 骨頭（鈍擊直接打碎）、big 巨大
const MONSTERS = {
  ghoul: {
    rip: { armR: { fx: 'rage', note: '少了一隻爪，牠會更瘋：傷害 +30%' }, armL: { fx: 'rage', note: '少了一隻爪，牠會更瘋：傷害 +30%' }, legR: { fx: 'stun', note: '斷腿會讓牠摔得爬不起來一回合' }, legL: { fx: 'stun', note: '斷腿會讓牠摔得爬不起來一回合' } }, // 這隻的拆法：廢掉某個部位的特殊後果（engine.js cripple）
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
    rip: { head: { fx: 'fatal', note: '打碎頭骨，整副骨架就散了' }, armL: { fx: 'weak', note: '盾一掉，牠只會亂揮：傷害 −40%' } }, // 這隻的拆法：廢掉某個部位的特殊後果（engine.js cripple）
    name: '骷髏衛兵', level: '中', terror: 10,
    desc: '仍在守著早已陷落的墓門。打碎頭骨也不會讓它停下，只會讓它看不見。',
    hint: '刀刃從骨縫穿過，刺擊幾乎無效。鈍器能直接把骨頭打成碎片。',
    attrs: { str: 10, con: 9, agi: 9, skl: 11, wil: 10 },
    shield: 'round', armor: { torso: 'haubergeon' }, hide: null,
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
    armor: { head: 'hounskull', torso: 'globose', arms: 'earlyplate', legs: 'chausses' }, hide: null,
    traits: {}, ai: 'smart',
    parts: {},
    attacks: [
      { name: '巨劍斬', part: ['armR', 'armL'], w: 4, say: '{A}掄起巨劍', weapon: 'greatsword' },
      { name: '踢擊', part: ['legR', 'legL'], w: 1, say: '{A}一腳踹來', hit: '{A}的鐵靴踹中{D}的{L}', target: ['legR', 'legL', 'torso'], weapon: { name: '鐵靴', weight: 2, base: 4, type: 'blunt', acc: 0, crit: 0, critPen: 0 } },
    ],
  },
  goblin: {
    rip: { armR: { fx: 'weak', note: '刀掉了，牠就慌了：傷害 −40%' } }, // 這隻的拆法：廢掉某個部位的特殊後果（engine.js cripple）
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
    rip: { head: { fx: 'fatal', note: '打爛頭，牠才會真的倒下' }, armR: { fx: 'none', note: '砍手沒什麼用，牠還是會咬' }, armL: { fx: 'none', note: '砍手沒什麼用，牠還是會咬' } }, // 這隻的拆法：廢掉某個部位的特殊後果（engine.js cripple）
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
    rip: { armR: { fx: 'rage', note: '斧頭掉了，牠會氣得發狂：傷害 +30%' }, legR: { fx: 'stun', note: '那麼重的身體，斷一條腿就摔得爬不起來' }, legL: { fx: 'stun', note: '那麼重的身體，斷一條腿就摔得爬不起來' } }, // 這隻的拆法：廢掉某個部位的特殊後果（engine.js cripple）
    name: '獸人', level: '中', terror: 9,
    desc: '比你高一個頭，肩膀寬得像門板。灰綠色的皮膚上全是刀疤，下巴伸出兩根獠牙，手裡是一把缺口的戰斧。',
    hint: '皮厚、力氣大，一斧下來很痛，但動作慢。廢掉持斧的手臂，牠就只剩拳頭。',
    attrs: { str: 15, con: 14, agi: 7, skl: 9, wil: 10 },
    armor: { head: 'cervelliere', arms: 'leather' }, hide: { slash: 1, pierce: 1, blunt: 0 }, traits: {}, ai: 'steady',
    parts: { armR: { name: '持斧臂' }, armL: { name: '左臂' } },
    attacks: [
      { name: '斧劈', part: 'armR', w: 4, say: '{A}雙腳一沉，戰斧從頭頂劈向你的{L}', weapon: { name: '缺口戰斧', weight: 2.4, base: 8, type: 'slash', acc: -5, crit: 8, critPen: 0.5 } },
      { name: '重拳', part: 'armL', w: 2, say: '{A}一拳往你臉上砸', hit: '{A}的拳頭砸在{D}的{L}上', target: ['head', 'torso'], weapon: { name: '拳頭', weight: 1.2, base: 5, type: 'blunt', acc: 5, crit: 5, critPen: 0.5 } },
      { name: '頭槌', part: 'head', w: 0.6, say: '{A}低頭撞了過來', hit: '{A}的額頭撞在{D}的{L}上', target: ['head', 'torso'], weapon: { name: '額頭', weight: 1.5, base: 4, type: 'blunt', acc: 0, crit: 10, critPen: 0.5 }, fx: { sanity: -2, why: '眼前一陣發白。' } },
    ],
  },
  // 鎧甲獸人：從死掉的騎士身上扒下來的護甲，每一隻穿得都不一樣。越深處的穿得越好（run.js 的 ORC_KITS）
  warorc: {
    name: '鎧甲獸人', level: '中', terror: 9,
    desc: '一隻獸人，身上套著從死人身上扒下來的護甲。尺寸不合，皮帶用麻繩接長，鐵片底下露出灰綠色的皮。',
    hint: '護甲擋得住刀，但會被打壞。先把同一個地方的鐵片打爛，再往那裡砍；錘子打護甲最有效。',
    attrs: { str: 14, con: 13, agi: 7, skl: 10, wil: 10 },
    weapon: 'woodaxe', armed: true,
    armor: { head: 'cervelliere', under: 'gambeson', arms: 'leather' }, hide: { slash: 0, pierce: 0, blunt: 0 }, traits: {}, ai: 'steady',
    parts: { armR: { name: '持武器的手' }, armL: { name: '左臂' } },
    attacks: [
      { name: '揮擊', part: 'armR', w: 4, main: true, say: '{A}掄起{W}往你的{L}招呼', weapon: 'woodaxe' },
      { name: '肩撞', part: 'torso', w: 1.5, say: '{A}壓低身子用肩甲撞過來', hit: '{A}的肩膀撞在{D}的{L}上', target: ['torso', 'head'], weapon: { name: '肩甲', weight: 2, base: 5, type: 'blunt', acc: 0, crit: 5, critPen: 0.5 }, fx: { sta: -8 } },
      { name: '拳頭', part: 'armL', w: 1.5, say: '{A}一拳砸過來', hit: '{A}的拳頭砸在{D}的{L}上', target: ['head', 'torso'], weapon: { name: '鐵手套', weight: 1.2, base: 5, type: 'blunt', acc: 5, crit: 5, critPen: 0.5 } },
    ],
  },
  cultist: {
    rip: { head: { fx: 'spill', note: '砍開頭會噴出黑色的東西：理智 −6，但禱文就停了' } }, // 這隻的拆法：廢掉某個部位的特殊後果（engine.js cripple）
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
    rip: { head: { fx: 'stun', note: '老人挨不住頭上那一下：暈一回合' } }, // 這隻的拆法：廢掉某個部位的特殊後果（engine.js cripple）
    name: '主教', level: '極難', terror: 20, boss: true,
    desc: '他還穿著主持彌撒的白袍和金冠，只是眼睛被自己縫上了。他一開口，整張臉就從中間裂開。',
    hint: '權杖很重，但他是老人。廢掉持杖的手，他就只剩那隻枯手和那張嘴；他的話比他的手更危險。',
    attrs: { str: 14, con: 16, agi: 7, skl: 13, wil: 20 },
    armor: { under: 'gambeson' }, hide: { slash: 1, pierce: 1, blunt: 0 },
    traits: { big: true, unholy: true }, ai: 'smart',
    parts: { head: { name: '戴冠的頭', hp: 0.55 }, armR: { name: '持杖手' }, armL: { name: '枯手' } },
    attacks: [
      { name: '權杖', part: 'armR', w: 3, say: '{A}高舉金色權杖，朝你的{L}砸下', weapon: { name: '主教權杖', weight: 3.2, base: 9, type: 'blunt', acc: 0, crit: 8, critPen: 0.5 } },
      { name: '枯手', part: 'armL', w: 2, say: '{A}伸出那隻又長又細的手，掐向你的{L}', target: ['head', 'torso', 'armR'], fx: { sanity: -5, why: '那隻手冷得像井水。' }, weapon: { name: '枯手', weight: 0.6, base: 6, type: 'slash', acc: 10, crit: 10, critPen: 0.75 } },
      { name: '裂口', part: 'head', w: 1.2, say: '{A}的臉從中間裂開，咬向你的{L}', hit: '那張直立的嘴咬住了{D}的{L}', target: ['armR', 'armL', 'torso', 'head'], fx: { sanity: -10, why: '你看到他嘴裡還有一張臉。' }, weapon: { name: '裂口', weight: 0.4, base: 10, type: 'pierce', acc: -5, crit: 15, critPen: 0.75 } },
    ],
  },
  rat: {
    name: '墓鼠', level: '易', terror: 4,
    desc: '跟狗一樣大的老鼠，吃死人長大的。毛一塊一塊地掉，粉紅色的禿尾巴比牠的身體還長。',
    hint: '咬一口就流血不止，但牠很脆。砍頭最快；砍斷前爪，牠就只剩牙齒。',
    attrs: { str: 5, con: 5, agi: 15, skl: 9, wil: 4 },
    armor: {}, hide: null, traits: {}, ai: 'feral',
    parts: { head: { name: '鼠頭', hp: 0.5 }, armR: { name: '右前爪' }, armL: { name: '左前爪' }, legR: { name: '右後腿' }, legL: { name: '左後腿' } },
    attacks: [
      { name: '啃咬', part: 'head', w: 4, say: '{A}竄到你腳邊，張嘴就咬', hit: '{A}的門牙咬穿了{D}的{L}', target: ['legR', 'legL', 'armR', 'armL'], weapon: { name: '黃門牙', weight: 0.3, base: 5, type: 'pierce', acc: 5, crit: 12, critPen: 0.5, sp: { bleed: 35 } } },
      { name: '抓', part: 'armR', w: 2, say: '{A}用前爪往你的{L}亂抓', target: ['legR', 'legL', 'torso'], weapon: { name: '鼠爪', weight: 0.2, base: 4, type: 'slash', acc: 5, crit: 8, critPen: 0.5 } },
      { name: '撲', part: ['legR', 'legL'], w: 1, say: '{A}後腿一蹬，撲到你臉上', hit: '{A}撞在{D}的{L}上，爪子亂抓', target: ['head', 'torso'], fx: { sanity: -3, why: '牠的尾巴纏上了你的脖子。' }, weapon: { name: '撲擊', weight: 0.5, base: 3, type: 'blunt', acc: 0, crit: 5, critPen: 0.5 } },
    ],
  },
  hound: {
    rip: { legR: { fx: 'weak', note: '斷了後腿就撲不起來：傷害 −40%' }, legL: { fx: 'weak', note: '斷了後腿就撲不起來：傷害 −40%' } }, // 這隻的拆法：廢掉某個部位的特殊後果（engine.js cripple）
    name: '剝皮獵犬', level: '中', terror: 9,
    desc: '屠宰場以前養來看門的狗。有人把牠的皮剝了一半，牠還活著，而且一直都很餓。',
    hint: '跑得比你快，撲上來會把你撞得喘不過氣。牠沒有皮，砍哪裡都會流血：砍斷前腿，牠就撲不起來。',
    attrs: { str: 11, con: 10, agi: 15, skl: 9, wil: 6 },
    armor: {}, hide: null, traits: {}, ai: 'feral',
    parts: { head: { name: '狗頭', hp: 0.5 }, armR: { name: '右前腿' }, armL: { name: '左前腿' }, legR: { name: '右後腿' }, legL: { name: '左後腿' } },
    attacks: [
      { name: '撲咬', part: 'head', w: 4, say: '{A}壓低身子，撲上來咬你的{L}', hit: '{A}的牙齒咬進{D}的{L}，甩頭撕扯', target: ['armR', 'armL', 'legR', 'legL', 'torso'], weapon: { name: '獵犬的牙', weight: 0.6, base: 8, type: 'pierce', acc: 3, crit: 14, critPen: 0.6, sp: { bleed: 20 } } },
      { name: '爪', part: 'armR', w: 2, say: '{A}的前爪往你的{L}刨', weapon: { name: '狗爪', weight: 0.5, base: 5, type: 'slash', acc: 0, crit: 8, critPen: 0.5 } },
      { name: '撞倒', part: ['legR', 'legL'], w: 1, say: '{A}整隻撞了過來', hit: '{A}撞在{D}的{L}上', target: ['torso'], fx: { sta: -15, why: '你被撞得喘不過氣。' }, weapon: { name: '衝撞', weight: 2, base: 4, type: 'blunt', acc: 5, crit: 0, critPen: 0 } },
    ],
  },
  doctor: {
    rip: { armL: { fx: 'smoke', note: '打碎香爐，毒煙會整個噴到你臉上：耐力 −15' } }, // 這隻的拆法：廢掉某個部位的特殊後果（engine.js cripple）
    name: '瘟疫醫生', level: '中', terror: 10,
    desc: '鳥嘴面具裡塞滿了發臭的香草，蠟布長袍拖在地上。他說他是來治病的，只是他治病的方法，是把壞掉的部位切下來。',
    hint: '手術刀專挑手腳，切口很深。香爐的煙會讓你頭昏腦脹、喘不過氣。先廢掉拿刀的手。',
    attrs: { str: 9, con: 10, agi: 11, skl: 15, wil: 12 },
    armor: {}, hide: { slash: 1, pierce: 0, blunt: 0 }, traits: {}, ai: 'smart',
    parts: { head: { name: '鳥嘴面具' }, armR: { name: '持刀手' }, armL: { name: '持爐手' } },
    attacks: [
      { name: '截肢', part: 'armR', w: 4, say: '{A}的手術刀貼著你的{L}劃過去', target: ['armR', 'armL', 'legR', 'legL'], weapon: { name: '截肢刀', weight: 0.4, base: 6, type: 'slash', acc: 8, crit: 15, critPen: 0.75, sp: { bleed: 30, limb: 1.25 } } },
      { name: '香爐', part: 'armL', w: 2, say: '{A}把香爐甩到你面前', hit: '綠色的煙撲在{D}的{L}上', target: ['head'], fx: { sanity: -6, sta: -10, why: '甜得發膩的煙鑽進你的鼻子，牆壁開始呼吸。' }, weapon: { name: '銅香爐', weight: 1.2, base: 4, type: 'blunt', acc: 5, crit: 5, critPen: 0.5 } },
      { name: '鳥嘴', part: 'head', w: 1, say: '{A}低頭用鳥嘴往你身上啄', target: ['torso', 'armR', 'armL'], weapon: { name: '鳥嘴', weight: 0.5, base: 6, type: 'pierce', acc: -5, crit: 10, critPen: 0.5 } },
    ],
  },
  ringer: {
    rip: { legR: { fx: 'stun', note: '他轉不過身，腿一斷就整個倒下：暈一回合' }, legL: { fx: 'stun', note: '他轉不過身，腿一斷就整個倒下：暈一回合' } }, // 這隻的拆法：廢掉某個部位的特殊後果（engine.js cripple）
    name: '敲鐘人', level: '難', terror: 13,
    desc: '修道院的鐘每晚都在響，就是他在敲。三十年的鐘聲把他震聾了，背上的駝峰比頭還大，手裡拖著從大鐘裡拆下來的鐵鐘舌。',
    hint: '鐘舌砸中很容易被打暈，但他慢得要命。他聽不見也轉不過身：砍他的腿，或廢掉拿鐘舌的手。',
    attrs: { str: 16, con: 14, agi: 4, skl: 6, wil: 14 },
    armor: {}, hide: { slash: 1, pierce: 1, blunt: 1 }, traits: { big: true }, ai: 'steady',
    parts: { head: { name: '包著布的頭', hp: 0.5 }, torso: { name: '駝背' }, armR: { name: '拿鐘舌的手', hp: 0.2 }, armL: { name: '左手', hp: 0.18 }, legR: { hp: 0.2 }, legL: { hp: 0.2 } },
    attacks: [
      { name: '鐘舌', part: 'armR', w: 4, say: '{A}掄起鐵鐘舌，像敲鐘一樣往你的{L}撞', hit: '鐘舌撞在{D}的{L}上，嗡的一聲', weapon: { name: '鐵鐘舌', weight: 4.5, base: 6, type: 'blunt', acc: -8, crit: 6, critPen: 0.5, sp: { stun: 25 } } },
      { name: '抓摔', part: 'armL', w: 2, say: '{A}一把揪住你，往牆上摔', hit: '{D}的{L}重重撞在石牆上', target: ['torso', 'head'], fx: { sta: -12, why: '牆上的石頭都撞鬆了。' }, weapon: { name: '大手', weight: 2, base: 5, type: 'blunt', acc: 5, crit: 5, critPen: 0.5 } },
      { name: '嗡鳴', part: 'head', w: 1, say: '{A}張開嘴，喉嚨裡發出跟鐘聲一模一樣的嗡鳴', hit: '那聲音在{D}的頭骨裡迴盪', target: ['head'], fx: { sanity: -8, why: '你數不清鐘響了幾下。' }, weapon: { name: '鐘聲', weight: 0.1, base: 2, type: 'blunt', acc: 20, crit: 0, critPen: 0 } },
    ],
  },
  gargoyle: {
    rip: { armR: { fx: 'weak', note: '石爪一碎，整個身體跟著裂：傷害 −40%' }, armL: { fx: 'weak', note: '石爪一碎，整個身體跟著裂：傷害 −40%' } }, // 這隻的拆法：廢掉某個部位的特殊後果（engine.js cripple）
    name: '石像鬼', level: '難', terror: 12,
    desc: '本來蹲在修道院屋簷上排雨水的石頭怪物。鐘聲停了以後，牠們就一隻一隻爬了下來。',
    hint: '刀砍在石頭上只會崩口，刺更是沒用。拿錘子把牠敲碎。牠不會累，也不會流血。',
    attrs: { str: 13, con: 12, agi: 9, skl: 9, wil: 15 },
    armor: {}, hide: { slash: 1, pierce: 1, blunt: 0 }, resist: { slash: 0.8, pierce: 0.55, blunt: 1.35 },
    traits: { undead: true, bones: true }, ai: 'steady',
    parts: { head: { name: '石頭' }, armR: { name: '右爪' }, armL: { name: '左爪' } },
    attacks: [
      { name: '石爪', part: 'armR', w: 3, say: '{A}的石爪往你的{L}抓下來', weapon: { name: '石爪', weight: 1.5, base: 7, type: 'slash', acc: 0, crit: 8, critPen: 0.5 } },
      { name: '石爪', part: 'armL', w: 2, say: '{A}的左爪橫掃過來', weapon: { name: '石爪', weight: 1.5, base: 6, type: 'slash', acc: 0, crit: 8, critPen: 0.5 } },
      { name: '撲下', part: ['legR', 'legL'], w: 1, say: '{A}張開石翼跳起來，整個壓在你身上', hit: '{A}壓在{D}的{L}上', target: ['torso', 'head'], fx: { sta: -12, why: '你被一整塊石頭壓住。' }, weapon: { name: '石身', weight: 4, base: 5, type: 'blunt', acc: -5, crit: 5, critPen: 0.5 } },
      { name: '咬', part: 'head', w: 1, say: '{A}張開石頭的嘴咬過來', target: ['armR', 'armL', 'torso'], fx: { sanity: -4, why: '石頭不該會動。' }, weapon: { name: '石牙', weight: 0.8, base: 8, type: 'pierce', acc: -5, crit: 10, critPen: 0.5 } },
    ],
  },
  ossuary: {
    name: '納骨堂之王', level: '首領', terror: 16, boss: true,
    desc: '納骨堂最深處，用上百具骨頭拼成的巨大骷髏，頭上還戴著不知道哪個國王的金冠。牠手裡的劍是一整條脊椎磨出來的。',
    hint: '骨頭怕鈍器，刀刺進去只會卡住。打到一半，牠會把散掉的骨頭重新接回去，變得更快。',
    attrs: { str: 15, con: 14, agi: 8, skl: 13, wil: 16 },
    armor: {}, hide: null, resist: { slash: 0.75, pierce: 0.5, blunt: 1.3 },
    traits: { big: true, undead: true, bones: true }, ai: 'smart',
    rage: { at: 0.5, attrs: { agi: 4, skl: 3 }, say: '散落一地的骨頭喀啦喀啦地爬回牠身上。納骨堂之王重新站直，舉劍的速度更快了。', san: -6 },
    parts: { head: { name: '戴冠的頭骨', vital: false, hp: 0.5 }, torso: { name: '胸廓' }, armR: { name: '持劍臂', hp: 0.2 }, armL: { name: '左臂', hp: 0.18 }, legR: { hp: 0.2 }, legL: { hp: 0.2 } },
    attacks: [
      { name: '脊骨劍', part: 'armR', w: 4, say: '{A}舉起脊骨劍，朝你的{L}斬下', weapon: { name: '脊骨劍', weight: 3, base: 8, type: 'slash', acc: 0, crit: 8, critPen: 0.5 } },
      { name: '骨掌', part: 'armL', w: 2, say: '{A}伸出骨掌，扣住你的{L}', target: ['head', 'torso', 'armR'], fx: { sta: -10, why: '那隻手冷得像墓石。' }, weapon: { name: '骨掌', weight: 1.5, base: 6, type: 'slash', acc: 5, crit: 8, critPen: 0.5 } },
      { name: '骨鳴', part: 'head', w: 1, say: '{A}的下顎張開，裡面傳出上百個人同時說話的聲音', hit: '那些聲音在叫{D}的名字', target: ['head'], fx: { sanity: -9, why: '其中一個聲音是你母親。' }, weapon: { name: '骨鳴', weight: 0.1, base: 2, type: 'blunt', acc: 20, crit: 0, critPen: 0 } },
    ],
  },
  stitched: {
    rip: { armR: { fx: 'bleed', note: '肉槌那隻手是縫上去的，一斷就噴血：出血 +3' }, armL: { fx: 'bleed', note: '縫線一斷就噴血：出血 +3' } }, // 這隻的拆法：廢掉某個部位的特殊後果（engine.js cripple）
    name: '縫合巨人', level: '首領', terror: 17, boss: true,
    desc: '屠宰場的人把賣不掉的部位縫在一起，縫成了這個東西。牠身上有好幾種顏色的皮，三隻眼睛不是同一個人的。右手是十幾隻手縫成的一團肉槌。',
    hint: '肉槌砸中很容易昏過去。牠很耐打，但縫線是牠的弱點：打到一半，縫線會崩開，牠會更狂暴，也更容易流血。',
    attrs: { str: 18, con: 17, agi: 5, skl: 7, wil: 8 },
    armor: {}, hide: { slash: 1, pierce: 1, blunt: 1 },
    traits: { big: true }, ai: 'steady',
    rage: { at: 0.5, attrs: { str: 2, agi: 3 }, hide: { slash: -1, pierce: -1 }, say: '牠肚子上的縫線一條一條崩開，裡面的東西流了出來。牠嚎叫一聲，動作反而更快了。', san: -8 },
    parts: { head: { name: '縫起來的頭', hp: 0.5 }, armR: { name: '肉槌', hp: 0.22 }, armL: { name: '左手', hp: 0.18 }, legR: { hp: 0.22 }, legL: { hp: 0.22 } },
    attacks: [
      { name: '肉槌', part: 'armR', w: 4, say: '{A}掄起那團縫在一起的手，往你的{L}砸', hit: '十幾隻手指同時抓住了{D}的{L}', weapon: { name: '肉槌', weight: 5, base: 6, type: 'blunt', acc: -6, crit: 6, critPen: 0.5, sp: { stun: 20 } } },
      { name: '抓起', part: 'armL', w: 2, say: '{A}一把抓住你，把你舉了起來', hit: '{A}把{D}整個人摔在地上', target: ['torso', 'legR', 'legL'], fx: { sta: -15, why: '你撞在地上，肺裡的空氣全被擠了出去。' }, weapon: { name: '大手', weight: 2.5, base: 5, type: 'blunt', acc: 5, crit: 5, critPen: 0.5 } },
      { name: '嘔吐', part: 'head', w: 1, say: '{A}的嘴裂開，吐出一大灘黑色的東西', hit: '黑水潑在{D}的{L}上，裡面有東西在動', target: ['head', 'torso'], fx: { sanity: -7, why: '裡面有一根手指，戴著戒指。' }, weapon: { name: '黑水', weight: 0.5, base: 4, type: 'blunt', acc: 10, crit: 0, critPen: 0 } },
    ],
  },
  abbess: {
    name: '修道院長', level: '首領', terror: 18, boss: true,
    desc: '主教之後，修道院裡最老的修女。她用黑紗蓋著臉，一手拖著行刑用的鐵十字，一手是抽打自己用的苦鞭。她一直在唱詩，從來沒有換過氣。',
    hint: '苦鞭會讓你流血，鐵十字很重。打到一半，她會掀開面紗：做好心理準備。',
    attrs: { str: 14, con: 16, agi: 10, skl: 15, wil: 22 },
    armor: { under: 'gambeson' }, hide: null,
    traits: { unholy: true }, ai: 'smart',
    rage: { at: 0.5, attrs: { str: 2, skl: 2 }, say: '修道院長停下了唱詩。她慢慢掀開面紗——', san: -15, why: '面紗底下什麼都沒有，只有一張一直在動的嘴。' },
    parts: { head: { name: '蒙著黑紗的頭', hp: 0.5 }, armR: { name: '拿十字的手' }, armL: { name: '拿鞭的手' } },
    attacks: [
      { name: '鐵十字', part: 'armR', w: 3, say: '{A}舉起鐵十字，往你的{L}砸下', weapon: { name: '鐵十字', weight: 3.2, base: 8, type: 'blunt', acc: 0, crit: 8, critPen: 0.5 } },
      { name: '苦鞭', part: 'armL', w: 3, say: '{A}甩起苦鞭，鐵釘抽向你的{L}', target: ['armR', 'armL', 'torso', 'head'], weapon: { name: '苦鞭', weight: 0.8, base: 5, type: 'slash', acc: 8, crit: 12, critPen: 0.75, sp: { bleed: 35 } } },
      { name: '聖詠', part: 'head', w: 1, say: '{A}的歌聲忽然拔高', hit: '那個音一直鑽進{D}的牙齒裡', target: ['head'], fx: { sanity: -10, why: '你發現自己也在跟著唱。' }, weapon: { name: '聖詠', weight: 0.1, base: 2, type: 'blunt', acc: 20, crit: 0, critPen: 0 } },
    ],
  },
  butcher: {
    rip: { armL: { fx: 'rage', note: '鉤子一掉，它就只剩下剁：傷害 +30%，但再也鉤不住你' } }, // 這隻的拆法：廢掉某個部位的特殊後果（engine.js cripple）
    name: '屠宰者', level: '極難', terror: 18, boss: true,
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

// 天賦：出身給初階其中一個，其餘照天賦樹（TALENT_TREE）升級時選。效果寫在 engine.js，用 id 判斷
const TALENTS = {
  grapple: { name: '角力大師', note: '攻擊腿部命中 +10%，更容易把牠放倒' },
  exec:    { name: '劊子手',   note: '對失去平衡或倒地的敵人必定暴擊' },
  knee:    { name: '鐵膝',     note: '膝撞不耗耐力、傷害加倍，而且讓牠的耐力大減' },
  counter: { name: '反擊架勢', note: '閃身讓蓄力落空時，立刻還手砍牠一刀' },
  parry:   { name: '格擋大師', note: '防禦時閃避再 +10，持盾格擋再 +15%' },
  brute:   { name: '蠻力',     note: '重擊傷害再 +25%' },
  limbs:   { name: '斷肢者',   note: '攻擊手腳時傷害 +20%' },
  butcher: { name: '屠夫之手', note: '每砍斷或打廢敵人一條肢體，回復 8 生命' },
  grip:    { name: '鐵握',     note: '重擊命中 +10%（握得夠穩，全力揮砍也不失準）' },
  quick:   { name: '迅捷',     note: '先攻 +4；閃身不耗耐力' },
  cold:    { name: '冷血',     note: '所有理智損失減半' },
  thick:   { name: '皮糙肉厚', note: '生命上限 +15%' },
  medic:   { name: '戰地醫護', note: '包紮時同時回復 10 生命' },
  thirst:  { name: '嗜血',     note: '每打贏一場戰鬥，回復 15% 生命' },
  // 職業（6 級三選一）
  cls_exe:   { name: '處刑人',     note: '職業：處決給的生命回復 ×1.5' },
  cls_guard: { name: '鐵衛',       note: '職業：持盾格擋 +10%；沒拿盾時閃避 +5' },
  cls_inq:   { name: '獵魔審判官', note: '職業：對不死、不潔之物傷害 +15%' },
  // 職業天賦
  bleeder:    { name: '放血者', note: '斬擊、刺擊造成出血時多 1 層' },
  guillotine: { name: '斷頭台', note: '敵人生命低於 20% 時砍中頭部，直接跪下等你處決' },
  cruel:      { name: '殘虐',   note: '每卸掉牠一肢，牠下一擊命中 −15' },
  stoic:      { name: '堅忍',   note: '每次受到的傷害 −1' },
  heavy:      { name: '重甲行者', note: '負重造成的閃避懲罰減半' },
  unbroken:   { name: '不倒',   note: '每場一次，致命傷留下 1 點生命' },
  revenge:    { name: '復仇',   note: '被打中之後，你的下一擊傷害 +50%' },
  exorcist:   { name: '驅邪',   note: '對不死、不潔之物暴擊率 +10' },
  faithshield:{ name: '信仰之盾', note: '理智低於一半時閃避 +10' },
  ironwill:   { name: '鐵意志', note: '理智上限 +20' },
  martyrdom:  { name: '殉道',   note: '生命低於 30% 時傷害 +30%' },
  holystrike: { name: '聖光一擊', note: '重擊打中不死、不潔之物的頭，必定暈眩' },
  penance:    { name: '苦修',   note: '每場戰鬥開始理智 +10；「祈禱」處決的理智加倍' },
};

// 天賦樹：初階 2–5 級各二選一 → 6 級選職業 → 職業天賦 8、10、12 級各二選一
const TALENT_TREE = {
  base: [
    { lvl: 2, opts: ['quick', 'thick'] },
    { lvl: 3, opts: ['limbs', 'brute'] },
    { lvl: 4, opts: ['medic', 'cold'] },
    { lvl: 5, opts: ['grip', 'grapple'] },
  ],
  classLvl: 6,
  classes: {
    cls_exe:   [{ lvl: 8, opts: ['exec', 'thirst'] }, { lvl: 10, opts: ['butcher', 'bleeder'] }, { lvl: 12, opts: ['guillotine', 'cruel'] }],
    cls_guard: [{ lvl: 8, opts: ['parry', 'counter'] }, { lvl: 10, opts: ['stoic', 'heavy'] }, { lvl: 12, opts: ['unbroken', 'revenge'] }],
    cls_inq:   [{ lvl: 8, opts: ['exorcist', 'faithshield'] }, { lvl: 10, opts: ['ironwill', 'martyrdom'] }, { lvl: 12, opts: ['holystrike', 'penance'] }],
  },
};
// 依序列出這個騎士的每一層（職業層只有選了職業才展開）
function talentTiers(talents) {
  const T = TALENT_TREE, cls = Object.keys(T.classes).find(c => talents.includes(c));
  return [...T.base, { lvl: T.classLvl, opts: Object.keys(T.classes), cls: true }, ...(cls ? T.classes[cls] : [])];
}

// 出身：決定起始屬性（總和 50）和一點起始物資
const ORIGINS = {
  noble:    { name: '落魄貴族', note: '家道中落的次子，劍術是家教打下的底子。什麼都會一點。', attrs: { str: 11, con: 11, agi: 9, skl: 10, wil: 9 }, weapon: 'longsword', talent: 'grip', gold: 40, perk: '起始錢幣 +20' },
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

const DEFAULT_BUILD = {
  attrs: { str: 11, con: 11, agi: 9, skl: 10, wil: 9 },
  eq: { weapon: 'longsword', shield: 'none', head: 'coif', under: 'gambeson', torso: 'hauberk', coat: 'surcoat', arms: 'none', legs: 'chausses' },
};
