const fs=require('fs'),assert=require('assert/strict');
const {chromium}=require('/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try {
  const page=await browser.newPage();
  await page.setContent('<form id="quoteForm"><input name="variantConditions" value="[]"><textarea name="terms">Commun</textarea><input name="executionDelay"><input name="validUntil"><textarea name="notes"></textarea><div id="quoteVariantConditions"></div></form>');
  await page.addScriptTag({path:'public/quote-variants.js'});
  const source=fs.readFileSync('public/app.js','utf8'),start=source.indexOf('function renderQuoteVariantConditions(');
  await page.addScriptTag({content:`const quoteLines=[{variant:'A'},{variant:'B'}];const escapeHtml=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');${source.slice(start,source.indexOf('\nfunction updateQuoteTotal',start))}`});
  await page.evaluate(()=>renderQuoteVariantConditions());
  assert.equal(await page.locator('[name=variantConditions]').inputValue(),'[]');
  await page.locator('[data-variant-index="0"][data-condition=terms]').fill('50 % acompte A');
  await page.locator('[data-variant-index="1"][data-condition=terms]').fill('30 % acompte B');
  await page.evaluate(()=>renderQuoteVariantConditions());
  assert.equal(await page.locator('[data-variant-index="0"][data-condition=terms]').inputValue(),'50 % acompte A');
  assert.equal(await page.locator('[data-variant-index="1"][data-condition=terms]').inputValue(),'30 % acompte B');
  await page.screenshot({path:'tmp/variant-conditions-prod/ui.png',fullPage:true});
  console.log('PASS independent variant input, re-render and hidden draft persistence');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
