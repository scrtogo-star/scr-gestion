const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
function extract(source,name){const start=source.indexOf(`function ${name}(`); const end=source.indexOf('\nfunction ',start+1);return source.slice(start,end);}
const source=fs.readFileSync('server.js','utf8');
let warnings=[{reference:'EXT-1',reason:'Photo absente'}];
const context=vm.createContext({crypto,reportPhotoEvidence:()=>({photos:[],warnings})});
vm.runInContext(extract(source,'reportPhotoPreflight'),context);
const first=context.reportPhotoPreflight({id:'r'});
assert.equal(first.warnings.length,1);
assert.equal(context.reportPhotoPreflight({id:'r'}).warningToken,first.warningToken);
warnings=[{reference:'EXT-2',reason:'Photo absente'}];
assert.notEqual(context.reportPhotoPreflight({id:'r'}).warningToken,first.warningToken);
const app=fs.readFileSync('public/app.js','utf8');
async function testPublication(){
 let posts=0,confirmed='';
 const ui=vm.createContext({state:{reports:[{id:'r'}]},api:async(url,options)=>{
   if(options?.method==='POST'){posts++;assert.equal(JSON.parse(options.body).photoWarningToken,'reviewed');return {};}
   if(url.endsWith('/photo-check'))return {warnings:[{reference:'EXT-1',reason:'Photo absente'}],warningToken:'reviewed'};
   return {reports:[]};
 },confirm:text=>{confirmed=text;return false;},renderReports:()=>{}});
 vm.runInContext('async '+extract(app,'toggleReportPortalPublication'),ui);
 await ui.toggleReportPortalPublication('r',true);
 assert.equal(posts,0);assert(confirmed.includes('EXT-1'));
 ui.confirm=()=>true;
 await ui.toggleReportPortalPublication('r',true);
 assert.equal(posts,1);
 assert(source.includes('!pathname.endsWith("/photo-check")'));
 console.log('PASS: warning token changes, publication cancellation, explicit acknowledgement, route exclusion');
}
testPublication().catch(error=>{console.error(error);process.exitCode=1;});
