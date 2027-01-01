-- OceanX Websites: core schema.
-- Every customer-owned row is reachable from exactly one customer (directly or via its website).

create type public.user_role as enum ('super_admin', 'customer');
create type public.account_status as enum ('active', 'suspended');
create type public.template_status as enum ('draft', 'active', 'archived');
create type public.website_status as enum ('draft', 'setup_in_progress', 'awaiting_customer', 'awaiting_payment', 'ready_for_review', 'published', 'suspended', 'archived');
create type public.domain_status as enum ('pending', 'active', 'error');
create type public.ssl_status as enum ('pending', 'active', 'error');
create type public.billing_cycle as enum ('monthly', 'annual');
create type public.subscription_status as enum ('pending', 'active', 'past_due', 'suspended', 'cancelled', 'expired');
create type public.payment_status as enum ('pending', 'verified', 'rejected');
create type public.enquiry_status as enum ('new', 'contacted', 'converted', 'closed');
create type public.request_status as enum ('submitted', 'reviewing', 'in_progress', 'waiting_for_customer', 'completed', 'rejected');
create type public.ticket_status as enum ('open', 'in_progress', 'waiting_for_customer', 'resolved', 'closed');
create type public.priority_level as enum ('low', 'normal', 'high', 'urgent');

create function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- 1. profiles ---------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  phone text,
  role public.user_role not null default 'customer',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. customers --------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  full_name text not null check (char_length(full_name) between 1 and 160),
  business_name text not null check (char_length(business_name) between 1 and 160),
  email text not null check (position('@' in email) > 1),
  phone text,
  whatsapp text,
  industry text not null default 'other',
  address text,
  country text not null default 'Maldives',
  status public.account_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index customers_email_key on public.customers (lower(email));
create index customers_created_idx on public.customers (created_at desc);

-- 3. templates --------------------------------------------------------------
create table public.templates (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 120),
  industry text not null,
  description text not null default '',
  preview_image_url text,
  status public.template_status not null default 'draft',
  current_version_id uuid,
  position integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. template_versions: immutable snapshots ---------------------------------
-- config  = { theme, header, footer, pages:[{slug,title,sections:[{type,...}]}], editable:[collection] }
-- content = { singletons:{collection:data}, collections:{collection:[data]} }
create table public.template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.templates (id) on delete cascade,
  version integer not null check (version > 0),
  config jsonb not null check (jsonb_typeof(config -> 'pages') = 'array'),
  default_content jsonb not null default '{}',
  changelog text not null default '',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (template_id, version)
);
alter table public.templates add constraint templates_current_version_fk
  foreign key (current_version_id) references public.template_versions (id) on delete set null;
create index templates_current_version_idx on public.templates (current_version_id);

create function public.forbid_template_version_change() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.config is distinct from old.config or new.default_content is distinct from old.default_content
     or new.version <> old.version or new.template_id <> old.template_id then
    raise exception 'Template versions are immutable. Create a new version instead.';
  end if;
  return new;
end $$;
create trigger template_versions_immutable before update on public.template_versions
  for each row execute function public.forbid_template_version_change();

-- 5. websites ---------------------------------------------------------------
create table public.websites (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers (id) on delete restrict,
  template_id uuid not null references public.templates (id) on delete restrict,
  template_version_id uuid not null references public.template_versions (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  is_demo boolean not null default false,
  status public.website_status not null default 'draft',
  status_before_suspension public.website_status,
  suspension_reason text check (suspension_reason in ('billing', 'admin', 'account')),
  theme jsonb not null default '{}',
  seo jsonb not null default '{}',
  editable_fields text[] not null default '{}',
  allow_platform_address boolean not null default false,
  admin_approved_at timestamptz,
  admin_approved_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (is_demo = (customer_id is null))
);
create index websites_customer_idx on public.websites (customer_id);
create index websites_template_idx on public.websites (template_id);
create index websites_template_version_idx on public.websites (template_version_id);
create index websites_status_idx on public.websites (status);

-- 6. website_pages ----------------------------------------------------------
create table public.website_pages (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.websites (id) on delete cascade,
  slug text not null check (slug = '' or slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  position integer not null default 0,
  is_enabled boolean not null default true,
  show_in_nav boolean not null default true,
  seo jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (website_id, slug),
  unique (id, website_id)
);

-- 7. website_sections -------------------------------------------------------
create table public.website_sections (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null,
  page_id uuid not null,
  type text not null,
  position integer not null default 0,
  is_enabled boolean not null default true,
  settings jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (page_id, website_id) references public.website_pages (id, website_id) on delete cascade
);
create index website_sections_page_idx on public.website_sections (page_id, position);
create index website_sections_website_idx on public.website_sections (website_id);

-- 8. website_content: live data + unpublished draft --------------------------
create table public.website_content (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.websites (id) on delete cascade,
  collection text not null check (collection ~ '^[a-z_]{2,40}$'),
  is_singleton boolean not null default false,
  position integer not null default 0,
  data jsonb,
  draft jsonb,
  draft_position integer,
  draft_deleted boolean not null default false,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (data is null or (jsonb_typeof(data) = 'object' and pg_column_size(data) < 65536)),
  check (draft is null or (jsonb_typeof(draft) = 'object' and pg_column_size(draft) < 65536)),
  check (data is not null or draft is not null)
);
create unique index website_content_singleton_key on public.website_content (website_id, collection) where is_singleton;
create index website_content_lookup_idx on public.website_content (website_id, collection, position);

create function public.limit_website_content() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.website_content c where c.website_id = new.website_id) >= 500 then
    raise exception 'This website has reached the maximum number of content items.';
  end if;
  return new;
end $$;
create trigger website_content_limit before insert on public.website_content
  for each row execute function public.limit_website_content();

-- 9. website_media ----------------------------------------------------------
create table public.website_media (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.websites (id) on delete cascade,
  bucket text not null check (bucket in ('customer-logos', 'website-images', 'website-galleries')),
  path text not null,
  url text not null,
  filename text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  alt text not null default '',
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bucket, path)
);
create index website_media_website_idx on public.website_media (website_id, created_at desc);

-- 10. domains ---------------------------------------------------------------
create table public.domains (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.websites (id) on delete cascade,
  hostname text not null unique check (hostname = lower(hostname) and char_length(hostname) <= 253
    and hostname ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$'),
  is_primary boolean not null default false,
  status public.domain_status not null default 'pending',
  ssl_status public.ssl_status not null default 'pending',
  provider_attached boolean not null default false,
  dns_records jsonb not null default '[]',
  last_error text,
  last_checked_at timestamptz,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index domains_one_primary on public.domains (website_id) where is_primary;
create index domains_website_idx on public.domains (website_id);

-- 11. subscription_plans ----------------------------------------------------
create table public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  description text not null default '',
  monthly_price numeric(12,2) not null check (monthly_price >= 0),
  annual_price numeric(12,2) check (annual_price >= 0),
  setup_fee numeric(12,2) not null default 0 check (setup_fee >= 0),
  currency text not null default 'MVR' check (currency ~ '^[A-Z]{3}$'),
  features text[] not null default '{}',
  includes_domain boolean not null default false,
  is_active boolean not null default true,
  is_featured boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 12. subscriptions ---------------------------------------------------------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete restrict,
  website_id uuid not null references public.websites (id) on delete restrict,
  plan_id uuid not null references public.subscription_plans (id) on delete restrict,
  status public.subscription_status not null default 'pending',
  billing_cycle public.billing_cycle not null default 'monthly',
  price numeric(12,2) not null check (price >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  setup_fee numeric(12,2) not null default 0 check (setup_fee >= 0),
  setup_fee_paid boolean not null default false,
  currency text not null default 'MVR' check (currency ~ '^[A-Z]{3}$'),
  start_date date,
  renewal_date date,
  grace_period_days integer check (grace_period_days between 0 and 90),
  cancel_at_period_end boolean not null default false,
  cancelled_at timestamptz,
  suspended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount <= price)
);
create unique index subscriptions_one_live on public.subscriptions (website_id) where status not in ('cancelled', 'expired');
create index subscriptions_customer_idx on public.subscriptions (customer_id);
create index subscriptions_plan_idx on public.subscriptions (plan_id);
create index subscriptions_renewal_idx on public.subscriptions (status, renewal_date);

-- 13. payments --------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  customer_id uuid not null references public.customers (id) on delete restrict,
  subscription_id uuid not null references public.subscriptions (id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  method text not null check (method in ('bank_transfer', 'cash', 'card', 'gateway', 'other')),
  reference text,
  receipt_path text,
  payment_date date not null,
  status public.payment_status not null default 'pending',
  verified_by uuid references public.profiles (id) on delete set null,
  verified_at timestamptz,
  rejection_reason text,
  covers_from date,
  covers_to date,
  provider text,            -- reserved for a future payment gateway
  provider_reference text,  -- reserved for a future payment gateway
  submitted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_reference)
);
create index payments_customer_idx on public.payments (customer_id, created_at desc);
create index payments_subscription_idx on public.payments (subscription_id);
create index payments_status_idx on public.payments (status, payment_date);

-- 14. enquiries -------------------------------------------------------------
-- website_id null = enquiry for OceanX; otherwise submitted on that customer's website.
create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  website_id uuid references public.websites (id) on delete cascade,
  template_id uuid references public.templates (id) on delete set null,
  name text not null,
  email text,
  phone text,
  business_name text,
  industry text,
  kind text not null default 'general',
  message text not null default '',
  details jsonb not null default '{}',
  status public.enquiry_status not null default 'new',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index enquiries_website_idx on public.enquiries (website_id, created_at desc);
create index enquiries_status_idx on public.enquiries (status, created_at desc);
create index enquiries_template_idx on public.enquiries (template_id);

-- 15. change_requests -------------------------------------------------------
create table public.change_requests (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  customer_id uuid not null references public.customers (id) on delete cascade,
  website_id uuid not null references public.websites (id) on delete cascade,
  category text not null,
  title text not null check (char_length(title) between 1 and 160),
  description text not null check (char_length(description) between 1 and 5000),
  attachment_path text,
  status public.request_status not null default 'submitted',
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index change_requests_customer_idx on public.change_requests (customer_id, created_at desc);
create index change_requests_website_idx on public.change_requests (website_id);
create index change_requests_status_idx on public.change_requests (status);

-- 16/17. support ------------------------------------------------------------
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  customer_id uuid not null references public.customers (id) on delete cascade,
  category text not null,
  subject text not null check (char_length(subject) between 1 and 160),
  status public.ticket_status not null default 'open',
  priority public.priority_level not null default 'normal',
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, customer_id)
);
create index support_tickets_customer_idx on public.support_tickets (customer_id, created_at desc);
create index support_tickets_status_idx on public.support_tickets (status);

create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null,
  customer_id uuid not null,
  author_id uuid references public.profiles (id) on delete set null,
  from_staff boolean not null default false,
  body text not null check (char_length(body) between 1 and 5000),
  attachment_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (ticket_id, customer_id) references public.support_tickets (id, customer_id) on delete cascade
);
create index support_messages_ticket_idx on public.support_messages (ticket_id, created_at);

-- 18. activity_logs: append-only audit trail --------------------------------
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  actor_label text not null default 'System',
  customer_id uuid references public.customers (id) on delete set null,
  website_id uuid references public.websites (id) on delete set null,
  entity_type text not null,
  entity_id uuid,
  action text not null,
  summary text not null,
  message text,
  details jsonb not null default '{}',
  is_customer_visible boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index activity_logs_created_idx on public.activity_logs (created_at desc);
create index activity_logs_customer_idx on public.activity_logs (customer_id, created_at desc);
create index activity_logs_website_idx on public.activity_logs (website_id);
create index activity_logs_entity_idx on public.activity_logs (entity_type, entity_id, created_at);

-- 19. notifications: in-app + email outbox ----------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers (id) on delete cascade, -- null = OceanX staff
  event text not null,
  title text not null,
  body text not null default '',
  link text,
  dedupe_key text unique,
  read_at timestamptz,
  email_status text not null default 'pending' check (email_status in ('pending', 'sending', 'sent', 'failed', 'skipped')),
  email_attempts integer not null default 0,
  email_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notifications_customer_idx on public.notifications (customer_id, created_at desc);
create index notifications_outbox_idx on public.notifications (created_at) where email_status in ('pending', 'sending', 'failed');

-- 20. platform_settings -----------------------------------------------------
create table public.platform_settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  value jsonb not null,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Supporting infrastructure -------------------------------------------------
-- Aggregated, cookieless website statistics: no visitor data is stored.
create table public.website_stats (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.websites (id) on delete cascade,
  day date not null,
  event text not null check (event in ('visit', 'whatsapp_click', 'phone_click', 'email_click')),
  count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (website_id, day, event)
);

create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 1
);

do $$
declare t text;
begin
  foreach t in array array['profiles','customers','templates','template_versions','websites','website_pages','website_sections',
    'website_content','website_media','domains','subscription_plans','subscriptions','payments','enquiries','change_requests',
    'support_tickets','support_messages','activity_logs','notifications','platform_settings','website_stats'] loop
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
  end loop;
end $$;

-- New auth users always start as customers; the role is never read from user metadata.
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), coalesce(left(new.raw_user_meta_data ->> 'full_name', 160), ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create function public.handle_user_email_change() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function public.handle_user_email_change();

insert into public.platform_settings (key, value, is_public) values
  ('contact', '{"email":"","phone":"","whatsapp":"","address":"Maldives","facebook":"","instagram":"","tiktok":""}', true),
  ('billing', '{"currency":"MVR","grace_period_days":7,"expire_after_days":60,"reminder_days":[7,3,1]}', false),
  ('payment_instructions', '{"bank_name":"","account_name":"","account_number":"","notes":""}', false);

insert into public.subscription_plans (slug, name, description, monthly_price, features, is_featured, position) values
  ('starter', 'Starter', 'A professional website for a small business getting online.', 899,
    array['Professionally designed website','Hosting and SSL certificate','Custom domain connection','WhatsApp and enquiry form','Edit your own content','Email support'], false, 1),
  ('business', 'Business', 'For businesses that update often and want us close at hand.', 1499,
    array['Everything in Starter','Content updates done for you','Packages, menus or room listings','Photo gallery management','Search engine setup','Priority support'], true, 2),
  ('premium', 'Premium', 'For established brands that want a fully managed presence.', 2499,
    array['Everything in Business','Unlimited content change requests','Custom page layouts','Monthly website review','Visitor and enquiry reporting','Same-day priority support'], false, 3);
