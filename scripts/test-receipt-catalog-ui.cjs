const fs = require('node:fs'), assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const source = fs.readFileSync('public/app.js', 'utf8');
const fn = source.slice(source.indexOf('async function openReceiptCatalog('), source.indexOf('\nasync function loadStockReceipts('));
(async () => {
  const browser = await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless:true});
  try {
    const page = await browser.newPage();
    for (const width of [1280,390]) {
      await page.setViewportSize({width,height:850});
      await page.setContent('<input id="supplier" value="MOBIAK"><table><tbody id="receiptLines"><tr><td><select name="partId"><option value=""></option></select></td><td><input name="quantity" value="17"><input name="unitPrice" value="0"></td></tr></tbody></table>');
      for (const name of ['tokens','styles']) await page.addStyleTag({content:fs.readFileSync(`public/${name}.css`,'utf8')});
      await page.addScriptTag({content:`var state={spareParts:[]}; var escapeHtml=s=>String(s); var api=async(url,opts)=>url==='/api/catalog'?{items:[{id:'a',reference:'ABC',name:'Extincteur ABC',itemKind:''},{id:'s',name:'Maintenance',itemKind:'service'}]}:url==='/api/stock-catalog-link'?{part:{id:'p',reference:'ABC',designation:'Extincteur ABC',purchasePrice:100}}:{}; ${fn}`});
      await page.evaluate(() => openReceiptCatalog());
      assert.equal(await page.locator('[name=catalogItemId] option').count(),2);
      await page.locator('[name=catalogItemId]').selectOption('a');
      await page.getByRole('button',{name:'Ajouter à la réception'}).click();
      assert(await page.getByText('Confirmez que cet article est une marchandise stockable.').isVisible());
      await page.locator('[name=product]').check();
      const bounds=await page.locator('dialog').boundingBox();
      assert(bounds.x>=0 && bounds.x+bounds.width<=width);
      await page.screenshot({path:`/tmp/receipt-catalog-${width}.png`});
      await page.getByRole('button',{name:'Ajouter à la réception'}).click();
      await page.locator('dialog').waitFor({state:'detached'});
      assert.equal(await page.locator('#supplier').inputValue(),'MOBIAK');
      assert.equal(await page.locator('[name=quantity]').inputValue(),'17');
      assert.equal(await page.locator('[name=partId]').inputValue(),'p');
      assert.equal(await page.locator('[name=unitPrice]').inputValue(),'100');
    }
    console.log('PASS desktop/mobile: classification, services excluded, article selected, receipt preserved');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
