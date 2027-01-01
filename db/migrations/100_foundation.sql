-- Roles, sign-in and file records. The app talks to the database through Neon's Data API with short-lived
-- tokens it signs itself: `anonymous` for visitors, `authenticated` for signed-in people, `service_role` for the server.

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anonymous') then create role anonymous nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
grant service_role to authenticator;
grant usage on schema public to anonymous, authenticated, service_role;
revoke create on schema public from public;
alter default privileges revoke execute on functions from public;

-- Sign-in -------------------------------------------------------------------
-- Not exposed through the Data API, and reachable only through the functions in 210_sign_in.sql.
create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and email like '%_@_%' and length(email) <= 200),
  password_hash text,
  full_name text not null default '',
  created_at timestamptz not null default now(),
  password_changed_at timestamptz
);
-- Only hashes of session and link tokens are stored, so a copy of the database cannot be used to sign in.
create table auth.sessions (
  token_hash text primary key check (length(token_hash) = 64),
  user_id uuid not null references auth.users (id) on delete cascade,
  from_link boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_user_idx on auth.sessions (user_id);
create table auth.password_links (
  token_hash text primary key check (length(token_hash) = 64),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  expires_at timestamptz not null
);

create function auth.uid() returns uuid language sql stable set search_path = '' as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
$$;
create function auth.role() returns text language sql stable set search_path = '' as $$
  select nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'
$$;
grant usage on schema auth to anonymous, authenticated, service_role;
grant execute on function auth.uid(), auth.role() to anonymous, authenticated, service_role;

-- Files ---------------------------------------------------------------------
-- The files sit in Neon Object Storage. Every upload is recorded here first, which is where limits are enforced.
create schema storage;
create table storage.buckets (
  id text primary key,
  public boolean not null,
  file_size_limit bigint not null,
  allowed_mime_types text[] not null
);
create table storage.objects (
  bucket_id text not null references storage.buckets (id),
  name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  created_at timestamptz not null default now(),
  uploaded_at timestamptz,
  primary key (bucket_id, name)
);
create index objects_unfinished_idx on storage.objects (created_at) where uploaded_at is null;
