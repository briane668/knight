// 靜態伺服器與 duel-smoke.js 相同。每個模式從新的瀏覽器頁面開始量測。
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    for (const mode of ['front', 'ink', 'mesh', 'hp', 'oil']) {
      const p = await browser.newPage({ viewport: { width: 1200, height: 950 } });
      p.setDefaultTimeout(20000);
      const errors = [];
      p.on('pageerror', e => errors.push(e.message));
      p.on('response', r => { if (!r.ok()) errors.push(r.url()); });
      await p.goto('http://127.0.0.1:3190/duel.html?mode=' + mode);
      await p.waitForSelector('#stage[data-ready]');
      const measure = await p.evaluate(async () => {
        const start = performance.now();
        let count = 0;
        while (performance.now() - start < 4000) {
          await new Promise(requestAnimationFrame);
          count++;
        }
        const fps = count * 1000 / (performance.now() - start);
        const bytes = performance.getEntriesByType('resource').reduce((n,e) => n+e.decodedBodySize,0);
        return { fps: fps.toFixed(1), KiB: Math.round(bytes/1024) };
      });
      console.log(mode, measure);
      const play = async selector => {
        await p.click(selector);
        await p.waitForSelector('#arena[aria-busy=false]');
      };
      if(mode==='front')await p.click('summary');
      if(mode==='ink'){
        const box=await p.locator('#stage').boundingBox();
        for(const [view,x,y] of [['side',.57,.35],['giant',.52,.37],['rear',.545,.43]]){
          await p.selectOption('#camera',view);
          await p.mouse.click(box.x+box.width*x,box.y+box.height*y);
          assert.equal(await p.inputValue('#target'),'head',view);
          await p.selectOption('#target','torso');
        }
      }
      await p.selectOption('#speed','2');
      await p.check('#pause');
      await p.check('#critical');
      await p.click('[data-piece=head]');
      if (mode === 'mesh') await p.locator('#angle').fill('30');
      if (mode === 'hp') {
        assert(await p.isHidden('#target'));
        assert(await p.isHidden('[data-part=armL]'));
        for (let n=0; n<6 && !await p.$('[data-act=reset]'); n++) await play('[data-act=power]');
        assert.equal(await p.innerText('#round'),'終局');
        assert.equal(await p.innerText('#status'),'');
      } else {
        await p.selectOption('#target','armL');
        await play('[data-act=power]');
        assert.match(await p.innerText('#status'),/左爪/);
        await play('[data-part=crawl]');
        assert.equal(await p.locator('#target option').count(),3);
        await play('[data-part=restore]');
        assert.equal(await p.locator('#target option').count(),6);
        await play('[data-demo=claw]');
      }
      await p.setViewportSize({width:390,height:850});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=390));
      assert.deepEqual(errors,[]);
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();
