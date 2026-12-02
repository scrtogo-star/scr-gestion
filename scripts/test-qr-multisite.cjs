const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { chromium } = require('/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const extract = (source, name) => source.match(new RegExp('function ' + name + '\\([^\\n]*\\) \\{[\\s\\S]*?^\\}', 'm'))[0];
const backend = fs.readFileSync('server.js', 'utf8');
let sql;
const ctx = vm.createContext({URL, sqlValue: v => "'" + v.replaceAll("'", "''") + "'", sqliteAll: q => { sql = q; return []; }, normalizeEquipmentAsset: x => x});
vm.runInContext(extract(backend, 'selectAssetsForQrLabels'), ctx);
ctx.selectAssetsForQrLabels(new URL('http://test/?mode=site&siteId=a&siteId=b&siteId=a'));
assert(sql.includes("a.siteId IN ('a','b')"));
ctx.selectAssetsForQrLabels(new URL('http://test/?mode=site&siteId=a'));
assert(sql.includes("a.siteId IN ('a')"));
ctx.selectAssetsForQrLabels(new URL('http://test/?mode=zone&clientId=c&zone=Magasin+1&zone=Magasin+2&family=RIA'));
assert(sql.includes("IN ('magasin 1','magasin 2')"));
assert(sql.includes("a.clientId = 'c'"));
assert(sql.includes("'%ria%'"));
assert.throws(() => ctx.selectAssetsForQrLabels(new URL('http://test/?mode=site')), /obligatoire/);
const app = fs.readFileSync('public/scr-code/app.js', 'utf8');
const functions = ['populateQrLabelSelectors','populateQrLabelZones','updateQrLabelsFields','buildQrLabelsUrl'].map(n => extract(app,n)).join('\n');
(async () => {
  const browser = await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  try {
    const page = await browser.newPage();
    await page.setContent(fs.readFileSync('public/scr-code/index.html','utf8').match(/<dialog id="qrLabelsDialog">[\s\S]*?<\/dialog>/)[0]);
    await page.addStyleTag({content:fs.readFileSync('public/scr-code/styles.css','utf8')});
    await page.addScriptTag({content:`const $=s=>document.querySelector(s);const escapeHtml=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
      const clientRecords=[{dbId:'c',name:'Client A'},{dbId:'d',name:'Client B'}];
      const siteRecords=[{dbId:'s1',client:'Client A',site:'Site 1'},{dbId:'s2',client:'Client A',site:'Site 2'}];
      const assets=[{clientId:'c',zone:'Magasin 1'},{clientId:'c',zone:'Magasin 2'},{clientId:'d',zone:'Autre'}];
      ${functions}
      populateQrLabelSelectors();$('#qrLabelsMode').value='site';updateQrLabelsFields();$('#qrLabelsDialog').showModal();
      $('#qrLabelsMode').onchange=updateQrLabelsFields;$('#qrLabelsClient').onchange=populateQrLabelZones;`});
    for (const width of [1280,390]) {
      await page.setViewportSize({width,height:900});
      await page.locator('#qrLabelsMode').selectOption('site');
      await page.locator('#qrLabelsSite input').nth(0).check();
      await page.locator('#qrLabelsSite input').nth(1).check();
      let url = new URL(await page.evaluate(() => buildQrLabelsUrl()), 'http://test');
      assert.deepEqual(url.searchParams.getAll('siteId'),['s1','s2']);
      await page.locator('#qrLabelsMode').selectOption('zone');
      assert.equal(await page.locator('#qrLabelsZone input').count(),2);
      await page.locator('#qrLabelsZone input').nth(0).check();
      await page.locator('#qrLabelsZone input').nth(1).check();
      url = new URL(await page.evaluate(() => buildQrLabelsUrl()), 'http://test');
      assert.deepEqual(url.searchParams.getAll('zone'),['Magasin 1','Magasin 2']);
      await page.screenshot({path:'/tmp/qr-multisite-'+width+'.png'});
    }
    await page.locator('#qrLabelsClient').selectOption('d');
    assert.equal(await page.locator('#qrLabelsZone input:checked').count(),0);
    assert.equal(await page.locator('#qrLabelsZone input').count(),1);
    console.log('PASS multisite, multizone, client isolation, legacy URL, filters, desktop/mobile');
  } finally { await browser.close(); }
})().catch(e => {console.error(e);process.exitCode=1;});
