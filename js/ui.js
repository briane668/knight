// 畫面：整備（屬性、裝備、對手）與戰鬥（場景、記錄、行動）。
{
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const r1 = n => (Math.round(n * 10) / 10).toString();
  const KEY = 'knight.build.v1';

  // 暫時只開放有血肉的對手；墮落騎士、骷髏衛兵的資料保留，之後要開再加回來
  const OPEN_FOES = ['ghoul', 'goblin', 'zombie', 'orc', 'cultist', 'butcher', 'bishop', 'skeleton', 'hound', 'doctor', 'ringer', 'gargoyle', 'warorc'];
  let build, foe = 'ghoul', town = null, tab = 'board', run = null, gear = null, room = null, combat = null, power = false, shownLog = 0, blood = [], hover = null, wounds = { p: {}, e: {} }, cuts = {}, pendingCut = null, rest = {}, ready = false, dragPose = null, cleaveLine = null, cleaveSnap = null, cleaveHtml = null;

  function loadBuild(saved) {
    const b = JSON.parse(JSON.stringify(DEFAULT_BUILD));
    b.talent = 'grapple';
    try {
      const s = saved || JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.attrs && s.eq) {
        for (const a of ATTRS) if (Number.isFinite(s.attrs[a.id])) b.attrs[a.id] = clamp(s.attrs[a.id], ATTR_MIN, ATTR_MAX);
        if (WEAPONS[s.eq.weapon]) b.eq.weapon = s.eq.weapon;
        if (SHIELDS[s.eq.shield]) b.eq.shield = s.eq.shield;
        for (const l of LOCS) if (ARMOR[l.id][s.eq[l.id]]) b.eq[l.id] = s.eq[l.id];
        if (pointsLeft(b) < 0) b.attrs = { ...DEFAULT_BUILD.attrs };
      }
      if (s && OPEN_FOES.includes(s.foe)) foe = s.foe;
      if (s && TALENTS[s.talent]) b.talent = s.talent;
    } catch (e) { /* 沒有儲存也沒關係 */ }
    return b;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ ...build, foe })); } catch (e) {} }
  const pointsLeft = b => ATTRS.length * ATTR_BASE + ATTR_FREE - ATTRS.reduce((s, a) => s + b.attrs[a.id], 0);
  const drawEq = eq => ({ ...eq, shield: WEAPONS[eq.weapon].hands === 2 ? 'none' : eq.shield });
  // 打爛的護甲不再畫出來：身甲碎了連外衣一起掉
  const STRIP = { head: ['head'], torso: ['torso', 'coat'], arms: ['arms'], legs: ['legs'] };
  const visEq = (f, eq) => { const o = { ...eq }; for (const s in STRIP) if (f.wear && f.wear[s] <= 0) STRIP[s].forEach(k => { o[k] = 'none'; }); return o; };
  const pEq = () => visEq(combat.p, drawEq(gear));
  const wKey = w => Object.keys(WEAPONS).find(k => WEAPONS[k] === w);
  const mEq = () => combat.monsterId === 'warorc' ? visEq(combat.e, { ...combat.e.armorIds, weapon: wKey(combat.e.weapon) || 'woodaxe' }) : undefined;

  // ---------- 整備 ----------

  const RUN_KEY = 'knight.run.v1';
  const TOWN_KEY = 'knight.town.v1';
  const saveTown = () => { try { town ? localStorage.setItem(TOWN_KEY, JSON.stringify(town)) : localStorage.removeItem(TOWN_KEY); } catch (e) {} };
  const loadTown = () => { try { const t = JSON.parse(localStorage.getItem(TOWN_KEY) || 'null'); if (t && t.hero) { t.hero.talents ||= []; migrateEq(t.hero.eq); t.hero.bag = migrateBag(t.hero.bag); } return t && t.v === 1 && t.hero ? t : null; } catch (e) { return null; } };
  const saveRun = () => { if (testing) return; try { run ? localStorage.setItem(RUN_KEY, JSON.stringify({ run, room })) : localStorage.removeItem(RUN_KEY); } catch (e) {} };
  const loadRun = () => { try { const s = JSON.parse(localStorage.getItem(RUN_KEY) || 'null'); if (!(s && s.run && s.run.v === 2)) return null;
    Object.assign(s.run, { bag: migrateBag(s.run.bag), lvl: s.run.lvl || 1, xp: s.run.xp || 0, points: s.run.points || 0 }); // 舊存檔補欄位
    migrateEq(s.run.eq);
    return s; } catch (e) { return null; } };
  // 一局開始時的裝備：只挑武器，護甲在地牢裡撿
  const startEq = () => newHero(build).eq;

  const SLOTS_ALL = [
    { id: 'weapon', name: '武器', list: () => WEAPONS, sub: w => `${w.weight} kg · ${DMG[w.type]} ${w.base} · 力量 ${w.req}${w.hands === 2 ? ' · 雙手' : ''}` },
    { id: 'shield', name: '盾牌', list: () => SHIELDS, sub: s => `${s.weight} kg · 格擋 ${s.block}%` },
    ...LOCS.map(l => ({ id: l.id, name: l.name + '護甲', list: () => ARMOR[l.id], sub: a => `${a.weight} kg · ${a.prot.slash}/${a.prot.pierce}/${a.prot.blunt}${a.acc ? ' · 命中 ' + a.acc : ''}` })),
  ];
  const SLOTS = SLOTS_ALL.filter(s => s.id === 'weapon');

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
      </div>${s.id === 'weapon' ? `<p class="wnote">${WEAPONS[build.eq.weapon].note}</p>` : ''}${s.id === 'shield' && twoH ? '<p class="wnote">雙手武器無法持盾。</p>' : ''}</div>`).join('')
      + `<div class="slot"><h3>起始天賦</h3><div class="chips">${TALENT_TREE.base.flatMap(t => t.opts).map(k => [k, TALENTS[k]]).map(([k, t]) => `<button class="chip" data-tal="${k}" aria-pressed="${build.talent === k}">${t.name}<small>${t.note}</small></button>`).join('')}</div>
        <p class="wnote">之後每升 3 級（第 4、7、10… 級）可以再從三個裡選一個。</p></div>`;

    const pe = startEq();
    const f = makeFighter({ attrs: build.attrs, eq: pe }, true), d = derive(f), w = f.weapon;
    $('doll').innerHTML = ART.doll(drawEq(pe));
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
      ['斷肢門檻', `臂 ${f.parts.armR.max} · 腿 ${f.parts.legR.max}`],
    ];
    $('stats').innerHTML = stats.map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('');

    const warns = [];
    if (d.deficit) warns.push(`屬性不足 ${d.deficit} 點：命中 -${d.deficit * 5}、耗耐 +${d.deficit * 10}%。`);
    if (d.load > 1) warns.push('超載：幾乎無法閃避，每一擊都耗盡體力。');
    else if (d.load > 0.85) warns.push('極重負擔：閃避只剩兩成，耐力消耗大增。');
    $('warns').innerHTML = warns.map(t => `<p class="warn">${t}</p>`).join('');

    $('prot').innerHTML = `<tr><th>部位</th><th>護甲</th><th>斬</th><th>刺</th><th>鈍</th></tr>` + LOCS.filter(l => !l.on).map(l => {
      const p = d.prot(l.id), it = f.armor[l.id];
      return `<tr><td>${l.name}</td><td>${it ? it.name : '無'}</td><td>${p.slash}</td><td>${p.pierce}</td><td>${p.blunt}</td></tr>`;
    }).join('');

    $('foes').innerHTML = `<div class="room"><p>你是被請來的騎士。小鎮外的<b>墓園地窖</b>和<b>廢棄屠宰場</b>裡住著不該存在的東西。</p>
      <p>在鎮上接委託、找鐵匠買裝備、找醫師接骨，然後出征。每趟出征大約 15 分鐘，一路往下走到最深處的首領。</p>
      <p>等級、裝備和錢會一直跟著你。<b>死在地牢裡不會結束遊戲</b>：你會被拖回鎮上，但這一趟撿到的東西和錢全部沒了。</p>
      <p class="hint">${loadTown() ? '「新的騎士」會蓋掉現在的存檔。' : ''}</p></div>`;
    $('cont').hidden = !loadTown();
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
    } else if (b.dataset.tal) {
      build.talent = b.dataset.tal;
    } else if (b.dataset.f) {
      foe = b.dataset.f;
    } else if (b.id === 'go') {
      town = newTown(build); run = null; room = null; saveRun(); saveTown(); tab = 'board'; return showTown();
    } else if (b.id === 'cont') {
      town = loadTown(); if (!town) return;
      const s = loadRun(); if (s) { run = s.run; room = s.room; return showRun(); }
      return showTown();
    } else return;
    save(); renderPrep();
  });

  // ---------- 戰鬥 ----------

  const KEYS_ATTACK = ['1', '2', '3', '4', '5', '6'];

  // 測試戰鬥：用預設的騎士直接打一隻指定的怪物，不存檔，打完回標題（再按一次重打）
  let testing = false;
  function testFight(id) {
    testing = true;
    const h = newTown(build).hero;
    run = newRun(h, 'crypt', false);
    startFight({ type: 'fight', foe: id });
  }
  function startFight(node) {
    const mon = node.foe ? makeMonster(node.foe, 0, 0) : runMonster(run, node), id = mon.id;
    gear = run.eq;
    combat = new Combat({ attrs: run.attrs, eq: drawEq(gear) }, id, mon, run);
    combat.node = node;
    $('scene').dataset.arena = node.arena || '';
    power = false; shownLog = 0; blood = []; hover = null; wounds = { p: {}, e: {} }; cuts = {}; pendingCut = null; rest = {}; ready = false; dragPose = null; cleaveLine = null; cleaveSnap = null; ART.setCuts(cuts); if ($('lens')) $('lens').innerHTML = '';
    only('fight'); // 兩個 SVG 共用 pattern id，隱藏的那份必須移除
    $('where').textContent = `${REGIONS[run.region].name}・第 ${run.row + 1}/${RUN_ROWS} 間・${ROOMS[node.type].name}${node.arena ? '・' + ARENAS[node.arena].name : ''}`;
    $('log').innerHTML = '';
    renderFight();
    window.scrollTo({ top: 0 });
  }

  const states = f => Object.fromEntries(Object.values(f.parts).map(p => [p.id, p.state === 'fractured' ? 'ok' : p.state]));
  const meter = (cls, label, v, max, txt) =>
    `<div class="meter ${cls}"><i style="width:${clamp(v / max, 0, 1) * 100}%"></i><em><span>${label}</span><span>${txt ?? `${Math.max(0, Math.round(v))} / ${max}`}</span></em></div>`;
  // 戰鬥畫面上的小狀態條：圖示代替文字
  const MICO = { hp: 'heart', st: 'sta', sn: 'san' }, MNAME = { hp: '生命', st: '耐力', sn: '理智' };
  const hudMeter = (cls, v, max) =>
    `<div class="meter ${cls}" data-tip="${MNAME[cls]}">${ICONS.img(MICO[cls])}<i style="width:${clamp(v / max, 0, 1) * 100}%"></i><em><span>${MNAME[cls]}</span><span>${Math.max(0, Math.round(v))}<small>/${max}</small></span></em></div>`;
  // 怪物不顯示生命數字：用一句話描述牠的樣子（條還在，但只是模糊的感覺）
  const WOUND = [[0.85, '還很有精神'], [0.6, '身上見血了'], [0.35, '傷得很重'], [0.15, '搖搖欲墜'], [0, '快不行了']];
  const woundWord = (v, max) => (WOUND.find(([r]) => v / max >= r) || WOUND[4])[1];
  const woundMeter = (v, max) => `<div class="meter hp vague" data-tip="<b>傷勢</b>看牠的樣子判斷，沒有確切的數字">${ICONS.img('heart')}<i style="width:${Math.ceil(clamp(v / max, 0, 1) * 5) * 20}%"></i><em><span>${woundWord(v, max)}</span></em></div>`;
  const PART_WORD = r => r > 0.75 ? '完好' : r > 0.45 ? '受傷' : r > 0.2 ? '重傷' : '快斷了';
  const PART_ICON = { head: 'head', torso: 'torso', armR: 'arm', armL: 'arm', legR: 'leg', legL: 'leg' };

  function playerPlate(p) {
    const d = derive(p), m = mods(p);
    const tags = [];
    if (p.bleed) tags.push(['bad', `出血 ${p.bleed}`]);
    if (p.stunned) tags.push(['bad', '暈眩']);
    if (p.hooked) tags.push(['bad', '被鉤住']);
    if (m.grip) tags.push(['bad', m.grip]);
    if (m.downed) tags.push(['bad', '倒地爬行']);
    if (m.tired) tags.push(['st', '疲憊']);
    // 四肢只在受傷時才顯示
    for (const id of ['head', 'armR', 'armL', 'legR', 'legL']) {
      const pt = p.parts[id];
      if (pt.state !== 'ok') tags.push(['bad', `${bare(pt.name)}${pt.state === 'severed' ? '斷' : pt.state === 'fractured' ? '骨折' : '廢'}`]);
      else if (pt.hp < pt.max * 0.5) tags.push(['', `${bare(pt.name)}傷`]);
    }
    return `<div class="top"><b>騎士</b><span data-tip="繃帶">${ICONS.img('bandage', 's')}${p.bandages}</span></div>
      ${hudMeter('hp', p.hp, d.maxHP)}${hudMeter('st', p.sta, d.maxSTA)}
      <div class="tags">${tags.map(([c, t]) => `<span class="tag ${c}">${t}</span>`).join('')}</div>`;
  }

  let partTips = {};
  function partTip(e, p, id, kind) {
    const pt = e.parts[id], gone = pt.state === 'severed', d = derive(e);
    const st = id === 'torso' ? woundWord(e.hp, d.maxHP) : gone ? '已斷' : pt.state === 'broken' ? '已廢' : PART_WORD(pt.hp / pt.max);
    const uses = [...new Set(e.attacks.filter(a => a.part.includes(id)).map(a => a.name))], rip = (e.rip || {})[id];
    return `<b>${esc(bare(pt.name))}　${gone ? '' : hitChance(p, e, kind, id) + '%'}</b>${st}${uses.length ? '・' + esc(uses.join('、')) : ''}${rip && pt.state === 'ok' ? `<br>${esc(rip.note)}` : ''}`;
  }
  function enemyPlate(e, p) {
    const d = derive(e), m = mods(e), kind = power ? 'power' : 'attack';
    const tags = [];
    if (e.bleed) tags.push(['bad', `出血 ${e.bleed}`]);
    if (e.stunned) tags.push(['bad', '暈眩']);
    if (m.downed) tags.push(['bad', '倒地']);
    const threat = combat.threatParts();
    const rows = PARTS.map((pd, i) => {
      const pt = e.parts[pd.id], gone = pt.state === 'severed';
      const armor = e.armor[pd.slot] ? e.armor[pd.slot].name : e.hide ? '厚皮' : '無甲';
      const hp = pd.id === 'torso' ? woundWord(e.hp, d.maxHP) : gone ? '已斷' : pt.state === 'broken' ? '已廢' : PART_WORD(pt.hp / pt.max);
      const w = pd.id === 'torso' ? e.hp / d.maxHP : pt.state === 'ok' ? pt.hp / pt.max : 0;
      const uses = e.attacks.filter(a => a.part.includes(pd.id)).map(a => a.name), rip = (e.rip || {})[pd.id];
      const tip = `<b>${esc(bare(pt.name))}　${gone ? '已斷' : '命中 ' + hitChance(p, e, kind, pd.id) + '%'}</b>${hp}・${esc([armor, ...new Set(uses)].join('・'))}${pt.vital && pd.id === 'head' ? '・致命' : ''}${rip ? `<br>拆法：${esc(rip.note)}` : ''}`;
      const moves = [...new Set(uses)].map(n => `<span class="mv${gone || pt.state === 'broken' ? ' lost' : ''}">${esc(n)}</span>`).join('');
      return `<button class="tgt ${pt.state}${hover === pd.id ? ' hov' : ''}${threat.includes(pd.id) ? ' threat' : ''}" data-tgt="${pd.id}" data-tip="${esc(tip)}" ${gone || combat.over ? 'disabled' : ''}>
        <span class="k">${i + 1}</span>${ICONS.img(PART_ICON[pd.id], 's')}<span class="pn">${esc(bare(pt.name))}${moves}${rip && pt.state === 'ok' ? `<span class="rip ${rip.fx}">${{ rage: '激怒', stun: '摔倒', weak: '弱化', fatal: '致命', bleed: '噴血', spill: '污穢', smoke: '毒煙', none: '無用' }[rip.fx]}</span>` : ''}</span>
        <span class="hc">${gone ? '' : hitChance(p, e, kind, pd.id) + '%'}</span>
        <span class="pb"><i style="width:${Math.ceil(clamp(w, 0, 1) * 4) * 25}%"></i></span></button>`;
    }).join('');
    // 介面精簡：只留名字和一句傷勢；部位資訊改成滑過怪物身上時才出現（partTips）
    partTips = Object.fromEntries(PARTS.map(pd => [pd.id, partTip(e, p, pd.id, kind)]));
    return `<div class="top"><b>${esc(e.name)}</b><span class="wd">${woundWord(e.hp, d.maxHP)}${tags.length ? '・' + tags.map(([, t]) => t).join('・') : ''}</span></div>`;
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
    // 場景下方的字幕：本回合最重要的一兩句
    const now = combat.log.filter(l => l.r === combat.round && l.cls !== 'round' && l.cls !== 'dim');
    const key = now.filter(l => /gore|end/.test(l.cls));
    const cap = (key.length ? key : now).slice(-1);
    if (!$('log').hidden) el.scrollTop = el.scrollHeight;
    $('cap').innerHTML = cap.map(l => `<p class="${l.cls}">${esc(l.t)}</p>`).join('');
  }

  function addBlood() {
    for (const ev of combat.events) {
      if (!['hit', 'severed', 'broken', 'bleed'].includes(ev.kind)) continue;
      const cx = ev.who === 'p' ? ART.STAGE.kx : ART.STAGE.ex, n = ev.kind === 'severed' ? 10 : ev.kind === 'bleed' ? 2 : 4;
      for (let i = 0; i < n; i++) blood.push({ x: Math.round(cx + rnd(-70, 70)), y: Math.round(rnd(296, 330)), r: Math.round(rnd(5, ev.kind === 'severed' ? 34 : 16)), o: rnd(0.5, 0.9).toFixed(2) });
    }
    if (blood.length > 220) blood = blood.slice(-220);
  }

  function renderScene() {
    ART.setSev(Object.fromEntries(Object.values(combat.e.parts).filter(pt => pt.cutT != null).map(pt => [pt.id, pt.cutT])), rest);
    $('scenesvg').innerHTML = (VIEW === 'front' ? ART.sceneFront : ART.scene)(pEq(), combat.monsterId, states(combat.p), states(combat.e), blood, { p: combat.over === 'lose', e: combat.over === 'win' }, wounds, run && run.region, mEq(), (w => w ? 800 * Math.min(1, $('scene').getBoundingClientRect().width / w) : 800)($('stage').getBoundingClientRect().width));
    if (cleaveSnap && $('mo')) $('mo').innerHTML = cleaveSnap; // 被攔腰斬斷：保留兩截躺在地上的樣子
    linkHands($('scenesvg'));
    camSet(camId ? camNow : (camNow = cam0()));
    const p = combat.p;
    $('scene').style.setProperty('--mad', (1 - p.san / p.maxSan).toFixed(2));
    if (hover) document.querySelectorAll(`#mo [data-part="${hover}"]`).forEach(g => g.classList.add('hov'));
    cracks();
    if (combat.e.gutted) guts();
  }
  // 剖腹：軀幹上的裂口，一條條垂下來的腸子
  function guts() {
    const g = document.querySelector('#mob [data-part="torso"] > .sw');
    if (!g || g.querySelector('.guts')) return;
    const bb = g.getBBox(), x = bb.x + bb.width * 0.5, y = bb.y + bb.height * 0.62, P = 3, b = [];
    const C = ['#4a0805', '#8e170c', '#b8361f', '#c87a6a', '#a8504a', '#6a1010'];
    for (let i = -6; i <= 6; i++) for (let j = -1; j <= 1; j++) if (Math.abs(j) + Math.abs(i) / 6 < 1.6) b.push([x + i * P, y + j * P, j ? '#2a0402' : '#5a0a06']);
    for (let k = 0; k < 5; k++) {
      const ox = (k - 2) * 2.2 * P, L = 6 + (k * 7) % 9;
      for (let t = 0; t < L; t++) { const sx = x + ox + Math.round(Math.sin(t * 0.9 + k) * 1.6) * P, sy = y + (t + 1) * P; b.push([sx, sy, C[(t + k) % C.length]], [sx + P, sy, C[(t + k + 2) % C.length]]); if (t % 3 === 0) b.push([sx - P, sy, '#e8b0a0']); }
    }
    g.insertAdjacentHTML('beforeend', `<g class="guts">${PIX.blocks(b)}<rect class="drip" x="${x}" y="${y + 14 * P}" width="${P}" height="${P * 2}" fill="#7d0f0a"/></g>`);
  }

  // 血量不到一半的部位畫上破裂：依部位實際的形狀大小，放在部位中央
  function cracks() {
    for (const who of ['p', 'e']) {
      const f = combat[who], b = document.getElementById(who === 'p' ? 'knb' : 'mob');
      if (!b) continue;
      Object.values(f.parts).forEach((pt, i) => {
        const low = pt.id === 'torso' ? f.hp < derive(f).maxHP * 0.5 : pt.state === 'fractured' || (pt.state === 'ok' && pt.hp < pt.max * 0.5);
        const g = b.querySelector(`[data-part="${pt.id}"] > .sw`);
        if (!low || !g || g.querySelector('.crk') || g.dataset.notched) return;
        if (who === 'e' && (cuts[pt.id] || []).length) return; // 有刀痕的部位：皮已經被剖開，不再換成破口圖
        if (who === 'p' || ART.isPixel(combat.monsterId)) { // 像素角色：重畫成有破口的像素圖
          g.innerHTML = (who === 'p' ? ART.knightPartSvg(pEq(), pt.id, true) : ART.partSvg(combat.monsterId, pt.id, true, mEq())) + (wounds[who][pt.id] || []).map(ART.wound).join('');
          g.dataset.notched = '1';
          return;
        }
        const bite = g.parentNode.dataset.bite;
        if (pt.id === 'head' && bite) { // 頭：真的缺一塊
          g.innerHTML = ART.notch(g.innerHTML, bite.split(',').map(Number), who + pt.id);
          g.dataset.notched = '1';
          return;
        }
        const bb = g.getBBox(), head = pt.id === 'head';
        const s = clamp(Math.min(bb.width, bb.height) * (head ? 0.9 : 0.75), 10, head ? 30 : 34);
        const cx = bb.x + bb.width * (head ? 0.42 : 0.5), cy = bb.y + bb.height * (head ? 0.38 : 0.45);
        g.insertAdjacentHTML('beforeend', ART.crack({ x: cx.toFixed(1), y: cy.toFixed(1), s, seed: i + 3, head }));
      });
    }
  }

  function playEvents() {
    const pops = document.querySelector('#pops');
    const sum = w => combat.events.filter(ev => ev.who === w).reduce((t, ev) => t + (ev.n || 0), 0);
    if (pops) [['p', ART.STAGE.kx]].forEach(([w, x]) => {
      const n = sum(w);
      if (n > 0) pops.insertAdjacentHTML('beforeend', `<text class="pop" x="${x}" y="110" text-anchor="middle" fill="${w === 'p' ? '#e0483c' : '#efe6d2'}" stroke="#000" stroke-width="5" paint-order="stroke">-${n}</text>`);
    });
    combat.events = [];
  }

  function renderFight() {
    const p = combat.p, e = combat.e;
    addBlood();
    renderScene();
    if (combat.grab && VIEW !== 'front') { hold = holdPose(combat.grab.part); applyHold(hold, 1); } else hold = null;
    momentPose(combat.moment);
    $('pp').innerHTML = playerPlate(p);
    $('pe').innerHTML = enemyPlate(e, p);
    document.querySelectorAll('#mo .threat').forEach(g => g.classList.remove('threat'));
    const mo = $('mo'), hr = e.hp / derive(e).maxHP; // 傷越重，喘得越厲害、站不穩
    if (mo) { mo.classList.toggle('w2', hr < 0.6 && hr >= 0.3 && e.hp > 0); mo.classList.toggle('w3', hr < 0.3 && e.hp > 0); }
    // 紅光提示已取消（舊系統）
    document.querySelectorAll('#mo [data-part]').forEach(g => { delete g.dataset.tip; }); // 滑過部位的說明已取消（舊系統）
    renderLog();
    const ib = (icon, attrs, tip, k, c = '', label = '') =>
      `<button class="ib${label ? ' wide' : ''}" ${attrs} data-tip="${esc(tip)}" aria-label="${esc(tip.replace(/<[^>]+>/g, ' '))}">${k ? `<span class="k">${k}</span>` : ''}${ICONS.img(icon)}${label ? `<small>${esc(label)}</small>` : (m => m ? `<span class="lb">${m[1]}</span>` : '')(tip.match(/<b>(.*?)<\/b>/))}${c !== '' ? `<span class="c">${c}</span>` : ''}</button>`;
    const tipOf = o => `<b>${esc(o.label)}</b>${esc(o.note)}`;
    $('intent').innerHTML = ''; $('intent').className = '';
    if (combat.over) {
      const win = combat.over === 'win';
      if (!combat._sfxEnd) { combat._sfxEnd = 1; setTimeout(() => win ? SFX.bell() : SFX.death(), 600); }
      const go = win ? (combat.node.type === 'boss' ? '走出地牢' : '搜刮戰利品') : '眼前一黑……';
      $('controls').innerHTML = `<div class="endmsg" style="color:${win ? '#f0e4cc' : '#e0483c'}">${win ? '你活了下來' : '你死了'}</div>
        <div class="bar"><button class="ib wide" id="onward" data-tip="${go}">${ICONS.img(win ? (combat.node.type === 'boss' ? 'door' : 'chest') : 'dead')}<small>${go}</small></button></div>`;
      playEvents();
      return;
    }
    const MICON = { push: 'push', knee: 'knee', slip: 'slip', butt: 'butt', finish: 'finish', stomp: 'stomp', breathe: 'breathe', cut: 'cut', pommel: 'pommel', throw: 'throw',
      behead: 'behead', crush: 'crush', impale: 'finish', neck: 'neck', bleed: 'drop', loot: 'coin', pray: 'church', fists: 'butt', limb: 'bone', dismember: 'cut' };
    if (combat.moment) {
      const M = { bind: '刀劍相抵！', down: '牠倒下了！', execute: combat.moment.kneel ? '處決：牠跪在你面前，你要怎麼結束牠？' : '處決：牠的雙腿都沒了，你要怎麼結束牠？' }[combat.moment.type];
      if (combat.moment.type === 'execute') {
        $('controls').innerHTML = `<div class="banner">處決：點手腳砍斷・身體剖腹・頭斬首</div>`;
        playEvents();
        return;
      }
      $('controls').innerHTML = `<div class="banner">${M}</div>
        <div class="bar">${combat.momentOptions().map((o, i) => ib(MICON[o.id] || 'attack', `data-moment="${o.id}"`, tipOf(o), i + 1, '', o.label)).join('')}</div>`;
      playEvents();
      return;
    }
    if (combat.grab) {
      $('controls').innerHTML = `<div class="banner">擒拿！抓住了${esc(bare(e.parts[combat.grab.part].name))}</div>
        <div class="bar">${combat.grabOptions().map((o, i) => ib(MICON[o.id] || 'attack', `data-grab="${o.id}"`, tipOf(o), i + 1, '', o.label)).join('')}</div>`;
      playEvents();
      return;
    }
    const c1 = attackCost(p, 'attack'), c2 = attackCost(p, 'power');
    const it = combat.intentInfo();
    if (it.kind === 'power' && combat._sfxChg !== combat.round) { combat._sfxChg = combat.round; setTimeout(SFX.charge, 300); }
    const ITI = { atk: 'claw', power: 'warn', calm: 'calm', stun: 'stun' };
    $('intent').className = it.kind;
    $('intent').dataset.tip = `<b>${esc(it.title)}</b>${esc(it.hint || '')}`;
    $('intent').innerHTML = `${ICONS.img(ITI[it.kind] || 'claw', 'm')}<span>${esc(it.title.replace(e.name, '牠'))}</span>`;
    const block = mods(p).canBlock;
    $('controls').innerHTML = `<div class="bar">
      <button class="ib" data-atk="1" data-tip="<b>攻擊</b>耗耐力 ${Math.round(c1)}${p.sta < c1 ? '・力竭' : ''}。按一下舉起武器，再按住滑鼠在怪物身上揮砍：劃到哪就砍哪，劃得越快越重（A／空白鍵）" aria-label="攻擊">${ICONS.img('attack')}<span class="lb">攻擊</span><span class="c">${Math.round(c1)}</span></button>
      ${ib('evade', 'data-act="evade"', '<b>閃身</b>閃避 +35，讓牠的蓄力整個落空', 'E')}
      ${ib('rest', 'data-act="rest"', '<b>喘息</b>回復耐力', 'R')}
      ${ib('bandage', `data-act="bandage" ${!p.bandages || !p.bleed ? 'disabled' : ''}`, `<b>包紮</b>${p.bleed ? '止血' : '沒有流血'}・剩 ${p.bandages} 捲`, 'B', p.bandages)}
    </div>`;
    playEvents();
  }

  // ---------- 動畫：揮砍、衝刺、血液噴濺 ----------

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const NS = 'http://www.w3.org/2000/svg';
  const tween = (ms, fn) => new Promise(res => {
    const t0 = performance.now();
    const step = t => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); fn(k); k < 1 ? requestAnimationFrame(step) : res(); };
    requestAnimationFrame(step);
  });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const easeOut = k => 1 - (1 - k) ** 3, easeIn = k => k * k, lerp = (a, b, k) => a + (b - a) * k;
  const bodyOf = who => document.getElementById(who === 'p' ? 'knb' : 'mob');

  // 部位中心在特效層（#fx）上的座標
  function spot(who, part) {
    const b = bodyOf(who), fx = $('fx');
    const el = b && (b.querySelector(`[data-part="${part}"]`) || b.querySelector('[data-part="torso"]'));
    if (!el) return { x: who === 'p' ? ART.STAGE.kx : ART.STAGE.ex, y: 220 };
    const bb = el.getBBox();
    let pt = fx.createSVGPoint(); pt.x = bb.x + bb.width / 2; pt.y = bb.y + bb.height / 2;
    pt = pt.matrixTransform(fx.getScreenCTM().inverse().multiply(el.getScreenCTM()));
    return { x: pt.x, y: pt.y };
  }

  const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); $('fx').appendChild(e); return e; };
  const setA = (e, attrs) => { for (const k in attrs) e.setAttribute(k, attrs[k]); };

  // 地上的血：正面視角落在怪物站的地面（遠近不同），側面落在地板線
  const floorY = y => VIEW === 'front' ? Math.max(y + 20, (ART.STAGE.front.gy || 264) + rnd(-6, 16)) : rnd(298, 312);
  // 血滴落地：在場景的血泊層留下一灘（記進 blood，重畫場景後還在）
  function splat(x, y, r) {
    const b = { fx: 1, x: Math.round(x), y: Math.round(y), r: +r.toFixed(1), o: rnd(0.6, 0.95).toFixed(2) };
    blood.push(b); if (blood.length > 220) blood.splice(0, blood.length - 220);
    const g = document.getElementById('pools');
    if (g) { const e = document.createElementNS(NS, 'ellipse'); setA(e, { cx: b.x, cy: b.y, rx: b.r, ry: (b.r * 0.3).toFixed(1), fill: '#5a0a06', opacity: b.o }); g.appendChild(e); }
  }
  function spray({ x, y }, dir, n, big, slash = true) {
    // 刀光
    if (slash) {
    const arc = mk('path', { d: `M${x - 34 * dir} ${y - 40}Q${x + 10 * dir} ${y - 10} ${x + 30 * dir} ${y + 36}`, fill: 'none', stroke: '#fff6e0', 'stroke-linecap': 'round' });
    tween(220, k => setA(arc, { 'stroke-width': (1 - k) * 7, opacity: 1 - k })).then(() => arc.remove());
    }
    // 血霧：一大團往外炸開
    const mist = mk('ellipse', { fill: '#9a1008', style: 'filter:blur(7px)' });
    tween(460, k => setA(mist, { cx: x + dir * 20 * k, cy: y - 6 * k, rx: 8 + (big ? 52 : 34) * k, ry: 6 + (big ? 30 : 18) * k, opacity: 0.7 * (1 - k) })).then(() => mist.remove());
    // 血滴：拉成一條條的血線，帶重力飛出去，落地變成血泊
    const N = Math.round(n * 1.8);
    for (let i = 0; i < N; i++) {
      const sz = rnd(2, big ? 7 : 5), c = mk('line', { stroke: ['#8a0e08', '#b0160c', '#5a0704', '#c41e10'][i % 4], 'stroke-width': sz.toFixed(1), 'stroke-linecap': 'round' });
      const vx = dir * rnd(0.6, big ? 9 : 6) + rnd(-2.5, 2.5), vy = rnd(big ? -11 : -7, -0.5), life = rnd(500, 1000), fl = floorY(y);
      let landed = false;
      tween(life, k => {
        const t = k * life / 16, X = x + vx * t, Y = y + vy * t + 0.35 * t * t;
        if (Y >= fl) { if (!landed) { landed = true; if (i % 2 === 0) splat(X, fl, sz * rnd(1.4, 3.2)); c.remove(); } return; }
        const vy2 = vy + 0.7 * t; // 沿速度方向拉長
        setA(c, { x1: X.toFixed(1), y1: Y.toFixed(1), x2: (X - vx * 1.4).toFixed(1), y2: (Y - vy2 * 1.4).toFixed(1) });
      }).then(() => c.remove());
    }
  }
  // 血噴到鏡頭上：一塊塊血漬貼在畫面上，慢慢往下流、變淡
  function lensBlood(n, heavy) {
    const L = $('lens');
    if (!L) return;
    for (let i = 0; i < n; i++) {
      const d = document.createElement('i'), sz = Math.round(rnd(heavy ? 40 : 24, heavy ? 150 : 90));
      const x = rnd(4, 92), y = rnd(4, 70);
      const spots = Array.from({ length: 5 + (Math.random() * 6 | 0) }, (_, k) => { const r = k ? rnd(3, 13) : rnd(26, 34), a = rnd(0, 6.3), dd = k ? rnd(26, 50) : 0;
        return `radial-gradient(circle at ${(50 + Math.cos(a) * dd).toFixed(0)}% ${(50 + Math.sin(a) * dd).toFixed(0)}%,rgba(${k ? 120 : 140},${k ? 6 : 12},4,.92) ${r.toFixed(0)}%,rgba(80,3,2,.5) ${(r + 3).toFixed(0)}%,transparent ${(r + 5).toFixed(0)}%)`; }).join(',');
      d.style.cssText = `left:${x}%;top:${y}%;width:${sz}px;height:${sz}px;background:${spots};--run:${Math.round(rnd(30, 140))}px;--life:${rnd(2.8, 4.6).toFixed(1)}s`;
      L.appendChild(d);
      setTimeout(() => d.remove(), 5000);
    }
    while (L.children.length > 40) L.firstChild.remove();
  }

  function sparks({ x, y }, dir) {
    for (let i = 0; i < 10; i++) {
      const l = mk('line', { stroke: '#ffd890', 'stroke-width': 1.6 }), a = rnd(-1.2, 1.2) + (dir > 0 ? Math.PI : 0), v = rnd(4, 9);
      tween(260, k => { const d = v * k * 6; setA(l, { x1: x + Math.cos(a) * d, y1: y + Math.sin(a) * d, x2: x + Math.cos(a) * (d + 6), y2: y + Math.sin(a) * (d + 6), opacity: 1 - k }); }).then(() => l.remove());
    }
  }

  // ---------- 鏡頭 ----------
  // 平常稍微拉近、對準兩人中間；斷肢、暴擊、護甲碎裂時快速推近到被砍的地方，停一下再拉回來
  // 寬螢幕才拉近；窄螢幕本來就裁掉兩邊，再拉近會把人切出去
  const cam0 = () => { const r = $('scene')?.getBoundingClientRect(); return { x: 400, y: 215, z: r && r.height ? clamp((r.width / r.height) / 2.1, 1, 1.18) : 1 }; };
  let camNow = { x: 400, y: 215, z: 1 }, camId = 0;
  function camSet(c) {
    const el = $('cam'), sc = $('scene');
    if (!el || !sc) return;
    camNow = c;
    el.style.transform = 'none';
    const m = $('fx').getScreenCTM(), r = el.getBoundingClientRect();
    const px = m.a * c.x + m.e - r.left, py = m.d * c.y + m.f - r.top; // 這一點在鏡頭層裡的像素位置
    let tx = r.width / 2 - c.z * px, ty = r.height * 0.55 - c.z * py;
    tx = clamp(tx, r.width * (1 - c.z), 0); ty = clamp(ty, r.height * (1 - c.z), 0); // 不露出場景外面
    el.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${c.z.toFixed(3)})`;
  }
  async function camTo(c, ms) {
    const id = ++camId, a = { ...camNow };
    if (still.matches || !ms) return camSet(c);
    await tween(ms, k => { if (id === camId) { const e = easeOut(k); camSet({ x: lerp(a.x, c.x, e), y: lerp(a.y, c.y, e), z: lerp(a.z, c.z, e) }); } });
  }
  // 不做停頓的動作（擒拿等）直接結算命中
  const now = r => (r && r.go ? r.go() : r) || {};
  // 打在護甲上：火花、刮痕；凹陷時多一道深痕；碎裂時鐵片飛散、整片從身上消失
  function armorFx(who, a, at, dir, power) {
    sparks(at, dir);
    if (a.broke) {
      SFX.clang(); SFX.crack(); sparks(at, dir); sparks(at, -dir);
      popText(who, '護甲碎裂！', '#e8e2d4', a.part, true);
      for (let i = 0; i < 9; i++) { // 鐵片
        const sz = Math.round(rnd(3, 7)), r = mk('rect', { width: sz, height: Math.round(sz * rnd(0.5, 1.2)), fill: pick(['#6d7882', '#4b545c', '#97a2ab', '#30363c']) });
        const vx = dir * rnd(1, 6) + rnd(-2, 2), vy = rnd(-8, -2), life = rnd(600, 1000), floor = rnd(298, 314);
        tween(life, k => { const t = k * life / 16; setA(r, { x: Math.round(at.x + vx * t), y: Math.round(Math.min(at.y + vy * t + 0.4 * t * t, floor)), opacity: k < 0.85 ? 1 : (1 - k) / 0.15 }); }).then(() => r.remove());
      }
      setTimeout(renderScene, 60);
      return;
    }
    if (a.dent) popText(who, '凹陷', '#c9d4dc', a.part);
    addDent(who, a.part, at, power || a.dent);
  }
  function addDent(who, part, at, deep) {
    const b = bodyOf(who), g = b && b.querySelector(`[data-part="${part}"] > .sw`);
    if (!g || combat[who].parts[part]?.state === 'severed') return;
    let q = $('fx').createSVGPoint(); q.x = at.x + rnd(-8, 8); q.y = at.y + rnd(-10, 10);
    q = q.matrixTransform(g.getScreenCTM().inverse().multiply($('fx').getScreenCTM()));
    const d = { x: Math.round(q.x), y: Math.round(q.y), r: Math.round(rnd(-60, 60)), s: Math.round(rnd(5, 9) * (deep ? 1.4 : 1)), metal: 1 };
    const list = (wounds[who][part] ||= []);
    list.push(d); if (list.length > 8) list.shift();
    g.insertAdjacentHTML('beforeend', ART.wound(d));
  }

  // 命中的共同流程：打擊停頓（定格、閃白）→ 結算 → 震動
  async function landHit(impact) {
    let res = impact() || {};
    if (res.stop && !still.matches) {
      const tg = res.flash && bodyOf(res.flash.who)?.querySelector(`[data-part="${res.flash.part}"]`);
      if (tg) tg.style.filter = res.flash.metal ? 'brightness(2.2) saturate(.3)' : 'brightness(1.8) sepia(1) saturate(7) hue-rotate(-45deg)';
      await wait(res.stop);
      if (tg) tg.style.filter = '';
    }
    const fl = res.flash;
    if (res.go) res = res.go() || {};
    if (fl && !res.flash) res.flash = fl;
    const sc = $('scene'); sc.classList.remove('jolt', 'big'); void sc.offsetWidth; sc.classList.add('jolt'); if (res.big) sc.classList.add('big');
    // 怪物吃到刀：整隻往後縮一下；重擊或斷肢是往後踉蹌，再加一下閃白
    if (res.flash && res.flash.who === 'e' && $('mob')) {
      const m = $('mob'), c = res.big ? 'reel' : 'flinch';
      m.classList.remove('flinch', 'reel'); void m.getBBox; requestAnimationFrame(() => m.classList.add(c));
      setTimeout(() => m.classList.remove(c), res.big ? 620 : 300);
      if (res.big) { sc.classList.remove('wflash'); void sc.offsetWidth; sc.classList.add('wflash'); }
      if (res.big) setTimeout(clutch, 420);
    }
    return res;
  }
  // 手臂剛被砍斷：另一隻手摀住斷口、臉痛到扭曲，過一會兒才放開（每條斷臂只演一次）
  // 測試用：tools 可以直接摸到戰鬥狀態與幾個畫面函式
  window._dbg = { get combat() { return combat; }, get run() { return run; }, get cuts() { return cuts; }, get pend() { return pendingCut; }, clutch: () => clutch(), render: () => renderScene() };
  async function clutch() {
    if (!combat || combat.over || VIEW !== 'front') return;
    const P = combat.e.parts, cut = ['armR', 'armL'].find(a => P[a] && P[a].state === 'severed' && !(combat._clutch || {})[a]);
    const other = cut === 'armR' ? 'armL' : 'armR';
    if (!cut || !P[other] || P[other].state !== 'ok') return;
    (combat._clutch ||= {})[cut] = 1;
    const mob = $('mob'), g = mob && mob.querySelector(`[data-part="${other}"]`), sw = g && g.querySelector(':scope > .sw'), ct = mob && mob.querySelector(`[data-part="${cut}"]`);
    if (!sw || !ct) return;
    // 手往斷口那邊收：轉到手掌大約落在斷口上
    const px = +g.dataset.px, py = +g.dataset.py, tx = +ct.dataset.px, ty = +ct.dataset.py;
    const ang = (Math.atan2(ty + 10 - py, tx - px) * 180 / Math.PI) - 90, a0 = 0, a1 = Math.max(-150, Math.min(150, ang > 180 ? ang - 360 : ang < -180 ? ang + 360 : ang));
    mob.classList.add('clutch');
    const set = a => sw.isConnected && sw.setAttribute('transform', `rotate(${a.toFixed(1)} ${px} ${py})`);
    await tween(220, k => set(a0 + (a1 - a0) * (1 - (1 - k) * (1 - k))));
    for (let i = 0; i < 6 && sw.isConnected; i++) { await wait(170); set(a1 + (i % 2 ? 3 : -3)); }   // 抖著按住
    await tween(380, k => set(a1 * (1 - k)));
    if (sw.isConnected) sw.removeAttribute('transform');
    mob.classList.remove('clutch');
  }
  // 正面視角的出手：不只是手在動，整個上半身跟著出力
  // 騎士：沉肩扭腰把武器拉到右上後方（另一隻手往前平衡）→ 蹬地往前壓進畫面深處、腰甩回來、武器斜劈下去
  // 怪物：上身後仰、高舉攻擊的手（另一隻手往後甩）→ 整個撲向鏡頭、上身前壓、手掄下來
  // 角色姿勢工具（frontSwing 與劃砍的舉劍／跟手共用）：pose(q) 一次設定位移、縮放、扭腰、上身、頭、雙手、雙腿
  function poser(who, limb = 'armR') {
    const b = bodyOf(who);
    if (!b) return null;
    const get = n => { const g = b.querySelector(`[data-part="${n}"]`); return g && { g, sw: g.querySelector(':scope > .sw'), px: +g.dataset.px, py: +g.dataset.py }; };
    const P = Object.fromEntries(['torso', 'head', 'armL', 'armR', 'legL', 'legR'].map(n => [n, get(n)]));
    const st = combat[who].parts, usable = n => P[n] && st[n] && st[n].state === 'ok';
    // 怪物：用實際出招的那隻手；用頭（咬、頭槌）或腳（踢、踩）出招時，兩隻手都不揮
    // 斷掉或打殘的手垂著不動（不揮、也不跟著擺）
    const arm = who === 'p' ? 'armR' : /^arm/.test(limb) ? limb : null;
    const main = arm || 'armR', off = main === 'armR' ? 'armL' : 'armR', sg = main === 'armR' ? 1 : -1;
    const swingMain = who === 'p' || (arm && usable(arm)), swingOff = who === 'p' || usable(off);
    const head = who !== 'p' && limb === 'head', kick = who !== 'p' && /^leg/.test(limb);
    const hipY = P.legR ? P.legR.py : who === 'p' ? -70 : -100;
    const R = (a, p) => p ? `rotate(${a.toFixed(2)} ${p.px} ${p.py})` : '';
    const twoH = who === 'p' && (WEAPONS[drawEq(gear).weapon] || {}).hands === 2;
    // x、y 位移、z 縮放（往畫面深處 < 1、撲向鏡頭 > 1）、lean 上身轉、tw 扭腰（肩寬壓扁）、sy 上身伸縮、nod 頭、arm 主手、off 另一手、leg 膝蓋
    const pose = q => {
      b.setAttribute('transform', `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) scale(${q.z.toFixed(3)})`);
      const L = `rotate(${q.lean.toFixed(2)} 0 ${hipY}) translate(0 ${hipY}) scale(${(1 + q.tw).toFixed(3)} ${(1 + q.sy).toFixed(3)}) translate(0 ${-hipY})`;
      if (P.torso) P.torso.sw.setAttribute('transform', L);
      if (P.head) P.head.sw.setAttribute('transform', `${L} ${R(q.nod, P.head)}`);
      if (P[main]) P[main].sw.setAttribute('transform', `${L} ${swingMain ? R(q.arm, P[main]) : ''}`);
      if (P[off]) P[off].sw.setAttribute('transform', `${L} ${swingOff ? R(q.off, P[off]) : ''}`);
      const kl = kick && usable(limb) ? limb : null; // 踢：出招的那條腿往前踢
      if (P.legR) P.legR.sw.setAttribute('transform', R(kl === 'legR' ? q.kick : q.leg, P.legR));
      if (P.legL) P.legL.sw.setAttribute('transform', R(kl === 'legL' ? -q.kick : -q.leg * 0.7, P.legL));
    };
    const Z = { x: 0, y: 0, z: 1, lean: 0, tw: 0, sy: 0, nod: 0, arm: 0, off: 0, leg: 0, kick: 0 };
    const mix = (A, B, k) => Object.fromEntries(Object.keys(A).map(n => [n, lerp(A[n], B[n], k)]));
    return { b, P, pose, Z, mix, twoH, sg, kick };
  }

  async function frontSwing(who, power, impact, target, limb = 'armR') {
    const b = bodyOf(who);
    if (!b) return now(impact());
    const PS = poser(who, limb), { P, pose, Z, mix, twoH } = PS;
    const { sg, kick } = PS, head = who !== 'p' && limb === 'head', st = combat[who].parts;
    const quick = who === 'p' && dragPose; // 劃砍：玩家已經自己揮了，從拖到的姿勢直接劈進去
    let A1, A2;
    if (who === 'p') {
      // 蓄力：重心後移下沉、上身往左轉（肩膀被壓窄）、頭跟著轉、武器高舉到右後方
      A1 = { x: -22, y: 12, z: 1.02, lean: power ? -7 : -5, tw: power ? -0.16 : -0.11, sy: -0.03, nod: power ? -7 : -4, arm: power ? -82 : -62, off: twoH ? (power ? -70 : -52) : 24, leg: 0 };
      // 劈下：蹬地往前衝進畫面（變小、往上）、腰甩過來、上身前壓，武器從左上斜劈到右前方的怪物身上
      // （角度不能超過水平太多，不然劍會整把蓋在自己背上）
      A2 = { x: power ? 72 : 58, y: power ? -42 : -32, z: power ? 0.87 : 0.9, lean: power ? 9 : 7, tw: 0.07, sy: 0.02, nod: power ? 8 : 6, arm: power ? 24 : 16, off: twoH ? (power ? 20 : 14) : -30, leg: 0 };
    } else {
      const front = FRONT.has(combat.monsterId);
      const up = front ? 100 : -60, hit = front ? -35 : 85;
      // 蓄力：上身後仰往出手那側轉、胸口撐開、頭往後甩、手高舉、另一手往後拉
      A1 = { x: 0, y: -6, z: 0.96, lean: -sg * (power ? 9 : 6), tw: 0.05, sy: 0.05, nod: power ? -14 : -9, arm: up * sg, off: -sg * 30, leg: 6, kick: -25 };
      // 撲擊：整個撲向鏡頭往下壓、上身往另一側甩過去、頭壓低、手掄下來
      A2 = { x: front ? sg * 14 : 90, y: front ? 40 : 10, z: front ? (power ? 1.36 : 1.28) : 1.15, lean: sg * (power ? 14 : 10), tw: -0.05, sy: -0.06, nod: power ? 18 : 12, arm: hit * sg, off: sg * 40, leg: -10, kick: 55 };
      // 咬／頭槌：手收在身邊，頭往後仰再整個往前撞；踢：上身後仰、腿踢出去
      if (head) { A1 = { ...A1, arm: 0, off: 0, nod: -24, sy: 0.07 }; A2 = { ...A2, arm: 0, off: 0, nod: 30, z: A2.z + 0.06 }; }
      if (kick) { A1 = { ...A1, arm: -sg * 20, off: sg * 20, lean: -A1.lean }; A2 = { ...A2, arm: sg * 25, off: -sg * 25, lean: -sg * 6, y: 20 }; }
    }
    // 插畫怪物：手腳都還在時，出手換成整張「出手」圖，只做全身的位移縮放（不轉動被切開的手臂）
    const pic = who !== 'p' && FRONT_MON[combat.monsterId] && FRONT_MON[combat.monsterId]();
    const swap = pic && pic.picture && pic.attack && !Object.values(st).some(p => p.state === 'severed' || p.state === 'crushed') ? $('mob') : null;
    const keep = swap && swap.innerHTML;
    if (swap) {
      for (const A of [A1, A2]) Object.assign(A, { arm: 0, off: 0, nod: 0, lean: A.lean * 0.4, kick: 0, leg: 0 });
      swap.innerHTML = pic.attack;
    }
    // 蓄力用 easeOut（慢慢拉滿）→ 停頓 → 出手用加速（越來越快）→ 打中後頓住 → 慢慢收回
    if (quick) { A1 = { ...A1, ...dragPose }; dragPose = null; }
    else {
      await tween(who === 'p' ? (power ? 360 : 240) : (power ? 620 : 460), k => pose(mix(Z, A1, easeOut(k))));
      await wait(who === 'p' ? (power ? 110 : 40) : (power ? 260 : 180));
    }
    SFX.swing(power);
    await tween(quick ? 60 : power ? 130 : 105, k => pose(mix(A1, A2, k * k)));
    let res;
    if (who === 'p' && !quick) {
      const at = target ? target() : spot('e', 'torso');
      const L = power ? 130 : 100, arc = mk('path', { d: `M${at.x + L * .55} ${at.y - L}Q${at.x - 24} ${at.y - 18} ${at.x - L * .5} ${at.y + L * .75}`, fill: 'none', stroke: '#fff6e0', 'stroke-linecap': 'round' });
      tween(260, k => setA(arc, { 'stroke-width': (1 - k) * (power ? 16 : 11), opacity: 1 - k })).then(() => arc.remove());
    }
    res = await landHit(impact);
    if (res.yank) res.yank();
    // 打中之後順勢多送一點（跟進），再收回
    const A3 = { ...A2, arm: A2.arm + (who === 'p' ? 46 : -10 * sg), off: A2.off + (who === 'p' && twoH ? 46 : 0), lean: A2.lean * 1.25 }; // 砍進去之後刃繼續往右下帶
    await tween(power ? 140 : 100, k => pose(mix(A2, A3, easeOut(k))));
    if (res.after) res.after();
    if (swap && $('mob') === swap && !combat.over) swap.innerHTML = keep;
    if (bodyOf(who) === b) await tween(who === 'p' ? 360 : 400, k => pose(mix(A3, Z, easeOut(k))));
    if (bodyOf(who) === b) { b.removeAttribute('transform'); Object.values(P).forEach(p => p && p.sw.removeAttribute('transform')); }
  }

  // 一次揮砍：沉身蓄力（上身後仰扭轉、武器拉到身後）→ 踏步衝刺、上身前壓、武器劈下 → 命中頓格 → 收招
  async function swing(who, power, impact, target) {
    if (VIEW === 'front') return frontSwing(who, power, impact, target);
    const b = bodyOf(who);
    if (!b) return now(impact());
    const part = id => { const g = b.querySelector(`[data-part="${id}"]`); return g && { sw: g.querySelector(':scope > .sw'), px: +g.dataset.px, py: +g.dataset.py }; };
    const arm = part('armR'), off = part('armL'), legF = part('legR'), legB = part('legL');
    const hipY = legF ? legF.py : -90;
    const torso = part('torso'), head = part('head');
    const rot = (a, x, y) => `rotate(${a.toFixed(2)} ${x} ${y})`;
    // pose: x 位移、y 下沉、lean 上身前後傾、arm 武器手角度、step 前腿跨步、guard 盾手收放
    const pose = ({ x, y, lean, arm: a, step, guard, twist = 0, nod = 0 }) => {
      b.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      // 扭腰：上半身以髖為軸前後傾，再左右壓扁/撐開，模擬肩膀轉開與轉回
      const L = `${rot(lean, 0, hipY)} translate(0 ${hipY}) scale(${(1 + twist).toFixed(3)} 1) translate(0 ${-hipY})`;
      if (torso) torso.sw.setAttribute('transform', L);
      if (head) head.sw.setAttribute('transform', `${L} ${rot(nod, head.px, head.py)}`);
      if (arm) arm.sw.setAttribute('transform', `${L} ${rot(a, arm.px, arm.py)}`);
      if (off) off.sw.setAttribute('transform', `${L} ${rot(guard, off.px, off.py)}`);
      if (legF) legF.sw.setAttribute('transform', rot(-step, legF.px, legF.py));
      if (legB) legB.sw.setAttribute('transform', rot(step * 0.6, legB.px, legB.py));
    };
    const P0 = { x: 0, y: 0, lean: 0, arm: 0, step: 0, guard: 0, twist: 0, nod: 0 };
    // 騎士平時劍平舉胸前：蓄力時高舉過頭，劈下時砍到前下方；怪物維持原本的掄臂
    const g = arm && b.querySelector('[data-part="armR"]').dataset.guard;
    const up = g ? (power ? -132 : -118) : (power ? -75 : -55), down = g ? (power ? 42 : 34) : (power ? 95 : 80);
    const wpn = who === 'p' && gear && WEAPONS[drawEq(gear).weapon], thrust = !!(wpn && wpn.thrust);
    const P1 = { x: -22, y: 6, lean: power ? -20 : -14, arm: up, step: 4, guard: 26, twist: power ? -0.16 : -0.11, nod: power ? -16 : -10 };     // 蓄力
    const P2 = { x: power ? 92 : 74, y: 8, lean: power ? 30 : 22, arm: down, step: 26, guard: -30, twist: power ? 0.08 : 0.05, nod: power ? 22 : 16 }; // 劈下
    if (thrust) Object.assign(P2, { lean: power ? 16 : 10, step: power ? 34 : 28, twist: 0.12, nod: 6 });
    const mix = (A, B, k) => Object.fromEntries(Object.keys(A).map(n => [n, lerp(A[n], B[n], k)]));
    // 先把劈下姿勢擺在原地量一次：刃上經過目標高度的那一點，要衝多遠才會正好砍在目標上
    // 依目標部位決定這一刀的軌跡：先在原地試擺各種收刀角度，
    // 挑刃身（約 85% 處）剛好落在目標高度的那個角度，再算要衝多遠
    if (target) {
      const fx = $('fx'), toFx = el => fx.getScreenCTM().inverse().multiply(el.getScreenCTM());
      const tipEl = b.querySelector('[data-part="armR"] .tip'), hiltEl = b.querySelector('[data-part="armR"] .hilt');
      const at = target();
      if (tipEl && hiltEl && at) {
        const pt = el => { const q = fx.createSVGPoint(); q.x = +el.getAttribute('cx'); q.y = +el.getAttribute('cy'); return q.matrixTransform(toFx(el)); };
        const M = toFx(b.parentNode), fwd = Math.sign(M.a);
        const hip = (() => { const q = fx.createSVGPoint(); q.x = 0; q.y = hipY; return q.matrixTransform(M); })();
        if (at.y > hip.y - 10) { P2.lean += 10; P2.y += 14; P2.step += 8; } // 砍腿：壓低身體
        let best = null;
        for (let a = -50; a <= 160; a += 5) {
          pose({ ...P2, x: 0, arm: a });
          const T = pt(tipEl), H = pt(hiltEl);
          if ((T.x - H.x) * fwd < -4) continue; // 刃要朝前
          // 突刺：柄要接近水平（上下 40° 內），用槍尖對準目標；劈砍：刃身 85% 處落在目標高度
          if (thrust && Math.abs(Math.atan2(H.y - T.y, (T.x - H.x) * fwd)) > 0.7) continue;
          const y85 = H.y + (T.y - H.y) * (thrust ? 1 : 0.85), score = Math.abs(y85 - at.y);
          if (!best || score < best.score) best = { a, score, T, H };
        }
        if (best) {
          P2.arm = best.a;
          P1.arm = best.a - (power ? 200 : 175); // 從背後右上方拉滿，斜劈到前下方 // 蓄力：從反方向拉滿，揮出完整的弧
          // 長矛類：不劈，雙手把柄往後收到腰側，再整個人往前送出去刺
          if (thrust) Object.assign(P1, { x: power ? -40 : -30, lean: power ? -10 : -6, arm: best.a + (power ? 16 : 12), twist: 0.02, nod: -4 });
          const { T, H } = best;
          const t = thrust ? 1 : clamp(Math.abs(T.y - H.y) < 1 ? 0.85 : (at.y - H.y) / (T.y - H.y), 0.45, 1);
          const hitX = H.x + (T.x - H.x) * t;
          // 最多衝到對手身前，不會穿過去
          const other = bodyOf(who === 'p' ? 'e' : 'p');
          const gap = other ? Math.abs(toFx(other.parentNode).e - M.e) / Math.abs(M.a) : 300;
          P2.x = clamp((at.x - hitX) / M.a, 10, Math.max(20, gap - 70));
        }
      }
      pose(P0);
    }
    await tween(power ? 380 : 240, k => pose(mix(P0, P1, easeOut(k))));
    await wait(power ? 90 : 40);
    // 刀光殘影：記下每一格刃尖與刃身的位置，畫成漫畫式的白色弧形
    const tipEl = b.querySelector('[data-part="armR"] .tip'), hiltEl = b.querySelector('[data-part="armR"] .hilt');
    const fx = $('fx'), trail = [];
    const blade = mk('path', { fill: '#fff', opacity: .9 }), edge = mk('path', { fill: 'none', stroke: '#fff', 'stroke-width': 2.4, 'stroke-linecap': 'round' });
    const lines = [0, 1, 2].map(() => mk('path', { fill: 'none', stroke: '#fff', 'stroke-width': 1.2, opacity: .7, 'stroke-linecap': 'round' }));
    const at = (el, k = 1) => {
      const m = fx.getScreenCTM().inverse().multiply(el.getScreenCTM()), q = fx.createSVGPoint();
      q.x = +el.getAttribute('cx'); q.y = +el.getAttribute('cy'); return q.matrixTransform(m);
    };
    const drawTrail = () => {
      if (trail.length < 2) return;
      const outer = trail.map(t => t.T), inner = trail.map(t => ({ x: t.H.x + (t.T.x - t.H.x) * (thrust ? 0.9 : 0.62), y: t.H.y + (t.T.y - t.H.y) * (thrust ? 0.9 : 0.62) }));
      const P = pts => pts.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L');
      blade.setAttribute('d', `M${P(outer)} L${P(inner.reverse())}Z`);
      edge.setAttribute('d', `M${P(outer)}`);
      lines.forEach((l, i) => { const f = 0.7 + i * 0.1; l.setAttribute('d', 'M' + P(trail.map(t => ({ x: t.H.x + (t.T.x - t.H.x) * f + (i - 1) * 3, y: t.H.y + (t.T.y - t.H.y) * f })))); });
    };
    SFX.swing(power);
    await tween(power ? 150 : 120, k => {
      pose(mix(P1, P2, k ** 2.4));
      if (tipEl && hiltEl) { trail.push({ T: at(tipEl), H: at(hiltEl) }); if (trail.length > 14) trail.shift(); drawTrail(); }
    });
    let res = impact() || {};
    // 打擊停頓：命中那一瞬間雙方都定格，被砍的部位閃白，然後才噴血、震動
    if (res.stop && !still.matches) {
      const tg = res.flash && bodyOf(res.flash.who)?.querySelector(`[data-part="${res.flash.part}"]`);
      if (tg) tg.style.filter = res.flash.metal ? 'brightness(2.2) saturate(.3)' : 'brightness(1.8) sepia(1) saturate(7) hue-rotate(-45deg)';
      await wait(res.stop);
      if (tg) tg.style.filter = '';
    }
    if (res.go) res = res.go() || {};
    tween(power ? 300 : 220, k => { [blade, edge, ...lines].forEach(e => e.setAttribute('opacity', (1 - k) * (e === blade ? .9 : .8))); })
      .then(() => [blade, edge, ...lines].forEach(e => e.remove()));
    const sc = $('scene'); sc.classList.remove('jolt', 'big'); void sc.offsetWidth; sc.classList.add('jolt'); if (res.big) sc.classList.add('big');
    let end = P2;
    if (res.stuck && bodyOf(who) === b) {
      // 砍進肉裡：刃再往裡吃一點，卡住、使力，再猛地拔出來（像劈柴）
      const P3 = { ...P2, x: P2.x + 7, arm: P2.arm + (power ? 9 : 6), lean: P2.lean + 3, y: P2.y + 2 };
      await tween(power ? 60 : 45, k => pose(mix(P2, P3, easeOut(k))));
      await tween(power ? 140 : 100, k => pose({ ...P3, arm: P3.arm + Math.sin(k * 30) * 1.2 * (1 - k) }));
      const P4 = { ...P3, x: P3.x - 20, arm: P3.arm - 32, lean: P3.lean - 10, y: P3.y - 2 };
      if (res.yank) res.yank();
      SFX.yank(power);
      await tween(power ? 80 : 65, k => pose(mix(P3, P4, easeOut(k))));
      end = P4;
    } else await wait(power ? 150 : 90); // 頓格
    if (res.after) res.after();
    if (bodyOf(who) === b) await tween(320, k => pose(mix(end, P0, easeOut(k))));
  }

  // 在被砍中的部位留下傷口：換算成部位自己的座標，之後重畫也會留著
  function addWound(who, part, at, power) {
    if (who === 'e') return; // 怪物身上改用劃砍的刀口（整塊肉被砍掉），舊的血傷口取消
    const b = bodyOf(who), g = b && b.querySelector(`[data-part="${part}"] > .sw`);
    if (!g || combat[who].parts[part]?.state === 'severed') return;
    const fx = $('fx');
    let q = fx.createSVGPoint(); q.x = at.x + rnd(-6, 6); q.y = at.y + rnd(-8, 8);
    q = q.matrixTransform(g.getScreenCTM().inverse().multiply(fx.getScreenCTM()));
    const w = { x: Math.round(q.x), y: Math.round(q.y), r: Math.round(rnd(-50, -15)), s: Math.round(rnd(9, 14) * (power ? 1.4 : 1)), d: Math.round(rnd(24, 60) * (power ? 1.3 : 1)) };
    if (who === 'p' || ART.isPixel(combat.monsterId)) w.px = PIX.PX;
    const list = (wounds[who][part] ||= []);
    list.push(w); if (list.length > 10) list.shift();
    g.insertAdjacentHTML('beforeend', ART.wound(w));
  }

  // 受擊反應：被砍的部位往後甩、頭歪、上身後仰、整個人被推後，再像彈簧一樣晃回原位
  const reacting = { p: 0, e: 0 };
  async function react(who, part, power, blocked, agony) {
    const b = bodyOf(who);
    if (!b) return;
    const id = ++reacting[who];
    const get = n => { const g = b.querySelector(`[data-part="${n}"]`); return g && { sw: g.querySelector(':scope > .sw'), px: +g.dataset.px, py: +g.dataset.py }; };
    const P = Object.fromEntries(['torso', 'head', 'armL', 'armR', 'legL', 'legR'].map(n => [n, get(n)]));
    const hipY = P.legR ? P.legR.py : -90;
    const f = (blocked ? 0.35 : 1) * (power ? 1.5 : 1);
    // 各部位的最大位移（角度，負值 = 往後仰／往後甩）
    const K = { push: -14, dip: 0, lean: -5, head: 0, armL: 0, armR: 0, legL: 0, legR: 0 };
    if (part === 'head') { K.head = -32; K.lean = -9; K.push = -10; }
    else if (part === 'torso') { K.lean = -14; K.head = 12; K.armL = -18; K.armR = -18; K.push = -20; }
    else if (part === 'armL' || part === 'armR') { K[part] = -48; K.lean = -6; K.head = 8; }
    else if (part === 'legL' || part === 'legR') { K[part] = 26; K.dip = 12; K.lean = 9; K.head = -10; K.push = -8; }
    if (agony) { // 斷肢：仰頭慘叫、全身抽搐、剩下的手腳亂甩，久久停不下來
      Object.assign(K, { push: -30, dip: 10, lean: -22, head: -40, armL: -45, armR: 50, legL: 18, legR: -14 });
      K[part] = 0;
    }
    const rot = (a, p) => p ? `rotate(${a.toFixed(2)} ${p.px} ${p.py})` : '';
    const L = a => `rotate(${a.toFixed(2)} 0 ${hipY})`;
    const dur = agony ? 1900 : 850;
    await tween(dur, k => {
      if (reacting[who] !== id || bodyOf(who) !== b) return;
      const t = k * dur / 1000;
      const s = agony
        ? f * Math.exp(-1.6 * t) * (Math.cos(9 * t) + 0.25 * Math.sin(47 * t)) * (k < 0.03 ? k / 0.03 : 1)
        : f * Math.exp(-5 * t) * Math.cos(15 * t) * (k < 0.06 ? k / 0.06 : 1);
      b.setAttribute('transform', VIEW === 'front' && (who === 'p' || FRONT.has(combat.monsterId)) ? `translate(0 ${(K.dip * Math.max(0, s) - K.push * s * (who === 'p' ? -0.6 : 0.3)).toFixed(1)}) scale(${(1 + K.push * s * 0.004).toFixed(3)})` : `translate(${(K.push * s).toFixed(1)} ${(K.dip * Math.max(0, s)).toFixed(1)})`);
      const lean = L(K.lean * s);
      if (P.torso) P.torso.sw.setAttribute('transform', lean);
      if (P.head) P.head.sw.setAttribute('transform', `${lean} ${rot(K.head * s, P.head)}`);
      for (const n of ['armL', 'armR']) if (P[n]) P[n].sw.setAttribute('transform', `${lean} ${rot(K[n] * s, P[n])}`);
      for (const n of ['legL', 'legR']) if (P[n]) P[n].sw.setAttribute('transform', rot(K[n] * s, P[n]));
    });
  }

  // 角色頭上冒出的字：閃避、格擋、暴擊、擒住
  // 怪物頭上的傷害數字：越痛越大；爆擊（完美一刀）金色、帶「完美一刀！」，畫面頓一下
  function dmgPop(n, crit, part) {
    popText('e', String(n), crit ? '#ffd24a' : '#f2e8d4', part || 'torso', crit || n >= 15);
    if (crit) { setTimeout(() => popText('e', '完美一刀！', '#ffd24a', 'head', true), 120); $('scene').classList.remove('wflash'); void $('scene').offsetWidth; $('scene').classList.add('wflash'); }
  }
  // 攔腰斬斷：沿著刀痕把整隻怪物切成兩截，下半身留在原地、慢慢軟倒；上半身順著切面滑下來、翻落地面（同一套剛體物理）
  function cleaveAnim() {
    const mo = $('mo'), line = cleaveLine; cleaveLine = null;
    if (!mo || !line) return Promise.resolve();
    const inv = mo.getScreenCTM().inverse(), q = ([x, y]) => { const p = new DOMPoint(x, y).matrixTransform(inv); return [p.x, p.y]; };
    const A = q(line[0]), B = q(line[1]), M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    let nx = -(B[1] - A[1]), ny = B[0] - A[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    if (ny > 0) { nx = -nx; ny = -ny; } // n 朝上（上半身那側）
    const c = { x: M[0], y: M[1], dx: nx, dy: ny }, html = cleaveHtml || mo.innerHTML, id = 'cv' + Math.random().toString(36).slice(2, 7);
    mo.innerHTML = `<clipPath id="${id}a"><polygon points="${ART.halfPlane(c, 1)}"/></clipPath><clipPath id="${id}b"><polygon points="${ART.halfPlane(c, -1)}"/></clipPath>
      <g class="low" clip-path="url(#${id}a)">${html}</g><g class="up"><g clip-path="url(#${id}b)">${html}</g></g>`;
    const up = mo.querySelector('.up'), low = mo.querySelector('.low');
    SFX.sever(); setTimeout(() => SFX.sever(), 90); lensBlood(6, true);
    const sp = spot('e', 'torso'); spray(sp, 1, 40, true); [250, 550, 900, 1300].forEach((ms, i) => setTimeout(() => spray(sp, i % 2 ? -1 : 1, 26 - i * 4, true, false), ms));
    // 上半身：剛體，接觸點取切面兩端與頭頂
    const top = [M[0], Math.min(A[1], B[1]) - 120];
    let x = M[0], y = M[1], a = 0, side = Math.sign(B[0] - A[0]) * (B[1] > A[1] ? 1 : -1) || 1;
    let vx = side * 60, vy = -40, av = side * 140;
    const GROUND = -4, world = P => { const r = a * Math.PI / 180, dx = P[0] - M[0], dy = P[1] - M[1]; return [x + dx * Math.cos(r) - dy * Math.sin(r), y + dx * Math.sin(r) + dy * Math.cos(r)]; };
    const place = () => up.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)}) translate(${-M[0]} ${-M[1]})`);
    return new Promise(done => {
      let last = performance.now(), T = 0, calm = 0, thud = false;
      const step = now_ => {
        const dt = Math.min(0.033, (now_ - last) / 1000); last = now_; T += dt;
        // 下半身：頓一下之後膝蓋一軟，往下坐、往後倒
        if (T > 0.35) low.setAttribute('transform', `translate(0 ${Math.min(30, (T - 0.35) * 60).toFixed(1)}) rotate(${(-side * Math.min(8, (T - 0.35) * 16)).toFixed(1)} ${M[0]} 0)`);
        vy += 1300 * dt; x += vx * dt; y += vy * dt; a += av * dt;
        const pts = [A, B, top].map(world), pen = Math.max(...pts.map(p => p[1] - GROUND));
        if (pen > 0) {
          y -= pen; if (!thud) { SFX.thud(); thud = true; }
          vy = vy > 150 ? -vy * 0.25 : 0; vx *= 0.8; av *= 0.55;
          const lowp = pts.reduce((m_, p) => p[1] > m_[1] ? p : m_), oth = pts.filter(p => p !== lowp).sort((p, q2) => q2[1] - p[1])[0];
          if (oth && oth[1] < GROUND - 2) av += Math.sign(oth[0] - lowp[0]) * 900 * dt;
        }
        place();
        calm = pen > -1 && Math.abs(vx) < 6 && Math.abs(vy) < 6 && Math.abs(av) < 10 ? calm + 1 : 0;
        if (calm > 12 || T > 3.5) { cleaveSnap = mo.innerHTML; return done(); }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
  function popText(who, text, color, part = 'head', big = false) {
    const at = spot(who, part);
    const t = mk('text', { x: at.x, y: at.y - (part === 'head' ? 44 : 20), 'text-anchor': 'middle', fill: color, stroke: '#000', 'stroke-width': 5, 'paint-order': 'stroke', 'font-size': big ? 34 : 24, 'font-weight': 900, 'font-family': '"Noto Serif TC",serif' });
    t.textContent = text;
    tween(900, k => setA(t, { opacity: k < 0.75 ? 1 : (1 - k) / 0.25, transform: `translate(0 ${(-k * 22).toFixed(1)}) scale(1)` })).then(() => t.remove());
  }

  function scream(who) {
    SFX.scream(who);
    const fx = $('fx'), at = spot(who, 'head');
    const t = mk('text', { x: at.x, y: at.y - 30, 'text-anchor': 'middle', fill: '#e8d8c0', stroke: '#000', 'stroke-width': 4, 'paint-order': 'stroke', 'font-size': 30, 'font-weight': 900, 'font-family': '"Noto Serif TC",serif' });
    t.textContent = who === 'p' ? '呃啊——！' : pick(['嘰啊啊啊——！', '嘶——！！', '咯啊啊——！']);
    tween(1300, k => setA(t, { opacity: k < 0.7 ? 1 : (1 - k) / 0.3, transform: `translate(${(Math.sin(k * 60) * 3 * (1 - k)).toFixed(1)} ${(-k * 26).toFixed(1)})` })).then(() => t.remove());
  }

  function hurt(who) {
    const g = document.getElementById(who === 'p' ? 'kn' : 'mo');
    // 受擊動作改由 react() 處理
    if (who === 'p') { const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  }

  // ---------- 擒拿：左手抓住怪物的肢體，右手的武器慢慢鋸下去 ----------

  // 雙手武器：左手的群組跟著右手（武器手）一起轉，攻擊、受擊、鋸肢時兩隻手都握在柄上
  // 只有左手要去抓怪物的時候（擒拿）才放開：那時 armL 上會有 data-own
  function linkHands(root) {
    root.querySelectorAll('[data-part="armL"][data-follow]').forEach(gL => {
      const gR = gL.parentNode.querySelector(':scope > [data-part="armR"]');
      const sL = gL.querySelector(':scope > .sw'), sR = gR && gR.querySelector(':scope > .sw');
      if (!sL || !sR) return;
      new MutationObserver(() => { if (!gL.dataset.own) sL.setAttribute('transform', sR.getAttribute('transform') || ''); }).observe(sR, { attributes: true, attributeFilter: ['transform'] });
    });
  }
  const SC = ART.STAGE.ks; // 騎士在場景裡的縮放（見 art.js 的 STAGE）
  const sw = (b, id) => { const g = b && b.querySelector(`[data-part="${id}"]`); return g && { sw: g.querySelector(':scope > .sw'), px: +g.dataset.px, py: +g.dataset.py }; };
  // 算出抓住的姿勢：怪物被往前拖一點，騎士往前靠、左臂伸直扣住那條肢體
  function holdPose(part) {
    const kb = bodyOf('p'), mb = bodyOf('e'), L = sw(kb, 'armL');
    if (!kb || !mb || !L) return null;
    mb.setAttribute('transform', 'translate(40 4)'); // 怪物的座標是左右翻過來的：+x 往騎士那邊
    const T = spot('e', part);
    mb.removeAttribute('transform');
    const sx = ART.STAGE.kx + SC * L.px, sy = ART.STAGE.gy + SC * L.py;
    // 手原本的位置：單手時垂在身前；雙手武器時握在柄上（data-hand）
    const [hx, hy] = (L.sw.parentNode.dataset.hand || '44,-130').split(',').map(Number);
    const a0 = Math.atan2(hy - L.py, hx - L.px), reach = Math.hypot(hx - L.px, hy - L.py) * SC * 1.25;
    const dx = clamp(T.x - sx - reach * 0.85, 0, 70); // 最多往前跨一小步，不會走進怪物身體裡
    const a = Math.atan2(T.y - sy, T.x - (sx + dx));
    // 手臂伸到肢體那裡要多長：手臂沿著指向拉長一點
    const need = Math.hypot(T.x - (sx + dx), T.y - sy) / reach;
    return { dx: dx / SC, arm: (a - a0) * 180 / Math.PI, lean: 8, pull: 40, stretch: clamp(need, 1, 1.6), a0 };
  }
  function applyHold(H, k) {
    const kb = bodyOf('p'), mb = bodyOf('e');
    if (!H || !kb || !mb) return;
    const hipY = sw(kb, 'legR')?.py ?? -90, L = sw(kb, 'armL'), t = sw(kb, 'torso'), h = sw(kb, 'head');
    kb.setAttribute('transform', `translate(${(H.dx * k).toFixed(1)} 0)`);
    const lean = `rotate(${(H.lean * k).toFixed(2)} 0 ${hipY})`;
    [t, h].forEach(p => p && p.sw.setAttribute('transform', lean));
    if (L) {
      if (k > 0) L.sw.parentNode.dataset.own = '1'; else delete L.sw.parentNode.dataset.own;
      // 抓人的那隻手畫到最前面，才看得到扣住的樣子
      if (k > 0 && L.sw.parentNode.parentNode.lastElementChild !== L.sw.parentNode) L.sw.parentNode.parentNode.appendChild(L.sw.parentNode);
      const st = 1 + (H.stretch - 1) * k, deg = H.a0 * 180 / Math.PI;
      L.sw.setAttribute('transform', `${lean} rotate(${(H.arm * k).toFixed(2)} ${L.px} ${L.py}) translate(${L.px} ${L.py}) rotate(${deg.toFixed(2)}) scale(${st.toFixed(3)} 1) rotate(${(-deg).toFixed(2)}) translate(${-L.px} ${-L.py})`);
    }
    mb.setAttribute('transform', `translate(${(H.pull * k).toFixed(1)} ${(4 * k).toFixed(1)})`);
  }
  let hold = null;

  // 鋸斷：右手的刃壓在被抓住的肢體上，來回拉三下，每一下都見血，最後斷開
  async function grabCut(part, impact) {
    const kb = bodyOf('p'), R = sw(kb, 'armR');
    const H = hold || holdPose(part);
    if (!kb || !R || !H) return now(impact());
    applyHold(H, 1);
    const tip = kb.querySelector('[data-part="armR"] .tip'), hilt = kb.querySelector('[data-part="armR"] .hilt');
    const fx = $('fx'), T = spot('e', part);
    const pt = el => { const q = fx.createSVGPoint(); q.x = +el.getAttribute('cx'); q.y = +el.getAttribute('cy'); return q.matrixTransform(fx.getScreenCTM().inverse().multiply(el.getScreenCTM())); };
    const lean = `rotate(${H.lean} 0 ${sw(kb, 'legR')?.py ?? -90})`;
    const setR = a => R.sw.setAttribute('transform', `${lean} rotate(${a.toFixed(2)} ${R.px} ${R.py})`);
    // 找出刃身中段剛好壓在肢體上的手臂角度
    let best = { a: 0, d: 1e9 };
    if (tip && hilt) for (let a = -80; a <= 120; a += 4) {
      setR(a); const A = pt(tip), B = pt(hilt), M = { x: B.x + (A.x - B.x) * 0.55, y: B.y + (A.y - B.y) * 0.55 };
      const d = Math.hypot(M.x - T.x, M.y - T.y); if (d < best.d) best = { a, d };
    }
    setR(0);
    await tween(220, k => setR(best.a * easeOut(k)));
    for (let i = 0; i < 3; i++) {
      const G = sw(bodyOf('e'), part);
      await tween(300, k => {
        const s = Math.sin(k * Math.PI * 2);
        setR(best.a + s * 9);
        if (G) G.sw.setAttribute('transform', `rotate(${(Math.sin(k * 40) * 4 * (1 - k)).toFixed(2)} ${G.px} ${G.py})`); // 被鋸的肢體跟著抽搐
        kb.setAttribute('transform', `translate(${(H.dx - s * 6).toFixed(1)} 0)`);
      });
      SFX.saw(i);
      spray(spot('e', part), 1, 6 + i * 4, false, false);
      addWound('e', part, spot('e', part), i === 2);
    }
    hold = null;
    const res = now(impact());
    if (res.yank) res.yank();
    if (res.after) res.after();
    await wait(380);
    const mb = bodyOf('e');
    await tween(260, k => { applyHold(H, 1 - easeOut(k)); setR(best.a * (1 - easeOut(k))); });
    if (mb) mb.removeAttribute('transform');
  }

  // 劍柄砸頭：右手把劍舉高，反手用柄頭往頭上砸下去
  async function grabPommel(impact) {
    const kb = bodyOf('p'), R = sw(kb, 'armR');
    const H = hold || (combat.grab && holdPose(combat.grab.part));
    if (!kb || !R || !H) return now(impact());
    applyHold(H, 1);
    const hilt = kb.querySelector('[data-part="armR"] .hilt'), fx = $('fx'), T = spot('e', 'head');
    const pt = el => { const q = fx.createSVGPoint(); q.x = +el.getAttribute('cx'); q.y = +el.getAttribute('cy'); return q.matrixTransform(fx.getScreenCTM().inverse().multiply(el.getScreenCTM())); };
    const hipY = sw(kb, 'legR')?.py ?? -90;
    const setR = (a, lean) => R.sw.setAttribute('transform', `rotate(${lean.toFixed(2)} 0 ${hipY}) rotate(${a.toFixed(2)} ${R.px} ${R.py})`);
    // 找柄頭最接近怪物頭部的角度
    let best = { a: -60, d: 1e9 };
    if (hilt) for (let a = -170; a <= 40; a += 4) { setR(a, H.lean + 10); const P = pt(hilt), d = Math.hypot(P.x - T.x, P.y - T.y); if (d < best.d) best = { a, d }; }
    const up = best.a - 70;
    await tween(240, k => { setR(up * easeOut(k), H.lean - 6 * k); kb.setAttribute('transform', `translate(${(H.dx - 8 * k).toFixed(1)} 0)`); });
    await wait(60);
    await tween(90, k => { setR(lerp(up, best.a, k * k), lerp(H.lean - 6, H.lean + 14, k)); kb.setAttribute('transform', `translate(${lerp(H.dx - 8, H.dx + 10, k).toFixed(1)} 0)`); });
    hold = null;
    const res = now(impact());
    SFX.thunk();
    sparks(T, 1);
    popText('e', '暈眩', '#ffe28a');
    if (res.after) res.after();
    await wait(260);
    await tween(280, k => { applyHold(H, 1 - easeOut(k)); setR(best.a * (1 - easeOut(k)), (H.lean + 14) * (1 - easeOut(k))); });
    bodyOf('e')?.removeAttribute('transform');
  }

  // 甩向牆壁：扣著肢體把怪物往自己這邊一拽，再借力一扭，整隻甩到後面的石牆上
  async function grabThrow(impact) {
    const kb = bodyOf('p'), mb = bodyOf('e'), L = sw(kb, 'armL');
    const H = hold || (combat.grab && holdPose(combat.grab.part));
    if (!kb || !mb || !H) return now(impact());
    applyHold(H, 1);
    const hipY = sw(kb, 'legR')?.py ?? -90;
    const knight = (lean, dx) => { kb.setAttribute('transform', `translate(${dx.toFixed(1)} 0)`); ['torso', 'head'].forEach(id => sw(kb, id)?.sw.setAttribute('transform', `rotate(${lean.toFixed(2)} 0 ${hipY})`)); };
    // 怪物的座標左右翻過來：+x 是往騎士那邊、-x 是往後面的牆
    const mon = (x, y, r) => mb.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(2)} 0 -120)`);
    // 一拽：往自己這邊拉、身體後仰
    await tween(200, k => { const e = easeOut(k); knight(lerp(H.lean, -16, e), H.dx - 10 * e); mon(lerp(H.pull, H.pull + 34, e), 4 - 10 * e, -8 * e); });
    // 一扭一甩：怪物飛向牆，騎士身體往前送
    hold = null;
    if (L) L.sw.setAttribute('transform', '');
    await tween(220, k => { const e = k * k; knight(lerp(-16, 20, e), H.dx - 10 + 22 * e); mon(lerp(H.pull + 34, -90, e), -6 - 40 * Math.sin(k * Math.PI), lerp(-8, 24, e)); });
    const res = now(impact());
    SFX.slam();
    const sc = $('scene'); sc.classList.remove('jolt'); void sc.offsetWidth; sc.classList.add('jolt');
    const at = spot('e', 'torso');
    for (let i = 0; i < 8; i++) { const r = mk('rect', { x: at.x + rnd(-30, 50), y: at.y + rnd(-60, 30), width: 4, height: 4, fill: '#6a5f52' }); tween(500, k => setA(r, { y: +r.getAttribute('y') + k * 4, opacity: 1 - k })).then(() => r.remove()); } // 牆上碎石
    if (res.after) res.after();
    // 從牆上滑下來，再踉蹌走回原位
    await tween(260, k => mon(-90, -6 + 20 * k, lerp(24, 6, k)));
    await tween(420, k => { const e = easeOut(k); mon(lerp(-90, 0, e), lerp(14, 0, e), lerp(6, 0, e)); knight(lerp(20, 0, e), lerp(H.dx + 12, 0, e)); });
    mb.removeAttribute('transform');
    applyHold(H, 0);
  }

  let pending = [];
  // 情境時刻的姿勢：相抵時兩人往中間靠，倒地時怪物躺下去
  function momentPose(m) {
    const kb = bodyOf('p'), mb = bodyOf('e');
    if (!kb || !mb) return;
    if (VIEW === 'front') { // 正面：相抵時騎士往前壓；倒地時怪物往下沉
      if (m && m.type === 'bind') { kb.setAttribute('transform', 'translate(40 -6)'); mb.setAttribute('transform', 'scale(1.06)'); }
      else if (m && m.type === 'down') mb.setAttribute('transform', 'translate(0 60) scale(1 .7)');
      else if (m && m.type === 'execute') kneel(mb);
      return;
    }
    if (m && m.type === 'bind') { kb.setAttribute('transform', 'translate(46 0)'); mb.setAttribute('transform', 'translate(40 0)'); }
    else if (m && m.type === 'execute') {
      // 雙腿都沒了：身體落到斷腿上，跪坐在地
      const hip = sw(mb, 'legR')?.py ?? -80;
      mb.setAttribute('transform', `translate(0 ${(-hip * 0.85).toFixed(1)})`);
    }
    else if (m && m.type === 'down') mb.setAttribute('transform', 'translate(-90 0) rotate(66 0 0)');
  }
  // 正面：半跪在地——腿往上收（小腿折到大腿後面）、身體沉下去、上身前傾、頭垂下、手垂著
  function kneel(mb, k = 1) {
    const P = n => sw(mb, n), hip = P('legR')?.py ?? P('legL')?.py ?? -100;
    const legs = ['legR', 'legL'].map(P).filter(Boolean);
    mb.setAttribute('transform', `translate(0 ${(-hip * 0.5 * k).toFixed(1)})`);
    legs.forEach(L => L.sw.setAttribute('transform', `translate(0 ${hip}) scale(1 ${(1 - 0.5 * k).toFixed(3)}) translate(0 ${-hip})`));
    const lean = `rotate(${(6 * k).toFixed(1)} 0 ${hip}) translate(0 ${hip}) scale(1 ${(1 - 0.06 * k).toFixed(3)}) translate(0 ${-hip})`;
    const T = P('torso'), H = P('head');
    if (T) T.sw.setAttribute('transform', lean);
    if (H) H.sw.setAttribute('transform', `${lean} rotate(${(10 * k).toFixed(1)} ${H.px} ${H.py}) translate(0 ${(8 * k).toFixed(1)})`);
    for (const [n, a] of [['armR', 18], ['armL', -18]]) { const A = P(n); if (A) A.sw.setAttribute('transform', `${lean} rotate(${(a * k).toFixed(1)} ${A.px} ${A.py})`); }
  }
  const POPS = { bind: ['刀劍相抵！', '#e0b858'], down: ['倒地！', '#e0b858'], interrupt: ['打斷！', '#ffcf4a'], whiff: ['落空！', '#b8d0e0'], rage: ['第二階段！', '#ff5a3a'], execute: ['處決！', '#c02020'], kneel: ['跪倒！', '#c02020'], weak: ['招式削弱！', '#ffcf4a'], riprage: ['牠發狂了！', '#ff5a3a'], ripstun: ['摔倒！', '#ffcf4a'], ripweak: ['攻勢垮了！', '#ffcf4a'] };
  const CUES = { bind: 'grind', down: 'thud', interrupt: 'interrupt', whiff: 'whiff', rage: 'thud', execute: 'thud', kneel: 'thud', weak: 'interrupt', riprage: 'thud', ripstun: 'thud', ripweak: 'interrupt' };
  // ---------- 斷肢落地 ----------
  // 砍斷前先記下那條肢體現在的樣子（含揮動中的姿勢），重畫場景後地上那截先藏起來，
  // 用一份複製從斷口飛出去：先被刀勢帶開、往上一彈、翻轉著掉下來，落地彈一下才換成地上那截。
  function grabLimb(who, part) {
    const b = bodyOf(who), g = b && b.querySelector(`[data-part="${part}"]`);
    if (!g) return null;
    const sw = g.querySelector(':scope > .sw');
    return { part, html: sw.innerHTML, pose: (g.getAttribute('transform') || '') + ' ' + (sw.getAttribute('transform') || ''), px: +g.dataset.px, py: +g.dataset.py };
  }
  // 斷肢的物理：斷下來那截是一根剛體（切口 C 到末端 E），有重力、旋轉、落地反彈、摩擦，停下來的位置記進 rest
  function physDrop(c) {
    const host = $('mo'), dst = host && host.querySelector(`.limb[data-limb="${c.part}"]`);
    const def = FRONT_MON[combat.monsterId] && FRONT_MON[combat.monsterId](mEq()), ax = def && ART.limbAxis(def, c.part);
    if (!dst || !ax) return null;
    const t = combat.e.parts[c.part].cutT ?? 0, C = ART.axisAt(ax, t), E = ax[3];
    dst.style.visibility = 'hidden';
    const fly = document.createElementNS('http://www.w3.org/2000/svg', 'g'), id = 'pf' + Math.random().toString(36).slice(2, 7);
    fly.innerHTML = `<g transform="${c.pose}"><clipPath id="${id}"><polygon points="${ART.halfPlane(C, -1)}"/></clipPath><g clip-path="url(#${id})">${c.html}</g></g>`;
    host.appendChild(fly);
    // 起始位置：切口點在目前姿勢下的位置與角度
    const M = fly.firstChild.transform.baseVal.consolidate(), m = M ? M.matrix : new DOMMatrix();
    const x0 = m.a * C.x + m.c * C.y + m.e, y0 = m.b * C.x + m.d * C.y + m.f;
    fly.firstChild.removeAttribute('transform');
    const leg = c.part.startsWith('leg'), side = Math.sign(C.x || (c.part.endsWith('R') ? -1 : 1));
    let x = x0, y = y0, a = Math.atan2(m.b, m.a) * 180 / Math.PI;
    let vx = side * rnd(70, 150), vy = leg ? -rnd(40, 90) : -rnd(170, 260), av = (Math.random() < 0.5 ? -1 : 1) * (leg ? rnd(90, 200) : rnd(320, 720));
    const GROUND = -4, Gv = 1500, place = () => fly.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)}) translate(${-C.x} ${-C.y})`);
    const world = P => { const r = a * Math.PI / 180, dx = P[0] - C.x, dy = P[1] - C.y; return [x + dx * Math.cos(r) - dy * Math.sin(r), y + dx * Math.sin(r) + dy * Math.cos(r)]; };
    place();
    return new Promise(done => {
      let last = performance.now(), calm = 0, T = 0, thud = false;
      const step = now_ => {
        const dt = Math.min(0.033, (now_ - last) / 1000); last = now_; T += dt;
        vy += Gv * dt; x += vx * dt; y += vy * dt; a += av * dt;
        const pts = [[C.x, C.y], E].map(world), low = pts.map(q => q[1] - GROUND);
        const pen = Math.max(...low);
        if (pen > 0) {
          y -= pen;
          if (vy > 0) { if (!thud && vy > 200) { SFX.thud(); thud = true; } vy = vy > 120 ? -vy * 0.32 : 0; }
          vx *= 0.82; av *= 0.6;
          // 只有一端著地：重力把另一端往下扳，最後平躺
          const [cp, op] = low[0] >= low[1] ? [pts[0], pts[1]] : [pts[1], pts[0]];
          if (Math.abs(low[0] - low[1]) > 1.5) av += Math.sign(op[0] - cp[0]) * 1600 * dt;
        }
        place();
        calm = pen > -1 && Math.abs(vx) < 8 && Math.abs(vy) < 8 && Math.abs(av) < 12 ? calm + 1 : 0;
        if (calm > 10 || T > 3.2) { rest[c.part] = { x, y, a }; fly.remove(); renderScene(); return done(); }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
  function dropLimb(who, c) {
    if (who === 'e') { const ph = physDrop(c); if (ph) return ph; }
    const host = $(who === 'p' ? 'kn' : 'mo'), dst = host && host.querySelector(`.limb[data-limb="${c.part}"]`);
    if (!dst) return Promise.resolve();
    const lb = dst.querySelector('.lb'), lx = +dst.dataset.lx, lr = +dst.dataset.lr, { px, py, part } = c;
    dst.style.visibility = 'hidden';
    const fly = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    fly.innerHTML = `<g transform="${c.pose}">${c.html}</g>`;
    host.appendChild(fly);
    // 頭飛得高、轉得多；手被刀勢甩開；腿幾乎是直接倒下
    const head = part === 'head', leg = part.startsWith('leg');
    const lift = head ? 70 : leg ? 6 : 34, spin = lr + (head ? (lr > 0 ? 360 : -360) : leg ? 0 : (lr > 0 ? 180 : -180)) * (Math.random() < 0.5 ? 1 : 0.6);
    const T = head ? 950 : leg ? 520 : 760;
    const at = k => {
      const x = lerp(px, lx, easeOut(k)), y = lerp(py, -8, k * k) - lift * Math.sin(Math.PI * Math.min(1, k)) * (1 - k);
      return `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(spin * easeOut(k) + (lr - spin) * k * k).toFixed(1)}) translate(${-px} ${-py})`;
    };
    return tween(T, k => fly.setAttribute('transform', at(k))).then(() => {
      SFX.thud();
      const bounce = tween(220, k => fly.setAttribute('transform', `translate(${lx} ${(-8 - 7 * Math.sin(Math.PI * k)).toFixed(1)}) rotate(${(lr + 8 * Math.sin(Math.PI * k)).toFixed(1)}) translate(${-px} ${-py})`));
      return bounce;
    }).then(() => { fly.remove(); dst.style.visibility = ''; });
  }
  const popEvents = list => list.forEach((x, i) => POPS[x.kind] && setTimeout(() => { SFX[CUES[x.kind]](); popText(x.who, POPS[x.kind][0], POPS[x.kind][1], 'torso', true); }, 200 + i * 250));
  // ---------- 處決動畫 ----------
  // 斬首：一刀下去，頭往上飛、劃一道弧線落地；脖子噴血
  async function execBehead() {
    const mb = bodyOf('e'), hg = mb && mb.querySelector('[data-part="head"]');
    await swing('p', true, () => {
      const at = spot('e', 'head');
      SFX.sever(); spray(at, 1, 40, true);
      [200, 450, 750, 1100, 1500].forEach((ms, i) => setTimeout(() => spray(at, 1, 22 - i * 3, i < 3, false), ms));
      if (!hg) return;
      const { pivot: [px, py], lay: [dx, rot] } = ART.monPart(combat.monsterId, 'head');
      const off = (mb.getAttribute('transform') || '').match(/translate\(([-\d.]+) ([-\d.]+)\)/);
      const ox = off ? +off[1] : 0, oy = off ? +off[2] : 0;
      const fly = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      fly.innerHTML = hg.querySelector('.sw').innerHTML;
      mb.parentNode.parentNode.parentNode.appendChild(fly); // 放到不會跟著身體倒下的那一層
      hg.style.visibility = 'hidden';
      const spin = rot + 360 * (rot > 0 ? 1 : -1);
      pending.push(tween(900, k => {
        const x = lerp(px + ox, px + dx, k), y = lerp(py + oy, -8, easeIn(k)) - 90 * Math.sin(Math.PI * Math.min(1, k * 1.1)) * (1 - k * 0.4);
        fly.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(spin * easeOut(k)).toFixed(1)}) translate(${-px} ${-py})`);
      }).then(() => { SFX.thud(); return wait(150); }));
    }, () => spot('e', 'head'));
    await Promise.all(pending); pending = [];
  }
  // 用劍柄（或錘頭）一下一下砸頭，砸到爛掉
  async function execSmash(pommel) {
    const kb = bodyOf('p'), mb = bodyOf('e'), R = sw(kb, 'armR'), hg = mb && mb.querySelector('[data-part="head"] > .sw');
    const T = spot('e', 'head'), n = 5;
    const crush = i => {
      const at = spot('e', 'head');
      (i > 1 ? SFX.crack : SFX.thunk)(); if (i > 2) SFX.flesh(true);
      spray(at, 1, 8 + i * 5, i > 2, false); sparks(at, 1);
      popText('e', ['砰！', '喀！', '喀啦！', '噗滋', '……'][i], '#e0b0a0', 'head', i > 2);
      if (hg) { const k = (i + 1) / n; hg.style.filter = `brightness(${(1 - k * 0.5).toFixed(2)}) sepia(${k.toFixed(2)}) saturate(${(1 + k * 3).toFixed(1)}) hue-rotate(-30deg)`;
        const g = hg.parentNode, px = +g.dataset.px, py = +g.dataset.py;
        hg.setAttribute('transform', `translate(0 ${py}) scale(${(1 + k * 0.25).toFixed(2)} ${(1 - k * 0.45).toFixed(2)}) translate(0 ${-py})`); }
      cracks();
    };
    if (!pommel || !kb || !R) { for (let i = 0; i < n; i++) { await swing('p', i === n - 1, () => crush(i), () => T); await wait(60); } return; }
    // 劍柄：走近、倒轉劍，找柄頭最接近頭的角度，反覆往下砸
    const hilt = kb.querySelector('[data-part="armR"] .hilt'), fx = $('fx');
    const pt = el => { const q = fx.createSVGPoint(); q.x = +el.getAttribute('cx'); q.y = +el.getAttribute('cy'); return q.matrixTransform(fx.getScreenCTM().inverse().multiply(el.getScreenCTM())); };
    const hipY = sw(kb, 'legR')?.py ?? -90;
    const dx = clamp(T.x - 262 - 120, 0, 150) / SC;
    const setR = (a, lean, x) => { kb.setAttribute('transform', `translate(${x.toFixed(1)} 0)`); R.sw.setAttribute('transform', `rotate(${lean.toFixed(2)} 0 ${hipY}) rotate(${a.toFixed(2)} ${R.px} ${R.py})`); };
    await tween(300, k => setR(0, 6 * k, dx * easeOut(k)));
    let best = { a: -60, d: 1e9 };
    if (hilt) for (let a = -170; a <= 40; a += 4) { setR(a, 14, dx); const P = pt(hilt), d = Math.hypot(P.x - T.x, P.y - T.y); if (d < best.d) best = { a, d }; }
    const up = best.a - 75;
    for (let i = 0; i < n; i++) {
      await tween(i ? 160 : 240, k => setR(lerp(i ? best.a : 0, up, easeOut(k)), lerp(14, 2, k), dx));
      await tween(80, k => setR(lerp(up, best.a, k * k), lerp(2, 16, k), dx));
      crush(i);
      await wait(i === n - 1 ? 380 : 120);
    }
    await tween(320, k => setR(best.a * (1 - easeOut(k)), 16 * (1 - easeOut(k)), dx * (1 - easeOut(k))));
  }
  // 拳頭：一拳一拳往頭上招呼；斷肢：撿起來掄著砸
  async function execBeat(n, heavy) {
    const hg = bodyOf('e')?.querySelector('[data-part="head"] > .sw');
    for (let i = 0; i < n; i++) {
      await frontSwing('p', heavy && i === n - 1, () => {
        const at = spot('e', 'head'); (i > 2 ? SFX.crack : SFX.thunk)(); if (i > 1) SFX.flesh(true);
        spray(at, 1, 10 + i * 5, i > 2, false); if (i > 3) lensBlood(2, false);
        popText('e', (heavy ? ['砰！', '喀！', '喀啦！', '噗滋', '……'] : ['啪！', '砰！', '喀！', '砰！', '噗滋', '……'])[i] || '……', '#e0b0a0', 'head', i > 2);
        if (hg) { const k = (i + 1) / n, py = +hg.parentNode.dataset.py; hg.setAttribute('transform', `translate(0 ${py}) scale(${(1 + k * 0.2).toFixed(2)} ${(1 - k * 0.4).toFixed(2)}) translate(0 ${-py})`); }
        cracks();
      }, () => spot('e', 'head'));
      await wait(heavy ? 90 : 40);
    }
  }
  // 一口氣砍斷剩下的四肢：一刀一條，斷口噴血，最後牠倒在血泊裡抽搐
  async function execDismember(list) {
    const mb = bodyOf('e');
    for (const id of list) {
      const g = mb && mb.querySelector(`[data-part="${id}"]`);
      await frontSwing('p', true, () => {
        const at = spot('e', id); SFX.sever(); spray(at, 1, 30, true); lensBlood(2, true);
        [250, 600, 1000].forEach((ms, i) => setTimeout(() => spray(at, 1, 16 - i * 4, i < 1, false), ms));
        if (g) g.style.visibility = 'hidden';
      }, () => spot('e', id));
      await wait(80);
    }
    scream('e');
    await wait(900);
  }
  async function playExec(how) {
    if (how === 'behead') await execBehead();
    else if (how === 'fists') await execBeat(6, false);
    else if (how === 'limb') await execBeat(5, true);
    else if (how === 'dismember') await execDismember(combat.execCut || []);
    else if (how === 'pommel' || how === 'crush') await execSmash(how === 'pommel');
    else await swing('p', true, () => { const at = spot('e', how === 'neck' ? 'head' : 'torso'); SFX.flesh(true); spray(at, 1, 24, true); hurt('e'); }, () => spot('e', how === 'neck' ? 'head' : 'torso'));
    await wait(200);
    renderScene();
  }

  async function playRound(evs) {
    pending = [];
    const ex = evs.find(x => x.kind === 'exec');
    if (ex) return playExec(ex.how);
    const first = evs.findIndex(x => x.kind === 'swing');
    popEvents(first < 0 ? evs : evs.slice(0, first));
    // 依 swing 事件把本回合切成一次次出手
    const segs = [];
    for (const ev of evs) {
      if (ev.kind === 'swing') segs.push({ ev, rest: [] });
      else if (segs.length) segs[segs.length - 1].rest.push(ev);
    }
    for (const { ev, rest } of segs) {
      const def = ev.who === 'p' ? 'e' : 'p', dir = def === 'e' ? 1 : -1;
      const hits = rest.filter(x => x.who === def && /hit|severed|broken/.test(x.kind));
      const blocked = rest.some(x => x.who === def && x.kind === 'block');
      const dodged = rest.some(x => x.who === def && x.kind === 'dodge');
      const crit = rest.some(x => x.who === def && x.crit);
      const grab = rest.find(x => x.kind === 'grab');
      const part = (hits.find(x => x.part) || ev).part || 'torso';
      const arm = rest.find(x => x.who === def && x.kind === 'armor');
      await (VIEW === 'front' ? (fn => frontSwing(ev.who, ev.power, fn, () => spot(def, part), ev.limb)) : ev.cut ? (fn => grabCut(part, fn)) : ev.anim === 'pommel' ? grabPommel : ev.anim === 'throw' ? grabThrow : (fn => swing(ev.who, ev.power, fn, () => spot(def, part))))(() => {
        const sevNow = hits.some(x => x.kind === 'severed');
        const stop = hits.length ? (sevNow ? 170 : crit ? 130 : ev.power ? 100 : 70) : arm ? 55 : 0;
        return { stop, flash: { who: def, part, metal: !!arm && !hits.length }, go: () => {
        const r = land();
        if (r) r.big = sevNow || crit || (arm && arm.broke);
        return r || { big: arm && arm.broke };
        } };
        function land() {
        if (arm) armorFx(def, arm, spot(def, arm.part), dir, ev.power);
        if (def === 'e' && pendingCut && hits.length) {
          for (const [id, c] of Object.entries(pendingCut)) (cuts[id] ||= []).push({ ...c, bone: crit || sevNow });
          pendingCut = null;
          if (!hits.some(x => /severed|broken/.test(x.kind))) renderScene();
        }
        const cut = sevNow && grabLimb(def, (hits.find(x => x.kind === 'severed') || {}).part || part);
        if (hits.some(x => /severed|broken/.test(x.kind))) renderScene();
        if (cut) pending.push(dropLimb(def, cut));
        const at = spot(def, part);
        if (grab) setTimeout(() => SFX.grunt() || popText(ev.who, '擒住！', '#e0b858', grab.part), 250);
        popEvents(rest);
        if (hits.length) {
          const sev = hits.some(x => x.kind === 'severed');
          hurt(def);
          if (sev) SFX.sever(); else { SFX.flesh(ev.power); if (crit || hits.some(x => x.kind === 'broken')) SFX.crack(); }
          if (def === 'p' && !sev) SFX.grunt();
          if (def === 'e') { const n = hits.reduce((t, x) => t + (x.n || 0), 0); if (n > 0) dmgPop(n, crit, part); }
          else if (crit) popText(def, '暴擊！', '#ffcf4a', part, true);
          if (def === 'e' && rest.some(x => x.kind === 'cleave')) pending.push(cleaveAnim());
          // 怪物被砍：舊的噴血、鏡頭血漬都取消，改由劃砍的刀口表現（只留斷肢的斷口噴血）
          if (def === 'p') lensBlood(ev.power || crit ? 5 : 2, ev.power || crit);
          if (sev) {
            spray(at, dir, 34, true);
            // 斷口一陣一陣地噴血，配上慘叫
            [200, 450, 720, 1000, 1350, 1750, 2200].forEach((ms, i) => setTimeout(() => spray(spot(def, part), dir, 22 - i * 3, i < 3, false), ms));
            scream(def);
            pending.push(react(def, part, ev.power, false, true));
            cracks();
            return;
          }
          // 沒斷：刃卡在肉裡，拔出來時血跟著刃噴回攻擊者那邊
          if (def === 'p') spray(at, dir, ev.power ? 14 : 9, !!ev.power, true);
          addWound(def, part, at, ev.power);
          // 卡住的時候，被砍的部位被刃拖著輕輕抖
          const g = bodyOf(def)?.querySelector(`[data-part="${part}"] > .sw`);
          return {
            stuck: ev.who === 'p', // 只有騎士的刀會卡進肉裡
            yank: () => { if (def === 'p') spray(spot(def, part), -dir, ev.power ? 22 : 14, ev.power, false); if (g) g.style.transform = ''; },
            after: () => { if (ev.who !== 'p') spray(spot(def, part), dir, ev.power ? 16 : 10, ev.power, false); react(def, part, ev.power, false, false); cracks(); },
          };
        } else if (blocked) { SFX.clang(); sparks(at, dir); react(def, 'armL', false, true); popText(def, '格擋', '#c9d4dc'); }
        else if (dodged) { SFX.dodge(); popText(def, '閃避', '#b8d0e0'); react(def, 'torso', false, true); }
        }
      });
      await wait(120);
      // 怪物這一擊被閃過、還被抓住：左手伸出去扣住那條肢體，停在這個姿勢等玩家選
      const gr = rest.find(x => x.kind === 'grab');
      if (gr && VIEW !== 'front') { hold = holdPose(gr.part); await tween(200, k => applyHold(hold, easeOut(k))); }
      await Promise.all(pending); pending = []; // 等慘叫抽搐演完，才換下一個出手
    }
  }

  let busy = false;
  async function act(a) {
    if (!combat || combat.over || busy) return;
    if (a.type === 'grab') combat.doGrab(a.id);
    else if (a.type === 'moment') combat.doMoment(a.id);
    else if (combat.grab || combat.moment) return;
    else combat.doRound(a);
    const evs = combat.events;
    if (document.getElementById('knb')) {
      busy = true;
      combat.events = [];
      try { await playRound(evs); } finally { busy = false; }
      combat.events = evs;
    }
    renderFight();
  }
  // 處決的一刀：手腳飛出去、肚子破開、頭斬下
  async function execStrike(part) {
    const e = combat.e;
    if (part !== 'head' && part !== 'torso' && e.parts[part].state === 'severed') return;
    if (part === 'torso' && e.gutted) return;
    combat.execCut(part);
    const evs = combat.events; combat.events = [];
    busy = true;
    try {
      if (evs.some(x => x.kind === 'exec')) await playExec('behead');
      else {
        await swing('p', true, () => {
          const at = spot('e', part);
          if (part === 'torso') { SFX.flesh(true); SFX.sever(); spray(at, 1, 30, true); [300, 700, 1200].forEach(ms => setTimeout(() => spray(spot('e', 'torso'), 1, 14, false, false), ms)); lensBlood(3, true); renderScene(); kneel(bodyOf('e')); return; }
          const c = grabLimb('e', part);
          SFX.sever(); spray(at, 1, 34, true); lensBlood(5, true); scream('e');
          [250, 600, 1000].forEach((ms, i) => setTimeout(() => spray(spot('e', part), 1, 20 - i * 4, i < 2, false), ms));
          renderScene(); kneel(bodyOf('e'));
          if (c) pending.push(dropLimb('e', c));
        }, () => spot('e', part));
        await Promise.all(pending); pending = [];
      }
    } finally { busy = false; }
    combat.events = evs.filter(x => !['swing', 'severed', 'gut', 'exec'].includes(x.kind));
    renderFight();
  }
  function strike(part) {
    if (combat && !combat.over && !busy && combat.moment && combat.moment.type === 'execute') return execStrike(part);
    if (!combat || combat.over || busy || combat.grab || combat.moment) return;
    act({ type: power ? 'power' : 'attack' }); // 不選部位：引擎依武器自動挑
  }

  // ── 劃砍：滑鼠（或手指）在怪物身上劃一刀 ─────────────────
  // 劃過哪個部位就砍哪裡（頭優先，其次劃過最多的部位）；劃得越快越重（×0.85–1.2）。
  // 命中時，劃過的每個部位都在皮上留下刀痕（ART 的 CUTS，部位座標）。
  let slash = null;
  const trail = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  trail.id = 'slash'; document.body.appendChild(trail);
  const canSlash = () => combat && !combat.over && !busy && !combat.grab && !combat.moment && document.getElementById('mob');
  // 舉劍：按攻擊（或 A）進入備戰，騎士把武器舉到右後方等你揮；再按一次放下
  const READY = () => { const twoH = (WEAPONS[drawEq(gear).weapon] || {}).hands === 2;
    return { A1: { x: -22, y: 12, z: 1.02, lean: -5, tw: -0.11, sy: -0.03, nod: -4, arm: -62, off: twoH ? -52 : 24, leg: 0, kick: 0 },
      A2: { x: 58, y: -32, z: 0.9, lean: 7, tw: 0.07, sy: 0.02, nod: 6, arm: 16, off: twoH ? 14 : -30, leg: 0, kick: 0 } }; };
  function setReady(on) {
    if (!combat || combat.over || busy || combat.moment || combat.grab) on = false;
    if (ready === on) return;
    ready = on; dragPose = null;
    const PS = poser('p'); if (!PS) return;
    const { A1 } = READY();
    tween(on ? 200 : 160, k => PS.pose(PS.mix(PS.Z, A1, on ? easeOut(k) : 1 - k))).then(() => { if (!ready && bodyOf('p') === PS.b) { PS.b.removeAttribute('transform'); Object.values(PS.P).forEach(q => q && q.sw.removeAttribute('transform')); } });
    document.querySelectorAll('[data-atk]').forEach(b => b.classList.toggle('on', on));
    $('fight').classList.toggle('readying', on);
  }
  // 劍跟著游標：以右肩為圓心，游標在哪個方向，刀就指向哪裡；越往右下（怪物那邊），身體越往前送
  function aimTo(cx, cy) {
    const PS = poser('p'); if (!PS || !PS.P.armR) return;
    const sw = PS.P.armR.g, m = sw.getScreenCTM(); if (!m) return;
    const sx = m.a * PS.P.armR.px + m.c * PS.P.armR.py + m.e, sy = m.b * PS.P.armR.px + m.d * PS.P.armR.py + m.f;
    const ang = Math.atan2(cy - sy, cx - sx) * 180 / Math.PI; // 上 = −90、右 = 0、下 = 90
    const arm = Math.max(-100, Math.min(70, ang + 74)), k = Math.max(0, Math.min(1, (arm + 62) / 132)) * 0.6; // arm 0 時刀尖朝 −74°：讓刀直接指向游標
    const { A1, A2 } = READY(), q = PS.mix(A1, A2, k); q.arm = arm;
    PS.pose(q); dragPose = q;
  }
  $('fight').addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('button, .dock, .hud, #log') || !canSlash() || !ready) return;
    slash = { pts: [[e.clientX, e.clientY, performance.now()]], budget: cutDepth() };
    aimTo(e.clientX, e.clientY);
    e.preventDefault();
  });
  window.addEventListener('pointermove', e => {
    if (!slash) return;
    const l = slash.pts[slash.pts.length - 1];
    if (Math.hypot(e.clientX - l[0], e.clientY - l[1]) < 4) return;
    slash.pts.push([e.clientX, e.clientY, performance.now()]);
    aimTo(e.clientX, e.clientY);
    trail.innerHTML = `<polyline points="${slash.pts.slice(-10).map(p => p[0] + ',' + p[1]).join(' ')}" class="tr"/>`;
  });
  // 一刀能砍多深（怪物身上的長度，換成螢幕像素）：刀是從側面砍進一個立體的身體，砍進去就停住，不會一刀把整隻劈開。
  // 看武器（基礎傷害、重量、雙手）與力量：長劍大約砍穿手臂再進身體一點，雙手巨劍能砍進半個身體。
  let depthLocal = 40;
  // 完美一刀：劃得夠快又夠直（弦長／路徑 ≥ 0.93、≥ 1.4 px/ms）——必爆擊、深度 ×1.7
  const perfectOf = pts => { if (pts.length < 3) return false; let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const a = pts[0], b = pts[pts.length - 1], ch = Math.hypot(b[0] - a[0], b[1] - a[1]), sp = len / Math.max(1, b[2] - a[2]); return len > 60 && ch / len >= 0.93 && sp >= 1.4; };
  function cutDepth() {
    const w = WEAPONS[drawEq(gear).weapon] || {}, str = combat.p.attrs.str || 10;
    const lv = (run && run.lvl) || 1;
    const local = Math.max(14, 10 + (w.base || 6) * 2.5 + (w.weight || 1) * 6 + (str - 10) * 1.5 + (w.hands === 2 ? 12 : 0) + (lv - 1) * 6); // 每升一級多砍深 6
    depthLocal = local;
    const m = document.getElementById('mob') && document.getElementById('mob').getScreenCTM();
    return local * (m ? Math.hypot(m.a, m.b) : 1);
  }
  // 刀劃過怪物就砍下去：刀痕穿過怪物、從另一邊出來的當下就出手（不用等放開）；停在牠身上放開也算砍
  const fadeTrail = pts => {
    trail.innerHTML = `<polyline points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}" class="tr"/>`;
    requestAnimationFrame(() => trail.firstChild && trail.firstChild.classList.add('fade'));
    setTimeout(() => { if (!slash) trail.innerHTML = ''; }, 260);
  };
  const back = () => { const PS = poser('p'); if (PS) { const from = dragPose || READY().A1; tween(140, k => PS.pose(PS.mix(from, READY().A1, k))); } dragPose = null; };
  const onMon = (x, y) => document.elementsFromPoint(x, y).some(el => el.closest && el.closest('#mo [data-part]'));
  window.addEventListener('pointermove', e => {
    const s = slash; if (!s || s.pts.length < 2) return;
    const [x, y] = s.pts[s.pts.length - 1], [px, py] = s.pts[s.pts.length - 2];
    if (onMon(x, y)) { s.touched = true; s.over = (s.over || 0) + Math.hypot(x - px, y - py); }
    else if (s.touched) return cutNow();
    if (s.over >= s.budget * (perfectOf(s.pts) ? 1.7 : 1)) cutNow(); // 刀砍到底、卡住了：當下出手
  });
  function cutNow() { const s = slash; slash = null; fadeTrail(s.pts); if (!strikeSlash(s.pts, s.budget * (perfectOf(s.pts) ? 1.7 : 1))) back(); }
  window.addEventListener('pointerup', () => {
    const s = slash; slash = null;
    if (!s) return;
    fadeTrail(s.pts);
    if (!strikeSlash(s.pts, s.budget * (perfectOf(s.pts) ? 1.7 : 1))) { SFX.swing(false); back(); } // 放開時還沒碰到怪物：揮空
  });
  function strikeSlash(pts, budget = 1e9) {
    if (pts.length < 2 || !canSlash()) return false;
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (len < 30) return false;
    // 沿著刀痕取樣，看劃過哪些部位
    const count = {}, samples = [];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5));
      for (let k = 0; k <= n; k++) samples.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]);
    }
    // 每個取樣點：最上層是哪個部位（算砍哪裡），以及底下疊著哪些部位（算每個部位自己的輪廓進出點）
    let stack = samples.map(([x, y]) => [...new Set(document.elementsFromPoint(x, y).map(el => el.closest && el.closest('#mo [data-part]')).filter(Boolean).map(g => g.dataset.part))]);
    // 刀砍進去就停：從碰到怪物那一點開始，在牠身上走滿 budget 就截斷，後面的刀痕不算
    let first = stack.findIndex(ids => ids.length), used = 0, cut = samples.length;
    for (let i = Math.max(1, first + 1); first >= 0 && i < samples.length; i++) {
      if (stack[i].length || stack[i - 1].length) used += Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]);
      if (used >= budget) { cut = i + 1; break; }
    }
    samples.length = cut; stack = stack.slice(0, cut);
    let tIn = -1, tOut = -1;
    for (let i = 1; i < stack.length; i++) { const a0 = stack[i - 1].includes('torso'), a1 = stack[i].includes('torso'); if (!a0 && a1 && tIn < 0) tIn = i; if (a0 && !a1 && tIn >= 0) { tOut = i - 1; break; } }
    const tb = document.querySelector('#mob [data-part="torso"]'), tw = tb ? tb.getBoundingClientRect().width : 1e9;
    const cleave = tIn >= 0 && tOut > tIn && Math.hypot(samples[tOut][0] - samples[tIn][0], samples[tOut][1] - samples[tIn][1]) >= tw * 0.6 ? [samples[tIn], samples[tOut]] : null;
    stack.forEach(ids => { if (ids[0]) count[ids[0]] = (count[ids[0]] || 0) + 1; });
    const ids = Object.keys(count).filter(id => combat.e.parts[id] && combat.e.parts[id].state !== 'severed');
    if (!ids.length) return false; // 沒砍到怪物，不算出手
    const part = cleave ? 'torso' : first >= 0 && ids.includes(stack[first][0]) ? stack[first][0] : ids.sort((a, b) => count[b] - count[a])[0]; // 砍中的是刀最先碰到的部位
    const speed = len / Math.max(60, pts[pts.length - 1][2] - pts[0][2]); // px/ms
    combat.p._slash = Math.max(0.85, Math.min(1.2, 0.85 + speed * 0.18));
    const perfect = perfectOf(pts);
    combat.p._depthK = Math.max(0.7, Math.min(3, depthLocal * (perfect ? 1.7 : 1) / 40)); // 砍得越深越痛：深度 40 = ×1
    combat.p._perfect = perfect; combat.p._cleave = !!cleave; cleaveLine = cleave; cleaveHtml = cleave && $('mo') ? $('mo').innerHTML : null;
    // 換成每個部位自己的座標，命中時刻在皮上；砍手腳時順便算出刀落在肢體哪一段
    const def = FRONT_MON[combat.monsterId] && FRONT_MON[combat.monsterId](mEq());
    pendingCut = {};
    for (const id of ids) {
      const sw = document.querySelector(`#mob [data-part="${id}"] > .sw`), m = sw && sw.getScreenCTM();
      if (!m) continue;
      const inv = m.inverse(), pt = trail.createSVGPoint();
      const loc = samples.map(([x, y]) => { pt.x = x; pt.y = y; const q = pt.matrixTransform(inv); return [q.x, q.y]; });
      const w = 7 + combat.p._slash * 4;
      // 刀進出輪廓的地方：整塊肉被削掉，留一個往裡面縮的 V 形缺口
      const notch = [];
      for (let i = 1; i < loc.length; i++) {
        const a0 = stack[i - 1].includes(id), a1 = stack[i].includes(id);
        if (a0 === a1) continue;
        const P0 = loc[a1 ? i : i - 1], Q = loc[Math.min(loc.length - 1, i + 1)], R0 = loc[Math.max(0, i - 2)];
        let dx = Q[0] - R0[0], dy = Q[1] - R0[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        const sg = a1 ? 1 : -1, ix = dx * sg, iy = dy * sg, nx = -dy, ny = dx, half = w * 1.1, depth = w * 2.4;
        notch.push([[P0[0] - ix * 4 + nx * half, P0[1] - iy * 4 + ny * half], [P0[0] - ix * 4 - nx * half, P0[1] - iy * 4 - ny * half], [P0[0] + ix * depth, P0[1] + iy * depth]]
          .map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '));
      }
      pendingCut[id] = { d: 'M' + loc.filter((_, i) => i % 2 === 0).map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L'), w, notch };
      const ax = id === part && def && ART.limbAxis(def, id);
      if (ax) {
        const ts = [];
        for (const [qx, qy] of loc) {
          let best = 1e9, bt = 0;
          for (let k = 0; k < 3; k++) { const A = ax[k], B = ax[k + 1], dx = B[0] - A[0], dy = B[1] - A[1], l2 = dx * dx + dy * dy || 1;
            const f = Math.max(0, Math.min(1, ((qx - A[0]) * dx + (qy - A[1]) * dy) / l2)), d = Math.hypot(qx - A[0] - dx * f, qy - A[1] - dy * f);
            if (d < best) { best = d; bt = k + f; } }
          if (best < 16) ts.push(bt);
        }
        if (ts.length) { ts.sort((a, b) => a - b); combat.p._slashT = ts[ts.length >> 1]; }
      }
    }
    if (!dragPose) dragPose = READY().A1;
    ready = false; $('fight').classList.remove('readying'); document.querySelectorAll('[data-atk]').forEach(b => b.classList.remove('on'));
    act({ type: 'attack', part });
    return true;
  }

  $('fight').addEventListener('click', e => {
    const b = e.target.closest('button');
    const g = e.target.closest('#mo [data-part]');
    if (g && !b) { if (combat && combat.moment && combat.moment.type === 'execute') strike(g.dataset.part); return; }
    if (!b || b.disabled) return;
    if (b.dataset.tgt) strike(b.dataset.tgt);
    else if (b.dataset.atk) setReady(!ready);
    else if (b.dataset.mode) { power = b.dataset.mode === '1'; renderFight(); }
    else if (b.dataset.act) act({ type: b.dataset.act });
    else if (b.dataset.grab) act({ type: 'grab', id: b.dataset.grab });
    else if (b.dataset.moment) act({ type: 'moment', id: b.dataset.moment });
    else if (b.id === 'onward') afterFight();
  });

  // 戰報：平常收起來，按左下角的卷軸打開
  $('logbtn').innerHTML = ICONS.img('scroll');
  $('logbtn').addEventListener('click', e => {
    e.stopPropagation();
    const L = $('log'); L.hidden = !L.hidden; $('logbtn').classList.toggle('on', !L.hidden);
    if (!L.hidden) L.scrollTop = L.scrollHeight;
  });
  // 滑過圖示時顯示說明（data-tip 可以有 <b>）
  const tipEl = $('tip');
  document.addEventListener('pointerover', e => {
    if ($('fight').classList.contains('readying')) { tipEl.hidden = true; return; } // 舉劍揮砍時不跳說明
    const t = e.target.closest('[data-tip]');
    if (!t || e.pointerType === 'touch') { tipEl.hidden = true; return; }
    tipEl.innerHTML = t.dataset.tip; tipEl.hidden = false;
    const r = t.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    const x = clamp(r.left + r.width / 2 - w / 2, 6, innerWidth - w - 6);
    const y = r.top - h - 8 > 4 ? r.top - h - 8 : r.bottom + 8;
    tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
  });
  document.addEventListener('pointerdown', () => { tipEl.hidden = true; });

  // 滑過清單或怪物身上的部位時互相標示
  $('fight').addEventListener('pointerover', e => {
    const t = e.target.closest('[data-tgt], #mo [data-part]');
    const id = t ? (t.dataset.tgt || t.dataset.part) : null;
    if (id === hover) return;
    hover = id;
    document.querySelectorAll('#mo .hov, .tgt.hov').forEach(x => x.classList.remove('hov'));
    if (id) document.querySelectorAll(`#mo [data-part="${id}"], .tgt[data-tgt="${id}"]`).forEach(x => x.classList.add('hov'));
  });

  document.addEventListener('keydown', e => {
    if (!combat || combat.over || e.metaKey || e.ctrlKey || e.altKey) return;
    const i = KEYS_ATTACK.indexOf(e.key);
    if (combat.grab) { const o = combat.grabOptions()[i]; if (o) act({ type: 'grab', id: o.id }); return; }
    if (combat.moment && combat.moment.type === 'execute') { if (i >= 0) execStrike(PARTS[i].id); return; }
    if (combat.moment) { const o = combat.momentOptions()[i]; if (o) act({ type: 'moment', id: o.id }); return; }
    if (i >= 0) return strike();

    const k = e.key.toLowerCase();
    if (k === 'a' || k === ' ') { e.preventDefault(); return setReady(!ready); }
    if (k === 'escape') return setReady(false);

    if (k === 'r') act({ type: 'rest' });
    else if (k === 'e') act({ type: 'evade' });
    else if (k === 'b' && combat.p.bandages && combat.p.bleed) act({ type: 'bandage' });
  });

  // ---------- 一局：地圖、房間 ----------

  const PNAME = { head: '頭', armR: '右臂', armL: '左臂', legR: '右腿', legL: '左腿' };
  function showRun() {
    combat = null; gear = run.eq;
    only('run');
    $('sub').textContent = `${REGIONS[run.region].name}　·　` + (run.over ? '出征結束' : `第 ${Math.max(0, run.row + 1)} / ${RUN_ROWS} 間`);
    renderRun();
    window.scrollTo({ top: 0 });
  }

  const ROOM_ICON = { fight: 'fight', elite: 'elite', event: 'event', camp: 'camp', shop: 'shop', trap: 'trap', chest: 'chest', shrine: 'candle', boss: 'boss' };
  const TAB_ICON = { board: 'board', go: 'fight', smith: 'anvil', doctor: 'potion', church: 'church' };
  // 錢幣、繃帶、藥水、骨折、等級：圖示＋數字
  const stock = (h, fr) => `<span class="stock">
      <span data-tip="錢幣">${ICONS.img('coin', 'm')}<b>${h.gold}</b></span>
      <span data-tip="繃帶">${ICONS.img('bandage', 'm')}<b>${h.bandages}</b></span>
      <span data-tip="藥水">${ICONS.img('potion', 'm')}<b>${h.potions}</b></span>
      <span data-tip="<b>骨折</b>${fr.length ? fr.map(id => PNAME[id]).join('、') : '沒有'}" class="${fr.length ? 'bad' : ''}">${ICONS.img('bone', 'm')}<b>${fr.length || '—'}</b></span>
      <span data-tip="等級${h.points ? `<br>${h.points} 點可分配` : ''}">${ICONS.img('xp', 'm')}<b>${h.lvl}</b>${h.points ? `<em>+${h.points}</em>` : ''}</span></span>`;
  function renderRun() {
    const { f, d } = runStats(run);
    const hp = run.hp ?? d.maxHP, san = run.san ?? f.maxSan;
    const fr = fractures(run);
    $('runbar').innerHTML = `${meter('hp', '生命', hp, d.maxHP)}
      ${stock(run, fr)}
      <button class="ib sm" id="drink" data-tip="<b>喝藥水</b>回復 40% 生命" aria-label="喝藥水" ${run.potions && hp < d.maxHP && !run.over ? '' : 'disabled'}>${ICONS.img('potion')}</button>
      ${!run.over && (!room || room.done) ? `<button class="ib sm" id="retreat" data-tip="<b>撤退回城</b>保住撿到的東西，放棄首領" aria-label="撤退回城">${ICONS.img('retreat')}</button>` : ''}
      <span class="goalline">委託：${town.quests.filter(q => q.region === run.region).map(q => esc(questGoal(q)) + `（${Math.min(q.n, (q.prog || 0) + (q.kind === 'boss' ? (run.tally.boss ? 1 : 0) : run.tally[q.kind]))} / ${q.n}）`).join('　') || '這裡沒有接到委託'}</span>
      <div class="rel">${run.relics.map(k => `<span title="${esc(RELICS[k].note)}">${esc(RELICS[k].name)}：${esc(RELICS[k].note)}</span>`).join('')}</div>`;

    const canMove = !run.over && (!room || room.done);
    $('map').innerHTML = run.map.map((row, r) => `<div class="row"><span class="n">${r + 1}</span>${row.map((n, c) => {
      const cls = r < run.row ? 'done' : r === run.row ? (c === run.col ? 'here' : 'done') : r === run.row + 1 && canMove ? 'next' : '';
      return `<button class="node ${cls} ${n.type}" data-r="${r}" data-c="${c}" data-tip="<b>${ROOMS[n.type].name}</b>${ROOMS[n.type].note}${n.arena ? `<br>${esc(ARENAS[n.arena].name)}：${esc(ARENAS[n.arena].note)}` : ''}" ${cls === 'next' ? '' : 'disabled'}>${ICONS.img(ROOM_ICON[n.type], 'm')}<b>${ROOMS[n.type].name}</b>${n.arena ? `<em class="arena">${ARENAS[n.arena].name}</em>` : ''}</button>`;
    }).join('')}</div>`).join('');

    $('room').innerHTML = `<div class="room">${roomHtml()}</div>`;
    $('char').innerHTML = charHtml(run, room && room.type === 'shop' && !room.done);
  }

  const SLOTN = { weapon: '武器', shield: '盾', head: '頭盔', under: '內襯', torso: '身甲', coat: '外衣', arms: '臂甲', legs: '腿甲' };
  const EQ_SLOTS = ['weapon', 'shield', 'head', 'under', 'torso', 'coat', 'arms', 'legs'];
  // 一件護甲的防護總和（連它順便護住的手臂、腿一起算）
  const protSum = (slot, id) => { const a = slot === 'shield' ? null : ARMOR[slot][id]; if (!a) return 0; let n = a.prot.slash + a.prot.pierce + a.prot.blunt; for (const k in a.covers || {}) n += a.covers[k].slash + a.covers[k].pierce + a.covers[k].blunt; return n; };
  // 身上穿齊的年代形制
  const eraHtml = f => [...f.eras].map(id => `<p class="setbonus">年代形制：<b>${ERAS[id].name}（${ERAS[id].year}）</b>　${ERAS[id].bonus}</p>`).join('');
  // 每個身體部位疊起來的總防護
  const protRow = d => `<div class="protrow">${[['head', '頭'], ['torso', '軀幹'], ['arms', '手臂'], ['legs', '腿']].map(([k, n]) => { const p = d.prot(k); return `<span>${n} <b>${p.slash}/${p.pierce}/${p.blunt}</b></span>`; }).join('')}<small>斬/刺/鈍</small></div>`;
  // 背包物品跟身上那件比：護甲比防護總和，武器比傷害，盾比格擋
  function compare(it, run) {
    let a, b, unit = '';
    if (it.slot === 'weapon') {
      const W = WEAPONS[it.id], dm = k => wpDmg(WEAPONS[k], run.attrs);
      a = dm(it.id); b = dm(run.eq.weapon);
      const d = Math.round((a - b) * 10) / 10, warn = [];
      if (W.req > run.attrs.str) warn.push(`力量不足 ${W.req - run.attrs.str}：命中 -${(W.req - run.attrs.str) * 5}`);
      if (W.reqAgi > run.attrs.agi) warn.push(`敏捷不足 ${W.reqAgi - run.attrs.agi}`);
      if (W.hands === 2 && run.eq.shield !== 'none' && WEAPONS[run.eq.weapon].hands !== 2) warn.push('雙手：要放下盾');
      const acc = (W.acc || 0) - (WEAPONS[run.eq.weapon].acc || 0);
      return `<span class="cmp ${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">傷害 ${b.toFixed(1)} → ${a.toFixed(1)}（${d > 0 ? '+' : ''}${d || '相同'}）</span>${acc ? `<span class="cmp ${acc > 0 ? 'up' : 'dn'}">命中 ${acc > 0 ? '+' : ''}${acc}</span>` : ''}${warn.map(w => `<span class="cmp dn">${w}</span>`).join('')}`;
    }
    else if (it.slot === 'shield') { a = SHIELDS[it.id].block; b = SHIELDS[run.eq.shield].block; unit = '% 格擋'; }
    else { a = protSum(it.slot, it.id); b = protSum(it.slot, run.eq[it.slot]); unit = ' 防護'; }
    const d = Math.round((a - b) * 10) / 10;
    return d ? `<span class="cmp ${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : ''}${d}${unit}</span>` : '<span class="cmp">相同</span>';
  }

  // ---------- 暗黑風格的物品說明 ----------
  // 稀有度：武器看等級；護甲看價格（越好的越貴）
  const RNAME = ['', '粗製', '普通', '精良', '名匠'];
  const gradeOf = it => it.kind === 'weapon' ? (WEAPONS[it.id].grade || 2) : it.kind === 'armor' ? (p => p < 35 ? 1 : p < 60 ? 2 : p < 85 ? 3 : 4)(armorPrice(it.slot, it.id)) : 2;
  const tipKey = (it, price) => `${it.kind}|${it.slot || ''}|${it.id || ''}|${price ?? ''}`;
  // 一件物品的完整說明：名字依稀有度上色、數值置中、沒達到的需求變紅
  function itemTip(it, hero, opt = {}) {
    if (it.kind === 'supply') { const t = describe(it); return `<div class="tip"><b class="r2">${esc(t.title)}</b><p>${esc(t.note)}</p>${opt.price != null ? `<p class="price">價格：${opt.price} 幣</p>` : ''}</div>`; }
    const g = gradeOf(it), L = [], a = hero.attrs;
    let head = '', hist = '', en = '';
    if (it.kind === 'weapon') {
      const W = WEAPONS[it.id];
      head = W.name;
      L.push(`<span class="dim">${W.blade ? '劍' : { axe: '斧', blunt: '錘', pole: '長柄' }[W.fam] || '武器'}・${W.hands === 2 ? '雙手' : '單手'}・${W.weight} kg${W.years ? '・' + W.years : ''}</span>`);
      L.push(`${DMG[W.type]}擊傷害：<b>${wpDmg(W, a).toFixed(1)}</b>`);
      if (W.acc) L.push(`命中 ${W.acc > 0 ? '+' : ''}${W.acc}`);
      if (W.crit) L.push(`暴擊率 +${W.crit}%`);
      const sp = W.sp || {}, SPN = { reach: v => `閃避 +${v}（長度）`, limb: v => `砍手腳傷害 ×${v}`, head: v => `打頭傷害 ×${v}`, holy: v => `對不死與邪物傷害 ×${v}`, stun: v => `暈眩機率 ${v}%`, unblock: () => '扯開盾牌（格擋減半）', bleed: v => `出血機率 ${v}%` };
      for (const k in sp) if (SPN[k]) L.push(`<span class="magic">${SPN[k](sp[k])}</span>`);
      L.push(`<span class="${a.str < W.req ? 'bad' : ''}">需要力量：${W.req}</span>`);
      if (W.reqAgi) L.push(`<span class="${a.agi < W.reqAgi ? 'bad' : ''}">需要敏捷：${W.reqAgi}</span>`);
      hist = W.note;
    } else {
      const sh = it.slot === 'shield', A = sh ? SHIELDS[it.id] : ARMOR[it.slot][it.id];
      head = A.name; en = A.en || '';
      L.push(`<span class="dim">${SLOTN[it.slot]}・${A.weight} kg${A.years ? '・' + A.years : ''}</span>`);
      if (sh) L.push(`格擋：<b>${A.block}%</b>`);
      else {
        L.push(`防護　斬 <b>${A.prot.slash}</b>　刺 <b>${A.prot.pierce}</b>　鈍 <b>${A.prot.blunt}</b>`);
        for (const k in A.covers || {}) { const c = A.covers[k]; L.push(`<span class="magic">連帶護住${{ arms: '手臂', legs: '腿' }[k]} ${c.slash}/${c.pierce}/${c.blunt}</span>`); }
        if (A.eva) L.push(`<span class="magic">閃避 +${A.eva}</span>`);
      }
      const era = Object.values(ERAS).filter(E => Object.values(E.need).some(l => l.includes(it.id)));
      if (era.length) L.push(`<span class="set">形制：${era.map(E => E.name).join('、')}</span>`);
      hist = A.note || '';
    }
    return `<div class="tip"><b class="r${g}">${esc(head)}</b>${en ? `<em>${esc(en)}</em>` : ''}<small class="r${g}">${RNAME[g]}</small>
      ${L.map(x => `<p>${x}</p>`).join('')}
      ${opt.cmp ? `<div class="cmps">${compare({ ...it, slot: it.kind === 'weapon' ? 'weapon' : it.slot }, hero)}</div>` : ''}
      ${hist ? `<p class="hist">${esc(hist)}</p>` : ''}
      ${opt.price != null ? `<p class="price">價格：${opt.price} 幣</p>` : ''}${opt.sell != null ? `<p class="price">賣價：${opt.sell} 幣</p>` : ''}</div>`;
  }
  // 滑鼠移到有 data-item 的格子上：浮出說明框（手機沒有滑鼠，就看點選後的說明框）
  const itemTipEl = document.createElement('div'); itemTipEl.id = 'tipbox'; itemTipEl.hidden = true; document.body.appendChild(itemTipEl);
  const tipHero = () => (run && !$('run').hidden ? run : town && town.hero);
  document.addEventListener('mouseover', e => {
    const el = e.target.closest && e.target.closest('[data-item]');
    if (!el || !matchMedia('(hover: hover)').matches) { itemTipEl.hidden = true; return; }
    const [kind, slot, id, price] = el.dataset.item.split('|'), h = tipHero();
    if (!h) return;
    const it = kind === 'supply' ? [...SUPPLIES].find(o => o.id === id || describe(o).title === id) || { kind, id } : { kind, slot: slot || undefined, id };
    itemTipEl.innerHTML = itemTip(it, h, { cmp: el.dataset.cmp === '1', price: price === '' ? null : +price });
    itemTipEl.hidden = false;
    const r = el.getBoundingClientRect(), w = itemTipEl.offsetWidth, hh = itemTipEl.offsetHeight;
    let x = r.left + r.width / 2 - w / 2, y = r.top - hh - 8;
    if (y < 8) y = r.bottom + 8;
    itemTipEl.style.left = clamp(x, 8, innerWidth - w - 8) + 'px'; itemTipEl.style.top = clamp(y, 8, innerHeight - hh - 8) + 'px';
  });
  document.addEventListener('scroll', () => { itemTipEl.hidden = true; }, true);

  function charHtml(run, sell) {
    const { f, d } = runStats(run);
    const need = xpNeed(run.lvl);
    const ups = run.points && !run.over ? `<p>升級了！分配屬性點（剩 ${run.points} 點）：</p><div class="ups">${ATTRS.map(a => `<button data-up="${a.id}" ${run.attrs[a.id] >= ATTR_CAP ? 'disabled' : ''}>${a.name} ${run.attrs[a.id]} → ${run.attrs[a.id] + 1}<small>${a.note}</small></button>`).join('')}</div>` : '';
    // 暗黑風格的裝備欄：每格一個圖示，點一下在下方看詳細
    const itemOf = slot => { const id = run.eq[slot]; return slot === 'weapon' ? { kind: 'weapon', slot, id } : id === 'none' ? null : { kind: 'armor', slot, id }; };
    if (sel && ((sel.bag != null && !run.bag[sel.bag]) || (sel.slot && !itemOf(sel.slot)))) sel = null;
    const slots = EQ_SLOTS.map(slot => {
      const it = itemOf(slot), on = sel && sel.slot === slot;
      return `<button class="d2s s-${slot}${on ? ' on' : ''}${it ? ' r' + gradeOf(it) : ''}" data-sels="${slot}" ${it ? `data-item="${tipKey(it)}"` : `title="${SLOTN[slot]}（空）"`}>${it ? ART.itemIcon(it) : `<i>${SLOTN[slot]}</i>`}</button>`;
    }).join('');
    const shop = sell;
    const cells = Array.from({ length: BAG_MAX }, (_, i) => { const it = run.bag[i];
      if (!it) return '<div class="d2c"></div>';
      const dmg = compare(it, run), better = /cmp up/.test(dmg.split('</span>')[0]);
      return `<button class="d2c full r${gradeOf(it)}${sel && sel.bag === i ? ' on' : ''}${better ? ' better' : ''}" data-selb="${i}" data-item="${tipKey(it)}" data-cmp="1">${ART.itemIcon(it)}</button>`; }).join('');
    // 選中的物品：名稱、數值、跟身上那件比較、能做的事
    let info = '<p class="it d2hint">點一下裝備欄或背包裡的物品看詳細。綠框是比身上那件好的。</p>';
    if (sel) {
      const it = sel.slot ? itemOf(sel.slot) : run.bag[sel.bag], t = describe(it);
      const acts = run.over ? '' : sel.slot ? (sel.slot !== 'weapon' && run.bag.length < BAG_MAX ? `<button data-off="${sel.slot}">卸下</button>` : '')
        : `<button class="eq" data-eq="${sel.bag}">裝備</button>${shop ? `<button data-sell="${sel.bag}">賣 ${sellPrice(it)} 幣</button>` : `<button data-drop="${sel.bag}">丟掉</button>`}`;
      const dmg = it.slot === 'weapon' ? `<span class="cmp">傷害 ${wpDmg(WEAPONS[it.id], run.attrs).toFixed(1)}</span>` : '';
      info = `<div class="d2info">${itemTip(it, run, { cmp: !sel.slot, sell: sel.slot ? null : sellPrice(it) })}<div class="d2act">${acts}</div></div>`;
    }
    const bag = `<div class="d2bag">${cells}</div>${info}`;
    const offer = !run.over && talentOffer(run);
    const tal = offer ? `<p>天賦樹：選一個${offer.some(k => TALENT_TREE.classes[k]) ? '職業（之後只能走這條路）' : ''}：</p><div class="ups">${offer.map(k => `<button data-tal="${k}">${TALENTS[k].name}<small>${TALENTS[k].note}</small></button>`).join('')}</div>` : '';
    const have = run.talents || [], cls = Object.keys(TALENT_TREE.classes).find(c => have.includes(c));
    const node = (k, lvl) => { const on = have.includes(k), lock = run.lvl < lvl; return `<span class="tn${on ? ' on' : ''}${lock ? ' lock' : ''}" data-tip="<b>${TALENTS[k].name}</b>${esc(TALENTS[k].note)}">${TALENTS[k].name}</span>`; };
    const row = t => `<div class="tr"><i>${t.lvl}</i>${t.opts.map(k => node(k, t.lvl)).join('<em>／</em>')}</div>`;
    const branch = c => `<div class="tb${cls === c ? ' on' : cls ? ' off' : ''}"><div class="tr"><i>${TALENT_TREE.classLvl}</i>${node(c, TALENT_TREE.classLvl)}</div>${TALENT_TREE.classes[c].map(row).join('')}</div>`;
    const extra = have.filter(k => !talentTiers(have).some(t => t.opts.includes(k)) && !Object.values(TALENT_TREE.classes).flat().some(t => t.opts.includes(k)));
    const owned = `<div class="ttree"><div class="tb">${TALENT_TREE.base.map(row).join('')}</div><div class="tcls">${Object.keys(TALENT_TREE.classes).map(branch).join('')}</div></div>`
      + (extra.length ? `<p class="it">舊天賦：${extra.map(k => TALENTS[k].name).join('、')}</p>` : '');
    return `<h2>角色</h2>
      <div class="lvl"><b>等級 ${run.lvl}</b><span class="xp"><i style="width:${run.xp / need * 100}%"></i></span><span class="it">經驗 ${run.xp} / ${need}</span></div>
      ${ups}${tal}
      <div class="tals">${owned || '<span class="it">還沒有天賦</span>'}</div>
      <div class="d2">
        <div class="d2eq">${slots}</div>
        <div class="d2stats">${ATTRS.map(a => `<span>${a.name}<b>${run.attrs[a.id]}</b></span>`).join('')}
          <span>傷害<b>${d.dmg.toFixed(1)}</b></span><span>命中<b>${Math.round(d.acc)}</b></span><span>閃避<b>${Math.round(d.eva)}</b></span><span>負重<b>${d.tier.name}</b></span></div>
        ${protRow(d)}${eraHtml(f)}
        <h3 class="d2h">背包 <span class="it">${run.bag.length} / ${BAG_MAX}</span></h3>
        ${bag}
      </div>`;
  }

  const offerBtn = (o, i, extra = '', dis = false) => { const t = o.kind === 'setbone' ? { title: '接骨', sub: '服務', note: '治好所有骨折' } : describe(o); return `<button class="offer" data-o="${i}" ${dis ? 'disabled' : ''}>${extra}<b>${esc(t.title)}</b><small>${esc(t.sub)}</small><span>${esc(t.note)}</span></button>`; };

  function roomHtml() {
    if (run.over) {
      const win = run.over === 'win';
      return `<h3>${win ? '你走出了地牢' : '你倒在了黑暗裡'}</h3>
        <p>${win ? `${esc(runBoss(run).name)}倒下了。你拖著一身的傷走上石階，外面在下雨。` : `你倒在第 ${run.row + 1} 間房間。黑暗裡有腳步聲靠近，有人抓住了你的腳踝……`}</p>
        <p>擊殺 ${run.kills} 隻怪物${win ? `・帶回 ${run.gold} 枚錢幣` : '・這趟撿到的東西和錢都會留在這裡'}</p>
        <button class="go" id="home">${win ? '回到鎮上' : '被拖回鎮上'}</button>`;
    }
    if (!room) return run.row < 0 ? `<h3>地牢入口</h3><p>石階往下延伸，盡頭有火光，也有別的東西。</p><p>從左邊的地圖選第一間房間。越往上越深。</p>` : `<h3>這裡暫時安全</h3><p>選擇下一間房間。</p>`;
    const res = room.result ? `<p class="result">${esc(room.result)}</p>` : '';
    if (room.type === 'loot') return `<h3>戰鬥結束</h3><p>經驗 +${room.xp}${room.lvMsg || ''}</p><p>你在屍體上搜出 <b style="color:var(--gold, #e0b858)">${room.gold} 枚錢幣</b>。（錢帶回鎮上，到鐵匠那裡換裝備）</p>${res}`;
    if (room.type === 'event') {
      const ev = EVENTS[room.idx];
      return `<h3>${esc(ev.title)}</h3><p>${esc(ev.text)}</p>${room.done ? res : `<div class="offers">${ev.choices.map((c, i) => `<button class="offer" data-ev="${i}" ${c.ok && !c.ok(run) ? 'disabled' : ''}><b>${esc(c.label)}</b></button>`).join('')}</div>`}`;
    }
    if (room.type === 'camp') {
      const fr = fractures(run);
      return `<h3>營火</h3><p>微弱的火光。你只有時間做一件事。</p>${room.done ? res : `<div class="offers">
        <button class="offer" data-camp="rest"><b>休息</b><span>回復 50% 生命</span></button>
        <button class="offer" data-camp="bone" ${fr.length ? '' : 'disabled'}><b>接骨</b><span>${fr.length ? '治好骨折（' + fr.map(id => PNAME[id]).join('、') + '），回復 20% 生命' : '你沒有骨折'}</span></button></div>`}`;
    }
    if (room.type === 'shop') return `<h3>商人</h3><p>一個披著斗篷的人坐在箱子上。「看看吧，騎士。錢對死人沒用。」</p>
      <div class="offers">${room.stock.map((o, i) => room.sold.includes(i) ? '' : offerBtn(o, i, `<i class="pr">${o.price} 幣</i>`, run.gold < o.price || (o.kind === 'setbone' && !fractures(run).length))).join('')}</div>${res}
      ${room.done ? '' : '<button class="chip" id="leave">離開</button>'}`;
    return '';
  }

  function enterNode(r, c) {
    run.row = r; run.col = c;
    const node = run.map[r][c];
    room = null;
    if (['fight', 'elite', 'boss'].includes(node.type)) { saveRun(); return startFight(node); }
    if (['event', 'trap', 'chest', 'shrine'].includes(node.type)) room = { type: 'event', idx: EVENTS.indexOf(pickEvent(run, node.type)) };
    if (node.type === 'camp') room = { type: 'camp' };
    if (node.type === 'shop') room = { type: 'shop', stock: shopStock(run), sold: [] };
    saveRun(); showRun();
  }

  function afterFight() {
    const c = combat;
    if (testing) { testing = false; run = null; return showTitle(); }
    if (c.over === 'lose') { run.over = 'dead'; saveRun(); return showRun(); }
    absorbFight(run, c); run.kills++; tallyFight(run, c);
    const ar = ARENAS[c.node.arena] || {};
    const xp = Math.round(XP_FOR[c.node.type] * (ar.xp || 1)), ups = gainXP(run, xp);
    const lvMsg = ups ? `　你升到了第 ${run.lvl} 級！（屬性點 +${ups * 2}，生命回復）` : '';
    if (c.node.type === 'boss') { run.over = 'win'; saveRun(); return showRun(); }
    const elite = c.node.type === 'elite';
    const gold = Math.round(fightGold(run, elite) * (c.goldMult || 1) * (ar.gold || 1));
    run.gold += gold;
    room = { type: 'loot', gold, xp, lvMsg, done: true };
    saveRun(); showRun();
  }

  $('run').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.eq != null || d.sell != null || d.drop != null || d.off != null) sel = null;
    if (d.r) return enterNode(+d.r, +d.c);
    if (b.id === 'retreat') { run.over = 'retreat'; return goHome(); }
    if (b.id === 'home') return goHome();
    if (b.id === 'drink') { run.potions--; heal(run, Math.round(runStats(run).d.maxHP * 0.4)); }
    else if (d.up) raise(run, d.up);
    else if (d.tal) learn(run, d.tal);
    else if (d.eq) { const m = equip(run, +d.eq); if (room) room.note = m; }
    else if (d.off) unequip(run, d.off);
    else if (d.drop) run.bag.splice(+d.drop, 1);
    else if (d.sell) { run.gold += sellPrice(run.bag[+d.sell]); run.bag.splice(+d.sell, 1); }
    else if (room && room.type === 'event' && d.ev) { room.result = EVENTS[room.idx].choices[+d.ev].go(run); room.done = true; }
    else if (d.camp) {
      const max = runStats(run).d.maxHP;
      if (d.camp === 'rest') { const h = heal(run, Math.round(max * 0.5)); const s2 = calm(run, 15); room.result = `你靠著牆睡了一會兒。（生命 +${h}）`; }
      if (d.camp === 'bone') { const n = fractures(run).map(id => PNAME[id]); run.parts = {}; const h = heal(run, Math.round(max * 0.2)); room.result = `你咬著皮帶，把${n.join('、')}的骨頭接了回去。（生命 +${h}）`; }
      if (d.camp === 'pray') { const s2 = calm(run, 35); room.result = `你對著火光禱告，直到手不再發抖。`; }
      room.done = true;
    }
    else if (room && room.type === 'shop' && d.o) {
      const o = room.stock[+d.o];
      if (run.gold < o.price) return;
      run.gold -= o.price; room.sold.push(+d.o);
      if (o.kind === 'setbone') { run.parts = {}; room.result = '商人替你接好了骨頭，手法熟練得讓人不安。'; }
      else if (!take(run, o)) { run.gold += o.price; room.sold.pop(); room.result = '背包滿了，先賣掉或丟掉一些東西。'; }
      else room.result = `你買下了${describe(o).title}。`;
    }
    else if (b.id === 'leave') { room.done = true; room.result = '你點點頭，走了。'; }
    else if (d.selb != null) sel = sel && sel.bag === +d.selb ? null : { bag: +d.selb };
    else if (d.sels) sel = sel && sel.slot === d.sels ? null : { slot: d.sels };
    else return;
    saveRun(); renderRun();
  });

  // ---------- 城鎮 ----------
  function goHome() {
    town.log = returnHome(town, run, run.over === 'dead' ? 'dead' : run.over === 'win' ? 'win' : 'retreat');
    if (run.over === 'retreat') town.log.unshift('你沿著來路退回地面。撿到的東西都還在。');
    run = null; room = null; saveRun(); saveTown(); tab = 'board'; showTown();
  }
  let endAt = 0;
  function showEnding() {
    only('intro');
    $('sub').textContent = '';
    if (endAt < ENDING.length) {
      $('intro').innerHTML = `<div class="story">${ENDING.slice(0, endAt + 1).map((t, i) => `<p style="${i < endAt ? 'animation:none;opacity:1' : ''}">${esc(t)}</p>`).join('')}
        <div><button class="go" id="e-next">……</button></div></div>`;
      return;
    }
    const h = town.hero;
    $('intro').innerHTML = `<div class="title ending"><h1>終</h1><p class="tagline">灰燼鎮得救了。</p>
      <div class="stats">${[['天數', town.day], ['出征', town.trips + ' 次'], ['殺死', (town.kills || 0) + ' 隻'], ['等級', h.lvl]].map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <p class="small">天賦：${(h.talents || []).map(t => TALENTS[t].name).join('、') || '無'}</p>
      <button class="go" id="e-stay">留在鎮上（繼續玩）</button>
      <button class="go alt" id="e-new">新的騎士</button></div>`;
  }
  function showTown() {
    combat = null;
    if (town.ending === 'pending') { endAt = 0; SFX.bell(); return showEnding(); }
    only('town');
    $('sub').textContent = `灰燼鎮　·　第 ${town.day} 天`;
    renderTown();
    window.scrollTo({ top: 0 });
  }
  let smithTab = 'era';
  let sel = null;
  let smithSel = null; // 鐵匠選中的商品（索引） // 角色面板選中的物品：{ bag: i } 或 { slot }
  const TABS = [['board', '告示板'], ['go', '出征'], ['smith', '鐵匠'], ['doctor', '醫師']];
  function renderTown() {
    const h = town.hero, { f, d } = runStats(h);
    const fr = fractures(h), san = h.san ?? f.maxSan;
    const next = REGION_ORDER.find(id => !town.cleared[id]);
    $('townbar').innerHTML = `
      ${stock(h, fr)}
      <span class="goalline">${next ? `目標：討伐${REGIONS[next].name}的${REGIONS[next].boss.name}${regionOpen(town, next) ? '' : '（尚未開放）'}` : '鐘聲停了。灰燼鎮安全了……暫時。'}</span>`;
    const tabs = `<div class="tabs itabs">${TABS.map(([k, n]) => `<button data-tab="${k}" aria-pressed="${tab === k}">${ICONS.img(TAB_ICON[k], 'm')}${n}</button>`).join('')}</div>`;
    $('places').innerHTML = tabs + `<div class="room">${placeHtml()}</div>`;
    $('tchar').innerHTML = charHtml(h, tab === 'smith');
  }
  const questHtml = (q, i, taken) => `<div class="quest ${q.kind === 'boss' ? 'main' : ''}"><span class="rw">${q.gold} 幣</span><b>${esc(q.giver)}</b>
    <q>${esc(q.say)}</q><div class="goal">${esc(questGoal(q))}${taken ? `<span class="prog">${q.prog || 0} / ${q.n}</span>` : ''}</div>
    ${taken ? `<button data-drop-q="${i}">放棄</button>` : `<button data-take="${i}" ${town.quests.length >= QUEST_MAX ? 'disabled' : ''}>接下</button>`}</div>`;
  function placeHtml() {
    const h = town.hero;
    const news = town.log && town.log.length ? `<div class="news">${town.log.map(t => `<p>${esc(t)}</p>`).join('')}</div>` : '';
    const res = town.result ? `<p class="result">${esc(town.result)}</p>` : '';
    if (tab === 'board') return `${news}<h3>告示板</h3><p>教堂門口的木板上釘滿了紙條，有些是用血寫的。（最多同時接 ${QUEST_MAX} 個）</p>
      ${town.quests.length ? `<h4>進行中</h4>${town.quests.map((q, i) => questHtml(q, i, true)).join('')}` : ''}
      <h4>可以接的</h4>${town.board.map((q, i) => questHtml(q, i, false)).join('') || '<p class="it">今天沒有新的委託。</p>'}${res}<p style="margin-top:24px"><button class="chip" id="newhero">放棄這個騎士，從頭開始</button></p>`;
    if (tab === 'go') return `<h3>出征</h3><p>出發時生命是滿的；骨折會帶著走。</p>${REGION_ORDER.map(id => {
      const R = REGIONS[id], open = regionOpen(town, id), qs = town.quests.filter(q => q.region === id);
      return `<div class="region"><h3>${R.name}${town.cleared[id] ? '　<small style="color:#8fc28a">已討伐</small>' : ''}</h3><p>${R.note}</p>
        <p>首領：${town.cleared[id] && R.alts ? [R.boss, ...R.alts].map(b => b.name).join('、') + '（隨機）' : R.boss.name}${R.up ? '・怪物更強' : ''}</p>${qs.length ? `<p style="color:var(--bone)">委託：${qs.map(q => esc(questGoal(q))).join('、')}</p>` : ''}
        ${open ? `<button class="go" data-go="${id}">出征${R.name}</button>` : `<p>要先討伐${REGIONS[R.needs].name}的${REGIONS[R.needs].boss.name}。</p>`}</div>`;
    }).join('')}`;
    if (tab === 'smith') {
      const all = [...SUPPLIES, ...smithStock()];
      const owned = o => o.kind !== 'supply' && (h.eq[o.slot] === o.id || h.bag.some(b => b.slot === o.slot && b.id === o.id));
      // 暗黑風格的商人格子：圖示＋名字＋價格；滑鼠移上去看說明，點一下在上方看詳細再買
      const cell = o => { const i = all.indexOf(o), own = owned(o), t = describe(o), g = o.kind === 'supply' ? 2 : gradeOf(o), poor = h.gold < o.price;
        return `<button class="vcell r${g}${smithSel === i ? ' on' : ''}${own ? ' own' : ''}" data-vpick="${i}" data-item="${o.kind === 'supply' ? `supply||${esc(t.title)}|${o.price}` : tipKey(o, o.price)}" data-cmp="1"><div class="vi">${ART.itemIcon(o) || `<span class="vsup">${o.potions ? '⚗' : '✚'}</span>`}</div><b class="r${g}">${esc(t.title)}</b><i class="${poor && !own ? 'bad' : ''}">${own ? '已有' : o.price + ' 幣'}</i></button>`; };
      const btn = o => { const i = all.indexOf(o), own = owned(o), t = describe(o), dis = own || h.gold < o.price || (o.kind !== 'supply' && h.bag.length >= BAG_MAX);
        const gr = o.kind === 'weapon' && WEAPONS[o.id].grade ? `<em class="grade g${WEAPONS[o.id].grade}">${['', '粗製', '普通', '精良', '名匠'][WEAPONS[o.id].grade]}</em>` : '';
        const cmp = o.kind === 'supply' ? '' : `<div class="cmps">${compare({ ...o, slot: o.kind === 'weapon' ? 'weapon' : o.slot }, h)}</div>`;
        return `<button class="offer withico" data-o="${i}" ${dis ? 'disabled' : ''}><div class="ico">${ART.itemIcon(o)}</div><div class="txt"><i class="pr">${own ? '已有' : o.price + ' 幣'}</i><b>${esc(t.title)}</b>${gr}<small>${esc(t.sub)}</small>${cmp}<span>${esc(t.note)}</span></div></button>`; };
      const grid = list => `<div class="vgrid">${list.map(cell).join('')}</div>`;
      const STABS = [['era', '年代形制'], ['head', '頭盔'], ['body', '身甲'], ['limbs', '臂腿'], ['shield', '盾牌'], ['weapon', '劍'], ['axe', '斧'], ['blunt', '錘'], ['pole', '長柄'], ['supply', '補給']];
      // 護甲按鈕：多一行歷史說明
      const abtn = o => { const i = all.indexOf(o), own = owned(o), t = describe(o), dis = own || h.gold < o.price || h.bag.length >= BAG_MAX;
        return `<button class="offer arm withico" data-o="${i}" ${dis ? 'disabled' : ''}><div class="ico">${ART.itemIcon(o)}</div><div class="txt"><i class="pr">${own ? '已有' : o.price + ' 幣'}</i><b>${esc(t.title)}</b>${t.en ? `<em>${esc(t.en)}</em>` : ''}<small>${esc(t.sub)}</small><div class="cmps">${compare(o, h)}</div><span>${esc(t.note)}</span>${t.hist ? `<span class="hist">${esc(t.hist)}</span>` : ''}</div></button>`; };
      const agrid = list => `<div class="vgrid">${list.map(cell).join('')}</div>`;
      const bySlot = slot => all.filter(o => o.kind === 'armor' && o.slot === slot);
      const SLOTH = { head: '頭盔', under: '內襯（最裡層）', torso: '身甲', coat: '外衣（最外層）', arms: '臂甲', legs: '腿甲' };
      const section = slot => `<h4 class="sub">${SLOTH[slot]}</h4>${agrid(bySlot(slot))}`;
      let body = '';
      if (smithTab === 'era') body = `<p class="it">同一個年代的形制穿齊了，就會得到那個年代的好處。可以同時符合好幾個年代。</p>` + Object.entries(ERAS).sort((x, y) => x[1].year - y[1].year).map(([id, E]) => {
        const slots = Object.keys(E.need), worn = slots.filter(k => E.need[k].includes(h.eq[k])).length;
        const items = slots.flatMap(k => E.need[k].map(x => all.find(o => o.kind === 'armor' && o.slot === k && o.id === x)));
        return `<div class="setgroup"><h4>${E.name}　<small>約 ${E.year} 年</small><small>穿著 ${worn}/${slots.length}</small></h4><p>${E.note}<br><b class="${worn === slots.length ? 'on' : ''}">${E.bonus}</b></p>
          <p class="it">需要：${slots.map(k => `${SLOTN[k]}（${E.need[k].map(x => ARMOR[k][x].name).join(' 或 ')}）`).join('、')}</p></div>${agrid(items)}`;
      }).join('');
      if (smithTab === 'head') body = section('head');
      if (smithTab === 'body') body = `<p class="it">由內到外一層層穿：內襯 → 身甲 → 外衣，三層的防護會疊在一起。鎖子長甲的長袖和下襬也會護住手臂和腿。</p>` + ['under', 'torso', 'coat'].map(section).join('');
      if (smithTab === 'limbs') body = ['arms', 'legs'].map(section).join('');
      if (smithTab === 'shield') body = agrid(all.filter(o => o.group === 'shield'));
      const GRADE = ['', '粗製', '普通', '精良', '名匠'];
      const BLADES = [['bal', '劍・均衡', '砍刺都行，看力量。'], ['str', '劍・力量', '又重又長，力量越高越痛，力量不夠就揮不好。'], ['agi', '劍・敏捷', '輕快、準、容易暴擊；傷害主要看敏捷，也要有足夠的敏捷。']];
      const byPrice = list => list.sort((x, y) => x.price - y.price);
      const wlist = f => byPrice(all.filter(o => o.group === 'weapon' && f(WEAPONS[o.id])));
      const byGrade = f => [1, 2, 3, 4].map(g => { const l = wlist(w => f(w) && w.grade === g); return l.length ? `<h4 class="sub">${GRADE[g]}</h4>${grid(l)}` : ''; }).join('');
      if (smithTab === 'weapon') body = BLADES.map(([b, n, t]) => `<h4 class="sub">${n}</h4><p class="it">${t}</p>${grid(wlist(w => w.blade === b))}`).join('');
      if (smithTab === 'axe') body = `<p class="it">斧頭砍中時容易造成大量出血。越好的斧，斧刃越寬、出血機率越高。全部看力量。</p>${byGrade(w => w.fam === 'axe')}`;
      if (smithTab === 'blunt') body = `<p class="it">鈍擊不怕護甲：就算沒打穿，力道也會傳進去，還容易打暈對手。全部看力量。</p>${byGrade(w => w.fam === 'blunt')}`;
      if (smithTab === 'pole') { const rest = wlist(w => !w.blade && !w.fam); body = `<p class="it">長柄武器都要雙手握持，不能拿盾，長度本身就是防禦：對手難以近身，閃避加成。帶鉤或叉的能把盾牌扯開（格擋減半）。全部看力量。</p>${byGrade(w => w.fam === 'pole')}${rest.length ? `<h4 class="sub">其他</h4>${grid(rest)}` : ''}`; }
      if (smithTab === 'supply') body = grid(all.filter(o => o.kind === 'supply'));
      // 選中的商品：完整說明＋購買
      const so = smithSel != null && all[smithSel];
      const pickBox = so ? `<div class="vinfo">${itemTip(so.kind === 'supply' ? so : so, h, { cmp: so.kind !== 'supply', price: so.price })}
        <div class="d2act"><button class="eq" data-o="${smithSel}" ${owned(so) || h.gold < so.price || (so.kind !== 'supply' && h.bag.length >= BAG_MAX) ? 'disabled' : ''}>${owned(so) ? '已經有了' : h.gold < so.price ? '錢不夠' : `買下（${so.price} 幣）`}</button></div></div>` : '<p class="it vhint">點一下物品看詳細和購買。滑鼠移上去也能看說明。</p>';
      return `<h3 class="vtitle">鐵匠</h3><p>獨眼的老鐵匠沒抬頭。「地牢裡撿不到好東西，要好東西就跟我買。要賣就把東西放桌上。」</p>
        <div class="tabs stabs">${STABS.map(([k, n]) => `<button data-stab="${k}" aria-pressed="${smithTab === k}">${n}</button>`).join('')}</div>${res}<div class="vendor">${pickBox}${body}</div>`;
    }
    if (tab === 'doctor') { const fr = fractures(h); return `<h3>醫師</h3><p>「躺好。會痛，但比長歪了好。」每根骨頭 ${BONE_PRICE} 幣。</p>
      <div class="offers"><button class="offer" data-bone ${fr.length && h.gold >= BONE_PRICE * fr.length ? '' : 'disabled'}><b>接骨</b><span>${fr.length ? `${fr.map(id => PNAME[id]).join('、')}・共 ${BONE_PRICE * fr.length} 幣` : '你沒有骨折'}</span></button></div>${res}`; }
    if (tab === 'church') { const { f } = runStats(h), san = h.san ?? f.maxSan; return `<h3>教堂</h3><p>燭光，焚香，神父低聲念著你聽不懂的經文。</p>
      <div class="offers"><button class="offer" data-pray ${san < f.maxSan && h.gold >= CALM_PRICE ? '' : 'disabled'}><b>告解（${CALM_PRICE} 幣）</b><span>${san < f.maxSan ? `理智回滿（${san} → ${f.maxSan}）` : '你的心很平靜'}</span></button></div>${res}`; }
    return '';
  }
  $('town').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const d = b.dataset, h = town.hero;
    if (d.eq != null || d.sell != null || d.drop != null || d.off != null) sel = null;
    town.result = '';
    if (d.tab) { tab = d.tab; town.log = []; }
    else if (d.stab) { smithTab = d.stab; smithSel = null; }
    else if (d.vpick != null) smithSel = smithSel === +d.vpick ? null : +d.vpick;
    else if (d.selb != null) sel = sel && sel.bag === +d.selb ? null : { bag: +d.selb };
    else if (d.sels) sel = sel && sel.slot === d.sels ? null : { slot: d.sels };
    else if (d.take) { if (town.quests.length < QUEST_MAX) { const q = town.board.splice(+d.take, 1)[0]; q.prog = 0; town.quests.push(q); town.result = `你接下了委託：${questGoal(q)}。`; } }
    else if (d.dropQ) { town.quests.splice(+d.dropQ, 1); }
    else if (d.go) { run = newRun(h, d.go, !!town.cleared[d.go]); room = null; saveRun(); saveTown(); return showRun(); }
    else if (d.o) {
      const o = [...SUPPLIES, ...smithStock()][+d.o];
      if (h.gold < o.price) return;
      if (!take(h, o)) { town.result = '背包滿了，先賣掉一些東西。'; }
      else { h.gold -= o.price; town.result = `你買下了${describe(o).title}。`; }
    }
    else if (d.sell) { h.gold += sellPrice(h.bag[+d.sell]); h.bag.splice(+d.sell, 1); }
    else if (d.drop) h.bag.splice(+d.drop, 1);
    else if (d.eq) town.result = equip(h, +d.eq);
    else if (d.off) unequip(h, d.off);
    else if (d.up) raise(h, d.up);
    else if (d.tal) learn(h, d.tal);
    else if (d.bone !== undefined) { const n = fractures(h); h.gold -= BONE_PRICE * n.length; h.parts = {}; town.result = `醫師把你的${n.map(id => PNAME[id]).join('、')}接了回去。你差點咬斷皮帶。`; }
    else if (d.pray !== undefined) { h.gold -= CALM_PRICE; h.san = null; town.result = '你走出教堂時，手不再發抖了。'; }
    else if (b.id === 'newhero') { if (!confirm('放棄這個騎士，從頭開始？')) return; town = null; run = null; saveRun(); saveTown(); storyAt = 0; return showStory(); }
    else return;
    saveTown(); renderTown();
  });

  // ---------- 標題、開場、建立騎士 ----------
  const SCREENS = ['intro', 'create', 'prep', 'town', 'run', 'fight'];
  const only = id => { SCREENS.forEach(k => { $(k).hidden = k !== id; }); if (id !== 'create') $('cdoll').innerHTML = ''; $('doll').innerHTML = ''; window.scrollTo({ top: 0 }); };
  function showTitle() {
    only('intro');
    const saved = loadTown();
    $('intro').innerHTML = `<div class="title"><h1>黑暗地牢騎士</h1><p class="tagline">灰燼鎮需要一個騎士。只來了你一個。</p>
      ${saved ? `<button class="go" id="t-cont">繼續（第 ${saved.day} 天・等級 ${saved.hero.lvl}）</button>` : ''}
      <button class="go ${saved ? 'alt' : ''}" id="t-new">新的騎士</button>
      <button class="go alt" id="t-test">測試戰鬥：獸人</button>
      ${saved ? '<p class="small">「新的騎士」會蓋掉現在的存檔。</p>' : ''}</div>`;
  }
  let storyAt = 0;
  function showStory() {
    only('intro');
    $('sub').textContent = '';
    $('intro').innerHTML = `<div class="story">${INTRO.slice(0, storyAt + 1).map((t, i) => `<p style="${i < storyAt ? 'animation:none;opacity:1' : ''}">${esc(t)}</p>`).join('')}
      <div><button class="go" id="s-next">${storyAt < INTRO.length - 1 ? '……' : '走進鎮上'}</button><button class="skip" id="s-skip">跳過</button></div></div>`;
  }
  let cs = null; // 建立中的騎士：{ step, origin, weapon, talent }
  function showCreate() {
    only('create');
    $('sub').textContent = '你是誰？';
    const steps = ['出身', '武器', '天賦'];
    $('steps').innerHTML = steps.map((n, i) => `<span class="${i === cs.step ? 'on' : i < cs.step ? 'done' : ''}">${i + 1}. ${n}</span>`).join('');
    const O = ORIGINS[cs.origin], attrs = O.attrs;
    let body = '';
    if (cs.step === 0) body = `<h2>你從哪裡來？</h2><div class="cards">${Object.entries(ORIGINS).map(([k, o]) => `<button class="card" data-org="${k}" aria-pressed="${cs.origin === k}"><b>${o.name}</b><small>${o.note}</small>
      <small>${ATTRS.map(a => `${a.name} ${o.attrs[a.id]}`).join('・')}</small><span class="perk">${o.perk}</span></button>`).join('')}</div>`;
    if (cs.step === 1) body = `<h2>你帶著什麼？</h2><div class="cards">${Object.entries(WEAPONS).filter(([, w]) => !w.rare).map(([k, w]) => `<button class="card" data-wpn="${k}" aria-pressed="${cs.weapon === k}"><b>${w.name}</b><small>${w.note}</small>
      <small>${DMG[w.type]} ${w.base}・${w.weight} kg・需要力量 ${w.req}${w.hands === 2 ? '・雙手' : ''}</small>${w.req > attrs.str ? `<p class="warn">你的力量只有 ${attrs.str}：命中 -${(w.req - attrs.str) * 5}、更耗體力</p>` : ''}</button>`).join('')}</div>`;
    if (cs.step === 2) body = `<h2>你擅長什麼？</h2><p class="it">這是天賦樹初階的一格。升級後照天賦樹繼續學：5 級前四層二選一，6 級選職業。</p><div class="cards">${TALENT_TREE.base.flatMap(t => t.opts).map(k => [k, TALENTS[k]]).map(([k, t]) => `<button class="card" data-tl="${k}" aria-pressed="${cs.talent === k}"><b>${t.name}</b><small>${t.note}</small></button>`).join('')}</div>`;
    $('cpick').innerHTML = body + `<div class="cnav">${cs.step ? '<button class="go alt" id="c-back">上一步</button>' : ''}<button class="go" id="c-next">${cs.step < 2 ? '下一步' : '步入灰燼鎮'}</button></div>`;
    const eq = { ...newHero({ attrs, eq: { weapon: cs.weapon } }).eq };
    $('cdoll').innerHTML = ART.doll(drawEq(eq));
    const w = WEAPONS[cs.weapon], f = makeFighter({ attrs, eq }, true), d = derive(f);
    $('csum').innerHTML = `<h3>${O.name}</h3><p class="it">${ATTRS.map(a => `${a.name} <b>${attrs[a.id]}</b>`).join('　')}</p>
      <div class="stats">${[['生命', d.maxHP], ['耐力', d.maxSTA], ['命中', Math.round(d.acc)], ['閃避', r1(d.eva)], ['傷害', `${r1(d.dmg)} ${DMG[w.type]}`]].map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <p class="it">武器：<b>${w.name}</b>　天賦：<b>${TALENTS[cs.talent].name}</b></p><p class="it">${TALENTS[cs.talent].note}</p>`;
  }
  function finishCreate() {
    const O = ORIGINS[cs.origin];
    build = { attrs: { ...O.attrs }, eq: { ...DEFAULT_BUILD.eq, weapon: cs.weapon, shield: 'none' }, talent: cs.talent };
    save();
    town = newTown(build);
    const h = town.hero;
    if (O.gold) h.gold = O.gold;
    if (O.potions) h.potions = O.potions;
    if (O.bandages) h.bandages = O.bandages;
    town.log = ['鎮長在教堂門口等你，手裡捏著那張告示。「你真的來了。」他看起來不太確定這是好事。',
      '「委託都釘在告示板上。鐵匠、醫師、教堂都在這條街上。墓園在鎮外，入口在最老的那棵樹底下。」',
      '先去告示板接一個委託，然後從「出征」去墓園地窖。'];
    run = null; room = null; saveRun(); saveTown(); tab = 'board';
    showTown();
  }
  $('intro').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 't-cont') { town = loadTown(); if (!town) return; const s = loadRun(); if (s) { run = s.run; room = s.room; return showRun(); } return showTown(); }
    if (b.id === 't-new') { storyAt = 0; return showStory(); }
    if (b.id === 't-test') return testFight('orc');
    if (b.id === 'e-next') { endAt++; return showEnding(); }
    if (b.id === 'e-stay') { town.ending = 'seen'; saveTown(); return showTown(); }
    if (b.id === 'e-new') { town.ending = 'seen'; saveTown(); storyAt = 0; return showStory(); }
    if (b.id === 's-next' && storyAt < INTRO.length - 1) { storyAt++; return showStory(); }
    if (b.id === 's-next' || b.id === 's-skip') { cs = { step: 0, origin: 'noble', weapon: ORIGINS.noble.weapon, talent: ORIGINS.noble.talent }; return showCreate(); }
  });
  $('create').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.org) { cs.origin = d.org; cs.weapon = ORIGINS[d.org].weapon; cs.talent = ORIGINS[d.org].talent; }
    else if (d.wpn) cs.weapon = d.wpn;
    else if (d.tl) cs.talent = d.tl;
    else if (b.id === 'c-back') cs.step--;
    else if (b.id === 'c-next') { if (cs.step === 2) return finishCreate(); cs.step++; window.scrollTo({ top: 0 }); }
    else return;
    showCreate();
  });

  function start(data) {
    build = loadBuild(data && data.build ? { ...data.build, foe: data.foe } : null);
    showTitle();
  }
  window.claude?.hot?.snapshot?.(() => ({ build, foe }));
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
