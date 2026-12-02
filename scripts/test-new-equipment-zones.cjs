const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const src=fs.readFileSync('public/scr-code/app.js','utf8');
const names=['mapCentralSite','getZonesForAssetSite','updateAssetZoneOptions'];
const functions=names.map(name=>src.match(new RegExp('function '+name+'\\([^\\n]*\\) \\{[\\s\\S]*?^\\}','m'))[0]).join('\n');
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try {
  const p=await browser.newPage({viewport:{width:390,height:844}});
  await p.setContent('<form style="margin:16px"><select id="assetClientInput"><option>Client A</option><option>Client B</option></select><select id="assetSiteInput"><option>Usine</option><option>Depot</option></select><label>Zone / Secteur<input name="zone" id="assetZoneInput"></label><details id="assetZoneChoices"><summary>Choisir une zone existante</summary><div id="assetZoneOptions" class="asset-zone-options"></div></details></form>');
  await p.addStyleTag({content:fs.readFileSync('public/scr-code/styles.css','utf8')});
  await p.addScriptTag({content:`const $=s=>document.querySelector(s);${functions}
   const siteRecords=[mapCentralSite({clientName:'Client A',name:'Usine',zones:['BLOC A','BLOC B']}),mapCentralSite({clientName:'Client B',name:'Usine',zones:['ZONE CLIENT B']})];
   const assets=[{client:'Client A',site:'Usine',zone:'ATELIER'},{client:'Client A',site:'Usine',zone:'BLOC A'},{client:'Client A',site:'Depot',zone:'DEPOT'}];
   updateAssetZoneOptions();$('#assetSiteInput').onchange=updateAssetZoneOptions;$('#assetClientInput').onchange=updateAssetZoneOptions;`});
  await p.locator('summary').click();
  assert.equal(await p.locator('#assetZoneOptions button').count(),3);
  await p.getByRole('button',{name:'BLOC B',exact:true}).click();
  assert.equal(await p.locator('#assetZoneInput').inputValue(),'BLOC B');
  assert.equal(await p.evaluate(()=>new FormData(document.querySelector('form')).get('zone')),'BLOC B');
  await p.locator('#assetSiteInput').selectOption('Depot');
  assert.equal(await p.locator('#assetZoneInput').inputValue(),'');
  assert.equal(await p.locator('#assetZoneOptions').textContent(),'DEPOT');
  await p.locator('#assetClientInput').selectOption('Client B');
  assert(await p.locator('#assetZoneChoices').isHidden());
  await p.locator('#assetZoneInput').fill('Nouvelle zone');
  assert.equal(await p.locator('#assetZoneInput').inputValue(),'Nouvelle zone');
  await p.locator('#assetSiteInput').selectOption('Usine');
  await p.locator('summary').click();
  assert.equal(await p.locator('#assetZoneOptions').textContent(),'ZONE CLIENT B');
  await p.screenshot({path:'/tmp/new-equipment-zones.png',fullPage:true});
  console.log('PASS declared/used zones, deduplication, client/site isolation, selection saved, reset and free entry');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
