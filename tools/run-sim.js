// 整局模擬：在專案根目錄執行 node tools/run-sim.js
// 用跟 balance-sim 相同的「會算期望值」打法，房間選擇用簡單的規則。
const fs = require('fs');
const src = fs.readFileSync('tools/balance-sim.js', 'utf8');
const skilledSrc = src.slice(src.indexOf('const skilled'), src.indexOf('const B = DEFAULT_BUILD'));
eval(fs.readFileSync('js/data.js', 'utf8') + fs.readFileSync('js/engine.js', 'utf8').replace(/if \(typeof module[\s\S]*$/, '') +
  fs.readFileSync('js/run.js', 'utf8').replace(/if \(typeof module[\s\S]*$/, '') + skilledSrc + `
// 屬性點輪流加體質、力量、技巧（地牢裡撿不到裝備，背包不用整理）
function tidy(run) {
  const order = ['con', 'str', 'skl', 'agi'];
  for (let k = 0; run.points > 0; k++) raise(run, order[k % order.length]);
}
function playRun(build) {
  const run = newRun(newHero(build), REGION);
  for (let r = 0; r < RUN_ROWS; r++) {
    const { f, d } = runStats(run);
    const hpR = (run.hp ?? d.maxHP) / d.maxHP;
    if (run.potions && hpR < 0.5) { run.potions--; heal(run, Math.round(d.maxHP * 0.4)); }
    const row = run.map[r];
    const pref = t => ({ camp: hpR < 0.6 || fractures(run).length ? 5 : 1, shop: run.gold >= 30 ? 3 : 0, event: 2, trap: 1, chest: 2, shrine: 2, fight: hpR > 0.6 ? 3 : 1, elite: hpR > 0.8 ? 4 : 0, boss: 9 })[t];
    const node = row.slice().sort((a, b) => pref(b.type) - pref(a.type))[0];
    run.row = r;
    if (['fight', 'elite', 'boss'].includes(node.type)) {
      const mon = runMonster(run, node), id = mon.id;
      const c = new Combat({ attrs: run.attrs, eq: run.eq }, id, mon, run); let g = 0;
      while (!c.over && g++ < 200) c.grab ? c.doGrab('cut') : c.moment ? c.doMoment(c.moment.type === 'bind' ? 'knee' : c.moment.type === 'execute' ? c.execOptions()[0].id : 'finish') : c.doRound(skilled(c));
      if (c.over !== 'win') return { dead: r, run };
      absorbFight(run, c); gainXP(run, XP_FOR[node.type]);
      if (node.type === 'boss') return { win: true, run };
      run.gold += Math.round(fightGold(run, node.type === 'elite') * ((ARENAS[node.arena] || {}).gold || 1));
      tidy(run);
    } else if (node.type === 'camp') {
      if (fractures(run).length && hpR > 0.4) { run.parts = {}; heal(run, Math.round(d.maxHP * 0.2)); } else { heal(run, Math.round(d.maxHP * 0.5)); calm(run, 15); }
    } else if (['event', 'trap', 'chest', 'shrine'].includes(node.type)) {
      const ev = pickEvent(run, node.type); const ch = ev.choices.filter(c => !c.ok || c.ok(run)); pick(ch).go(run); tidy(run);
    } else if (node.type === 'shop') {
      for (const o of shopStock(run)) if (run.gold >= o.price && o.kind !== 'weapon') { run.gold -= o.price; if (o.kind === 'setbone') run.parts = {}; else take(run, o); }
      tidy(run);
    }
  }
}
const REGION = process.argv[2] || 'crypt';
const N = process.argv[3] ? 500 : 2000;
let builds = { '長劍（預設屬性）': DEFAULT_BUILD, '釘頭錘': { attrs: DEFAULT_BUILD.attrs, eq: { weapon: 'mace' } }, '雙手巨劍 力13': { attrs: { str: 13, con: 11, agi: 8, skl: 10, wil: 8 }, eq: { weapon: 'greatsword' } } };
// node tools/run-sim.js crypt swords：每把劍配上適合的屬性（總點數相同）
// node tools/run-sim.js crypt hafted [axe|blunt|pole]：斧、錘、長柄（力量型屬性）
if (process.argv[3] === 'hafted') {
  builds = {};
  for (const k in WEAPONS) if (WEAPONS[k].fam && (process.argv[4] ? WEAPONS[k].fam === process.argv[4] : true)) builds[WEAPONS[k].name + '（' + WEAPONS[k].fam + WEAPONS[k].grade + '）'] = { attrs: { str: 14, con: 12, agi: 7, skl: 10, wil: 7 }, eq: { weapon: k } };
}
if (process.argv[3] === 'swords') {
  const AT = { bal: DEFAULT_BUILD.attrs, str: { str: 14, con: 12, agi: 7, skl: 10, wil: 7 }, agi: { str: 8, con: 10, agi: 15, skl: 11, wil: 6 } };
  builds = {};
  for (const k in WEAPONS) if (WEAPONS[k].blade) builds[WEAPONS[k].name + '（' + WEAPONS[k].blade + WEAPONS[k].grade + '）'] = { attrs: AT[WEAPONS[k].blade], eq: { weapon: k } };
}
// node tools/run-sim.js crypt bosses：只打首領，比較同一區每隻首領的難度（滿血、加了 6 點屬性的預設騎士）
if (process.argv[3] === 'bosses') {
  const R = REGIONS[REGION], list = [R.boss, ...(R.alts || [])];
  list.forEach((B, ix) => {
    let w = 0, hp = 0;
    for (let i = 0; i < 1000; i++) {
      const run = newRun(newHero(DEFAULT_BUILD), REGION); run.bossIx = ix; run.points = 6; tidy(run); run.row = RUN_ROWS - 1;
      const mon = runMonster(run, { type: 'boss' }), c = new Combat({ attrs: run.attrs, eq: run.eq }, mon.id, mon, run); let g = 0;
      while (!c.over && g++ < 200) c.grab ? c.doGrab('cut') : c.moment ? c.doMoment(c.moment.type === 'bind' ? 'knee' : c.moment.type === 'execute' ? c.execOptions()[0].id : 'finish') : c.doRound(skilled(c));
      if (c.over === 'win') { w++; hp += c.p.hp / derive(c.p).maxHP; }
    }
    console.log(B.name.padEnd(8), '勝率', (w / 10).toFixed(0) + '%', ' 贏時剩血', (w ? hp / w * 100 : 0).toFixed(0) + '%');
  });
  builds = {};
}
for (const [n, b] of Object.entries(builds)) {
  let w = 0; const dead = Array(RUN_ROWS).fill(0);
  for (let i = 0; i < N; i++) { const r = playRun(b); if (r.win) w++; else dead[r.dead]++; }
  console.log(n.padEnd(14), '通關', (w / N * 100).toFixed(0) + '%', ' 死在第幾間:', dead.map((x, i) => (i + 1) + ':' + (x / N * 100).toFixed(0) + '%').join(' '));
}
`);
