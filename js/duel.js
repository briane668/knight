// 獨立試煉，只用記憶體中的戰鬥狀態。
(() => {
  const el = id => document.getElementById(id);
  const pieces = { head: '頭盔', body: '胸甲與臂甲', legs: '腿甲' };
  const worn = { head: true, body: true, legs: true };
  let fight;
  const checked = id => el(id).checked;
  const mode = new URLSearchParams(location.search).get('mode') || 'front';
  const activeMode = [...document.querySelectorAll('[data-mode]')].find(a=>a.dataset.mode===mode);
  if (!activeMode) { location.replace('duel.html'); return; }
  activeMode.setAttribute('aria-current','page');
  const hpOnly = mode==='hp';
  el('framing').hidden=mode!=='ink';
  el('view').hidden = mode!=='mesh';
  el('note').textContent = {
    front:'點選食屍鬼的頭、胸腹或四肢，再選擇攻擊。展開戰鬥實驗室可單獨預演動作與傷勢。',
    ink:'點選食屍鬼的頭、軀幹或關節，再按重擊測試部位破壞。切換版本會重開戰鬥。',
    mesh:'立體關節模型 · 拖動視角觀察裝備與動作。背景固定，切換版本會重開戰鬥。',
    hp:'只看總生命，不指定部位。低於四分之三、二分之一、四分之一時傷勢加重。',
    oil:'原版油畫分層動畫 · 保留部位判定，供比較。'
  }[mode];
  if (hpOnly) for (const b of el('injuries').querySelectorAll('button'))
    b.hidden = !['restore','dead'].includes(b.dataset.part);
  const stage = duelStage(el('stage'), worn, () => Number(el('speed').value), mode);
  let busy = false;
  if(mode==='front'){
    document.body.classList.add('front');
    const command=document.createElement('div');
    command.id='command';
    el('arena').after(command);
    command.append(document.querySelector('nav'),el('player'),el('monster'));
    document.querySelector('details').open=false;
  }
  if(mode==='ink'||mode==='front'){
    const canvas=el('stage'), target=el('target'), hint=el('aim');
    const clear=()=>{hint.hidden=true;canvas.style.cursor='';};
    function aim(event){
      if(busy || target.hidden)return clear();
      const id=stage.pick(event,Array.from(target.options,o=>o.value));
      if(!id)return clear();
      if(event.type==='click')target.value=id;
      canvas.style.cursor='crosshair';
      hint.textContent=(target.value===id?'◆ ':'◇ ')+target.querySelector('[value="'+id+'"]').text;
      hint.style.left=Math.max(65,Math.min(canvas.clientWidth-65,event.offsetX))+'px';
      hint.style.top=Math.max(48,event.offsetY)+'px';
      hint.hidden=false;
    }
    canvas.addEventListener('pointermove',aim);
    canvas.addEventListener('pointerleave',clear);
    canvas.addEventListener('click',aim);
    target.addEventListener('change',clear);
  }

  // 試驗開關只套用在這個子類別，不會影響主線戰鬥。
  class Trial extends Combat {
    attack(a,d,kind,part,atk,aimed,opt={}) {
      if (hpOnly) {
        part='torso';
        aimed=false;
      }
      if (a.isPlayer) {
        const crit = checked('critical') || opt.crit;
        opt = { ...opt, crit, sure: crit || checked('sure') || opt.sure };
      }
      const start = this.events.length;
      super.attack(a,d,kind,part,atk,aimed,opt);
      if (hpOnly && !d.isPlayer) this.events[start].health = Math.max(0,d.hp/derive(d).maxHP);
      this.events[start].limb = atk?.part?.[0];
    }
    tryGrab(a,d,atk) {
      if (!hpOnly) super.tryGrab(a,d,atk);
    }
    takeIntent() {
      return checked('pause') ? {type:'paused'} : super.takeIntent();
    }
    intentInfo() {
      if (checked('pause')) return {title:'食屍鬼暫停行動'};
      const info=super.intentInfo();
      if(hpOnly && this.intent?.atk && !this.e.stunned) {
        info.title='食屍鬼'+(this.intent.type==='power'?'蓄力':'準備')+'「'+this.intent.atk.name+'」';
      }
      return info;
    }
    finish(f,head) {
      if (!f.isPlayer && checked('endless')) {
        f.hp = derive(f).maxHP;
        if (head) {
          Object.assign(f.parts.head,{state:'ok',hp:f.parts.head.max});
          this.events = this.events.filter(ev=>ev.kind!=='severed'||ev.part!=='head');
        }
        this.say('試煉：食屍鬼恢復生命。');
      } else if (f.isPlayer && checked('safe')) f.hp=derive(f).maxHP;
      else super.finish(f,head);
    }
    protect() {
      if (checked('safe')) this.p.hp = derive(this.p).maxHP;
      if (checked('endless')) this.e.hp = derive(this.e).maxHP;
    }
  }

  function lock(value) {
    busy = value;
    el('camera').disabled=value;
    el('aim').hidden=true;
    el('stage').style.cursor='';
    for (const node of document.querySelectorAll('nav, #gear, .tools:not(:has(#speed)), .tools input'))
      node.inert = value;
    el('arena').setAttribute('aria-busy',value);
  }
  async function play(moves) {
    const active = fight;
    lock(true);
    try {
      for(const move of moves) {
        el('intent').textContent = move.death && !move.swing ? '倒地' :
          move.who==='p' ? (move.power?'騎士重擊':'騎士揮砍') : (move.limb==='head'?'食屍鬼撕咬':'食屍鬼撲擊');
        await stage.play(move);
        if (fight !== active) return;
      }
    } finally {
      if (active===fight) { lock(false);render(); }
    }
  }
  // 依實際先攻順序組合每次出手與隨後的結果。
  function movesFor(events) {
    const moves=[];
    let move;
    for (const ev of events) {
      if (ev.kind==='swing') {
        move={...ev,swing:true};
        moves.push(move);
      } else if (ev.kind==='dead') {
        if(move && move.who!==ev.who) move.death=ev.who;
        else moves.push({death:ev.who});
      } else if (move && ev.kind==='severed') move.sever=true;
      else if (move && ['hit','dodge','block'].includes(ev.kind)) {
        Object.assign(move,{result:ev.kind,part:ev.part||move.part,n:ev.n,crit:ev.crit});
      }
    }
    return moves;
  }

  function reset() {
    stage.clear(); lock(false);
    const eq = { ...DEFAULT_BUILD.eq, coat: 'none', head: worn.head ? 'sallet' : 'none',
      torso: worn.body ? 'gothic' : 'none', arms: worn.body ? 'gothic' : 'none',
      legs: worn.legs ? 'gothic' : 'none' };
    fight = new Trial({ attrs: DEFAULT_BUILD.attrs, eq }, 'ghoul');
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
    if (hpOnly) stage.setHealth(e.hp/derive(e).maxHP);
    const d = derive(p);
    el("status").textContent = Object.values(e.parts).filter(t=>t.state!=="ok").map(t=>t.name+(t.state==="severed"?"已失去":"受損")).join(" · ");
    for(const b of document.querySelectorAll("#demo button, #injuries button")) b.disabled = b.dataset.part!=="restore" && (!!over || e.parts[b.dataset.part]?.state==="severed");
    hud('player', '騎士', p);
    hud('monster', e.name, e);
    if(mode==='front'){
      const bar=document.createElement('progress');
      bar.id='stamina';
      bar.setAttribute('aria-label','耐力');
      bar.max=d.maxSTA;
      bar.value=p.sta;
      el('player').append(bar);
    }
    el('round').textContent = over ? '終局' : '回合 ' + (round + 1);
    el('resources').textContent = `耐力 ${Math.round(p.sta)}/${d.maxSTA}　理智 ${p.san}/${p.maxSan}　出血 ${p.bleed}　繃帶 ${p.bandages}`;
    el('stats').textContent = `負重 ${d.weight.toFixed(1)} / ${d.carry} kg　攻擊耗耐 ${attackCost(p, 'attack').toFixed(1)}　${hasEra(p, 'gothic') ? '全套加成生效' : '未集齊全套'}`;
    el('gear').innerHTML = Object.entries(pieces).map(([id, name]) => {
      return `<button data-piece="${id}" aria-pressed="${worn[id]}" ${round ? 'disabled' : ''}>${worn[id] ? '◆' : '◇'} ${name}</button>`;
    }).join('');
    const target = el('target'), previous = target.value || 'torso';
    target.replaceChildren(...Object.values(e.parts).filter(t => ok(e, t.id)).map(t =>
      new Option(t.name + (t.max ? ' · ' + Math.ceil(t.hp) : ''), t.id)));
    target.value = ok(e, previous) ? previous : 'torso';
    target.hidden = hpOnly || !!(grab || moment || over);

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
    if (!type || busy) return;
    if (type==='reset') return reset();
    fight.protect();
    if (fight.grab) fight.doGrab(type);
    else if (fight.moment) fight.doMoment(type);
    else fight.doRound({type,part:el('target').value});
    fight.protect();
    const moves=movesFor(fight.events.splice(0));
    if(!moves.length) SFX.click();
    play(moves);
  };
  el('listen').onclick = event => {
    const sound=event.target.dataset.sound;
    if(!sound || busy)return;
    if(sound==='blade') SFX.blade(false);
    else SFX.cut(sound!=='cut',false,sound==='sever');
  };
  el('demo').onclick = event => {
    const mode = event.target.dataset.demo;
    if(!mode || busy || fight.over) return;
    const player = ['attack','power'].includes(mode);
    const limb = mode==='bite' ? 'head' : ['armL','armR'].find(id=>ok(fight.e,id)) || 'head';
    play([{preview:true,who:player?'p':'e', swing:mode!=='hit', limb, power:mode==='power',
      result:['block','dodge'].includes(mode)?mode:'hit', part:player?el('target').value:'torso'}]);
  };
  el('injuries').onclick = event => {
    const id=event.target.dataset.part;
    if(!id || busy) return;
    if(id==='restore') {
      if(fight.over==='lose') return reset();
      fight.e=makeFighter(MONSTERS.ghoul,false);
      fight.grab=fight.moment=fight.over=null;
      fight.intent=fight.enemyAction();
      stage.clear();
      fight.say('試煉：食屍鬼已復原。');
      return render();
    }
    if(fight.over) return;
    if(id==='dead') {
      Combat.prototype.finish.call(fight,fight.e);
      return play(movesFor(fight.events.splice(0)));
    }
    fight.moment=fight.grab=null;
    const moves=[];
    for(const part of id==='crawl'?['legR','legL']:[id]) {
      if(fight.e.parts[part].state==='severed') continue;
      fight.e.parts[part].hp=0;
      fight.cripple(fight.p,fight.e,part,'slash',fight.p.weapon);
      moves.push({who:'p',swing:true,power:true,part,result:'hit',sever:true});
    }
    fight.events.length=0;
    fight.intent=fight.enemyAction();
    play(moves);
  };
  el('pause').onchange=render;
  if (mode==='mesh') {
    lock(true);
    const lib=document.createElement('script');
    lib.src='vendor/three.min.js';
    lib.onload=()=>{reset();stage.start3D();};
    lib.onerror=()=>{el('loading').textContent='缺少 vendor/three.min.js，請解壓完整專案。';};
    document.head.append(lib);
  } else reset();
})();
