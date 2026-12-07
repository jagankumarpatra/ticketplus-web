# TicketPlus user journey acceptance cases

The browser tests in `e2e/journeys.e2e.ts` use a local mocked API. They check navigation and UI behavior; they do not prove a cloud deployment, real camera, payment, email delivery, or refund provider. The booking-service integration tests use a temporary local database and synthetic records. Do not execute real payment or refund tests without renewed instruction.

| Journey | Steps | Expected result | Coverage |
| --- | --- | --- | --- |
| Discover events | Search by event or venue, filter by city and date | Only matching upcoming events appear; clear filters restores the list | Local browser and filter unit test |
| Attendee sign-in and back | Sign in as attendee, open My tickets, go to sign-in again | Existing session returns user to the attendee experience | Local browser |
| Sign out and browser back | Sign out from My tickets, use browser Back | Private ticket content is not displayed; sign-in is offered | Local browser |
| Organizer entry | Sign in as organizer | Organizer dashboard opens | Local browser |
| Prevent organizer purchase | As organizer open an event and try to book through the API | Screen gives organizer view; booking API denies holds and split creation | Local browser and booking integration |
| Event date | Open organizer form and inspect default and minimum date | Tomorrow in the organizer's local time; past dates cannot be selected | Local browser and date unit test |
| Global assistant | Open Support or another page, open assistant and ask a question | Assistant opens globally and returns a response or a clear failure | Local browser uses a mock; live Gemini still needs verification |
| Support | Open support, fill a message, choose open email | The user's email app opens a draft addressed to support; the user sends it | Local browser checks destination; automatic delivery is not implemented |
| Cancellation | Open My tickets and confirm cancellation | Before event date: 100% refund; on event date: 10%, using India time. Ticket becomes cancelled and refund is pending | Local mocked browser and database integration; provider refund not tested |
| Cancellation ownership | Attempt to cancel another account's booking | Request denied and booking unchanged | Local database integration |
| Repeat cancellation | Cancel the same booking twice | No duplicate inventory release or second refund | Local database integration |
| Cancelled QR | Cancel and then scan the old QR | Check-in is rejected | Local database integration |
| Organizer QR upload | Upload an image of a valid ticket QR and click check-in | QR is decoded; organizer can confirm the ticket | Local browser with generated QR fixture; real camera not verified |
| Organizer camera scan | Scan a valid ticket using the organizer camera | Scanning submits check-in automatically and shows the result | Implemented; real-device camera verification still required |
| Duplicate check-in | Check in a ticket twice | First succeeds, second is rejected | Booking integration |
| Live payment and refund | Complete a Razorpay payment or provider refund | Not run at the user's request | Not tested |

Additional cases before release: multi-device camera scanning, live Gemini responses, support email provider delivery, expired guest sessions, offline recovery, service cold starts, and all actual payment/refund provider behaviors. Split-participant cancellation has a local database integration test; provider behavior remains unverified.
