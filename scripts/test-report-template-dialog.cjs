const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { chromium } = require('/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const source = fs.readFileSync('public/app.js', 'utf8');
const options = source.slice(source.indexOf('const REPORT_PRINT_OPTIONS ='), source.indexOf('\n];', source.indexOf('const REPORT_PRINT_OPTIONS ='))+3);
const fn = source.slice(source.indexOf('async function openReportPdfOptions('), source.indexOf('\nfunction bindReportActions('));
const server = fs.readFileSync('server.js', 'utf8');
const ctx = vm.createContext({URLSearchParams});
vm.runInContext(server.slice(server.indexOf('function reportPdfPresentation('), server.indexOf('\nfunction uniqueReportItems(')), ctx);
assert.equal(ctx.reportPdfPresentation(new URLSearchParams()).template, 'current');
assert.equal(ctx.reportPdfPresentation(new URLSearchParams('template=carlito&photoAppendix=1')).include_photo_appendix, true);
assert.throws(() => ctx.reportPdfPresentation(new URLSearchParams('template=unknown')));
assert.throws(() => ctx.reportPdfPresentation(new URLSearchParams('photoAppendix=yes')));
(async () => {
 const browser = await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless:true});
 try {
  const page = await browser.newPage();
  await page.setContent('<html lang="fr"><body></body></html>');
  await page.addStyleTag({content:fs.readFileSync('public/tokens.css','utf8')});
  await page.addStyleTag({content:fs.readFileSync('public/styles.css','utf8')});
  await page.addScriptTag({content:`const state={reports:[{id:'demo',reportNumber:'DEMO',clientName:'CLIENT DEMO',typeDetails:{}}]}; const escapeHtml=s=>String(s); const api=async()=>{throw Error('Accès refusé')}; window.opened=[]; window.open=url=>opened.push(url); ${options}\n${fn}`});
  for(const width of [1280,390]) {
   await page.setViewportSize({width,height:850});
   await page.evaluate(()=>openReportPdfOptions('demo'));
   await page.locator('[name=template]').selectOption('current');
   await page.getByRole('button',{name:'Aperçu PDF'}).click();
   assert((await page.evaluate(()=>opened.at(-1))).includes('template=current'));
   await page.locator('[name=template]').selectOption('carlito');
   await page.locator('[name=photos]').check();
   await page.getByRole('button',{name:'Télécharger'}).click();
   const url = await page.evaluate(()=>opened.at(-1));
   assert(url.includes('template=carlito') && url.includes('photoAppendix=1') && url.includes('download=1'));
   const bounds = await page.locator('dialog').boundingBox();
   assert(bounds.x>=0 && bounds.x+bounds.width<=width);
   await page.screenshot({path:`output/pdf/report-template-dialog-${width}.png`});
   await page.getByRole('button',{name:'Fermer'}).click();
   await page.locator('dialog').waitFor({state:'detached'});
  }
  await page.evaluate(()=>openReportPdfOptions('missing'));
  assert(await page.getByText('Accès refusé').isVisible());
  await page.evaluate(()=>{state.reports[0].typeDetails._mainReportId='principal'; return openReportPdfOptions('demo');});
  assert.equal(await page.locator('[name=variant] option').count(),1);
  console.log('PASS presentation parameters, desktop/mobile dialog, preview/download URLs, photos, restrictions and errors');
 } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
