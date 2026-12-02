const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('public/terrain/app.js','utf8');
function fn(name){const start=source.indexOf('function '+name+'(');const next=/\n(?:async )?function /.exec(source.slice(start+1));return source.slice(start,start+1+next.index);}
const config=source.slice(source.indexOf('const interventionProfiles ='),source.indexOf('const photoCategoryOptions ='));
const sections=source.slice(source.indexOf('const fm200Sections ='),source.indexOf('function fm200FieldsHtml('));
const ctx=vm.createContext({escapeHtml:s=>String(s??''),document:{querySelector:()=>null}});
vm.runInContext(config+sections+['interventionProfile','interventionDetailField','fm200FieldsHtml','fm200BottleHtml','validateFm200Form','missionDetailLabel','reportTypeFromInterventionType'].map(fn).join('\n'),ctx);
const profile=ctx.interventionProfile('Maintenance système FM-200');
assert.equal(profile.showChecks,false);
assert.equal(profile.updatesMaintenance,true);
const html=ctx.fm200FieldsHtml(profile);
assert(html.includes('Non vérifié</option>'));
assert(html.includes('name="fmEtatFinal" required'));
assert(html.includes('name="fmB1Pression"'));
assert(!html.includes('2,5'));
assert(ctx.fm200BottleHtml(2).includes('fmB2Identification'));
assert.equal(ctx.reportTypeFromInterventionType(profile.title),'maintenance');
assert(ctx.missionDetailLabel('fmCheck4_4').includes('ventilation'));
for(const [value,check,valid] of [['Conforme','Non vérifié',false],['Conforme','Non conforme',false],['Conforme','Conforme',true],['Maintenance requise','Non conforme',true]]){
 let error='';const final={value,setCustomValidity:v=>error=v};
 const form={querySelector:s=>s.includes('interventionType')?{value:profile.title}:s.includes('fmEtatFinal')?final:{},querySelectorAll:()=>[{value:check}],reportValidity:()=>!error};
 assert.equal(ctx.validateFm200Form(form),valid);
}
vm.runInContext(fn('terrainIsFm200'),ctx);
for(const equipmentType of ['FM200','Système FM-200','FM 200']) assert(ctx.terrainIsFm200({equipmentType}));
assert.equal(ctx.terrainIsFm200({equipmentType:'Extincteur poudre ABC'}),false);
assert(source.includes('type === initialType ? "selected"'));
assert(source.includes('terrainIsFm200(asset) ? "Maintenance système FM-200" : "Contrôle périodique"'));
assert(fs.readFileSync('public/terrain/styles.css','utf8').includes('#interventionSpecificFields[hidden] { display: none !important; }'));
console.log('PASS FM200: dedicated fields, bottles, neutral defaults, required conclusion, incomplete conformity blocked, maintenance mapping, existing default preserved');
