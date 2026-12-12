// 插畫怪物：一張完整的圖，用遮罩（clipPath）切出頭、身體、手腳。
// 平常所有部位疊回去就是原圖，看不到接縫；砍斷時那塊從圖上消失、飛出去，原處蓋上斷口圖。
// cfg：
//   img = { src, x, y, w, h }      圖在「圖片座標」裡的位置（通常是去背後裁切的偏移與原尺寸）
//   base = [x, y]                  圖片座標裡、兩腳中間的地面點（對到角色座標 0, 0）
//   k                              圖片座標 → 角色座標的縮放
//   regions = { head, armR, armL, legR, legL: [[x, y], ...] }  各部位的多邊形（圖片座標）；身體是剩下的
//   pivots = { 部位: [x, y] }       關節（圖片座標）；hands = { armR: [x, y] } 武器握的位置
//   weaponR = { key, rot, sc }     手上的武器（用像素武器）
//   stump = { src, w, h, r }       斷口圖（圓形，r 是在角色座標裡的半徑）
//   dead = { src, x, y, w, h, base, k }  倒地的整張圖；attack = { src, x, y, w, h, base, k } 出手時換的整張圖
//   lay、scale、order
FRONT.picture = cfg => {
  const k = cfg.k, [bx, by] = cfg.base, I = cfg.img;
  const T = (x, y) => [+((x - bx) * k).toFixed(1), +((y - by) * k).toFixed(1)];
  const tf = `translate(${(-bx * k).toFixed(2)} ${(-by * k).toFixed(2)}) scale(${k})`;
  const pts = P => P.map(p => p.join(',')).join(' ');
  const uid = 'pic' + (FRONT.picture.n = (FRONT.picture.n || 0) + 1);
  const PXS = cfg.pixel ? ' style="image-rendering:pixelated"' : '';   // 像素圖：放大時不要糊
  const img = (src, x, y, w, h, clip) => `<image href="${src}" x="${x}" y="${y}" width="${w}" height="${h}"${PXS}${clip ? ` clip-path="url(#${clip})"` : ''}/>`;
  const R = cfg.regions, limbs = Object.keys(R);
  const svgOf = id => {
    const cid = `${uid}-${id}`;
    // 身體 = 整張圖扣掉所有手腳頭（用 mask，手腳的多邊形互相重疊也沒關係）
    if (id === 'torso') return `<g transform="${tf}"><mask id="${cid}" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="6000" height="6000"><rect x="-2000" y="-2000" width="6000" height="6000" fill="#fff"/>${limbs.map(l => `<polygon points="${pts(R[l])}" fill="#000"/>`).join('')}</mask><image href="${I.src}" x="${I.x}" y="${I.y}" width="${I.w}" height="${I.h}"${PXS} mask="url(#${cid})"/></g>`;
    const minus = (cfg.over || {})[id] || [];   // 被哪些部位蓋住（重疊的地方算那些部位的）
    if (minus.length) return `<g transform="${tf}"><mask id="${cid}" maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="6000" height="6000"><polygon points="${pts(R[id])}" fill="#fff"/>${minus.map(l => `<polygon points="${pts(R[l])}" fill="#000"/>`).join('')}</mask><image href="${I.src}" x="${I.x}" y="${I.y}" width="${I.w}" height="${I.h}"${PXS} mask="url(#${cid})"/></g>`;
    return `<g transform="${tf}"><clipPath id="${cid}"><polygon points="${pts(R[id])}"/></clipPath>${img(I.src, I.x, I.y, I.w, I.h, cid)}</g>`;
  };
  const wpn = (id, w) => {
    if (!w) return '';
    const [hx, hy] = T(...cfg.hands[id]), s = id === 'armR' ? -1 : 1;
    return `<g transform="translate(${hx + (w.dx || 0) * s} ${hy + (w.dy || 0)}) rotate(${(w.rot ?? 20) * s}) scale(${w.sc || 1.1})">${w.svg || PIX.weapon(w.key, true)}<circle class="hilt" cx="0" cy="0" r=".1" fill="none"/><circle class="tip" cx="0" cy="-70" r=".1" fill="none"/></g>`;
  };
  const lay = { armR: [-70, -95], armL: [70, 95], legR: [-70, -85], legL: [70, 85], head: [60, 160], ...(cfg.lay || {}) };
  const parts = {};
  for (const id of ['legR', 'legL', 'torso', 'armR', 'armL', 'head']) {
    // 圖上本來就畫了武器時，用 tip／hilt 標出刃尖與握把（刀光與命中點用）
    const mark = id === 'armR' && cfg.tip ? `<circle class="tip" cx="${T(...cfg.tip)[0]}" cy="${T(...cfg.tip)[1]}" r=".1" fill="none"/><circle class="hilt" cx="${T(...cfg.hands.armR)[0]}" cy="${T(...cfg.hands.armR)[1]}" r=".1" fill="none"/>` : '';
    const post = (id === 'armR' ? wpn('armR', cfg.weaponR) : id === 'armL' ? wpn('armL', cfg.weaponL) : '') + mark;
    const svg = svgOf(id) + post;
    parts[id] = { svg, px: () => svg, pivot: cfg.pivots[id] ? T(...cfg.pivots[id]) : [0, T(0, by - 300)[1]], droop: id === 'armR' ? 12 : id === 'armL' ? -12 : 0, lay: lay[id] };
  }
  // 整張換圖（出手、倒地）：用同一套縮放，圖自己的地面點對到 0, 0
  const whole = W => W && `<g transform="translate(${(-W.base[0] * W.k).toFixed(2)} ${(-W.base[1] * W.k).toFixed(2)}) scale(${W.k})">${img(W.src, W.x, W.y, W.w, W.h)}</g>`;
  const st = cfg.stump;
  const def = {
    front: true, picture: true, pixel: !!cfg.pixel, scale: cfg.scale || 1,
    order: cfg.order || ['legR', 'legL', 'torso', 'armR', 'armL', 'head'], parts,
    stump: st && ((x, y, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot})"><image href="${st.src}" x="${-st.r}" y="${-st.r * st.h / st.w}" width="${st.r * 2}" height="${st.r * 2 * st.h / st.w}"/></g>`),
    hole: cfg.hole && Object.fromEntries(Object.entries(cfg.hole).map(([id, P]) => [id, `<g transform="${tf}"><polygon points="${pts(P)}" fill="#1c0604" stroke="#000" stroke-width="8" stroke-linejoin="round"/></g>`])),
    dead: whole(cfg.dead), attack: whole(cfg.attack),
  };
  return () => def;
};
