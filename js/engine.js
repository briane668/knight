// 戰鬥引擎：衍生數值、部位傷害與肢解、理智、回合結算、敘事文字。
// 與畫面無關，可以單獨測試。

const rnd = (a, b) => a + Math.random() * (b - a);
const roll = p => Math.random() * 100 < p;
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const partDef = id => PARTS.find(p => p.id === id);
const asList = x => Array.isArray(x) ? x : [x];
const UNARMED = { name: '頭槌', weight: 0, base: 3, type: 'blunt', hands: 0, req: 0, acc: -10, crit: 0, critPen: 0 };

// ---------- 建立角色 ----------

function resolveWeapon(w) { return typeof w === 'string' ? WEAPONS[w] : w; }

function resolveGear(src) {
  const eq = src.eq || {};
  const weapon = resolveWeapon(src.weapon || eq.weapon || src.attacks[0].weapon);
  const shield = SHIELDS[src.shield || eq.shield || 'none'] || SHIELDS.none;
  const armor = {}, armorIds = {};
  for (const l of LOCS) {
    const id = (src.armor || eq)[l.id];
    const it = id && id !== 'none' && ARMOR[l.id][id] ? ARMOR[l.id][id] : null;
    armor[l.id] = it; armorIds[l.id] = it ? id : 'none';
  }
  const f = { weapon, shield: weapon.hands === 2 ? SHIELDS.none : shield, armor, armorIds };
  f.eras = erasOf(armorIds);
  return f;
}

// 某個身體欄位的總防護：該欄位自己的護甲（內襯、外衣算在軀幹）＋其他護甲順便蓋住的部分
function bodyProt(armor, slot) {
  const p = { slash: 0, pierce: 0, blunt: 0 };
  for (const l of LOCS) {
    const it = armor[l.id];
    if (!it) continue;
    const add = (l.on || l.id) === slot ? it.prot : it.covers && it.covers[slot];
    if (add) for (const k in p) p[k] += add[k];
  }
  return p;
}

// 護甲磨損：完整度越低擋得越少；整片脫落後只剩底下的襯墊
const wearMult = (f, slot) => { const w = f.wear ? f.wear[slot] ?? 1 : 1; return w <= 0 ? 0.15 : 0.4 + 0.6 * w; };
const WEAR_NAME = { head: '頭盔', torso: '身甲', arms: '臂甲', legs: '腿甲' };
// 這一擊被護甲吃掉多少，就磨掉多少：鈍器震得最兇，刺擊找縫隙、磨得最少
function wearArmor(c, d, partId, type, raw, crit) {
  const slot = partDef(partId).slot, ap = bodyProt(d.armor, slot)[type];
  if (!d.wear || ap < 2 || d.wear[slot] <= 0) return;
  const absorbed = Math.min(raw, ap * wearMult(d, slot));
  const loss = absorbed * 0.028 * ({ blunt: 1.5, slash: 1, pierce: 0.6 }[type] || 1) * (crit ? 1.6 : 1);
  const before = d.wear[slot];
  d.wear[slot] = Math.max(0, before - loss);
  const broke = d.wear[slot] <= 0;
  c.fx(d, 'armor', { part: partId, slot, wear: d.wear[slot], broke, dent: before > 0.5 && d.wear[slot] <= 0.5 });
  if (broke) c.say(`${nm(d)}的${WEAR_NAME[slot]}被打爛了，鐵片和皮帶一起掉在地上！`, d.isPlayer ? 'bad' : 'good');
  else if (before > 0.5 && d.wear[slot] <= 0.5) c.say(`${nm(d)}的${WEAR_NAME[slot]}凹了一大塊，鉚釘崩開了。`, d.isPlayer ? 'bad' : 'good');
}

// 穿齊了哪些年代的形制（可以同時符合好幾個）
function erasOf(ids) {
  const out = new Set();
  for (const id in ERAS) {
    const need = ERAS[id].need;
    if (Object.keys(need).every(slot => need[slot].includes(ids[slot]))) out.add(id);
  }
  return out;
}
const hasEra = (f, id) => !!(f.isPlayer && f.eras && f.eras.has(id));

const WIELD_HP = 2.2;
const PLAYER_ACC = 22; // 擒拿、刀劍相抵取消後從 12 調高補回來
// 戰場：有些房間的地形會改變戰鬥。acc 雙方命中、eva 雙方閃避倍率、dmg 怪物傷害倍率、gold 錢幣倍率
const ARENAS = {
  dark:   { name: '黑暗', note: '火把快熄了：雙方命中 -12；錢幣 ×1.4', acc: -12, gold: 1.4, intro: '你的火把只剩一點火星。黑暗裡，你只聽得到牠的呼吸。' },
  blood:  { name: '血池', note: '滿地黏稠的血：雙方閃避減半；斷肢時多流血', eva: 0.5, bleed: 1, intro: '地上積著一層溫熱的血，淹到腳踝。每一步都在打滑。' },
  narrow: { name: '狹窄走廊', note: '雙手武器、長柄揮不開：命中 -15；巨大的怪物也一樣', twoHand: -15, intro: '走廊窄得只容一個人轉身。你的肩甲刮著石壁。' },
  chapel: { name: '殘破聖堂', note: '不死與不潔之物傷害 ×0.8；你每回合生命 +1', holy: 0.8, san: 2, intro: '破碎的彩窗透進一點灰白的光。這裡曾經是神的地方。' },
  miasma: { name: '腐臭瘴氣', note: '每回合雙方耐力 -4；不死者不受影響', sta: -4, intro: '空氣又濕又甜，每吸一口都像在吞腐肉。' },
  moon:   { name: '血月祭壇', note: '怪物傷害 ×1.25；錢幣 ×1.7、經驗 ×1.5', dmg: 1.25, gold: 1.7, xp: 1.5, intro: '祭壇上方的裂縫透進紅色的月光。牠的眼睛也是紅的。' },
}; // 主角的基本命中加成
// 速度：先攻越高越快；快的一方累積「節奏」，滿 1 就在同一回合多出手一次
const TEMPO_CAP = 2; // 最多是對手的兩倍快
function speed(f, atk) { return Math.max(4, 12 + derive(f, weaponFor(f, atk)).init + mods(f).init); }
// carry：一局裡從上一場帶過來的狀態（生命、理智、骨折、繃帶、遺物）
function makeFighter(src, isPlayer, carry = null) {
  const f = {
    name: isPlayer ? '你' : src.name, isPlayer, attrs: { ...src.attrs }, ...resolveGear(src),
    hide: src.hide ? { ...src.hide } : null, resist: src.resist || null, traits: src.traits || {}, rage: src.rage || null, rip: src.rip || null, intro: src.intro || null,
    ai: src.ai || 'steady', armed: isPlayer || !!src.armed,
    attacks: isPlayer ? null : src.attacks.map(a => ({ ...a, weapon: resolveWeapon(a.weapon), part: asList(a.part) })),
    bleed: 0, stunned: false, stance: null, hooked: false, bandages: isPlayer ? 3 : 0,
    wear: { head: 1, torso: 1, arms: 1, legs: 1 }, // 各處護甲的完整度：1 完好，0 碎裂脫落
    parts: {},
  };
  f.talents = new Set(isPlayer && ((carry && carry.talents) || src.talents) || []);
  const d = derive(f);
  f.hp = d.maxHP; f.sta = d.maxSTA;
  for (const p of PARTS) {
    const o = (src.parts || {})[p.id] || {};
    const max = p.id === 'torso' ? (isPlayer || OLD_ON ? 0 : d.maxHP) : Math.round(d.maxHP * (o.hp ?? p.hp));
    f.parts[p.id] = { id: p.id, name: o.name || p.name, max, hp: max, state: 'ok', vital: o.vital ?? p.id === 'head' };
  }
  if (isPlayer) { f.parts.armR.name = '右臂（武器）'; f.parts.armL.name = '左臂'; }
  // 用手打架的怪物：權重最高的招式出自手臂。拿武器的那隻手（主手）斷了，攻擊力大減
  if (!isPlayer && !f.armed) {
    const main = f.attacks.reduce((b, a) => a.w > b.w ? a : b);
    const arm = f.attacks.filter(a => a.w === main.w).length === 1 && main.part.find(id => id.startsWith('arm'));
    // 握著武器的手會擋、會躲：比較難砍斷
    if (arm) { f.wieldArm = arm; const P = f.parts[arm]; if (!src.boss) P.max = P.hp = Math.round(P.max * WIELD_HP); }
  }
  f.maxSan = 40 + f.attrs.wil * 5 + (hasEra(f, 'crusader') ? 20 : 0) + (f.talents.has('ironwill') ? 20 : 0);
  f.san = f.maxSan;
  f.relics = new Set(isPlayer && carry && carry.relics || []);
  if (isPlayer && carry) {
    if (carry.hp != null) f.hp = clamp(carry.hp, 1, d.maxHP);
    if (carry.san != null) f.san = clamp(carry.san, 0, f.maxSan);
    if (f.talents.has('penance') && carry.hp != null) f.hp = Math.min(f.hp + Math.round(d.maxHP * 0.1), d.maxHP); // 苦修
    if (carry.bandages != null) f.bandages = carry.bandages;
    for (const id in carry.parts || {}) {
      const c = carry.parts[id], P = f.parts[id];
      if (P && c) { P.state = c.state; P.hp = c.state === 'fractured' ? 0 : clamp(c.hp ?? P.max, 0, P.max); }
    }
  }
  return f;
}

const ok = (f, id) => f.parts[id].state === 'ok';

// ---------- 衍生數值（來自屬性與裝備） ----------

// 武器傷害：一般武器看重量×力量；靈巧的劍（fin）主要看敏捷
const wpDmg = (wp, a) => wp.base + (wp.fin ? wp.weight * a.str * 0.1 + a.agi * 0.3 : wp.weight * a.str * 0.25);

function derive(f, wp = f.weapon) {
  const a = f.attrs, sh = f.shield || SHIELDS.none;
  let weight = (f.armed ? f.weapon.weight : 0) + sh.weight, helmAcc = 0, gearEva = 0;
  for (const l of LOCS) {
    const it = f.armor[l.id];
    if (it) { weight += it.weight; helmAcc += it.acc || 0; gearEva += it.eva || 0; }
  }
  const carry = 20 + a.str * 3;
  const load = weight / carry;
  const tier = LOAD_TIERS.find(t => load <= t.max);
  const deficit = Math.max(0, (wp.req || 0) - a.str) + Math.max(0, (wp.reqAgi || 0) - a.agi);
  const big = f.traits.big, era = id => hasEra(f, id);
  const prot = id => {
    const slot = partDef(id) ? partDef(id).slot : id;
    const h = f.hide || {}, p = bodyProt(f.armor, slot), k = wearMult(f, slot);
    return { slash: p.slash * k + (h.slash || 0), pierce: p.pierce * k + (h.pierce || 0), blunt: p.blunt * k + (h.blunt || 0) };
  };
  return {
    weight, carry, load, tier, deficit,
    maxHP: Math.round((20 + a.con * 5 + (big ? 40 : 0)) * (f.talents && f.talents.has('thick') ? 1.15 : 1)) + (era('white') ? 15 : 0) + (era('maximilian') ? 10 : 0),
    maxSTA: 30 + a.con * 2 + a.wil * 3 + (f.talents && f.talents.has('ironwill') ? 20 : 0) + (hasEra(f, 'crusader') ? 15 : 0),
    regen: (3 + a.con * 0.5 + a.wil * 0.3) / tier.sta,
    acc: 58 + (f.isPlayer ? PLAYER_ACC : 0) + a.skl * 2.5 + a.agi * 0.5 + (wp.acc || 0) + helmAcc - deficit * 5,
    eva: a.agi * 1.6 * (f.talents && f.talents.has('heavy') ? 1 - (1 - tier.eva) / 2 : tier.eva) * (big ? 0.5 : 1) + (f.armed && wp.sp && wp.sp.reach || 0) + gearEva + (era('sergeant') ? 8 : 0) + (era('reiter') ? 6 : 0),
    init: a.agi + a.skl * 0.5 - wp.weight * 1.5 + tier.init,
    dmg: wpDmg(wp, a) + (f.relics && f.relics.has('whetstone') && wp.type === 'slash' ? 2 : 0) + (f.relics && f.relics.has('lead') && wp.type === 'blunt' ? 2 : 0),
    atkCost: (5 + wp.weight * 3) * tier.sta * (1 + deficit * 0.1) * (era('gothic') ? 0.8 : 1),
    crit: a.skl * 0.8 + (wp.crit || 0) + (f.relics && f.relics.has('rabbit') ? 6 : 0),
    block: sh.block + (sh.block && era('norman') ? 10 : 0) + (sh.block && f.talents && f.talents.has('cls_guard') ? 10 : 0),
    taken: (era('milanese') ? 0.9 : 1) * (era('maximilian') ? 0.9 : 1),
    prot,
  };
}

// ---------- 戰況修正（斷肢、疲勞、理智、姿態） ----------

function mods(f) {
  const d = derive(f);
  const tired = !f.traits.undead && f.sta < d.maxSTA * 0.25;
  const arms = ['armR', 'armL'].filter(id => ok(f, id)).length;
  const legs = ['legR', 'legL'].filter(id => ok(f, id)).length;
  let evaMult = 1, evaFlat = 0, acc = 0, dmgMult = 1, init = 0, canBlock = d.block > 0;
  let weapon = f.weapon, grip = '';
  if (tired) { acc -= 10; evaMult *= 0.5; }
  const fr = id => f.parts[id].state === 'fractured';
  if (f.isPlayer) {
    // 主角不會斷肢，部位打到 0 只會骨折：持續的減益，營火可以接骨
    if (fr('armR')) { acc -= 10; dmgMult *= 0.75; grip = '右臂骨折'; }
    if (fr('armL')) { canBlock = false; if (f.weapon.hands === 2) { acc -= 10; dmgMult *= 0.85; } }
    const bad = ['legR', 'legL'].filter(fr).length;
    if (bad === 1) { evaMult *= 0.6; init -= 3; }
    if (bad === 2) { evaMult *= 0.3; init -= 6; }
    if (fr('head')) acc -= 10;
  } else if (f.armed) {
    if (f.weapon.hands === 2) {
      if (arms === 0) { weapon = UNARMED; grip = '雙臂盡廢'; }
      else if (arms === 1) { acc -= 20; dmgMult *= 0.6; grip = '單手揮雙手武器'; }
    } else if (!ok(f, 'armR')) {
      if (ok(f, 'armL')) { acc -= 20; dmgMult *= 0.7; grip = '換手持武器'; }
      else { weapon = UNARMED; grip = '雙臂盡廢'; }
    }
  }
  if (!f.isPlayer) {
    if (!ok(f, 'armL') || (f.armed && !ok(f, 'armR'))) canBlock = false;
    if (legs === 1) { evaMult *= 0.25; init -= 10; }
    if (legs === 0) { evaMult = 0; init -= 20; }
    if (f.wieldArm) {
      if (arms === 0) { acc -= 25; dmgMult *= 0.25; grip = '雙臂盡廢'; }
      else if (!ok(f, f.wieldArm)) { acc -= 10; dmgMult *= f.parts[f.wieldArm].state === 'severed' && f.offHand ? 0.7 : 0.55; grip = f.parts[f.wieldArm].state === 'severed' && f.offHand ? '換手' : '失去主手'; }
    }
  }
  if (!ok(f, 'head') && !f.parts.head.vital) acc -= 30;
  if (f.isPlayer && f.san < f.maxSan * 0.5) acc -= 10;
  if (f.stance === 'guard') evaFlat += 20 + (f.talents && f.talents.has('parry') ? 10 : 0);
  if (f.talents && f.talents.has('quick')) init += 4;
  if (f.talents && f.talents.has('cls_guard') && !(derive(f).block > 0)) evaFlat += 5;       // 鐵衛沒拿盾：閃避 +5
  if (f.talents && f.talents.has('faithshield') && f.hp < derive(f).maxHP * 0.5) evaFlat += 10;  // 信仰之盾
  if (f.stance === 'evade') evaFlat += 35;
  if (f.stance === 'rest') evaMult *= 0.3;
  if (f.hooked) { evaMult = 0; evaFlat = 0; }
  return { tired, evaMult, evaFlat, acc, dmgMult, init, canBlock, weapon, grip, downed: !f.isPlayer && legs === 0, arms, legs };
}

const KIND = {
  attack: { name: '攻擊', cost: 1,   acc: 0,   dmg: 1 },
  power:  { name: '重擊', cost: 1.8, acc: -10, dmg: 1.5 },
};

// 玩家（或持械者）用目前能用的武器；怪物用該招式的武器
const weaponFor = (f, atk) => atk ? atk.weapon : mods(f).weapon;
function attackCost(f, kind, atk) { return derive(f, weaponFor(f, atk)).atkCost * KIND[kind].cost; }

// 暫時取消的機制（之後想恢復，改成 true 就好；畫面與選項都還在）
const GRAB_ON = false, BIND_ON = false;
// 理智系統已取消：sanity() 不再有作用，理智永遠是滿的
const SAN_ON = false;
// 舊系統總開關：倒地／補刀／處決（跪下、斬首）、拆法效果、招式削弱與打斷、隨機斷肢。現在只做「紙娃娃身體＋一刀一刀砍斷」，全部關掉
const OLD_ON = false;

function hitChance(a, d, kind, partId, atk, aimed = true) {
  const wp = weaponFor(a, atk);
  const A = derive(a, wp), D = derive(d), ma = mods(a), md = mods(d);
  const exhausted = !a.traits.undead && a.sta < attackCost(a, kind, atk);
  let h = A.acc + ma.acc + KIND[kind].acc - (D.eva * md.evaMult + md.evaFlat);
  if (a.talents && a.talents.has('grapple') && partId && partId.startsWith('leg')) h += 10; // 角力大師：專掃下盤
  if (a.talents && a.talents.has('grip') && kind === 'power') h += 10;                    // 鐵握：重擊不失準
  if (aimed && partId) h += partDef(partId).aim + (a.relics && a.relics.has('eye') && partId !== 'torso' ? 10 : 0);
  if (d.traits.big) h += 15; // 巨大的目標很難砍不到
  if (md.downed) h += 15;
  if (ma.downed && atk && !atk.part.includes('head')) h -= 15;
  if (d.hooked) h += 25;
  if (d.exposed) h += 20;
  if (d.stunned) h += 20; // 暈頭轉向的對手躲不開
  if (a.cruel) h -= 15;    // 殘虐：剛被卸掉一肢，手在發抖
  const ar = ARENAS[a.arena];
  if (ar) {
    h += ar.acc || 0;
    if (ar.eva) h += (D.eva * md.evaMult) * (1 - ar.eva);
    if (ar.twoHand && (wp.hands === 2 || a.traits.big)) h += ar.twoHand;
  }
  if (exhausted) h -= 25;
  return Math.round(clamp(h, 5, 95));
}

// ---------- 敘事 ----------

const T = {
  slash:  ['{A}的{W}斬進{D}的{L}', '{A}橫揮{W}，劃開{D}的{L}', '{A}的{W}從上劈落，砍進{D}的{L}'],
  pierce: ['{A}的{W}刺入{D}的{L}', '{A}看準空隙，{W}捅進{D}的{L}'],
  blunt:  ['{A}的{W}重重砸在{D}的{L}上', '{A}掄圓了{W}，悶響一聲砸中{D}的{L}'],
  miss:   ['{D}側身閃過了這一擊。', '{A}的{W}揮空了。', '{D}向後一退，{W}只劃過空氣。'],
  block:  ['{D}舉{S}架住這一擊，手臂震得發麻。', '{A}的{W}重重撞在{D}的{S}上。'],
  glance: ['鏗！{A}的{W}在{D}的{R}上滑開。', '{A}的{W}打在{D}的{R}上，只留下一道白痕。'],
};
const SEVER = {
  arm: {
    slash: ['{A}的{W}齊肘斬斷了{D}的{L}。斷臂掉在石板上，手指還在抽動。', '一聲濕響，{D}的{L}被整條卸了下來，血噴在牆上。'],
    blunt: ['骨頭碎裂的聲音。{D}的{L}扭成不可能的角度，軟軟垂下。', '{D}的{L}被砸得稀爛，只剩皮肉連著。'],
    pierce: ['{W}貫穿了關節，{D}的{L}再也抬不起來。'],
    bones: ['{D}的{L}被砸成一地碎骨。'],
  },
  leg: {
    slash: ['{A}的{W}砍斷了{D}的{L}。{D}失去平衡，重重跪倒。', '{D}的{L}從膝下被斬斷，斷肢滾進黑暗裡。'],
    blunt: ['膝蓋碎了。{D}的{L}向反方向彎折。', '{D}的{L}被砸斷，骨頭刺穿了皮肉。'],
    pierce: ['{W}刺穿了膝蓋，{D}的{L}再也撐不住身體。'],
    bones: ['{D}的{L}散成一堆骨頭。'],
  },
  head: {
    slash: ['{A}的{W}斬落了{D}的頭顱。它滾了兩圈，停在黑暗裡。'],
    blunt: ['{D}的頭像熟透的果實一樣迸裂。'],
    pierce: ['{W}從眼窩貫入，{D}的頭向後一仰。'],
    bones: ['{D}的頭骨被砸成碎片，但身體還在動。它看不見了。'],
  },
};
const WHISPER = ['牆縫裡有東西在低語你的名字。', '你的手在發抖，劍柄變得滑膩。', '火光裡，你看見那東西在笑。', '你聽見自己的心跳，太大聲了。', '有一瞬間，你不確定流血的是誰。'];

const nm = f => f.isPlayer ? '你' : f.name;
const bare = s => s.replace(/（.*）/, '');
function fill(tpl, a, d, partId, wp) {
  const P = partId ? d.parts[partId] : null;
  const slot = partId ? partDef(partId).slot : null;
  return tpl.replace(/\{A\}/g, nm(a)).replace(/\{D\}/g, nm(d))
    .replace(/\{W\}/g, (wp || a.weapon).name).replace(/\{S\}/g, d.shield.name)
    .replace(/\{L\}/g, P ? bare(P.name) : '')
    .replace(/\{R\}/g, slot && d.armor[slot] ? d.armor[slot].name : '護甲');
}
function severity(n, max) {
  const r = n / max;
  return r < 0.05 ? '擦傷' : r < 0.12 ? '見血' : r < 0.2 ? '重創' : '血肉橫飛';
}

// ---------- 戰鬥 ----------

class Combat {
  constructor(build, monsterId, monsterSrc = null, carry = null) {
    const src = monsterSrc || MONSTERS[monsterId];
    this.p = makeFighter(build, true, carry);
    this.e = makeFighter(src, false);
    this.monsterId = monsterId;
    this.round = 0; this.log = []; this.over = null; this.events = [];
    // 戰場（地形）：monsterSrc.arena
    this.arena = src.arena || null;
    if (this.arena) { this.p.arena = this.e.arena = this.arena; this.say(ARENAS[this.arena].intro, 'mind'); }
    this.say(this.e.intro || `火把的光在潮濕的石壁上搖晃。${this.e.name}從黑暗中爬了出來。`, 'intro');
    this.sanity(this.p, -src.terror, '你的胃一陣翻攪。');
    if (this.p.relics.has('beads')) { const D = derive(this.p); this.p.hp = Math.min(D.maxHP, this.p.hp + 5); this.say('你撥動念珠，低聲禱告。（生命 +5）', 'good'); }
    const coat = this.p.armor.coat;
    if (coat && coat.san) this.sanity(this.p, coat.san, this.p.armorIds.coat === 'templar' ? '你摸了摸胸前的紅十字。' : '你拉平身上的紋章，想起自己是誰。');
    if (hasEra(this.p, 'crusader')) this.sanity(this.p, 10, '「上主所願。」你低聲說。');
    this.intent = this.enemyAction();
  }
  say(t, cls = '') { this.log.push({ t, cls, r: this.round }); }
  fx(f, kind, extra = {}) { this.events.push({ who: f.isPlayer ? 'p' : 'e', kind, ...extra }); }

  sanity(f, n, why) {
    if (!SAN_ON) return;
    if (!f.isPlayer || !n) return;
    if (n < 0 && f.talents.has('cold')) n = Math.round(n / 2);
    const before = f.san;
    f.san = clamp(f.san + n, 0, f.maxSan);
    const d = Math.round(f.san - before);
    if (d) this.say(`${why ? why + ' ' : ''}（理智 ${d > 0 ? '+' : ''}${d}）`, d < 0 ? 'mind' : 'good');
  }

  usableAttacks(f) { return f.attacks.filter(a => a.part.some(id => ok(f, id))); }

  enemyAction() {
    const e = this.e, p = this.p;
    const avail = this.usableAttacks(e);
    if (!avail.length) return { type: 'writhe' };
    // 雙臂盡廢的人形怪物：多半只能在地上掙扎
    if (e.wieldArm && mods(e).arms === 0 && roll(55)) return { type: 'writhe' };
    const undead = e.traits.undead;
    // 選招：倒地的對手更容易被踩
    const ws = avail.map(a => a.w * (a.name === '踐踏' && mods(p).downed ? 6 : 1)
      * (p.hooked ? (a.fx && a.fx.hook ? 0 : a.name === '剁' ? 8 : 1) : 1));
    let r = Math.random() * ws.reduce((s, w) => s + w, 0), atk = avail[0];
    for (let i = 0; i < avail.length; i++) if ((r -= ws[i]) < 0) { atk = avail[i]; break; }
    const cost = attackCost(e, 'attack', atk);
    if (!undead) {
      const defend = mods(e).canBlock ? 'guard' : 'rest';
      if (e.sta < cost * 1.1) return { type: e.ai === 'feral' ? 'rest' : defend };
      if (e.sta < derive(e).maxSTA * 0.3 && roll(30)) return { type: defend };
    }
    const powerP = { butcher: 35, feral: 25, steady: 30, smart: 30 }[e.ai];
    const type = (undead || e.sta >= cost * 2.8) && roll(powerP) ? 'power' : 'attack';
    // 選目標部位
    const alive = PARTS.filter(pt => p.parts[pt.id].state !== 'severed').map(pt => pt.id);
    let part = null, aimed = false;
    if (atk.target && roll(60)) {
      const pool = atk.target.filter(id => alive.includes(id));
      if (pool.length) { part = pick(pool); aimed = true; }
    } else if (e.ai === 'smart' && roll(40)) {
      let bv = -1;
      for (const id of alive) {
        const v = hitChance(e, p, type, id, atk) * Math.max(0.5, derive(e, atk.weapon).dmg - derive(p).prot(id)[atk.weapon.type]);
        if (v > bv) { bv = v; part = id; }
      }
      aimed = true;
    }
    return { type, atk, part, aimed };
  }

  doRound(pAct) {
    if (this.over) return;
    this.round++;
    this.say(`第 ${this.round} 回合`, 'round');
    const acts = [[this.p, pAct, this.e], [this.e, this.takeIntent(), this.p]];
    const eAct = acts[1][1];

    // 恐慌：理智太低時可能無法行動
    const p = this.p;
    if (p.san < p.maxSan * 0.25 && !p.stunned && roll(p.san <= 0 ? 60 : 30)) {
      this.say(pick(['恐懼攫住了你，你的身體拒絕動作。', '你僵在原地，腦中只剩尖叫。', '你的手不聽使喚，武器在顫抖。']), 'mind');
      acts[0][1] = { type: 'frozen' };
    } else if (p.san < p.maxSan * 0.5 && roll(35)) this.say(pick(WHISPER), 'mind');

    for (const [f, act] of acts) {
      if (KIND[act.type] || act.type === 'frozen') continue;
      if (f.stunned) { this.stunSkip(f); continue; }
      this.stanceAction(f, act);
    }
    const attackers = acts.filter(([, act]) => KIND[act.type])
      .map(x => ({ x, ini: derive(x[0], weaponFor(x[0], x[1].atk)).init + mods(x[0]).init + rnd(0, 6) }))
      .sort((a, b) => b.ini - a.ini).map(o => o.x);
    // 蓄力的一擊很慢、失去平衡的怪物反應不過來：一定是你先出手
    // 斷了腿的怪物動作遲緩：一定比你慢
    if (attackers.length === 2 && (eAct.type === 'power' || this.e.exposed || mods(this.e).legs < 2) && attackers[0][0] === this.e) attackers.reverse();
    if (attackers.length === 2) this.say(`${attackers[0][0].name}搶先出手。`, 'dim');
    this.interrupted = false; this.weakened = null;
    for (const [f, act, target] of attackers) {
      if (this.over || this.moment) break;
      if (f.stunned) { this.stunSkip(f); continue; }
      if (!f.isPlayer && act.type === 'power' && this.interrupted) {
        this.say(`${f.name}的蓄力被你打斷了，整個人往後踉蹌！下一擊牠躲不開。`, 'good');
        this.fx(f, 'interrupt'); f.exposed = true; continue;
      }
      let opt = !f.isPlayer && act.type === 'power' ? { mult: 1.45 } : {};
      if (!f.isPlayer && this.weakened && act.atk && act.atk.part.some(id => ok(f, id))) {
        this.say(`牠的${bare(f.parts[this.weakened].name)}剛挨了你一刀，這一下使不上力。`, 'good');
        opt = { mult: (opt.mult || 1) * 0.55 }; this.fx(f, 'weak');
      }
      this.attack(f, target, act.type, act.part, act.atk, act.aimed ?? true, opt);
      if (f.isPlayer) this.e.exposed = false;
      if (!this.over && act.atk) this.tryGrab(f, target, act.atk);
    }
    if (OLD_ON) this.extraAction(pAct, eAct); // 速度快的一方同回合多出手一次（舊系統，已關）
    if (!this.over) this.endRound();
    if (OLD_ON && !this.over && !this.grab && this.e.hp > 0 && mods(this.e).legs === 0 && (!this.moment || this.moment.type === 'down')) this.moment = { type: 'execute' };
    if (!this.over) this.intent = this.enemyAction();
  }

  // 速度快的一方累積節奏，滿了就在這回合再出手一次
  extraAction(pAct, eAct) {
    const p = this.p, e = this.e;
    if (!this.tempo) this.tempo = { p: 0, e: 0 };
    const sp = speed(p), se = speed(e, eAct.atk);
    const fast = sp >= se ? 'p' : 'e', ratio = Math.min(TEMPO_CAP, Math.max(sp, se) / Math.min(sp, se));
    this.tempo[fast] = Math.min(1.5, this.tempo[fast] + ratio - 1);
    this.tempo[fast === 'p' ? 'e' : 'p'] = 0;
    if (this.tempo[fast] < 1 || this.over || this.moment || this.grab) return;
    const f = fast === 'p' ? p : e, act = fast === 'p' ? pAct : eAct;
    if (!KIND[act.type] || f.stunned) return;
    this.tempo[fast] -= 1;
    if (f.isPlayer) {
      if (act.part && e.parts[act.part] && e.parts[act.part].state === 'severed') return;
      this.say('你比牠快，趁牠還沒回神又砍了一下！', 'good');
      this.attack(p, e, act.type === 'power' ? 'attack' : act.type, act.part, null, true, {});
    } else {
      const a = this.enemyAction();
      if (!KIND[a.type]) return;
      this.say(`${e.name}的動作比你快，又撲了上來！`, 'bad');
      this.attack(e, p, 'attack', a.part, a.atk, a.aimed ?? true, {});
      if (!this.over && a.atk) this.tryGrab(e, p, a.atk);
    }
  }

  // 怪物上回合就決定好的下一步；如果出招的肢體已經沒了，重新決定
  takeIntent() {
    const it = this.intent;
    if (!it || (it.atk && !it.atk.part.some(id => ok(this.e, id)))) return this.enemyAction();
    return it;
  }
  // 給畫面用：牠下一步要做什麼、你可以怎麼應對
  // 牠下一招要用的肢體（畫面高亮用）
  // 自動挑部位：斧劍偏手腳、鈍器偏頭、刺擊偏軀幹；快斷的部位、牠正要出招的肢體更容易被砍中
  autoPart(a, d, wp) {
    const pool = PARTS.filter(pt => d.parts[pt.id] && d.parts[pt.id].state !== 'severed');
    if (!pool.length) return 'torso';
    if (a.isPlayer) return 'torso'; // 主角不再瞄準部位：砍的是整隻怪物，斷肢由 dismember 觸發
    const threat = a.isPlayer ? this.threatParts() : [];
    const limb = id => id !== 'head' && id !== 'torso';
    const w = pt => {
      let x = pt.w;
      if (!a.isPlayer) return x;
      const t = wp && wp.type, fam = wp && wp.fam;
      if (t === 'blunt' && pt.id === 'head') x *= 2;
      if (t === 'pierce' && pt.id === 'torso') x *= 1.5;
      if (t === 'slash' && limb(pt.id)) x *= fam === 'axe' ? 1.8 : 1.3;
      const P = d.parts[pt.id];
      if (P.max && P.hp / P.max < 0.4) x *= 2.2;
      else if (P.state && P.state !== 'ok') x *= 1.4;
      if (threat.includes(pt.id)) x *= 1.6;
      return x;
    };
    let r = Math.random() * pool.reduce((s, pt) => s + w(pt), 0);
    return (pool.find(pt => (r -= w(pt)) < 0) || pool[0]).id;
  }
  threatParts() { const it = this.takeIntent(); return it && it.atk && !this.e.stunned ? it.atk.part.filter(id => ok(this.e, id)) : []; }
  intentInfo() {
    const e = this.e, p = this.p, it = this.takeIntent();
    if (e.stunned) return { kind: 'stun', title: `${e.name}頭昏眼花，下回合沒辦法行動`, hint: '趁現在全力重擊。' };
    if (it.type === 'writhe') return { kind: 'calm', title: `${e.name}已經沒有能攻擊的肢體`, hint: '收拾牠。' };
    if (it.type === 'guard') return { kind: 'calm', title: `${e.name}縮起身子，擺出守勢`, hint: '牠在防，砍不太進去。可以喘口氣，或包紮。' };
    if (it.type === 'rest') return { kind: 'calm', title: `${e.name}停下來大口喘氣`, hint: '牠沒有防備，重擊的好時機。' };
    const where = it.part ? `你的${bare(p.parts[it.part].name)}` : '你';
    const limbs = it.atk.part.filter(id => ok(e, id)).map(id => bare(e.parts[id].name));
    if (it.type === 'power') return { kind: 'power', title: `${e.name}正在蓄力：下回合「${it.atk.name}」${where}，傷害約 ×2`, hint: `砍中牠的${[...new Set([...limbs, bare(e.parts.head.name)])].join('或')}就能打斷；或用「閃身」讓牠整個落空。` };
    return { kind: 'atk', title: `${e.name}盯著${where}，準備「${it.atk.name}」`, hint: limbs.length ? `出招的是牠的${limbs.join('、')}：搶先砍中那裡，這招只剩一半力道；砍斷就再也用不出來。` : '' };
  }

  // 擒拿：怪物出招之後（不管有沒有打中你），有機會抓住牠出招的那條肢體。機率看力量
  grabChance(p) { return clamp(p.attrs.str * 1.2, 0, 30) + (p.talents.has('grip') ? 12 : 0) + (p.talents.has('grapple') ? 8 : 0) + (p.relics.has('gauntlet') ? 10 : 0); }
  tryGrab(a, d, atk) {
    const limb = atk.part.find(id => ok(a, id));
    if (!GRAB_ON || !d.isPlayer || !limb || this.grab || d.parts.armL.state !== 'ok' || d.stunned || !roll(this.grabChance(d))) return;
    this.grab = { part: limb };
    this.say(`你趁牠出招的空檔，左手一把扣住了${nm(a)}的${bare(a.parts[limb].name)}！`, 'good');
    this.fx(a, 'grab', { part: limb });
  }

  // 擒拿後的反擊：不算一回合，怪物被抓著，沒辦法還手
  grabOptions() {
    if (!this.grab) return [];
    const wp = mods(this.p).weapon, L = bare(this.e.parts[this.grab.part].name);
    const cut = wp.type === 'slash' ? `順勢割斷${L}` : wp.type === 'blunt' ? `砸碎${L}` : `刺穿${L}`;
    return [
      { id: 'cut', label: cut, note: `必中・傷害 ×${this.p.talents.has('grip') ? 1.7 : 1.4}，瞄準被抓住的${L}` },
      { id: 'pommel', label: '劍柄砸頭', note: '必中・鈍擊頭部，讓牠暈眩一回合' },
      { id: 'throw', label: '甩向牆壁', note: '必中・撞擊軀幹，牠的耐力大減' },
    ];
  }

  doGrab(choice) {
    const g = this.grab, p = this.p, e = this.e;
    this.grab = null;
    if (!g || this.over) return;
    const wp = mods(p).weapon, L = bare(e.parts[g.part].name);
    if (choice === 'cut') {
      this.say(`你把${e.name}的${L}扯直，${wp.name}${wp.type === 'blunt' ? '狠狠砸了下去' : '沿著關節切了進去'}！`, 'good');
      this.attack(p, e, 'attack', g.part, null, true, { sure: true, mult: p.talents.has('grip') ? 1.7 : 1.4, cut: true });
    } else if (choice === 'pommel') {
      this.say(`你拉近${e.name}，用${wp.name}的柄頭往牠頭上猛砸！`, 'good');
      this.attack(p, e, 'attack', 'head', null, true, { sure: true, stun: 100, anim: 'pommel', wp: { name: '柄頭', weight: 1, base: 5, type: 'blunt', acc: 0, crit: 0, critPen: 0 } });
    } else if (choice === 'throw') {
      this.say(`你借著牠的衝勢一扭，把${e.name}整個甩向石牆！`, 'good');
      this.attack(p, e, 'attack', 'torso', null, true, { sure: true, anim: 'throw', wp: { name: '石牆', weight: 0, base: 8, type: 'blunt', acc: 0, crit: 0, critPen: 0 } });
      if (!this.over && !e.traits.undead) { e.sta = Math.max(0, e.sta - derive(e).maxSTA * 0.5); this.say(`${e.name}撞得喘不過氣。（耐力大減）`, 'good'); }
      if (!this.over && !this.moment) { this.say(`${e.name}從牆上滑下來，倒在地上。`, 'good'); this.moment = { type: 'down' }; this.fx(e, 'down'); }
    }
    if (OLD_ON && !this.over && !this.grab && this.e.hp > 0 && mods(this.e).legs === 0 && (!this.moment || this.moment.type === 'down')) this.moment = { type: 'execute' };
    if (!this.over) this.intent = this.takeIntent();
  }

  // ---------- 情境時刻：刀劍相抵、對手倒地 ----------
  bindable(f) { return !f.isPlayer && mods(f).legs > 0 && ['armR', 'armL'].some(id => ok(f, id)) && f.hp > 0; }
  pushChance() { return clamp(50 + (this.p.attrs.str - this.e.attrs.str) * 6 + (this.p.talents.has('grapple') ? 25 : 0), 10, 95); }
  slipChance() { return clamp(45 + (this.p.attrs.agi - this.e.attrs.agi) * 6, 10, 90); }
  momentOptions() {
    const m = this.moment;
    if (!m) return [];
    const wp = mods(this.p).weapon;
    if (m.type === 'bind') return [
      { id: 'push', label: '用力壓過去', note: `力量對抗 ${this.pushChance()}%・成功把牠推倒在地；失敗會被牠反推、挨一下` },
      { id: 'knee', label: '膝撞小腹', note: `必中・${this.p.talents.has('knee') ? '不耗耐力・傷害加倍' : '耗耐力 12'}・牠失去平衡：下回合你先手、命中 +20、牠不能格擋` },
      { id: 'slip', label: '突然鬆勁側閃', note: `敏捷對抗 ${this.slipChance()}%・成功牠往前撲空，你從側面必中暴擊；失敗被牠撞到` },
      { id: 'butt', label: '頭槌', note: '必中・鈍擊頭部、七成暈眩；你自己也頭破血流（生命 -3）' },
    ];
    if (m.type === 'execute') return this.execOptions();
    if (m.type === 'down') return [
      { id: 'finish', label: wp.type === 'blunt' ? '補一錘砸頭' : '補刀砍頭', note: '必中・瞄準頭部・傷害 ×1.5' },
      { id: 'stomp', label: '踩住牠', note: '必中・鈍擊軀幹，牠下回合爬不起來（暈眩）' },
      { id: 'breathe', label: '退開喘口氣', note: '回復 40% 耐力' },
    ];
    return [];
  }
  doMoment(choice) {
    const m = this.moment, p = this.p, e = this.e;
    this.moment = null;
    if (!m || this.over) return;
    const wp = mods(p).weapon;
    const freeHit = () => { const atk = this.usableAttacks(e)[0]; if (atk) this.attack(e, p, 'attack', null, atk, false, { sure: true, mult: 0.8 }); };
    if (m.type === 'bind') {
      if (choice === 'push') {
        if (roll(this.pushChance())) { this.say(`你咬緊牙關往前一頂，${e.name}被你壓得往後倒，摔在地上！`, 'good'); this.fx(e, 'down'); this.moment = { type: 'down' }; }
        else { this.say(`${e.name}的力氣比你大，一把將你推開，順勢就是一下！`, 'bad'); freeHit(); }
      } else if (choice === 'knee') {
        const ik = p.talents.has('knee');
        if (!ik) p.sta = Math.max(0, p.sta - 12);
        this.say(`你抬膝狠狠撞進${e.name}的小腹！`, 'good');
        this.attack(p, e, 'attack', 'torso', null, true, { sure: true, wp: { name: '膝蓋', weight: 1, base: ik ? 8 : 4, type: 'blunt', acc: 0, crit: 0, critPen: 0 } });
        if (!this.over) { e.exposed = true; if (!e.traits.undead) e.sta = Math.max(0, e.sta - derive(e).maxSTA * (ik ? 0.6 : 0.3)); this.say(`${e.name}彎下腰，失去了平衡。`, 'good'); }
      } else if (choice === 'slip') {
        if (roll(this.slipChance())) { this.say(`你突然鬆勁往旁邊一讓，${e.name}整個往前撲空。你從側面砍了下去！`, 'good'); this.attack(p, e, 'attack', 'torso', null, true, { sure: true, crit: true, mult: 1.2 }); }
        else { this.say(`你一鬆勁，${e.name}順勢撞了上來！`, 'bad'); freeHit(); }
      } else if (choice === 'butt') {
        this.say(`你一頭撞在${e.name}的臉上！`, 'good');
        this.attack(p, e, 'attack', 'head', null, true, { sure: true, stun: 70, wp: { name: '額頭', weight: 1, base: 5, type: 'blunt', acc: 0, crit: 0, critPen: 0 } });
        p.hp = Math.max(1, p.hp - 3); this.sanity(p, -4, '你眼前全是金星，嘴裡有血的味道。');
      }
    } else if (m.type === 'execute') {
      return this.execute(choice);
    } else if (m.type === 'down') {
      if (choice === 'finish') { this.say(`你一腳踏在${e.name}身邊，對準牠的頭${wp.type === 'blunt' ? '砸' : '砍'}了下去！`, 'good'); this.attack(p, e, 'power', 'head', null, true, { sure: true, mult: 1.0, finish: true }); }
      else if (choice === 'stomp') { this.say(`你一腳踩在${e.name}的胸口，把牠釘在地上！`, 'good'); this.attack(p, e, 'attack', 'torso', null, true, { sure: true, stun: 100, wp: { name: '鐵靴', weight: 1, base: 4, type: 'blunt', acc: 0, crit: 0, critPen: 0 } }); }
      else if (choice === 'breathe') { const D = derive(p); p.sta = Math.min(D.maxSTA, p.sta + D.maxSTA * 0.4); this.say('你退開兩步，大口喘氣，等牠爬起來。', ''); this.sanity(p, 8, '你穩住了呼吸。'); }
    }
    if (!this.over && !this.moment) this.intent = this.takeIntent();
  }

  // ---------- 處決：雙腿都斷了，由你決定牠怎麼死 ----------
  execOptions() {
    const p = this.p, e = this.e, wp = mods(p).weapon, head = e.parts.head.state !== 'severed';
    const evil = e.traits.undead || e.traits.unholy;
    const cut = wp.type === 'slash' || wp.blade;
    const limb = ['armR', 'armL', 'legR', 'legL'].find(id => e.parts[id] && e.parts[id].state === 'severed');
    const left = ['armR', 'armL', 'legR', 'legL'].filter(id => e.parts[id] && e.parts[id].state !== 'severed');
    const o = [];
    if (head) o.push({ id: 'behead', label: '斬首', note: '一刀砍下牠的頭' });
    if (head && wp.type === 'blunt') o.push({ id: 'crush', label: '碎顱', note: '一錘砸爛牠的頭・耐力全滿' });
    if (head) o.push({ id: 'fists', label: '用拳頭打死', note: '丟下武器，一拳一拳打到牠不動・耐力全滿、生命回復 10%' });
    if (head && limb) o.push({ id: 'limb', label: `用牠的${bare(e.parts[limb].name)}砸頭`, note: '撿起地上牠被砍下的肢體，往牠頭上砸・生命回復 20%', limb });
    if (cut && left.length) o.push({ id: 'dismember', label: '砍斷四肢，讓牠流血到死', note: '一口氣把剩下的手腳全砍掉・生命回復 25%' });
    if (!e.traits.undead) o.push({ id: 'loot', label: '逼問藏寶處再殺', note: '這場的錢幣 ×2' });
    o.push({ id: 'pray', label: '祈禱，然後送牠走', note: `生命回復 ${evil ? 20 : 12}%・${evil ? '不潔之物更是如此' : '給牠一點尊嚴'}` });
    return o;
  }
  // 處決改成一刀一刀來：點手腳就砍斷、點身體就剖開肚子，點頭才斬首結束
  execCut(part) {
    const m = this.moment, p = this.p, e = this.e;
    if (!m || m.type !== 'execute' || this.over) return;
    const D = derive(p), wp = mods(p).weapon;
    const heal = r => { const h = Math.min(Math.round(D.maxHP * r * (p.talents.has('cls_exe') ? 1.5 : 1)), D.maxHP - p.hp); if (h > 0) { p.hp += h; this.say(`（生命 +${h}）`, 'good'); } };
    if (part === 'head') return this.execute('behead');
    const P = e.parts[part];
    if (part === 'torso') {
      if (e.gutted) return;
      e.gutted = true;
      this.fx(e, 'swing', { part, power: true, limb: 'armR' });
      this.say(`你把${wp.name}從${e.name}的肚子刺進去，往旁邊一拉。腸子滑了出來，冒著熱氣攤在地上。`, 'gore');
      this.fx(e, 'gut', { part });
      heal(0.08); this.sanity(p, -3, '牠還在看著你。');
      return;
    }
    if (!P || P.state === 'severed') return;
    this.fx(e, 'swing', { part, power: true, limb: 'armR' });
    P.state = 'severed'; P.hp = 0;
    const L = bare(P.name);
    this.say(pick([`你踩住${e.name}的${L}，一刀剁了下去。`, `${wp.name}落下，${e.name}的${L}跟身體分開了。`, `你慢慢地把${e.name}的${L}卸了下來。牠叫得很大聲。`]), 'gore');
    this.fx(e, 'severed', { part });
    heal(0.05);
  }
  execute(choice) {
    const p = this.p, e = this.e, D = derive(p), wp = mods(p).weapon;
    const heal = r => { const h = Math.min(Math.round(D.maxHP * r * (p.talents.has('cls_exe') ? 1.5 : 1)), D.maxHP - p.hp); if (h > 0) { p.hp += h; this.say(`（生命 +${h}）`, 'good'); } };
    const evil = e.traits.undead || e.traits.unholy;
    let head = false, crushed = false;
    this.fx(e, 'exec', { how: choice });
    if (choice === 'behead') {
      this.say(`你踩住${e.name}的背，舉起${wp.name}。一刀，頭滾了出去。`, 'gore'); head = true;
      this.sanity(p, 10, '一切都結束得很乾淨。');
    } else if (choice === 'crush') {
      this.say(`你雙手舉起${wp.name}，對著${e.name}的頭砸下去。一下，兩下。直到沒有形狀。`, 'gore');
      p.sta = D.maxSTA; this.sanity(p, 6, '你喘著氣，手臂卻充滿力量。'); crushed = true;
    } else if (choice === 'pommel') {
      this.say(`你倒轉${wp.name}，握住劍身，用柄頭砸向${e.name}的頭。一下。兩下。骨頭塌下去的聲音變得很悶。你沒有停。`, 'gore');
      heal(0.15); this.sanity(p, -4, '等你停手的時候，那已經不能叫做頭了。'); crushed = true;
    } else if (choice === 'impale') {
      this.say(`你把${wp.name}從${e.name}的背後刺進去，一直刺到石板上。牠抽搐了一陣才不動。`, 'gore');
      heal(0.1); this.sanity(p, 6, '');
    } else if (choice === 'fists') {
      this.say(`你把${wp.name}丟在地上，揪住${e.name}的頭，一拳，又一拳。指節裂了你也沒停，直到手底下只剩一團軟爛的東西。`, 'gore');
      p.sta = D.maxSTA; heal(0.1); this.sanity(p, -4, '你的拳頭在抖，不知道是痛還是興奮。'); crushed = true;
    } else if (choice === 'limb') {
      const L = (this.execOptions().find(o => o.id === 'limb') || {}).limb || 'armR';
      this.say(`你撿起${e.name}自己被砍下來的${bare(e.parts[L].name)}，握著斷口那一端，往牠頭上砸。牠還認得那是自己的。`, 'gore');
      heal(0.2); this.sanity(p, -8, '牠最後的表情，是不敢相信。'); crushed = true;
      this.execLimb = L;
    } else if (choice === 'dismember') {
      const left = ['armR', 'armL', 'legR', 'legL'].filter(id => e.parts[id] && e.parts[id].state !== 'severed');
      this.say(`你一刀一刀，把${e.name}剩下的手腳全卸了下來。牠在地上扭動，血從四個斷口一起湧出來，你站在旁邊等牠流乾。`, 'gore');
      left.forEach(id => { e.parts[id].state = 'severed'; e.parts[id].hp = 0; });
      this.execCut = left;
      heal(0.25); this.sanity(p, -12, '你發現自己在笑。');
    } else if (choice === 'neck') {
      this.say(`你跪下來，兩手扣住${e.name}的頭，用力一扭。喀。`, 'gore');
      this.sanity(p, 4, '');
    } else if (choice === 'bleed') {
      this.say(`你割開${e.name}的喉嚨，然後蹲下來看。牠爬了很久，血拖了一路。`, 'gore');
      heal(0.25); this.sanity(p, -12, '你發現自己在笑。');
    } else if (choice === 'loot') {
      this.say(`你把刀尖抵在${e.name}的眼前。牠指了一個方向。你說話算話——讓牠死得很快。`, 'gore');
      this.goldMult = 2; this.sanity(p, -6, '牠到最後都在求你。');
    } else if (choice === 'pray') {
      this.say(`你低聲念完一段禱文，在${e.name}的額頭畫了十字，然後結束了牠。`, 'good');
      heal((evil ? 0.2 : 0.12) * (p.talents.has('penance') ? 2 : 1)); this.sanity(p, 0, evil ? '牠身上的黑氣散了。' : '你覺得自己還是個人。');
    }
    this.executed = choice;
    if (head) e.parts.head.state = 'severed';
    if (crushed) e.parts.head.state = 'crushed';
    e.hp = 0;
    this.finish(e, head);
  }

  stunSkip(f) { f.stunned = false; this.say(`${f.name}眼前一黑，踉蹌著無法行動！`, 'bad'); }

  stanceAction(f, act) {
    if (act.type === 'guard') {
      f.stance = 'guard';
      this.say(mods(f).canBlock ? `${f.name}壓低重心，${f.shield.name}護在身前。` : `${f.name}擺出守勢。`);
    } else if (act.type === 'evade') {
      f.stance = 'evade';
      if (!f.traits.undead && !f.talents.has('quick')) f.sta = Math.max(0, f.sta - 6);
      this.say(`${f.name}放低身子，盯著對方的肩膀，準備往旁邊閃。`);
    } else if (act.type === 'rest') {
      f.stance = 'rest';
      this.say(`${f.name}後退半步，大口喘息。`);
      if (f.isPlayer) this.sanity(f, 5, '你強迫自己穩住呼吸。');
    } else if (act.type === 'bandage' && f.bandages > 0) {
      f.bandages--; f.bleed = 0;
      this.say(`${f.name}撕下布條，死死紮住傷口。出血止住了（剩 ${f.bandages} 卷）。`, 'good');
      if (f.relics.has('tourniquet')) { const h = Math.min(8, derive(f).maxHP - f.hp); if (h > 0) { f.hp += h; this.say(`止血帶勒緊，你緩過一口氣。（生命 +${h}）`, 'good'); } }
      if (f.talents.has('medic')) { const h = Math.min(10, derive(f).maxHP - f.hp); if (h > 0) { f.hp += h; this.say(`你順手處理了其他傷口。（生命 +${h}）`, 'good'); } }
    } else if (act.type === 'writhe') {
      this.say(`${f.name}在自己的血泊裡抽搐，已經沒有能用來攻擊的肢體了。`, 'good');
    }
  }

  // opt：sure 必中、mult 傷害倍率、wp 換武器（例如劍柄）、stun 暈眩機率
  attack(a, d, kind, partId, atk, aimed, opt = {}) {
    const slashK = (a._slash || 1) * (a._depthK || 1), fromSlash = !!a._slash, slashT = a._slashT, perfect = a._perfect, cleave = a._cleave; a._slash = null; a._slashT = null; a._depthK = null; a._perfect = null; a._cleave = null; // 劃砍：速度×深度決定傷害；完美一刀必爆擊；cleave＝一刀砍穿軀幹 // 劃砍：劃得越快越重；slashT 是刀落在肢體哪一段（0 肩／髖 → 3 手／腳尖）
    // 沒指定部位就自動挑（排除已經斷掉的）；主角依武器偏好部位
    if (!partId || !d.parts[partId] || d.parts[partId].state === 'severed') {
      aimed = false;
      partId = this.autoPart(a, d, opt.wp || weaponFor(a, atk));
    }
    this.fx(a, 'swing', { part: partId, power: kind === 'power', cut: !!opt.cut, anim: opt.anim, limb: atk ? atk.part.find(id => ok(a, id)) : 'armR' }); // limb：實際出招的部位（動畫用）
    const ma = mods(a), wp = opt.wp || weaponFor(a, atk);
    const A = derive(a, wp), D = derive(d);
    const cost = attackCost(a, kind, atk);
    // 沒指定部位就隨機（排除已經斷掉的）
    const hit = hitChance(a, d, kind, partId, atk, aimed);
    a.cruel = 0;
    const rev = a.revenge; a.revenge = false; // 復仇：被打中後的下一擊
    let exhausted = false;
    if (!a.traits.undead) {
      if (a.sta < cost) { exhausted = true; a.sta = 0; } else a.sta -= cost;
    }
    if (exhausted) this.say(`${a.name}已經力竭，這一擊軟弱無力。`, 'bad');
    if (atk) this.say(fill(atk.say, a, d, partId) + (kind === 'power' ? '，使盡全力！' : '。'));
    else if (kind === 'power') this.say(`你雙手握緊${wp.name}，朝牠的${bare(d.parts[partId].name)}全力揮下！`);
    const wasHooked = d.hooked;
    d.hooked = false;

    // 閃身對上蓄力的重擊：整個落空，牠往前栽
    if (d.isPlayer && d.stance === 'evade' && kind === 'power' && !opt.sure && !wasHooked) {
      this.say(`你往旁邊一閃，${a.name}這一擊整個落空，身體往前踉蹌！下一擊牠躲不開。`, 'good');
      this.fx(d, 'dodge'); this.fx(a, 'whiff'); a.exposed = true;
      if (OLD_ON && d.talents.has('counter') && a.hp > 0) { this.say('你順著牠撲空的方向，反手就是一刀！', 'good'); this.attack(d, a, 'attack', 'torso', null, true, { sure: true }); }
      return;
    }
    // 守勢時架住牠的攻擊：刀劍相抵
    if (BIND_ON && d.isPlayer && d.stance === 'guard' && !opt.sure && !this.moment && !this.grab && this.bindable(a) && roll(25 + d.attrs.skl * 1.5 + (d.talents.has('parry') ? 20 : 0))) {
      this.say(`你舉起${mods(d).weapon.name}，硬生生架住了${a.name}的${atk ? atk.name : '攻擊'}！兩邊僵持在一起。`, 'good');
      this.moment = { type: 'bind' }; this.fx(d, 'block'); this.fx(a, 'bind');
      return;
    }
    if (!opt.sure && !roll(hit)) {
      // 你的攻擊被牠架住：刀劍相抵
      if (BIND_ON && a.isPlayer && !this.moment && this.bindable(d) && roll(25)) {
        const arm = ['armR', 'armL'].find(id => ok(d, id));
        this.say(`${d.name}用${bare(d.parts[arm].name)}架住了你的${wp.name}！你們僵持在一起，比的是力氣。`, 'good');
        this.moment = { type: 'bind' }; this.fx(d, 'block'); this.fx(d, 'bind');
        return;
      }
      this.say(fill(pick(T.miss), a, d, partId, wp) + `（命中率 ${hit}%）`, 'dim');
      this.fx(d, 'dodge');
      return;
    }
    if (wasHooked) this.say('你被鉤著，無處可躲。', 'bad');

    const md = mods(d);
    let block = md.canBlock ? D.block + (d.stance === 'guard' ? 20 + (d.talents && d.talents.has('parry') ? 15 : 0) : 0) : 0;
    if (md.tired) block /= 2;
    if (d.stunned || wasHooked || d.exposed) block = 0;
    if (wp.sp && wp.sp.unblock) block /= 2;
    const pw = (kind === 'power' && a.relics && a.relics.has('fury') ? 1.8 : KIND[kind].dmg) + (kind === 'power' && a.talents.has('brute') ? 0.375 : 0);
    const evilD = d.traits.undead || d.traits.unholy;
    const crit = perfect || opt.crit || (a.talents.has('exec') && (d.exposed || mods(d).downed || opt.finish)) || roll(A.crit + (evilD && a.talents.has('exorcist') ? 10 : 0));
    const sp = wp.sp || {}, limbHit = partId !== 'torso' && partId !== 'head';
    const spMult = (limbHit && sp.limb || 1) * (partId === 'head' && sp.head || 1) * ((d.traits.undead || d.traits.unholy) && sp.holy || 1)
      * (a.relics && a.relics.has('martyr') && a.hp < derive(a).maxHP * 0.3 ? 1.3 : 1)
      * (a.talents.has('martyrdom') && a.hp < derive(a).maxHP * 0.3 ? 1.3 : 1) * (evilD && a.talents.has('cls_inq') ? 1.15 : 1) * (rev ? 1.5 : 1);
    const ar = ARENAS[a.arena] || {};
    const arMult = (!a.isPlayer && ar.dmg || 1) * (!a.isPlayer && ar.holy && (a.traits.undead || a.traits.unholy) ? ar.holy : 1);
    const raw = slashK * (a.ripRage ? 1.3 : 1) * (a.ripWeak ? 0.6 : 1) * arMult * spMult * (a.relics && a.relics.has('holywater') && d.traits.undead ? 1 + 3 / Math.max(4, A.dmg) : 1) * (a.talents.has('limbs') && limbHit ? 1.2 : 1) * A.dmg * rnd(0.8, 1.2) * pw * (exhausted ? 0.6 : 1) * ma.dmgMult * (opt.mult || 1) * (crit ? 1.5 : 1);
    if (block > 0 && roll(block)) {
      this.say(fill(pick(T.block), a, d, partId, wp), 'dim');
      if (!d.traits.undead) d.sta = Math.max(0, d.sta - raw * 0.4);
      this.fx(d, 'block');
      return;
    }

    const type = wp.type;
    const prot = D.prot(partId)[type] * (crit ? 1 - (wp.critPen || 0) : 1) + (d.relics && d.relics.has('gauntlet') && partId.startsWith('arm') ? 2 : 0); // 鐵手套：手臂多擋 2
    let dmg = raw - prot;
    if (type === 'blunt') dmg = Math.max(dmg, raw * 0.25);
    dmg = Math.round(Math.max(0, dmg) * ((d.resist && d.resist[type]) || 1) * D.taken);
    if (dmg > 0 && d.talents.has('stoic')) dmg -= 1; // 堅忍
    wearArmor(this, d, partId, type, raw, crit);

    if (dmg <= 0) {
      this.say(fill(pick(d.armor[partDef(partId).slot] ? T.glance : ['{A}的{W}沒能破開{D}的厚皮。']), a, d, partId, wp), 'dim');
      this.fx(d, 'block');
      return;
    }

    const P = d.parts[partId];
    if (!OLD_ON) {}
    else if (a.isPlayer && this.intent && this.intent.type === 'power' && (partId === 'head' || (this.intent.atk && this.intent.atk.part.includes(partId)))) this.interrupted = true;
    else if (a.isPlayer && this.intent && this.intent.atk && this.intent.atk.part.includes(partId)) this.weakened = partId; // 砍中牠準備出招的肢體：這招變弱
    const bodyDmg = Math.round(dmg * partDef(partId).body);
    // 每個部位有自己的血：怪物的傷只算在砍到的那塊；怪物的生命就是軀幹的血
    const perPart = !d.isPlayer && !OLD_ON;
    if (!perPart) d.hp -= bodyDmg;
    if (P.max) P.hp = Math.max(0, P.hp - dmg);
    if (perPart) d.hp = d.parts.torso.hp;
    // 分段斷肢：同一段反覆砍，傷累積到門檻就從那裡斷（越末端越細、越容易斷：上臂／大腿 100%、前臂／小腿 70%、手腕／腳踝 45% 部位血量）
    let segCut = false;
    if (P.max && !d.isPlayer && slashT != null && partId !== 'torso' && partId !== 'head' && P.state === 'ok') {
      const seg = Math.max(0, Math.min(2, Math.floor(slashT)));
      P.segs = P.segs || [0, 0, 0];
      P.segs[seg] += dmg;
      P.lastT = slashT;
      if (P.segs[seg] >= P.max * [1, 0.7, 0.45][seg]) { P.cutT = slashT; segCut = true; }
    }
    let line = fill(atk && atk.hit ? atk.hit : pick(T[type]), a, d, partId, wp) + (crit ? '，正中護甲縫隙！' : '。');
    line += d.isPlayer ? ` ${severity(dmg, D.maxHP)}（-${dmg}）` : ` ${severity(dmg, D.maxHP)}`; // 你看不到怪物的數字，只看得到傷
    this.say(line, d.isPlayer ? 'hurt' : 'hit');
    if (d.resist && d.resist[type] < 1) this.say(type === 'pierce' ? '刺擊從骨縫間穿過，幾乎沒造成傷害。' : '刀刃卡在骨頭之間，效果有限。', 'dim');
    this.fx(d, 'hit', { n: bodyDmg, part: partId, crit });
    if (d.talents.has('revenge')) d.revenge = true;
    if (d.isPlayer && dmg >= D.maxHP * 0.15) this.sanity(d, -4, pick(['你感覺到溫熱的血流進盔甲裡。', '痛楚讓你眼前發白。']));
    if (d.isPlayer && partId === 'head') this.sanity(d, -4, '你的耳朵嗡嗡作響。');

    if (cleave && partId === 'torso' && d.hp > 0 && !d.isPlayer) { // 攔腰斬斷：一刀砍穿軀幹，直接死
      d.hp = 0; this.say(`你這一刀從${d.name}的身體中間斜斜穿過去——牠的上半身慢慢滑了下來。`, 'gore'); this.fx(d, 'cleave');
      return this.finish(d, true);
    }
    if (perPart && partId === 'torso' && P.hp <= 0) { // 軀幹被砍爛就死
      this.say(`${d.name}的身體被砍開了，牠撐不住、垮了下去。`, 'gore');
      return this.finish(d, true);
    }
    if (segCut && P.state !== 'severed') this.cripple(a, d, partId, 'slash', wp);
    else if (P.max && P.hp <= 0 && P.state !== 'severed' && partId !== 'torso') { if (P.cutT == null) P.cutT = P.lastT ?? 0.3; this.cripple(a, d, partId, type, wp); }
    if (this.over) return;
    if (OLD_ON && a.isPlayer && !d.isPlayer && partId === 'torso' && d.hp > 0 && !fromSlash) this.dismember(a, d, dmg, crit, wp);
    if (this.over) return;
    if (d.hp <= 0) return this.finish(d);
    this.enrage(d);
    if (a.talents.has('guillotine') && partId === 'head' && !d.isPlayer && d.hp < derive(d).maxHP * 0.2) {
      this.say(`這一擊讓${d.name}的頭垂了下去。斷頭台已經準備好了。`, 'good');
      return this.finish(d);
    }
    if (a.talents.has('holystrike') && kind === 'power' && partId === 'head' && evilD && !d.stunned) {
      d.stunned = true; this.interrupted = true; this.say(`聖光在${d.name}的頭殼裡炸開！牠搖搖晃晃。`, 'good');
    }

    if (!d.traits.undead) {
      if ((type === 'slash' && dmg >= 4 && roll(60)) || (type === 'pierce' && dmg >= 5 && roll(50))) {
        d.bleed = Math.min(6, d.bleed + (a.talents.has('bleeder') ? 2 : 1));
        this.say(`鮮血從${nm(d)}的${bare(P.name)}湧出。（出血 ${d.bleed}）`, d.isPlayer ? 'bad' : '');
      }
      if (wp.sp && wp.sp.bleed && dmg >= 3 && roll(wp.sp.bleed)) { d.bleed = Math.min(6, d.bleed + 1); this.say(`刀口很寬，${nm(d)}的血止不住。（出血 ${d.bleed}）`, d.isPlayer ? 'bad' : 'good'); }
      let stun = 0;
      if (partId === 'head' && dmg >= 5) stun = 35 + (type === 'blunt' ? 35 : 0) + (kind === 'power' ? 15 : 0);
      if (partId === 'torso' && type === 'blunt' && kind === 'power' && dmg >= 12) stun = 25;
      if (opt.stun) stun = opt.stun;
      if (wp.sp && wp.sp.stun && (stun || type === 'blunt')) stun += wp.sp.stun;
      if (stun && roll(stun)) { d.stunned = true; if (!d.isPlayer) this.interrupted = true; this.say(`${d.name}被打得頭暈目眩！`, d.isPlayer ? 'bad' : 'good'); }
    }
    if (atk && atk.fx) {
      if (atk.fx.hook && !wasHooked) { d.hooked = true; this.say('肉鉤穿進了你的皮肉，把你往它拖過去。下一擊你躲不開了。', 'bad'); }
      if (atk.fx.sanity) this.sanity(d, atk.fx.sanity, atk.fx.why || '');
      if (atk.fx.sta && !d.traits.undead) { d.sta = Math.max(0, d.sta + atk.fx.sta); this.say(`${atk.fx.sanity || !atk.fx.why ? nm(d) + '喘不過氣。' : atk.fx.why}（耐力 ${atk.fx.sta}）`, d.isPlayer ? 'bad' : 'good'); }
    }
  }

  // 首領的第二階段：血量掉到一定比例時變強（只觸發一次）
  enrage(f) {
    const R = f.rage;
    if (!R || f.raged || f.hp <= 0 || f.hp > derive(f).maxHP * R.at) return;
    f.raged = true;
    for (const k in R.attrs || {}) f.attrs[k] += R.attrs[k];
    if (R.hide && f.hide) for (const k in R.hide) f.hide[k] = Math.max(0, f.hide[k] + R.hide[k]);
    f.stunned = false;
    this.say(R.say, 'bad');
    if (R.san) this.sanity(this.p, R.san, R.why || '');
    this.fx(f, 'rage');
  }

  // 部位血量歸零：斬擊斬斷，其他打碎。打碎的部位再被斬到 0 也會斷。
  // 斷肢：爆擊、一刀超過牠 20% 生命，或牠生命低於一半時（每刀 40%），隨機砍斷一隻還在的手腳
  dismember(a, d, dmg, crit, wp) {
    const max = derive(d).maxHP;
    if (!(crit || dmg >= max * 0.2 || (d.hp < max * 0.5 && roll(40)))) return;
    const pool = ['armR', 'armL', 'legR', 'legL'].filter(id => d.parts[id] && d.parts[id].max && d.parts[id].state === 'ok');
    if (!pool.length) return;
    const id = pick(pool);
    d.parts[id].hp = 0; d.parts[id].cutT = 0.3 + Math.random() * 2.4;
    this.cripple(a, d, id, 'slash', wp);
  }
  cripple(a, d, id, type, wp) {
    if (d.isPlayer) return this.fracture(d, id);
    const P = d.parts[id], kind = id === 'head' ? 'head' : id.startsWith('arm') ? 'arm' : 'leg';
    const bones = d.traits.bones && type === 'blunt';
    const sever = type === 'slash' || bones;
    if (P.state === 'broken' && !sever) return;
    const wasBroken = P.state === 'broken';
    P.state = sever ? 'severed' : 'broken';
    this.say(fill(pick(SEVER[kind][bones ? 'bones' : type]), a, d, id, wp), d.isPlayer ? 'gore-bad' : 'gore');
    this.fx(d, P.state, { part: id });

    if (kind === 'head' && P.vital) return this.finish(d, true);
    const rip = OLD_ON && !d.isPlayer && !wasBroken && (d.rip || {})[id];
    if (rip) {
      if (rip.fx === 'fatal') { this.say(`${d.name}的頭碎了。牠整個垮了下來。`, 'gore'); return this.finish(d, true); }
      if (rip.fx === 'stun') { d.stunned = true; this.say(`${d.name}重重摔倒，一時爬不起來！`, 'good'); this.fx(d, 'ripstun'); }
      if (rip.fx === 'rage') { d.ripRage = true; this.say(`${d.name}發出刺耳的嚎叫，變得更瘋狂了！（傷害 +30%）`, 'bad'); this.fx(d, 'riprage'); }
      if (rip.fx === 'weak') { d.ripWeak = true; this.say(`${d.name}的攻勢垮了。（傷害 −40%）`, 'good'); this.fx(d, 'ripweak'); }
      if (rip.fx === 'bleed' && !d.traits.undead) d.bleed = Math.min(6, d.bleed + 3);
      if (rip.fx === 'spill') this.sanity(this.p, -6, '黑色的東西噴了你一臉。牠的禱文停了。');
      if (rip.fx === 'smoke') { this.p.sta = Math.max(0, this.p.sta - 15); this.say('香爐碎了，毒煙整個噴到你臉上。（耐力 −15）', 'bad'); }
    }
    if (!d.traits.undead) {
      d.bleed = Math.min(6, d.bleed + (sever ? 3 : 1) + ((ARENAS[this.arena] || {}).bleed || 0));
      this.say(`${nm(d)}的傷口血流如注。（出血 ${d.bleed}）`, d.isPlayer ? 'bad' : '');
    }
    if (wasBroken) return; // 已經廢掉的部位被斬下，不再重複後果
    const m = mods(d);
    if (kind === 'leg') this.say(m.downed ? `${nm(d)}倒在地上，只能用手拖著身體爬行。` : `${nm(d)}只剩一條腿，搖搖晃晃。`, d.isPlayer ? 'bad' : 'good');
    if (OLD_ON && kind === 'leg' && !d.isPlayer && !this.grab && d.hp > 0) {
      if (m.legs === 0) { this.say(`${d.name}再也站不起來了。牠在你腳邊爬著，等你決定牠怎麼死。`, 'good'); this.moment = { type: 'execute' }; this.fx(d, 'down'); }
      else if (!this.moment) { this.say(`${d.name}摔倒在地！`, 'good'); this.moment = { type: 'down' }; this.fx(d, 'down'); }
    }
    if (kind === 'arm' && d.isPlayer) this.say(m.grip === '雙臂盡廢' ? '你已經握不住任何東西了。' : m.grip === '換手持武器' ? `你用剩下那隻手撿起${d.weapon.name}。` : m.grip ? '你只能單手拖著武器。' : d.shield.block ? `${d.shield.name}從你手中滑落。` : '', 'bad');
    // 主手被砍斷、另一隻手還在：牠會用另一隻手撿起武器（比斷手好一點，但還是比原本弱）
    if (kind === 'arm' && !d.isPlayer && id === d.wieldArm && d.parts[id].state === 'severed' && d.parts[id === 'armR' ? 'armL' : 'armR'] && ok(d, id === 'armR' ? 'armL' : 'armR')) {
      d.offHand = true; this.say(`${d.name}嚎叫著，用另一隻手撿起了武器。`, 'bad');
    } else if (kind === 'arm' && !d.isPlayer && d.wieldArm && this.usableAttacks(d).length) this.say(m.grip === '雙臂盡廢' ? `${d.name}沒有手了，只剩下牙齒和蠻力。` : id === d.wieldArm ? `${d.name}失去了慣用的那隻手，攻擊變得笨拙無力。` : '', 'good');
    if (kind === 'arm' && !d.isPlayer && !this.usableAttacks(d).length) this.say(`${d.name}已經沒有能攻擊的肢體了。`, 'good');
    if (kind === 'head') this.say(`${d.name}失去了視覺，攻擊變得盲目。`, 'good');
    this.sanity(a, 8, '牠也會碎。你的手穩了一點。');
    if (a.talents.has('cruel')) d.cruel = 1;
    if (a.talents.has('butcher')) { const h = Math.min(8, derive(a).maxHP - a.hp); if (h > 0) { a.hp += h; this.say(`你的手越來越熟練了。（生命 +${h}）`, 'good'); } }
    if (a.relics.has('apron')) { const h = Math.min(6, derive(a).maxHP - a.hp); if (h > 0) { a.hp += h; this.say(`溫熱的血濺在你身上，你感到力量回來了。（生命 +${h}）`, 'good'); } }
  }

  // 主角的部位打到 0：骨折，不會斷
  fracture(d, id) {
    const P = d.parts[id];
    if (P.state === 'fractured') return;
    P.state = 'fractured';
    const t = {
      head: '你的頭盔凹了進去，眼前一陣金星。腦震盪：命中 -10。',
      armR: '喀啦一聲，你的右臂骨頭裂了。每一次揮動都是劇痛：命中 -10、傷害 ×0.75。',
      armL: '你的左臂骨折，軟軟垂著，再也舉不起東西。',
      legR: '你的右腿骨裂了，每一步都讓你咬牙：閃避降低、先攻 -3。',
      legL: '你的左腿骨裂了，每一步都讓你咬牙：閃避降低、先攻 -3。',
    }[id];
    this.say(t, 'gore-bad');
    this.fx(d, 'broken', { part: id });
    this.sanity(d, -8, '');
  }

  endRound() {
    for (const f of [this.p, this.e]) {
      const D = derive(f);
      if (f.bleed > 0 && f.relics.has('stomach')) f.bleed = Math.max(0, f.bleed - 1);
      if (f.bleed > 0 && hasEra(f, 'transitional')) f.bleed = Math.max(0, f.bleed - 1);
      if (f.isPlayer && f.relics.has('censer')) f.sta = Math.min(D.maxSTA, f.sta + 3);
      const ar = ARENAS[this.arena];
      if (ar && ar.san && f.isPlayer) f.hp = Math.min(D.maxHP, f.hp + 1);
      if (ar && ar.sta && !f.traits.undead) f.sta = Math.max(0, f.sta + ar.sta);
      if (f.bleed > 0 && f.talents && f.talents.has('cold')) f.bleed = Math.max(0, f.bleed - 1); // 冷血
      if (f.bleed > 0) {
        f.hp -= f.bleed;
        if (!f.isPlayer && !OLD_ON) f.hp = f.parts.torso.hp = Math.max(0, f.parts.torso.hp - f.bleed);
        this.say(`${f.name}流血不止（-${f.bleed}）`, f.isPlayer ? 'bad' : 'dim');
        this.fx(f, 'bleed', { n: f.bleed });
        if (f.hp <= 0) return this.finish(f);
        let clot = 0;
        for (let i = 0; i < f.bleed; i++) if (roll(18)) clot++;
        f.bleed -= clot;
      }
      if (f.traits.undead) f.sta = D.maxSTA;
      else {
        let r = D.regen;
        if (f.stance === 'guard') r *= 1.5;
        if (f.stance === 'rest') r = r * 2.5 + 5;
        f.sta = Math.min(D.maxSTA, f.sta + r);
      }
      f.stance = null;
    }
  }

  finish(dead, beheaded) {
    dead.hp = Math.min(dead.hp, 0);
    // 怪物生命歸零：先不死，半跪在地上等你處決（頭被砍掉、或已經在處決中就直接死）
    if (OLD_ON && !dead.isPlayer && !beheaded && !this.executed) {
      if (this.moment && this.moment.type === 'execute') return;
      this.moment = { type: 'execute', kneel: true };
      this.say(`${dead.name}撐不住了，雙膝一軟跪倒在你面前，喘著血沫抬頭看你。`, 'good');
      this.fx(dead, 'kneel');
      return;
    }
    if (dead.isPlayer && dead.talents.has('unbroken') && !this.unbroken) {
      this.unbroken = true; dead.hp = 1;
      this.say('你應該倒下了。但你沒有。（不倒：留下 1 點生命）', 'good');
      return;
    }
    this.fx(dead, 'dead');
    if (dead.isPlayer) {
      this.over = 'lose';
      this.say(beheaded ? '世界翻轉了過來。你最後看見的，是自己仍站著的身體。' : '你跪倒在冰冷的石板上。黑暗吞沒了最後一絲火光。', 'end');
    } else {
      this.over = 'win';
      const p = this.p;
      if (p.talents.has('thirst') && p.hp > 0) { const h = Math.min(Math.round(derive(p).maxHP * 0.15), derive(p).maxHP - p.hp); if (h > 0) { p.hp += h; this.say(`你舔掉嘴角的血，覺得自己活了過來。（生命 +${h}）`, 'good'); } }
      this.say(beheaded ? `${dead.name}的身體又站了一會兒，才終於倒下。` : `${dead.name}倒在自己的血泊裡，再也沒有起來。`, 'end');
      this.say(`第 ${this.round} 回合，戰鬥結束。你還活著。暫時。`, 'end');
    }
  }
}

if (typeof module !== 'undefined') module.exports = { Combat, derive, makeFighter, mods, hitChance, ARENAS };
