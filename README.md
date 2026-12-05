# TicketPlus Web

The package and CI workflow are development scaffolds. Their checks validate the scaffold; the service functionality is still to be implemented.

`src/realtime-sync.ts` is an early client utility that rejoins rooms and reloads state after reconnection. The Next.js application and pages are not yet implemented.

Next.js App Router frontend for the ticket lobby, live seat map, split room, ticket wallet, organizer dashboard, and auth. It authenticates REST requests with bearer tokens and connects directly to realtime-service using the JWT handshake.

## Environment

`NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_REALTIME_URL`
