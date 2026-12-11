// 像素繪製器：用「有體積的形狀」描述一個部位，依光源一格一格上色，
// 加上抖色、粗黑描邊，輸出成 PNG，放進 SVG 的部位群組裡。
// 座標一律用角色自己的座標（跟向量版相同），PX 是一格像素佔幾個座標單位。

const PIX = (() => {
  const PX = 3, PX0 = PX;
  const INK = [11, 8, 6];
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - 0.5);
  const L = (() => { const v = [-0.5, -0.62, 0.6], n = Math.hypot(...v); return v.map(x => x / n); })();

  // ---------- 形狀：回傳該點是否在內，以及表面法線 ----------
  // 膠囊（肢段）：a→b，半徑 ra→rb
  const capsule = (ax, ay, bx, by, ra, rb = ra) => (x, y) => {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
    const cx = ax + dx * t, cy = ay + dy * t, r = ra + (rb - ra) * t;
    const ox = x - cx, oy = y - cy, d = Math.hypot(ox, oy);
    return d <= r ? [ox / r, oy / r] : null;
  };
  // 橢圓（可旋轉，角度單位度）
  const ellipse = (cx, cy, rx, ry, rot = 0) => {
    const c = Math.cos(rot * Math.PI / 180), s = Math.sin(rot * Math.PI / 180);
    return (x, y) => {
      const px = x - cx, py = y - cy, u = (px * c + py * s) / rx, v = (-px * s + py * c) / ry;
      if (u * u + v * v > 1) return null;
      return [u * c - v * s, u * s + v * c];
    };
  };
  // 多邊形（平面，只給一點斜度）
  const poly = (pts, tilt = [0, -0.2]) => (x, y) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside ? tilt : null;
  };

  // ---------- 戰鬥畫面的調色：幾乎褪成灰黑，只留下血、眼睛這類很紅的顏色 ----------
  // 灰階帶一點舊紙的暖色；紅色程度 = 紅色比其他兩色高出多少
  function grade(c) {
    const [r, g, b] = c, l = 0.3 * r + 0.59 * g + 0.11 * b;
    const red = Math.max(0, Math.min(1, (r - 1.6 * Math.max(g, b)) / 55));
    let ll = Math.pow(l / 255, 1.12) * 235; const s = 0.14; // 稍微壓暗
    if (ll > 160) ll = 160 + (ll - 160) * 0.5; // 亮部壓縮：鋼鐵的反光不要變成白紙
    const gr = [ll * 1.05 + (r - l) * s, ll * 1.0 + (g - l) * s, ll * 0.9 + (b - l) * s];
    return [0, 1, 2].map(i => Math.max(0, Math.min(255, Math.round(gr[i] + (c[i] - gr[i]) * red)))).concat(255);
  }

  // ---------- 繪製 ----------
  // spec = { box:[x0,y0,x1,y1], layers:[{ shape, ramp:[hex...], line? }], detail(d) , hole? }
  function render(spec, opt = {}) {
    const PX = spec.px || PX0; // 正面的大圖用比較細的格子（spec.px = 2）
    const [x0, y0, x1, y1] = spec.box;
    const W = Math.ceil((x1 - x0) / PX), H = Math.ceil((y1 - y0) / PX);
    const col = new Array(W * H).fill(null), id = new Int16Array(W * H).fill(-1);
    const lx = i => x0 + (i + 0.5) * PX, ly = j => y0 + (j + 0.5) * PX;
    spec.layers.forEach((ly_, k) => {
      const ramp = ly_.ramp.map(hex);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const n = ly_.shape(lx(i), ly(j));
        if (!n) continue;
        const [nx, ny] = n, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        let b = nx * L[0] + ny * L[1] + nz * L[2];
        const amb = spec.amb || 0.16;
        b = amb + (1 - amb) * Math.pow(Math.max(0, b), 1.35);
        b = Math.max(0, Math.min(0.999, b + BAYER[(j % 4) * 4 + (i % 4)] / ramp.length * 1.1 + (ly_.bias || 0)));
        let idx = Math.floor(b * ramp.length);
        if (ly_.pattern) idx = Math.max(0, Math.min(ramp.length - 1, idx + ly_.pattern(i, j)));
        col[j * W + i] = ramp[idx];
        id[j * W + i] = k;
      }
    });
    // 內部分界線：後面的層碰到前面的層，邊緣壓暗
    const out = col.slice();
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = id[j * W + i];
      if (k < 0) continue;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, c]) => {
        const ii = i + a, jj = j + c;
        return ii < 0 || jj < 0 || ii >= W || jj >= H ? -1 : id[jj * W + ii];
      });
      if (nb.some(v => v === -1)) out[j * W + i] = INK;                                   // 外輪廓
      else if (spec.layers[k].line !== false && nb.some(v => v > k && spec.layers[v].line !== false)) out[j * W + i] = INK; // 被前層壓住的邊
    }
    // 細節：直接點像素
    const set = (x, y, c) => { const i = Math.floor((x - x0) / PX), j = Math.floor((y - y0) / PX); if (i >= 0 && j >= 0 && i < W && j < H && id[j * W + i] >= 0) out[j * W + i] = typeof c === 'string' ? hex(c) : c; };
    const force = (x, y, c) => { const i = Math.floor((x - x0) / PX), j = Math.floor((y - y0) / PX); if (i >= 0 && j >= 0 && i < W && j < H) { out[j * W + i] = typeof c === 'string' ? hex(c) : c; if (id[j * W + i] < 0) id[j * W + i] = 0; } };
    const line = (ax, ay, bx, by, c, f = set) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / (PX * 0.6)) || 1; for (let t = 0; t <= n; t++) f(ax + (bx - ax) * t / n, ay + (by - ay) * t / n, c); };
    const has = (x, y) => { const i = Math.floor((x - x0) / PX), j = Math.floor((y - y0) / PX); return i >= 0 && j >= 0 && i < W && j < H && id[j * W + i] >= 0; };
    if (spec.detail) spec.detail({ set, force, line, has, PX });

    // 破損：在 (x,y) 挖出鋸齒狀的缺口。open=true 真的挖空（透出背景）；否則是翻開的肉
    if (opt.hole) {
      const [hx, hy, hr, open] = opt.hole;
      const jag = a => 0.72 + 0.28 * Math.sin(a * 5 + 1.3) * Math.cos(a * 3 - 0.4) + 0.12 * Math.sin(a * 11);
      const flesh = ['#2a0402', '#5a0a06', '#8e170c', '#b8361f'].map(hex), bone = hex('#e8dfc8'), boneD = hex('#9c9178');
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        if (id[j * W + i] < 0) continue;
        const dx = lx(i) - hx, dy = (ly(j) - hy) * 1.15, d = Math.hypot(dx, dy), R = hr * jag(Math.atan2(dy, dx));
        if (d < R - PX * 1.4) {
          if (open) { out[j * W + i] = null; id[j * W + i] = -1; }
          else { const k = Math.min(3, Math.floor((1 - d / R) * 4 + BAYER[(j % 4) * 4 + (i % 4)])); out[j * W + i] = flesh[Math.max(0, 3 - k)]; }
        } else if (d < R) out[j * W + i] = (i + j) % 3 ? bone : boneD;            // 碎骨邊
        else if (d < R + PX * 1.6 && open) out[j * W + i] = flesh[1 + ((i * 7 + j) % 2)]; // 翻開的肉
      }
      // 缺口下緣往下滴血
      for (let k = 0; k < 3; k++) {
        const sx = hx + (k - 1) * hr * 0.45, sy = hy + hr * 0.7;
        for (let t = 0; t < 4 + k * 2; t++) if (has(sx, sy + t * PX)) set(sx, sy + t * PX, t < 2 ? '#8e170c' : '#5a0a06');
      }
      // 挖空後重新描一次外輪廓
      if (open) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        if (id[j * W + i] < 0) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => { const ii = i + a, jj = j + c; return ii < 0 || jj < 0 || ii >= W || jj >= H || id[jj * W + ii] < 0; }) && Math.hypot(lx(i) - hx, (ly(j) - hy) * 1.15) > hr * 1.25) out[j * W + i] = INK;
      }
    }

    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d'), img = cx.createImageData(W, H);
    out.forEach((c, k) => { if (!c) return; img.data.set(opt.grade ? grade(c) : [c[0], c[1], c[2], 255], k * 4); });
    cx.putImageData(img, 0, 0);
    return `<image href="${cv.toDataURL()}" x="${x0}" y="${y0}" width="${W * PX}" height="${H * PX}" preserveAspectRatio="none" style="image-rendering:pixelated"/>`;
  }

  // ---------- 食屍鬼 ----------
  // 灰綠色的死皮、骨頭突起、肋骨、長爪。光從左上方來
  const SKIN = ['#0d0a0e', '#1a1619', '#2a2a26', '#3d4235', '#56604a', '#738062', '#97a382', '#c2c9a6'];
  const SKIN_D = ['#0a080b', '#141215', '#1f1f1c', '#2d3228', '#3f4737', '#55604a'];
  const BONE = ['#2a261c', '#5c5442', '#958a6e', '#c4b996', '#e9e0c4'];
  const CLAW = ['#0e0c0a', '#2a2420', '#4a3f36', '#7a6a58'];

  const limb = (pts, r0, r1, ramp, knobs = true) => {
    const layers = [];
    const n = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const ra = r0 + (r1 - r0) * i / n, rb = r0 + (r1 - r0) * (i + 1) / n;
      layers.push({ shape: capsule(...pts[i], ...pts[i + 1], ra, rb), ramp });
      if (knobs && i > 0) layers.push({ shape: ellipse(...pts[i], ra * 1.15, ra * 1.15), ramp, bias: 0.06 });
    }
    return layers;
  };
  const boxOf = (pts, pad) => {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
  };
  // 爪：兩格粗、彎曲，根部暗、尖端是骨色
  const claws = (x, y, dirs) => d => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) d.force(x + a * 3, y + b * 2, a === -1 && b === -1 ? '#4a5040' : '#2a2a24');
    dirs.forEach(([dx, dy]) => {
      for (let t = 0; t <= 1; t += 0.08) {
        const bend = Math.sin(t * Math.PI) * 2.5, X = x + dx * t + bend, Y = y + dy * t;
        const c = t < 0.45 ? '#1c1814' : t < 0.8 ? '#8a7d62' : '#e9e0c4';
        d.force(X, Y, c); if (t < 0.6) d.force(X + 3, Y, '#0b0806');
      }
    });
  };

  const GHOUL = {
    torso: {
      hurt: [12, -112, 14],
      box: [-46, -170, 66, -56],
      layers: [
        { shape: ellipse(-14, -84, 20, 15, -10), ramp: SKIN },
        { shape: ellipse(10, -108, 40, 30, -28), ramp: SKIN },
        { shape: ellipse(38, -128, 20, 17, -10), ramp: SKIN, bias: 0.03 },
        ...[[-26, -104], [-16, -122], [-3, -136], [12, -146], [28, -150], [44, -146]].map(([x, y], i) => ({ shape: ellipse(x, y, 5.5 - i * 0.3, 4.5, -30), ramp: BONE })),
      ],
      detail: d => {
        // 肋骨：一條暗線加一條亮線
        for (let k = 0; k < 4; k++) {
          const y = -122 + k * 11, x = -6 + k * 2;
          for (let t = 0; t <= 1; t += 0.05) {
            const X = x + t * (30 - k * 2), Y = y + Math.sin(t * Math.PI) * (6 - k) + t * 3;
            d.set(X, Y, '#1a1d16'); d.set(X, Y + 3, '#8d987a');
          }
        }
        // 縫線般的舊傷、凹陷的肚子
        d.line(-20, -92, -8, -80, '#4a1a12'); d.line(-14, -96, -14, -86, '#2a0a06');
        d.line(30, -100, 40, -112, '#2a2d22');
      },
    },
    head: {
      hurt: [55, -140, 17, true],
      box: [34, -150, 96, -90],
      layers: [
        { shape: ellipse(62, -124, 24, 17, -12), ramp: SKIN },
        { shape: ellipse(76, -106, 15, 7, 8), ramp: SKIN_D, line: false },
        { shape: poly([[56, -114], [72, -112], [92, -118], [90, -104], [74, -98], [58, -104]]), ramp: ['#120604', '#1e0a06', '#2e100a'], line: false },
      ],
      detail: d => {
        // 牙：上下兩排
        for (let x = 60; x <= 88; x += 4.5) { d.set(x, -113 + (x - 60) * -0.12, '#e9e0c4'); d.set(x, -110 + (x - 60) * -0.12, '#b9ad8e'); }
        for (let x = 63; x <= 84; x += 5) { d.set(x, -101, '#d6cdb0'); d.set(x, -104, '#9c9178'); }
        // 深陷的眼窩與發光的眼
        for (let y = -132; y <= -120; y += 3) for (let x = 64; x <= 78; x += 3) if (Math.hypot((x - 71) / 7, (y - 126) / 5) < 1) d.set(x, y, '#0a0604');
        d.set(71, -126, '#ffe9a0'); d.set(74, -126, '#e08a2a'); d.set(68, -126, '#a04a10'); d.set(71, -123, '#a04a10');
        // 眉骨、稀疏的頭髮
        d.line(62, -133, 80, -130, '#a9b394');
        [[46, -136, 42, -152], [52, -139, 54, -156], [58, -140, 64, -155]].forEach(([a, b, c, e]) => d.line(a, b, c, e, '#1a1610', d.force));
        // 鼻孔
        d.set(88, -121, '#0a0604'); d.set(85, -120, '#0a0604');
      },
    },
    armR: (() => { const pts = [[36, -126], [62, -100], [72, -58], [76, -32]]; return { hurt: [66, -84, 8], box: boxOf([...pts, [62, -8], [92, -12]], 12), layers: limb(pts, 8.5, 5.5, SKIN), detail: claws(76, -30, [[-7, 16], [3, 18], [12, 13]]) }; })(),
    armL: (() => { const pts = [[18, -118], [0, -86], [6, -48], [10, -24]]; return { hurt: [2, -72, 7], box: boxOf([...pts, [0, -4], [22, -6]], 12), layers: limb(pts, 7.5, 5, SKIN_D), detail: claws(10, -22, [[-7, 14], [2, 16], [10, 12]]) }; })(),
    legR: (() => { const pts = [[4, -74], [20, -40], [24, -8]]; return { hurt: [14, -54, 9], box: boxOf([...pts, [36, 2], [14, 2]], 12), layers: limb(pts, 10.5, 6, SKIN), detail: claws(26, -6, [[-8, 5], [4, 6], [13, 4]]) }; })(),
    legL: (() => { const pts = [[-12, -70], [-26, -34], [-14, -8]]; return { hurt: [-20, -50, 8], box: boxOf([...pts, [-26, 2], [-2, 2]], 12), layers: limb(pts, 9, 5.5, SKIN_D), detail: claws(-14, -6, [[-9, 5], [0, 6], [9, 5]]) }; })(),
  };

  // ---------- 材質 ----------
  const STEEL = ['#0b0c0e', '#1c2024', '#30363c', '#4b545c', '#6d7882', '#97a2ab', '#c3cbd1', '#eef2f4'];
  const MAILR = ['#0b0c0e', '#1a1d20', '#2b3034', '#41484e', '#5e676e', '#838c93'];
  const LEATHER = ['#100906', '#22150c', '#382314', '#52351e', '#6e4a2a', '#8e6339', '#b0834e'];
  const CLOTH = ['#0c0a08', '#1a1511', '#2a221b', '#3b3027', '#4e4135', '#655546'];
  const QUILT = ['#120e09', '#262014', '#3a3020', '#50432d', '#685838', '#827048'];
  const HSKIN = ['#3a2218', '#5c3826', '#7e5036', '#a06a4a', '#bf8a64', '#d9a982', '#efc8a2'];
  // 獸人的灰綠皮膚：穿上同一套分層護甲，露出來的臉和手換成這個色階
  const OSKIN = ['#141a10', '#243020', '#36452c', '#4b5c3a', '#62744a', '#7d8f5e', '#9aac78'];
  let SKN = HSKIN;
  const RED = ['#120303', '#2a0705', '#460c09', '#68130e', '#8c1b14', '#b02a1d', '#cc4430'];
  const GOLD = ['#2a1a06', '#5a3e12', '#8a6420', '#b88a34', '#e0b858', '#f6dc90'];
  const WOOD = ['#100905', '#22150a', '#382312', '#50341b', '#6a4826', '#865e33'];
  const FLESH = ['#140806', '#2c140e', '#4a261b', '#6a3c2b', '#8c5741', '#ae775a', '#cc9a7a', '#e6bea0'];
  const BURLAP = ['#110b06', '#271b0f', '#3f2e1a', '#584227', '#735936', '#8f7248'];
  const APRON = ['#0c0705', '#1a100b', '#2a1a12', '#3a261a', '#4c3324'];
  const mailPat = (i, j) => ((i + (j % 2)) % 2 ? -1 : 0) + (j % 3 === 0 ? -1 : 0);
  const quiltPat = (i, j) => ((i + j) % 5 === 0 || (i - j + 100) % 5 === 0 ? -2 : 0);
  const MAT = { none: CLOTH, cap: LEATHER, leath: LEATHER, gambeson: QUILT, coif: MAILR, mail: MAILR, helm: STEEL, plate: STEEL };
  const PAT = { coif: mailPat, mail: mailPat, gambeson: quiltPat };
  const mat = (k, extra = {}) => ({ ramp: MAT[k || 'none'], pattern: PAT[k], ...extra });

  // ---------- 騎士（玩家）----------
  // 幾何跟向量版相同：面向右方、腳底 y=0
  // 全身板甲的外型固定；裝備等級只換鋼材：破舊鐵 → 黑鋼 → 亮鋼
  const IRON = ['#0a0908', '#171513', '#25221f', '#36322d', '#4a453e', '#625b52', '#7e756a', '#9a9083'];
  const DSTEEL = ['#08090a', '#13161a', '#20252a', '#30373d', '#454e55', '#5f6a71', '#808b92', '#aeb8be'];
  const tier = k => (k === 'plate' || k === 'helm') ? DSTEEL : (!k || k === 'none') ? IRON : DSTEEL;
  const lames = (i, j) => (j % 5 === 0 ? -1 : 0);
  // 成套護甲的顏色
  const TINT = {
    HUNT: ['#0c0d08', '#1a1d12', '#2a2f1c', '#3c4228', '#515934', '#6a7244'],
    BRONZE: ['#140c04', '#2e1c0a', '#4e3214', '#704a1e', '#94662a', '#b8873c', '#dcae5c'],
    BRIGHT: STEEL, LEATHER,
    BLACK: ['#040405', '#0a0b0d', '#121417', '#1b1e22', '#262a30', '#343a41', '#4a5058', '#666d76'],
    GOTH: ['#0d0e10', '#22262b', '#3a4148', '#58626b', '#7c8892', '#a6b2ba', '#d0d8de', '#f4f8fa'],
    WHITE: ['#1a1814', '#3c3830', '#6a6456', '#9a9282', '#c8c0ae', '#e8e2d4'],
  };
  // ---------- 騎士：一層一層穿上去 ----------
  // 每個部位依序疊：身體 → 內襯 → 身甲（鎖甲／板甲）→ 外衣 → 頭盔／臂甲／腿甲。每一件護甲畫出自己的形制
  const LINEN = ['#14110c', '#2e2920', '#4c4536', '#6c634e', '#8e8468', '#b0a684', '#d2c9a8'];
  const JACK = ['#0f0c08', '#221c12', '#3a2f1e', '#54452c', '#6e5c3b', '#8a754c'];
  const BLUE = ['#04060d', '#0a1022', '#121c3a', '#1c2a54', '#283a70', '#38508e', '#4e68a8'];
  const VELVET = ['#080204', '#18050a', '#2c0a12', '#44101c', '#5e1826', '#7a2232'];
  const HOSE = ['#0a0808', '#171112', '#26191a', '#372324', '#4a2f2f', '#5e3c3a'];
  const BLK = TINT.BLACK, WHT = TINT.WHITE;
  const uni = (...sh) => (x, y) => { for (const f of sh) { const n = f(x, y); if (n) return n; } return null; };
  const cut = (sh, keep) => (x, y) => keep(x, y) ? sh(x, y) : null;
  const flute = (i, j) => (i % 4 === 0 ? -2 : i % 4 === 1 ? 1 : 0);
  const fluteH = (i, j) => (j % 4 === 0 ? -2 : j % 4 === 1 ? 1 : 0);
  const strips = (i, j) => (i % 3 === 0 ? -2 : 0);
  const MAILL = { ramp: MAILR, pattern: mailPat };
  // 各件板甲的鋼材：早期的鐵比較暗，白甲亮，黑甲燻黑
  const METAL = {
    nasal: IRON, cervelliere: IRON, kettle: IRON, greathelm: DSTEEL, sugarloaf: DSTEEL, bascinet: DSTEEL,
    hounskull: STEEL, greatbascinet: STEEL, barbute: STEEL, sallet: STEEL, armet: STEEL, close: STEEL, burgonet: DSTEEL,
    splinted: DSTEEL, earlyplate: STEEL, milanese: STEEL, gothic: STEEL, maximilian: STEEL, munition: BLK, globose: STEEL, tassets: BLK,
  };
  const UNDER = { gambeson: { ramp: QUILT, pattern: quiltPat }, doublet: { ramp: VELVET }, jack: { ramp: JACK, pattern: (i, j) => ((i + j) % 4 === 0 || (i - j + 100) % 4 === 0 ? -2 : 0) }, none: { ramp: LINEN } };
  const under = eq => UNDER[eq.under] || UNDER.none;
  const face = (x = 3, y = -190, rx = 12, ry = 16) => ({ shape: ellipse(x, y, rx, ry), ramp: SKN, bias: 0.15 });
  const faceDetail = (d, dx = 0) => {
    if (SKN === OSKIN) { d.set(12 + dx, -192, '#d8a020'); d.line(3 + dx, -197, 14 + dx, -195, '#141a10'); d.line(8 + dx, -179, 14 + dx, -180, '#141a10'); d.force(9 + dx, -183, '#e8dcc0'); d.force(9 + dx, -186, '#e8dcc0'); d.force(14 + dx, -183, '#e8dcc0'); return; } // 黃眼、獠牙
    d.set(12 + dx, -192, '#0b0806'); d.line(4 + dx, -198, 13 + dx, -197, '#2a1a10'); d.line(14 + dx, -188, 15 + dx, -184, '#7a4a30'); d.line(9 + dx, -179, 13 + dx, -179, '#3a1a10');
  };
  const slit = (d, x0, x1, y, hi) => { d.line(x0, y, x1, y, '#030303'); d.line(x0, y + 1.2, x1, y + 1.2, '#030303'); if (hi) d.line(x0, y - 3, x1 - 2, y - 3, hi); };
  const holes = (d, xs, ys) => xs.forEach(x => ys.forEach(y => d.set(x, y, '#050505')));
  // 紋章外衣的顏色
  const HERALD = { surcoat: [RED, GOLD], templar: [WHT, RED], jupon: [BLUE, GOLD], tabard: [RED, GOLD] };

  function headSpec(eq) {
    const H = eq.head || 'none', M = METAL[H] || STEEL;
    const L = [], det = [];
    const coif = () => { L.push({ shape: ellipse(0, -172, 19, 8), ...MAILL }, { shape: ellipse(1, -189, 17, 21), ...MAILL }, { shape: ellipse(9, -189, 7, 10), ramp: SKN, line: false, bias: 0.2 }); det.push(d => { d.set(12, -191, '#0b0806'); d.line(13, -186, 14, -183, '#7a4a30'); }); };
    const gorget = (y = -170) => L.push({ shape: ellipse(0, y, 17, 7), ramp: M, pattern: lames, bias: -0.04 });
    switch (H) {
      case 'none':
        L.push(face(), { shape: ellipse(0, -201, 13, 7, -10), ramp: HOSE.slice(0, 3) }); det.push(d => faceDetail(d)); break;
      case 'arming_cap':
        L.push({ shape: ellipse(-3, -193, 13, 15), ramp: LINEN, pattern: quiltPat }, face(5, -189, 11, 15), { shape: ellipse(0, -203, 14, 7, -8), ramp: LINEN, pattern: quiltPat });
        det.push(d => { faceDetail(d, 1); d.line(-2, -190, 4, -176, '#3a342a'); }); break;
      case 'coif': coif(); break;
      case 'nasal':
        coif();
        L.push({ shape: poly([[-16, -194], [17, -195], [13, -207], [1, -222], [-11, -209]], [0.25, -0.3]), ramp: M });
        L.push({ shape: poly([[-16, -199], [17, -199], [17, -194], [-16, -194]], [0, -0.1]), ramp: M, bias: -0.05 });
        L.push({ shape: poly([[13, -197], [17.5, -197], [17.5, -179], [14, -179]], [0.6, -0.1]), ramp: M, bias: 0.1 });
        det.push(d => { d.line(-6, -208, 0, -219, M[M.length - 1]); [-12, -4, 4, 12].forEach(x => d.set(x, -196, M[1])); }); break;
      case 'cervelliere':
        coif();
        L.push({ shape: cut(ellipse(1, -199, 17, 14), (x, y) => y < -196), ramp: M });
        det.push(d => { d.line(-8, -208, 2, -212, M[M.length - 1]); [-12, -4, 6, 13].forEach(x => d.set(x, -198, M[1])); }); break;
      case 'kettle':
        coif();
        L.push({ shape: cut(ellipse(1, -202, 15, 14), (x, y) => y < -198), ramp: M });
        L.push({ shape: ellipse(1, -198, 28, 5, -4), ramp: M, bias: -0.06 });
        det.push(d => { d.line(-24, -198, 26, -200, M[M.length - 2]); d.line(-6, -213, 2, -215, M[M.length - 1]); [-10, -2, 6].forEach(x => d.set(x, -201, M[1])); }); break;
      case 'greathelm': case 'sugarloaf': {
        L.push({ shape: ellipse(0, -170, 19, 8), ...MAILL });
        if (H === 'greathelm') L.push({ shape: poly([[-16, -214], [19, -214], [22, -176], [-17, -173]], [0.35, -0.15]), ramp: M }, { shape: ellipse(1, -214, 17.5, 3.5), ramp: M, bias: -0.12 });
        else L.push({ shape: poly([[-16, -202], [19, -202], [22, -176], [-17, -173]], [0.35, -0.15]), ramp: M }, { shape: cut(ellipse(1, -200, 18, 24), (x, y) => y < -200), ramp: M, bias: 0.04 });
        det.push(d => {
          slit(d, 4, 23, -199, M[M.length - 1]); slit(d, 4, 23, -194);
          d.line(13, H === 'greathelm' ? -213 : -220, 13, -177, '#b88a34'); d.line(14, -207, 14, -177, '#e0b858'); d.line(2, -197, 22, -197, '#b88a34');
          holes(d, [17, 20], [-188, -185, -182]); holes(d, [7, 10], [-186, -183]);
          d.line(-12, -210, -13, -178, M[M.length - 2]);
        }); break;
      }
      case 'bascinet':
        L.push({ shape: ellipse(0, -172, 21, 10), ...MAILL }, { shape: poly([[-17, -194], [-19, -172], [20, -172], [18, -184], [12, -186]], [0, 0]), ...MAILL });
        L.push({ shape: ellipse(10, -188, 8, 11), ramp: SKN, line: false, bias: 0.25 });
        L.push({ shape: cut(ellipse(-1, -201, 16, 22, -18), (x, y) => y < -194 || x < -8), ramp: M });
        det.push(d => { d.set(12, -191, '#0b0806'); [-14, -8, -2, 4, 10, 16].forEach(x => d.set(x, -194, '#e0b858')); d.line(-10, -216, -4, -204, M[M.length - 1]); }); break;
      case 'hounskull':
        L.push({ shape: ellipse(0, -172, 21, 10), ...MAILL }, { shape: poly([[-17, -194], [-19, -172], [20, -172], [18, -184]], [0, 0]), ...MAILL });
        L.push({ shape: ellipse(-1, -201, 16, 22, -18), ramp: M });
        L.push({ shape: uni(ellipse(14, -192, 15, 14), poly([[18, -204], [39, -191], [18, -178]], [0.75, -0.1])), ramp: M, bias: 0.06 });
        det.push(d => { slit(d, 10, 26, -199, M[M.length - 1]); holes(d, [24, 28, 32], [-189, -185]); holes(d, [20, 24], [-182]); d.line(18, -203, 36, -192, M[M.length - 2]); d.set(0, -196, '#e0b858'); [-14, -8, -2].forEach(x => d.set(x, -181, '#e0b858')); }); break;
      case 'greatbascinet':
        L.push({ shape: poly([[-19, -180], [21, -180], [25, -162], [-23, -162]], [0, -0.1]), ramp: M, pattern: lames });
        L.push({ shape: ellipse(0, -196, 18, 22, -10), ramp: M });
        L.push({ shape: uni(ellipse(14, -191, 14, 14), poly([[18, -202], [32, -191], [18, -179]], [0.7, -0.1])), ramp: M, bias: 0.06 });
        det.push(d => { slit(d, 10, 26, -197, M[M.length - 1]); holes(d, [22, 26], [-188, -184]); d.line(-8, -214, 0, -217, M[M.length - 1]); d.set(1, -194, '#e0b858'); }); break;
      case 'barbute':
        L.push({ shape: ellipse(1, -194, 17, 22), ramp: M });
        L.push({ shape: poly([[6, -202], [20, -202], [20, -193], [16.5, -193], [16.5, -174], [10, -174], [10, -193], [6, -193]], [0.3, 0]), ramp: ['#0b0806', '#1e120c', '#3a2418', '#5c3826'], line: false, bias: -0.25 });
        det.push(d => { d.set(14, -198, '#e9c49a'); d.line(-2, -216, 0, -173, M[M.length - 1]); d.line(-10, -210, -14, -180, M[M.length - 3]); d.line(7, -202, 19, -202, '#030303'); }); break;
      case 'sallet':
        L.push({ shape: uni(ellipse(1, -198, 17, 16), poly([[-15, -202], [-10, -186], [-24, -180], [-38, -175], [-38, -181], [-30, -189]], [-0.35, -0.35]), poly([[-16, -199], [18, -199], [19, -188], [-12, -188]], [0.2, -0.2])), ramp: M });
        L.push({ shape: poly([[-4, -190], [18, -190], [23, -181], [15, -170], [-2, -167], [-10, -176]], [0.4, -0.2]), ramp: M, bias: 0.05 });
        det.push(d => { slit(d, 6, 19, -196, M[M.length - 1]); d.line(-8, -211, -2, -213, M[M.length - 1]); d.line(-26, -184, -36, -177, M[M.length - 2]); d.line(-4, -189, 18, -189, '#e0b858'); d.line(-6, -176, 14, -172, M[2]); }); break;
      case 'armet':
        gorget();
        L.push({ shape: ellipse(1, -195, 17, 21), ramp: M });
        L.push({ shape: poly([[4, -205], [20, -203], [25, -190], [20, -179], [4, -181]], [0.55, -0.1]), ramp: M, bias: 0.06 });
        L.push({ shape: ellipse(-14, -178, 5.5, 5.5), ramp: M, bias: 0.1 });
        det.push(d => { slit(d, 8, 23, -196, M[M.length - 1]); d.line(-2, -215, 0, -182, M[M.length - 1]); d.line(4, -181, 20, -180, M[1]); holes(d, [16, 20], [-186]); }); break;
      case 'close':
        gorget();
        L.push({ shape: ellipse(1, -195, 17, 21), ramp: M });
        L.push({ shape: poly([[-12, -212], [-3, -222], [10, -216], [12, -210], [-10, -208]], [0, -0.5]), ramp: M, bias: 0.05 });
        L.push({ shape: poly([[4, -206], [24, -198], [22, -191], [4, -191]], [0.1, -0.35]), ramp: M, bias: 0.08 });
        L.push({ shape: poly([[2, -191], [22, -191], [24, -182], [16, -173], [2, -175]], [0.15, -0.15]), ramp: M });
        det.push(d => { slit(d, 8, 23, -198); d.line(2, -191, 22, -191, '#030303'); holes(d, [10, 14, 18], [-186, -182]); d.line(-6, -217, 6, -214, M[M.length - 1]); d.line(-12, -204, -14, -182, M[M.length - 2]); }); break;
      case 'burgonet':
        L.push(face(8, -187, 10, 13));
        L.push({ shape: uni(cut(ellipse(0, -198, 17, 16), (x, y) => y < -190), poly([[-16, -199], [-12, -188], [-26, -182], [-31, -179], [-29, -188]], [-0.35, -0.3])), ramp: M });
        L.push({ shape: poly([[-12, -207], [-7, -219], [5, -219], [11, -207]], [0, -0.5]), ramp: M, bias: 0.05 });
        L.push({ shape: poly([[8, -197], [30, -194], [28, -190], [10, -191]], [0.2, -0.5]), ramp: M, bias: 0.04 });
        L.push({ shape: poly([[-5, -191], [4, -191], [6, -177], [-1, -172], [-7, -180]], [0.3, -0.1]), ramp: M });
        det.push(d => { d.set(14, -189, '#0b0806'); d.line(16, -184, 17, -181, '#7a4a30'); d.line(11, -177, 15, -177, '#3a1a10'); [2, 6].forEach(k => d.set(0, -186 + k, '#e0b858')); d.line(-10, -216, 2, -220, M[M.length - 1]); d.line(-12, -204, 8, -204, M[1]); }); break;
      default: L.push(face()); det.push(d => faceDetail(d));
    }
    return { amb: 0.3, hurt: [0, -210, 13, true], box: [-40, -230, 42, -158], layers: L, detail: d => det.forEach(f => f(d)) };
  }

  function torsoSpec(eq) {
    const T = eq.torso || 'none', C = eq.coat || 'none', U = under(eq), M = METAL[T] || STEEL;
    const L = [], det = [];
    const G = eq.legs || 'none';
    const hipR = G === 'chausses' ? MAILL : G === 'none' || G === 'tassets' ? { ramp: HOSE } : G === 'poleyns' || G === 'splinted' ? { ramp: QUILT } : { ramp: METAL[G] || STEEL };
    L.push({ shape: ellipse(-1, -86, 24, 9), ...hipR });
    // 內襯
    const body = r => [{ shape: ellipse(0, -114, 21, 24), ...r }, { shape: ellipse(0, -144, 34, 22), ...r }];
    L.push(...body(U));
    if (eq.under === 'gambeson' || eq.under === 'jack') L.push({ shape: poly([[-24, -96], [24, -96], [26, -72], [-26, -72]], [0, 0.1]), ...U });
    if (eq.under === 'doublet' && T === 'none' && C === 'none') det.push(d => [-150, -138, -126, -114].forEach(y => d.set(2, y, '#e0b858')));
    // 身甲
    const belt = y => det.push(d => { d.line(-22, y, 22, y, '#1a100a'); d.line(-2, y - 2, 4, y - 2, '#e0b858'); d.line(-2, y, 4, y, '#b88a34'); });
    const fauld = (y0, y1, r = M, pat = lames, w = 24) => L.push({ shape: poly([[-w, y0], [w, y0], [w + 4, y1], [-w - 4, y1]], [0, 0.1]), ramp: r, pattern: pat });
    const backPlate = r => L.push({ shape: poly([[-32, -166], [32, -166], [24, -122], [-24, -122]], [0, -0.25]), ramp: r, bias: -0.1 });
    switch (T) {
      case 'haubergeon':
        L.push(...body(MAILL), { shape: poly([[-24, -98], [24, -98], [27, -76], [-27, -76]], [0, 0.1]), ...MAILL }); break;
      case 'hauberk':
        L.push(...body(MAILL), { shape: poly([[-25, -100], [25, -100], [31, -48], [-31, -48]], [0, 0.15]), ...MAILL });
        det.push(d => { d.line(3, -76, 3, -50, '#0b0c0e'); d.line(4, -76, 4, -50, '#0b0c0e'); }); break;
      case 'coatofplates':
        L.push(...body(MAILL), { shape: poly([[-24, -98], [24, -98], [27, -78], [-27, -78]], [0, 0.1]), ...MAILL });
        L.push({ shape: ellipse(0, -142, 31, 20), ramp: LEATHER }, { shape: ellipse(0, -116, 20, 20), ramp: LEATHER });
        det.push(d => { for (let y = -154; y <= -102; y += 8) for (let x = -20; x <= 22; x += 7) if (d.has(x, y)) d.set(x, y, '#c9a45a'); [-136, -118].forEach(y => d.line(-22, y, 22, y, '#100906')); }); break;
      case 'brigandine':
        L.push({ shape: ellipse(0, -142, 32, 21), ramp: VELVET }, { shape: ellipse(0, -114, 21, 22), ramp: VELVET }, { shape: poly([[-24, -100], [24, -100], [27, -82], [-27, -82]], [0, 0.1]), ramp: VELVET });
        det.push(d => { for (let y = -156; y <= -86; y += 6) for (let x = -24 + (y % 12 ? 3 : 0); x <= 26; x += 6) if (d.has(x, y)) d.set(x, y, y % 12 ? '#e0b858' : '#b88a34'); d.line(0, -160, 0, -86, '#080204'); }); break;
      case 'globose':
        backPlate(M); fauld(-104, -78);
        L.push({ shape: ellipse(4, -130, 26, 32), ramp: M, bias: 0.04 });
        det.push(d => { d.line(4, -160, 4, -104, M[7]); d.line(-12, -152, -16, -116, M[2]); d.line(-22, -102, 22, -102, '#1a100a'); [-96, -88].forEach(y => d.line(-26, y, 26, y, '#050505')); }); break;
      case 'milanese':
        backPlate(M); fauld(-102, -62, M, lames, 25);
        L.push({ shape: ellipse(2, -140, 26, 27), ramp: M, bias: 0.05 });
        L.push({ shape: cut(ellipse(1, -104, 24, 28), (x, y) => y > -128 && y < -100), ramp: M, bias: 0.02 });
        det.push(d => { d.line(3, -164, 2, -132, M[7]); d.line(-18, -127, 22, -127, M[7]); [-94, -86, -78, -70].forEach(y => d.line(-28, y, 28, y, '#050505')); d.line(1, -94, 1, -62, '#050505'); }); break;
      case 'gothic':
        backPlate(M); fauld(-102, -76, M, lames, 20);
        L.push({ shape: ellipse(4, -142, 25, 24), ramp: M, bias: 0.05, pattern: flute }, { shape: ellipse(1, -112, 17, 16), ramp: M, pattern: flute });
        L.push({ shape: poly([[-17, -104], [19, -104], [3, -140]], [0, -0.2]), ramp: M, bias: 0.08, pattern: flute });
        det.push(d => { d.line(-17, -104, 3, -140, '#b88a34'); d.line(19, -104, 3, -140, '#b88a34'); d.line(-20, -164, 24, -164, '#b88a34'); [-94, -86].forEach(y => d.line(-24, y, 24, y, '#050505')); for (let x = -20; x <= 20; x += 5) d.set(x, -78, '#b88a34'); }); break;
      case 'maximilian':
        backPlate(M); fauld(-102, -66, M, (i, j) => lames(i, j) + flute(i, j), 25);
        L.push({ shape: ellipse(3, -138, 28, 30), ramp: M, bias: 0.05, pattern: flute });
        det.push(d => { d.line(4, -166, 3, -112, M[7]); d.line(-24, -110, 26, -110, '#050505'); [-94, -86, -78].forEach(y => d.line(-28, y, 28, y, '#050505')); }); break;
      case 'munition':
        backPlate(M); fauld(-102, -86);
        L.push({ shape: ellipse(2, -138, 26, 28), ramp: M, bias: 0.05 });
        det.push(d => { d.line(3, -164, 2, -114, M[6]); [[-14, -150], [16, -148], [-6, -124], [10, -118]].forEach(([x, y]) => d.set(x, y, '#5a1010')); [-22, -12, 12, 22].forEach(x => d.set(x, -104, '#9a9083')); }); break;
    }
    // 外衣：蓋在最外面
    const [F, Ch] = HERALD[C] || [];
    if (C === 'surcoat' || C === 'templar') {
      L.push({ shape: poly([[-25, -166], [-12, -168], [0, -160], [12, -168], [25, -166], [22, -112], [28, -56], [-28, -56], [-22, -112]], [0, -0.1]), ramp: F, pattern: (i, j) => (i % 9 === 0 && j > 40 ? -1 : 0) });
      det.push(d => { const c = Ch[Ch.length - 2]; d.line(1, -154, 1, -112, c); d.line(2, -154, 2, -112, c); d.line(-11, -138, 13, -138, c); d.line(-11, -137, 13, -137, c); d.line(-4, -72, -6, -56, F[1]); d.line(6, -72, 8, -56, F[1]); });
      belt(-104);
    } else if (C === 'jupon') {
      L.push({ shape: ellipse(0, -144, 33, 21), ramp: F, pattern: fluteH }, { shape: ellipse(0, -114, 21, 23), ramp: F, pattern: fluteH }, { shape: poly([[-24, -100], [24, -100], [27, -80], [-27, -80]], [0, 0.1]), ramp: F, pattern: fluteH });
      det.push(d => { [[-12, -146], [14, -146], [1, -120], [-8, -92], [12, -92]].forEach(([x, y]) => { for (let a = -1; a <= 1; a++) { d.set(x + a * 3, y, Ch[4]); d.set(x, y + a * 3, Ch[4]); } }); d.line(-26, -86, 26, -86, '#b88a34'); for (let x = -22; x <= 22; x += 6) d.set(x, -86, '#f6dc90'); });
    } else if (C === 'tabard') {
      L.push({ shape: poly([[-22, -164], [24, -164], [25, -76], [-23, -76]], [0, -0.1]), ramp: F });
      L.push({ shape: poly([[1, -164], [24, -164], [24.5, -120], [1, -120]], [0, -0.1]), ramp: Ch, line: false });
      L.push({ shape: poly([[-23, -120], [1, -120], [1, -76], [-23, -76]], [0, -0.1]), ramp: Ch, line: false });
      det.push(d => { d.line(1, -164, 1, -76, '#0b0806'); d.line(-22, -120, 24, -120, '#0b0806'); });
    } else if (!/^(globose|milanese|gothic|maximilian|munition|brigandine)$/.test(T)) belt(T === 'hauberk' ? -100 : -97);
    if (/^(globose|milanese|gothic|maximilian|munition)$/.test(T) && C === 'none') det.push(d => d.line(-2, -100, 4, -100, '#b88a34'));
    return { amb: 0.3, hurt: [6, -132, 13], box: [-40, -176, 40, -44], layers: L, detail: d => det.forEach(f => f(d)) };
  }

  function armSpec(eq, id) {
    const R = id === 'armR', sh = !R && eq.shield && eq.shield !== 'none' && eq.shield;
    const far = !R && !sh;
    let pts = R ? [[18, -154], [22, -122], [40, -106]] : sh ? [[-24, -154], [-24, -126], [-2, -114]] : [[0, -152], [24, -142], [44, -130]];
    // 雙手武器：左手伸過胸前握住柄（兩段手臂的關節用三角形算出手肘，手肘往下彎）
    if (!R && !sh && eq._grip) {
      const S = [2, -150], H = eq._grip, dx = H[0] - S[0], dy = H[1] - S[1], d = Math.hypot(dx, dy), l = Math.max(30, d / 2 + 1);
      const h = Math.sqrt(l * l - (d / 2) ** 2), n = dy > 0 ? [dy / d, -dx / d] : [-dy / d, dx / d];
      const E = [S[0] + dx / 2 + n[0] * h * (n[1] > 0 ? 1 : -1), S[1] + dy / 2 + n[1] * h * (n[1] > 0 ? 1 : -1)];
      pts = [S, E, H];
    }
    const s = far ? (eq._grip ? 0.92 : 0.8) : 1, bz = far ? (eq._grip ? -0.08 : -0.18) : 0;
    const A = eq.arms || 'none', T = eq.torso || 'none', M = METAL[A] || STEEL;
    const L = [], det = [];
    const up = (r, k = 1) => L.push({ shape: capsule(...pts[0], ...pts[1], 10.5 * s * k, 9 * s * k), ...r, bias: (r.bias || 0) + bz });
    const lo = (r, k = 1) => L.push({ shape: capsule(...pts[1], ...pts[2], 9 * s * k, 8 * s * k), ...r, bias: (r.bias || 0) + bz });
    const blob = (p, rx, ry, r, extra = {}) => L.push({ shape: ellipse(p[0], p[1], rx * s, ry * s, extra.rot || 0), ...r, bias: (extra.bias || 0) + bz, ...(extra.pattern ? { pattern: extra.pattern } : {}) });
    // 袖子：內襯的袖子，鎖子甲的袖子蓋上去
    const sl = under(eq);
    up(sl); lo(sl);
    if (T === 'hauberk' || T === 'coatofplates') { up(MAILL, 1.04); lo(MAILL, 1.04); }
    if (T === 'haubergeon') { up(MAILL, 1.04); L.push({ shape: capsule(...pts[1], (pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2, 9.4 * s, 9 * s), ...MAILL, bias: bz }); }
    // 手：鎖子手套、皮手套或光手
    const hand = T === 'hauberk' ? MAILL : A === 'none' ? { ramp: SKN, bias: 0.1 } : { ramp: LEATHER.slice(0, 5) };
    const hi = M[M.length - 1];
    switch (A) {
      case 'leather':
        lo({ ramp: LEATHER }, 1.08); blob(pts[1], 8, 7.5, { ramp: LEATHER }, { bias: 0.08 });
        blob(pts[2], 8.5, 8.5, hand);
        det.push(d => { const [a, b] = [pts[1], pts[2]]; for (let t = 0.3; t < 0.9; t += 0.25) d.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 6 * s, '#c9a45a'); }); break;
      case 'splinted':
        up({ ramp: M, pattern: strips }, 1.06); lo({ ramp: M, pattern: strips }, 1.08);
        blob(pts[1], 9.5, 9.5, { ramp: M }, { bias: 0.12 }); blob(pts[0], 13, 9, { ramp: M }, { rot: R ? 15 : -10 });
        blob(pts[2], 8.5, 8.5, { ramp: LEATHER.slice(0, 5) });
        det.push(d => d.set(pts[1][0], pts[1][1], '#e0b858')); break;
      case 'earlyplate': case 'milanese': case 'gothic': case 'maximilian': case 'munition': {
        const pat = A === 'gothic' || A === 'maximilian' ? flute : null;
        up({ ramp: M, ...(pat ? { pattern: pat } : {}) }, 1.04); lo({ ramp: M, bias: 0.04, ...(pat ? { pattern: pat } : {}) }, 1.06);
        // 護肘
        if (A === 'gothic') L.push({ shape: poly([[pts[1][0] - 2, pts[1][1] - 14 * s], [pts[1][0] - 16 * s, pts[1][1] + 2], [pts[1][0] - 2, pts[1][1] + 12 * s]], [-0.4, -0.2]), ramp: M, bias: 0.08 + bz });
        if (A === 'milanese') L.push({ shape: ellipse(pts[1][0] - 5 * s, pts[1][1] + 2, 11 * s, 13 * s, -20), ramp: M, bias: 0.06 + bz });
        blob(pts[1], 10, 9.5, { ramp: M }, { bias: 0.12 });
        // 鐵手套
        if (A === 'munition') blob(pts[2], 8.5, 8.5, { ramp: LEATHER.slice(0, 5) });
        else blob(pts[2], 9.5, 9, { ramp: M }, { bias: -0.04, pattern: lames });
        // 肩甲：米蘭式左肩特別大（大肩甲代替盾牌）、馬克西米利安肩甲也大
        const big = A === 'maximilian' ? 1.25 : A === 'milanese' && !R ? 1.4 : A === 'earlyplate' ? 0.85 : 1.05;
        blob([pts[0][0], pts[0][1] + 5], 15 * big, 10 * big, { ramp: M, pattern: lames }, { rot: R ? 20 : -10, bias: -0.04 });
        blob([pts[0][0] - 1, pts[0][1] - 2], 16 * big, 11.5 * big, { ramp: M, ...(pat ? { pattern: pat } : {}) }, { rot: R ? 12 : -8, bias: 0.06 });
        det.push(d => { const [x, y] = pts[0]; d.line(x - 12 * s * big, y - 8 * s, x + 10 * s * big, y - 11 * s, hi); if (A === 'gothic') d.line(x - 12 * s, y + 6, x + 12 * s, y + 4, '#b88a34'); if (A === 'munition') d.set(x, y - 4, '#9a9083'); });
        if (A === 'gothic') det.push(d => { const [x, y] = pts[2]; d.line(x + 6, y - 2, x + 13, y + 1, M[5]); d.line(x + 6, y + 2, x + 12, y + 5, M[5]); });
        break;
      }
      default: blob(pts[2], 8.5, 8.5, hand);
    }
    if (A === 'none' || A === 'leather') {
      // 沒有肩甲：肩膀是內襯或身甲
      const shoulder = T === 'hauberk' || T === 'haubergeon' || T === 'coatofplates' ? MAILL : /^(globose|milanese|gothic|maximilian|munition)$/.test(T) ? { ramp: METAL[T] } : T === 'brigandine' ? { ramp: VELVET } : sl;
      blob([pts[0][0], pts[0][1] - 3], 12, 10, shoulder, { rot: R ? 10 : -10 });
    }
    // 紋章外衣的短袖蓋在肩甲上
    if (eq.coat === 'tabard') { const [F, Ch] = HERALD.tabard; blob([pts[0][0], pts[0][1] + 2], 15, 11, { ramp: R ? F : Ch }, { rot: R ? 20 : -10 }); }
    // 盾牌
    const SC = [-6, -118];
    if (sh === 'kite') {
      L.push({ shape: poly([[-22, -160], [4, -165], [30, -160], [32, -114], [4, -58], [-24, -114]]), ramp: WOOD });
      L.push({ shape: poly([[-18, -156], [4, -161], [26, -156], [28, -115], [4, -66], [-20, -115]], [-0.1, -0.15]), ramp: RED, line: false });
      det.push(d => { d.line(4, -156, 4, -72, '#e0b858'); d.line(-14, -134, 22, -134, '#e0b858'); d.line(5, -156, 5, -72, '#8a6420'); d.set(4, -134, '#f6dc90'); });
    } else if (sh === 'heater') {
      L.push({ shape: poly([[-20, -156], [28, -156], [28, -122], [4, -84], [-20, -122]]), ramp: WOOD });
      L.push({ shape: poly([[-16, -152], [24, -152], [24, -123], [4, -91], [-16, -123]], [-0.1, -0.15]), ramp: BLUE, line: false });
      L.push({ shape: poly([[-16, -136], [24, -136], [24, -128], [-16, -128]], [-0.1, -0.15]), ramp: GOLD, line: false });
      det.push(d => { [-6, 4, 14].forEach(x => { d.set(x, -146, '#e0b858'); d.set(x, -112, '#e0b858'); }); });
    } else if (sh === 'round') {
      L.push({ shape: ellipse(4, -114, 28, 28), ramp: IRON }, { shape: ellipse(4, -114, 24.5, 24.5), ramp: WOOD, line: false, pattern: (i, j) => (i % 4 === 0 ? -1 : 0) }, { shape: ellipse(4, -114, 7, 7), ramp: STEEL, bias: 0.1 });
      det.push(d => { for (let a = 0; a < 6.28; a += 1.05) d.set(4 + Math.cos(a) * 22, -114 + Math.sin(a) * 22, '#c3cbd1'); });
    } else if (sh === 'buckler') {
      L.push({ shape: ellipse(SC[0] + 6, SC[1] + 4, 14, 14), ramp: STEEL }, { shape: ellipse(SC[0] + 6, SC[1] + 4, 6, 6), ramp: STEEL, bias: 0.15 });
      det.push(d => { for (let a = 0; a < 6.28; a += 0.7) d.set(SC[0] + 6 + Math.cos(a) * 10, SC[1] + 4 + Math.sin(a) * 10, '#30363c'); });
    } else if (sh === 'pavise') {
      L.push({ shape: poly([[-24, -176], [32, -176], [34, -50], [-26, -50]], [-0.1, -0.1]), ramp: WOOD });
      L.push({ shape: poly([[-20, -172], [28, -172], [30, -54], [-22, -54]], [-0.1, -0.1]), ramp: WHT, line: false });
      L.push({ shape: poly([[1, -168], [7, -168], [7, -58], [1, -58]], [0, -0.1]), ramp: RED, line: false }, { shape: poly([[-16, -132], [26, -132], [26, -124], [-16, -124]], [0, -0.1]), ramp: RED, line: false });
      det.push(d => { [-168, -60].forEach(y => d.line(-20, y, 28, y, '#3a2a18')); });
    }
    const box = R ? [-6, -184, 64, -86] : sh ? [-42, -186, 48, -44] : eq._grip ? [-26, -184, 60, -60] : [-26, -184, 78, -104];
    return { amb: 0.3, hurt: R ? [22, -132, 9] : [-24, -138, 9], box, layers: L, detail: d => det.forEach(f => f(d)) };
  }

  function legSpec(eq, id) {
    const R = id === 'legR';
    const pts = R ? [[10, -86], [15, -48], [17, -10]] : [[-13, -86], [-16, -48], [-17, -10]];
    const toe = R ? 36 : -2, bz = R ? 0 : -0.1, x2 = pts[2][0];
    const G = eq.legs || 'none', M = METAL[G] || STEEL, L = [], det = [];
    const thigh = (r, k = 1) => L.push({ shape: capsule(...pts[0], ...pts[1], 12.5 * k, 10.5 * k), ...r, bias: (r.bias || 0) + bz });
    const shin = (r, k = 1) => L.push({ shape: capsule(...pts[1], ...pts[2], 10.5 * k, 9 * k), ...r, bias: (r.bias || 0) + bz });
    const knee = (r, k = 1) => L.push({ shape: ellipse(pts[1][0] + 2, pts[1][1], 11.5 * k, 10 * k), ...r, bias: 0.12 + bz });
    const foot = (r, t = toe, h = 14) => L.push({ shape: poly([[x2 - 12, -h], [x2 + 9, -h], [t, -5], [t + 2, 0], [x2 - 13, 0]], [0, -0.4]), ...r, bias: (r.bias || 0) + bz });
    const hose = { ramp: HOSE }, shoe = { ramp: LEATHER.slice(0, 4) };
    switch (G) {
      case 'chausses': thigh(MAILL); shin(MAILL); foot(MAILL); det.push(d => d.line(pts[1][0] - 8, pts[1][1] - 4, pts[1][0] + 8, pts[1][1] - 6, '#1a1d20')); break;
      case 'poleyns': thigh({ ramp: QUILT, pattern: quiltPat }, 1.06); shin(hose); foot(shoe); knee({ ramp: DSTEEL }, 0.95); break;
      case 'splinted': thigh({ ramp: QUILT, pattern: quiltPat }, 1.06); shin({ ramp: M, pattern: strips }, 1.06); foot(MAILL); knee({ ramp: STEEL }); det.push(d => d.set(pts[1][0] + 2, pts[1][1], '#e0b858')); break;
      case 'tassets':
        thigh(hose); shin({ ramp: LEATHER }, 1.12); foot({ ramp: LEATHER.slice(0, 5) });
        L.push({ shape: ellipse(pts[1][0] + 1, pts[1][1] + 3, 12.5, 6), ramp: LEATHER, bias: 0.05 + bz });
        L.push({ shape: poly([[pts[0][0] - 15, -96], [pts[0][0] + 15, -96], [pts[1][0] + 13, -56], [pts[1][0] - 12, -56]], [0, -0.1]), ramp: M, pattern: lames, bias: bz });
        det.push(d => [-86, -76, -66].forEach(y => d.set(pts[0][0] + 10, y, '#9a9083'))); break;
      case 'earlyplate': case 'milanese': case 'gothic': case 'maximilian': {
        const pat = G === 'gothic' || G === 'maximilian' ? { pattern: flute } : {};
        thigh({ ramp: M, ...pat }); shin({ ramp: M, bias: 0.04, ...pat });
        if (G === 'gothic') foot({ ramp: M, pattern: lames }, toe + 14, 15);
        else if (G === 'maximilian') L.push({ shape: poly([[x2 - 12, -15], [x2 + 8, -15], [toe + 2, -10], [toe + 6, -2], [toe + 4, 0], [x2 - 13, 0]], [0, -0.4]), ramp: M, pattern: lames, bias: bz });
        else foot({ ramp: M, pattern: lames }, G === 'milanese' ? toe + 1 : toe + 5, 15);
        if (G === 'milanese') L.push({ shape: ellipse(pts[1][0] - 6, pts[1][1] + 1, 8, 12, 10), ramp: M, bias: 0.04 + bz });
        knee({ ramp: M }, G === 'earlyplate' ? 0.95 : 1.05);
        det.push(d => { d.line(pts[1][0] + 4, pts[1][1] + 14, x2 + 4, -16, M[6]); d.set(pts[1][0] + 4, pts[1][1] - 4, M[7]); });
        break;
      }
      default: thigh(hose); shin(hose); foot(shoe);
    }
    return { amb: 0.3, hurt: [pts[1][0], -66, 10], box: [-40, -98, 62, 2], layers: L, detail: d => det.forEach(f => f(d)) };
  }

  function knightSpec(eq, id) {
    SKN = eq._skin === 'orc' ? OSKIN : HSKIN;
    if (id === 'head') return headSpec(eq);
    if (id === 'torso') return torsoSpec(eq);
    if (id === 'armL' || id === 'armR') return armSpec(eq, id);
    return legSpec(eq, id);
  }

  // 武器：握把在原點，刃朝上（-y）
  const WSPEC = {
    longsword: { box: [-18, -92, 18, 24], detail: d => { d.line(0, -80, 0, -6, '#eef2f4'); d.line(-3, -70, -3, -6, '#6d7882'); }, layers: [{ shape: poly([[-6, -2], [-6, -72], [0, -88], [6, -72], [6, -2]], [-0.35, -0.4]), ramp: STEEL, bias: 0.3 }, { shape: capsule(-14, 0, 14, 0, 3.4), ramp: STEEL, bias: 0.25 }, { shape: capsule(0, 2, 0, 13, 2.4), ramp: LEATHER }, { shape: ellipse(0, 16, 3.8, 3.8), ramp: STEEL, bias: 0.25 }] },
    greatsword: { box: [-24, -124, 24, 36], detail: d => { d.line(0, -112, 0, -6, '#eef2f4'); d.line(-4, -100, -4, -6, '#6d7882'); }, layers: [{ shape: poly([[-7, -2], [-7, -102], [0, -120], [7, -102], [7, -2]], [-0.35, -0.4]), ramp: STEEL, bias: 0.3 }, { shape: capsule(-19, 0, 19, 0, 3.6), ramp: STEEL, bias: 0.25 }, { shape: capsule(0, 2, 0, 25, 2.6), ramp: LEATHER }, { shape: ellipse(0, 29, 4.5, 4.5), ramp: STEEL, bias: 0.25 }] },
    rondel: { box: [-10, -42, 10, 20], detail: d => d.line(0, -32, 0, -4, '#eef2f4'), layers: [{ shape: poly([[-4, -2], [-4, -28], [0, -38], [4, -28], [4, -2]], [-0.35, -0.4]), ramp: STEEL, bias: 0.3 }, { shape: ellipse(0, -1, 5, 5), ramp: STEEL, bias: 0.25 }, { shape: capsule(0, 2, 0, 11, 2.4), ramp: LEATHER }, { shape: ellipse(0, 13, 5, 5), ramp: STEEL, bias: 0.25 }] },
    mace: { box: [-16, -78, 16, 18], layers: [{ shape: capsule(0, 14, 0, -54, 3.6), ramp: WOOD }, { shape: ellipse(0, -62, 10, 10), ramp: STEEL }], detail: d => [[-12, -62], [12, -62], [0, -74], [-8, -70], [8, -70], [-8, -54], [8, -54]].forEach(([x, y]) => d.force(x, y, '#c3cbd1')) },
    axe: { box: [-6, -74, 32, 18], layers: [{ shape: capsule(0, 14, 0, -66, 3.6), ramp: WOOD }, { shape: poly([[2, -68], [18, -74], [29, -64], [28, -44], [15, -48], [2, -46]], [-0.3, -0.45]), ramp: STEEL }], detail: d => d.line(28, -64, 27, -45, '#eef2f4') },
    warhammer: { box: [-14, -116, 30, 36], layers: [{ shape: capsule(0, 32, 0, -92, 3.6), ramp: WOOD }, { shape: poly([[-10, -102], [10, -102], [10, -89], [-10, -89]], [-0.3, -0.45]), ramp: STEEL }, { shape: poly([[10, -100], [26, -95], [10, -91]]), ramp: STEEL }] },
    cleaver: { box: [-10, -72, 56, 32], layers: [{ shape: capsule(0, -2, 0, 28, 4), ramp: WOOD }, { shape: poly([[-8, -2], [46, -2], [52, -66], [-6, -58]], [-0.25, -0.45]), ramp: STEEL }],
      detail: d => { d.line(50, -62, 46, -4, '#eef2f4'); for (let k = 0; k < 9; k++) d.set(8 + k * 2.5, -30 + Math.sin(k) * 6, k % 2 ? '#6d120e' : '#8e1a10'); d.line(26, -16, 26, -2, '#6d120e'); d.set(40, -52, '#0b0c0e'); } },
  };
  // 騎士的特殊武器
  WSPEC.falchion = { box: [-18, -86, 26, 24], layers: [{ shape: poly([[-5, -2], [-5, -60], [2, -76], [14, -82], [10, -64], [6, -2]], [-0.35, -0.4]), ramp: STEEL, bias: 0.28 }, { shape: capsule(-13, 0, 13, 0, 3.2), ramp: STEEL, bias: 0.2 }, { shape: capsule(0, 2, 0, 13, 2.4), ramp: LEATHER }, { shape: ellipse(0, 16, 3.6, 3.6), ramp: GOLD }],
    detail: d => { d.line(4, -70, 4, -6, '#eef2f4'); d.line(10, -78, 6, -66, '#eef2f4'); } };
  WSPEC.spear = { box: [-10, -150, 10, 50], layers: [{ shape: capsule(0, 46, 0, -112, 3.8), ramp: WOOD, bias: 0.45 }, { shape: poly([[-6, -110], [0, -146], [6, -110], [0, -104]], [-0.35, -0.4]), ramp: STEEL, bias: 0.25 }, { shape: capsule(0, -104, 0, -96, 3.8), ramp: IRON }],
    detail: d => { d.line(0, -140, 0, -110, '#eef2f4'); [0, 20].forEach(y => d.line(-3, y, 3, y + 2, '#22150a')); } };
  WSPEC.flail = { box: [-26, -78, 18, 18], layers: [{ shape: capsule(0, 14, 0, -32, 3.8), ramp: WOOD, bias: 0.45 }, { shape: ellipse(-14, -64, 9, 9), ramp: IRON, bias: 0.15 }],
    detail: d => { for (let k = 0; k < 6; k++) d.force(-2 - k * 2, -34 - k * 4.5, k % 2 ? '#9a9083' : '#4a453e'); [[-14, -76], [-26, -64], [-2, -64], [-14, -52], [-22, -72], [-6, -56]].forEach(([x, y]) => d.force(x, y, '#c3cbd1')); } };
  WSPEC.halberd = { box: [-16, -150, 32, 50], layers: [{ shape: capsule(0, 46, 0, -128, 3.8), ramp: WOOD, bias: 0.45 }, { shape: poly([[-3, -126], [0, -148], [3, -126]], [-0.3, -0.4]), ramp: STEEL, bias: 0.25 }, { shape: poly([[2, -124], [24, -132], [28, -112], [24, -96], [2, -104]], [-0.3, -0.45]), ramp: STEEL, bias: 0.2 }, { shape: poly([[-2, -120], [-12, -114], [-2, -108]], [-0.3, -0.4]), ramp: STEEL }],
    detail: d => { d.line(27, -128, 26, -100, '#eef2f4'); d.set(12, -114, '#0b0c0e'); } };
  WSPEC.blessed = { box: [-18, -92, 18, 24], layers: [{ shape: poly([[-6, -2], [-6, -72], [0, -88], [6, -72], [6, -2]], [-0.35, -0.4]), ramp: STEEL, bias: 0.34 }, { shape: capsule(-14, 0, 14, 0, 3.4), ramp: GOLD, bias: 0.2 }, { shape: capsule(0, 2, 0, 13, 2.4), ramp: RED }, { shape: ellipse(0, 16, 3.8, 3.8), ramp: GOLD, bias: 0.2 }],
    detail: d => { d.line(0, -80, 0, -6, '#fff6d8'); for (let y = -64; y <= -16; y += 12) { d.force(-2, y, '#e0b858'); d.force(2, y, '#e0b858'); } } };
  WSPEC.headsman = { box: [-24, -116, 24, 40], layers: [{ shape: poly([[-9, -2], [-9, -108], [9, -108], [9, -2]], [-0.35, -0.4]), ramp: STEEL, bias: 0.22 }, { shape: capsule(-18, 0, 18, 0, 3.6), ramp: IRON }, { shape: capsule(0, 2, 0, 29, 2.8), ramp: LEATHER }, { shape: ellipse(0, 33, 4.5, 4.5), ramp: IRON }],
    detail: d => { d.line(0, -104, 0, -8, '#eef2f4'); d.line(-6, -100, 6, -100, '#30363c'); [-90, -84].forEach(y => d.force(-4, y, '#0b0c0e')); d.line(-4, -40, 4, -36, '#6d120e'); } };
  WSPEC.morningstar = { box: [-16, -86, 16, 18], layers: [{ shape: capsule(0, 14, 0, -56, 3.6), ramp: WOOD, bias: 0.4 }, { shape: ellipse(0, -66, 11, 11), ramp: IRON, bias: 0.15 }],
    detail: d => { for (let a = 0; a < 6.28; a += 0.785) d.force(Math.cos(a) * 15, -66 + Math.sin(a) * 15, '#c3cbd1'); d.line(-3, 2, 3, 4, '#22150a'); } };
  WSPEC.warpick = { box: [-26, -80, 22, 18], layers: [{ shape: capsule(0, 14, 0, -64, 4.2), ramp: WOOD, bias: 0.5 }, { shape: poly([[-2, -70], [4, -70], [4, -60], [-2, -60]]), ramp: STEEL }, { shape: poly([[-2, -70], [-24, -60], [-2, -62]], [-0.3, -0.4]), ramp: STEEL, bias: 0.2 }, { shape: poly([[4, -70], [14, -72], [14, -60], [4, -62]]), ramp: STEEL }],
    detail: d => d.line(-22, -61, -4, -65, '#eef2f4') };
  WSPEC.sabre = { box: [-16, -86, 30, 24], layers: [{ shape: poly([[-5, -2], [-5, -56], [-1, -74], [7, -88], [8, -72], [6, -56], [6, -2]], [-0.35, -0.4]), ramp: STEEL, bias: 0.3 }, { shape: capsule(-10, 0, 8, 0, 3), ramp: GOLD }, { shape: capsule(8, 0, 10, 12, 1.8), ramp: GOLD }, { shape: capsule(0, 2, 0, 12, 2.2), ramp: LEATHER }],
    detail: d => { d.line(3, -6, 3, -56, '#eef2f4'); d.line(4, -58, 6, -80, '#eef2f4'); } };
  WSPEC.bardiche = { box: [-8, -150, 34, 50], layers: [{ shape: capsule(0, 46, 0, -120, 3.8), ramp: WOOD, bias: 0.45 }, { shape: poly([[2, -78], [16, -100], [26, -128], [28, -146], [20, -128], [6, -110], [2, -110]], [-0.3, -0.45]), ramp: STEEL, bias: 0.2 }],
    detail: d => { d.line(26, -142, 16, -102, '#eef2f4'); d.line(4, -108, 4, -80, '#30363c'); } };
  WSPEC.sickle = { box: [-8, -66, 56, 18], layers: [{ shape: capsule(0, 14, 0, -30, 4.2), ramp: LEATHER, bias: 0.2 }, { shape: poly([[-2, -28], [4, -46], [16, -58], [32, -62], [48, -56], [52, -48], [40, -52], [28, -52], [16, -46], [8, -34], [4, -26]], [-0.3, -0.45]), ramp: IRON, bias: 0.15 }],
    detail: d => { d.line(18, -56, 46, -56, '#c3cbd1'); d.set(30, -54, '#6d120e'); d.set(38, -55, '#6d120e'); } };
  WSPEC.crozier = { box: [-14, -138, 40, 40], layers: [{ shape: capsule(0, 36, 0, -100, 4.6), ramp: GOLD, bias: 0.08 },
    { shape: capsule(0, -100, 4, -120, 5), ramp: GOLD, bias: 0.1 }, { shape: capsule(4, -120, 18, -128, 5), ramp: GOLD, bias: 0.1 }, { shape: capsule(18, -128, 28, -116, 5), ramp: GOLD, bias: 0.1 }, { shape: capsule(28, -116, 22, -104, 4.4), ramp: GOLD, bias: 0.1 }, { shape: capsule(22, -104, 14, -108, 3.6), ramp: GOLD, bias: 0.1 },
    { shape: ellipse(0, -92, 8, 6), ramp: GOLD, bias: 0.15 }],
    detail: d => { d.set(0, -92, '#c0201a'); d.set(3, -92, '#801010'); [-60, -30, 0].forEach(y => d.line(-4, y, 4, y + 2, '#5a3e12')); } };
  // ---------- 劍：用同一個組裝函式，換劍身、護手、握把、柄頭 ----------
  const wrapPat = (i, j) => (j % 2 ? -1 : 0);
  function sword(o) {
    const Ln = o.len, w = o.w, tp = o.taper ?? 0.6, tl = o.tipL ?? w * 2.4, BR = o.blade || STEEL, HR = o.hilt || STEEL;
    const layers = [], det = [];
    const bp = o.single
      ? [[-w * 0.8, -2], [-w * 0.8, -Ln + 6], [w * 0.2, -Ln], [w * 1.2, -Ln + tl], [w * 1.25, -Ln * 0.55], [w, -2]]
      : [[-w, -2], [-w * tp, -Ln + tl], [0, -Ln], [w * tp, -Ln + tl], [w, -2]];
    layers.push({ shape: poly(bp, [-0.35, -0.4]), ramp: BR, bias: o.bb ?? 0.3 });
    if (o.ricasso) layers.push({ shape: poly([[-w * 0.85, -2], [-w * 0.85, -o.ricasso], [w * 0.85, -o.ricasso], [w * 0.85, -2]], [0, 0]), ramp: LEATHER, pattern: wrapPat });
    if (o.lugs) layers.push({ shape: capsule(-w - 6, -o.ricasso - 2, w + 6, -o.ricasso - 2, 2.2), ramp: HR, bias: 0.15 });
    // 護手：可以往劍身方向彎（up 為負）
    const [gw, gr0, up = 0] = o.guard, gr = Math.max(gr0, 3.8);
    layers.push({ shape: capsule(-gw, up, 0, 0, gr), ramp: HR, bias: 0.2 }, { shape: capsule(0, 0, gw, up, gr), ramp: HR, bias: 0.2 });
    if (o.quatrefoil) [-1, 1].forEach(sx => layers.push({ shape: ellipse(sx * (gw + 2), up - 1, 3.2, 3.2), ramp: HR, bias: 0.15 }));
    if (o.curls) [-1, 1].forEach(sx => layers.push({ shape: ellipse(sx * (gw + 1), up + 3, 3.5, 4), ramp: HR, bias: 0.1 }));
    if (o.shell) layers.push({ shape: ellipse(0, -1, o.shell, o.shell * 0.6), ramp: HR, bias: 0.2 });
    if (o.ring) layers.push({ shape: ellipse(0, -7, o.ring, o.ring * 0.7), ramp: HR, bias: 0.1 }, { shape: ellipse(0, -7, o.ring - 2.6, (o.ring - 2.6) * 0.7), ramp: BR, bias: 0.3, line: false });
    // 握把與柄頭
    const [gl, gpr0, gR = LEATHER] = o.grip, gpr = Math.max(gpr0, 3.4);
    layers.push({ shape: capsule(0, 2, 0, gl, gpr), ramp: gR, pattern: o.wire ? wrapPat : undefined });
    const [pr0, pR = HR, pk = 'disc'] = o.pommel, pr = Math.max(pr0, 4.6);
    if (pk === 'pear') layers.push({ shape: ellipse(0, gl + pr * 1.1, pr * 0.8, pr * 1.3), ramp: pR, bias: 0.25 });
    else if (pk === 'cap') layers.push({ shape: poly([[-3, gl - 1], [6, gl + 1], [7, gl + 6], [-3, gl + 4]], [-0.3, -0.3]), ramp: pR, bias: 0.2 });
    else layers.push({ shape: ellipse(0, gl + pr - 1, pr, pr), ramp: pR, bias: 0.25 });
    // 護指弓：從護手一路彎到柄頭
    if (o.bow) layers.push({ shape: capsule(gw * 0.7, 0, gw * 0.75, gl * 0.55, 2.2), ramp: HR, bias: 0.2 }, { shape: capsule(gw * 0.75, gl * 0.55, pr * 0.6, gl + 1, 2.2), ramp: HR, bias: 0.2 });
    if (o.nagel) layers.push({ shape: capsule(w * 0.6, -1, w + 5, -4, 1.4), ramp: HR, bias: 0.2 });
    const hi = BR[BR.length - 1], mid = BR[3];
    det.push(d => {
      const fx = o.single ? -w * 0.2 : 0;
      if (o.fuller && w >= 5) d.line(fx, -6, fx, -Ln * o.fuller, BR[Math.max(2, BR.length - 4)]);
      d.line(o.single ? w * 0.7 : w * 0.45, -6, o.single ? w * 0.9 : 1, -Ln + tl * 0.7, hi);
      if (o.rust) [[-2, -22], [2, -40], [-1, -58], [3, -30], [1, -66]].forEach(([x, y]) => d.set(x * w / 6, y * Ln / 76, '#5a2e14'));
      if (o.wolf) { d.set(-1, -16, '#e0b858'); d.set(1, -19, '#e0b858'); d.set(-1, -22, '#b88a34'); }
      if (o.sweep) for (let k = 0; k < 3; k++) { const r = 6 + k * 3; for (let a = 0.3; a < 2.9; a += 0.18) d.force(Math.cos(a) * r * 0.9, -2 + Math.sin(a) * r * 0.9 + k * 2, k % 2 ? HR[3] : HR[HR.length - 1]); }
    });
    const X = Math.ceil(Math.max(gw + 6, w + 8, o.ring || 0, o.shell || 0, 12) / PX) * PX + PX / 2; // 讓劍身中線落在像素中心，左右對稱
    return { box: [-X, -Ln - 6, X + (o.single ? 6 : 0), gl + pr * 2.6 + 4], layers, detail: d => det.forEach(f => f(d)), tip: [o.single ? Math.round(w * 0.3) : 0, Ln] };
  }
  const SWORDS = {
    oldarming:  { len: 76, w: 6, taper: 0.75, tipL: 9, blade: IRON, hilt: IRON, bb: 0.18, fuller: 0.7, rust: true, guard: [14, 3], grip: [13, 2.4, LEATHER.slice(0, 4)], pommel: [4.5, IRON] },
    arming:     { len: 78, w: 6.5, taper: 0.7, tipL: 10, guard: [15, 3.2], fuller: 0.75, grip: [13, 2.4], pommel: [5] },
    finelong:   { len: 88, w: 6, taper: 0.62, tipL: 22, bb: 0.36, guard: [15, 3, -2], grip: [16, 2.4], wire: true, pommel: [4, STEEL, 'pear'] },
    passau:     { len: 90, w: 6, taper: 0.62, tipL: 22, bb: 0.4, hilt: GOLD, wolf: true, fuller: 0.35, guard: [16, 3, -3], grip: [16, 2.5, RED], wire: true, pommel: [4.2, GOLD, 'pear'] },
    warsword:   { len: 96, w: 7.5, taper: 0.7, tipL: 12, fuller: 0.8, guard: [17, 3.4], grip: [16, 2.6], pommel: [5.5] },
    bastard:    { len: 100, w: 6.5, taper: 0.65, tipL: 20, fuller: 0.5, guard: [17, 3.2, -2], grip: [22, 2.6], wire: true, pommel: [4.5, STEEL, 'pear'] },
    claymore:   { len: 116, w: 7, taper: 0.65, tipL: 18, fuller: 0.3, guard: [20, 3, -10], quatrefoil: true, grip: [26, 2.8], pommel: [5] },
    zweihander: { len: 128, w: 8, taper: 0.55, tipL: 20, bb: 0.32, ricasso: 20, lugs: true, hilt: IRON, guard: [26, 3.4], curls: true, grip: [30, 3, LEATHER], wire: true, pommel: [5, IRON, 'pear'] },
    estoc:      { len: 104, w: 4, taper: 0.8, tipL: 10, bb: 0.34, guard: [15, 3], grip: [20, 2.6], pommel: [5] },
    messer:     { len: 78, w: 6, single: true, tipL: 14, fuller: 0.6, nagel: true, hilt: IRON, guard: [11, 2.8], grip: [14, 3.2, WOOD], pommel: [4, IRON, 'cap'] },
    sidesword:  { len: 86, w: 4.5, taper: 0.5, tipL: 18, bb: 0.36, fuller: 0.25, guard: [15, 2.6], ring: 7, bow: true, grip: [12, 2.3], wire: true, pommel: [4, STEEL, 'pear'] },
    rapier:     { len: 106, w: 3.2, taper: 0.6, tipL: 14, bb: 0.38, guard: [16, 2.4, -3], ring: 7.5, bow: true, sweep: true, grip: [13, 2.3], wire: true, pommel: [4.8, STEEL, 'pear'] },
    smallsword: { len: 82, w: 2.6, taper: 0.45, tipL: 20, bb: 0.4, hilt: GOLD, guard: [9, 2], shell: 9, bow: true, grip: [10, 2.2, GOLD], wire: true, pommel: [3.8, GOLD] },
  };
  for (const k in SWORDS) WSPEC[k] = sword(SWORDS[k]);

  // ---------- 斧與錘：一根柄，頂端換不同的頭 ----------
  function haft(o, heads, detail) {
    const L = o.len, bot = o.butt ?? 14, SR = o.shaft || WOOD;
    const layers = [{ shape: capsule(0, bot, 0, -L + 2, o.sr || 3.9), ramp: SR, bias: o.sb ?? 0.45 }];
    if (o.langet) layers.push({ shape: poly([[-2.5, -L + 4], [2.5, -L + 4], [2.5, -L + o.langet], [-2.5, -L + o.langet]], [-0.3, -0.3]), ramp: STEEL, bias: 0.2 });
    if (o.wrap) layers.push({ shape: capsule(0, bot - 2, 0, bot - o.wrap, (o.sr || 3.9) + 0.6), ramp: o.wrapR || LEATHER, pattern: wrapPat });
    layers.push(...heads);
    const X = 22.5;
    return { box: [-X, -L - (o.over || 24), X + 12, bot + 6], layers, detail, tip: o.tip };
  }
  const AXE_BIT = {
    axe: L => [[2, -L], [17, -L - 6], [27, -L + 3], [26, -L + 23], [15, -L + 19], [2, -L + 14]],
    hatchet: L => [[2, -L + 2], [11, -L - 2], [17, -L + 5], [16, -L + 17], [10, -L + 13], [2, -L + 12]],
    woodaxe: L => [[2, -L + 1], [12, -L - 1], [21, -L + 3], [21, -L + 19], [12, -L + 15], [2, -L + 12]],
    bearded: L => [[2, -L], [15, -L - 5], [23, -L + 2], [22, -L + 25], [15, -L + 30], [12, -L + 15], [2, -L + 10]],
    horseman: L => [[2, -L], [13, -L - 5], [21, -L + 1], [20, -L + 17], [13, -L + 13], [2, -L + 10]],
    daneaxe: L => [[2, -L + 2], [16, -L - 9], [30, -L - 5], [31, -L + 25], [20, -L + 25], [7, -L + 14], [2, -L + 14]],
    gildedaxe: L => [[2, -L], [14, -L - 6], [24, -L + 1], [23, -L + 20], [14, -L + 15], [2, -L + 11]],
    pollaxe: L => [[2, -L + 4], [13, -L], [21, -L + 5], [20, -L + 22], [13, -L + 18], [2, -L + 16]],
  };
  function axeSpec(k, o) {
    const L = o.len, HR = o.head || STEEL, bit = AXE_BIT[k](L), hi = HR[HR.length - 1];
    const heads = [{ shape: poly(bit, [-0.3, -0.45]), ramp: HR, bias: o.hb ?? 0.2 }];
    if (o.spike) heads.push({ shape: poly([[-2, -L + 2], [-16, -L + 6], [-2, -L + 9]], [-0.3, -0.4]), ramp: HR, bias: 0.2 });
    if (o.hammer) heads.push({ shape: poly([[-2, -L + 5], [-12, -L + 5], [-12, -L + 15], [-2, -L + 15]], [-0.3, -0.4]), ramp: HR, bias: 0.15 });
    if (o.top) heads.push({ shape: poly([[-3, -L + 4], [0, -L - o.top], [3, -L + 4]], [-0.3, -0.4]), ramp: HR, bias: 0.25 });
    heads.push({ shape: poly([[-3.5, -L + 1], [3.5, -L + 1], [3.5, -L + 14], [-3.5, -L + 14]], [-0.2, -0.3]), ramp: HR, bias: 0.05 }); // 斧孔的套筒
    const front = bit.slice().sort((a, b) => b[0] - a[0]).slice(0, 2).sort((a, b) => a[1] - b[1]);
    o.tip = [front[0][0], Math.round(-(front[0][1] + front[1][1]) / 2)];
    return haft(o, heads, d => {
      d.line(front[0][0] - 1, front[0][1] + 2, front[1][0] - 1, front[1][1] - 2, hi);
      if (o.gold) { d.line(4, -L + 3, 4, -L + 12, '#e0b858'); d.set(10, -L + 6, '#e0b858'); d.set(12, -L + 10, '#b88a34'); }
      if (o.rust) [[8, -L + 4], [12, -L + 10], [16, -L + 6]].forEach(([x, y]) => d.set(x, y, '#5a2e14'));
    });
  }
  function maceSpec(k, o) {
    const L = o.len, HR = o.head || STEEL, hi = HR[HR.length - 1], heads = [];
    let det = () => {};
    if (k === 'cudgel') {
      heads.push({ shape: capsule(0, -L + 30, 0, -L - 6, 6.5), ramp: WOOD, bias: 0.4 });
      det = d => { [-L + 2, -L + 12, -L + 22].forEach(y => d.line(-6, y, 6, y, '#4a453e')); [[-3, -L - 2], [3, -L + 7], [-3, -L + 17]].forEach(([x, y]) => d.set(x, y, '#9a9083')); };
      o.tip = [0, L + 4];
    } else if (k === 'maul') {
      heads.push({ shape: poly([[-13, -L - 8], [13, -L - 8], [13, -L + 12], [-13, -L + 12]], [-0.3, -0.4]), ramp: WOOD, bias: 0.35 });
      det = d => { [-10, 10].forEach(x => d.line(x, -L - 7, x, -L + 11, '#30373d')); [-L - 4, -L + 8].forEach(y => d.set(-10, y, '#9a9083')); };
      o.tip = [13, L];
    } else if (k === 'hhammer') {
      heads.push({ shape: poly([[2, -L - 4], [13, -L - 5], [13, -L + 5], [2, -L + 4]], [-0.3, -0.4]), ramp: HR, bias: 0.15 });
      heads.push({ shape: poly([[-2, -L - 3], [-19, -L + 3], [-2, -L + 3]], [-0.3, -0.4]), ramp: HR, bias: 0.2 });
      heads.push({ shape: poly([[-2.5, -L - 3], [0, -L - 12], [2.5, -L - 3]], [-0.3, -0.4]), ramp: HR, bias: 0.25 });
      det = d => { d.line(12, -L - 4, 12, -L + 4, hi); };
      o.tip = [13, L];
    } else if (k === 'lucerne') {
      heads.push({ shape: poly([[2, -L - 2], [12, -L - 4], [12, -L + 8], [2, -L + 6]], [-0.3, -0.4]), ramp: HR, bias: 0.15 });
      [-L - 4, -L + 2, -L + 8].forEach(y => heads.push({ shape: poly([[12, y - 1.5], [17, y], [12, y + 1.5]], [-0.3, -0.4]), ramp: HR, bias: 0.2 }));
      heads.push({ shape: poly([[-2, -L - 2], [-14, -L + 3], [-22, -L + 20], [-16, -L + 21], [-10, -L + 10], [-2, -L + 7]], [-0.3, -0.4]), ramp: HR, bias: 0.2 });
      heads.push({ shape: poly([[-3, -L - 2], [0, -L - 22], [3, -L - 2]], [-0.3, -0.4]), ramp: HR, bias: 0.25 });
      o.tip = [0, L + 22];
    } else {
      // 鐵翼錘：中間一片、兩側往外的鐵翼；哥德式的翼剪成尖拱
      const g = k === 'gothicmace', h = g ? 26 : 20, wdt = g ? 14 : 12, top = -L - h / 2;
      heads.push({ shape: capsule(0, top + 2, 0, top + h, 4.2), ramp: HR, bias: 0.15 });
      [-1, 1].forEach(sx => heads.push({ shape: poly(g ? [[sx * 3, top], [sx * wdt, top + h * 0.3], [sx * wdt * 0.8, top + h * 0.75], [sx * 3, top + h]] : [[sx * 3, top + 1], [sx * wdt, top + 4], [sx * wdt, top + h - 4], [sx * 3, top + h - 1]], [sx * 0.35, -0.4]), ramp: HR, bias: sx < 0 ? 0.25 : 0.1 }));
      heads.push({ shape: poly([[-2, top + 2], [0, top - (g ? 10 : 4)], [2, top + 2]], [-0.3, -0.4]), ramp: HR, bias: 0.25 });
      det = d => { d.line(0, top + 2, 0, top + h - 2, hi); if (g) { d.line(-wdt + 1, top + h * 0.3, -3, top + 2, hi); } };
      o.tip = [wdt, L];
    }
    return haft(o, heads, det);
  }
  const AXES = {
    axe: { len: 72, wrap: 12 },
    hatchet: { len: 58, rust: true, head: IRON },
    woodaxe: { len: 66, head: IRON, hb: 0.1 },
    bearded: { len: 70, wrap: 12 },
    horseman: { len: 70, spike: true, langet: 22, wrap: 14 },
    daneaxe: { len: 116, butt: 30 },
    gildedaxe: { len: 72, spike: true, langet: 24, gold: true, wrap: 14, wrapR: RED, hb: 0.3 },
    pollaxe: { len: 118, butt: 34, hammer: true, top: 20, langet: 34, wrap: 14 },
  };
  const MACES = {
    cudgel: { len: 64, sr: 4.4 },
    maul: { len: 104, butt: 30 },
    hhammer: { len: 66, langet: 18, wrap: 14 },
    flanged: { len: 62, langet: 14, wrap: 14 },
    gothicmace: { len: 66, shaft: STEEL, sb: 0.15, wrap: 16, wrapR: LEATHER },
    lucerne: { len: 120, butt: 34, langet: 36 },
  };
  for (const k in AXES) WSPEC[k] = axeSpec(k, AXES[k]);
  for (const k in MACES) WSPEC[k] = maceSpec(k, MACES[k]);

  // ---------- 長柄：同一根長柄，頂上換各種頭 ----------
  const POLE_HEAD = {
    pitchfork: (L, M) => ({ heads: [{ shape: poly([[-12, -L + 1], [12, -L + 1], [12, -L + 8], [-12, -L + 8]], [0, -0.3]), ramp: M }, { shape: capsule(-8, -L + 3, -8, -L - 28, 4.6), ramp: M, bias: 0.3 }, { shape: capsule(8, -L + 3, 8, -L - 28, 4.6), ramp: M, bias: 0.3 }], tip: [6, L + 28], over: 36 }),
    billhook: (L, M) => ({ heads: [{ shape: poly([[-2, -L + 10], [-2, -L - 20], [5, -L - 36], [15, -L - 32], [11, -L - 24], [16, -L - 14], [10, -L + 2], [2, -L + 8]], [-0.3, -0.45]), ramp: M, bias: 0.15 }], tip: [15, L + 32], over: 44 }),
    glaive: (L, M) => ({ heads: [{ shape: poly([[-2, -L + 12], [-2, -L - 32], [5, -L - 48], [11, -L - 32], [10, -L + 4], [2, -L + 12]], [-0.3, -0.45]), ramp: M, bias: 0.25 }, { shape: poly([[-2, -L - 4], [-9, -L - 9], [-2, -L - 12]], [-0.3, -0.4]), ramp: M, bias: 0.2 }], tip: [5, L + 48], over: 56 }),
    voulge: (L, M) => ({ heads: [{ shape: poly([[-2, -L + 16], [-2, -L - 26], [4, -L - 42], [15, -L - 28], [15, -L + 6], [2, -L + 16]], [-0.3, -0.45]), ramp: M, bias: 0.15 }], tip: [4, L + 42], over: 50 }),
    partisan: (L, M) => ({ heads: [{ shape: poly([[0, -L - 52], [7, -L - 28], [5, -L - 10], [13, -L - 5], [4, -L + 2], [-4, -L + 2], [-13, -L - 5], [-5, -L - 10], [-7, -L - 28]], [-0.3, -0.45]), ramp: M, bias: 0.25 }], tip: [0, L + 52], over: 60 }),
    ranseur: (L, M) => ({ heads: [{ shape: poly([[0, -L - 48], [5, -L - 8], [-5, -L - 8]], [-0.3, -0.45]), ramp: M, bias: 0.25 }, ...[-1, 1].map(sx => ({ shape: poly([[sx * 2, -L - 2], [sx * 17, -L - 22], [sx * 10, -L - 27], [sx * 2, -L - 15]], [sx * 0.3, -0.4]), ramp: M, bias: 0.2 }))], tip: [0, L + 48], over: 56 }),
    becdecorbin: (L, M) => ({ heads: [{ shape: poly([[2, -L - 9], [15, -L - 7], [26, -L + 8], [12, -L + 3], [2, -L + 4]], [-0.3, -0.45]), ramp: M, bias: 0.2 }, { shape: poly([[-2, -L - 9], [-14, -L - 9], [-14, -L + 4], [-2, -L + 4]], [-0.3, -0.4]), ramp: M, bias: 0.12 }, { shape: poly([[-5, -L - 6], [0, -L - 34], [5, -L - 6]], [-0.3, -0.4]), ramp: M, bias: 0.25 }], tip: [0, L + 34], over: 42 }),
    ahlspiess: (L, M) => ({ heads: [{ shape: ellipse(0, -L + 3, 9, 3.5), ramp: M, bias: 0.1 }, { shape: poly([[-5, -L + 1], [0, -L - 62], [5, -L + 1]], [-0.3, -0.45]), ramp: M, bias: 0.3 }], tip: [0, L + 62], over: 70 }),
    guardglaive: (L, M) => ({ heads: [{ shape: poly([[-2, -L + 12], [-2, -L - 36], [6, -L - 54], [13, -L - 36], [8, -L - 20], [13, -L - 8], [10, -L + 4], [2, -L + 12]], [-0.3, -0.45]), ramp: M, bias: 0.3 }, { shape: poly([[-2, -L - 6], [-10, -L - 12], [-2, -L - 14]], [-0.3, -0.4]), ramp: GOLD, bias: 0.2 }, { shape: ellipse(0, -L + 18, 4, 7), ramp: RED, bias: 0.1 }], tip: [6, L + 54], over: 62, det: d => { d.line(3, -L - 30, 3, -L + 6, '#e0b858'); d.set(6, -L - 12, '#e0b858'); } }),
  };
  const POLES = { pitchfork: { len: 118, head: IRON }, billhook: { len: 114, head: IRON }, glaive: { len: 118, langet: 26 }, voulge: { len: 114 }, partisan: { len: 118, langet: 24 }, ranseur: { len: 118, langet: 24 }, becdecorbin: { len: 116, langet: 30 }, ahlspiess: { len: 112, langet: 20, wrap: 12 }, guardglaive: { len: 120, langet: 30 } };
  for (const k in POLES) {
    const o = { butt: 40, ...POLES[k] }, H = POLE_HEAD[k](o.len, o.head || STEEL);
    H.heads.push({ shape: poly([[-3.5, -o.len + 1], [3.5, -o.len + 1], [3.5, -o.len + 14], [-3.5, -o.len + 14]], [-0.2, -0.3]), ramp: o.head || STEEL, bias: 0.05 });
    o.tip = H.tip; o.over = H.over;
    WSPEC[k] = haft(o, H.heads, H.det || (() => {}));
  }
  // 雙手武器第二隻手（左手）握在柄上的位置：從握把原點往柄尾的距離
  const grip2 = k => WSPEC[k] ? (SWORDS[k] ? SWORDS[k].grip[0] * 0.7 + 4 : k === 'greatsword' ? 20 : k === 'headsman' ? 23 : 34) : 20;

  const weapon = (k, g) => WSPEC[k] ? (cache['w' + k + (g ? 'g' : '')] ||= render(WSPEC[k], g ? { grade: true } : {})) : ''; // g：戰鬥畫面調色

  // ---------- 屠宰者 ----------
  const BUTCHER = {
    torso: {
      hurt: [12, -176, 18], box: [-84, -246, 92, -80],
      layers: [
        { shape: ellipse(2, -150, 64, 64), ramp: FLESH },
        { shape: ellipse(0, -208, 56, 26), ramp: FLESH, bias: 0.05 },
        { shape: poly([[-46, -154], [50, -154], [56, -82], [-50, -82]], [0, -0.1]), ramp: APRON, pattern: (i, j) => (j % 6 === 0 ? -1 : 0) },
        { shape: ellipse(2, -88, 54, 8), ramp: LEATHER, bias: -0.1 },
      ],
      detail: d => {
        d.line(-44, -154, -56, -206, '#1a100b'); d.line(48, -154, 58, -208, '#1a100b');
        // 縫線與疤
        for (let x = -20; x <= 14; x += 6) { d.line(x, -186, x, -176, '#2a140e'); d.line(x - 3, -181, x + 3, -181, '#2a140e'); }
        d.line(-30, -200, 20, -196, '#6a3c2b');
        // 圍裙上的血
        [[6, -118, 14], [-26, -100, 9], [30, -136, 6], [-10, -140, 5]].forEach(([cx, cy, r]) => {
          for (let y = -r; y <= r; y += 3) for (let x = -r * 1.3; x <= r * 1.3; x += 3) if (Math.hypot(x / 1.3, y) < r) d.set(cx + x, cy + y, (x + y) % 2 ? '#4a0805' : '#6a0e08');
          for (let t = 0; t < r * 1.4; t += 3) d.set(cx, cy + r + t, '#4a0805');
        });
        d.line(-4, -91, 6, -91, '#b88a34');
      },
    },
    head: {
      hurt: [2, -268, 20, true], box: [-34, -282, 40, -210],
      layers: [{ shape: ellipse(4, -246, 30, 30), ramp: BURLAP, pattern: (i, j) => ((i * 3 + j) % 4 === 0 ? -1 : 0) }, { shape: ellipse(4, -224, 32, 5), ramp: LEATHER.slice(0, 4) }],
      detail: d => {
        // 挖出的眼洞，裡面發紅光
        [[16, -250], [-6, -252]].forEach(([x, y]) => { for (let a = -6; a <= 6; a += 3) for (let b = -6; b <= 6; b += 3) if (Math.hypot(a, b) < 7) d.set(x + a, y + b, '#0a0605'); d.set(x, y, '#ff6a4a'); d.set(x + 3, y, '#c0281e'); });
        // 縫線、嘴的位置被血浸透
        d.line(-6, -276, -6, -264, '#1a100a'); for (let y = -275; y < -264; y += 3) d.line(-9, y, -3, y, '#1a100a');
        for (let x = -20; x <= 26; x += 3) d.set(x, -234 + Math.sin(x) * 2, '#5a1410');
        for (let x = -18; x <= 24; x += 6) d.line(x, -236, x, -230, '#4a0a07');
      },
    },
    armL: (() => { const pts = [[-42, -200], [-70, -150], [-64, -106]]; return { hurt: [-60, -164, 11], box: boxOf([...pts, [-80, -60], [-52, -60]], 22), layers: limb(pts, 15, 12, FLESH), detail: d => { d.line(-64, -100, -64, -84, '#30363c', d.force); for (let a = 0; a < 3.6; a += 0.2) d.force(-64 - Math.sin(a) * 11 + 0, -72 + Math.cos(a) * 11, a > 3 ? '#eef2f4' : '#97a2ab'); } }; })(),
    armR: (() => { const pts = [[54, -204], [84, -212], [102, -246]]; return { hurt: [80, -214, 11], box: boxOf(pts, 22), layers: limb(pts, 15, 12.5, FLESH) }; })(),
    legL: (() => { const pts = [[-26, -100], [-30, -50], [-28, -18]]; return { hurt: [-30, -60, 12], box: [-56, -122, 0, 2], layers: [...limb(pts, 17, 14, CLOTH), { shape: poly([[-48, -20], [-8, -20], [-4, 0], [-52, 0]], [0, -0.4]), ramp: LEATHER.slice(0, 4) }] }; })(),
    legR: (() => { const pts = [[18, -100], [24, -50], [28, -18]]; return { hurt: [24, -60, 12], box: [-6, -122, 60, 2], layers: [...limb(pts, 17, 14, CLOTH), { shape: poly([[8, -20], [50, -20], [54, 0], [4, 0]], [0, -0.4]), ramp: LEATHER.slice(0, 4) }] }; })(),
  };

  // ---------- 獸人 ----------
  // 灰綠色的厚皮、獠牙、皮帶、一邊鐵護肩。站得直，比騎士高一個頭
  const ORC = ['#0b0d08', '#171c10', '#25301a', '#344526', '#465c32', '#5b7440', '#728d50', '#8fa866'];
  const TROUSER = ['#0d0b09', '#1b1713', '#2b241d', '#3c3228', '#4f4234'];
  const ORCS = {
    torso: {
      hurt: [10, -150, 16], box: [-56, -206, 60, -70],
      layers: [
        { shape: ellipse(-4, -180, 42, 20), ramp: ORC },                                   // 肩
        { shape: ellipse(4, -146, 40, 40), ramp: ORC, bias: 0.04 },                        // 胸
        { shape: ellipse(4, -112, 34, 26), ramp: ORC, bias: -0.02 },                       // 肚子
        { shape: poly([[-30, -98], [36, -98], [40, -74], [8, -66], [-34, -74]], [0, -0.1]), ramp: TROUSER, pattern: (i, j) => (i % 5 === 0 ? -1 : 0) }, // 腰布
        { shape: ellipse(3, -98, 36, 6), ramp: LEATHER, bias: -0.1 },
        { shape: poly([[-30, -186], [-22, -192], [36, -108], [28, -102]], [0.1, -0.3]), ramp: LEATHER, bias: -0.05 }, // 斜背帶
      ],
      detail: d => {
        d.line(-2, -98, 8, -98, '#b88a34');
        [[-16, -150], [-6, -134], [20, -166]].forEach(([x, y]) => d.line(x, y, x + 12, y + 6, '#2a1a10'));  // 刀疤
        d.line(-4, -158, 22, -156, '#25301a'); d.line(6, -126, 12, -112, '#25301a');                    // 胸肌、腹線
        for (let t = 0; t < 1; t += 0.2) d.set(-26 + t * 60, -186 + t * 82, '#8a6420');                 // 背帶鉚釘
      },
    },
    head: {
      hurt: [20, -216, 13, true], box: [-10, -240, 52, -180],
      layers: [
        { shape: ellipse(16, -212, 20, 19), ramp: ORC },
        { shape: poly([[14, -206], [40, -204], [46, -194], [40, -184], [12, -186]], [0.5, -0.1]), ramp: ORC, bias: 0.05 }, // 下巴往前突
        { shape: poly([[-4, -220], [-14, -226], [-6, -210]], [-0.5, -0.2]), ramp: ORC, bias: -0.05 },                   // 耳朵往後
      ],
      detail: d => {
        d.line(20, -220, 38, -216, '#0b0d08'); d.line(20, -221, 36, -218, '#25301a');       // 眉骨
        d.set(30, -214, '#ff5a3a'); d.set(33, -214, '#a01c10');                              // 眼
        d.line(26, -192, 44, -194, '#0b0806');                                               // 嘴
        d.force(30, -195, '#e9e0c4'); d.force(30, -198, '#e9e0c4'); d.force(30, -201, '#c4b996'); // 獠牙
        d.force(40, -196, '#e9e0c4'); d.force(40, -199, '#c4b996');
        d.line(6, -230, 22, -232, '#171c10'); d.line(4, -226, 8, -206, '#2a1a10');           // 剃了一半的頭、疤
      },
    },
    armR: (() => { const pts = [[34, -178], [62, -150], [80, -172]]; return { hurt: [62, -156, 11], box: boxOf(pts, 20), layers: [...limb(pts, 15, 12, ORC), { shape: ellipse(...pts[1], 13, 10), ramp: LEATHER.slice(0, 5) }, { shape: ellipse(...pts[2], 10, 9), ramp: ORC, bias: 0.06 }] }; })(),
    armL: (() => { const pts = [[-34, -178], [-50, -138], [-38, -106]]; return { hurt: [-48, -140, 11], box: boxOf([...pts, [-50, -196]], 22), layers: [...limb(pts, 14, 11, ORC), { shape: ellipse(...pts[1], 12, 10), ramp: LEATHER.slice(0, 5) }, { shape: ellipse(...pts[2], 10, 9), ramp: ORC, bias: 0.06 }, { shape: ellipse(-36, -184, 22, 14, -15), ramp: STEEL, bias: -0.05 }],
      detail: d => { d.line(-54, -186, -18, -192, '#97a2ab'); [-48, -36, -24].forEach(x => d.set(x, -180, '#0b0c0e')); } }; })(),
    legL: (() => { const pts = [[-18, -96], [-22, -50], [-20, -14]]; return { hurt: [-22, -58, 12], box: [-50, -116, 6, 2], layers: [...limb(pts, 16, 13, TROUSER), { shape: capsule(-21, -40, -20, -12, 13, 12), ramp: LEATHER.slice(0, 5) }, { shape: poly([[-40, -16], [-4, -16], [2, 0], [-44, 0]], [0, -0.4]), ramp: LEATHER.slice(0, 4) }] }; })(),
    legR: (() => { const pts = [[16, -96], [22, -50], [26, -14]]; return { hurt: [22, -58, 12], box: [-8, -116, 58, 2], layers: [...limb(pts, 16, 13, TROUSER), { shape: capsule(23, -40, 26, -12, 13, 12), ramp: LEATHER.slice(0, 5) }, { shape: poly([[8, -16], [44, -16], [50, 0], [4, 0]], [0, -0.4]), ramp: LEATHER.slice(0, 4) }] }; })(),
  };

  // ---------- 哥布林 ----------
  // 矮小、駝背、大耳朵、長鼻子，披著破麻布
  const GOB = ['#0c0d07', '#1a1d0e', '#2c3315', '#43501d', '#5d6d27', '#7a8b34', '#9cab47', '#c0c869'];
  const GOBLIN = {
    torso: {
      hurt: [4, -80, 10], box: [-28, -110, 32, -46],
      layers: [
        { shape: ellipse(2, -78, 20, 23, -15), ramp: GOB },
        { shape: poly([[-20, -96], [18, -100], [24, -62], [10, -50], [-4, -58], [-22, -52]], [0, -0.15]), ramp: BURLAP, pattern: (i, j) => ((i * 3 + j) % 4 === 0 ? -1 : 0) },
        { shape: ellipse(1, -64, 20, 4), ramp: LEATHER.slice(0, 4) },
      ],
      detail: d => { d.line(-18, -96, 16, -98, '#271b0f'); d.set(-2, -64, '#b88a34'); [[-8, -54], [4, -52], [16, -56]].forEach(([x, y]) => d.line(x, y, x, y + 4, '#3f2e1a')); },
    },
    head: {
      hurt: [14, -114, 10, true], box: [-34, -140, 50, -90],
      layers: [
        { shape: poly([[2, -120], [-36, -128], [-30, -118], [-2, -108]], [-0.4, -0.3]), ramp: GOB, bias: -0.08 },      // 後面的耳朵
        { shape: ellipse(12, -114, 19, 16), ramp: GOB },
        { shape: poly([[24, -120], [48, -110], [46, -104], [26, -106]], [0.5, -0.2]), ramp: GOB, bias: 0.08 },        // 長鼻子
        { shape: poly([[6, -118], [-28, -122], [-24, -112], [4, -106]], [-0.3, -0.4]), ramp: GOB, bias: 0.12 },         // 前面的耳朵
      ],
      detail: d => {
        d.set(22, -118, '#ffe25a'); d.set(25, -118, '#0b0806'); d.line(18, -123, 28, -121, '#1a1d0e');   // 眼、眉
        d.line(18, -102, 36, -102, '#0b0806');
        [20, 26, 32].forEach((x, i) => d.force(x, -105 + (i % 2) * 3, '#d6cdb0'));                       // 爛牙
        d.line(-20, -117, -2, -114, '#2c3315');
      },
    },
    armR: (() => { const pts = [[14, -96], [30, -78], [44, -90]]; return { hurt: [30, -80, 7], box: boxOf(pts, 12), layers: [...limb(pts, 6.5, 5.5, GOB), { shape: ellipse(...pts[2], 6, 6), ramp: GOB, bias: 0.06 }] }; })(),
    armL: (() => { const pts = [[-10, -96], [-22, -74], [-14, -56]]; return { hurt: [-22, -76, 7], box: boxOf(pts, 12), layers: [...limb(pts, 6.5, 5.5, GOB), { shape: ellipse(...pts[2], 6, 6), ramp: GOB, bias: 0.06 }], detail: claws(-14, -54, [[-4, 10], [2, 11], [6, 8]]) }; })(),
    legL: (() => { const pts = [[-10, -56], [-18, -30], [-10, -8]]; return { hurt: [-16, -32, 7], box: [-34, -66, 8, 2], layers: [...limb(pts, 8, 6.5, GOB), { shape: poly([[-20, -10], [0, -10], [4, 0], [-22, 0]], [0, -0.4]), ramp: GOB, bias: -0.05 }] }; })(),
    legR: (() => { const pts = [[8, -56], [18, -30], [14, -8]]; return { hurt: [16, -32, 7], box: [-6, -66, 40, 2], layers: [...limb(pts, 8, 6.5, GOB), { shape: poly([[4, -10], [26, -10], [32, 0], [2, 0]], [0, -0.4]), ramp: GOB, bias: -0.05 }] }; })(),
  };

  // ---------- 殭屍 ----------
  // 發青的死皮、破爛壽衣、露出的肋骨、雙手往前伸
  const ZOM = ['#0a0c0e', '#151a1e', '#232b2e', '#34403f', '#485853', '#5f7168', '#7a8c80', '#9aab9c'];
  const SHROUD = ['#0e0d0b', '#1e1c18', '#33302a', '#4a463c', '#615b4e', '#7a7262'];
  const ZOMBIE = {
    torso: {
      hurt: [8, -136, 14], box: [-40, -192, 50, -74],
      layers: [
        { shape: ellipse(6, -170, 30, 15, 12), ramp: ZOM },                                       // 往前駝的肩
        { shape: ellipse(4, -132, 22, 30, 10), ramp: ZOM, bias: -0.03 },
        { shape: poly([[-20, -160], [-2, -164], [10, -150], [24, -152], [28, -118], [20, -84], [8, -94], [-2, -80], [-16, -92], [-24, -124]], [0, -0.2]), ramp: SHROUD, pattern: (i, j) => ((i * 2 + j) % 7 === 0 ? -1 : 0) },
        { shape: poly([[10, -148], [26, -148], [26, -122], [12, -124]], [0.3, -0.1]), ramp: ZOM, bias: 0.05, line: false }, // 破洞露出的胸口
      ],
      detail: d => {
        for (let k = 0; k < 3; k++) { d.line(12, -144 + k * 7, 24, -142 + k * 7, '#151a1e'); d.line(12, -142 + k * 7, 23, -140 + k * 7, '#c4b996'); } // 肋骨
        d.line(-10, -112, -2, -100, '#4a0a07'); d.line(-8, -110, -4, -102, '#2a0604');
        [[-14, -92], [-2, -82], [18, -86]].forEach(([x, y]) => d.line(x, y, x + 2, y + 8, '#1e1c18'));
      },
    },
    head: {
      hurt: [30, -190, 13, true], box: [2, -220, 62, -160],
      layers: [
        { shape: ellipse(30, -190, 20, 21, 20), ramp: ZOM },
        { shape: poly([[30, -178], [52, -180], [54, -168], [34, -164]], [0.4, 0.1]), ramp: ZOM, bias: -0.06 },        // 垂下來的下巴
        { shape: ellipse(20, -205, 11, 6, 20), ramp: ['#0a0908', '#16130f', '#221d17', '#2e271e'] },                // 稀疏的頭髮
      ],
      detail: d => {
        for (let y = -196; y <= -188; y += 3) for (let x = 38; x <= 46; x += 3) if (Math.hypot(x - 42, y - 192) < 5) d.set(x, y, '#050404'); // 空的眼窩
        d.set(30, -194, '#d8e0b0'); d.set(33, -194, '#0a0c0e');
        d.line(34, -174, 52, -175, '#050404'); [37, 42, 47].forEach(x => d.force(x, -177, '#9c9178'));
        d.line(18, -186, 22, -174, '#4a0a07'); d.set(46, -164, '#4a0a07'); d.set(46, -161, '#2a0604');
      },
    },
    armR: (() => { const pts = [[28, -166], [60, -156], [92, -158]]; return { hurt: [60, -158, 9], box: boxOf(pts, 18), layers: [...limb(pts, 11, 9, ZOM), { shape: capsule(28, -166, 40, -162, 13, 12), ramp: SHROUD }], detail: claws(94, -158, [[10, -3], [11, 2], [9, 6]]) }; })(),
    armL: (() => { const pts = [[-10, -172], [22, -170], [54, -172]]; return { hurt: [22, -170, 9], box: boxOf(pts, 18), layers: limb(pts, 10, 8.5, ZOM).map(l => ({ ...l, bias: -0.12 })), detail: claws(56, -172, [[9, -2], [10, 3], [8, 7]]) }; })(),
    legL: (() => { const pts = [[-10, -84], [-18, -44], [-14, -10]]; return { hurt: [-16, -48, 10], box: [-44, -100, 8, 2], layers: [...limb(pts, 12, 10, SHROUD), { shape: capsule(-16, -32, -14, -10, 9, 9), ramp: ZOM }, { shape: poly([[-28, -12], [-4, -12], [0, 0], [-30, 0]], [0, -0.4]), ramp: ZOM, bias: -0.05 }] }; })(),
    legR: (() => { const pts = [[14, -84], [26, -46], [20, -10]]; return { hurt: [24, -48, 10], box: [-6, -100, 52, 2], layers: [...limb(pts, 12, 10, SHROUD), { shape: capsule(25, -34, 20, -10, 9, 9), ramp: ZOM }, { shape: poly([[10, -12], [36, -12], [42, 0], [8, 0]], [0, -0.4]), ramp: ZOM, bias: -0.05 }] }; })(),
  };

  // ---------- 修道士 ----------
  // 瘦長、兜帽、嘴被縫住；一手鐮刀、一手鐵鏈
  const ROBE = ['#0b0807', '#1a1210', '#2a1c17', '#3c2820', '#50352a', '#664436'];
  const PALE = ['#140f0d', '#2e2420', '#4e403a', '#75625a', '#9c8679', '#c2ab9c'];
  const HOLE = ['#050404', '#0a0807', '#120e0c'];
  const CULTIST = {
    torso: {
      hurt: [4, -140, 14], box: [-44, -200, 46, -58],
      layers: [
        { shape: ellipse(0, -172, 30, 14), ramp: ROBE },
        { shape: poly([[-26, -184], [26, -184], [34, -120], [40, -62], [-38, -62], [-32, -120]], [0, -0.15]), ramp: ROBE, pattern: i => (i % 4 === 0 ? -1 : 0) },
        { shape: ellipse(0, -118, 30, 4), ramp: BURLAP, bias: 0.05 },
        { shape: capsule(12, -118, 16, -88, 2.2), ramp: BURLAP },
      ],
      detail: d => {
        d.line(0, -168, 0, -150, '#5a3e12'); d.line(-5, -156, 5, -156, '#5a3e12');   // 木十字
        [[-20, -140], [22, -100], [-12, -90]].forEach(([x, y]) => { d.line(x, y, x + 4, y + 10, '#2a0604'); });
        d.set(16, -86, '#271b0f');
      },
    },
    head: {
      hurt: [24, -198, 11, true], box: [-16, -240, 50, -164],
      layers: [
        { shape: poly([[-8, -210], [2, -236], [18, -230]], [-0.3, -0.4]), ramp: ROBE },
        { shape: ellipse(14, -202, 24, 26), ramp: ROBE },
        { shape: ellipse(25, -198, 13, 18), ramp: HOLE, bias: -0.1, line: false },
        { shape: ellipse(28, -192, 8, 12), ramp: PALE, bias: -0.18, line: false },
      ],
      detail: d => {
        d.set(27, -198, '#f0d870'); d.set(33, -198, '#c8a040');
        d.line(23, -184, 34, -184, '#2a0604'); [25, 28, 31].forEach(x => d.force(x, -186, '#a09080'));  // 縫住的嘴
        d.line(10, -224, 30, -214, '#1a1210');
      },
    },
    armR: (() => { const pts = [[22, -172], [42, -144], [64, -158]]; return { hurt: [42, -150, 10], box: boxOf([...pts, [74, -158]], 16), layers: [...limb(pts, 11, 9, ROBE), { shape: ellipse(68, -158, 7, 7), ramp: PALE }] }; })(),
    armL: (() => { const pts = [[-22, -172], [-34, -136], [-20, -108]]; return { hurt: [-32, -138, 10], box: boxOf([...pts, [-30, -66]], 16), layers: [...limb(pts, 11, 9, ROBE), { shape: ellipse(-17, -104, 7, 7), ramp: PALE }],
      detail: d => { for (let k = 0; k < 9; k++) { const y = -100 + k * 4, x = -18 - k * 1.2 + Math.sin(k) * 2; d.force(x, y, k % 2 ? '#625b52' : '#36322d'); d.force(x + 3, y, '#0b0806'); } d.force(-28, -66, '#9a9083'); d.force(-31, -66, '#4a453e'); } }; })(),
    legL: (() => { const pts = [[-12, -72], [-16, -38], [-14, -10]]; return { hurt: [-16, -44, 10], box: [-40, -90, 10, 2], layers: [...limb(pts, 11, 9, ROBE), { shape: capsule(-15, -24, -14, -10, 6, 6), ramp: PALE }, { shape: poly([[-26, -10], [-4, -10], [0, 0], [-28, 0]], [0, -0.4]), ramp: PALE, bias: -0.05 }] }; })(),
    legR: (() => { const pts = [[12, -72], [20, -38], [18, -10]]; return { hurt: [20, -44, 10], box: [-8, -90, 46, 2], layers: [...limb(pts, 11, 9, ROBE), { shape: capsule(19, -24, 18, -10, 6, 6), ramp: PALE }, { shape: poly([[8, -10], [32, -10], [38, 0], [6, 0]], [0, -0.4]), ramp: PALE, bias: -0.05 }] }; })(),
  };

  // ---------- 主教 ----------
  // 高大、白袍金冠、眼睛縫起來，臉中間有一道直立的嘴
  const VEST = ['#1a1714', '#3e3830', '#6a6252', '#9a907c', '#c8bea8', '#e8e0cc'];
  const GREY = ['#1a181c', '#3a3740', '#5e5a64', '#868290', '#aeaab4', '#d0ccd4'];
  const BISHOP = {
    torso: {
      hurt: [6, -160, 16], box: [-62, -232, 64, -54],
      layers: [
        { shape: ellipse(0, -206, 40, 16), ramp: VEST },
        { shape: poly([[-36, -214], [36, -214], [46, -140], [58, -58], [-56, -58], [-44, -140]], [0, -0.15]), ramp: VEST, pattern: i => (i % 6 === 0 ? -1 : 0) },
        { shape: poly([[-16, -214], [20, -214], [24, -120], [2, -98], [-20, -120]], [0.05, -0.2]), ramp: RED },
        { shape: poly([[-3, -214], [7, -214], [9, -60], [-1, -60]], [0.1, -0.2]), ramp: GOLD, bias: -0.05 },
        { shape: ellipse(2, -212, 22, 7), ramp: GOLD },
      ],
      detail: d => {
        d.line(-12, -150, 16, -150, '#f6dc90');                                             // 倒十字的橫槓壓得很低
        [[-30, -100], [34, -86], [-10, -70], [20, -120]].forEach(([x, y]) => { d.line(x, y, x + 2, y + 12, '#6d120e'); d.set(x + 2, y + 14, '#3a0806'); });
      },
    },
    head: {
      hurt: [24, -220, 12, true], box: [-14, -300, 58, -186],
      layers: [
        { shape: ellipse(20, -218, 19, 23), ramp: GREY, bias: 0.05 },
        { shape: poly([[20, -206], [40, -208], [36, -196], [22, -196]], [0.4, 0.1]), ramp: GREY },
        { shape: poly([[-2, -238], [38, -238], [36, -268], [26, -288], [18, -296], [10, -288], [0, -268]], [0.1, -0.3]), ramp: VEST, bias: 0.1 },
        { shape: poly([[16, -290], [20, -290], [21, -240], [15, -240]], [0.1, -0.3]), ramp: GOLD },
        { shape: poly([[-1, -244], [37, -244], [37, -236], [-1, -236]], [0, -0.4]), ramp: GOLD },
      ],
      detail: d => {
        d.line(24, -228, 38, -228, '#1a0402'); [26, 30, 34].forEach(x => { d.force(x, -231, '#e8dcc0'); d.force(x, -225, '#e8dcc0'); });  // 縫起來的眼睛
        for (let y = -222; y <= -198; y += 3) { d.force(33, y, '#1a0000'); d.force(36, y, '#5a0604'); }                           // 直立的嘴
        [[30, -219], [39, -216], [30, -212], [39, -208], [30, -205], [39, -202]].forEach(([x, y]) => d.force(x, y, '#f0e8d0'));
        d.line(34, -196, 34, -188, '#6a0804');
        d.set(18, -264, '#c0201a'); d.set(18, -261, '#701010');
      },
    },
    armR: (() => { const pts = [[16, -192], [48, -164], [76, -182]]; return { hurt: [48, -170, 12], box: boxOf([...pts, [90, -182]], 18), layers: [...limb(pts, 14, 11, VEST, false), { shape: ellipse(...pts[2], 11, 9), ramp: GOLD, bias: -0.1 }, { shape: ellipse(82, -182, 8, 8), ramp: GREY }] }; })(),
    armL: (() => { const pts = [[-32, -204], [-50, -160], [-32, -128]]; return { hurt: [-48, -162, 12], box: boxOf([...pts, [0, -118]], 22), layers: [...limb(pts, 14, 11, VEST, false), { shape: ellipse(...pts[2], 11, 9), ramp: GOLD, bias: -0.1 }, { shape: capsule(-30, -126, -12, -120, 6, 4.5), ramp: GREY }],
      detail: claws(-10, -120, [[16, -4], [18, 1], [16, 6], [12, 10]]) }; })(),
    legL: (() => { const pts = [[-16, -70], [-20, -38], [-18, -10]]; return { hurt: [-20, -44, 11], box: [-46, -90, 10, 2], layers: [...limb(pts, 13, 11, VEST.slice(0, 4), false), { shape: poly([[-34, -12], [-4, -12], [2, 0], [-36, 0]], [0, -0.4]), ramp: RED }] }; })(),
    legR: (() => { const pts = [[14, -70], [22, -38], [20, -10]]; return { hurt: [22, -44, 11], box: [-8, -90, 52, 2], layers: [...limb(pts, 13, 11, VEST.slice(0, 4), false), { shape: poly([[8, -12], [38, -12], [44, 0], [6, 0]], [0, -0.4]), ramp: RED }] }; })(),
  };

  // ======== 新怪物 ========
  // ---------- 墓鼠：跟狗一樣大的老鼠，毛一塊塊脫落，粉紅色的長尾巴 ----------
  const RATF = ['#0c0a09', '#1a1614', '#2a2420', '#3c332c', '#504339', '#665647', '#7e6b59', '#9a8670'];
  const PINK = ['#1a0e0e', '#3a2020', '#5c3634', '#80504a', '#a06a62', '#c08a80'];
  const mange = (i, j) => ((i * 7 + j * 3) % 11 === 0 ? -2 : (i + j * 2) % 5 === 0 ? -1 : 0);
  const RAT = {
    torso: {
      hurt: [-6, -40, 10], box: [-104, -70, 40, 6],
      layers: [
        { shape: capsule(-34, -26, -70, -12, 5, 3.5), ramp: PINK, bias: -0.08 },
        { shape: capsule(-70, -12, -100, -2, 3.5, 2.5), ramp: PINK, bias: -0.08 },
        { shape: ellipse(-24, -32, 24, 24), ramp: RATF, pattern: mange },
        { shape: ellipse(4, -38, 34, 22, -8), ramp: RATF, bias: 0.03, pattern: mange },
      ],
      detail: d => {
        for (let k = 0; k < 6; k++) d.line(-76 + k * 4, -10 + k * 0.6, -76 + k * 4, -6 + k * 0.6, '#3a2020');       // 尾巴上的環紋
        [[-8, -54], [14, -50], [-30, -48]].forEach(([x, y]) => { d.set(x, y, '#5c3634'); d.set(x + 3, y, '#80504a'); }); // 禿掉的皮
        d.line(-4, -26, 8, -20, '#4a0a07'); d.set(2, -18, '#2a0604');
      },
    },
    head: {
      hurt: [52, -46, 9, true], box: [26, -76, 102, -22],
      layers: [
        { shape: ellipse(42, -62, 8, 10, -20), ramp: PINK, bias: -0.05 },                                           // 後耳
        { shape: ellipse(54, -46, 19, 15, 10), ramp: RATF },
        { shape: poly([[60, -58], [90, -46], [94, -38], [66, -32]], [0.4, -0.1]), ramp: RATF, bias: 0.06 },          // 尖鼻
        { shape: ellipse(50, -60, 8, 10, -10), ramp: PINK, bias: 0.05 },                                             // 前耳
      ],
      detail: d => {
        d.force(92, -42, '#c08a80'); d.force(95, -42, '#2a1010');                                                        // 鼻頭
        d.set(66, -50, '#ff3a2a'); d.set(69, -50, '#7a0a06'); d.set(66, -53, '#2a0604');                                // 紅眼
        d.force(86, -34, '#e8d890'); d.force(86, -31, '#c8b060'); d.force(89, -34, '#e8d890'); d.force(89, -31, '#c8b060'); // 門牙
        [[80, -44, 100, -50], [80, -42, 102, -40], [78, -40, 96, -32]].forEach(([a, b, c, e]) => d.line(a, b, c, e, '#7e6b59', d.force)); // 鬍鬚
      },
    },
    armR: (() => { const pts = [[30, -36], [40, -18], [48, -4]]; return { hurt: [38, -20, 6], box: boxOf([...pts, [60, 2]], 10), layers: [...limb(pts, 6.5, 4.5, RATF), { shape: ellipse(52, -2, 7, 3), ramp: PINK }], detail: claws(56, -2, [[6, 1], [7, -2]]) }; })(),
    armL: (() => { const pts = [[18, -34], [24, -18], [30, -4]]; return { hurt: [22, -20, 6], box: boxOf([...pts, [42, 2]], 10), layers: [...limb(pts, 6, 4.5, RATF).map(l => ({ ...l, bias: -0.12 })), { shape: ellipse(34, -2, 6, 3), ramp: PINK, bias: -0.1 }] }; })(),
    legR: (() => { const pts = [[-20, -34], [-4, -20], [-14, -4]]; return { hurt: [-8, -22, 7], box: [-34, -50, 10, 4], layers: [...limb(pts, 10, 6, RATF), { shape: ellipse(-8, -2, 10, 3), ramp: PINK }] }; })(),
    legL: (() => { const pts = [[-34, -32], [-22, -18], [-32, -4]]; return { hurt: [-26, -20, 7], box: [-52, -48, -8, 4], layers: [...limb(pts, 9, 5.5, RATF).map(l => ({ ...l, bias: -0.12 })), { shape: ellipse(-26, -2, 9, 3), ramp: PINK, bias: -0.1 }] }; })(),
  };

  // ---------- 剝皮獵犬：皮被剝掉一半的大狗，露出肌肉和肋骨 ----------
  const MUSCLE = ['#120303', '#2e0807', '#4e110c', '#6e1c14', '#8e2c1e', '#ad4430', '#c86a50', '#e0927a'];
  const DFUR = ['#0b0a0a', '#181616', '#272322', '#38322f', '#4a423d', '#5e554e'];
  const sinew = (i, j) => ((i * 2 + j) % 4 === 0 ? -1 : 0);
  const HOUND = {
    torso: {
      hurt: [8, -96, 13], box: [-90, -140, 66, -64],
      layers: [
        { shape: capsule(-56, -104, -80, -128, 5, 3), ramp: MUSCLE, bias: -0.05 },
        { shape: ellipse(-36, -94, 24, 24), ramp: MUSCLE, pattern: sinew },
        { shape: ellipse(0, -96, 46, 24, -6), ramp: MUSCLE, pattern: sinew },
        { shape: ellipse(34, -102, 26, 28), ramp: MUSCLE, bias: 0.04, pattern: sinew },
        { shape: poly([[-58, -108], [-30, -120], [10, -122], [44, -128], [50, -116], [20, -108], [-20, -104], [-50, -96]], [0, -0.5]), ramp: DFUR, pattern: (i, j) => ((i + j) % 3 === 0 ? -1 : 0) }, // 背上還沒剝的毛
      ],
      detail: d => {
        for (let k = 0; k < 5; k++) { const x = -6 + k * 9; d.line(x, -100, x - 4, -80, '#e8dcc0'); d.line(x + 3, -100, x - 1, -80, '#2a0604'); } // 露出的肋骨
        [[-40, -112], [24, -114]].forEach(([x, y]) => { for (let t = 0; t < 4; t++) d.set(x + t * 3, y + 6, '#5e554e'); });                // 剝皮的邊
        d.line(-30, -78, -30, -70, '#6e1c14'); d.set(-30, -67, '#4e110c');
      },
    },
    head: {
      hurt: [76, -126, 11, true], box: [40, -152, 122, -94],
      layers: [
        { shape: capsule(48, -112, 68, -126, 15, 12), ramp: MUSCLE, pattern: sinew },
        { shape: poly([[64, -148], [58, -136], [70, -136]], [-0.3, -0.5]), ramp: DFUR },                         // 撕破的耳朵
        { shape: ellipse(76, -128, 18, 15), ramp: DFUR },
        { shape: poly([[80, -136], [112, -126], [114, -118], [84, -114]], [0.4, -0.2]), ramp: DFUR, bias: 0.05 }, // 上顎
        { shape: poly([[82, -112], [110, -110], [104, -100], [82, -102]], [0.3, 0.2]), ramp: MUSCLE, bias: -0.08 }, // 下顎
        { shape: poly([[84, -114], [112, -116], [110, -111], [84, -111]], [0, 0]), ramp: ['#0a0202', '#1a0404'], line: false }, // 張開的嘴
      ],
      detail: d => {
        [88, 94, 100, 106].forEach(x => { d.force(x, -116, '#eee6cc'); d.force(x + 2, -110, '#d0c6a8'); });
        d.set(80, -132, '#ffd040'); d.set(83, -132, '#8a4a00');
        d.force(114, -122, '#1a1010');
        d.line(96, -104, 98, -96, '#8e2c1e', d.force); d.force(98, -93, '#4e110c');                                // 口水和血
      },
    },
    armR: (() => { const pts = [[36, -94], [44, -54], [48, -16], [56, -6]]; return { hurt: [44, -56, 7], box: boxOf([...pts, [70, 2]], 12), layers: limb(pts, 9, 5, MUSCLE, false), detail: claws(58, -4, [[8, 3], [10, 0], [7, -3]]) }; })(),
    armL: (() => { const pts = [[22, -92], [26, -52], [28, -16], [36, -6]]; return { hurt: [26, -54, 7], box: boxOf([...pts, [48, 2]], 12), layers: limb(pts, 8.5, 5, MUSCLE, false).map(l => ({ ...l, bias: -0.14 })), detail: claws(38, -4, [[7, 3], [9, 0]]) }; })(),
    legR: (() => { const pts = [[-30, -94], [-14, -62], [-32, -34], [-24, -6]]; return { hurt: [-18, -64, 8], box: boxOf([...pts, [-10, 2]], 14), layers: limb(pts, 13, 5.5, MUSCLE, false), detail: claws(-22, -4, [[8, 3], [10, 0]]) }; })(),
    legL: (() => { const pts = [[-44, -92], [-30, -60], [-48, -32], [-42, -6]]; return { hurt: [-34, -62, 8], box: boxOf([...pts, [-28, 2]], 14), layers: limb(pts, 12, 5, MUSCLE, false).map(l => ({ ...l, bias: -0.14 })) }; })(),
  };

  // ---------- 瘟疫醫生：鳥嘴面具、寬邊帽、蠟布長袍，一手手術刀、一手香爐 ----------
  const WAX = ['#060608', '#0f0f13', '#18181e', '#23232b', '#303039', '#3f3f4a', '#52525e'];
  const GLASS = ['#2a1e08', '#5a4614', '#9a8030', '#d8c060', '#f8eeb0'];
  const BRASS = ['#1e1406', '#3e2c0e', '#6a4e1c', '#967234', '#c09a50', '#e0c27a'];
  const DOCTOR = {
    torso: {
      hurt: [4, -140, 13], box: [-48, -200, 50, -56],
      layers: [
        { shape: poly([[-26, -186], [26, -186], [36, -110], [46, -60], [-44, -60], [-34, -110]], [0, -0.15]), ramp: WAX, pattern: i => (i % 5 === 0 ? -1 : 0) },
        { shape: ellipse(0, -176, 32, 15), ramp: WAX, bias: 0.06 },                                               // 披肩
        { shape: ellipse(0, -120, 31, 4), ramp: LEATHER.slice(0, 5) },
        { shape: ellipse(-18, -110, 7, 8), ramp: LEATHER.slice(0, 5), bias: 0.05 },                              // 腰包
        { shape: ellipse(20, -110, 5, 9), ramp: GLASS, bias: -0.1 },                                              // 藥瓶
      ],
      detail: d => {
        [-160, -146, -132].forEach(y => d.force(-4, y, '#967234'));                                               // 銅扣
        d.line(-2, -176, -2, -64, '#060608');
        [[-30, -90], [28, -80], [6, -70]].forEach(([x, y]) => { d.line(x, y, x + 2, y + 8, '#2a0604'); });
        d.set(20, -116, '#5a8030'); d.set(20, -113, '#3a6020');                                                     // 瓶子裡綠色的東西
      },
    },
    head: {
      hurt: [14, -206, 9, true], box: [-28, -264, 82, -180],
      layers: [
        { shape: ellipse(12, -206, 18, 20), ramp: LEATHER.slice(0, 6), bias: -0.05 },
        { shape: poly([[22, -214], [70, -194], [74, -188], [24, -190]], [0.4, -0.1]), ramp: LEATHER, bias: 0.05 },  // 鳥嘴
        { shape: ellipse(22, -212, 6, 6), ramp: GLASS, bias: 0.1 },                                                // 玻璃眼
        { shape: ellipse(10, -228, 36, 6), ramp: WAX, bias: 0.05 },                                                // 帽緣
        { shape: poly([[-8, -230], [28, -230], [26, -258], [-6, -256]], [0, -0.3]), ramp: WAX },                  // 帽頂
      ],
      detail: d => {
        d.force(24, -214, '#fffbe0'); d.line(18, -212, 26, -212, '#1e1406');
        for (let x = 30; x <= 62; x += 6) d.force(x, -199 + (x - 30) * 0.32, '#22150c');                              // 鳥嘴上的縫線
        d.force(40, -194, '#c09a50'); d.line(-6, -232, 26, -232, '#3e2c0e');
      },
    },
    armR: (() => { const pts = [[20, -176], [40, -146], [60, -156]]; return { hurt: [40, -150, 9], box: boxOf([...pts, [70, -156]], 16), layers: [...limb(pts, 10, 8, WAX), { shape: ellipse(64, -156, 7, 7), ramp: LEATHER.slice(0, 5) }] }; })(),
    armL: (() => { const pts = [[-20, -176], [-30, -140], [-16, -114]]; return { hurt: [-28, -142, 9], box: boxOf([...pts, [-32, -60], [0, -60]], 16), layers: [...limb(pts, 10, 8, WAX), { shape: ellipse(-14, -110, 7, 7), ramp: LEATHER.slice(0, 5) }, { shape: ellipse(-14, -76, 11, 10), ramp: BRASS }, { shape: poly([[-22, -86], [-6, -86], [-10, -94], [-18, -94]], [0, -0.4]), ramp: BRASS, bias: 0.1 }],
      detail: d => {
        for (let k = 0; k < 6; k++) d.force(-14 + (k % 2), -104 + k * 2.5, k % 2 ? '#967234' : '#3e2c0e');          // 鏈子
        [[-14, -76], [-8, -72], [-18, -70]].forEach(([x, y]) => d.set(x, y, '#1e1406'));                              // 香爐上的孔
        [[-6, -96, '#6a7a50'], [-2, -104, '#4e5c3a'], [-8, -112, '#3a4430'], [0, -118, '#2e3628']].forEach(([x, y, c]) => d.force(x, y, c)); // 綠煙
      } }; })(),
    legL: (() => { const pts = [[-12, -70], [-14, -38], [-14, -10]]; return { hurt: [-14, -44, 9], box: [-40, -90, 10, 2], layers: [...limb(pts, 11, 9, WAX), { shape: poly([[-26, -14], [-4, -14], [0, 0], [-28, 0]], [0, -0.4]), ramp: LEATHER.slice(0, 5) }] }; })(),
    legR: (() => { const pts = [[12, -70], [18, -38], [18, -10]]; return { hurt: [18, -44, 9], box: [-8, -90, 46, 2], layers: [...limb(pts, 11, 9, WAX), { shape: poly([[8, -14], [32, -14], [38, 0], [6, 0]], [0, -0.4]), ramp: LEATHER.slice(0, 5) }] }; })(),
  };

  // ---------- 敲鐘人：被鐘聲震聾的駝子，拖著拆下來的鐵鐘舌 ----------
  const PALL = ['#120c0a', '#2a1c16', '#463026', '#664638', '#86604c', '#a67c64', '#c49a80', '#dcb89c'];
  const RAGS = ['#0d0a07', '#1d1710', '#2e251a', '#413526', '#564733', '#6c5b42'];
  const RINGER = {
    torso: {
      hurt: [10, -150, 16], box: [-84, -248, 72, -70],
      layers: [
        { shape: ellipse(-22, -194, 48, 44, -20), ramp: RAGS, pattern: (i, j) => ((i * 3 + j) % 5 === 0 ? -1 : 0) },   // 駝峰
        { shape: ellipse(8, -140, 50, 56), ramp: PALL },
        { shape: poly([[-44, -126], [52, -130], [58, -76], [-50, -76]], [0, -0.15]), ramp: RAGS, pattern: (i, j) => (j % 5 === 0 ? -1 : 0) },
        { shape: ellipse(4, -126, 50, 6), ramp: BURLAP, bias: 0.05 },                                                  // 腰上的鐘繩
      ],
      detail: d => {
        for (let k = 0; k < 12; k++) d.set(-30 + k * 6, -200 + k * 6, k % 2 ? '#735936' : '#3f2e1a');               // 斜背的鐘繩
        [[-10, -160], [24, -150], [0, -140]].forEach(([x, y]) => d.line(x, y, x + 8, y + 2, '#664638'));              // 肚子上的皺褶
        d.line(30, -100, 34, -86, '#2a0604');
      },
    },
    head: {
      hurt: [58, -178, 11, true], box: [24, -212, 92, -144],
      layers: [
        { shape: ellipse(58, -178, 22, 23), ramp: PALL },
        { shape: poly([[36, -186], [62, -184], [60, -174], [36, -176]], [0, -0.3]), ramp: ['#2e2a22', '#5a5444', '#8a8270', '#b8ae98', '#d8d0bc'] }, // 包住耳朵的布
      ],
      detail: d => {
        d.set(68, -190, '#f0f0e8'); d.set(71, -190, '#c8c8c0'); d.set(68, -187, '#1a0806'); d.line(62, -196, 76, -195, '#463026'); d.set(80, -180, '#463026');               // 白濁的眼
        d.line(64, -166, 78, -164, '#1a0806'); [67, 73].forEach(x => d.force(x, -168, '#c8b890'));                    // 缺牙的嘴
        d.set(48, -186, '#6a2010'); d.set(51, -185, '#4a1008');                                                       // 布上滲出的血
      },
    },
    armR: (() => { const pts = [[26, -168], [58, -128], [88, -150]]; return { hurt: [56, -134, 12], box: boxOf([...pts, [104, -152]], 22), layers: [...limb(pts, 17, 13, PALL), { shape: ellipse(92, -152, 13, 12), ramp: PALL, bias: 0.05 }] }; })(),
    armL: (() => { const pts = [[-40, -196], [-64, -150], [-46, -110]]; return { hurt: [-60, -152, 12], box: boxOf([...pts, [-46, -90]], 22), layers: [...limb(pts, 16, 13, PALL).map(l => ({ ...l, bias: -0.08 })), { shape: ellipse(-44, -104, 13, 12), ramp: PALL, bias: -0.05 }],
      detail: claws(-40, -96, [[-6, 12], [2, 13], [8, 10]]) }; })(),
    legL: (() => { const pts = [[-26, -84], [-32, -46], [-28, -14]]; return { hurt: [-30, -50, 12], box: [-62, -104, 6, 2], layers: [...limb(pts, 18, 15, RAGS), { shape: poly([[-46, -14], [-12, -14], [-6, 0], [-50, 0]], [0, -0.4]), ramp: PALL, bias: -0.08 }] }; })(),
    legR: (() => { const pts = [[22, -84], [30, -46], [30, -14]]; return { hurt: [28, -50, 12], box: [-4, -104, 64, 2], layers: [...limb(pts, 18, 15, RAGS), { shape: poly([[12, -14], [48, -14], [56, 0], [8, 0]], [0, -0.4]), ramp: PALL, bias: -0.08 }] }; })(),
  };
  WSPEC.clapper = { box: [-26, -156, 26, 34], tip: [0, 146], layers: [{ shape: capsule(0, 28, 0, -100, 5), ramp: IRON, bias: 0.1 }, { shape: ellipse(0, 30, 8, 6), ramp: IRON, bias: 0.15 }, { shape: ellipse(0, -122, 20, 30), ramp: IRON, bias: 0.05 }],
    detail: d => { d.line(-8, -138, -10, -110, '#9aa0a0'); for (let y = -130; y <= -100; y += 9) d.set(10, y, '#5a2a10'); } };

  // ---------- 石像鬼：從屋簷上爬下來的石頭怪物，蹲著、背上一對石翼 ----------
  const STONE = ['#0c0c0e', '#1a1a1e', '#2a2a2e', '#3c3c40', '#504f52', '#676568', '#807d7e', '#9d9a98'];
  const STONE_D = STONE.slice(0, 6);
  const grain = (i, j) => ((i * 5 + j * 3) % 13 === 0 ? -2 : (i * 2 + j) % 7 === 0 ? -1 : 0);
  const moss = (cx, cy) => d => { [[0, 0], [3, 0], [0, 3], [-3, 3], [3, 3]].forEach(([a, b], k) => d.set(cx + a, cy + b, k % 2 ? '#3a4a24' : '#56682e')); };
  const GARGOYLE = {
    torso: {
      hurt: [8, -126, 13], box: [-112, -244, 60, -70],
      layers: [
        { shape: poly([[-6, -168], [-40, -236], [-62, -214], [-84, -240], [-96, -206], [-116, -214], [-112, -180], [-80, -170], [-60, -150], [-30, -140]], [-0.3, -0.4]), ramp: ['#08080a', '#121216', '#1c1c20', '#28282c', '#36363a'], pattern: grain }, // 後翼
        { shape: ellipse(-2, -118, 34, 42, -20), ramp: STONE, pattern: grain },
        { shape: ellipse(18, -140, 24, 26), ramp: STONE, bias: 0.04, pattern: grain },
        { shape: poly([[6, -166], [-14, -232], [-32, -206], [-52, -228], [-62, -196], [-80, -200], [-70, -170], [-40, -152]], [-0.2, -0.45]), ramp: STONE.slice(1, 7), bias: -0.02, pattern: grain }, // 前翼
      ],
      detail: d => {
        [[-14, -230], [-52, -226], [-80, -200]].forEach(([x, y]) => { d.line(2, -168, x, y, '#807d7e'); d.line(3, -166, x + 2, y + 2, '#1a1a1e'); }); // 翼骨
        [[-40, -234], [-84, -238], [-116, -212]].forEach(([x, y]) => d.line(-8, -166, x, y, '#3c3c40'));
        d.line(6, -150, 14, -120, '#0c0c0e'); d.line(14, -120, 8, -104, '#0c0c0e');                               // 裂縫
        moss(-16, -100)(d); moss(24, -150)(d); moss(-40, -196)(d);
      },
    },
    head: {
      hurt: [44, -168, 12, true], box: [10, -212, 96, -132],
      layers: [
        { shape: poly([[30, -182], [20, -204], [38, -186]], [-0.3, -0.5]), ramp: STONE, bias: 0.05 },              // 角
        { shape: ellipse(44, -168, 24, 21), ramp: STONE, pattern: grain },
        { shape: poly([[54, -176], [88, -166], [86, -150], [56, -150]], [0.4, -0.1]), ramp: STONE, bias: 0.05, pattern: grain }, // 嘴
        { shape: poly([[42, -184], [52, -200], [54, -182]], [-0.2, -0.5]), ramp: STONE, bias: 0.1 },              // 前角
      ],
      detail: d => {
        d.force(60, -174, '#ff8a2a'); d.force(63, -174, '#ffd070'); d.force(60, -171, '#8a2a00'); d.line(52, -180, 66, -178, '#0c0c0e');               // 發光的眼
        d.line(60, -158, 86, -159, '#0c0c0e'); [64, 70, 76, 82].forEach(x => { d.force(x, -161, '#c8c4bc'); d.force(x + 2, -155, '#a8a49c'); });
        moss(32, -160)(d);
      },
    },
    armR: (() => { const pts = [[22, -148], [48, -116], [70, -128]]; return { hurt: [46, -120, 8], box: boxOf([...pts, [86, -128]], 14), layers: limb(pts, 10, 8, STONE).map(l => ({ ...l, pattern: grain })), detail: claws(72, -128, [[10, -6], [13, 0], [10, 6]]) }; })(),
    armL: (() => { const pts = [[-4, -150], [-12, -112], [6, -90]]; return { hurt: [-10, -116, 8], box: boxOf([...pts, [18, -76]], 14), layers: limb(pts, 9.5, 8, STONE_D).map(l => ({ ...l, bias: -0.08 })), detail: claws(8, -88, [[8, 8], [12, 4], [12, -2]]) }; })(),
    legR: (() => { const pts = [[10, -92], [36, -66], [22, -34], [34, -8]]; return { hurt: [30, -64, 9], box: boxOf([...pts, [50, 2]], 16), layers: limb(pts, 14, 7, STONE).map(l => ({ ...l, pattern: grain })), detail: claws(36, -6, [[9, 4], [12, 1]]) }; })(),
    legL: (() => { const pts = [[-20, -88], [-4, -60], [-26, -34], [-14, -8]]; return { hurt: [-8, -60, 9], box: boxOf([...pts, [0, 2]], 16), layers: limb(pts, 13, 7, STONE_D).map(l => ({ ...l, bias: -0.1 })), detail: claws(-12, -6, [[9, 4], [12, 1]]) }; })(),
  };

  // ---------- 骷髏衛兵：殘破的鎖子甲、圓盾、鏽劍 ----------
  const BONE6 = ['#1a170f', '#2a261c', '#5c5442', '#958a6e', '#c4b996', '#e9e0c4'];
  const bones = (pts, r) => limb(pts, r, r * 0.9, BONE6);
  const SKELETON = {
    torso: {
      hurt: [0, -134, 11], box: [-30, -176, 30, -80],
      layers: [
        { shape: capsule(0, -94, 0, -166, 4.5), ramp: BONE6 },
        { shape: poly([[-21, -102], [21, -102], [16, -86], [-16, -86]], [0, -0.3]), ramp: BONE6, bias: 0.05 },         // 骨盆
        { shape: poly([[-23, -166], [23, -166], [21, -110], [12, -104], [2, -112], [-8, -104], [-21, -110]], [0, -0.15]), ramp: MAILR, pattern: mailPat }, // 破鎖甲
        { shape: ellipse(0, -166, 25, 5), ramp: BONE6, bias: 0.1 },                                                    // 鎖骨
      ],
      detail: d => {
        for (let k = 0; k < 3; k++) { const y = -150 + k * 12; d.line(-14 + k, y, 14 - k, y, '#1a170f'); d.line(-13 + k, y + 3, 13 - k, y + 3, '#c4b996'); } // 從破洞看到的肋骨
        d.line(-12, -112, 10, -112, '#2b3034');
      },
    },
    head: {
      hurt: [4, -188, 9, true], box: [-22, -210, 28, -160],
      layers: [
        { shape: ellipse(3, -188, 16, 17), ramp: BONE6 },
        { shape: poly([[-2, -176], [17, -176], [15, -164], [0, -164]], [0.3, 0.2]), ramp: BONE6, bias: -0.06 },     // 下顎
      ],
      detail: d => {
        [[10, -190], [-2, -190]].forEach(([x, y], k) => { for (let a = -3; a <= 3; a += 3) for (let b = -3; b <= 3; b += 3) d.set(x + a, y + b, '#080706'); d.set(x, y, k ? '#3a1a10' : '#ff5a3a'); });
        d.set(15, -182, '#080706'); d.line(1, -172, 15, -172, '#2a261c'); [4, 8, 12].forEach(x => d.set(x, -169, '#2a261c'));
        d.line(-6, -202, 0, -194, '#5c5442');
      },
    },
    armR: (() => { const pts = [[18, -158], [32, -150], [44, -170]]; return { hurt: [30, -152, 6], box: boxOf(pts, 12), layers: bones(pts, 5) }; })(),
    armL: (() => { const pts = [[-14, -156], [-18, -128], [-2, -118]]; return { hurt: [-16, -132, 6], box: boxOf([...pts, [26, -92], [26, -152]], 16), layers: [...bones(pts, 5), { shape: ellipse(6, -122, 27, 29), ramp: STEEL.slice(0, 6), bias: -0.05 }, { shape: ellipse(6, -122, 23, 25), ramp: WOOD, pattern: (i, j) => (i % 3 === 0 ? -1 : 0) }, { shape: ellipse(8, -122, 7, 7), ramp: STEEL, bias: 0.1 }],
      detail: d => { d.line(-10, -138, 18, -106, '#100905'); d.line(-6, -100, 10, -96, '#100905'); } }; })(),
    legL: (() => { const pts = [[-7, -92], [-14, -50], [-11, -10]]; return { hurt: [-12, -54, 6], box: [-34, -104, 8, 2], layers: [...bones(pts, 5.5), { shape: poly([[-22, -10], [-2, -10], [2, 0], [-24, 0]], [0, -0.4]), ramp: BONE6, bias: -0.08 }] }; })(),
    legR: (() => { const pts = [[7, -92], [13, -50], [18, -10]]; return { hurt: [12, -54, 6], box: [-6, -104, 40, 2], layers: [...bones(pts, 5.5), { shape: poly([[12, -10], [32, -10], [36, 0], [10, 0]], [0, -0.4]), ramp: BONE6, bias: -0.04 }] }; })(),
  };

  // ======== 新首領 ========
  // ---------- 納骨堂之王：上百具骨頭拼成的巨大骷髏，戴金冠、披破爛的紫袍 ----------
  const PURP = ['#0c060c', '#1c0e1c', '#2e1830', '#432444', '#5a3258', '#72426e'];
  const OSSUARY = {
    torso: {
      hurt: [0, -176, 13], box: [-58, -228, 46, -100],
      layers: [
        { shape: poly([[-30, -216], [-8, -214], [-14, -150], [-30, -104], [-52, -110], [-44, -170]], [-0.3, -0.2]), ramp: PURP, pattern: (i, j) => (j % 4 === 0 ? -1 : 0) }, // 背後的破袍
        { shape: ellipse(0, -180, 26, 32), ramp: HOLE, line: false },
        { shape: capsule(0, -118, 0, -212, 6.5), ramp: BONE6 },
        { shape: poly([[-26, -128], [26, -128], [20, -108], [-20, -108]], [0, -0.3]), ramp: BONE6, bias: 0.05 },        // 骨盆
        { shape: ellipse(0, -214, 33, 6), ramp: BONE6, bias: 0.1 },                                                    // 鎖骨
      ],
      detail: d => {
        for (let k = 0; k < 6; k++) { const y = -202 + k * 9, w = 25 - k * 1.5; d.force(-w, y, '#1a170f'); for (let x = -w; x <= w; x += 3) { d.force(x, y + Math.abs(x) * 0.12, '#e9e0c4'); d.force(x, y + 3 + Math.abs(x) * 0.12, '#5c5442'); } } // 肋骨
        [[-40, -150], [-36, -120], [-46, -130]].forEach(([x, y]) => d.line(x, y, x + 2, y + 10, '#0c060c'));
      },
    },
    head: {
      hurt: [6, -246, 12, true], box: [-22, -292, 36, -220],
      layers: [
        { shape: ellipse(6, -246, 19, 20), ramp: BONE6 },
        { shape: poly([[0, -232], [24, -232], [22, -220], [2, -220]], [0.3, 0.2]), ramp: BONE6, bias: -0.06 },
        { shape: poly([[-14, -262], [26, -262], [28, -284], [20, -272], [14, -288], [6, -272], [-2, -288], [-8, -272], [-16, -284]], [0.1, -0.4]), ramp: GOLD, bias: 0.05 }, // 金冠
      ],
      detail: d => {
        [[14, -248], [0, -248]].forEach(([x, y]) => { for (let a = -3; a <= 3; a += 3) for (let b = -3; b <= 3; b += 3) d.set(x + a, y + b, '#080706'); d.set(x, y, '#6af0d0'); });
        d.set(20, -240, '#080706'); d.line(2, -228, 22, -228, '#2a261c'); [6, 11, 16].forEach(x => d.set(x, -225, '#2a261c'));
        d.set(6, -268, '#c0201a'); d.set(20, -268, '#2a6ac0');
      },
    },
    armR: (() => { const pts = [[24, -208], [44, -184], [62, -212]]; return { hurt: [42, -188, 8], box: boxOf(pts, 16), layers: bones(pts, 7) }; })(),
    armL: (() => { const pts = [[-24, -206], [-36, -166], [-22, -136]]; return { hurt: [-34, -170, 8], box: boxOf([...pts, [-10, -118]], 16), layers: bones(pts, 7), detail: claws(-20, -132, [[4, 14], [10, 12], [14, 6]]) }; })(),
    legL: (() => { const pts = [[-12, -120], [-20, -66], [-16, -12]]; return { hurt: [-18, -70, 8], box: [-46, -134, 10, 2], layers: [...bones(pts, 7.5), { shape: poly([[-30, -12], [-4, -12], [0, 0], [-32, 0]], [0, -0.4]), ramp: BONE6, bias: -0.08 }] }; })(),
    legR: (() => { const pts = [[12, -120], [20, -66], [24, -12]]; return { hurt: [20, -70, 8], box: [-6, -134, 52, 2], layers: [...bones(pts, 7.5), { shape: poly([[16, -12], [42, -12], [46, 0], [14, 0]], [0, -0.4]), ramp: BONE6, bias: -0.04 }] }; })(),
  };
  WSPEC.bonesword = { box: [-20, -150, 20, 30], tip: [0, 142], layers: [{ shape: capsule(0, 24, 0, -2, 4), ramp: LEATHER }, { shape: poly([[-8, -6], [-8, -116], [0, -142], [8, -116], [8, -6]], [-0.35, -0.4]), ramp: BONE6, bias: 0.05 }, { shape: ellipse(0, -4, 17, 6), ramp: BONE6, bias: 0.1 }],
    detail: d => { for (let y = -110; y <= -14; y += 12) { d.line(-6, y, 6, y, '#5c5442'); d.set(-8, y + 3, '#2a261c'); d.set(8, y + 3, '#2a261c'); } } };

  // ---------- 縫合巨人：好幾種顏色的皮縫在一起，右手是一團手縫成的肉槌 ----------
  const stitch = (ax, ay, bx, by) => d => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 6); for (let t = 0; t <= n; t++) { const x = ax + (bx - ax) * t / n, y = ay + (by - ay) * t / n; d.set(x, y, '#2a0c08'); d.set(x - 3, y - 3, '#d8c8a0'); d.set(x + 3, y + 3, '#d8c8a0'); } };
  const STITCHED = {
    torso: {
      hurt: [6, -150, 17], box: [-74, -236, 74, -76],
      layers: [
        { shape: ellipse(0, -152, 62, 72), ramp: FLESH },
        { shape: ellipse(-22, -188, 30, 26), ramp: ZOM, bias: 0.05 },
        { shape: ellipse(28, -118, 28, 32), ramp: PALL, bias: 0.02 },
        { shape: ellipse(-28, -112, 22, 22), ramp: SKIN_D.concat(['#6a7660']), bias: 0.1 },
        { shape: poly([[-54, -100], [56, -100], [60, -80], [-58, -80]], [0, -0.3]), ramp: APRON },
      ],
      detail: d => {
        stitch(-48, -170, 6, -208)(d); stitch(6, -150, 54, -142)(d); stitch(-6, -132, -4, -88)(d); stitch(-48, -118, -8, -124)(d);
        [[20, -186], [-36, -150]].forEach(([x, y]) => { d.set(x, y, '#9aa0a0'); d.set(x + 3, y, '#4a5050'); });       // 釘書釘般的鐵夾
      },
    },
    head: {
      hurt: [36, -230, 12, true], box: [6, -262, 66, -196],
      layers: [{ shape: ellipse(36, -230, 22, 24), ramp: PALL }, { shape: poly([[14, -244], [36, -252], [58, -240], [52, -232], [20, -236]], [0, -0.4]), ramp: ZOM, bias: 0.05 }],
      detail: d => {
        [[30, -232, '#e8e0a0'], [44, -230, '#a0c0e0'], [38, -244, '#e0e0d8']].forEach(([x, y, c]) => { d.set(x, y, c); d.set(x + 3, y, '#0a0606'); }); // 三隻不同的眼睛
        stitch(24, -216, 54, -214)(d); stitch(18, -244, 56, -238)(d);
      },
    },
    armR: (() => { const pts = [[44, -196], [82, -176], [104, -146]]; return { hurt: [80, -178, 13], box: boxOf([...pts, [138, -104], [140, -150]], 22), layers: [...limb(pts, 20, 16, FLESH), { shape: ellipse(118, -128, 25, 27), ramp: ZOM, bias: 0.02 }],
      detail: d => { [[104, -150, 96, -158], [140, -134, 150, -132], [132, -106, 138, -96], [112, -102, 108, -92], [126, -152, 132, -160]].forEach(([a, b, c, e]) => d.line(a, b, c, e, '#c0aa90', d.force)); stitch(98, -112, 136, -140)(d); } }; })(),
    armL: (() => { const pts = [[-48, -196], [-74, -150], [-58, -104]]; return { hurt: [-70, -152, 12], box: boxOf([...pts, [-52, -84]], 22), layers: [...limb(pts, 18, 14, PALL).map(l => ({ ...l, bias: -0.06 })), { shape: ellipse(-56, -98, 13, 12), ramp: PALL, bias: -0.06 }], detail: claws(-52, -90, [[-6, 12], [2, 13], [8, 10]]) }; })(),
    legL: (() => { const pts = [[-30, -90], [-36, -50], [-32, -14]]; return { hurt: [-34, -52, 13], box: [-70, -112, 6, 2], layers: [...limb(pts, 22, 18, FLESH), { shape: poly([[-54, -14], [-12, -14], [-6, 0], [-58, 0]], [0, -0.4]), ramp: FLESH, bias: -0.08 }], detail: stitch(-50, -60, -20, -56) }; })(),
    legR: (() => { const pts = [[24, -90], [32, -50], [32, -14]]; return { hurt: [30, -52, 13], box: [-6, -112, 70, 2], layers: [...limb(pts, 22, 18, PALL), { shape: poly([[12, -14], [52, -14], [60, 0], [8, 0]], [0, -0.4]), ramp: PALL, bias: -0.08 }] }; })(),
  };

  // ---------- 修道院長：黑紗蒙面的老修女，鐵十字和苦鞭 ----------
  const HABIT = ['#060608', '#0e0e12', '#17171d', '#212129', '#2c2c36', '#393944'];
  const LINEN2 = ['#2a2824', '#5a564c', '#8e887a', '#bab4a4', '#dcd6c6', '#f2eee2'];
  const ABBESS = {
    torso: {
      hurt: [4, -160, 14], box: [-60, -228, 62, -56],
      layers: [
        { shape: poly([[-30, -214], [30, -214], [44, -120], [58, -60], [-56, -60], [-44, -120]], [0, -0.15]), ramp: HABIT, pattern: i => (i % 5 === 0 ? -1 : 0) },
        { shape: poly([[-14, -214], [16, -214], [20, -64], [-18, -64]], [0.05, -0.2]), ramp: HABIT, bias: 0.1 },        // 肩衣
        { shape: ellipse(0, -212, 28, 11), ramp: LINEN2 },                                                            // 白頸巾
        { shape: ellipse(0, -128, 34, 4), ramp: LEATHER.slice(0, 5) },
      ],
      detail: d => {
        for (let k = 0; k < 10; k++) d.force(-10 + Math.sin(k * 0.6) * 6, -196 + k * 6, k % 3 ? '#3a2a1a' : '#b88a34');  // 念珠
        d.line(-6, -136, 6, -136, '#b88a34'); d.line(0, -142, 0, -128, '#b88a34');
        [[-30, -90], [36, -100]].forEach(([x, y]) => d.line(x, y, x + 2, y + 12, '#3a0806'));
      },
    },
    head: {
      hurt: [16, -242, 10, true], box: [-38, -284, 42, -206],
      layers: [
        { shape: poly([[-16, -272], [22, -274], [34, -240], [30, -214], [-6, -214], [-34, -230]], [-0.2, -0.3]), ramp: HABIT, bias: 0.05 }, // 黑紗
        { shape: ellipse(14, -242, 15, 20), ramp: LINEN2, bias: 0.05 },
        { shape: ellipse(17, -240, 10, 15), ramp: ['#020202', '#060505', '#0c0a0a'], line: false },
      ],
      detail: d => {
        d.force(14, -246, '#f0e8d0'); d.force(21, -246, '#f0e8d0');
        for (let y = -238; y <= -228; y += 3) d.force(17, y, '#4a0604');
        d.line(-20, -262, 10, -270, '#2c2c36');
      },
    },
    armR: (() => { const pts = [[22, -204], [44, -176], [64, -194]]; return { hurt: [44, -180, 9], box: boxOf([...pts, [74, -194]], 18), layers: [...limb(pts, 12, 10, HABIT), { shape: ellipse(68, -194, 7, 7), ramp: PALE }] }; })(),
    armL: (() => { const pts = [[-24, -204], [-36, -162], [-22, -130]]; return { hurt: [-34, -164, 9], box: boxOf([...pts, [-40, -58], [-10, -58]], 18), layers: [...limb(pts, 12, 10, HABIT), { shape: ellipse(-20, -126, 7, 7), ramp: PALE }],
      detail: d => { for (let k = 0; k < 4; k++) for (let t = 0; t < 9; t++) { const x = -20 - k * 4 + Math.sin(t * 0.7 + k) * 3, y = -120 + t * 7; d.force(x, y, t % 3 === 2 ? '#9a9083' : '#3a2214'); } } }; })(),
    legL: (() => { const pts = [[-14, -70], [-16, -38], [-16, -10]]; return { hurt: [-16, -42, 9], box: [-40, -88, 8, 2], layers: [...limb(pts, 11, 9, HABIT), { shape: poly([[-28, -10], [-6, -10], [-2, 0], [-30, 0]], [0, -0.4]), ramp: LEATHER.slice(0, 4) }] }; })(),
    legR: (() => { const pts = [[12, -70], [18, -38], [18, -10]]; return { hurt: [18, -42, 9], box: [-8, -88, 44, 2], layers: [...limb(pts, 11, 9, HABIT), { shape: poly([[8, -10], [30, -10], [36, 0], [6, 0]], [0, -0.4]), ramp: LEATHER.slice(0, 4) }] }; })(),
  };
  WSPEC.ironcross = { box: [-42, -172, 42, 42], tip: [0, 166], layers: [{ shape: capsule(0, 38, 0, -160, 5), ramp: IRON, bias: 0.12 }, { shape: capsule(-34, -116, 34, -116, 6.5), ramp: IRON, bias: 0.12 }, { shape: ellipse(0, -116, 9, 9), ramp: IRON, bias: 0.18 }],
    detail: d => { d.set(0, -116, '#c0201a'); [[-20, -116], [18, -114], [0, -60], [2, -150]].forEach(([x, y]) => d.set(x, y, '#5a2a10')); } };

  const SPRITES = { ghoul: GHOUL, butcher: BUTCHER, orc: ORCS, goblin: GOBLIN, zombie: ZOMBIE, cultist: CULTIST, bishop: BISHOP, rat: RAT, hound: HOUND, doctor: DOCTOR, ringer: RINGER, gargoyle: GARGOYLE, skeleton: SKELETON, ossuary: OSSUARY, stitched: STITCHED, abbess: ABBESS };
  const cache = {};
  function knightPart(eq, id, damaged = false) {
    const key = 'k' + id + [eq.head, eq.under, eq.coat, eq.torso, eq.arms, eq.legs, eq.shield, eq._grip, eq._skin].join() + damaged;
    if (cache[key]) return cache[key];
    const spec = knightSpec(eq, id);
    return cache[key] = render(spec, damaged && spec.hurt ? { hole: spec.hurt } : {});
  }
  // damaged = true：在該部位預設的位置挖出破口（頭是真的缺一塊）
  function part(monster, id, damaged = false) {
    const key = monster + id + damaged, spec = SPRITES[monster][id];
    return cache[key] ||= render(spec, damaged && spec.hurt ? { hole: spec.hurt } : {});
  }
  // 一組對齊像素格的方塊
  const snap = v => Math.round(v / PX) * PX;
  const blocks = list => list.map(([x, y, c, w = 1, h = 1]) => `<rect x="${snap(x)}" y="${snap(y)}" width="${PX * w}" height="${PX * h}" fill="${c}"/>`).join('');

  return { PX, render, grade, capsule, ellipse, poly, part, knightPart, weapon, wbox: k => WSPEC[k] && WSPEC[k].box, wtip: k => WSPEC[k] && WSPEC[k].tip, grip2, blocks, snap, has: m => !!SPRITES[m] };
})();
