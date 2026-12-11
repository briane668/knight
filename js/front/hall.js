// 正面視角的背景：往深處收的地道（透視），灰黑石頭、墨線、排線陰影
// FRONT.hall(region) → { back, light, gy, vp }；gy 是怪物站的地面高度
(() => {
  const VX = 400, VY = 125;            // 消失點
  const HW = 520, FL = 300, WT = -80;  // 近處（z=1）的半寬、地板、牆頂（拱腳）
  const AR = 260, Z = 4.2;             // 拱高、地道盡頭的深度
  const P = (X, Y, z) => [VX + X / z, VY + Y / z];
  const f = n => n.toFixed(1);
  const pt = ([x, y]) => `${f(x)} ${f(y)}`;
  const INK = '#0a0a0b';
  // 固定種子：每回合重畫，排線不能跳動
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // 地道的截面（在深度 z）：左牆往上、拱、右牆往下。pointed = 修道院的尖拱
  const section = (z, pointed, inset = 0) => {
    const w = (HW - inset) / z, xl = VX - w, xr = VX + w, yb = VY + FL / z, ys = VY + WT / z;
    if (!pointed) return `M${f(xl)} ${f(yb)}V${f(ys)}A${f(w)} ${f((AR - inset) / z)} 0 0 1 ${f(xr)} ${f(ys)}V${f(yb)}`;
    const top = VY + (WT - AR - 60) / z;
    return `M${f(xl)} ${f(yb)}V${f(ys)}Q${f(xl)} ${f(top + 70 / z)} ${f(VX)} ${f(top)}Q${f(xr)} ${f(top + 70 / z)} ${f(xr)} ${f(ys)}V${f(yb)}`;
  };
  // 截面上第 t（0–1）個點：沿著左牆→拱→右牆
  const onSection = (t, z, pointed) => {
    const wallLen = FL - WT, arcLen = Math.PI * (HW + AR) / 2, total = wallLen * 2 + arcLen;
    let d = t * total;
    if (d < wallLen) return P(-HW, FL - d, z);
    d -= wallLen;
    if (d < arcLen) { const a = Math.PI - d / arcLen * Math.PI; return P(HW * Math.cos(a), WT - (pointed ? AR + 60 : AR) * Math.pow(Math.sin(a), pointed ? 0.7 : 1), z); }
    d -= arcLen;
    return P(HW, WT + d, z);
  };
  const toFar = ([x, y], z1, z2) => [VX + (x - VX) * z1 / z2, VY + (y - VY) * z1 / z2];

  const STYLE = {
    dungeon: { stone: '#323436', floor: '#262728', rib: '#404244', seed: 11 },
    crypt: { stone: '#303433', floor: '#252827', rib: '#3d4241', seed: 23 },
    abattoir: { stone: '#363433', floor: '#282625', rib: '#43403e', seed: 37, tiles: true },
    abbey: { stone: '#313439', floor: '#26282c', rib: '#404349', seed: 53, pointed: true },
  };
  const cache = {};

  function hall(region) {
    if (cache[region]) return cache[region];
    const S = STYLE[region] || STYLE.dungeon, R = rng(S.seed), pt2 = S.pointed;
    let o = '';
    // 底色、地板
    o += `<rect x="-100" y="-220" width="1000" height="660" fill="${S.stone}"/>`;
    const fl = [P(-HW, FL, 1), P(HW, FL, 1), P(HW, FL, Z), P(-HW, FL, Z)];
    o += `<path d="M${fl.map(pt).join('L')}Z" fill="${S.floor}"/>`;

    // 牆上的石縫：一條條往消失點收的線（沿著截面）
    const courses = 26;
    for (let i = 1; i < courses; i++) {
      const t = i / courses + (R() - 0.5) * 0.008, a = onSection(t, 1, pt2), b = toFar(a, 1, Z);
      o += `<path d="M${pt(a)}L${pt(b)}" stroke="${INK}" stroke-width="${(1.2 + R() * 1.2).toFixed(1)}" opacity=".75"/>`;
      // 豎縫：每一排錯開
      for (let z = 1.05 + R() * 0.2; z < Z; z *= 1.16 + R() * 0.12) {
        const p = onSection(t, z, pt2), q = onSection(t - 1 / courses, z, pt2);
        o += `<path d="M${pt(p)}L${pt(q)}" stroke="${INK}" stroke-width="${f(2.2 / z)}" opacity=".7"/>`;
      }
    }
    // 牆面的排線陰影：靠近地板和拱頂的地方比較密
    for (let k = 0; k < 520; k++) {
      const t = R(), z = 1 + Math.pow(R(), 1.6) * (Z - 1.3);
      if (t > 0.3 && t < 0.7 && R() < 0.6) continue;
      const [x, y] = onSection(t, z, pt2), L = (6 + R() * 12) / z, ang = (t < 0.5 ? -1 : 1) * (0.9 + R() * 0.3);
      o += `<path d="M${f(x)} ${f(y)}l${f(Math.cos(ang) * L)} ${f(Math.sin(ang) * L)}" stroke="${INK}" stroke-width="${f(1.4 / Math.sqrt(z))}" opacity=".45"/>`;
    }
    // 屠宰場：牆的下半截貼磁磚（比較細的格子、淺色）
    if (S.tiles) for (let Y = FL; Y > 60; Y -= 34) for (const s of [-1, 1]) {
      const a = P(s * HW, Y, 1), b = P(s * HW, Y, Z);
      o += `<path d="M${pt(a)}L${pt(b)}" stroke="#58544f" stroke-width="1.2" opacity=".55"/>`;
      for (let z = 1.05; z < Z; z *= 1.09) { const p = P(s * HW, Y, z), q = P(s * HW, Y - 34, z); o += `<path d="M${pt(p)}L${pt(q)}" stroke="#58544f" stroke-width="${f(1.2 / z)}" opacity=".5"/>`; }
    }

    // 地板石板：縱線往消失點收、橫線越遠越密，加裂縫
    for (let X = -HW; X <= HW; X += 104) {
      const a = P(X + (R() - 0.5) * 30, FL, 1), b = P(X, FL, Z);
      o += `<path d="M${pt(a)}L${pt(b)}" stroke="${INK}" stroke-width="2" opacity=".8"/>`;
    }
    for (let z = 1.08; z < Z; z *= 1.17 + R() * 0.06) {
      const a = P(-HW, FL, z), b = P(HW, FL, z), wob = (R() - 0.5) * 6 / z;
      o += `<path d="M${pt(a)}L${f(VX)} ${f((a[1] + b[1]) / 2 + wob)}L${pt(b)}" stroke="${INK}" stroke-width="${f(2.6 / z)}" fill="none" opacity=".8"/>`;
    }
    for (let k = 0; k < 18; k++) { // 裂縫
      let [x, y] = P((R() - 0.5) * HW * 1.8, FL, 1.1 + R() * 2.2); const z = (y - VY) / FL;
      let d = `M${f(x)} ${f(y)}`;
      for (let s = 0; s < 4; s++) { x += (R() - 0.5) * 40 * z; y += (R() - 0.5) * 8 * z; d += `L${f(x)} ${f(y)}`; }
      o += `<path d="${d}" stroke="${INK}" stroke-width="1.2" fill="none" opacity=".6"/>`;
    }
    // 地板排線：近處暗
    for (let k = 0; k < 140; k++) {
      const z = 1 + Math.pow(R(), 0.8) * 1.6, [x, y] = P((R() - 0.5) * HW * 2, FL, z), L = 10 / z;
      o += `<path d="M${f(x)} ${f(y)}l${f(L)} ${f(-L * 0.35)}" stroke="${INK}" stroke-width="1.2" opacity=".35"/>`;
    }

    // 區域佈置（畫在拱肋之間的牆上）
    o += props(region, R);

    // 拱肋：一圈一圈的石拱，近大遠小
    const ribs = [1.32, 1.78, 2.5, 3.5];
    for (const z of [...ribs].reverse()) {
      const w = 34 / z;
      o += `<path d="${section(z, pt2)}" stroke="${INK}" stroke-width="${f(w + 5 / z)}" fill="none"/>`;
      o += `<path d="${section(z, pt2)}" stroke="${S.rib}" stroke-width="${f(w)}" fill="none"/>`;
      // 拱石的分縫
      for (let t = 0.04; t < 1; t += 0.045) { const a = onSection(t, z * 0.985, pt2), b = onSection(t, z * 1.015, pt2); o += `<path d="M${pt(a)}L${pt(b)}" stroke="${INK}" stroke-width="${f(2 / z)}" opacity=".8"/>`; }
    }
    // 地道盡頭：一片黑，裡面還有一道更遠的拱
    o += `<path d="${section(Z, pt2)}Z" fill="#050506"/>`;
    o += `<path d="${section(Z * 1.6, pt2)}" stroke="#1a1b1d" stroke-width="3" fill="none"/>`;
    o += `<path d="${section(Z, pt2)}" stroke="${INK}" stroke-width="5" fill="none"/>`;

    // 光：盡頭吸走光線、四周壓暗、怪物站的地方有一點冷光
    const gy = VY + FL / 2.15;
    const light = `
      <radialGradient id="hallVig" cx="400" cy="170" r="560" gradientUnits="userSpaceOnUse"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient>
      <rect x="-100" y="-220" width="1000" height="660" fill="url(#hallVig)" pointer-events="none"/>`;
    const back = o + `<rect x="-100" y="-220" width="1000" height="660" fill="url(#hallFar)"/>
      <ellipse cx="${VX + 30}" cy="${gy + 6}" rx="230" ry="42" fill="#9aa3ab" opacity=".07"/>`;
    return cache[region] = { back: `<radialGradient id="hallFar" cx="${VX}" cy="${VY + 40}" r="330" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#000" stop-opacity=".9"/><stop offset=".45" stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>` + back, light, gy, vp: [VX, VY] };
  }

  // 牆上的一塊（左或右牆，深度 z1–z2，高度 Yb–Yt）
  const wallQuad = (s, z1, z2, Yb, Yt) => [P(s * HW, Yb, z1), P(s * HW, Yb, z2), P(s * HW, Yt, z2), P(s * HW, Yt, z1)];
  const quad = q => `M${q.map(pt).join('L')}Z`;

  function props(region, R) {
    let o = '';
    const spans = [[1.08, 1.26], [1.42, 1.7], [1.9, 2.38], [2.65, 3.3]]; // 拱肋之間
    if (region === 'crypt') {
      // 壁龕：兩層，塞滿頭骨
      for (const [z1, z2] of spans) for (const s of [-1, 1]) for (const [Yb, Yt] of [[250, 160], [120, 30]]) {
        const za = z1 + (z2 - z1) * 0.12, zb = z2 - (z2 - z1) * 0.12;
        o += `<path d="${quad(wallQuad(s, za, zb, Yb, Yt))}" fill="#0b0c0c" stroke="${INK}" stroke-width="${f(3 / za)}"/>`;
        const n = 2 + (R() * 2 | 0);
        for (let k = 0; k < n; k++) {
          const z = za + (zb - za) * (k + 0.5) / n, [x, y] = P(s * HW, Yb - 4, z), r = 15 / z;
          // 頭骨：圓顱、下巴、兩個並排的眼窩、鼻孔；有的歪倒
          const tilt = (R() - 0.5) * 50, e = r * 0.27;
          o += `<g transform="rotate(${tilt.toFixed(0)} ${f(x)} ${f(y - r)})"><path d="M${f(x - r * 0.42)} ${f(y - r * 0.2)}v${f(r * 0.2)}h${f(r * 0.84)}v${f(-r * 0.2)}Z" fill="#7a766b" stroke="${INK}" stroke-width="${f(1.4 / z)}"/>`
            + `<circle cx="${f(x)}" cy="${f(y - r * 0.85)}" r="${f(r * 0.72)}" fill="#8f8a7e" stroke="${INK}" stroke-width="${f(1.6 / z)}"/>`
            + `<circle cx="${f(x - e)}" cy="${f(y - r * 0.78)}" r="${f(r * 0.19)}" fill="${INK}"/><circle cx="${f(x + e)}" cy="${f(y - r * 0.78)}" r="${f(r * 0.19)}" fill="${INK}"/>`
            + `<path d="M${f(x)} ${f(y - r * 0.5)}l${f(-r * 0.08)} ${f(r * 0.15)}h${f(r * 0.16)}Z" fill="${INK}"/></g>`;
        }
      }
      // 地上的骨頭
      for (let k = 0; k < 9; k++) {
        const [x, y] = P((R() - 0.5) * HW * 1.7, FL, 1.15 + R() * 1.6), z = FL / (y - VY), L = 26 / z, a = R() * 3;
        o += `<path d="M${f(x)} ${f(y)}l${f(Math.cos(a) * L)} ${f(Math.sin(a) * L * 0.3)}" stroke="${INK}" stroke-width="${f(8 / z)}" stroke-linecap="round"/><path d="M${f(x)} ${f(y)}l${f(Math.cos(a) * L)} ${f(Math.sin(a) * L * 0.3)}" stroke="#8a8578" stroke-width="${f(5 / z)}" stroke-linecap="round"/>`;
      }
    } else if (region === 'abattoir') {
      // 天花板的吊軌與鉤子、掛著的屍塊
      for (const s of [-1, 1]) { const X = s * 200, a = P(X, WT - AR + 40, 1), b = P(X, WT - AR + 40, Z); o += `<path d="M${pt(a)}L${pt(b)}" stroke="${INK}" stroke-width="7"/><path d="M${pt(a)}L${pt(b)}" stroke="#4b4846" stroke-width="3"/>`; }
      for (const [z, X, meat] of [[1.25, -200, 1], [1.6, 200, 0], [2.05, -200, 1], [2.8, 200, 1], [3.4, -200, 0]]) {
        const [x, y] = P(X, WT - AR + 40, z), L = 150 / z;
        o += `<path d="M${f(x)} ${f(y)}v${f(L)}" stroke="${INK}" stroke-width="${f(4 / z)}"/>`;
        if (meat) o += `<path d="M${f(x)} ${f(y + L)}q${f(-34 / z)} ${f(40 / z)} ${f(-14 / z)} ${f(130 / z)}q${f(14 / z)} ${f(30 / z)} ${f(28 / z)} 0q${f(20 / z)} ${f(-90 / z)} ${f(-14 / z)} ${f(-130 / z)}Z" fill="#3a2422" stroke="${INK}" stroke-width="${f(3 / z)}"/>`
          + `<path d="M${f(x - 6 / z)} ${f(y + L + 40 / z)}q${f(-8 / z)} ${f(40 / z)} 0 ${f(70 / z)}" stroke="#5a0a06" stroke-width="${f(5 / z)}" fill="none"/>`;
        else o += `<path d="M${f(x)} ${f(y + L)}q${f(10 / z)} ${f(10 / z)} 0 ${f(22 / z)}q${f(-10 / z)} 0 ${f(-8 / z)} ${f(-8 / z)}" stroke="#6d6a66" stroke-width="${f(4 / z)}" fill="none"/>`;
      }
      // 牆上往下流的血、地上的血泊與排水溝
      for (let k = 0; k < 10; k++) {
        const s = R() < 0.5 ? -1 : 1, z = 1.1 + R() * 2.2, [x, y] = P(s * HW, 40 + R() * 120, z), L = (60 + R() * 120) / z;
        o += `<path d="M${f(x)} ${f(y)}q${f(2 / z)} ${f(L / 2)} 0 ${f(L)}" stroke="#4a0806" stroke-width="${f((5 + R() * 8) / z)}" fill="none" stroke-linecap="round" opacity=".85"/>`;
      }
      const g1 = P(0, FL, 1), g2 = P(0, FL, Z);
      o += `<path d="M${pt(g1)}L${pt(g2)}" stroke="#141010" stroke-width="18"/><path d="M${pt(g1)}L${pt(g2)}" stroke="#3a0806" stroke-width="7" opacity=".9"/>`;
      for (let k = 0; k < 6; k++) { const [x, y] = P((R() - 0.5) * HW * 1.4, FL, 1.2 + R() * 1.8), z = FL / (y - VY); o += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f((40 + R() * 50) / z)}" ry="${f((8 + R() * 6) / z)}" fill="#3a0806" opacity=".8"/>`; }
    } else if (region === 'abbey') {
      // 細長的尖窗，冷白的月光斜斜照進來
      for (const [z1, z2] of spans.slice(0, 3)) for (const s of [-1, 1]) {
        const za = z1 + (z2 - z1) * 0.3, zb = z2 - (z2 - z1) * 0.3, q = wallQuad(s, za, zb, 120, -40), tip = P(s * HW, -110, (za + zb) / 2);
        o += `<path d="M${pt(q[0])}L${pt(q[1])}L${pt(q[2])}L${pt(tip)}L${pt(q[3])}Z" fill="#8d97a3" stroke="${INK}" stroke-width="${f(5 / za)}"/>`
          + `<path d="M${pt(P(s * HW, 40, za))}L${pt(P(s * HW, 40, zb))}M${pt(P(s * HW, 120, (za + zb) / 2))}L${pt(P(s * HW, -100, (za + zb) / 2))}" stroke="${INK}" stroke-width="${f(3 / za)}"/>`;
        const fx = P(-s * HW * 0.2, FL, (za + zb) / 2 * 1.05);
        o += `<path d="M${pt(q[2])}L${pt(q[3])}L${f(fx[0] - 60 / za)} ${f(fx[1])}L${f(fx[0] + 60 / za)} ${f(fx[1])}Z" fill="#b7c0ca" opacity=".06"/>`;
      }
      // 燭台
      for (const s of [-1, 1]) {
        const [x, y] = P(s * HW * 0.82, FL, 1.5), z = 1.5;
        o += `<path d="M${f(x)} ${f(y)}v${f(-150 / z)}M${f(x - 24 / z)} ${f(y - 150 / z)}h${f(48 / z)}" stroke="${INK}" stroke-width="${f(9 / z)}"/><path d="M${f(x)} ${f(y)}v${f(-150 / z)}" stroke="#55524c" stroke-width="${f(4 / z)}"/>`
          + [-20, 0, 20].map(d => `<rect x="${f(x + d / z - 4 / z)}" y="${f(y - 172 / z)}" width="${f(8 / z)}" height="${f(20 / z)}" fill="#a49d8c"/><ellipse cx="${f(x + d / z)}" cy="${f(y - 180 / z)}" rx="${f(4 / z)}" ry="${f(8 / z)}" fill="#e6c98a" class="flame"/>`).join('');
      }
    } else {
      // 一般地牢：牆上的火把（光很小、顏色淡）、鐵鍊
      for (const [z, s] of [[1.55, -1], [1.55, 1], [2.9, -1], [2.9, 1]]) {
        const [x, y] = P(s * HW, 40, z);
        o += `<circle cx="${f(x)}" cy="${f(y - 20 / z)}" r="${f(120 / z)}" fill="url(#glow)" opacity=".7"/>`
          + `<path d="M${f(x)} ${f(y)}l${f(-s * 18 / z)} ${f(-20 / z)}" stroke="${INK}" stroke-width="${f(10 / z)}"/><path d="M${f(x)} ${f(y)}l${f(-s * 18 / z)} ${f(-20 / z)}" stroke="#4a3f33" stroke-width="${f(5 / z)}"/>`
          + `<path class="flame" d="M${f(x - s * 18 / z)} ${f(y - 56 / z)}q${f(12 / z)} ${f(18 / z)} 0 ${f(32 / z)}q${f(-12 / z)} ${f(-14 / z)} 0 ${f(-32 / z)}Z" fill="#d08a48"/>`;
      }
    }
    return o;
  }

  FRONT.hall = hall;
  FRONT.HALL = { VX, VY, FL };
})();
