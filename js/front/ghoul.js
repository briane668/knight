// 正面的食屍鬼
FRONT_MON.ghoul = (() => {
  const { render, capsule: C, ellipse: E, poly: P } = PIX;
  const SKIN = ['#0d0a0e', '#1a1619', '#2a2a26', '#3d4235', '#56604a', '#738062', '#97a382', '#c2c9a6'];
  const SKIN_D = ['#0a080b', '#141215', '#1f1f1c', '#2d3228', '#3f4737', '#55604a', '#6a7660'];
  const MOUTH = ['#0a0202', '#1e0404', '#3a0806', '#5a0e0a'];
  const claw = (d, x, y, s) => { for (let k = 0; k < 3; k++) { const cx = x + (k - 1) * 6 * s; d.line(cx, y, cx + 2 * s, y + 12, '#e8dcc0', d.force); d.force(cx + 2 * s, y + 13, '#0b0806'); } };
  const arm = s => ({
    pivot: [50 * s, -176], box: s < 0 ? [-96, -190, -36, -28] : [36, -190, 96, -28], hurt: [72 * s, -118, 9],
    layers: [{ shape: C(50 * s, -176, 74 * s, -122, 12, 9), ramp: SKIN }, { shape: C(74 * s, -122, 66 * s, -64, 9, 7), ramp: SKIN_D }, { shape: E(66 * s, -56, 10, 9), ramp: SKIN }],
    detail: d => { claw(d, 66 * s, -50, s); d.line(56 * s, -168, 66 * s, -140, '#c2c9a6'); d.set(74 * s, -122, '#c2c9a6'); },
  });
  const leg = s => ({
    pivot: [20 * s, -92], box: s < 0 ? [-66, -104, -4, 4] : [4, -104, 66, 4], hurt: [44 * s, -54, 9],
    layers: [{ shape: C(20 * s, -92, 46 * s, -50, 13, 9), ramp: SKIN_D }, { shape: C(46 * s, -50, 34 * s, -10, 9, 7), ramp: SKIN }, { shape: E(36 * s, -5, 15, 6), ramp: SKIN_D }],
    detail: d => { claw(d, 38 * s, -6, s); d.set(46 * s, -52, '#c2c9a6'); },
  });
  const SPEC = {
    legR: leg(-1), legL: leg(1), armR: arm(-1), armL: arm(1),
    torso: {
      box: [-66, -200, 66, -76], hurt: [0, -132, 13],
      layers: [{ shape: E(0, -94, 28, 15), ramp: SKIN_D }, { shape: E(0, -136, 36, 46), ramp: SKIN }, { shape: E(0, -176, 60, 18), ramp: SKIN, bias: 0.05 }],
      detail: d => {
        for (let y = -160; y <= -116; y += 9) for (const s of [-1, 1]) { d.line(6 * s, y, 30 * s, y + 6, '#0d0a0e'); d.line(7 * s, y - 2, 28 * s, y + 3, '#c2c9a6'); }
        d.line(0, -168, 0, -100, '#1a1619'); d.set(0, -104, '#0d0a0e');
        d.line(-48, -180, -20, -170, '#c2c9a6'); d.line(48, -180, 20, -170, '#c2c9a6');
      },
    },
    head: {
      pivot: [0, -184], box: [-40, -240, 40, -166], hurt: [0, -212, 11, true],
      layers: [
        { shape: P([[-28, -222], [-40, -238], [-20, -226]]), ramp: SKIN_D }, { shape: P([[28, -222], [40, -238], [20, -226]]), ramp: SKIN_D },
        { shape: E(0, -210, 27, 25), ramp: SKIN }, { shape: P([[-26, -202], [26, -202], [19, -170], [-19, -170]], [0, 0.2]), ramp: SKIN_D },
        { shape: P([[-20, -198], [20, -198], [14, -176], [-14, -176]], [0, 0]), ramp: MOUTH, line: false },
      ],
      detail: d => {
        for (let x = -16; x <= 16; x += 4) { d.force(x, -196, '#e8dcc0'); d.force(x, -193, x % 8 ? '#e8dcc0' : '#9c9178'); }
        for (let x = -12; x <= 12; x += 4) { d.force(x, -178, '#e8dcc0'); d.force(x, -181, x % 8 ? '#e8dcc0' : '#9c9178'); }
        for (const s of [-1, 1]) { d.force(11 * s, -214, '#f0c040'); d.force(13 * s, -214, '#c08a20'); d.line(4 * s, -222, 18 * s, -218, '#0d0a0e'); }
      },
    },
  };
  const cache = {};
  const px = (id, dmg) => cache[id + dmg] ||= render(SPEC[id], dmg && SPEC[id].hurt ? { hole: SPEC[id].hurt } : {});
  const P_ = (id, extra) => ({ svg: px(id, false), px: d => px(id, !!d), ...extra });
  return () => ({
    pixel: true, front: true, scale: 1.12,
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
