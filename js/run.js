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
};

// 怪物詞綴：讓同一種怪每次都不太一樣
const AFFIXES = {
  rotten:   { name: '腐爛的', note: '更耐打，但動作遲緩', attrs: { con: 3, agi: -2 }, terror: 3 },
  frenzied: { name: '狂暴的', note: '攻擊又狠又準，但不怎麼耐打', attrs: { str: 3, skl: 2, con: -2 } },
  swift:    { name: '敏捷的', note: '很難打中', attrs: { agi: 3 } },
  hide:     { name: '硬皮的', note: '皮膚像皮革一樣厚', hide: { slash: 2, pierce: 2, blunt: 1 } },
  huge:     { name: '巨大的', note: '身形龐大，容易打中，但血量多', attrs: { con: 3, str: 1 }, big: true, terror: 4 },
};

// 護甲升級的順序
const TIERS = {
  head: ['none', 'cap', 'coif', 'helm'],
  torso: ['gambeson', 'mail', 'plate'],
  arms: ['none', 'leath', 'mail', 'plate'],
  legs: ['none', 'leath', 'mail', 'plate'],
  shield: ['none', 'round', 'kite'],
};

const ROOMS = {
  fight: { name: '戰鬥', icon: '⚔', note: '一隻怪物。打贏了有戰利品。' },
  elite: { name: '菁英', icon: '☠', note: '更強的怪物，更好的戰利品。' },
  event: { name: '事件', icon: '?', note: '黑暗裡有什麼東西。' },
  camp:  { name: '營火', icon: '▲', note: '休息，或是把骨頭接回去。' },
  shop:  { name: '商人', icon: '$', note: '用錢幣換東西。' },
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
      const w = [['fight', 40], ['event', 25], ['elite', r >= 2 ? 14 : 0], ['shop', r >= 2 ? 10 : 0], ['camp', r >= 3 ? 12 : 0]];
      types = [];
      while (types.length < n) { const t = wpick(w); if (!types.includes(t) || t === 'fight') types.push(t); }
      if (!types.includes('fight') && !types.includes('elite')) types[0] = 'fight'; // 每列至少有一場仗可打
    }
    map.push(shuffle(types).map(type => ({ type })));
  }
  return map;
}

// 依深度與詞綴做出一隻怪
// opt.up：區域額外加的強度；opt.force：指定詞綴；opt.name：首領的名字
function makeMonster(id, row, nAffix, opt = {}) {
  const m = JSON.parse(JSON.stringify(MONSTERS[id]));
  const up = (['butcher', 'bishop'].includes(id) ? 0 : row < 2 ? -1 : Math.floor(row / 3)) + (opt.up || 0);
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
  return m;
}

// ---------- 騎士本人（跨越每一趟出征）----------
const HERO_KEYS = ['attrs', 'eq', 'bag', 'lvl', 'xp', 'points', 'bandages', 'potions', 'gold', 'parts', 'san', 'talents', 'talentPicks', 'talentOffer'];
const clone = o => JSON.parse(JSON.stringify(o));
function newHero(build) {
  return {
    attrs: { ...build.attrs },
    eq: { weapon: build.eq.weapon, shield: 'none', head: 'cap', torso: 'gambeson', arms: 'leath', legs: 'leath' },
    bag: [], lvl: 1, xp: 0, points: 0, bandages: 3, potions: 1, gold: 20, parts: {}, san: null, relics: [],
    talents: build.talent && TALENTS[build.talent] ? [build.talent] : [], talentPicks: 0, talentOffer: null,
  };
}

// ---------- 區域 ----------
const REGIONS = {
  crypt: {
    name: '墓園地窖', note: '城外的老墓園底下。食屍鬼在棺材之間築了巢，死人從墳裡爬了出來，哥布林跟著來撿剩的。', up: 0, extra: 0,
    foes: [['ghoul', 45], ['zombie', 30], ['goblin', 25]],
    boss: { id: 'ghoul', name: '食屍鬼之母', force: ['huge', 'rotten', 'frenzied'], up: 1, say: '巢穴最深處，一個腫脹的身影從骨堆裡站了起來。' },
  },
  abattoir: {
    name: '廢棄屠宰場', note: '鎮上的舊屠宰場，十年前就關了。最近夜裡又傳出剁肉的聲音，還有獸人在門口站崗。', up: 1, extra: 1, needs: 'crypt',
    foes: [['orc', 45], ['ghoul', 25], ['zombie', 15], ['goblin', 15]],
    boss: { id: 'butcher', name: '屠宰者', force: [], up: 0, say: '鐵鉤上掛滿了東西。最大的那個轉過身來。' },
  },
  abbey: {
    name: '無聲修道院', note: '山上的修道院。主教上個月帶著修士們走進去之後，鐘聲就停了。最近又開始響，但沒有人在敲。', up: 2, extra: 1, needs: 'abattoir', final: true,
    foes: [['cultist', 50], ['zombie', 20], ['ghoul', 15], ['orc', 15]],
    boss: { id: 'bishop', name: '主教', force: [], up: 0, say: '祭壇前跪著一個穿白袍的人。他站起來轉過身，金冠底下那張臉，從中間慢慢裂開了。' },
  },
};
const REGION_ORDER = ['crypt', 'abattoir', 'abbey'];
const regionOpen = (town, id) => !REGIONS[id].needs || town.cleared[REGIONS[id].needs];

// 一趟出征：從騎士身上複製一份，地牢裡的變化都記在這份上，回城再寫回去
function newRun(hero, region = 'crypt') {
  const h = clone(hero);
  return {
    ...h, v: 2, region, row: -1, map: genMap(), hp: null, relics: [], kills: 0, over: null,
    tally: { kills: 0, elites: 0, arms: 0, legs: 0, boss: false },
    snap: clone({ gold: h.gold, bag: h.bag, eq: h.eq, bandages: h.bandages, potions: h.potions }),
  };
}
function runMonster(run, node) {
  const R = REGIONS[run.region || 'crypt'];
  if (node.type === 'boss') return makeMonster(R.boss.id, run.row, 0, { force: R.boss.force, up: R.boss.up, name: R.boss.name });
  const n = node.type === 'elite' ? 2 : (Math.random() < 0.6 ? 1 : 0) + (R.extra && Math.random() < 0.5 ? 1 : 0);
  return makeMonster(wpick(R.foes), run.row, Math.min(3, n), { up: R.up });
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
// 鐵匠：固定的貨，越好越貴
function smithStock(hero) {
  const out = [];
  for (const slot of ['head', 'torso', 'arms', 'legs', 'shield']) TIERS[slot].forEach((id, i) => { if (id !== 'none' && i > 0) out.push({ kind: 'armor', slot, id, price: 15 + 22 * i + (slot === 'torso' ? 15 : 0) }); });
  for (const id of Object.keys(WEAPONS)) out.push({ kind: 'weapon', id, price: 30 + Math.round(WEAPONS[id].base * 2) });
  return out;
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

// 戰利品：三選一
function lootOffers(run, elite) {
  const out = [];
  const upg = Object.keys(TIERS).map(slot => {
    const list = TIERS[slot], i = list.indexOf(run.eq[slot]);
    if (slot === 'shield' && WEAPONS[run.eq.weapon].hands === 2) return null;
    return i >= 0 && i < list.length - 1 ? { kind: 'armor', slot, id: list[Math.min(list.length - 1, i + (elite && i < list.length - 2 ? 2 : 1))] } : null;
  }).filter(Boolean);
  const relics = Object.keys(RELICS).filter(k => !run.relics.includes(k));
  const weapons = Object.keys(WEAPONS).filter(k => k !== run.eq.weapon);
  const pool = [
    ...shuffle(upg).slice(0, 2),
    { kind: 'weapon', id: pick(weapons) },
    { kind: 'supply', bandages: 2, potions: 0 }, { kind: 'supply', bandages: 0, potions: 1 },
  ];
  if (relics.length && (elite || Math.random() < 0.35)) out.push({ kind: 'relic', id: pick(relics) });
  for (const o of shuffle(pool)) if (out.length < 3) out.push(o);
  return out;
}

function describe(o) {
  if (o.kind === 'armor') {
    const it = o.slot === 'shield' ? SHIELDS[o.id] : ARMOR[o.slot][o.id];
    const where = { head: '頭部', torso: '軀幹', arms: '手臂', legs: '腿部', shield: '盾牌' }[o.slot];
    return { title: it.name, sub: `${where}・${it.weight} kg`, note: o.slot === 'shield' ? `格擋 ${it.block}%` : `防護 斬${it.prot.slash}/刺${it.prot.pierce}/鈍${it.prot.blunt}${it.acc ? '・命中 ' + it.acc : ''}` };
  }
  if (o.kind === 'weapon') { const w = WEAPONS[o.id]; return { title: w.name, sub: `武器・${w.weight} kg・${DMG[w.type]} ${w.base}${w.hands === 2 ? '・雙手' : ''}・力量 ${w.req}`, note: w.note + '（替換現在的武器）' }; }
  if (o.kind === 'relic') return { title: RELICS[o.id].name, sub: '遺物', note: RELICS[o.id].note };
  if (o.kind === 'supply') return o.potions ? { title: '療傷藥水', sub: '補給', note: '在地圖上喝，回復 40% 生命' } : { title: `繃帶 ×${o.bandages}`, sub: '補給', note: '戰鬥中止血' };
  return { title: '?', sub: '', note: '' };
}

// ---------- 背包與裝備 ----------
const BAG_MAX = 8;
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
// 卸下某個欄位（武器、軀幹不能空著）
function unequip(run, slot) {
  if (slot === 'weapon' || slot === 'torso' || run.eq[slot] === 'none' || run.bag.length >= BAG_MAX) return;
  run.bag.push({ kind: 'armor', slot, id: run.eq[slot] });
  run.eq[slot] = 'none';
}
function clampHP(run) { if (run.hp != null) run.hp = Math.min(run.hp, runStats(run).d.maxHP); }
// 背包裡的東西可以賣給商人，或直接丟掉
const sellPrice = it => it.kind === 'weapon' ? 8 : 4 + 4 * TIERS[it.slot].indexOf(it.id);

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
  const offers = lootOffers(run, false).concat(lootOffers(run, true)).filter((o, i, a) => a.findIndex(x => JSON.stringify(x) === JSON.stringify(o)) === i).slice(0, 4);
  const price = o => o.kind === 'relic' ? 40 : o.kind === 'weapon' ? 25 : o.kind === 'armor' ? 20 + 8 * TIERS[o.slot].indexOf(o.id) : o.potions ? 15 : 10;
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
      { label: '拿走他的裝備', go: run => { calm(run, -12); const up = lootOffers(run, false).find(o => o.kind === 'armor'); if (up && take(run, up)) return `你扯下他的${describe(up).title}，塞進背包。他看著你，什麼也沒說。（理智 -12）`; run.gold += 15; return '他的裝備對你沒用，你拿走了他的錢袋。（理智 -12、錢幣 +15）'; } },
      { label: '離開', go: () => '你沒有回頭。' },
    ],
  },
];
const pickEvent = () => pick(EVENTS);

if (typeof module !== 'undefined') module.exports = { genMap, makeMonster, newRun, newHero, newTown, returnHome, lootOffers, take, equip, gainXP, EVENTS };
