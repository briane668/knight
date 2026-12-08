// 平衡模擬：在專案根目錄執行 node tools/balance-sim.js
const fs=require('fs');eval(fs.readFileSync('js/data.js','utf8')+fs.readFileSync('js/engine.js','utf8').replace(/if \(typeof module[\s\S]*$/,'')+`
function sim(build,m,strat,n=2000){let w=0,rounds=0;for(let i=0;i<n;i++){const c=new Combat(build,m);let g=0;while(!c.over&&g++<200){c.doRound(strat(c))}if(c.over==='win')w++;rounds+=c.round}return (m+'        ').slice(0,10)+' win '+(w/n*100).toFixed(0)+'% rounds '+(rounds/n).toFixed(1)}
const skilled=c=>{const p=c.p,e=c.e,P=derive(p),E=derive(e),t=p.weapon.type;
 if(p.bleed>=2&&p.bandages)return{type:'bandage'};
 if(p.sta<attackCost(p,'attack'))return{type:p.shield.block?'guard':'rest'};
 let best={type:'attack'},bv=-1;
 for(const k of ['attack','power','aim'])for(const l of (k==='aim'?LOCS:[null])){
  if(p.sta<attackCost(p,k))continue;
  const h=hitChance(p,e,k,l&&l.id)/100;let ev=0;
  const locs=l?[l]:LOCS;const W=l?1:100;
  for(const L of locs){let r=P.dmg*KIND[k].dmg*L.mult;let d=r-E.prot(L.id)[t];if(t==='blunt')d=Math.max(d,r*.25);d=Math.max(0,d)*((e.resist&&e.resist[t])||1);ev+=d*(l?1:L.w/W)}
  ev*=h; if(k==='power')ev*=0.8; if(ev>bv){bv=ev;best={type:k,loc:l&&l.id}}}
 return best};
const B=DEFAULT_BUILD;
const builds={sword:B,mace:{attrs:B.attrs,eq:{...B.eq,weapon:'mace'}},
 hammerPlate:{attrs:{str:14,con:12,agi:7,skl:9,wil:8},eq:{weapon:'warhammer',shield:'none',head:'helm',torso:'plate',arms:'plate',legs:'plate'}},
 lightDagger:{attrs:{str:8,con:10,agi:14,skl:12,wil:6},eq:{weapon:'rondel',shield:'round',head:'cap',torso:'gambeson',arms:'leath',legs:'leath'}},
 axe:{attrs:B.attrs,eq:{...B.eq,weapon:'axe'}},
 greatsword:{attrs:{str:13,con:11,agi:8,skl:10,wil:8},eq:{...B.eq,weapon:'greatsword',shield:'none'}}};
for(const [bn,b] of Object.entries(builds)){const d=derive(makeFighter(b,true));console.log('--',bn,d.tier.name,(d.load*100).toFixed(0)+'%');for(const m of Object.keys(MONSTERS))console.log(sim(b,m,skilled))}
`)
