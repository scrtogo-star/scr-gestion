const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const source=fs.readFileSync('public/app.js','utf8');
const fn=source.slice(source.indexOf('async function openMainReportMerge('),source.indexOf('\nasync function consolidateSelectedReports('));
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try {
  const page=await browser.newPage();
  await page.setContent('<html><body></body></html>');
  for(const name of ['tokens','styles']) await page.addStyleTag({content:fs.readFileSync(`public/${name}.css`,'utf8')});
  await page.addScriptTag({content:`const state={reports:[1,2,3].map(i=>({id:String(i),clientName:'BB DEMO',reportNumber:'DEMO-'+i,siteAddress:'Usine',visitDate:'2026-09-23',typeDetails:{consolidated:true}}))}; const escapeHtml=String; const uniqueValues=v=>[...new Set(v)]; const reportEquipmentCount=()=>20; window.requests=[]; window.edited=''; const api=async(url,options)=>{const body=JSON.parse(options.body);requests.push(body);return body.preview?{equipmentCount:40,conflicts:[],comparisonToken:'test'}:{report:{id:'new'}}}; const loadDataset=async()=>{}; const renderReports=()=>{}; const openReportContentEditor=async id=>{window.edited=id}; window.confirm=()=>true; ${fn}`});
  for(const width of [1280,390]) {
   await page.setViewportSize({width,height:850});
   await page.evaluate(()=>openMainReportMerge());
   await page.locator('[name=client]').selectOption('BB DEMO');
   await page.locator('[name=campaign]').fill('Maintenance BB DEMO');
   await page.getByRole('button',{name:'Comparer et préparer le rapport'}).click();
   assert(await page.getByText('Choisissez au moins deux rapports principaux.').isVisible());
   for(const box of await page.locator('[name=report]').all()) await box.check();
   await page.screenshot({path:`output/pdf/merge-reports-${width}.png`});
   const bounds=await page.locator('dialog').boundingBox();assert(bounds.x>=0 && bounds.x+bounds.width<=width);
   await page.getByRole('button',{name:'Comparer et préparer le rapport'}).click();
   await page.locator('dialog').waitFor({state:'detached'});
   const last=await page.evaluate(()=>requests.at(-1));
   assert.equal(last.mergeMain,true);assert.equal(last.reportIds.length,3);assert.equal(last.comparisonToken,'test');
   assert.equal(await page.evaluate(()=>edited),'new');
  }
  console.log('PASS merge UI desktop/mobile: selection, minimum count, preview then creation, editor opened');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
