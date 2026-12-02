const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createRequire} = require('node:module');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(process.env.SERVER_FILE || path.join(root,'server.js'),'utf8');
const end = source.lastIndexOf('\nensureDb();');
if (end < 0) throw Error('Server bootstrap boundary missing');
const nativeRequire = createRequire(path.join(root,'server.js'));
const readOnlyFs = new Proxy(fs,{get(target,key) {
  if (/^(write|append|mkdir|rm|unlink|rename|copy|createWrite|truncate|chmod|chown)/.test(key)) return () => {throw Error('Read-only preview');};
  return target[key];
}});
const context = vm.createContext({require:name=>name==='fs'?readOnlyFs:nativeRequire(name),__dirname:root,process:{env:{}},console,Buffer,URL,setTimeout,clearTimeout});
vm.runInContext(source.slice(0,end),context);
module.exports = context;
if (require.main === module) {
context.input = JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const payload=vm.runInContext("interventionReportPdfPayload(normalizeReport(input), {headers:{host:'app.scrtogo.com','x-forwarded-proto':'https'},socket:{}}, 'client', 'client-complete')",context);
payload.report.template='carlito';
payload.report.include_photo_appendix=true;
fs.writeFileSync(process.argv[3],JSON.stringify(payload),{mode:0o600});
console.log(JSON.stringify({equipment:payload.equipments.length,anomalies:payload.anomalies.length,states:payload.equipments.reduce((r,x)=>(r[x.status]=(r[x.status]||0)+1,r),{})}));
}
