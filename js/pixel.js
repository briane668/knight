// 像素繪製器：用「有體積的形狀」描述一個部位，依光源一格一格上色，
// 加上抖色、粗黑描邊，輸出成 PNG，放進 SVG 的部位群組裡。
// 座標一律用角色自己的座標（跟向量版相同），PX 是一格像素佔幾個座標單位。

const PIX = (() => {
  const PX = 3;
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

  // ---------- 繪製 ----------
  // spec = { box:[x0,y0,x1,y1], layers:[{ shape, ramp:[hex...], line? }], detail(d) , hole? }
  function render(spec, opt = {}) {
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
        b = 0.04 + 0.96 * Math.pow(Math.max(0, b), 1.35);
        b = Math.max(0, Math.min(0.999, b + BAYER[(j % 4) * 4 + (i % 4)] / ramp.length * 1.1 + (ly_.bias || 0)));
        col[j * W + i] = ramp[Math.floor(b * ramp.length)];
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
    out.forEach((c, k) => { if (!c) return; img.data.set([c[0], c[1], c[2], 255], k * 4); });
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

  const SPRITES = { ghoul: GHOUL };
  const cache = {};
  // damaged = true：在該部位預設的位置挖出破口（頭是真的缺一塊）
  function part(monster, id, damaged = false) {
    const key = monster + id + damaged, spec = SPRITES[monster][id];
    return cache[key] ||= render(spec, damaged && spec.hurt ? { hole: spec.hurt } : {});
  }
  // 一組對齊像素格的方塊
  const snap = v => Math.round(v / PX) * PX;
  const blocks = list => list.map(([x, y, c, w = 1, h = 1]) => `<rect x="${snap(x)}" y="${snap(y)}" width="${PX * w}" height="${PX * h}" fill="${c}"/>`).join('');
  return { PX, part, blocks, snap, has: m => !!SPRITES[m] };
})();
