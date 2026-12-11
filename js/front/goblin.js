// 正面的哥布林：只到你腰那麼高，大頭、尖耳朵、一嘴爛牙，挺著小肚子，手裡一把短刀
FRONT_MON.goblin = (() => {
  const { capsule: C, ellipse: E, poly: P } = PIX, { R, pat, vol } = FRONT;
  const GS = ['#0a0e06', '#141c0c', '#1e2c12', '#2a3e18', '#38521e', '#486826', '#5a7e30', '#70963c', '#8cae50'];
  const GD = ['#080b05', '#10160a', '#18220e', '#223014', '#2e401a', '#3a5220'];
  const RAG = ['#0e0a06', '#1e160c', '#2e2214', '#40301c', '#524026'], INK = '#080a05';
  return FRONT.human({
    H: 0.62, W: 0.95, scale: 1.05, geo: { headK: 1.5, headY: -200 },
    head: G => {
      const [hx, hy] = G.head;
      return {
        box: [-60, hy - 38, 60, hy + 34], hurt: [hx, hy - 6, 10, true],
        layers: [
          { shape: P([[-18, hy - 8], [-56, hy - 30], [-46, hy - 8], [-52, hy], [-20, hy + 6]]), ramp: GD },   // 大尖耳
          { shape: P([[18, hy - 8], [56, hy - 30], [46, hy - 8], [52, hy], [20, hy + 6]]), ramp: GD },
          { shape: E(hx, hy, 22, 25), ramp: GS },
          { shape: E(hx, hy + 2, 6, 9), ramp: GS, bias: 0.1 },                                                 // 大鼻子
          { shape: E(hx, hy + 15, 15, 6), ramp: ['#050302', '#140806', '#240c08'], line: false },              // 咧開的嘴
          { shape: E(hx - 10, hy - 6, 5, 4), ramp: ['#2a2008', '#c8a020', '#f0d040'], line: false },
          { shape: E(hx + 10, hy - 6, 5, 4), ramp: ['#2a2008', '#c8a020', '#f0d040'], line: false },
        ],
        detail: d => {
          for (const s of [-1, 1]) { d.force(hx + 10 * s, hy - 6, INK); d.line(hx + 3 * s, hy - 14, hx + 16 * s, hy - 10, INK); } // 瞳孔、皺起的眉
          for (let x = -12; x <= 12; x += 3) if (x !== -3 && x !== 9) d.force(hx + x, hy + 12, x % 2 ? '#c8b880' : '#8a7a48'); // 爛牙（缺了幾顆）
          d.set(hx - 2, hy + 6, INK); d.set(hx + 2, hy + 6, INK);
          for (const [x, y] of [[-14, 12], [16, 4], [-6, -18]]) d.set(hx + x, hy + y, '#2a3e18');                      // 疣
        },
      };
    },
    torso: G => ({
      box: [-34, G.neck - 8, 34, G.hemY + 24], hurt: [0, G.chestY + 6, 8],
      layers: [
        { shape: E(0, G.chestY, 22, 22), ramp: GS },
        { shape: E(0, G.waistY + 4, 20, 16), ramp: GS, bias: 0.04 },                                       // 小肚子
        { shape: vol(P([[-20, G.hemY - 6], [20, G.hemY - 6], [18, G.hemY + 18], [6, G.hemY + 10], [-6, G.hemY + 20], [-18, G.hemY + 12]]), 0, G.hemY, 22, 16), ramp: RAG },
        { shape: P([[-24, G.chestY - 16], [-16, G.chestY - 20], [22, G.hemY - 6], [14, G.hemY - 4]]), ramp: R.leather },   // 斜背的皮帶
      ],
      detail: d => { d.set(0, G.waistY + 6, INK); d.line(-8, G.chestY - 10, 8, G.chestY - 10, '#2a3e18'); d.set(-6, G.chestY - 6, '#d8b860'); },
    }),
    arm: { r: 0.85, mat: { upper: { ramp: GS }, fore: { ramp: GD }, hand: { ramp: GS } },
      extra: { detail: (d, G, s) => { const hd = G.hand(s); for (let k = -1; k <= 1; k++) d.line(hd[0] + k * 3, hd[1] + 5, hd[0] + k * 4, hd[1] + 12, '#c8b880', d.force); } } },
    leg: { r: 0.85, mat: { thigh: { ramp: GD }, shin: { ramp: GS }, foot: { ramp: GD } } },
    weaponR: { key: 'rondel', rot: 30, sc: 1.1 },
  });
})();
