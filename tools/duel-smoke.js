// 獨立戰鬥頁回歸測試，執行前先啟動本機靜態伺服器。
const assert=require('node:assert/strict');
(async()=>{
  const b=await require('playwright').chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
  try{
    const p=await b.newPage({viewport:{width:1200,height:940}});
    const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e)});
    p.setDefaultTimeout(15000);
    await p.goto('http://127.0.0.1:3190/index.html');
    await p.click('a[href="duel.html"]');
    await p.click('summary');
    await p.selectOption('#speed','2');
    const click=async sel=>{await p.click(sel);await p.waitForSelector('#arena[aria-busy=false]')};
    const act=id=>click('[data-act='+id+']'),part=id=>click('[data-part='+id+']');
    await p.waitForSelector("canvas[data-ready]");
    assert.equal(await p.locator('#command progress').count(),3);
    await p.locator('#stage').scrollIntoViewIfNeeded();
    const box=await p.locator('#stage').boundingBox();
    for(const [part,x,y] of [['head',.576,.18],['armR',.40,.54],['armL',.75,.54],
      ['legR',.49,.65],['legL',.67,.65],['torso',.576,.34]]){
      await p.mouse.click(box.x+box.width*x,box.y+box.height*y);
      assert.equal(await p.inputValue('#target'),part);
    }
    for(const [i,id] of ['','head','body','head','legs','head','body','head'].entries()){
      if(id)await click('[data-piece='+id+']');
      await click('[data-demo=attack]');
      assert.equal(await p.locator('[data-piece][aria-pressed=true]').count(),[3,2,1,2,1,0,1,2][i]);
    }
    console.log('八種換裝預演通過');
    await click('[data-piece=legs]');
    for(const id of ['power','claw','dodge','block','hit','bite'])await click('[data-demo='+id+']');
    assert.equal(await p.innerText('#round'),'回合 1');
    for(const id of ['armR','armL','legR','legL'])await part(id);
    assert.equal(await p.locator('#target option').count(),2);
    await part('dead');assert.equal(await p.innerText('#round'),'終局');
    await part('restore');assert.equal(await p.locator('#target option').count(),6);
    console.log('狀態與預演通過');
    await p.check('#pause');await p.check('#critical');await p.check('#endless');
    await p.selectOption('#target','armR');
    await act('power');
    assert.match(await p.innerText('#status'),/右爪/);
    assert.equal(await p.locator('#monster progress').getAttribute('value'),'60');
    await p.uncheck('#endless');await p.selectOption('#target','head');
    for(let i=0;i<5&&!await p.$('[data-act=reset]');i++)await act('power');
    assert(await p.$('[data-act=reset]'));
    await click('#reset');await p.uncheck('#pause');await p.uncheck('#critical');
    await p.check('#safe');
    await p.check('#sure');
    for(let i=0;i<40&&!await p.$('[data-act=reset]');i++)await click('#actions button');
    assert(await p.$('[data-act=reset]'));
    console.log('戰鬥結算通過');
    await click('#reset');
    await p.setViewportSize({width:390,height:900});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=390));
    assert.equal(errors.length,0);
    console.log('手機版寬度檢查通過');
  }finally{await b.close()}
})();
