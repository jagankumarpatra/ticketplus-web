import { expect, it } from "vitest";
import { discoverEvents } from "../src/discovery";
import type { TicketEvent } from "../src/api";

it("filters upcoming events by search, city, and date and sorts by date", () => {
  const now = new Date(2030, 0, 1, 12), event = (title: string, city: string, day: number) => ({ title, city, venue: "City Hall", eventDate: new Date(2030, 0, day, 18).toISOString() }) as TicketEvent;
  const events = [event("Jazz night", "Pune", 5), event("Jazz tomorrow", "Pune", 2), event("Comedy", "Mumbai", 3), event("Expired", "Pune", 0)];
  expect(discoverEvents(events, { query: "JAZZ", city: "Pune", date: "all", now }).map((item) => item.title)).toEqual(["Jazz tomorrow", "Jazz night"]);
  expect(discoverEvents(events, { query: "", city: "Pune", date: "tomorrow", now }).map((item) => item.title)).toEqual(["Jazz tomorrow"]);
  expect(discoverEvents(events, { query: "hall", city: "Mumbai", date: "week", now }).map((item) => item.title)).toEqual(["Comedy"]);
});
