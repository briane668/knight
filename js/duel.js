// 獨立試煉，只用記憶體中的戰鬥狀態。
(() => {
  const el = id => document.getElementById(id);
  const pieces = { head: '頭盔', body: '胸甲與臂甲', legs: '腿甲' };
  const worn = { head: true, body: true, legs: true };
  let fight;

  function reset() {
    for (const actor of [el("hero"), el("enemy")]) actor.getAnimations().forEach(a => a.cancel());
    const eq = { ...DEFAULT_BUILD.eq, coat: 'none', head: worn.head ? 'sallet' : 'none',
      torso: worn.body ? 'gothic' : 'none', arms: worn.body ? 'gothic' : 'none',
      legs: worn.legs ? 'gothic' : 'none' };
    fight = new Combat({ attrs: DEFAULT_BUILD.attrs, eq }, 'ghoul');
    el('target').replaceChildren();
    render();
  }

  function hud(id, name, f) {
    const hp = Math.max(0, Math.ceil(f.hp)), max = derive(f).maxHP;
    el(id).innerHTML = `<div class="line">${name}<span>${hp}/${max}</span></div>
      <progress aria-label="${name}生命" value="${hp}" max="${max}"></progress>`;
  }

  function render() {
    const { p, e, round, grab, moment, over } = fight;
    const d = derive(p);
    hud('player', '騎士', p);
    hud('monster', e.name, e);
    el('round').textContent = over ? '終局' : '回合 ' + (round + 1);
    el('hero').classList.toggle('dead', over === 'lose');
    el('enemy').classList.toggle('dead', over === 'win');
    el('resources').textContent = `耐力 ${Math.round(p.sta)}/${d.maxSTA}　理智 ${p.san}/${p.maxSan}　出血 ${p.bleed}　繃帶 ${p.bandages}`;
    el('stats').textContent = `負重 ${d.weight.toFixed(1)} / ${d.carry} kg　攻擊耗耐 ${attackCost(p, 'attack').toFixed(1)}　${hasEra(p, 'gothic') ? '全套加成生效' : '未集齊全套'}`;
    el('gear').innerHTML = Object.entries(pieces).map(([id, name]) => {
      const img = document.querySelector('#hero .' + id);
      const src = worn[id] ? 'art/duel.png' : 'art/padded.png';
      if (img.getAttribute('src') !== src) img.src = src;
      return `<button data-piece="${id}" aria-pressed="${worn[id]}" ${round ? 'disabled' : ''}>${worn[id] ? '◆' : '◇'} ${name}</button>`;
    }).join('');
    const target = el('target'), previous = target.value || 'torso';
    target.replaceChildren(...Object.values(e.parts).filter(t => ok(e, t.id)).map(t =>
      new Option(t.name + (t.max ? ' · ' + Math.ceil(t.hp) : ''), t.id)));
    target.value = ok(e, previous) ? previous : 'torso';
    target.hidden = !!(grab || moment || over);

    let message, actions;
    if (over) {
      message = over === 'win' ? '食屍鬼倒下了。你活了下來。' : '火光熄滅了。你倒在地窖裡。';
      actions = { reset: '再戰一場' };
    } else if (grab) {
      message = '擒拿成功，選擇反擊';
      actions = { cut: '反擊', pommel: '柄擊', throw: '甩向牆壁' };
    } else if (moment) {
      const bind = moment.type === 'bind';
      message = bind ? '刀劍相抵' : '食屍鬼倒地了';
      actions = bind ? { push: '壓制', knee: '膝撞', slip: '側閃', butt: '頭槌' }
        : { finish: '補刀', stomp: '踩住', breathe: '退開喘息' };
    } else {
      message = fight.intentInfo().title;
      actions = { attack: '攻擊', power: '重擊', guard: '防禦', evade: '閃身', rest: '喘息' };
      if (p.bleed && p.bandages) actions.bandage = '包紮';
    }
    el('intent').textContent = message;
    el('actions').innerHTML = Object.entries(actions).map(([id, label]) =>
      `<button data-act="${id}">${label}</button>`).join('');
    const log = el('log');
    log.replaceChildren(...fight.log.map(({ t, cls }) => {
      const line = document.createElement('div');
      line.className = cls;
      line.textContent = t;
      return line;
    }));
    log.scrollTop = log.scrollHeight;
  }

  el('reset').onclick = reset;
  el('gear').onclick = event => {
    const id = event.target.dataset.piece;
    if (!id || fight.round) return;
    worn[id] = !worn[id];
    reset();
  };
  el('actions').onclick = event => {
    const type = event.target.dataset.act;
    if (!type) return;
    if (type === 'reset') return reset();
    const { p, e } = fight;
    const before = [p.hp, e.hp];
    if (fight.grab) fight.doGrab(type);
    else if (fight.moment) fight.doMoment(type);
    else fight.doRound({ type, part: el('target').value });
    render();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      [p, e].forEach((f, i) => {
        if (f.hp < before[i]) el(i ? 'enemy' : 'hero').animate(
          [{filter:'brightness(2) sepia(1)'}, {filter:'brightness(1)'}], 320);
      });
    }
  };
  reset();
})();
