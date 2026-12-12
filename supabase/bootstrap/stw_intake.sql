begin;
create schema if not exists stw_private;
revoke all on schema stw_private from public, anon, authenticated;

create table if not exists stw_private.intake (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('employer', 'candidate', 'contact', 'storm_worker', 'storm_crew')),
  contact_email text not null,
  payload jsonb not null,
  attribution jsonb not null default '{}',
  fingerprint text not null,
  review_status text not null default 'new' check (review_status in ('new', 'in_review', 'closed'))
);

alter table stw_private.intake enable row level security;
revoke all on stw_private.intake from public, anon, authenticated, service_role;
create index if not exists stw_intake_review_idx on stw_private.intake (review_status, created_at);
create index if not exists stw_intake_duplicate_idx on stw_private.intake (fingerprint, created_at desc);

create or replace function public.stw_receive_intake(p_kind text, p_email text, p_payload jsonb, p_attribution jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  submission uuid;
  signature text := pg_catalog.md5(p_kind || p_email || p_payload::text);
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(signature, 0));
  select id into submission from stw_private.intake
    where fingerprint = signature and created_at >= now() - interval '1 day'
    order by created_at desc limit 1;
  if submission is null then
    insert into stw_private.intake (kind, contact_email, payload, attribution, fingerprint)
    values (p_kind, p_email, p_payload, p_attribution, signature)
    returning id into submission;
  end if;
  return submission;
end;
$$;
revoke all on function public.stw_receive_intake(text,text,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.stw_receive_intake(text,text,jsonb,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
