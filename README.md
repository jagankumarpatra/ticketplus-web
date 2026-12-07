# TicketPlus Web

**[Open the live TicketPlus app ↗](https://ticketplus-serverless-ops-fh7d.vercel.app/)**

### The event experience, from discovery to the door

The Next.js interface brings together event discovery, seat selection, group payments, ticket wallet and organizer tools. It speaks to the REST gateway and subscribes to realtime updates with Socket.IO.

```mermaid
flowchart LR
    A[Discover events] --> B[Select a seat]
    B --> C{Checkout}
    C -->|Individual| D[Payment]
    C -->|Group| E[Split room] --> D
    D --> F[Ticket wallet]
    F --> G[QR check-in]
    O[Organizer] --> H[Event dashboard and check-in]
```

| Screen / capability | Connected system |
| --- | --- |
| Authentication, event listing and booking | Gateway → booking service |
| Seat availability and room updates | Realtime service → Redis events |
| Checkout and split coordination | Gateway → serverless ops and booking |
| Ticket wallet and organizer check-in | Booking service |
| Event concierge | Serverless ops → Gemini |

```mermaid
flowchart LR
    Browser -->|REST + bearer JWT| Gateway
    Browser <-->|Socket.IO + JWT| Realtime
    Gateway --> Booking
    Gateway --> Serverless[Serverless ops]
```

**Current boundaries:** Cancellation and refund queuing are implemented and tested with simulated providers; actual provider refunds remain unverified. QR camera check-in needs real-device verification, the deployed AI experience has returned an error, and role separation, support delivery and navigation still need work. A complete test payment and refund have not been verified.

## Run and configure

Use Node 22 and the pnpm version in `package.json`. Copy `.env.example` to `.env.local`, set `NEXT_PUBLIC_API_URL` to the gateway origin and `NEXT_PUBLIC_REALTIME_URL` to the realtime origin. These are public browser configuration values; do not put secrets in them.

```bash
pnpm install
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

The frontend needs the relevant backend services and provider configuration for full journeys. See the [deployment guide](docs/deployment.md).

---
[TicketPlus architecture & repositories](https://github.com/jagankumarpatra/TicketPlus) · [Master specification (PDF)](https://github.com/jagankumarpatra/TicketPlus/blob/main/docs/TicketPlus_Project1_Master_Specification_v4.pdf) · [Deployment guide](https://github.com/jagankumarpatra/ticketplus-web/blob/main/docs/deployment.md)
