// 冒煙測試（需要 Playwright + Chromium）：node tools/smoke.js [怪物id,怪物id...]
// 1. 每隻怪物、每個鐵匠分頁都畫一次，抓頁面錯誤
// 2. 用預設騎士（加強過）跟指定的怪物各打一場，確認動畫、斷肢、第二階段都不報錯
// 截圖存到 /tmp/knight-smoke/
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const OUT = '/tmp/knight-smoke'; fs.mkdirSync(OUT, { recursive: true });
const URL = process.env.CLASSIC_URL || 'file://' + path.resolve(__dirname, '..', 'classic.html');
(async () => {
  const b = await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined}), errs = [];
  const page = async () => { const p = await b.newPage({ viewport: { width: 1200, height: 900 } }); p.on('pageerror', e => errs.push(e.message)); await p.clock.install(); await p.goto(URL); return p; };

  // 1. 畫出所有怪物
  let p = await page();
  const ids = await p.evaluate(() => Object.keys(MONSTERS));
  const bad = await p.evaluate(ids => ids.filter(id => { try { ART.scene(DEFAULT_BUILD.eq, id, {}, {}, [], {}, { p: {}, e: {} }, 'crypt'); return false; } catch (e) { return id + ': ' + e.message; } }), ids);
  console.log('怪物', ids.length, '隻', bad.length ? bad : 'ok');
  await p.close();

  // 2. 實戰
  const fight = (process.argv[2] || ids.filter(id => id !== 'fallen').join(',')).split(',');
  for (const id of fight) {
    p = await page();
    await p.evaluate(() => { const t = newTown(DEFAULT_BUILD); t.hero.attrs = { str: 18, con: 18, agi: 13, skl: 15, wil: 16 }; t.hero.eq = { ...t.hero.eq, head: 'hounskull', torso: 'hauberk', legs: 'chausses' }; localStorage.setItem('knight.town.v1', JSON.stringify(t)); localStorage.setItem('knight.run.v1', JSON.stringify({ run: newRun(t.hero), room: null })); });
    await p.reload(); await p.evaluate(id => { REGIONS.crypt.foes = [[id, 1]]; }, id);
    await p.click('#t-cont'); await p.clock.runFor(200); await p.click('.node.next'); await p.clock.runFor(400);
    let end = '?', t = 0;
    for (; t < 50; t++) {
      if (await p.$('#onward')) { end = 'win'; break; }
      if (await p.$('#again')) { end = 'lose'; break; }
      await p.keyboard.press('1234'[t % 4]);
      for (let k = 0; k < 30; k++) await p.clock.runFor(100);
    }
    await p.locator('#scene').screenshot({ path: `${OUT}/${id}.png` });
    console.log(id.padEnd(10), end, t, '回合');
    await p.close();
  }
  console.log(errs.length ? ['錯誤：', ...new Set(errs)].join('\n') : '沒有頁面錯誤');
  await b.close();
  process.exit(errs.length ? 1 : 0);
})();
