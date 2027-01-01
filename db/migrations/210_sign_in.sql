-- Sign-in functions. Only the server (service_role) may call them.

create function public.create_login(p_email text, p_full_name text default '') returns uuid language sql security definer set search_path = '' as $$
  insert into auth.users (email, full_name) values (lower(trim(p_email)), left(coalesce(p_full_name, ''), 160)) returning id
$$;

create function public.find_login(p_email text) returns table (id uuid, password_hash text) language sql stable security definer set search_path = '' as $$
  select u.id, u.password_hash from auth.users u where u.email = lower(trim(p_email))
$$;

create function public.login_password(p_user uuid) returns text language sql stable security definer set search_path = '' as $$
  select u.password_hash from auth.users u where u.id = p_user
$$;

create function public.start_session(p_user uuid, p_token_hash text) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.sessions where expires_at < now();
  insert into auth.sessions (token_hash, user_id, expires_at) values (p_token_hash, p_user, now() + interval '30 days');
end $$;

-- `can_set_password` is true only shortly after someone opened a private password link.
create function public.session_profile(p_token_hash text)
returns table (id uuid, email text, full_name text, phone text, role public.user_role, is_active boolean, can_set_password boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.email, p.full_name, p.phone, p.role, p.is_active, s.from_link and s.created_at > now() - interval '1 hour'
  from auth.sessions s join public.profiles p on p.id = s.user_id where s.token_hash = p_token_hash and s.expires_at > now()
$$;

create function public.end_session(p_token_hash text) returns void language sql security definer set search_path = '' as $$
  delete from auth.sessions where token_hash = p_token_hash
$$;

-- A new link replaces the previous one.
create function public.create_password_link(p_user uuid, p_token_hash text) returns void language sql security definer set search_path = '' as $$
  insert into auth.password_links (token_hash, user_id, expires_at) values (p_token_hash, p_user, now() + interval '1 hour')
  on conflict (user_id) do update set token_hash = excluded.token_hash, expires_at = excluded.expires_at
$$;

-- Works once: the link is deleted in the same step that starts the session.
create function public.use_password_link(p_token_hash text, p_session_hash text) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  delete from auth.password_links where token_hash = p_token_hash and expires_at > now() returning user_id into v_user;
  if v_user is null then return false; end if;
  insert into auth.sessions (token_hash, user_id, from_link, expires_at) values (p_session_hash, v_user, true, now() + interval '30 days');
  return true;
end $$;

-- Changing the password signs out every other device and cancels any open link.
create function public.set_login_password(p_user uuid, p_password_hash text, p_session_hash text) returns void language plpgsql security definer set search_path = '' as $$
begin
  update auth.users set password_hash = p_password_hash, password_changed_at = now() where id = p_user;
  delete from auth.sessions where user_id = p_user and token_hash <> p_session_hash;
  update auth.sessions set from_link = false where token_hash = p_session_hash;
  delete from auth.password_links where user_id = p_user;
end $$;
