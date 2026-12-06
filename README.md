# TicketPlus Web

Next.js App Router frontend for the ticket lobby, live seat map, split room, ticket wallet, organizer dashboard, and auth. It authenticates REST requests with bearer tokens and connects directly to realtime-service using the JWT handshake.

## Environment

`NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_REALTIME_URL`

Copy `.env.example` to `.env.local` and point these public URLs to the gateway and realtime service. Install dependencies with `pnpm install`, start development with `pnpm dev`, and run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` for local checks.

Payment checkout, AI, live updates, and QR check-in require the corresponding running backend services and their configuration. End-to-end verification against deployed services and test-mode payment credentials remains outstanding.

Cloud deployment and required settings are documented in [docs/deployment.md](docs/deployment.md).
