// 騎士的背影：鏡頭在他身後，所以每一件護甲畫的都是「背面」。
// 頭盔看得到後腦勺、護頸、尾片；身甲看得到背板與腰下的甲裙；臂甲看得到肩甲的後半與手肘；
// 拿盾時看到的是盾的內側（木板、握帶），左手穿過握帶擋在盾前面。
// 腿被畫面下緣切掉，只畫到臀部（腿甲只有腿裙看得到）。
FRONT.knight = (() => {
  const { capsule: C, ellipse: E, poly: P } = PIX, render = (s, o = {}) => PIX.render(s, { ...o, grade: true });
  const { R, pat, vol, cut, union } = FRONT;
  const INK = '#0b0806', SHINE = '#eef2f4', BRASS = '#d8b860';
  const MAIL = { ramp: R.mail, pattern: pat.mail };
  const UNDER = { gambeson: { ramp: R.quilt, pattern: pat.quilt }, doublet: { ramp: R.velvet }, jack: { ramp: R.jack, pattern: pat.jack }, none: { ramp: R.linen } };
  const under = eq => UNDER[eq.under] || UNDER.none;
  const METAL = {
    nasal: R.iron, cervelliere: R.iron, kettle: R.iron, greathelm: R.dsteel, sugarloaf: R.dsteel, bascinet: R.dsteel, hounskull: R.steel,
    greatbascinet: R.steel, barbute: R.steel, sallet: R.steel, armet: R.steel, close: R.steel, burgonet: R.dsteel,
    globose: R.steel, milanese: R.steel, gothic: R.steel, maximilian: R.steel, munition: R.black,
    splinted: R.dsteel, earlyplate: R.steel, tassets: R.black,
  };
  const PLATE_TORSO = ['globose', 'milanese', 'gothic', 'maximilian', 'munition'];
  const PLATE_ARMS = ['earlyplate', 'milanese', 'gothic', 'maximilian', 'munition'];
  const skinOf = eq => eq._skin === 'orc' ? R.orc : R.skin;
  const rivets = (d, pts, c = SHINE) => pts.forEach(([x, y]) => d.set(x, y, c));
  const hline = (d, y, x0, x1, c = INK) => d.line(x0, y, x1, y, c);

  // ---------- 頭 ----------
  // 大部分中世紀頭盔底下都有鎖子頭巾；巴西內盔的護頸是盔自己掛的
  const hood = () => [{ shape: E(0, -165, 27, 11), ...MAIL }, { shape: E(0, -186, 17, 20), ...MAIL }];
  const dome = (cy, rx, ry, top = -999, bot = 999) => vol(cut(E(0, cy, rx, ry), (x, y) => y >= top && y <= bot), 0, cy, rx, ry);
  const HEAD = {
    none: eq => ({ L: [{ shape: E(-17, -183, 3.5, 6), ramp: skinOf(eq) }, { shape: E(17, -183, 3.5, 6), ramp: skinOf(eq) }, { shape: E(0, -186, 17, 20), ramp: R.hair, bias: 0.05 }],
      D: d => { for (let x = -13; x <= 13; x += 4) d.line(x, -204, x * 1.15, -172, '#0a0705'); } }),
    arming_cap: eq => ({ L: [{ shape: E(-17, -181, 3.5, 6), ramp: skinOf(eq) }, { shape: E(17, -181, 3.5, 6), ramp: skinOf(eq) }, { shape: E(0, -186, 17, 19), ramp: R.linen, pattern: pat.quilt }, { shape: E(0, -170, 13, 4), ramp: R.hair }],
      D: d => d.line(0, -204, 0, -172, '#4c4536') }),
    coif: () => ({ L: hood(), D: d => hline(d, -172, -14, 14, '#1a1d20') }),
    // 鼻護盔：錐形，後面一條接縫，下緣一圈鉚釘
    nasal: () => ({ L: [...hood(), { shape: vol(P([[-17, -186], [-8, -206], [0, -216], [8, -206], [17, -186], [16, -180], [-16, -180]]), 0, -194, 18, 22), ramp: R.iron }],
      D: d => { d.line(0, -214, 0, -182, '#9a9083'); hline(d, -182, -15, 15, '#171513'); rivets(d, [[-12, -184], [-6, -184], [6, -184], [12, -184]], '#9a9083'); } }),
    // 鐵圓帽：只蓋住頭頂，戴在頭巾外面
    cervelliere: () => ({ L: [...hood(), { shape: dome(-191, 17, 15, -999, -186), ramp: R.iron }], D: d => { hline(d, -187, -15, 15, '#171513'); d.line(0, -204, 0, -189, '#9a9083'); } }),
    // 鐵壺帽：寬帽簷
    kettle: () => ({ L: [...hood(), { shape: dome(-190, 16, 16, -999, -186), ramp: R.iron }, { shape: E(0, -186, 31, 7), ramp: R.iron, bias: -0.04 }],
      D: d => { hline(d, -184, -28, 28, '#25221f'); rivets(d, [[-20, -186], [-10, -187], [0, -187], [10, -187], [20, -186]], '#9a9083'); } }),
    // 平頂大盔：整個桶子，後面有加固條與鉚釘
    greathelm: () => ({ L: [{ shape: E(0, -165, 27, 11), ...MAIL }, { shape: vol(P([[-19, -208], [19, -208], [21, -168], [-21, -168]]), 0, -188, 22, 26), ramp: R.dsteel }],
      D: d => { d.line(0, -207, 0, -170, '#aeb8be'); hline(d, -196, -19, 19, '#13161a'); hline(d, -178, -20, 20, '#13161a'); rivets(d, [[-14, -198], [-6, -198], [6, -198], [14, -198], [-14, -180], [14, -180]], '#aeb8be'); } }),
    // 糖塊大盔：頂部尖圓，刀會滑開
    sugarloaf: () => ({ L: [{ shape: E(0, -165, 27, 11), ...MAIL }, { shape: vol(P([[-19, -196], [-13, -210], [0, -218], [13, -210], [19, -196], [21, -168], [-21, -168]]), 0, -192, 22, 28), ramp: R.dsteel }],
      D: d => { d.line(0, -216, 0, -170, '#aeb8be'); hline(d, -180, -20, 20, '#13161a'); rivets(d, [[-12, -182], [12, -182]], '#aeb8be'); } }),
    // 巴西內盔：尖頂往後斜，下緣一排銅釘掛著鎖子護頸
    bascinet: () => ({ L: [{ shape: union(E(0, -166, 29, 13), P([[-22, -180], [22, -180], [30, -164], [-30, -164]])), ...MAIL }, { shape: vol(P([[-17, -182], [-15, -202], [-4, -216], [6, -210], [17, -196], [17, -182]]), 0, -194, 19, 22), ramp: R.dsteel }],
      D: d => { d.line(-2, -212, 0, -184, '#aeb8be'); for (let x = -15; x <= 15; x += 5) d.set(x, -182, BRASS); } }),
    // 豬面巴西內盔：從背後看，兩側露出往前突的尖嘴面甲
    hounskull: () => ({ L: [{ shape: union(E(0, -166, 29, 13), P([[-22, -180], [22, -180], [30, -164], [-30, -164]])), ...MAIL }, { shape: P([[-17, -194], [-27, -186], [-17, -180]]), ramp: R.steel }, { shape: P([[17, -194], [27, -186], [17, -180]]), ramp: R.steel }, { shape: vol(P([[-17, -182], [-15, -202], [-4, -216], [6, -210], [17, -196], [17, -182]]), 0, -194, 19, 22), ramp: R.steel }],
      D: d => { d.line(-2, -212, 0, -184, SHINE); for (let x = -15; x <= 15; x += 5) d.set(x, -182, BRASS); } }),
    // 大巴西內盔：圓頂，下面是一片片的鐵板護喉，直接扣在胸背甲上
    greatbascinet: () => ({ L: [{ shape: E(0, -160, 33, 8), ramp: R.steel }, { shape: E(0, -167, 28, 8), ramp: R.steel }, { shape: vol(E(0, -189, 19, 22), 0, -189, 19, 22), ramp: R.steel }],
      D: d => { d.line(0, -208, 0, -172, SHINE); hline(d, -164, -26, 26); hline(d, -158, -30, 30); rivets(d, [[-10, -168], [10, -168]], BRASS); } }),
    // 巴布特盔：深深的圓殼，一路包到後頸
    barbute: () => ({ L: [{ shape: vol(union(E(0, -190, 18, 20), P([[-18, -190], [18, -190], [17, -160], [-17, -160]])), 0, -184, 20, 28), ramp: R.steel }],
      D: d => { d.line(0, -208, 0, -164, SHINE); hline(d, -162, -16, 16, '#1c2024'); } }),
    // 沙雷盔：長長的尾片，分成好幾段護住後頸
    sallet: () => ({ L: [{ shape: E(0, -163, 22, 8), ...MAIL }, { shape: vol(union(E(0, -192, 18, 17), P([[-18, -190], [18, -190], [24, -170], [14, -161], [-14, -161], [-24, -170]])), 0, -184, 22, 26), ramp: R.steel }],
      D: d => { d.line(0, -208, 0, -184, SHINE); hline(d, -180, -20, 20); hline(d, -171, -23, 23); rivets(d, [[-18, -176], [18, -176]], '#c3cbd1'); } }),
    // 阿梅特盔：圓殼包住整顆頭，後頸有一片圓盤（rondel）保護繫帶
    armet: () => ({ L: [{ shape: E(0, -162, 22, 7), ramp: R.steel }, { shape: vol(E(0, -189, 18, 21), 0, -189, 18, 21), ramp: R.steel }, { shape: C(0, -172, 0, -166, 2), ramp: R.steel }, { shape: E(0, -163, 7, 7), ramp: R.steel, bias: 0.1 }],
      D: d => { d.line(0, -208, 0, -176, SHINE); d.set(0, -163, INK); hline(d, -160, -20, 20, '#1c2024'); } }),
    // 閉盔：頂上一道高起的冠脊，後頸幾片甲
    close: () => ({ L: [{ shape: E(0, -161, 23, 7), ramp: R.steel }, { shape: E(0, -167, 20, 6), ramp: R.steel }, { shape: vol(E(0, -189, 18, 21), 0, -189, 18, 21), ramp: R.steel }, { shape: vol(P([[-3, -214], [3, -214], [3, -172], [-3, -172]]), 0, -192, 4, 24), ramp: R.steel, bias: 0.08 }],
      D: d => { hline(d, -164, -20, 20); hline(d, -158, -22, 22); d.line(0, -212, 0, -176, SHINE); } }),
    // 勃艮第盔：開面、高冠脊，後面翹起的護頸
    burgonet: eq => ({ L: [{ shape: E(-16, -180, 3, 5), ramp: skinOf(eq) }, { shape: E(16, -180, 3, 5), ramp: skinOf(eq) }, { shape: vol(P([[-18, -178], [18, -178], [26, -164], [-26, -164]]), 0, -170, 26, 12), ramp: R.dsteel }, { shape: dome(-190, 18, 18, -999, -176), ramp: R.dsteel }, { shape: vol(P([[-3, -220], [3, -220], [3, -178], [-3, -178]]), 0, -196, 4, 26), ramp: R.dsteel, bias: 0.1 }],
      D: d => { hline(d, -172, -22, 22); d.line(0, -218, 0, -180, '#aeb8be'); rivets(d, [[-14, -178], [14, -178]], BRASS); } }),
  };
  function headSpec(eq) {
    const h = (HEAD[eq.head] || HEAD.none)(eq);
    return { px: 1, box: [-40, -226, 40, -150], layers: [{ shape: E(0, -160, 11, 7), ramp: skinOf(eq) }, ...h.L], detail: h.D };
  }

  // ---------- 身體 ----------
  // 背的輪廓：寬肩、往腰收窄的倒三角。pad 是外層比裡層多出來的厚度
  const back = (pad = 0, top = -156, bot = -66) => vol(P([[-28 - pad, top + 5], [-20 - pad, top - 4], [20 + pad, top - 4], [28 + pad, top + 5], [17 + pad, bot], [-17 - pad, bot]]), 0, (top + bot) / 2, 32 + pad, (bot - top) / 2 + 14);
  // 腰下的甲裙（fauld）：一圈一圈往外擴的鐵片
  const fauld = (L, ramp, n = 3) => { for (let k = n - 1; k >= 0; k--) { const y = -78 + k * 7; L.push({ shape: vol(P([[-23 - k * 2, y], [23 + k * 2, y], [25 + k * 2, y + 8], [-25 - k * 2, y + 8]]), 0, y + 4, 30, 8), ramp, bias: -0.08 }); } };
  const TORSO = {
    haubergeon: (L, D) => L.push({ shape: back(2, -158, -56), ...MAIL }),
    hauberk: (L, D) => L.push({ shape: back(2, -158, -40), ...MAIL }),
    // 板甲衣：布面底下鉚著一片片直的鐵板，背後看得到一排排大鉚釘
    coatofplates: (L, D) => { L.push({ shape: back(2), ramp: R.boiled }); D.push(d => { for (let x = -24; x <= 24; x += 12) { d.line(x, -150, x * 0.7, -72, '#1e0f08'); for (let y = -144; y < -76; y += 12) d.set(x * (1 - (y + 150) / 260) + 5, y, BRASS); } }); },
    // 布面甲：絲絨外層，密密麻麻的鍍金小鉚釘排成三角形
    brigandine: (L, D) => { L.push({ shape: back(2), ramp: R.velvet }); D.push(d => { for (let y = -150; y < -72; y += 6) for (let x = -30; x <= 30; x += 6) if (Math.abs(x) < 34 - (y + 150) * 0.16) d.set(x + ((y / 6) % 2 ? 3 : 0), y, BRASS); }); },
    // 球形胸甲時代的背板：圓滾滾的白鐵
    globose: (L, D) => { L.push({ shape: back(1, -156, -78), ramp: R.steel, bias: -0.06 }); fauld(L, R.steel, 2); D.push(d => { d.line(-22, -150, -16, -90, SHINE); hline(d, -80, -24, 24); }); },
    // 米蘭式：光滑的背板，腰下三段甲裙，肩上兩條皮帶
    milanese: (L, D) => { L.push({ shape: back(1, -156, -78), ramp: R.steel, bias: -0.12 }); fauld(L, R.steel, 3); L.push({ shape: P([[-26, -160], [-16, -160], [-12, -132], [-18, -132]]), ramp: R.leather }, { shape: P([[18, -160], [26, -160], [20, -132], [14, -132]]), ramp: R.leather });
      D.push(d => { d.line(0, -152, 0, -82, SHINE); rivets(d, [[-17, -134], [17, -134]], BRASS); }); },
    // 哥德式：放射狀的凹槽，邊緣有尖拱飾邊
    gothic: (L, D) => { L.push({ shape: back(1, -156, -78), ramp: R.steel, pattern: pat.flute, bias: -0.12 }); fauld(L, R.steel, 3); D.push(d => { for (let x = -18; x <= 18; x += 6) d.line(x * 0.4, -150, x, -84, SHINE); for (let x = -22; x <= 22; x += 4) d.set(x, -82 + Math.abs(Math.sin(x)) * 2, BRASS); }); },
    // 馬克西米連式：整片密密的平行凹槽
    maximilian: (L, D) => { L.push({ shape: back(1, -156, -78), ramp: R.steel, pattern: pat.fluteDense, bias: -0.12 }); fauld(L, R.steel, 3); D.push(d => hline(d, -80, -24, 24)); },
    // 量產的黑甲：粗糙、鍛造痕跡沒有打磨，鉚釘外露
    munition: (L, D) => { L.push({ shape: back(1, -156, -78), ramp: R.black }); fauld(L, R.black, 2); D.push(d => { rivets(d, [[-26, -150], [26, -150], [-20, -84], [20, -84], [0, -84]], '#666d76'); for (const [x, y] of [[-10, -130], [8, -112], [-4, -98]]) d.set(x, y, '#262a30'); }); },
  };
  // 外衣：套在最外面
  const COAT = {
    // 罩袍：無袖的長袍，下襬到膝蓋
    surcoat: (L, D) => L.push({ shape: vol(P([[-29, -158], [29, -158], [20, -76], [28, -36], [-28, -36], [-20, -76]]), 0, -104, 38, 74), ramp: R.red, pattern: pat.folds }),
    // 聖殿騎士的白斗篷：比罩袍寬，從肩膀垂下，背後一個大紅十字
    templar: (L, D) => { L.push({ shape: vol(P([[-34, -158], [34, -158], [40, -34], [-40, -34]]), 0, -100, 44, 78), ramp: R.white, pattern: pat.folds });
      D.push(d => { for (let y = -148; y <= -70; y++) for (let x = -3; x <= 3; x++) d.force(x, y, '#9a1a12'); for (let x = -20; x <= 20; x++) for (let y = -128; y <= -122; y++) d.force(x, y, '#9a1a12'); }); },
    // 緊身罩衣：合身、短，橫向絎縫，金色紋章
    jupon: (L, D) => { L.push({ shape: back(3, -158, -56), ramp: R.blue, pattern: (i, j) => (j % 4 === 0 ? -1 : 0) });
      D.push(d => { for (const [x, y] of [[-14, -136], [14, -136], [0, -110], [-14, -86], [14, -86]]) { d.force(x, y, BRASS); d.force(x + 2, y, BRASS); d.force(x, y + 2, BRASS); d.force(x + 2, y + 2, '#a8883a'); } }); },
    // 紋章披衣：前後兩片布，四分成紅與金
    tabard: (L, D) => { L.push({ shape: vol(P([[-28, -158], [28, -158], [27, -50], [-27, -50]]), 0, -104, 35, 64), ramp: R.red, pattern: pat.folds });
      D.push(d => { for (let y = -156; y < -52; y++) for (let x = -27; x <= 27; x++) if (x && (y < -104) === (x > 0)) d.set(x, y, '#b88a34'); }); },
  };
  function torsoSpec(eq) {
    // 下半身：兩條腿從腰下伸到地面（腿甲看材質：鎖子腿、板甲腿、布褲）
    const LEG = METAL[eq.legs] ? { ramp: METAL[eq.legs], bias: -0.06 } : eq.legs === 'chausses' ? MAIL : { ramp: R.leather, pattern: pat.folds };
    const L = [-1, 1].map(s => ({ shape: vol(C(13 * s, -70, 17 * s, -4, 11, 9.5), 15 * s, -38, 12, 36), ...LEG })), D = [];
    L.push({ shape: back(0), ...under(eq) });
    D.push(d => { for (const s of [-1, 1]) { d.line(15 * s, -34, 16 * s, -30, INK); d.line(9 * s, -30, 22 * s, -28, INK); } }); // 膝蓋
    if (TORSO[eq.torso]) TORSO[eq.torso](L, D);
    if (eq.legs === 'tassets' || ['earlyplate', 'milanese', 'gothic', 'maximilian'].includes(eq.legs)) { // 腿裙：從腰下垂到大腿
      const M = METAL[eq.legs] || R.steel;
      for (const s of [-1, 1]) L.push({ shape: vol(P([[4 * s, -64], [26 * s, -64], [28 * s, -40], [8 * s, -40]]), 16 * s, -52, 14, 14), ramp: M });
      D.push(d => { for (const s of [-1, 1]) for (const y of [-58, -50]) d.line(6 * s, y, 27 * s, y, INK); });
    }
    if (COAT[eq.coat]) COAT[eq.coat](L, D);
    L.push({ shape: P([[-25, -76], [25, -76], [26, -68], [-26, -68]]), ramp: R.leather }); // 腰帶
    D.push(d => d.set(0, -72, BRASS));
    return { px: 1, box: [-54, -172, 54, 2], layers: L, detail: d => D.forEach(f => f(d)) };
  }

  // ---------- 手臂 ----------
  // s = 1 右手（畫面右邊、拿武器），-1 左手（拿盾）
  function armSpec(eq, s) {
    const A = eq.arms || 'none', T = eq.torso || 'none', L = [], D = [];
    const sh = [26 * s, -150], el = s > 0 ? [38, -122] : [-36, -120], hd = s > 0 ? [29, -114] : [-24, -113]; // 從背後看：手肘在身側，前臂往前伸、被透視縮短，手收在身前偏內
    const sleeve = T === 'hauberk' ? MAIL : T === 'haubergeon' ? null : under(eq);
    const up = (mat, r1 = 8.5, r2 = 7.5) => L.push({ shape: C(sh[0], sh[1], el[0], el[1], r1, r2), ...mat });
    const fore = (mat, r1 = 7.5, r2 = 7) => L.push({ shape: C(el[0], el[1], hd[0], hd[1], r1, r2), ...mat });
    // 盾：從背後看是內側。左手穿過握帶，所以先畫盾，再畫手
    const SH = eq.shield;
    if (s < 0 && SH && SH !== 'none') {
      const cx = hd[0] - 4, cy = hd[1] - 14;
      const shape = {
        buckler: E(hd[0] - 2, hd[1], 11, 11),
        round: E(cx - 4, cy, 32, 32),
        kite: P([[cx - 26, cy - 46], [cx + 22, cy - 46], [cx + 24, cy - 10], [cx - 2, cy + 56], [cx - 28, cy - 10]]),
        heater: P([[cx - 28, cy - 36], [cx + 24, cy - 36], [cx + 22, cy + 6], [cx - 2, cy + 40], [cx - 26, cy + 6]]),
        pavise: P([[cx - 36, cy - 60], [cx + 28, cy - 60], [cx + 30, cy + 60], [cx - 38, cy + 60]]),
      }[SH];
      if (shape) {
        L.push({ shape: vol(shape, cx - 4, cy, SH === 'pavise' ? 46 : 40, SH === 'pavise' ? 76 : 60), ramp: SH === 'buckler' ? R.iron : R.wood, pattern: SH === 'buckler' ? null : pat.planks, bias: -0.08 });
        D.push(d => { // 握帶（enarmes）與掛帶（guige）
          d.line(hd[0] - 14, hd[1] - 4, hd[0] + 8, hd[1] - 4, '#22150c'); d.line(el[0] - 10, el[1], el[0] + 10, el[1], '#22150c');
          if (SH !== 'buckler') { d.line(cx - 20, cy - 30, cx + 14, cy - 34, '#382314'); rivets(d, [[cx - 20, cy - 30], [cx + 14, cy - 34]], '#9a9083'); }
        });
      }
    }
    if (PLATE_ARMS.includes(A)) {
      const M = METAL[A], flu = A === 'gothic' ? pat.flute : A === 'maximilian' ? pat.fluteDense : null;
      if (sleeve) up(sleeve, 9, 7.5);
      up({ ramp: M, pattern: flu, bias: -0.08 }, 9, 7.5); fore({ ramp: M, pattern: flu, bias: -0.08 }, 7.5, 7);
      // 肩甲：米蘭式左右不對稱（左大），馬克西米連式和哥德式有很多片
      const big = A === 'milanese' ? (s < 0 ? 19 : 15) : A === 'maximilian' ? 17 : A === 'gothic' ? 15 : A === 'munition' ? 14 : 11;
      L.push({ shape: vol(E(sh[0] + 3 * s, sh[1] + 2, big, big * 0.8), sh[0] + 3 * s, sh[1] + 2, big, big * 0.8), ramp: M, pattern: flu });
      // 護肘：哥德式是尖的扇形
      L.push({ shape: A === 'gothic' ? P([[el[0] - 9 * s, el[1] - 6], [el[0] + 2 * s, el[1] - 10], [el[0] + 12 * s, el[1] + 4], [el[0], el[1] + 8]]) : E(el[0], el[1], 8, 7), ramp: M, bias: 0.08 });
      D.push(d => { for (let k = 1; k <= (A === 'maximilian' || A === 'gothic' ? 3 : 2); k++) d.line(sh[0] - big * 0.8 * s, sh[1] + 2 + k * 4, sh[0] + big * s, sh[1] + 4 + k * 4, INK); d.line(sh[0] - 4 * s, sh[1] - 6, sh[0] + 6 * s, sh[1] - 8, SHINE); });
    } else if (A === 'splinted') {
      // 條甲：皮革上鉚著一條條鐵片
      up(sleeve || under(eq)); fore({ ramp: R.dsteel, pattern: pat.strips }, 8.5, 7.5); up({ ramp: R.dsteel, pattern: pat.strips }, 9.5, 8);
      L.push({ shape: E(el[0], el[1], 7, 6), ramp: R.dsteel, bias: 0.06 });
      D.push(d => { d.line(el[0] - 6, el[1] + 10, el[0] + 6, el[1] + 10, '#22150c'); });
    } else if (A === 'leather') {
      // 熟皮護臂：只護住前臂，上臂還是內襯的袖子
      up(sleeve || under(eq)); fore({ ramp: R.boiled }, 8.5, 7.5);
      D.push(d => { for (const t of [0.3, 0.7]) { const x = el[0] + (hd[0] - el[0]) * t, y = el[1] + (hd[1] - el[1]) * t; d.line(x - 7, y, x + 7, y, '#0c0604'); d.set(x + 5 * s, y, BRASS); } });
    } else {
      up(sleeve || under(eq)); fore(sleeve || under(eq));
    }
    if (T === 'haubergeon' && !PLATE_ARMS.includes(A)) L.push({ shape: C(sh[0], sh[1], (sh[0] + el[0]) / 2, (sh[1] + el[1]) / 2, 10.5, 9.5), ...MAIL }); // 短袖鎖甲
    if (eq.coat === 'tabard') L.push({ shape: vol(P([[sh[0] - 8 * s, sh[1] - 8], [sh[0] + 12 * s, sh[1] - 6], [sh[0] + 16 * s, sh[1] + 22], [sh[0] - 4 * s, sh[1] + 24]]), sh[0], sh[1] + 8, 14, 18), ramp: R.red }); // 披衣的袖片
    // 手：板甲是鐵手套，其他是皮手套；什麼都沒穿就是手
    const hand = PLATE_ARMS.includes(A) ? { ramp: METAL[A] } : (A === 'none' && eq.under === 'none' ? { ramp: skinOf(eq) } : { ramp: R.leather });
    L.push({ shape: E(hd[0], hd[1], 7.5, 7.5), ...hand });
    if (PLATE_ARMS.includes(A)) L.push({ shape: E(hd[0] - 1 * s, hd[1] - 7, 7, 4), ...hand, bias: 0.05 }); // 手套的袖口
    const big = SH === 'pavise' ? 50 : SH === 'kite' ? 40 : 34;
    return { px: 1, box: s > 0 ? [16, -172, 76, -84] : [-46 - big * 1.2, -172, -16, -24], layers: L, detail: d => D.forEach(f => f(d)) };
  }

  // ---------- 組起來 ----------
  const cache = {};
  const img = (k, spec) => cache[k] ||= render(spec);
  const key = eq => [eq.head, eq.under, eq.torso, eq.coat, eq.arms, eq.legs, eq.shield, eq._skin].join();
  return function knight(eq) {
    const k = key(eq), wk = eq.weapon || 'longsword', twoH = WEAPONS[wk] && WEAPONS[wk].hands === 2;
    const w = `<g transform="translate(29 -114) rotate(${twoH ? 24 : 16}) scale(1.15) translate(0 -8)">${PIX.weapon(wk, true)}<circle class="hilt" cx="0" cy="0" r=".1" fill="none"/><circle class="tip" cx="0" cy="-80" r=".1" fill="none"/></g>`;
    const part = (id, spec) => { const s = img(id + k, spec); return { svg: s, px: () => s }; };
    const aR = img('armR' + k, armSpec(eq, 1)), aL = img('armL' + k, armSpec(eq, -1));
    return {
      pixel: true, back: true,
      order: ['armL', 'torso', 'head', 'armR'],
      parts: {
        armL: { pivot: [-26, -150], droop: 25, lay: [-40, 90], svg: aL, px: () => aL },
        torso: part('torso', torsoSpec(eq)),
        head: { pivot: [0, -162], droop: 0, lay: [40, 90], ...part('head', headSpec(eq)) },
        armR: { pivot: [26, -150], droop: 40, lay: [40, -90], svg: w + aR, px: () => w + aR },
      },
    };
  };
})();
