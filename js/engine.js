// 戰鬥引擎：衍生數值計算、回合結算、敘事文字。
// 與畫面無關，可以單獨測試。

const rnd = (a, b) => a + Math.random() * (b - a);
const roll = p => Math.random() * 100 < p;
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const locById = id => LOCS.find(l => l.id === id);

// ---------- 建立角色 ----------

function resolveGear(src) {
  const eq = src.eq || {};
  const w = src.weapon || eq.weapon;
  const weapon = typeof w === 'string' ? WEAPONS[w] : w;
  const shield = SHIELDS[src.shield || eq.shield || 'none'];
  const armor = {};
  for (const l of LOCS) {
    const id = (src.armor || eq)[l.id];
    armor[l.id] = id && ARMOR[l.id][id] && id !== 'none' ? ARMOR[l.id][id] : null;
  }
  // 雙手武器不能持盾
  return { weapon, shield: weapon.hands === 2 ? SHIELDS.none : shield, armor };
}

function makeFighter(src, isPlayer) {
  const gear = resolveGear(src);
  const f = {
    name: isPlayer ? '你' : src.name,
    isPlayer, attrs: { ...src.attrs }, ...gear,
    hide: src.hide || null, resist: src.resist || null,
    traits: src.traits || {}, ai: src.ai || 'steady',
    bleed: 0, stunned: false, stance: null,
    bandages: isPlayer ? 3 : 0,
    locDmg: { head: 0, torso: 0, arms: 0, legs: 0 }, injured: {},
  };
  const d = derive(f);
  f.hp = d.maxHP; f.sta = d.maxSTA;
  return f;
}

// ---------- 衍生數值（靜態，來自屬性與裝備） ----------

function derive(f) {
  const a = f.attrs, wp = f.weapon, sh = f.shield || SHIELDS.none;
  let weight = wp.weight + sh.weight, helmAcc = 0;
  for (const l of LOCS) {
    const it = f.armor[l.id];
    if (it) { weight += it.weight; helmAcc += it.acc || 0; }
  }
  const carry = 20 + a.str * 3;
  const load = weight / carry;
  const tier = LOAD_TIERS.find(t => load <= t.max);
  const deficit = Math.max(0, (wp.req || 0) - a.str);
  const big = f.traits.big;

  const prot = id => {
    const it = f.armor[id], h = f.hide || {};
    const p = it ? it.prot : { slash: 0, pierce: 0, blunt: 0 };
    return { slash: p.slash + (h.slash || 0), pierce: p.pierce + (h.pierce || 0), blunt: p.blunt + (h.blunt || 0) };
  };

  return {
    weight, carry, load, tier, deficit,
    maxHP: 20 + a.con * 5 + (big ? 30 : 0),
    maxSTA: 30 + a.con * 2 + a.wil * 3,
    regen: (2 + a.wil * 0.4 + a.con * 0.2) / tier.sta,
    acc: 50 + a.skl * 2.5 + a.agi * 0.5 + (wp.acc || 0) + helmAcc - deficit * 5,
    eva: a.agi * 2.2 * tier.eva * (big ? 0.5 : 1),
    init: a.agi + a.skl * 0.5 - wp.weight * 1.5 + tier.init,
    dmg: wp.base + wp.weight * a.str * 0.25,
    atkCost: (5 + wp.weight * 3) * tier.sta * (1 + deficit * 0.1),
    crit: a.skl * 0.8 + (wp.crit || 0),
    block: sh.block,
    prot,
  };
}

// ---------- 戰況修正（受傷、疲勞、姿態） ----------

function mods(f) {
  const d = derive(f);
  const tired = !f.traits.undead && f.sta < d.maxSTA * 0.25;
  let evaMult = 1, evaFlat = 0, acc = 0, dmgMult = 1, regenMult = 1;
  if (tired) { acc -= 10; evaMult *= 0.5; }
  if (f.injured.arms) { acc -= 12; dmgMult *= 0.75; }
  if (f.injured.legs) evaMult *= 0.4;
  if (f.injured.torso) regenMult *= 0.6;
  if (f.stance === 'guard') evaFlat += 20;
  if (f.stance === 'rest') evaMult *= 0.3;
  return { tired, evaMult, evaFlat, acc, dmgMult, regenMult };
}

const KIND = {
  attack: { name: '攻擊', cost: 1,   acc: 0,   dmg: 1 },
  power:  { name: '重擊', cost: 1.8, acc: -10, dmg: 1.5 },
  aim:    { name: '瞄準', cost: 1.2, acc: 0,   dmg: 1 },
};

function attackCost(f, kind) { return derive(f).atkCost * KIND[kind].cost; }

function hitChance(a, d, kind, locId) {
  const A = derive(a), D = derive(d), ma = mods(a), md = mods(d);
  const exhausted = !a.traits.undead && a.sta < attackCost(a, kind);
  let h = A.acc + ma.acc + KIND[kind].acc - (D.eva * md.evaMult + md.evaFlat);
  if (kind === 'aim') h += locById(locId).aim;
  if (exhausted) h -= 25;
  return Math.round(clamp(h, 5, 95));
}

// ---------- 敘事 ----------

const T = {
  slash:  ['{A}的{W}斬進{D}的{L}', '{A}橫揮{W}，劃開{D}的{L}', '{A}的{W}從上劈落，砍在{D}的{L}'],
  pierce: ['{A}的{W}刺入{D}的{L}', '{A}看準空隙，{W}捅進{D}的{L}'],
  blunt:  ['{A}的{W}重重砸在{D}的{L}上', '{A}掄圓了{W}，悶響一聲砸中{D}的{L}'],
  miss:   ['{D}側身閃過了{A}的攻擊。', '{A}的{W}揮空了。', '{D}向後一退，{W}只劃過空氣。'],
  block:  ['{D}舉{S}架住這一擊，手臂震得發麻。', '{A}的{W}重重撞在{D}的{S}上。'],
  glance: ['鏗！{A}的{W}在{D}的{R}上滑開，毫髮無傷。', '{A}的{W}打在{D}的{R}上，只留下一道白痕。'],
  hideGl: ['{A}的{W}沒能破開{D}的厚皮。'],
};
const poss = f => f.isPlayer ? '你' : f.name;
function fill(tpl, a, d, loc) {
  return tpl.replace(/\{A\}/g, poss(a)).replace(/\{D\}/g, poss(d))
    .replace(/\{W\}/g, a.weapon.name).replace(/\{S\}/g, d.shield.name)
    .replace(/\{L\}/g, loc ? loc.name : '').replace(/\{R\}/g, loc && d.armor[loc.id] ? d.armor[loc.id].name : '護甲');
}
function severity(n, max) {
  const r = n / max;
  return r < 0.05 ? '擦傷' : r < 0.12 ? '見血' : r < 0.2 ? '重創' : '血肉橫飛';
}

// ---------- 戰鬥 ----------

class Combat {
  constructor(build, monsterId) {
    this.p = makeFighter(build, true);
    this.e = makeFighter(MONSTERS[monsterId], false);
    this.monsterId = monsterId;
    this.round = 0; this.log = []; this.over = null; this.events = [];
    this.say(`火把的光在潮濕的石壁上搖晃。${this.e.name}從黑暗中現身。`, 'intro');
  }
  say(t, cls = '') { this.log.push({ t, cls, r: this.round }); }

  enemyAction() {
    const e = this.e, p = this.p, D = derive(e), cost = D.atkCost;
    const undead = e.traits.undead;
    const canPower = undead || e.sta >= cost * 1.8 + cost;
    if (!undead) {
      const defend = e.shield.block ? 'guard' : 'rest';
      if (e.sta < cost * 1.1) return { type: e.ai === 'feral' ? 'rest' : defend };
      if (e.sta < D.maxSTA * 0.3 && roll(35)) return { type: defend };
    }
    const powerP = { brute: 35, feral: 15, steady: 15, smart: 25 }[e.ai];
    if (canPower && roll(powerP)) return { type: 'power' };
    const aimP = { smart: 35, feral: 20 }[e.ai] || 0;
    if (roll(aimP)) {
      const P = derive(p), t = e.weapon.type;
      // 找出期望傷害最高的部位
      let best = null, bestV = -1;
      for (const l of LOCS) {
        const v = hitChance(e, p, 'aim', l.id) * Math.max(0.5, D.dmg * l.mult - P.prot(l.id)[t]);
        if (v > bestV) { bestV = v; best = l.id; }
      }
      return { type: 'aim', loc: best };
    }
    return { type: 'attack' };
  }

  doRound(pAct) {
    if (this.over) return;
    this.round++;
    this.say(`第 ${this.round} 回合`, 'round');
    const acts = [[this.p, pAct, this.e], [this.e, this.enemyAction(), this.p]];

    // 非攻擊行動在回合開始時生效
    for (const [f, act] of acts) {
      if (KIND[act.type]) continue;
      if (f.stunned) { this.stunSkip(f); continue; }
      this.stanceAction(f, act);
    }
    // 攻擊依先攻順序結算
    const attackers = acts.filter(([, act]) => KIND[act.type])
      .map(x => ({ x, ini: derive(x[0]).init - (x[0].injured.legs ? 4 : 0) + rnd(0, 6) }))
      .sort((a, b) => b.ini - a.ini).map(o => o.x);
    if (attackers.length === 2) this.say(`${attackers[0][0].name}搶先出手。`, 'dim');
    for (const [f, act, target] of attackers) {
      if (this.over) break;
      if (f.stunned) { this.stunSkip(f); continue; }
      this.attack(f, target, act.type, act.loc);
    }
    if (!this.over) this.endRound();
  }

  stunSkip(f) {
    f.stunned = false;
    this.say(`${f.name}眼前一黑，踉蹌著無法行動！`, 'bad');
  }

  stanceAction(f, act) {
    if (act.type === 'guard') {
      f.stance = 'guard';
      this.say(f.shield.block ? `${f.name}壓低重心，${f.shield.name}護在身前。` : `${f.name}擺出守勢，${f.weapon.name}橫在身前。`);
    } else if (act.type === 'rest') {
      f.stance = 'rest';
      this.say(`${f.name}後退半步，大口喘息。`);
    } else if (act.type === 'bandage' && f.bandages > 0) {
      f.bandages--; f.bleed = 0;
      this.say(`${f.name}撕下布條，草草紮住傷口。出血止住了（剩 ${f.bandages} 卷）。`, 'good');
    }
  }

  attack(a, d, kind, locId) {
    const A = derive(a), D = derive(d), ma = mods(a);
    const cost = attackCost(a, kind);
    const hit = hitChance(a, d, kind, locId);
    let exhausted = false;
    if (!a.traits.undead) {
      if (a.sta < cost) { exhausted = true; a.sta = 0; } else a.sta -= cost;
    }
    if (exhausted) this.say(`${a.name}已經力竭，這一擊軟弱無力。`, 'bad');
    if (kind === 'power') this.say(`${a.name}雙手握緊${a.weapon.name}，使盡全力揮出！`);
    if (kind === 'aim') this.say(`${a.name}瞄準${d.isPlayer ? '你' : d.name}的${locById(locId).name}。`);

    if (!roll(hit)) { this.say(fill(pick(T.miss), a, d) + `（命中率 ${hit}%）`, 'dim'); return; }

    const loc = kind === 'aim' ? locById(locId) : weightedLoc();
    // 格擋
    const md = mods(d);
    let block = D.block + (d.stance === 'guard' ? 20 : 0);
    if (md.tired) block /= 2;
    if (d.stunned) block = 0;
    let raw = A.dmg * rnd(0.8, 1.2) * KIND[kind].dmg * (exhausted ? 0.6 : 1) * ma.dmgMult;
    if (block > 0 && roll(block)) {
      this.say(fill(pick(T.block), a, d, loc), 'dim');
      if (!d.traits.undead) d.sta = Math.max(0, d.sta - raw * 0.4);
      this.fx(d, 'block');
      return;
    }

    const type = a.weapon.type;
    const crit = roll(A.crit + (kind === 'aim' ? 5 : 0));
    const rawLoc = raw * loc.mult;
    const prot = D.prot(loc.id)[type] * (crit ? 1 - a.weapon.critPen : 1);
    let dmg = rawLoc - prot;
    if (type === 'blunt') dmg = Math.max(dmg, rawLoc * 0.25); // 鈍擊的衝擊會穿透護甲
    dmg = Math.round(Math.max(0, dmg) * ((d.resist && d.resist[type]) || 1));

    if (dmg <= 0) {
      this.say(fill(pick(d.armor[loc.id] ? T.glance : T.hideGl), a, d, loc), 'dim');
      this.fx(d, 'block');
      return;
    }
    d.hp -= dmg;
    d.locDmg[loc.id] += dmg;
    let line = fill(pick(T[type]), a, d, loc);
    line += crit ? '，正中護甲縫隙！' : '。';
    line += ` ${severity(dmg, D.maxHP)}（-${dmg}）`;
    this.say(line, d.isPlayer ? 'hurt' : 'hit');
    if (d.resist && d.resist[type] < 1) this.say(type === 'pierce' ? '刺擊從骨縫間穿過，幾乎沒造成傷害。' : '刀刃卡在骨頭之間，效果有限。', 'dim');
    this.fx(d, 'hit', dmg);

    if (d.hp <= 0) return this.finish(d);
    this.wound(a, d, loc, dmg, type, kind);
  }

  wound(a, d, loc, dmg, type, kind) {
    const D = derive(d);
    if (!d.traits.undead) {
      if ((type === 'slash' && dmg >= 4 && roll(60)) || (type === 'pierce' && dmg >= 5 && roll(50))) {
        d.bleed = Math.min(5, d.bleed + 1);
        this.say(`鮮血從${poss(d)}的${loc.name}湧出。（出血 ${d.bleed}）`, d.isPlayer ? 'bad' : '');
      }
      let stun = 0;
      if (loc.id === 'head' && dmg >= 5) stun = 35 + (type === 'blunt' ? 35 : 0) + (kind === 'power' ? 15 : 0);
      if (loc.id === 'torso' && type === 'blunt' && kind === 'power' && dmg >= 12) stun = 25;
      if (stun && roll(stun)) {
        d.stunned = true;
        this.say(`${d.name}被打得頭暈目眩！`, d.isPlayer ? 'bad' : 'good');
      }
    }
    const thr = D.maxHP * (loc.id === 'torso' ? 0.35 : 0.22);
    if (loc.id !== 'head' && !d.injured[loc.id] && d.locDmg[loc.id] >= thr) {
      d.injured[loc.id] = true;
      const msg = {
        arms: `${poss(d)}的手臂受了重傷，握力大不如前。（命中 -12、傷害 -25%）`,
        legs: `${poss(d)}的腿受了重傷，步伐變得遲緩。（閃避 -60%、先攻 -4）`,
        torso: `${poss(d)}的肋骨斷了，每次呼吸都像刀割。（耐力回復 -40%）`,
      }[loc.id];
      this.say(msg, d.isPlayer ? 'bad' : 'good');
    }
  }

  endRound() {
    for (const f of [this.p, this.e]) {
      const D = derive(f), m = mods(f);
      if (f.bleed > 0) {
        f.hp -= f.bleed;
        this.fx(f, 'bleed', f.bleed);
        this.say(`${f.name}流血不止（-${f.bleed}）`, f.isPlayer ? 'bad' : 'dim');
        if (f.hp <= 0) return this.finish(f);
        let clot = 0;
        for (let i = 0; i < f.bleed; i++) if (roll(20)) clot++;
        f.bleed -= clot;
      }
      if (f.traits.regen && f.hp < D.maxHP) {
        f.hp = Math.min(D.maxHP, f.hp + f.traits.regen);
      }
      if (f.traits.undead) f.sta = D.maxSTA;
      else {
        let r = D.regen * m.regenMult;
        if (f.stance === 'guard') r *= 1.5;
        if (f.stance === 'rest') r = r * 2.5 + 5;
        f.sta = Math.min(D.maxSTA, f.sta + r);
      }
      f.stance = null;
    }
  }

  finish(dead) {
    dead.hp = 0;
    if (dead.isPlayer) {
      this.over = 'lose';
      this.say('你跪倒在冰冷的石板上。黑暗吞沒了最後一絲火光。', 'end');
    } else {
      this.over = 'win';
      this.say(`${dead.name}倒下了，再也沒有起來。你拄著${this.p.weapon.name}喘息，第 ${this.round} 回合，戰鬥結束。`, 'end');
    }
  }

  fx(f, kind, n = 0) { this.events.push({ who: f.isPlayer ? 'p' : 'e', kind, n }); }
}

function weightedLoc() {
  let r = Math.random() * LOCS.reduce((s, l) => s + l.w, 0);
  for (const l of LOCS) { if ((r -= l.w) < 0) return l; }
  return LOCS[1];
}

if (typeof module !== 'undefined') module.exports = { Combat, derive, makeFighter, mods, hitChance };
