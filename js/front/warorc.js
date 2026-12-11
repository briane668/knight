// 正面的鎧甲獸人：獸人的身體（FRONT.orcBody），依身上的護甲換材質與疊上頭盔。
// 護甲 id 只分成幾大類：布、鎖子、板片、整片板甲。依 eq 快取
FRONT_MON.warorc = (() => {
  const { capsule: C, ellipse: E, poly: P } = PIX, { R, pat, vol } = FRONT;
  const B = FRONT.orcBody, cache = {};
  const MAT = {
    gambeson: { ramp: R.quilt, pattern: pat.quilt }, jack: { ramp: R.jack, pattern: pat.jack },
    haubergeon: { ramp: R.mail, pattern: pat.mail }, hauberk: { ramp: R.mail, pattern: pat.mail }, coif: { ramp: R.mail, pattern: pat.mail }, chausses: { ramp: R.mail, pattern: pat.mail },
    brigandine: { ramp: R.velvet, pattern: pat.jack }, coatofplates: { ramp: R.leather, pattern: pat.planks }, splinted: { ramp: R.iron, pattern: pat.strips },
    leather: { ramp: R.boiled }, poleyns: { ramp: R.iron },
  };
  const mat = id => MAT[id] || (id && id !== 'none' ? { ramp: R.steel, bias: -0.12 } : null);
  return (eq = {}) => {
    const key = JSON.stringify(eq);
    if (cache[key]) return cache[key]();
    const tm = mat(eq.torso) || mat(eq.under), am = mat(eq.arms), lm = mat(eq.legs), helm = eq.head && eq.head !== 'none' ? eq.head : null;
    const head = G => {
      const h = B.head(G, null), [hx, hy] = G.head;
      if (helm === 'coif') h.layers.push({ shape: vol(PIX.ellipse(hx, hy - 4, 19, 22), hx, hy, 19, 22), ...MAT.coif }, { shape: E(hx, hy + 4, 12, 13), ramp: B.OS });
      else if (helm) {
        const full = ['greathelm', 'barbute', 'greatbascinet', 'sallet'].includes(helm), m = mat(helm);
        h.layers.push({ shape: vol(full ? PIX.ellipse(hx, hy, 19, 22) : PIX.ellipse(hx, hy - 10, 18, 15), hx, hy - 6, 19, 20), ...m });
        if (helm === 'kettle') h.layers.push({ shape: E(hx, hy - 6, 30, 5), ...m });
        const det = h.detail;
        h.detail = d => { if (!full) det(d); if (full) { d.line(hx - 12, hy - 2, hx + 12, hy - 2, '#050505'); d.line(hx - 12, hy - 1, hx + 12, hy - 1, '#050505'); d.force(hx - 6, hy - 2, '#d0a020'); d.force(hx + 6, hy - 2, '#d0a020'); d.line(hx, hy + 2, hx, hy + 18, '#2a2a2a'); } if (helm === 'nasal') d.line(hx, hy - 10, hx, hy + 4, '#8a8a84'); };
      }
      return h;
    };
    const torso = G => {
      const t = B.torso(G);
      if (tm) t.layers.splice(2, 4, { shape: vol(P([[-42, G.sh(1)[1] - 2], [42, G.sh(1)[1] - 2], [34, G.hemY + 10], [-34, G.hemY + 10]]), 0, G.chestY, 44, 50), ...tm }, { shape: P([[-30, G.hemY - 12], [30, G.hemY - 12], [30, G.hemY - 6], [-30, G.hemY - 6]]), ramp: R.leather });
      if (tm) t.detail = d => { d.line(0, G.chestY - 18, 0, G.hemY, '#0a0a0a'); };
      return t;
    };
    const arm = am ? { ...B.arm, mat: { upper: am, fore: am, hand: B.arm.mat.hand } } : B.arm;
    const leg = lm ? { ...B.leg, mat: { thigh: lm, shin: lm, foot: B.leg.mat.foot } } : B.leg;
    return (cache[key] = FRONT.human({ H: 1.12, W: 1.35, scale: 1.0, head, torso, arm, leg, weaponR: { key: eq.weapon || 'woodaxe', rot: 18, sc: 1.2 } }))();
  };
})();
