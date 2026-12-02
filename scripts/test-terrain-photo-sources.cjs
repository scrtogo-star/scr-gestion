const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(process.argv[2] || 'public/terrain/app.js','utf8');
const start=source.indexOf('function photoSourcePicker('),end=source.indexOf('\nfunction initSignaturePads(',start);
const messages={},buttons=[{disabled:false},{disabled:false}];let refreshes=0;
const ctx=vm.createContext({state:{photos:[],pickupPhotos:['existing']},document:{getElementById:id=>messages[id]||=( {textContent:''}),querySelectorAll:()=>buttons},localId:()=>String(Math.random()),imageFileToCompactDataUrl:async file=>{if(file==='bad')throw Error('Invalid');return 'data:'+file;},refreshPhotoList:()=>refreshes++});
vm.runInContext(source.slice(start,end),ctx);
async function add(files,pickup=false){const input={files,value:'selected'},event={currentTarget:input};const pending=ctx.addTerrainPhotos(event,pickup);event.currentTarget=null;await pending;return input;}
(async()=>{
 const html=ctx.photoSourcePicker('photoInput');assert.match(html,/id="photoInput" type="file" accept="image\/\*" multiple hidden/);assert.match(html,/id="photoInputCamera".*capture="environment"/);
 let input=await add(['one','two']);assert.equal(ctx.state.photos.length,2);assert.equal(input.value,'');assert.equal(refreshes,1);
 await add([]);assert.equal(ctx.state.photos.length,2);
 await add(['three']);assert.equal(ctx.state.photos.length,3);
 await add(['bad','four']);assert.equal(ctx.state.photos.length,4);assert(messages.photoInputMessage.textContent.includes('illisible'));
 await add(['a','b','c','d','e']);assert.equal(ctx.state.photos.length,8);assert(messages.photoInputMessage.textContent.includes('Limite'));
 await add(['new'],true);assert.deepEqual([...ctx.state.pickupPhotos],['existing','data:new']);
 await add([],true);assert.equal(ctx.state.pickupPhotos.length,2);
 await add(['a','b','c','d','e'],true);assert.equal(ctx.state.pickupPhotos.length,6);assert(buttons.every(b=>!b.disabled));
 console.log('PASS photo sources: camera vs library, native event after await, append, cancel, invalid image, limits, existing pickup photos preserved');
})().catch(error=>{console.error(error);process.exitCode=1});
