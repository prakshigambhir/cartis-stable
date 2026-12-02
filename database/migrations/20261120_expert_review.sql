begin;
-- Assessment evidence is isolated from stable snapshots and public sale publications.
create table public.carrot_expert_admins(user_id uuid primary key references auth.users(id),created_at timestamptz not null default now());
create table public.carrot_experts(
 user_id uuid primary key references auth.users(id),
 requested_role text not null check(requested_role in ('Veterinarian','Equine professional')),
 credential text not null check(length(credential) between 3 and 2000),
 expertise text not null check(length(expertise) between 3 and 2000),
 status text not null default 'pending' check(status in ('pending','verified','rejected','suspended')),
 verified_by uuid references auth.users(id),verified_at timestamptz,expires_at timestamptz,
 allowed_categories text[] not null default '{}',created_at timestamptz not null default now()
);
create table public.carrot_expert_cases(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null references auth.users(id),
 private_title text not null check(length(private_title) between 1 and 160),horse_id text,
 category text not null check(category in ('Skin & coat','Visible anatomy','General observation')),
 region text not null check(region in ('Head & neck','Back & trunk','Forelimb','Hindlimb','Hoof','Whole horse','Other')),
 age_band text not null check(age_band in ('Unknown','Under 1 year','1–4 years','5–10 years','11–20 years','Over 20 years')),
 sex text not null check(sex in ('Unknown','Mare','Gelding','Stallion')),
 first_label text not null check(length(first_label) between 1 and 160),first_notes text not null check(length(first_notes) between 1 and 6000),
 first_shapes jsonb not null default '[]' check(jsonb_typeof(first_shapes)='array'),
 consent_review boolean not null default false,consent_evaluation boolean not null default false,consent_training boolean not null default false,
 consent_version text not null default 'expert-review-v1',consent_attested_by uuid references auth.users(id),consent_attested_at timestamptz,
 status text not null default 'draft' check(status in ('draft','privacy_check','awaiting_assignment','in_review','reviewed','withdrawn')),
 privacy_checked_by uuid references auth.users(id),privacy_checked_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table public.carrot_expert_assets(
 id uuid primary key default gen_random_uuid(),case_id uuid not null references public.carrot_expert_cases(id),
 kind text not null check(kind in ('source','review')),path text not null unique,
 mime text not null check(mime in ('image/jpeg','image/png','image/webp')),creator uuid not null references auth.users(id),width integer not null check(width between 1 and 12000),height integer not null check(height between 1 and 12000),
 bytes integer not null check(bytes between 1 and 8388608),sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default now()
);
create unique index carrot_one_case_asset_kind on public.carrot_expert_assets(case_id,kind);
create table public.carrot_expert_assignments(
 id uuid primary key default gen_random_uuid(),case_id uuid not null references public.carrot_expert_cases(id),
 reviewer_id uuid not null references auth.users(id),assigned_by uuid not null references auth.users(id),
 status text not null default 'assigned' check(status in ('assigned','submitted','revoked')),
 response_label text,response_notes text,response_shapes jsonb,
 first_opened_at timestamptz,submitted_at timestamptz,created_at timestamptz not null default now(),unique(case_id,reviewer_id)
);
create unique index carrot_one_active_review on public.carrot_expert_assignments(case_id) where status in ('assigned','submitted');
create table public.carrot_expert_audit(id bigint generated always as identity primary key,actor uuid not null,case_id uuid,action text not null,details jsonb not null default '{}',created_at timestamptz not null default now());
alter table public.carrot_expert_admins enable row level security;
alter table public.carrot_experts enable row level security;
alter table public.carrot_expert_cases enable row level security;
alter table public.carrot_expert_assets enable row level security;
alter table public.carrot_expert_assignments enable row level security;
alter table public.carrot_expert_audit enable row level security;
revoke all on public.carrot_expert_admins,public.carrot_experts,public.carrot_expert_cases,public.carrot_expert_assets,public.carrot_expert_assignments,public.carrot_expert_audit from public,anon,authenticated;
-- No self-registration or profile field may grant administrator privileges.
create function public.carrot_expert_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.carrot_expert_admins where user_id=auth.uid())
$$;
create function public.carrot_expert_qualified(who uuid,cat text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.carrot_experts where user_id=who and status='verified' and expires_at>now() and cat=any(allowed_categories))
$$;
create function public.carrot_valid_shapes(shapes jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare s jsonb;
begin
 if shapes is null or jsonb_typeof(shapes)<>'array' or jsonb_array_length(shapes)<1 or jsonb_array_length(shapes)>50 then return false;end if;
 for s in select * from jsonb_array_elements(shapes) loop
  if s->>'type' is distinct from 'box' or jsonb_typeof(s->'x') is distinct from 'number' or jsonb_typeof(s->'y') is distinct from 'number' or jsonb_typeof(s->'w') is distinct from 'number' or jsonb_typeof(s->'h') is distinct from 'number' then return false;end if;
  if (s->>'x')::numeric<0 or (s->>'y')::numeric<0 or (s->>'w')::numeric<=0 or (s->>'h')::numeric<=0 or (s->>'x')::numeric+(s->>'w')::numeric>1.000001 or (s->>'y')::numeric+(s->>'h')::numeric>1.000001 then return false;end if;
 end loop;return true;
exception when others then return false;end $$;
-- Access decisions execute in the database. Reviewers cannot read source assets.
create function public.carrot_expert_media_access(object_path text,writing boolean default false) returns boolean language plpgsql stable security definer set search_path='' as $$
declare a public.carrot_expert_assets;c public.carrot_expert_cases;u uuid:=auth.uid();
begin
 if u is null then return false;end if;
 select * into a from public.carrot_expert_assets where path=object_path;if not found then return false;end if;
 select * into c from public.carrot_expert_cases where id=a.case_id;
 if not writing and (public.carrot_expert_admin() or c.owner_id=u) then return true;end if;
 if c.status='withdrawn' then return false;end if;
 if writing then return a.creator=u and ((a.kind='source' and c.owner_id=u and c.status='draft') or (a.kind='review' and public.carrot_expert_admin() and c.status='privacy_check'));end if;
 if public.carrot_expert_admin() or c.owner_id=u then return true;end if;
 return a.kind='review' and c.consent_review and c.privacy_checked_at is not null and c.status in ('in_review','reviewed') and exists(select 1 from public.carrot_expert_assignments assigned where assigned.case_id=c.id and assigned.reviewer_id=u and assigned.status in ('assigned','submitted') and public.carrot_expert_qualified(u,c.category));
end $$;
revoke all on function public.carrot_expert_admin(),public.carrot_expert_qualified(uuid,text),public.carrot_valid_shapes(jsonb),public.carrot_expert_media_access(text,boolean) from public,anon,authenticated;
grant execute on function public.carrot_expert_media_access(text,boolean) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('carrot-expert-private','carrot-expert-private',false,8388608,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
create policy "Expert private media reads" on storage.objects for select to authenticated using(bucket_id='carrot-expert-private' and public.carrot_expert_media_access(name,false));
create policy "Reserved expert media uploads" on storage.objects for insert to authenticated with check(bucket_id='carrot-expert-private' and public.carrot_expert_media_access(name,true));
-- Immutable media: no client UPDATE/DELETE policies, no reusable signed links.
create function public.carrot_expert(action text,payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();adm boolean;cid uuid;aid uuid;c public.carrot_expert_cases;r public.carrot_expert_assignments;e public.carrot_experts;result jsonb;path text;kind text;cat text;reviewer uuid;cats text[];
begin
 if u is null then raise exception 'Sign in first';end if;adm:=public.carrot_expert_admin();
 if action='session' then
  select * into e from public.carrot_experts where user_id=u;
  return jsonb_build_object('admin',adm,'expert',case when e.user_id is null then null else to_jsonb(e)-'verified_by' end,'photoCases',true,'videoReview',false,'aiEnabled',false);
 elsif action='request_verification' then
  if length(trim(carrot_expert.payload->>'credential')) not between 3 and 2000 or length(trim(carrot_expert.payload->>'expertise')) not between 3 and 2000 then raise exception 'Provide credentials and relevant expertise';end if;
  if exists(select 1 from public.carrot_experts where user_id=u and status in ('verified','suspended')) then raise exception 'Contact the administrator to change your verification';end if;
  insert into public.carrot_experts(user_id,requested_role,credential,expertise) values(u,carrot_expert.payload->>'role',trim(carrot_expert.payload->>'credential'),trim(carrot_expert.payload->>'expertise')) on conflict(user_id) do update set requested_role=excluded.requested_role,credential=excluded.credential,expertise=excluded.expertise,status='pending',allowed_categories='{}';
  insert into public.carrot_expert_audit(actor,action) values(u,'verification_requested');return jsonb_build_object('ok',true);
 elsif action='admin_list' then
  if not adm then raise exception 'Administrator access required';end if;
  return jsonb_build_object('experts',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from (select expert_record.*,a.email from public.carrot_experts expert_record join auth.users a on a.id=expert_record.user_id order by expert_record.created_at desc)x),'cases',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',private_title,'category',category,'status',status,'ownerId',owner_id,'createdAt',created_at)),'[]') from public.carrot_expert_cases where status<>'draft'));
 elsif action='verify_expert' then
  if not adm then raise exception 'Administrator access required';end if;reviewer:=(carrot_expert.payload->>'userId')::uuid;
  if reviewer=u and carrot_expert.payload->>'status'='verified' then raise exception 'An administrator cannot verify their own expertise';end if;
  if carrot_expert.payload->>'status' not in ('verified','rejected','suspended') then raise exception 'Invalid verification state';end if;
  select array_agg(value) into cats from jsonb_array_elements_text(carrot_expert.payload->'categories');
  if carrot_expert.payload->>'status'='verified' and (cats is null or not cats<@array['Skin & coat','Visible anatomy','General observation']::text[] or carrot_expert.payload->>'expiresAt' is null or (carrot_expert.payload->>'expiresAt')::timestamptz<=now()) then raise exception 'Choose categories and future verification expiry';end if;
  update public.carrot_experts set status=carrot_expert.payload->>'status',verified_by=u,verified_at=now(),expires_at=(carrot_expert.payload->>'expiresAt')::timestamptz,allowed_categories=coalesce(cats,'{}') where user_id=reviewer;
  if not found then raise exception 'Expert request not found';end if;
  insert into public.carrot_expert_audit(actor,action,details) values(u,'expert_verification_changed',jsonb_build_object('expert',reviewer,'status',carrot_expert.payload->>'status','categories',cats));return jsonb_build_object('ok',true);
 elsif action='my_cases' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',private_title,'category',category,'region',region,'status',status,'createdAt',created_at)) from public.carrot_expert_cases where owner_id=u),'[]');
 elsif action='review_queue' then
  return coalesce((select jsonb_agg(jsonb_build_object('assignmentId',assigned.id,'caseId',case_ref.id,'category',case_ref.category,'status',assigned.status,'createdAt',assigned.created_at)) from public.carrot_expert_assignments assigned join public.carrot_expert_cases case_ref on case_ref.id=assigned.case_id where assigned.reviewer_id=u and assigned.status in ('assigned','submitted') and case_ref.status in ('in_review','reviewed') and case_ref.consent_review and public.carrot_expert_qualified(u,case_ref.category)),'[]');
 elsif action='create_case' then
  cat:=carrot_expert.payload->>'category';if not public.carrot_expert_qualified(u,cat) then raise exception 'Verified, current expertise in this category is required';end if;
  if carrot_expert.payload->>'permissionAttested' is distinct from 'true' then raise exception 'Document owner permission before sharing for review';end if;
  if not public.carrot_valid_shapes(carrot_expert.payload->'shapes') then raise exception 'Mark at least one relevant image region';end if;
  if carrot_expert.payload->>'horseId' is not null and not exists(select 1 from public.cartis_workspaces w,jsonb_array_elements(w.payload->'records'->'horses') h where w.user_id=u and h->>'id'=carrot_expert.payload->>'horseId') then raise exception 'Horse is not in your private stable';end if;
  insert into public.carrot_expert_cases(owner_id,private_title,horse_id,category,region,age_band,sex,first_label,first_notes,first_shapes,consent_review,consent_evaluation,consent_training,consent_attested_by,consent_attested_at)
   values(u,trim(carrot_expert.payload->>'title'),carrot_expert.payload->>'horseId',cat,trim(carrot_expert.payload->>'region'),carrot_expert.payload->>'ageBand',carrot_expert.payload->>'sex',trim(carrot_expert.payload->>'label'),trim(carrot_expert.payload->>'notes'),carrot_expert.payload->'shapes',true,coalesce((carrot_expert.payload->>'evaluation')::boolean,false),coalesce((carrot_expert.payload->>'training')::boolean,false),u,now()) returning id into cid;
  insert into public.carrot_expert_audit(actor,case_id,action,details) values(u,cid,'case_created',jsonb_build_object('consentBasis','uploader_attestation','reviewerVerification','verified','reviewerRole',(select requested_role from public.carrot_experts where user_id=u),'verifiedAt',(select verified_at from public.carrot_experts where user_id=u),'evaluation',carrot_expert.payload->'evaluation','training',carrot_expert.payload->'training'));return jsonb_build_object('id',cid);
 end if;
 -- Remaining operations require a case and explicit scope checks.
 cid:=(carrot_expert.payload->>'caseId')::uuid;select * into c from public.carrot_expert_cases where id=cid for update;if not found then raise exception 'Case unavailable';end if;
 if action='reserve_asset' then
  kind:=carrot_expert.payload->>'kind';
  if not ((kind='source' and c.owner_id=u and c.status='draft') or (kind='review' and adm and c.status='privacy_check')) then raise exception 'Upload not permitted';end if;
  if exists(select 1 from public.carrot_expert_assets where case_id=cid and carrot_expert_assets.kind=carrot_expert.payload->>'kind') then raise exception 'An immutable asset is already reserved for this case';end if;
  if carrot_expert.payload->>'mime' not in ('image/jpeg','image/png','image/webp') or (kind='review' and carrot_expert.payload->>'mime' is distinct from 'image/jpeg') then raise exception 'Use a permitted photo format; review copies must be JPEG';end if;
  aid:=gen_random_uuid();path:=cid::text||'/'||aid::text||case carrot_expert.payload->>'mime' when 'image/png' then '.png' when 'image/webp' then '.webp' else '.jpg' end;
  insert into public.carrot_expert_assets(id,case_id,kind,path,mime,creator,width,height,bytes,sha256) values(aid,cid,kind,path,carrot_expert.payload->>'mime',u,(carrot_expert.payload->>'width')::integer,(carrot_expert.payload->>'height')::integer,(carrot_expert.payload->>'bytes')::integer,carrot_expert.payload->>'sha256');return jsonb_build_object('id',aid,'path',path);
 elsif action='submit_case' then
  if c.owner_id<>u or c.status<>'draft' or not public.carrot_expert_qualified(u,c.category) then raise exception 'Submission not permitted';end if;
  if not exists(select 1 from public.carrot_expert_assets a join storage.objects o on o.bucket_id='carrot-expert-private' and o.name=a.path where a.case_id=cid and a.kind='source') then raise exception 'Upload the private source image first';end if;
  update public.carrot_expert_cases set status='privacy_check',updated_at=now() where id=cid;
 elsif action='owner_case' or action='admin_case' then
  if not (c.owner_id=u or adm) then raise exception 'Case unavailable';end if;
  return jsonb_build_object('case',to_jsonb(c),'assets',(select coalesce(jsonb_agg(to_jsonb(a)),'[]') from public.carrot_expert_assets a where a.case_id=cid),'reviews',(select coalesce(jsonb_agg(to_jsonb(assigned)-'reviewer_id'-'assigned_by'),'[]') from public.carrot_expert_assignments assigned where assigned.case_id=cid and assigned.status='submitted'));
 elsif action='approve_privacy' then
  if not adm or c.status<>'privacy_check' or carrot_expert.payload->>'privacyConfirmed' is distinct from 'true' then raise exception 'Administrator privacy check required';end if;
  if not exists(select 1 from public.carrot_expert_assets a join storage.objects o on o.bucket_id='carrot-expert-private' and o.name=a.path where a.case_id=cid and a.kind='review' and a.creator=u) then raise exception 'Upload the sanitised reviewer image first';end if;
  update public.carrot_expert_cases set status='awaiting_assignment',privacy_checked_by=u,privacy_checked_at=now(),updated_at=now() where id=cid;
 elsif action='assign' then
  reviewer:=(carrot_expert.payload->>'reviewerId')::uuid;
  if not adm or c.status not in ('awaiting_assignment','in_review') or not c.consent_review or c.privacy_checked_at is null then raise exception 'Case is not approved for assignment';end if;
  if reviewer=c.owner_id or reviewer=c.privacy_checked_by or not public.carrot_expert_qualified(reviewer,c.category) then raise exception 'Choose an independent verified reviewer who did not upload or privacy-check the case';end if;
  if exists(select 1 from public.carrot_expert_assignments where case_id=cid and reviewer_id=reviewer) then raise exception 'This reviewer was already assigned; select another independent reviewer';end if;
  update public.carrot_expert_assignments set status='revoked' where case_id=cid and status='assigned';
  insert into public.carrot_expert_assignments(case_id,reviewer_id,assigned_by) values(cid,reviewer,u);
  update public.carrot_expert_cases set status='in_review',updated_at=now() where id=cid;
 elsif action='review_case' or action='submit_review' then
  select * into r from public.carrot_expert_assignments where case_id=cid and reviewer_id=u and status in ('assigned','submitted') for update;
  if not found or c.status not in ('in_review','reviewed') or not c.consent_review or not public.carrot_expert_qualified(u,c.category) then raise exception 'Review unavailable';end if;
  if action='submit_review' then
   if r.status<>'assigned' then raise exception 'This review is already submitted';end if;
   if coalesce(length(trim(carrot_expert.payload->>'label')),0) not between 1 and 160 or coalesce(length(trim(carrot_expert.payload->>'notes')),0) not between 1 and 6000 or not public.carrot_valid_shapes(carrot_expert.payload->'shapes') then raise exception 'Complete your observation and mark the evidence';end if;
   update public.carrot_expert_assignments set response_label=trim(carrot_expert.payload->>'label'),response_notes=trim(carrot_expert.payload->>'notes'),response_shapes=carrot_expert.payload->'shapes',submitted_at=now(),status='submitted' where id=r.id;
   update public.carrot_expert_cases set status='reviewed',updated_at=now() where id=cid;
   insert into public.carrot_expert_audit(actor,case_id,action,details) values(u,cid,'independent_review_submitted',jsonb_build_object('aiExposure','not_exposed','firstFindingsVisible',false,'reviewerRole',(select requested_role from public.carrot_experts where user_id=u),'verifiedAt',(select verified_at from public.carrot_experts where user_id=u)));return jsonb_build_object('ok',true);
  end if;
  update public.carrot_expert_assignments set first_opened_at=coalesce(first_opened_at,now()) where id=r.id;
  return jsonb_build_object('caseId',cid,'category',c.category,'region',c.region,'ageBand',c.age_band,'sex',c.sex,'status',r.status,
   'asset',(select jsonb_build_object('path',a.path,'width',a.width,'height',a.height) from public.carrot_expert_assets a where a.case_id=cid and a.kind='review'),
   'myReview',case when r.status='submitted' then jsonb_build_object('label',r.response_label,'notes',r.response_notes,'shapes',r.response_shapes) else null end);
 elsif action='withdraw' then
  if c.owner_id<>u and not adm then raise exception 'Not permitted';end if;
  update public.carrot_expert_cases set status='withdrawn',consent_review=false,consent_evaluation=false,consent_training=false,updated_at=now() where id=cid;
  update public.carrot_expert_assignments set status='revoked' where case_id=cid;
 else raise exception 'Unknown action';end if;
 insert into public.carrot_expert_audit(actor,case_id,action,details) values(u,cid,action,case when action='assign' then jsonb_build_object('reviewer',reviewer) when action='approve_privacy' then jsonb_build_object('method','administrator_canvas_reencode','masks',carrot_expert.payload->'masks','reviewAsset',(select id from public.carrot_expert_assets where case_id=cid and carrot_expert_assets.kind='review')) else '{}'::jsonb end);
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.carrot_expert(text,jsonb) from public,anon;
grant execute on function public.carrot_expert(text,jsonb) to authenticated;
commit;
