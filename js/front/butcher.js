// 正面的屠夫：高大肥壯，頭上套著沾血的麻布袋，只挖了兩個洞。皮圍裙上全是乾掉的血，
// 右手剁肉刀高高舉著，左手腕裝著掛肉的鐵鉤
FRONT_MON.butcher = (() => {
  const { capsule: C, ellipse: E, poly: P } = PIX, { R, pat, vol } = FRONT;
  const FL = ['#120a08', '#24140f', '#3a2018', '#523024', '#6c4232', '#885642', '#a26c56', '#ba8470', '#d29e8a'];
  const SACK = ['#14100a', '#2a2216', '#423624', '#5c4c34', '#766446', '#8e7c5a', '#a6946e'];
  const APRON = ['#0e0a08', '#1e1610', '#30241a', '#443426', '#584632', '#6c583e'];
  const BL = ['#1a0202', '#3a0606', '#5a0c0a', '#7a1410'], INK = '#0a0605';
  return FRONT.human({
    H: 1.18, W: 1.5, scale: 0.95, geo: { crouch: 16 },
    head: G => {
      const [hx, hy] = G.head;
      return {
        box: [-34, hy - 34, 34, hy + 30], hurt: [hx, hy - 4, 10, true],
        layers: [
          { shape: vol(E(hx, hy - 2, 19, 22), hx, hy, 19, 22), ramp: SACK, pattern: pat.strips },
          { shape: P([[hx - 18, hy + 12], [hx + 18, hy + 12], [hx + 22, hy + 24], [hx - 22, hy + 24]]), ramp: SACK },   // 綁在脖子的袋口
          { shape: E(hx - 7, hy - 4, 4, 3.5), ramp: ['#000', '#080404', '#140808'], line: false },
          { shape: E(hx + 7, hy - 4, 4, 3.5), ramp: ['#000', '#080404', '#140808'], line: false },
        ],
        detail: d => {
          for (const s of [-1, 1]) d.force(hx + 7 * s, hy - 4, '#c8b040');                           // 洞裡的眼睛
          d.line(hx - 20, hy + 14, hx + 20, hy + 14, '#1a120a');                                     // 繩子
          for (const [x, y] of [[-8, 6], [-6, 8], [4, 10], [10, -12], [12, -10], [-14, -6]]) d.set(hx + x, hy + y, BL[2]);
          d.line(hx - 6, hy + 4, hx - 8, hy + 12, BL[1]);
        },
      };
    },
    torso: G => ({
      box: [-66, G.neck - 14, 66, G.hemY + 40], hurt: [0, G.chestY + 10, 13],
      layers: [
        { shape: vol(FRONT.union(E(0, G.sh(1)[1] + 6, 52, 16), P([[-48, G.sh(1)[1] + 4], [48, G.sh(1)[1] + 4], [40, G.waistY], [-40, G.waistY]]), E(0, G.waistY + 12, 44, 34)), 0, G.waistY, 50, 56), ramp: FL, bias: 0.04 }, // 寬肩連大肚子
        { shape: vol(P([[-32, G.chestY - 6], [32, G.chestY - 6], [42, G.hemY + 36], [-42, G.hemY + 36]]), 0, G.waistY + 10, 44, 60), ramp: APRON, pattern: pat.folds },
      ],
      detail: d => {
        for (const s of [-1, 1]) d.line(30 * s, G.chestY - 6, 22 * s, G.sh(1)[1] - 2, '#1a1410');          // 圍裙帶
        for (let k = 0; k < 26; k++) { const x = ((k * 37) % 70) - 35, y = G.chestY + ((k * 53) % 90); d.set(x, y, BL[k % 3]); if (k % 4 === 0) d.line(x, y, x + 1, y + 8, BL[1]); } // 血漬往下流
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) d.set(14 * s + k * s, G.chestY - 16 + k * 3, FL[3]); // 胸毛
      },
    }),
    armR: { r: 1.35, mat: { upper: { ramp: FL }, fore: { ramp: FL }, hand: { ramp: FL } },
      extra: { detail: (d, G, s) => { const el = G.el(s); d.set(el[0], el[1] + 6, BL[2]); d.set(el[0] + 3, el[1] + 10, BL[1]); } } },
    armL: { r: 1.35, mat: { upper: { ramp: FL }, fore: { ramp: APRON }, hand: { ramp: FL } } },
    leg: { r: 1.4, mat: { thigh: { ramp: APRON }, shin: { ramp: APRON }, foot: { ramp: R.leather } } },
    weaponR: { key: 'cleaver', rot: 35, sc: 0.75, dx: 8, dy: -4 },
    // 左腕的掛肉鉤
    svgL: G => { const [x, y] = G.hand(1); return PIX.blocks([[x + 6, y - 2, '#6a6a66', 1, 4], [x + 8, y + 8, '#8a8a84', 1, 4], [x + 10, y + 18, '#8a8a84', 1, 2], [x + 4, y + 22, '#9a9a94', 2, 1], [x + 3, y + 18, '#9a9a94', 1, 2]]); },
  });
})();
