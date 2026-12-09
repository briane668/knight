// 整局模擬：在專案根目錄執行 node tools/run-sim.js
// 用跟 balance-sim 相同的「會算期望值」打法，房間選擇用簡單的規則。
const fs = require('fs');
const src = fs.readFileSync('tools/balance-sim.js', 'utf8');
const skilledSrc = src.slice(src.indexOf('const skilled'), src.indexOf('const B = DEFAULT_BUILD'));
eval(fs.readFileSync('js/data.js', 'utf8') + fs.readFileSync('js/engine.js', 'utf8').replace(/if \(typeof module[\s\S]*$/, '') +
  fs.readFileSync('js/run.js', 'utf8').replace(/if \(typeof module[\s\S]*$/, '') + skilledSrc + `
// 背包裡比身上好的護甲都穿上；屬性點輪流加體質、力量、技巧
function tidy(run) {
  for (let i = run.bag.length - 1; i >= 0; i--) { const it = run.bag[i]; if (it.kind === 'armor' && TIERS[it.slot].indexOf(it.id) > TIERS[it.slot].indexOf(run.eq[it.slot]) && !(it.slot === 'shield' && WEAPONS[run.eq.weapon].hands === 2)) equip(run, i); }
  run.bag = run.bag.filter(it => it.kind === 'armor' && TIERS[it.slot].indexOf(it.id) > TIERS[it.slot].indexOf(run.eq[it.slot]));
  const order = ['con', 'str', 'skl', 'agi'];
  for (let k = 0; run.points > 0; k++) raise(run, order[k % order.length]);
}
function playRun(build) {
  const run = newRun(build);
  for (let r = 0; r < RUN_ROWS; r++) {
    const { f, d } = runStats(run);
    const hpR = (run.hp ?? d.maxHP) / d.maxHP;
    if (run.potions && hpR < 0.5) { run.potions--; heal(run, Math.round(d.maxHP * 0.4)); }
    const row = run.map[r];
    const pref = t => ({ camp: hpR < 0.6 || fractures(run).length ? 5 : 1, shop: run.gold >= 30 ? 3 : 0, event: 2, fight: hpR > 0.6 ? 3 : 1, elite: hpR > 0.8 ? 4 : 0, boss: 9 })[t];
    const node = row.slice().sort((a, b) => pref(b.type) - pref(a.type))[0];
    run.row = r;
    if (['fight', 'elite', 'boss'].includes(node.type)) {
      const id = node.type === 'boss' ? 'butcher' : 'ghoul';
      const mon = makeMonster(id, r, node.type === 'elite' ? 2 : node.type === 'boss' ? 0 : (Math.random() < 0.6 ? 1 : 0));
      const c = new Combat({ attrs: run.attrs, eq: run.eq }, id, mon, run); let g = 0;
      while (!c.over && g++ < 200) c.grab ? c.doGrab('cut') : c.doRound(skilled(c));
      if (c.over !== 'win') return { dead: r, run };
      absorbFight(run, c); gainXP(run, XP_FOR[node.type]);
      if (node.type === 'boss') return { win: true, run };
      run.gold += (node.type === 'elite' ? 22 : 8) + Math.floor(Math.random() * 10);
      const offers = lootOffers(run, node.type === 'elite');
      const o = offers.find(o => o.kind === 'armor') || offers.find(o => o.kind === 'relic') || offers.find(o => o.kind === 'supply') || offers[0];
      if (o.kind !== 'weapon') take(run, o);
      tidy(run);
    } else if (node.type === 'camp') {
      if (fractures(run).length && hpR > 0.4) { run.parts = {}; heal(run, Math.round(d.maxHP * 0.2)); } else { heal(run, Math.round(d.maxHP * 0.5)); calm(run, 15); }
    } else if (node.type === 'event') {
      const ev = pick(EVENTS); const ch = ev.choices.filter(c => !c.ok || c.ok(run)); pick(ch).go(run); tidy(run);
    } else if (node.type === 'shop') {
      for (const o of shopStock(run)) if (run.gold >= o.price && o.kind !== 'weapon') { run.gold -= o.price; if (o.kind === 'setbone') run.parts = {}; else take(run, o); }
      tidy(run);
    }
  }
}
const N = 2000;
const builds = { '長劍（預設屬性）': DEFAULT_BUILD, '釘頭錘': { attrs: DEFAULT_BUILD.attrs, eq: { weapon: 'mace' } }, '雙手巨劍 力13': { attrs: { str: 13, con: 11, agi: 8, skl: 10, wil: 8 }, eq: { weapon: 'greatsword' } } };
for (const [n, b] of Object.entries(builds)) {
  let w = 0; const dead = Array(RUN_ROWS).fill(0);
  for (let i = 0; i < N; i++) { const r = playRun(b); if (r.win) w++; else dead[r.dead]++; }
  console.log(n.padEnd(14), '通關', (w / N * 100).toFixed(0) + '%', ' 死在第幾間:', dead.map((x, i) => (i + 1) + ':' + (x / N * 100).toFixed(0) + '%').join(' '));
}
`);
