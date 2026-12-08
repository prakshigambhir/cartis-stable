import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
let opened=0,toasts=[];
const ctx=vm.createContext({console,Date,location:{hash:'#experts'},workspaceEpoch:1,workspaceReady:true,history:{replaceState(){}},document:{},$:()=>null,FormData:class{},
 esc:v=>String(v??'').replaceAll('<','&lt;').replaceAll('"','&quot;'),countrySelect:()=>'<select></select>',render(){},clearWorkspaceMemory(){},persistAsync:async()=>{},toast(m){toasts.push(m)},appBack:async()=>{},
 exState:{loaded:true,tab:'queue',detail:null,session:{expert:null},queue:[],cases:[]},exPage:()=>'',exOptions:()=>'',exRPC:async()=>{},exForm:async()=>{},exReload(){},exTab(){},accountDataClient:async()=>({rpc:async()=>({data:null})}),
 cartisProfile:{role:'Veterinarian',complete:true},cartisSession:{id:'v'},
 exCurrent(){const e=ctx.exState.session?.expert;return e?.status==='verified'&&new Date(e.expires_at)>new Date()},
 rsList(){return 'APPROVED LIST'},async rsOpen(){opened++}});
vm.runInContext(fs.readFileSync(new URL('../role-flow.js',import.meta.url),'utf8'),ctx);const run=s=>vm.runInContext(s,ctx);
assert.equal(run('rfShowsReviewTab()'),true,'Vets see the To review tab before approval');
let html=run('rsList()');assert.match(html,/No cases linked to you yet/);assert.match(html,/Apply to review cases/);assert(!html.includes('APPROVED LIST'));
ctx.exState.session={expert:{status:'pending'}};ctx.exState.queue=[{caseId:'abcdef1234',round:1}];html=run('rsList()');assert.match(html,/ABCDEF12/);assert.match(html,/Locked until approved/);assert.match(html,/waiting for approval/);assert(!html.includes('onclick="rsOpen'),'Locked cases cannot be opened from the list');
await run("rsOpen('abcdef1234','review')");assert.equal(opened,0,'Unapproved vets cannot open review cases');assert.match(toasts.at(-1),/approved/);
await run("rsOpen('own1','owner')");assert.equal(opened,1,'Vets can still open their own cases');
ctx.exState.session={expert:{status:'verified',expires_at:'2099-01-01T00:00:00Z'}};assert.equal(run('rsList()'),'APPROVED LIST');await run("rsOpen('abcdef1234','review')");assert.equal(opened,2);
ctx.exState.session={expert:{status:'verified',expires_at:'2000-01-01T00:00:00Z'}};assert.match(run('rsList()'),/expired/);
ctx.cartisProfile={role:'Equestrian',complete:true};ctx.exState.session={expert:null};assert.equal(run('rfShowsReviewTab()'),false,'Equestrians do not get a review tab');
console.log('Passed vet queue: vets see linked cases, locked until approved and current; own cases stay open; equestrians have no review tab.');
