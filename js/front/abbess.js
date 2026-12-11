// 正面的院長：黑色修女服，頭紗一路蓋下來遮住整張臉，紗底下只看得到一張咧到耳根的嘴。
// 右手高舉鐵十字架，左手拖著帶刺的鞭子
FRONT_MON.abbess = (() => {
  const { capsule: C, ellipse: E, poly: P } = PIX, { R, pat, vol, union } = FRONT;
  const HAB = ['#030303', '#0a0909', '#141212', '#1e1b1a', '#2a2624', '#36312e', '#433d38'];
  const VEIL = ['#0a0a0c', '#1a1a1e', '#2c2c32', '#3e3e46', '#52525a'];
  const COIF = ['#3a3630', '#6a645a', '#9a9486', '#c4beae', '#e0dacb'];
  const INK = '#030303';
  return FRONT.human({
    H: 1.12, W: 1.0, scale: 0.98, geo: { hemY: -14, crouch: 8 },
    head: G => {
      const [hx, hy] = G.head;
      return {
        box: [-32, hy - 30, 32, hy + 46], hurt: [hx, hy, 9],
        layers: [
          { shape: vol(union(E(hx, hy - 2, 20, 22), P([[hx - 20, hy], [hx + 20, hy], [hx + 28, hy + 42], [hx - 28, hy + 42]])), hx, hy + 10, 26, 36), ramp: HAB },
          { shape: E(hx, hy + 2, 14, 17), ramp: COIF },                                                         // 白色頭巾的邊
          { shape: E(hx, hy + 3, 11, 15), ramp: VEIL, pattern: pat.mail },                                    // 蓋住臉的黑紗
        ],
        detail: d => {
          d.line(hx - 9, hy + 8, hx + 9, hy + 8, '#5a0806');                                                  // 咧到耳根的嘴，紗底下透出來
          for (let x = -8; x <= 8; x += 2) d.force(hx + x, hy + 7, x % 4 ? '#8a8270' : '#6a6250');
          d.line(hx - 9, hy + 8, hx - 11, hy + 4, '#5a0806'); d.line(hx + 9, hy + 8, hx + 11, hy + 4, '#5a0806');
          for (const s of [-1, 1]) d.set(hx + 5 * s, hy - 3, '#3a3a40');
        },
      };
    },
    torso: G => ({
      box: [-50, G.neck - 10, 50, -8], hurt: [0, G.chestY + 8, 11],
      layers: [
        { shape: vol(P([[-30, G.sh(1)[1] - 4], [30, G.sh(1)[1] - 4], [36, G.waistY], [46, -12], [-46, -12], [-36, G.waistY]]), 0, -100, 48, 100), ramp: HAB, pattern: pat.folds },
        { shape: E(0, G.sh(1)[1] + 8, 26, 14), ramp: COIF },                                              // 白色胸巾
        { shape: P([[-28, G.waistY + 2], [28, G.waistY + 2], [28, G.waistY + 7], [-28, G.waistY + 7]]), ramp: R.leather.slice(0, 5) },
      ],
      detail: d => {
        d.line(-14, G.waistY + 8, -16, G.waistY + 60, '#6a6450');                                          // 念珠
        for (let y = G.waistY + 10; y < G.waistY + 60; y += 4) d.force(-15, y, '#a89a70');
        d.line(-19, G.waistY + 62, -13, G.waistY + 62, '#a89a70'); d.line(-16, G.waistY + 59, -16, G.waistY + 67, '#a89a70');
      },
    }),
    arm: { mat: { upper: { ramp: HAB, pattern: pat.folds }, fore: { ramp: HAB }, hand: { ramp: COIF } } },
    leg: { mat: { thigh: { ramp: HAB }, shin: { ramp: HAB }, foot: { ramp: HAB } } },
    weaponR: { key: 'ironcross', rot: 6, sc: 1.1 },
    svgL: G => { const [x, y] = G.hand(1); return PIX.blocks(Array.from({ length: 20 }, (_, k) => [x + 2 + k * 1.2 + Math.sin(k * 0.6) * 5, y + 6 + k * 4.4, k % 3 ? '#3a2a1c' : '#8a8a80', 1, 1])); },
  });
})();
