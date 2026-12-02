begin;
-- Additive intake workflow. Earlier expert cases and their permissions are retained.
create table public.carrot_research_cases(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null references auth.users(id),
 title text not null check(length(title) between 1 and 160),description text not null check(length(description) between 1 and 6000),
 category text not null check(category in ('Skin & coat','Visible anatomy','General observation')),
 region text not null default 'Whole horse',review_description text,
 consent_review boolean not null default true,consent_evaluation boolean not null default false,consent_training boolean not null default false,
 consent_version text not null default 'case-review-v2',consent_at timestamptz not null default now(),
 status text not null default 'draft' check(status in ('draft','privacy_check','awaiting_vet','vet_review','awaiting_second','second_review','complete','cancelled')),
 privacy_checked_by uuid references auth.users(id),privacy_checked_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table public.carrot_research_assets(
 id uuid primary key default gen_random_uuid(),case_id uuid not null references public.carrot_research_cases(id),kind text not null check(kind in ('source','review')),
 path text not null unique,mime text not null check(mime in ('image/jpeg','image/png','image/webp','video/mp4','video/webm')),
 creator uuid not null references auth.users(id),width integer not null check(width between 1 and 12000),height integer not null check(height between 1 and 12000),
 duration numeric not null default 0 check(duration between 0 and 300),bytes integer not null check(bytes between 1 and 52428800),
 sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),created_at timestamptz not null default now(),unique(case_id,kind),
 check((mime like 'image/%' and bytes<=8388608 and duration=0) or (mime like 'video/%' and duration>0)),
 check(kind<>'review' or mime in ('image/jpeg','video/mp4','video/webm'))
);
create table public.carrot_research_reviews(
 id uuid primary key default gen_random_uuid(),case_id uuid not null references public.carrot_research_cases(id),round integer not null check(round in (1,2)),
 reviewer_id uuid not null references auth.users(id),status text not null default 'assigned' check(status in ('assigned','submitted','revoked')),
 label text,notes text,evidence jsonb,ai_exposed boolean not null default false check(ai_exposed=false),
 role_at_submission text,verified_at_submission timestamptz,submitted_at timestamptz,created_at timestamptz not null default now(),unique(case_id,reviewer_id)
);
create unique index carrot_research_active_round on public.carrot_research_reviews(case_id,round) where status in ('assigned','submitted');
alter table public.carrot_research_cases enable row level security;
alter table public.carrot_research_assets enable row level security;
alter table public.carrot_research_reviews enable row level security;
revoke all on public.carrot_research_cases,public.carrot_research_assets,public.carrot_research_reviews from public,anon,authenticated;
-- Assignment is server-side. Neither a profile role nor the uploader can grant reviewer access.
create function public.carrot_research_dispatch(cid uuid) returns void language plpgsql security definer set search_path='' as $$
declare c public.carrot_research_cases;stage integer;who uuid;
begin
 select * into c from public.carrot_research_cases where id=cid for update;
 if c.status not in ('awaiting_vet','awaiting_second') or not c.consent_review or c.privacy_checked_at is null then return;end if;
 stage:=case when c.status='awaiting_vet' then 1 else 2 end;
 select e.user_id into who from public.carrot_experts e
 where public.carrot_expert_qualified(e.user_id,c.category) and (stage=2 or e.requested_role='Veterinarian')
 and e.user_id<>c.owner_id and e.user_id<>c.privacy_checked_by and not exists(select 1 from public.carrot_expert_admins admins where admins.user_id=e.user_id)
 and not exists(select 1 from public.carrot_research_reviews r where r.case_id=cid and r.reviewer_id=e.user_id)
 order by (select count(*) from public.carrot_research_reviews q where q.reviewer_id=e.user_id and q.status='assigned'),e.created_at,e.user_id limit 1;
 if who is null then return;end if;
 insert into public.carrot_research_reviews(case_id,round,reviewer_id) values(cid,stage,who);
 update public.carrot_research_cases set status=case when stage=1 then 'vet_review' else 'second_review' end,updated_at=now() where id=cid;
 insert into public.carrot_expert_audit(actor,case_id,action,details) values(coalesce(auth.uid(),c.owner_id),cid,'research_reviewer_assigned',jsonb_build_object('round',stage,'reviewer',who));
end $$;
revoke all on function public.carrot_research_dispatch(uuid) from public,anon,authenticated;
create function public.carrot_research_media_access(object_path text,writing boolean default false) returns boolean language plpgsql stable security definer set search_path='' as $$
declare a public.carrot_research_assets;c public.carrot_research_cases;u uuid:=auth.uid();
begin
 if u is null then return false;end if;
 select * into a from public.carrot_research_assets where path=object_path;if not found then return false;end if;
 select * into c from public.carrot_research_cases where id=a.case_id;
 if writing then return a.creator=u and ((a.kind='source' and c.owner_id=u and c.status='draft') or (a.kind='review' and public.carrot_expert_admin() and c.status='privacy_check'));end if;
 if c.owner_id=u or public.carrot_expert_admin() then return true;end if;
 return a.kind='review' and c.consent_review and c.privacy_checked_at is not null and c.status in ('vet_review','awaiting_second','second_review','complete')
 and exists(select 1 from public.carrot_research_reviews r join public.carrot_experts e on e.user_id=r.reviewer_id where r.case_id=c.id and r.reviewer_id=u and r.status in ('assigned','submitted') and public.carrot_expert_qualified(u,c.category) and (r.round=2 or e.requested_role='Veterinarian'));
end $$;
revoke all on function public.carrot_research_media_access(text,boolean) from public,anon;
grant execute on function public.carrot_research_media_access(text,boolean) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('carrot-research-private','carrot-research-private',false,52428800,array['image/jpeg','image/png','image/webp','video/mp4','video/webm']);
create policy "Private research reads" on storage.objects for select to authenticated using(bucket_id='carrot-research-private' and public.carrot_research_media_access(name,false));
create policy "Reserved research uploads" on storage.objects for insert to authenticated with check(bucket_id='carrot-research-private' and public.carrot_research_media_access(name,true));
create function public.carrot_research(action text,payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();adm boolean;cid uuid;c public.carrot_research_cases;r public.carrot_research_reviews;a public.carrot_research_assets;item jsonb;shape jsonb;stage integer;mime text;asset_kind text;object_path text;asset_id uuid;who uuid;
begin
 if u is null then raise exception 'Sign in first';end if;adm:=public.carrot_expert_admin();
 if action='session' then return public.carrot_expert('session')||jsonb_build_object('workflowVersion',2,'videoReview',true);
 elsif action='my_cases' then return coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'status',status,'category',category,'createdAt',created_at) order by created_at desc) from public.carrot_research_cases where owner_id=u),'[]');
 elsif action='review_queue' then return coalesce((select jsonb_agg(jsonb_build_object('caseId',case_ref.id,'round',rr.round,'status',rr.status,'category',case_ref.category,'createdAt',rr.created_at) order by rr.created_at desc) from public.carrot_research_reviews rr join public.carrot_research_cases case_ref on case_ref.id=rr.case_id join public.carrot_experts e on e.user_id=u where rr.reviewer_id=u and rr.status in ('assigned','submitted') and case_ref.status<>'cancelled' and case_ref.consent_review and public.carrot_expert_qualified(u,case_ref.category) and (rr.round=2 or e.requested_role='Veterinarian')),'[]');
 elsif action='admin_list' then
  if not adm then raise exception 'Administrator access required';end if;
  return public.carrot_expert('admin_list')||jsonb_build_object('cases',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'status',status,'category',category,'createdAt',created_at) order by created_at desc),'[]') from public.carrot_research_cases where status<>'draft'));
 elsif action='create_case' then
  if payload->>'permissionAttested' is distinct from 'true' then raise exception 'Permission to share with two assigned reviewers is required';end if;
  if coalesce(length(trim(payload->>'title')),0) not between 1 and 160 or coalesce(length(trim(payload->>'description')),0) not between 1 and 6000 then raise exception 'Add a case description';end if;
  insert into public.carrot_research_cases(owner_id,title,description,category,region,consent_evaluation,consent_training)
  values(u,trim(payload->>'title'),trim(payload->>'description'),payload->>'category',coalesce(nullif(payload->>'region',''),'Whole horse'),coalesce((payload->>'evaluation')::boolean,false),coalesce((payload->>'training')::boolean,false)) returning id into cid;
  insert into public.carrot_expert_audit(actor,case_id,action,details) values(u,cid,'research_case_created',jsonb_build_object('consentBasis','uploader_attestation','consentVersion','case-review-v2'));return jsonb_build_object('id',cid);
 end if;
 cid:=(payload->>'caseId')::uuid;select * into c from public.carrot_research_cases where id=cid for update;if not found then raise exception 'Case unavailable';end if;
 if action='update_draft' then
  if c.owner_id<>u or c.status<>'draft' then raise exception 'This case has already been sent. Return to My cases to view it.';end if;
  if coalesce(length(trim(payload->>'title')),0) not between 1 and 160 or coalesce(length(trim(payload->>'description')),0) not between 1 and 6000 then raise exception 'Add a case description';end if;
  update public.carrot_research_cases set title=trim(payload->>'title'),description=trim(payload->>'description'),category=payload->>'category',region=coalesce(nullif(payload->>'region',''),'Whole horse'),consent_evaluation=coalesce((payload->>'evaluation')::boolean,false),consent_training=coalesce((payload->>'training')::boolean,false),updated_at=now() where id=cid;
 elsif action='reserve_asset' then
  asset_kind:=payload->>'kind';mime:=payload->>'mime';
  if not ((asset_kind='source' and c.owner_id=u and c.status='draft') or (asset_kind='review' and adm and c.status='privacy_check')) then raise exception 'Upload not permitted';end if;
  if mime not in ('image/jpeg','image/png','image/webp','video/mp4','video/webm') then raise exception 'Unsupported media type';end if;
  if asset_kind='review' then
   select * into a from public.carrot_research_assets where case_id=cid and kind='source';
   if (a.mime like 'video/%') is distinct from (mime like 'video/%') then raise exception 'Review copy must match the source media type';end if;
  end if;
  asset_id:=gen_random_uuid();object_path:=cid::text||'/'||asset_id::text||case mime when 'image/jpeg' then '.jpg' when 'image/png' then '.png' when 'image/webp' then '.webp' when 'video/mp4' then '.mp4' else '.webm' end;
  insert into public.carrot_research_assets(id,case_id,kind,path,mime,creator,width,height,duration,bytes,sha256) values(asset_id,cid,asset_kind,object_path,mime,u,(payload->>'width')::integer,(payload->>'height')::integer,coalesce((payload->>'duration')::numeric,0),(payload->>'bytes')::integer,payload->>'sha256');return jsonb_build_object('path',object_path,'id',asset_id);
 elsif action='submit_case' then
  if c.owner_id<>u or c.status<>'draft' then raise exception 'Submission not permitted';end if;
  if not exists(select 1 from public.carrot_research_assets ar join storage.objects o on o.bucket_id='carrot-research-private' and o.name=ar.path where ar.case_id=cid and ar.kind='source') then raise exception 'Upload the private photo or video first';end if;
  update public.carrot_research_cases set status='privacy_check',updated_at=now() where id=cid;
 elsif action in ('owner_case','admin_case') then
  if c.owner_id<>u and not adm then raise exception 'Case unavailable';end if;
  return jsonb_build_object('case',to_jsonb(c),'assets',(select coalesce(jsonb_agg(to_jsonb(ar)),'[]') from public.carrot_research_assets ar where ar.case_id=cid),'reviews',(select coalesce(jsonb_agg(to_jsonb(rr)-'reviewer_id' order by rr.round),'[]') from public.carrot_research_reviews rr where rr.case_id=cid and rr.status='submitted'));
 elsif action='approve_privacy' then
  if not adm or c.status<>'privacy_check' or payload->>'privacyConfirmed' is distinct from 'true' then raise exception 'Administrator privacy check required';end if;
  if coalesce(length(trim(payload->>'reviewDescription')),0) not between 1 and 6000 then raise exception 'Write an anonymous case description';end if;
  select * into a from public.carrot_research_assets where case_id=cid and kind='review';
  if not found or not exists(select 1 from storage.objects where bucket_id='carrot-research-private' and name=a.path) then raise exception 'Upload a checked review copy first';end if;
  if a.mime like 'video/%' and payload->>'videoSanitized' is distinct from 'true' then raise exception 'Confirm the separate video has no audio, metadata or identifying content';end if;
  update public.carrot_research_cases set review_description=trim(payload->>'reviewDescription'),privacy_checked_by=u,privacy_checked_at=now(),status='awaiting_vet',updated_at=now() where id=cid;
  perform public.carrot_research_dispatch(cid);
 elsif action='dispatch' then
  if not adm then raise exception 'Administrator access required';end if;perform public.carrot_research_dispatch(cid);
 elsif action='reassign' then
  if not adm or c.status not in ('vet_review','second_review') then raise exception 'Reassignment unavailable';end if;
  update public.carrot_research_reviews set status='revoked' where case_id=cid and status='assigned';
  update public.carrot_research_cases set status=case when c.status='vet_review' then 'awaiting_vet' else 'awaiting_second' end where id=cid;perform public.carrot_research_dispatch(cid);
 elsif action in ('review_case','submit_review') then
  select * into r from public.carrot_research_reviews where case_id=cid and reviewer_id=u and status in ('assigned','submitted') for update;
  if not found or c.status='cancelled' or not c.consent_review or not public.carrot_expert_qualified(u,c.category) or (r.round=1 and not exists(select 1 from public.carrot_experts where user_id=u and requested_role='Veterinarian')) then raise exception 'Review unavailable';end if;
  select * into a from public.carrot_research_assets where case_id=cid and kind='review';
  if action='submit_review' then
   if r.status<>'assigned' then raise exception 'Review already submitted';end if;
   if coalesce(length(trim(payload->>'label')),0) not between 1 and 160 or coalesce(length(trim(payload->>'notes')),0) not between 1 and 6000 then raise exception 'Complete your input';end if;
   if a.mime like 'image/%' then
    if not public.carrot_valid_shapes(payload->'evidence') then raise exception 'Mark at least one evidence region';end if;
   else
    if jsonb_typeof(payload->'evidence') is distinct from 'array' or jsonb_array_length(payload->'evidence') not between 1 and 50 then raise exception 'Mark a relevant video time';end if;
    for shape in select * from jsonb_array_elements(payload->'evidence') loop
     if shape->>'type' is distinct from 'frame' or jsonb_typeof(shape->'time') is distinct from 'number' or (shape->>'time')::numeric<0 or (shape->>'time')::numeric>a.duration then raise exception 'Invalid video evidence time';end if;
    end loop;
   end if;
   update public.carrot_research_reviews set label=trim(payload->>'label'),notes=trim(payload->>'notes'),evidence=payload->'evidence',status='submitted',submitted_at=now(),role_at_submission=(select requested_role from public.carrot_experts where user_id=u),verified_at_submission=(select verified_at from public.carrot_experts where user_id=u) where id=r.id;
   update public.carrot_research_cases set status=case when r.round=1 then 'awaiting_second' else 'complete' end,updated_at=now() where id=cid;
   if r.round=1 then perform public.carrot_research_dispatch(cid);end if;
  else
   return jsonb_build_object('caseId',cid,'round',r.round,'category',c.category,'region',c.region,'description',c.review_description,'status',r.status,'asset',jsonb_build_object('path',a.path,'mime',a.mime,'width',a.width,'height',a.height,'duration',a.duration,'sha256',a.sha256),'myReview',case when r.status='submitted' then jsonb_build_object('label',r.label,'notes',r.notes,'evidence',r.evidence) else null end);
  end if;
 elsif action='cancel' then
  if c.owner_id<>u and not adm then raise exception 'Not permitted';end if;
  update public.carrot_research_cases set status='cancelled',consent_review=false,consent_evaluation=false,consent_training=false,updated_at=now() where id=cid;
  update public.carrot_research_reviews set status='revoked' where case_id=cid and status='assigned';
 else raise exception 'Unknown action';end if;
 insert into public.carrot_expert_audit(actor,case_id,action,details) values(u,cid,'research_'||action,jsonb_build_object('aiExposure','not_exposed','independentRounds',true));return jsonb_build_object('ok',true);
end $$;
revoke all on function public.carrot_research(text,jsonb) from public,anon;
grant execute on function public.carrot_research(text,jsonb) to authenticated;
commit;
