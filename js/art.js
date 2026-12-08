// 向量美術：騎士與怪物都拆成部位（頭、軀幹、雙臂、雙腿），
// 部位被斬斷就從身上消失、留下血淋淋的斷口，斷肢掉在地上；被打碎就垂落。
// 全部畫成面向右方、腳底在 y=0，怪物再水平翻轉。
// 光源：左上方的火把。每個部位都有描邊、暗面、高光，讓形體有體積。

const ART = (() => {
  const INK = '#0a0806';
  const MAT = { none: 'cloth', cap: 'leather', leath: 'leather', gambeson: 'quilt', coif: 'mail', mail: 'mail', helm: 'plate', plate: 'plate' };
  const FILL = {
    cloth: d => d ? '#1c1713' : 'url(#cloth)', leather: d => d ? '#241a12' : 'url(#leather)', quilt: () => 'url(#quilt)',
    mail: d => d ? 'url(#mailD)' : 'url(#mail)', plate: d => d ? 'url(#plateD)' : 'url(#plate)',
  };
  const matOf = id => MAT[id || 'none'];
  const fillOf = (id, dark) => FILL[matOf(id)](dark);

  const defs = `<defs>
    <pattern id="mail" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#3d4346"/><circle cx="2" cy="2" r="1.4" fill="none" stroke="#9aa4a9" stroke-width=".7"/><circle cx="0" cy="0" r="1.4" fill="none" stroke="#6f787d" stroke-width=".6"/><circle cx="4" cy="4" r="1.4" fill="none" stroke="#6f787d" stroke-width=".6"/></pattern>
    <pattern id="mailD" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#1a1918"/><circle cx="2" cy="2" r="1.4" fill="none" stroke="#4d4944" stroke-width=".7"/></pattern>
    <pattern id="mailR" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#2e241b"/><circle cx="2" cy="2" r="1.4" fill="none" stroke="#86593a" stroke-width=".7"/></pattern>
    <pattern id="quilt" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="#5e4d37"/><path d="M0 .5h9M.5 0v9" stroke="#3a2f22" stroke-width="1.2"/><circle cx="4.5" cy="4.5" r="2" fill="#6b5940"/></pattern>
    <linearGradient id="cloth" x1="0" x2="1"><stop offset="0" stop-color="#2a221b"/><stop offset=".5" stop-color="#4a3d31"/><stop offset="1" stop-color="#2a221b"/></linearGradient>
    <linearGradient id="leather" x1="0" x2="1"><stop offset="0" stop-color="#4a3020"/><stop offset=".45" stop-color="#8a603b"/><stop offset="1" stop-color="#3e281a"/></linearGradient>
    <linearGradient id="plate" x1="0" x2="1"><stop offset="0" stop-color="#3c4348"/><stop offset=".32" stop-color="#9aa3a9"/><stop offset=".42" stop-color="#e6ebee"/><stop offset=".55" stop-color="#8c959b"/><stop offset="1" stop-color="#2f3539"/></linearGradient>
    <linearGradient id="plateD" x1="0" x2="1"><stop offset="0" stop-color="#0e0f10"/><stop offset=".38" stop-color="#3b3f42"/><stop offset=".46" stop-color="#6d7377"/><stop offset=".6" stop-color="#2a2d2f"/><stop offset="1" stop-color="#0b0c0d"/></linearGradient>
    <linearGradient id="steelG" x1="0" x2="1"><stop offset="0" stop-color="#5d666c"/><stop offset=".48" stop-color="#eef2f4"/><stop offset=".52" stop-color="#9aa4aa"/><stop offset="1" stop-color="#4f585d"/></linearGradient>
    <linearGradient id="woodG" x1="0" x2="1"><stop offset="0" stop-color="#2c1d12"/><stop offset=".5" stop-color="#6a4a2e"/><stop offset="1" stop-color="#2c1d12"/></linearGradient>
    <linearGradient id="brassG" x1="0" x2="1"><stop offset="0" stop-color="#5a4320"/><stop offset=".5" stop-color="#d6ad5c"/><stop offset="1" stop-color="#5a4320"/></linearGradient>
    <linearGradient id="ghoulG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c4c6b6"/><stop offset=".5" stop-color="#8a8d7e"/><stop offset="1" stop-color="#3d4038"/></linearGradient>
    <linearGradient id="ghoulL" x1="0" x2="1"><stop offset="0" stop-color="#6c7064"/><stop offset=".5" stop-color="#a9ac9c"/><stop offset="1" stop-color="#4c4f46"/></linearGradient>
    <linearGradient id="fleshG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8b8a2"/><stop offset=".5" stop-color="#a07e6a"/><stop offset="1" stop-color="#4e372c"/></linearGradient>
    <linearGradient id="fleshL" x1="0" x2="1"><stop offset="0" stop-color="#6e5040"/><stop offset=".45" stop-color="#c09c86"/><stop offset="1" stop-color="#5a4034"/></linearGradient>
    <linearGradient id="boneG" x1="0" x2="1"><stop offset="0" stop-color="#8e8572"/><stop offset=".45" stop-color="#ece4d0"/><stop offset="1" stop-color="#8a8170"/></linearGradient>
    <linearGradient id="apron" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d2e24"/><stop offset=".6" stop-color="#2a1f19"/><stop offset="1" stop-color="#3a0c09"/></linearGradient>
    <linearGradient id="shade" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
    <linearGradient id="shadeV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
    <linearGradient id="tabard" x1="0" x2="1"><stop offset="0" stop-color="#3a0d0b"/><stop offset=".45" stop-color="#8e1f19"/><stop offset="1" stop-color="#2e0a08"/></linearGradient>
    <radialGradient id="eyeG"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".35" stop-color="#e08a2a"/><stop offset="1" stop-color="#e08a2a" stop-opacity="0"/></radialGradient>
    <radialGradient id="eyeR"><stop offset="0" stop-color="#ffb0a0"/><stop offset=".35" stop-color="#d0261a"/><stop offset="1" stop-color="#d0261a" stop-opacity="0"/></radialGradient>
    <radialGradient id="eyeC"><stop offset="0" stop-color="#d8fff6"/><stop offset=".35" stop-color="#4fb3a2"/><stop offset="1" stop-color="#4fb3a2" stop-opacity="0"/></radialGradient>
    <radialGradient id="wound"><stop offset="0" stop-color="#2a0402"/><stop offset=".6" stop-color="#8a120c"/><stop offset="1" stop-color="#5a0a06"/></radialGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="#f09040" stop-opacity=".34"/><stop offset=".4" stop-color="#d9823a" stop-opacity=".12"/><stop offset="1" stop-color="#d9823a" stop-opacity="0"/></radialGradient>
    <radialGradient id="floorLight" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#3a2d20" stop-opacity=".7"/><stop offset="1" stop-color="#3a2d20" stop-opacity="0"/></radialGradient>
    <radialGradient id="vig" cx=".5" cy=".55" r=".75"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".92"/></radialGradient>
    <radialGradient id="shadow"><stop offset="0" stop-color="#000" stop-opacity=".75"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <linearGradient id="fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a5248" stop-opacity="0"/><stop offset="1" stop-color="#5a5248" stop-opacity=".24"/></linearGradient>
    <pattern id="stones" width="64" height="36" patternUnits="userSpaceOnUse"><rect width="64" height="36" fill="#211d17"/><rect x="2" y="2" width="28" height="14" rx="2" fill="#2a251e"/><rect x="34" y="2" width="28" height="14" rx="2" fill="#27221b"/><rect x="-14" y="20" width="28" height="14" rx="2" fill="#26211a"/><rect x="18" y="20" width="28" height="14" rx="2" fill="#2c261f"/><rect x="50" y="20" width="28" height="14" rx="2" fill="#26211a"/><path d="M4 3h24M36 3h24M20 21h24" stroke="#3a332a" stroke-width="1"/><path d="M8 9l5 3M44 27l-4 4" stroke="#15120e" stroke-width="1"/></pattern>
    <pattern id="etch" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#4a4436"/><path d="M0 3q1.5-2.5 3 0t3 0" stroke="#d9b866" stroke-width=".9" fill="none"/><circle cx="1.5" cy="1" r=".6" fill="#e8cf8a"/></pattern>
    <pattern id="etchD" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#141414"/><path d="M0 3q1.5-2.5 3 0t3 0" stroke="#6a2a1e" stroke-width=".9" fill="none"/></pattern>
    <filter id="toWhite" x="-50%" y="-50%" width="200%" height="200%"><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0"/></filter>
    <filter id="glowF" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
  </defs>`;

  // 有描邊的肢段：粗線 + 深色外框 + 一條高光
  const seg = (pts, w, fill, hi = '#ffffff', hio = 0.18) => {
    const d = 'M' + pts.map(p => p.join(' ')).join('L');
    return `<path d="${d}" stroke="${INK}" stroke-width="${w + 3.5}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${d}" stroke="${fill}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${d}" stroke="${hi}" stroke-opacity="${hio}" stroke-width="${Math.max(1.4, w * 0.18)}" fill="none" stroke-linecap="round" transform="translate(${-w * 0.22} ${-w * 0.1})"/>`;
  };
  const shp = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="2" stroke-linejoin="round" ${extra}/>`;
  const shade = d => `<path d="${d}" fill="url(#shade)"/>`;
  const rivet = (x, y, r = 1.3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#d8dde0"/><circle cx="${x + .3}" cy="${y + .3}" r="${r * .5}" fill="#3a3f42"/>`;
  const eye = (x, y, g = 'eyeG', r = 6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${g})" filter="url(#glowF)"/><circle cx="${x}" cy="${y}" r="${r * .28}" fill="#fff6dc"/>`;

  // 武器：在原點握持，向上（-y）延伸
  const blade = (len, w, tip) => `<path d="M${-w}-2V${-len}L0${-len - tip}L${w}${-len}V-2Z" fill="url(#steelG)" stroke="${INK}" stroke-width="1.4"/><path d="M0-4V${-len - tip + 6}" stroke="#4d565b" stroke-width=".9"/>`;
  const grip = (len, w = 2.2) => `<rect x="${-w}" y="1" width="${w * 2}" height="${len}" fill="#3b2a1d" stroke="${INK}" stroke-width="1"/>${Array.from({ length: Math.floor(len / 3) }, (_, i) => `<path d="M${-w} ${3 + i * 3}l${w * 2} 2" stroke="#1f150e" stroke-width=".9"/>`).join('')}`;
  const WPN = {
    longsword: `${blade(72, 2.8, 11)}<path d="M-13-1Q0-6 13-1L13 2Q0-2-13 2Z" fill="url(#brassG)" stroke="${INK}" stroke-width="1"/>${grip(13)}<circle cy="16" r="3.8" fill="url(#brassG)" stroke="${INK}" stroke-width="1"/>`,
    greatsword: `${blade(102, 3.6, 13)}<path d="M-3.6-14h7.2v-10h-7.2Z" fill="#2e2620"/><path d="M-18 0Q0-7 18 0L18 3Q0-2-18 3Z" fill="url(#brassG)" stroke="${INK}" stroke-width="1"/>${grip(24, 2.4)}<path d="M0 27l-4.5 4l4.5 4l4.5-4Z" fill="url(#brassG)" stroke="${INK}" stroke-width="1"/>`,
    rondel: `${blade(28, 1.9, 7)}<circle cy="-1" r="5" fill="url(#brassG)" stroke="${INK}"/>${grip(10)}<circle cy="13" r="5" fill="url(#brassG)" stroke="${INK}"/>`,
    mace: `<rect x="-2.2" y="-54" width="4.4" height="68" fill="url(#woodG)" stroke="${INK}" stroke-width="1"/><path d="M-2.2 4h4.4M-2.2 8h4.4" stroke="#1a120c"/>
      ${[-60, -30, 0, 30, 60].map(a => `<path d="M0-62l-4-12h8Z" transform="rotate(${a} 0 -62)" fill="url(#steelG)" stroke="${INK}" stroke-width="1"/>`).join('')}<circle cy="-62" r="9" fill="url(#steelG)" stroke="${INK}" stroke-width="1.4"/><circle cx="-3" cy="-65" r="2.5" fill="#fff" opacity=".5"/>`,
    axe: `<rect x="-2.2" y="-66" width="4.4" height="80" fill="url(#woodG)" stroke="${INK}" stroke-width="1"/><path d="M2-66Q26-76 28-44Q15-49 2-45Z" fill="url(#steelG)" stroke="${INK}" stroke-width="1.4"/><path d="M24-70Q30-58 27-45" stroke="#f3f6f7" stroke-width="1.3" fill="none"/><path d="M-2-60l-8 4l8 4" fill="#6b747a" stroke="${INK}"/>`,
    warhammer: `<rect x="-2.2" y="-92" width="4.4" height="124" fill="url(#woodG)" stroke="${INK}" stroke-width="1"/><path d="M-2.2-40h4.4M-2.2 20h4.4" stroke="#7a838a" stroke-width="3"/><rect x="-10" y="-101" width="20" height="12" rx="1.5" fill="url(#steelG)" stroke="${INK}" stroke-width="1.3"/><path d="M10-99L25-95L10-91Z" fill="url(#steelG)" stroke="${INK}"/><path d="M-2-101L0-114L2-101Z" fill="url(#steelG)" stroke="${INK}"/>`,
    rustsword: `<path d="M-2.8-2V-70L-1-74L0-80L2.8-71L2-56L3.2-50V-2Z" fill="#7a6551" stroke="${INK}" stroke-width="1.3"/><path d="M-2.8-30h3M0-52h2.8M-1-14h3" stroke="#4a2a1a" stroke-width="3"/><path d="M-11-2h22v4h-22Z" fill="#4a3a2c" stroke="${INK}"/>${grip(12)}`,
    cleaver: `<rect x="-4" y="-2" width="8" height="30" rx="2" fill="url(#woodG)" stroke="${INK}" stroke-width="1.2"/>${rivet(0, 8, 1.6)}${rivet(0, 18, 1.6)}
      <path d="M-8-2L46-2L52-66L-6-58Z" fill="url(#steelG)" stroke="${INK}" stroke-width="1.6"/><path d="M-8-2L46-2L47-12L-7-10Z" fill="#59626a"/><path d="M50-62L46-4" stroke="#f4f7f8" stroke-width="1.4"/>
      <path d="M8-30q10 6 22-2q6 10-4 18q-10 2-18-16Z" fill="#6d120e" opacity=".9"/><path d="M30-16q2 8 0 14M22-12q1 6 0 10" stroke="#6d120e" stroke-width="2.4" stroke-linecap="round"/><circle cx="40" cy="-52" r="3.4" fill="#141414" stroke="#6b747a"/>`,
  };

  // 武器上的定位點：hilt 握把、tip 刃尖，動畫用來算出要衝多遠才砍得到
  const TIP = { longsword: [0, 84], greatsword: [0, 116], rondel: [0, 36], mace: [0, 72], axe: [26, 58], warhammer: [22, 96], rustsword: [0, 80], cleaver: [50, 58] };
  const marks = (hx, hy, tx, ty) => `<circle class="hilt" cx="${hx}" cy="${hy}" r=".1" fill="none"/><circle class="tip" cx="${tx}" cy="${ty}" r=".1" fill="none"/>`;
  const wpn = k => WPN[k] ? WPN[k] + marks(0, 0, TIP[k][0], -TIP[k][1]) : '';

  const SHD = {
    none: '',
    round: `<circle cx="40" cy="-118" r="28" fill="url(#woodG)" stroke="${INK}" stroke-width="2.5"/><circle cx="40" cy="-118" r="25" fill="none" stroke="#7a838a" stroke-width="3"/>
      <path d="M17-118h46M40-141v46" stroke="#2a1c12" stroke-width="1.2"/><circle cx="40" cy="-118" r="8" fill="url(#steelG)" stroke="${INK}" stroke-width="1.4"/>
      ${[0, 60, 120, 180, 240, 300].map(a => rivet(40 + 25 * Math.cos(a * Math.PI / 180), -118 + 25 * Math.sin(a * Math.PI / 180), 1.4)).join('')}<path d="M24-130q8-10 20-12" stroke="#fff" stroke-opacity=".2" stroke-width="2" fill="none"/>`,
    kite: `<path d="M15-153Q38-160 61-153Q63-112 38-68Q13-112 15-153Z" fill="url(#tabard)" stroke="${INK}" stroke-width="2.5"/>
      <path d="M18-150Q38-156 58-150Q60-114 38-74Q16-114 18-150Z" fill="none" stroke="url(#steelG)" stroke-width="3"/>
      <path d="M38-148V-80M24-128H52" stroke="#d8c79a" stroke-width="5"/><path d="M38-148V-80M24-128H52" stroke="#8a7748" stroke-width="1.2"/>
      <path d="M20-148Q30-152 36-150Q30-120 22-112Z" fill="#fff" opacity=".1"/>${rivet(38, -128, 1.8)}`,
  };

  // 盾牌握在左手（手位置約在 (2,-114)），擋在身體前方
  const shield = k => k === 'kite' ? `<g transform="translate(-34 0)">${SHD.kite}</g>` : k === 'round' ? `<g transform="translate(-36 4)">${SHD.round}</g>` : '';

  // ---------- 角色定義：order 決定繪製順序，parts[id] = { svg, pivot, droop, lay } ----------
  // pivot 關節點；droop 打碎後下垂角度；lay 斷肢落地的位置與角度 [dx, rot]

  // 16 世紀全身板甲：閉合式頭盔、層疊肩甲、蝕刻飾帶、腿裙甲、翼形膝甲
  function knight(eq, weaponKey, dark) {
    const f = id => fillOf(eq[id], dark);
    const plate = id => matOf(eq[id]) === 'plate';
    const P = dark ? 'url(#plateD)' : 'url(#plate)';
    const S = dark ? 'url(#plateD)' : 'url(#steelG)';
    const ET = dark ? 'url(#etchD)' : 'url(#etch)';
    const HI = dark ? '#6d7377' : '#ffffff';
    const skin = dark ? '#2b2622' : 'url(#fleshL)';
    const hd = eq.head || 'none';
    const band = (d, w = 4) => `<path d="${d}" stroke="${INK}" stroke-width="${w + 1.6}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${ET}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
    const hl = (d, o = .55, w = 1.4) => `<path d="${d}" stroke="${HI}" stroke-opacity="${o}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
    // 一片甲片：圓角帶狀，含邊緣高光與鉚釘
    const lame = (x, y, w, h, r = 3, rv = true) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${P}" stroke="${INK}" stroke-width="1.5"/>${hl(`M${x + 2} ${y + 1.4}h${w - 4}`, .5, 1)}${rv ? rivet(x + 3, y + h / 2, 1) + rivet(x + w - 3, y + h / 2, 1) : ''}`;

    const face = `${shp('M-13-176Q-16-196-6-204Q8-210 15-198Q17-186 12-176Q0-170-13-176Z', skin)}`;
    const helmD = 'M-17-178Q-21-210 0-217Q20-218 23-198Q24-186 20-176Q10-169 0-169Q-12-169-17-178Z';
    const head = {
      none: `${face}<path d="M-15-190Q-14-212 4-208Q18-206 16-194Q6-202-15-190Z" fill="#241a14" stroke="${INK}" stroke-width="1.5"/>
        <circle cx="9" cy="-191" r="1.6" fill="${INK}"/><path d="M14-184l-4 1M6-180q4 1 7-1" stroke="${INK}" stroke-width="1.2" fill="none"/>`,
      cap: `${face}${shp('M-17-190Q-16-212 2-212Q19-210 18-192Q0-198-17-190Z', f('head'))}<circle cx="9" cy="-187" r="1.6" fill="${INK}"/><path d="M6-178q4 1 7-1" stroke="${INK}" stroke-width="1.2" fill="none"/>`,
      coif: `${shp('M-19-170Q-22-208 0-212Q22-209 19-170Q0-163-19-170Z', f('head'))}${shp('M2-200Q16-200 16-186Q16-174 6-174Q0-180 2-200Z', skin)}
        <circle cx="10" cy="-190" r="1.6" fill="${INK}"/>${shade('M-19-170Q-22-208 0-212Q22-209 19-170Q0-163-19-170Z')}`,
      // 米蘭式 armet：圓蛋形頭殼、窄橫眼縫、頰甲在下巴合攏、腦後圓盤、下巴加強甲
      helm: `${shp(helmD, P)}
        ${hl('M-13-202Q-10-214 2-215', .75, 2.4)}${hl('M-6-210Q4-214 12-210', .35, 1.2)}
        ${shp('M3-201Q14-204 23-198Q24-190 22-186Q12-187 3-190Z', P)}
        <path d="M5-195.5Q14-197 23.5-194" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>${dark ? `<path d="M5-195.5Q14-197 23.5-194" stroke="#ff5a3a" stroke-width="4" filter="url(#glowF)"/>` : ''}
        ${hl('M5-199Q14-201 21-197', .6, 1)}
        <path d="M-4-213Q-2-196-6-176" stroke="${INK}" stroke-width="1.2" fill="none"/>
        ${shp('M-3-188Q10-190 22-185Q22-177 17-172Q6-168-4-171Z', P)}${hl('M0-186Q10-188 19-184', .55, 1)}
        <path d="M-2-180h6" stroke="#3a2416" stroke-width="2.4"/>${rivet(6, -180, 1.4)}
        ${rivet(-2, -197, 1.8)}${rivet(-6, -185, 1.2)}${rivet(14, -210, 1.1)}
        <path d="M-18-180l-5 3" stroke="${INK}" stroke-width="3"/><circle cx="-25" cy="-176" r="6" fill="${S}" stroke="${INK}" stroke-width="1.4"/><circle cx="-25" cy="-176" r="2" fill="${P}" stroke="${INK}" stroke-width=".8"/>
        ${shade(helmD)}
        ${lame(-16, -172, 34, 5, 2, false)}${lame(-18, -168, 38, 5, 2, false)}${band('M-17-165.5H19', 1.4)}`,
    }[hd];

    // 軀幹
    const torsoD = 'M-30-166Q-37-130-25-90L25-90Q35-130 28-166Q0-176-30-166Z';
    let torso;
    if (plate('torso')) {
      const breast = 'M-28-166Q-34-132-24-98Q0-90 26-98Q34-132 28-166Q0-174-28-166Z';
      torso = `${shp(breast, P)}
        <path d="M4-170Q10-130 2-94" stroke="${INK}" stroke-width="1.2" fill="none"/>${hl('M3-168Q8-130 1-96', .75, 1.6)}
        ${band('M-6-166Q-2-130-6-98', 4)}${band('M14-166Q18-130 12-98', 4)}
        ${band('M-28-166Q0-174 28-166', 3)}
        ${shade(breast)}${hl('M-24-160Q-30-130-22-104', .25, 3)}
        ${shp('M-26-104Q0-96 26-104L27-94Q0-86-27-94Z', P)}${band('M-26-97Q0-90 26-97', 2)}
        <path d="M-27-96H27" stroke="#3a2416" stroke-width="3"/>${shp('M-3-99h6v6h-6Z', 'url(#brassG)')}
        ${[0, 1, 2].map(i => shp(`M${-25 - i}${-92 + i * 6}Q0${-86 + i * 6} ${25 + i}${-92 + i * 6}L${25 + i}${-86 + i * 6}Q0${-80 + i * 6} ${-25 - i}${-86 + i * 6}Z`, P)).join('')}
        ${rivet(-20, -89)}${rivet(20, -89)}`;
    } else {
      const tabardOn = !dark && matOf(eq.torso) === 'mail';
      torso = `${shp(torsoD, f('torso'))}
        ${matOf(eq.torso) === 'quilt' ? `<path d="M-28-150h56M-27-130h54M-26-110h52" stroke="#2c2318" stroke-width="1.5"/>` : ''}
        ${tabardOn ? shp('M-14-158L14-158L18-92L-18-92Z', 'url(#tabard)') + `<path d="M0-150V-104M-8-134H8" stroke="#d8c79a" stroke-width="3"/>` : ''}
        ${shade(torsoD)}${shp('M-27-100H27V-91H-27Z', '#2a1d14')}${shp('M-4-101h8v11h-8Z', 'url(#brassG)')}
        ${shp('M-26-91L26-91L29-76L-29-76Z', f('legs'))}`;
    }

    // 腿：板甲腿含腿裙甲、翼形膝甲、脛甲、鐵靴
    const leg = (hip, knee, ank, toe, front) => {
      if (!plate('legs')) {
        const p = f('legs');
        return `${seg([hip, knee], 16, p)}${seg([knee, ank], 13, p)}
          ${matOf(eq.legs) === 'mail' ? `<circle cx="${knee[0]}" cy="${knee[1]}" r="8.5" fill="${S}" stroke="${INK}" stroke-width="1.6"/>` : ''}
          ${shp(`M${ank[0] - 8} ${ank[1] - 6}L${ank[0] + 6} ${ank[1] - 6}Q${toe} ${ank[1] - 4} ${toe + 2} 0H${ank[0] - 10}Z`, '#2a1d14')}`;
      }
      const [hx, hy] = hip, [kx, ky] = knee, [ax, ay] = ank;
      return `${seg([hip, knee], 17, P, HI, .25)}${band(`M${hx + 2} ${hy + 8}L${kx + 2} ${ky - 10}`, 3)}
        ${seg([knee, ank], 14, P, HI, .3)}${band(`M${kx + 2} ${ky + 10}L${ax + 2} ${ay - 6}`, 3)}
        ${shp(`M${kx - 9} ${ky - 4}Q${kx} ${ky - 14} ${kx + 9} ${ky - 4}Q${kx + 10} ${ky + 6} ${kx} ${ky + 9}Q${kx - 10} ${ky + 6} ${kx - 9} ${ky - 4}Z`, S)}
        ${shp(`M${kx + front * 7} ${ky - 6}l${front * 9} 4l${-front * 9} 8Z`, P)}${rivet(kx, ky)}
        ${lame(ax - 9, ay - 6, 18, 4, 2, false)}
        ${shp(`M${ax - 9} ${ay - 2}L${ax + 6} ${ay - 2}Q${toe} ${ay} ${toe + 2} 0H${ax - 11}Z`, P)}
        <path d="M${ax - 8} -6H${toe - 2}M${ax - 9} -3H${toe}" stroke="${INK}" stroke-width="1"/>${hl(`M${ax - 6} ${ay - 1}H${ax + 4}`, .5)}
        ${[0, 1, 2].map(i => lame(hx - 11, hy - 2 + i * 7, 22, 8, 2, i === 0)).join('')}${band(`M${hx - 10} ${hy + 19}H${hx + 10}`, 1.6)}`;
    };

    // 肩甲：層疊甲片＋立起的護頸片
    const pauldron = (x, y, flip) => plate('arms')
      ? `${shp(`M${x - 17} ${y + 4}Q${x - 18} ${y - 16} ${x} ${y - 17}Q${x + 18} ${y - 16} ${x + 17} ${y + 4}Q${x} ${y + 10} ${x - 17} ${y + 4}Z`, P)}
        ${band(`M${x - 15} ${y + 2}Q${x} ${y + 8} ${x + 15} ${y + 2}`, 2.6)}
        ${[0, 1].map(i => shp(`M${x - 15 + i} ${y + 6 + i * 6}Q${x} ${y + 12 + i * 6} ${x + 15 - i} ${y + 6 + i * 6}L${x + 14 - i} ${y + 11 + i * 6}Q${x} ${y + 16 + i * 6} ${x - 14 + i} ${y + 11 + i * 6}Z`, P)).join('')}
        ${shp(`M${x - flip * 4} ${y - 16}L${x - flip * 1} ${y - 28}L${x + flip * 8} ${y - 18}Z`, S)}
        ${hl(`M${x - 12} ${y - 6}Q${x - 6} ${y - 14} ${x + 4} ${y - 14}`, .6, 2)}${rivet(x + flip * 7, y - 6)}${rivet(x - flip * 9, y - 2)}`
      : `<circle cx="${x}" cy="${y}" r="12" fill="${f('arms')}" stroke="${INK}" stroke-width="2"/>`;
    const couter = (x, y, flip) => `${shp(`M${x - 7} ${y - 4}Q${x} ${y - 10} ${x + 7} ${y - 4}Q${x + 8} ${y + 5} ${x} ${y + 7}Q${x - 8} ${y + 5} ${x - 7} ${y - 4}Z`, S)}
      ${shp(`M${x - flip * 5} ${y + 2}Q${x - flip * 18} ${y + 2} ${x - flip * 14} ${y + 14}Q${x - flip * 6} ${y + 10} ${x - flip * 2} ${y + 6}Z`, P)}${rivet(x, y)}`;
    const gaunt = (x, y, ang = 0) => plate('arms')
      ? `<g transform="rotate(${ang} ${x} ${y})">${shp(`M${x - 9} ${y - 14}L${x + 9} ${y - 14}L${x + 6} ${y - 4}L${x - 6} ${y - 4}Z`, P)}${band(`M${x - 8} ${y - 12.5}H${x + 8}`, 1.6)}
        ${shp(`M${x - 6} ${y - 4}Q${x} ${y - 7} ${x + 6} ${y - 4}L${x + 7} ${y + 5}Q${x} ${y + 9} ${x - 7} ${y + 5}Z`, S)}<path d="M${x - 6} ${y}h12M${x - 6} ${y + 3}h12" stroke="${INK}" stroke-width=".9"/></g>`
      : `<circle cx="${x}" cy="${y}" r="6" fill="#3a2a1e" stroke="${INK}" stroke-width="1.6"/>`;
    const armSeg = (pts, w) => plate('arms') ? seg(pts, w, P, HI, .3) : seg(pts, w, f('arms'));

    return {
      order: ['legL', 'legR', 'torso', 'head', 'armR', 'armL'],
      parts: {
        legL: { pivot: [-13, -90], droop: 0, lay: [-46, 90], svg: leg([-13, -86], [-16, -48], [-17, -10], -2, -1) },
        torso: { svg: torso },
        legR: { pivot: [10, -90], droop: 0, lay: [40, -90], svg: leg([10, -86], [15, -48], [17, -10], 34, 1) },
        head: { pivot: [0, -172], bite: [0, -214, 19], droop: 0, lay: [70, 100], svg: head },
        armL: { pivot: [-24, -156], droop: 25, lay: [-70, 70], svg: `${armSeg([[-24, -154], [-24, -126], [-2, -114]], 13)}${plate('arms') ? couter(-24, -126, 1) : ''}${gaunt(0, -112, -70)}${pauldron(-24, -158, -1)}${shield(eq.shield)}` },
        armR: { pivot: [20, -158], droop: 60, lay: [60, 160], guard: 1, svg: `<g transform="translate(46 -128) rotate(62)">${wpn(weaponKey)}</g>${armSeg([[20, -156], [28, -132], [44, -128]], 12)}${plate('arms') ? couter(28, -132, -1) : ''}${gaunt(46, -128, 240)}${pauldron(20, -160, 1)}` },
      },
    };
  }

  // 骨頭：兩端有關節突起
  const bone = (a, b, w) => `${seg([a, b], w, 'url(#boneG)', '#fff', .3)}${[a, b].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${w * .78}" fill="#d9d0bb" stroke="${INK}" stroke-width="1.4"/>`).join('')}`;
  const claw = (x, y, rs, c = '#1d1c18') => rs.map(([dx, dy]) => `<path d="M${x} ${y}q${dx * .3} ${dy * .6} ${dx} ${dy}" stroke="${INK}" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M${x} ${y}q${dx * .3} ${dy * .6} ${dx} ${dy}" stroke="${c}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`).join('');

  const MON = {
    ghoul: () => ({
      order: ['legL', 'armL', 'torso', 'legR', 'head', 'armR'],
      parts: {
        legL: { pivot: [-10, -70], droop: 0, lay: [-40, 90], svg: `${seg([[-12, -70], [-26, -34], [-14, -6]], 10, '#4f5249', '#fff', .1)}${claw(-14, -4, [[-8, 4], [0, 5], [8, 4]])}` },
        armL: { pivot: [18, -118], droop: 30, lay: [80, -80], svg: `${seg([[18, -118], [0, -86], [6, -48], [10, -24]], 8, '#55584f', '#fff', .1)}<circle cx="0" cy="-86" r="5" fill="#4a4d45" stroke="${INK}"/>${claw(10, -22, [[-7, 16], [2, 17], [10, 13]])}` },
        torso: { svg: `${shp('M-28-70Q-38-124 6-146Q44-154 56-120Q44-92 20-80Q0-64-28-70Z', 'url(#ghoulG)')}
          ${[[-20, -110], [-12, -126], [-1, -136], [12, -142], [26, -144]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="4" fill="#d4d6c8" stroke="${INK}" stroke-width="1.2"/>`).join('')}
          ${[0, 1, 2, 3].map(i => `<path d="M${-4 + i * 2}${-120 + i * 11}q${14 + i} ${8 - i} ${30 - i * 2} ${2 - i}" stroke="#3a3c35" stroke-width="2.6" fill="none"/><path d="M${-3 + i * 2}${-122 + i * 11}q${14 + i} ${8 - i} ${30 - i * 2} ${2 - i}" stroke="#c9cbbd" stroke-width="1" fill="none" opacity=".6"/>`).join('')}
          <path d="M-22-82q12 8 28 2" stroke="#2c1a14" stroke-width="2" fill="none"/><path d="M-10-100q-6 10 2 20" stroke="#5a2a20" stroke-width="1.6" fill="none"/>
          <path d="M-28-70Q-38-124 6-146Q44-154 56-120Q44-92 20-80Q0-64-28-70Z" fill="url(#shadeV)"/>` },
        legR: { pivot: [6, -72], droop: 0, lay: [50, -90], svg: `${seg([[4, -74], [20, -40], [24, -6]], 11, 'url(#ghoulL)')}<circle cx="20" cy="-40" r="6" fill="#8d9083" stroke="${INK}" stroke-width="1.4"/>${claw(26, -4, [[-6, 4], [4, 5], [12, 3]])}` },
        head: { pivot: [46, -124], bite: [54, -139, 27], droop: 0, lay: [110, 70], svg: `${shp('M40-122Q42-142 62-140Q84-136 88-116Q84-98 64-98Q46-100 40-122Z', 'url(#ghoulG)')}
          ${shp('M58-112Q74-106 90-114L88-100Q72-94 58-104Z', '#170a07')}
          ${[62, 67, 72, 77, 82, 86].map((x, i) => `<path d="M${x}-${111 - i * .3}l1.2 ${4 + (i % 2) * 2}l1.2-${4 + (i % 2) * 2}Z" fill="#e6dfc8"/>`).join('')}${[66, 72, 79].map(x => `<path d="M${x}-99l1-4l1 4Z" fill="#cfc7ae"/>`).join('')}
          <ellipse cx="70" cy="-125" rx="6" ry="4.5" fill="#0d0907"/>${eye(71, -125, 'eyeG', 5)}<path d="M62-131q8-4 16 0" stroke="${INK}" stroke-width="2" fill="none"/>
          <path d="M48-136q-6-10-2-20M54-138q0-12 6-18M60-139q4-10 12-14" stroke="#2a2a24" stroke-width="1.2" fill="none"/><path d="M84-112q-4-2-4-6" stroke="#5a2a20" stroke-width="1.4" fill="none"/>` },
        armR: { pivot: [36, -126], droop: 35, lay: [90, -70], svg: `${seg([[36, -126], [62, -100], [72, -58], [76, -32]], 9, 'url(#ghoulL)')}<circle cx="62" cy="-100" r="5.5" fill="#9a9c8f" stroke="${INK}" stroke-width="1.4"/>${claw(76, -30, [[-6, 22], [5, 22], [13, 16]])}${marks(76, -32, 82, -8)}` },
      },
    }),
    skeleton: () => ({
      order: ['legL', 'legR', 'torso', 'head', 'armR', 'armL'],
      parts: {
        legL: { pivot: [-6, -92], droop: 0, lay: [-40, 90], svg: `${bone([-6, -92], [-14, -50], 5.5)}${bone([-14, -50], [-11, -8], 5)}${shp('M-20-8h16l2 7h-20Z', '#a49b86')}` },
        torso: { svg: `${shp('M-20-100Q-24-92-16-86H16Q24-92 20-100Z', 'url(#boneG)')}
          <path d="M0-92V-164" stroke="${INK}" stroke-width="8"/>${Array.from({ length: 9 }, (_, i) => `<rect x="-3.5" y="${-164 + i * 8}" width="7" height="6" rx="1.5" fill="#d9d0bb" stroke="${INK}" stroke-width="1"/>`).join('')}
          ${shp('M-23-164Q0-172 23-164L19-102Q0-96-19-102Z', 'url(#mailR)', 'opacity=".95"')}<path d="M-19-102l4 8l5-6l5 7l5-7l5 7l5-6l4 6" stroke="#2e241b" stroke-width="2" fill="none"/>
          <path d="M-8-150h16v18h-16Z" fill="#0d0b09" opacity=".6"/>
          ${[0, 1, 2, 3].map(i => `<path d="M-${15 - i}${-150 + i * 12}q${15 - i} ${7} ${30 - i * 2} 0" stroke="${INK}" stroke-width="5" fill="none"/><path d="M-${15 - i}${-150 + i * 12}q${15 - i} ${7} ${30 - i * 2} 0" stroke="url(#boneG)" stroke-width="3" fill="none"/>`).join('')}
          ${shade('M-23-164Q0-172 23-164L19-102Q0-96-19-102Z')}<path d="M-23-166Q0-174 23-166" stroke="url(#boneG)" stroke-width="5"/>` },
        legR: { pivot: [6, -92], droop: 0, lay: [44, -90], svg: `${bone([6, -92], [13, -50], 5.5)}${bone([13, -50], [20, -8], 5)}${shp('M14-8h18l2 7h-22Z', '#cfc6b2')}` },
        head: { pivot: [0, -166], bite: [0, -201, 15], droop: 0, lay: [90, 30], svg: `${shp('M-15-180Q-16-200 2-200Q18-200 18-182Q18-172 12-170H-8Q-15-172-15-180Z', 'url(#boneG)')}
          ${shp('M-2-172h15v8q-8 3-15 0Z', '#c4bba6')}<path d="M1-171v6M5-171v7M9-171v6" stroke="#4a4436" stroke-width="1"/>
          <ellipse cx="7" cy="-184" rx="5" ry="5.5" fill="#080706"/><ellipse cx="-5" cy="-184" rx="3.8" ry="5" fill="#080706"/>${eye(7, -184, 'eyeC', 4.5)}
          <path d="M14-176l2 3h-3Z" fill="#080706"/><path d="M-6-198l6 8l-3 6M10-198l-2 6" stroke="#5a5446" stroke-width="1.2" fill="none"/>
          ${shp('M-17-188Q-18-206 2-208Q22-206 20-188L16-192Q2-198-13-192Z', 'url(#mailR)')}` },
        armL: { pivot: [-14, -154], droop: 25, lay: [-70, 70], svg: `${bone([-14, -154], [-16, -126], 4.5)}${bone([-16, -126], [0, -114], 4)}${shield('round')}` },
        armR: { pivot: [18, -156], droop: 120, lay: [60, 160], svg: `<g transform="translate(44 -172) rotate(14)">${wpn('rustsword')}</g>${bone([18, -156], [32, -164], 4.5)}${bone([32, -164], [44, -172], 4)}<circle cx="18" cy="-156" r="7" fill="url(#boneG)" stroke="${INK}" stroke-width="1.4"/>` },
      },
    }),
    fallen: () => knight({ head: 'helm', torso: 'plate', arms: 'plate', legs: 'mail', shield: 'none' }, 'greatsword', true),
    butcher: () => ({
      order: ['legL', 'armL', 'torso', 'legR', 'head', 'armR'],
      parts: {
        legL: { pivot: [-26, -100], droop: 0, lay: [-60, 90], svg: `${seg([[-26, -100], [-30, -50], [-28, -16]], 30, '#5e4a3e', '#fff', .08)}${shp('M-48-18h40l4 18h-48Z', '#24190f')}<path d="M-46-10h40" stroke="#3a2a1c" stroke-width="1.5"/>` },
        armL: { pivot: [-42, -200], droop: 20, lay: [-110, 70], svg: `${seg([[-42, -200], [-70, -150], [-64, -106]], 26, 'url(#fleshL)')}<path d="M-66-150q6 8 0 16" stroke="#6e5142" stroke-width="2" fill="none"/>
          ${shp('M-72-110h16v10h-16Z', '#2a1d14')}<path d="M-64-100v18" stroke="#3a3a3a" stroke-width="3.5"/><path d="M-64-82q-18 6-13 24q7 15 21 3" stroke="${INK}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M-64-82q-18 6-13 24q7 15 21 3" stroke="url(#steelG)" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M-56-55l-3-5" stroke="#6d120e" stroke-width="3"/>` },
        torso: { svg: `${shp('M-60-208Q-86-124-50-90L54-90Q90-130 62-212Q0-242-60-208Z', 'url(#fleshG)')}
          <path d="M-36-196Q-6-184 24-200M-46-174q30 14 72 0" stroke="#6e5142" stroke-width="3" fill="none"/><path d="M-8-200q4 20 0 36" stroke="#6e5142" stroke-width="2" fill="none"/>
          ${shp('M-44-152L50-152L56-56L-50-56Z', 'url(#apron)')}<path d="M-44-152L-58-208M50-152L60-210" stroke="${INK}" stroke-width="6"/><path d="M-44-152L-58-208M50-152L60-210" stroke="#3a2a1e" stroke-width="3.5"/>
          <path d="M-46-62q50 8 100 0" stroke="#4a0a07" stroke-width="5" fill="none" opacity=".8"/>
          <ellipse cx="6" cy="-112" rx="22" ry="14" fill="#5a0f0c" opacity=".85"/><ellipse cx="-24" cy="-84" rx="10" ry="16" fill="#5a0f0c" opacity=".75"/><ellipse cx="30" cy="-136" rx="8" ry="6" fill="#6d120e" opacity=".8"/>
          ${[-10, 6, 26].map(x => `<path d="M${x}-98q2 14 0 26" stroke="#4a0a07" stroke-width="2.6" stroke-linecap="round"/>`).join('')}
          ${shp('M-22-150h26v14h-26Z', '#1e1610')}<path d="M-20-148h22M-20-142h22M-20-138h22" stroke="#4a3a2a" stroke-width=".8"/>
          <path d="M-14-180v14M-20-174h12M-2-178v14M-8-172h12M10-180v14M4-174h12" stroke="#2b1c16" stroke-width="1.6"/>
          <path d="M-60-208Q-86-124-50-90L54-90Q90-130 62-212Q0-242-60-208Z" fill="url(#shade)"/>
          ${shp('M-50-96L54-96L50-86L-46-86Z', '#2a1d14')}${shp('M-4-97h10v12h-10Z', '#6b5a3e')}` },
        legR: { pivot: [18, -100], droop: 0, lay: [70, -90], svg: `${seg([[18, -100], [24, -50], [28, -16]], 30, 'url(#fleshL)')}${shp('M8-18h42l4 18h-48Z', '#2e2014')}<path d="M10-10h42" stroke="#4a3a2c" stroke-width="1.5"/><path d="M14-64q10 4 22 0" stroke="#6e5142" stroke-width="2" fill="none"/>` },
        head: { pivot: [4, -226], bite: [0, -274, 30], droop: 0, lay: [130, 40], svg: `${shp('M-26-222Q-30-270 4-276Q36-272 34-222Q4-212-26-222Z', '#8a7656')}
          <path d="M-26-222Q-30-270 4-276Q36-272 34-222" fill="url(#shade)"/>
          <path d="M-24-226Q4-214 32-226L30-240Q4-228-22-242Z" fill="#5a1410" opacity=".85"/>
          <path d="M-28-224h64" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M-28-224h64" stroke="#4a3a24" stroke-width="4.5" stroke-linecap="round"/>
          <ellipse cx="14" cy="-250" rx="6" ry="7" fill="#0a0605" stroke="#3a2c1c"/><ellipse cx="-6" cy="-252" rx="5" ry="6" fill="#0a0605" stroke="#3a2c1c"/>${eye(14, -250, 'eyeR', 5)}${eye(-6, -252, 'eyeR', 4)}
          <path d="M-16-266l8 4M20-268l-6 6M-20-240l42-2M-6-276v10M-10-272h8" stroke="#3e3020" stroke-width="1.5" fill="none"/>
          ${[-14, -6, 2, 10, 18, 26].map(x => `<path d="M${x}-241v5" stroke="#2a1d10" stroke-width="1.4"/>`).join('')}` },
        armR: { pivot: [54, -204], droop: 140, lay: [110, 150], svg: `<g transform="translate(104 -254) rotate(-12)">${wpn('cleaver')}</g>${seg([[54, -204], [84, -212], [102, -246]], 26, 'url(#fleshL)')}<path d="M80-218q8 2 12 8" stroke="#6e5142" stroke-width="2" fill="none"/><circle cx="54" cy="-204" r="17" fill="url(#fleshG)" stroke="${INK}" stroke-width="2"/>` },
      },
    }),
  };

  // 把角色依部位狀態畫出來。states[id] = 'ok' | 'broken' | 'severed'
  // 傷口：深色裂口、鮮紅邊緣、往下流的血
  function wound({ x, y, r, s, d }) {
    return `<g transform="translate(${x} ${y}) rotate(${r})" pointer-events="none"><path d="M${-s} 0Q0 ${-s * .32} ${s} 0Q0 ${s * .26} ${-s} 0Z" fill="#3a0402" stroke="#8a1810" stroke-width=".8"/>
      <path d="M${-s * .75} -.6Q0 ${-s * .24} ${s * .75} -.6" stroke="#d2402a" stroke-width=".9" fill="none" opacity=".8"/>
      <path d="M${s * .2} 1.5q-1 ${d * .5} .5 ${d}" stroke="#7d0f0a" stroke-width="1.8" fill="none" stroke-linecap="round" transform="rotate(${-r} ${s * .2} 1.5)"/></g>`;
  }

  function body(def, states = {}, clickable = false, wounds = {}) {
    let out = '', floor = '';
    for (const id of def.order) {
      const p = def.parts[id], st = states[id] || 'ok';
      const [px, py] = p.pivot || [0, -130];
      const attrs = `${clickable ? ' class="part"' : ''}${p.guard ? ' data-guard="1"' : ''}${p.bite ? ` data-bite="${p.bite}"` : ''} data-part="${id}" data-px="${px}" data-py="${py}"`;
      if (st === 'severed') {
        const [dx, rot] = p.lay;
        floor += `<ellipse cx="${px + dx}" cy="-3" rx="30" ry="7" fill="#3a0806" opacity=".95"/><ellipse cx="${px + dx - 6}" cy="-4" rx="14" ry="3" fill="#7a120c" opacity=".7"/>
          <g transform="translate(${px + dx} -8) rotate(${rot}) translate(${-px} ${-py})" opacity=".9">${p.svg}<circle cx="${px}" cy="${py}" r="8" fill="url(#wound)"/><circle cx="${px}" cy="${py}" r="3.5" fill="#d9ccb2"/></g>`;
        out += `<g${attrs}><g class="sw"><circle cx="${px}" cy="${py}" r="10" fill="url(#wound)" stroke="${INK}" stroke-width="1.5"/><circle cx="${px + 1}" cy="${py}" r="4.5" fill="#d9ccb2" stroke="#8a7a60"/>
          <path d="M${px} ${py + 7}q-3 14 0 28M${px + 5} ${py + 5}q5 18 2 40M${px - 5} ${py + 6}q-2 8-1 14" stroke="#7d0f0a" stroke-width="3" fill="none" stroke-linecap="round"/>
          <circle cx="${px + 7}" cy="${py + 47}" r="2.4" fill="#7d0f0a"/></g></g>`;
      } else if (st === 'broken') {
        out += `<g${attrs} transform="rotate(${p.droop} ${px} ${py})"><g class="sw">${p.svg}${(wounds[id] || []).map(wound).join('')}<g opacity=".35">${p.svg.replace(/fill="[^"]*"/g, 'fill="#000"')}</g><circle cx="${px}" cy="${py}" r="7" fill="url(#wound)" stroke="${INK}"/></g></g>`;
      } else out += `<g${attrs}><g class="sw">${p.svg}${(wounds[id] || []).map(wound).join('')}</g></g>`;
    }
    return { out, floor };
  }

  function knightDef(eq) { return knight(eq, eq.weapon); }

  // 戰鬥場景
  function scene(eq, monsterId, pStates, eStates, blood, dead = {}, wounds = { p: {}, e: {} }) {
    const k = body(knightDef(eq), pStates, false, wounds.p);
    const m = body(MON[monsterId](), eStates, true, wounds.e);
    const ms = monsterId === 'butcher' ? 0.86 : monsterId === 'ghoul' ? 1.25 : 1.0;
    const fall = (d, dir) => d ? ` transform="translate(${-30 * dir} -14) rotate(${84 * dir})"` : '';
    return `<svg viewBox="0 0 800 340" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${defs}
      <rect width="800" height="340" fill="url(#stones)"/>
      ${[[300, '#16120e'], [220, '#100d0b'], [150, '#0a0807'], [90, '#040303']].map(([w, c]) => `<path d="M${400 - w} 292V${210 - w * 0.55}Q400 ${30 - w * 0.6} ${400 + w} ${210 - w * 0.55}V292Z" fill="${c}" stroke="#2c2620" stroke-width="${w > 200 ? 6 : 3}"/>`).join('')}
      <path d="M330 150v142M470 150v142M352 120v172M448 120v172" stroke="#1a1410" stroke-width="3" opacity=".6"/>
      ${[[96, 40], [728, 60], [36, 210], [770, 200]].map(([x, y]) => `<path d="M${x} ${y}q4 26-2 50q6-24 10-50" stroke="#16120e" stroke-width="2" fill="none"/>`).join('')}
      ${[110, 690].map(x => `<circle cx="${x}" cy="118" r="190" fill="url(#glow)"/>
        <path d="M${x - 3} 124v40M${x + 3} 124v40" stroke="${INK}" stroke-width="2"/><rect x="${x - 4}" y="118" width="8" height="44" fill="#2a2016"/><path d="M${x - 12} 116h24l-5 11h-14Z" fill="#3a2e22" stroke="${INK}" stroke-width="1.5"/>
        <path class="flame" d="M${x} 74Q${x + 15} 98 ${x + 9} 114Q${x} 122 ${x - 9} 114Q${x - 15} 98 ${x} 74Z" fill="#c45a22" filter="url(#glowF)"/>
        <path class="flame" d="M${x} 80Q${x + 13} 100 ${x + 8} 114Q${x} 121 ${x - 8} 114Q${x - 13} 100 ${x} 80Z" fill="#e08a3a"/>
        <path class="flame" d="M${x} 95Q${x + 6} 105 ${x + 3} 113Q${x} 116 ${x - 3} 113Q${x - 6} 105 ${x} 95Z" fill="#ffe2a0"/>`).join('')}
      <path d="M0 292H800V340H0Z" fill="#14110e"/><ellipse cx="400" cy="292" rx="420" ry="40" fill="url(#floorLight)"/>
      <path d="M0 292.5H800M0 312H800M120 292L60 340M280 292L250 340M400 292V340M520 292L550 340M680 292L740 340" stroke="#080706" stroke-width="2"/>
      <g>${blood.map(b => `<ellipse cx="${b.x}" cy="${b.y}" rx="${b.r}" ry="${b.r * 0.28}" fill="#4a0a08" opacity="${b.o}"/>`).join('')}</g>
      <ellipse cx="262" cy="300" rx="60" ry="10" fill="url(#shadow)"/><ellipse cx="540" cy="300" rx="${70 * ms}" ry="11" fill="url(#shadow)"/>
      <g transform="translate(262 300) scale(.74)"><g id="kn">${k.floor}<g${fall(dead.p, -1)}><g class="idle${dead.p ? '' : ' breathe'}"><g id="knb">${k.out}</g></g></g></g></g>
      <g transform="translate(540 300) scale(${-ms} ${ms})"><g id="mo" class="mon">${m.floor}<g${fall(dead.e, 1)}><g class="idle${dead.e ? '' : ' breathe slow'}"><g id="mob">${m.out}</g></g></g></g></g>
      <rect width="800" height="340" fill="url(#fog)" pointer-events="none"/><rect width="800" height="340" fill="url(#vig)" pointer-events="none"/>
      <g id="pops"></g>
    </svg>`;
  }

  function doll(eq) {
    const k = body(knightDef(eq));
    return `<svg viewBox="-120 -300 240 312" aria-label="騎士裝備示意">${defs}
      <ellipse cy="0" rx="110" ry="14" fill="#1a1511"/><ellipse cy="0" rx="60" ry="8" fill="url(#shadow)"/>${k.out}</svg>`;
  }

  // 部位血量不到一半：被敲破的樣子。凹陷、裂紋、翻開的肉、露出的碎骨，往下滴血
  function crack({ x, y, s, seed, head }) {
    let r = seed * 9301 + 49297;
    const R = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    const lines = Array.from({ length: head ? 6 : 4 }, (_, i) => {
      let a = (i / (head ? 6 : 4)) * Math.PI * 2 + R() * 0.8, px = 0, py = 0, d = `M0 0`;
      for (let k = 0; k < 3; k++) { const l = s * (0.22 + R() * 0.2); a += (R() - 0.5) * 0.9; px += Math.cos(a) * l; py += Math.sin(a) * l; d += `L${px.toFixed(1)} ${py.toFixed(1)}`; }
      return d;
    }).join('');
    const blob = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2, rr = s * (0.2 + R() * 0.14); return `${(Math.cos(a) * rr * 1.3).toFixed(1)} ${(Math.sin(a) * rr).toFixed(1)}`; }).join(' L');
    const bone = `M${-s * .12} ${-s * .06}L${s * .05} ${-s * .16}L${s * .16} ${-s * .02}L${s * .02} ${s * .08}Z`;
    return `<g class="crk" transform="translate(${x} ${y})" pointer-events="none">
      <ellipse rx="${s * .52}" ry="${s * .36}" fill="#000" opacity=".28"/>
      <path d="${lines}" stroke="${INK}" stroke-width="${head ? 2 : 1.6}" fill="none" stroke-linejoin="round"/><path d="${lines}" stroke="#7a1a10" stroke-width=".7" fill="none" transform="translate(.8 .8)"/>
      <path d="M${blob}Z" fill="#5a0a06" stroke="${INK}" stroke-width="1.2"/><path d="M${blob}Z" fill="#a32012" transform="scale(.6)"/><path d="M${blob}Z" fill="#2a0402" transform="scale(.3)"/>
      <path d="${bone}" fill="#e8dfc8" stroke="${INK}" stroke-width=".9"/>${head ? `<path d="${bone}" fill="#e8dfc8" stroke="${INK}" stroke-width=".9" transform="translate(${-s * .22} ${s * .1}) rotate(70)"/>` : ''}
      <path d="M${s * .05} ${s * .2}q-1 ${s * .3} .5 ${s * .55}M${-s * .18} ${s * .16}q1 ${s * .2} 0 ${s * .36}" stroke="#7d0f0a" stroke-width="2" fill="none" stroke-linecap="round"/></g>`;
  }

  // 頭被敲掉一塊：用遮罩把頭的輪廓真的挖掉一個缺口，
  // 缺口外緣透出背景，往內是露出的碎骨邊與血肉，只畫在原本的頭形之內
  function notch(inner, [bx, by, s], uid) {
    let r = 11;
    const R = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    // 鋸齒狀的缺口：尖角交錯，像被敲碎的頭殼
    const poly = (cx, cy, k, jag = 1) => Array.from({ length: 16 }, (_, i) => {
      const a = i / 16 * Math.PI * 2, rr = s * k * (1 - jag * 0.2 + (i % 2 ? -0.2 : 0.12) * jag + R() * 0.22 * jag);
      return `${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr * 0.8).toFixed(1)}`;
    }).join(' L');
    const P = poly(bx, by, 1);
    const all = 'maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="4000" height="4000"';
    const edge = (w, c) => `<path d="M${P}Z" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="miter"/>`;
    // 缺口：頭的輪廓真的少了一塊（透出背景）；缺口邊緣只畫在剩下的頭上：一圈翻開的肉、一道碎骨邊
    return `<mask id="bite-${uid}" ${all}><rect x="-2000" y="-2000" width="4000" height="4000" fill="#fff"/><path d="M${P}Z" fill="#000"/></mask>
      <clipPath id="in-${uid}"><path d="${(inner.match(/<path d="([^"]+)"/) || [, ''])[1]}"/></clipPath>
      <g mask="url(#bite-${uid})">${inner}
        <g clip-path="url(#in-${uid})" pointer-events="none">${edge(14, '#3a0503')}${edge(9, '#8e170c')}${edge(5, '#c4442c')}${edge(3, '#efe6d0')}${edge(1.2, INK)}
          <path d="M${bx - s * .3} ${by + s * .55}q-1 ${s * .5} .5 ${s * .9}M${bx + s * .25} ${by + s * .6}q1 ${s * .35} 0 ${s * .6}M${bx - s * .05} ${by + s * .7}q0 ${s * .3} .5 ${s * .5}" stroke="#7d0f0a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
        </g>
      </g>`;
  }

  return { scene, doll, wound, crack, notch };
})();
