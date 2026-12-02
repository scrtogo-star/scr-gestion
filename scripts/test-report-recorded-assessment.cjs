const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync(require('node:path').join(__dirname, '../server.js'), 'utf8');
const start = source.indexOf('function reportRecordedAssessment(');
const end = source.indexOf('\nfunction interventionReportPdfPayload', start);
const context = vm.createContext({ hasNokChecklist: item => Object.values(item.checklist || {}).includes('NOK') });
vm.runInContext(source.slice(start, end), context);
const report = {
  equipmentItems: [
    { assetCode: 'A', status: 'conforme', notes: 'Pictogramme illisible' },
    { assetCode: 'B', status: 'surveillance', checklist: { body: 'NOK' } },
    { assetCode: 'C', status: 'critique' },
    { assetCode: 'D', status: 'inconnu' }
  ],
  anomalyItems: [
    { equipmentRef: 'B', status: 'ouverte', recommendation: '' },
    { equipmentRef: 'B', status: 'ouverte', recommendation: 'À contrôler' },
    { equipmentRef: 'C', status: 'cloturee' }
  ]
};
const before = JSON.stringify(report);
const result = context.reportRecordedAssessment(report);
assert.match(result.summary, /1 en surveillance/);
assert.match(result.summary, /1 autre/);
assert.match(result.anomalies, /2 anomalie\(s\).*1 équipement/);
assert.equal(result.reserves.length, 1);
assert.match(result.reserves[0], /Pictogramme illisible/);
assert.equal(result.missingRecommendations, 1);
assert.equal(JSON.stringify(report), before, 'Source controls must remain unchanged');
assert.match(context.reportRecordedAssessment({}).summary, /0 équipement/);
console.log('Report assessment: OK (counts, reserves, recommendations, immutable sources)');
