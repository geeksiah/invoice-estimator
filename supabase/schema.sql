-- Estimates app: cloud database (Supabase / Postgres)
-- Run this once: Supabase dashboard -> SQL Editor -> New query -> paste -> Run.
-- One project can hold many companies. Each company only ever sees its own data.

-- 1. Companies and the people in them
create table if not exists public.orgs (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.members (
  org_id  uuid not null references public.orgs(id) on delete cascade,
  user_id uuid not null,
  email   text not null,
  role    text not null default 'Staff' check (role in ('Owner', 'Admin', 'Staff')),
  primary key (org_id, user_id)
);
create unique index if not exists members_one_company on public.members (user_id);
alter table public.orgs    enable row level security;
alter table public.members enable row level security;

-- the signed-in person's company (null if they have none yet)
create or replace function public.my_org() returns uuid
language sql stable security definer set search_path = public as $$
  select org_id from public.members where user_id = auth.uid() limit 1
$$;

drop policy if exists "own org" on public.orgs;
create policy "own org" on public.orgs for select to authenticated using (id = public.my_org());
drop policy if exists "own team" on public.members;
create policy "own team" on public.members for select to authenticated using (org_id = public.my_org());

-- 2. All app data. One row per client, estimate, supplier, reminder, project...
create table if not exists public.records (
  org_id     uuid        not null default public.my_org() references public.orgs(id) on delete cascade,
  col        text        not null,
  id         text        not null,
  data       jsonb       not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  deleted    boolean     not null default false,
  seq        bigint      not null default 0,
  primary key (org_id, col, id)
);
create index if not exists records_org_seq_idx on public.records (org_id, seq);
create index if not exists records_track_idx on public.records ((data ->> 'trackToken')) where col = 'projects';

-- every change gets the next number, so devices can ask "what changed since N?"
create sequence if not exists public.records_seq;
create or replace function public.records_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.org_id := coalesce(new.org_id, public.my_org());
  new.seq := nextval('public.records_seq');
  return new;
end $$;
drop trigger if exists records_stamp on public.records;
create trigger records_stamp before insert or update on public.records
  for each row execute function public.records_stamp();

alter table public.records enable row level security;
drop policy if exists "company read"  on public.records;
drop policy if exists "company write" on public.records;
create policy "company read"  on public.records for select to authenticated using (org_id = public.my_org());
create policy "company write" on public.records for all    to authenticated
  using (org_id = public.my_org()) with check (org_id = public.my_org());

-- 3. Sign-up: create a company and become its owner
create or replace function public.create_company(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_email text := lower(auth.jwt() ->> 'email');
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if public.my_org() is not null then raise exception 'You already belong to a company'; end if;
  if length(trim(coalesce(p_name, ''))) = 0 then raise exception 'Company name is required'; end if;
  insert into public.orgs (name) values (trim(p_name)) returning id into v_org;
  insert into public.members (org_id, user_id, email, role) values (v_org, auth.uid(), v_email, 'Owner');
  insert into public.records (org_id, col, id, data) values (v_org, 'settings', 'company',
    jsonb_build_object('id', 'company', 'name', trim(p_name),
      'team', jsonb_build_array(jsonb_build_object('name', '', 'email', v_email, 'role', 'Owner'))));
  return v_org;
end $$;

-- 4. Team: the owner adds an email under Settings > Team. When that person
--    signs up or signs in, they join the company that listed them.
create or replace function public.join_company() returns uuid
language plpgsql security definer set search_path = public as $$
declare v_email text := lower(auth.jwt() ->> 'email'); v_org uuid; v_role text;
begin
  if auth.uid() is null then return null; end if;
  if public.my_org() is not null then return public.my_org(); end if;
  select r.org_id, coalesce(t ->> 'role', 'Staff') into v_org, v_role
    from public.records r, jsonb_array_elements(coalesce(r.data -> 'team', '[]'::jsonb)) t
   where r.col = 'settings' and r.id = 'company' and not r.deleted and lower(t ->> 'email') = v_email
   limit 1;
  if v_org is null then return null; end if;
  if v_role not in ('Owner', 'Admin', 'Staff') then v_role := 'Staff'; end if;
  insert into public.members (org_id, user_id, email, role) values (v_org, auth.uid(), v_email, v_role);
  return v_org;
end $$;

-- 5. Client tracking page. Anyone holding a project's private link can read
--    that one project's title, stages and updates, plus the company's name,
--    phone, logo and colour. No prices, no office notes, no other clients.
create or replace function public.track(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when length(coalesce(p_token, '')) < 16 then null else (
    select jsonb_build_object(
      'title',   r.data ->> 'title',
      'client',  r.data ->> 'clientName',
      'site',    r.data ->> 'site',
      'status',  r.data ->> 'status',
      'stages',  coalesce(r.data -> 'stages',  '[]'::jsonb),
      'updates', coalesce(r.data -> 'updates', '[]'::jsonb),
      'company', (select jsonb_build_object('name', s.data ->> 'name', 'phone', s.data ->> 'phone', 'logo', s.data ->> 'logo',
                         'brandColor', s.data ->> 'brandColor', 'countryCode', s.data ->> 'countryCode')
                    from public.records s where s.org_id = r.org_id and s.col = 'settings' and s.id = 'company' and not s.deleted)
    )
    from public.records r
    where r.col = 'projects' and not r.deleted and r.data ->> 'trackToken' = p_token
      and coalesce((r.data ->> 'trackOn')::boolean, false)
    limit 1
  ) end
$$;

-- Data API access (row level security above still decides which rows)
grant usage on schema public to anon, authenticated;
grant select on public.orgs, public.members to authenticated;
grant select, insert, update, delete on public.records to authenticated;
grant usage on sequence public.records_seq to authenticated;

revoke all on function public.track(text) from public;
revoke all on function public.create_company(text) from public;
revoke all on function public.join_company() from public;
grant execute on function public.track(text) to anon, authenticated;
grant execute on function public.create_company(text) to authenticated;
grant execute on function public.join_company() to authenticated;
grant execute on function public.my_org() to authenticated;

-- 6. SMS (Arkesel). Each company sends under its own sender name, either
--    through the platform's Arkesel account (counted against a monthly
--    limit) or through its own Arkesel account. Keys never reach the app:
--    only the Netlify function reads them, with the service key.
alter table public.orgs add column if not exists sms_limit integer not null default 200;

create table if not exists public.sms_accounts (
  org_id     uuid primary key references public.orgs(id) on delete cascade,
  mode       text not null default 'included' check (mode in ('included', 'own')),
  sender     text not null default '' check (length(sender) <= 11),
  api_key    text not null default '',
  updated_at timestamptz not null default now()
);
create table if not exists public.sms_log (
  id         bigserial primary key,
  org_id     uuid not null references public.orgs(id) on delete cascade,
  user_id    uuid,
  recipient  text not null,
  parts      integer not null default 1,
  mode       text not null,
  ok         boolean not null,
  detail     text,
  created_at timestamptz not null default now()
);
create index if not exists sms_log_org_month on public.sms_log (org_id, created_at);
alter table public.sms_accounts enable row level security;   -- no policies: reached only through the functions below
alter table public.sms_log      enable row level security;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.members where user_id = auth.uid() limit 1
$$;

-- Owner or admin saves the SMS choice. An empty key keeps the saved one.
create or replace function public.set_sms_account(p_mode text, p_sender text, p_api_key text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid := public.my_org();
begin
  if v_org is null then raise exception 'Sign in first'; end if;
  if public.my_role() not in ('Owner', 'Admin') then raise exception 'Only the owner can change SMS'; end if;
  if p_mode not in ('included', 'own') then raise exception 'Unknown SMS option'; end if;
  if p_sender !~ '^[A-Za-z0-9 ]{0,11}$' then raise exception 'Sender name: up to 11 letters or numbers'; end if;
  insert into public.sms_accounts (org_id, mode, sender, api_key) values (v_org, p_mode, trim(p_sender), coalesce(trim(p_api_key), ''))
  on conflict (org_id) do update set mode = excluded.mode, sender = excluded.sender,
    api_key = case when coalesce(trim(p_api_key), '') = '' then public.sms_accounts.api_key else excluded.api_key end,
    updated_at = now();
end $$;

-- What the settings screen shows. Never returns the key itself.
create or replace function public.sms_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'mode',   coalesce(a.mode, 'included'),
    'sender', coalesce(a.sender, ''),
    'hasKey', coalesce(a.api_key, '') <> '',
    'limit',  o.sms_limit,
    'used',   (select coalesce(sum(l.parts), 0) from public.sms_log l
                where l.org_id = o.id and l.ok and l.mode = coalesce(a.mode, 'included')
                  and l.created_at >= date_trunc('month', now())))
  from public.orgs o left join public.sms_accounts a on a.org_id = o.id
  where o.id = public.my_org()
$$;

revoke all on function public.set_sms_account(text, text, text) from public;
revoke all on function public.sms_status() from public;
grant execute on function public.set_sms_account(text, text, text) to authenticated;
grant execute on function public.sms_status() to authenticated;

-- ---------------------------------------------------------------------------
-- Single-company mode (Power Roofing System). Applied on 12 Dec 2026.
-- New companies can no longer be created from the app; people join by invite.
-- The company row and its settings (with the owner's email under Team) are
-- created once by hand in the SQL editor.
revoke execute on function public.create_company(text) from anon, authenticated, public;
revoke execute on function public.my_org() from anon, public;
revoke execute on function public.my_role() from anon, public;
revoke execute on function public.records_stamp() from anon, public;
grant execute on function public.my_org() to authenticated;
grant execute on function public.my_role() to authenticated;
