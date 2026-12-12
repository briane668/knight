// 正面的縫合巨人：用好幾具屍體縫成的大傢伙，每塊皮膚顏色都不一樣，接縫處粗線歪七扭八。
// 臉上三隻眼睛，右手直接縫著一把敲肉錘
FRONT_MON.stitched = (() => {
  const { capsule: C, ellipse: E, poly: P } = PIX, { R, pat, vol } = FRONT;
  const A = ['#100c0a', '#221a16', '#382c24', '#4e4034', '#665446', '#7e6a58', '#987e6a', '#b0947e'];
  const B = ['#0c0e0c', '#1a1e1a', '#2c322c', '#3e463e', '#525a50', '#686e62', '#7e8476'];
  const Cc = ['#140a0a', '#2a1414', '#422220', '#5a302c', '#74423a', '#8c564c', '#a46a5e'];
  const INK = '#080606', TH = '#1a0806', BL = '#4a0806';
  const seam = (d, pts) => { for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; d.line(x0, y0, x1, y1, TH); const n = Math.hypot(x1 - x0, y1 - y0) / 4 | 0; for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n; d.force(x - 1, y - 2, '#3a2a1a'); d.force(x + 1, y + 2, '#3a2a1a'); } } };
  return FRONT.human({
    H: 1.25, W: 1.55, scale: 0.92, geo: { crouch: 18 },
    head: G => {
      const [hx, hy] = G.head;
      return {
        box: [-30, hy - 30, 30, hy + 28], hurt: [hx, hy - 4, 9, true],
        layers: [
          { shape: E(hx, hy, 16, 19), ramp: A },
          { shape: P([[hx, hy - 19], [hx + 16, hy - 8], [hx + 16, hy + 10], [hx + 2, hy + 18]]), ramp: B },   // 半張臉是別人的
          { shape: E(hx, hy + 11, 8, 4), ramp: ['#050302', '#140606', '#260a08'], line: false },
        ],
        detail: d => {
          for (const [x, y] of [[-7, -2], [7, -2], [0, -11]]) { d.force(hx + x, hy + y, '#e0d8a0'); d.force(hx + x + 1, hy + y, INK); d.force(hx + x - 1, hy + y, '#e0d8a0'); } // 三隻眼
          seam(d, [[hx, hy - 19], [hx + 2, hy - 4], [hx + 1, hy + 18]]); seam(d, [[hx - 15, hy + 4], [hx - 4, hy + 6]]);
          for (let x = -6; x <= 6; x += 3) d.force(hx + x, hy + 10, '#b0a070');
        },
      };
    },
    torso: G => ({
      box: [-70, G.neck - 14, 70, G.hemY + 26], hurt: [0, G.chestY + 8, 13],
      layers: [
        { shape: vol(FRONT.union(E(0, G.sh(1)[1] + 6, 56, 16), P([[-52, G.sh(1)[1] + 4], [52, G.sh(1)[1] + 4], [36, G.waistY + 6], [-36, G.waistY + 6]])), 0, G.chestY + 4, 54, 40), ramp: A },
        { shape: P([[-44, G.chestY - 10], [0, G.chestY - 22], [-4, G.waistY + 4], [-40, G.waistY + 10]]), ramp: B },
        { shape: E(6, G.waistY + 6, 34, 24), ramp: Cc },
        { shape: vol(P([[-34, G.hemY - 6], [34, G.hemY - 6], [30, G.hemY + 22], [8, G.hemY + 14], [-10, G.hemY + 24], [-30, G.hemY + 16]]), 0, G.hemY + 4, 34, 20), ramp: R.leather },
      ],
      detail: d => {
        seam(d, [[-44, G.chestY - 10], [0, G.chestY - 22], [-4, G.waistY + 4], [-40, G.waistY + 10]]);
        seam(d, [[-30, G.waistY - 14], [30, G.waistY - 10], [40, G.waistY + 14]]);
        seam(d, [[20, G.sh(1)[1]], [26, G.chestY + 6]]);
        for (const [x, y] of [[-20, G.waistY + 6], [-18, G.waistY + 10], [24, G.chestY - 8]]) d.set(x, y, BL);
      },
    }),
    armR: { r: 1.5, mat: { upper: { ramp: B }, fore: { ramp: Cc }, hand: { ramp: Cc } },
      extra: { detail: (d, G, s) => { const el = G.el(s); seam(d, [[el[0] - 10, el[1]], [el[0] + 10, el[1] + 2]]); } } },
    armL: { r: 1.5, mat: { upper: { ramp: A }, fore: { ramp: A }, hand: { ramp: B } },
      extra: { detail: (d, G, s) => { const sh = G.sh(s); seam(d, [[sh[0] - 10, sh[1] + 8], [sh[0] + 10, sh[1] + 10]]); } } },
    leg: { r: 1.5, mat: { thigh: { ramp: Cc }, shin: { ramp: A }, foot: { ramp: B } },
      extra: { detail: (d, G, s) => { const k = G.knee(s); seam(d, [[k[0] - 12, k[1]], [k[0] + 12, k[1] + 2]]); } } },
    // 右手直接縫著敲肉錘：一根粗鐵柄插進手腕，錘頭朝上
    svgR: G => { const [x, y] = G.hand(-1); return PIX.blocks([[x - 3, y - 50, '#5a4a34', 2, 17], [x - 16, y - 70, '#5a5a56', 11, 7], [x - 16, y - 70, '#8a8a84', 11, 1], [x - 14, y - 50, '#3a3a36', 9, 1], [x - 4, y - 2, '#1a0806', 3, 1]]) + `<circle class="tip" cx="${x}" cy="${y - 60}" r=".1" fill="none"/><circle class="hilt" cx="${x}" cy="${y}" r=".1" fill="none"/>`; },
  });
})();
