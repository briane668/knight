// 向量美術：騎士與怪物都拆成部位（頭、軀幹、雙臂、雙腿），
// 部位被斬斷就從身上消失、留下血淋淋的斷口，斷肢掉在地上；被打碎就垂落。
// 全部畫成面向右方、腳底在 y=0，怪物再水平翻轉。

const ART = (() => {
  const MAT = { none: 'cloth', cap: 'leather', leath: 'leather', gambeson: 'quilt', coif: 'mail', mail: 'mail', helm: 'plate', plate: 'plate' };
  const FILL = {
    cloth: () => '#3b3128', leather: () => '#6e4c2f', quilt: () => 'url(#quilt)',
    mail: d => d ? 'url(#mailD)' : 'url(#mail)', plate: d => d ? 'url(#plateD)' : 'url(#plate)',
  };
  const fillOf = (id, dark) => FILL[MAT[id || 'none']](dark);

  const defs = `<defs>
    <pattern id="mail" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#545b5e"/><circle cx="2.5" cy="2.5" r="1.6" fill="none" stroke="#8a9398" stroke-width=".8"/></pattern>
    <pattern id="mailD" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#2b2926"/><circle cx="2.5" cy="2.5" r="1.6" fill="none" stroke="#55514a" stroke-width=".8"/></pattern>
    <pattern id="mailR" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#3f3226"/><circle cx="2.5" cy="2.5" r="1.6" fill="none" stroke="#7c5536" stroke-width=".8"/></pattern>
    <pattern id="quilt" width="8" height="7" patternUnits="userSpaceOnUse"><rect width="8" height="7" fill="#584834"/><path d="M0 3.5h8" stroke="#3a2f22"/></pattern>
    <linearGradient id="plate" x1="0" x2="1"><stop offset="0" stop-color="#5f686e"/><stop offset=".45" stop-color="#c3cacf"/><stop offset="1" stop-color="#6c757b"/></linearGradient>
    <linearGradient id="plateD" x1="0" x2="1"><stop offset="0" stop-color="#1d1f21"/><stop offset=".45" stop-color="#5a5f63"/><stop offset="1" stop-color="#25282a"/></linearGradient>
    <linearGradient id="steelG" x1="0" x2="1"><stop offset="0" stop-color="#7f898f"/><stop offset=".5" stop-color="#d9dfe2"/><stop offset="1" stop-color="#6f797e"/></linearGradient>
    <linearGradient id="ghoulG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b2b4a8"/><stop offset="1" stop-color="#5f625a"/></linearGradient>
    <linearGradient id="fleshG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c6aa98"/><stop offset=".6" stop-color="#9a7b6a"/><stop offset="1" stop-color="#5e4438"/></linearGradient>
    <linearGradient id="boneG" x1="0" x2="1"><stop offset="0" stop-color="#e2dac6"/><stop offset="1" stop-color="#9c937e"/></linearGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="#d9823a" stop-opacity=".26"/><stop offset="1" stop-color="#d9823a" stop-opacity="0"/></radialGradient>
    <radialGradient id="vig" cx=".5" cy=".55" r=".75"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".92"/></radialGradient>
    <linearGradient id="fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a5248" stop-opacity="0"/><stop offset="1" stop-color="#5a5248" stop-opacity=".22"/></linearGradient>
    <pattern id="stones" width="58" height="34" patternUnits="userSpaceOnUse"><rect width="58" height="34" fill="#242019"/><path d="M0 .5h58M0 17.5h58M.5 0v17M29.5 17v17" stroke="#0e0c0a" stroke-width="3"/><path d="M6 6h14M36 24h12" stroke="#2f2a22" stroke-width="2"/></pattern>
  </defs>`;

  // 武器：在原點握持，向上（-y）延伸
  const WPN = {
    longsword: `<path d="M-2.6-2V-74L0-84L2.6-74V-2Z" fill="url(#steelG)"/><rect x="-12" y="-3" width="24" height="4" rx="1" fill="#6b5a3e"/><rect x="-2" y="1" width="4" height="13" fill="#3b2a1d"/><circle cy="16" r="3.6" fill="#6b5a3e"/>`,
    greatsword: `<path d="M-3.4-2V-104L0-116L3.4-104V-2Z" fill="url(#steelG)"/><rect x="-16" y="-4" width="32" height="5" rx="1" fill="#6b5a3e"/><rect x="-2.2" y="1" width="4.4" height="24" fill="#3b2a1d"/><circle cy="27" r="4.2" fill="#6b5a3e"/>`,
    rondel: `<path d="M-1.8-3V-30L0-36L1.8-30V-3Z" fill="url(#steelG)"/><circle cy="-2" r="4.5" fill="#6b5a3e"/><rect x="-2" y="1" width="4" height="10" fill="#3b2a1d"/><circle cy="13" r="4.5" fill="#6b5a3e"/>`,
    mace: `<rect x="-2" y="-56" width="4" height="70" fill="#4a3626"/><circle cy="-62" r="9" fill="url(#steelG)"/><path d="M-13-62h26M0-75v26M-9-71l18 18M9-71l-18 18" stroke="#9aa3a8" stroke-width="3"/>`,
    axe: `<rect x="-2" y="-66" width="4" height="80" fill="#4a3626"/><path d="M2-64Q22-72 25-46Q13-50 2-46Z" fill="url(#steelG)"/>`,
    warhammer: `<rect x="-2" y="-92" width="4" height="124" fill="#4a3626"/><rect x="-9" y="-100" width="18" height="11" fill="url(#steelG)"/><path d="M9-98L22-94.5L9-91ZM-2-100L0-112L2-100Z" fill="#9aa3a8"/>`,
    rustsword: `<path d="M-2.8-2V-72L0-80L2.8-72V-2Z" fill="#7a6551"/><path d="M-2.8-30h3M0-52h2.8" stroke="#4a2a1a" stroke-width="3"/><rect x="-11" y="-3" width="22" height="4" fill="#4a3a2c"/><rect x="-2" y="1" width="4" height="12" fill="#2e241b"/>`,
    cleaver: `<rect x="-4" y="-2" width="8" height="30" rx="2" fill="#3b2a1d"/><path d="M-8-2L46-2L52-66L-6-58Z" fill="url(#steelG)"/><path d="M-8-2L46-2L47-14L-7-12Z" fill="#6b7479"/><path d="M8-30q10 6 22-2q6 10-4 18q-10 2-18-16Z" fill="#6d120e" opacity=".85"/><circle cx="40" cy="-52" r="3" fill="#2a2a2a"/>`,
  };

  const SHD = {
    none: '',
    round: `<circle cx="40" cy="-118" r="27" fill="#4d3824" stroke="#271d13" stroke-width="3"/><circle cx="40" cy="-118" r="7" fill="url(#steelG)"/>`,
    kite: `<path d="M16-152Q38-158 60-152Q62-112 38-70Q14-112 16-152Z" fill="#5e1915" stroke="#9aa3a8" stroke-width="2.5"/><path d="M38-150V-78M22-128H54" stroke="#cdbf9f" stroke-width="4"/>`,
  };

  // ---------- 角色定義：order 決定繪製順序，parts[id] = { svg, pivot, droop, lay } ----------
  // pivot 關節點；droop 打碎後下垂角度；lay 斷肢落地的位置與角度 [dx, rot]

  function knight(eq, weaponKey, dark) {
    const f = id => fillOf(eq[id], dark);
    const skin = dark ? '#2b2622' : '#8a6f5a';
    const hd = eq.head || 'none';
    const head = {
      none: `<circle cy="-190" r="14" fill="${skin}"/><path d="M-14-192Q-12-208 2-206Q14-206 14-196Q4-200-14-192Z" fill="#2a201a"/>`,
      cap: `<circle cy="-190" r="14" fill="${skin}"/><path d="M-16-191Q-14-210 2-208Q17-206 16-192Z" fill="${f('head')}"/>`,
      coif: `<path d="M-18-174Q-20-207 0-209Q20-207 18-174Q0-168-18-174Z" fill="${f('head')}"/><ellipse cx="8" cy="-190" rx="7" ry="9" fill="${skin}"/>`,
      helm: `<rect x="-16" y="-213" width="33" height="42" rx="3" fill="${f('head')}"/><rect x="3" y="-197" width="14" height="3.5" fill="${dark ? '#a8231c' : '#0b0a09'}"/><path d="M7-185h8M7-180h8" stroke="#0b0a09" stroke-width="1.5"/>${dark ? '<path d="M6-186q1 10-2 16" stroke="#1a0b08" stroke-width="2" fill="none"/>' : ''}`,
    }[hd];
    return {
      order: ['legL', 'torso', 'legR', 'head', 'armL', 'armR'],
      parts: {
        legL: { pivot: [-13, -90], droop: 0, lay: [-46, 90], svg: `<path d="M-21-92L-6-92L-9-5L-25-5Z" fill="${f('legs')}"/><rect x="-29" y="-8" width="23" height="8" rx="2" fill="#1e1812"/>` },
        torso: { svg: `<path d="M-31-168Q-38-130-25-84L25-84Q36-130 29-168Q0-177-31-168Z" fill="${f('torso')}"/><rect x="-27" y="-98" width="54" height="7" fill="#241c16"/>` },
        legR: { pivot: [10, -90], droop: 0, lay: [40, -90], svg: `<path d="M2-90L18-90L25-5L9-5Z" fill="${f('legs')}"/><rect x="7" y="-8" width="25" height="8" rx="2" fill="#1e1812"/>` },
        head: { pivot: [0, -172], droop: 0, lay: [70, 100], svg: head },
        armL: { pivot: [-24, -156], droop: 25, lay: [-70, 70], svg: `<line x1="-24" y1="-156" x2="-38" y2="-104" stroke="${f('arms')}" stroke-width="15" stroke-linecap="round"/>${SHD[eq.shield] || ''}` },
        armR: { pivot: [20, -158], droop: 120, lay: [60, 160], svg: `<g transform="translate(46 -176) rotate(14)">${WPN[weaponKey] || ''}</g><line x1="22" y1="-156" x2="44" y2="-174" stroke="${f('arms')}" stroke-width="14" stroke-linecap="round"/><circle cx="20" cy="-158" r="13" fill="${f('arms')}"/>` },
      },
    };
  }

  const MON = {
    ghoul: () => ({
      order: ['legL', 'armL', 'torso', 'legR', 'head', 'armR'],
      parts: {
        legL: { pivot: [-10, -70], droop: 0, lay: [-40, 90], svg: `<path d="M-20-74Q-4-76 0-62L-12-30L-6 0L-22 0L-28-30Z" fill="#4c4f48"/>` },
        armL: { pivot: [18, -118], droop: 30, lay: [80, -80], svg: `<path d="M18-118Q-4-88 6-46L10-22" stroke="#53564e" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M10-22l-7 16M10-22l2 17M10-22l9 13" stroke="#1d1c18" stroke-width="2.5" stroke-linecap="round"/>` },
        torso: { svg: `<path d="M-28-70Q-36-124 6-144Q42-152 54-120Q42-92 20-80Q0-66-28-70Z" fill="url(#ghoulG)"/>
          ${[[-18, -112], [-8, -128], [6, -138], [20, -142]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#c6c8bc"/>`).join('')}
          <path d="M0-118q12 8 26 4M-4-106q14 8 30 2M-4-94q14 6 26 0" stroke="#5a5d55" stroke-width="2.5" fill="none"/><path d="M-20-80q10 6 24 2" stroke="#2c1a14" stroke-width="2" fill="none"/>` },
        legR: { pivot: [6, -72], droop: 0, lay: [50, -90], svg: `<path d="M-2-78L16-72L22-36L30 0L14 0L6-34Z" fill="#787c72"/>` },
        head: { pivot: [46, -124], droop: 0, lay: [110, 70], svg: `<path d="M40-124Q44-140 62-138Q82-134 84-116Q80-100 62-100Q46-102 40-124Z" fill="#a3a597"/>
          <path d="M58-112Q72-108 86-114L84-104Q70-100 58-106Z" fill="#170a07"/><path d="M62-111l2 4M68-110l1 4M74-111l1 4M80-112l0 4M66-104l1-3M74-103l1-3" stroke="#d6d0bc" stroke-width="1.6"/>
          <circle cx="70" cy="-124" r="4" fill="#0d0907"/><circle cx="71" cy="-124" r="1.5" fill="#e0c060"/><path d="M48-136q-6-10-2-18M54-138q0-10 6-16" stroke="#3a3a33" stroke-width="1.4" fill="none"/>` },
        armR: { pivot: [36, -126], droop: 35, lay: [90, -70], svg: `<path d="M36-126Q64-98 72-56L76-30" stroke="#9a9c90" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M76-30l-6 22M76-30l5 22M76-30l12 16" stroke="#1d1c18" stroke-width="2.8" stroke-linecap="round"/>` },
      },
    }),
    skeleton: () => ({
      order: ['legL', 'torso', 'legR', 'head', 'armL', 'armR'],
      parts: {
        legL: { pivot: [-6, -92], droop: 0, lay: [-40, 90], svg: `<path d="M-6-92L-14-48L-10-4" stroke="#a49b86" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="-14" cy="-48" r="5" fill="#bdb4a0"/><path d="M-18-2h14" stroke="#a49b86" stroke-width="6" stroke-linecap="round"/>` },
        torso: { svg: `<path d="M0-92V-162" stroke="#bdb4a0" stroke-width="6"/><path d="M-22-162Q0-170 22-162L18-104L-18-104Z" fill="url(#mailR)" opacity=".9"/><path d="M-14-150q14 6 28 0M-15-138q15 6 30 0M-15-126q15 6 30 0M-13-114q13 5 26 0" stroke="#d9d0bb" stroke-width="2.5" fill="none"/><path d="M-16-96Q0-84 16-96L12-86L-12-86Z" fill="#cfc6b2"/>` },
        legR: { pivot: [6, -92], droop: 0, lay: [44, -90], svg: `<path d="M6-92L12-48L20-4" stroke="url(#boneG)" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="12" cy="-48" r="5" fill="#d9d0bb"/><path d="M14-2h16" stroke="#cfc6b2" stroke-width="6" stroke-linecap="round"/>` },
        head: { pivot: [0, -166], droop: 0, lay: [90, 30], svg: `<circle cy="-182" r="15" fill="url(#boneG)"/><rect x="-2" y="-172" width="15" height="9" rx="2" fill="#bfb6a1"/><path d="M1-168v5M5-168v5M9-168v5" stroke="#5a5446"/><circle cx="6" cy="-184" r="4.5" fill="#080706"/><circle cx="-5" cy="-184" r="3.4" fill="#080706"/><circle cx="6" cy="-184" r="1.2" fill="#6fb0a8"/><path d="M-4-196l6 8l-2 6" stroke="#5a5446" fill="none"/>` },
        armL: { pivot: [-14, -154], droop: 25, lay: [-70, 70], svg: `<path d="M-14-154L-30-122L-32-96" stroke="#a49b86" stroke-width="5" fill="none" stroke-linecap="round"/>${SHD.round}` },
        armR: { pivot: [18, -156], droop: 120, lay: [60, 160], svg: `<g transform="translate(44 -172) rotate(14)">${WPN.rustsword}</g><path d="M18-156L32-168L44-172" stroke="#d9d0bb" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="18" cy="-156" r="6" fill="#cfc6b2"/>` },
      },
    }),
    fallen: () => knight({ head: 'helm', torso: 'plate', arms: 'plate', legs: 'mail', shield: 'none' }, 'greatsword', true),
    butcher: () => ({
      order: ['legL', 'armL', 'torso', 'legR', 'head', 'armR'],
      parts: {
        legL: { pivot: [-26, -100], droop: 0, lay: [-60, 90], svg: `<path d="M-42-104L-10-104L-14-40L-10-2L-44-2L-46-40Z" fill="#6d5548"/><path d="M-38-60q12 4 22 0" stroke="#4a362c" stroke-width="2" fill="none"/>` },
        armL: { pivot: [-42, -200], droop: 20, lay: [-110, 70], svg: `<path d="M-42-200Q-74-152-64-104" stroke="#7a5e50" stroke-width="26" fill="none" stroke-linecap="round"/><path d="M-64-100v18" stroke="#3a3a3a" stroke-width="3"/><path d="M-64-82q-16 6-12 22q6 14 20 4" stroke="url(#steelG)" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M-66-112l4 10" stroke="#6d120e" stroke-width="4"/>` },
        torso: { svg: `<path d="M-60-208Q-84-124-50-94L54-94Q88-130 62-212Q0-240-60-208Z" fill="url(#fleshG)"/>
          <path d="M-34-196Q-6-186 22-200M-46-176q30 14 70 0" stroke="#6e5142" stroke-width="3" fill="none"/>
          <path d="M-42-150L48-150L52-58L-46-58Z" fill="#33261e"/><path d="M-42-150L-56-206M48-150L58-208" stroke="#2a1f18" stroke-width="5"/>
          <ellipse cx="6" cy="-112" rx="20" ry="13" fill="#5a0f0c" opacity=".85"/><ellipse cx="-24" cy="-84" rx="9" ry="14" fill="#5a0f0c" opacity=".7"/><ellipse cx="30" cy="-136" rx="7" ry="5" fill="#6d120e" opacity=".8"/>
          <path d="M-14-176v14M-20-170h12M-2-174v14M-8-168h12M10-176v14M4-170h12" stroke="#2b1c16" stroke-width="1.6"/>` },
        legR: { pivot: [18, -100], droop: 0, lay: [70, -90], svg: `<path d="M4-104L36-104L40-40L46-2L12-2L8-40Z" fill="#987b6a"/><path d="M12-64q12 4 24 0" stroke="#6e5142" stroke-width="2" fill="none"/>` },
        head: { pivot: [4, -226], droop: 0, lay: [130, 40], svg: `<path d="M-24-224Q-28-268 4-274Q34-270 32-224Q4-214-24-224Z" fill="#8a7656"/>
          <path d="M-24-226Q4-214 32-226L30-240Q4-228-22-242Z" fill="#5a1410" opacity=".85"/><path d="M-26-226h60" stroke="#3a2c1c" stroke-width="5"/>
          <ellipse cx="14" cy="-250" rx="5" ry="6" fill="#0a0605"/><ellipse cx="-6" cy="-252" rx="4" ry="5" fill="#0a0605"/><circle cx="14" cy="-250" r="1.4" fill="#c0281e"/>
          <path d="M-14-266l8 4M20-268l-6 6M-20-240l40-2" stroke="#5c4c36" stroke-width="1.5" fill="none"/>` },
        armR: { pivot: [54, -204], droop: 140, lay: [110, 150], svg: `<g transform="translate(104 -254) rotate(-12)">${WPN.cleaver}</g><path d="M54-204Q90-210 102-246" stroke="#a88a78" stroke-width="26" fill="none" stroke-linecap="round"/><circle cx="54" cy="-204" r="16" fill="#a88a78"/>` },
      },
    }),
  };

  // 把角色依部位狀態畫出來。states[id] = 'ok' | 'broken' | 'severed'
  function body(def, states = {}, clickable = false) {
    let out = '', floor = '';
    for (const id of def.order) {
      const p = def.parts[id], st = states[id] || 'ok';
      const attrs = clickable && id !== undefined ? ` data-part="${id}" class="part"` : '';
      if (st === 'severed') {
        const [px, py] = p.pivot, [dx, rot] = p.lay;
        floor += `<ellipse cx="${px + dx}" cy="-3" rx="26" ry="6" fill="#4a0a08" opacity=".9"/>
          <g transform="translate(${px + dx} -8) rotate(${rot}) translate(${-px} ${-py})" opacity=".92">${p.svg}</g>`;
        out += `<g${attrs}><circle cx="${px}" cy="${py}" r="9" fill="#7d0f0a"/><circle cx="${px}" cy="${py}" r="5" fill="#c9b9a0"/>
          <path d="M${px} ${py + 6}q-3 14 0 26M${px + 4} ${py + 4}q4 18 2 36" stroke="#7d0f0a" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
      } else if (st === 'broken') {
        const [px, py] = p.pivot;
        out += `<g${attrs} transform="rotate(${p.droop} ${px} ${py})" opacity=".78">${p.svg}<circle cx="${px}" cy="${py}" r="6" fill="#6d120e"/></g>`;
      } else out += `<g${attrs}>${p.svg}</g>`;
    }
    return { out, floor };
  }

  function knightDef(eq) { return knight(eq, eq.weapon); }

  // 戰鬥場景
  function scene(eq, monsterId, pStates, eStates, blood, dead = {}) {
    const k = body(knightDef(eq), pStates);
    const m = body(MON[monsterId](), eStates, true);
    const ms = monsterId === 'butcher' ? 0.86 : monsterId === 'ghoul' ? 1.25 : 1.0;
    const fall = (d, dir) => d ? ` transform="translate(${-30 * dir} -14) rotate(${84 * dir})"` : '';
    return `<svg viewBox="0 0 800 340" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${defs}
      <rect width="800" height="340" fill="url(#stones)"/>
      ${[[300, '#16120e'], [220, '#100d0b'], [150, '#0a0807'], [90, '#040303']].map(([w, c]) => `<path d="M${400 - w} 292V${210 - w * 0.55}Q400 ${30 - w * 0.6} ${400 + w} ${210 - w * 0.55}V292Z" fill="${c}" stroke="#2c2620" stroke-width="${w > 200 ? 6 : 3}"/>`).join('')}
      ${[110, 690].map(x => `<circle cx="${x}" cy="118" r="170" fill="url(#glow)"/>
        <rect x="${x - 4}" y="118" width="8" height="40" fill="#221a13"/><path d="M${x - 11} 118h22l-4 10h-14Z" fill="#30261c"/>
        <path class="flame" d="M${x} 80Q${x + 13} 100 ${x + 8} 114Q${x} 121 ${x - 8} 114Q${x - 13} 100 ${x} 80Z" fill="#cf7a34"/>
        <path class="flame" d="M${x} 95Q${x + 6} 105 ${x + 3} 113Q${x} 116 ${x - 3} 113Q${x - 6} 105 ${x} 95Z" fill="#efc46c"/>`).join('')}
      <path d="M0 292H800V340H0Z" fill="#14110e"/><path d="M0 292.5H800M0 312H800M120 292L60 340M280 292L250 340M400 292V340M520 292L550 340M680 292L740 340" stroke="#080706" stroke-width="2"/>
      <g>${blood.map(b => `<ellipse cx="${b.x}" cy="${b.y}" rx="${b.r}" ry="${b.r * 0.28}" fill="#4a0a08" opacity="${b.o}"/>`).join('')}</g>
      <g transform="translate(262 300) scale(.74)"><g id="kn">${k.floor}<g${fall(dead.p, -1)}>${k.out}</g></g></g>
      <g transform="translate(540 300) scale(${-ms} ${ms})"><g id="mo" class="mon">${m.floor}<g${fall(dead.e, 1)}>${m.out}</g></g></g>
      <rect width="800" height="340" fill="url(#fog)"/><rect width="800" height="340" fill="url(#vig)" pointer-events="none"/>
      <g id="pops"></g>
    </svg>`;
  }

  function doll(eq) {
    const k = body(knightDef(eq));
    return `<svg viewBox="-120 -300 240 312" aria-label="騎士裝備示意">${defs}
      <ellipse cy="0" rx="110" ry="14" fill="#1a1511"/>${k.out}</svg>`;
  }

  return { scene, doll };
})();
