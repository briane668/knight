// 正面的敲鐘人：駝背的巨人，背上的肉瘤高過頭頂，頭用破布一圈圈纏住，只露出一張咧開的嘴。
// 兩手抓著從鐘裡拔下來的鐘錘
FRONT_MON.ringer = (() => {
  const { capsule: C, ellipse: E, poly: P } = PIX, { R, pat, vol } = FRONT;
  const FL = ['#120c0a', '#22160f', '#342218', '#483022', '#5e402e', '#76523c', '#8e664c', '#a87c60'];
  const WRAP = ['#100e0a', '#222018', '#363228', '#4c4638', '#625a4a', '#7a705c', '#92876e'];
  const INK = '#0a0705', BL = '#4a0a06';
  return FRONT.human({
    H: 1.05, W: 1.45, scale: 0.95, geo: { headY: -186, crouch: 20 },
    order: ['legR', 'legL', 'torso', 'head', 'armR', 'armL'],
    head: G => {
      const [hx, hy] = G.head;
      return {
        box: [-28, hy - 26, 28, hy + 26], hurt: [hx, hy - 4, 8, true],
        layers: [
          { shape: vol(E(hx, hy, 15, 17), hx, hy, 15, 17), ramp: WRAP, pattern: pat.strips },
          { shape: E(hx, hy + 9, 9, 5), ramp: ['#050302', '#160806', '#2a0c08'], line: false },
        ],
        detail: d => {
          for (let k = -2; k <= 2; k++) d.line(hx - 15, hy - 8 + k * 6, hx + 15, hy - 12 + k * 6, WRAP[1]);   // 一圈圈布條
          for (let x = -7; x <= 7; x += 2) { d.force(hx + x, hy + 6, '#c0b080'); d.force(hx + x + 1, hy + 12, '#a09060'); }
          d.force(hx + 5, hy - 3, '#d0d0b0'); d.force(hx + 5, hy - 2, INK);                                   // 布縫裡露出一隻眼
          d.set(hx - 8, hy + 2, BL); d.set(hx - 7, hy + 4, BL);
        },
      };
    },
    torso: G => ({
      box: [-62, G.top - 30, 62, G.hemY + 26], hurt: [0, G.chestY + 8, 12],
      layers: [
        { shape: vol(E(-6, G.sh(1)[1] - 22, 40, 34), -6, G.sh(1)[1] - 22, 40, 34), ramp: FL },         // 背上的肉瘤，從肩膀後面高高拱起
        { shape: vol(FRONT.union(E(0, G.sh(1)[1] + 6, 50, 16), P([[-46, G.sh(1)[1] + 4], [46, G.sh(1)[1] + 4], [32, G.waistY + 4], [-32, G.waistY + 4]]), E(0, G.waistY + 6, 32, 24)), 0, G.chestY + 6, 48, 44), ramp: FL },
        { shape: vol(P([[-34, G.hemY - 10], [34, G.hemY - 10], [30, G.hemY + 22], [10, G.hemY + 14], [-8, G.hemY + 24], [-30, G.hemY + 16]]), 0, G.hemY + 4, 34, 20), ramp: WRAP, pattern: pat.folds },
        { shape: P([[-36, G.hemY - 14], [36, G.hemY - 14], [36, G.hemY - 8], [-36, G.hemY - 8]]), ramp: R.leather },
      ],
      detail: d => {
        for (const [x, y, l] of [[-24, G.sh(1)[1] - 40, 10], [10, G.sh(1)[1] - 34, 8], [22, G.chestY, 12]]) d.line(x, y, x + l * 0.4, y + l, FL[2]);  // 肉瘤上的皺褶
        for (let k = 0; k < 6; k++) d.set(-30 + k * 10, G.sh(1)[1] - 48 + (k % 2) * 6, '#a87c60');
        d.line(-14, G.chestY - 10, -2, G.chestY + 20, '#2a160e'); d.line(12, G.chestY - 2, 24, G.waistY, '#2a160e'); // 鞭痕
        d.set(0, G.hemY - 11, '#b0a050');
      },
    }),
    arm: { r: 1.45, mat: { upper: { ramp: FL }, fore: { ramp: FL }, hand: { ramp: WRAP } } },
    leg: { r: 1.25, mat: { thigh: { ramp: WRAP }, shin: { ramp: FL }, foot: { ramp: FL } } },
    weaponR: { key: 'clapper', rot: 30, sc: 1.15 },
  });
})();
