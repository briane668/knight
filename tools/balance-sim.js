// 平衡模擬：在專案根目錄執行 node tools/balance-sim.js
const fs = require('fs');
eval(fs.readFileSync('js/data.js', 'utf8') + fs.readFileSync('js/engine.js', 'utf8').replace(/if \(typeof module[\s\S]*$/, '') + `
function sim(build, m, strat, n = 1500) {
  let w = 0, rounds = 0, sev = 0;
  for (let i = 0; i < n; i++) {
    const c = new Combat(build, m); let g = 0;
    while (!c.over && g++ < 200) c.grab ? c.doGrab('cut') : c.moment ? c.doMoment(c.moment.type === 'bind' ? 'knee' : c.moment.type === 'execute' ? c.execOptions()[0].id : 'finish') : c.doRound(strat(c));
    if (c.over === 'win') w++;
    rounds += c.round;
    sev += Object.values(c.e.parts).filter(p => p.state !== 'ok').length;
  }
  return (m + '        ').slice(0, 10) + ' 勝率 ' + (w / n * 100).toFixed(0).padStart(3) + '%  回合 ' + (rounds / n).toFixed(1) + '  廢掉部位 ' + (sev / n).toFixed(1);
}
// 只砍軀幹
const torso = c => ({ type: 'attack', part: 'torso' });
// 會算期望值：傷害 + 廢掉部位的價值
const skilled = c => {
  const p = c.p, e = c.e;
  if (p.bleed >= 3 && p.bandages) return { type: 'bandage' };
  if (p.sta < attackCost(p, 'attack')) return { type: mods(p).canBlock ? 'guard' : 'rest' };
  // 怪物蓄力：能打斷就砍出招的肢體，打不太到就閃身
  const it = c.takeIntent && c.takeIntent();
  if (it && it.type === 'power' && !e.stunned) {
    const lim = it.atk.part.filter(id => e.parts[id].state === 'ok').sort((x, y) => hitChance(p, e, 'attack', y) - hitChance(p, e, 'attack', x))[0];
    if (lim && hitChance(p, e, 'attack', lim) >= 65) return { type: 'attack', part: lim };
    return { type: 'evade' };
  }
  const wp = mods(p).weapon, P = derive(p, wp), E = derive(e);
  let best = { type: 'attack', part: 'torso' }, bv = -1;
  for (const k of ['attack', 'power']) for (const pt of PARTS) {
    const ep = e.parts[pt.id];
    if (ep.state === 'severed' || p.sta < attackCost(p, k)) continue;
    const h = hitChance(p, e, k, pt.id) / 100;
    let d = P.dmg * KIND[k].dmg * mods(p).dmgMult - E.prot(pt.id)[wp.type];
    if (wp.type === 'blunt') d = Math.max(d, P.dmg * KIND[k].dmg * 0.25);
    d = Math.max(0, d) * ((e.resist && e.resist[wp.type]) || 1);
    let v = d * pt.body;
    if (ep.max && ep.state === 'ok') {
      const usesIt = e.attacks.some(a => a.part.includes(pt.id));
      const worth = (pt.id === 'head' && ep.vital) ? 30 : usesIt ? 25 : pt.id.startsWith('leg') ? 12 : 4;
      v += Math.min(1, d / Math.max(1, ep.hp)) * worth;
    }
    v *= h; if (k === 'power') v *= 0.75;
    if (v > bv) { bv = v; best = { type: k, part: pt.id }; }
  }
  return best;
};
const B = DEFAULT_BUILD;
const builds = {
  '長劍＋鳶形盾＋全鎖甲（預設）': B,
  '釘頭錘＋鳶形盾＋諾曼鎖甲': { attrs: B.attrs, eq: { ...B.eq, weapon: 'mace', head: 'nasal', shield: 'kite' } },
  '長柄戰錘＋白甲': { attrs: { str: 14, con: 12, agi: 7, skl: 9, wil: 8 }, eq: { weapon: 'warhammer', shield: 'none', head: 'hounskull', under: 'doublet', torso: 'globose', coat: 'none', arms: 'earlyplate', legs: 'earlyplate' } },
  '穿甲短劍＋輕甲': { attrs: { str: 8, con: 10, agi: 14, skl: 12, wil: 6 }, eq: { weapon: 'rondel', shield: 'round', head: 'kettle', under: 'jack', torso: 'none', coat: 'none', arms: 'leather', legs: 'poleyns' } },
  '雙手巨劍＋鎖甲': { attrs: { str: 13, con: 11, agi: 8, skl: 10, wil: 8 }, eq: { ...B.eq, weapon: 'greatsword', shield: 'none' } },
};
console.log('== 只砍軀幹（預設配裝）');
for (const m of Object.keys(MONSTERS)) console.log(sim(B, m, torso));
for (const [bn, b] of Object.entries(builds)) {
  console.log('== ' + bn);
  for (const m of Object.keys(MONSTERS)) console.log(sim(b, m, skilled));
}
if (process.argv[2]) { const c = new Combat(builds[process.argv[3]] || B, process.argv[2]); while (!c.over) c.doRound(skilled(c)); console.log(c.log.map(l => l.t).join(String.fromCharCode(10))); }
`);
