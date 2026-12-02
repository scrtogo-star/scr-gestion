const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const cp = require('node:child_process');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const source = fs.readFileSync(process.env.SERVER_FILE || path.join(__dirname, '../server.js'), 'utf8');
function extract(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, name);
  const rest = source.slice(start);
  return rest.slice(0, rest.slice(1).search(/\n(?:async )?function /) + 1);
}
let rows = [], photoRows = [];
const context = vm.createContext({
  crypto, Date, Set, Map, Array,
  sqliteAll: query => query.includes('p.value AS photo') ? photoRows : rows,
  sqliteGet: () => ({email: 'demo@example.test'}),
  normalizeReport: r => r,
  isTechnician: user => user.role === 'technician',
  canManageDirectionScope: user => ['manager', 'admin', 'super_admin'].includes(user.role),
  reportStatuses: ['Brouillon', 'Soumis validation', 'Valide', 'Correction demandee'],
  sqlValue: value => "'" + String(value ?? '').replaceAll("'", "''") + "'",
  sqlIn: values => values.map(v => "'" + String(v).replaceAll("'", "''") + "'").join(','),
  reportPdfPhotoItems: photos => photos,
  hasNokChecklist: () => false,
  nextReportNumber: () => 'DEMO-PRINCIPAL',
});
vm.runInContext(['uniqueReportItems','consolidateReportsPayload','allowedReportStatusTransition','cleanTypeDetails','insertReport','reportListSqlColumns'].map(extract).join('\n'), context);
if (source.includes('function reportRecordedAssessment(')) vm.runInContext(extract('reportRecordedAssessment'), context);
function seed(n) {
  rows = Array.from({length:n}, (_, i) => ({id:String(i),clientName:'DEMO SERVAIR',siteAddress:'Site DEMO',visitDate:i%2?'2026-09-17':'2026-09-16',createdAt:'2026-09-17',reportNumber:`DEMO-${i}`,technicianId:'tech',reportType:'maintenance',status:'Brouillon',interventionStatus:'terminee',typeDetails:{},equipmentItems:[{reference:`EXT-${i}`,status:'conforme'}],anomalyItems:[],photos:[],signature:'signature individuelle'}));
  rows.sort((a,b)=>a.visitDate.localeCompare(b.visitDate));
}
function build() {
  return context.consolidateReportsPayload({reportIds:rows.map(r=>r.id),campaign:'DEMO maintenance septembre',clientName:'DEMO SERVAIR',siteAddress:'Site DEMO'}, {id:'direction',role:'manager'});
}
seed(2);
photoRows = [{sourceReportId:rows[0].id,sourceReportNumber:rows[0].reportNumber,photo:JSON.stringify({src:'data:image/png;base64,YQ==',category:'before',sourceReportId:'original-inspection',sourceReportNumber:'SOURCE-01'})}];
const linked = build().photos[0];
assert.equal(linked.equipmentRef,rows[0].equipmentItems[0].reference);
assert.equal(linked.sourceReportId,'original-inspection');
assert.equal(linked.sourceReportNumber,'SOURCE-01');
photoRows = [];
seed(1200);
const main = build();
assert.equal(main.equipmentItems.length,1200);
assert.equal(main.typeDetails._sourceReportIds.length,1200);
assert.equal(main.signature,'', 'Do not reuse an individual signature for the whole intervention');
assert.equal(context.allowedReportStatusTransition(main,{role:'manager'},'Valide'),'Valide');
assert.equal(context.allowedReportStatusTransition(main,{role:'technician',id:'direction'},'Valide'),'');
assert.equal(context.allowedReportStatusTransition({...rows[0],typeDetails:{_mainReportId:main.id}},{role:'manager'},'Valide'),'');
seed(2);rows[1].clientName='AUTRE';assert.throws(build,/seul client/);
seed(2);rows[1].siteAddress='AUTRE';assert.throws(build,/seul client/);
const multisiteRequest = {reportIds:rows.map(r=>r.id), campaign:'DEMO multisite', clientName:'DEMO SERVAIR', allSites:true};
rows[0].sourcePlanningId='PLAN-A'; rows[1].sourcePlanningId='PLAN-B';
const multisite = context.consolidateReportsPayload(multisiteRequest, {id:'direction',role:'manager'});
assert.equal(multisite.siteAddress,'Site DEMO / AUTRE');
assert.equal(multisite.typeDetails._allSites,true);
assert.equal(multisite.equipmentItems[0].siteAddress,'Site DEMO');
assert.equal(multisite.equipmentItems[1].siteAddress,'AUTRE');
assert.equal(multisite.sourcePlanningId,'');
assert.throws(()=>context.consolidateReportsPayload(multisiteRequest,{id:'tech',role:'technician'}),/Direction/);
rows[1].clientName='AUTRE CLIENT';
assert.throws(()=>context.consolidateReportsPayload(multisiteRequest,{id:'direction',role:'manager'}),/seul client/);
rows[1].clientName='DEMO SERVAIR'; rows[1].equipmentItems[0].reference=rows[0].equipmentItems[0].reference;
assert.throws(()=>context.consolidateReportsPayload(multisiteRequest,{id:'direction',role:'manager'}),/plusieurs contrôles/);
seed(2);rows[1].reportType='livraison';assert.throws(build,/seul client/);
seed(2);rows[0].sourcePlanningId='A';rows[1].sourcePlanningId='B';assert.throws(build,/plusieurs interventions/);
seed(2);rows[1].typeDetails._mainReportId='parent';assert.throws(build,/déjà rattaché/);
seed(2);rows[1].equipmentItems[0].reference=rows[0].equipmentItems[0].reference;assert.throws(build,/plusieurs contrôles/);
const request = {reportIds:rows.map(r=>r.id),campaign:'DEMO comparaison'};
rows[1].equipmentItems[0].status='critique';
const preview=context.consolidateReportsPayload({...request,preview:true},{id:'direction'});
assert.equal(preview.conflicts.length,1);
assert.equal(preview.equipmentCount,1);
assert.equal(preview.reportNumber,undefined);
const group=preview.conflicts[0];
const resolutions={[group.key]:{choice:group.controls[1].choice,reason:'Controle final confirme par le responsable'}};
assert.throws(()=>context.consolidateReportsPayload({...request,comparisonToken:preview.comparisonToken},{id:'direction'}),/Choisissez/);
assert.throws(()=>context.consolidateReportsPayload({...request,comparisonToken:preview.comparisonToken,resolutions:{[group.key]:{choice:'fake',reason:'test'}}},{id:'direction'}),/Choisissez/);
const resolved=context.consolidateReportsPayload({...request,comparisonToken:preview.comparisonToken,resolutions},{id:'direction'});
assert.equal(resolved.equipmentItems.length,1);
assert.equal(resolved.equipmentItems[0].status,'critique');
assert.equal(resolved.typeDetails._sourceReportIds.length,2);
assert.equal(resolved.typeDetails._controlResolutions[0].decidedBy,'direction');
for (const reason of ['', '   ', undefined]) {
  const optional=context.consolidateReportsPayload({...request,comparisonToken:preview.comparisonToken,resolutions:{[group.key]:{choice:group.controls[1].choice,reason}}},{id:'direction'});
  assert.equal(optional.equipmentItems.length,1);
  assert.equal(optional.typeDetails._controlResolutions[0].reason,'');
}
assert.equal(rows[0].equipmentItems.length,1);
rows[0].equipmentItems[0].status='anomalie';
assert.throws(()=>context.consolidateReportsPayload({...request,comparisonToken:preview.comparisonToken,resolutions},{id:'direction'}),/actualisez/);
assert.equal(context.cleanTypeDetails({_mainReportId:'fake',consolidated:'true',vehicle:'DEMO'})._mainReportId,undefined);
assert.equal(context.cleanTypeDetails({consolidated:'true'}).consolidated,undefined);

// Exercise the actual insertion transaction against a disposable SQLite database.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scr-consolidation-test-'));
const db=path.join(dir,'test.sqlite');
const sql = text => cp.execFileSync('sqlite3',[db],{input:text,encoding:'utf8',stdio:['pipe','pipe','pipe']});
const schemaStart=source.indexOf('CREATE TABLE IF NOT EXISTS reports (');
assert.ok(schemaStart>0);
sql(source.slice(schemaStart,source.indexOf(');',schemaStart)+2));
context.sqliteExec=sql;
seed(2);
rows.forEach(r=>context.insertReport(r));
let report=build();
context.insertReport(report,report.typeDetails._sourceReportIds);
assert.equal(sql("SELECT COUNT(*) FROM reports WHERE json_extract(typeDetails,'$._mainReportId') IS NOT NULL;").trim(),'2');
assert.equal(sql("SELECT COUNT(*) FROM reports WHERE status='Brouillon';").trim(),'3');
const listed = sql(`SELECT json_extract(typeDetails, '$._globalValidation') FROM (SELECT ${context.reportListSqlColumns('r')} FROM reports r) WHERE id='${report.id}';`);
assert.equal(listed.trim(),'1','List API must expose global approval marker');
sql("CREATE TRIGGER fail_link BEFORE UPDATE ON reports BEGIN SELECT RAISE(ABORT,'TEST_ROLLBACK'); END;");
report={...report,id:'rollback-test'};
assert.throws(()=>context.insertReport(report,['0','1']),/TEST_ROLLBACK/);
assert.equal(sql("SELECT COUNT(*) FROM reports WHERE id='rollback-test';").trim(),'0');
sql('CREATE TABLE users (id TEXT, name TEXT, email TEXT);');
seed(2);
rows.forEach(r=>{r.id='sql-'+r.id;r.equipmentItems[0].photo='original-image';r.photos=[{src:'data:image/jpeg;base64,DEMO',category:'anomaly'}];context.insertReport(r)});
context.sqliteAll=text=>JSON.parse(cp.execFileSync('sqlite3',['-json',db],{input:text,encoding:'utf8'})||'[]');
context.normalizeReport=r=>({...r,typeDetails:JSON.parse(r.typeDetails),equipmentItems:JSON.parse(r.equipmentItems),anomalyItems:JSON.parse(r.anomalyItems),photos:JSON.parse(r.photos)});
const lightMain=build();
assert.equal(lightMain.equipmentItems.length,2);
assert.equal(lightMain.equipmentItems[0].photo,undefined);
assert.equal(lightMain.photos.length,2);
assert.equal(sql("SELECT json_extract(equipmentItems, '$[0].photo') FROM reports WHERE id='sql-0';").trim(),'original-image');
console.log('PASS: 1200 controls retained; single global approval; scope/duplicate guards; reserved metadata; source statuses preserved; atomic rollback.');

// Revisions reuse existing source controls without modifying the validated original.
sql('DROP TRIGGER fail_link;');
sql('CREATE TABLE clients (name TEXT, email TEXT);');
context.sqliteGet = query => context.sqliteAll(query)[0] || null;
context.getVisibleReport = id => {
  const row = context.sqliteGet(`SELECT * FROM reports WHERE id=${context.sqlValue(id)};`);
  return row ? context.normalizeReport(row) : null;
};
const base = {...lightMain, id:'revision-base', status:'Valide'};
context.insertReport(base, base.typeDetails._sourceReportIds);
const oldData = sql("SELECT * FROM reports WHERE id IN ('revision-base','sql-0','sql-1') ORDER BY id;");
const newer = {...rows[0], id:'new-control',visitDate:'2026-09-22',status:'Soumis validation',equipmentItems:[{reference:rows[0].equipmentItems[0].reference,status:'surveillance'}],typeDetails:{}};
context.insertReport(newer);
const revisionRequest = {revisionOf:base.id,reportIds:[newer.id],campaign:'DEMO nouvelle version'};
const direction = {id:'direction',role:'manager'};
assert.throws(()=>context.consolidateReportsPayload(revisionRequest,{id:'tech',role:'technician'}),/validé/);
const revisionPreview = context.consolidateReportsPayload({...revisionRequest,preview:true}, direction);
assert.equal(revisionPreview.sourceCount,3,'Original controls automatically included');
assert.equal(revisionPreview.equipmentCount,2);
assert.equal(revisionPreview.conflicts.length,1);
assert.throws(()=>context.consolidateReportsPayload(revisionRequest,direction),/comparaison/);
const revisionGroup = revisionPreview.conflicts[0];
const revisionPayload = {...revisionRequest,comparisonToken:revisionPreview.comparisonToken,resolutions:{[revisionGroup.key]:{choice:'new-control:0'}}};
const revision = context.consolidateReportsPayload(revisionPayload,direction);
assert.equal(revision.typeDetails._revisionOf,base.id);
assert.equal(revision.typeDetails._revisionNumber,2);
assert.equal(revision.status,'Brouillon');
assert.equal(revision.signature,'');
assert.equal(revision.equipmentItems.find(item=>item.sourceReportId==='new-control').status,'surveillance');
context.insertReport(revision,revision.typeDetails._sourceReportIds);
assert.equal(sql("SELECT * FROM reports WHERE id IN ('revision-base','sql-0','sql-1') ORDER BY id;"),oldData);
assert.equal(sql("SELECT json_extract(typeDetails,'$._mainReportId') FROM reports WHERE id='new-control';").trim(),revision.id);
assert.throws(()=>context.consolidateReportsPayload({...revisionRequest,preview:true},direction),/existe déjà/);
assert.throws(()=>context.insertReport({...revision,id:'duplicate-revision'},revision.typeDetails._sourceReportIds),/CHECK/);
assert.equal(sql("SELECT count(*) FROM reports WHERE id='duplicate-revision';").trim(),'0');
assert.equal(sql(`SELECT json_extract(typeDetails,'$._revisionOf') FROM (SELECT ${context.reportListSqlColumns('r')} FROM reports r) WHERE id='${revision.id}';`).trim(),base.id);
sql(`UPDATE reports SET status='Valide' WHERE id='${revision.id}';`);
const nextPreview=context.consolidateReportsPayload({revisionOf:revision.id,reportIds:[],campaign:'DEMO V3',preview:true},direction);
assert.equal(nextPreview.sourceCount,3,'Next revision can reuse sources from previous generations');
console.log('PASS: revisions preserve originals and source signatures/statuses, include old controls, compare conflicts, reject duplicates atomically and support revision chains.');
// Merge principal snapshots; never change originals or their source relationships.
const parent2={...base,id:'merge-parent-2',reportNumber:'DEMO-P2',status:'Brouillon',sourcePlanningId:'PLAN2'};
context.insertReport(parent2);
const parent3={...base,id:'merge-parent-3',reportNumber:'DEMO-P3',status:'Brouillon',equipmentItems:[{reference:'EXT-EXTRA',status:'conforme'}]};
context.insertReport(parent3);
const mergeRequest={mergeMain:true,reportIds:[base.id,parent2.id,parent3.id],campaign:'DEMO regroupement BB'};
const beforeMerge=sql('SELECT * FROM reports ORDER BY id;');
assert.throws(()=>context.consolidateReportsPayload({...mergeRequest,preview:true},{id:'tech',role:'technician'}),/Direction/);
const mp=context.consolidateReportsPayload({...mergeRequest,preview:true},direction);
assert.equal(mp.sourceCount,3);
assert.equal(mp.equipmentCount,3);
assert.equal(mp.conflicts.length,2);
assert.throws(()=>context.consolidateReportsPayload(mergeRequest,direction),/comparaison/);
const mr=Object.fromEntries(mp.conflicts.map(g=>[g.key,{choice:g.controls[0].choice}]));
const merged=context.consolidateReportsPayload({...mergeRequest,comparisonToken:mp.comparisonToken,resolutions:mr},direction);
assert.equal(merged.status,'Brouillon');
assert.equal(merged.equipmentItems.length,3);
assert.equal(merged.typeDetails._mergedReportIds.length,3);
assert.equal(merged.recommendations,'');
context.insertReport(merged,merged.typeDetails._sourceReportIds);
assert.equal(sql(`SELECT * FROM reports WHERE id != '${merged.id}' ORDER BY id;`),beforeMerge);
assert.throws(()=>context.insertReport({...merged,id:'repeat-merge'},merged.typeDetails._sourceReportIds),/CHECK/);
assert.equal(sql("SELECT count(*) FROM reports WHERE id='repeat-merge';").trim(),'0');
sql("UPDATE reports SET summary='changed' WHERE id='merge-parent-2';");
assert.throws(()=>context.consolidateReportsPayload({...mergeRequest,comparisonToken:mp.comparisonToken,resolutions:mr},direction),/comparaison/);
console.log('PASS principal merge: three originals intact, conflicts resolved, stale preview rejected, repeated insert rolled back, blank signature and draft.');
fs.rmSync(dir,{recursive:true,force:true});
