// 正面的食屍鬼（第二階段樣板：細格子 px = 2）
// 駝背、肩膀聳起、頭往前垂；深陷的眼窩裡一點黃光，嘴裂到耳根。
// 皮包骨：鎖骨、肋骨、髂骨一根根頂出來，肚子凹進去，身上有爛瘡。
FRONT_MON.ghoul = (() => {
  const { capsule: C, ellipse: E, poly: P } = PIX, render = (s, o = {}) => PIX.render(s, { ...o, grade: true });
  const SKIN = ['#0b090c', '#15131a', '#211f22', '#2f3330', '#3f4639', '#525c49', '#68755a', '#83906e', '#a8b28c', '#cdd2b0'];
  const DARK = ['#08070a', '#121014', '#1c1b1d', '#282b27', '#363d31', '#475040', '#5b664d', '#73805f'];
  const MOUTH = ['#060101', '#140303', '#260605', '#3a0a08', '#521210'];
  const RAG = ['#0c0906', '#1a140d', '#2a2116', '#3a2f20', '#4c3e2b', '#5e4e37'];
  const BONE = '#d8d0b4', BONE_D = '#8a8268', INK = '#0b080a', SORE = ['#3a0a08', '#6a160e', '#9a2c18'];
  const SP = 2; // 細格子

  // 一根手指／腳趾：細長的膠囊，尖端是爪
  const finger = (ax, ay, bx, by, r = 3) => ({ shape: C(ax, ay, bx, by, r, r * 0.8), ramp: SKIN, bias: 0.04 });
  const claw = (d, x, y, dx, dy) => { d.line(x, y, x + dx, y + dy, BONE, d.force); d.force(x + dx, y + dy + SP, INK); };

  const arm = s => {
    const sh = [52 * s, -176], el = [72 * s, -128], wr = [66 * s, -82], hd = [66 * s, -70];
    const F = [0, 1, 2, 3].map(i => { const ox = (i - 1.5) * 5.5 * s, tx = (i - 1.5) * 8 * s; return [hd[0] + ox, hd[1] + 4, hd[0] + tx, -40 + Math.abs(i - 1.5) * 4]; });
    return {
      px: SP, pivot: sh, box: s < 0 ? [-96, -192, -34, -26] : [34, -192, 96, -26], hurt: [71 * s, -116, 8],
      layers: [
        { shape: C(sh[0], sh[1], el[0], el[1], 9.5, 7), ramp: SKIN },
        { shape: E(54 * s, -174, 13, 11), ramp: SKIN, bias: 0.05 },           // 三角肌
        { shape: C(el[0], el[1], wr[0], wr[1], 7.5, 5.5), ramp: DARK },
        { shape: E(el[0], el[1], 6.5, 6.5), ramp: SKIN, bias: 0.14 },          // 手肘骨節
        ...F.map(f => finger(...f)),
        { shape: E(hd[0], hd[1], 10, 8.5), ramp: SKIN },
      ],
      detail: d => {
        F.forEach(([, , x, y]) => claw(d, x, y, 1.5 * s, 7));
        d.line(sh[0] + 4 * s, sh[1] + 6, el[0], el[1] - 8, '#a8b28c');                 // 上臂的骨
        d.line(el[0] - 2 * s, el[1] + 8, wr[0] - 2 * s, wr[1] - 4, '#83906e');          // 前臂的筋
        d.line(el[0] + 3 * s, el[1] + 10, wr[0] + 3 * s, wr[1] - 2, '#282b27');
        [[-3, 0], [2, 2], [6, -1]].forEach(([a, b]) => d.set(hd[0] + a * s, hd[1] - 4 + b, '#a8b28c'));  // 指節
        d.set(sh[0] + 8 * s, sh[1] + 20, SORE[1]); d.set(sh[0] + 10 * s, sh[1] + 20, SORE[2]); d.set(sh[0] + 8 * s, sh[1] + 22, SORE[0]);
      },
    };
  };
  const leg = s => {
    const hip = [18 * s, -88], kn = [42 * s, -52], an = [34 * s, -14];
    return {
      px: SP, pivot: hip, box: s < 0 ? [-70, -104, -2, 4] : [2, -104, 70, 4], hurt: [40 * s, -50, 8],
      layers: [
        { shape: C(hip[0], hip[1], kn[0], kn[1], 12, 8), ramp: DARK },
        { shape: C(kn[0], kn[1], an[0], an[1], 7.5, 5), ramp: SKIN },
        { shape: E(kn[0], kn[1], 7.5, 7), ramp: SKIN, bias: 0.14 },            // 膝蓋骨
        ...[-1, 0, 1].map(i => finger(an[0] + i * 4 * s, -8, an[0] + i * 9 * s + 6 * s, -3, 3.2)),
        { shape: E(an[0] + 2 * s, -8, 11, 6), ramp: DARK },
      ],
      detail: d => {
        [-1, 0, 1].forEach(i => claw(d, an[0] + i * 9 * s + 6 * s, -4, 3 * s, 3));
        d.line(kn[0] - 2 * s, kn[1] + 8, an[0] - 2 * s, an[1] - 4, '#a8b28c');          // 脛骨
        d.line(hip[0] + 10 * s, hip[1] + 6, kn[0] - 4 * s, kn[1] - 8, '#475040');
      },
    };
  };
  const SPEC = {
    legR: leg(-1), legL: leg(1), armR: arm(-1), armL: arm(1),
    torso: {
      px: SP, box: [-72, -202, 72, -50], hurt: [0, -140, 12],
      layers: [
        { shape: C(-7, -190, -9, -170, 5), ramp: DARK }, { shape: C(7, -190, 9, -170, 5), ramp: DARK },   // 脖子的筋
        { shape: E(0, -177, 56, 14), ramp: SKIN, bias: 0.04 },                                           // 斜方肌、聳起的肩
        { shape: E(0, -145, 34, 36), ramp: SKIN },                                                       // 胸廓
        { shape: E(0, -106, 25, 20), ramp: DARK },                                                       // 凹下去的肚子
        { shape: E(0, -86, 30, 12), ramp: DARK },
        { shape: E(-24, -96, 7, 6), ramp: SKIN, bias: 0.12 }, { shape: E(24, -96, 7, 6), ramp: SKIN, bias: 0.12 }, // 髂骨
        { shape: P([[-30, -90], [30, -90], [26, -60], [16, -66], [8, -54], [-2, -64], [-12, -56], [-22, -64], [-27, -60]], [0, -0.15]), ramp: RAG }, // 破布
      ],
      detail: d => {
        for (const s of [-1, 1]) {
          d.line(-44 * s, -183, -6 * s, -174, BONE); d.line(-44 * s, -181, -6 * s, -172, '#475040');     // 鎖骨
          for (let k = 0; k < 6; k++) { const y = -164 + k * 8; d.line(4 * s, y, 18 * s, y + 3, BONE); d.line(18 * s, y + 3, 30 * s, y + 9, '#a8b28c'); d.line(4 * s, y + 2, 28 * s, y + 10, INK); } // 肋骨
        }
        d.line(0, -172, 0, -124, '#1c1b1d');                                                              // 胸骨
        d.set(0, -104, INK); d.set(0, -102, '#363d31');                                                   // 肚臍
        d.line(-16, -112, -8, -96, '#282b27'); d.line(16, -112, 8, -96, '#282b27');
        [[-20, -150], [22, -128], [-10, -118]].forEach(([x, y]) => { d.set(x, y, SORE[0]); d.set(x + 2, y, SORE[2]); d.set(x, y + 2, SORE[1]); d.set(x + 2, y + 2, SORE[0]); });
        for (let x = -24; x <= 24; x += 6) d.line(x, -88, x + 2, -70, '#1a140d');                         // 破布的縫線
      },
    },
    head: {
      px: SP, pivot: [0, -180], box: [-48, -240, 48, -168], hurt: [0, -214, 9, true],
      layers: [
        { shape: P([[-18, -218], [-46, -238], [-38, -220], [-42, -214], [-22, -206]]), ramp: DARK },     // 破掉的尖耳
        { shape: P([[18, -218], [46, -238], [38, -220], [42, -214], [22, -206]]), ramp: DARK },
        { shape: E(0, -213, 19, 23), ramp: SKIN },                                                        // 長形的頭蓋
        { shape: E(0, -188, 14, 15), ramp: SKIN, bias: -0.02 },                                           // 下半張臉
        { shape: E(-11, -203, 5, 5), ramp: SKIN, bias: 0.12 }, { shape: E(11, -203, 5, 5), ramp: SKIN, bias: 0.12 }, // 顴骨
        { shape: E(-8, -212, 5.5, 5), ramp: MOUTH, line: false }, { shape: E(8, -212, 5.5, 5), ramp: MOUTH, line: false }, // 眼窩
        { shape: E(0, -186, 9.5, 12), ramp: MOUTH, line: false },                                         // 裂開的嘴
      ],
      detail: d => {
        for (const s of [-1, 1]) { d.force(8 * s, -212, '#ffd040'); d.force(6 * s, -212, '#a06010'); d.force(8 * s, -210, '#5a3008'); d.line(3 * s, -219, 14 * s, -217, INK); } // 黃光、眉骨下的陰影
        d.set(-2, -201, INK); d.set(2, -201, INK);                                                       // 鼻孔
        for (let k = 0; k < 9; k++) { const a = Math.PI * (1.12 + k * 0.095), x = Math.cos(a) * 9, y = -186 + Math.sin(a) * 11; d.force(x, y, k % 2 ? BONE : BONE_D); d.force(x * 0.9, y + 2, BONE_D); } // 上排牙
        for (let k = 0; k < 7; k++) { const a = Math.PI * (0.18 + k * 0.105), x = Math.cos(a) * 8.5, y = -186 + Math.sin(a) * 10.5; d.force(x, y, k % 2 ? BONE_D : BONE); d.force(x * 0.9, y - 2, BONE); } // 下排牙
        for (const s of [-1, 1]) d.line(6 * s, -196, 5 * s, -186, BONE, d.force);                        // 犬齒
        d.line(-3, -180, 3, -180, '#521210');                                                             // 舌頭
        d.line(3, -174, 4, -160, '#83906e', d.force); d.force(4, -158, '#a8b28c');                       // 口水
        for (const x of [-10, -4, 5, 11]) d.line(x, -235, x * 1.7, -212, '#15131a');                     // 幾根稀疏的頭髮
        d.line(-5, -226, 5, -226, '#2f3330'); d.line(-3, -230, 3, -230, '#2f3330');                       // 額頭的皺紋
        d.line(-15, -196, -10, -184, '#2f3330'); d.line(15, -196, 10, -184, '#2f3330');                   // 凹陷的臉頰
      },
    },
  };
  // 頭整體放大一點、往下壓進聳起的肩膀裡（駝背）
  { const H = SPEC.head, k = 1.2, cx = 0, cy = -186, dy = -6, map = f => (x, y) => f(cx + (x - cx) / k, cy + (y - dy - cy) / k);
    H.layers = H.layers.map(l => ({ ...l, shape: map(l.shape) }));
    const det = H.detail; H.detail = d => det({ ...d, set: (x, y, c) => { for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) d.set(cx + (x - cx) * k + a * (k > 1.1 ? 0.9 : 0), cy + (y - cy) * k + dy + b * (k > 1.1 ? 0.9 : 0), c); }, force: (x, y, c) => { for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) d.force(cx + (x - cx) * k + a * 0.9, cy + (y - cy) * k + dy + b * 0.9, c); }, line: (ax, ay, bx, by, c, f) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 1.2) || 1; for (let t = 0; t <= n; t++) (f ? d.force : d.set)(cx + (ax + (bx - ax) * t / n - cx) * k, cy + (ay + (by - ay) * t / n - cy) * k + dy, c); } });
    H.box = [-60, -252, 60, -160]; H.hurt = [0, -214, 11, true]; }
  const cache = {};
  const px = (id, dmg) => cache[id + dmg] ||= render(SPEC[id], dmg && SPEC[id].hurt ? { hole: SPEC[id].hurt } : {});
  const P_ = (id, extra) => ({ svg: px(id, false), px: d => px(id, !!d), ...extra });
  return () => ({
    pixel: true, front: true, scale: 1.1,
    order: ['legR', 'legL', 'torso', 'armR', 'armL', 'head'],
    parts: {
      legR: P_('legR', { pivot: SPEC.legR.pivot, droop: 0, lay: [-70, -80] }),
      legL: P_('legL', { pivot: SPEC.legL.pivot, droop: 0, lay: [70, 80] }),
      torso: P_('torso'),
      armR: P_('armR', { pivot: SPEC.armR.pivot, droop: 30, lay: [-60, -95] }),
      armL: P_('armL', { pivot: SPEC.armL.pivot, droop: -30, lay: [60, 95] }),
      head: P_('head', { pivot: SPEC.head.pivot, droop: 0, lay: [50, 160] }),
    },
  });
})();
