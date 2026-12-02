const fs = require('node:fs');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const source = fs.readFileSync('public/app.js','utf8');
const fn = source.slice(source.indexOf('function mergeReportContentEdits('),source.indexOf('\nasync function openReportPdfOptions('));
(async () => {
  const browser = await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH});
  try {
    for (const width of [390,1280]) {
      const page = await browser.newPage({viewport:{width,height:900}});
      page.on('dialog', dialog => dialog.accept());
      await page.setContent('<main></main>');
      await page.addStyleTag({path:'public/styles.css'});
      await page.evaluate(() => {
        window.escapeHtml = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
        window.reportPhotoCount = () => 0;
        window.reportPhotoPreviewItems = () => [];
        window.loadApp = async () => {};
        window.fixture = {id:'demo',reportNumber:'DEMO',clientName:'BB DEMO',siteAddress:'Site DEMO',summary:'Résumé test',typeDetails:{},equipmentItems:[{assetCode:'EXT-001'}],photos:[{src:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aE9sAAAAASUVORK5CYII=',caption:''}],anomalyItems:[{equipmentRef:'EXT-001',location:'Secteur 1',description:'Flexible NOK',recommendation:''}]};
        window.api = async (url, options) => {
          if(options) {
            if (!window.retried) {
              window.retried = true;
              window.fixture.typeDetails.observations = 'Clarification concurrente';
              throw new Error('Le rapport a changé. Rouvrez-le avant de modifier.');
            }
            window.saved = JSON.parse(options.body); return {ok:true};
          }
          return {report:structuredClone(window.fixture),editRevision:window.retried ? 'new' : 'test'};
        };
      });
      await page.addScriptTag({content:fn});
      await page.evaluate(() => openReportContentEditor('demo'));
      await page.locator('[data-edit-anomaly] summary').click();
      await page.locator('[data-anomaly-recommendation]').fill('Remplacer le flexible');
      await page.locator('[data-anomaly-description]').fill('Flexible endommagé');
      await page.locator('[data-photo-equipment="0"]').fill('EXT-001');
      await page.locator('[data-photo-caption="0"]').fill('Flexible endommagé visible');
      await page.locator('[data-photo-category="0"]').selectOption('before');
      assert.equal(await page.locator('dialog').evaluate(el=>el.scrollWidth <= el.clientWidth + 1),true,'No horizontal overflow');
      await page.getByRole('button',{name:'Enregistrer les modifications'}).click();
      await page.waitForFunction(()=>Boolean(window.saved));
      assert.deepEqual(await page.evaluate(()=>saved.anomalyEdits),[{index:0,equipmentRef:'EXT-001',description:'Flexible endommagé',recommendation:'Remplacer le flexible'}]);
      assert.deepEqual(await page.evaluate(()=>saved.photoEdits),[{index:0,equipmentRef:'EXT-001',caption:'Flexible endommagé visible',category:'before'}]);
      assert.equal(await page.evaluate(()=>saved.observations),'Clarification concurrente');
      assert.equal(await page.evaluate(()=>saved.editRevision),'new');
      assert.equal(await page.evaluate(()=>fixture.anomalyItems[0].recommendation),'','Source untouched');
      console.log(`${width}px: editor and save payload OK`);
      await page.close();
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
