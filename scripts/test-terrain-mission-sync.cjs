const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('public/terrain/app.js','utf8');
function fn(name){const match=source.match(new RegExp('^(?:async )?function '+name+'\\([^]*?^\\}','m'));assert(match,name);return match[0];}
const calls=[];
let fail=true;
const context=vm.createContext({
  FormData:class{constructor(form){return Object.entries(form.values);}},
  localId:()=> 'demo-mission-123456',interventionProfile:()=>({showChecks:false}),
  computedState:()=> 'Conforme',cleanTerrainPhotosForPayload:()=>[{src:'photo-demo',category:'control'}],
  significantPhotoCategories:new Set(['anomaly']),buildMissionSummary:()=> 'Visite DEMO',
  reportTypeFromInterventionType:()=> 'visite_chantier',today:()=> '2026-10-13',timeFromIso:()=> '10:00',
  state:{user:{name:'Technicien DEMO'},technicianSignature:'',clientSignature:''},
  api:async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});if(url.endsWith('/status')&&fail){fail=false;throw Error('reseau interrompu');}return{report:{id:'demo-mission-123456',status:url.endsWith('/status')?'Soumis validation':'Brouillon'}};}
});
vm.runInContext(fn('buildMissionSyncItem')+'\n'+fn('syncQueueItem'),context);
(async()=>{
 const item=context.buildMissionSyncItem({values:{clientName:'CLIENT DEMO',siteAddress:'SITE DEMO',interventionType:'Visite chantier',visitDate:'2026-10-13'},querySelectorAll:()=>[]});
 assert.equal(item.type,'mission-report');assert.equal(item.missionPayload.photos.length,1);
 assert.equal(item.missionPayload.equipmentItems.length,0);
 const stored=JSON.parse(JSON.stringify(item));
 await assert.rejects(context.syncQueueItem(stored),/interrompu/);
 await context.syncQueueItem(stored);
 assert.equal(calls[0].body.clientSyncId,calls[2].body.clientSyncId);
 assert.equal(calls[3].body.status,'Soumis validation');
 const server=fs.readFileSync('server.js','utf8');
 const route=server.slice(server.indexOf('if (pathname === "/api/reports" && req.method === "POST")'));
 assert(route.indexOf('duplicate: true')<route.indexOf('id: useClientSyncId'));
 console.log('PASS mission sans QR, photos, persistance JSON, reprise apres rupture reseau, identifiant stable, soumission');
})().catch(e=>{console.error(e);process.exitCode=1;});
