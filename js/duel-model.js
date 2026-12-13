// 試煉二、三、五共用骨架，單位為畫布座標，z 正值朝鏡頭。
function duelModel(ctx, worn, solid, front=false) {
  const palette = {
    steel:['#110f14','#433c3c','#ede4d1','#22232c','#777f87'],
    gold:['#442210','#b87b35','#fff1ad','#74401c','#dba85e'],
    black:['#06060a','#16141a','#49414a','#0e0d11','#26262a'],
    red:['#200307','#7a1016','#d52d20','#50040b','#991018'],
    skin:['#21161b','#76594c','#d8b992','#4c3532','#ac8068'],
    hide:['#16151a','#56514c','#bbb99f','#302c30','#88806f'],
    bone:['#37261c','#a5845d','#fff1bb','#69452d','#d1be91'],
    cloth:['#1b100e','#51352a','#97694b','#34221c','#674938'],
    wound:['#210205','#88070a','#fc4932','#520305','#b70a12'],
    fire:['#ff6313','#ffb12c','#fffddd','#ff7722','#ffde85']
  };
  const add=([x,y,z],a,b,c=0)=>[x+a,y+b,z+c];
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const set=new Map();
  let scene,camera,renderer,axis,q,v,light;
  if(solid) {
    const T=THREE;
    renderer=new T.WebGLRenderer({alpha:true,antialias:true});
    renderer.setSize(1008,552,false);
    scene=new T.Scene();
    camera=new T.OrthographicCamera(-1050,1050,575,-575,1,9000);
    scene.add(new T.HemisphereLight(0xffede0,0x614c59,.87));
    function lamp(rgb,x,y,z,power){
      const l=new T.DirectionalLight(rgb,power);
      l.position.set(x,y,z);scene.add(l);return l;
    }
    lamp(0xc7edff,1,2,-2,3.6);
    lamp(0xffe3bd,0,2,2,1.5);
    light=lamp(0xff8833,-2,1,1,2);
    axis=new T.Vector3(0,1,0);q=new T.Quaternion();v=new T.Object3D();
  }
  // 同形零件以 InstancedMesh 合批，避免逐顆鉚釘送出繪圖命令。
  function mesh(a,b,r,s,color,sphere) {
    const ratio=sphere?1:Math.round(s/r*10)/10;
    const key=color+(sphere?'ball':ratio);
    if(!set.has(key)) {
      const g=sphere?new THREE.SphereGeometry(1,12,9):new THREE.CylinderGeometry(ratio,1,1,12);
      const metal=color==='steel'||color==='gold';
      const mat=new THREE.MeshPhongMaterial({color:palette[color][color==='hide'||color==='skin'||color==='cloth'?1:4],flatShading:true,
        specular:metal?0xffebca:0x272329,shininess:metal?30:8,emissive:color==='fire'?0xff6810:0});
      const obj=new THREE.InstancedMesh(g,mat,256);
      obj.frustumCulled=false;obj.count=0;scene.add(obj);set.set(key,obj);
    }
    const obj=set.get(key);
    const [x,y,z]=mix(a,b,.5);
    v.position.set(x-1050,575-y,z);
    const d=new THREE.Vector3(b[0]-a[0],a[1]-b[1],b[2]-a[2]);
    const len=d.length();
    v.quaternion.copy(q.setFromUnitVectors(axis,d.normalize()));
    v.scale.set(r,sphere?len*.5:len,sphere?s:r);
    v.updateMatrix();obj.setMatrixAt(obj.count++,v.matrix);
  }
  let shine=0;
  function ink(color,r){
    const g=ctx.createLinearGradient(-r,0,r,0);
    if (['hide','skin','cloth'].includes(color)) {
      const dark=palette[color];
      [dark[0],dark[1],dark[4],dark[1],dark[0]].forEach((c,i)=>g.addColorStop(i/4,c));
      ctx.fillStyle=g;ctx.strokeStyle='#1a1113';ctx.lineWidth=2;return;
    }
    const stops=[0,.17,.37+shine,.62,1];
    palette[color].forEach((c,i)=>g.addColorStop(stops[i],c));
    ctx.fillStyle=g;ctx.strokeStyle='#0b0809';ctx.lineWidth=2.6;
  }
  function ball(p,w,h,color,depth=w) {
    if(solid) return mesh(add(p,0,-h),add(p,0,h),w,depth,color,true);
    ctx.save();ctx.translate(...p.slice(0,2));ink(color,w);
    ctx.beginPath();ctx.ellipse(0,0,w,h,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();
  }
  function rod(a,b,r,s,color) {
    if(solid) return mesh(a,b,r,s,color,false);
    const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
    ctx.save();ctx.translate(a[0],a[1]);ctx.rotate(Math.atan2(-dx,dy));
    ink(color,Math.max(r,s));
    ctx.beginPath();ctx.moveTo(-r,0);ctx.quadraticCurveTo(0,-r*.45,r,0);
    ctx.lineTo(s,l);ctx.quadraticCurveTo(0,l+s*.45,-s,l);
    ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  }
  function band(a,b,t,r,c='gold'){
    rod(mix(a,b,t),mix(a,b,t+.055),r,r,c);
  }
  // 兩段等長肢體的平面反解，腕、踝位置由動作指定。
  function hinge(a,b,len,side) {
    const h=mix(a,b,.5),dx=b[0]-a[0],dy=b[1]-a[1],l=Math.max(1,Math.hypot(dx,dy));
    const k=side*Math.sqrt(Math.max(0,len*len-l*l/4))/l;
    return add(h,-dy*k,dx*k);
  }
  function plate(a,b,r,color,trim) {
    rod(a,b,r,r*.68,color);
    if(trim){
      band(a,b,.08,r+2);band(a,b,.86,r*.78);
      for(const side of [-1,0,1]){
        const x=side*r*.35;
        rod(add(mix(a,b,.18),x,0,r*.88),add(mix(a,b,.83),x*.5,0,r*.71),3,1,'steel');
      }
    }else for(let i=1;i<5;i++)band(a,b,i*.18,r*(1.03-i*.06),'cloth');
  }
  // 以局部座標繪製輪廓、刻紋及反光；凹面與凸面的亮帶各自變動。
  function detail(p,fn){
    if(solid)return;
    ctx.save();ctx.translate(p[0],p[1]);fn();ctx.restore();
  }
  function shape(d,fill,edge='#100d0f',width=3){
    const path=new Path2D(d);
    ctx.fillStyle=fill;ctx.fill(path);
    if(edge){ctx.lineWidth=width;ctx.strokeStyle=edge;ctx.stroke(path);}
  }
  function grad(w,...colors){
    const g=ctx.createLinearGradient(-w,0,w,-w*.34);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;
  }
  function helm(p){
    detail(p,()=>{
      const glint=grad(93,'#2b2024','#c79664','#483a36','#20202a','#756c65','#ece1b8','#575a60');
      shape('M-92 2 Q-96 -84 -17 -97 Q54 -98 82 -30 L103 4 L82 25 L46 66 L-56 53 L-128 42 L-92 19Z',glint);
      shape('M-27 -91 Q12 -126 70 -38 L38 -70 L-6 -80 L-43 -55Z','#413830');
      shape('M-98 23 Q-7 49 68 -31 L110 5 L13 8 L-3 17 L92 15 L79 72 L33 90 L-44 48 L-117 40Z',glint);
      shape('M-10 10 L97 5 L88 19 L-3 17Z','#06060b');
      shape('M-7 27 L80 72 L53 85 L1 59Z','#25242b');
      for(let j=0;j<6;j++)shape('M'+(j*11+9)+' '+(29+j*4)+'l-5 20 5 4 7 -21Z','#060508','#bb9759',1.4);
      shape('M-99 21 Q-22 40 63 -32 M-119 35 L-45 41','#0000','#ebc580',3);
      ball([-28,4,0],13,13,'gold');ball([-28,4,0],5,5,'black');
    });
  }
  function mantle(p,u,breath){
    detail(p,()=>{
      const end=-388-u*96;
      const color=grad(330,'#130b12','#5b1015','#b12518','#3f080d','#240a0c');
      shape('M46 0 Q-86 -42 -148 147 Q-205 298 '+end+' 386 L-349 378 L-421 490 L-345 448 L-334 539 L-270 475 L-247 571 L-213 465 L-108 554 L-37 306Z',color);
      for(let i=0;i<9;i++){
        const x=-117-i*29-89*u;
        const y=424+Math.sin(i*19+breath*.3)*74;
        shape('M-62 44 Q-157 299 '+x+' '+y+' Q'+(x+50)+' 353 -62 44Z',i%2?'#23081199':'#e34b272e',null);
      }
      shape('M-143 147 Q-177 280 '+end+' 386','#0000','#f79152',3);
    });
  }
  function pauldron(p){
    detail(p,()=>{
      const g=grad(85,'#eebb67','#5f4735','#15121a','#34323a','#898278','#f2e2bd','#51433b');
      shape('M-79 15 Q-93 -70 -13 -79 Q54 -88 81 -11 L84 16 Q20 -3 -24 34 L-70 60Z',g);
      for(let j=-3;j<4;j++){
        const x=j*22;
        shape('M-5 -68 Q'+x+' -46 '+x+' '+(17-j*4)+' L'+(x+5)+' '+(11-j*4)+'Z','#eac99988','#332a27',2);
      }
      shape('M-78 30 Q-24 -1 82 4 L77 17 L45 12 L27 25 L7 16 L-21 32 L-38 24 L-69 53Z',grad(86,'#f4cf80','#664727','#ecc779','#774a2c'));
      for(let j=-2;j<=2;j++)ball([j*29,5-j*6,0],4,4,'gold');
    });
  }
  function face(p,open){
    detail(p,()=>{
      const ash=grad(103,'#d5bda1','#897660','#493934','#20191f','#0b0a10');
      shape('M-85 11 L-96 -6 Q-85 -105 14 -97 L81 -63 L63 6 L36 37 L-5 81 L-83 69Z',ash);
      const gap=79+open;
      shape('M-85 -3 L-116 33 L-57 21 L-18 14 L-41 '+gap+' L-103 '+(gap-5)+' L-90 '+(gap+19)+' L-23 '+(gap+25)+' L20 15 L-32 -26Z','#361216');
      shape('M-107 28 L-42 15 L-13 9 L-42 '+gap+' L-98 '+gap+'Z','#0b0408');
      for(let i=0;i<8;i++){
        const x=-103+i*9;
        shape('M'+x+' '+(24-i*2)+'l6 '+(i%3?17:32)+' 3 -21Z','#e0be89','#4c2922',1);
        shape('M'+x+' '+(gap-3)+'l-2 '+(-13-i%3*6)+' 10 18Z','#bda078','#461a15',1);
      }
      shape('M-91 -34 L-35 -49 L1 -37 L-33 -7 L-76 4Z','#12090e');
      shape('M-79 -28 L-42 -33 L-64 -19Z','#ffdf76','#ed410c',4);
      shape('M-95 -25 Q-75 -92 23 -83 L-32 -57 L-2 -51 L-63 -39Z',ash);
      shape('M-40 0 L25 -27 L7 8 L-39 21 L-19 4Z',ash);
      shape('M-89 -19 L-110 6 L-83 3 L-83 -8Z',ash);
      for(let i=0;i<18;i++){
        const x=i*5-11,y=-95+Math.sin(i*.46)*12;
        shape('M'+x+' '+y+'q-11 78 '+(i*2-13)+' '+(170+Math.cos(i*2)*54)+' q-12 -73 12 -169Z','#171115',i%3?'#332125':'#604334',1.6);
      }
      shape('M-91 '+(gap+12)+'l-4 54 -4 -56 M-61 '+gap+'l2 72 5 -64','#7a1012',null);
    });
  }
  function engraved(p,r){
    detail(p,()=>{
      const g=grad(r,'#ad7242','#332327','#151314','#81746c','#edcf8e');
      shape('M-52 0L-60 -40Q-23 -24 14 -52L65 -12L37 33L0 53L-18 32L-46 45Z',g,'#281916');
      shape('M-54 -35Q-12 -25 13 -46L65 -12L13 -36L0 45L-1 -32Z','#f6bc71','#70421a');
      for(let j=-2;j<=2;j++)ball([16*j,5-Math.abs(j)*4,0],3,4,'gold');
    });
  }
  function gristle(a,b,width){
    detail(a,()=>{
      const dx=b[0]-a[0],dy=b[1]-a[1];
      ctx.rotate(Math.atan2(-dx,dy));
      ctx.scale(width/60,Math.hypot(dx,dy)/200);
      const g=grad(60,'#1c1315','#48302c','#927360','#634e41','#b4ac91','#312127');
      shape('M-32 -19Q-90 -4 -55 74L-31 164L-27 202L27 206Q21 163 50 102Q72 45 38 -9Q15 -44 -32 -19Z',g,'#251b19');
      for(let j=0;j<9;j++){
        const x=j*11-43;
        shape('M'+x+' 11 Q'+(x*1.66)+' 70 '+(x*.5)+' 179 Q'+(x*1.5)+' 59 '+x+' 11Z',j%2?'#21141799':'#b79a7144',null);
      }
      shape('M-41 43l26 16 -10 22 9 19 -4 -21 12 -21Z','#410e12',null);
      shape('M42 13Q67 65 31 110L48 52Z','#fed6a05c',null);
    });
  }

  // 固定密度的顏料顆粒，限定於已畫出的角色輪廓內。
  const grain=document.createElement('canvas');
  grain.width=grain.height=224;
  const gc=grain.getContext('2d');
  let seed=184;
  function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}
  for(let i=0;i<6000;i++){
    gc.fillStyle=random()<.76?'#07030463':'#ffdb9b52';
    gc.fillRect(random()*224,random()*224,random()*4,random()*5);
  }
  const patina=ctx.createPattern(grain,'repeat');

  // 二維試煉每幀的接觸點與關節共用座標；命中瞬間凍結座標，避免追著後仰的對手移動。
  const joints = {p:{}, e:{}};
  const blend = (a,b,t)=>a+(b-a)*t;
  const smooth = t => .5-.5*Math.cos(Math.PI*Math.max(0,Math.min(1,t)));
  function footing(x, y, z, phase, distance, lift) {
    const t=smooth(phase);
    return [x+distance*t,y-lift*Math.sin(t*Math.PI),z];
  }
  function shadow(p,ground,width) {
    if(solid)return;
    ctx.save();
    ctx.globalAlpha=Math.max(.1,1-Math.abs(p[1]-ground)/105);
    const g=ctx.createRadialGradient(0,0,0,0,0,width);
    g.addColorStop(0,'#050307ee');g.addColorStop(1,'#05030700');
    ctx.translate(p[0],ground+55);ctx.scale(1,.16);
    ctx.fillStyle=g;ctx.fillRect(-width,-width,width*2,width*2);ctx.restore();
  }
  function swordPose(state) {
    const {wind:w,lunge:u,strike:s,recoil:h,dodge:d,guard,breath,death,m,t}=state;
    const target=m?.contact || joints.e[m?.part] || joints.e.torso || [1410,405];
    const reach=Math.min(1,Math.max(.16,(target[0]-1100)/450));
    const step=u*reach;
    const deep=Math.max(0,(target[1]-550)/400)*step;
    const hip=[510+step*250-w*48-d*103-h*34,605+step*66+w*37+deep*92+death*326,0];
    const neck=add(hip,46-w*77+u*96-h*103-d*64-death*311,-269+breath*7+u*30+deep*74+death*283);
    const head=add(neck,23,-76+death*85);
    const hands=add(neck,165+u*74-w*30-guard*23,211-w*126-guard*123,52);
    const follow=smooth((t-.49)/.115)*smooth((.88-t)/.24);
    hands[1]+=s*Math.max(-185,Math.min(65,target[1]-hands[1]))+follow*58;
    const angle=Math.atan2(target[1]-hands[1],target[0]-hands[0]);
    const ang=blend((front ? .38:-.78)-w*(front?2.56:1.23)-guard*.58,angle,s)+follow*(m?.power ? .64 : .38)*s+death*1.27;
    Object.assign(joints.p,{head,torso:add(neck,18,108),armL:add(neck,79,121),
      armR:add(neck,-14,97),legL:add(hip,131,143),legR:add(hip,-65,165)});
    return {hip,neck,head,hands,ang,reach};
  }
  function grip(p,angle,metal) {
    detail(p,()=>{
      ctx.rotate(angle);
      const g=metal?grad(41,'#21191a','#b39876','#4d4847','#29252b','#d7c098'):
        grad(37,'#140a0a','#623922','#39231a');
      shape('M-32 -16L-19 -31L18 -32L32 -18L30 19L11 33L-30 28Z',g);
      for(let i=-2;i<=1;i++)shape('M'+(i*14)+' -21l12 -2 3 17 -3 29 -10 1 -4 -22Z',g);
      shape('M-27 -25L22 -31L31 -20L-3 -8Z',g);
    });
  }
  function knight(state) {
    const {wind:w,lunge:u,strike:s,recoil:h,dodge:d,guard,breath,aim,death}=state;
    const steel=worn.body?'steel':'cloth', leg=worn.legs?'steel':'cloth';
    let hip,neck,head,hands,ang,reach;
    if(!solid) ({hip,neck,head,hands,ang,reach}=swordPose(state));
    else {
      hip=[510+u*325-w*48-d*115-h*53,605+u*48+w*18+death*290,0];
      neck=add(hip,46-w*87+u*103-h*98-d*70-death*299,-269+breath*6+u*34+death*348);
      head=add(neck,23,-76+death*87);
      hands=add(neck,165+u*55-w*18-guard*26,211-w*183-guard*105+s*(aim-205),52);
      ang=-.81-w*.94+s*(.84+aim*.0016)-guard*.54+death*1.9;
    }
    // 舉劍時讓劍身朝景深方向傾斜，保留握柄與護手的長度。
    const projected=solid ? 534 : Math.min(534,(hands[1]-122)/Math.max(.01,-Math.sin(ang)));
    const along=(dist,offset=0)=>{
      if(dist>74)dist=74+(dist-74)*(projected-74)/460;
      return add(hands,Math.cos(ang)*dist-Math.sin(ang)*offset,Math.sin(ang)*dist+Math.cos(ang)*offset);
    };
    function arm(side){
      const a=add(neck,front?side*103:-side*35,46,side*116),b=along(side===1?-48:28);
      if(front && side===-1){
        rod(a,add(a,-39,176),49,39,steel);
        if(worn.body)pauldron(a);
        return;
      }
      const elbow=hinge(a,b,156,1);
      rod(a,elbow,46,36,steel);
      ball(elbow,43,42,'black');
      plate(elbow,b,42,steel,worn.body);
      for(let i=2;i>=0;i--){
        ball(add(a,0,i*22,side*i*2),72-i*5,49,steel);
        if(worn.body)ball(add(a,0,27+i*22,side*53),47,6,'gold',12);
      }
      for(let i=-1;i<=1;i++)ball(add(a,i*26,7,side*67),5,5,'gold');
      if(worn.body) pauldron(a);
    }
    arm(-1);
    if(front)detail(neck,()=>{
      ctx.translate(-155+guard*93,158-guard*84);
      ctx.rotate(.22-guard*.49);
      shape('M-99 -100 L0 -154 L90 -99 L71 77 L0 211 L-84 83Z',grad(100,'#17151a','#6a4a35','#281619','#100d11'),'#bf9865',10);
      shape('M-78 -86L0 -132L70 -83L56 67L0 174L-64 76Z','#331716','#846840',6);
      for(let j=-2;j<=2;j++)ball([j*31,-115+Math.abs(j)*16,0],7,7,'gold');
    });
    mantle(neck,u,breath);
    if(solid)for(let j=0;j<17;j++){
      const a=add(neck,-20,9,j*10-90);
      const b=add(hip,-235-39*Math.sin(j*.4+breath*.5)-u*125,199-9*j+Math.sin(j*4)*35,j*9-112);
      rod(a,b,23,23+j%4,j%4?'red':'cloth');
    }
    for(const side of [-1,1]){
      const thigh=add(hip,-side*38,0,side*65);
      const ankle=solid?[512-side*187+u*(side===1?246:324)-d*116,988+side*19-89*Math.sin(u*Math.PI)*(side===-1?1:0),side*90]:
        footing(512-side*187,988+side*19,side*90,side===1?(u-.46)/.54:u/.85,
          (side===1?155:302)*reach,side===1?30:78);
      if(!solid){
        ankle[0]-=d*(side===1?158:45);
        ankle[1]-=Math.sin(d*Math.PI)*41;
        if(death) ankle[0]+=death*(side===1?397:213);
        shadow(ankle,988+side*19,169);
      }
      const knee=hinge(thigh,ankle,226,-1);
      if(front)knee[0]=blend((thigh[0]+ankle[0])/2-side*23,knee[0],u);
      plate(thigh,knee,63,leg,worn.legs);
      plate(knee,ankle,49,leg,worn.legs);
      ball(knee,58,52,leg);
      if(worn.legs){
        engraved(knee,53);
        if(solid)rod(add(knee,-48,-25,side*46),add(knee,61,3,side*44),10,6,'gold');
      }
      rod(add(ankle,-22,29),add(ankle,120,48),43,10,leg);
      for(let i=0;i<4;i++)rod(add(ankle,3+i*19,22+i*5),add(ankle,10+i*19,31+i*5),39-5*i,37-5*i,leg);
    }
    rod(hip,neck,80,105,'black');
    const chest=mix(neck,hip,.32);
    rod(hip,chest,83,117,steel);
    ball(add(chest,17,0),112,110,steel,135);
    for(let i=-3;i<=3;i++){
      rod(add(chest,i*24,-34,133-i*i*4),add(hip,i*12,-15,91-i*i*2),6,2,steel);
    }
    for(let i=0;i<4;i++)rod(add(hip,0,i*23-32),add(hip,0,i*23),91+i*7,105+i*6,steel);
    band(hip,neck,.06,104,'cloth');ball(add(hip,22,-25,102),19,16,'gold');
    for(let j=-2;j<=2;j++){
      const a=add(hip,j*29,19,111-Math.abs(j)*7);
      rod(a,add(a,-22+j*13,120-20*Math.abs(j)),25,15,j===0?'red':steel);
    }
    if(worn.body)detail(hip,()=>{
      const g=grad(110,'#392724','#c39a62','#2c1e1d','#150f12','#624c39');
      shape('M-108 -6L111 -42L116 -20L-107 20Z',g);
      for(let i=-4;i<5;i++)ball([i*23,-i*4-10,0],4,5,'gold');
      shape('M-32 6L39 -7L25 153L-5 177L-45 150Z','#661319','#c88644');
      shape('M-11 29L-1 29L-2 58L20 58L20 69L-2 69L-3 127L-13 131L-13 69L-32 69L-32 58L-12 58Z','#dcab62',null);
    });
    ball(neck,70,57,'black');
    if(worn.head){
      ball(head,79,90,'steel',75);
      rod(add(head,-105,56),add(head,43,11),10,65,'steel');
      rod(add(head,20,-21),add(head,111,22),61,8,'steel');
      rod(add(head,18,25),add(head,87,52),56,26,'steel');
      rod(add(head,4,3,71),add(head,104,21,18),8,4,'black');
      ball(add(head,-14,0,77),12,12,'gold');
      for(let i=0;i<5;i++)rod(add(head,28+i*11,26+i*2,56-i*5),add(head,22+i*11,47+i*2,55-i*5),3,3,'black');
      helm(head);
      if(solid)for(let i=0;i<5;i++)ball(add(head,-48-i*16,-75+i*14,0),24-i*3,24,'red');
    }else{
      ball(head,65,86,'skin');
      ball(add(head,-12,-38),68,54,'cloth');
      ball(add(head,28,54),42,40,'cloth');
      ball(add(head,44,-3,42),10,5,'black');
      rod(add(head,48,-8,15),add(head,79,21,15),13,7,'skin');
    }
    if(state.rear){
      // 從近側肩甲下垂的披風與盔後護頸。
      detail(neck,()=>{
        ctx.rotate(.22*u+.06*breath);
        shape('M-112 18 Q-57 -24 50 20 L28 176 L-29 455 L-66 426 L-115 507 L-128 462 L-201 526 L-175 412 L-252 464 Q-119 244 -112 18Z',
          grad(190,'#200810','#821818','#380810','#a3281d','#250910'),'#bd8245',4);
        for(let i=0;i<5;i++){
          const x=-101+i*32;
          shape('M'+x+' 39 q-10 235 -111 392 q78 -237 111 -392Z','#15061675',null);
        }
        if(front){
          ctx.translate(-58,172);
          for(let i=0;i<16;i++){
            ctx.rotate(Math.PI/8);
            shape(i%2?'M-6 33L0 63L6 33Z':'M-6 33L0 84L6 33Z','#d4aa62',null);
          }
          ball([0,0,0],36,36,'gold');
          shape('M-25 -9L-4 -1L-19 3ZM25 -9L4 -1L19 3ZM0 -6L-5 11L5 11ZM-11 18H11L0 21Z','#281317',null);
          return;
        }
        ctx.rotate(.24);
        shape('M-49 93L-24 93L-31 137L9 132L9 157L-31 152L-36 285L-46 152L-82 157L-82 132L-45 137Z','#d2a15b','#66331e');
      });
      if(front)detail(head,()=>{
        if(!worn.head){
          ball([0,0,0],72,86,'cloth');
          return;
        }
        shape('M-88 58 Q-100 -93 0 -103 Q98 -96 84 58Z',grad(98,'#272128','#b5a181','#594d46','#1d1a20','#8a745c'));
        for(let i=-3;i<=3;i++)shape('M0 -99 Q'+i*25+' -82 '+i*24+' 65 l8 -1 Q'+i*26+' -87 0 -99Z','#9a8565','#241b1b',2);
        shape('M-95 38 Q0 53 94 38 L104 70 Q0 86 -103 70Z','#363133','#c4a274',5);
      });
      else if(worn.head)detail(head,()=>{
        shape('M-87 24 Q-103 -85 -17 -89 Q52 -95 56 -14 L31 49 L-93 72Z',grad(87,'#15151b','#85776a','#353238','#13151a','#a68b60'),'#b59969');
        for(let i=0;i<3;i++)shape('M-85 '+(23+i*17)+' q76 8 122 -27 l-5 19 q-55 31 -126 26Z','#292631','#b99762',3);
      });
    }
    arm(1);
    rod(along(-112),along(74),13,12,'cloth');
    ball(along(-105),23,23,'gold');
    rod(along(63,-95),along(63,95),12,12,'gold');
    rod(along(73),along(478),26,16,'steel');
    rod(along(478),along(534),16,.5,'steel');
    rod(add(along(80),0,0,26),add(along(475),0,0,16),5,2,'black');
    for(const pos of [-48,25]){
      ball(along(pos),39,34,steel);
      for(let j=-1;j<=2;j++){
        const p=add(along(pos+j*14),0,0,28);
        rod(add(p,-10,-17),add(p,8,16),9,8,steel);
      }
    }
    if(!solid)for(const pos of [-48,25])grip(along(pos),ang,worn.body);
    if(s>.06 && u>.5 && (solid || state.t<.62)){
      ctx.save();
      if(!solid)ctx.globalAlpha=smooth((.62-state.t)/.12);
      trail(hands,ang,projected);
      ctx.restore();
    }
  }
  // 正面食屍鬼。兩側肋弓和顎骨隨呼吸、撲咬與倒地轉動。
  function ribcage(shoulder,hip){
    detail(shoulder,()=>{
      ctx.rotate(Math.atan2(shoulder[0]-hip[0],hip[1]-shoulder[1]));
      ctx.scale(1,Math.hypot(hip[0]-shoulder[0],hip[1]-shoulder[1])/300);
      shape('M-197 -36 Q-153 -132 -58 -93 L71 -86 Q170 -111 197 -35 L118 123 L79 216 L110 296 L-106 296 L-80 214 L-124 113Z',
        grad(188,'#282027','#a89378','#302429','#151114','#6f6257','#1c171b'));
      for(const side of [-1,1]){
        ctx.save();ctx.scale(side,1);
        shape('M5 111Q46 -119 179 -73L142 50Q97 125 5 111Z',grad(164,'#201b1c','#948574','#372e2b','#b6a68c','#221919'));
        for(let i=0;i<7;i++){
          ctx.save();ctx.translate(6,50+i*23);ctx.scale(1-i*.056,1);
          shape('M0 0 Q58 12 144 -46 Q118 11 20 17Z',grad(135,'#211a18','#362928','#bca48c','#50433e','#c7b398'));
          shape('M13 3 Q95 -6 130 -31 Q76 4 13 3Z','#dcc7a6',null);
          ctx.restore();
        }
        for(let j=0;j<8;j++)shape('M26 276 Q'+(45+j*7)+' 231 101 170 L76 237Z','#100c0c42',null);
        ctx.restore();
      }
      shape('M-11 80 L9 79 L1 212 L-12 149Z','#99816b');
    });
  }
  function deathMask(p,gape){
    detail(p,()=>{
      for(const side of [-1,1]){
        ctx.save();ctx.scale(side,1);
        for(let i=0;i<13;i++){
          const x=33+i*4;
          shape('M12 -87 Q'+(x+63)+' -90 '+(x+17*Math.sin(i))+' '+(114+56*Math.sin(i*7))+' Q'+x+' 4 12 -87Z',i%3?'#2a211e':'#614d40','#171316',2);
        }
        ctx.restore();
      }
      shape('M-70 -19 Q-73 -97 -6 -98 Q78 -95 68 -13 L55 39 L31 82 L-26 87 L-61 32Z',grad(74,'#40302e','#b29c7c','#796254','#392d2d','#95816d'));
      for(const side of [-1,1]){
        ctx.save();ctx.scale(side,1);
        shape('M4 0 L60 -29 L52 7 L23 18Z','#130e11');
        shape('M5 -7 Q8 -33 60 -39 L50 -23Z','#bea98c','#382b29');
        shape('M18 22 L63 6 L47 38 L38 56Z','#392825');
        shape('M25 21 L62 7 L45 25Z','#baa088',null);
        ball([31,-3,0],7,5,'bone');
        for(let i=0;i<5;i++)shape('M6 -24 Q'+(i*12)+' -51 48 -69 L19 -46Z','#28181755',null);
        ctx.restore();
      }
      for(let j=-6;j<=6;j++){
        const x=j*10;
        shape('M0 -97 Q'+x+' -119 '+x+' '+(-55+Math.sin(j*11)*37)+' L'+(x+8)+' -77Z','#564438','#241d1b',2);
      }
      shape('M-2 0L-14 27L-4 22L8 29L13 19Z','#170e0d');
      ctx.translate(0,34);
      shape('M-39 11 Q-21 -9 0 2 Q23 -6 38 8 L28 '+(40+gape)+' Q0 '+(63+gape)+' -27 '+(40+gape)+'Z','#16090b','#553027',6);
      for(let i=-4;i<=4;i++){
        const x=i*8,y=5+Math.abs(i);
        rod([x,y,0],[x*.94,y+11+5*Math.cos(i*4),0],4,1,'bone');
        rod([x*.78,42+gape,0],[x*.87,27+gape+4*Math.sin(i),0],4,1,'bone');
      }
    });
  }
  function ghoul(state){
    const {wind:w,lunge:u,strike:s,recoil:h,dodge:d,breath,limb,death,missing,marks,lowered,fallen,clock}=state;
    const crouch=lowered*(1-death);
    const swing=state.m?.who==='e' && state.m.swing;
    const target=state.m?.contact || joints.p[state.m?.part] || joints.p.torso || [574,449];
    const hip=[1594-360*u+73*w+95*d+80*h,578+crouch*.74+death*311,0];
    const shoulder=add(hip,-200-126*u+110*w+95*h,-240-36*w+breath*13+u*84+death*184+crouch*.12);
    const skull=add(shoulder,-149-(limb==='head'?u*158:0),52+breath*9+h*47);
    if(!solid){
      if(front){
        hip[0]=1594-u*132+h*57+d*130;
        shoulder[0]=hip[0]-u*108+breath*6;
        shoulder[1]-=89;
        skull[0]=shoulder[0]-u*42;
        skull[1]=shoulder[1]-27+breath*9+h*40;
      }
      const crawl=crouch/449, drag=Math.sin(clock*.005)*crawl;
      hip[0]+=drag*22;
      shoulder[1]+=crawl*35+drag*12;
      skull[1]+=crawl*44+drag*21;
      if(limb==='head' && swing){
        const x=(target[0]+60-skull[0])*s, y=(target[1]-25-skull[1])*s;
        skull[0]+=x;skull[1]+=y;
        shoulder[0]+=x*.64;shoulder[1]+=y*.58;
      }
      for(const [v,x,y] of [[hip,1550,963],[shoulder,1197,922],[skull,1031,969]]){
        v[0]=blend(v[0],x,death);v[1]=blend(v[1],y,death);
      }
      joints.e.head=skull;
      joints.e.torso=front?mix(shoulder,hip,.41):add(shoulder,38,45);
    }
    const flesh='hide';
    function scar(id,p,r) {
      if(!marks.includes(id)&&!missing.has(id))return;
      if(missing.has(id)){
        ball(p,r,r*.72,'wound');
        ball(add(p,-7,6,r*.8),r*.39,r*.29,'bone');
      }
      for(let i=0;i<3;i++){
        const a=add(p,-r*.82,24+i*8,r+6);
        rod(a,add(a,r*1.5,-48),7,1,'wound');
        rod(a,add(a,8,r*.6+i*11),4,1,'wound');
      }
    }
    function limbPose(id,base,middle,end,draw){
      if(!missing.has(id))return draw(base,middle,end);
      const drop=fallen.find(f=>f.part===id);
      if(!drop)return;
      const t=Math.min(1,(clock-drop.start)/515);
      if(!solid && drop.landed){
        ctx.save();
        if(state.shift)ctx.translate(-state.shift[0]/views.e.scale,-state.shift[1]/views.e.scale);
        draw(...drop.landed);
        ctx.restore();
        return;
      }
      if(!drop.pose)drop.pose=[base,middle,end];
      const [a,b,c]=drop.pose;
      const dir=id.endsWith('L')?1:-1;
      const x=b[0]+dir*196*t;
      const y=b[1]+(1015-b[1])*t*t-89*Math.sin(t*Math.PI);
      const land=(p,dx,dy)=>[x+(p[0]-b[0])*(1-t)+dx*t,y+(p[1]-b[1])*(1-t)+dy*t,p[2]];
      const pose=[land(a,dir*141,-15),land(b,0,0),land(c,-dir*133,-17)];
      if(!solid){
        const bounce=26*Math.abs(Math.sin(t*4*Math.PI))*(1-t);
        for(const p of pose)p[1]-=bounce;
        if(t===1)drop.landed=pose;
      }
      draw(...pose);
    }
    function leg(side){
      const id=side===1?'legL':'legR';
      const a=add(hip,side*46,0,side*75);
      const f=[1590+side*190-u*244+d*99,981+22*side,side*92];
      if(!solid){
        const foot=footing(1590+side*190,981+22*side,side*92,
          side===1?(u-.43)/.57:u/.82,side===1?-192:-346,side===1?39:68);
        f[0]=blend(foot[0]+d*99,side===1?1930:1828,death);
        f[1]=foot[1];
        if(!missing.has(id))shadow(f,981+22*side,176);
      }
      const k=hinge(a,f,250,1);
      if(front){
        k[0]=(a[0]+f[0])/2+side*92;
        k[1]=Math.min(899,(a[1]+f[1])/2-47);
      }
      if(!solid){
        k[0]=blend(k[0],side===1?1740:1660,death);
        k[1]=blend(k[1],side===1?921:844,death);
        joints.e[id]=k;
        if(front)segments[id]=[a,k,f];
      }
      limbPose(id,a,k,f,(a,k,f)=>{
        rod(a,k,74,42,flesh);
        ball(mix(a,k,.42),68,86,flesh);
        gristle(a,k,66);
        ball(k,47,48,flesh);
        const heel=add(mix(k,f,.6),33,0);
        rod(k,heel,46,25,flesh);gristle(k,heel,43);rod(heel,f,26,29,flesh);
        if(front){
          ball(add(f,0,31),69,36,flesh);
          for(let i=-2;i<=2;i++){
            const toe=add(f,i*24,43-Math.abs(i)*4);
            ball(toe,18,23,flesh);
            rod(toe,add(toe,side*11,32),12,1,'bone');
          }
        }else{
          rod(add(f,13,25),add(f,-109,48),35,19,flesh);
          for(let i=0;i<4;i++)rod(add(f,-75,33,i*13-21),add(f,-132+i*4,56,i*13-21),13,4,'bone');
        }
        if(!missing.has(id))scar(id,k,39);
      });
    }
    function arm(side){
      const id=side===1?'armL':'armR', active=limb===id;
      const a=add(shoulder,side*25,47,side*102);
      const f=add(a,-312+side*112-(active?245*s:0),Math.min(937-a[1],307+side*109+18*breath-(active?350*w+235*s:0)),side*23);
      if(front){
        a[0]+=side*143*(1-death);
        a[1]-=66*(1-death);
        f[0]=a[0]+side*(270+breath*11);
        f[1]=Math.min(916,a[1]+442+breath*15-(active?350*w:0));
      }
      if(!solid){
        if(active && swing){
          f[0]=blend(f[0],target[0]+94,s);
          f[1]=blend(f[1],target[1]-44,s);
        }
        f[0]=blend(f[0],side===1?932:1390,death);
        f[1]=blend(f[1],976,death);
      }
      const k=hinge(a,f,255,-1);
      if(front){
        k[0]=(a[0]+f[0])/2+side*(88+45*w);
        k[1]=(a[1]+f[1])/2-43;
      }
      if(!solid){
        k[1]=blend(k[1],976,death);
        joints.e[id]=k;
        if(front)segments[id]=[a,k,f];
      }
      k[1]=Math.min(k[1],960);
      limbPose(id,a,k,f,(a,k,f)=>{
        ball(a,81,84,flesh);
        rod(a,k,59,36,flesh);
        ball(mix(a,k,.4),57,66,flesh);
        for(let i=-2;i<=2;i++){
          rod(add(a,i*16,13,60),add(k,i*6,-27,24),7,2,'skin');
        }
        rod(add(a,-28,24,32),add(k,-23,0,30),43,15,flesh);
        gristle(a,k,62);
        ball(k,42,44,flesh);
        rod(k,f,47,26,flesh);
        rod(add(k,-2,11,11),add(mix(k,f,.64),0,8,12),48,28,flesh);
        for(let j=0;j<3;j++)rod(add(k,j*9,-9,34),add(f,j*9,2,22),7,2,j===0?'skin':flesh);
        gristle(k,f,46);
        ball(f,49,41,flesh);
        if(front){
          for(let i=0;i<4;i++)band(k,f,.68+i*.05,46,i===1||i===2?'black':'steel');
          detail(mix(k,f,.79),()=>{
            ctx.translate(side*42,0);
            ctx.rotate(.24*breath+side*(w-s)*.8);
            for(let i=0;i<7;i++){
              ctx.beginPath();
              ctx.ellipse(0,i*21,i%2?5:11,16,0,0,Math.PI*2);
              ctx.lineWidth=8;ctx.strokeStyle='#100d10';ctx.stroke();
              ctx.lineWidth=3;ctx.strokeStyle='#927961';ctx.stroke();
            }
          });
        }
        for(let i=0;i<5;i++){
          if(front && !(active && swing)){
            const b=add(f,(i-2)*28,49-Math.abs(i-2)*12);
            const c=add(b,(i-2)*12,63+breath*7);
            rod(f,b,19,13,flesh);rod(b,c,13,7,flesh);
            rod(c,add(c,-side*19,37),8,.4,'bone');
            continue;
          }
          const knuckle=add(f,-61+i*24,-38+i*17,i*17-26);
          const finger=add(knuckle,-72+i*9,23+i*9);
          rod(f,knuckle,19,12,flesh);
          rod(knuckle,finger,14,9,flesh);
          rod(finger,add(finger,1-i*3,48+breath*8),11,.6,'bone');
        }
        if(!missing.has(id))scar(id,k,36);
      });
    }
    leg(-1);arm(-1);leg(1);
    ball(hip,124,102,'cloth',118);
    if(front){
      ribcage(shoulder,hip);
      scar('torso',joints.e.torso,62);
    }else{
      rod(hip,shoulder,102,115,flesh);
      ball(shoulder,122,116,flesh,133);
      for(let i=0;i<9;i++){
        const b=mix(shoulder,hip,i*.092);
        const spine=add(b,69,-75);
        ball(spine,29,23,'skin');
        rod(spine,add(spine,31,-46+Math.sin(i*17)*24),14,1,'bone');
        const rib=add(b,-87+i*4,48,78);
        rod(rib,add(b,45,-8,110),17-i,9,'skin');
        rod(add(rib,-3,-5,7),add(b,33,-16,116),7,3,'bone');
      }
      detail(shoulder,()=>{
        for(let i=0;i<8;i++){
          const x=-54+24*i,y=36+22*i;
          shape('M'+x+' '+y+' q74 -4 114 -77 q-15 56 -114 77Z','#d1b791','#412c28',4);
        }
      });
      scar('torso',add(shoulder,38,45,84),66);
    }
    for(let j=-5;j<=5;j++){
      const a=add(hip,18*j,-42,110-Math.abs(j)*5);
      rod(a,add(a,-43+7*j,119+Math.cos(j*11)*73-80*death),26,2,j%3?'cloth':'black');
    }
    for(const i of [-1,1]) {
      const id=i===1?'legL':'legR';
      if(missing.has(id))scar(id,add(hip,i*59,21,91),42);
    }
    if(!missing.has('head')){
      rod(shoulder,skull,79,67,flesh);
      if(front)deathMask(skull,7+6*breath+u*21);
      else{
        for(let i=0;i<13;i++){
          const a=add(skull,18+i*6,-67+i*3,65-i*4);
          rod(a,add(a,28+Math.cos(i)*30,175+Math.sin(i*7)*67),19,1,'black');
        }
        ball(skull,82,95,flesh,74);
        const jaw=add(skull,-43,71+15*breath+u*21);
        ball(add(skull,-48,28),52,67,'wound',45);
        ball(add(skull,-64,31),51,52,'black',51);
        rod(add(skull,25,16,29),jaw,27,28,flesh);
        for(let i=0;i<7;i++){
          const a=add(skull,-104+i*10,4-i*2,57);
          rod(a,add(a,2,13+(i%3)*9),6,.6,'bone');
          const b=add(jaw,-46+i*10,-6-i*2,56);
          rod(b,add(b,-3,-17-i%2*15),5,1,'bone');
        }
        for(const i of [-1,1]){
          ball(add(skull,-54,-23,48*i),26,20,'black');
          ball(add(skull,-63,-21,62*i),11,7,'fire');
          rod(add(skull,-85,-24,47*i),add(skull,-3,-55,57*i),12,19,flesh);
          rod(add(skull,35,-12,i*59),add(skull,97,-72,i*113),19,1,flesh);
        }
        face(skull,15*breath+u*23);
      }
      scar('head',skull,59);
    }else {
      scar('head',add(shoulder,-76,27),69);
      const item=fallen.find(f=>f.part==='head');
      if(item){
        const t=Math.min(1,(clock-item.start)/530);
        const [x,y]=item.local || [item.x,item.y];
        const p=[x-250*t,y+(955-y)*t*t,160];
        ball(p,76,86,flesh);
        ball(add(p,-29,23,47),48,46,'wound');
        if(front)deathMask(p,3);else face(p,3);
      }
    }
    arm(1);
    for(const i of [-1,1]){
      const id=i===1?'armL':'armR';
      if(missing.has(id))scar(id,add(shoulder,i*56,36,108),44);
    }
  }

  function trail(a,ang,r) {
    ctx.save();
    ctx.translate(a[0],a[1]);
    ctx.rotate(ang);
    const g=ctx.createLinearGradient(0,-r,0,0);
    g.addColorStop(0,'#e09a3700');g.addColorStop(1,'#fffbd4e6');
    ctx.fillStyle=g;
    ctx.beginPath();ctx.arc(0,0,r,-1.29,0);ctx.arc(0,0,r-36,0,-1.29,true);ctx.fill();
    ctx.restore();
  }
  function drawFrame(input){
    const {clock,m,breath,dead,collapse,lowered,args,lunge}=input;
    shine=.074*Math.sin(clock*.004);
    if(solid)for(const obj of set.values())obj.count=0;
    function pose(id) {
      const [wind,strike,advance,recoil,dodge]=args(id);
      return {...input,wind,strike,lunge:advance,recoil,dodge,limb:m?.limb,
        guard:id==='p'&&m?.result==='block'?lunge:0,death:dead===id?collapse:0,
        aim:({head:-58,armR:110,armL:65,legL:272,legR:261}[m?.part]??-22)+lowered*.68};
    }
    const rear=!solid && framing.value!=='side';
    const giant=front || rear && framing.value==='giant';
    views=front ? {
      p:{scale:.59,x:480,y:1067,origin:510},
      e:{scale:.87,x:1210,y:922,origin:1594}
    } : rear ? {
      p:{scale:giant ? .43:.54,x:635,y:1070,origin:510},
      e:{scale:giant ? .88:.73,x:1400,y:giant?1000:970,origin:1594}
    } : null;
    function actor(id,draw){
      const state=pose(id);
      if(!rear)return draw(state);
      const v=views[id], advance=state.lunge;
      if(m?.contact && m.who===id){
        const [x,y]=m.contact;
        if(id==='p'){
          const high=Math.max(0,Math.min(1,(590-y)/180));
          v.x+=advance*(x-v.scale*(930-158*high)-v.x);
          v.y-=advance*Math.min(front?359:giant?220:136,Math.max(55,v.y-y-v.scale*735));
        }else{
          state.shift=[advance*(x+v.scale*(front?550:800)-v.x),advance*42];
          v.x+=state.shift[0];
          v.y+=state.shift[1];
        }
        state.m={...m,contact:local(v,x,y)};
      }

      state.rear=true;
      ctx.save();
      ctx.translate(v.x,v.y);
      ctx.scale(v.scale,v.scale);
      ctx.translate(-v.origin,-1047);
      shadow([v.origin,1047],1047,id==='p'?340:430);
      draw(state);
      ctx.restore();
    }
    const drawHero=()=>actor('p',knight), drawFoe=()=>actor('e',ghoul);
    if(rear || m?.who==='p'){drawFoe();drawHero();}else{drawHero();drawFoe();}
    if(!solid){
      ctx.save();ctx.globalCompositeOperation='source-atop';
      ctx.globalAlpha=.47;ctx.fillStyle=patina;ctx.fillRect(0,0,2100,1150);
      ctx.restore();
    }
    if(solid){
      const angle=Number(document.getElementById('angle').value)*Math.PI/180;
      camera.position.set(3650*Math.sin(angle),366,3650*Math.cos(angle));
      camera.lookAt(0,0,0);
      light.intensity=2.1+shine*4;
      for(const obj of set.values())obj.instanceMatrix.needsUpdate=true;
      renderer.render(scene,camera);
      ctx.drawImage(renderer.domElement,0,0,2100,1150);
    }
  };
  const framing=document.getElementById('camera');
  let views;
  const segments={};
  const local=(v,x,y)=>[v.origin+(x-v.x)/v.scale,1047+(y-v.y)/v.scale];
  drawFrame.floor = ()=>views ? views.e.y+13 : 1060;
  drawFrame.ground = (x,y)=>views ? local(views.e,x,y) : [x,y];
  drawFrame.pick = (x,y,ids) => {
    if(views)[x,y]=local(views.e,x,y);
    let nearest, radius=148;
    for(const id of ids){
      const point=joints.e[id];
      if(!point)continue;
      let distance=Math.hypot(point[0]-x,point[1]-y);
      if(front && segments[id]){
        const [a,k,f]=segments[id];
        for(const end of [a,f]){
          const dx=end[0]-k[0],dy=end[1]-k[1];
          const t=Math.max(0,Math.min(1.18,((x-k[0])*dx+(y-k[1])*dy)/(dx*dx+dy*dy||1)));
          distance=Math.min(distance,Math.hypot(x-k[0]-t*dx,y-k[1]-t*dy));
        }
      }
      if(distance<radius){nearest=id;radius=distance;}
    }
    return nearest;
  };
  drawFrame.contact = m => {
    const body=m.who==='p'?joints.e:joints.p;
    const point=m.result==='block' && m.who==='e'?[765,409]:body[m.part]||body.torso;
    if(!point || !views)return point?.slice();
    const v=views[m.who==='p'?'e':'p'];
    return [v.x+(point[0]-v.origin)*v.scale,v.y+(point[1]-1047)*v.scale];
  };
  return drawFrame;
}
