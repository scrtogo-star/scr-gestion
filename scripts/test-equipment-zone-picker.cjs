const fs = require('node:fs');
const assert = require('node:assert/strict');
const {chromium} = require('/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const source = fs.readFileSync('public/app.js','utf8');
const functions = source.slice(source.indexOf('function equipmentSiteZones('),source.indexOf('function renderEquipmentIdentificationWorkspace('));
(async () => {
  const browser = await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  try {
    const page = await browser.newPage();
    for (const width of [1280,390]) {
      await page.setViewportSize({width,height:800});
      await page.setContent('<form style="margin:20px;max-width:360px"><label>Site<select name="siteId"><option value="one">Site 1</option><option value="two">Site 2</option></select></label><section></section><input name="location" placeholder="Emplacement précis"></form>');
      await page.addStyleTag({content:fs.readFileSync('public/styles.css','utf8')});
      await page.addScriptTag({content:`{
        const state={sites:[{id:'one',zones:['BLOC A','BLOC B','MAGASIN MATIÈRES PREMIÈRES']},{id:'two',zones:['ATELIER']}],equipmentAssets:[]};
        const escapeHtml=s=>String(s||'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
        const normalizeSearch=s=>String(s).normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();
        ${functions}
        document.querySelector('section').innerHTML=equipmentZoneField('zone-test','');
        const form=document.querySelector('form'); const refresh=bindEquipmentZoneField(form);
        form.elements.siteId.onchange=refresh;
      }`});
      const input=page.locator('[name=zone]'), list=page.locator('[role=listbox]');
      await input.click(); assert.equal(await list.isVisible(),true);
      const a=await input.boundingBox(), b=await list.boundingBox();
      assert(Math.abs(b.x-a.x)<1 && b.y>=a.y+a.height && b.y-a.y-a.height<12,'List directly below field');
      await page.getByRole('option',{name:'BLOC B',exact:true}).click(); assert.equal(await input.inputValue(),'BLOC B');
      assert.equal(await list.isVisible(),false);
      await input.fill('matieres'); assert.equal(await list.getByRole('option').count(),1);
      await input.press('ArrowDown');await input.press('Enter'); assert.equal(await input.inputValue(),'MAGASIN MATIÈRES PREMIÈRES');
      await input.fill('Zone nouvelle'); assert.equal(await list.isVisible(),false);
      assert.equal(await input.inputValue(),'Zone nouvelle');
      await page.locator('[name=siteId]').selectOption('two'); await input.click();
      assert.equal(await list.getByRole('option').count(),1); assert.equal(await list.getByRole('option').textContent(),'ATELIER');
      await input.press('Escape'); assert.equal(await list.isVisible(),false);
      await input.click();await input.press('Tab');assert.equal(await list.isVisible(),false);
      await input.click();
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow');
      await page.screenshot({path:`/tmp/scr-zone-picker-${width}.png`,fullPage:true});
    }
    console.log('PASS desktop/mobile placement, selection, accents, keyboard, free text, site scoping');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
