// 一局（roguelike）：地圖、怪物詞綴、戰利品、遺物、事件、營火、商人。
// 與畫面無關；畫面在 ui.js。

const RUN_ROWS = 8; // 第 0 列起點戰鬥 … 第 7 列首領

// 遺物：整局有效的被動能力（效果寫在 engine.js 裡，用 id 判斷）
const RELICS = {
  apron:     { name: '屠夫的圍裙', note: '每打斷或打碎敵人一個部位，回復 6 生命' },
  beads:     { name: '祈禱念珠',   note: '每場戰鬥開始時理智 +8' },
  whetstone: { name: '磨刀石',     note: '斬擊武器傷害 +2' },
  lead:      { name: '灌鉛握柄',   note: '鈍擊武器傷害 +2' },
  fury:      { name: '狂戰士的牙', note: '重擊傷害 ×1.8（原本 ×1.5）' },
  eye:       { name: '獵人之眼',   note: '瞄準軀幹以外的部位，命中 +10' },
  stomach:   { name: '鐵胃',       note: '每回合出血量 -1' },
  flask:     { name: '舊酒壺',     note: '每場戰鬥勝利後回復 8 生命' },
  holywater: { name: '聖水瓶',     note: '對不死者傷害 +3' },
  rabbit:    { name: '兔腳',       note: '暴擊率 +6' },
  tourniquet:{ name: '止血帶',     note: '用繃帶時另外回復 8 生命' },
  martyr:    { name: '殉道者的遺書', note: '生命低於 30% 時傷害 ×1.3' },
  gauntlet:  { name: '鐵手套',     note: '手臂受到的傷害 −2' },
  censer:    { name: '小香爐',     note: '戰鬥中每回合理智 +1' },
};

// 怪物詞綴：讓同一種怪每次都不太一樣
const AFFIXES = {
  rotten:   { name: '腐爛的', note: '更耐打，但動作遲緩', attrs: { con: 3, agi: -2 }, terror: 3 },
  frenzied: { name: '狂暴的', note: '攻擊又狠又準，但不怎麼耐打', attrs: { str: 3, skl: 2, con: -2 } },
  swift:    { name: '敏捷的', note: '很難打中', attrs: { agi: 3 } },
  hide:     { name: '硬皮的', note: '皮膚像皮革一樣厚', hide: { slash: 2, pierce: 2, blunt: 1 } },
  huge:     { name: '巨大的', note: '身形龐大，容易打中，但血量多', attrs: { con: 3, str: 1 }, big: true, terror: 4 },
};

const ROOMS = {
  fight: { name: '戰鬥', icon: '⚔', note: '一隻怪物。打贏了有錢和經驗。' },
  elite: { name: '菁英', icon: '☠', note: '更強的怪物，給更多錢。' },
  event: { name: '事件', icon: '?', note: '黑暗裡有什麼東西。' },
  camp:  { name: '營火', icon: '▲', note: '休息，或是把骨頭接回去。' },
  shop:  { name: '商人', icon: '$', note: '用錢幣換東西。' },
  trap:  { name: '陷阱', icon: '⚠', note: '機關。看屬性過關，失敗會受傷或骨折。' },
  chest: { name: '寶箱', icon: '▣', note: '可能有錢、補給或遺物，也可能有機關。' },
  shrine:{ name: '神龕', icon: '✝', note: '付出代價，換取祝福。' },
  boss:  { name: '首領', icon: '♛', note: '這一層的主人。' },
};

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const wpick = (pairs) => { let r = Math.random() * pairs.reduce((s, [, w]) => s + w, 0); for (const [v, w] of pairs) if ((r -= w) < 0) return v; return pairs[0][0]; };

function genMap() {
  const map = [];
  for (let r = 0; r < RUN_ROWS; r++) {
    if (r === 0) { map.push([{ type: 'fight' }]); continue; }
    if (r === RUN_ROWS - 1) { map.push([{ type: 'boss' }]); continue; }
    const n = r === RUN_ROWS - 2 ? 2 : 2 + (Math.random() < 0.5 ? 1 : 0);
    let types;
    if (r === RUN_ROWS - 2) types = ['camp', pick(['shop', 'event'])]; // 首領前一定有營火可選
    else {
      const w = [['fight', 38], ['event', 17], ['trap', 8], ['chest', 8], ['shrine', r >= 2 ? 6 : 0], ['elite', r >= 2 ? 14 : 0], ['shop', r >= 2 ? 10 : 0], ['camp', r >= 3 ? 12 : 0]];
      types = [];
      while (types.length < n) { const t = wpick(w); if (!types.includes(t) || t === 'fight') types.push(t); }
      if (!types.includes('fight') && !types.includes('elite')) types[0] = 'fight'; // 每列至少有一場仗可打
    }
    map.push(shuffle(types).map(type => ({ type })));
  }
  return map;
}

// 鎧甲獸人的裝備：四個等級，每個欄位從同級或低一級裡隨便挑，所以每一隻都穿得不一樣
const ORC_KITS = [
  { name: '', head: ['none', 'cervelliere', 'kettle'], under: ['gambeson', 'none'], torso: ['none'], coat: ['none'], arms: ['none', 'leather'], legs: ['none'], weapon: ['woodaxe', 'cudgel', 'hatchet'] },
  { name: '鎖甲', head: ['nasal', 'kettle', 'coif'], under: ['gambeson'], torso: ['haubergeon', 'hauberk'], coat: ['none', 'surcoat'], arms: ['leather'], legs: ['chausses', 'none'], weapon: ['bearded', 'morningstar', 'falchion'] },
  { name: '鐵甲', head: ['bascinet', 'greathelm', 'kettle'], under: ['jack', 'gambeson'], torso: ['brigandine', 'coatofplates'], coat: ['none'], arms: ['splinted'], legs: ['splinted', 'poleyns'], weapon: ['daneaxe', 'warhammer', 'glaive'] },
  { name: '板甲', head: ['sallet', 'barbute', 'greatbascinet'], under: ['gambeson'], torso: ['munition', 'globose'], coat: ['none'], arms: ['munition', 'earlyplate'], legs: ['tassets', 'munition'], weapon: ['pollaxe', 'maul', 'bardiche'] },
];
function dressOrc(m, tier) {
  tier = clamp(tier, 0, ORC_KITS.length - 1);
  const K = ORC_KITS[tier], low = ORC_KITS[Math.max(0, tier - 1)];
  m.armor = {};
  for (const slot of ['head', 'under', 'torso', 'coat', 'arms', 'legs']) {
    const id = pick(Math.random() < 0.7 ? K[slot] : low[slot]);
    if (ARMOR[slot][id]) m.armor[slot] = id;
  }
  const w = pick(K.weapon);
  m.weapon = w;
  for (const a of m.attacks) if (a.main) a.weapon = w;
  if (K.name) m.name = K.name + m.name.replace('鎧甲', '');
  m.terror += tier * 2;
}

// 戰場地形：第二列以後的戰鬥，約三成在特殊地形上；每個區域有自己常見的地形
const REGION_ARENAS = { crypt: [['dark', 3], ['chapel', 2], ['narrow', 2], ['miasma', 1]], abattoir: [['blood', 3], ['miasma', 2], ['narrow', 2], ['moon', 1]], abbey: [['chapel', 2], ['moon', 2], ['dark', 2], ['blood', 1]] };
function arenas(map, region) {
  map.forEach((row, r) => row.forEach(n => { if (r >= 1 && (n.type === 'fight' || n.type === 'elite') && Math.random() < 0.32) n.arena = wpick(REGION_ARENAS[region] || REGION_ARENAS.crypt); }));
  return map;
}

// 依深度與詞綴做出一隻怪
// opt.up：區域額外加的強度；opt.force：指定詞綴；opt.name：首領的名字
function makeMonster(id, row, nAffix, opt = {}) {
  const m = JSON.parse(JSON.stringify(MONSTERS[id]));
  const up = (m.boss ? 0 : row < 2 ? -1 : Math.floor(row / 3)) + (opt.up || 0);
  for (const k in m.attrs) m.attrs[k] += up;
  const keys = opt.force || shuffle(Object.keys(AFFIXES)).slice(0, nAffix);
  const names = [];
  for (const k of keys) {
    const a = AFFIXES[k];
    for (const s in a.attrs || {}) m.attrs[s] = Math.max(3, m.attrs[s] + a.attrs[s]);
    if (a.hide) { m.hide = m.hide || { slash: 0, pierce: 0, blunt: 0 }; for (const t in a.hide) m.hide[t] += a.hide[t]; }
    if (a.big) m.traits = { ...m.traits, big: true };
    m.terror += a.terror || 0;
    names.push(a.name);
  }
  m.name = opt.name || names.join('') + m.name;
  m.affixes = keys.map(k => AFFIXES[k]);
  m.id = id;
  if (id === 'warorc') dressOrc(m, Math.floor((opt.up || 0) + row / 4 + Math.random() * 1.6 - 0.4));
  if (opt.intro) m.intro = opt.intro;
  return m;
}

// ---------- 騎士本人（跨越每一趟出征）----------
const HERO_KEYS = ['attrs', 'eq', 'bag', 'lvl', 'xp', 'points', 'bandages', 'potions', 'gold', 'parts', 'san', 'talents', 'talentPicks', 'talentOffer'];
const clone = o => JSON.parse(JSON.stringify(o));
function newHero(build) {
  return {
    attrs: { ...build.attrs },
    eq: { weapon: build.eq.weapon, shield: 'none', head: 'coif', under: 'gambeson', torso: 'none', coat: 'none', arms: 'leather', legs: 'none' },
    bag: [], lvl: 1, xp: 0, points: 0, bandages: 3, potions: 1, gold: 20, parts: {}, san: null, relics: [],
    talents: build.talent && TALENTS[build.talent] ? [build.talent] : [], talentPicks: 0, talentOffer: null,
  };
}

// ---------- 區域 ----------
const REGIONS = {
  crypt: {
    name: '墓園地窖', note: '城外的老墓園底下。食屍鬼在棺材之間築了巢，死人從墳裡爬了出來，哥布林跟著來撿剩的。老鼠吃死人吃到跟狗一樣大，最深的墓室裡還有骷髏守著門。', up: 0, extra: 0,
    foes: [['ghoul', 36], ['zombie', 28], ['goblin', 26], ['skeleton', 10]], // 墓鼠先拿掉：以人形、有血肉的怪物為主
    boss: { id: 'ghoul', name: '食屍鬼之母', force: ['huge', 'rotten', 'frenzied'], up: 1, say: '巢穴最深處，一個腫脹的身影從骨堆裡站了起來。' },
    // 第一次一定是 boss；打倒之後，再來會從 bosses 裡隨機挑一個
    alts: [
      { id: 'ossuary', name: '納骨堂之王', say: '納骨堂的門自己開了。骨堆動了起來，一塊一塊拼成一個比門還高的東西，頭上的金冠在火光裡閃了一下。' },
      { id: 'zombie', name: '腐王', force: ['huge', 'rotten'], up: 3, say: '最大的那座墳整個裂開。爬出來的東西胖得像頭牛，壽衣上還掛著主教的十字架。' },
    ],
  },
  abattoir: {
    name: '廢棄屠宰場', note: '鎮上的舊屠宰場，十年前就關了。最近夜裡又傳出剁肉的聲音，還有獸人在門口站崗。被剝了皮的狗在院子裡遊蕩，一個戴鳥嘴面具的醫生在裡面「看診」。', up: 1, extra: 1, needs: 'crypt',
    foes: [['orc', 18], ['warorc', 20], ['hound', 20], ['doctor', 16], ['ghoul', 12], ['zombie', 8], ['goblin', 10]],
    boss: { id: 'butcher', name: '屠宰者', force: [], up: 0, say: '鐵鉤上掛滿了東西。最大的那個轉過身來。' },
    alts: [
      { id: 'stitched', name: '縫合巨人', say: '冷藏室的門被從裡面撞開。走出來的東西身上有好幾種顏色的皮，每一塊都用粗麻線縫在一起。' },
      { id: 'orc', name: '獸人督軍', force: ['huge', 'hide'], up: -2, say: '屠宰場的院子裡插滿了長矛，每根上面都有一顆頭。一個比其他獸人都高的身影從後面走了出來。' },
    ],
  },
  abbey: {
    name: '無聲修道院', note: '山上的修道院。主教上個月帶著修士們走進去之後，鐘聲就停了。最近又開始響，但沒有人在敲——至少不是活人在敲。屋簷上的石像鬼也不在原來的位置了。', up: 2, extra: 1, needs: 'abattoir', final: true,
    foes: [['cultist', 42], ['gargoyle', 12], ['ringer', 8], ['zombie', 12], ['ghoul', 10], ['orc', 4], ['warorc', 10], ['doctor', 8]],
    boss: { id: 'bishop', name: '主教', force: [], up: 0, say: '祭壇前跪著一個穿白袍的人。他站起來轉過身，金冠底下那張臉，從中間慢慢裂開了。' },
    alts: [
      { id: 'abbess', name: '修道院長', say: '唱詩班的位置上只坐著一個人。她蒙著黑紗，一直在唱，聲音從四面八方的牆裡傳出來。' },
      { id: 'gargoyle', name: '鐘樓的守望者', force: ['huge'], up: -1, say: '鐘樓頂上傳來石頭摩擦的聲音。屋簷上最大的那一隻石像鬼，慢慢轉過頭來看你。' },
    ],
  },
};
const REGION_ORDER = ['crypt', 'abattoir', 'abbey'];
const regionOpen = (town, id) => !REGIONS[id].needs || town.cleared[REGIONS[id].needs];

// 一趟出征：從騎士身上複製一份，地牢裡的變化都記在這份上，回城再寫回去
function newRun(hero, region = 'crypt', cleared = false) {
  const h = clone(hero), alts = REGIONS[region].alts || [];
  return {
    ...h, v: 2, region, bossIx: cleared ? Math.floor(Math.random() * (alts.length + 1)) : 0, row: -1, map: arenas(genMap(), region), hp: null, relics: [], kills: 0, over: null,
    tally: { kills: 0, elites: 0, arms: 0, legs: 0, boss: false },
    snap: clone({ gold: h.gold, bag: h.bag, eq: h.eq, bandages: h.bandages, potions: h.potions }),
  };
}
// 這一趟的首領：0 是主線首領，1 以後是 alts
const runBoss = run => { const R = REGIONS[run.region || 'crypt']; return (run.bossIx && R.alts && R.alts[run.bossIx - 1]) || R.boss; };
function runMonster(run, node) {
  const R = REGIONS[run.region || 'crypt'];
  if (node.type === 'boss') { const B = runBoss(run); return makeMonster(B.id, run.row, 0, { force: B.force || [], up: B.up || 0, name: B.name, intro: B.say }); }
  const n = node.type === 'elite' ? 2 : (Math.random() < 0.6 ? 1 : 0) + (R.extra && Math.random() < 0.5 ? 1 : 0);
  const m = makeMonster(wpick(R.foes), run.row, Math.min(3, n), { up: R.up });
  if (node.arena) m.arena = node.arena;
  return m;
}
// 一場仗打完，記下委託要的數字
function tallyFight(run, c) {
  const t = run.tally, e = c.e.parts;
  t.kills++;
  if (c.node.type === 'elite') t.elites++;
  if (c.node.type === 'boss') t.boss = true;
  t.arms += ['armR', 'armL'].filter(k => e[k] && e[k].state === 'severed').length;
  t.legs += ['legR', 'legL'].filter(k => e[k] && e[k].state === 'severed').length;
}

// ---------- 城鎮 ----------
const QUEST_KINDS = [
  { kind: 'kill', n: [3, 5], gold: 8, giver: '守夜人老韓', say: n => `「晚上又有人被拖走了。去下面殺掉 ${n} 隻，讓牠們知道怕。」`, goal: (n, r) => `在${r}殺死 ${n} 隻怪物` },
  { kind: 'arms', n: [2, 4], gold: 12, giver: '藥劑師茵娜', say: n => `「我需要牠們的爪子做藥，${n} 隻。用砍的，別給我燒焦的。」`, goal: (n, r) => `在${r}砍下 ${n} 隻手臂` },
  { kind: 'legs', n: [1, 3], gold: 15, giver: '屠夫的遺孀', say: n => `「讓牠們用爬的。${n} 條腿，我要親眼看到。」`, goal: (n, r) => `在${r}砍斷 ${n} 條腿` },
  { kind: 'elites', n: [1, 2], gold: 25, giver: '衛兵隊長', say: n => `「有幾隻特別大的在帶頭。宰掉 ${n} 隻，賞金照付。」`, goal: (n, r) => `在${r}擊敗 ${n} 隻菁英` },
];
const BOSS_QUEST = { crypt: { giver: '神父馬修', say: '「墓園底下有個東西在生小孩。主教要它死。」', gold: 80 }, abattoir: { giver: '鎮長', say: '「屠宰場的事……別問我知道什麼。把它處理掉，這袋錢是你的。」', gold: 150 } , abbey: { giver: '神父馬修', say: '「主教……他叫你下墓園的時候，就已經不對勁了。去修道院，讓鐘聲停下來。」', gold: 150 } };
const QUEST_MAX = 2;
function rollBoard(town) {
  const open = REGION_ORDER.filter(id => regionOpen(town, id));
  const out = [];
  for (const id of open) if (!town.cleared[id] && !town.quests.some(q => q.kind === 'boss' && q.region === id)) out.push({ kind: 'boss', region: id, n: 1, gold: BOSS_QUEST[id].gold, giver: BOSS_QUEST[id].giver, say: BOSS_QUEST[id].say });
  for (const k of shuffle(QUEST_KINDS.slice())) {
    if (out.length >= 4) break;
    const region = pick(open), n = k.n[0] + Math.floor(Math.random() * (k.n[1] - k.n[0] + 1));
    const mult = { abattoir: 1.6, abbey: 2.2 }[region] || 1;
    out.push({ kind: k.kind, region, n, gold: Math.round(k.gold * n * mult + 10), giver: k.giver, say: k.say(n) });
  }
  return out;
}
const questGoal = q => q.kind === 'boss' ? `討伐${REGIONS[q.region].name}的${REGIONS[q.region].boss.name}` : QUEST_KINDS.find(k => k.kind === q.kind).goal(q.n, REGIONS[q.region].name);
function newTown(build) {
  const town = { v: 1, hero: newHero(build), quests: [], cleared: {}, day: 1, trips: 0, log: [] };
  town.board = rollBoard(town);
  return town;
}
// 出征結束回城：win / retreat 帶回所有東西；dead 被拖回來，這趟撿到的東西和錢都沒了
function returnHome(town, run, how) {
  const msgs = [];
  if (how === 'dead') {
    Object.assign(run, clone(run.snap));
    run.san = Math.max(20, Math.round((run.san ?? 40)));
    msgs.push('你醒來時躺在教堂的長椅上。有人把你從地牢口拖了回來，但你身上的錢和這趟撿到的東西全都不見了。');
  }
  for (const k of HERO_KEYS) town.hero[k] = clone(run[k]);
  town.kills = (town.kills || 0) + (run.tally.kills || 0);
  if (how !== 'dead') {
    for (const q of town.quests) if (q.region === run.region) q.prog = Math.min(q.n, (q.prog || 0) + (q.kind === 'boss' ? (run.tally.boss ? 1 : 0) : run.tally[q.kind] || 0));
    if (run.tally.boss && !town.cleared[run.region]) {
      town.cleared[run.region] = true;
      msgs.push(`${REGIONS[run.region].boss.name}死了。鎮上的人看你的眼神不一樣了。`);
      const nxt = REGION_ORDER.find(id => REGIONS[id].needs === run.region);
      if (nxt) msgs.push(`新的地點開放了：${REGIONS[nxt].name}。`);
      if (REGIONS[run.region].final) town.ending = 'pending';
    }
    for (const q of town.quests.filter(q => q.prog >= q.n)) { town.hero.gold += q.gold; msgs.push(`${q.giver}付給你 ${q.gold} 枚錢幣。（委託完成：${questGoal(q)}）`); }
    town.quests = town.quests.filter(q => !(q.prog >= q.n));
  }
  town.hero.hp = null; // 回城睡一覺，生命回滿
  town.day++; town.trips++;
  town.board = rollBoard(town).filter(b => !town.quests.some(q => q.kind === b.kind && q.region === b.region));
  return msgs;
}
// 價格：護甲看防護總和（連它順便蓋住的部位一起算），外衣看理智、緊身衣看閃避；盾看格擋；特殊武器貴 30
const protTotal = p => p ? p.slash + p.pierce + p.blunt : 0;
function armorPrice(slot, id) {
  if (slot === 'shield') return Math.round(10 + SHIELDS[id].block * 2.6);
  const it = ARMOR[slot][id];
  let p = protTotal(it.prot);
  for (const k in it.covers || {}) p += protTotal(it.covers[k]);
  return Math.round(6 + p * 3.3 + (it.san || 0) * 2 + (it.eva || 0) * 5);
}
// 劍依做工等級定價；其他武器：基本價＋傷害，特殊的貴 30
const weaponPrice = id => { const w = WEAPONS[id]; return w.grade ? [0, 30, 55, 110, 190][w.grade] + w.base * 3 : 30 + Math.round(w.base * 2) + (w.rare ? 30 : 0); };
// 鐵匠：武器和護甲只有這裡買得到。group 給畫面分頁用
function smithStock() {
  const out = [];
  for (const slot of ARMOR_SLOTS) for (const id in ARMOR[slot]) if (id !== 'none') out.push({ kind: 'armor', slot, id, group: slot, price: armorPrice(slot, id) });
  for (const id in SHIELDS) if (id !== 'none') out.push({ kind: 'armor', slot: 'shield', id, group: 'shield', price: armorPrice('shield', id) });
  for (const id in WEAPONS) out.push({ kind: 'weapon', id, group: 'weapon', price: weaponPrice(id) });
  return out;
}
// 舊存檔：把舊的護甲 id 換成新的考究目錄
function migrateEq(eq) {
  if (!eq || 'under' in eq) return eq;
  const old = { ...eq };
  for (const slot in GEAR_MIGRATE) if (GEAR_MIGRATE[slot][eq[slot]]) eq[slot] = GEAR_MIGRATE[slot][eq[slot]];
  eq.under = eq.under || (['gambeson', 'huntjack'].includes(old.torso) ? (old.torso === 'huntjack' ? 'jack' : 'gambeson') : 'none');
  eq.coat = eq.coat || (old.torso === 'templar' ? 'templar' : 'none');
  for (const slot of ARMOR_SLOTS) if (!eq[slot] || !ARMOR[slot][eq[slot]]) eq[slot] = 'none';
  if (!SHIELDS[eq.shield]) eq.shield = 'none';
  return eq;
}
function migrateBag(bag) {
  return (bag || []).map(it => {
    if (it.kind !== 'armor') return it;
    const m = GEAR_MIGRATE[it.slot] && GEAR_MIGRATE[it.slot][it.id];
    let slot = it.slot, id = m || it.id;
    if (slot === 'torso' && (it.id === 'gambeson' || it.id === 'huntjack')) { slot = 'under'; id = it.id === 'gambeson' ? 'gambeson' : 'jack'; }
    const ok = slot === 'shield' ? SHIELDS[id] : ARMOR[slot] && ARMOR[slot][id];
    return ok && id !== 'none' ? { kind: 'armor', slot, id } : null;
  }).filter(Boolean);
}
const SUPPLIES = [{ kind: 'supply', bandages: 1, potions: 0, price: 5 }, { kind: 'supply', bandages: 0, potions: 1, price: 15 }];
const BONE_PRICE = 15, CALM_PRICE = 12;

// 目前這一局主角的上限值（用引擎算）
function runStats(run) {
  const f = makeFighter({ attrs: run.attrs, eq: run.eq }, true, run);
  return { f, d: derive(f) };
}

// 戰後把狀態帶回這一局：骨折留著，其他部位的小傷癒合
function absorbFight(run, c) {
  run.hp = Math.max(1, Math.round(c.p.hp));
  run.san = Math.round(c.p.san);
  run.bandages = c.p.bandages;
  run.parts = {};
  for (const id in c.p.parts) if (c.p.parts[id].state === 'fractured') run.parts[id] = { state: 'fractured' };
  // 戰後喘口氣、處理傷口：回復 20% 生命
  const max = runStats(run).d.maxHP;
  run.hp = Math.min(max, run.hp + Math.round(max * 0.2) + (run.relics.includes('flask') ? 8 : 0));
}

function heal(run, n) { const max = runStats(run).d.maxHP; const before = run.hp ?? max; run.hp = Math.min(max, before + n); return run.hp - before; }
function calm(run, n) { const max = runStats(run).f.maxSan; const before = run.san ?? max; run.san = clamp(before + n, 0, max); return run.san - before; }
const fractures = run => Object.keys(run.parts).filter(id => run.parts[id].state === 'fractured');

// 戰利品：打贏只掉錢（和經驗）。越深、越強的怪、越危險的區域給越多
function fightGold(run, elite) {
  const mult = { abattoir: 1.35, abbey: 1.7 }[run.region] || 1;
  const row = Math.max(0, run.row);
  return Math.round(((elite ? 34 : 14) + row * (elite ? 4 : 3) + Math.random() * (elite ? 15 : 10)) * mult);
}

function describe(o) {
  if (o.kind === 'armor') {
    const it = o.slot === 'shield' ? SHIELDS[o.id] : ARMOR[o.slot][o.id];
    const where = { head: '頭部', under: '內襯', torso: '身甲', coat: '外衣', arms: '手臂', legs: '腿部', shield: '盾牌' }[o.slot];
    const pr = p => `${p.slash}/${p.pierce}/${p.blunt}`;
    const cov = Object.entries(it.covers || {}).map(([k, p]) => `${{ arms: '手臂', legs: '腿' }[k]}+${pr(p)}`).join('・');
    const extra = [it.acc ? '命中 ' + it.acc : '', it.eva ? '閃避 +' + it.eva : '', it.san ? '戰鬥開始理智 +' + it.san : ''].filter(Boolean).join('・');
    return { title: it.name, en: it.en || '', years: it.years || '', hist: it.note || '', sub: `${where}・${it.weight} kg${it.years ? '・' + it.years : ''}`,
      note: o.slot === 'shield' ? `格擋 ${it.block}%` : `斬/刺/鈍 ${pr(it.prot)}${cov ? '・' + cov : ''}${extra ? '・' + extra : ''}` };
  }
  if (o.kind === 'weapon') { const w = WEAPONS[o.id]; return { title: w.name, years: w.years || '', sub: `武器・${w.weight} kg・${DMG[w.type]} ${w.base}${w.hands === 2 ? '・雙手' : ''}・力量 ${w.req}${w.reqAgi ? '・敏捷 ' + w.reqAgi : ''}${w.years ? '・' + w.years : ''}`, note: w.note + '（替換現在的武器）' }; }
  if (o.kind === 'relic') return { title: RELICS[o.id].name, sub: '遺物', note: RELICS[o.id].note };
  if (o.kind === 'gold') return { title: `${o.n} 枚錢幣${o.bandages ? `＋繃帶 ×${o.bandages}` : ''}`, sub: '戰利品', note: '帶回鎮上，去鐵匠那裡換好裝備' };
  if (o.kind === 'supply') return o.potions ? { title: '療傷藥水', sub: '補給', note: '在地圖上喝，回復 40% 生命' } : { title: `繃帶 ×${o.bandages}`, sub: '補給', note: '戰鬥中止血' };
  return { title: '?', sub: '', note: '' };
}

// ---------- 背包與裝備 ----------
const BAG_MAX = 12;
const itemName = it => it.kind === 'weapon' ? WEAPONS[it.id].name : it.slot === 'shield' ? SHIELDS[it.id].name : ARMOR[it.slot][it.id].name;
const isEmpty = (slot, id) => id === 'none';
// 撿到的裝備放進背包；背包滿了就拿不了
function take(run, o) {
  if (o.kind === 'armor' || o.kind === 'weapon') {
    if (run.bag.length >= BAG_MAX) return false;
    run.bag.push({ kind: o.kind, slot: o.kind === 'weapon' ? 'weapon' : o.slot, id: o.id });
    return true;
  }
  if (o.kind === 'relic') run.relics.push(o.id);
  if (o.kind === 'gold') { run.gold += o.n; run.bandages += o.bandages || 0; }
  if (o.kind === 'supply') { run.bandages += o.bandages || 0; run.potions += o.potions || 0; }
  return true;
}
// 穿上背包裡第 i 件，換下來的放回背包
function equip(run, i) {
  const it = run.bag[i];
  if (!it) return '';
  const old = run.eq[it.slot];
  run.bag.splice(i, 1);
  run.eq[it.slot] = it.id;
  if (old && !isEmpty(it.slot, old)) run.bag.push({ kind: it.kind, slot: it.slot, id: old });
  // 雙手武器：盾收進背包
  if (it.slot === 'weapon' && WEAPONS[it.id].hands === 2 && run.eq.shield !== 'none') { run.bag.push({ kind: 'armor', slot: 'shield', id: run.eq.shield }); run.eq.shield = 'none'; }
  if (it.slot === 'shield' && WEAPONS[run.eq.weapon].hands === 2) return `${itemName(it)}：雙手武器沒辦法同時持盾，先換成單手武器才有效果。`;
  clampHP(run);
  return `你換上了${itemName(it)}。`;
}
// 卸下某個欄位（武器不能空著）
function unequip(run, slot) {
  if (slot === 'weapon' || run.eq[slot] === 'none' || run.bag.length >= BAG_MAX) return;
  run.bag.push({ kind: 'armor', slot, id: run.eq[slot] });
  run.eq[slot] = 'none';
}
function clampHP(run) { if (run.hp != null) run.hp = Math.min(run.hp, runStats(run).d.maxHP); }
// 背包裡的東西可以賣給商人，或直接丟掉
const sellPrice = it => Math.round((it.kind === 'weapon' ? weaponPrice(it.id) : armorPrice(it.slot, it.id)) * 0.35);

// ---------- 經驗與升級 ----------
const XP_FOR = { fight: 10, elite: 25, boss: 40 };
const xpNeed = lvl => 15 + lvl * 10; // 升到下一級要的經驗（25、35、45…）
const ATTR_CAP = 20;
// 回傳這次升了幾級
function gainXP(run, n) {
  run.xp += n;
  let ups = 0;
  while (run.xp >= xpNeed(run.lvl)) {
    run.xp -= xpNeed(run.lvl); run.lvl++; run.points += 2; ups++;
    if ((run.lvl - 1) % 3 === 0) run.talentPicks = (run.talentPicks || 0) + 1; // 4、7、10…級多一個天賦
    const max = runStats(run).d.maxHP;
    run.hp = Math.min(max, (run.hp ?? max) + Math.round(max * 0.3));
  }
  return ups;
}
// 天賦：要選的時候才擲出三個（存起來，重新整理也不會換）
function talentOffer(h) {
  h.talents ||= [];
  if (!h.talentPicks) return null;
  if (!h.talentOffer) h.talentOffer = shuffle(Object.keys(TALENTS).filter(k => !h.talents.includes(k))).slice(0, 3);
  return h.talentOffer;
}
function learn(h, id) {
  if (!h.talentPicks || !(h.talentOffer || []).includes(id)) return;
  const before = runStats(h).d.maxHP;
  h.talents.push(id); h.talentPicks--; h.talentOffer = null;
  if (h.hp != null) h.hp += runStats(h).d.maxHP - before;
}
function raise(run, id) {
  if (run.points <= 0 || run.attrs[id] >= ATTR_CAP) return;
  const before = runStats(run).d.maxHP;
  run.attrs[id]++; run.points--;
  // 體質加了，生命上限跟著漲，目前生命也一起漲
  const after = runStats(run).d.maxHP;
  if (run.hp != null) run.hp += after - before;
}

function shopStock(run) {
  const relics = shuffle(Object.keys(RELICS).filter(k => !run.relics.includes(k))).slice(0, 2).map(id => ({ kind: 'relic', id }));
  const offers = [...relics, { kind: 'supply', bandages: 2, potions: 0 }, { kind: 'supply', bandages: 0, potions: 1 }];
  const price = o => o.kind === 'relic' ? 40 : o.potions ? 15 : 10;
  return [...offers.map(o => ({ ...o, price: price(o) })), { kind: 'setbone', price: 20 }];
}

// 事件：每個選項回傳一段結果文字；可能改變這一局的狀態
const EVENTS = [
  {
    title: '血跡斑斑的祭壇', text: '一座石祭壇，凹槽裡的血還沒乾。上面擺著一樣東西，像是在等人用血來換。',
    choices: [
      { label: '割開手掌，獻上鮮血（生命 -12）', go: run => { run.hp = Math.max(1, (run.hp ?? runStats(run).d.maxHP) - 12); const r = Object.keys(RELICS).filter(k => !run.relics.includes(k)); if (!r.length) return '祭壇喝下了你的血，什麼也沒給你。'; const k = pick(r); run.relics.push(k); return `血滲進石頭裡。你拿起了「${RELICS[k].name}」：${RELICS[k].note}。`; } },
      { label: '離開', go: () => '你轉身走開，背後好像有什麼東西嘆了口氣。' },
    ],
  },
  {
    title: '一具新鮮的屍體', text: '一個冒險者倒在牆邊，背包還在。他的手指好像動了一下。',
    choices: [
      { label: '翻找他的背包', go: run => { if (Math.random() < 0.6) { const g = 10 + Math.floor(Math.random() * 15); run.gold += g; run.bandages += 1; return `你找到 ${g} 枚錢幣和一卷繃帶。`; } run.hp = Math.max(1, (run.hp ?? runStats(run).d.maxHP) - 10); calm(run, -10); return '屍體猛地抓住你的手腕，指甲陷進肉裡。你掙脫了，但手在發抖。（生命 -10、理智 -10）'; } },
      { label: '替他闔上雙眼', go: run => { calm(run, 12); return '你替他闔上眼睛，低聲說了幾句。心裡踏實了一點。（理智 +12）'; } },
    ],
  },
  {
    title: '可疑的藥水', text: '架上有一瓶冒著泡的暗紅色藥水，瓶口還溫溫的。',
    choices: [
      { label: '喝下去', go: run => { if (Math.random() < 0.55) { const h = heal(run, Math.round(runStats(run).d.maxHP * 0.5)); return `一股熱流湧遍全身，傷口在發癢。（生命 +${h}）`; } calm(run, -18); return '味道像鐵鏽。接下來幾分鐘，你一直聽見有人在笑。（理智 -18）'; } },
      { label: '收起來帶走', go: run => { if (Math.random() < 0.5) { run.potions += 1; return '你小心地塞好瓶口，收進背包。（藥水 +1）'; } return '瓶子在你手裡裂開，藥水流了一地。'; } },
      { label: '不碰', go: () => '你決定不冒這個險。' },
    ],
  },
  {
    title: '低語的井', text: '井底傳來低語，像是在叫你的名字。井邊有一堆生鏽的錢幣。',
    choices: [
      { label: '投下 10 枚錢幣', ok: run => run.gold >= 10, go: run => { run.gold -= 10; calm(run, 25); return '低語停了。你第一次覺得這裡很安靜。（理智 +25）'; } },
      { label: '把手伸進井裡', go: run => { if (Math.random() < 0.5) { const k = pick(ATTRS).id; run.attrs[k] += 1; return `冰冷的手握住了你。等你抽回來，你覺得自己變了。（${ATTRS.find(a => a.id === k).name} +1）`; } calm(run, -15); run.hp = Math.max(1, (run.hp ?? runStats(run).d.maxHP) - 6); return '有東西咬了你一口。（生命 -6、理智 -15）'; } },
      { label: '離開', go: () => '你捂住耳朵快步走過。' },
    ],
  },
  {
    title: '垂死的同袍', text: '一個和你一樣的騎士靠在牆上，盔甲被撕開了。「拜託……給我一卷繃帶……」',
    choices: [
      { label: '給他一卷繃帶', ok: run => run.bandages > 0, go: run => { run.bandages -= 1; calm(run, 10); if (Math.random() < 0.5) { const g = 20; run.gold += g; return `他塞給你一袋錢幣。「拿著……我用不到了。」（錢幣 +${g}、理智 +10）`; } return '他握了握你的手，閉上了眼睛。（理智 +10）'; } },
      { label: '拿走他的錢袋', go: run => { calm(run, -12); run.gold += 25; return '你從他腰間扯下錢袋。他看著你，什麼也沒說。（理智 -12、錢幣 +25）'; } },
      { label: '離開', go: () => '你沒有回頭。' },
    ],
  },
  {
    title: '上鎖的鐵箱', text: '牆角有一口包鐵的箱子，鎖已經鏽死了。箱縫裡透出一點金屬的光。',
    choices: [
      { label: '硬撬開（看力量）', go: run => { if (Math.random() * 20 < run.attrs.str) { const g = 30 + Math.floor(Math.random() * 20); run.gold += g; return `鎖「啪」一聲斷了。箱子裡是某個貴族藏起來的錢。（錢幣 +${g}）`; } hurtRun(run, 8); return '撬棍一滑，你的手指被夾在箱蓋底下。（生命 -8）'; } },
      { label: '用武器的柄頭砸鎖', go: run => { if (Math.random() < 0.5) { run.gold += 15; run.bandages += 1; return '鎖砸開了。裡面有一點錢和一卷乾淨的布。（錢幣 +15、繃帶 +1）'; } calm(run, -6); return '敲擊聲在走廊裡迴盪了很久。遠處有東西回應了一聲。（理智 -6）'; } },
      { label: '離開', go: () => '你不想知道裡面裝的是什麼。' },
    ],
  },
  {
    title: '倒吊的人', text: '一個男人被倒吊在天花板的鐵鉤上，臉漲成紫色。他的眼睛轉過來看著你。「放……我……下來……」',
    choices: [
      { label: '割斷繩子', go: run => { if (Math.random() < 0.6) { calm(run, 12); run.potions += 1; return '他摔在地上，抱著你的腿哭了很久，最後把懷裡的一瓶藥水塞給你。（理智 +12、藥水 +1）'; } hurtRun(run, 12); calm(run, -10); return '他一落地就撲上來咬你的脖子——他早就不是人了。你把他踢開，逃走了。（生命 -12、理智 -10）'; } },
      { label: '給他一個痛快', go: run => { calm(run, -8); run.gold += 12; return '他沒有掙扎。你在他口袋裡找到幾枚錢幣。（理智 -8、錢幣 +12）'; } },
      { label: '離開', go: run => { calm(run, -4); return '他的聲音一直跟著你走了很遠。（理智 -4）'; } },
    ],
  },
  {
    title: '告解室', text: '一間木造的告解室，簾子後面有人在呼吸。「孩子，你有什麼要說的嗎？」',
    choices: [
      { label: '跪下告解', go: run => { calm(run, 20); return '你說了很多，比你以為的還多。簾子後面的人一直沒有說話。（理智 +20）'; } },
      { label: '拉開簾子', go: run => { if (Math.random() < 0.45) { const r = Object.keys(RELICS).filter(k => !run.relics.includes(k)); if (r.length) { const k = pick(r); run.relics.push(k); return `裡面沒有人，只有一具穿著神父袍的骨架，手裡握著「${RELICS[k].name}」：${RELICS[k].note}。`; } } calm(run, -18); return '簾子後面的東西沒有臉。它說：「輪到你了。」（理智 -18）'; } },
      { label: '離開', go: () => '你沒有什麼要說的。' },
    ],
  },
  {
    title: '破鏡子', text: '一面裂成蛛網狀的鏡子。鏡子裡的你，比你慢了半拍才動。',
    choices: [
      { label: '盯著它看', go: run => { if (Math.random() < 0.5) { const k = pick(ATTRS).id; run.attrs[k] += 1; calm(run, -10); return `鏡子裡的你笑了。你也笑了，雖然你沒有想笑。（${ATTRS.find(a => a.id === k).name} +1、理智 -10）`; } calm(run, -16); return '鏡子裡的你轉身走掉了。你站在原地很久。（理智 -16）'; } },
      { label: '打碎它', go: run => { hurtRun(run, 4); calm(run, 8); return '碎片割傷了你的手，但你覺得輕鬆多了。（生命 -4、理智 +8）'; } },
      { label: '離開', go: () => '你避開鏡子，貼著另一邊的牆走過去。' },
    ],
  },
  {
    title: '地牢裡的鐵匠', text: '一個瞎眼的老鐵匠坐在熄滅的爐子旁邊，用手指摸著一把錘子。「騎士？我聽得出來。讓我看看你的鐵。」',
    choices: [
      { label: '請他幫你處理傷口（15 錢幣）', ok: run => run.gold >= 15, go: run => { run.gold -= 15; const n = fractures(run).length; run.parts = {}; const h = heal(run, 15); return n ? `他摸到斷骨的位置，一推就接回去了。（骨折全好、生命 +${h}）` : `他用燒紅的刀子幫你把傷口燙合。（生命 +${h}）`; } },
      { label: '請他磨利武器（10 錢幣）', ok: run => run.gold >= 10 && !run.relics.includes('whetstone'), go: run => { run.gold -= 10; run.relics.push('whetstone'); return '他把一塊磨刀石塞進你手裡。「帶著。你會用得上。」（獲得磨刀石）'; } },
      { label: '離開', go: () => '「下次再來。」他說，雖然你們都知道不會有下次。' },
    ],
  },
  {
    title: '老鼠潮', text: '前面的走廊地板在動。是老鼠，幾百隻，全都往你這邊來。',
    choices: [
      { label: '硬衝過去', go: run => { hurtRun(run, 10); if (Math.random() < 0.5) { run.bandages += 2; return '你被咬了好幾口，但在牠們的窩裡踩到一包沒被啃壞的繃帶。（生命 -10、繃帶 +2）'; } return '你衝過去了，渾身都是咬痕。（生命 -10）'; } },
      { label: '躲進壁龕等牠們過去', go: run => { calm(run, -8); return '牠們從你腳邊流過去，花了很久很久。（理智 -8）'; } },
    ],
  },
  {
    title: '骨堆裡的武器', text: '一堆骨頭裡插著一把斷掉的武器，握柄上的手骨還握得死緊。柄上鑲的寶石倒是完好的。',
    choices: [
      { label: '把寶石摳下來', go: run => { const g = 25 + Math.floor(Math.random() * 15); run.gold += g; if (Math.random() < 0.4) { calm(run, -10); return `你一根一根掰開那些指骨。摳下寶石的時候，你覺得那隻手好像還在用力。（錢幣 +${g}、理智 -10）`; } return `鎮上的鐵匠應該會收。（錢幣 +${g}）`; } },
      { label: '不要碰死人的東西', go: run => { calm(run, 4); return '你對那具骨頭點了點頭，繼續往前走。（理智 +4）'; } },
    ],
  },
  {
    title: '地下禮拜堂', text: '一間小小的禮拜堂，蠟燭居然還點著。祭台上放著一只銀色的聖餐杯。',
    choices: [
      { label: '跪下祈禱', go: run => { if (run.attrs.wil >= 10 || Math.random() < 0.5) { const h = heal(run, Math.round(runStats(run).d.maxHP * 0.3)); calm(run, 10); return `燭光好像暖了一點。（生命 +${h}、理智 +10）`; } calm(run, -10); return '你閉上眼睛，聽到有人在你身後跟著你一起念——念的是反的。（理智 -10）'; } },
      { label: '拿走聖餐杯', go: run => { run.gold += 35; calm(run, -15); return '杯子很沉。你走出去的時候，所有蠟燭同時熄了。（錢幣 +35、理智 -15）'; } },
      { label: '離開', go: () => '你不敢在這裡多待。' },
    ],
  },
  {
    title: '黑色蘑菇', text: '潮濕的牆上長滿了發著微光的黑色蘑菇，聞起來像麵包。',
    choices: [
      { label: '吃一朵', go: run => { if (Math.random() < 0.5) { const h = heal(run, Math.round(runStats(run).d.maxHP * 0.25)); return `出乎意料地好吃。你覺得身體暖了起來。（生命 +${h}）`; } hurtRun(run, 8); calm(run, -12); return '你吐了很久。吐出來的東西還在動。（生命 -8、理智 -12）'; } },
      { label: '採一些帶回去賣', go: run => { run.gold += 12; return '鎮上的藥劑師應該會收。（錢幣 +12）'; } },
      { label: '離開', go: () => '你繞過了那面牆。' },
    ],
  },
  {
    title: '孩子的哭聲', text: '黑暗深處傳來小孩的哭聲。「媽媽……媽媽你在哪裡……」',
    choices: [
      { label: '循著聲音找過去', go: run => { if (Math.random() < 0.4) { const r = Object.keys(RELICS).filter(k => !run.relics.includes(k)); calm(run, 10); if (r.length) { const k = pick(r); run.relics.push(k); return `是失蹤的其中一個孩子，縮在角落發抖。你把他送到出口。他留給你一樣東西：「${RELICS[k].name}」——${RELICS[k].note}。（理智 +10）`; } return '是失蹤的其中一個孩子。你把他送到出口。（理智 +10）'; } hurtRun(run, 14); calm(run, -15); return '哭聲在你走到的時候停了。牆上那個東西學人哭學得很像。（生命 -14、理智 -15）'; } },
      { label: '不理它', go: run => { calm(run, -6); return '哭聲漸漸停了。你不知道那代表什麼。（理智 -6）'; } },
    ],
  },
  {
    title: '流浪商人的屍體', text: '一個商人倒在他的推車旁邊，貨物散了一地。看起來是剛發生的事。',
    choices: [
      { label: '撿能用的東西', go: run => { const o = pick([{ kind: 'supply', bandages: 2, potions: 0 }, { kind: 'supply', bandages: 0, potions: 1 }, { kind: 'gold', n: 30 }]); take(run, o); return `你撿到了${describe(o).title}。`; } },
      { label: '把他的錢袋帶回鎮上給他家人', go: run => { calm(run, 15); return '你把錢袋收好。這是今天你做的唯一一件像樣的事。（理智 +15）'; } },
    ],
  },
];
const hurtRun = (run, n) => { run.hp = Math.max(1, (run.hp ?? runStats(run).d.maxHP) - n); };
// ---------- 陷阱、寶箱、神龕、各區域專屬事件 ----------
// kind：trap／chest／shrine 是地圖上自己的房間；region 限定只在那個區域出現
const chk = (run, attr, base = 0) => Math.random() * 20 < run.attrs[attr] + base; // 屬性檢定
const breakBone = (run, id) => { run.parts[id] = { state: 'fractured' }; };
const newRelic = run => { const r = Object.keys(RELICS).filter(k => !run.relics.includes(k)); if (!r.length) return null; const k = pick(r); run.relics.push(k); return RELICS[k]; };
const EXTRA_EVENTS = [
  // 陷阱
  { kind: 'trap', title: '鬆動的石板', text: '你腳下的石板往下一沉，「喀」。牆上的孔裡傳來機關轉動的聲音。',
    choices: [
      { label: '往前撲（看敏捷）', go: run => chk(run, 'agi', 2) ? '你往前一撲，背後一排鐵矛刺穿了你剛才站的地方。' : (hurtRun(run, 14), '你慢了一步。一根鐵矛擦過你的腰側。（生命 -14）') },
      { label: '舉盾硬擋（看力量）', go: run => chk(run, 'str') ? '鐵矛撞在你的盾和臂甲上，你咬牙撐住了。' : (hurtRun(run, 8), breakBone(run, 'armL'), '矛撞得你整條左臂發麻，然後是骨頭裂開的聲音。（生命 -8、左臂骨折）') },
    ] },
  { kind: 'trap', title: '擺盪的刀刃', text: '走廊裡有三把巨大的鐮刀在擺盪，刃上還掛著上一個人的布條。',
    choices: [
      { label: '算準時機衝過去（看技巧）', go: run => chk(run, 'skl', 2) ? '你數著節奏，在第三把刀擦過頭盔的瞬間鑽了過去。' : (hurtRun(run, 16), '最後一把刀削過你的肩膀。（生命 -16）') },
      { label: '繞遠路（理智 -10）', go: run => (calm(run, -10), '你在黑暗裡繞了很久，好幾次覺得背後有人跟著。（理智 -10）') },
    ] },
  { kind: 'trap', title: '坍塌的地板', text: '地板裂開了，下面是一個不知道多深的坑。你聽得到坑底有東西在動。',
    choices: [
      { label: '跳過去（看敏捷，重裝更難）', go: run => { const heavy = runStats(run).d.tier.name !== '輕裝'; return chk(run, 'agi', heavy ? -4 : 2) ? '你落在對面，鐵靴在石頭上滑了一下。' : (hurtRun(run, 10), breakBone(run, 'legR'), '你沒跳過去。你抓住了邊緣，但右腿撞上了坑壁。（生命 -10、右腿骨折）'); } },
      { label: '用繃帶綁成繩子垂降（繃帶 -2）', ok: run => run.bandages >= 2, go: run => { run.bandages -= 2; const g = 20 + Math.floor(Math.random() * 20); run.gold += g; return `你垂降到坑底，在一堆骨頭裡摸到一個錢袋，再爬了上來。（錢幣 +${g}）`; } },
    ] },
  { kind: 'trap', title: '毒氣', text: '你踩斷了一條細線。天花板噴出一股黃綠色的霧。',
    choices: [
      { label: '憋氣衝過去（看體質）', go: run => chk(run, 'con', 2) ? '你憋著氣跑到走廊盡頭，肺快要炸開了。' : (hurtRun(run, 12), calm(run, -8), '你吸了一口。接下來的一段路，你一直在嘔吐。（生命 -12、理智 -8）') },
      { label: '退回去，用斗篷搧散（理智 -5）', go: run => (calm(run, -5), '霧散得很慢。你在黑暗裡等著，聽著自己的心跳。（理智 -5）') },
    ] },
  // 寶箱
  { kind: 'chest', title: '鐵箍木箱', text: '一口鐵箍木箱，鎖頭生鏽，箱蓋上刻著一個家徽。',
    choices: [
      { label: '撬開', go: run => { const r = Math.random(); if (r < 0.55) { const g = 25 + Math.floor(Math.random() * 30); run.gold += g; return `箱子裡是一個騎士家族藏起來的錢。（錢幣 +${g}）`; } if (r < 0.8) { run.potions += 1; run.bandages += 2; return '裡面是整齊包好的藥品。（藥水 +1、繃帶 +2）'; } hurtRun(run, 10); return '箱蓋一開，一根毒針扎進你的手指。（生命 -10）'; } },
      { label: '先用劍敲敲看', go: run => { if (Math.random() < 0.3) { calm(run, -6); return '箱子裡傳來指甲刮木頭的聲音。你決定不開了。（理智 -6）'; } const g = 15 + Math.floor(Math.random() * 15); run.gold += g; return `沒有機關。你小心地打開，拿到一些錢。（錢幣 +${g}）`; } },
    ] },
  { kind: 'chest', title: '石棺', text: '一具石棺，棺蓋推開了一條縫。裡面有金屬的反光。',
    choices: [
      { label: '推開棺蓋（看力量）', go: run => { if (!chk(run, 'str', 2)) { hurtRun(run, 6); return '棺蓋太重，滑下來壓到你的手。（生命 -6）'; } const rel = Math.random() < 0.5 && newRelic(run); if (rel) { calm(run, -6); return `乾屍的手裡握著一樣東西。你把它一根一根手指扳開。（遺物：${rel.name}——${rel.note}、理智 -6）`; } const g = 30 + Math.floor(Math.random() * 25); run.gold += g; return `陪葬的錢幣散在乾屍旁邊。（錢幣 +${g}）`; } },
      { label: '為死者禱告，然後離開', go: run => (calm(run, 10), '你在棺前畫了個十字。死者應該安息。（理智 +10）') },
    ] },
  { kind: 'chest', title: '腐爛的行囊', text: '一個被啃得只剩一半的行囊，掛在一具骷髏的肩上。',
    choices: [
      { label: '翻找', go: run => { const o = pick([{ kind: 'supply', bandages: 2, potions: 0 }, { kind: 'supply', bandages: 0, potions: 1 }, { kind: 'gold', n: 20 }]); take(run, o); return `你找到了${describe(o).title}。`; } },
    ] },
  // 神龕
  { kind: 'shrine', title: '無名聖人的神龕', text: '牆上凹進去一個小神龕，聖人的臉被人刮掉了。底下還有幾根沒點完的蠟燭。',
    choices: [
      { label: '點燃蠟燭，禱告', go: run => (calm(run, 25), '燭光安靜地燒著。你想起了很久以前的某個早晨。（理智 +25）') },
      { label: '用血換祝福（生命 -15）', go: run => { hurtRun(run, 15); const rel = newRelic(run); return rel ? `神龕裡傳來一聲嘆息。你的手裡多了一樣東西。（生命 -15、遺物：${rel.name}——${rel.note}）` : '神龕喝下了你的血，什麼也沒給。（生命 -15）'; } },
    ] },
  { kind: 'shrine', title: '戰神的石像', text: '一尊缺了頭的戰士石像，劍插在地上。劍柄上刻著古老的字：「以痛換力」。',
    choices: [
      { label: '握住石劍（生命 -10，經驗 +15）', go: run => { hurtRun(run, 10); const ups = gainXP(run, 15); return `一股熱流從石劍竄進你的手臂。（生命 -10、經驗 +15${ups ? `，升到第 ${run.lvl} 級！` : ''}）`; } },
      { label: '跪下，請求治療', go: run => { const h = heal(run, Math.round(runStats(run).d.maxHP * 0.3)); return `石像沒有回應。但你站起來的時候，傷口不那麼痛了。（生命 +${h}）`; } },
    ] },
  { kind: 'shrine', title: '骨頭堆成的祭壇', text: '有人用指骨排成了一個圓，中間放著一只銅碗。碗是空的，但看得出曾經裝過什麼。',
    choices: [
      { label: '放進 20 枚錢幣', ok: run => run.gold >= 20, go: run => { run.gold -= 20; run.parts = {}; heal(run, 15); return '錢幣一落進碗裡就不見了。你骨頭裡的疼痛也跟著消失了。（錢幣 -20、骨折全好、生命 +15）'; } },
      { label: '踢翻它', go: run => { calm(run, -12); const g = 10 + Math.floor(Math.random() * 20); run.gold += g; return `碗底黏著幾枚錢。整條走廊的火把同時暗了一下。（錢幣 +${g}、理智 -12）`; } },
    ] },
  // 墓園專屬
  { region: 'crypt', title: '守墓人的小屋', text: '一間塞在墓穴之間的小屋，桌上有一盞還亮著的燈和半碗冷粥。主人不在。',
    choices: [
      { label: '休息一下', go: run => { const h = heal(run, 20); calm(run, 8); return `你坐在他的椅子上睡著了一會兒。醒來時燈還亮著。（生命 +${h}、理智 +8）`; } },
      { label: '翻他的抽屜', go: run => { run.bandages += 2; calm(run, -4); return '抽屜裡有乾淨的布，還有一本記滿名字的冊子，最後一頁寫的是他自己的名字。（繃帶 +2、理智 -4）'; } },
    ] },
  { region: 'crypt', title: '還在動的棺材', text: '一具釘死的棺材在輕輕晃動，裡面有東西在敲。叩、叩、叩。',
    choices: [
      { label: '撬開', go: run => { if (Math.random() < 0.5) { calm(run, 15); run.potions += 1; return '裡面是一個被活埋的修士，瘦得只剩骨頭。他把唯一的藥水塞給你，然後斷了氣。（理智 +15、藥水 +1）'; } hurtRun(run, 12); calm(run, -10); return '棺蓋一開，一隻乾枯的手掐住你的喉嚨。你砍斷了它，但它的手指還在你脖子上抓。（生命 -12、理智 -10）'; } },
      { label: '再釘上幾根釘子', go: run => (calm(run, -4), '敲擊聲停了。你不想知道為什麼。（理智 -4）') },
    ] },
  // 屠宰場專屬
  { region: 'abattoir', title: '掛滿肉的冷藏間', text: '一整排鐵鉤上掛著剝了皮的屍體。有些不是動物。最裡面那一具，還穿著跟你一樣的護甲。',
    choices: [
      { label: '取下他的護甲零件', go: run => { const g = 35; run.gold += g; calm(run, -10); return `你把還能賣的鐵件拆下來。他的眼睛一直看著你。（錢幣 +${g}、理智 -10）`; } },
      { label: '把他放下來', go: run => (calm(run, 12), '你把他從鉤子上取下，平放在地上。至少他不用再掛著了。（理智 +12）') },
    ] },
  { region: 'abattoir', title: '屠夫的磨刀台', text: '一座磨刀台，旁邊的砂輪還在轉。地上全是鐵屑和乾掉的血。',
    choices: [
      { label: '磨利你的武器', go: run => { if (run.relics.includes('whetstone')) return '你已經有一塊好磨刀石了。你還是磨了一下，刃口閃著光。'; run.relics.push('whetstone'); return `你把刃口磨得像剃刀一樣。（遺物：${RELICS.whetstone.name}——${RELICS.whetstone.note}）`; } },
      { label: '拆下砂輪賣錢', go: run => { run.gold += 25; return '砂輪很重，但值錢。（錢幣 +25）'; } },
    ] },
  // 修道院專屬
  { region: 'abbey', title: '抄經室', text: '一排排斜面的書桌，每張桌上都攤著寫到一半的經文。墨水還是濕的。',
    choices: [
      { label: '讀一讀', go: run => { if (chk(run, 'wil', 2)) { const ups = gainXP(run, 20); return `你讀懂了一些不該懂的東西，但你撐住了。（經驗 +20${ups ? `，升到第 ${run.lvl} 級！` : ''}）`; } calm(run, -18); return '字在紙上爬動，爬進你的眼睛裡。（理智 -18）'; } },
      { label: '燒掉它們', go: run => (calm(run, 10), '火燒得很旺，經文在火裡尖叫。（理智 +10）') },
    ] },
  { region: 'abbey', title: '修女的告解', text: '一個年輕的修女跪在走廊中間，背對著你。「騎士大人，我做了很可怕的事。您可以原諒我嗎？」',
    choices: [
      { label: '原諒她', go: run => { if (Math.random() < 0.5) { calm(run, 20); run.potions += 1; return '她轉過頭，臉上是淚。她把一瓶聖水塞進你手裡就跑走了。（理智 +20、藥水 +1）'; } hurtRun(run, 14); calm(run, -12); return '她轉過頭。她沒有臉。（生命 -14、理智 -12）'; } },
      { label: '從她身邊走過', go: run => (calm(run, -5), '你走過去的時候，她開始低聲笑。（理智 -5）') },
    ] },
];
EVENTS.push(...EXTRA_EVENTS);
// 不重複：這一趟已經遇過的事件先跳過
const pickEvent = (run, kind = 'event') => { const seen = (run && run.seenEv) || [];
  const fits = e => (e.kind || 'event') === kind && (!e.region || (run && e.region === run.region));
  const all = EVENTS.filter(fits), pool = all.filter(e => !seen.includes(EVENTS.indexOf(e))); const ev = pick(pool.length ? pool : all); if (run) run.seenEv = [...seen, EVENTS.indexOf(ev)]; return ev; };

if (typeof module !== 'undefined') module.exports = { migrateEq, migrateBag, armorPrice, smithStock, genMap, makeMonster, newRun, newHero, newTown, returnHome, fightGold, take, equip, gainXP, EVENTS };
