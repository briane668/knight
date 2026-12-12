// 正面的獸人：比你高一個頭，肩膀寬得像門板，灰綠色的皮上全是刀疤，下巴伸出兩根獠牙。
// 鎧甲獸人（warorc）也用這副身體，再依身上的護甲疊上去（見 warorc.js）
FRONT.orcBody = (() => {
  const { capsule: C, ellipse: E, poly: P } = PIX, { R, pat, vol } = FRONT;
  const OS = ['#0c100a', '#161e12', '#222c1a', '#2e3c24', '#3e4e30', '#50623c', '#64784a', '#7c905c', '#98aa72'];
  const OD = ['#0a0d08', '#12180e', '#1c2416', '#26301e', '#323e28', '#3e4c32', '#4c5c3c'];
  const INK = '#090c07', TUSK = '#e0d6b8', SCAR = '#8a9a70';
  const head = (G, helm) => {
    const [hx, hy] = G.head;
    const L = [
      { shape: E(hx, hy, 16, 18), ramp: OS },
      { shape: E(hx, hy + 12, 15, 9), ramp: OS, bias: 0.04 },                                     // 寬下巴
      { shape: E(hx, hy - 7, 15, 5), ramp: OD },                                                  // 粗眉骨
      { shape: E(hx - 18, hy - 2, 4, 6), ramp: OD }, { shape: E(hx + 18, hy - 2, 4, 6), ramp: OD },
    ];
    if (helm === 'cap') L.push({ shape: vol(PIX.ellipse(hx, hy - 10, 17, 14), hx, hy - 10, 17, 14), ramp: R.iron }); // 鐵圓帽
    return {
      box: [-30, hy - 30, 30, hy + 28], hurt: [hx, hy - 2, 9, true], layers: L,
      detail: d => {
        for (const s of [-1, 1]) { d.force(hx + 7 * s, hy - 3, '#d0a020'); d.force(hx + 5 * s, hy - 3, INK); }   // 小眼睛
        d.line(hx - 8, hy + 12, hx + 8, hy + 12, INK);                                                         // 嘴
        for (const s of [-1, 1]) { d.line(hx + 7 * s, hy + 12, hx + 8 * s, hy + 4, TUSK, d.force); }          // 獠牙往上翹
        d.set(hx - 2, hy + 4, INK); d.set(hx + 2, hy + 4, INK);
        d.line(hx + 4, hy - 12, hx + 12, hy + 6, SCAR);                                                       // 臉上的刀疤
        if (helm === 'cap') { d.line(hx - 15, hy - 6, hx + 15, hy - 6, '#171513'); d.line(hx, hy - 22, hx, hy - 8, '#9a9083'); }
      },
    };
  };
  const torso = G => ({
    box: [-56, G.neck - 12, 56, G.hemY + 26], hurt: [0, G.chestY + 8, 12],
    layers: [
      { shape: C(-8, G.neck - 4, -10, G.neck + 12, 7), ramp: OD }, { shape: C(8, G.neck - 4, 10, G.neck + 12, 7), ramp: OD },
      // 一整塊倒三角的上身：寬肩、厚胸、往腰收，再帶一點肚子（不再是疊起來的球）
      { shape: vol(FRONT.union(E(0, G.sh(1)[1] + 4, 46, 13), P([[-46, G.sh(1)[1]], [46, G.sh(1)[1]], [36, G.chestY + 10], [27, G.hemY - 10], [-27, G.hemY - 10], [-36, G.chestY + 10]]), E(0, G.waistY + 4, 28, 20)), 0, G.chestY + 4, 48, 46), ramp: OS },
      { shape: P([[-28, G.hemY - 14], [28, G.hemY - 14], [28, G.hemY - 6], [-28, G.hemY - 6]]), ramp: R.leather },
      { shape: vol(P([[-26, G.hemY - 6], [26, G.hemY - 6], [22, G.hemY + 22], [8, G.hemY + 14], [-6, G.hemY + 24], [-22, G.hemY + 16]]), 0, G.hemY + 6, 28, 18), ramp: R.boiled },
    ],
    detail: d => {
      for (let k = 0; k < 3; k++) { const y = G.waistY - 10 + k * 8; d.line(-8, y, -2, y, OD[2]); d.line(2, y, 8, y, OD[2]); }  // 腹肌
      d.line(-26, G.chestY + 8, -4, G.chestY + 14, OD[3]); d.line(4, G.chestY + 14, 26, G.chestY + 8, OD[3]); d.line(-30, G.chestY - 8, -26, G.chestY + 8, OD[3]); d.line(30, G.chestY - 8, 26, G.chestY + 8, OD[3]); d.line(0, G.chestY + 6, 0, G.waistY + 14, OD[3]);
      d.line(-24, G.chestY - 16, -6, G.waistY, SCAR); d.line(10, G.chestY + 2, 26, G.chestY - 8, SCAR);                     // 刀疤
      d.set(0, G.hemY - 10, '#d8b860');
    },
  });
  const arm = { r: 1.3, mat: { upper: { ramp: OS }, fore: { ramp: R.boiled }, hand: { ramp: OS } },
    extra: { detail: (d, G, s) => { const el = G.el(s), wr = G.wr(s); for (const t of [0.35, 0.7]) { const x = el[0] + (wr[0] - el[0]) * t, y = el[1] + (wr[1] - el[1]) * t; d.line(x - 8, y, x + 8, y, '#0c0604'); } const sh = G.sh(s); d.line(sh[0], sh[1] + 10, sh[0] + 6 * s, sh[1] + 26, SCAR); } } };
  const leg = { r: 1.25, mat: { thigh: { ramp: OS }, foot: { ramp: R.leather } } };
  return { OS, OD, head, torso, arm, leg };
})();
FRONT_MON.orc = (() => {
  const B = FRONT.orcBody;
  return FRONT.human({ H: 1.12, W: 1.35, scale: 1.0, head: G => B.head(G, 'cap'), torso: B.torso, arm: B.arm, leg: B.leg, weaponR: { key: 'axe', rot: 18, sc: 1.3 }, order: ['legR', 'legL', 'armR', 'armL', 'torso', 'head'], img: G => {
    // 油彩版的部位圖（img/orc/），用關節對位；座標是圖上的像素
    const k = 0.3, P = 'img/orc/';
    return {
      head: { src: P + 'head.png', w: 315, h: 282, a: [162, 230], to: [0, G.neck + 6], k },
      torso: { src: P + 'torso.png', w: 384, h: 720, a: [195, 16], to: [0, G.neck], k },
      armR: { src: P + 'armR.png', w: 269, h: 469, a: [205, 48], b: [68, 412], to: G.sh(-1), toward: G.hand(-1), k },
      armL: { src: P + 'armL.png', w: 274, h: 468, a: [48, 74], b: [203, 404], to: G.sh(1), toward: G.hand(1), k },
      legR: { src: P + 'legR.png', w: 233, h: 518, a: [156, 15], b: [96, 495], to: G.hip(-1), toward: G.ankle(-1), k },
      legL: { src: P + 'legL.png', w: 231, h: 516, a: [72, 17], b: [142, 495], to: G.hip(1), toward: G.ankle(1), k },
    };
  } });
})();
