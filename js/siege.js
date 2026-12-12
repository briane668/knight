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
    return `<h3>城防</h3><p>灰燼鎮的木石城牆。你在地牢裡殺得越多、委託做得越多，夜裡來攻城的怪物就越少。</p>
      <div class="sgstat">
        <span>村民<b>${D.pop}</b></span><span>弓箭手<b>${D.archers} / ${ARCHER_MAX(D.wallLv)}</b></span>
        <span>物資<b>${D.mat}</b></span><span>城牆<b>${D.wall} / ${max}</b>${bar(D.wall, max, 'wl')}</span>
        <span>威脅<b>${D.threat}</b>${bar(Math.min(D.threat, 30), 30, 'th')}</span><span>守過的夜<b>${D.nights}</b></span>
      </div>
      <p class="it">威脅到 8 以上，出征回來的那晚就會被攻城。</p>
      <div class="sgacts">
        <button data-def="archer">招募弓箭手<small>${ARCHER_PRICE} 幣・村民 −1</small></button>
        <button data-def="repair">修補城牆<small>${REPAIR_MAT} 物資・+${REPAIR_HP}</small></button>
        <button data-def="upgrade" ${D.wallLv >= WALL_TOP ? 'disabled' : ''}>加固城牆（第 ${D.wallLv} 層）<small>${D.wallLv >= WALL_TOP ? '已經最高' : `${c.mat} 物資・${c.gold} 幣`}</small></button>
      </div>`;
  }

  // ---------- 即時城防戰 ----------
  // 畫面座標：480×170，左邊是鎮（x < 70），城牆在 70–76，右邊是城外的空地
  const W = 480, H = 170, WALL_X = 70, WALL_W = 6, GY0 = 96, GY1 = 164;
  const KIND = {
    grunt:  { hp: 14, spd: 9,  dmg: 4, w: 4, h: 7, col: ['#5e5a52', '#8a857a'], xp: 2 },
    runner: { hp: 9,  spd: 17, dmg: 3, w: 4, h: 5, col: ['#4a4640', '#76706a'], xp: 2 },
    brute:  { hp: 42, spd: 6,  dmg: 9, w: 7, h: 11, col: ['#48443e', '#6e685e'], xp: 5 },
  };
  const RMULT = { crypt: 1, abattoir: 1.35, abbey: 1.75 };

  function play(cv, town, onEnd) {
    const D = init(town), h = town.hero, { d } = runStats(h);
    const ctx = cv.getContext('2d');
    cv.width = W; cv.height = H;
    const rm = RMULT[D.siege.region] || 1;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const K = { x: WALL_X + 30, y: 130, hp: d.maxHP, max: d.maxHP, dmg: d.dmg, cd: 0, face: 1, swing: 0, order: null, down: false, step: 0 };
    const archers = Array.from({ length: D.archers }, (_, i) => ({ y: GY0 + 6 + i * ((GY1 - GY0 - 12) / Math.max(1, D.archers - 1 || 1)), cd: rnd(0, 1.5) }));
    const vill = Array.from({ length: Math.min(D.pop, 40) }, () => ({ x: rnd(6, WALL_X - 8), y: rnd(GY0 + 4, GY1), tx: 0, ty: 0, t: 0, dead: false, flee: 0 }));
    const foes = [], arrows = [], parts = [], splats = [];
    const total = D.siege.n;
    let spawned = 0, spawnT = 0, time = 0, kills = 0, lost = 0, over = null, wall = D.wall, maxWall = WALL_MAX(D.wallLv), shake = 0;
    const DAWN = 150;

    const spawn = () => {
      const r = Math.random(), k = spawned > 3 && r < 0.15 ? 'brute' : r < 0.45 ? 'runner' : 'grunt', T = KIND[k];
      foes.push({ k, T, x: W + 4, y: rnd(GY0 + 6, GY1), hp: Math.round(T.hp * rm), max: Math.round(T.hp * rm), cd: 0, step: rnd(0, 6), hit: 0, inTown: false });
      spawned++;
    };
    const blood = (x, y, n = 6, big = false) => {
      for (let i = 0; i < n; i++) parts.push({ x, y: y - 4, vx: rnd(-25, 25), vy: rnd(-40, -5), t: rnd(0.4, 0.9), g: y });
      if (big) splats.push({ x, y, r: rnd(3, 6) });
    };
    const hurtFoe = (f, n) => {
      f.hp -= n; f.hit = 0.15; blood(f.x, f.y, 4);
      if (f.hp <= 0) { kills++; blood(f.x, f.y, 12, true); splats.push({ x: f.x, y: f.y, r: 4, corpse: f.T }); SFX.flesh(false); }
    };

    cv.onclick = e => {
      const r = cv.getBoundingClientRect();
      K.order = { x: (e.clientX - r.left) / r.width * W, y: Math.max(GY0, Math.min(GY1, (e.clientY - r.top) / r.height * H)) };
    };

    function update(dt) {
      time += dt;
      // 一波一波來：前 60% 的時間把怪放完
      spawnT -= dt;
      if (spawned < total && spawnT <= 0) { spawn(); spawnT = rnd(0.6, 2.2) * (DAWN * 0.6 / total) * 1.2; }
      // 騎士
      if (!K.down) {
        K.cd -= dt; K.swing = Math.max(0, K.swing - dt);
        let tgt = null, goal = null;
        if (K.order) { goal = K.order; if (dist(K, goal) < 3) K.order = null; }
        if (!goal) {
          let best = 1e9;
          for (const f of foes) if (f.hp > 0 && f.x < 300) { const dd = dist(K, f); if (dd < best) { best = dd; tgt = f; } }
          if (tgt) goal = { x: tgt.x - 6 * Math.sign(tgt.x - K.x || 1), y: tgt.y };
          else if (K.x > 160) goal = { x: 140, y: K.y }; // 沒事做就回到牆前守著
        }
        // 旁邊有怪就砍
        const near = foes.find(f => f.hp > 0 && dist(K, f) < 9);
        if (near && K.cd <= 0) { K.cd = 0.75; K.swing = 0.2; K.face = Math.sign(near.x - K.x) || 1; SFX.swing(false); hurtFoe(near, Math.round(K.dmg * rnd(0.8, 1.25))); shake = 0.1; }
        if (goal && !(near && !K.order)) {
          const dx = goal.x - K.x, dy = goal.y - K.y, L = Math.hypot(dx, dy);
          if (L > 1) { const sp = 32; K.x += dx / L * sp * dt; K.y += dy / L * sp * dt; K.face = Math.sign(dx) || K.face; K.step += dt * 10; }
        }
        // 牆是擋住的，只有牆破了才能直接穿過去
        if (wall > 0 && Math.abs(K.x - (WALL_X + WALL_W / 2)) < 5) K.x = K.x < WALL_X + 3 ? WALL_X - 3 : WALL_X + WALL_W + 3;
        K.y = Math.max(GY0, Math.min(GY1, K.y));
        // 在牆內慢慢回血
        if (K.x < WALL_X) K.hp = Math.min(K.max, K.hp + dt * 2);
      }
      // 弓箭手
      for (const a of archers) {
        a.cd -= dt;
        if (a.cd > 0) continue;
        let tgt = null, best = 260;
        for (const f of foes) if (f.hp > 0 && !f.inTown) { const dd = f.x - WALL_X; if (dd > 0 && dd < best) { best = dd; tgt = f; } }
        if (!tgt) continue;
        a.cd = rnd(1.4, 2);
        arrows.push({ x: WALL_X + 3, y: a.y - 12, tgt, t: 0, T: best / 200 + 0.1, sx: WALL_X + 3, sy: a.y - 12, tx: tgt.x, ty: tgt.y - 4 });
      }
      for (const r of arrows) {
        r.t += dt;
        const p = Math.min(1, r.t / r.T);
        r.x = r.sx + (r.tx - r.sx) * p; r.y = r.sy + (r.ty - r.sy) * p - Math.sin(p * Math.PI) * 14;
        if (p >= 1) { r.done = true; if (r.tgt.hp > 0 && Math.abs(r.tgt.x - r.tx) < 8 && Math.random() < 0.8) hurtFoe(r.tgt, 4 + D.wallLv); }
      }
      // 怪物
      for (const f of foes) {
        if (f.hp <= 0) continue;
        f.cd -= dt; f.hit = Math.max(0, f.hit - dt);
        const kd = K.down ? 1e9 : dist(f, K);
        const atWall = !f.inTown && f.x <= WALL_X + WALL_W + 3;
        if (kd < 8) { // 跟騎士打
          if (f.cd <= 0) { f.cd = 1.1; K.hp -= Math.round(f.T.dmg * rm * rnd(0.7, 1.2)); blood(K.x, K.y, 3); if (K.hp <= 0) { K.down = true; K.hp = 0; blood(K.x, K.y, 14, true); } }
        } else if (kd < 30 && Math.abs(f.x - K.x) < 40 && (f.inTown === K.x < WALL_X || wall <= 0)) { // 騎士在旁邊就撲過去
          const dx = K.x - f.x, dy = K.y - f.y, L = Math.hypot(dx, dy);
          f.x += dx / L * f.T.spd * dt; f.y += dy / L * f.T.spd * dt; f.step += dt * 8;
        } else if (atWall && wall > 0) { // 攻擊城牆
          if (f.cd <= 0) { f.cd = 1; wall = Math.max(0, wall - f.T.dmg * rm * 0.6); shake = 0.06; if (wall <= 0) shake = 0.4; }
        } else if (!f.inTown && f.x > WALL_X - 2) {
          f.x -= f.T.spd * dt; f.step += dt * 8;
          if (f.x < WALL_X) f.inTown = true;
        } else { // 衝進鎮裡殺村民
          f.inTown = true;
          let v = null, best = 1e9;
          for (const p of vill) if (!p.dead) { const dd = dist(f, p); if (dd < best) { best = dd; v = p; } }
          if (!v) continue;
          if (best < 4) { if (f.cd <= 0) { f.cd = 1.2; v.dead = true; lost++; blood(v.x, v.y, 10, true); } }
          else { f.x += (v.x - f.x) / best * f.T.spd * dt; f.y += (v.y - f.y) / best * f.T.spd * dt; f.step += dt * 8; }
        }
      }
      // 村民亂走；牆破了就往左邊逃
      for (const p of vill) {
        if (p.dead) continue;
        p.t -= dt;
        if (p.t <= 0) { p.t = rnd(1, 4); p.tx = rnd(4, WALL_X - 8); p.ty = rnd(GY0 + 4, GY1); if (wall <= 0) p.tx = rnd(2, 20); }
        const dx = p.tx - p.x, dy = p.ty - p.y, L = Math.hypot(dx, dy);
        if (L > 1) { const sp = wall <= 0 ? 14 : 5; p.x += dx / L * sp * dt; p.y += dy / L * sp * dt; }
      }
      for (const q of parts) { q.t -= dt; q.vy += 120 * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.y > q.g) { q.y = q.g; q.vx = 0; q.vy = 0; if (!q.st) { q.st = 1; splats.push({ x: q.x, y: q.y, r: 1 }); } } }
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t <= 0) parts.splice(i, 1);
      for (let i = arrows.length - 1; i >= 0; i--) if (arrows[i].done) arrows.splice(i, 1);
      if (splats.length > 500) splats.splice(0, splats.length - 500);
      shake = Math.max(0, shake - dt);
      const alive = foes.filter(f => f.hp > 0).length;
      if (spawned >= total && !alive) over = 'win';
      else if (time >= DAWN) over = 'dawn';
      else if (vill.every(p => p.dead) && vill.length) over = 'fall';
    }

    // ---------- 畫 ----------
    const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    function drawKnight() {
      const x = Math.round(K.x), y = Math.round(K.y), bob = Math.round(Math.sin(K.step) * 0.8);
      if (K.down) { px(x - 4, y - 2, 9, 3, '#8a8e94'); px(x + 4, y - 2, 2, 2, '#b8bcc0'); return; }
      const legA = Math.round(Math.sin(K.step) * 1.5);
      px(x - 2 + legA, y - 3, 2, 3, '#3a3c40'); px(x + 1 - legA, y - 3, 2, 3, '#3a3c40');           // 腿
      px(x - 3, y - 9 + bob, 6, 6, '#8a8e94'); px(x - 3, y - 9 + bob, 6, 1, '#c4c8cc');          // 身
      px(x - 2, y - 13 + bob, 4, 4, '#a4a8ac'); px(x - 1 + K.face, y - 12 + bob, 2, 1, '#101010'); // 頭盔與眼縫
      px(x - 1, y - 7 + bob, 2, 3, '#9a1a12');                                                   // 罩袍上的紅十字
      // 劍：揮砍時往前劈
      const sx = x + K.face * 3;
      if (K.swing > 0) px(K.face > 0 ? sx : sx - 7, y - 7 + bob, 7, 1, '#e8ecee');
      else px(sx, y - 14 + bob, 1, 7, '#d0d4d8');
      // 頭上的小標記：讓你一眼找到自己
      px(x, y - 18 + bob, 1, 2, '#e0442e');
    }
    function drawFoe(f) {
      const T = f.T, x = Math.round(f.x), y = Math.round(f.y), bob = Math.round(Math.sin(f.step) * 0.8), c = f.hit > 0 ? ['#c03020', '#ff6040'] : T.col;
      const legA = Math.round(Math.sin(f.step) * 1.5);
      px(x - 2 + legA, y - 3, 1, 3, c[0]); px(x + 1 - legA, y - 3, 1, 3, c[0]);
      px(x - T.w / 2, y - T.h + bob, T.w, T.h - 3, c[0]); px(x - T.w / 2, y - T.h + bob, T.w - 1, 2, c[1]);
      px(x - T.w / 2 + 1, y - T.h + 1 + bob, 1, 1, '#d02818'); // 紅眼
      if (f.k === 'brute') px(x - T.w / 2 - 2, y - T.h + 4 + bob, 2, 5, c[1]);
      if (f.hp < f.max) { px(x - 3, y - T.h - 3, 6, 1, '#200'); px(x - 3, y - T.h - 3, Math.max(0, 6 * f.hp / f.max), 1, '#b02018'); }
    }
    function draw() {
      ctx.save();
      if (shake > 0) ctx.translate(Math.round(rnd(-2, 2) * shake * 8), Math.round(rnd(-1, 1) * shake * 8));
      // 夜空、月亮
      px(0, 0, W, GY0, '#0b0c0e'); px(380, 14, 12, 12, '#c8c6be'); px(383, 14, 9, 9, '#e4e2da');
      for (let i = 0; i < 40; i++) px((i * 197 + i * i * 31) % W, (i * i * 7 + i * 61) % (GY0 - 30), 1, 1, '#4a4a4a');
      // 遠方的地牢口
      px(430, GY0 - 28, 40, 28, '#16161a'); px(440, GY0 - 18, 20, 18, '#020203');
      // 地面
      px(0, GY0 - 4, W, H - GY0 + 4, '#1c1c1e');
      for (let i = 0; i < 160; i++) px((i * 131) % W, GY0 + (i * 37) % (H - GY0), 2, 1, '#242426');
      for (const s of splats) { if (s.corpse) { px(s.x - 3, s.y - 2, 6, 2, '#2e2c28'); continue; } px(s.x - s.r / 2, s.y - s.r / 4, s.r, Math.max(1, s.r / 2), '#5a0e0a'); }
      // 鎮上的房子
      for (const [hx, hy] of [[6, 70], [30, 66], [10, 140], [44, 120], [20, 100]]) { px(hx, hy, 16, 12, '#2a2622'); px(hx - 1, hy - 5, 18, 5, '#3a2a22'); px(hx + 6, hy + 5, 3, 7, '#0a0806'); px(hx + 2, hy + 3, 2, 2, wall > 0 ? '#c8a050' : '#3a2a10'); }
      // 村民
      for (const p of vill) { if (p.dead) { px(p.x - 1, p.y - 1, 3, 1, '#6a5a4a'); continue; } px(p.x, p.y - 3, 1, 3, '#9a8a74'); px(p.x, p.y - 4, 1, 1, '#c8b49a'); }
      // 城牆
      const wc = wall > 0 ? '#4a4844' : '#2a2826', hpf = wall / maxWall;
      px(WALL_X, GY0 - 30, WALL_W, H - GY0 + 30, wc);
      for (let y = GY0 - 30; y < H; y += 6) px(WALL_X, y, WALL_W, 1, '#302e2c');
      for (let y = GY0 - 34; y < H; y += 10) px(WALL_X - 1, y, WALL_W + 2, 3, wc);
      if (hpf < 0.6) for (let i = 0; i < (1 - hpf) * 12; i++) px(WALL_X + 1 + (i * 3) % 4, GY0 - 20 + i * 7, 2, 3, '#121110');
      if (wall <= 0) px(WALL_X - 1, GY0 + 20, WALL_W + 2, 40, '#1c1c1e');
      // 弓箭手
      for (const a of archers) { const y = Math.round(a.y) - 12; px(WALL_X + 1, y - 4, 3, 4, '#6a645a'); px(WALL_X + 1, y - 6, 3, 2, '#a89a84'); px(WALL_X + 4, y - 6, 1, 5, '#7a5a30'); }
      // 箭
      for (const r of arrows) px(r.x, r.y, 2, 1, '#d8d0c0');
      // 依 y 排序畫人
      const actors = [...foes.filter(f => f.hp > 0).map(f => ({ y: f.y, f })), { y: K.y, k: 1 }].sort((a, b) => a.y - b.y);
      for (const a of actors) a.k ? drawKnight() : drawFoe(a.f);
      for (const q of parts) px(q.x, q.y, 1, 1, '#b01810');
      // 點下去的移動目標
      if (K.order) { px(K.order.x - 2, K.order.y, 5, 1, '#e0442e'); px(K.order.x, K.order.y - 2, 1, 5, '#e0442e'); }
      ctx.restore();
    }

    let last = performance.now(), raf = 0, stopped = false;
    const hud = () => {
      const alive = foes.filter(f => f.hp > 0).length;
      return { kills, lost, wall: Math.round(wall), maxWall, k: Math.max(0, Math.round(K.hp)), kmax: K.max, left: total - spawned + alive, time: Math.max(0, Math.round(DAWN - time)) };
    };
    function frame(now) {
      if (stopped) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      update(dt * speed.v); draw();
      if (play.onHud) play.onHud(hud());
      if (over) { stopped = true; return finish(); }
      raf = requestAnimationFrame(frame);
    }
    const speed = { v: 1 };
    function finish() {
      const res = { how: over, kills, lost, wall: Math.round(wall), down: K.down, hp: K.hp };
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
