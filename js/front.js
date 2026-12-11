// 正面視角試作：鏡頭在騎士背後，看著迎面而來的怪物。
// 戰鬥規則完全沿用 engine.js 的 Combat，這裡只負責畫面與動畫。正式版（index.html）不受影響。

(() => {
  const { render, capsule: C, ellipse: E, poly: P } = PIX;
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const lerp = (a, b, k) => a + (b - a) * k, easeOut = k => 1 - (1 - k) ** 3;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const tween = (ms, fn) => new Promise(res => {
    const t0 = performance.now();
    const step = t => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); fn(k); k < 1 ? requestAnimationFrame(step) : res(); };
    requestAnimationFrame(step);
  });

  // ---------- 色階 ----------
  const SKIN = ['#0d0a0e', '#1a1619', '#2a2a26', '#3d4235', '#56604a', '#738062', '#97a382', '#c2c9a6'];
  const SKIN_D = ['#0a080b', '#141215', '#1f1f1c', '#2d3228', '#3f4737', '#55604a'];
  const MOUTH = ['#0a0202', '#1e0404', '#3a0806', '#5a0e0a'];
  const QUILT = ['#120e09', '#262014', '#3a3020', '#50432d', '#685838', '#827048'];
  const MAILR = ['#0b0c0e', '#1a1d20', '#2b3034', '#41484e', '#5e676e', '#838c93'];
  const LEATHER = ['#100906', '#22150c', '#382314', '#52351e', '#6e4a2a', '#8e6339', '#b0834e'];
  const RED = ['#120303', '#2a0705', '#460c09', '#68130e', '#8c1b14', '#b02a1d'];
  const mailPat = (i, j) => ((i + (j % 2)) % 2 ? -1 : 0) + (j % 3 === 0 ? -1 : 0);
  const quiltPat = (i, j) => ((i + j) % 5 === 0 || (i - j + 100) % 5 === 0 ? -2 : 0);

  // ---------- 正面的食屍鬼 ----------
  // 座標：身體中線 x = 0，地面 y = 0，臉朝向鏡頭。畫面左邊是牠的右手（armR、legR），s = -1
  const claw = (d, x, y, s, n = 3) => { for (let k = 0; k < n; k++) { const cx = x + (k - 1) * 6 * s; d.line(cx, y, cx + 2 * s, y + 12, '#e8dcc0', d.force); d.force(cx + 2 * s, y + 13, '#0b0806'); } };
  const arm = s => ({
    pivot: [50 * s, -176], box: s < 0 ? [-96, -190, -36, -28] : [36, -190, 96, -28], hurt: [72 * s, -118, 9],
    layers: [{ shape: C(50 * s, -176, 74 * s, -122, 12, 9), ramp: SKIN }, { shape: C(74 * s, -122, 66 * s, -64, 9, 7), ramp: SKIN_D.concat(['#6a7660']) }, { shape: E(66 * s, -56, 10, 9), ramp: SKIN }],
    detail: d => { claw(d, 66 * s, -50, s); d.line(56 * s, -168, 66 * s, -140, '#c2c9a6'); d.set(74 * s, -122, '#c2c9a6'); },
  });
  const leg = s => ({
    pivot: [20 * s, -92], box: s < 0 ? [-66, -104, -4, 4] : [4, -104, 66, 4], hurt: [44 * s, -54, 9],
    layers: [{ shape: C(20 * s, -92, 46 * s, -50, 13, 9), ramp: SKIN_D.concat(['#6a7660']) }, { shape: C(46 * s, -50, 34 * s, -10, 9, 7), ramp: SKIN }, { shape: E(36 * s, -5, 15, 6), ramp: SKIN_D }],
    detail: d => { claw(d, 38 * s, -6, s); d.set(46 * s, -52, '#c2c9a6'); },
  });
  const GHOUL = {
    order: ['legR', 'legL', 'torso', 'armR', 'armL', 'head'],
    parts: {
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
          d.line(-4, -206, -2, -202, '#0d0a0e'); d.line(4, -206, 2, -202, '#0d0a0e');
        },
      },
    },
    // 斷下來掉到地上的位置：[dx, dy, 轉幾度]
    lay: { armR: [-70, 150, -100], armL: [70, 150, 100], legR: [-60, 70, -80], legL: [60, 70, 80], head: [40, 196, 170] },
  };

  // ---------- 騎士的背影 ----------
  const KNIGHT = {
    torso: { box: [-62, -176, 62, -30], layers: [{ shape: E(0, -110, 50, 66), ramp: QUILT, pattern: quiltPat }, { shape: P([[-46, -70], [46, -70], [44, -60], [-44, -60]]), ramp: LEATHER }], detail: d => { d.line(0, -168, 0, -76, '#262014'); } },
    head: { box: [-28, -214, 28, -156], layers: [{ shape: E(0, -168, 26, 10), ramp: MAILR, pattern: mailPat }, { shape: E(0, -186, 21, 24), ramp: MAILR, pattern: mailPat }] },
    armL: { box: [-70, -166, -30, -76], layers: [{ shape: C(-44, -150, -54, -98, 13, 10), ramp: QUILT, pattern: quiltPat }, { shape: E(-55, -88, 9, 9), ramp: LEATHER }] },
    armR: { box: [30, -166, 80, -84], layers: [{ shape: C(44, -150, 62, -106, 13, 10), ramp: QUILT, pattern: quiltPat }, { shape: E(66, -98, 9, 9), ramp: LEATHER }] },
  };

  // ---------- 畫面 ----------
  const cache = {};
  const img = (key, spec, hole) => cache[key + !!hole] ||= render(spec, hole && spec.hurt ? { hole: spec.hurt } : {});
  const MON_AT = 'translate(505 412) scale(1.45)', KN_AT = 'translate(175 540) scale(2.05)';
  let combat, wounds = {}, clutch = null, busy = false, power = false;

  function background() {
    let s = `<defs><radialGradient id="torch" cx="50%" cy="38%" r="60%"><stop offset="0" stop-color="#5a3a1c" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16120e"/><stop offset="1" stop-color="#050403"/></linearGradient>
      <radialGradient id="vig" cx="50%" cy="50%" r="75%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient></defs>
      <rect width="800" height="450" fill="#0b0908"/>`;
    // 遠處的拱門走廊：一層一層往裡縮
    for (let k = 4; k >= 0; k--) { const w = 150 + k * 90, h = 230 + k * 50, x = 505 - w / 2, y = 412 - h; s += `<path d="M${x} 412V${y + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2}V412" fill="none" stroke="${['#2a221b', '#231c16', '#1c1712', '#16120e', '#100d0a'][k]}" stroke-width="${10 + k * 4}"/>`; }
    s += `<rect y="405" width="800" height="45" fill="url(#floor)"/><rect width="800" height="450" fill="url(#torch)"/>`;
    for (const x of [150, 860]) s += `<rect x="${x - 3}" y="150" width="6" height="22" fill="#3a2a18"/><ellipse cx="${x}" cy="144" rx="6" ry="10" fill="#f0a040"><animate attributeName="ry" values="10;12;9;11;10" dur="1.1s" repeatCount="indefinite"/></ellipse>`;
    return s;
  }

  function partSvg(id) {
    const st = combat.e.parts[id], spec = GHOUL.parts[id];
    const hole = st.state === 'broken' || (st.max && st.hp < st.max * 0.5) || (id === 'torso' && combat.e.hp < derive(combat.e).maxHP * 0.5);
    return img('g' + id, spec, hole) + (wounds[id] || []).map(woundSvg).join('');
  }
  function woundSvg(w) {
    const out = [], n = 4, dx = Math.cos(w.r) * 3, dy = Math.sin(w.r) * 3;
    for (let i = 0; i < n; i++) { const X = w.x + (i - n / 2) * dx, Y = w.y + (i - n / 2) * dy; out.push([X, Y, i % 2 ? '#2a0402' : '#4a0805']); if (i && i < n - 1) out.push([X, Y - 3, '#b8361f']); }
    for (let t = 1; t < 4; t++) out.push([w.x, w.y + t * 3, t < 2 ? '#8e170c' : '#5a0a06']);
    return `<g pointer-events="none">${PIX.blocks(out)}</g>`;
  }

  function draw() {
    const e = combat.e, sv = $('scene'), kw = combat.p.weapon && Object.keys(WEAPONS).find(k => WEAPONS[k] === combat.p.weapon) || 'longsword';
    let mon = '';
    for (const id of GHOUL.order) {
      if (e.parts[id].state === 'severed') continue;
      const pv = GHOUL.parts[id].pivot || [0, 0];
      mon += `<g class="part" data-part="${id}" data-px="${pv[0]}" data-py="${pv[1]}"><g class="sw">${partSvg(id)}</g></g>`;
    }
    sv.innerHTML = background() + `
      <g transform="${MON_AT}"><ellipse cx="0" cy="0" rx="80" ry="12" fill="#000" opacity=".5"/><g id="floorP">${floorParts}</g><g id="mfall"><g id="mbody">${mon}</g></g></g>
      <g transform="${KN_AT}"><g id="kbody">
        ${img('kl', KNIGHT.armL)}${img('kt', KNIGHT.torso)}
        <g id="karm"><g transform="translate(66 -98) rotate(22) scale(1.15)">${PIX.weapon(kw)}</g>${img('kr', KNIGHT.armR)}</g>
        ${img('kh', KNIGHT.head)}
      </g></g>
      <g id="fx"></g><rect width="800" height="450" fill="url(#vig)" pointer-events="none"/>`;
    sv.querySelectorAll('.part').forEach(g => {
      g.addEventListener('mouseenter', () => g.classList.add('hov'));
      g.addEventListener('mouseleave', () => g.classList.remove('hov'));
      g.addEventListener('click', () => attack(g.dataset.part));
    });
    if (clutch) setPose(clutch.id, clutch.a);
    if (combat.over === 'win') $('mfall').setAttribute('transform', 'translate(0 -10) scale(1.08 .28)');
    hud();
  }
  let floorParts = '';

  // ---------- 動畫小工具 ----------
  const mk = (tag, a) => { const el = document.createElementNS(NS, tag); for (const k in a) el.setAttribute(k, a[k]); $('fx').appendChild(el); return el; };
  const setA = (el, a) => { for (const k in a) el.setAttribute(k, a[k]); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const partEl = id => $('scene').querySelector(`[data-part="${id}"]`);
  const toScene = el => $('scene').getScreenCTM().inverse().multiply(el.getScreenCTM());
  function spot(id) {
    const el = partEl(id) || partEl('torso');
    if (!el) return { x: 505, y: 250 };
    const b = el.getBBox(), m = toScene(el), q = $('scene').createSVGPoint(); q.x = b.x + b.width / 2; q.y = b.y + b.height * (id.startsWith('arm') ? 0.4 : 0.5);
    return q.matrixTransform(m);
  }
  function setPose(id, a) { const g = partEl(id); if (g) g.querySelector('.sw').setAttribute('transform', `rotate(${a.toFixed(1)} ${g.dataset.px} ${g.dataset.py})`); }
  function shake(big) { const c = $('stage'); c.classList.remove('shake', 'big'); void c.offsetWidth; c.classList.add('shake'); if (big) c.classList.add('big'); }
  function pop(text, at, color = '#e8dcc4', big = false) {
    const t = mk('text', { x: at.x, y: at.y - 30, 'text-anchor': 'middle', fill: color, stroke: '#000', 'stroke-width': 5, 'paint-order': 'stroke', 'font-size': big ? 34 : 24, 'font-weight': 900, 'font-family': '"Noto Serif TC",serif' });
    t.textContent = text;
    tween(1000, k => setA(t, { opacity: k < .75 ? 1 : (1 - k) / .25, transform: `translate(0 ${(-k * 26).toFixed(1)})` })).then(() => t.remove());
  }
  function spray(at, n, big, dir = 1) {
    const mist = mk('ellipse', { fill: '#9a1008' });
    tween(420, k => setA(mist, { cx: at.x + dir * 20 * k, cy: at.y, rx: 8 + 40 * k, ry: 6 + 22 * k, opacity: .6 * (1 - k) })).then(() => mist.remove());
    for (let i = 0; i < n; i++) {
      const sz = Math.round(rnd(3, big ? 9 : 6)), c = mk('rect', { width: sz, height: sz, fill: ['#8a0e08', '#b0160c', '#5a0704'][i % 3] });
      // 往鏡頭噴：有些血滴越飛越大，像濺到臉上
      const vx = rnd(-7, 7) + dir * 2, vy = rnd(big ? -11 : -7, -1), grow = Math.random() < .25 ? rnd(1.5, 3) : 1, life = rnd(500, 950), floor = rnd(410, 440);
      tween(life, k => { const t = k * life / 16; setA(c, { x: Math.round(at.x + vx * t), y: Math.round(Math.min(at.y + vy * t + .4 * t * t, floor)), width: sz * lerp(1, grow, k), height: sz * lerp(1, grow, k), opacity: k < .7 ? 1 : (1 - k) / .3 }); }).then(() => c.remove());
    }
  }
  function slash(at, power) {
    // 刀光：從右上斜劈到左下，穿過命中點
    const L = power ? 150 : 120, a = { x: at.x + L * .7, y: at.y - L }, b = { x: at.x - L * .6, y: at.y + L * .8 };
    const p = mk('path', { d: `M${a.x} ${a.y}Q${at.x + 30} ${at.y - 10} ${b.x} ${b.y}`, fill: 'none', stroke: '#fff6e0', 'stroke-linecap': 'round' });
    tween(240, k => setA(p, { 'stroke-width': (1 - k) * (power ? 16 : 11), opacity: 1 - k })).then(() => p.remove());
  }
  function sparks(at) {
    for (let i = 0; i < 12; i++) {
      const l = mk('line', { stroke: '#ffd890', 'stroke-width': 2 }), a = rnd(0, 6.28), v = rnd(5, 11);
      tween(280, k => { const d = v * k * 6; setA(l, { x1: at.x + Math.cos(a) * d, y1: at.y + Math.sin(a) * d, x2: at.x + Math.cos(a) * (d + 8), y2: at.y + Math.sin(a) * (d + 8), opacity: 1 - k }); }).then(() => l.remove());
    }
  }
  // 特寫：鏡頭往命中點推近
  async function closeUp(at, z, hold) {
    const c = $('cam'), r = $('stage').getBoundingClientRect(), m = $('scene').getScreenCTM();
    c.style.transformOrigin = `${(m.a * at.x + m.e - r.left) / r.width * 100}% ${(m.d * at.y + m.f - r.top) / r.height * 100}%`;
    c.style.transition = 'transform .12s ease-out'; c.style.transform = `scale(${z})`;
    await wait(hold);
    c.style.transition = 'transform .45s ease-in-out'; c.style.transform = '';
  }
  function addWound(id, at) {
    const g = partEl(id); if (!g) return;
    const sw = g.querySelector('.sw'); let q = $('scene').createSVGPoint(); q.x = at.x + rnd(-10, 10); q.y = at.y + rnd(-10, 10);
    q = q.matrixTransform(toScene(sw).inverse());
    const w = { x: Math.round(q.x), y: Math.round(q.y), r: rnd(-1, -.3) };
    (wounds[id] ||= []).push(w); sw.insertAdjacentHTML('beforeend', woundSvg(w));
  }

  // ---------- 騎士揮砍 ----------
  async function kSwing(pw, impact) {
    const arm = $('karm'), body = $('kbody');
    const pose = (a, x, y) => { arm.setAttribute('transform', `rotate(${a.toFixed(1)} 44 -150)`); body.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); };
    SFX.swing(pw);
    await tween(pw ? 300 : 200, k => { const e = easeOut(k); pose(lerp(0, pw ? -55 : -40, e), lerp(0, -10, e), lerp(0, 6, e)); });
    await tween(pw ? 120 : 95, k => { const e = k * k; pose(lerp(pw ? -55 : -40, 115, e), lerp(-10, 60, e), lerp(6, -14, e)); });
    await impact();
    await tween(330, k => { const e = easeOut(k); pose(lerp(115, 0, e), lerp(60, 0, e), lerp(-14, 0, e)); });
  }
  // ---------- 怪物撲過來 ----------
  async function mSwing(part, impact) {
    const body = $('mbody'), id = part.startsWith('arm') ? part : null, s = part === 'armR' ? -1 : 1;
    const lunge = (z, y) => body && body.setAttribute('transform', `translate(0 ${y.toFixed(1)}) scale(${z.toFixed(3)})`);
    await tween(260, k => { const e = easeOut(k); lunge(lerp(1, .96, e), 0); if (id) setPose(id, -s * 110 * e); });
    await tween(130, k => { const e = k * k; lunge(lerp(.96, 1.32, e), lerp(0, 40, e)); if (id) setPose(id, lerp(-s * 110, s * 40, e)); });
    await impact();
    await tween(380, k => { const e = easeOut(k); lunge(lerp(1.32, 1, e), lerp(40, 0, e)); if (id) setPose(id, lerp(s * 40, clutch && clutch.id === id ? clutch.a : 0, e)); });
  }

  // ---------- 斷肢 ----------
  async function sever(id) {
    const g = partEl(id); if (!g) return;
    const at = spot(id), [lx, ly, lr] = GHOUL.lay[id], px = +g.dataset.px, py = +g.dataset.py, sw = g.querySelector('.sw');
    SFX.sever(); spray(at, 40, true);
    $('floorP').appendChild(g); g.classList.add('dead'); g.classList.remove('hov');
    // 斷肢飛出去，轉著掉到地上
    tween(700, k => { const arc = -90 * Math.sin(k * Math.PI) * (1 - k * .3); sw.setAttribute('transform', `translate(${(lx * k).toFixed(1)} ${(ly * k * k + arc).toFixed(1)}) rotate(${(lr * easeOut(k)).toFixed(1)} ${px} ${py})`); })
      .then(() => { SFX.thud && SFX.thud(); floorParts += `<g class="part dead">${g.innerHTML}</g>`; });
    // 斷口一陣一陣噴血
    [250, 560, 900, 1300].forEach((ms, i) => setTimeout(() => { const b = $('mbody'); if (!b) return; const q = $('scene').createSVGPoint(); q.x = px; q.y = py; spray(q.matrixTransform(toScene(b)), 20 - i * 4, i < 2); }, ms));
    // 慘叫：抬頭、渾身抽搐；另一隻手去抓斷口
    const other = id === 'armR' ? 'armL' : id === 'armL' ? 'armR' : null;
    if (other && combat.e.parts[other].state !== 'severed') clutch = { id: other, a: other === 'armL' ? 58 : -58 };
    scream();
    const body = $('mbody');
    await tween(1500, k => {
      const t = k * 1.5, j = Math.exp(-1.4 * t) * (Math.sin(t * 40) * 4);
      if (body) body.setAttribute('transform', `translate(${j.toFixed(1)} ${(Math.abs(j) * .5).toFixed(1)})`);
      if (partEl('head')) setPose('head', -10 * Math.min(1, k * 5) * (1 - k * .6) + j);
      if (clutch) setPose(clutch.id, clutch.a * Math.min(1, k * 3) + j * 2);
    });
    if (body) body.removeAttribute('transform');
  }
  function scream() {
    SFX.scream('e');
    const at = spot('head');
    const t = mk('text', { x: at.x, y: at.y - 50, 'text-anchor': 'middle', fill: '#e8d8c0', stroke: '#000', 'stroke-width': 5, 'paint-order': 'stroke', 'font-size': 36, 'font-weight': 900, 'font-family': '"Noto Serif TC",serif' });
    t.textContent = ['嘰啊啊啊——！', '嘶——！！', '咯啊啊——！'][Math.floor(Math.random() * 3)];
    tween(1400, k => setA(t, { opacity: k < .7 ? 1 : (1 - k) / .3, transform: `translate(${(Math.sin(k * 60) * 4 * (1 - k)).toFixed(1)} ${(-k * 26).toFixed(1)})` })).then(() => t.remove());
  }

  // ---------- 一回合 ----------
  async function play(evs) {
    const segs = [];
    for (const ev of evs) { if (ev.kind === 'swing') segs.push({ ev, rest: [] }); else if (segs.length) segs[segs.length - 1].rest.push(ev); }
    for (const { ev, rest } of segs) {
      const def = ev.who === 'p' ? 'e' : 'p';
      const hits = rest.filter(x => x.who === def && /hit|severed|broken/.test(x.kind));
      const sev = rest.find(x => x.who === def && x.kind === 'severed'), brk = rest.find(x => x.who === def && x.kind === 'broken');
      const blocked = rest.some(x => x.who === def && x.kind === 'block'), dodged = rest.some(x => x.who === def && x.kind === 'dodge');
      const crit = rest.some(x => x.who === def && x.crit), n = hits.reduce((a, x) => a + (x.n || 0), 0);
      const part = (hits.find(x => x.part) || ev).part || 'torso';
      if (ev.who === 'p') {
        await kSwing(ev.power, async () => {
          const at = spot(part);
          slash(at, ev.power);
          if (hits.length) {
            // 打擊停頓：定格、被砍的部位閃白
            const g = partEl(part); if (g) g.style.filter = 'brightness(2.6) sepia(1) saturate(4) hue-rotate(-30deg)';
            await wait(sev ? 170 : crit ? 130 : ev.power ? 100 : 70);
            if (g) g.style.filter = '';
            shake(sev || crit);
            if (crit) pop('暴擊！', at, '#ffcf4a', true);
            if (n) pop('-' + n, { x: at.x + 30, y: at.y + 10 }, '#ff8a6a');
            if (sev) { closeUp(at, 1.9, 1400); await sever(sev.part); }
            else {
              SFX.flesh(ev.power); spray(at, ev.power ? 14 : 9, false); addWound(part, at);
              if (crit) closeUp(at, 1.5, 450);
              if (brk) { SFX.crack(); draw(); }
            }
          } else if (blocked) { SFX.clang(); sparks(at); pop('格擋', at, '#c9d4dc'); }
          else if (dodged) { SFX.dodge(); pop('閃避', at, '#b8d0e0'); }
          else { SFX.clang(true); sparks(at); }
        });
      } else {
        await mSwing(ev.part || 'armR', async () => {
          const at = { x: 220 + rnd(-30, 30), y: 230 + rnd(-30, 30) };
          if (hits.length) {
            SFX.flesh(ev.power); SFX.grunt(); shake(crit); spray(at, 12, false, -1);
            const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
            pop('-' + n, at, '#ff5a3a', crit);
          } else if (blocked) { SFX.clang(); sparks(at); pop('格擋', at, '#c9d4dc'); }
          else if (dodged) { SFX.dodge(); pop('閃避', at, '#b8d0e0'); }
        });
      }
      await wait(150);
    }
  }

  async function act(a) {
    if (!combat || combat.over || busy) return;
    if (a.type === 'grab') combat.doGrab(a.id);
    else if (a.type === 'moment') combat.doMoment(a.id);
    else if (combat.grab || combat.moment) return;
    else combat.doRound(a);
    const evs = combat.events; combat.events = [];
    busy = true; hud();
    try { await play(evs); } finally { busy = false; }
    if (combat.over === 'win') { SFX.death && SFX.death(); await tween(700, k => $('mfall').setAttribute('transform', `translate(0 ${(-10 * k).toFixed(1)}) scale(${lerp(1, 1.08, k).toFixed(3)} ${lerp(1, .28, easeOut(k)).toFixed(3)})`)); }
    draw();
  }
  const attack = part => { if (combat.e.parts[part].state !== 'severed') act({ type: power ? 'power' : 'attack', part }); };

  function hud() {
    const p = combat.p, e = combat.e;
    $('php').style.width = Math.max(0, p.hp / derive(p).maxHP * 100) + '%';
    $('psan').style.width = Math.max(0, p.san / p.maxSan * 100) + '%';
    $('ehp').style.width = Math.max(0, e.hp / derive(e).maxHP * 100) + '%';
    $('log').innerHTML = combat.log.slice(-3).map(l => `<p>${l.t}</p>`).join('');
    let h = '';
    if (combat.over) h = `<span style="align-self:center">${combat.over === 'win' ? '牠倒在自己的血泊裡，再也沒有起來。' : '你倒下了。'}</span><button id="again">再打一次</button>`;
    else if (combat.grab) h = combat.grabOptions().map(o => `<button class="on" data-grab="${o.id}">${o.label}</button>`).join('');
    else if (combat.moment) h = combat.momentOptions().map(o => `<button class="on" data-moment="${o.id}">${o.label}</button>`).join('');
    else h = `<button id="mode" class="${power ? 'on' : ''}">${power ? '重擊（傷害 ×1.5）' : '一般攻擊'}</button><button data-act="guard">防禦</button><button data-act="rest">喘息</button>`;
    $('acts').innerHTML = h;
    $('acts').querySelectorAll('button').forEach(b => b.onclick = () => {
      if (b.id === 'again') return start();
      if (b.id === 'mode') { power = !power; return hud(); }
      if (b.dataset.grab) return act({ type: 'grab', id: b.dataset.grab });
      if (b.dataset.moment) return act({ type: 'moment', id: b.dataset.moment });
      act({ type: b.dataset.act });
    });
    $('acts').querySelectorAll('button').forEach(b => { if (busy && b.id !== 'again') b.disabled = true; });
  }

  function start() {
    combat = new Combat({ attrs: { ...DEFAULT_BUILD.attrs }, eq: { ...DEFAULT_BUILD.eq } }, 'ghoul');
    combat.events = [];
    wounds = {}; clutch = null; floorParts = '';
    $('cam').style.transform = '';
    draw();
  }
  addEventListener('keydown', e => {
    if (e.key === ' ') { e.preventDefault(); power = !power; hud(); }
    if (e.key === 'g' || e.key === 'G') act({ type: 'guard' });
  });
  start();
  window.FRONT = { act, combat: () => combat }; // 給測試用
})();
