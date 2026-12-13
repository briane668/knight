const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const p=await b.newPage({viewport:{width:1160,height:970}});
  p.setDefaultTimeout(6500);
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)});
  await p.addInitScript(()=>Math.random=()=>.61);
  await p.goto(process.env.CHAPTER_URL||'http://127.0.0.1:3190/index.html');
  const click=id=>p.click('[data-id='+id+']');
  const shot=async id=>{await p.waitForTimeout(180);await p.locator('article').screenshot({path:'/tmp/'+id+'.jpg'});};
  await p.waitForSelector('canvas[data-ready]');
  await shot('start');
  await p.click('#fast');
  for(const slot of ['head','body']){
   const sel='[data-slot='+slot+']';
   await p.click(sel);assert.equal(await p.getAttribute(sel,'aria-pressed'),'false');await p.click(sel);
  }
  for(let i=0;i<3;i++){
   if(i===1){
    await click('cleave');
    await p.waitForSelector('#actions button:enabled');
    assert(await p.isDisabled('[data-id=cleave]'));
   }
   if(i===2){
    await p.click('[data-skill="1"]');
    await click('parry');
    await p.waitForSelector('#actions button:enabled');
    assert(await p.isDisabled('[data-id=parry]'));
   }
   for(let j=0;j<16;j++){
    await p.waitForSelector('#actions button:enabled');
    if(!await p.$('[data-id=strike]'))break;
    await click(await p.$('[data-id=power]:enabled')?'power':'strike');
   }
   await p.waitForSelector('#actions button:enabled');
   console.log(await p.innerText('#journal'));
   if(i===0){
    await p.click('[data-slot=legs]');
    await p.click('[data-skill="0"]');await p.click('[data-skill="3"]');
    await p.reload();await p.waitForSelector('canvas[data-ready]');
    assert.equal(await p.getAttribute('[data-slot=legs]','aria-pressed'),'true');
    assert.equal(await p.getAttribute('[data-skill="3"]','aria-pressed'),'true');
    await p.click('#fast');
   }
   if(i<2){await click('heal');await shot(i?'boss':'priest');}
  }
  await click('break');
  assert.match(await p.innerText('#journal'),/黎明/);
  await click('again');
  await p.setViewportSize({width:390,height:850});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=390));
  assert.deepEqual(errors,[]);
 }finally{await b.close();}
})();
