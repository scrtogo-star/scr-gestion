const { chromium } = require('/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs = require('fs');
const assert = require('assert/strict');
(async () => {
  fs.mkdirSync('output/site-locaux-sensibles',{recursive:true});
  const browser = await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  try {
    for (const slug of ['salles-archives','salles-serveurs']) {
      const page = await browser.newPage({viewport:{width:1440,height:1000}});
      const errors=[]; page.on('pageerror',err=>errors.push(err.message));
      await page.goto(`http://127.0.0.1:4190/services/${slug}.html`);
      await page.waitForSelector('.site-footer');
      await page.evaluate(()=>document.fonts.ready);
      assert.equal(await page.locator('h1').count(),1);
      assert.equal(await page.locator('[name=pays] option').count(),10);
      assert(await page.locator('.room-hero-image').evaluate(img=>img.complete && img.naturalWidth>0));
      assert((await page.locator('[rel=canonical]').getAttribute('href')).endsWith(slug+'.html'));
      await page.screenshot({path:`output/site-locaux-sensibles/${slug}-desktop.png`,fullPage:true});
      await page.locator('[data-room-service=Maintenance]').click();
      assert.equal(await page.locator('[name=prestation]').inputValue(),'Maintenance');
      for (const [name,value] of Object.entries({nom:'Test local',entreprise:'Test SCR',telephone:'+22800000000',email:'test@example.com',ville:'Cotonou',description:'Test de formulaire sans envoi réel.'})) await page.locator(`form [name=${name}]`).fill(value);
      await page.locator('[name=pays]').selectOption('Bénin');
      let sent;
      await page.route('**/api/public-inquiries',async route=>{sent=route.request().postDataJSON();await route.fulfill({status:503,body:'Unavailable'});});
      await page.locator('button[type=submit]').click();
      await page.getByText('L’enregistrement n’a pas pu être confirmé.',{exact:false}).waitFor();
      assert.equal(await page.locator('[name=nom]').inputValue(),'Test local');
      await page.unroute('**/api/public-inquiries');
      await page.route('**/api/public-inquiries',async route=>{sent=route.request().postDataJSON();await route.fulfill({status:201,contentType:'application/json',body:JSON.stringify({ok:true,inquiryId:'test-only'})});});
      await page.locator('button[type=submit]').click();
      await page.getByText('Votre demande a été enregistrée.',{exact:false}).waitFor();
      assert.equal(sent.localisation,'Bénin — Cotonou');
      assert(sent.besoin.includes('Maintenance'));
      for (const width of [390,768]) {
        await page.setViewportSize({width,height:844});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${slug} overflow at ${width}`);
        await page.screenshot({path:`output/site-locaux-sensibles/${slug}-${width}.png`,fullPage:true});
        if(width===390) await page.screenshot({path:`output/site-locaux-sensibles/${slug}-mobile-top.png`});
      }
      assert.deepEqual(errors,[]);
      await page.close();
    }
    console.log('PASS: both pages, desktop/tablet/mobile, images, SEO metadata, form selection, simulated success/error. No real request sent.');
  } finally { await browser.close(); }
})();
