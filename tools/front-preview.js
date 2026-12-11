// 正面視角預覽：把指定的怪物（和騎士背影）畫進戰鬥場景，存成截圖
// 用法：node tools/front-preview.js ghoul [輸出路徑] [states JSON] [zoom]
// 環境變數 EQ 可以指定騎士的裝備（JSON）
// zoom：只截怪物（或 knight：只截騎士），放大兩倍看細節
const { chromium } = require('playwright');
const path = require('path');
const id = process.argv[2] || 'ghoul', out = process.argv[3] || `/tmp/front-${id}.png`, st = JSON.parse(process.argv[4] || '{}');
(async () => {
  const zoom = process.argv[5];
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage({ viewport: { width: 1280, height: 544 }, deviceScaleFactor: zoom ? 2 : 1 });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  const html = await p.evaluate(([id, st, EQ]) => {
    const eq = EQ || { weapon: 'longsword', shield: 'none', head: 'coif', under: 'gambeson', torso: 'hauberk', coat: 'surcoat', arms: 'leather', legs: 'chausses' };
    return ART.sceneFront(eq, id, {}, st, [], {}, { p: {}, e: {} }, 'crypt', undefined, 800);
  }, [id, st, process.env.EQ ? JSON.parse(process.env.EQ) : null]);
  await p.setContent(`<body style="margin:0;background:#000"><div style="width:1280px;height:544px">${html.replace('<svg', '<svg style="width:100%;height:100%"')}</div></body>`);
  await p.screenshot({ path: out, clip: zoom === 'knight' ? { x: 100, y: 100, width: 460, height: 444 } : zoom ? { x: 640, y: 40, width: 400, height: 460 } : undefined });
  console.log(out, errs.length ? errs : '');
  await b.close();
})();
