const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH || '/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'public/app.js'),'utf8');
function extract(name){const rest=source.slice(source.indexOf(`function ${name}(`));return rest.slice(0,rest.slice(1).search(/\n(?:async )?function /)+1);}
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try {
 const page=await browser.newPage();
 await page.setContent('<main id="view"></main>');
 await page.addStyleTag({content:fs.readFileSync(path.join(root,'public/tokens.css'),'utf8')+fs.readFileSync(path.join(root,'public/styles.css'),'utf8')});
 await page.addScriptTag({content:`
 const state={clients:[{id:'A',name:'ARCEP'}]};
 const escapeHtml=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
 const roleCanSeeCommercial=()=>true, inlineIcon=()=>'', tablePanel=()=>'', clientDocumentsHintPanel=()=>'', formatDate=v=>v;
 let files=[], fail=false; window.confirm=()=>true;
 const fileToDataUrl=async()=> 'data:application/pdf;base64,JVBERi0=';
 const api=async(url,opts)=>{
  if(fail){fail=false;throw Error('Erreur de test');}
  if(url.includes('portal-publications')) {files[0].published=JSON.parse(opts.body).published;return {};}
  if(opts?.method==='POST'){files=[{id:'f',name:JSON.parse(opts.body).name,createdAt:'2026-10-13',url:'/test.pdf',published:false}];return {file:files[0]};}
  return {files};
 };
 ${extract('clientDossierContent')}
 ${extract('bindClientDocuments')}
 document.querySelector('#view').innerHTML=clientDossierContent('documents',{client:state.clients[0],quotes:[],invoices:[],opportunities:[],reports:[]});
 bindClientDocuments();
 `});
 await page.getByText('Aucun document ajouté.').waitFor();
 await page.locator('input[type=file]').setInputFiles({name:'Attestation ARCEP.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-TEST')});
 await page.getByRole('button',{name:'Ajouter au dossier'}).click();
 await page.getByRole('cell',{name:'Interne',exact:true}).waitFor();
 await page.getByRole('button',{name:'Publier sur le portail',exact:true}).click();
 await page.getByRole('cell',{name:'Publié sur le portail',exact:true}).waitFor();
 await page.getByRole('button',{name:'Masquer du portail'}).click();
 await page.getByRole('cell',{name:'Interne',exact:true}).waitFor();
 for(const width of [1100,768]){
  await page.setViewportSize({width,height:850});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal overflow');
  await page.screenshot({path:'/tmp/client-documents-'+width+'.png',fullPage:true});
 }
 await page.evaluate(()=>{fail=true;bindClientDocuments();});
 await page.getByRole('button',{name:'Réessayer'}).click();
 await page.getByRole('cell',{name:'Interne',exact:true}).waitFor();
 console.log('PASS: upload, internal status, publish, hide, retry, desktop/tablet screenshots.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
