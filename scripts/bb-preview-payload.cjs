// Load pure PDF helpers without starting the server or accessing its database.
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('server.js', 'utf8');
const context = vm.createContext({ reportTypes: {} });
for (const match of source.matchAll(/^function \w+\([^\n]*\) \{[\s\S]*?^\}/gm)) {
  vm.runInContext(match[0], context);
}
context.requestBaseUrl = () => 'https://app.scrtogo.com';
const graph = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const report = graph.find(row => row.id === '82c52ce7-cef4-46b8-a141-15a7e6fdaf60');
const payload = context.interventionReportPdfPayload(report, {}, 'client', 'client-complete');
payload.report.template = 'carlito';
fs.writeFileSync(process.argv[3], JSON.stringify(payload));
console.log(JSON.stringify({ equipments: payload.equipments.length, anomalies: payload.anomalies.length }));
