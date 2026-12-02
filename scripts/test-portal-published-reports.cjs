const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const source = fs.readFileSync('server.js', 'utf8');
const fn = source.slice(source.indexOf('function portalPublishedReports('), source.indexOf('function portalDocumentRows('));
const setup = `
CREATE TABLE reports(id TEXT, technicianId TEXT, status TEXT, siteAddress TEXT, createdAt TEXT, anomalyItems TEXT, equipmentItems TEXT);
CREATE TABLE users(id TEXT, name TEXT);
CREATE TABLE portal_publications(resourceId TEXT,resourceType TEXT,published INTEGER,clientId TEXT,siteId TEXT);
INSERT INTO reports VALUES ('allowed','','Valide','Site A','2026-09-25','[{"status":"ouverte"},{"status":"cloturee"}]','[{"assetId":"a1","assetCode":"EXT-1","internalNote":"SECRET"}]');
INSERT INTO reports VALUES ('draft','','Brouillon','Site A','2026-09-25','[]','[]');
INSERT INTO reports VALUES ('other-client','','Valide','Site B','2026-09-25','[]','[]');
INSERT INTO reports VALUES ('other-site','','Valide','Site B','2026-09-25','[]','[]');
INSERT INTO portal_publications VALUES ('allowed','report',1,'client-a','site-a'),('draft','report',1,'client-a','site-a'),('other-client','report',1,'client-b','site-b'),('other-site','report',1,'client-a','site-b');
`;
const quote = v => `'${String(v).replaceAll("'", "''")}'`;
const ctx = vm.createContext({
  portalSiteRows: () => [{name:'Site A',address:'Adresse A'}],
  sqlValue: quote, sqlIn: a => a.map(quote).join(','),
  reportListSqlColumns: () => 'r.id, r.status',
  normalizeReport: r => r,
  parseJsonField: (s, fallback) => s ? JSON.parse(s) : fallback,
  sqliteAll: sql => JSON.parse(execFileSync('sqlite3', ['-json', ':memory:'], {input:setup + sql,encoding:'utf8'}) || '[]')
});
vm.runInContext(fn, ctx);
const result = ctx.portalPublishedReports({selectedClient:{id:'client-a'},restrictedSiteIds:['site-a']});
assert.equal(result.length,1);
assert.equal(result[0].id,'allowed');
assert.equal(result[0].openAnomalyCount,1);
assert.equal(result[0].equipmentRefs[0].assetId,'a1');
assert.equal(JSON.stringify(result).includes('SECRET'),false);
console.log('PASS: published validated reports, client/site scope, anomaly count, minimal equipment references');
