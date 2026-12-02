const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const source = fs.readFileSync(require('node:path').join(__dirname, '../server.js'), 'utf8');
function extract(name) {
  const start = source.search(new RegExp(`(?:async )?function ${name}\\(`));
  assert(start >= 0);
  const rest = source.slice(start);
  return rest.slice(0,rest.slice(1).search(/\n(?:async )?function /)+1);
}
let body={}, result, writes=0, stored=null, publication=null;
const ctx=vm.createContext({crypto, URL, Date, encodeURIComponent,
  canManagePortal:u=>u.role==='manager', isClientPortalUser:u=>u.role==='client',
  portalAccessRowsFor:u=>[{clientId:u.clientId,siteId:''}],
  sqlValue:v=>`'${v}'`, readBody:async()=>body,
  send:(res,status,data)=>{result={status,data};}, addDossierEvent:()=>{},
  sqliteGet:q=>{
    if(q.includes('FROM clients')) return q.includes("'A'")||q.includes("'B'")?{id:'valid'}:null;
    if(q.includes('FROM client_sites')) return null;
    if(q.includes('FROM uploaded_files')) return stored;
    if(q.includes('FROM portal_publications')) return publication;
  },
  sqliteAll:q=> q.includes('published = 1') ? (publication?.published ? [publication]:[]) : [],
  sqliteExec:()=>{writes++;},
  storeUploadedFile:args=>{writes++;stored={id:'file1',scope:args.scope,uploadedBy:'manager'}; return stored;}
});
vm.runInContext(['clientDocumentScope','handleClientDocumentsApi','handlePortalPublicationApi','canAccessUploadedFile'].map(extract).join('\n'),ctx);
(async()=>{
  const manager={id:'manager',role:'manager'};
  const url=new URL('http://test/api/client-documents?clientId=A');
  await ctx.handleClientDocumentsApi({method:'POST'},{},{role:'client'},url);
  assert.equal(result.status,403); assert.equal(writes,0);
  await ctx.handleClientDocumentsApi({method:'POST'},{},manager,new URL('http://test?clientId=unknown'));
  assert.equal(result.status,404); assert.equal(writes,0);
  body={name:'document.pdf',dataUrl:'test'};
  await ctx.handleClientDocumentsApi({method:'POST'},{},manager,url);
  assert.equal(result.status,201); assert.equal(result.data.file.published,false);
  assert.equal(stored.scope,ctx.clientDocumentScope('A'));
  assert.equal(ctx.canAccessUploadedFile({id:'client',role:'client',clientId:'A'},stored),false);
  body={resourceType:'file',resourceId:'file1',clientId:'B',published:true};
  await ctx.handlePortalPublicationApi({}, {}, manager);
  assert.equal(result.status,400); assert.equal(writes,1);
  body.clientId='A'; body.siteId='foreign-site';
  await ctx.handlePortalPublicationApi({}, {}, manager);
  assert.equal(result.status,400); assert.equal(writes,1);
  body.siteId='';
  await ctx.handlePortalPublicationApi({}, {}, manager);
  assert.equal(result.status,200); publication=result.data.publication;
  assert.equal(ctx.canAccessUploadedFile({id:'client',role:'client',clientId:'A'},stored),true);
  assert.equal(ctx.canAccessUploadedFile({id:'client',role:'client',clientId:'B'},stored),false);
  body.published=false;
  await ctx.handlePortalPublicationApi({}, {}, manager);
  assert.equal(result.status,200); publication=result.data.publication;
  assert.equal(ctx.canAccessUploadedFile({id:'client',role:'client',clientId:'A'},stored),false);
  console.log('PASS: upload internal by default, role checks, unknown client, cross-client/site rejection, publish/access/hide.');
})().catch(e=>{console.error(e);process.exitCode=1;});
