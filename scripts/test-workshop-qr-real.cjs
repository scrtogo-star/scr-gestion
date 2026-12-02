const fs = require('node:fs');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH, headless:true});
  try {
    const page = await browser.newPage();
    await page.setContent('<body></body>');
    await page.addScriptTag({path:'public/terrain/vendor/jsQR.js'});
    const src = fs.readFileSync('public/app.js','utf8');
    await page.addScriptTag({content:src.slice(src.indexOf('async function decodeWorkshopQrPhoto('),src.indexOf('async function readWorkshopQrPhoto('))});
    for (const name of ['close','distant']) {
      const result = await page.evaluate(async url => {
        const photo = new Image(); photo.src = url; await photo.decode();
        let oldResult = null;
        for(const limit of [1000,2000]) {
          const c=document.createElement('canvas'), scale=Math.min(1,limit/Math.max(photo.naturalWidth,photo.naturalHeight));
          c.width=Math.round(photo.naturalWidth*scale);c.height=Math.round(photo.naturalHeight*scale);
          const ctx=c.getContext('2d');ctx.drawImage(photo,0,0,c.width,c.height);
          oldResult=jsQR(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height,{inversionAttempts:'attemptBoth'});
          if(oldResult)break;
        }
        const value=await decodeWorkshopQrPhoto(photo,jsQR);
        return {old:oldResult?.data, value:value?.data};
      },'data:image/png;base64,'+fs.readFileSync(`/tmp/workshop-qr-${name}.png`).toString('base64'));
      assert.equal(result.value,'https://app.scrtogo.com/?code=EXT-DEMO-001');
      if(name==='distant')assert.equal(result.old,undefined);
      console.log(name, result);
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
