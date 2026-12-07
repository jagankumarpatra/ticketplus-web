import { expect, test, type Page } from "@playwright/test";

const eventId = "bbbbbbbbbbbbbbbbbbbbbbbb", userId = "aaaaaaaaaaaaaaaaaaaaaaaa", organizerId = "cccccccccccccccccccccccc", bookingId = "dddddddddddddddddddddddd";
const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const token = (role: string, sub: string) => `test.${encode({ role, sub, exp: Math.floor(Date.now() / 1000) + 3600 })}.signature`;
const qrToken = `test.${encode({ bookingId, eventId })}.signature`;

async function mockApi(page: Page) {
  let cancelled = false;
  const event = { id: eventId, organizerId, title: "Journey Test", description: "", venue: "Test Hall", city: "Pune", eventDate: new Date(Date.now() + 86400000 * 3).toISOString(), rowsCount: 1, seatsPerRow: 2, basePriceInr: 101, currentMultiplier: 1, totalSeats: 2, availableSeats: 1, status: "UPCOMING" };
  const seat = (id: string, number: number, status: string) => ({ id, eventId, row: "A", number, status, basePriceInr: 101, lockedPriceInr: status === "BOOKED" ? 101 : null, lockedBy: null, lockExpiresAt: null });
  await page.route("**/api/**", async (route) => {
    const request = route.request(), path = new URL(request.url()).pathname, body = request.postDataJSON() as Record<string, unknown> | null;
    const respond = async (data: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(data), headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,OPTIONS" } });
    if (path === "/api/auth/login") { const role = String(body?.email).startsWith("organizer") ? "ORGANIZER" : "USER"; const id = role === "ORGANIZER" ? organizerId : userId; return respond({ token: token(role, id), user: { id, name: role === "ORGANIZER" ? "Organizer" : "Attendee", role, isGuest: false } }); }
    if (path === "/api/events") return respond({ events: [event, { ...event, id: "eeeeeeeeeeeeeeeeeeeeeeee", title: "Music Night", city: "Mumbai" }], serverNow: new Date().toISOString() });
    if (path === `/api/events/${eventId}/seats`) return respond({ eventId, seats: [seat("111111111111111111111111", 1, cancelled ? "AVAILABLE" : "BOOKED"), seat("222222222222222222222222", 2, "AVAILABLE")], multiplier: 1, serverNow: new Date().toISOString() });
    if (path === "/api/bookings/me") return respond({ bookings: [{ id: bookingId, eventId, seatLabels: ["A1"], totalAmountInr: 101, qrToken, checkedIn: false, createdAt: new Date().toISOString(), status: cancelled ? "CANCELLED" : "CONFIRMED", refundAmountPaise: cancelled ? 10100 : null }], refunds: [], serverNow: new Date().toISOString() });
    if (path === `/api/bookings/${bookingId}/cancel`) { cancelled = true; return respond({ bookingId, status: "CANCELLED", refundAmountPaise: 10100, alreadyCancelled: false }); }
    if (path === `/api/bookings/${bookingId}/checkin`) return respond({ bookingId, checkedInAt: new Date().toISOString() });
    if (path === "/api/ai/concierge") return respond({ message: "You can browse events and find your tickets in My tickets.", toolsUsed: [] });
    return respond({ message: "Not found in test fixture" }, 404);
  });
}
async function login(page: Page, role: "attendee" | "organizer") {
  await page.goto("/auth"); await page.getByLabel("Email address").fill(`${role}@example.test`); await page.getByLabel("Password").fill("test-password"); await page.getByRole("button", { name: "Sign in", exact: true }).click();
}
test.beforeEach(async ({ page }) => { await mockApi(page); });

test("attendees can search for events and filter by city", async ({ page }) => {
  await page.goto("/"); await expect(page.getByRole("link", { name: /Journey Test/ })).toBeVisible();
  await page.getByLabel("Search events").fill("music"); await expect(page.getByRole("link", { name: /Music Night/ })).toBeVisible(); await expect(page.getByRole("link", { name: /Journey Test/ })).toHaveCount(0);
  await page.getByLabel("Search events").fill(""); await page.getByLabel("City").selectOption({ label: "Pune" }); await expect(page.getByRole("link", { name: /Journey Test/ })).toBeVisible(); await expect(page.getByRole("link", { name: /Music Night/ })).toHaveCount(0);
});

test("attendee remains signed in when navigating back, and logout prevents returning to tickets", async ({ page }) => {
  await login(page, "attendee"); await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "My tickets", exact: true }).click(); await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  await page.goto("/auth"); await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "My tickets", exact: true }).click(); await page.getByRole("button", { name: "Sign out" }).click();
  await page.goBack(); await expect(page.getByText("Your tickets live here")).toBeVisible(); await expect(page.getByText("Confirmed", { exact: true })).toHaveCount(0);
});
test("organizer sees a dashboard, tomorrow as earliest event date, and cannot book seats", async ({ page }) => {
  await login(page, "organizer"); await expect(page).toHaveURL("/organizer");
  const input = page.locator('input[type="datetime-local"]'); const min = await input.getAttribute("min"); const value = await input.inputValue();
  expect(min).toBeTruthy(); expect(value.slice(0, 10)).toBe(min?.slice(0, 10));
  await page.goto(`/events/${eventId}`); await expect(page.getByText("Organizer view")).toBeVisible(); await expect(page.getByRole("button", { name: /Solo hold/ })).toHaveCount(0);
  await page.goto("/auth"); await expect(page).toHaveURL("/organizer");
});
test("support and assistant are available across the application", async ({ page }) => {
  await login(page, "attendee"); await page.getByRole("link", { name: "Support", exact: true }).click();
  await expect(page.getByRole("link", { name: "patrajagankumarpatra2002@gmail.com" })).toHaveAttribute("href", "mailto:patrajagankumarpatra2002@gmail.com");
  await page.getByRole("button", { name: "Ask TicketPlus" }).click(); await page.getByLabel("Ask about TicketPlus").fill("Where are my tickets?"); await page.getByRole("button", { name: "Ask", exact: true }).click(); await expect(page.getByText(/browse events and find your tickets/i)).toBeVisible();
});
test("a cancelled ticket moves to history and no longer displays a QR", async ({ page }) => {
  await login(page, "attendee"); await page.getByRole("link", { name: "My tickets", exact: true }).click();
  page.on("dialog", (dialog) => dialog.accept()); await page.getByRole("button", { name: "Cancel booking" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Booking cancelled" })).toContainText("Refund of ₹101 is pending"); await page.getByRole("button", { name: "Past & refunds" }).click();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible(); await expect(page.locator(".qr-wrap")).toHaveCount(0);
});
test("organizer can upload a ticket QR and check in the attendee", async ({ page }) => {
  await login(page, "attendee"); await page.getByRole("link", { name: "My tickets", exact: true }).click();
  const image = await page.locator(".qr-wrap svg").screenshot();
  await page.getByRole("button", { name: "Sign out" }).click(); await login(page, "organizer");
  await page.getByLabel("Upload QR image").setInputFiles({ name: "ticket.png", mimeType: "image/png", buffer: image });
  await expect(page.getByRole("status").filter({ hasText: "QR loaded" })).toContainText("QR loaded");
  await page.getByRole("button", { name: "Check in guest" }).click(); await expect(page.getByRole("status").filter({ hasText: "Ticket checked in successfully" })).toContainText("Ticket checked in successfully");
});
