// 城鎮防守：騎士出征的成果（殺敵、委託、討伐首領）會降低怪物的威脅、帶回物資；
// 威脅累積到一定程度，夜裡怪物就來攻城。城防戰是即時的小像素畫面：
// 弓箭手站在城牆上放箭，騎士本人在城外跑來跑去砍怪，牆破了怪物會衝進鎮裡殺村民。
// 資料（SIEGE.init／afterTrip／動作）不碰畫面，畫面在 SIEGE.play。
const SIEGE = (() => {
  const WALL_MAX = lv => 60 + lv * 60;
  const ARCHER_MAX = lv => lv * 3;
  const ARCHER_PRICE = 25, REPAIR_MAT = 10, REPAIR_HP = 30;
  const upCost = lv => ({ mat: lv * 40, gold: lv * 60 });
  const WALL_TOP = 4;
  const POP_CAP = 30;

  function init(town) {
    town.def ||= { pop: 24, archers: 2, wall: WALL_MAX(1), wallLv: 1, mat: 20, threat: 4, siege: null, nights: 0 };
    return town.def;
  }

  // 出征回來：物資、威脅、人口。回傳要顯示的訊息
  function afterTrip(town, run, how, done) {
    const D = init(town), msgs = [], t = run.tally || {};
    const kills = how === 'dead' ? 0 : (t.kills || 0);
    const mat = how === 'dead' ? 0 : kills * 2 + (t.boss ? 20 : 0);
    D.mat += mat;
    if (mat) msgs.push(`你從地牢拖回了一些能用的木料和鐵件。（物資 +${mat}）`);
    // 威脅：每天往上漲，你殺得越多、委託做得越多就越低
    const before = D.threat;
    D.threat = Math.max(0, D.threat + 5 + Math.floor(town.day / 3) - kills * 0.6 - done * 3 - (t.boss ? 10 : 0));
    D.threat = Math.round(D.threat);
    msgs.push(D.threat < before ? `地牢裡的東西安靜了一點。（威脅 ${before} → ${D.threat}）` : `你不在的時候，牠們越聚越多。（威脅 ${before} → ${D.threat}）`);
    if (D.pop < POP_CAP && D.pop > 0) { D.pop++; msgs.push('一戶逃難的人家住進了鎮上。（村民 +1）'); }
    if (D.threat >= 8) {
      const open = REGION_ORDER.filter(id => regionOpen(town, id));
      D.siege = { n: Math.min(40, 4 + D.threat), region: open[open.length - 1] || REGION_ORDER[0] };
      msgs.push(`天黑了。城外傳來腳步聲和低吼。今晚牠們要攻城。（約 ${D.siege.n} 隻）`);
    }
    return msgs;
  }

  // 城防的動作：回傳結果文字（失敗回傳 null 以外的提示）
  function act(town, what) {
    const D = init(town), h = town.hero;
    if (what === 'archer') {
      if (D.archers >= ARCHER_MAX(D.wallLv)) return '城牆上站不下更多人了。先加固城牆。';
      if (D.pop <= 4) return '鎮上沒有多餘的人手了。';
      if (h.gold < ARCHER_PRICE) return '錢不夠。';
      h.gold -= ARCHER_PRICE; D.pop--; D.archers++;
      return '一個村民拿起了弓，爬上城牆。（弓箭手 +1）';
    }
    if (what === 'repair') {
      if (D.wall >= WALL_MAX(D.wallLv)) return '城牆是完好的。';
      if (D.mat < REPAIR_MAT) return '物資不夠。';
      D.mat -= REPAIR_MAT; D.wall = Math.min(WALL_MAX(D.wallLv), D.wall + REPAIR_HP);
      return '村民把破口補上了。';
    }
    if (what === 'upgrade') {
      const c = upCost(D.wallLv);
      if (D.wallLv >= WALL_TOP) return '城牆已經不能再加高了。';
      if (D.mat < c.mat || h.gold < c.gold) return '物資或錢不夠。';
      D.mat -= c.mat; h.gold -= c.gold; D.wallLv++; D.wall = WALL_MAX(D.wallLv);
      return '城牆加高、加厚了一層。能站更多弓箭手。';
    }
  }

  function panelHtml(town, esc) {
    const D = init(town), h = town.hero, c = upCost(D.wallLv), max = WALL_MAX(D.wallLv);
    const bar = (v, m, cls) => `<span class="sgbar ${cls}"><i style="width:${Math.max(0, v / m * 100)}%"></i></span>`;
    return `<h3>城防</h3><p>灰燼鎮外圍的一圈木樁圍牆。你在地牢裡殺得越多、委託做得越多，夜裡來攻城的怪物就越少。</p>
      <div class="sgstat">
        <span>村民<b>${D.pop}</b></span><span>弓箭手<b>${D.archers} / ${ARCHER_MAX(D.wallLv)}</b></span>
        <span>物資<b>${D.mat}</b></span><span>城牆<b>${D.wall} / ${max}</b>${bar(D.wall, max, 'wl')}</span>
        <span>威脅<b>${D.threat}</b>${bar(Math.min(D.threat, 30), 30, 'th')}</span><span>守過的夜<b>${D.nights}</b></span>
      </div>
      <p class="it">威脅到 8 以上，出征回來的那晚就會被攻城。</p>
      <div class="sgacts">
        <button data-def="archer">招募弓箭手<small>${ARCHER_PRICE} 幣・村民 −1</small></button>
        <button data-def="repair">修補木樁<small>${REPAIR_MAT} 物資・+${REPAIR_HP}</small></button>
        <button data-def="upgrade" ${D.wallLv >= WALL_TOP ? 'disabled' : ''}>加固圍牆（第 ${D.wallLv} 層）<small>${D.wallLv >= WALL_TOP ? '已經最高' : `${c.mat} 物資・${c.gold} 幣`}</small></button>
      </div>`;
  }

  // ---------- 即時城防戰 ----------
  // 俯視（略斜）的圓形木樁圍牆：鎮在中間，弓箭手與騎士站在牆上，
  // 怪物從四面八方走來，到了牆腳就往上爬（爬的時候最好打），爬過去就跳進鎮裡殺人；
  // 大隻的會直接砍木樁，那一段被砍倒就成了缺口，誰都能直接走進來。
  const W = 480, H = 300, CX = 240, CY = 158, R = 92, SQ = 0.62, SEG = 16;
  const KIND = {
    grunt:  { hp: 14, spd: 0.055, dmg: 4, w: 4, h: 7, col: ['#5e5a52', '#8a857a'], climb: 3.2 },
    runner: { hp: 9,  spd: 0.1,   dmg: 3, w: 4, h: 5, col: ['#4a4640', '#76706a'], climb: 2 },
    brute:  { hp: 42, spd: 0.035, dmg: 9, w: 7, h: 11, col: ['#48443e', '#6e685e'], climb: 0 }, // 不爬，砍牆
  };
  const RMULT = { crypt: 1, abattoir: 1.35, abbey: 1.75 };
  const P = (a, r) => ({ x: CX + Math.cos(a) * r * R, y: CY + Math.sin(a) * r * R * SQ });
  const norm = (x, y) => Math.hypot((x - CX) / R, (y - CY) / (R * SQ));
  const angOf = (x, y) => Math.atan2((y - CY) / SQ, x - CX);
  const segOf = a => ((Math.round(a / (Math.PI * 2) * SEG) % SEG) + SEG) % SEG;

  function play(cv, town, onEnd) {
    const D = init(town), h = town.hero, { d } = runStats(h);
    const ctx = cv.getContext('2d');
    cv.width = W; cv.height = H;
    const rm = RMULT[D.siege.region] || 1;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) / SQ);
    const maxWall = WALL_MAX(D.wallLv), segMax = maxWall / SEG;
    const seg = Array.from({ length: SEG }, () => D.wall / SEG);
    const wallSum = () => seg.reduce((s, v) => s + v, 0);
    const K = { ...P(0.5, 0.95), hp: d.maxHP, max: d.maxHP, dmg: d.dmg, cd: 0, face: 1, swing: 0, order: null, down: false, step: 0 };
    const archers = Array.from({ length: D.archers }, (_, i) => { const a = (i / D.archers) * Math.PI * 2 + 0.3; return { a, ...P(a, 0.98), cd: rnd(0, 1.5) }; });
    const vill = Array.from({ length: Math.min(D.pop, 40) }, () => { const a = rnd(0, 7), r = rnd(0, 0.6); return { ...P(a, r), tx: 0, ty: 0, t: 0, dead: false }; });
    const houses = [[-0.35, -0.3], [0.3, -0.35], [-0.45, 0.25], [0.15, 0.3], [0.5, 0.05], [-0.05, -0.02]].map(([u, v]) => ({ x: CX + u * R, y: CY + v * R * SQ }));
    const foes = [], arrows = [], parts = [], splats = [];
    const total = D.siege.n;
    let spawned = 0, spawnT = 0, time = 0, kills = 0, lost = 0, over = null, shake = 0;
    const DAWN = 150;

    const spawn = () => {
      const r = Math.random(), k = spawned > 3 && r < 0.15 ? 'brute' : r < 0.45 ? 'runner' : 'grunt', T = KIND[k];
      const a = rnd(0, Math.PI * 2);
      foes.push({ k, T, a, r: 2.9, ...P(a, 2.9), st: 'walk', ct: 0, hp: Math.round(T.hp * rm), max: Math.round(T.hp * rm), cd: 0, step: rnd(0, 6), hit: 0 });
      spawned++;
    };
    const blood = (x, y, n = 6, big = false) => {
      for (let i = 0; i < n; i++) parts.push({ x, y: y - 4, vx: rnd(-25, 25), vy: rnd(-40, -5), t: rnd(0.4, 0.9), g: y + rnd(-2, 3) });
      if (big) splats.push({ x, y, r: rnd(3, 6) });
    };
    const hurtFoe = (f, n) => {
      f.hp -= n; f.hit = 0.15; blood(f.x, f.y - (f.st === 'climb' ? f.ct * 3 : 0), 4);
      if (f.hp <= 0) {
        kills++; SFX.flesh(false);
        if (f.st === 'climb') { f.y += 2; } // 從牆上摔下去
        blood(f.x, f.y, 12, true); splats.push({ x: f.x, y: f.y, r: 4, corpse: 1 });
      }
    };
    const inside = (x, y) => norm(x, y) < 0.97;

    cv.onclick = e => {
      const b = cv.getBoundingClientRect();
      let x = (e.clientX - b.left) / b.width * W, y = (e.clientY - b.top) / b.height * H;
      const n = norm(x, y);
      if (n > 1) { const a = angOf(x, y); ({ x, y } = P(a, 0.98)); } // 只能在牆內或牆上
      K.order = { x, y };
    };

    function update(dt) {
      time += dt;
      spawnT -= dt;
      if (spawned < total && spawnT <= 0) { spawn(); spawnT = rnd(0.5, 1.8) * (DAWN * 0.55 / total); }
      // ---- 騎士：只在牆內與牆上活動 ----
      if (!K.down) {
        K.cd -= dt; K.swing = Math.max(0, K.swing - dt);
        let goal = null;
        if (K.order) { goal = K.order; if (dist(K, goal) < 3) K.order = null; }
        const reach = f => f.hp > 0 && (f.st !== 'walk' || f.r < 1.25);
        if (!goal) {
          let best = 1e9, tgt = null;
          for (const f of foes) if (reach(f)) { const dd = dist(K, f) - (f.st === 'in' ? 30 : f.st === 'climb' ? 15 : 0); if (dd < best) { best = dd; tgt = f; } }
          if (tgt) { goal = tgt.st === 'in' ? { x: tgt.x, y: tgt.y } : P(tgt.a, 0.97); }
        }
        const near = foes.find(f => reach(f) && dist(K, f) < 10);
        if (near && K.cd <= 0) { K.cd = 0.7; K.swing = 0.2; K.face = Math.sign(near.x - K.x) || 1; SFX.swing(false); hurtFoe(near, Math.round(K.dmg * rnd(0.8, 1.25))); shake = 0.08; }
        if (goal && !(near && !K.order)) {
          const dx = goal.x - K.x, dy = goal.y - K.y, L = Math.hypot(dx, dy);
          if (L > 1) { const sp = 34; K.x += dx / L * sp * dt; K.y += dy / L * sp * dt; K.face = Math.sign(dx) || K.face; K.step += dt * 10; }
        }
        if (norm(K.x, K.y) > 0.99) ({ x: K.x, y: K.y } = P(angOf(K.x, K.y), 0.99));
        if (norm(K.x, K.y) < 0.6) K.hp = Math.min(K.max, K.hp + dt * 2); // 退到鎮中心喘口氣
      }
      // ---- 弓箭手：站在牆上往外射 ----
      for (const a of archers) {
        a.cd -= dt;
        if (a.cd > 0) continue;
        let tgt = null, best = 150;
        for (const f of foes) if (f.hp > 0 && f.st !== 'in') { const dd = dist(a, f); if (dd < best) { best = dd; tgt = f; } }
        if (!tgt) continue;
        a.cd = rnd(1.3, 1.9);
        arrows.push({ sx: a.x, sy: a.y - 10, tx: tgt.x, ty: tgt.y - 4, tgt, t: 0, T: best / 170 + 0.1 });
      }
      for (const r of arrows) {
        r.t += dt;
        const p = Math.min(1, r.t / r.T);
        r.x = r.sx + (r.tx - r.sx) * p; r.y = r.sy + (r.ty - r.sy) * p - Math.sin(p * Math.PI) * 10;
        if (p >= 1) { r.done = true; if (r.tgt.hp > 0 && Math.abs(r.tgt.x - r.tx) < 8 && Math.random() < (r.tgt.st === 'climb' ? 0.9 : 0.75)) hurtFoe(r.tgt, 4 + D.wallLv); }
      }
      // ---- 怪物 ----
      for (const f of foes) {
        if (f.hp <= 0) continue;
        f.cd -= dt; f.hit = Math.max(0, f.hit - dt);
        const kd = K.down ? 1e9 : dist(f, K);
        if (f.st === 'walk') {
          f.r -= f.T.spd * dt * (1 + (f.r > 1.5 ? 0.6 : 0)); f.step += dt * 8;
          const s = segOf(f.a);
          if (f.r <= 1.06) {
            f.r = 1.06;
            if (seg[s] <= 0) { f.st = 'in'; ({ x: f.x, y: f.y } = P(f.a, 0.9)); }
            else if (f.T.climb) { f.st = 'climb'; f.ct = 0; }
            else f.st = 'hack';
          }
          if (f.st === 'walk' || f.st === 'hack') ({ x: f.x, y: f.y } = P(f.a, f.r));
        } else if (f.st === 'hack') { // 砍木樁
          const s = segOf(f.a);
          if (seg[s] <= 0) { f.st = 'in'; ({ x: f.x, y: f.y } = P(f.a, 0.9)); }
          else if (f.cd <= 0) { f.cd = 1; seg[s] = Math.max(0, seg[s] - f.T.dmg * rm * 0.5); shake = seg[s] <= 0 ? 0.4 : 0.05; if (seg[s] <= 0) SFX.crack(); }
        } else if (f.st === 'climb') { // 往上爬
          f.ct += dt / f.T.climb;
          if (f.ct >= 1) { f.st = 'in'; ({ x: f.x, y: f.y } = P(f.a, 0.88)); }
        } else { // 進城了：騎士在附近就打騎士，不然殺村民
          if (kd < 9) {
            if (f.cd <= 0) { f.cd = 1.1; K.hp -= Math.round(f.T.dmg * rm * rnd(0.7, 1.2)); blood(K.x, K.y, 3); if (K.hp <= 0) { K.down = true; K.hp = 0; blood(K.x, K.y, 14, true); } }
            continue;
          }
          let v = null, best = 1e9;
          for (const p of vill) if (!p.dead) { const dd = dist(f, p); if (dd < best) { best = dd; v = p; } }
          if (kd < 35) { v = K; best = kd; }
          if (!v) continue;
          if (best < 4 && v !== K) { if (f.cd <= 0) { f.cd = 1.2; v.dead = true; lost++; blood(v.x, v.y, 10, true); } }
          else { const sp = f.T.spd * 260; f.x += (v.x - f.x) / best * sp * dt; f.y += (v.y - f.y) / best * sp * dt * SQ; f.step += dt * 8; }
        }
      }
      // 村民：平常亂走，有怪進城就躲到離牠最遠的地方
      const intruders = foes.filter(f => f.hp > 0 && f.st === 'in');
      for (const p of vill) {
        if (p.dead) continue;
        p.t -= dt;
        if (p.t <= 0) {
          p.t = rnd(1, 3);
          let a = rnd(0, 7), r = rnd(0, 0.6);
          if (intruders.length) { const f = intruders[0]; a = angOf(f.x, f.y) + Math.PI + rnd(-0.5, 0.5); r = rnd(0.4, 0.75); }
          ({ x: p.tx, y: p.ty } = P(a, r));
        }
        const dx = p.tx - p.x, dy = p.ty - p.y, L = Math.hypot(dx, dy);
        if (L > 1) { const sp = intruders.length ? 14 : 5; p.x += dx / L * sp * dt; p.y += dy / L * sp * dt; }
      }
      for (const q of parts) { q.t -= dt; q.vy += 120 * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.y > q.g) { q.y = q.g; q.vx = 0; q.vy = 0; if (!q.st) { q.st = 1; splats.push({ x: q.x, y: q.y, r: 1 }); } } }
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t <= 0) parts.splice(i, 1);
      for (let i = arrows.length - 1; i >= 0; i--) if (arrows[i].done) arrows.splice(i, 1);
      if (splats.length > 600) splats.splice(0, splats.length - 600);
      shake = Math.max(0, shake - dt);
      const alive = foes.filter(f => f.hp > 0).length;
      if (spawned >= total && !alive) over = 'win';
      else if (time >= DAWN) over = 'dawn';
      else if (vill.length && vill.every(p => p.dead)) over = 'fall';
    }

    // ---------- 畫 ----------
    const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    function drawKnight() {
      const x = Math.round(K.x), y = Math.round(K.y), bob = Math.round(Math.sin(K.step) * 0.8);
      if (K.down) { px(x - 4, y - 2, 9, 3, '#8a8e94'); px(x + 4, y - 2, 2, 2, '#b8bcc0'); return; }
      const legA = Math.round(Math.sin(K.step) * 1.5);
      px(x - 2 + legA, y - 3, 2, 3, '#3a3c40'); px(x + 1 - legA, y - 3, 2, 3, '#3a3c40');
      px(x - 3, y - 9 + bob, 6, 6, '#8a8e94'); px(x - 3, y - 9 + bob, 6, 1, '#c4c8cc');
      px(x - 2, y - 13 + bob, 4, 4, '#a4a8ac'); px(x - 1 + K.face, y - 12 + bob, 2, 1, '#101010');
      px(x - 1, y - 7 + bob, 2, 3, '#9a1a12');
      const sx = x + K.face * 3;
      if (K.swing > 0) px(K.face > 0 ? sx : sx - 7, y - 7 + bob, 7, 1, '#e8ecee');
      else px(sx, y - 14 + bob, 1, 7, '#d0d4d8');
      px(x, y - 18 + bob, 1, 2, '#e0442e');
    }
    function drawFoe(f) {
      const T = f.T, up = f.st === 'climb' ? Math.round(f.ct * 9) : 0;
      const x = Math.round(f.x), y = Math.round(f.y) - up, bob = Math.round(Math.sin(f.step) * 0.8), c = f.hit > 0 ? ['#c03020', '#ff6040'] : T.col;
      if (f.st === 'climb') { // 貼在木樁上，手往上抓
        px(x - T.w / 2, y - T.h, T.w, T.h - 2, c[0]); px(x - T.w / 2 - 1, y - T.h - 2 + (Math.round(f.ct * 12) % 2), 1, 3, c[1]); px(x + T.w / 2, y - T.h - 1 - (Math.round(f.ct * 12) % 2), 1, 3, c[1]);
      } else {
        const legA = Math.round(Math.sin(f.step) * 1.5);
        px(x - 2 + legA, y - 3, 1, 3, c[0]); px(x + 1 - legA, y - 3, 1, 3, c[0]);
        px(x - T.w / 2, y - T.h + bob, T.w, T.h - 3, c[0]); px(x - T.w / 2, y - T.h + bob, T.w - 1, 2, c[1]);
        if (f.k === 'brute') px(x - T.w / 2 - 2, y - T.h + 4 + bob - (f.st === 'hack' && f.cd > 0.7 ? 3 : 0), 2, 5, c[1]);
      }
      px(x - T.w / 2 + 1, y - T.h + 1 + bob, 1, 1, '#d02818');
      if (f.hp < f.max) { px(x - 3, y - T.h - 4, 6, 1, '#200'); px(x - 3, y - T.h - 4, Math.max(0, 6 * f.hp / f.max), 1, '#b02018'); }
    }
    // 一根木樁：削尖的頭、樹皮紋
    const stake = (x, y, hgt, broken) => {
      if (broken) { px(x - 1, y - 3, 3, 3, '#3a2a1a'); px(x - 1, y - 3, 3, 1, '#5a4228'); return; }
      px(x - 1, y - hgt, 3, hgt, '#4a3420'); px(x - 1, y - hgt, 1, hgt, '#6a4c2e'); px(x, y - hgt - 2, 1, 2, '#6a4c2e');
    };
    function drawWall(front) {
      const n = 96;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, p = P(a, 1);
        if ((Math.sin(a) > 0) !== front) continue; // 後半圈先畫，前半圈蓋在人前面
        const s = segOf(a), hp = seg[s] / segMax;
        stake(p.x, p.y, 12 - (i % 3 === 0 ? 1 : 0), seg[s] <= 0 || (hp < 0.35 && i % 2));
      }
      // 牆上走道（後半圈）
    }
    function draw() {
      ctx.save();
      if (shake > 0) ctx.translate(Math.round(rnd(-2, 2) * shake * 8), Math.round(rnd(-1, 1) * shake * 8));
      px(0, 0, W, H, '#151517');
      for (let i = 0; i < 260; i++) px((i * 197 + i * i * 31) % W, (i * i * 7 + i * 61) % H, 2, 1, '#1c1c1f');
      // 鎮裡的泥地
      ctx.fillStyle = '#201e1c'; ctx.beginPath(); ctx.ellipse(CX, CY, R, R * SQ, 0, 0, Math.PI * 2); ctx.fill();
      for (const s of splats) { if (s.corpse) { px(s.x - 3, s.y - 2, 6, 2, '#2e2c28'); continue; } px(s.x - s.r / 2, s.y - s.r / 4, s.r, Math.max(1, s.r / 2), '#5a0e0a'); }
      drawWall(false);
      // 房子
      for (const o of houses) { px(o.x - 8, o.y - 10, 16, 10, '#2a2622'); px(o.x - 9, o.y - 15, 18, 5, '#3a2a22'); px(o.x - 1, o.y - 6, 3, 6, '#0a0806'); px(o.x - 6, o.y - 8, 2, 2, '#c8a050'); }
      for (const p of vill) { if (p.dead) { px(p.x - 1, p.y - 1, 3, 1, '#6a5a4a'); continue; } px(p.x, p.y - 3, 1, 3, '#9a8a74'); px(p.x, p.y - 4, 1, 1, '#c8b49a'); }
      // 人與怪依 y 排序；前半圈的木樁蓋在牆外的怪前面
      const actors = [...foes.filter(f => f.hp > 0).map(f => ({ y: f.y, f })), { y: K.y, k: 1 }, ...archers.map(a => ({ y: a.y, a }))].sort((a, b) => a.y - b.y);
      const behind = actors.filter(o => o.y < CY || (o.f && o.f.st === 'in') || o.k || o.a);
      const front = actors.filter(o => !behind.includes(o));
      const drawA = o => { if (o.k) drawKnight(); else if (o.a) { const x = Math.round(o.a.x), y = Math.round(o.a.y) - 4; px(x - 1, y - 5, 3, 5, '#6a645a'); px(x - 1, y - 7, 3, 2, '#a89a84'); px(x + 2, y - 7, 1, 5, '#7a5a30'); } else drawFoe(o.f); };
      behind.forEach(drawA);
      drawWall(true);
      front.forEach(drawA);
      for (const r of arrows) px(r.x, r.y, 2, 1, '#d8d0c0');
      for (const q of parts) px(q.x, q.y, 1, 1, '#b01810');
      if (K.order) { px(K.order.x - 2, K.order.y, 5, 1, '#e0442e'); px(K.order.x, K.order.y - 2, 1, 5, '#e0442e'); }
      ctx.restore();
    }

    let last = performance.now(), raf = 0, stopped = false;
    const speed = { v: 1 };
    const hud = () => {
      const alive = foes.filter(f => f.hp > 0).length;
      return { kills, lost, wall: Math.round(wallSum()), maxWall, k: Math.max(0, Math.round(K.hp)), kmax: K.max, left: total - spawned + alive, time: Math.max(0, Math.round(DAWN - time)) };
    };
    function frame(now) {
      if (stopped) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      update(dt * speed.v); draw();
      if (play.onHud) play.onHud(hud());
      if (over) { stopped = true; return finish(); }
      raf = requestAnimationFrame(frame);
    }
    function finish() {
      const res = { how: over, kills, lost, wall: Math.round(wallSum()), down: K.down, hp: K.hp };
      settle(town, res);
      onEnd(res);
    }
    raf = requestAnimationFrame(frame);
    return { stop: () => { stopped = true; cancelAnimationFrame(raf); }, speed, hud };
  }

  // 結算：牆、人口、錢、經驗
  function settle(town, res) {
    const D = init(town), h = town.hero;
    D.wall = res.wall; D.pop = Math.max(0, D.pop - res.lost);
    const gold = res.kills * 3;
    h.gold += gold;
    res.gold = gold; res.xp = res.kills * 2;
    res.ups = gainXP(h, res.xp);
    h.hp = null;
    D.threat = Math.max(0, Math.round(D.threat * (res.how === 'win' ? 0.2 : 0.5)));
    D.siege = null; D.nights++;
    if (D.archers > 0 && res.lost > 4) { D.archers--; res.archerLost = true; }
  }

  return { init, afterTrip, act, panelHtml, play, WALL_MAX };
})();
if (typeof module !== 'undefined') module.exports = { SIEGE };
