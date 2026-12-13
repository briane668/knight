// 第一章使用獨立存檔。每次完整交手後才保存，重載不會多領戰利品。
(() => {
  const el=id=>document.getElementById(id);
  const key='knight.bell.v1';
  const rooms=[
    {place:'灰燼迴廊',name:'食屍鬼',hp:56,xp:60,pattern:[11,23,9],
      intro:'父親失蹤那夜，村裡的鐘響了十三次。今夜，墓穴裡又傳來第一聲。食屍鬼的頸間掛著他的護身符。',
      end:'護身符裡夾著一張字條。「鐘響時，別回答自己的名字。」'},
    {place:'無聲禮堂',name:'持鐘祭司',hp:108,xp:90,pattern:[17,12,34],
      intro:'祭司的嘴被金線縫死了。銅鐘裡傳出你兒時的乳名，腔調和父親一模一樣。',
      end:'祭司跪倒。鐘舌上刻著十二個名字，第十三格還空著。祭壇下傳來鐵鏈拖地的聲音。'},
    {place:'鎖骨聖堂',name:'守鐘者・厄林',hp:186,xp:130,pattern:[19,39,15,26],
      intro:'巨獸跪在熟悉的盾徽前。牠用父親的聲音低語。「敲碎它，趁我還記得你。」',
      end:'鎖鏈鬆了。巨獸攤開手，掌心躺著你送給父親的木馬。第十三聲鐘即將響起。'}
  ];
  const armor=[
    ['head','巡夜盔','裸首','減傷 2 · 重擊耗耐 +2'],
    ['body','日輪胸甲','襯甲','減傷 4 · 重擊耗耐 +4'],
    ['legs','遠征腿甲','皮靴','減傷 2 · 重擊耗耐 +2']
  ];
  const talents=[
    ['破陣','重擊傷害 +35%'],['守誓','防禦後反擊 8 點'],['汲血','普通攻擊回復 5 生命'],
    ['處刑','敵生命低於一半時重擊必暴'],['不屈','防禦後反擊再加 14 點'],['血契','重擊回復傷害的 25%']
  ];
  const techniques=[
    ['cleave','裂空斬','三倍傷害'],
    ['parry','鏡盾','無傷反擊'],
    ['drain','血祭','攻擊回血 24']
  ];
  const thresholds=[0,60,150,280];
  function fresh(){
    return {room:0,phase:'ready',hp:78,sta:40,enemy:56,turn:0,used:[],xp:0,skills:[],gear:{head:true,body:true,legs:false},
      bonus:0,cycle:0,loot:0,log:rooms[0].intro};
  }
  let hero=fresh(),speed=1,busy=true;
  try{hero=JSON.parse(localStorage.getItem(key))||hero;}catch{}
  const worn={};
  const stage=duelStage(document.querySelector('canvas'),worn,()=>speed,'chapter');
  const rank=()=>thresholds.filter(x=>hero.xp>=x).length;
  const maxHP=()=>78+12*(rank()-1);
  const attack=()=>13+5*(rank()-1)+hero.bonus;
  const armorValue=()=>armor.reduce((n,[slot],i)=>n+(hero.gear[slot]?[2,4,2][i]:0),0);
  const knows=i=>hero.skills.includes(i);
  const earned=()=>[0,0,2,3,4][rank()];
  const points=()=>earned()-hero.skills.length;
  const room=()=>{
    const r=rooms[hero.room];
    return {...r,hp:Math.round(r.hp*(1+hero.cycle*.5))};
  };
  const intent=()=>room().pattern[hero.turn%room().pattern.length]+hero.cycle*4;
  const cost=()=>11+armorValue();
  const camp=()=>['loot','ending','done'].includes(hero.phase);
  const locked=()=>busy||hero.phase==='fight'||hero.phase==='dead';
  function save(){
    try{
      localStorage.setItem(key,JSON.stringify(hero));
      el('save').textContent='已在本機保存　·　獨立章節存檔';
    }catch{el('save').textContent='無法保存，請勿關閉此頁。';}
  }
  function sync(){
    stage.clear();
    Object.assign(worn,hero.gear,{room:hero.room,camp:camp()});
    stage.setHealth(hero.enemy/room().hp);
  }
  const button=(id,label,disabled=false)=>'<button data-id="'+id+'" '+(disabled||busy?'disabled':'')+'>'+label+'</button>';
  const bar=(label,n,max,gold='')=>'<div class="line">'+label+'<small>'+n+' / '+max+'</small></div><progress aria-label="'+label+'" class="'+gold+'" value="'+n+'" max="'+max+'"></progress>';
  function render(){
    const r=room();
    el('place').textContent=(hero.cycle?'深淵 +'+hero.cycle+'　':'')+'0'+(hero.room+1)+'　／　'+r.place;
    el('hero').innerHTML=bar('騎士　Lv.'+rank(),hero.hp,maxHP())+bar('耐力',hero.sta,40,'gold');
    el('enemy').innerHTML=camp()?'✦　'+r.name+'已倒下<br><small>'+(hero.cycle?'深淵 +'+hero.cycle:'經驗 +'+r.xp)+'</small>':
      bar(r.name,hero.enemy,r.hp)+'<small>預兆　'+(intent()>=23?'蓄力猛擊':'突襲')+' · 預計受傷 '+Math.max(1,intent()-armorValue())+'</small>';
    el('journal').textContent=hero.log;
    let actions;
    switch(hero.phase){
      case 'loot': actions=button('heal','休整 · 回復 35')+button('edge','磨刃 · 攻擊 +3');break;
      case 'ending': actions=button('break','擊碎銅鐘')+button('ring','替他敲鐘');break;
      case 'done': actions=button('again','保留天賦與鎧甲 · 再出征 · 敵人強化');break;
      case 'dead': actions=button('retry','重試本層');break;
      default: actions=button('strike','攻擊 · 回耐 6')+button('power','重擊 · 耗耐 '+cost(),hero.sta<cost())+
        button('guard','防禦 · 回耐 14')+button('evade','閃避 · 耗耐 10',hero.sta<10);
    }
    if(hero.phase==='ready'||hero.phase==='fight'){
      techniques.forEach(([id,name,desc],i)=>{
        if(knows(i))actions+=button(id,name+' · '+(hero.used.includes(id)?'已用':desc),hero.used.includes(id));
      });
    }
    el('actions').innerHTML=actions;
    el('gear').innerHTML=armor.map(([slot,name,base,desc],i)=>{
      const owned=i!==2||hero.loot>0;
      return '<button data-slot="'+slot+'" aria-pressed="'+hero.gear[slot]+'" '+(locked()||!owned?'disabled':'')+'>'+
        (hero.gear[slot]?'◆ '+name:'◇ '+base+' → '+name)+'<small>'+(owned?desc:'擊敗食屍鬼取得')+'</small></button>';
    }).join('');
    el('stats').textContent='攻擊 '+attack()+'　減傷 '+armorValue()+'　經驗 '+hero.xp+' / '+(thresholds[rank()]||'滿級')+
      (hero.loot>=2?'　持鐘者指環 · 暴擊 +12%':'');
    el('points').textContent='天賦　·　剩餘 '+points()+' 點';
    el('talents').innerHTML=talents.map(([name,desc],i)=>{
      const prerequisite=i>=3&&!knows(i-3);
      return '<button data-skill="'+i+'" aria-pressed="'+knows(i)+'" '+(locked()||!points()||knows(i)||prerequisite?'disabled':'')+'>'+
        (knows(i)?'◆ ':'')+name+'<small>'+desc+(i<3?' · 解鎖'+techniques[i][1]+'（每戰一次）':'')+(prerequisite?' · 需'+talents[i-3][0]:'')+'</small></button>';
    }).join('');
    el('reset').disabled=busy;
  }
  function refresh(){sync();save();render();}
  el('gear').onclick=e=>{
    const slot=e.target.closest('button')?.dataset.slot;
    if(!slot||locked()||(slot==='legs'&&!hero.loot))return;
    hero.gear[slot]=!hero.gear[slot];SFX.clang(true);refresh();
  };
  el('talents').onclick=e=>{
    const i=Number(e.target.closest('button')?.dataset.skill);
    if(!talents[i]||locked()||!points()||knows(i)||(i>=3&&!knows(i-3)))return;
    hero.skills.push(i);SFX.coin();refresh();
  };
  function enter(){
    hero.phase='ready';hero.turn=0;hero.used=[];hero.sta=40;hero.enemy=room().hp;
    hero.log=room().intro;refresh();
  }
  function win(){
    const first=hero.loot<=hero.room;
    const old=rank(),before=earned();
    hero.xp=Math.min(280,hero.xp+room().xp);
    hero.hp+=12*(rank()-old);
    hero.loot=Math.max(hero.loot,hero.room+1);
    hero.phase=hero.room===2?'ending':'loot';
    hero.log=room().end+(old<rank()?'　升級！獲得 '+(earned()-before)+' 點天賦。':'')+
      (first?['取得遠征腿甲，可在行囊穿上。','取得持鐘者指環，暴擊率提高 12%。',''][hero.room]:'');
    SFX.bell();sync();
  }
  async function round(id){
    const cleave=id==='cleave',parry=id==='parry',drain=id==='drain';
    const special=cleave||parry||drain;
    const power=id==='power'||cleave,guard=id==='guard'||parry,evade=id==='evade';
    const incoming=intent();
    const damage=Math.max(1,incoming-armorValue());
    hero.phase='fight';
    if(special)hero.used.push(id);
    else hero.sta=Math.min(40,hero.sta+(power?-cost():evade?-10:guard?14:6));
    render();

    if(!guard&&!evade){
      const crit=Math.random()<(hero.loot>=2 ? .22 : .10)||(power&&knows(3)&&hero.enemy<room().hp/2);
      const scale=cleave?3:power?(knows(0)?2.25:1.67):1;
      const dealt=Math.round(attack()*scale*(crit?1.7:1));
      await hit(dealt,power,crit);
      if(drain)hero.hp=Math.min(maxHP(),hero.hp+24);
      else if(power?knows(5):knows(2))hero.hp=Math.min(maxHP(),hero.hp+(power?Math.ceil(dealt/4):5));
      hero.log=(crit?'暴擊！':'')+'你造成 '+dealt+' 點傷害。';
      if(!hero.enemy)return win();
    }
    const taken=evade||parry?0:guard?Math.ceil(damage*.2):damage;
    await stage.play({who:'e',part:'torso',swing:true,power:incoming>=23,n:taken,
      result:evade?'dodge':guard?'block':'hit',death:taken>=hero.hp?'p':null});
    hero.hp=Math.max(0,hero.hp-taken);
    hero.log=(evade?'閃過攻擊。':parry?'鏡盾擋下攻擊。':guard?'格擋後仍承受 '+taken+' 點傷害。':hero.log+'　受到 '+taken+' 點傷害。');
    if(!hero.hp){hero.phase='dead';hero.log='火光熄滅。重試本層會補滿生命，保留已取得的天賦與裝備。';return;}
    if(guard&&knows(1)){
      const counter=(knows(4)?22:8)+(parry?incoming:0);
      await hit(counter,false,false);
      if(!hero.enemy)return win();
      hero.log+='　反擊造成 '+counter+' 點傷害。';
    }
    hero.turn++;
  }
  async function hit(n,power,crit){
    hero.enemy=Math.max(0,hero.enemy-n);
    await stage.play({who:'p',swing:true,part:'torso',n,power,crit,result:'hit',
      health:hero.enemy/room().hp,death:hero.enemy?null:'e'});
    render();
  }
  el('actions').onclick=async e=>{
    const id=e.target.dataset.id;
    if(!id||busy)return;
    if(id==='retry'){hero.hp=maxHP();return enter();}
    if(id==='again'){hero.cycle++;hero.room=0;hero.hp=maxHP();return enter();}
    if(id==='heal'||id==='edge'){
      if(id==='heal')hero.hp=Math.min(maxHP(),hero.hp+35);
      else hero.bonus+=3;
      hero.room++;return enter();
    }
    if(id==='break'||id==='ring'){
      hero.phase='done';
      hero.log=id==='break'?'結局・無聲的黎明　銅片落地。天亮後，村裡所有人都忘了父親，只有你記得。':
        '結局・繼任者　鐘聲傳回村裡，父親推開家門。你的名字浮現在第十三格。';
      SFX.bell();return refresh();
    }
    busy=true;
    try{await round(id);save();}finally{busy=false;render();}
  };
  el('fast').onclick=()=>{speed=speed===1?2:1;el('fast').textContent='速度 ×'+speed;};
  el('reset').onclick=()=>{if(!busy&&confirm('清除本章的裝備與成長，重新開始？')){hero=fresh();refresh();}};
  sync();render();
  stage.ready.then(()=>{el('loading').hidden=true;busy=false;render();}).catch(()=>{});
})();
