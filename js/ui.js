// 畫面：整備（屬性、裝備、對手）與戰鬥（場景、記錄、行動）。
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const r1 = n => (Math.round(n * 10) / 10).toString();
  const KEY = 'knight.build.v1';

  let build, foe = 'skeleton', combat = null, aiming = false, shownLog = 0;

  function loadBuild(saved) {
    const b = JSON.parse(JSON.stringify(DEFAULT_BUILD));
    try {
      const s = saved || JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.attrs && s.eq) {
        for (const a of ATTRS) if (Number.isFinite(s.attrs[a.id])) b.attrs[a.id] = clamp(s.attrs[a.id], ATTR_MIN, ATTR_MAX);
        if (WEAPONS[s.eq.weapon]) b.eq.weapon = s.eq.weapon;
        if (SHIELDS[s.eq.shield]) b.eq.shield = s.eq.shield;
        for (const l of LOCS) if (ARMOR[l.id][s.eq[l.id]]) b.eq[l.id] = s.eq[l.id];
        if (pointsLeft(b) < 0) b.attrs = { ...DEFAULT_BUILD.attrs };
      }
      if (s && MONSTERS[s.foe]) foe = s.foe;
    } catch (e) { /* 沒有儲存也沒關係 */ }
    return b;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ ...build, foe })); } catch (e) {} }
  const pointsLeft = b => ATTRS.length * ATTR_BASE + ATTR_FREE - ATTRS.reduce((s, a) => s + b.attrs[a.id], 0);
  const drawEq = eq => ({ ...eq, shield: WEAPONS[eq.weapon].hands === 2 ? 'none' : eq.shield });

  // ---------- 整備 ----------

  const SLOTS = [
    { id: 'weapon', name: '武器', list: () => WEAPONS, sub: w => `${w.weight} kg · ${DMG[w.type]} ${w.base} · 力量 ${w.req}${w.hands === 2 ? ' · 雙手' : ''}` },
    { id: 'shield', name: '盾牌', list: () => SHIELDS, sub: s => `${s.weight} kg · 格擋 ${s.block}%` },
    ...LOCS.map(l => ({ id: l.id, name: l.name + '護甲', list: () => ARMOR[l.id], sub: a => `${a.weight} kg · ${a.prot.slash}/${a.prot.pierce}/${a.prot.blunt}${a.acc ? ' · 命中 ' + a.acc : ''}` })),
  ];

  function renderPrep() {
    const left = pointsLeft(build);
    $('pts').textContent = left;
    $('attrs').innerHTML = ATTRS.map(a => `
      <div class="attr"><span class="nm">${a.name}</span><span></span>
        <div class="step"><button data-a="${a.id}" data-d="-1" aria-label="${a.name}減一" ${build.attrs[a.id] <= ATTR_MIN ? 'disabled' : ''}>−</button>
        <output>${build.attrs[a.id]}</output>
        <button data-a="${a.id}" data-d="1" aria-label="${a.name}加一" ${build.attrs[a.id] >= ATTR_MAX || left <= 0 ? 'disabled' : ''}>+</button></div>
        <span class="nt">${a.note}</span></div>`).join('');

    const twoH = WEAPONS[build.eq.weapon].hands === 2;
    $('slots').innerHTML = SLOTS.map(s => `
      <div class="slot"><h3>${s.name}${s.id === 'weapon' || s.id === 'shield' ? '' : '　<span>斬/刺/鈍</span>'}</h3><div class="chips">
      ${Object.entries(s.list()).map(([k, it]) => `<button class="chip" data-s="${s.id}" data-k="${k}" aria-pressed="${build.eq[s.id] === k}" ${s.id === 'shield' && twoH && k !== 'none' ? 'disabled' : ''}>${it.name}<small>${s.sub(it)}</small></button>`).join('')}
      </div>${s.id === 'weapon' ? `<p class="wnote">${WEAPONS[build.eq.weapon].note}</p>` : ''}${s.id === 'shield' && twoH ? '<p class="wnote">雙手武器無法持盾。</p>' : ''}</div>`).join('');

    const f = makeFighter(build, true), d = derive(f), w = f.weapon;
    $('doll').innerHTML = ART.doll(drawEq(build.eq));
    const pct = Math.min(d.load, 1.1) / 1.1 * 100;
    $('lfill').style.width = pct + '%';
    $('lfill').style.background = d.load > 0.85 ? 'var(--blood)' : d.load > 0.6 ? '#b4835a' : 'var(--bone)';
    const marks = [0.35, 0.6, 0.85, 1.0];
    $('lticks').innerHTML = marks.map(m => `<i class="tick" style="left:${m / 1.1 * 100}%"></i>`).join('');
    let prev = 0;
    $('ltiers').innerHTML = LOAD_TIERS.map(t => { const end = Math.min(t.max, 1.1); const s = `<span style="width:${(end - prev) / 1.1 * 100}%">${t.name}</span>`; prev = end; return s; }).join('');
    $('ltier').textContent = d.tier.name;
    $('lkg').textContent = `${r1(d.weight)} / ${r1(d.carry)} kg（${Math.round(d.load * 100)}%）`;

    const stats = [
      ['生命', d.maxHP], ['耐力', d.maxSTA],
      ['耐力回復', r1(d.regen) + '/回合'], ['攻擊耗耐', r1(d.atkCost)],
      ['命中', Math.round(d.acc)], ['閃避', r1(d.eva)],
      ['先攻', r1(d.init)], ['暴擊', r1(d.crit) + '%'],
      ['傷害', `${r1(d.dmg)} ${DMG[w.type]}`], ['格擋', d.block + '%'],
    ];
    $('stats').innerHTML = stats.map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('');

    const warns = [];
    if (d.deficit) warns.push(`力量不足 ${d.deficit} 點：命中 -${d.deficit * 5}、耗耐 +${d.deficit * 10}%。`);
    if (d.load > 1) warns.push('超載：幾乎無法閃避，每一擊都耗盡體力。');
    else if (d.load > 0.85) warns.push('極重負擔：閃避只剩兩成，耐力消耗大增。');
    $('warns').innerHTML = warns.map(t => `<p class="warn">${t}</p>`).join('');

    $('prot').innerHTML = `<tr><th>部位</th><th>護甲</th><th>斬</th><th>刺</th><th>鈍</th></tr>` + LOCS.map(l => {
      const p = d.prot(l.id), it = f.armor[l.id];
      return `<tr><td>${l.name}</td><td>${it ? it.name : '無'}</td><td>${p.slash}</td><td>${p.pierce}</td><td>${p.blunt}</td></tr>`;
    }).join('');

    $('foes').innerHTML = Object.entries(MONSTERS).map(([k, m]) => `
      <button class="foe" data-f="${k}" aria-pressed="${foe === k}"><span class="lv">${m.level}</span><b>${m.name}</b>
      <p>${m.desc}</p><p class="hint">${m.hint}</p></button>`).join('');
    $('go').disabled = false;
  }

  $('prep').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.a) {
      const v = build.attrs[b.dataset.a] + Number(b.dataset.d);
      if (v < ATTR_MIN || v > ATTR_MAX || (Number(b.dataset.d) > 0 && pointsLeft(build) <= 0)) return;
      build.attrs[b.dataset.a] = v;
    } else if (b.dataset.s) {
      build.eq[b.dataset.s] = b.dataset.k;
    } else if (b.dataset.f) {
      foe = b.dataset.f;
    } else if (b.id === 'go') {
      return startFight();
    } else return;
    save(); renderPrep();
  });

  // ---------- 戰鬥 ----------

  function startFight() {
    combat = new Combat({ attrs: build.attrs, eq: drawEq(build.eq) }, foe);
    aiming = false; shownLog = 0;
    $('prep').hidden = true; $('fight').hidden = false;
    $('doll').innerHTML = ''; // 兩個 SVG 共用 pattern id，隱藏的那份必須移除
    $('sub').textContent = `第一層　·　對手：${MONSTERS[foe].name}`;
    $('scene').innerHTML = ART.scene(drawEq(build.eq), foe);
    $('log').innerHTML = '';
    renderFight();
    window.scrollTo({ top: 0 });
  }

  function plate(f) {
    const d = derive(f), m = mods(f);
    const tags = [];
    if (f.bleed) tags.push(['bad', `出血 ${f.bleed}`]);
    if (f.stunned) tags.push(['bad', '暈眩']);
    if (f.injured.arms) tags.push(['bad', '手臂重傷']);
    if (f.injured.legs) tags.push(['bad', '腿部重傷']);
    if (f.injured.torso) tags.push(['bad', '肋骨斷裂']);
    if (m.tired) tags.push(['st', '疲憊']);
    if (f.traits.undead) tags.push(['', '不知疲倦']);
    if (f.traits.regen) tags.push(['', `再生 ${f.traits.regen}`]);
    tags.push(['', `${d.tier.name} · ${f.weapon.name}`]);
    const hp = Math.max(0, Math.round(f.hp)), sta = Math.round(f.sta);
    return `<div class="top"><b>${esc(f.isPlayer ? '騎士' : f.name)}</b><span>${f.isPlayer ? `繃帶 ${f.bandages}` : MONSTERS[combat.monsterId].level}</span></div>
      <div class="meter hp"><i style="width:${hp / d.maxHP * 100}%"></i><em><span>生命</span><span>${hp} / ${d.maxHP}</span></em></div>
      <div class="meter st"><i style="width:${sta / d.maxSTA * 100}%"></i><em><span>耐力</span><span>${f.traits.undead ? '∞' : `${sta} / ${d.maxSTA}`}</span></em></div>
      <div class="tags">${tags.map(([c, t]) => `<span class="tag ${c}">${t}</span>`).join('')}</div>`;
  }

  function renderLog() {
    const el = $('log');
    const fresh = combat.log.slice(shownLog);
    shownLog = combat.log.length;
    el.insertAdjacentHTML('beforeend', fresh.map(l => {
      const t = esc(l.t).replace(/（-(\d+)）/g, '（<span class="n">-$1</span>）');
      return `<p class="${l.cls}">${t}</p>`;
    }).join(''));
    el.scrollTop = el.scrollHeight;
  }

  function playEvents() {
    const pops = document.querySelector('#pops');
    for (const ev of combat.events) {
      const g = document.getElementById(ev.who === 'p' ? 'kn' : 'mo');
      if (g && ev.kind === 'hit') { g.classList.remove('shake'); void g.getBBox(); g.classList.add('shake'); }
    }
    const sum = w => combat.events.filter(ev => ev.who === w).reduce((t, ev) => t + ev.n, 0);
    if (pops) {
      pops.innerHTML = '';
      [['p', 250], ['e', 560]].forEach(([w, x]) => {
        const n = sum(w);
        if (n > 0) pops.insertAdjacentHTML('beforeend', `<text class="pop" x="${x}" y="70" text-anchor="middle" fill="${w === 'p' ? '#ec5a4f' : '#efe6d2'}" stroke="#000" stroke-width="4" paint-order="stroke">-${n}</text>`);
      });
    }
    combat.events = [];
  }

  function renderFight() {
    const p = combat.p, e = combat.e;
    $('pp').innerHTML = plate(p);
    $('pe').innerHTML = plate(e);
    renderLog();
    if (combat.over) {
      const win = combat.over === 'win';
      $('controls').innerHTML = `<div class="end-box"><b>${win ? '勝利' : '陣亡'}</b>
        <button id="again">${win ? '再戰一次' : '重新挑戰'}</button><button class="go" id="back">回到整備</button></div>`;
      return;
    }
    const opt = (k) => {
      const c = attackCost(p, k);
      return `命中 ${hitChance(p, e, k, 'torso')}% · 耐 ${Math.round(c)}${p.sta < c ? '（力竭）' : ''}`;
    };
    const acts = [
      ['attack', '攻擊', opt('attack')],
      ['power', '重擊', opt('power').replace(/^命中/, '傷害×1.5 命中')],
      ['aim', '瞄準', '選擇部位'],
      ['guard', '防禦', p.shield.block ? `閃避+20 格擋+20` : '閃避+20 回耐×1.5'],
      ['rest', '喘息', `回復耐力 · 易被命中`],
      ['bandage', `包紮`, p.bleed ? `止血 · 剩 ${p.bandages}` : `未流血 · 剩 ${p.bandages}`],
    ];
    let html = `<div class="acts">${acts.map(([k, n, s], i) => `<button class="act${aiming && k === 'aim' ? ' on' : ''}" data-act="${k}" ${k === 'bandage' && (!p.bandages || !p.bleed) ? 'disabled' : ''}>${n}<small>${s}</small></button>`).join('')}</div>`;
    if (aiming) {
      const t = p.weapon.type, E = derive(e);
      html += `<div class="aim">${LOCS.map(l => {
        const it = e.armor[l.id];
        const armorName = it ? it.name : e.hide ? '厚皮' : '無護甲';
        return `<button class="act" data-loc="${l.id}">${l.name}<small>命中 ${hitChance(p, e, 'aim', l.id)}% · ${armorName}（${DMG[t]} ${E.prot(l.id)[t]}）</small></button>`;
      }).join('')}</div>`;
    }
    html += `<p class="keys">${aiming ? '鍵盤：1 頭部　2 軀幹　3 手臂　4 腿部　Esc 取消' : '鍵盤：1 攻擊　2 重擊　3 瞄準　4 防禦　5 喘息　6 包紮'}</p>`;
    $('controls').innerHTML = html;
  }

  function act(type, loc) {
    if (!combat || combat.over) return;
    if (type === 'aim' && !loc) { aiming = !aiming; return renderFight(); }
    aiming = false;
    combat.doRound(loc ? { type: 'aim', loc } : { type });
    renderFight();
    playEvents();
  }

  $('controls').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.act) act(b.dataset.act);
    else if (b.dataset.loc) act('aim', b.dataset.loc);
    else if (b.id === 'again') startFight();
    else if (b.id === 'back') { combat = null; $('fight').hidden = true; $('prep').hidden = false; $('sub').textContent = '整備你的騎士，選擇對手，然後步入黑暗。'; renderPrep(); }
  });

  document.addEventListener('keydown', e => {
    if (!combat || combat.over || e.metaKey || e.ctrlKey || e.altKey) return;
    const map = { 1: 'attack', 2: 'power', 3: 'aim', 4: 'guard', 5: 'rest', 6: 'bandage' };
    if (aiming && '1234'.includes(e.key) && e.key) return act('aim', LOCS[Number(e.key) - 1].id);
    if (e.key === 'Escape' && aiming) { aiming = false; return renderFight(); }
    const t = map[e.key];
    if (!t) return;
    if (t === 'bandage' && (!combat.p.bandages || !combat.p.bleed)) return;
    act(t);
  });

  function start(data) {
    build = loadBuild(data && data.build ? { ...data.build, foe: data.foe } : null);
    renderPrep();
  }
  window.claude?.hot?.snapshot?.(() => ({ build, foe }));
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
