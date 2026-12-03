begin;
-- Recoverable deletion. Clinical review never restarts when a case is restored.
alter table public.carrot_research_cases add column deleted_at timestamptz;
alter table public.carrot_expert_cases add column deleted_at timestamptz;

create function public.carrot_case_trash(action text,payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();cid uuid;legacy boolean;owner uuid;removed timestamptz;
begin
 if u is null then raise exception 'Sign in first';end if;
 if action='deleted_cases' then
  return coalesce((select jsonb_agg(to_jsonb(t) order by t."deletedAt" desc) from (
   select id,title,deleted_at as "deletedAt",false as legacy from public.carrot_research_cases where owner_id=u and deleted_at is not null
   union all select id,private_title,deleted_at,true from public.carrot_expert_cases where owner_id=u and deleted_at is not null
  ) t),'[]');
 end if;
 if action not in ('delete_case','restore_case') then raise exception 'Unknown action';end if;
 cid:=(payload->>'caseId')::uuid;legacy:=coalesce((payload->>'legacy')::boolean,false);
 if legacy then
  select owner_id,deleted_at into owner,removed from public.carrot_expert_cases where id=cid for update;
 else
  select owner_id,deleted_at into owner,removed from public.carrot_research_cases where id=cid for update;
 end if;
 if owner is null or owner<>u then raise exception 'Only the creator can delete or restore this case';end if;
 if action='delete_case' then
  if removed is not null then return jsonb_build_object('ok',true);end if;
  if legacy then
   update public.carrot_expert_cases set deleted_at=now(),status='withdrawn',consent_review=false,consent_evaluation=false,consent_training=false,updated_at=now() where id=cid;
   update public.carrot_expert_assignments set status='revoked' where case_id=cid and status='assigned';
  else
   update public.carrot_research_cases set deleted_at=now(),status='cancelled',consent_review=false,consent_evaluation=false,consent_training=false,updated_at=now() where id=cid;
   update public.carrot_research_reviews set status='revoked' where case_id=cid and status='assigned';
  end if;
 else
  if removed is null then return jsonb_build_object('ok',true);end if;
  if legacy then update public.carrot_expert_cases set deleted_at=null,updated_at=now() where id=cid;
  else update public.carrot_research_cases set deleted_at=null,updated_at=now() where id=cid;end if;
 end if;
 insert into public.carrot_expert_audit(actor,case_id,action,details) values(u,cid,action,jsonb_build_object('legacy',legacy,'recoverable',true,'reviewsRestarted',false));
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.carrot_case_trash(text,jsonb) from public,anon;
grant execute on function public.carrot_case_trash(text,jsonb) to authenticated;

-- Preserve the existing checked RPC bodies and grants. Patch only the explicit
-- list/detail/media guards, aborting the transaction if an expected anchor changed.
do $$
declare signature text;definition text;needle text;replacement text;pair record;
begin
 foreach signature in array array['public.carrot_research(text,jsonb)','public.carrot_expert(text,jsonb)'] loop
  definition:=pg_get_functiondef(signature::regprocedure);
  for pair in select * from (values
   ('where owner_id=u)', 'where owner_id=u and deleted_at is null)'),
   ('where status<>''draft''', 'where status<>''draft'' and deleted_at is null'),
   ('if not found then raise exception ''Case unavailable''', 'if not found or c.deleted_at is not null then raise exception ''Case unavailable''')
  ) as patches(old_text,new_text) loop
   if position(pair.old_text in definition)=0 then raise exception 'Case deletion patch anchor missing in %: %',signature,pair.old_text;end if;
   definition:=replace(definition,pair.old_text,pair.new_text);
  end loop;
  execute definition;
 end loop;
 foreach signature in array array['public.carrot_research_media_access(text,boolean)','public.carrot_expert_media_access(text,boolean)'] loop
  definition:=pg_get_functiondef(signature::regprocedure);
  needle:=case when signature like '%research%' then 'select * into c from public.carrot_research_cases where id=a.case_id;' else 'select * into c from public.carrot_expert_cases where id=a.case_id;' end;
  if position(needle in definition)=0 then raise exception 'Media deletion patch anchor missing in %',signature;end if;
  replacement:=needle||' if c.deleted_at is not null then return false;end if;';
  execute replace(definition,needle,replacement);
 end loop;
end $$;
commit;
