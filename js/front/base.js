// 正面視角的共用部分：怪物登記表 FRONT_MON，以及騎士的背影 frontKnight。
// 部位格式跟 art.js 的 MON 一樣（pixel、order、parts[id] = { svg, px(damaged), pivot, droop, lay }），
// 所以傷口、骨折、斷肢落地、點擊選部位都直接沿用 art.js 的 body() 與 ui.js 的程式。
//
// 正面怪物座標：身體中線 x = 0、地面 y = 0、臉朝鏡頭。畫面左邊是牠的右手（armR、legR）。
// 騎士背影座標：同樣中線 x = 0、地面 y = 0，背對鏡頭；畫面右邊是他的右手（持武器）。

const FRONT_MON = {};
// 戰鬥畫面：'front' 正面（騎士背影＋迎面的怪物）；'side' 舊的側面
let VIEW = 'front';

const FRONT = (() => {
  const { render, capsule: C, ellipse: E, poly: P } = PIX;
  // ---------- 色階 ----------
  const R = {
    steel: ['#0b0c0e', '#1c2024', '#30363c', '#4b545c', '#6d7882', '#97a2ab', '#c3cbd1', '#eef2f4'],
    dsteel: ['#08090a', '#13161a', '#20252a', '#30373d', '#454e55', '#5f6a71', '#808b92', '#aeb8be'],
    black: ['#040405', '#0a0b0d', '#121417', '#1b1e22', '#262a30', '#343a41', '#4a5058', '#666d76'],
    iron: ['#0a0908', '#171513', '#25221f', '#36322d', '#4a453e', '#625b52', '#7e756a', '#9a9083'],
    mail: ['#0b0c0e', '#1a1d20', '#2b3034', '#41484e', '#5e676e', '#838c93'],
    quilt: ['#120e09', '#262014', '#3a3020', '#50432d', '#685838', '#827048'],
    linen: ['#14110c', '#2e2920', '#4c4536', '#6c634e', '#8e8468', '#b0a684', '#d2c9a8'],
    velvet: ['#080204', '#18050a', '#2c0a12', '#44101c', '#5e1826', '#7a2232'],
    jack: ['#0f0c08', '#221c12', '#3a2f1e', '#54452c', '#6e5c3b', '#8a754c'],
    leather: ['#100906', '#22150c', '#382314', '#52351e', '#6e4a2a', '#8e6339', '#b0834e'],
    red: ['#120303', '#2a0705', '#460c09', '#68130e', '#8c1b14', '#b02a1d', '#cc4430'],
    blue: ['#04060d', '#0a1022', '#121c3a', '#1c2a54', '#283a70', '#38508e', '#4e68a8'],
    white: ['#1a1814', '#3c3830', '#6a6456', '#9a9282', '#c8c0ae', '#e8e2d4'],
    gold: ['#2a1a06', '#5a3e12', '#8a6420', '#b88a34', '#e0b858', '#f6dc90'],
    hair: ['#0a0705', '#1a120c', '#2c1e14', '#402c1c', '#563c26'],
    skin: ['#3a2218', '#5c3826', '#7e5036', '#a06a4a', '#bf8a64', '#d9a982', '#efc8a2'],
    orc: ['#141a10', '#243020', '#36452c', '#4b5c3a', '#62744a', '#7d8f5e', '#9aac78'],
  };
  const mailPat = (i, j) => ((i + (j % 2)) % 2 ? -1 : 0) + (j % 3 === 0 ? -1 : 0);
  const quiltPat = (i, j) => ((i + j) % 5 === 0 || (i - j + 100) % 5 === 0 ? -2 : 0);
  const flute = (i) => (i % 4 === 0 ? -2 : i % 4 === 1 ? 1 : 0);
  const UNDER = { gambeson: { ramp: R.quilt, pattern: quiltPat }, doublet: { ramp: R.velvet }, jack: { ramp: R.jack, pattern: (i, j) => ((i + j) % 4 === 0 || (i - j + 100) % 4 === 0 ? -2 : 0) }, none: { ramp: R.linen } };
  const PLATE = { globose: R.steel, milanese: R.steel, gothic: R.steel, maximilian: R.steel, munition: R.black, earlyplate: R.steel, splinted: R.dsteel, tassets: R.black };
  const HERALD = { surcoat: R.red, templar: R.white, jupon: R.blue, tabard: R.red };
  const OPEN_HELM = ['nasal', 'cervelliere', 'kettle', 'bascinet', 'barbute', 'sallet', 'burgonet'];
  const HELM_RAMP = { nasal: R.iron, cervelliere: R.iron, kettle: R.iron, greathelm: R.dsteel, sugarloaf: R.dsteel, bascinet: R.dsteel, burgonet: R.dsteel };

  // ---------- 騎士背影 ----------
  function headSpec(eq) {
    const H = eq.head || 'none', L = [], det = [], M = HELM_RAMP[H] || R.steel, sk = eq._skin === 'orc' ? R.orc : R.skin;
    L.push({ shape: E(0, -160, 16, 8), ramp: sk }); // 脖子
    if (H === 'none' || H === 'arming_cap') {
      L.push({ shape: E(-20, -184, 4, 7), ramp: sk }, { shape: E(20, -184, 4, 7), ramp: sk });
      L.push(H === 'none' ? { shape: E(0, -188, 20, 23), ramp: R.hair, bias: 0.05 } : { shape: E(0, -190, 20, 22), ramp: R.linen, pattern: quiltPat });
      if (H === 'none') det.push(d => { for (let x = -14; x <= 14; x += 5) d.line(x, -206, x * 1.1, -176, '#0a0705'); });
    } else if (H === 'coif') {
      L.push({ shape: E(0, -164, 34, 12), ramp: R.mail, pattern: mailPat }, { shape: E(0, -188, 20, 23), ramp: R.mail, pattern: mailPat });
    } else if (OPEN_HELM.includes(H)) {
      // 開面盔：從背後看是鐵殼加上底下的鎖子護頸
      L.push({ shape: E(0, -166, 30, 12), ramp: R.mail, pattern: mailPat });
      if (H === 'kettle') L.push({ shape: E(0, -186, 20, 18), ramp: M }, { shape: E(0, -186, 34, 8), ramp: M, bias: -0.05 });
      else if (H === 'sallet') L.push({ shape: E(0, -190, 22, 21), ramp: M }, { shape: P([[-18, -182], [18, -182], [10, -158], [-10, -158]], [0, 0.3]), ramp: M });
      else if (H === 'bascinet') L.push({ shape: P([[-21, -180], [0, -220], [21, -180], [18, -168], [-18, -168]], [0, -0.3]), ramp: M }, { shape: E(0, -186, 21, 16), ramp: M });
      else L.push({ shape: E(0, -190, 21, 22), ramp: M });
      det.push(d => { d.line(0, -210, 0, -172, '#eef2f4'); });
    } else {
      // 閉合式大盔：整顆頭包在鐵裡
      const flat = H === 'greathelm';
      L.push({ shape: E(0, -164, 28, 10), ramp: M }, flat ? { shape: P([[-22, -212], [22, -212], [22, -166], [-22, -166]], [0, -0.1]) , ramp: M } : { shape: E(0, -190, 23, 25), ramp: M });
      det.push(d => { d.line(0, -212, 0, -168, '#c3cbd1'); for (const y of [-200, -176]) d.line(-18, y, 18, y, '#13161a'); });
    }
    return { box: [-40, -226, 40, -150], layers: L, detail: d => det.forEach(f => f(d)) };
  }
  function torsoSpec(eq) {
    const T = eq.torso || 'none', L = [], det = [];
    L.push({ shape: E(0, -110, 48, 64), ...(UNDER[eq.under] || UNDER.none) });
    if (T === 'haubergeon' || T === 'hauberk') L.push({ shape: E(0, -112, 50, T === 'hauberk' ? 68 : 60), ramp: R.mail, pattern: mailPat });
    else if (T === 'brigandine' || T === 'coatofplates') { L.push({ shape: E(0, -114, 49, 58), ramp: T === 'brigandine' ? R.velvet : R.leather }); det.push(d => { for (let y = -160; y < -64; y += 10) for (let x = -36; x <= 36; x += 12) d.set(x + (y / 10 % 2) * 6, y, '#d8c88a'); }); }
    else if (PLATE[T]) { L.push({ shape: E(0, -116, 46, 52), ramp: PLATE[T], pattern: T === 'gothic' || T === 'maximilian' ? flute : null }); det.push(d => { d.line(0, -164, 0, -72, '#eef2f4'); d.line(-30, -80, 30, -80, '#0b0c0e'); }); }
    const coat = HERALD[eq.coat];
    if (coat) {
      L.push({ shape: P([[-38, -164], [38, -164], [46, -40], [-46, -40]], [0, -0.1]), ramp: coat });
      if (eq.coat === 'templar') det.push(d => { for (let y = -150; y <= -84; y += 3) { d.force(-1, y, '#b02a1d'); d.force(1, y, '#b02a1d'); } for (let x = -24; x <= 24; x += 3) { d.force(x, -128, '#b02a1d'); d.force(x, -126, '#b02a1d'); } });
      else det.push(d => { for (let x = -24; x <= 24; x += 3) d.force(x, -106, '#e0b858'); });
    }
    L.push({ shape: P([[-46, -70], [46, -70], [45, -60], [-45, -60]]), ramp: R.leather }); // 腰帶
    return { box: [-64, -180, 64, -30], layers: L, detail: d => det.forEach(f => f(d)) };
  }
  function armSpec(eq, s) {
    const A = eq.arms || 'none', T = eq.torso || 'none', sk = eq._skin === 'orc' ? R.orc : R.skin;
    const sh = [44 * s, -150], el = s > 0 ? [62, -106] : [-54, -100], hd = s > 0 ? [66, -98] : [-55, -88];
    const mat = PLATE[A] ? { ramp: PLATE[A] } : A === 'leather' ? { ramp: R.leather } : T === 'hauberk' ? { ramp: R.mail, pattern: mailPat } : (UNDER[eq.under] || UNDER.none);
    const L = [{ shape: C(sh[0], sh[1], el[0], el[1], 13, 10), ...mat }];
    if (PLATE[A] || PLATE[T]) L.push({ shape: E(sh[0], sh[1] + 2, 16, 12), ramp: PLATE[A] || PLATE[T] }); // 肩甲
    L.push({ shape: E(hd[0], hd[1], 9, 9), ...(PLATE[A] ? { ramp: PLATE[A] } : eq.arms === 'none' && eq.under === 'none' ? { ramp: sk } : { ramp: R.leather }) });
    return { box: s > 0 ? [26, -170, 84, -84] : [-74, -170, -26, -74], layers: L };
  }
  const cache = {};
  const img = (k, spec) => cache[k] ||= render(spec);
  const key = eq => [eq.head, eq.under, eq.torso, eq.coat, eq.arms, eq._skin].join();
  function knight(eq) {
    const k = key(eq), wk = eq.weapon || 'longsword', twoH = WEAPONS[wk] && WEAPONS[wk].hands === 2;
    const w = `<g transform="translate(66 -98) rotate(${twoH ? 30 : 22}) scale(1.15)">${PIX.weapon(wk)}<circle class="hilt" cx="0" cy="0" r=".1" fill="none"/><circle class="tip" cx="0" cy="-80" r=".1" fill="none"/></g>`;
    const part = (id, spec) => { const s = img(id + k, spec); return { svg: s, px: () => s }; };
    const aR = img('armR' + k, armSpec(eq, 1)), aL = img('armL' + k, armSpec(eq, -1));
    return {
      pixel: true, back: true,
      order: ['armL', 'torso', 'head', 'armR'],
      parts: {
        armL: { pivot: [-44, -150], droop: 25, lay: [-40, 90], svg: aL, px: () => aL },
        torso: part('torso', torsoSpec(eq)),
        head: { pivot: [0, -162], droop: 0, lay: [40, 90], ...part('head', headSpec(eq)) },
        armR: { pivot: [44, -150], droop: 40, lay: [40, -90], svg: w + aR, px: () => w + aR },
      },
    };
  }
  return { knight, R, mailPat, quiltPat, has: id => !!FRONT_MON[id] };
})();
