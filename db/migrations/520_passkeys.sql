-- Fingerprint, face or screen lock as the second step for administrators (passkeys). Only public keys are stored.
create table auth.passkeys (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  public_key text not null,
  counter bigint not null default 0,
  transports text[] not null default '{}',
  name text not null check (length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create index passkeys_user_idx on auth.passkeys (user_id);
-- The challenge belongs to one session and works once. `confirmed_at` is when this session last proved who is using it.
alter table auth.sessions add column challenge text, add column challenge_at timestamptz, add column confirmed_at timestamptz;

create or replace function auth.has_two_step(p_user uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.two_step t where t.user_id = p_user and t.confirmed_at is not null) or exists (select 1 from auth.passkeys k where k.user_id = p_user)
$$;

drop function public.session_profile(text);
create function public.session_profile(p_token_hash text)
returns table (id uuid, email text, full_name text, phone text, role public.user_role, is_active boolean, can_set_password boolean, has_two_step boolean, just_confirmed boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.email, p.full_name, p.phone, p.role, p.is_active, s.from_link and s.created_at > now() - interval '1 hour', auth.has_two_step(p.id), coalesce(s.confirmed_at > now() - interval '10 minutes', false)
  from auth.sessions s join public.profiles p on p.id = s.user_id where s.token_hash = p_token_hash and s.expires_at > now() and not s.waiting
$$;

create function public.set_challenge(p_token_hash text, p_challenge text) returns void language sql security definer set search_path = '' as $$
  update auth.sessions set challenge = p_challenge, challenge_at = now() where token_hash = p_token_hash and expires_at > now()
$$;
create function public.take_challenge(p_token_hash text) returns text language plpgsql security definer set search_path = '' as $$
declare v text; v_at timestamptz;
begin
  select challenge, challenge_at into v, v_at from auth.sessions where token_hash = p_token_hash and expires_at > now() for update;
  update auth.sessions set challenge = null, challenge_at = null where token_hash = p_token_hash;
  return case when v_at > now() - interval '5 minutes' then v end;
end $$;

create function public.list_passkeys(p_user uuid) returns table (id text, public_key text, counter bigint, transports text[], name text, created_at timestamptz, last_used_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select k.id, k.public_key, k.counter, k.transports, k.name, k.created_at, k.last_used_at from auth.passkeys k where k.user_id = p_user order by k.created_at
$$;

-- The first one turns the second step on: recovery codes are saved and every other device is signed out. Returns whether it was the first.
create function public.add_passkey(p_user uuid, p_id text, p_public_key text, p_counter bigint, p_transports text[], p_name text, p_codes text[], p_session_hash text) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_first boolean;
begin
  perform 1 from auth.users where id = p_user for update;
  v_first := not auth.has_two_step(p_user);
  insert into auth.passkeys (id, user_id, public_key, counter, transports, name) values (p_id, p_user, p_public_key, p_counter, p_transports, p_name);
  if v_first then
    delete from auth.two_step where user_id = p_user;
    perform public.set_recovery_codes(p_user, p_codes);
    delete from auth.sessions where user_id = p_user and token_hash <> p_session_hash;
    delete from auth.password_links where user_id = p_user;
  end if;
  update auth.sessions set confirmed_at = now() where token_hash = p_session_hash and not waiting;
  return v_first;
end $$;

-- After the server has checked the signature. Completes a waiting session, or confirms one that is already open.
create function public.use_passkey(p_token_hash text, p_new_hash text, p_id text, p_counter bigint) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_waiting boolean;
begin
  select user_id, waiting into v_user, v_waiting from auth.sessions where token_hash = p_token_hash and expires_at > now() for update;
  update auth.passkeys set counter = p_counter, last_used_at = now() where id = p_id and user_id = v_user and (p_counter > counter or (p_counter = 0 and counter = 0));
  if not found then return false; end if;
  if v_waiting then update auth.sessions set token_hash = p_new_hash, waiting = false, confirmed_at = now(), expires_at = now() + interval '30 days' where token_hash = p_token_hash;
  else update auth.sessions set confirmed_at = now() where token_hash = p_token_hash; end if;
  return true;
end $$;

create function public.confirm_session(p_token_hash text) returns void language sql security definer set search_path = '' as $$
  update auth.sessions set confirmed_at = now() where token_hash = p_token_hash and not waiting
$$;

create or replace function public.finish_session(p_token_hash text, p_new_hash text, p_step bigint, p_code_hash text) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  select user_id into v_user from auth.sessions where token_hash = p_token_hash and waiting and expires_at > now() for update;
  if v_user is null or not public.take_code(v_user, p_step, p_code_hash) then return false; end if;
  update auth.sessions set token_hash = p_new_hash, waiting = false, confirmed_at = now(), expires_at = now() + interval '30 days' where token_hash = p_token_hash;
  return true;
end $$;

-- Removes one way to confirm (null = the authenticator app). Recovery codes go with the last one.
create function public.remove_second_step(p_user uuid, p_passkey text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_passkey is null then delete from auth.two_step where user_id = p_user;
  else delete from auth.passkeys where user_id = p_user and id = p_passkey; end if;
  if not auth.has_two_step(p_user) then delete from auth.recovery_codes where user_id = p_user; end if;
end $$;

create function public.has_authenticator(p_user uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.two_step where user_id = p_user and confirmed_at is not null)
$$;

create or replace function public.remove_two_step(p_user uuid, p_keep_session text default '') returns void language sql security definer set search_path = '' as $$
  delete from auth.two_step where user_id = p_user;
  delete from auth.passkeys where user_id = p_user;
  delete from auth.recovery_codes where user_id = p_user;
  delete from auth.sessions where user_id = p_user and token_hash <> p_keep_session;
$$;

do $$
declare f text;
begin
  foreach f in array array['session_profile(text)', 'set_challenge(text, text)', 'take_challenge(text)', 'list_passkeys(uuid)', 'add_passkey(uuid, text, text, bigint, text[], text, text[], text)', 'use_passkey(text, text, text, bigint)',
    'confirm_session(text)', 'finish_session(text, text, bigint, text)', 'remove_second_step(uuid, text)', 'has_authenticator(uuid)', 'remove_two_step(uuid, text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anonymous, authenticated';
    execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
end $$;
