// 原畫座標 1774 × 887。切片保留原點，關節變換從軀幹向外傳遞。
function duelStage(canvas, worn, speed, mode) {
  const ctx = canvas.getContext('2d');
  const chapter=mode==='chapter';
  const ink=mode==='ink'||mode==='front';
  const camera=document.getElementById('camera');
  const procedural = ink || mode==='mesh';
  if(procedural){ canvas.width=1134;canvas.height=621; }
  let model, health=1, fpsStart=0, frames=0;
  const images = procedural ? [] : ['duel','padded','rig','liner',...(chapter?['cantor','ossuary']:[])].map(name => {
    const img = new Image();
    img.src = 'art/' + name + '.png';
    return img;
  });
  const ready = Promise.all(images.map(img => img.decode()));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const layers = new Map();
  function paint(i, shape) {
    // 裁片只光柵化一次，之後每幀只搬移關節附近的像素。
    const key = i + shape;
    if (!layers.has(key)) {
      const path = document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d',shape);
      const svg = document.createElementNS(path.namespaceURI,'svg');
      svg.style.cssText = 'position:absolute;visibility:hidden;width:0;height:0';
      svg.append(path);
      document.body.append(svg);
      const box = path.getBBox();
      svg.remove();
      const x = Math.floor(box.x), y = Math.floor(box.y);
      const tile = document.createElement('canvas');
      tile.width = Math.ceil(box.width)+2;
      tile.height = Math.ceil(box.height)+2;
      const c = tile.getContext('2d');
      c.translate(-x,-y);
      c.clip(new Path2D(shape));
      c.drawImage(images[i],0,0,1774,887);
      layers.set(key,{tile,x,y});
    }
    const {tile,x,y} = layers.get(key);
    ctx.drawImage(tile,x,y);
  }
  function pivot(x,y,degrees) {
    ctx.translate(x,y);
    ctx.rotate(degrees * Math.PI / 180);
    ctx.translate(-x,-y);
  }
  function oval(x,y,w,h,color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x,y,w,h,0,0,Math.PI*2);
    ctx.fill();
  }
  const clamp = t => Math.max(0, Math.min(1,t));
  const ease = t => (1-Math.cos(Math.PI*clamp(t)))/2;
  const points = {head:[1130,156],torso:[1430,207],armL:[1490,299],armR:[1120,367],legR:[1230,590],legL:[1595,554]};
  const cuts = {
    armR:'M1260 249 L1190 274 1150 349 1020 325 954 339 923 282 837 290 830 498 967 520 1050 464 1045 399 1185 428 1265 310Z',
    armL:'M1300 151 Q1350 47 1445 124 L1504 245 1570 306 1556 351 1390 437 1341 480 1303 553 1284 603 1286 553 1301 510 1246 580 1221 638 1224 577 1256 526 1211 546 1165 621 1140 601 1147 531 1193 499 1178 487 1105 550 1104 445 1220 449 1276 470 1340 433 1468 313 1390 237 1319 219Z',
    legR:'M940 887V480L1290 400 1400 421 1410 550 1300 624 1180 887Z',
    legL:'M1558 398L1656 382 1674 522 1774 634V887H1525L1551 626 1580 590 1547 535Z',
    head:'M995 0H1310L1250 108 1193 214 1270 409H995Z'
  };
  const missing = new Set(), marks = [], fallen = [], drops = [];
  if(ink)camera.addEventListener('change',()=>{drops.length=0;});
  let dead = '', lowered = 0, collapse = 0, clock = 0, current, last = 0, flash = 0;
  function knight(wind, strike, lunge, recoil, dodge, guard, aim, breath) {
    const skin = worn.body ? 0 : 1;
    ctx.save();
    ctx.translate(165 + (390 + aim*.6)*lunge - 105*recoil - 150*dodge,207);
    if (dead === 'p') { ctx.translate(240*collapse,145*collapse); pivot(315,490,-86*collapse); }
    paint(worn.legs ? 2 : 3,'M0 283L180 300 250 366 430 399 790 405V890H0Z');
    // 身體從腰部向前傾，披風接縫藏在腰帶下面。
    ctx.translate(0,wind*30);
    pivot(322,389, -10*wind + 12*lunge - 9*recoil - 9*dodge + breath);
    paint(skin+2,'M0 102H284L420 164H560V420L430 415 250 380H0Z');
    paint(worn.head ? 2 : 3,'M0 0H530V172H415L280 110H0Z');
    // 遠側手臂以肩、握點為約束，補上兩手間的連接。
    const lift = -28*wind - 20*lunge - 19*guard;
    const elbow = 21*wind + (10+aim*.27)*strike;
    const wrist = -13*wind + (52+aim*.73)*strike - 21*guard;
    const grip = new DOMMatrix().translate(296,193).rotate(lift).translate(-296,-193)
      .translate(329,316).rotate(elbow).translate(-329,-316)
      .translate(465,384).rotate(wrist).translate(-465,-384).transformPoint({x:496,y:360});
    ctx.save();
    ctx.translate(410,220);
    ctx.rotate(Math.atan2(grip.y-220,grip.x-410)-1.04);
    ctx.scale(1,Math.hypot(grip.x-410,grip.y-220)/164);
    ctx.translate(-410,-220);
    paint(skin,'M387 209L433 193 442 313 501 348 476 388 383 331Z');
    ctx.restore();
    ctx.save();
    pivot(296,193,lift);
    paint(skin,'M206 176L239 140 325 142 349 178 338 256 390 323 334 372 274 333 217 238Z');
    pivot(329,316,elbow);
    paint(skin,'M268 289L326 258 398 334 428 356 487 366 489 412 441 427 335 369 281 340Z');
    pivot(465,384,wrist);
    paint(skin,'M408 408L437 361 472 368 478 334 446 305 466 276 510 309 784 0H822V60L563 335 607 387 558 395 526 372 503 417 473 426 456 460 408 468Z');
    // 刀光跟隨劍尖的圓弧，在回收前淡去。
    if (strike > .02 && lunge > .35 && !reduced.matches) {
      const a = -.83;
      ctx.beginPath();
      ctx.arc(465,384,490,a-1.28*strike,a);
      ctx.arc(465,384,464,a,a-1.28*strike,true);
      const g = ctx.createLinearGradient(125,-22,802,28);
      g.addColorStop(0,'#ffd09500'); g.addColorStop(1,'#fff5cbdb');
      ctx.fillStyle=g; ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  function wound(x,y,r) {
    ctx.save();
    pivot(x,y,-29);
    oval(x,y,r,r*.42,'#390608');
    oval(x,y,r*.78,r*.27,'#971817');
    oval(x+4,y-4,r*.56,r*.19,'#410208');
    ctx.restore();
    for(let j=-1;j<=1;j++) {
      ctx.fillStyle='#6b0810';
      const a=x+j*r*.5, b=y-j*r*.24;
      ctx.beginPath();ctx.moveTo(a-5,b);ctx.lineTo(a+6,b);
      ctx.lineTo(a+2,b+r*(j===0?1.7:.84));ctx.fill();
    }
  }
  function ghoul(wind,strike,lunge,recoil,dodge,breath,limb) {
    ctx.save();
    ctx.translate(160 - (limb==="armR"?355:555)*lunge + recoil*90 + dodge*115,207+lowered);
    if (dead === 'e') {
      ctx.translate(-90*collapse,(373-lowered)*collapse);
      pivot(1390,382,-32*collapse);
    }
    // 腿、腰布與軀幹分層。缺腿時骨盆下沉，餘腿從髖部彎折。
    for (const id of ['legR','legL']) {
      if (missing.has(id)) continue;
      ctx.save();
      pivot(id==='legR'?1390:1600,440,(id==='legR'?1:-1)*lowered*.26);
      paint(2,cuts[id]);
      ctx.restore();
    }
    paint(2,'M1390 318H1774V603L1670 518 1656 382 1558 398 1547 535 1580 590 1551 626 1525 880H1272L1300 624 1410 550 1400 421 1300 406Z');
    pivot(1490,372,breath + 8*wind - 11*lunge + 10*recoil - lowered*.024);
    function claw(id,x,y,dir) {
      if(missing.has(id)) return;
      ctx.save();
      const use = limb===id;
      pivot(x,y,(id==="armL" ? lowered*.047 : lowered*.019) + breath*1.5 + (use ? 37*wind + dir*strike : -lunge*8));
      paint(0,cuts[id]);
      ctx.restore();
    }
    claw('armR',1230,283,-14);
    paint(2,'M1307 0H1730V345L1410 395 1250 327 1193 214 1250 108Z');
    if(!missing.has('head')) {
      ctx.save();
      pivot(1240,148,breath*1.6+(limb==='head'?wind*20-strike*12:0));
      paint(2,cuts.head);
      ctx.restore();
    }
    claw('armL',1364,166,-18);
    if (mode==='hp'||chapter) {
      for(let i=0;i<3;i++) if (health <= .75-i*.25) {
        const [x,y]=[[1400,165],[1120,113],[1460,265]][i];
        wound(x,y,26+i*5);
        for(let k=0;k<6;k++) oval(x+k*6,y+15+k*5,3,12+k*6,'#750608bf');
      }
    }
    for(const id of missing) {
      const at = {armL:[1360,164],armR:[1240,268],legL:[1605,400],legR:[1384,447],head:[1240,152]}[id];
      if(at) wound(...at,38);
    }
    for(const id of marks) if(!missing.has(id)) wound(...points[id],16);
    ctx.restore();
  }
  function impact(move) {
    const {result,part,who,crit,n,sever,power} = move;
    if(move.health!=null) health=move.health;
    const enemy = who === 'p';
    const [px,py] = points[part] || points.torso;
    const anchors={head:[1245,390],torso:[1400,401],armL:[1435,522],armR:[1170,577],legL:[1600,769],legR:[1350,751]};
    const [ax,ay] = procedural ? (anchors[part]||anchors.torso) : [px+160,py+207];
    const angle=mode==='mesh'?Number(document.getElementById('angle').value)*Math.PI/180:0;
    const x=move.contact?.[0] ?? 1050+((enemy?ax:570)-1050)*Math.cos(angle);
    const y=move.contact?.[1] ?? (enemy ? Math.min(990,ay+lowered*.87) : 515);
    const blocked = result==='block', hit = result==='hit';
    if (hit || blocked) {
      flash = crit || sever ? 20 : power ? 12 : 6;
      if(blocked) SFX.clang();
      else {
        if(enemy && move.slash!==false) SFX.cut(power,crit,sever);
        else if(sever) SFX.sever();
        else { SFX.flesh(power); if(crit) SFX.crack(); }
        SFX.scream(enemy?'e':'p',enemy ? .115 : 0);
        if(mode!=='hp' && enemy && !move.preview && !marks.includes(part)) marks.push(part);
      }
      for(let i=0;i<(reduced.matches?0:sever?135:crit?89:44);i++) {
        const v = Math.random()*(sever?1.66:1.15);
        drops.push({x,y,floor:ink && enemy ? model.floor() : 1060,vx:(Math.random()-.4)*v*(enemy?1:-1),vy:-Math.random()*v,
          r:2+Math.random()*(blocked?3:8), spark:blocked, start:clock});
      }
    } else if(result==='dodge') SFX.dodge();
    if(sever && enemy && !missing.has(part)) {
      missing.add(part);
      fallen.push({part,start:clock,x,y,local:ink?model.ground(x,y):null});
    }
    move.label = blocked?'格擋':result==='dodge'?'閃避':hit?(crit?'暴擊 ':'')+(n?'−'+n:'命中'):'';
    move.x=x; move.y=y;
  }

  function frame(now) {
    if(procedural && !model) {
      try { model=duelModel(ctx,worn,mode==='mesh',mode==='front'); }
      catch(error) {
        document.getElementById('loading').textContent='無法啟動立體顯示，請確認 WebGL 可用，或切換至方案二。';
        document.querySelector('article').inert=true;
        console.warn(error);return;
      }
    }
    frames++;
    if(now-fpsStart>=1000){
      document.getElementById('fps').textContent=Math.round(1000*frames/(now-fpsStart))+' FPS';
      frames=0;fpsStart=now;
    }
    const delta = Math.min(60,now-last)*speed();
    let dt = current?.freeze > 0 ? 0 : delta;
    // 即使幀率低也必須畫出接觸那一幀。
    if(ink && current && !current.impacted){
      const remaining=current.start+current.duration*.49-clock;
      dt=Math.min(dt,Math.max(0,remaining));
      if(!current.contact)current.contact=model.contact(current);
    }
    if (current?.freeze > 0) current.freeze-=delta;
    last=now; clock+=dt;
    const m = current;
    const t = m ? (clock-m.start)/m.duration : 0;

    // 慢放時仍讓破空聲的峰值緊貼接觸幀。
    const lead=m ? (.49-t)*m.duration/speed()/1000 : 0;
    if(m && !m.swung && t>=.3 && (m.who!=='p'||lead<=(m.power ? .21 : .15))) {
      m.swung=true;
      if(m.swing && m.who==='p' && m.slash!==false) SFX.blade(m.power,lead);
      else if(m.swing) SFX.swing(m.power);
    }
    if(m && !m.impacted && t>=.489999) {
      m.impacted=true;
      impact(m);
      if (m.result==='hit') m.freeze = m.power || m.sever ? (ink?112:92) : 47;
      if(m.death) { dead=m.death; SFX.thud(); }
    }
    if (ink && m?.freeze>0) dt=0;
    const legs = Number(missing.has('legL'))+Number(missing.has('legR'));
    const floor = [0,167,449][legs];
    lowered += (floor-lowered)*Math.min(1,dt/100);
    collapse = dead ? Math.min(1, collapse+dt/380) : 0;
    const back=1-ease((t-.65)/.34);
    const wind=ease(t/.3)*(1-ease((t-.3)/.18))*(m?.power?1:.67);
    const lunge=ease((t-.27)/.21)*back;
    const strike=ink?ease((t-.32)/.17)*ease((.94-t)/.30):ease((t-.35)/.19)*back;
    const recoil=ink?ease((t-.49)/.085)*ease((.94-t)/.355):ease((t-.5)/.11)*back;
    const breath=reduced.matches?0:Math.sin(clock*.0027);
    const args = who => {
      const acting=m?.who===who && m.swing;
      const outcome=m && m.who!==who ? m.result : '';
      return [acting?wind:0,acting?strike:0,acting?lunge:0,outcome==='hit'?recoil:0,outcome==='dodge'?lunge:0];
    };
    ctx.setTransform(canvas.width/2100,0,0,canvas.height/1150,0,0);
    ctx.clearRect(0,0,2100,1150);
    if (!canvas.dataset.ready) canvas.dataset.ready="true";
    flash *= Math.exp(-dt/75);
    if(!reduced.matches)ctx.translate(flash*Math.sin(clock*.09),flash*Math.cos(clock*.11));
    if(chapter){
      const [wind,strike,advance,hurt]=args('e');
      const fade=dead==='e'?1-collapse:1;
      if(!worn.camp && worn.room===2){
        ctx.save();
        ctx.globalAlpha=fade;
        const zoom=1.045+.19*advance+.005*breath+.018*hurt;
        ctx.translate(1310-144*advance+38*hurt,735+42*strike);
        ctx.scale(zoom,zoom);
        ctx.drawImage(images[5],-1310,-735,2100,1150);
        ctx.restore();
      }
      if(!worn.camp && worn.room===1){
        ctx.save();
        ctx.globalAlpha=fade;
        ctx.translate(1440-490*advance+83*hurt+51*wind,1020+5*breath);
        ctx.rotate(.06*wind-.21*strike+.12*hurt);
        oval(0,0,330,42,'#000a');
        ctx.drawImage(images[4],-426,-996,830,996);
        ctx.restore();
      }
    }else if(!ink || camera.value==='side'){
      oval(530,1047,395,43,'#0009'); oval(1530,1047,396,43,'#0009');
    }
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,2100,1084);ctx.clip();
    const drawPlayer=()=>knight(...args('p'),m?.result==='block'&&m.who==='e'?lunge:0,
      ({head:-25,legL:18,legR:23,armR:-3,armL:-6}[m?.part]??-15)+lowered*.061,breath);
    const drawEnemy=()=>ghoul(...args('e'),breath*1.35,m?.limb);
    if(chapter){
      if(!worn.camp && worn.room===0)drawEnemy();
      const step=args('p')[2];
      ctx.save();
      ctx.translate(106+380*step,303-145*step);
      ctx.scale(.72,.72);
      oval(530+390*step,1047,395,43,'#0009');
      drawPlayer();
      ctx.restore();
    }else if(model) model({clock,t,m,breath,dead,collapse,lowered,missing,marks,fallen,args,lunge});
    else if(m?.who==='p'){drawEnemy();drawPlayer();}else{drawPlayer();drawEnemy();}
    ctx.restore();
    if (m?.swing && m.who==='e' && m.limb!=='head' && t>.35 && t<.62 && !reduced.matches) {
      ctx.save();
      if(chapter)ctx.translate(-322,176);
      if(ink && m.contact){
        ctx.translate(...m.contact);
        if(camera.value!=='side')ctx.scale(.65,.65);
        ctx.translate(-800,-492);
      }
      ctx.globalAlpha = Math.sin((t-.35)/.27*Math.PI);
      for(let i=0;i<3;i++) {
        ctx.beginPath();
        ctx.moveTo(1150+i*42,280+i*20);
        ctx.quadraticCurveTo(720,400,570+i*66,700+i*18);
        ctx.quadraticCurveTo(780,400,1150+i*42,280+i*20);
        ctx.fillStyle='#ecdab688';ctx.fill();
      }
      ctx.restore();
    }
    if(!model) for(const item of fallen) {
      const {part,x,y,start}=item;
      const u=clamp((clock-start)/500);
      const [cx,cy]=points[part];
      ctx.save();
      ctx.translate(x-140*u,y+(1010-y)*u*u);
      ctx.rotate(u*(part.startsWith('leg')?1.45:2.7));
      ctx.scale(1-.44*u,1-.56*u);
      ctx.translate(-cx,-cy);
      paint(part.startsWith('arm')?0:2,cuts[part]);
      ctx.restore();
    }
    for(let i=drops.length-1;i>=0;i--) {
      const d=drops[i], age=clock-d.start;
      if(age> (d.spark?360:7500)){drops.splice(i,1);continue;}
      if(d.y<d.floor){d.x+=d.vx*dt;d.y+=d.vy*dt;d.vy+=dt*.0027;}
      const floorHit=d.y>=d.floor;
      if(ink && !floorHit){
        ctx.beginPath();
        ctx.moveTo(d.x,d.y);
        ctx.lineTo(d.x-d.vx*23,d.y-d.vy*23);
        ctx.lineWidth=d.r*.87;
        ctx.strokeStyle=d.spark?'#ffbc45':i%3?'#74090b':'#eb331d';
        ctx.stroke();
      }
      oval(d.x,floorHit?d.floor-10+d.r*3:d.y,d.r*(floorHit?2.4:1),d.r*(floorHit?.53:1.45),
        d.spark?'#ffda78':floorHit?'#670609bf':i%3?'#880909':'#ce2014');
    }
    if(m?.label && t<.98) {
      ctx.font='bold 64px serif';ctx.textAlign='center';ctx.lineWidth=9;
      ctx.strokeStyle='#1a0909';ctx.fillStyle=m.crit?'#ffbd4a':'#fff1d4';
      const y=Math.max(180,m.y-(ink?106:35)-200*(t-.49));
      ctx.strokeText(m.label,m.x,y);ctx.fillText(m.label,m.x,y);
    }
    if(m && t>=1) {current=null;m.done();}
    requestAnimationFrame(frame);
  }
  ready.then(()=>{if(mode!=='mesh') requestAnimationFrame(frame);}).catch(()=>{
    document.getElementById('loading').textContent='素材載入失敗，請解壓縮完整的 art 資料夾。';
  });
  return {
    ready,
    pick(event,ids){
      const rect=canvas.getBoundingClientRect();
      return model?.pick((event.clientX-rect.left)*2100/rect.width,
        (event.clientY-rect.top)*1150/rect.height,ids);
    },
    start3D(){requestAnimationFrame(frame);},
    setHealth(value){health=value;},
    clear() {
      current?.done(); current=null; health=1; dead=''; lowered=collapse=flash=0;
      missing.clear(); marks.length=fallen.length=drops.length=0;
    },
    play(move) {
      return new Promise(done=>{
        if(chapter)move.contact=move.who==='p'?[1360,495]:[480,679];
        current={...move,start:clock,duration:(ink||chapter)?(move.power?1110:move.swing?760:580):(move.power?1310:move.swing?960:700),done};
      });
    }
  };
}
