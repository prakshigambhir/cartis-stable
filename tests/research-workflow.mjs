import {PGlite} from '@electric-sql/pglite';import fs from 'node:fs';import assert from 'node:assert/strict';
const db=new PGlite();await db.exec(`create role anon;create role authenticated;create schema auth;create schema storage;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema public,auth,storage to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;create table public.cartis_workspaces(user_id uuid primary key,payload jsonb);create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;grant select,insert on storage.objects to authenticated;`);
for(const migration of ['20261120_expert_review.sql','20261201_research_case_workflow.sql','20261201_research_assignment_reservations.sql','20261203_case_deletion.sql','20261204_ai_use_consent.sql'])await db.exec(fs.readFileSync(new URL('../database/migrations/'+migration,import.meta.url),'utf8'));
const ids=Object.fromEntries(['admin','owner','vet','second','outsider'].map((name,i)=>[name,`${i+1}`.repeat(8)+'-'+`${i+1}`.repeat(4)+'-4'+`${i+1}`.repeat(3)+'-8'+`${i+1}`.repeat(3)+'-'+`${i+1}`.repeat(12)]));
for(const [name,id]of Object.entries(ids))await db.query('insert into auth.users values($1,$2)',[id,name+'@example.invalid']);await db.query('insert into public.carrot_expert_admins(user_id) values($1)',[ids.admin]);
async function user(name,role='authenticated'){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[ids[name]||'']);await db.exec('set role '+role)}
async function rpc(action,payload={},v1=false){return (await db.query('select public.'+(v1?'carrot_expert':'carrot_research')+'($1,$2::jsonb) as result',[action,JSON.stringify(payload)])).rows[0].result}
const no=(work,pattern)=>assert.rejects(work,pattern);
await user(null,'anon');await no(()=>rpc('session'),/permission denied/);
for(const [name,role]of [['vet','Veterinarian'],['second','Equine professional']]){await user(name);await rpc('request_verification',{role,credential:'Fictional registration',expertise:'Fictional QA expertise'},true);await user('admin');await rpc('verify_expert',{userId:ids[name],status:'verified',categories:['General observation'],expiresAt:'2099-01-01T00:00:00Z'},true)}
await user('owner');await no(()=>rpc('create_case',{title:'Test',description:'Test',category:'General observation',permissionAttested:false}),/Permission/);
const payload={title:'PRIVATE owner / horse ID',description:'PRIVATE name and context',category:'General observation',permissionAttested:true};
const cid=(await rpc('create_case',payload)).id;
await no(()=>db.query('select * from public.carrot_research_cases'),/permission denied/);
async function asset(caseId,kind,mime='image/jpeg',duration=0){const a=await rpc('reserve_asset',{caseId,kind,mime,width:100,height:100,bytes:200,sha256:(kind==='source'?'a':'b').repeat(64),duration});await db.query("insert into storage.objects(bucket_id,name) values('carrot-research-private',$1)",[a.path]);return a}
await rpc('update_draft',{caseId:cid,...payload,title:'PRIVATE owner / horse ID',description:'PRIVATE updated owner context'});assert.equal((await rpc('owner_case',{caseId:cid})).case.description,'PRIVATE updated owner context');const source=await asset(cid,'source');await rpc('submit_case',{caseId:cid});
await user('outsider');await no(()=>rpc('owner_case',{caseId:cid}),/unavailable/);await no(()=>rpc('dispatch',{caseId:cid}),/Administrator/);await no(()=>db.query('select public.carrot_research_dispatch($1)',[cid]),/permission denied/);assert.equal((await db.query('select name from storage.objects where name=$1',[source.path])).rows.length,0);
await user('vet');const pending=await rpc('review_queue');assert.equal(pending.length,1);assert.equal(pending[0].ready,false);assert(!JSON.stringify(pending).includes('PRIVATE'));await no(()=>rpc('review_case',{caseId:cid}),/still being prepared/);await no(()=>rpc('submit_review',{caseId:cid,label:'Premature',notes:'Blocked',evidence:[]}),/still being prepared/);assert.equal((await db.query('select name from storage.objects where name=$1',[source.path])).rows.length,0);
await user('admin');const copy=await asset(cid,'review');await no(()=>rpc('approve_privacy',{caseId:cid,privacyConfirmed:true,reviewDescription:''}),/anonymous/);await rpc('approve_privacy',{caseId:cid,privacyConfirmed:true,reviewDescription:'Anonymous description checked by administrator'});
await user('second');assert.deepEqual(await rpc('review_queue'),[],'An equine professional cannot receive the first veterinary stage');
await user('vet');const q=await rpc('review_queue');assert.equal(q[0].round,1);assert.equal(q[0].ready,true);assert.equal(q.length,1,'Privacy approval must activate the reserved assignment, without duplicating it');let c=await rpc('review_case',{caseId:cid});assert.equal(c.round,1);assert.equal(c.description,'Anonymous description checked by administrator');assert(!JSON.stringify(c).includes('PRIVATE'));assert(!JSON.stringify(c).includes(ids.owner));assert.equal((await db.query('select name from storage.objects where name=$1',[source.path])).rows.length,0);assert.equal((await db.query('select name from storage.objects where name=$1',[copy.path])).rows.length,1);
await no(()=>rpc('submit_review',{caseId:cid,label:'Finding',notes:'Limitations',evidence:[]}),/region/);
const evidence=[{type:'box',x:.1,y:.2,w:.2,h:.2}];await rpc('submit_review',{caseId:cid,label:'FIRST VET PRIVATE LABEL',notes:'FIRST VET PRIVATE NOTES',evidence});await no(()=>rpc('submit_review',{caseId:cid,label:'Again',notes:'Duplicate',evidence}),/already/);
await user('second');c=await rpc('review_case',{caseId:cid});assert.equal(c.round,2);assert(!JSON.stringify(c).includes('FIRST VET'),'Independent second review must not expose first input');await rpc('submit_review',{caseId:cid,label:'Second input',notes:'Independent limits',evidence});
await user('owner');c=await rpc('owner_case',{caseId:cid});assert.equal(c.case.status,'complete');assert.deepEqual(c.reviews.map(r=>r.round),[1,2]);assert(c.reviews.every(r=>r.ai_exposed===false));assert(!JSON.stringify(c.reviews).includes(ids.vet));
// AI-use permissions are separate, versioned and default off for old cases/reviews.
async function consent(action,caseId,values={}){return (await db.query('select public.carrot_ai_consent($1,$2::jsonb) as result',[action,JSON.stringify({caseId,...values})])).rows[0].result}
async function eligible(){await db.exec('reset role');return (await db.query('select * from public.carrot_ai_permitted_examples')).rows}
assert.equal((await consent('get',cid)).training,false);
await no(()=>consent('set',cid,{training:true,evaluation:true}),/current AI-use/);
await no(()=>consent('set',cid,{noticeVersion:'ai-use-v1',training:true}),/each permission/);
await consent('set',cid,{noticeVersion:'ai-use-v1',training:true,evaluation:false});
assert.equal((await eligible()).length,0,'Owner permission alone cannot license expert contributions');
await user('vet');assert.equal((await consent('get',cid)).training,false);await consent('set',cid,{noticeVersion:'ai-use-v1',training:false,evaluation:true});assert.equal((await eligible()).length,0,'Evaluation permission must never imply training permission');
await user('vet');await consent('set',cid,{noticeVersion:'ai-use-v1',training:true,evaluation:false});let allowed=await eligible();assert.equal(allowed.length,1);assert.equal(allowed[0].training_allowed,true);assert.equal(allowed[0].evaluation_allowed,false);
await user('second');await consent('set',cid,{noticeVersion:'ai-use-v1',training:false,evaluation:false});assert.equal((await eligible()).length,1,'Independent reviewer choices remain separate');
await user('vet');await consent('set',cid,{noticeVersion:'ai-use-v1',training:false,evaluation:false});assert.equal((await eligible()).length,0,'Expert withdrawal excludes their contribution immediately');
await user('owner');await consent('set',cid,{noticeVersion:'ai-use-v1',training:false,evaluation:false});assert.equal((await consent('get',cid)).training,false);
await user('outsider');await no(()=>consent('set',cid,{noticeVersion:'ai-use-v1',training:true,evaluation:true}),/Only the creator/);
await user('admin');await no(()=>consent('get',cid),/Only the creator/);
await user('owner');await no(()=>db.query('select * from public.carrot_ai_permissions'),/permission denied/);await no(()=>db.query('select * from public.carrot_ai_permitted_examples'),/permission denied/);
await user(null,'anon');await no(()=>consent('get',cid),/permission denied/);
await user('owner');
console.log('Passed AI consent: explicit optional choices, notice version, separate contributors, purpose separation, immediate withdrawal, no default grants and private receipt/eligibility access.');
// Cancellation blocks future access to both rounds while preserving the owner's evidence.
await rpc('cancel',{caseId:cid});await user('vet');await no(()=>rpc('review_case',{caseId:cid}),/unavailable/);assert.equal((await db.query('select name from storage.objects where name=$1',[copy.path])).rows.length,0);await user('owner');const cancelled=await rpc('owner_case',{caseId:cid});assert.equal(cancelled.case.status,'cancelled');assert.equal(cancelled.reviews.length,2,'Cancellation must keep completed input visible to the owner');assert.equal((await db.query('select name from storage.objects where name=$1',[source.path])).rows.length,1);
// Video remains private until a separate checked copy + explicit video attestation exists.
const videoId=(await rpc('create_case',{...payload,title:'Video case'})).id;const videoSource=await asset(videoId,'source','video/mp4',30);await rpc('submit_case',{caseId:videoId});await user('admin');await asset(videoId,'review','video/mp4',25);await no(()=>rpc('approve_privacy',{caseId:videoId,privacyConfirmed:true,reviewDescription:'Anonymous video description'}),/no audio/);await rpc('approve_privacy',{caseId:videoId,privacyConfirmed:true,reviewDescription:'Anonymous video description',videoSanitized:true});await user('vet');await no(()=>rpc('submit_review',{caseId:videoId,label:'Movement',notes:'Video limits',evidence:[{type:'frame',time:26}]}),/Invalid video/);await rpc('submit_review',{caseId:videoId,label:'Movement',notes:'Video limits',evidence:[{type:'frame',time:12.5}]});await user('second');assert.equal((await rpc('review_case',{caseId:videoId})).round,2);assert.equal((await db.query('select name from storage.objects where name=$1',[videoSource.path])).rows.length,0);
// Reservation is not access: pending cancellation and qualification loss remain enforced.
await user('owner');const reservedId=(await rpc('create_case',{...payload,title:'Reservation regression'})).id;await asset(reservedId,'source');await rpc('submit_case',{caseId:reservedId});
await user('vet');assert((await rpc('review_queue')).some(x=>x.caseId===reservedId&&!x.ready));
await user('owner');await rpc('cancel',{caseId:reservedId});await user('vet');assert(!(await rpc('review_queue')).some(x=>x.caseId===reservedId));await no(()=>rpc('review_case',{caseId:reservedId}),/unavailable/);
// An ordinary account cannot become eligible by logging in. Waiting cases are picked up once a vet is verified.
await db.exec('reset role');await db.query("update public.carrot_experts set status='suspended' where user_id=$1",[ids.vet]);
await user('owner');const waitingId=(await rpc('create_case',{...payload,title:'No eligible veterinary account'})).id;await asset(waitingId,'source');await rpc('submit_case',{caseId:waitingId});
await user('outsider');assert.deepEqual(await rpc('review_queue'),[]);await user('vet');assert(!(await rpc('review_queue')).some(x=>x.caseId===waitingId));
await db.exec('reset role');await db.query("update public.carrot_experts set status='verified' where user_id=$1",[ids.vet]);await user('vet');assert((await rpc('review_queue')).some(x=>x.caseId===waitingId&&!x.ready));
console.log('Passed reservation regression: existing qualified accounts, pending access denied, cancellation, no unverified reviewer access and login reconciliation.');
// Creator-only trash, including completed and legacy cases. No admin shortcut.
await user('vet');await no(()=>rpcTrash('delete_case',{caseId:waitingId}),/Only the creator/);
await user('admin');await no(()=>rpcTrash('delete_case',{caseId:waitingId}),/Only the creator/);
await user(null,'anon');await no(()=>rpcTrash('deleted_cases'),/permission denied/);
await user('owner');await rpcTrash('delete_case',{caseId:waitingId});
assert(!(await rpc('my_cases')).some(x=>x.id===waitingId));
assert((await rpcTrash('deleted_cases')).some(x=>x.id===waitingId));
await no(()=>rpc('owner_case',{caseId:waitingId}),/unavailable/);await no(()=>consent('set',waitingId,{noticeVersion:'ai-use-v1',training:true,evaluation:true}),/unavailable/);
await no(()=>rpc('update_draft',{caseId:waitingId,...payload}),/unavailable/);
await user('vet');assert(!(await rpc('review_queue')).some(x=>x.caseId===waitingId));await no(()=>rpc('review_case',{caseId:waitingId}),/unavailable/);assert.deepEqual(await rpcTrash('deleted_cases'),[]);
await user('admin');assert(!(await rpc('admin_list')).cases.some(x=>x.id===waitingId));await no(()=>rpc('admin_case',{caseId:waitingId}),/unavailable/);
await user('owner');await rpcTrash('delete_case',{caseId:cid});assert.equal((await db.query('select name from storage.objects where name=$1',[source.path])).rows.length,0,'Even the creator cannot read deleted media');
await rpcTrash('restore_case',{caseId:cid});const restored=await rpc('owner_case',{caseId:cid});assert.equal(restored.case.status,'cancelled');assert.equal(restored.case.consent_review,false);assert.equal(restored.reviews.length,2,'Restoration retains completed feedback without restarting review');
assert.equal((await db.query('select name from storage.objects where name=$1',[source.path])).rows.length,1);
await user('vet');assert.equal((await db.query('select name from storage.objects where name=$1',[copy.path])).rows.length,0,'Restoring must not restore reviewer evidence access');
await db.exec('reset role');const oldId=(await db.query("insert into public.carrot_expert_cases(owner_id,private_title,category,region,age_band,sex,first_label,first_notes) values($1,'Legacy trash case','General observation','Whole horse','Unknown','Unknown','QA','QA') returning id",[ids.owner])).rows[0].id;
await user('owner');await rpcTrash('delete_case',{caseId:oldId,legacy:true});assert(!(await rpc('my_cases',{},true)).some(x=>x.id===oldId));await no(()=>rpc('owner_case',{caseId:oldId},true),/unavailable/);assert((await rpcTrash('deleted_cases')).some(x=>x.id===oldId&&x.legacy));
await rpcTrash('restore_case',{caseId:oldId,legacy:true});assert.equal((await rpc('owner_case',{caseId:oldId},true)).case.status,'withdrawn');
console.log('Passed creator-only recoverable deletion: outsider/admin rejection, anonymous denial, case/list/media revocation, closed restoration, retained feedback and legacy cases.');
async function rpcTrash(action,payload={}){return (await db.query('select public.carrot_case_trash($1,$2::jsonb) as result',[action,JSON.stringify(payload)])).rows[0].result}
console.log('Passed research SQL: unverified-owner intake; private source access; vetted first reviewer; independent second assignment; anonymous context; image/video evidence validation; consent; no AI; duplicate protection; cancellation revocation.');await db.close();
