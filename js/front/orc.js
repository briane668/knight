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
// 獸人：插畫版（img/orc/，見 picture.js）。程式畫的版本留著：FRONT_MON.orcPx
FRONT_MON.orcPx = (() => {
  const B = FRONT.orcBody;
  return FRONT.human({ inner: true, H: 1.12, W: 1.35, scale: 1.0, head: G => B.head(G, 'cap'), torso: B.torso, arm: B.arm, leg: B.leg, weaponR: { key: 'axe', rot: 18, sc: 1.3 } });
})();
// 跟插畫同畫風的斧頭：粗黑邊、平塗兩三階、整塊的黑影（握把在 0, 0，刃在上面）
FRONT.inkAxe = `<g stroke="#0a0806" stroke-width="3.2" stroke-linejoin="round">
  <path d="M-2.6 14 L-3.2 -74 L3.2 -74 L2.6 14 Z" fill="#5a3c22"/>
  <path d="M3 -78 Q24 -86 30 -66 Q32 -52 26 -40 Q18 -48 3 -50 Z" fill="#8a8a80"/>
  <path d="M-3 -78 L-12 -72 L-12 -58 L-3 -54 Z" fill="#6a6a62"/>
</g>
<path d="M24 -78 Q30 -66 27 -46" stroke="#c8c8bc" stroke-width="2.2" fill="none"/>
<path d="M6 -56 Q16 -54 22 -46" stroke="#3a3a34" stroke-width="3" fill="none"/>
<path d="M-1 -70 L0 8" stroke="#2a1a0e" stroke-width="2" fill="none"/>
<path d="M-3.4 -12 L3.4 -14 M-3.4 -4 L3.4 -6" stroke="#2a1608" stroke-width="2.4"/>`;
// 插畫版試做（效果不好，先不用；要換回來把 orcPic 改回 orc）
FRONT_MON.orcPic = FRONT.picture({
  img: { src: 'img/orc/idle.png', x: 5, y: 2, w: 1010, h: 1530 }, base: [512, 1515], k: 0.16,
  regions: {
    head: [[398, 0], [622, 0], [622, 120], [602, 250], [570, 308], [452, 308], [418, 250], [400, 120]],
    armR: [[0, 250], [95, 160], [200, 150], [262, 330], [302, 450], [302, 640], [232, 780], [205, 1030], [0, 1030]],
    armL: [[1024, 250], [929, 160], [824, 150], [762, 330], [722, 450], [722, 640], [792, 780], [830, 1030], [1024, 1030]],
    legR: [[205, 790], [300, 770], [405, 800], [430, 1000], [500, 1215], [500, 1536], [60, 1536], [160, 1100]],
    legL: [[819, 790], [724, 770], [619, 800], [594, 1000], [524, 1215], [524, 1536], [964, 1536], [864, 1100]],
  },
  pivots: { head: [510, 300], armR: [225, 330], armL: [799, 330], legR: [330, 830], legL: [694, 830] },
  over: { legR: ['armR'], legL: ['armL'] },
  hole: { head: [[404, 100], [620, 100], [604, 250], [570, 306], [452, 306], [418, 250]] },
  hands: { armR: [110, 870], armL: [905, 900] },
  weaponR: { svg: FRONT.inkAxe, rot: 10, sc: 1.05 },
  stump: { src: 'img/orc/stump.png', w: 722, h: 864, r: 16 },
  dead: { src: 'img/orc/dead.png', x: 12, y: 16, w: 1749, h: 864, base: [887, 800], k: 0.12 },
  attack: { src: 'img/orc/attack.png', x: 10, y: 8, w: 1003, h: 1523, base: [512, 1515], k: 0.16 },
});

// 像素版：AI 生的像素圖縮回真正的格子（img/orc/orc.png，79×115），用遮罩切部位
// AI 像素圖試做（使用者覺得效果不好，停用；要換回來把 orcAi 改成 orc）
FRONT_MON.orcAi = FRONT.picture({
  pixel: true,
  img: { src: 'img/orc/orc.png', x: 11, y: 57, w: 987.5, h: 1437.5 }, base: [530, 1495], k: 0.16,
  regions: {
    head: [[380, 140], [720, 140], [725, 330], [672, 420], [602, 492], [470, 492], [418, 420], [376, 330]],
    armR: [[0, 30], [315, 90], [315, 420], [262, 480], [242, 560], [262, 760], [242, 1015], [0, 1015]],
    armL: [[1024, 430], [822, 430], [762, 560], [742, 700], [800, 860], [812, 1090], [1024, 1090]],
    legR: [[180, 1000], [330, 870], [462, 900], [482, 1140], [505, 1536], [90, 1536]],
    legL: [[872, 1000], [712, 870], [592, 900], [572, 1140], [545, 1536], [960, 1536]],
  },
  over: { legR: ['armR'] },
  pivots: { head: [540, 490], armR: [292, 520], armL: [790, 530], legR: [372, 960], legL: [680, 960] },
  hands: { armR: [160, 620], armL: [880, 980] }, tip: [60, 200],
  hole: { head: [[470, 425], [612, 425], [592, 470], [562, 494], [512, 494], [490, 470]] },
});
FRONT_MON.orc = FRONT_MON.orcPx;
