const fs=require('fs'),path=require('path'),os=require('os'),assert=require('assert/strict'),{spawn}=require('child_process');
const {chromium}=require('/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scr-crm-browser-'));
fs.copyFileSync('server.js',path.join(dir,'server.js'));
for(const entry of ['scripts','public'])fs.symlinkSync(path.resolve(entry),path.join(dir,entry),'dir');
const port=4192;
const server=spawn(process.execPath,[path.join(dir,'server.js')],{env:{...process.env,PORT:String(port),HOST:'127.0.0.1',DISABLE_SEED_USERS:'0'},stdio:['ignore','pipe','pipe']});
let logs='';server.stdout.on('data',s=>logs+=s);server.stderr.on('data',s=>logs+=s);
(async()=>{
 let browser;
 try{
  for(let i=0;i<60;i++){try{if((await fetch(`http://127.0.0.1:${port}/`)).ok)break;}catch{} await new Promise(r=>setTimeout(r,250));if(i===59)throw Error(logs);}
  browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.locator('#loginForm [name=email]').fill('commercial@scr.local');await page.locator('#loginForm [name=password]').fill('vente123');await page.locator('#loginForm [type=submit]').click();
  await page.waitForFunction(()=>typeof state!=='undefined'&&state.user);
  await page.evaluate(async()=>{await ensureViewData('commercial');state.view='commercial';renderShell();});
  await page.getByRole('button',{name:'Nouvelle opportunité',exact:true}).click();
  await page.locator('dialog [name=client]').fill('PROSPECT CRM TEST');
  await page.locator('dialog [name=contactName]').fill('Responsable HSE');
  await page.locator('dialog [name=contactEmail]').fill('test@example.com');
  await page.locator('dialog [name=need]').fill('Maintenance des extincteurs');
  await page.locator('dialog [name=nextAction]').fill('Préparer une offre');
  await page.locator('dialog [name=nextFollowUp]').fill('2026-10-20');
  await page.locator('dialog [type=submit]').click();
  await page.locator('#crm-activity').waitFor();
  await page.locator('#crm-activity [name=body]').fill('NOTE STRICTEMENT INTERNE TEST');await page.locator('#crm-activity [type=submit]').click();
  await page.locator('#crm-history').getByText('NOTE STRICTEMENT INTERNE TEST').waitFor();
  await page.locator('#crm-activity [name=kind]').selectOption('task');await page.locator('#crm-activity [name=body]').fill('Rappeler le client');await page.locator('#crm-activity [name=dueDate]').fill('2026-10-20');await page.locator('#crm-activity [type=submit]').click();
  await page.locator('[data-crm-complete]').waitFor();
  await page.screenshot({path:'/tmp/scr-crm-dossier.png',fullPage:true});
  await page.locator('[data-crm-quote]').click();
  assert.equal(await page.locator('#quoteClient').inputValue(),'PROSPECT CRM TEST');
  assert.equal(await page.locator('#quoteForm [name=notes]').inputValue(),'');
  await page.locator('[data-quotes-back]').click();
  await page.locator('[data-crm-tab="today"]').click();await page.getByText('Rappeler le client',{exact:true}).waitFor();
  await page.locator('[data-crm-tab="pipeline"]').click();
  await page.locator('[data-crm-search]').pressSequentially('PROSPECT CRM TEST');
  assert.equal(await page.locator('[data-crm-search]').inputValue(),'PROSPECT CRM TEST');
  assert.equal(await page.locator('[data-crm-open]').count(),1);
  await page.screenshot({path:'/tmp/scr-crm-pipeline-desktop.png',fullPage:true});
  await page.setViewportSize({width:768,height:1024});await page.screenshot({path:'/tmp/scr-crm-pipeline-tablet.png',fullPage:true});
  await page.locator('[data-crm-open]').click();await page.locator('[data-crm-complete]').click();await page.getByText('Terminée',{exact:false}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS full browser isolated server: prospect creation, saved private note, task/relance, linked quote without internal notes, search typing, task completion, desktop/tablet.');
 } finally {if(browser)await browser.close();server.kill('SIGTERM');await new Promise(r=>server.exitCode!==null?r():server.once('exit',r));fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e,logs.slice(-1500));process.exitCode=1});
