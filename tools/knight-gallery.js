// 騎士背影圖鑑：把某一個欄位的每一件護甲都畫成背影排在一起，存成截圖
// 用法：node tools/knight-gallery.js head [輸出路徑]（欄位：head、torso、arms、coat、shield、under、legs）
const { chromium } = require('playwright');
const path = require('path');
const slot = process.argv[2] || 'head', out = process.argv[3] || `/tmp/knight-${slot}.png`;
(async () => {
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  const html = await p.evaluate(slot => {
    const base = { weapon: 'longsword', shield: 'none', head: 'coif', under: 'gambeson', torso: 'none', coat: 'none', arms: 'none', legs: 'none' };
    const ids = Object.keys(slot === 'shield' ? SHIELDS : ARMOR[slot]);
    return ids.map(id => {
      const eq = { ...base, [slot]: id };
      if (slot === 'arms' || slot === 'legs') eq.torso = 'hauberk';
      const k = FRONT.knight(eq);
      const g = k.order.map(n => `<g>${k.parts[n].svg}</g>`).join('');
      const vb = slot === 'head' ? '-45 -230 90 80' : '-110 -230 200 200';
      return `<div style="display:inline-block;margin:4px;text-align:center;color:#ccc;font:12px sans-serif"><svg viewBox="${vb}" width="${slot === 'head' ? 150 : 200}" height="${slot === 'head' ? 133 : 200}" style="background:#1a1714">${g}</svg><br>${id}</div>`;
    }).join('');
  }, slot);
  await p.setContent(`<body style="margin:0;background:#000">${html}</body>`);
  await p.screenshot({ path: out, fullPage: true });
  console.log(out, errs.length ? errs : '');
  await b.close();
})();
