begin;
-- Current choices plus immutable receipts in the existing private audit log.
create table public.carrot_ai_permissions(
 case_id uuid not null,legacy boolean not null default false,
 actor uuid not null references auth.users(id),contribution text not null check(contribution in ('case','review')),
 evaluation boolean not null default false,training boolean not null default false,
 notice_version text not null check(notice_version='ai-use-v1'),decided_at timestamptz not null default now(),
 primary key(case_id,legacy,actor,contribution)
);
alter table public.carrot_ai_permissions enable row level security;
revoke all on public.carrot_ai_permissions from public,anon,authenticated;
create function public.carrot_ai_consent(action text,payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();cid uuid;old_case boolean;who uuid;removed timestamptz;
 contribution_kind text;p public.carrot_ai_permissions;evaluation_choice boolean;training_choice boolean;
 case_eval boolean;case_train boolean;
begin
 if u is null then raise exception 'Sign in first';end if;
 if action not in ('get','set') then raise exception 'Unknown action';end if;
 cid:=(payload->>'caseId')::uuid;old_case:=coalesce((payload->>'legacy')::boolean,false);
 if old_case then
  select owner_id,deleted_at,consent_evaluation,consent_training into who,removed,case_eval,case_train from public.carrot_expert_cases where id=cid for update;
 else
  select owner_id,deleted_at,consent_evaluation,consent_training into who,removed,case_eval,case_train from public.carrot_research_cases where id=cid for update;
 end if;
 if who is null or removed is not null then raise exception 'Case unavailable';end if;
 if who=u then contribution_kind:='case';
 elsif old_case and exists(select 1 from public.carrot_expert_assignments where case_id=cid and reviewer_id=u) then contribution_kind:='review';
 elsif not old_case and exists(select 1 from public.carrot_research_reviews where case_id=cid and reviewer_id=u) then contribution_kind:='review';
 else raise exception 'Only the creator or their own reviewer can manage this permission';end if;
 if action='set' then
  if payload->>'noticeVersion' is distinct from 'ai-use-v1' then raise exception 'Read the current AI-use permission notice';end if;
  if jsonb_typeof(payload->'evaluation') is distinct from 'boolean' or jsonb_typeof(payload->'training') is distinct from 'boolean' then raise exception 'Choose each permission explicitly';end if;
  evaluation_choice:=(payload->>'evaluation')::boolean;training_choice:=(payload->>'training')::boolean;
  insert into public.carrot_ai_permissions(case_id,legacy,actor,contribution,evaluation,training,notice_version)
   values(cid,old_case,u,contribution_kind,evaluation_choice,training_choice,'ai-use-v1')
   on conflict(case_id,legacy,actor,contribution) do update set evaluation=excluded.evaluation,training=excluded.training,notice_version=excluded.notice_version,decided_at=now();
  if contribution_kind='case' then
   if old_case then update public.carrot_expert_cases set consent_evaluation=evaluation_choice,consent_training=training_choice,updated_at=now() where id=cid;
   else update public.carrot_research_cases set consent_evaluation=evaluation_choice,consent_training=training_choice,updated_at=now() where id=cid;end if;
   case_eval:=evaluation_choice;case_train:=training_choice;
  end if;
  insert into public.carrot_expert_audit(actor,case_id,action,details) values(u,cid,'ai_use_permission_recorded',jsonb_build_object('legacy',old_case,'contribution',contribution_kind,'evaluation',evaluation_choice,'training',training_choice,'noticeVersion','ai-use-v1','scope','privacy-checked copy or own review contribution','withdrawal','future dataset use only; completed training may not be reversible'));
 end if;
 select * into p from public.carrot_ai_permissions where case_id=cid and legacy=old_case and actor=u and contribution=contribution_kind;
 return jsonb_build_object('contribution',contribution_kind,'evaluation',coalesce(p.evaluation,false) and (contribution_kind='review' or case_eval),'training',coalesce(p.training,false) and (contribution_kind='review' or case_train),'noticeVersion',p.notice_version,'decidedAt',p.decided_at);
end $$;
revoke all on function public.carrot_ai_consent(text,jsonb) from public,anon;
grant execute on function public.carrot_ai_consent(text,jsonb) to authenticated;

-- A permission gate for future dataset builders, not a training job or proof of quality.
-- No public/client grant. Current permission is required at every future dataset export.
create view public.carrot_ai_permitted_examples as
 select c.id as case_id,r.id as review_id,
  (c.consent_training and owner_permission.training and reviewer_permission.training) as training_allowed,
  (c.consent_evaluation and owner_permission.evaluation and reviewer_permission.evaluation) as evaluation_allowed
 from public.carrot_research_cases c
 join public.carrot_research_reviews r on r.case_id=c.id and r.status='submitted' and r.ai_exposed=false
 join public.carrot_ai_permissions owner_permission on owner_permission.case_id=c.id and not owner_permission.legacy and owner_permission.actor=c.owner_id and owner_permission.contribution='case' and owner_permission.notice_version='ai-use-v1'
 join public.carrot_ai_permissions reviewer_permission on reviewer_permission.case_id=c.id and not reviewer_permission.legacy and reviewer_permission.actor=r.reviewer_id and reviewer_permission.contribution='review' and reviewer_permission.notice_version='ai-use-v1'
 where c.status='complete' and c.deleted_at is null and c.consent_review and c.privacy_checked_at is not null
 and exists(select 1 from public.carrot_research_assets a join storage.objects o on o.bucket_id='carrot-research-private' and o.name=a.path where a.case_id=c.id and a.kind='review')
 and r.role_at_submission is not null and r.verified_at_submission is not null
 and ((c.consent_training and owner_permission.training and reviewer_permission.training) or (c.consent_evaluation and owner_permission.evaluation and reviewer_permission.evaluation));
revoke all on public.carrot_ai_permitted_examples from public,anon,authenticated;
commit;
