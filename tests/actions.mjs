import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
let exported,clicked,modalHTML='';const nodes=new Map();
const node=()=>({innerHTML:'',textContent:'',style:{},addEventListener(){},setAttribute(){},showModal(){},close(){}});
const ctx=vm.createContext({console,crypto,Blob,Intl,Date,setTimeout:()=>0,clearTimeout(){},URL:{createObjectURL(blob){exported=blob;return 'blob:qa'},revokeObjectURL(){}},window:{addEventListener(){}},document:{querySelector(s){if(!nodes.has(s))nodes.set(s,node());return nodes.get(s)},createElement(tag){return {click(){clicked={name:this.download,url:this.href}}}}},queueWorkspaceSave(){},location:{hash:'#overview'}});
vm.runInContext(fs.readFileSync(new URL('../app.js',import.meta.url),'utf8'),ctx);
vm.runInContext("db={horses:[{id:'h1',name:'Cedar'},{id:'h2',name:'Other'}],tasks:[{horse:'h1',title:'Own task'},{horse:'h2',title:'OTHER HORSE'}],logs:[{horse:'h1',notes:'Own entry'},{horse:'h2',notes:'OTHER HORSE'}]};exportHorse('h1')",ctx);
assert.equal(clicked.name,'cartis-Cedar-dossier.json');assert.equal(clicked.url,'blob:qa');const dossier=JSON.parse(await exported.text());assert.equal(dossier.horse.id,'h1');assert.equal(dossier.care.length,1);assert.equal(dossier.journal.length,1);assert(!JSON.stringify(dossier).includes('OTHER HORSE'));
vm.runInContext("openModal=(title,body)=>{capturedTitle=title;capturedBody=body};db.horses=[];addLog('Training')",ctx);assert.equal(ctx.capturedTitle,'Add a horse first');assert.match(ctx.capturedBody,/addHorse\(\)/);
console.log('Passed: horse export payload, filename, other-horse exclusion and no-horse daily-record onboarding.');
