// 圖片部位工具：把 AI 生的部位圖切開、去背，存成一個部位一張 PNG。
// 用法：node tools/img-parts.js 部位圖.png 輸出資料夾 [背景容差 0–255，預設 40]
//   1. 從圖的四邊往內把接近背景色（左上角那格）的像素去掉（洪水填充，所以身上的白色不會被挖掉）
//   2. 找出連在一起的區塊（太小的雜點丟掉），每塊存成 part1.png、part2.png……（由上到下、由左到右）
//   3. 另存 index.png：每塊標上編號，方便對照是哪個部位
// 之後把檔名改成 head／torso／armR／armL／legR／legL，在怪物檔的 img 填位置（見 js/front/human.js）
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
(async () => {
  const [src, out, tolArg] = process.argv.slice(2);
  if (!src || !out) { console.log('用法：node tools/img-parts.js 部位圖.png 輸出資料夾 [容差]'); process.exit(1); }
  fs.mkdirSync(out, { recursive: true });
  const b64 = 'data:image/' + (/\.webp$/i.test(src) ? 'webp' : /\.jpe?g$/i.test(src) ? 'jpeg' : 'png') + ';base64,' + fs.readFileSync(src).toString('base64'), tol = +(tolArg || 40);
  const br = await chromium.launch(), pg = await br.newPage();
  const res = await pg.evaluate(async ({ b64, tol }) => {
    const im = new Image(); im.src = b64; await im.decode();
    const W = im.width, H = im.height, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0);
    const D = cx.getImageData(0, 0, W, H), d = D.data;
    const bg = [d[0], d[1], d[2]], near = i => d[i + 3] < 20 || Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) < tol * 3;
    // 去背：從邊緣洪水填充
    const seen = new Uint8Array(W * H), st = [];
    for (let x = 0; x < W; x++) st.push(x, (H - 1) * W + x);
    for (let y = 0; y < H; y++) st.push(y * W, y * W + W - 1);
    while (st.length) { const p = st.pop(); if (seen[p] || !near(p * 4)) continue; seen[p] = 1; d[p * 4 + 3] = 0; const x = p % W, y = (p / W) | 0; if (x) st.push(p - 1); if (x < W - 1) st.push(p + 1); if (y) st.push(p - W); if (y < H - 1) st.push(p + W); }
    // 去背後邊緣半透明一點，少一圈白邊
    for (let p = 0; p < W * H; p++) if (d[p * 4 + 3] && near(p * 4)) d[p * 4 + 3] = 90;
    // 找區塊
    const lab = new Int32Array(W * H), blobs = [];
    for (let p0 = 0; p0 < W * H; p0++) {
      if (lab[p0] || d[p0 * 4 + 3] < 100) continue;
      const id = blobs.length + 1, q = [p0]; let n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0; lab[p0] = id;
      while (q.length) { const p = q.pop(), x = p % W, y = (p / W) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (const nb of [x ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y ? p - W : -1, y < H - 1 ? p + W : -1]) if (nb >= 0 && !lab[nb] && d[nb * 4 + 3] >= 100) { lab[nb] = id; q.push(nb); } }
      blobs.push({ id, n, x0, y0, x1, y1 });
    }
    const big = blobs.filter(b => b.n > W * H * 0.004).sort((a, b) => (Math.abs(a.y0 - b.y0) > H * 0.08 ? a.y0 - b.y0 : a.x0 - b.x0));
    cx.putImageData(D, 0, 0);
    const parts = big.map((b, k) => {
      const pad = 2, w = b.x1 - b.x0 + 1 + pad * 2, h = b.y1 - b.y0 + 1 + pad * 2, c2 = document.createElement('canvas'); c2.width = w; c2.height = h;
      const g = c2.getContext('2d'), I = g.createImageData(w, h);
      for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) { const p = y * W + x; if (lab[p] && lab[p] !== b.id && d[p * 4 + 3] >= 100) continue; const o = ((y - b.y0 + pad) * w + (x - b.x0 + pad)) * 4; I.data.set(d.subarray(p * 4, p * 4 + 4), o); }
      g.putImageData(I, 0, 0);
      return { k: k + 1, x: b.x0, y: b.y0, w, h, png: c2.toDataURL().split(',')[1] };
    });
    // 編號總覽
    const c3 = document.createElement('canvas'); c3.width = W; c3.height = H; const g3 = c3.getContext('2d');
    g3.fillStyle = '#556'; g3.fillRect(0, 0, W, H); g3.drawImage(cv, 0, 0);
    g3.font = `bold ${Math.max(24, W / 30) | 0}px sans-serif`; g3.lineWidth = 4;
    for (const p of parts) { g3.strokeStyle = '#f33'; g3.strokeRect(p.x, p.y, p.w, p.h); g3.fillStyle = '#ff0'; g3.fillText(p.k, p.x + 6, p.y + 34); }
    return { W, H, parts, index: c3.toDataURL().split(',')[1] };
  }, { b64, tol });
  for (const p of res.parts) { fs.writeFileSync(path.join(out, `part${p.k}.png`), Buffer.from(p.png, 'base64')); console.log(`part${p.k}.png  位置 ${p.x},${p.y}  大小 ${p.w}×${p.h}`); }
  fs.writeFileSync(path.join(out, 'index.png'), Buffer.from(res.index, 'base64'));
  console.log(`原圖 ${res.W}×${res.H}，切出 ${res.parts.length} 塊；編號總覽在 index.png`);
  await br.close();
})();
