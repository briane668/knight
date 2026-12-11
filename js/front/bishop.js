// 正面的主教：白袍金邊、高高的主教冠。眼睛被金線縫死，臉從額頭裂開一道縫，縫裡在發光。
// 雙手握著主教權杖斜擋在身前
FRONT_MON.bishop = (() => {
  const { capsule: C, ellipse: E, poly: P } = PIX, { R, pat, vol } = FRONT;
  const ROBE = ['#2a2620', '#4a443a', '#6a6456', '#8a8472', '#a8a28e', '#c4beaa', '#dcd6c2'];
  const SKN = ['#2a201c', '#4a3a32', '#6a564a', '#8a7262', '#a68c7a', '#bea490'];
  const INK = '#0a0806', GLOW = '#f0d870';
  return FRONT.human({
    H: 1.15, W: 1.2, scale: 0.95, geo: { hemY: -18, crouch: 8 },
    head: G => {
      const [hx, hy] = G.head;
      return {
        box: [-30, hy - 62, 30, hy + 26], hurt: [hx, hy, 9],
        layers: [
          { shape: E(hx, hy, 14, 17), ramp: SKN },
          { shape: vol(P([[hx - 16, hy - 10], [hx + 16, hy - 10], [hx + 10, hy - 50], [hx, hy - 58], [hx - 10, hy - 50]]), hx, hy - 30, 16, 28), ramp: ROBE },  // 主教冠
          { shape: P([[hx - 16, hy - 14], [hx + 16, hy - 14], [hx + 16, hy - 9], [hx - 16, hy - 9]]), ramp: R.gold },
        ],
        detail: d => {
          d.line(hx, hy - 54, hx, hy - 14, '#c8a030'); d.line(hx - 6, hy - 36, hx + 6, hy - 36, '#c8a030');   // 冠上的金十字
          for (const s of [-1, 1]) { d.line(hx + 3 * s, hy - 3, hx + 9 * s, hy - 3, INK); for (let k = 0; k < 3; k++) d.force(hx + (4 + k * 2) * s, hy - 2 + (k % 2 ? -2 : 2), '#d0a030'); } // 金線縫眼
          d.line(hx, hy - 8, hx - 1, hy + 2, INK); d.line(hx - 1, hy + 2, hx + 1, hy + 9, INK);                 // 裂開的縫
          d.force(hx, hy - 6, GLOW); d.force(hx - 1, hy + 1, GLOW); d.force(hx, hy + 5, GLOW);
          d.line(hx - 4, hy + 11, hx + 4, hy + 11, '#3a2018');
        },
      };
    },
    torso: G => ({
      box: [-58, G.neck - 10, 58, -8], hurt: [0, G.chestY + 8, 12],
      layers: [
        { shape: vol(P([[-34, G.sh(1)[1] - 4], [34, G.sh(1)[1] - 4], [42, G.waistY], [52, -12], [-52, -12], [-42, G.waistY]]), 0, -100, 54, 100), ramp: ROBE, pattern: pat.folds },
        { shape: P([[-8, G.sh(1)[1]], [8, G.sh(1)[1]], [10, -12], [-10, -12]]), ramp: R.gold },                       // 金色聖帶
        { shape: E(0, G.sh(1)[1] + 6, 36, 12), ramp: R.red },                                                       // 紅披肩
      ],
      detail: d => {
        for (let y = G.chestY; y < -20; y += 14) { d.line(-4, y, 4, y, '#7a5010'); d.line(0, y - 4, 0, y + 4, '#7a5010'); }
        for (let x = -50; x <= 50; x += 3) d.set(x, -14, '#c8a030');
        for (const [x, y] of [[-24, -60], [-22, -52], [28, -70]]) d.set(x, y, '#5a0c0a');                       // 白袍上的血點
      },
    }),
    arm: { r: 1.1, mat: { upper: { ramp: ROBE, pattern: pat.folds }, fore: { ramp: ROBE }, hand: { ramp: ['#2a2620', '#6a5e3a', '#a89050', '#d0b870'] } } }, // 金手套
    leg: { mat: { thigh: { ramp: ROBE }, shin: { ramp: ROBE }, foot: { ramp: R.red } } },
    weaponR: { key: 'crozier', rot: 28, sc: 1.2, dy: 30 },
  });
})();
