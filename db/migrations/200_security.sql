-- Authorization helpers, row level security, and column/table privileges.

create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'super_admin' and p.is_active)
$$;

-- Administrator session, or trusted server code holding the service role key.
create function public.is_privileged() returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or coalesce(auth.role(), '') = 'service_role'
$$;

-- The caller's customer id; null for administrators, anonymous visitors and suspended accounts.
create function public.my_customer_id() returns uuid language sql stable security definer set search_path = '' as $$
  select c.id from public.customers c join public.profiles p on p.id = c.profile_id
  where p.id = auth.uid() and p.is_active and c.status = 'active'
$$;

create function public.owns_website(p_website uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.websites w where w.id = p_website and w.customer_id = public.my_customer_id())
$$;

create function public.can_edit_content(p_website uuid, p_collection text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.websites w where w.id = p_website and w.customer_id = public.my_customer_id()
    and w.status <> 'archived' and p_collection = any (w.editable_fields))
$$;

-- Files. Limits live here; the server checks them through request_upload() before it hands out an upload address.
insert into storage.buckets (id, public, file_size_limit, allowed_mime_types) values
  ('customer-logos', true, 2097152, array['image/png','image/jpeg','image/webp']),
  ('website-images', true, 8388608, array['image/png','image/jpeg','image/webp']),
  ('website-galleries', true, 8388608, array['image/png','image/jpeg','image/webp']),
  ('website-videos', true, 52428800, array['video/mp4','video/webm']),
  ('payment-receipts', false, 5242880, array['image/png','image/jpeg','image/webp','application/pdf']),
  ('support-attachments', false, 5242880, array['image/png','image/jpeg','image/webp','application/pdf']);

-- Object paths start with the owning id: {website_id}/… for site media, {customer_id}/… for private files.
create function public.can_access_object(p_bucket text, p_name text) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare folder text := split_part(p_name, '/', 1);
begin
  if public.is_admin() then return true; end if;
  if folder !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return false; end if;
  if p_bucket in ('payment-receipts', 'support-attachments') then
    return coalesce(folder::uuid = public.my_customer_id(), false);
  elsif p_bucket in ('customer-logos', 'website-images', 'website-galleries', 'website-videos') then
    return public.owns_website(folder::uuid);
  end if;
  return false;
end $$;

create function public.object_uploaded(p_bucket text, p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from storage.objects o where o.bucket_id = p_bucket and o.name = p_name and o.uploaded_at is not null)
$$;

-- Reserves a place for one file. Owners get a fair share of storage; administrators are not limited.
create function public.request_upload(p_bucket text, p_name text, p_type text, p_size bigint) returns void language plpgsql security definer set search_path = '' as $$
declare v_folder text := split_part(p_name, '/', 1); v_b storage.buckets;
begin
  if not public.can_access_object(p_bucket, p_name) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_name !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|mp4|webm|pdf)$' then raise exception 'That file name is not valid.'; end if;
  select * into strict v_b from storage.buckets where id = p_bucket;
  if p_type is null or p_type <> all (v_b.allowed_mime_types) then raise exception 'That type of file cannot be used here.'; end if;
  if p_size is null or p_size < 1 or p_size > v_b.file_size_limit then raise exception 'That file is too large. The limit is % MB.', v_b.file_size_limit / 1048576; end if;
  if not public.is_admin() then
    perform pg_advisory_xact_lock(hashtextextended(p_bucket || '/' || v_folder, 0));
    if (select count(*) from storage.objects o where o.bucket_id = p_bucket and split_part(o.name, '/', 1) = v_folder) >= (case when p_bucket = 'website-videos' then 10 else 200 end) then
      raise exception '%', case when p_bucket = 'website-videos' then 'You can keep up to 10 videos. Delete one you no longer use first.' else 'You can keep up to 200 photos. Delete some you no longer use first.' end;
    end if;
  end if;
  insert into storage.objects (bucket_id, name, mime_type, size_bytes) values (p_bucket, p_name, p_type, p_size);
end $$;

-- Server only: called after the server has looked at the stored file itself.
create function public.confirm_upload(p_bucket text, p_name text) returns void language sql security definer set search_path = '' as $$
  update storage.objects set uploaded_at = now() where bucket_id = p_bucket and name = p_name and uploaded_at is null
$$;
create function public.forget_object(p_bucket text, p_name text) returns void language sql security definer set search_path = '' as $$
  delete from storage.objects where bucket_id = p_bucket and name = p_name
$$;
create function public.reserved_object(p_bucket text, p_name text) returns table (mime_type text, size_bytes bigint) language sql stable security definer set search_path = '' as $$
  select o.mime_type, o.size_bytes from storage.objects o where o.bucket_id = p_bucket and o.name = p_name
$$;
-- Uploads that were started but never finished.
create function public.unfinished_uploads() returns table (bucket text, name text) language sql stable security definer set search_path = '' as $$
  select o.bucket_id, o.name from storage.objects o where o.uploaded_at is null and o.created_at < now() - interval '1 hour' order by o.created_at limit 200
$$;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anonymous, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    if t not in ('rate_limits') then
      execute format('grant select, insert, update, delete on public.%I to authenticated', t);
      execute format('create policy admin_all on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    end if;
  end loop;
end $$;

-- Audit trail, roles and payment verification cannot be rewritten through the API, not even by administrators.
revoke insert, update, delete on public.activity_logs from authenticated;
revoke insert, delete on public.profiles from authenticated;
revoke update on public.profiles from authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
revoke insert, update, delete on public.payments from authenticated;
revoke update (status) on public.websites from authenticated;
revoke update on public.websites from authenticated;
grant update (name, slug, theme, seo, editable_fields, allow_platform_address) on public.websites to authenticated;

-- Public catalogue ----------------------------------------------------------
grant select on public.templates, public.template_versions, public.subscription_plans, public.platform_settings to anonymous;
create policy public_read on public.templates for select to anonymous, authenticated using (status = 'active');
create policy public_read on public.template_versions for select to anonymous, authenticated
  using (exists (select 1 from public.templates t where t.current_version_id = template_versions.id and t.status = 'active'));
create policy public_read on public.subscription_plans for select to anonymous, authenticated using (is_active);
create policy public_read on public.platform_settings for select to anonymous, authenticated using (is_public);
create policy customer_read_instructions on public.platform_settings for select to authenticated
  using (key = 'payment_instructions' and (select public.my_customer_id()) is not null);

-- Tenant-scoped access ------------------------------------------------------
create policy own_read on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy own_update on public.profiles for update to authenticated
  using (id = (select auth.uid()) and is_active) with check (id = (select auth.uid()));

create policy own_read on public.customers for select to authenticated using (id = (select public.my_customer_id()));
create policy own_read on public.websites for select to authenticated using (customer_id = (select public.my_customer_id()));
create policy own_read on public.website_pages for select to authenticated using (public.owns_website(website_id));
create policy own_read on public.website_sections for select to authenticated using (public.owns_website(website_id));
create policy own_read on public.website_media for select to authenticated using (public.owns_website(website_id));
create policy own_read on public.website_stats for select to authenticated using (public.owns_website(website_id));
create policy own_read on public.domains for select to authenticated using (public.owns_website(website_id));
create policy own_read on public.enquiries for select to authenticated using (website_id is not null and public.owns_website(website_id));
create policy own_read on public.subscriptions for select to authenticated using (customer_id = (select public.my_customer_id()));
create policy own_plan_read on public.subscription_plans for select to authenticated
  using (exists (select 1 from public.subscriptions s where s.plan_id = subscription_plans.id and s.customer_id = (select public.my_customer_id())));
create policy own_read on public.payments for select to authenticated using (customer_id = (select public.my_customer_id()));
create policy own_read on public.change_requests for select to authenticated using (customer_id = (select public.my_customer_id()));
create policy own_read on public.support_tickets for select to authenticated using (customer_id = (select public.my_customer_id()));
create policy own_read on public.support_messages for select to authenticated using (customer_id = (select public.my_customer_id()));
create policy own_read on public.notifications for select to authenticated using (customer_id = (select public.my_customer_id()));
create policy own_read on public.activity_logs for select to authenticated
  using (is_customer_visible and customer_id = (select public.my_customer_id()));

-- Customers work on drafts only. Live `data` changes through publish_website_content(),
-- which re-checks the collections the administrator has opened for editing.
create policy own_read on public.website_content for select to authenticated using (public.owns_website(website_id));
create policy own_insert on public.website_content for insert to authenticated
  with check (public.can_edit_content(website_id, collection) and data is null and not is_sample);
create policy own_update on public.website_content for update to authenticated
  using (public.can_edit_content(website_id, collection)) with check (public.can_edit_content(website_id, collection));
create policy own_discard on public.website_content for delete to authenticated
  using (public.can_edit_content(website_id, collection) and data is null);

create function public.guard_customer_content() returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' and not public.is_admin() then
    if new.data is distinct from old.data or new.website_id <> old.website_id or new.collection <> old.collection
       or new.position <> old.position or new.is_singleton <> old.is_singleton or new.is_sample <> old.is_sample then
      raise exception 'Only drafts can be edited directly.' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger website_content_guard before update on public.website_content
  for each row execute function public.guard_customer_content();

-- Owners upload their own photos and videos; the library only lists files that really sit in the website's own folder.
create policy own_insert on public.website_media for insert to authenticated
  with check (public.owns_website(website_id) and uploaded_by = (select auth.uid()) and path like website_id::text || '/%'
    and url like 'https://%.neon.tech/' || bucket || '/' || path and public.object_uploaded(bucket, path));
create policy own_delete on public.website_media for delete to authenticated using (public.owns_website(website_id));

-- Owners can preview their website even when its template has moved on to a newer version.
create policy own_read on public.template_versions for select to authenticated
  using (exists (select 1 from public.websites w where w.template_version_id = template_versions.id and w.customer_id = (select public.my_customer_id())));
