-- Second step for administrators: a six-digit code from an authenticator app, or a single-use recovery code.
-- Secrets arrive encrypted by the server and recovery codes hashed, so a copy of the database cannot be used to sign in.
create table auth.two_step (
  user_id uuid primary key references auth.users (id) on delete cascade,
  secret text not null,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  last_step bigint not null default 0
);
create table auth.recovery_codes (
  user_id uuid not null references auth.users (id) on delete cascade,
  code_hash text not null check (length(code_hash) = 64),
  primary key (user_id, code_hash)
);
-- A waiting session has the right password or link, but not the code yet. Nothing else accepts it.
alter table auth.sessions add column waiting boolean not null default false;

create function auth.has_two_step(p_user uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.two_step t where t.user_id = p_user and t.confirmed_at is not null)
$$;

-- Returns true when the code is still needed.
drop function public.start_session(uuid, text);
create function public.start_session(p_user uuid, p_token_hash text) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_waiting boolean := auth.has_two_step(p_user);
begin
  delete from auth.sessions where expires_at < now();
  insert into auth.sessions (token_hash, user_id, waiting, expires_at)
  values (p_token_hash, p_user, v_waiting, now() + case when v_waiting then interval '10 minutes' else interval '30 days' end);
  return v_waiting;
end $$;

create or replace function public.use_password_link(p_token_hash text, p_session_hash text) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_waiting boolean;
begin
  delete from auth.password_links where token_hash = p_token_hash and expires_at > now() returning user_id into v_user;
  if v_user is null then return false; end if;
  v_waiting := auth.has_two_step(v_user);
  insert into auth.sessions (token_hash, user_id, from_link, waiting, expires_at)
  values (p_session_hash, v_user, true, v_waiting, now() + case when v_waiting then interval '10 minutes' else interval '30 days' end);
  return true;
end $$;

drop function public.session_profile(text);
create function public.session_profile(p_token_hash text)
returns table (id uuid, email text, full_name text, phone text, role public.user_role, is_active boolean, can_set_password boolean, has_two_step boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.email, p.full_name, p.phone, p.role, p.is_active, s.from_link and s.created_at > now() - interval '1 hour', auth.has_two_step(p.id)
  from auth.sessions s join public.profiles p on p.id = s.user_id where s.token_hash = p_token_hash and s.expires_at > now() and not s.waiting
$$;

create function public.waiting_session(p_token_hash text) returns uuid language sql stable security definer set search_path = '' as $$
  select s.user_id from auth.sessions s where s.token_hash = p_token_hash and s.expires_at > now() and s.waiting
$$;

-- Keeps one unfinished secret for an hour, so reloading the page shows the same picture. Null once the second step is on.
create function public.begin_two_step(p_user uuid, p_secret text) returns text language plpgsql security definer set search_path = '' as $$
declare v_secret text;
begin
  delete from auth.two_step where user_id = p_user and confirmed_at is null and created_at < now() - interval '1 hour';
  insert into auth.two_step (user_id, secret) values (p_user, p_secret) on conflict (user_id) do nothing;
  select t.secret into v_secret from auth.two_step t where t.user_id = p_user and t.confirmed_at is null;
  return v_secret;
end $$;

create function public.two_step_secret(p_user uuid) returns text language sql stable security definer set search_path = '' as $$
  select t.secret from auth.two_step t where t.user_id = p_user
$$;

create function public.set_recovery_codes(p_user uuid, p_codes text[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.recovery_codes where user_id = p_user;
  insert into auth.recovery_codes (user_id, code_hash) select p_user, c from unnest(p_codes) c;
end $$;

-- Turns the second step on and signs out every other device.
create function public.enable_two_step(p_user uuid, p_secret text, p_step bigint, p_codes text[], p_session_hash text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update auth.two_step set confirmed_at = now(), last_step = p_step where user_id = p_user and secret = p_secret and confirmed_at is null;
  if not found then return false; end if;
  perform public.set_recovery_codes(p_user, p_codes);
  delete from auth.sessions where user_id = p_user and token_hash <> p_session_hash;
  delete from auth.password_links where user_id = p_user;
  return true;
end $$;

-- Uses up a code. The server has already checked that p_step fits the secret; each step and each recovery code works once.
create function public.take_code(p_user uuid, p_step bigint, p_code_hash text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_step is not null then
    update auth.two_step set last_step = p_step where user_id = p_user and confirmed_at is not null and last_step < p_step;
  else
    delete from auth.recovery_codes where user_id = p_user and code_hash = p_code_hash;
  end if;
  return found;
end $$;

-- Completes a waiting session under a new token.
create function public.finish_session(p_token_hash text, p_new_hash text, p_step bigint, p_code_hash text) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  select user_id into v_user from auth.sessions where token_hash = p_token_hash and waiting and expires_at > now() for update;
  if v_user is null or not public.take_code(v_user, p_step, p_code_hash) then return false; end if;
  update auth.sessions set token_hash = p_new_hash, waiting = false, expires_at = now() + interval '30 days' where token_hash = p_token_hash;
  return true;
end $$;

create function public.recovery_codes_left(p_user uuid) returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from auth.recovery_codes where user_id = p_user
$$;

-- For a new phone. Signs out every device except the one given.
create function public.remove_two_step(p_user uuid, p_keep_session text default '') returns void language sql security definer set search_path = '' as $$
  delete from auth.two_step where user_id = p_user;
  delete from auth.recovery_codes where user_id = p_user;
  delete from auth.sessions where user_id = p_user and token_hash <> p_keep_session;
$$;

revoke all on function auth.has_two_step(uuid) from public, anonymous, authenticated;
do $$
declare f text;
begin
  foreach f in array array['start_session(uuid, text)', 'session_profile(text)', 'waiting_session(text)', 'begin_two_step(uuid, text)', 'two_step_secret(uuid)', 'set_recovery_codes(uuid, text[])',
    'enable_two_step(uuid, text, bigint, text[], text)', 'take_code(uuid, bigint, text)', 'finish_session(text, text, bigint, text)', 'recovery_codes_left(uuid)', 'remove_two_step(uuid, text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anonymous, authenticated';
    execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
end $$;
