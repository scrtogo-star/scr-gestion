const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const src=fs.readFileSync('public/app.js','utf8');
const fn=name=>src.match(new RegExp('^(?:async )?function '+name+'\\([^]*?^\\}','m'))[0];
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try {
  const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent('<main id="view"></main>');
  await page.addScriptTag({content:`
   const state={opportunities:[],reports:[],clients:[],commercialEditId:''};
   const escapeHtml=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
   let requests=[], fail=false;
   async function api(url,options){requests.push({url,method:options?.method});if(!options)throw Error('Second chargement interdit');await new Promise(r=>setTimeout(r,50));if(fail)throw Error('Connexion interrompue');return {opportunity:{...JSON.parse(options.body),id:'demo-opportunity'}};}
   ${['commercialFormFields','quoteRecipientHtml','saveOpportunity'].map(fn).join('\n')}
   function renderCommercial(){const edit=state.opportunities.find(o=>o.id===state.commercialEditId);document.querySelector('#view').innerHTML='<form id="commercialForm"><input name="id" type="hidden" value="'+(edit?.id||'')+'">'+commercialFormFields(edit)+'<button type="submit">Enregistrer</button><p id="commercialMessage"></p></form><div id="pipeline">'+state.opportunities.map(o=>escapeHtml(o.client)).join(',')+'</div>'+quoteRecipientHtml('');document.querySelector('form').addEventListener('submit',saveOpportunity);}
   renderCommercial();
  `});
  await page.locator('#commercialForm [name=client]').fill('PROSPECT DEMO');
  await page.locator('[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#commercialMessage').textContent.includes('Opportunité enregistrée'));
  assert.equal(await page.locator('#pipeline').innerText(),'PROSPECT DEMO');
  assert.equal(await page.locator('#quoteRecipients option').getAttribute('value'),'PROSPECT DEMO');
  assert.equal(await page.evaluate(()=>state.clients.length),0);
  await page.locator('#commercialForm [name=client]').fill('PROSPECT CORRIGE');
  await page.locator('[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#pipeline').textContent==='PROSPECT CORRIGE');
  assert.deepEqual(await page.evaluate(()=>requests.map(r=>r.method)),['POST','PATCH']);
  assert.equal(await page.evaluate(()=>state.opportunities.length),1);
  await page.evaluate(()=>fail=true);
  await page.locator('#commercialForm [name=client]').fill('SAISIE A CONSERVER');
  await page.locator('[type=submit]').click();
  await page.getByRole('alert').waitFor();
  assert.equal(await page.locator('#commercialForm [name=client]').inputValue(),'SAISIE A CONSERVER');
  assert.equal(await page.locator('[type=submit]').isEnabled(),true);
  assert.deepEqual(errors,[]);
  console.log('PASS creation, affichage immediat, prospect devis, modification sans doublon, erreur visible et saisie conservee');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
