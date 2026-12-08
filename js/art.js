// 向量美術：騎士紙娃娃、怪物、地牢場景。全部畫成面向右方，怪物再水平翻轉。

const ART = (() => {
  const MAT = { none: 'cloth', cap: 'leather', leath: 'leather', gambeson: 'quilt', coif: 'mail', mail: 'mail', helm: 'plate', plate: 'plate' };
  const FILL = {
    cloth: () => '#3b3128', leather: () => '#6e4c2f', quilt: () => 'url(#quilt)',
    mail: d => d ? 'url(#mailD)' : 'url(#mail)', plate: d => d ? 'url(#plateD)' : 'url(#plate)',
  };
  const fillOf = (id, dark) => FILL[MAT[id || 'none']](dark);

  const defs = `<defs>
    <pattern id="mail" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#5c6366"/><circle cx="2.5" cy="2.5" r="1.6" fill="none" stroke="#959ea3" stroke-width=".8"/></pattern>
    <pattern id="mailD" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#33302c"/><circle cx="2.5" cy="2.5" r="1.6" fill="none" stroke="#5e5a52" stroke-width=".8"/></pattern>
    <pattern id="mailR" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#4a3a2c"/><circle cx="2.5" cy="2.5" r="1.6" fill="none" stroke="#8a5f3c" stroke-width=".8"/></pattern>
    <pattern id="quilt" width="8" height="7" patternUnits="userSpaceOnUse"><rect width="8" height="7" fill="#5c4b36"/><path d="M0 3.5h8" stroke="#3d3124"/></pattern>
    <linearGradient id="plate" x1="0" x2="1"><stop offset="0" stop-color="#69737a"/><stop offset=".45" stop-color="#d0d7db"/><stop offset="1" stop-color="#78828a"/></linearGradient>
    <linearGradient id="plateD" x1="0" x2="1"><stop offset="0" stop-color="#26292b"/><stop offset=".45" stop-color="#6b7176"/><stop offset="1" stop-color="#2f3336"/></linearGradient>
    <linearGradient id="steelG" x1="0" x2="1"><stop offset="0" stop-color="#8f999f"/><stop offset=".5" stop-color="#e3e8ea"/><stop offset="1" stop-color="#7d878c"/></linearGradient>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0b09"/><stop offset=".6" stop-color="#211b15"/><stop offset="1" stop-color="#16120e"/></linearGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="#e48a3c" stop-opacity=".32"/><stop offset="1" stop-color="#e48a3c" stop-opacity="0"/></radialGradient>
    <pattern id="stones" width="64" height="36" patternUnits="userSpaceOnUse"><rect width="64" height="36" fill="#1e1914"/><path d="M0 .5h64M0 18.5h64M.5 0v18M32.5 18v18" stroke="#0b0907" stroke-width="2.5"/></pattern>
  </defs>`;

  // 武器：在原點握持，向上（-y）延伸
  const WPN = {
    longsword: `<path d="M-2.6-2V-74L0-84L2.6-74V-2Z" fill="url(#steelG)"/><rect x="-12" y="-3" width="24" height="4" rx="1" fill="#6b5a3e"/><rect x="-2" y="1" width="4" height="13" fill="#3b2a1d"/><circle cy="16" r="3.6" fill="#6b5a3e"/>`,
    greatsword: `<path d="M-3.4-2V-104L0-116L3.4-104V-2Z" fill="url(#steelG)"/><rect x="-16" y="-4" width="32" height="5" rx="1" fill="#6b5a3e"/><rect x="-2.2" y="1" width="4.4" height="24" fill="#3b2a1d"/><circle cy="27" r="4.2" fill="#6b5a3e"/>`,
    rondel: `<path d="M-1.8-3V-30L0-36L1.8-30V-3Z" fill="url(#steelG)"/><circle cy="-2" r="4.5" fill="#6b5a3e"/><rect x="-2" y="1" width="4" height="10" fill="#3b2a1d"/><circle cy="13" r="4.5" fill="#6b5a3e"/>`,
    mace: `<rect x="-2" y="-56" width="4" height="70" fill="#4a3626"/><circle cy="-62" r="9" fill="url(#steelG)"/><path d="M-13-62h26M0-75v26M-9-71l18 18M9-71l-18 18" stroke="#9aa3a8" stroke-width="3"/>`,
    axe: `<rect x="-2" y="-66" width="4" height="80" fill="#4a3626"/><path d="M2-64Q22-72 25-46Q13-50 2-46Z" fill="url(#steelG)"/>`,
    warhammer: `<rect x="-2" y="-92" width="4" height="124" fill="#4a3626"/><rect x="-9" y="-100" width="18" height="11" fill="url(#steelG)"/><path d="M9-98L22-94.5L9-91ZM-2-100L0-112L2-100Z" fill="#9aa3a8"/>`,
    rustsword: `<path d="M-2.8-2V-72L0-80L2.8-72V-2Z" fill="#7e6a55"/><rect x="-11" y="-3" width="22" height="4" fill="#4a3a2c"/><rect x="-2" y="1" width="4" height="12" fill="#2e241b"/>`,
    club: `<path d="M-4 14L4 14L13-82Q0-100-13-82Z" fill="#4a3624"/><circle cx="-5" cy="-60" r="3" fill="#33241a"/><circle cx="6" cy="-38" r="2.5" fill="#33241a"/>`,
  };

  const SHD = {
    none: '',
    round: `<circle cx="40" cy="-118" r="27" fill="#5a4128" stroke="#2d2216" stroke-width="3"/><circle cx="40" cy="-118" r="7" fill="url(#steelG)"/>`,
    kite: `<path d="M16-152Q38-158 60-152Q62-112 38-70Q14-112 16-152Z" fill="#6e1f1a" stroke="#a9b2b8" stroke-width="2.5"/><path d="M38-150V-78M22-128H54" stroke="#d8ccb0" stroke-width="4"/>`,
  };

  function knight(eq, weaponKey, dark) {
    const f = id => fillOf(eq[id], dark);
    const skin = dark ? '#3a3530' : '#8f735d';
    const hd = eq.head || 'none';
    const head = {
      none: `<circle cy="-190" r="14" fill="${skin}"/><path d="M-14-192Q-12-208 2-206Q14-206 14-196Q4-200-14-192Z" fill="#2a201a"/>`,
      cap: `<circle cy="-190" r="14" fill="${skin}"/><path d="M-16-191Q-14-210 2-208Q17-206 16-192Z" fill="${f('head')}"/>`,
      coif: `<path d="M-18-174Q-20-207 0-209Q20-207 18-174Q0-168-18-174Z" fill="${f('head')}"/><ellipse cx="8" cy="-190" rx="7" ry="9" fill="${skin}"/>`,
      helm: `<rect x="-16" y="-213" width="33" height="42" rx="3" fill="${f('head')}"/><rect x="3" y="-197" width="14" height="3.5" fill="${dark ? '#b8322a' : '#0b0a09'}"/><path d="M7-185h8M7-180h8" stroke="#0b0a09" stroke-width="1.5"/>`,
    }[hd];
    return `
      <ellipse cy="2" rx="52" ry="7" fill="#000" opacity=".55"/>
      <path d="M-21-92L-6-92L-9-5L-25-5Z" fill="${f('legs')}"/><rect x="-29" y="-8" width="23" height="8" rx="2" fill="#241c15"/>
      <line x1="-24" y1="-156" x2="-38" y2="-104" stroke="${f('arms')}" stroke-width="15" stroke-linecap="round"/>
      <g transform="translate(46 -176) rotate(14)">${WPN[weaponKey] || ''}</g>
      <path d="M-31-168Q-38-130-25-84L25-84Q36-130 29-168Q0-177-31-168Z" fill="${f('torso')}"/>
      <rect x="-27" y="-98" width="54" height="7" fill="#2a211a"/>
      <path d="M2-90L18-90L25-5L9-5Z" fill="${f('legs')}"/><rect x="7" y="-8" width="25" height="8" rx="2" fill="#241c15"/>
      ${head}
      <line x1="22" y1="-156" x2="44" y2="-174" stroke="${f('arms')}" stroke-width="14" stroke-linecap="round"/>
      <circle cx="20" cy="-158" r="13" fill="${f('arms')}"/>
      ${SHD[eq.shield] || ''}`;
  }

  const MON = {
    ghoul: () => `
      <ellipse cy="2" rx="50" ry="7" fill="#000" opacity=".55"/>
      <path d="M-18-62L-6-62L-12 0L-24 0Z" fill="#4b4842"/>
      <path d="M-30-112Q-58-80-50-28" stroke="#4b4842" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M2-66L14-64L22 0L10 0Z" fill="#77736a"/>
      <ellipse cx="-4" cy="-92" rx="34" ry="25" transform="rotate(-28 -4 -92)" fill="#77736a"/>
      <path d="M-30-118q8-6 16-4M-20-124q8-4 14 0M-8-128q8-2 12 3" stroke="#4b4842" stroke-width="2.5" fill="none"/>
      <circle cx="34" cy="-98" r="14" fill="#8a857a"/><path d="M28-88L50-90L44-82Z" fill="#2b1410"/><circle cx="40" cy="-102" r="2.6" fill="#d0372c"/>
      <path d="M14-104Q44-80 60-44" stroke="#8a857a" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M60-44l9 6M60-44l6 9M60-44l11 1" stroke="#1a1714" stroke-width="2.5" stroke-linecap="round"/>`,
    skeleton: () => `
      <ellipse cy="2" rx="46" ry="7" fill="#000" opacity=".55"/>
      <path d="M-6-92L-14-48L-10-2M6-92L12-48L20-2" stroke="#cfc6b2" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M-14-150L-30-118L-32-92" stroke="#a89f8b" stroke-width="5" fill="none" stroke-linecap="round"/>
      <g transform="translate(44 -172) rotate(14)">${WPN.rustsword}</g>
      <path d="M-22-162Q0-170 22-162L18-96L-18-96Z" fill="url(#mailR)" opacity=".92"/>
      <path d="M-14-150q14 6 28 0M-15-138q15 6 30 0M-15-126q15 6 30 0M-13-114q13 5 26 0" stroke="#cfc6b2" stroke-width="2.5" fill="none"/>
      <path d="M-14-96Q0-86 14-96L10-86L-10-86Z" fill="#cfc6b2"/>
      <circle cy="-182" r="14" fill="#d9d0bb"/><rect x="-2" y="-172" width="14" height="8" rx="2" fill="#bfb6a1"/>
      <circle cx="5" cy="-184" r="4" fill="#0b0a09"/><circle cx="-5" cy="-184" r="3.2" fill="#0b0a09"/>
      <path d="M18-156L32-168L44-172" stroke="#cfc6b2" stroke-width="5" fill="none" stroke-linecap="round"/>
      ${SHD.round.replace(/#5a4128/, '#3f3121')}`,
    fallen: () => knight({ head: 'helm', torso: 'plate', arms: 'plate', legs: 'mail', shield: 'none' }, 'greatsword', true),
    ogre: () => `
      <ellipse cy="3" rx="74" ry="9" fill="#000" opacity=".55"/>
      <path d="M-34-92L-8-92L-12 0L-42 0Z" fill="#5a4c3e"/>
      <path d="M-34-178Q-64-140-56-96" stroke="#5a4c3e" stroke-width="22" fill="none" stroke-linecap="round"/>
      <path d="M6-92L32-92L40 0L12 0Z" fill="#7a6a58"/>
      <ellipse cy="-136" rx="54" ry="60" fill="#7a6a58"/><path d="M-40-110Q0-80 46-112" stroke="#5a4c3e" stroke-width="5" fill="none"/>
      <path d="M-46-92L46-92L36-62L-36-62Z" fill="#3b2d20"/>
      <circle cx="30" cy="-198" r="19" fill="#86755f"/><path d="M38-186l3-9M46-188l2-8" stroke="#e8dcc0" stroke-width="3"/><circle cx="38" cy="-204" r="2.4" fill="#d0372c"/>
      <g transform="translate(66 -206) rotate(22)">${WPN.club}</g>
      <path d="M28-170L64-204" stroke="#86755f" stroke-width="22" stroke-linecap="round"/>`,
  };

  function scene(eq, monsterId) {
    const mScale = monsterId === 'ogre' ? 0.86 : 0.78;
    return `<svg viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${defs}
      <rect width="800" height="300" fill="url(#stones)"/><rect width="800" height="300" fill="url(#wall)" opacity=".78"/>
      <path d="M300 300V128Q400 8 500 128V300Z" fill="#050404"/>
      ${[130, 670].map(x => `<circle cx="${x}" cy="104" r="190" fill="url(#glow)"/>
        <rect x="${x - 4}" y="104" width="8" height="40" fill="#2a2119"/><path d="M${x - 11} 104h22l-4 10h-14Z" fill="#3a2e22"/>
        <path class="flame" d="M${x} 62Q${x + 14} 84 ${x + 9} 100Q${x} 108 ${x - 9} 100Q${x - 14} 84 ${x} 62Z" fill="#e8913f"/>
        <path class="flame" d="M${x} 78Q${x + 7} 90 ${x + 4} 99Q${x} 103 ${x - 4} 99Q${x - 7} 90 ${x} 78Z" fill="#f6d27a"/>`).join('')}
      <rect y="256" width="800" height="44" fill="#13110e"/><path d="M0 256.5H800M90 256V300M260 256V300M430 256V300M600 256V300M760 256V300" stroke="#070605" stroke-width="2"/>
      <g transform="translate(250 288) scale(.78)"><g id="kn">${knight(eq, eq.weapon)}</g></g>
      <g transform="translate(560 286) scale(${-mScale} ${mScale})"><g id="mo">${MON[monsterId]()}</g></g>
      <g id="pops"></g>
    </svg>`;
  }

  function doll(eq) {
    return `<svg viewBox="-120 -300 240 312" aria-label="騎士裝備示意">${defs}
      <ellipse cy="0" rx="110" ry="14" fill="#1d1813"/>${knight(eq, eq.weapon)}</svg>`;
  }

  return { scene, doll };
})();
