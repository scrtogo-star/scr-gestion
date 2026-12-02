const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
 try {
  const page=await browser.newPage();
  const css=fs.readFileSync('public/tokens.css','utf8')+fs.readFileSync('public/styles.css','utf8');
  for(const width of [1280,390]) {
   await page.setViewportSize({width,height:844});
   await page.setContent(`<style>${css}</style><main class="workshop-volume-shell" style="padding:16px"><h2>Atelier SCR</h2><div class="workshop-kpi-grid"><button class="workshop-kpi"><strong>En atelier</strong><em>17 équipements</em></button><button class="workshop-kpi"><strong>À diagnostiquer</strong><em>8 équipements</em></button></div><div class="client-tabs"><button>Ordres atelier</button><button>Équipements</button></div><div class="row-actions"><button class="secondary">Scanner QR</button><button>Nouvelle réception atelier</button></div><section class="workshop-item-focus"><strong>EXT-DEMO-001</strong><div class="workshop-item-flow"><span class="done">Réception</span><span class="active">Diagnostic</span><span>Essais</span></div></section></main>`);
   for(const selector of ['.workshop-kpi','.secondary','.client-tabs button']){
    await page.locator(selector).first().hover();
    await page.waitForFunction(s=>getComputedStyle(document.querySelector(s)).backgroundColor==='rgb(243, 244, 246)',selector);
    const styles=await page.locator(selector).first().evaluate(el=>({background:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color,shadow:getComputedStyle(el).boxShadow}));
    assert.equal(styles.background,'rgb(243, 244, 246)');
    assert.notEqual(styles.color,'rgb(255, 255, 255)');
    assert.equal(styles.shadow,'none');
   }
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:`/tmp/workshop-neutral-${width}.png`,fullPage:true});
  }
  console.log('PASS: neutral hover for counters, secondary buttons and tabs; desktop/mobile no overflow.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
