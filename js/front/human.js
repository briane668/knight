// 正面人形怪物的共用骨架：FRONT.human(cfg) 回傳跟 FRONT_MON 一樣格式的角色。
// 每隻怪物只要描述自己的頭、身體（衣服）、手腳的材質、武器，骨架的比例與關節由這裡算。
//
// 基本比例（H = 1、W = 1，大約跟騎士一樣高）：
//   頭頂 -232、頭中心 -210、脖子 -190、肩膀 y -180（x ±34）、手肘 -134、手腕 -92、
//   髖 -110（x ±14）、膝蓋 -58、腳踝 -12。H 把所有 y 拉長，W 把所有 x 撐寬。
// 畫面左邊是牠的右手（armR，s = -1），拿主武器。
FRONT.human = (() => {
  const { capsule: C, ellipse: E, poly: P } = PIX, { union } = FRONT, render = (s, o = {}) => PIX.render(s, { ...o, grade: true });
  // 預設是戰鬥姿態：屈膝、兩腳張開、上身壓低往前，持武器的右手舉到胸前、左手護在身前。
  // o.stance = 'stand' 改回直立；o.crouch 調整蹲低的程度（像素，預設 12）
  const geo = (H = 1, W = 1, o = {}) => {
    const st = o.stance !== 'stand', C = st ? (o.crouch ?? 12) : 0;
    const y = v => v * H, x = v => v * W, u = v => v * H + C;   // u：上半身，整體壓低 C
    const arm = st ? {
      [-1]: { el: [o.elX ?? 54, -148], wr: [o.wrX ?? 36, -134], hand: [o.wrX ?? 34, -126] },   // 武器手：舉到胸前
      [1]: { el: [o.elX ?? 50, -140], wr: [(o.wrX ?? 40) - 4, -112], hand: [(o.wrX ?? 40) - 4, -104] }, // 空手：護在身前
    } : null;
    const A = (s, k, dx, dy) => arm ? [x(arm[s][k][0]) * s, u(arm[s][k][1])] : [x(dx) * s, y(dy)];
    return {
      H, W, x, y, u, C, stance: st,
      head: [st ? 0 : 0, u(o.headY ?? -210) + (st ? 3 : 0)], headR: [15 * (o.headK ?? 1), 18 * (o.headK ?? 1)], neck: u(-190), top: u(-232),
      sh: s => [x(st ? 36 : 34) * s, u(-180) + (st && s === -1 ? -2 : 0)],
      el: s => A(s, 'el', o.elX ?? 44, -134), wr: s => A(s, 'wr', o.wrX ?? 46, -92), hand: s => A(s, 'hand', o.wrX ?? 46, -82),
      hip: s => [x(st ? 16 : 14) * s, u(-110)], knee: s => [x(st ? 30 : 18) * s, y(-58) + C * 0.4], ankle: s => [x(st ? 34 : 18) * s, y(-12)],
      chestY: u(-152), waistY: u(-122), hemY: u(o.hemY ?? -96),
    };
  };
  // 一隻手：上臂、前臂、手。mat = { upper, fore, hand }（每個是 { ramp, pattern, bias }），r 是粗細倍率
  function armSpec(G, s, mat, r = 1, extra = {}) {
    const sh = G.sh(s), el = G.el(s), wr = G.wr(s), hd = G.hand(s);
    // 有肌肉起伏的手臂：肩頭（三角肌）、上臂往肘收、前臂靠肘那段鼓起再收到手腕。
    // 同一種材質就合成一整塊，關節不會出現一圈一圈的接縫
    const lp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const dl = [sh[0] + 3 * s, sh[1] + 4], fm = lp(el, wr, 0.3);
    // 肩膀不是一顆球：從脖子往外斜下的斜方肌接到三角肌，蓋住軀幹的肩線
    const trap = C(sh[0] - 14 * s * r, sh[1] - 3 * r, sh[0] + 3 * s * r, sh[1] + 5 * r, 5 * r, 9 * r);
    const upper = union(trap, E(dl[0], dl[1] + 2, 9.5 * r, 9 * r), C(sh[0], sh[1], el[0], el[1], 9.5 * r, 7 * r), E(...lp(sh, el, 0.45), 9 * r, 10 * r));
    const fore = union(C(el[0], el[1], wr[0], wr[1], 7.5 * r, 5.5 * r), E(fm[0], fm[1], 8.5 * r, 9 * r));
    // 手：手掌加一根往身體內側的拇指
    const hand = union(E(hd[0], hd[1], 7 * r, 8 * r), C(hd[0], hd[1] - 2, hd[0] + 6 * s * r, hd[1] - 7 * r, 3 * r, 2.5 * r));
    const same = !mat.fore || mat.fore === mat.upper;
    const L = [
      ...(same ? [{ shape: union(upper, fore), ...mat.upper }] : [{ shape: upper, ...mat.upper }, { shape: fore, ...mat.fore }]),
      { shape: hand, ...(mat.hand || mat.fore || mat.upper) },
      ...(extra.layers ? extra.layers(G, s) : []),
    ];
    const xs = [sh[0], el[0], hd[0]], pad = 20 * r + (extra.pad || 0);
    return {
      px: 2, pivot: sh, hurt: [(sh[0] + el[0]) / 2, (sh[1] + el[1]) / 2 + 6, 7 * r],
      box: [Math.min(...xs) - pad, sh[1] - 24 * r - (extra.padTop || 0), Math.max(...xs) + pad, hd[1] + 16 * r + (extra.padBot || 0)],
      layers: L, detail: d => extra.detail && extra.detail(d, G, s),
    };
  }
  function legSpec(G, s, mat, r = 1, extra = {}) {
    const hp = G.hip(s), kn = G.knee(s), an = G.ankle(s);
    // 大腿上粗下細、膝蓋略收、小腿肚在上三分之一往外鼓
    const lp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const tm = lp(hp, kn, 0.35), cf = lp(kn, an, 0.3);
    const thigh = union(C(hp[0], hp[1], kn[0], kn[1], 12 * r, 8 * r), E(tm[0], tm[1], 12 * r, 14 * r));
    const shin = union(C(kn[0], kn[1], an[0], an[1], 8 * r, 5.5 * r), E(cf[0] + 1.5 * s * r, cf[1], 8.5 * r, 11 * r));
    const same = !mat.shin || mat.shin === mat.thigh;
    const L = [
      ...(same ? [{ shape: union(thigh, shin), ...mat.thigh }] : [{ shape: thigh, ...mat.thigh }, { shape: shin, ...mat.shin }]),
      { shape: E(an[0] + 3 * s, -6, 11 * r, 6 * r), ...(mat.foot || mat.shin || mat.thigh) },
      ...(extra.layers ? extra.layers(G, s) : []),
    ];
    return {
      px: 2, pivot: hp, hurt: [kn[0], kn[1] - 4, 7 * r],
      box: [Math.min(hp[0], kn[0], an[0]) - 22 * r, hp[1] - 16 * r, Math.max(hp[0], kn[0], an[0]) + 22 * r, 6],
      layers: L, detail: d => extra.detail && extra.detail(d, G, s),
    };
  }
  // 怪物不再拿武器：只留刃尖／握把標記給出手動畫定位。
  // 武器：握把在手上。rot 是角度（0 = 刃朝上），s 決定往外傾
  const weaponSvg = (G, s, w) => {
    const hd = G.hand(s);
    return `<g transform="translate(${hd[0] + (w.dx || 0) * s} ${hd[1] + (w.dy || 0)}) rotate(${(w.rot ?? 20) * s}) scale(${w.sc || 1.1})"><circle class="hilt" cx="0" cy="0" r=".1" fill="none"/><circle class="tip" cx="0" cy="-70" r=".1" fill="none"/></g>`;
  };

  // cfg：H、W、geo（比例微調）、scale（場景縮放）、
  //      head(G) / torso(G) → spec（layers、detail、box、hurt）、
  //      arm = { mat, r, extra } 或 armR／armL 分開、leg = { mat, r, extra }、
  //      weaponR／weaponL = { key, rot, sc, dx, dy } 或 svgR／svgL(G) 自己畫的東西、
  //      order（繪製順序，預設 腿 → 身 → 手 → 頭）、lay（斷肢落地）
  return function human(cfg) {
    const G = geo(cfg.H, cfg.W, cfg.geo || {});
    const specs = {
      head: { px: 2, ...cfg.head(G) },
      torso: { px: 2, ...cfg.torso(G) },
      armR: armSpec(G, -1, (cfg.armR || cfg.arm).mat, (cfg.armR || cfg.arm).r, (cfg.armR || cfg.arm).extra),
      armL: armSpec(G, 1, (cfg.armL || cfg.arm).mat, (cfg.armL || cfg.arm).r, (cfg.armL || cfg.arm).extra),
      legR: legSpec(G, -1, cfg.leg.mat, cfg.leg.r, cfg.leg.extra),
      legL: legSpec(G, 1, cfg.leg.mat, cfg.leg.r, cfg.leg.extra),
    };
    specs.head.pivot = specs.head.pivot || [0, G.neck];
    const cache = {};
    // 圖片部位：cfg.img = { 部位: { src, x, y, w, h } }（角色座標，地面 y = 0、面朝 +x）。
    // 有給圖的部位改用圖片，關節、動畫、斷肢照舊；受傷時在 hurt 位置疊一個血洞
    const imgs = typeof cfg.img === 'function' ? cfg.img(G) : (cfg.img || {});
    const wound = h => h ? `<ellipse cx="${h[0]}" cy="${h[1]}" rx="${h[2]}" ry="${h[2] * 0.8}" fill="#3a0204" opacity=".9"/><ellipse cx="${h[0]}" cy="${h[1] - 1}" rx="${h[2] * 0.55}" ry="${h[2] * 0.4}" fill="#7a0a0c"/>` : '';
    // 兩種給法：{ src, x, y, w, h } 直接放；或用關節對位 { src, w, h, a: 圖上的關節點, to: 角色座標, k: 縮放,
    //   b: 圖上第二個點（拳頭、腳踝）, toward: 它要指向的角色座標 }，整張圖繞 a 轉到對的方向
    const imgSvg = (I, dmg, hurt) => {
      const st = I.filter === false ? '' : ` style="filter:${I.filter || 'saturate(.55) contrast(1.15) brightness(.8)'}"`;
      let el;
      if (I.a) {
        const k = I.k || 1, ang = I.b && I.toward ? (Math.atan2(I.toward[1] - I.to[1], I.toward[0] - I.to[0]) - Math.atan2(I.b[1] - I.a[1], I.b[0] - I.a[0])) * 180 / Math.PI : (I.rot || 0);
        el = `<g transform="translate(${I.to[0]} ${I.to[1]}) rotate(${ang.toFixed(1)}) scale(${(I.flip ? -k : k)} ${k})"><image href="${I.src}" x="${-I.a[0]}" y="${-I.a[1]}" width="${I.w}" height="${I.h}"${st}/></g>`;
      } else el = `<image href="${I.src}" x="${I.x}" y="${I.y}" width="${I.w}" height="${I.h}" preserveAspectRatio="none"${st}/>`;
      return el + (dmg ? wound(hurt) : '');
    };
    const px = (id, dmg) => cache[id + dmg] ||= imgs[id] ? imgSvg(imgs[id], dmg, imgs[id].hurt || specs[id].hurt) : render(specs[id], dmg && specs[id].hurt ? { hole: specs[id].hurt } : {});
    const wR = cfg.weaponR ? weaponSvg(G, -1, cfg.weaponR) : '', wL = cfg.weaponL ? weaponSvg(G, 1, cfg.weaponL) : '';
    const xR = cfg.svgR ? cfg.svgR(G) : '', xL = cfg.svgL ? cfg.svgL(G) : '';
    // 痛苦的臉：平常藏著，被砍中、重傷時浮出來——嘴巴張開、眉頭往中間皺（cfg.pain = { mouth: [dx, dy], brow: dy, w } 或 false）
    const painFace = () => {
      if (cfg.pain === false) return '';
      const [hx, hy] = G.head, P = cfg.pain || {}, [mx, my] = P.mouth || [0, 11], by = P.brow ?? -6, mw = P.w || 1;
      const x = hx + mx, y = hy + my;
      return `<g class="pain" shape-rendering="crispEdges" pointer-events="none">
        <rect x="${x - 5 * mw}" y="${y - 3}" width="${10 * mw}" height="8" fill="#0a0202"/><rect x="${x - 3 * mw}" y="${y + 1}" width="${6 * mw}" height="4" fill="#5a0a06"/>
        <rect x="${x - 5 * mw}" y="${y - 3}" width="${10 * mw}" height="2" fill="#d8ccb0"/>
        ${[-1, 1].map(s => `<path d="M${hx + s * 10} ${hy + by + 1}L${hx + s * 3} ${hy + by - 3}" stroke="#0a0604" stroke-width="2.4" fill="none"/>`).join('')}</g>`;
    };
    const lay = { armR: [-60, -95], armL: [60, 95], legR: [-60, -85], legL: [60, 85], head: [50, 160], ...(cfg.lay || {}) };
    const part = (id, pre = '', post = '') => ({ svg: pre + px(id, false) + post, px: d => pre + px(id, !!d) + post, pivot: specs[id].pivot, droop: id.startsWith('arm') ? (id === 'armR' ? 30 : -30) : 0, lay: lay[id] });
    const def = {
      pixel: true, front: true, scale: cfg.scale || 1, geo: G, specs, // geo／specs 給對位工具用（tools/img-parts.js）
      order: cfg.order || ['legR', 'legL', 'torso', 'armR', 'armL', 'head'],
      parts: {
        legR: part('legR'), legL: part('legL'), torso: { svg: px('torso', false), px: d => px('torso', !!d) },
        armR: part('armR', cfg.weaponBehind ? wR + xR : '', cfg.weaponBehind ? '' : wR + xR),
        armL: { ...part('armL', '', wL + xL), alt: !wL && cfg.weaponR ? px('armL', false) + weaponSvg(G, 1, cfg.weaponR) : null }, head: part('head', '', painFace()),
      },
    };
    return () => def;
  };
})();
