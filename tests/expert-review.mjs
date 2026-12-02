import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs';import assert from 'node:assert/strict';
const db=new PGlite();await db.exec(`create role anon;create role authenticated;create schema auth;create schema storage;
create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema public,auth,storage to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;
create table public.cartis_workspaces(user_id uuid primary key,payload jsonb);
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;grant select,insert on storage.objects to authenticated;`);
await db.exec(fs.readFileSync(new URL('../database/migrations/20261120_expert_review.sql',import.meta.url),'utf8'));
const admin='11111111-1111-4111-8111-111111111111',owner='22222222-2222-4222-8222-222222222222',reviewer='33333333-3333-4333-8333-333333333333',other='44444444-4444-4444-8444-444444444444';
for(const [id,name] of [[admin,'admin'],[owner,'uploader'],[reviewer,'reviewer'],[other,'outsider']])await db.query('insert into auth.users values($1,$2)',[id,name+'@example.invalid']);
await db.query('insert into public.carrot_expert_admins(user_id) values($1)',[admin]);
async function user(id,role='authenticated'){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id||'']);await db.exec('set role '+role)}
async function rpc(action,payload={}){const r=await db.query('select public.carrot_expert($1,$2::jsonb) as result',[action,JSON.stringify(payload)]);return r.rows[0].result}
async function denied(work,pattern){await assert.rejects(work,pattern)}
await user(null,'anon');await denied(()=>rpc('session'),/permission denied/);
await user(other);await denied(()=>rpc('admin_list'),/Administrator/);await denied(()=>db.query('select * from public.carrot_expert_cases'),/permission denied/);
for(const id of [owner,reviewer]){await user(id);await rpc('request_verification',{role:'Veterinarian',credential:'Example professional register 001',expertise:'Photo observations'});await denied(()=>rpc('create_case',{}),/Verified/)}
await user(admin);for(const id of [owner,reviewer])await rpc('verify_expert',{userId:id,status:'verified',categories:['Skin & coat'],expiresAt:'2099-01-01T00:00:00Z'});
const administration=await rpc('admin_list');assert.equal(administration.experts.length,2);assert.equal(administration.cases.length,0);
await db.exec('reset role');let shapes=(await db.query(`select public.carrot_valid_shapes('[{}]') as valid`)).rows[0];assert.equal(shapes.valid,false);
const boxes=[{type:'box',x:.1,y:.2,w:.2,h:.3}],payload={title:'PRIVATE horse Moon — owner Alice',category:'Skin & coat',region:'Forelimb',ageBand:'5–10 years',sex:'Mare',label:'PRIVATE first finding',notes:'PRIVATE identifying first notes',shapes:boxes,permissionAttested:true,evaluation:false,training:false};
await user(owner);await denied(()=>rpc('create_case',{...payload,permissionAttested:false}),/permission/);await denied(()=>rpc('create_case',{...payload,shapes:[{}]}),/Mark/);const c=await rpc('create_case',payload),cid=c.id;
const source=await rpc('reserve_asset',{caseId:cid,kind:'source',mime:'image/png',width:100,height:100,bytes:200,sha256:'a'.repeat(64)});assert(!source.path.includes(owner));
await denied(()=>rpc('submit_case',{caseId:cid}),/Upload/);await db.query('insert into storage.objects(bucket_id,name) values($1,$2)',['carrot-expert-private',source.path]);await rpc('submit_case',{caseId:cid});
await denied(()=>rpc('reserve_asset',{caseId:cid,kind:'source',mime:'image/jpeg'}),/not permitted/);
await user(reviewer);await denied(()=>rpc('owner_case',{caseId:cid}),/unavailable/);await denied(()=>rpc('review_case',{caseId:cid}),/unavailable/);assert.equal((await db.query('select * from storage.objects')).rows.length,0);
await user(admin);await denied(()=>rpc('assign',{caseId:cid,reviewerId:reviewer}),/not approved/);await denied(()=>rpc('approve_privacy',{caseId:cid,privacyConfirmed:true}),/Upload/);
const reviewAsset=await rpc('reserve_asset',{caseId:cid,kind:'review',mime:'image/jpeg',width:100,height:100,bytes:150,sha256:'b'.repeat(64)});await db.query('insert into storage.objects(bucket_id,name) values($1,$2)',['carrot-expert-private',reviewAsset.path]);await rpc('approve_privacy',{caseId:cid,privacyConfirmed:true});
await denied(()=>rpc('assign',{caseId:cid,reviewerId:owner}),/independent/);await denied(()=>rpc('assign',{caseId:cid,reviewerId:admin}),/independent/);await rpc('assign',{caseId:cid,reviewerId:reviewer});
await user(reviewer);const blind=await rpc('review_case',{caseId:cid});for(const hidden of ['PRIVATE','Alice',owner,'first_label','first_notes','first_shapes','private_title','owner_id','reviewer_id','horse_id','filename'])assert(!JSON.stringify(blind).includes(hidden),'Review leaks '+hidden);
assert.equal(blind.asset.path,reviewAsset.path);assert.equal((await db.query('select * from storage.objects')).rows.length,1,'Only the approved derivative is readable');
await db.exec('reset role');await db.query("update public.carrot_experts set expires_at=now()-interval '1 day' where user_id=$1",[reviewer]);await user(reviewer);await denied(()=>rpc('review_case',{caseId:cid}),/unavailable/);assert.equal((await db.query('select * from storage.objects')).rows.length,0,'Expired expertise revokes media access');await db.exec('reset role');await db.query("update public.carrot_experts set expires_at='2099-01-01' where user_id=$1",[reviewer]);await user(reviewer);
await denied(()=>rpc('submit_review',{caseId:cid,shapes:boxes}),/Complete/);await rpc('submit_review',{caseId:cid,label:'Independent observation',notes:'Independent example notes',shapes:boxes});await denied(()=>rpc('submit_review',{caseId:cid,label:'duplicate',notes:'duplicate',shapes:boxes}),/already submitted/);
const after=await rpc('review_case',{caseId:cid});assert(!JSON.stringify(after).includes('PRIVATE'),'Raw first findings must remain private after submission');
await user(owner);const owned=await rpc('owner_case',{caseId:cid});assert.equal(owned.reviews.length,1);assert(!JSON.stringify(owned.reviews).includes(reviewer));await rpc('withdraw',{caseId:cid});
await user(reviewer);await denied(()=>rpc('review_case',{caseId:cid}),/unavailable/);assert.equal((await db.query('select * from storage.objects')).rows.length,0,'Withdrawal revokes media reads');assert.equal((await rpc('review_queue')).length,0);
console.log('Passed SQL security tests: anon/outsider denial, verification gates, malformed geometry, consent, immutable sources, upload completion, privacy release, independent assignment, allowlisted reviewer payloads, source-media denial, blinded submission, duplicate prevention and withdrawal revocation.');await db.close();
