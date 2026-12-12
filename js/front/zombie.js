// 正面的殭屍：發青發灰的死人，壽衣爛成一條一條，下巴掉下來合不起來，一隻眼睛已經爛掉了
FRONT_MON.zombie = (() => {
  const { capsule: C, ellipse: E, poly: P } = PIX, { R, pat, vol } = FRONT;
  const SK = ['#0a0b0e', '#15181d', '#21262c', '#2f363c', '#3f474c', '#535c5e', '#6a7370', '#848c86', '#a4a99e'];
  const SKD = ['#08090b', '#121418', '#1c2024', '#283034', '#363f43', '#475052', '#5a6462'];
  const SHROUD = ['#121008', '#26221a', '#3e382c', '#585040', '#746a56', '#90866e', '#aca288'];
  const ROT = ['#1a1408', '#3a2a10', '#5a4418'], INK = '#08090b', BONE = '#d4ccb2', BLOOD = '#3a0a06';
  return FRONT.human({
    H: 1, W: 0.95, scale: 1.08,
    head: G => {
      const [hx, hy] = G.head;
      return {
        box: [-30, hy - 30, 30, hy + 34], hurt: [hx, hy - 4, 9, true],
        layers: [
          { shape: E(hx, hy - 2, 15, 18), ramp: SK },
          { shape: E(hx, hy + 18, 11, 9), ramp: SKD },                                    // 掉下來的下巴
          { shape: E(hx, hy + 9, 8, 8), ramp: ['#050304', '#120606', '#220a08', '#341210'], line: false }, // 合不起來的嘴
          { shape: E(hx - 6, hy - 5, 4.5, 4), ramp: ['#050404', '#0e0a08', '#1a1210'], line: false }, // 爛掉的眼窩
          { shape: E(hx + 6, hy - 5, 4, 3.5), ramp: ['#7a7a6a', '#a8a894', '#cfcfba'], line: false },  // 混濁的眼珠
          { shape: E(hx + 15, hy - 2, 3, 6), ramp: SKD },                                   // 耳朵（另一邊被咬掉了）
        ],
        detail: d => {
          d.set(hx + 6, hy - 5, '#3a3a30');
          for (let x = -6; x <= 6; x += 2) d.force(hx + x, hy + 2, x % 4 ? BONE : '#8a8268');  // 上排牙
          for (let x = -4; x <= 4; x += 2) d.force(hx + x, hy + 15, BONE);                  // 下排牙
          for (const [x, y] of [[-10, 4], [-12, 8], [8, -14], [10, 6]]) d.set(hx + x, hy + y, ROT[1]);
          d.line(hx - 14, hy + 2, hx - 10, hy + 12, BONE);                                    // 臉頰爛穿，看得到牙床
          for (const x of [-10, -4, 3, 9]) d.line(hx + x, hy - 20, hx + x * 1.4, hy - 6, '#1c2024'); // 稀疏的頭髮
        },
      };
    },
    torso: G => ({
      box: [-46, G.neck - 12, 46, G.hemY + 26], hurt: [0, G.chestY + 8, 11],
      layers: [
        { shape: C(0, G.neck, 0, G.neck + 10, 6), ramp: SKD },
        { shape: vol(FRONT.union(E(0, G.chestY - 4, 30, 30), P([[-30, G.chestY - 8], [30, G.chestY - 8], [22, G.waistY + 8], [-22, G.waistY + 8]]), E(0, G.hemY, 25, 12)), 0, G.chestY + 6, 32, 42), ramp: SK },
        { shape: E(0, G.waistY + 6, 14, 10), ramp: SKD, line: false },
        // 壽衣：幾條斜斜的破布掛在身上
        { shape: vol(P([[-30, G.chestY - 26], [-18, G.chestY - 30], [24, G.waistY + 10], [14, G.waistY + 18]]), 0, G.chestY, 30, 34), ramp: SHROUD, pattern: pat.folds },
        { shape: vol(P([[-26, G.hemY - 12], [26, G.hemY - 12], [24, G.hemY + 20], [10, G.hemY + 12], [0, G.hemY + 24], [-12, G.hemY + 14], [-24, G.hemY + 22]]), 0, G.hemY, 28, 20), ramp: SHROUD, pattern: pat.folds },
      ],
      detail: d => {
        // 肚子破了一個洞，看得到肋骨
        for (let k = 0; k < 3; k++) { const y = G.waistY - 6 + k * 5; d.line(-18, y, -6, y + 2, BONE); d.line(-18, y + 2, -6, y + 4, BLOOD); }
        for (const [x, y] of [[16, G.chestY - 14], [20, G.chestY + 4], [-8, G.chestY - 20]]) { d.set(x, y, ROT[1]); d.set(x + 2, y, ROT[2]); }
        d.line(0, G.chestY - 26, 0, G.chestY + 10, '#283034');
      },
    }),
    arm: {
      mat: { upper: { ramp: SK }, fore: { ramp: SKD }, hand: { ramp: SK } },
      extra: {
        layers: (G, s) => { const el = G.el(s), wr = G.wr(s); return [{ shape: C(el[0], el[1] + 14, wr[0], wr[1] - 12, 8, 7), ramp: SHROUD, pattern: pat.folds }]; }, // 手上纏的布條
        detail: (d, G, s) => { const hd = G.hand(s); for (let k = -1; k <= 1; k++) d.line(hd[0] + k * 4, hd[1] + 6, hd[0] + k * 5, hd[1] + 16, '#535c5e', d.force); },
      },
    },
    leg: {
      mat: { thigh: { ramp: SHROUD, pattern: pat.folds }, shin: { ramp: SKD }, foot: { ramp: SK } },
    },
  });
})();
