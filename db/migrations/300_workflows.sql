-- Transactional business workflows. Each function authorizes its caller, changes state,
-- writes the audit log and queues notifications in one transaction.

create function public.require_privileged() returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_privileged() then raise exception 'Not authorized.' using errcode = '42501'; end if;
end $$;

create function public.setting(p_key text) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select value from public.platform_settings where key = p_key), '{}'::jsonb)
$$;

-- "Today" for billing purposes is the calendar day in the Maldives.
create function public.business_today() returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Indian/Maldives')::date
$$;

create function public.write_log(p_entity_type text, p_entity uuid, p_action text, p_summary text, p_customer uuid default null,
  p_website uuid default null, p_visible boolean default false, p_message text default null, p_details jsonb default '{}')
returns void language plpgsql security definer set search_path = '' as $$
declare v_label text;
begin
  select coalesce(nullif(full_name, ''), email) into v_label from public.profiles where id = auth.uid();
  insert into public.activity_logs (actor_id, actor_label, customer_id, website_id, entity_type, entity_id, action, summary, message, details, is_customer_visible)
  values ((select id from public.profiles where id = auth.uid()), coalesce(v_label, 'System'), p_customer, p_website, p_entity_type, p_entity, p_action, p_summary, p_message, p_details, p_visible);
end $$;

create function public.notify(p_customer uuid, p_event text, p_title text, p_body text default '', p_link text default null, p_dedupe text default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (customer_id, event, title, body, link, dedupe_key)
  values (p_customer, p_event, p_title, p_body, p_link, p_dedupe) on conflict (dedupe_key) do nothing
$$;

-- API wrapper: lets administrators record plain CRUD actions.
create function public.admin_log(p_entity_type text, p_entity uuid, p_action text, p_summary text, p_customer uuid default null,
  p_website uuid default null, p_visible boolean default false, p_message text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_privileged();
  perform public.write_log(p_entity_type, p_entity, p_action, p_summary, p_customer, p_website, p_visible, p_message);
end $$;

-- Templates -----------------------------------------------------------------
create function public.save_template_version(p_template uuid, p_config jsonb, p_content jsonb, p_changelog text default '')
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_no integer; v_name text;
begin
  perform public.require_privileged();
  select name into v_name from public.templates where id = p_template for update;
  if not found then raise exception 'Template not found.'; end if;
  select coalesce(max(version), 0) + 1 into v_no from public.template_versions where template_id = p_template;
  insert into public.template_versions (template_id, version, config, default_content, changelog, created_by)
  values (p_template, v_no, p_config, p_content, coalesce(p_changelog, ''), (select id from public.profiles where id = auth.uid())) returning id into v_id;
  update public.templates set current_version_id = v_id where id = p_template;
  perform public.write_log('template', p_template, 'template.version_created', format('Saved version %s of %s', v_no, v_name));
  return v_id;
end $$;

create function public.duplicate_template(p_template uuid, p_name text, p_slug text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_src public.templates; v_ver public.template_versions; v_id uuid;
begin
  perform public.require_privileged();
  select * into v_src from public.templates where id = p_template;
  select * into v_ver from public.template_versions where id = v_src.current_version_id;
  if v_ver.id is null then raise exception 'This template has no version to duplicate.'; end if;
  insert into public.templates (slug, name, industry, description, preview_image_url)
  values (p_slug, p_name, v_src.industry, v_src.description, v_src.preview_image_url) returning id into v_id;
  perform public.save_template_version(v_id, v_ver.config, v_ver.default_content, 'Duplicated from ' || v_src.name);
  return v_id;
end $$;

-- Websites ------------------------------------------------------------------
-- Copies a template snapshot into the website's own rows, so later template versions never touch it.
create function public.copy_template_layout(p_website uuid, p_version uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_config jsonb; v_page jsonb; v_page_id uuid; v_i integer := 0;
begin
  select config into v_config from public.template_versions where id = p_version;
  delete from public.website_pages where website_id = p_website;
  for v_page in select value from jsonb_array_elements(v_config -> 'pages') loop
    insert into public.website_pages (website_id, slug, title, position, show_in_nav)
    values (p_website, coalesce(v_page ->> 'slug', ''), v_page ->> 'title', v_i, coalesce((v_page ->> 'nav')::boolean, true)) returning id into v_page_id;
    insert into public.website_sections (website_id, page_id, type, position, settings)
    select p_website, v_page_id, s.value ->> 'type', s.ordinality::int, s.value - 'type'
    from jsonb_array_elements(coalesce(v_page -> 'sections', '[]')) with ordinality s;
    v_i := v_i + 1;
  end loop;
end $$;

create function public.copy_template_content(p_website uuid, p_version uuid, p_sample boolean) returns void language plpgsql security definer set search_path = '' as $$
declare v_content jsonb;
begin
  select default_content into v_content from public.template_versions where id = p_version;
  insert into public.website_content (website_id, collection, is_singleton, data, is_sample)
  select p_website, e.key, true, e.value, p_sample from jsonb_each(coalesce(v_content -> 'singletons', '{}')) e
  where not exists (select 1 from public.website_content c where c.website_id = p_website and c.collection = e.key);
  insert into public.website_content (website_id, collection, position, data, is_sample)
  select p_website, e.key, i.ordinality::int, i.value, p_sample
  from jsonb_each(coalesce(v_content -> 'collections', '{}')) e, jsonb_array_elements(e.value) with ordinality i
  where not exists (select 1 from public.website_content c where c.website_id = p_website and c.collection = e.key);
end $$;

create function public.create_website(p_template uuid, p_name text, p_slug text, p_customer uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_t public.templates; v_ver public.template_versions; v_c public.customers; v_id uuid;
begin
  perform public.require_privileged();
  select * into v_t from public.templates where id = p_template;
  if v_t.id is null or (v_t.status <> 'active' and not (p_customer is null and v_t.status = 'draft')) then raise exception 'Choose an active template.'; end if;
  select * into v_ver from public.template_versions where id = v_t.current_version_id;
  if v_ver.id is null then raise exception 'This template has no saved version.'; end if;
  if p_customer is not null then
    select * into v_c from public.customers where id = p_customer;
    if v_c.id is null then raise exception 'Customer not found.'; end if;
  end if;
  insert into public.websites (customer_id, template_id, template_version_id, name, slug, is_demo, status, theme, editable_fields)
  values (p_customer, p_template, v_ver.id, p_name, p_slug, p_customer is null,
    (case when p_customer is null then 'draft' else 'setup_in_progress' end)::public.website_status,
    coalesce(v_ver.config -> 'theme', '{}'),
    coalesce((select array_agg(x) from jsonb_array_elements_text(v_ver.config -> 'editable') x), '{}'))
  returning id into v_id;
  perform public.copy_template_layout(v_id, v_ver.id);
  perform public.copy_template_content(v_id, v_ver.id, p_customer is not null);
  if p_customer is not null then
    -- Start from the customer's real identity instead of the sample business.
    update public.website_content set is_sample = false, data = jsonb_strip_nulls(jsonb_build_object('phone', v_c.phone,
      'whatsapp', coalesce(v_c.whatsapp, v_c.phone), 'email', v_c.email, 'address', v_c.address))
      where website_id = v_id and collection = 'contact';
    update public.website_content set data = data || jsonb_build_object('name', v_c.business_name)
      where website_id = v_id and collection = 'business';
    delete from public.website_content where website_id = v_id and collection in ('social', 'testimonials');
    perform public.write_log('website', v_id, 'website.created', format('Website setup started using the %s template', v_t.name), p_customer, v_id, true);
    perform public.notify(p_customer, 'website_setup_started', 'We have started building your website',
      'You can add your logo, photos and business details from your dashboard while we work on the design.', '/dashboard/editor');
  else
    perform public.write_log('website', v_id, 'website.created', format('Created demo %s', p_name), null, v_id);
  end if;
  return v_id;
end $$;

-- Applies a template's current version to a website: layout and theme are replaced, existing content is kept.
create function public.apply_template(p_website uuid, p_template uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_w public.websites; v_t public.templates; v_ver public.template_versions;
begin
  perform public.require_privileged();
  select * into v_w from public.websites where id = p_website for update;
  select * into v_t from public.templates where id = p_template;
  if v_w.id is null or v_t.id is null or v_t.status <> 'active' then raise exception 'Choose an active template.'; end if;
  select * into v_ver from public.template_versions where id = v_t.current_version_id;
  if v_ver.id is null then raise exception 'This template has no saved version.'; end if;
  update public.websites set template_id = p_template, template_version_id = v_ver.id, theme = coalesce(v_ver.config -> 'theme', '{}'),
    editable_fields = coalesce((select array_agg(x) from jsonb_array_elements_text(v_ver.config -> 'editable') x), '{}'),
    status = case when status = 'published' and not is_demo then 'ready_for_review' else status end,
    published_at = case when status = 'published' and not is_demo then null else published_at end
    where id = p_website;
  perform public.copy_template_layout(p_website, v_ver.id);
  perform public.copy_template_content(p_website, v_ver.id, not v_w.is_demo);
  perform public.write_log('website', p_website, 'website.template_applied', format('Applied %s (version %s)', v_t.name, v_ver.version), v_w.customer_id, p_website);
end $$;

create function public.publish_checklist(p_website uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_w public.websites; v_sub public.subscriptions; v_biz jsonb; v_contact jsonb; v_samples integer; v_domain boolean;
begin
  if not (public.is_privileged() or public.owns_website(p_website)) then raise exception 'Not authorized.' using errcode = '42501'; end if;
  select * into v_w from public.websites where id = p_website;
  if v_w.id is null then raise exception 'Website not found.'; end if;
  select data into v_biz from public.website_content where website_id = p_website and collection = 'business' and is_singleton;
  select data into v_contact from public.website_content where website_id = p_website and collection = 'contact' and is_singleton;
  select count(*) into v_samples from public.website_content where website_id = p_website and is_sample and data is not null;
  select exists (select 1 from public.domains where website_id = p_website and status = 'active') into v_domain;
  select * into v_sub from public.subscriptions where website_id = p_website and status not in ('cancelled', 'expired') limit 1;
  return jsonb_build_array(
    jsonb_build_object('key', 'customer', 'label', 'Customer assigned', 'ok', v_w.is_demo or exists (select 1 from public.customers c where c.id = v_w.customer_id and c.status = 'active'),
      'hint', 'The website needs a customer with an active account.'),
    jsonb_build_object('key', 'template', 'label', 'Valid template', 'ok', exists (select 1 from public.website_pages p join public.website_sections s on s.page_id = p.id where p.website_id = p_website and p.slug = '' and p.is_enabled and s.is_enabled),
      'hint', 'The home page needs at least one visible section.'),
    jsonb_build_object('key', 'content', 'label', 'Business details complete', 'ok', coalesce(v_biz ->> 'name', '') <> '' and coalesce(v_biz ->> 'about', '') <> ''
        and (coalesce(v_contact ->> 'phone', '') <> '' or coalesce(v_contact ->> 'whatsapp', '') <> '' or coalesce(v_contact ->> 'email', '') <> ''),
      'hint', 'Add the business name, an about text and one way to get in touch.'),
    jsonb_build_object('key', 'samples', 'label', 'Sample content replaced', 'ok', v_w.is_demo or v_samples = 0,
      'hint', format('%s sample item(s) still need to be replaced, removed or confirmed.', v_samples)),
    jsonb_build_object('key', 'domain', 'label', 'Domain configured', 'ok', v_w.is_demo or v_domain or v_w.allow_platform_address,
      'hint', 'Verify a custom domain, or allow launch on the OceanX address.'),
    jsonb_build_object('key', 'subscription', 'label', 'Subscription active', 'ok', v_w.is_demo or coalesce(v_sub.status in ('active', 'past_due'), false),
      'hint', 'Verify the first payment to activate the subscription.'));
end $$;

create function public.set_website_status(p_website uuid, p_status public.website_status) returns void language plpgsql security definer set search_path = '' as $$
declare v_w public.websites;
begin
  perform public.require_privileged();
  if p_status in ('published', 'suspended') then raise exception 'Use the publish or suspend action.'; end if;
  select * into v_w from public.websites where id = p_website for update;
  if v_w.id is null then raise exception 'Website not found.'; end if;
  if v_w.status = 'suspended' and p_status <> 'archived' then raise exception 'Restore this website before changing its status.'; end if;
  update public.websites set status = p_status, published_at = null, admin_approved_at = null, admin_approved_by = null,
    status_before_suspension = null, suspension_reason = null where id = p_website;
  perform public.write_log('website', p_website, 'website.status_changed', format('Website status changed to %s', replace(p_status::text, '_', ' ')), v_w.customer_id, p_website, true);
end $$;

create function public.publish_website(p_website uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_w public.websites; v_missing text;
begin
  perform public.require_privileged();
  select * into v_w from public.websites where id = p_website for update;
  if v_w.id is null then raise exception 'Website not found.'; end if;
  if v_w.status in ('suspended', 'archived') then raise exception 'Restore this website before publishing it.'; end if;
  select string_agg(i.value ->> 'label', ', ') into v_missing from jsonb_array_elements(public.publish_checklist(p_website)) i where not (i.value ->> 'ok')::boolean;
  if v_missing is not null then raise exception 'Not ready to publish. Still needed: %', v_missing; end if;
  update public.websites set status = 'published', published_at = coalesce(published_at, now()), admin_approved_at = now(),
    admin_approved_by = (select id from public.profiles where id = auth.uid()) where id = p_website;
  perform public.write_log('website', p_website, 'website.published', 'Website published', v_w.customer_id, p_website, true);
  if v_w.customer_id is not null then
    perform public.notify(v_w.customer_id, 'website_published', 'Your website is live', format('%s is now open to the public.', v_w.name), '/dashboard/website');
  end if;
end $$;

create function public.suspend_website(p_website uuid, p_reason text default 'admin') returns void language plpgsql security definer set search_path = '' as $$
declare v_w public.websites;
begin
  perform public.require_privileged();
  select * into v_w from public.websites where id = p_website for update;
  if v_w.id is null or v_w.status in ('suspended', 'archived') then return; end if;
  update public.websites set status = 'suspended', status_before_suspension = v_w.status, suspension_reason = p_reason where id = p_website;
  perform public.write_log('website', p_website, 'website.suspended', 'Website suspended', v_w.customer_id, p_website, true);
end $$;

create function public.restore_website(p_website uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_w public.websites; v_ok boolean;
begin
  perform public.require_privileged();
  select * into v_w from public.websites where id = p_website for update;
  if v_w.status = 'archived' then
    update public.websites set status = 'ready_for_review' where id = p_website;
  elsif v_w.status = 'suspended' then
    v_ok := v_w.is_demo or (exists (select 1 from public.customers c where c.id = v_w.customer_id and c.status = 'active')
      and exists (select 1 from public.subscriptions s where s.website_id = p_website and s.status in ('active', 'past_due')));
    if v_w.status_before_suspension = 'published' and not v_ok then
      raise exception 'The customer account and subscription must be active before this website can go live again.';
    end if;
    update public.websites set status = coalesce(status_before_suspension, 'ready_for_review'), status_before_suspension = null, suspension_reason = null where id = p_website;
  else raise exception 'This website is not suspended or archived.';
  end if;
  perform public.write_log('website', p_website, 'website.restored', 'Website restored', v_w.customer_id, p_website, true);
end $$;

create function public.publish_website_content(p_website uuid) returns integer language plpgsql security definer set search_path = '' as $$
declare v_w public.websites; v_priv boolean := public.is_privileged(); v_n integer; v_d integer;
begin
  select * into v_w from public.websites where id = p_website for update;
  if v_w.id is null or not (v_priv or public.owns_website(p_website)) then raise exception 'Not authorized.' using errcode = '42501'; end if;
  delete from public.website_content where website_id = p_website and draft_deleted and (v_priv or collection = any (v_w.editable_fields));
  get diagnostics v_d = row_count;
  update public.website_content set data = coalesce(draft, data), position = coalesce(draft_position, position), draft = null, draft_position = null,
    is_sample = case when draft is not null then false else is_sample end
    where website_id = p_website and (draft is not null or draft_position is not null) and (v_priv or collection = any (v_w.editable_fields));
  get diagnostics v_n = row_count;
  if v_n + v_d > 0 then
    update public.websites set updated_at = now() where id = p_website;
    perform public.write_log('website', p_website, 'content.published', format('Published %s content change(s)', v_n + v_d), v_w.customer_id, p_website, true);
  end if;
  return v_n + v_d;
end $$;

create function public.discard_website_drafts(p_website uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_w public.websites; v_priv boolean := public.is_privileged();
begin
  select * into v_w from public.websites where id = p_website;
  if v_w.id is null or not (v_priv or public.owns_website(p_website)) then raise exception 'Not authorized.' using errcode = '42501'; end if;
  delete from public.website_content where website_id = p_website and data is null and (v_priv or collection = any (v_w.editable_fields));
  update public.website_content set draft = null, draft_position = null, draft_deleted = false
    where website_id = p_website and (draft is not null or draft_position is not null or draft_deleted) and (v_priv or collection = any (v_w.editable_fields));
end $$;

create function public.set_primary_domain(p_domain uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_d public.domains;
begin
  perform public.require_privileged();
  select * into v_d from public.domains where id = p_domain;
  if v_d.id is null then raise exception 'Domain not found.'; end if;
  update public.domains set is_primary = false where website_id = v_d.website_id and is_primary;
  update public.domains set is_primary = true where id = p_domain;
  perform public.write_log('domain', p_domain, 'domain.primary_set', format('%s set as primary domain', v_d.hostname), (select customer_id from public.websites where id = v_d.website_id), v_d.website_id, true);
end $$;

-- Customers -----------------------------------------------------------------
create function public.set_customer_status(p_customer uuid, p_status public.account_status) returns void language plpgsql security definer set search_path = '' as $$
declare v_c public.customers; v_site record;
begin
  perform public.require_privileged();
  update public.customers set status = p_status where id = p_customer returning * into v_c;
  if v_c.id is null then raise exception 'Customer not found.'; end if;
  update public.profiles set is_active = (p_status = 'active') where id = v_c.profile_id;
  if p_status = 'suspended' then
    for v_site in select id from public.websites where customer_id = p_customer and status not in ('suspended', 'archived') loop
      perform public.suspend_website(v_site.id, 'account');
    end loop;
  else
    for v_site in select w.id from public.websites w where w.customer_id = p_customer and w.status = 'suspended' and w.suspension_reason = 'account'
      and (w.status_before_suspension <> 'published' or exists (select 1 from public.subscriptions s where s.website_id = w.id and s.status in ('active', 'past_due'))) loop
      perform public.restore_website(v_site.id);
    end loop;
  end if;
  perform public.write_log('customer', p_customer, 'customer.' || p_status::text, format('Account %s', case when p_status = 'active' then 'restored' else 'suspended' end), p_customer, null, true);
end $$;

create function public.link_customer_profile(p_customer uuid, p_profile uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_privileged();
  if exists (select 1 from public.profiles where id = p_profile and role = 'super_admin') then raise exception 'Administrators cannot be linked to a customer account.'; end if;
  update public.customers set profile_id = p_profile where id = p_customer and profile_id is null;
  if not found then raise exception 'This customer already has a login.'; end if;
  perform public.write_log('customer', p_customer, 'customer.access_created', 'Dashboard access created', p_customer, null, true);
  perform public.notify(p_customer, 'account_created', 'Welcome to OceanX Websites', 'Your customer dashboard is ready. Sign in to follow your website, upload photos and contact our team.', '/dashboard');
end $$;

create function public.set_admin_role(p_profile uuid, p_admin boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Only an administrator can change administrator access.' using errcode = '42501'; end if;
  if p_profile = auth.uid() then raise exception 'You cannot change your own administrator access.'; end if;
  if exists (select 1 from public.customers where profile_id = p_profile) then raise exception 'This login belongs to a customer account.'; end if;
  update public.profiles set role = (case when p_admin then 'super_admin' else 'customer' end)::public.user_role, is_active = p_admin where id = p_profile;
  if not found then raise exception 'Profile not found.'; end if;
  perform public.write_log('profile', p_profile, 'admin.role_changed', case when p_admin then 'Administrator access granted' else 'Administrator access removed' end);
end $$;

-- Subscriptions and payments --------------------------------------------------
create function public.create_subscription(p_website uuid, p_plan uuid, p_cycle public.billing_cycle, p_price numeric default null,
  p_discount numeric default 0, p_setup_fee numeric default null, p_grace integer default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_w public.websites; v_p public.subscription_plans; v_price numeric; v_id uuid;
begin
  perform public.require_privileged();
  select * into v_w from public.websites where id = p_website for update;
  select * into v_p from public.subscription_plans where id = p_plan;
  if v_w.customer_id is null or v_p.id is null then raise exception 'Choose a customer website and a plan.'; end if;
  if exists (select 1 from public.subscriptions where website_id = p_website and status not in ('cancelled', 'expired')) then
    raise exception 'This website already has a subscription.'; end if;
  if p_cycle = 'annual' and v_p.annual_price is null and p_price is null then raise exception 'This plan has no annual price.'; end if;
  v_price := coalesce(p_price, case when p_cycle = 'annual' then v_p.annual_price else v_p.monthly_price end);
  insert into public.subscriptions (customer_id, website_id, plan_id, billing_cycle, price, discount, setup_fee, currency, grace_period_days)
  values (v_w.customer_id, p_website, p_plan, p_cycle, v_price, coalesce(p_discount, 0), coalesce(p_setup_fee, v_p.setup_fee), v_p.currency, p_grace) returning id into v_id;
  if v_w.status in ('draft', 'setup_in_progress', 'awaiting_customer') then update public.websites set status = 'awaiting_payment' where id = p_website; end if;
  perform public.write_log('subscription', v_id, 'subscription.created', format('%s plan added (%s)', v_p.name, p_cycle), v_w.customer_id, p_website, true);
  perform public.notify(v_w.customer_id, 'payment_due', 'Payment instructions', format('Your %s plan is ready. Transfer the amount shown in your dashboard and upload the slip to activate it.', v_p.name), '/dashboard/payments');
  return v_id;
end $$;

create function public.amount_due(p_subscription uuid, p_periods integer default 1) returns numeric language sql stable security invoker set search_path = '' as $$
  select (s.price - s.discount) * p_periods + case when s.setup_fee_paid then 0 else s.setup_fee end from public.subscriptions s where s.id = p_subscription
$$;

create function public.submit_payment(p_subscription uuid, p_amount numeric, p_reference text, p_payment_date date, p_receipt_path text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_s public.subscriptions; v_c uuid := public.my_customer_id(); v_id uuid; v_no bigint;
begin
  select * into v_s from public.subscriptions where id = p_subscription and customer_id = v_c;
  if v_c is null or v_s.id is null then raise exception 'Subscription not found.' using errcode = '42501'; end if;
  if v_s.status in ('cancelled', 'expired') then raise exception 'This subscription has ended. Please contact OceanX.'; end if;
  if p_receipt_path is null or split_part(p_receipt_path, '/', 1) <> v_c::text
     or not exists (select 1 from storage.objects o where o.uploaded_at is not null and o.bucket_id = 'payment-receipts' and o.name = p_receipt_path) then
    raise exception 'Upload your payment slip first.'; end if;
  if p_payment_date > public.business_today() then raise exception 'The payment date cannot be in the future.'; end if;
  if (select count(*) from public.payments where customer_id = v_c and status = 'pending') >= 5 then raise exception 'You already have payments waiting for review.'; end if;
  insert into public.payments (customer_id, subscription_id, amount, currency, method, reference, receipt_path, payment_date, submitted_by)
  values (v_c, p_subscription, p_amount, v_s.currency, 'bank_transfer', nullif(p_reference, ''), p_receipt_path, p_payment_date, auth.uid()) returning id, number into v_id, v_no;
  perform public.write_log('payment', v_id, 'payment.submitted', format('Payment slip submitted for %s %s', v_s.currency, p_amount), v_c, v_s.website_id, true);
  perform public.notify(null, 'payment_received', format('Payment #%s to verify', v_no), format('%s sent a slip for %s %s.', (select business_name from public.customers where id = v_c), v_s.currency, p_amount), '/admin/payments');
  return v_id;
end $$;

create function public.record_payment(p_subscription uuid, p_amount numeric, p_method text, p_reference text, p_payment_date date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_s public.subscriptions; v_id uuid;
begin
  perform public.require_privileged();
  select * into v_s from public.subscriptions where id = p_subscription;
  if v_s.id is null then raise exception 'Subscription not found.'; end if;
  if v_s.status in ('cancelled', 'expired') then raise exception 'This subscription has ended. Reactivate it first.'; end if;
  if p_payment_date > public.business_today() then raise exception 'The payment date cannot be in the future.'; end if;
  insert into public.payments (customer_id, subscription_id, amount, currency, method, reference, payment_date, submitted_by)
  values (v_s.customer_id, p_subscription, p_amount, v_s.currency, p_method, nullif(p_reference, ''), p_payment_date, (select id from public.profiles where id = auth.uid())) returning id into v_id;
  perform public.write_log('payment', v_id, 'payment.recorded', format('Payment of %s %s recorded', v_s.currency, p_amount), v_s.customer_id, v_s.website_id, true);
  return v_id;
end $$;

-- The only path that activates, renews or restores a subscription.
create function public.verify_payment(p_payment uuid, p_periods integer default 1, p_allow_short boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare v_p public.payments; v_s public.subscriptions; v_w public.websites; v_from date; v_to date; v_due numeric; v_today date := public.business_today();
begin
  perform public.require_privileged();
  if p_periods not between 1 and 24 then raise exception 'Choose between 1 and 24 billing periods.'; end if;
  select * into v_p from public.payments where id = p_payment for update;
  if v_p.id is null then raise exception 'Payment not found.'; end if;
  if v_p.status <> 'pending' then raise exception 'This payment has already been reviewed.'; end if;
  select * into v_s from public.subscriptions where id = v_p.subscription_id for update;
  if v_s.status in ('cancelled', 'expired') then raise exception 'This subscription has ended. Reactivate it first.'; end if;
  v_due := public.amount_due(v_s.id, p_periods);
  if v_p.amount < v_due and not p_allow_short then
    raise exception 'Amount is below the % % due for this period.', v_s.currency, v_due; end if;
  -- Renewals continue from the renewal date; first payments and suspended subscriptions start today.
  v_from := case when v_s.status in ('active', 'past_due') and v_s.renewal_date is not null then v_s.renewal_date else v_today end;
  v_to := (v_from + make_interval(months => p_periods * case when v_s.billing_cycle = 'annual' then 12 else 1 end))::date;
  update public.payments set status = 'verified', verified_by = (select id from public.profiles where id = auth.uid()), verified_at = now(), covers_from = v_from, covers_to = v_to where id = p_payment;
  update public.subscriptions set status = (case when v_to < v_today then 'past_due' else 'active' end)::public.subscription_status, start_date = coalesce(start_date, v_from), renewal_date = v_to,
    setup_fee_paid = true, suspended_at = null where id = v_s.id;
  select * into v_w from public.websites where id = v_s.website_id for update;
  if v_w.status = 'awaiting_payment' then
    update public.websites set status = 'ready_for_review' where id = v_w.id;
  elsif v_w.status = 'suspended' and v_w.suspension_reason = 'billing' then
    perform public.restore_website(v_w.id);
  end if;
  perform public.write_log('payment', p_payment, 'payment.verified', format('Payment #%s verified. Subscription paid until %s', v_p.number, to_char(v_to, 'DD Mon YYYY')), v_p.customer_id, v_s.website_id, true);
  perform public.notify(v_p.customer_id, 'payment_verified', 'Payment verified', format('We confirmed %s %s. Your subscription is paid until %s.', v_p.currency, v_p.amount, to_char(v_to, 'DD Mon YYYY')), '/dashboard/payments');
end $$;

create function public.reject_payment(p_payment uuid, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
declare v_p public.payments;
begin
  perform public.require_privileged();
  if coalesce(trim(p_reason), '') = '' then raise exception 'Give the customer a reason.'; end if;
  update public.payments set status = 'rejected', rejection_reason = p_reason, verified_by = (select id from public.profiles where id = auth.uid()), verified_at = now()
    where id = p_payment and status = 'pending' returning * into v_p;
  if v_p.id is null then raise exception 'This payment has already been reviewed.'; end if;
  perform public.write_log('payment', p_payment, 'payment.rejected', format('Payment #%s rejected', v_p.number), v_p.customer_id, null, true, p_reason);
  perform public.notify(v_p.customer_id, 'payment_rejected', 'We could not verify your payment', p_reason, '/dashboard/payments');
end $$;

-- action: suspend | restore | cancel_now | cancel_at_period_end | keep | reactivate
create function public.change_subscription(p_subscription uuid, p_action text) returns void language plpgsql security definer set search_path = '' as $$
declare v_s public.subscriptions; v_w public.websites; v_today date := public.business_today();
begin
  perform public.require_privileged();
  select * into v_s from public.subscriptions where id = p_subscription for update;
  if v_s.id is null then raise exception 'Subscription not found.'; end if;
  select * into v_w from public.websites where id = v_s.website_id;
  if p_action = 'suspend' and v_s.status in ('active', 'past_due') then
    update public.subscriptions set status = 'suspended', suspended_at = now() where id = v_s.id;
    perform public.suspend_website(v_s.website_id, 'billing');
    perform public.notify(v_s.customer_id, 'subscription_suspended', 'Your subscription is suspended', 'Your website is offline but all of its content is safe. Send a payment to bring it back.', '/dashboard/payments');
  elsif p_action = 'restore' and v_s.status = 'suspended' then
    if v_s.renewal_date is null or v_s.renewal_date < v_today then raise exception 'This subscription is unpaid. Record and verify a payment to restore it.'; end if;
    update public.subscriptions set status = 'active', suspended_at = null where id = v_s.id;
    if v_w.status = 'suspended' and v_w.suspension_reason = 'billing' then perform public.restore_website(v_s.website_id); end if;
  elsif p_action = 'cancel_now' and v_s.status not in ('cancelled', 'expired') then
    update public.subscriptions set status = 'cancelled', cancelled_at = now(), cancel_at_period_end = false where id = v_s.id;
    perform public.suspend_website(v_s.website_id, 'billing');
  elsif p_action = 'cancel_at_period_end' and v_s.status in ('active', 'past_due') then
    update public.subscriptions set cancel_at_period_end = true where id = v_s.id;
  elsif p_action = 'keep' and v_s.cancel_at_period_end then
    update public.subscriptions set cancel_at_period_end = false where id = v_s.id;
  elsif p_action = 'reactivate' and v_s.status in ('cancelled', 'expired') then
    if exists (select 1 from public.subscriptions where website_id = v_s.website_id and status not in ('cancelled', 'expired')) then
      raise exception 'This website already has a newer subscription.'; end if;
    update public.subscriptions set status = 'pending', cancelled_at = null, suspended_at = null, cancel_at_period_end = false, renewal_date = null where id = v_s.id;
  else
    raise exception 'That action is not available while the subscription is %.', replace(v_s.status::text, '_', ' ');
  end if;
  perform public.write_log('subscription', v_s.id, 'subscription.' || p_action, format('Subscription: %s', replace(p_action, '_', ' ')), v_s.customer_id, v_s.website_id, true);
end $$;

-- Daily job. Safe to run repeatedly. Never deletes content.
create function public.run_billing_cycle(p_today date default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_today date := coalesce(p_today, public.business_today()); v_cfg jsonb := public.setting('billing'); v_grace integer := coalesce((v_cfg ->> 'grace_period_days')::int, 7);
  v_expire integer := coalesce((v_cfg ->> 'expire_after_days')::int, 60); s record; v_sites uuid[] := '{}'; v_counts jsonb;
  n_due int := 0; n_susp int := 0; n_cancel int := 0; n_exp int := 0; n_rem int := 0; v_left int;
begin
  perform public.require_privileged();
  for s in select * from public.subscriptions where status in ('active', 'past_due') and renewal_date is not null order by id for update loop
    v_left := s.renewal_date - v_today;
    if s.cancel_at_period_end and v_left <= 0 then
      update public.subscriptions set status = 'cancelled', cancelled_at = now() where id = s.id;
      perform public.suspend_website(s.website_id, 'billing'); v_sites := v_sites || s.website_id; n_cancel := n_cancel + 1;
      perform public.write_log('subscription', s.id, 'subscription.cancelled', 'Subscription ended at the close of its paid period', s.customer_id, s.website_id, true);
    elsif -v_left > coalesce(s.grace_period_days, v_grace) then
      update public.subscriptions set status = 'suspended', suspended_at = now() where id = s.id;
      perform public.suspend_website(s.website_id, 'billing'); v_sites := v_sites || s.website_id; n_susp := n_susp + 1;
      perform public.write_log('subscription', s.id, 'subscription.suspended', 'Subscription suspended after the grace period', s.customer_id, s.website_id, true);
      perform public.notify(s.customer_id, 'subscription_suspended', 'Your subscription is suspended', 'Your website is offline but all of its content is safe. Send a payment to bring it back.', '/dashboard/payments', format('suspended:%s:%s', s.id, s.renewal_date));
    elsif v_left < 0 and s.status = 'active' then
      update public.subscriptions set status = 'past_due' where id = s.id; n_due := n_due + 1;
      perform public.write_log('subscription', s.id, 'subscription.past_due', 'Renewal payment is overdue', s.customer_id, s.website_id, true);
      perform public.notify(s.customer_id, 'renewal_approaching', 'Your renewal is overdue', format('Please pay by %s to keep your website online.', to_char(s.renewal_date + coalesce(s.grace_period_days, v_grace), 'DD Mon YYYY')), '/dashboard/payments', format('overdue:%s:%s', s.id, s.renewal_date));
    elsif not s.cancel_at_period_end and s.status = 'active' and exists (select 1 from jsonb_array_elements_text(coalesce(v_cfg -> 'reminder_days', '[7,3,1]')) d where d::int = v_left) then
      perform public.notify(s.customer_id, 'renewal_approaching', format('Your website renews in %s day(s)', v_left), format('%s %s is due on %s.', s.currency, s.price - s.discount, to_char(s.renewal_date, 'DD Mon YYYY')), '/dashboard/payments', format('renewal:%s:%s:%s', s.id, s.renewal_date, v_left));
      n_rem := n_rem + 1;
    end if;
  end loop;
  for s in select * from public.subscriptions where status = 'suspended' and suspended_at < v_today - v_expire for update loop
    update public.subscriptions set status = 'expired' where id = s.id; n_exp := n_exp + 1;
    perform public.write_log('subscription', s.id, 'subscription.expired', 'Subscription expired', s.customer_id, s.website_id, true);
  end loop;
  v_counts := jsonb_build_object('past_due', n_due, 'suspended', n_susp, 'cancelled', n_cancel, 'expired', n_exp, 'reminders', n_rem);
  perform public.write_log('billing', null, 'billing.cycle', 'Daily billing check completed', null, null, false, null, v_counts);
  return v_counts || jsonb_build_object('website_ids', to_jsonb(v_sites));
end $$;

-- Change requests and support -------------------------------------------------
create function public.check_attachment(p_customer uuid, p_path text) returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(p_path, '') = '' then return null; end if;
  if (p_customer is not null and split_part(p_path, '/', 1) <> p_customer::text)
     or not exists (select 1 from storage.objects o where o.uploaded_at is not null and o.bucket_id = 'support-attachments' and o.name = p_path) then
    raise exception 'The attachment could not be found.'; end if;
  return p_path;
end $$;

create function public.create_change_request(p_website uuid, p_category text, p_title text, p_description text, p_attachment text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_c uuid := public.my_customer_id(); v_id uuid; v_no bigint;
begin
  if v_c is null or not public.owns_website(p_website) then raise exception 'Not authorized.' using errcode = '42501'; end if;
  insert into public.change_requests (customer_id, website_id, category, title, description, attachment_path)
  values (v_c, p_website, p_category, p_title, p_description, public.check_attachment(v_c, p_attachment)) returning id, number into v_id, v_no;
  perform public.write_log('change_request', v_id, 'change_request.submitted', 'Request submitted', v_c, p_website, true);
  perform public.notify(null, 'change_request_received', format('Change request #%s', v_no), p_title, '/admin/change-requests/' || v_id);
  return v_id;
end $$;

create function public.update_change_request(p_request uuid, p_status public.request_status, p_message text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_r public.change_requests; v_title text;
begin
  perform public.require_privileged();
  update public.change_requests set status = p_status, completed_at = case when p_status = 'completed' then now() end where id = p_request returning * into v_r;
  if v_r.id is null then raise exception 'Request not found.'; end if;
  perform public.write_log('change_request', p_request, 'change_request.' || p_status::text, format('Status: %s', replace(p_status::text, '_', ' ')), v_r.customer_id, v_r.website_id, true, nullif(trim(p_message), ''));
  v_title := case p_status when 'completed' then 'Your change request is complete' else format('Update on your request #%s', v_r.number) end;
  perform public.notify(v_r.customer_id, case p_status when 'completed' then 'change_request_completed' else 'change_request_updated' end, v_title, coalesce(nullif(trim(p_message), ''), v_r.title), '/dashboard/requests/' || p_request);
end $$;

-- Customer reply on a request; sends it back to the team when it was waiting on them.
create function public.reply_change_request(p_request uuid, p_message text) returns void language plpgsql security definer set search_path = '' as $$
declare v_r public.change_requests;
begin
  select * into v_r from public.change_requests where id = p_request and customer_id = public.my_customer_id() for update;
  if v_r.id is null then raise exception 'Not authorized.' using errcode = '42501'; end if;
  if v_r.status in ('completed', 'rejected') then raise exception 'This request is closed. Please submit a new one.'; end if;
  if char_length(trim(coalesce(p_message, ''))) not between 1 and 5000 then raise exception 'Write a message first.'; end if;
  if v_r.status = 'waiting_for_customer' then update public.change_requests set status = 'reviewing' where id = p_request; end if;
  perform public.write_log('change_request', p_request, 'change_request.replied', 'Customer replied', v_r.customer_id, v_r.website_id, true, trim(p_message));
  perform public.notify(null, 'change_request_received', format('Reply on request #%s', v_r.number), v_r.title, '/admin/change-requests/' || p_request);
end $$;

create function public.create_ticket(p_category text, p_subject text, p_body text, p_attachment text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_c uuid := public.my_customer_id(); v_id uuid; v_no bigint;
begin
  if v_c is null then raise exception 'Not authorized.' using errcode = '42501'; end if;
  insert into public.support_tickets (customer_id, category, subject) values (v_c, p_category, p_subject) returning id, number into v_id, v_no;
  insert into public.support_messages (ticket_id, customer_id, author_id, body, attachment_path) values (v_id, v_c, auth.uid(), p_body, public.check_attachment(v_c, p_attachment));
  perform public.write_log('support_ticket', v_id, 'ticket.opened', format('Support ticket #%s opened', v_no), v_c, null, true);
  perform public.notify(null, 'support_ticket_opened', format('Support ticket #%s', v_no), p_subject, '/admin/support/' || v_id);
  return v_id;
end $$;

create function public.reply_ticket(p_ticket uuid, p_body text, p_attachment text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_t public.support_tickets; v_admin boolean := public.is_admin();
begin
  select * into v_t from public.support_tickets where id = p_ticket and (v_admin or customer_id = public.my_customer_id()) for update;
  if v_t.id is null then raise exception 'Not authorized.' using errcode = '42501'; end if;
  if v_t.status = 'closed' then raise exception 'This ticket is closed.'; end if;
  insert into public.support_messages (ticket_id, customer_id, author_id, from_staff, body, attachment_path)
  values (p_ticket, v_t.customer_id, auth.uid(), v_admin, p_body, public.check_attachment(case when v_admin then null else v_t.customer_id end, p_attachment));
  update public.support_tickets set status = (case when v_admin then 'waiting_for_customer' else 'open' end)::public.ticket_status where id = p_ticket;
  if v_admin then perform public.notify(v_t.customer_id, 'support_reply', format('Reply on ticket #%s', v_t.number), left(p_body, 300), '/dashboard/support/' || p_ticket);
  else perform public.notify(null, 'support_ticket_reply', format('Customer reply on ticket #%s', v_t.number), v_t.subject, '/admin/support/' || p_ticket); end if;
end $$;

create function public.update_ticket(p_ticket uuid, p_status public.ticket_status, p_priority public.priority_level default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_t public.support_tickets; v_admin boolean := public.is_admin();
begin
  select * into v_t from public.support_tickets where id = p_ticket and (v_admin or customer_id = public.my_customer_id()) for update;
  if v_t.id is null or (not v_admin and (p_status <> 'closed' or p_priority is not null)) then raise exception 'Not authorized.' using errcode = '42501'; end if;
  update public.support_tickets set status = p_status, priority = coalesce(p_priority, priority), closed_at = case when p_status = 'closed' then now() end where id = p_ticket;
  if p_status <> v_t.status then
    perform public.write_log('support_ticket', p_ticket, 'ticket.' || p_status::text, format('Ticket #%s is %s', v_t.number, replace(p_status::text, '_', ' ')), v_t.customer_id, null, true);
  end if;
end $$;

create function public.mark_notifications_read() returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.is_admin() then update public.notifications set read_at = now() where customer_id is null and read_at is null;
  else update public.notifications set read_at = now() where customer_id = public.my_customer_id() and read_at is null; end if;
end $$;

-- Public website delivery -----------------------------------------------------
-- Resolves a hostname (verified custom domain) or platform slug to a complete published website.
create function public.get_public_site(p_hostname text default null, p_slug text default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_id uuid; v_w public.websites; v_live boolean;
begin
  if p_hostname is not null then select d.website_id into v_id from public.domains d where d.hostname = lower(p_hostname) and d.status = 'active';
  else select w.id into v_id from public.websites w where w.slug = lower(p_slug); end if;
  select * into v_w from public.websites where id = v_id;
  if v_w.id is null then return jsonb_build_object('state', 'not_found'); end if;
  v_live := v_w.status = 'published' and (v_w.is_demo or exists (select 1 from public.customers c where c.id = v_w.customer_id and c.status = 'active'));
  if not v_live then return jsonb_build_object('state', case when v_w.status = 'suspended' then 'suspended' else 'unpublished' end); end if;
  return jsonb_build_object('state', 'ok',
    'site', jsonb_build_object('id', v_w.id, 'name', v_w.name, 'slug', v_w.slug, 'is_demo', v_w.is_demo, 'theme', v_w.theme, 'seo', v_w.seo, 'updated_at', v_w.updated_at,
      'template_id', v_w.template_id, 'config', (select jsonb_build_object('header', config -> 'header', 'footer', config -> 'footer') from public.template_versions where id = v_w.template_version_id),
      'primary_domain', (select hostname from public.domains where website_id = v_w.id and is_primary and status = 'active')),
    'pages', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'slug', p.slug, 'title', p.title, 'show_in_nav', p.show_in_nav, 'seo', p.seo, 'sections',
        (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'type', s.type, 'settings', s.settings) order by s.position), '[]') from public.website_sections s where s.page_id = p.id and s.is_enabled)) order by p.position), '[]')
      from public.website_pages p where p.website_id = v_w.id and p.is_enabled),
    'content', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'collection', c.collection, 'is_singleton', c.is_singleton, 'data', c.data) order by c.collection, c.position, c.created_at), '[]')
      from public.website_content c where c.website_id = v_w.id and c.data is not null));
end $$;

create function public.submit_site_enquiry(p_website uuid, p_name text, p_email text, p_phone text, p_kind text, p_message text, p_details jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_w public.websites; v_id uuid;
begin
  perform public.require_privileged();
  select * into v_w from public.websites where id = p_website and status = 'published';
  if v_w.id is null or v_w.is_demo then raise exception 'This website does not accept enquiries.'; end if;
  insert into public.enquiries (website_id, name, email, phone, kind, message, details) values (p_website, p_name, p_email, p_phone, p_kind, p_message, p_details) returning id into v_id;
  perform public.notify(v_w.customer_id, 'website_enquiry', format('New enquiry from %s', p_name), left(p_message, 500), '/dashboard/website');
  return v_id;
end $$;

create function public.submit_platform_enquiry(p_name text, p_email text, p_phone text, p_business text, p_industry text, p_template uuid, p_message text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform public.require_privileged();
  insert into public.enquiries (template_id, name, email, phone, business_name, industry, kind, message) values (p_template, p_name, p_email, p_phone, p_business, p_industry, 'website', p_message) returning id into v_id;
  perform public.notify(null, 'enquiry_received', format('New enquiry from %s', p_name), left(coalesce(p_business || ': ', '') || p_message, 500), '/admin/enquiries');
  return v_id;
end $$;

create function public.track_site_event(p_website uuid, p_event text) returns void language sql security definer set search_path = '' as $$
  insert into public.website_stats (website_id, day, event, count)
  select w.id, public.business_today(), p_event, 1 from public.websites w where w.id = p_website and w.status = 'published'
  on conflict (website_id, day, event) do update set count = public.website_stats.count + 1
$$;

create function public.take_rate_limit(p_key text, p_max integer, p_window_seconds integer) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_hits integer;
begin
  insert into public.rate_limits as r (key) values (p_key)
  on conflict (key) do update set hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  if random() < 0.01 then delete from public.rate_limits where window_start < now() - interval '1 day'; end if;
  return v_hits <= p_max;
end $$;

-- Claims queued emails so that concurrent workers never send one twice.
create function public.claim_notification_emails(p_limit integer default 20) returns setof public.notifications language sql security definer set search_path = '' as $$
  update public.notifications set email_status = 'sending', email_attempts = email_attempts + 1 where id in (
    select id from public.notifications where created_at > now() - interval '3 days' and email_attempts < 5
      and (email_status = 'pending' or (email_status in ('failed', 'sending') and updated_at < now() - interval '10 minutes'))
    order by created_at limit p_limit for update skip locked) returning *
$$;

-- Metrics -----------------------------------------------------------------------
create function public.admin_metrics() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_cur text := coalesce(public.setting('billing') ->> 'currency', 'MVR'); v_start date := (date_trunc('month', public.business_today()) - interval '11 months')::date;
begin
  perform public.require_privileged();
  return (with months as (select generate_series(v_start, public.business_today(), interval '1 month')::date m),
  live as (select s.*, p.name plan_name, (s.price - s.discount) / case when s.billing_cycle = 'annual' then 12 else 1 end monthly from public.subscriptions s join public.subscription_plans p on p.id = s.plan_id),
  sites as (select * from public.websites where not is_demo)
  select jsonb_build_object('currency', v_cur,
    'customers', (select count(*) from public.customers), 'customers_active', (select count(*) from public.customers where status = 'active'),
    'websites_active', (select count(*) from sites where status not in ('suspended', 'archived')), 'websites_published', (select count(*) from sites where status = 'published'),
    'websites_unpublished', (select count(*) from sites where status not in ('published', 'suspended', 'archived')), 'websites_suspended', (select count(*) from sites where status = 'suspended'),
    'mrr', (select coalesce(round(sum(monthly), 2), 0) from live where status in ('active', 'past_due') and currency = v_cur),
    'payments_pending', (select count(*) from public.payments where status = 'pending'),
    'overdue', (select count(*) from live where status = 'past_due'),
    'outstanding', (select coalesce(sum(price - discount + case when setup_fee_paid then 0 else setup_fee end), 0) from live where currency = v_cur and status in ('pending', 'past_due', 'suspended')),
    'enquiries_new', (select count(*) from public.enquiries where website_id is null and status = 'new'),
    'requests_open', (select count(*) from public.change_requests where status not in ('completed', 'rejected', 'waiting_for_customer')),
    'tickets_open', (select count(*) from public.support_tickets where status not in ('resolved', 'closed', 'waiting_for_customer')),
    'monthly', (select jsonb_agg(jsonb_build_object('month', to_char(m, 'YYYY-MM'),
        'revenue', (select coalesce(sum(amount), 0) from public.payments where status = 'verified' and currency = v_cur and date_trunc('month', payment_date) = m),
        'customers', (select count(*) from public.customers where (created_at at time zone 'Indian/Maldives') < m + interval '1 month'),
        'new_subscriptions', (select count(*) from public.subscriptions where date_trunc('month', start_date) = m),
        'cancelled_subscriptions', (select count(*) from public.subscriptions where status = 'cancelled' and date_trunc('month', cancelled_at at time zone 'Indian/Maldives') = m)) order by m) from months),
    'subscriptions_by_status', (select coalesce(jsonb_agg(x), '[]') from (select status::text label, count(*) value from live group by 1 order by 2 desc) x),
    'subscriptions_by_plan', (select coalesce(jsonb_agg(x), '[]') from (select plan_name label, count(*) value from live where status in ('active', 'past_due') group by 1 order by 2 desc) x),
    'revenue_by_plan', (select coalesce(jsonb_agg(x), '[]') from (select p.name label, sum(pay.amount) value from public.payments pay join public.subscriptions s on s.id = pay.subscription_id join public.subscription_plans p on p.id = s.plan_id
      where pay.status = 'verified' and pay.currency = v_cur group by 1 order by 2 desc) x),
    'websites_by_industry', (select coalesce(jsonb_agg(x), '[]') from (select t.industry label, count(*) value from sites w join public.templates t on t.id = w.template_id group by 1 order by 2 desc) x),
    'templates_popular', (select coalesce(jsonb_agg(x), '[]') from (select t.name label, count(*) value from sites w join public.templates t on t.id = w.template_id group by 1 order by 2 desc limit 10) x)));
end $$;

-- Function privileges: nothing is callable unless listed here. ------------------
revoke all on all functions in schema public from public, anonymous, authenticated;
grant execute on all functions in schema public to service_role;
grant execute on function public.get_public_site(text, text) to anonymous, authenticated;
grant execute on function public.is_admin(), public.my_customer_id(), public.owns_website(uuid), public.can_edit_content(uuid, text), public.can_access_object(text, text), public.request_upload(text, text, text, bigint), public.object_uploaded(text, text),
  public.admin_log(text, uuid, text, text, uuid, uuid, boolean, text), public.save_template_version(uuid, jsonb, jsonb, text), public.duplicate_template(uuid, text, text),
  public.create_website(uuid, text, text, uuid), public.apply_template(uuid, uuid), public.publish_checklist(uuid), public.set_website_status(uuid, public.website_status),
  public.publish_website(uuid), public.suspend_website(uuid, text), public.restore_website(uuid), public.publish_website_content(uuid), public.discard_website_drafts(uuid),
  public.set_primary_domain(uuid), public.set_customer_status(uuid, public.account_status), public.link_customer_profile(uuid, uuid), public.set_admin_role(uuid, boolean),
  public.create_subscription(uuid, uuid, public.billing_cycle, numeric, numeric, numeric, integer), public.amount_due(uuid, integer),
  public.submit_payment(uuid, numeric, text, date, text), public.record_payment(uuid, numeric, text, text, date), public.verify_payment(uuid, integer, boolean),
  public.reject_payment(uuid, text), public.change_subscription(uuid, text), public.create_change_request(uuid, text, text, text, text),
  public.update_change_request(uuid, public.request_status, text), public.reply_change_request(uuid, text), public.create_ticket(text, text, text, text),
  public.reply_ticket(uuid, text, text), public.update_ticket(uuid, public.ticket_status, public.priority_level), public.mark_notifications_read(), public.admin_metrics()
  to authenticated;
alter default privileges in schema public revoke execute on functions from public, anonymous, authenticated;
