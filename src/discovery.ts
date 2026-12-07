import type { TicketEvent } from "./api";

export type DateFilter = "all" | "tomorrow" | "week" | "month";
export function discoverEvents(events: TicketEvent[], options: { query: string; city: string; date: DateFilter; now: Date }): TicketEvent[] {
  const query = options.query.trim().toLocaleLowerCase(), now = options.now;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const dayAfter = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);
  return events.filter((event) => {
    const at = new Date(event.eventDate);
    if (!Number.isFinite(at.getTime()) || at <= now) return false;
    if (query && ![event.title, event.city, event.venue].some((value) => value.toLocaleLowerCase().includes(query))) return false;
    if (options.city && event.city !== options.city) return false;
    if (options.date === "tomorrow" && (at < tomorrow || at >= dayAfter)) return false;
    if (options.date === "week" && at.getTime() > now.getTime() + 7 * 86400000) return false;
    if (options.date === "month" && at.getTime() > now.getTime() + 30 * 86400000) return false;
    return true;
  }).sort((a, b) => Date.parse(a.eventDate) - Date.parse(b.eventDate));
}
