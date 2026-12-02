const fs=require('fs'),assert=require('assert/strict');
const {chromium}=require('playwright');
const source=fs.readFileSync('public/app.js','utf8');
function fn(n){const a=source.indexOf('function '+n+'(');return source.slice(a,source.indexOf('\nfunction ',a+1));}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});try{
const page=await browser.newPage({viewport:{width:390,height:844}});
await page.setContent(`<style>${fs.readFileSync('public/tokens.css','utf8')}${fs.readFileSync('public/styles.css','utf8')}</style><main style="padding:12px"></main>`);
await page.addScriptTag({content:`var manager=false;var roleCanManageDirectionScope=()=>manager;var escapeHtml=v=>String(v||'');var workshopStatusTone=()=>'';var workshopStatusLabel=s=>s;var workshopOrderItemFlow=()=>'';var WORKSHOP_STATUSES={reception:'Reçu',controle_qualite:'Contrôle qualité',pret_livraison:'Prêt à livrer',restitue:'Restitué'};var workshopSuggestedNextStatus=s=>s==='controle_qualite'?'pret_livraison':null;${fn('workshopStatusAllowed')}\n${fn('workshopOrderItemDetail')}`});
for(const manager of [false,true]){
 await page.evaluate(value=>{window.manager=value;document.querySelector('main').innerHTML=workshopOrderItemDetail({}, {id:'DEMO',status:'controle_qualite',equipmentCode:'EXT-DEMO-001',equipmentType:'Poudre ABC',capacity:'9 kg'});},manager);
 assert.equal(await page.locator('option[value=pret_livraison]').count(),manager?1:0);
 assert.equal(await page.locator('[data-workshop-item-next-status]').count(),manager?1:0);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 await page.screenshot({path:`/tmp/workshop-safety-${manager?'direction':'technicien'}.png`,fullPage:true});
}
console.log('PASS mobile form: technician final actions hidden, Direction actions available, no horizontal overflow');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
