// 正面的修道士：兜帽底下一張蒼白的臉，嘴被針線縫住，只剩一雙發黃的眼睛。
// 右手鐮刀，左手拖著抽打自己用的鐵鏈。長袍蓋到腳踝，只露出赤腳
FRONT_MON.cultist = (() => {
  const { capsule: C, ellipse: E, poly: P } = PIX, { R, pat, vol, union } = FRONT;
  const ROBE = ['#060504', '#0e0c09', '#18140f', '#231d16', '#2f271e', '#3c3226', '#4a3e30'];
  const PALE = ['#2a2420', '#4a403a', '#6a5e54', '#8a7c70', '#a89a8c', '#c4b6a6'];
  const INK = '#060504', THREAD = '#1a0a08';
  return FRONT.human({
    H: 1, W: 0.9, scale: 1.05, geo: { hemY: -20 },
    head: G => {
      const [hx, hy] = G.head;
      return {
        box: [-30, hy - 32, 30, hy + 30], hurt: [hx, hy, 9],
        layers: [
          { shape: vol(union(E(hx, hy - 2, 21, 24), P([[hx - 21, hy], [hx + 21, hy], [hx + 26, hy + 26], [hx - 26, hy + 26]])), hx, hy, 24, 28), ramp: ROBE }, // 兜帽
          { shape: E(hx, hy + 2, 12, 15), ramp: ['#020202', '#0a0807', '#151210'], line: false },   // 帽子裡的陰影
          { shape: E(hx, hy + 5, 9, 11), ramp: PALE, bias: -0.1 },                                // 蒼白的臉
        ],
        detail: d => {
          for (const s of [-1, 1]) { d.force(hx + 4 * s, hy + 1, '#e0c040'); d.force(hx + 4 * s, hy - 1, '#806010'); } // 黃眼
          d.line(hx - 5, hy + 10, hx + 5, hy + 10, THREAD);                                       // 縫住的嘴
          for (let x = -4; x <= 4; x += 2) d.line(hx + x, hy + 8, hx + x, hy + 12, '#5a3a2a');
          d.line(hx, hy - 24, hx, hy - 4, '#2f271e');
        },
      };
    },
    torso: G => ({
      box: [-46, G.neck - 10, 46, -10], hurt: [0, G.chestY + 8, 11],
      layers: [
        { shape: vol(P([[-30, G.sh(1)[1] - 4], [30, G.sh(1)[1] - 4], [36, G.waistY], [42, -14], [-42, -14], [-36, G.waistY]]), 0, -100, 46, 96), ramp: ROBE, pattern: pat.folds },
        { shape: P([[-26, G.waistY + 2], [26, G.waistY + 2], [26, G.waistY + 8], [-26, G.waistY + 8]]), ramp: R.leather.slice(0, 5) }, // 繩腰帶
        { shape: C(6, G.waistY + 8, 10, G.waistY + 40, 2.5), ramp: R.leather.slice(0, 5) },
      ],
      detail: d => { for (let y = G.chestY - 10; y < G.waistY; y += 6) d.set(0, y, '#3c3226'); d.set(10, G.waistY + 40, '#8a7c70'); },
    }),
    arm: { mat: { upper: { ramp: ROBE, pattern: pat.folds }, fore: { ramp: ROBE, pattern: pat.folds }, hand: { ramp: PALE } }, r: 1.1 },
    leg: { mat: { thigh: { ramp: ROBE }, shin: { ramp: ROBE }, foot: { ramp: PALE } } },
    weaponR: { key: 'sickle', rot: 10, sc: 1.1 },
    // 左手拖著的鐵鏈：一節一節垂到地上
    svgL: G => { const [x, y] = G.hand(1); return `<g>${PIX.blocks(Array.from({ length: 16 }, (_, k) => [x + Math.sin(k * 0.5) * 4 + k * 0.6, y + 8 + k * 4.6, k % 2 ? '#4a4a48' : '#8a8a84', k % 2 ? 1 : 2, 1]))}</g>`; },
  });
})();
