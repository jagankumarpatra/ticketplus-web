# Cloud deployment

The five application repositories deploy independently. CI and deployment are separate: every push runs checks; deployments are disabled until the repository owner sets the corresponding `*_DEPLOY_ENABLED` GitHub Actions variable to `true`. Configure a test environment first. Never commit credentials.

## Provider setup

1. Create a MongoDB Atlas M0 replica set in Mumbai if available. Configure a database user and network access so the booking service can reach it. MongoDB transactions require a replica set.
2. Create an Upstash Redis database with a TLS Redis URL (`rediss://`). The booking, realtime, and serverless projects share it.
3. Create the three Render services from their respective `render.yaml` files, using the connected GitHub repositories. Set every `sync: false` environment variable in Render. Each service uses Node 22, pinned pnpm, and a free instance in Singapore; Atlas and Render are therefore in different regions. Blueprint auto-deploy is disabled so the GitHub workflow is the only deploy trigger. Initial service creation may deploy before Actions is enabled; finish configuration first and verify each provider's behavior.
4. Create two separate Vercel projects for `ticketplus-serverless-ops` and `ticketplus-web`. Select Node 22, set `ENABLE_EXPERIMENTAL_COREPACK=1`, and configure their production variables. The workflows deploy with Vercel CLI after CI succeeds. Disable any Vercel Git auto-deploy integration to avoid duplicate deployments bypassing CI. The web URLs are build-time variables, so redeploy the web after changing them.
5. Once the serverless URL is known, set `QSTASH_SWEEPER_URL` to the exact publicly reachable `https://<serverless-host>/api/cron/sweeper`. Configure current and next QStash signing keys on Vercel, then create one QStash schedule: POST with cron `*/5 * * * *`. Verify signed deliveries and test-mode refunds. Do not add a duplicate schedule on every deployment.

## Render GitHub Actions configuration

Set these separately in each of the three Render repository settings under Actions:

- Secrets: `RENDER_DEPLOY_HOOK_URL` (keep the entire hook URL secret) and `RENDER_API_KEY` (a key with permission to read the specific deploy).
- Variables: `RENDER_SERVICE_ID`, `SERVICE_HEALTH_URL` (the HTTPS service URL ending in `/health`), and finally `RENDER_DEPLOY_ENABLED=true`.

The workflow runs only after its own CI passes on a push to main. It triggers a deploy for that commit, requires a deploy ID, polls the Render API until that exact commit is live, and checks the health endpoint. A 202 queued response without a deploy ID fails rather than accidentally checking the old deployment. A failed health check fails the workflow. Gateway health also depends on booking and realtime, so bring those online first.

## Vercel GitHub Actions configuration

In each Vercel repository, add GitHub Actions secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and that project's own `VERCEL_PROJECT_ID`. Set `VERCEL_DEPLOY_ENABLED=true` only after the project and environment variables are ready. The workflow pulls production configuration, builds the checked-out commit, deploys the prebuilt output, and smoke-checks the resulting URL. A smoke-check failure happens after production promotion and does not automatically roll back.

For serverless, `GET /api/health` proves only that a function responds. It does not validate the payment provider, Gemini, QStash, Redis, or booking service. For the web, `/` proves that the frontend responds but not that the user journey works. Run the parked real-service tests separately.

## Required production variables

- Booking: `MONGODB_URI`, `REDIS_URL`, `JWT_SECRET`, `QR_TOKEN_SECRET`, `INTERNAL_SERVICE_TOKEN`, `CORS_ORIGINS`. QR and JWT secrets must differ.
- Realtime: `REDIS_URL`, `JWT_SECRET`, `BOOKING_SERVICE_URL`, `INTERNAL_SERVICE_TOKEN`, `CORS_ORIGINS`.
- Gateway: `JWT_SECRET`, `INTERNAL_SERVICE_TOKEN`, `BOOKING_SERVICE_URL`, `REALTIME_SERVICE_URL`, `SERVERLESS_OPS_URL`, `CORS_ORIGINS`.
- Serverless: see its `.env.example`; use Razorpay test keys and webhook secret, Gemini key, JWT/internal tokens, Redis URL, QStash signing keys, exact sweeper URL, and booking URL. Leave optional live payment keys unset.
- Web: `NEXT_PUBLIC_API_URL` (gateway origin), `NEXT_PUBLIC_REALTIME_URL` (realtime origin).

Use the same JWT secret where JWTs are issued and verified, and the same internal service token for services communicating internally. Set CORS origins to exact trusted frontend origins. Only public frontend URLs belong in `NEXT_PUBLIC_*`.

## Free-tier limit

Render currently grants 750 free instance-hours per workspace per month. Three services kept awake continuously require approximately 2,160 instance-hours in a 30-day month. Therefore five-minute keep-awake monitors on all three services cannot meet both continuous uptime and the stated free-tier budget. Let services sleep and accept cold starts, or choose a paid capacity plan; do not silently turn on keep-awake pings. Check current provider quotas and terms before provisioning. QStash's five-minute schedule sends 288 scheduled messages per day before retries or other traffic.

References: https://render.com/docs/free ; https://render.com/docs/deploy-hooks ; https://render.com/docs/blueprint-spec ; https://vercel.com/docs/package-managers ; https://vercel.com/docs/git/vercel-for-github ; https://upstash.com/docs/qstash/features/schedules

