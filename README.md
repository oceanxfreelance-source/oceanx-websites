# OceanX Websites

Multi-tenant platform for managed business websites. One Next.js app, one Neon project, many customer websites.

## Status

| Area | State |
| --- | --- |
| Database schema, row level security, billing and publishing workflows | Done (`db/migrations`) |
| Website engine, hostname routing, enquiry forms, visit counting | Done |
| Dive & Excursion template with demo | Done (`/demos/demo-diving`) |
| OceanX homepage and contact form | Basic version |
| Sign-in and Super Admin dashboard (`/admin`) | Done |
| Domain connection through the Vercel API | Built and unit tested; needs `VERCEL_API_TOKEN` |
| Daily billing check (`/api/cron/billing`) | Done; needs `CRON_SECRET` |
| Owner dashboard (`/dashboard/<website>`): overview, edit one part at a time, photos and videos, preview, publish, messages | Done |
| Owner payments page: amount due, bank details, slip upload | Done |
| Owner change requests and support tickets; sending email | Not built yet |

## Neon

Everything stored lives in the Neon project `oceanx-websites` (Singapore): branch `main` is the live site, branch `dev` is for development and tests.

- **Database**: reached through the Neon Data API. The server signs a five-minute token per request (`src/lib/db/token.ts`) with the role `anonymous`, `authenticated` or `service_role`; row level security decides what each may see. The browser never talks to the database. The public keys are in `public/.well-known` (`jwks.json` live, `jwks-dev.json` development); the Data API fetches them from the deployed site.
- **Sign-in**: our own small implementation (`src/server/session.ts`, `src/server/password.ts`, `db/migrations/210_sign_in.sql`): scrypt password hashes, hashed session and link tokens, `httpOnly` cookie. Nobody can register; administrators create logins and hand over a one-time link.
- **Second step for administrators** (`src/server/passkeys.ts`, `src/server/two-step.ts`, `db/migrations/500_two_step.sql`, `520_passkeys.sql`): required. After the password or a private link the session is only "waiting" until a passkey (fingerprint, face or screen lock), a code from an authenticator app, or a single-use recovery code is given. Changing these needs a confirmation less than ten minutes old. Passkeys belong to the address in `NEXT_PUBLIC_SITE_URL`: if the platform moves to another domain, every administrator gets in with a recovery code and adds their devices again. Authenticator secrets are encrypted with a key derived from `NEON_JWT_PRIVATE_KEY`. Everything lost: another administrator resets it in Settings, or `npm run first-admin -- you@example.com --reset-code`.
- **Backups** (`src/server/backup.ts`, `db/migrations/510_backups.sql`): the nightly job saves all records to the private bucket `backups` and copies every new upload there. Kept 30 days. No passwords, sessions or codes inside. Put one back with `npm run restore -- <file>` (tries everything, changes nothing), then add `--replace`. The copies are in the same Neon project, so download one now and then. New tables are included by themselves; new private data that must not be in a backup has to be left out in `export_backup`.
- **Files**: Neon Object Storage. `request_upload` in the database checks ownership, type, size and the number of files, then the server hands out a 15-minute upload address that accepts only that file. Payment slips and attachments are in private buckets and open through five-minute links.

Setting up a branch: enable the Data API (external provider, the JWKS address above, a JWT audience, no default grants, no auth schema), create the buckets listed in `200_security.sql` and a private one named `backups`, create a storage credential, then `npm run migrate` and refresh the Data API schema cache. Refresh it after every migration.

## Run locally

Requires Node 22 and a Neon branch.

```bash
npm install
cp .env.example .env.local   # values of the dev branch, NEXT_PUBLIC_SITE_URL=http://localhost:3000
npm run migrate
npm run first-admin -- you@example.com   # prints a link to choose a password; also renews it for an existing administrator
npm run dev
```

Open `http://localhost:3000`, or the demo on its own address at `http://demo-diving.localhost:3000`.
Without database settings the demo still renders from code, but enquiries cannot be saved.

Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## How a request finds its website

`src/proxy.ts` validates the host, then: platform host → OceanX pages; `<slug>.<root domain>` or a verified custom domain → `/sites/<tenant>`, which loads the published website through the `get_public_site` database function. Customer hosts can never reach platform routes, except that `/admin` on a customer host redirects to the owner's sign-in. Until a website has its own address it is served at `/w/<slug>`.

## Adding a template

1. Create `src/lib/templates/<name>.ts` (see `dive-excursion.ts`) and add it to `TEMPLATES` in `index.ts`.
2. Generate its migration: `npm run catalogue -- db/migrations/<number>_<name>.sql <template-slug>`.
   To change a template that is already in the database, add `--update "What changed"`. It saves a new version and refreshes the demo website.

Websites copy a template when they are created, so later template versions never change existing customers.

Demo photos come from Unsplash under the Unsplash License.
