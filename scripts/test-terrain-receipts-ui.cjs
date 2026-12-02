const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const src=fs.readFileSync('public/terrain/app.js','utf8');
const fn=name=>src.match(new RegExp('^function '+name+'\\([^]*?^\\}','m'))[0];
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try {
  const page=await browser.newPage();
  await page.route('http://receipt.test/**',route=>route.fulfill({body:'<!doctype html><html lang="fr"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main style="max-width:600px;margin:auto;padding:16px"></main></body></html>',contentType:'text/html'}));
  await page.goto('http://receipt.test/');
  await page.addStyleTag({content:fs.readFileSync('public/terrain/styles.css','utf8')});
  await page.addScriptTag({content:`const state={user:{id:'demo'},submissionReceipts:{}};const escapeHtml=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;');${['submissionReceipts','recordSubmissionReceipt','submissionReceiptsHtml'].map(fn).join('\n')}
    recordSubmissionReceipt({id:'one',assetCode:'EXT-ARCEP-026'},{report:{id:'r',reportNumber:'RAP-DEMO-0001',status:'Soumis validation'}});
    recordSubmissionReceipt({id:'offline-demo-id',assetCode:'EXT-ARCEP-027'});
    document.querySelector('main').innerHTML=submissionReceiptsHtml();`});
  for(const width of [390,1024]){
   await page.setViewportSize({width,height:850});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.equal(await page.locator('.submission-receipt').count(),2);
   await page.screenshot({path:`/tmp/scr-submission-receipts-${width}.png`,fullPage:true});
  }
  console.log('PASS receipt states visible on mobile/tablet without horizontal overflow');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
