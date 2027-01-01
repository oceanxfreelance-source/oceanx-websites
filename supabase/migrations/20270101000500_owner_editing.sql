-- Website owners upload their own photos and videos.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('website-videos', 'website-videos', true, 52428800, array['video/mp4','video/webm'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

alter table public.website_media drop constraint website_media_bucket_check;
alter table public.website_media add constraint website_media_bucket_check check (bucket in ('customer-logos', 'website-images', 'website-galleries', 'website-videos'));

create or replace function public.can_access_object(p_bucket text, p_name text) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare folder text := split_part(p_name, '/', 1);
begin
  if public.is_admin() then return true; end if;
  if folder !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return false; end if;
  if p_bucket in ('payment-receipts', 'support-attachments') then
    return folder::uuid = public.my_customer_id();
  elsif p_bucket in ('customer-logos', 'website-images', 'website-galleries', 'website-videos') then
    return public.owns_website(folder::uuid);
  end if;
  return false;
end $$;

-- Owners get a fair share of storage; administrators are not limited.
create function public.can_upload_object(p_bucket text, p_name text) returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_access_object(p_bucket, p_name) then return false; end if;
  if public.is_admin() then return true; end if;
  return (select count(*) from storage.objects o where o.bucket_id = p_bucket and o.name like split_part(p_name, '/', 1) || '/%')
    < case when p_bucket = 'website-videos' then 10 else 200 end;
end $$;
revoke execute on function public.can_upload_object(text, text) from public, anon;
grant execute on function public.can_upload_object(text, text) to authenticated, service_role;

drop policy oceanx_insert on storage.objects;
create policy oceanx_insert on storage.objects for insert to authenticated with check (public.can_upload_object(bucket_id, name));
drop policy oceanx_delete on storage.objects;
create policy oceanx_delete on storage.objects for delete to authenticated
  using (bucket_id in ('customer-logos', 'website-images', 'website-galleries', 'website-videos') and public.can_access_object(bucket_id, name));

-- The library only lists files that really sit in the website's own folder.
create policy own_insert on public.website_media for insert to authenticated
  with check (public.owns_website(website_id) and uploaded_by = (select auth.uid()) and path like website_id::text || '/%'
    and url like 'http%/storage/v1/object/public/' || bucket || '/' || path);
create policy own_delete on public.website_media for delete to authenticated using (public.owns_website(website_id));

-- Owners can preview their website even when its template has moved on to a newer version.
create policy own_read on public.template_versions for select to authenticated
  using (exists (select 1 from public.websites w where w.template_version_id = template_versions.id and w.customer_id = (select public.my_customer_id())));
