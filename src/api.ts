import { authResponseSchema, createSplitResponseSchema, eventListResponseSchema, lockResponseSchema, seatMapResponseSchema, type eventSchema } from "@ticketplus/contracts";
import type { z } from "zod";

export type TicketEvent = z.infer<typeof eventSchema>;
export const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
export const realtimeBase = process.env.NEXT_PUBLIC_REALTIME_URL || "http://localhost:4002";

export async function apiRequest(path: string, options: { method?: string; body?: unknown; token?: string; signal?: AbortSignal; idempotencyKey?: string } = {}) {
  let response: Response;
  try {
    response = await fetch(`${apiBase.replace(/\/$/, "")}${path}`, { method: options.method ?? "GET", signal: options.signal,
      headers: { ...(options.body !== undefined ? { "content-type": "application/json" } : {}), ...(options.token ? { authorization: `Bearer ${options.token}` } : {}), ...(options.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey } : {}) },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}) });
  } catch { throw new Error("We couldn't reach TicketPlus. The servers may be waking up—please try again."); }
  const data: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof data === "object" && data !== null && "message" in data && typeof data.message === "string" ? data.message : "Something went wrong. Please try again.";
    throw new Error(message);
  }
  return data;
}
export async function getEvents(signal?: AbortSignal) { return eventListResponseSchema.parse(await apiRequest("/api/events", { signal })); }
export async function authenticate(kind: "login" | "register" | "guest", body: object = {}) {
  return authResponseSchema.parse(await apiRequest(`/api/auth/${kind}`, { method: "POST", body }));
}
export async function getSeatMap(eventId: string) { return seatMapResponseSchema.parse(await apiRequest(`/api/events/${encodeURIComponent(eventId)}/seats`)); }
export async function createHold(eventId: string, seatIds: string[], token: string) { return lockResponseSchema.parse(await apiRequest("/api/bookings/lock", { method: "POST", token, body: { eventId, seatIds } })); }
export async function createSplit(eventId: string, seatIds: string[], token: string) { return createSplitResponseSchema.parse(await apiRequest("/api/splits", { method: "POST", token, body: { eventId, seatIds } })); }
