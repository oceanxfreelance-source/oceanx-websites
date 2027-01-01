# OceanX Websites

Multi-tenant platform for managed business websites. One Next.js app, one Supabase project, many customer websites.

## Status

| Area | State |
| --- | --- |
| Database schema, row level security, billing and publishing workflows | Done (`supabase/migrations`) |
| Website engine, hostname routing, enquiry forms, visit counting | Done |
| Dive & Excursion template with demo | Done (`/demos/demo-diving`) |
| OceanX homepage and contact form | Basic version |
| Sign-in and Super Admin dashboard (`/admin`) | Done |
| Domain connection through the Vercel API | Built and unit tested; needs `VERCEL_API_TOKEN` |
| Daily billing check (`/api/cron/billing`) | Done; needs `CRON_SECRET` |
| Owner dashboard (`/dashboard/<website>`): edit text, photos and videos, preview, publish, read messages | Done |
| Owner requests, tickets and payment slips; sending email | Not built yet |

## Run locally

Requires Node 22 and Docker.

```bash
npm install
npx supabase start     # prints the local URL and keys
cp .env.example .env.local   # paste them in, NEXT_PUBLIC_SITE_URL=http://localhost:3000
npx supabase db reset  # applies migrations
npm run first-admin -- you@example.com   # once; prints a link to choose a password
npm run dev
```

Open `http://localhost:3000`, or the demo on its own address at `http://demo-diving.localhost:3000`.
Without Supabase keys the demo still renders from code, but enquiries cannot be saved.

Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## How a request finds its website

`src/proxy.ts` validates the host, then: platform host → OceanX pages; `<slug>.<root domain>` or a verified custom domain → `/sites/<tenant>`, which loads the published website through the `get_public_site` database function. Customer hosts can never reach platform routes, except that `/admin` on a customer host redirects to the owner's sign-in. Until a website has its own address it is served at `/w/<slug>`.

## Adding a template

1. Create `src/lib/templates/<name>.ts` (see `dive-excursion.ts`) and add it to `TEMPLATES` in `index.ts`.
2. Generate its migration: `npm run catalogue -- supabase/migrations/<timestamp>_<name>.sql <template-slug>`.

Websites copy a template when they are created, so later template versions never change existing customers.

Demo photos come from Unsplash under the Unsplash License.
