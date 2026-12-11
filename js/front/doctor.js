// 正面的瘟疫醫生：寬邊帽、長長的鳥嘴面具、圓玻璃眼。上蠟的黑袍垂到地上，
// 右手一把錐刀，左手吊著冒煙的香爐
FRONT_MON.doctor = (() => {
  const { capsule: C, ellipse: E, poly: P } = PIX, { R, pat, vol } = FRONT;
  const WAX = ['#040404', '#0c0b0a', '#161412', '#22201c', '#302c26', '#403a32', '#524a40'];
  const MASK = ['#1a120a', '#2e2014', '#46321e', '#5e442a', '#785838', '#926c46'];
  const INK = '#030303';
  return FRONT.human({
    H: 1.05, W: 0.95, scale: 1.02, geo: { hemY: -16 },
    head: G => {
      const [hx, hy] = G.head;
      return {
        box: [-44, hy - 34, 44, hy + 50], hurt: [hx, hy, 9],
        layers: [
          { shape: E(hx, hy + 2, 15, 17), ramp: WAX },
          { shape: P([[hx - 7, hy + 4], [hx + 7, hy + 4], [hx + 2, hy + 44], [hx - 2, hy + 44]]), ramp: MASK },   // 鳥嘴往下垂（迎面看就是一條長錐）
          { shape: E(hx, hy - 12, 40, 7), ramp: WAX },                                                        // 帽簷
          { shape: vol(P([[hx - 16, hy - 12], [hx + 16, hy - 12], [hx + 14, hy - 32], [hx - 14, hy - 32]]), hx, hy - 22, 16, 12), ramp: WAX },
          { shape: E(hx - 7, hy - 1, 5, 5), ramp: ['#0a1010', '#3a5450', '#7aa098', '#b8d8d0'], line: false },  // 玻璃眼
          { shape: E(hx + 7, hy - 1, 5, 5), ramp: ['#0a1010', '#3a5450', '#7aa098', '#b8d8d0'], line: false },
        ],
        detail: d => {
          for (const s of [-1, 1]) { d.force(hx + 6 * s, hy - 3, '#e8fff8'); d.force(hx + 7 * s, hy, '#a02010'); }  // 反光、玻璃後面的紅眼
          d.line(hx - 14, hy - 16, hx + 14, hy - 16, '#3a2a14');
          for (let y = hy + 8; y < hy + 42; y += 6) d.set(hx, y, '#2a1a0c');
          d.set(hx - 2, hy + 14, INK); d.set(hx + 2, hy + 14, INK);
        },
      };
    },
    torso: G => ({
      box: [-50, G.neck - 10, 50, -8], hurt: [0, G.chestY + 8, 11],
      layers: [
        { shape: vol(P([[-30, G.sh(1)[1] - 4], [30, G.sh(1)[1] - 4], [38, G.waistY], [46, -12], [-46, -12], [-38, G.waistY]]), 0, -100, 48, 100), ramp: WAX, pattern: pat.folds },
        { shape: P([[-26, G.waistY + 4], [26, G.waistY + 4], [26, G.waistY + 9], [-26, G.waistY + 9]]), ramp: R.leather.slice(0, 5) },
      ],
      detail: d => {
        for (let y = G.chestY - 16; y < -20; y += 3) d.set(0, y, '#4a443a');                          // 蠟光
        for (let k = 0; k < 4; k++) d.set(-18 + k * 4, G.waistY + 14, k % 2 ? '#6a7a4a' : '#8a6a30');  // 腰間的藥瓶
      },
    }),
    arm: { mat: { upper: { ramp: WAX, pattern: pat.folds }, fore: { ramp: WAX }, hand: { ramp: R.leather } } },
    leg: { mat: { thigh: { ramp: WAX }, shin: { ramp: WAX }, foot: { ramp: R.leather } } },
    weaponR: { key: 'rondel', rot: 40, sc: 1.1 },
    svgL: G => {
      const [x, y] = G.hand(1);
      const smoke = Array.from({ length: 10 }, (_, k) => [x + 4 + Math.sin(k) * 5, y + 18 - k * 6, k % 2 ? '#5a5a52' : '#3a3a34', Math.max(1, 2 - (k >> 2)), 1]);
      return PIX.blocks([[x, y + 4, '#5a5a52', 1, 6], [x - 6, y + 22, '#6a5428', 4, 3], [x - 4, y + 30, '#4a3818', 3, 1], [x - 3, y + 24, '#c87020', 1, 1], [x + 2, y + 25, '#e8a030', 1, 1], ...smoke]);
    },
  });
})();
