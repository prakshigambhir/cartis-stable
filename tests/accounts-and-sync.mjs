import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const rows=new Map(),writes=[];let active='A',failNext=false,gate=null;
const node=()=>({textContent:'',innerHTML:'',hidden:true,className:'',classList:{toggle(){}},setAttribute(){},append(){},close(){}});
const nodes=new Map();const document={querySelector(selector){if(!nodes.has(selector))nodes.set(selector,node());return nodes.get(selector)},createElement:node};
const user=()=>({id:active,email:active+'@example.com'});
const authClient={auth:{getSession:async()=>({data:{session:{user:user(),access_token:'token-'+active}}})}};
function dataClient(options){const token=options.accessToken();return {
 from(){return {select(){return {eq(key,owner){return {async maybeSingle(){const identity=(await token).slice(6);return {data:identity===owner?rows.get(owner)||null:null}}}}}}}},
 async rpc(name,args){const identity=(await token).slice(6);const wait=gate;gate=null;if(wait)await wait.promise;if(failNext){failNext=false;return {error:{message:'Network unavailable'}}}const row=rows.get(identity);if((row?.revision||0)!==args.expected_revision)return {error:{message:'Cloud copy changed. Load the latest copy before uploading again.'}};const revision=(row?.revision||0)+1;rows.set(identity,{revision,payload:structuredClone(args.workspace_payload)});writes.push({identity,payload:structuredClone(args.workspace_payload)});return {data:revision}},
 storage:{from(){return {upload:async()=>({}),download:async()=>({data:new Blob(['photo'])})}}}
}}
const ctx=vm.createContext({document,window:{CARTIS_CLOUD:{url:'https://example.supabase.co',publishableKey:'public'},supabase:{createClient:(url,key,options)=>dataClient(options)},addEventListener(){}},CARTIS_CLOUD:{url:'https://example.supabase.co',publishableKey:'public'},setTimeout,clearTimeout,structuredClone,URL,Blob,console,uid:()=>crypto.randomUUID(),esc:String,toast(){},render(){},db:{},cartisProfile:null,cartisSession:null,workspaceReady:false,portraitExamples:{h1:'assets/horse-bay.jpg'}});
vm.runInContext(fs.readFileSync(new URL('../cloud.js',import.meta.url),'utf8'),ctx);
ctx.authClient=authClient;vm.runInContext('getCarrotClient=()=>authClient',ctx);
async function login(identity){active=identity;ctx.workspaceReady=false;await vm.runInContext('loadAccountWorkspace('+JSON.stringify(user())+')',ctx);ctx.workspaceReady=true;ctx.cartisProfile={name:identity,stable:identity,complete:true};}
await login('A');assert.equal(ctx.db.horses.length,0);assert.equal(ctx.db.events.length,0);
ctx.db.horses.push({id:'horse-A',name:'Account A horse'});vm.runInContext('queueWorkspaceSave()',ctx);await vm.runInContext('flushWorkspaceSave()',ctx);assert.equal(rows.get('A').payload.records.horses.length,1);
gate={};gate.promise=new Promise(resolve=>gate.resolve=resolve);const release=gate.resolve;
ctx.db.horses[0].name='First edit';vm.runInContext('queueWorkspaceSave()',ctx);const save=vm.runInContext('flushWorkspaceSave()',ctx);await new Promise(setImmediate);
ctx.db.horses[0].name='Edit while saving';vm.runInContext('queueWorkspaceSave()',ctx);release();await save;assert.equal(rows.get('A').payload.records.horses[0].name,'Edit while saving');assert.equal(rows.get('A').revision,3);
failNext=true;ctx.db.tasks.push({id:'task-A'});vm.runInContext('queueWorkspaceSave()',ctx);await assert.rejects(vm.runInContext('flushWorkspaceSave()',ctx));assert.equal(ctx.db.tasks.length,1);assert.equal(rows.get('A').payload.records.tasks.length,0);await vm.runInContext('flushWorkspaceSave()',ctx);assert.equal(rows.get('A').payload.records.tasks.length,1);
rows.get('A').revision++;ctx.db.horses[0].name='Conflict';vm.runInContext('queueWorkspaceSave()',ctx);await assert.rejects(vm.runInContext('flushWorkspaceSave()',ctx));assert.equal(vm.runInContext('syncBlocked',ctx),true);assert.notEqual(rows.get('A').payload.records.horses[0].name,'Conflict');
await login('A');ctx.db.horses[0].name='Pinned A';gate={};gate.promise=new Promise(resolve=>gate.resolve=resolve);const releaseA=gate.resolve;vm.runInContext('queueWorkspaceSave()',ctx);const oldSave=vm.runInContext('flushWorkspaceSave()',ctx);await new Promise(setImmediate);
await login('B');assert.equal(ctx.db.horses.length,0);ctx.db.horses.push({id:'horse-B',name:'Only B'});vm.runInContext('queueWorkspaceSave()',ctx);await vm.runInContext('flushWorkspaceSave()',ctx);releaseA();await oldSave;
assert.equal(rows.get('B').payload.records.horses[0].name,'Only B');assert.equal(ctx.db.horses[0].name,'Only B');assert.equal(rows.get('A').payload.records.horses[0].name,'Pinned A');assert(writes.filter(w=>w.identity==='B').every(w=>w.payload.records.horses.every(h=>h.id==='horse-B')));
console.log('Passed: empty new accounts, automatic saving, edits during save, network failure/retry, stale revision protection, account switching and owner-pinned writes.');
// Horse-owned videos participate in the same private media manifest as listing videos.
await login('C');ctx.db.horses.push({id:'horse-C',name:'Video horse',media:[{kind:'video',blobId:'horse-video'}]});ctx.db.listings.push({id:'same-reference',media:[{kind:'video',blobId:'horse-video'}]});ctx.readMediaBlob=async()=>new Blob(['video'],{type:'video/mp4'});vm.runInContext('queueWorkspaceSave()',ctx);await vm.runInContext('flushWorkspaceSave()',ctx);const manifest=rows.get('C').payload.media;assert.equal(manifest.length,1);assert.equal(manifest[0].id,'horse-video');assert.match(manifest[0].path,/^C\/video\//);await login('C');assert.equal(ctx.db.horses[0].media[0].blobId,'horse-video');assert.equal(vm.runInContext("workspaceMedia['video/horse-video']",ctx),manifest[0].path);console.log('Passed: horse video references save privately, deduplicate and restore on account reload.');
