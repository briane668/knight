// 透過瀏覽器驗證實際音訊輸出與動作事件。使用與 duel-smoke.js 相同的伺服器。
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  try{
    const p=await browser.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.text().startsWith('sfx '))errors.push(m.text());});
    await p.addInitScript(()=>{
      const connect=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(dest,...args){
        if(dest===this.context.destination){
          const meter=window.meter=this.context.createAnalyser();
          connect.call(this,meter);
        }
        return connect.call(this,dest,...args);
      };
    });
    await p.goto('http://127.0.0.1:3190/duel.html');
    await p.click('summary');
    await p.evaluate(()=>{
      window.calls=[];
      for(const name of ['blade','cut','swing','flesh','sever','crack']){
        const play=SFX[name];
        SFX[name]=(...args)=>{calls.push([name,performance.now(),...args]);play(...args);};
      }
      window.peak=()=>{
        const a=new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(a);
        return Math.max(...a.map(Math.abs));
      };
    });
    for(const id of ['blade','cut','heavy','sever']){
      await p.click('[data-sound='+id+']');
      await p.waitForFunction(()=>peak()>.09,null,{timeout:1500});
      await p.waitForTimeout(400);
    }
    await p.click('#mute');
    await p.waitForTimeout(500);
    await p.click('[data-sound=heavy]');
    await p.waitForTimeout(60);
    assert(await p.evaluate(()=>peak()<.001));
    await p.click('#mute');
    await p.check('#pause');
    await p.check('#critical');
    await p.selectOption('#target','armR');
    await p.evaluate(()=>calls.length=0);
    await p.click('[data-act=power]');
    await p.waitForSelector('#arena[aria-busy=false]');
    const calls=await p.evaluate(()=>window.calls);
    assert.deepEqual(calls.map(c=>c[0]),['blade','cut']);
    assert(calls[1][1]>calls[0][1] && calls[1][1]-calls[0][1]<350);
    assert.deepEqual(errors,[]);
    console.log('試聽、靜音與重擊同步通過',calls);
  }finally{await browser.close();}
})();
