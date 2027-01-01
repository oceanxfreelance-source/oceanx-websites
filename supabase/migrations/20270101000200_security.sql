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

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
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
grant select on public.templates, public.template_versions, public.subscription_plans, public.platform_settings to anon;
create policy public_read on public.templates for select to anon, authenticated using (status = 'active');
create policy public_read on public.template_versions for select to anon, authenticated
  using (exists (select 1 from public.templates t where t.current_version_id = template_versions.id and t.status = 'active'));
create policy public_read on public.subscription_plans for select to anon, authenticated using (is_active);
create policy public_read on public.platform_settings for select to anon, authenticated using (is_public);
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

-- Storage -------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('customer-logos', 'customer-logos', true, 2097152, array['image/png','image/jpeg','image/webp']),
  ('website-images', 'website-images', true, 8388608, array['image/png','image/jpeg','image/webp']),
  ('website-galleries', 'website-galleries', true, 8388608, array['image/png','image/jpeg','image/webp']),
  ('payment-receipts', 'payment-receipts', false, 5242880, array['image/png','image/jpeg','image/webp','application/pdf']),
  ('support-attachments', 'support-attachments', false, 5242880, array['image/png','image/jpeg','image/webp','application/pdf'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Object paths start with the owning id: {website_id}/… for site media, {customer_id}/… for private files.
create function public.can_access_object(p_bucket text, p_name text) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare folder text := split_part(p_name, '/', 1);
begin
  if public.is_admin() then return true; end if;
  if folder !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return false; end if;
  if p_bucket in ('payment-receipts', 'support-attachments') then
    return folder::uuid = public.my_customer_id();
  elsif p_bucket in ('customer-logos', 'website-images', 'website-galleries') then
    return public.owns_website(folder::uuid);
  end if;
  return false;
end $$;

create policy oceanx_read on storage.objects for select to authenticated using (public.can_access_object(bucket_id, name));
create policy oceanx_insert on storage.objects for insert to authenticated with check (public.can_access_object(bucket_id, name));
create policy oceanx_delete on storage.objects for delete to authenticated
  using (bucket_id in ('customer-logos', 'website-images', 'website-galleries') and public.can_access_object(bucket_id, name));
