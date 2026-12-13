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
    <radialGradient id="torchL" gradientUnits="userSpaceOnUse" cx="110" cy="118" r="420"><stop offset="0" stop-color="#ffb060" stop-opacity=".22"/><stop offset=".5" stop-color="#c06020" stop-opacity=".06"/><stop offset="1" stop-color="#c06020" stop-opacity="0"/></radialGradient>
    <radialGradient id="torchR" gradientUnits="userSpaceOnUse" cx="690" cy="118" r="420"><stop offset="0" stop-color="#ffb060" stop-opacity=".18"/><stop offset=".5" stop-color="#c06020" stop-opacity=".05"/><stop offset="1" stop-color="#c06020" stop-opacity="0"/></radialGradient>
    <linearGradient id="coldS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2440" stop-opacity=".5"/><stop offset=".6" stop-color="#1a2440" stop-opacity=".15"/><stop offset="1" stop-color="#1a2440" stop-opacity=".35"/></linearGradient>
    <radialGradient id="vig" cx=".5" cy=".55" r=".75"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".92"/></radialGradient>
    <radialGradient id="shadow"><stop offset="0" stop-color="#000" stop-opacity=".75"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <linearGradient id="fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a5248" stop-opacity="0"/><stop offset="1" stop-color="#5a5248" stop-opacity=".24"/></linearGradient>
    <pattern id="stones" width="64" height="36" patternUnits="userSpaceOnUse"><rect width="64" height="36" fill="#211d17"/><rect x="2" y="2" width="28" height="14" rx="2" fill="#2a251e"/><rect x="34" y="2" width="28" height="14" rx="2" fill="#27221b"/><rect x="-14" y="20" width="28" height="14" rx="2" fill="#26211a"/><rect x="18" y="20" width="28" height="14" rx="2" fill="#2c261f"/><rect x="50" y="20" width="28" height="14" rx="2" fill="#26211a"/><path d="M4 3h24M36 3h24M20 21h24" stroke="#3a332a" stroke-width="1"/><path d="M8 9l5 3M44 27l-4 4" stroke="#15120e" stroke-width="1"/></pattern>
    <pattern id="etch" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#4a4436"/><path d="M0 3q1.5-2.5 3 0t3 0" stroke="#d9b866" stroke-width=".9" fill="none"/><circle cx="1.5" cy="1" r=".6" fill="#e8cf8a"/></pattern>
    <pattern id="etchD" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#141414"/><path d="M0 3q1.5-2.5 3 0t3 0" stroke="#6a2a1e" stroke-width=".9" fill="none"/></pattern>
    <radialGradient id="glowC"><stop offset="0" stop-color="#ffe0a0" stop-opacity=".3"/><stop offset="1" stop-color="#ffe0a0" stop-opacity="0"/></radialGradient>
    <radialGradient id="glowA"><stop offset="0" stop-color="#ffb070" stop-opacity=".3"/><stop offset=".5" stop-color="#b04020" stop-opacity=".1"/><stop offset="1" stop-color="#b04020" stop-opacity="0"/></radialGradient>
    <radialGradient id="floorLightC" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#2a3226" stop-opacity=".7"/><stop offset="1" stop-color="#2a3226" stop-opacity="0"/></radialGradient>
    <radialGradient id="floorLightA" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#4a2a1e" stop-opacity=".7"/><stop offset="1" stop-color="#4a2a1e" stop-opacity="0"/></radialGradient>
    <linearGradient id="cryptS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14302a" stop-opacity=".6"/><stop offset=".6" stop-color="#1a2e2a" stop-opacity=".2"/><stop offset="1" stop-color="#102420" stop-opacity=".45"/></linearGradient>
    <radialGradient id="candleL" gradientUnits="userSpaceOnUse" cx="400" cy="90" r="460"><stop offset="0" stop-color="#d8e0b0" stop-opacity=".1"/><stop offset="1" stop-color="#d8e0b0" stop-opacity="0"/></radialGradient>
    <linearGradient id="abS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1410" stop-opacity=".55"/><stop offset=".6" stop-color="#2a1210" stop-opacity=".15"/><stop offset="1" stop-color="#200c0a" stop-opacity=".4"/></linearGradient>
    <radialGradient id="lampL" gradientUnits="userSpaceOnUse" cx="400" cy="74" r="440"><stop offset="0" stop-color="#ffa060" stop-opacity=".16"/><stop offset=".5" stop-color="#c04020" stop-opacity=".05"/><stop offset="1" stop-color="#c04020" stop-opacity="0"/></radialGradient>
    <pattern id="cryptStones" width="90" height="44" patternUnits="userSpaceOnUse"><rect width="90" height="44" fill="#1a1c17"/><rect x="2" y="2" width="42" height="18" rx="1" fill="#22251e"/><rect x="47" y="2" width="41" height="18" rx="1" fill="#1f221b"/><rect x="-22" y="24" width="42" height="18" rx="1" fill="#20231c"/><rect x="24" y="24" width="42" height="18" rx="1" fill="#252820"/><rect x="69" y="24" width="42" height="18" rx="1" fill="#20231c"/><path d="M4 19h20M50 19h10M28 41h16" stroke="#2e3a22" stroke-width="2" opacity=".6"/><path d="M12 8l6 4M60 30l-3 5" stroke="#0f100d" stroke-width="1"/></pattern>
    <pattern id="tiles" width="32" height="24" patternUnits="userSpaceOnUse"><rect width="32" height="24" fill="#1c1a16"/><rect x="1" y="1" width="30" height="22" fill="#4a463c"/><rect x="1" y="1" width="30" height="3" fill="#57524a"/><path d="M4 18q8 3 16-2" stroke="#3a3228" stroke-width="2" fill="none" opacity=".5"/></pattern>
    <radialGradient id="floorLightB" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#2a2c34" stop-opacity=".7"/><stop offset="1" stop-color="#2a2c34" stop-opacity="0"/></radialGradient>
    <linearGradient id="abbeyS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2240" stop-opacity=".55"/><stop offset=".6" stop-color="#1a1e30" stop-opacity=".2"/><stop offset="1" stop-color="#14182a" stop-opacity=".45"/></linearGradient>
    <radialGradient id="moonL" gradientUnits="userSpaceOnUse" cx="400" cy="200" r="440"><stop offset="0" stop-color="#ffd8a0" stop-opacity=".1"/><stop offset="1" stop-color="#9ab0d8" stop-opacity="0"/></radialGradient>
    <pattern id="abbeyStones" width="80" height="40" patternUnits="userSpaceOnUse"><rect width="80" height="40" fill="#1a1a19"/><rect x="2" y="2" width="36" height="16" fill="#232321"/><rect x="42" y="2" width="36" height="16" fill="#20201e"/><rect x="-18" y="22" width="36" height="16" fill="#21211f"/><rect x="22" y="22" width="36" height="16" fill="#262624"/><rect x="62" y="22" width="36" height="16" fill="#21211f"/></pattern>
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
  const TIP = { longsword: [0, 84], greatsword: [0, 116], rondel: [0, 36], mace: [0, 72], warhammer: [22, 96], rustsword: [0, 80], cleaver: [50, 58], sickle: [50, 52], crozier: [28, 128], falchion: [12, 80], spear: [0, 144], flail: [-14, 64], halberd: [26, 116], blessed: [0, 84], headsman: [0, 106], morningstar: [0, 66], warpick: [-24, 60], sabre: [7, 86], bardiche: [28, 146] };
  for (const k in WEAPONS) if (!TIP[k] && PIX.wtip(k)) TIP[k] = PIX.wtip(k);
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
  // 像素版騎士（玩家）。墮落騎士（dark）仍用向量版
  function knightPx(eq0, weaponKey) {
    // 雙手武器：算出左手要握的位置（武器群組 translate(42 -106) rotate(66) scale(1.3) 裡、柄往下 grip2 的那一點）
    const twoH = WEAPONS[weaponKey] && WEAPONS[weaponKey].hands === 2 && (!eq0.shield || eq0.shield === 'none');
    const g2 = twoH ? PIX.grip2(weaponKey) * 1.3 : 0, ang = 66 * Math.PI / 180;
    const eq = twoH ? { ...eq0, _grip: [Math.round(42 - g2 * Math.sin(ang)), Math.round(-106 + g2 * Math.cos(ang))] } : eq0;
    const w = `<g transform="translate(42 -106) rotate(66) scale(1.3)">${PIX.weapon(weaponKey)}${TIP[weaponKey] ? marks(0, 0, TIP[weaponKey][0], -TIP[weaponKey][1]) : ''}</g>`;
    const P = (id, extra = '') => ({ svg: extra + PIX.knightPart(eq, id), px: d => extra + PIX.knightPart(eq, id, d) });
    return {
      pixel: true,
      order: eq.shield && eq.shield !== 'none' ? ['legL', 'armR', 'legR', 'torso', 'head', 'armL'] : twoH ? ['legL', 'legR', 'torso', 'head', 'armL', 'armR'] : ['legL', 'armL', 'legR', 'torso', 'head', 'armR'],
      parts: {
        legL: { pivot: [-13, -90], droop: 0, lay: [-46, 90], ...P('legL') },
        legR: { pivot: [10, -90], droop: 0, lay: [40, -90], ...P('legR') },
        torso: P('torso'),
        head: { pivot: [0, -172], droop: 0, lay: [70, 100], ...P('head') },
        armR: { pivot: [20, -158], droop: 60, lay: [60, 160], guard: 1, ...P('armR', w) },
        armL: { pivot: twoH ? [2, -150] : [-24, -156], droop: 25, lay: [-70, 70], follow: twoH, hand: eq._grip, ...P('armL') },
      },
    };
  }

  function knight(eq, weaponKey, dark) {
    if (!dark) return knightPx(eq, weaponKey);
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
    // 像素版食屍鬼：每個部位由 PIX 畫成像素圖
    ghoul: () => ({
      pixel: true,
      order: ['legL', 'armL', 'torso', 'legR', 'head', 'armR'],
      parts: {
        legL: { pivot: [-10, -70], droop: 0, lay: [-40, 90], svg: PIX.part('ghoul', 'legL'), px: d => PIX.part('ghoul', 'legL', d) },
        armL: { pivot: [18, -118], droop: 30, lay: [80, -80], svg: PIX.part('ghoul', 'armL'), px: d => PIX.part('ghoul', 'armL', d) },
        torso: { svg: PIX.part('ghoul', 'torso'), px: d => PIX.part('ghoul', 'torso', d) },
        legR: { pivot: [6, -72], droop: 0, lay: [50, -90], svg: PIX.part('ghoul', 'legR'), px: d => PIX.part('ghoul', 'legR', d) },
        head: { pivot: [46, -124], bite: [56, -138, 17], droop: 0, lay: [110, 70], svg: PIX.part('ghoul', 'head'), px: d => PIX.part('ghoul', 'head', d) },
        armR: { pivot: [36, -126], droop: 35, lay: [90, -70], svg: PIX.part('ghoul', 'armR') + marks(76, -32, 84, -8), px: d => PIX.part('ghoul', 'armR', d) + marks(76, -32, 84, -8) },
      },
    }),
    skeleton: () => {
      const sw = `<g transform="translate(44 -172) rotate(14)">${PIX.weapon('oldarming')}${marks(0, 0, TIP.oldarming[0], -TIP.oldarming[1])}</g>`;
      const P = (id, extra = '') => ({ svg: extra + PIX.part('skeleton', id), px: d => extra + PIX.part('skeleton', id, d) });
      return {
        pixel: true,
        order: ['legL', 'legR', 'torso', 'head', 'armR', 'armL'],
        parts: {
          legL: { pivot: [-7, -92], droop: 0, lay: [-40, 90], ...P('legL') },
          legR: { pivot: [7, -92], droop: 0, lay: [44, -90], ...P('legR') },
          torso: P('torso'),
          head: { pivot: [0, -166], bite: [10, -170, 10], droop: 0, lay: [90, 30], ...P('head') },
          armR: { pivot: [18, -158], droop: 120, lay: [60, 160], ...P('armR', sw) },
          armL: { pivot: [-14, -156], droop: 25, lay: [-70, 70], ...P('armL') },
        },
      };
    },
    fallen: () => knight({ head: 'helm', torso: 'plate', arms: 'plate', legs: 'mail', shield: 'none' }, 'greatsword', true),
    // 鎧甲獸人：沿用騎士的分層穿甲，皮膚換成灰綠色。eq 是這一隻身上的護甲與武器
    warorc: (eq = { weapon: 'woodaxe', head: 'cervelliere', under: 'gambeson', arms: 'leather' }) => knightPx({ shield: 'none', torso: 'none', coat: 'none', legs: 'none', head: 'none', under: 'none', arms: 'none', ...eq, _skin: 'orc' }, eq.weapon),
    orc: () => {
      const ax = `<g transform="translate(80 -172) rotate(18) scale(1.3)">${PIX.weapon('axe')}${marks(0, 0, TIP.axe[0], -TIP.axe[1])}</g>`;
      const P = id => ({ svg: PIX.part('orc', id), px: d => PIX.part('orc', id, d) });
      return {
        pixel: true,
        order: ['legL', 'armL', 'legR', 'torso', 'head', 'armR'],
        parts: {
          legL: { pivot: [-18, -96], droop: 0, lay: [-60, 90], ...P('legL') },
          armL: { pivot: [-34, -178], droop: 20, lay: [-100, 70], ...P('armL') },
          torso: P('torso'),
          legR: { pivot: [16, -96], droop: 0, lay: [70, -90], ...P('legR') },
          head: { pivot: [14, -192], droop: 0, lay: [120, 40], ...P('head') },
          armR: { pivot: [34, -178], droop: 120, lay: [100, 150], svg: ax + PIX.part('orc', 'armR'), px: d => ax + PIX.part('orc', 'armR', d) },
        },
      };
    },
    cultist: () => {
      const sk = `<g transform="translate(68 -158) rotate(14) scale(1.1)">${PIX.weapon('sickle')}${marks(0, 0, TIP.sickle[0], -TIP.sickle[1])}</g>`;
      const P = id => ({ svg: PIX.part('cultist', id), px: d => PIX.part('cultist', id, d) });
      return {
        pixel: true,
        order: ['legL', 'armL', 'legR', 'torso', 'head', 'armR'],
        parts: {
          legL: { pivot: [-12, -72], droop: 0, lay: [-50, 90], ...P('legL') },
          armL: { pivot: [-22, -172], droop: 20, lay: [-80, 70], ...P('armL') },
          torso: P('torso'),
          legR: { pivot: [12, -72], droop: 0, lay: [60, -90], ...P('legR') },
          head: { pivot: [14, -180], droop: 0, lay: [100, 40], ...P('head') },
          armR: { pivot: [22, -172], droop: 100, lay: [100, 140], svg: sk + PIX.part('cultist', 'armR'), px: d => sk + PIX.part('cultist', 'armR', d) },
        },
      };
    },
    bishop: () => {
      const st = `<g transform="translate(82 -182) rotate(6) scale(1.15)">${PIX.weapon('crozier')}${marks(0, 0, TIP.crozier[0], -TIP.crozier[1])}</g>`;
      const P = id => ({ svg: PIX.part('bishop', id), px: d => PIX.part('bishop', id, d) });
      return {
        pixel: true,
        order: ['legL', 'armL', 'legR', 'torso', 'head', 'armR'],
        parts: {
          legL: { pivot: [-16, -70], droop: 0, lay: [-60, 90], ...P('legL') },
          armL: { pivot: [-32, -204], droop: 30, lay: [-100, 70], ...P('armL') },
          torso: P('torso'),
          legR: { pivot: [14, -70], droop: 0, lay: [70, -90], ...P('legR') },
          head: { pivot: [18, -206], bite: [30, -216, 14], droop: 0, lay: [120, 40], ...P('head') },
          armR: { pivot: [16, -192], droop: 110, lay: [110, 150], svg: st + PIX.part('bishop', 'armR'), px: d => st + PIX.part('bishop', 'armR', d) },
        },
      };
    },
    zombie: () => {
      const P = id => ({ svg: PIX.part('zombie', id), px: d => PIX.part('zombie', id, d) });
      return {
        pixel: true,
        order: ['legL', 'armL', 'legR', 'torso', 'head', 'armR'],
        parts: {
          legL: { pivot: [-12, -84], droop: 0, lay: [-50, 90], ...P('legL') },
          armL: { pivot: [-10, -172], droop: 60, lay: [-80, 70], ...P('armL') },
          torso: P('torso'),
          legR: { pivot: [14, -84], droop: 0, lay: [60, -90], ...P('legR') },
          head: { pivot: [22, -172], bite: [32, -196, 13], droop: 0, lay: [100, 40], ...P('head') },
          armR: { pivot: [28, -166], droop: 70, lay: [100, 120], svg: PIX.part('zombie', 'armR') + marks(92, -158, 104, -158), px: d => PIX.part('zombie', 'armR', d) + marks(92, -158, 104, -158) },
        },
      };
    },
    goblin: () => {
      const kn = `<g transform="translate(44 -90) rotate(60) scale(1.1)">${PIX.weapon('rondel')}${marks(0, 0, TIP.rondel[0], -TIP.rondel[1])}</g>`;
      const P = id => ({ svg: PIX.part('goblin', id), px: d => PIX.part('goblin', id, d) });
      return {
        pixel: true,
        order: ['legL', 'armL', 'legR', 'torso', 'head', 'armR'],
        parts: {
          legL: { pivot: [-10, -56], droop: 0, lay: [-40, 90], ...P('legL') },
          armL: { pivot: [-10, -96], droop: 25, lay: [-60, 70], ...P('armL') },
          torso: P('torso'),
          legR: { pivot: [8, -56], droop: 0, lay: [44, -90], ...P('legR') },
          head: { pivot: [6, -100], bite: [14, -118, 10], droop: 0, lay: [80, 40], ...P('head') },
          armR: { pivot: [14, -96], droop: 90, lay: [70, 120], svg: kn + PIX.part('goblin', 'armR'), px: d => kn + PIX.part('goblin', 'armR', d) },
        },
      };
    },
    rat: () => {
      const P = (id, extra = '') => ({ svg: PIX.part('rat', id) + extra, px: d => PIX.part('rat', id, d) + extra });
      return {
        pixel: true, flip: 56,
        order: ['legL', 'armL', 'torso', 'legR', 'head', 'armR'],
        parts: {
          legL: { pivot: [-32, -32], droop: 0, lay: [-40, 90], ...P('legL') },
          armL: { pivot: [18, -34], droop: 20, lay: [40, 90], ...P('armL') },
          torso: P('torso'),
          legR: { pivot: [-20, -34], droop: 0, lay: [-30, -90], ...P('legR') },
          head: { pivot: [36, -46], bite: [82, -40, 11], droop: 0, lay: [70, 60], ...P('head') },
          armR: { pivot: [30, -36], droop: 30, lay: [60, -90], ...P('armR', marks(46, -12, 60, -2)) },
        },
      };
    },
    hound: () => {
      const P = (id, extra = '') => ({ svg: PIX.part('hound', id) + extra, px: d => PIX.part('hound', id, d) + extra });
      return {
        pixel: true, flip: 120,
        order: ['legL', 'armL', 'torso', 'legR', 'head', 'armR'],
        parts: {
          legL: { pivot: [-44, -92], droop: 0, lay: [-60, 90], ...P('legL') },
          armL: { pivot: [22, -92], droop: 20, lay: [40, 90], ...P('armL') },
          torso: P('torso'),
          legR: { pivot: [-30, -94], droop: 0, lay: [-40, -90], ...P('legR') },
          head: { pivot: [50, -112], bite: [104, -114, 14], droop: 0, lay: [110, 60], ...P('head') },
          armR: { pivot: [36, -94], droop: 30, lay: [80, -90], ...P('armR', marks(50, -24, 66, -2)) },
        },
      };
    },
    doctor: () => {
      const kn = `<g transform="translate(64 -158) rotate(70)">${PIX.weapon('rondel')}${marks(0, 0, TIP.rondel[0], -TIP.rondel[1])}</g>`;
      const P = (id, extra = '') => ({ svg: extra + PIX.part('doctor', id), px: d => extra + PIX.part('doctor', id, d) });
      return {
        pixel: true,
        order: ['legL', 'armL', 'legR', 'torso', 'head', 'armR'],
        parts: {
          legL: { pivot: [-12, -72], droop: 0, lay: [-50, 90], ...P('legL') },
          armL: { pivot: [-20, -176], droop: 20, lay: [-80, 70], ...P('armL') },
          torso: P('torso'),
          legR: { pivot: [12, -72], droop: 0, lay: [60, -90], ...P('legR') },
          head: { pivot: [10, -186], bite: [62, -192, 10], droop: 0, lay: [100, 40], ...P('head') },
          armR: { pivot: [20, -176], droop: 100, lay: [100, 140], ...P('armR', kn) },
        },
      };
    },
    ringer: () => {
      const cl = `<g transform="translate(92 -154) rotate(48) scale(1.05)">${PIX.weapon('clapper')}${marks(0, 0, 0, -PIX.wtip('clapper')[1])}</g>`;
      const P = (id, extra = '') => ({ svg: extra + PIX.part('ringer', id), px: d => extra + PIX.part('ringer', id, d) });
      return {
        pixel: true,
        order: ['legL', 'armL', 'legR', 'torso', 'armR', 'head'],
        parts: {
          legL: { pivot: [-26, -86], droop: 0, lay: [-60, 90], ...P('legL') },
          armL: { pivot: [-40, -196], droop: 25, lay: [-100, 70], ...P('armL') },
          torso: P('torso'),
          legR: { pivot: [22, -86], droop: 0, lay: [70, -90], ...P('legR') },
          head: { pivot: [40, -170], bite: [72, -166, 12], droop: 0, lay: [120, 40], ...P('head') },
          armR: { pivot: [26, -168], droop: 130, lay: [110, 150], ...P('armR', cl) },
        },
      };
    },
    gargoyle: () => {
      const P = (id, extra = '') => ({ svg: PIX.part('gargoyle', id) + extra, px: d => PIX.part('gargoyle', id, d) + extra });
      return {
        pixel: true,
        order: ['legL', 'armL', 'torso', 'legR', 'head', 'armR'],
        parts: {
          legL: { pivot: [-20, -88], droop: 0, lay: [-50, 90], ...P('legL') },
          armL: { pivot: [-4, -150], droop: 25, lay: [-60, 70], ...P('armL') },
          torso: P('torso'),
          legR: { pivot: [10, -92], droop: 0, lay: [60, -90], ...P('legR') },
          head: { pivot: [26, -160], bite: [68, -160, 12], droop: 0, lay: [100, 40], ...P('head') },
          armR: { pivot: [22, -148], droop: 60, lay: [90, 120], ...P('armR', marks(70, -128, 84, -128)) },
        },
      };
    },
    ossuary: () => {
      const sw = `<g transform="translate(62 -214) rotate(34) scale(1.1)">${PIX.weapon('bonesword')}${marks(0, 0, 0, -PIX.wtip('bonesword')[1])}</g>`;
      const P = (id, extra = '') => ({ svg: extra + PIX.part('ossuary', id), px: d => extra + PIX.part('ossuary', id, d) });
      return {
        pixel: true,
        order: ['legL', 'legR', 'armL', 'torso', 'head', 'armR'],
        parts: {
          legL: { pivot: [-12, -120], droop: 0, lay: [-60, 90], ...P('legL') },
          legR: { pivot: [12, -120], droop: 0, lay: [60, -90], ...P('legR') },
          armL: { pivot: [-24, -206], droop: 25, lay: [-90, 70], ...P('armL') },
          torso: P('torso'),
          head: { pivot: [4, -226], bite: [14, -228, 12], droop: 0, lay: [110, 30], ...P('head') },
          armR: { pivot: [24, -208], droop: 120, lay: [90, 160], ...P('armR', sw) },
        },
      };
    },
    stitched: () => {
      const P = (id, extra = '') => ({ svg: PIX.part('stitched', id) + extra, px: d => PIX.part('stitched', id, d) + extra });
      return {
        pixel: true,
        order: ['legL', 'armL', 'legR', 'torso', 'head', 'armR'],
        parts: {
          legL: { pivot: [-30, -92], droop: 0, lay: [-70, 90], ...P('legL') },
          armL: { pivot: [-48, -196], droop: 20, lay: [-110, 70], ...P('armL') },
          torso: P('torso'),
          legR: { pivot: [24, -92], droop: 0, lay: [80, -90], ...P('legR') },
          head: { pivot: [30, -210], bite: [44, -216, 12], droop: 0, lay: [130, 40], ...P('head') },
          armR: { pivot: [44, -196], droop: 100, lay: [120, 140], ...P('armR', marks(100, -150, 140, -120)) },
        },
      };
    },
    abbess: () => {
      const cr = `<g transform="translate(68 -196) rotate(4) scale(1.05)">${PIX.weapon('ironcross')}${marks(0, 0, 0, -PIX.wtip('ironcross')[1])}</g>`;
      const P = (id, extra = '') => ({ svg: extra + PIX.part('abbess', id), px: d => extra + PIX.part('abbess', id, d) });
      return {
        pixel: true,
        order: ['legL', 'armL', 'legR', 'torso', 'head', 'armR'],
        parts: {
          legL: { pivot: [-14, -72], droop: 0, lay: [-50, 90], ...P('legL') },
          armL: { pivot: [-24, -204], droop: 20, lay: [-90, 70], ...P('armL') },
          torso: P('torso'),
          legR: { pivot: [12, -72], droop: 0, lay: [60, -90], ...P('legR') },
          head: { pivot: [8, -214], bite: [18, -232, 10], droop: 0, lay: [110, 40], ...P('head') },
          armR: { pivot: [22, -204], droop: 110, lay: [110, 150], ...P('armR', cr) },
        },
      };
    },
    // 像素版屠宰者
    butcher: () => {
      const cl = `<g transform="translate(104 -254) rotate(-12)">${PIX.weapon('cleaver')}${marks(0, 0, TIP.cleaver[0], -TIP.cleaver[1])}</g>`;
      const P = (id, extra = '') => ({ svg: PIX.part('butcher', id) + extra, px: d => PIX.part('butcher', id, d) + extra });
      return {
        pixel: true,
        order: ['legL', 'armL', 'legR', 'torso', 'head', 'armR'],
        parts: {
          legL: { pivot: [-26, -100], droop: 0, lay: [-60, 90], ...P('legL') },
          armL: { pivot: [-42, -200], droop: 20, lay: [-110, 70], ...P('armL') },
          torso: P('torso'),
          legR: { pivot: [18, -100], droop: 0, lay: [70, -90], ...P('legR') },
          head: { pivot: [4, -226], droop: 0, lay: [130, 40], ...P('head') },
          armR: { pivot: [54, -204], droop: 140, lay: [110, 150], svg: cl + PIX.part('butcher', 'armR'), px: d => cl + PIX.part('butcher', 'armR', d) },
        },
      };
    },
  };

  // 把角色依部位狀態畫出來。states[id] = 'ok' | 'broken' | 'severed'
  // 傷口：深色裂口、鮮紅邊緣、往下流的血
  function wound({ x, y, r, s, d, px, metal }) {
    if (metal) { // 護甲上的刮痕：亮銀色的一道，底下一條暗線（凹痕）
      const P = PIX.PX, n = Math.max(2, Math.round(s / P)), out = [];
      const dx = Math.cos(r * Math.PI / 180) * P, dy = Math.sin(r * Math.PI / 180) * P;
      for (let i = 0; i < n; i++) { const X = x + (i - n / 2) * dx, Y = y + (i - n / 2) * dy; out.push([X, Y, i % 2 ? '#dfe6ea' : '#aab4bb'], [X, Y + P, '#0d0f11']); }
      return `<g pointer-events="none">${PIX.blocks(out)}</g>`;
    }
    if (px) { // 像素版：斜斜的一道翻開的裂口，四周血漬，好幾道血往下流，還有一滴一直在滴
      const n = Math.max(4, Math.round(s / px * 1.6)), out = [];
      const dx = Math.cos(r * Math.PI / 180) * px, dy = Math.sin(r * Math.PI / 180) * px;
      for (let i = 0; i < n; i++) {
        const X = x + (i - n / 2) * dx, Y = y + (i - n / 2) * dy, mid = i > 0 && i < n - 1;
        if (mid) out.push([X, Y - 2 * px, '#5a0a06'], [X, Y + 2 * px, '#5a0a06']); // 血漬
        out.push([X, Y, i % 2 ? '#2a0402' : '#4a0805']);
        if (mid) out.push([X, Y - px, '#b8361f'], [X, Y + px, '#8e170c']);
        if (i % 3 === 1) out.push([X, Y - px, '#e8dfc8']); // 露出來的白骨／脂肪
      }
      const runs = [[0, 1], [Math.round(n * 0.3), 0.6], [-Math.round(n * 0.3), 0.75]];
      for (const [o, f] of runs) {
        const X0 = x + o * dx, Y0 = y + o * dy;
        for (let t = 1; t <= Math.round(d * f / px / 2); t++) out.push([X0 + (t % 5 === 0 ? px : 0), Y0 + (t + 1) * px, t < 3 ? '#8e170c' : t % 2 ? '#5a0a06' : '#6a0c07']);
      }
      const dl = Math.round(d / px / 2) + 2;
      return `<g pointer-events="none">${PIX.blocks(out)}<rect class="drip" x="${PIX.snap(x)}" y="${PIX.snap(y + dl * px)}" width="${px}" height="${px * 2}" fill="#8e170c" style="--d:${(40 + d).toFixed(0)}px;animation-delay:-${(Math.abs(r * 37) % 1500)}ms"/></g>`;
    }
    return `<g transform="translate(${x} ${y}) rotate(${r})" pointer-events="none"><path d="M${-s} 0Q0 ${-s * .32} ${s} 0Q0 ${s * .26} ${-s} 0Z" fill="#3a0402" stroke="#8a1810" stroke-width=".8"/>
      <path d="M${-s * .75} -.6Q0 ${-s * .24} ${s * .75} -.6" stroke="#d2402a" stroke-width=".9" fill="none" opacity=".8"/>
      <path d="M${s * .2} 1.5q-1 ${d * .5} .5 ${d}" stroke="#7d0f0a" stroke-width="1.8" fill="none" stroke-linecap="round" transform="rotate(${-r} ${s * .2} 1.5)"/></g>`;
  }

  let SEV = {}, REST = {}; // 分段斷肢：SEV[部位] = 斷在肢體哪裡（0–3）；REST[部位] = 物理模擬停下來的位置 { x, y, a }
  // 肢體的軸線（部位座標）：手是 肩→肘→腕→手掌尖，腳是 髖→膝→踝→腳底
  const limbAxis = (def, id) => {
    const G = def.geo; if (!G || !/^(arm|leg)/.test(id)) return null;
    const s = id.endsWith('R') ? -1 : 1;
    if (id.startsWith('arm')) { const w = G.wr(s), h = G.hand(s); return [G.sh(s), G.el(s), w, [h[0] + (h[0] - w[0]) * 1.2, h[1] + (h[1] - w[1]) * 1.2]]; }
    const k = G.ankle(s); return [G.hip(s), G.knee(s), k, [k[0] + s * 4, k[1] + 12]];
  };
  // 軸線上第 t 段的位置與方向
  const axisAt = (ax, t) => { const i = Math.max(0, Math.min(2, Math.floor(t))), f = Math.max(0, Math.min(1, t - i)), A = ax[i], B = ax[i + 1];
    const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; return { x: A[0] + dx * f, y: A[1] + dy * f, dx: dx / l, dy: dy / l }; };
  // 切面：side = 1 留靠身體那半，-1 留斷下來那半
  const halfPlane = (c, side) => { const nx = -c.dy * 500, ny = c.dx * 500, bx = -c.dx * 500 * side, by = -c.dy * 500 * side;
    return `${c.x + nx},${c.y + ny} ${c.x - nx},${c.y - ny} ${c.x - nx + bx},${c.y - ny + by} ${c.x + nx + bx},${c.y + ny + by}`; };
  let CUTS = {}, cutSeq = 0; // 劃砍原型：怪物身上的刀痕（部位座標），ui.js 用 setCuts 交進來
  function body(def, states = {}, clickable = false, wounds = {}) {
    let out = '', floor = '';
    for (const id of def.order) {
      const p = def.parts[id], st = states[id] || 'ok';
      const [px, py] = p.pivot || [0, -130];
      const follow = p.follow && st === 'ok' && (states.armR || 'ok') === 'ok';
      const attrs = `${clickable ? ' class="part"' : ''}${p.guard ? ' data-guard="1"' : ''}${follow ? ' data-follow="1"' : ''}${p.bite ? ` data-bite="${p.bite}"` : ''}${p.hand ? ` data-hand="${p.hand}"` : ''} data-part="${id}" data-px="${px}" data-py="${py}"`;
      if (st === 'crushed') {
        // 被砸爛的頭：沒有形狀，只剩一攤血肉和碎骨
        const P = def.pixel ? PIX.PX : 3, X = def.pixel ? PIX.snap(px) : px, Y = def.pixel ? PIX.snap(py) : py, b = [];
        const gore = ['#2a0402', '#4a0805', '#8e170c', '#b8361f', '#5a0a06'];
        for (let i = -7; i <= 7; i++) for (let j = -9; j <= 2; j++) {
          if (i * i * 0.8 + (j + 3) * (j + 3) > 34 + (i * 7 + j * 3) % 6) continue;
          b.push([X + i * P, Y + j * P, gore[Math.abs(i * 3 + j * 5) % gore.length]]);
        }
        [[-2, -4], [1, -5], [3, -2], [-3, -1], [2, 0], [-5, -6], [5, -5], [0, -8], [-4, 1], [6, -1]].forEach(([i, j]) => b.push([X + i * P, Y + j * P, '#e8dfc8']));
        for (let t = 1; t < 12; t++) b.push([X + (t % 3 - 1) * P, Y + (2 + t) * P, t < 4 ? '#8e170c' : '#5a0a06']);
        floor += PIX.blocks([[px - 30, -6, '#3a0806', 20, 2], [px - 12, -9, '#5a0a06', 8, 1], [px + 8, -7, '#e8dfc8', 1, 1], [px - 20, -7, '#e8dfc8', 1, 1]]);
        out += `<g${attrs}><g class="sw">${PIX.blocks(b)}</g></g>`;
      } else if (st === 'severed' && def.picture) {
        const [dx, rot] = p.lay, rr = id === 'head' ? 0 : id.startsWith('arm') ? (id === 'armR' ? -60 : 60) : (id === 'legR' ? -20 : 20);
        const P3 = PIX.PX, X3 = PIX.snap(px), Y3 = PIX.snap(py);
        const pxStump = PIX.blocks([[X3 - 2 * P3, Y3 - P3, '#2a0402', 4, 3], [X3 - P3, Y3 - 2 * P3, '#2a0402', 2, 5], [X3 - P3, Y3 - P3, '#8e170c', 2, 3], [X3 - 2 * P3, Y3, '#5a0a06', 1, 1], [X3, Y3 - P3, '#e8dfc8', 1, 1], [X3 - P3, Y3, '#e8dfc8', 1, 1], [X3, Y3 + 2 * P3, '#7d0f0a', 1, 4], [X3 - P3, Y3 + 2 * P3, '#5a0a06', 1, 2]]);
        const stump = def.stump ? def.stump(px, py, rr) : pxStump;
        floor += `<g class="limb" data-limb="${id}" data-lx="${px + dx}" data-lr="${rot}"><ellipse cx="${px + dx}" cy="-3" rx="30" ry="7" fill="#3a0806" opacity=".95"/>
          <g class="lb" transform="translate(${px + dx} -8) rotate(${rot}) translate(${-px} ${-py})">${p.svg}${def.stump ? def.stump(px, py, rr + 180) : pxStump}</g></g>`;
        out += `<g${attrs}><g class="sw">${def.hole && def.hole[id] || ''}${stump}${def.pixel ? '' : `<path d="M${px} ${py + 6}q-3 14 0 28M${px + 5} ${py + 5}q5 18 2 40" stroke="#7d0f0a" stroke-width="3" fill="none" stroke-linecap="round"/>`}</g></g>`;
      } else if (st === 'severed' && def.pixel && limbAxis(def, id)) {
        // 分段斷肢：從刀落下的地方切開，身上留靠近身體的那截，斷下來那截躺在地上（物理模擬停下的位置）
        const ax = limbAxis(def, id), c = axisAt(ax, SEV[id] ?? 0), P = PIX.PX, X = PIX.snap(c.x), Y = PIX.snap(c.y);
        const k1 = 'sv' + (++cutSeq), k2 = 'sv' + (++cutSeq), end = ax[3];
        const stump = PIX.blocks([[X - 2 * P, Y - P, '#2a0402', 4, 3], [X - P, Y - P, '#8e170c', 2, 2], [X, Y - P, '#e8dfc8', 1, 1], [X - P, Y, '#e8dfc8', 1, 1], [X, Y + 2 * P, '#7d0f0a', 1, 3]]);
        const r = REST[id] || { x: c.x + (p.lay ? p.lay[0] : 60) * 0.7, y: -6, a: (p.lay ? p.lay[1] : 90) };
        floor += `<g class="limb" data-limb="${id}">${PIX.blocks([[r.x - 24, -6, '#3a0806', 16, 2], [r.x - 12, -9, '#5a0a06', 8, 1]])}
          <g class="lb" transform="translate(${r.x.toFixed(1)} ${r.y.toFixed(1)}) rotate(${r.a.toFixed(1)}) translate(${-c.x} ${-c.y})"><clipPath id="${k2}"><polygon points="${halfPlane(c, -1)}"/></clipPath><g clip-path="url(#${k2})">${p.svg}</g>${stump}</g></g>`;
        const gush = [0, 1, 2, 3].map(i => `<rect class="gush" x="${X + (i - 1.5) * P}" y="${Y}" width="${P}" height="${P}" fill="${i % 2 ? '#b0160c' : '#8a0e08'}" style="animation-delay:-${i * 230}ms;--gx:${((i - 1.5) * 9).toFixed(0)}px"/>`).join('');
        out += `<g${attrs}><g class="sw"><clipPath id="${k1}"><polygon points="${halfPlane(c, 1)}"/></clipPath><g clip-path="url(#${k1})">${p.svg}</g>${stump}${gush}</g></g>`;
      } else if (st === 'severed' && def.pixel) {
        const [dx, rot] = p.lay, P = PIX.PX, X = PIX.snap(px), Y = PIX.snap(py);
        const stump = PIX.blocks([[X - 2 * P, Y - P, '#2a0402', 4, 3], [X - P, Y - 2 * P, '#2a0402', 2, 5], [X - P, Y - P, '#8e170c', 2, 3], [X - 2 * P, Y, '#5a0a06', 1, 1], [X, Y - P, '#e8dfc8', 1, 1], [X - P, Y, '#e8dfc8', 1, 1],
          [X, Y + 2 * P, '#7d0f0a', 1, 4], [X - P, Y + 2 * P, '#5a0a06', 1, 2], [X, Y + 7 * P, '#7d0f0a', 1, 1]]);
        floor += `<g class="limb" data-limb="${id}" data-lx="${px + dx}" data-lr="${rot}">${PIX.blocks([[px + dx - 30, -6, '#3a0806', 20, 2], [px + dx - 18, -9, '#5a0a06', 10, 1]])}
          <g class="lb" transform="translate(${px + dx} -8) rotate(${rot}) translate(${-px} ${-py})">${p.svg}${stump}</g></g>`;
        const gush = [0, 1, 2, 3].map(i => `<rect class="gush" x="${X + (i - 1.5) * P}" y="${Y}" width="${P}" height="${P}" fill="${i % 2 ? '#b0160c' : '#8a0e08'}" style="animation-delay:-${i * 230}ms;--gx:${((i - 1.5) * 9).toFixed(0)}px"/>`).join('');
        out += `<g${attrs}><g class="sw">${stump}${gush}</g></g>`;
      } else if (st === 'severed') {
        const [dx, rot] = p.lay;
        floor += `<g class="limb" data-limb="${id}" data-lx="${px + dx}" data-lr="${rot}"><ellipse cx="${px + dx}" cy="-3" rx="30" ry="7" fill="#3a0806" opacity=".95"/><ellipse cx="${px + dx - 6}" cy="-4" rx="14" ry="3" fill="#7a120c" opacity=".7"/>
          <g class="lb" transform="translate(${px + dx} -8) rotate(${rot}) translate(${-px} ${-py})" opacity=".9">${p.svg}<circle cx="${px}" cy="${py}" r="8" fill="url(#wound)"/><circle cx="${px}" cy="${py}" r="3.5" fill="#d9ccb2"/></g></g>`;
        out += `<g${attrs}><g class="sw"><circle cx="${px}" cy="${py}" r="10" fill="url(#wound)" stroke="${INK}" stroke-width="1.5"/><circle cx="${px + 1}" cy="${py}" r="4.5" fill="#d9ccb2" stroke="#8a7a60"/>
          <path d="M${px} ${py + 7}q-3 14 0 28M${px + 5} ${py + 5}q5 18 2 40M${px - 5} ${py + 6}q-2 8-1 14" stroke="#7d0f0a" stroke-width="3" fill="none" stroke-linecap="round"/>
          <circle cx="${px + 7}" cy="${py + 47}" r="2.4" fill="#7d0f0a"/></g></g>`;
      } else if (st === 'broken' && def.pixel) {
        out += `<g${attrs} transform="rotate(${p.droop} ${px} ${py})"><g class="sw"><g style="filter:brightness(.62)">${p.svg}</g>${(wounds[id] || []).map(wound).join('')}${PIX.blocks([[px - 3, py - 3, '#5a0a06', 2, 2]])}</g></g>`;
      } else if (st === 'broken') {
        out += `<g${attrs} transform="rotate(${p.droop} ${px} ${py})"><g class="sw">${p.svg}${(wounds[id] || []).map(wound).join('')}<g opacity=".35">${p.svg.replace(/fill="[^"]*"/g, 'fill="#000"')}</g><circle cx="${px}" cy="${py}" r="7" fill="url(#wound)" stroke="${INK}"/></g></g>`;
      } else {
        let skin = p.alt && id === 'armL' && states.armR === 'severed' ? p.alt : p.svg;
        const cs = clickable && def.inner && CUTS[id];
        if (cs && cs.length) {
          // 一刀砍下去，肉被砍掉一塊：
          //  1. 輪廓邊緣的進刀、出刀處整塊身體缺一個 V 形口（皮、肉都沒了，透出後面）
          //  2. 刀走過的地方皮被剖開，露出底下的解剖層
          //  3. 刀口正中是砍進去的深溝：暗紅到近黑，只畫在身體輪廓裡面（用內層圖的 alpha 當遮罩）
          const n = ++cutSeq, big = 'x="-3000" y="-3000" width="6000" height="6000"', inner = def.inner[id]();
          const notches = cs.flatMap(c => c.notch || []);
          skin = `<mask id="sk${n}" maskUnits="userSpaceOnUse" ${big}><rect ${big} fill="#fff"/>${cs.map(c => `<path d="${c.d}" stroke="#000" stroke-width="${c.w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`).join('')}</mask>`
            + `<mask id="si${n}" maskUnits="userSpaceOnUse" ${big} style="mask-type:alpha">${inner}</mask>`
            + `<mask id="no${n}" maskUnits="userSpaceOnUse" ${big}><rect ${big} fill="#fff"/>${notches.map(q => `<polygon points="${q}" fill="#000"/>`).join('')}</mask>`
            + `<g mask="url(#no${n})">${inner}<g mask="url(#si${n})">${cs.map(c => `<path d="${c.d}" stroke="#4a0605" stroke-width="${(c.w * 0.72).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="${c.d}" stroke="#0e0101" stroke-width="${(c.w * 0.44).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`).join('')}</g><g mask="url(#sk${n})">${skin}</g></g>`;
        }
        out += `<g${attrs}><g class="sw">${skin}${(wounds[id] || []).map(wound).join('')}</g></g>`;
      }
    }
    return { out, floor };
  }

  function knightDef(eq) { return knight(eq, eq.weapon); }


  // ── 區域背景 ──────────────────────────────────────────
  // 每個區域給兩層：back 畫在角色後面（牆、地板、擺設），light 疊在最上面（光源與色調）
  const hash = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const bgSkull = (x, y, k = 1, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})"><path d="M-8 0q0-13 8-13t8 13v4h-3v4h-10v-4h-3z" fill="#b9ac92" stroke="${INK}" stroke-width="1.6"/><path d="M-6-4q0-7 6-8" stroke="#ded3bb" stroke-width="1.4" fill="none"/><circle cx="-3.5" cy="-2" r="2.5" fill="#120e0b"/><circle cx="3.5" cy="-2" r="2.5" fill="#120e0b"/><path d="M0 1l-1.4 2.4h2.8z" fill="#120e0b"/><path d="M-3 6.5v1.5M0 6.5v1.5M3 6.5v1.5" stroke="#120e0b" stroke-width=".9"/></g>`;
  const bgBone = (x, y, len, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0H${len}" stroke="${INK}" stroke-width="5.5" stroke-linecap="round"/><path d="M0 0H${len}" stroke="#a89c84" stroke-width="3" stroke-linecap="round"/>${[[0, -2], [0, 2], [len, -2], [len, 2]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="2.4" fill="#a89c84" stroke="${INK}" stroke-width="1"/>`).join('')}</g>`;
  const candle = (x, y, h = 12) => `<circle cx="${x}" cy="${y - h - 6}" r="26" fill="url(#glowC)"/><rect x="${x - 2.5}" y="${y - h}" width="5" height="${h}" fill="#cfc2a0" stroke="${INK}" stroke-width="1"/><path d="M${x - 3} ${y - h}q3 3 6 0" stroke="#e8dcc0" stroke-width="1.5" fill="none"/>
    <path class="flame" d="M${x} ${y - h - 11}Q${x + 4} ${y - h - 5} ${x + 2} ${y - h - 1}Q${x} ${y - h + 1} ${x - 2} ${y - h - 1}Q${x - 4} ${y - h - 5} ${x} ${y - h - 11}Z" fill="#ffd890"/>`;
  const vig = `<rect width="800" height="340" fill="url(#fog)" pointer-events="none"/><rect width="800" height="340" fill="url(#vig)" pointer-events="none"/>`;

  const BG = {
    dungeon: () => ({ back: `<rect width="800" height="340" fill="url(#stones)"/>
      ${[[300, '#16120e'], [220, '#100d0b'], [150, '#0a0807'], [90, '#040303']].map(([w, c]) => `<path d="M${400 - w} 292V${210 - w * 0.55}Q400 ${30 - w * 0.6} ${400 + w} ${210 - w * 0.55}V292Z" fill="${c}" stroke="#2c2620" stroke-width="${w > 200 ? 6 : 3}"/>`).join('')}
      <path d="M330 150v142M470 150v142M352 120v172M448 120v172" stroke="#1a1410" stroke-width="3" opacity=".6"/>
      ${[[96, 40], [728, 60], [36, 210], [770, 200]].map(([x, y]) => `<path d="M${x} ${y}q4 26-2 50q6-24 10-50" stroke="#16120e" stroke-width="2" fill="none"/>`).join('')}
      ${[110, 690].map(x => `<circle cx="${x}" cy="118" r="190" fill="url(#glow)"/>
        <path d="M${x - 3} 124v40M${x + 3} 124v40" stroke="${INK}" stroke-width="2"/><rect x="${x - 4}" y="118" width="8" height="44" fill="#2a2016"/><path d="M${x - 12} 116h24l-5 11h-14Z" fill="#3a2e22" stroke="${INK}" stroke-width="1.5"/>
        <path class="flame" d="M${x} 74Q${x + 15} 98 ${x + 9} 114Q${x} 122 ${x - 9} 114Q${x - 15} 98 ${x} 74Z" fill="#c45a22" filter="url(#glowF)"/>
        <path class="flame" d="M${x} 80Q${x + 13} 100 ${x + 8} 114Q${x} 121 ${x - 8} 114Q${x - 13} 100 ${x} 80Z" fill="#e08a3a"/>
        <path class="flame" d="M${x} 95Q${x + 6} 105 ${x + 3} 113Q${x} 116 ${x - 3} 113Q${x - 6} 105 ${x} 95Z" fill="#ffe2a0"/>`).join('')}
      <path d="M0 292H800V340H0Z" fill="#14110e"/><ellipse cx="400" cy="292" rx="420" ry="40" fill="url(#floorLight)"/>
      <path d="M0 292.5H800M0 312H800M120 292L60 340M280 292L250 340M400 292V340M520 292L550 340M680 292L740 340" stroke="#080706" stroke-width="2"/>`, light: `<g pointer-events="none"><rect width="800" height="340" fill="url(#coldS)" style="mix-blend-mode:multiply"/><rect width="800" height="340" fill="url(#torchL)" style="mix-blend-mode:screen"/><rect width="800" height="340" fill="url(#torchR)" style="mix-blend-mode:screen"/></g>${vig}` }),

    // 墓園地窖：兩側是一格格的壁龕，裡面塞著頭骨和骨頭；蠟燭、蜘蛛網、石棺；冷綠的光
    crypt: () => {
      let niches = '';
      [[14, 230], [570, 786]].forEach(([x0, x1], side) => {
        const cols = 4, w = (x1 - x0) / cols;
        for (let r = 0; r < 3; r++) for (let c = 0; c < cols; c++) {
          const i = side * 40 + r * 10 + c, x = x0 + c * w + 6, y = 30 + r * 76, nw = w - 12, nh = 52, cx = x + nw / 2, h = hash(i);
          niches += `<path d="M${x} ${y + nh}V${y + 14}Q${cx} ${y - 8} ${x + nw} ${y + 14}V${y + nh}Z" fill="#0a0908" stroke="#3b3a30" stroke-width="3"/><path d="M${x - 4} ${y + nh + 2}h${nw + 8}" stroke="#2e2c24" stroke-width="5"/>`;
          if (h < 0.55) niches += bgSkull(cx + (h - 0.3) * 20, y + nh - 8, 0.9 + h * 0.4, (h - 0.3) * 30);
          if (h > 0.3) niches += bgBone(x + 6, y + nh - 4, nw - 14, -4 + h * 8);
          if (h > 0.8) niches += bgSkull(cx - 10, y + nh - 6, 0.8, -20) + bgSkull(cx + 9, y + nh - 6, 0.8, 15);
          if (r < 2 && hash(i + 7) > 0.78) niches += candle(cx + 12, y + nh);
        }
      });
      const webs = `<path d="M0 0L70 0M0 0L0 60M0 0L60 44M0 0L34 66M12 0Q14 14 0 16M30 0Q30 30 0 36M52 0Q50 42 0 54" stroke="#9a968a" stroke-width=".9" fill="none" opacity=".35"/>`;
      return {
        back: `<rect width="800" height="340" fill="url(#cryptStones)"/>
      ${[[300, '#121410'], [220, '#0d0f0c'], [150, '#080908'], [90, '#030303']].map(([w, c]) => `<path d="M${400 - w} 292V${210 - w * 0.55}Q400 ${30 - w * 0.6} ${400 + w} ${210 - w * 0.55}V292Z" fill="${c}" stroke="#2b2d25" stroke-width="${w > 200 ? 6 : 3}"/>`).join('')}
      <path d="M352 292V150M448 292V150" stroke="#1a1c16" stroke-width="3" opacity=".6"/>
      ${niches}
      ${webs}<g transform="translate(800 0) scale(-1 1)">${webs}</g>
      ${[[170, 70, 50], [630, 80, 40], [200, 0, 90]].map(([x, y, h]) => `<path d="M${x} ${y}v${h}" stroke="#2a3a1e" stroke-width="3" opacity=".7"/><path d="M${x} ${y + h}q-4 8 0 14" stroke="#3a4e26" stroke-width="2" fill="none" opacity=".6"/>`).join('')}
      <path d="M0 292H800V340H0Z" fill="#12130f"/><ellipse cx="400" cy="292" rx="420" ry="40" fill="url(#floorLightC)"/>
      <path d="M0 292.5H800" stroke="#060605" stroke-width="2"/>
      ${[[40, 318, 0.9, -10], [150, 330, 0.8, 30], [690, 326, 0.9, -25], [760, 314, 1, 12]].map(([x, y, k, r]) => bgSkull(x, y, k, r)).join('')}
      ${[[70, 324, 26, 14], [120, 314, 22, -30], [640, 318, 28, 170], [720, 334, 22, -8]].map(([x, y, l, r]) => bgBone(x, y, l, r)).join('')}
      <g><path d="M-10 292V248h104l8 44Z" fill="#2c2b24" stroke="${INK}" stroke-width="2"/><path d="M-14 250h112l-4-12H-10Z" fill="#3a382f" stroke="${INK}" stroke-width="2"/><path d="M20 262h50M45 254v30" stroke="#1a1915" stroke-width="3"/></g>
      <g transform="translate(726 292) rotate(-8)"><path d="M0 0L-8-120H40L56 0Z" fill="#2a1e14" stroke="${INK}" stroke-width="2"/><path d="M-4-60h52M0-30h52" stroke="#1a120c" stroke-width="2"/><path d="M38-120L60-70L48-60" fill="#1e150e" stroke="${INK}" stroke-width="2"/>${bgBone(6, -20, 26, -60)}</g>
      ${candle(56, 248, 16)}${candle(68, 248, 10)}${candle(30, 248, 12)}`,
        light: `<g pointer-events="none"><rect width="800" height="340" fill="url(#cryptS)" style="mix-blend-mode:multiply"/><rect width="800" height="340" fill="url(#candleL)" style="mix-blend-mode:screen"/></g>${vig}`,
      };
    },

    // 無聲修道院：哥德式尖窗透進月光、破碎的彩繪玻璃、祭壇和燭台、倒掉的長椅、垂下來的鐘繩
    abbey: () => {
      const win = (x, w, top, bot, i) => {
        const cx = x + w / 2, glass = ['#2a3a5a', '#4a2a3a', '#2a4a4a', '#3a3050'];
        return `<path d="M${x} ${bot}V${top + w * 0.6}Q${x} ${top} ${cx} ${top - w * 0.35}Q${x + w} ${top} ${x + w} ${top + w * 0.6}V${bot}Z" fill="#0a0c12" stroke="#3a3a38" stroke-width="5"/>
          <g clip-path="url(#winClip${i})">${Array.from({ length: 10 }, (_, k) => `<rect x="${x + (k % 2) * w / 2}" y="${top - w * 0.35 + Math.floor(k / 2) * (bot - top + w * 0.35) / 5}" width="${w / 2}" height="${(bot - top + w * 0.35) / 5}" fill="${glass[(k + i) % 4]}" opacity="${hash(i * 10 + k) > 0.25 ? 0.75 : 0}"/>`).join('')}</g>
          <clipPath id="winClip${i}"><path d="M${x + 3} ${bot - 3}V${top + w * 0.6}Q${x + 3} ${top + 3} ${cx} ${top - w * 0.35 + 4}Q${x + w - 3} ${top + 3} ${x + w - 3} ${top + w * 0.6}V${bot - 3}Z"/></clipPath>
          <path d="M${cx} ${top - w * 0.35}V${bot}M${x} ${top + (bot - top) * 0.45}H${x + w}" stroke="#1a1a1a" stroke-width="3"/>
          <path d="M${x + w * 0.2} ${top + 30}l${w * 0.3} ${w * 0.4}l-${w * 0.15} ${w * 0.3}" stroke="#8a9ab8" stroke-width="1" fill="none" opacity=".5"/>`;
      };
      const pew = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0H90V-8H0Z" fill="#2a1a10" stroke="${INK}" stroke-width="2"/><path d="M4 0V22M86 0V22" stroke="#1e130b" stroke-width="5"/><path d="M0-8V-34H8V-8" fill="#22150c" stroke="${INK}" stroke-width="2"/></g>`;
      return {
        back: `<rect width="800" height="340" fill="url(#abbeyStones)"/>
      ${win(40, 70, 70, 210, 0)}${win(170, 56, 90, 200, 1)}${win(574, 56, 90, 200, 2)}${win(690, 70, 70, 210, 3)}
      ${[30, 150, 250, 550, 650, 770].map(x => `<path d="M${x - 10} 292V20H${x + 10}V292Z" fill="#1c1c1a" stroke="#2c2c28" stroke-width="2"/><path d="M${x - 14} 40H${x + 14}" stroke="#2c2c28" stroke-width="5"/>`).join('')}
      <path d="M290 292V110Q400 10 510 110V292Z" fill="#0c0b0b" stroke="#34322e" stroke-width="6"/>
      <circle cx="400" cy="92" r="34" fill="#151824" stroke="#34322e" stroke-width="5"/>${Array.from({ length: 8 }, (_, k) => `<path d="M400 92L${(400 + 32 * Math.cos(k * Math.PI / 4)).toFixed(1)} ${(92 + 32 * Math.sin(k * Math.PI / 4)).toFixed(1)}" stroke="#34322e" stroke-width="2"/>`).join('')}<circle cx="400" cy="92" r="8" fill="#5a1418"/>
      <path d="M332 240H468V292H332Z" fill="#2a2620" stroke="${INK}" stroke-width="2"/><path d="M326 232H474V242H326Z" fill="#cfc6b2" stroke="${INK}" stroke-width="2"/><path d="M340 242H460V262H340Z" fill="#6a1410" opacity=".85"/><path d="M396 246h8v14h-8Z" fill="#b88a34"/>
      <path d="M400 232V180M388 196H412" stroke="#8a6420" stroke-width="4" transform="rotate(180 400 206)"/>
      ${[[350, 232, 14], [362, 232, 20], [438, 232, 18], [450, 232, 12]].map(([x, y, h]) => candle(x, y, h)).join('')}
      <path class="sway" style="transform-origin:470px 0px" d="M470 0V200q-4 10 0 20q4 10 0 18" stroke="#5a4a32" stroke-width="4" fill="none"/>
      <path d="M0 292H800V340H0Z" fill="#161616"/><ellipse cx="400" cy="292" rx="420" ry="40" fill="url(#floorLightB)"/>
      ${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 100} 292L${i * 100 - 40} 340" stroke="#0a0a0a" stroke-width="2"/>`).join('')}<path d="M0 292.5H800M0 314H800" stroke="#0a0a0a" stroke-width="2"/>
      <path d="M330 340L360 292H440L470 340Z" fill="#4a0e0e" opacity=".55"/>
      ${pew(-20, 296, 0)}${pew(90, 304, -14)}${pew(650, 300, 10)}${pew(730, 292, -4)}
      ${[[60, 118], [740, 118]].map(([x, y]) => `<path d="M${x - 40} ${y + 120}L${x - 10} 292" stroke="#9ab0d8" stroke-width="60" opacity=".05"/>`).join('')}`,
        light: `<g pointer-events="none"><rect width="800" height="340" fill="url(#abbeyS)" style="mix-blend-mode:multiply"/><rect width="800" height="340" fill="url(#moonL)" style="mix-blend-mode:screen"/></g>${vig}`,
      };
    },

    // 廢棄屠宰場：髒白磁磚牆、一路掛著豬屍的吊軌、排水溝、剁肉檯；吊燈偏紅的光
    abattoir: () => {
      const carcass = (x, top, len, k) => `<g class="sway" style="transform-origin:${x}px 30px;animation-delay:-${(hash(x) * 4).toFixed(2)}s">
        <path d="M${x} 30V${top - 12}" stroke="#2a2622" stroke-width="3" stroke-dasharray="4 2"/>
        <path d="M${x - 22} ${top - 12}H${x + 22}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M${x - 22} ${top - 12}H${x + 22}" stroke="#5e574e" stroke-width="2.5" stroke-linecap="round"/>
        ${[-1, 1].map(d => `<path d="M${x + d * 9 * k} ${top + 8}L${x + d * 18} ${top - 10}" stroke="${INK}" stroke-width="${11 * k}" stroke-linecap="round"/><path d="M${x + d * 9 * k} ${top + 8}L${x + d * 18} ${top - 10}" stroke="#6a2620" stroke-width="${7 * k}" stroke-linecap="round"/><circle cx="${x + d * 18}" cy="${top - 11}" r="3.5" fill="#3a2a22" stroke="${INK}" stroke-width="1.2"/>`).join('')}
        <path d="M${x - 14 * k} ${top}Q${x - 30 * k} ${top + len * 0.45} ${x - 14 * k} ${top + len}Q${x} ${top + len + 12} ${x + 12 * k} ${top + len}Q${x + 24 * k} ${top + len * 0.5} ${x + 14 * k} ${top}Q${x} ${top - 8} ${x - 14 * k} ${top}Z" fill="#5a1c16" stroke="${INK}" stroke-width="2.2"/>
        <path d="M${x - 10 * k} ${top + 4}Q${x - 22 * k} ${top + len * 0.45} ${x - 10 * k} ${top + len - 4}" stroke="#c4a088" stroke-width="${5 * k}" fill="none" opacity=".75"/>
        ${Array.from({ length: 6 }, (_, i) => `<path d="M${x - 6 * k} ${top + 14 + i * len / 8}q${12 * k} 4 ${18 * k} 0" stroke="#d8c4b0" stroke-width="2" fill="none" opacity=".7"/>`).join('')}
        <path d="M${x + 2} ${top + len + 6}v${8 + hash(x + 1) * 14}" stroke="#4a0a08" stroke-width="2"/></g>`;
      const hook = x => `<g class="sway" style="transform-origin:${x}px 30px;animation-delay:-${(hash(x) * 4).toFixed(2)}s"><path d="M${x} 30v${30 + hash(x) * 30}" stroke="#2a2622" stroke-width="2.5" stroke-dasharray="4 2"/><path d="M${x} ${60 + hash(x) * 30}v8q0 9-8 8q-6-1-5-8" stroke="${INK}" stroke-width="3.5" fill="none"/><path d="M${x} ${60 + hash(x) * 30}v8q0 9-8 8q-6-1-5-8" stroke="#7a6e60" stroke-width="1.6" fill="none"/></g>`;
      const lamp = x => `<path d="M${x} 30v28" stroke="#1a1714" stroke-width="2"/><circle cx="${x}" cy="74" r="150" fill="url(#glowA)"/><path d="M${x - 22} 72L${x - 8} 58H${x + 8}L${x + 22} 72Z" fill="#2a2a26" stroke="${INK}" stroke-width="2"/><ellipse class="flame" cx="${x}" cy="74" rx="8" ry="4" fill="#ffcf80"/>`;
      return {
        back: `<rect width="800" height="340" fill="url(#tiles)"/>
      <path d="M0 178H800V292H0Z" fill="#2a1d18"/><path d="M0 178H800" stroke="#14100d" stroke-width="5"/>
      ${[[60, 150, 70], [230, 160, 40], [330, 150, 90], [470, 156, 60], [600, 150, 80], [760, 160, 50]].map(([x, y, h], i) => `<path d="M${x} ${y}q${8 + i * 3} -10 ${20 + i * 4} 2v${h}q-3 6-6 0l-2-${h - 20}q-3 ${h - 12}-6 ${h - 6}q-3 5-5-2Z" fill="#3e0a07" opacity=".75"/>`).join('')}
      <path d="M340 292V120H460V292Z" fill="#0a0807" stroke="#2e2822" stroke-width="5"/><path d="M340 120L460 120M360 292V140M440 292V140" stroke="#1c1814" stroke-width="3"/>
      ${Array.from({ length: 8 }, (_, i) => `<path d="M346 ${136 + i * 20}H454" stroke="#16120f" stroke-width="7"/>`).join('')}
      <path d="M0 26H800" stroke="${INK}" stroke-width="9"/><path d="M0 25H800" stroke="#4a4038" stroke-width="4"/>
      ${[40, 280, 520, 790].map(x => `<path d="M${x} 0V24" stroke="#2a2622" stroke-width="5"/>`).join('')}
      ${hook(300)}${hook(380)}${hook(500)}${lamp(220)}${lamp(580)}
      ${carcass(60, 70, 150, 1)}${carcass(140, 80, 130, 0.9)}${carcass(660, 76, 140, 0.95)}${carcass(748, 66, 156, 1.05)}
      <path d="M0 292H800V340H0Z" fill="#1d1714"/><ellipse cx="400" cy="292" rx="420" ry="40" fill="url(#floorLightA)"/>
      <path d="M0 292.5H800M0 306H800M0 322H800" stroke="#0c0908" stroke-width="2"/>${Array.from({ length: 14 }, (_, i) => `<path d="M${i * 60 + (i % 2) * 30} 292V340" stroke="#0c0908" stroke-width="1.5"/>`).join('')}
      <path d="M380 318h40v12h-40Z" fill="#070605" stroke="#3a322a" stroke-width="2"/>${[386, 394, 402, 410].map(x => `<path d="M${x} 319v10" stroke="#3a322a" stroke-width="2"/>`).join('')}
      <path d="M120 312Q260 300 384 322M690 314Q560 302 418 324" stroke="#3a0806" stroke-width="5" fill="none" opacity=".8"/>
      <g><path d="M-6 230H110L104 292H96L92 244H14L10 292H2Z" fill="#3a2a1c" stroke="${INK}" stroke-width="2"/><path d="M-6 230H110V244H-6Z" fill="#4e3826" stroke="${INK}" stroke-width="2"/><path d="M10 232H96" stroke="#5a0e0a" stroke-width="3" opacity=".8"/>
        <g transform="translate(66 228) rotate(-14)"><path d="M0 0H30V-18H4Z" fill="#8a8a86" stroke="${INK}" stroke-width="1.6"/><path d="M-22-4H0" stroke="#3b2a1d" stroke-width="5" stroke-linecap="round"/></g></g>
      <g transform="translate(690 292)"><path d="M0 0V-40H60V0Z" fill="#2c2620" stroke="${INK}" stroke-width="2"/><path d="M-4-40H64V-46H-4Z" fill="#3a332b" stroke="${INK}" stroke-width="2"/><path d="M6-44Q30-62 54-44" fill="#4a0e0a" stroke="${INK}" stroke-width="1.5"/></g>`,
        light: `<g pointer-events="none"><rect width="800" height="340" fill="url(#abS)" style="mix-blend-mode:multiply"/><rect width="800" height="340" fill="url(#lampL)" style="mix-blend-mode:screen"/></g>${vig}`,
      };
    },
  };

  // 戰鬥場景：畫面比背景高（上方是天花板陰影、下方是地板），人物縮小站在中間
  const STAGE = { vb: '0 -90 800 470', kx: 290, ex: 515, gy: 300, ks: 0.46, es: 0.63,
    front: { kx: 0.19, mx: 0.04, ky: 405, ks: 1.32, ms: 1.22 } }; // 正面視角：騎士背影在左下、怪物站在地道中間，大到快頂到天花板
  const tall = str => str.replace(/<rect width="800" height="340"/g, '<rect y="-200" width="800" height="620"').replace(/V340H0Z/g, 'V420H0Z');
  function scene(eq, monsterId, pStates, eStates, blood, dead = {}, wounds = { p: {}, e: {} }, region = '', mEq) {
    const bg = (BG[region] || BG.dungeon)();
    const k = body(knightDef(eq), pStates, false, wounds.p);
    const md = MON[monsterId](mEq), m = body(md, eStates, true, wounds.e);
    const ms = STAGE.es * ({ butcher: 0.86, ghoul: 1.25, orc: 0.92, warorc: 1.12, goblin: 1.05, zombie: 1.0, cultist: 1.0, bishop: 0.92, rat: 1.4, hound: 1.05, doctor: 1.0, ringer: 0.9, gargoyle: 1.0, skeleton: 1.15, ossuary: 0.92, stitched: 0.86, abbess: 0.9 }[monsterId] || 1.0);
    const { kx, ex, gy, ks } = STAGE;
    // 四腳動物（def.flip = 身高）：翻肚倒地；其他：往後倒
    const fall = (d, dir, def) => !d ? '' : def && def.flip ? ` transform="translate(0 ${-def.flip}) scale(1 -1)"` : ` transform="translate(${-30 * dir} -14) rotate(${84 * dir})"`;
    return `<svg viewBox="${STAGE.vb}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${defs}
      <linearGradient id="ceil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset=".55" stop-color="#000" stop-opacity=".75"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
      <linearGradient id="pit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></linearGradient>
      ${tall(bg.back)}
      <rect y="-200" width="800" height="250" fill="url(#ceil)" pointer-events="none"/>
      <g>${blood.map(b => `<ellipse cx="${b.x}" cy="${b.y}" rx="${b.r}" ry="${b.r * 0.28}" fill="#4a0a08" opacity="${b.o}"/>`).join('')}</g>
      <ellipse cx="${kx}" cy="${gy}" rx="${80 * ks}" ry="8" fill="url(#shadow)"/><ellipse cx="${ex}" cy="${gy}" rx="${70 * ms}" ry="9" fill="url(#shadow)"/>
      <g transform="translate(${kx} ${gy}) scale(${ks})"><g id="kn">${k.floor}<g${fall(dead.p, -1)}><g class="idle${dead.p ? '' : ' breathe'}"><g id="knb">${k.out}</g></g></g></g></g>
      <g transform="translate(${ex} ${gy}) scale(${-ms} ${ms})"><g id="mo" class="mon">${m.floor}<g${fall(dead.e, 1, md)}><g class="idle${dead.e ? '' : ' breathe slow'}"><g id="mob">${m.out}</g></g></g></g></g>
      ${tall(bg.light)}
      <rect y="300" width="800" height="90" fill="url(#pit)" pointer-events="none"/>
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

  // 正面視角有畫好的怪物用正面版，還沒畫的先用側面圖頂著
  const monDef = (m, mEq) => VIEW === 'front' && FRONT_MON[m] ? FRONT_MON[m](mEq) : MON[m](mEq);
  const isPixel = m => !!(MON[m] && monDef(m).pixel);
  // 像素部位換成破損版本（含原本的武器定位點）
  const partSvg = (m, id, damaged, mEq) => monDef(m, mEq).parts[id].px(damaged);
  const knightPartSvg = (eq, id, damaged) => (VIEW === 'front' ? FRONT.knight(eq) : knightDef(eq)).parts[id].px(damaged);

  // 正面戰鬥場景：騎士的背影在左下（被畫面下緣切掉），怪物站在中間偏右迎面而來
  // 血跡：addBlood 記的是側面座標（騎士 STAGE.kx、怪物 STAGE.ex），換到正面：怪物的血在牠腳邊、騎士的血在左下
  const frontBlood = (b, mx, gy, kx) => {
    const mine = Math.abs(b.x - STAGE.kx) < Math.abs(b.x - STAGE.ex), dx = b.x - (mine ? STAGE.kx : STAGE.ex), dy = (b.y - 313) / 17;
    return mine ? [Math.round(kx + 40 + dx * 1.6), Math.round(372 + dy * 8), b.r * 1.6] : [Math.round(mx + dx * 1.6), Math.round(gy + 4 + dy * 14), b.r * 1.7];
  };
  function sceneFront(eq, monsterId, pStates, eStates, blood, dead = {}, wounds = { p: {}, e: {} }, region = '', mEq, vw = 800) {
    // vw：畫面實際看得到的寬度（窄螢幕兩邊會被裁掉），騎士和怪物照這個寬度擺
    vw = Math.max(280, Math.min(800, vw));
    // 人物縮小：騎士背影只露出上半身但不再佔滿畫面，怪物也跟著縮
    const F = STAGE.front, kx = Math.round(400 - vw / 2 + vw * F.kx), mx = Math.round(400 + vw * F.mx), ks = F.ks * Math.max(0.8, vw / 800);
    const hall = FRONT.hall(region), gy = STAGE.front.gy = Math.round(hall.gy);
    const k = body(FRONT.knight(eq), pStates, false, wounds.p);
    const md = monDef(monsterId, mEq), m = body(md, eStates, true, wounds.e);
    const side = !md.front, ms = F.ms * (side ? 1.15 * ({ butcher: 0.86, ghoul: 1.25, orc: 0.92, warorc: 1.12, goblin: 1.05, rat: 1.4, hound: 1.05, ringer: 0.9, skeleton: 1.15, ossuary: 0.92, stitched: 0.86, abbess: 0.9, bishop: 0.92 }[monsterId] || 1) : md.scale || 1);
    // 怪物死掉：側面圖往後倒；正面圖往後仰、壓扁在地上
    // 正面圖倒地：以腳底為軸往旁邊倒下、躺平在地上（不再壓扁）；往哪邊倒依怪物固定
    const side_ = (monsterId.length % 2 ? 1 : -1);
    const mFall = !dead.e ? '' : side ? (md.flip ? ` transform="translate(0 ${-md.flip}) scale(1 -1)"` : ' transform="translate(-30 -14) rotate(84)"') : ` transform="translate(${-side_ * 70} -14) rotate(${side_ * 82} 0 0) scale(.8)"`;
    return `<svg viewBox="${STAGE.vb}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${defs}
      <linearGradient id="ceil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset=".55" stop-color="#000" stop-opacity=".75"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
      ${hall.back}
      <rect y="-200" width="800" height="210" fill="url(#ceil)" pointer-events="none"/>
      <g id="pools">${blood.map(b => { const [x, y, r] = b.fx ? [b.x, b.y, b.r] : frontBlood(b, mx, gy, kx); return `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${(r * 0.26).toFixed(1)}" fill="#5a0a06" opacity="${b.o}"/>`; }).join('')}</g>
      <ellipse cx="${mx}" cy="${gy}" rx="${80 * ms}" ry="${10 * ms}" fill="url(#shadow)"/>
      <g transform="translate(${mx} ${gy}) scale(${side ? -ms : ms} ${ms})"${side ? ' style="filter:saturate(.18) brightness(.9)"' : ''}><g id="mo" class="mon">${m.floor}<g${md.dead ? '' : mFall}><g${!dead.e && md.front && (eStates.legR === 'severed') !== (eStates.legL === 'severed') ? ` transform="translate(0 14) rotate(${eStates.legR === 'severed' ? -6 : 6})"` : ''}><g class="idle${dead.e ? '' : ' breathe slow'}"><g id="mob">${dead.e && md.dead ? md.dead : m.out}</g></g></g></g></g></g>
      <g transform="translate(${kx} ${dead.p ? F.ky + 90 : F.ky}) scale(${ks.toFixed(3)})"><g id="kn"><g class="idle${dead.p ? '' : ' breathe'}"><g id="knb">${k.out}</g></g></g></g>
      ${hall.light}
      <g id="pops"></g>
    </svg>`;
  }

  // 鐵匠店的商品圖：只穿那一件，畫出對應的部位
  const BARE = { weapon: 'longsword', shield: 'none', head: 'none', under: 'none', torso: 'none', coat: 'none', arms: 'none', legs: 'none' };
  const ICON_VIEW = { head: ['head', '-34 -228 70 72'], under: ['torso', '-44 -180 88 140'], torso: ['torso', '-44 -180 88 140'], coat: ['torso', '-44 -180 88 140'], arms: ['armR', '-8 -188 74 106'], legs: ['legR', '-14 -100 66 104'], shield: ['armL', '-46 -190 98 150'] };
  const iconSvg = (vb, inner) => `<svg viewBox="${vb}" preserveAspectRatio="xMidYMid meet" style="image-rendering:pixelated">${inner}</svg>`;
  function itemIcon(o) {
    if (o.kind === 'weapon') {
      let b = PIX.wbox(o.id); if (!b) return '';
      // 長柄武器太長，縮進框裡看不清楚：只框槍頭和上半截柄
      if (WEAPONS[o.id] && WEAPONS[o.id].fam === 'pole') b = [b[0], b[1], b[2], Math.min(b[3], b[1] + 110)];
      const c = Math.SQRT1_2, pts = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].map(([x, y]) => [x * c - y * c, x * c + y * c]);
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs) - 4, y0 = Math.min(...ys) - 4;
      return iconSvg(`${x0} ${y0} ${Math.max(...xs) - x0 + 4} ${Math.max(...ys) - y0 + 4}`, `<g transform="rotate(45)">${PIX.weapon(o.id)}</g>`);
    }
    if (o.kind === 'armor') {
      const [part, vb] = ICON_VIEW[o.slot];
      const eq = { ...BARE, [o.slot]: o.id };
      if (o.slot === 'shield') eq.arms = 'earlyplate';
      return iconSvg(vb, PIX.knightPart(eq, part));
    }
    if (o.kind === 'supply') return o.potions
      ? iconSvg('0 0 32 32', '<path d="M13 4h6v6l6 9a6 6 0 0 1-5 9h-8a6 6 0 0 1-5-9l6-9z" fill="#2a1a14" stroke="#0b0806" stroke-width="2"/><path d="M8 20h16l1 2a5 5 0 0 1-5 5h-8a5 5 0 0 1-5-5z" fill="#8c1b14"/><rect x="12" y="2" width="8" height="4" fill="#6e4a2a"/>')
      : iconSvg('0 0 32 32', '<rect x="5" y="9" width="22" height="14" rx="7" fill="#cbc1a8" stroke="#0b0806" stroke-width="2"/><path d="M12 10v12M18 10v12" stroke="#8e8468"/><path d="M20 22l8 6" stroke="#cbc1a8" stroke-width="5"/><circle cx="14" cy="16" r="2" fill="#8c1b14"/>');
    return '';
  }
  // 怪物某個部位的關節與斷肢落點（處決動畫用）
  const monPart = (id, part) => { const p = MON[id]().parts[part]; return p && { pivot: p.pivot || [0, -130], lay: p.lay || [60, 90] }; };
  return { setCuts: c => { CUTS = c; }, setSev: (v, r) => { SEV = v; REST = r; }, limbAxis, axisAt, halfPlane, STAGE, monPart, itemIcon, scene, sceneFront, doll, wound, crack, notch, isPixel, partSvg, knightPartSvg };
})();
