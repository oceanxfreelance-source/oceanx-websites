-- Daily backups. The files themselves are in the private storage bucket `backups`.
create table public.backups (
  id uuid primary key default gen_random_uuid(),
  path text not null unique,
  size_bytes bigint not null,
  records integer not null,
  files_saved integer not null,
  files_waiting integer not null,
  created_at timestamptz not null default now()
);
alter table public.backups enable row level security;
revoke all on public.backups from anonymous, authenticated;
grant all on public.backups to service_role;
grant select on public.backups to authenticated;
create policy admin_read on public.backups for select to authenticated using ((select public.is_admin()));

-- Uploaded photos, videos and slips that have a second copy. Copies stay 30 days after the original is removed.
create table storage.file_copies (
  bucket_id text not null,
  name text not null,
  copied_at timestamptz not null default now(),
  removed_at timestamptz,
  primary key (bucket_id, name)
);

-- Everything needed to rebuild the websites, as one consistent picture ("stable" makes every query see the same moment).
-- Passwords, sessions and sign-in codes are left out on purpose.
create function public.export_backup() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t text; v jsonb; v_all jsonb := '{}';
begin
  for t in select tablename from pg_catalog.pg_tables where schemaname = 'public' and tablename not in ('rate_limits', 'backups') order by 1 loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I x', t) into v;
    v_all := v_all || jsonb_build_object(t, v);
  end loop;
  return jsonb_build_object('format', 1, 'taken_at', now(),
    'migrations', (select coalesce(jsonb_agg(name order by name), '[]') from migrations.applied),
    'logins', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'email', email, 'full_name', full_name, 'created_at', created_at)), '[]') from auth.users),
    'files', (select coalesce(jsonb_agg(to_jsonb(o)), '[]') from storage.objects o where uploaded_at is not null),
    'tables', v_all);
end $$;

create function public.files_to_copy() returns table (bucket text, name text, size_bytes bigint) language sql stable security definer set search_path = '' as $$
  select o.bucket_id, o.name, o.size_bytes from storage.objects o
  where o.uploaded_at is not null and not exists (select 1 from storage.file_copies c where c.bucket_id = o.bucket_id and c.name = o.name) order by o.created_at limit 1000
$$;
create function public.file_copied(p_bucket text, p_name text) returns void language sql security definer set search_path = '' as $$
  insert into storage.file_copies (bucket_id, name) values (p_bucket, p_name) on conflict do nothing
$$;
-- Notes which originals are gone and returns the copies that have been kept long enough.
create function public.expired_copies() returns table (bucket text, name text) language sql security definer set search_path = '' as $$
  update storage.file_copies c set removed_at = case when exists (select 1 from storage.objects o where o.bucket_id = c.bucket_id and o.name = c.name) then null else coalesce(c.removed_at, now()) end
  where (c.removed_at is null) = not exists (select 1 from storage.objects o where o.bucket_id = c.bucket_id and o.name = c.name);
  select c.bucket_id, c.name from storage.file_copies c where c.removed_at < now() - interval '30 days' limit 1000;
$$;
create function public.forget_copy(p_bucket text, p_name text) returns void language sql security definer set search_path = '' as $$
  delete from storage.file_copies where bucket_id = p_bucket and name = p_name and removed_at < now() - interval '30 days'
$$;
create function public.copies_count() returns integer language sql stable security definer set search_path = '' as $$ select count(*)::integer from storage.file_copies where removed_at is null $$;

do $$
declare f text;
begin
  foreach f in array array['export_backup()', 'files_to_copy()', 'file_copied(text, text)', 'expired_copies()', 'forget_copy(text, text)', 'copies_count()'] loop
    execute 'revoke all on function public.' || f || ' from public, anonymous, authenticated';
    execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
end $$;
