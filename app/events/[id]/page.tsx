"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CalendarDays, CheckCircle2, MapPin, Timer, Zap } from "lucide-react";
import { lockResponseSchema, stressTestResponseSchema, type seatSchema } from "@ticketplus/contracts";
import type { z } from "zod";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest, createHold, createSplit, getEvents, getSeatMap, realtimeBase, type TicketEvent } from "@/src/api";
import { useAuthStore } from "@/src/auth-store";
import { createRealtimeSync } from "@/src/realtime-sync";
import { startPayment, verifyPayment, type CheckoutResult } from "@/src/payments";

type Seat = z.infer<typeof seatSchema>;
type Hold = z.infer<typeof lockResponseSchema>;
type SavedHold = { hold: Hold; offset: number; userId: string };
function timeText(ms: number) { const seconds = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`; }

export default function EventPage() {
  const { id } = useParams<{ id: string }>(), router = useRouter();
  const token = useAuthStore((state) => state.token), user = useAuthStore((state) => state.user);
  const [event, setEvent] = useState<TicketEvent | null>(null), [seats, setSeats] = useState<Seat[]>([]), [multiplier, setMultiplier] = useState(1);
  const [selected, setSelected] = useState<string[]>([]), [saved, setSaved] = useState<SavedHold | null>(null), [now, setNow] = useState(0);
  const [pendingPayment, setPendingPayment] = useState<CheckoutResult | null>(null);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [stressResult, setStressResult] = useState("");
  const refresh = useCallback(async () => { const [list, map] = await Promise.all([getEvents(), getSeatMap(id)]); const item = list.events.find((candidate) => candidate.id === id); if (!item) throw new Error("This event is no longer available."); setEvent(item); setSeats(map.seats); setMultiplier(map.multiplier); setSelected((current) => current.filter((seatId) => map.seats.some((seat) => seat.id === seatId && seat.status === "AVAILABLE"))); }, [id]);
  useEffect(() => { let active = true; void refresh().catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not load seats."); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [refresh]);
  useEffect(() => { if (!token) return; const socket = createRealtimeSync({ url: realtimeBase, token, eventId: id, resync: refresh, onError: () => {} }); socket.on("seats:updated", () => { void refresh().catch(() => {}); }); socket.on("event:surge", (payload: { multiplier: number }) => setMultiplier(payload.multiplier)); return () => { socket.disconnect(); }; }, [id, token, refresh]);
  useEffect(() => { const tick = () => setNow(Date.now()); tick(); const timer = setInterval(tick, 1000); return () => clearInterval(timer); }, []);
  useEffect(() => { if (!user) return; try { const raw = sessionStorage.getItem(`ticketplus-hold:${id}`); if (!raw) return; const value = JSON.parse(raw) as SavedHold; const parsed = lockResponseSchema.safeParse(value.hold); if (parsed.success && value.userId === user.id && Date.parse(parsed.data.expiresAt) > Date.now() + value.offset) setSaved({ ...value, hold: parsed.data }); } catch { /* Ignore stale or malformed local hold state. */ } }, [id, user]);
  useEffect(() => { if (!user) return; try { const raw = sessionStorage.getItem(`ticketplus-payment:${id}`); if (!raw) return; const value = JSON.parse(raw) as { userId: string; result: CheckoutResult }; if (value.userId === user.id && typeof value.result?.razorpay_payment_id === "string" && typeof value.result.razorpay_order_id === "string" && typeof value.result.razorpay_signature === "string") setPendingPayment(value.result); } catch { /* Ignore malformed local payment state. */ } }, [id, user]);
  const remaining = saved ? Date.parse(saved.hold.expiresAt) - (now + saved.offset) : 0;
  const rows = useMemo(() => { const grouped = new Map<string, Seat[]>(); for (const seat of seats) grouped.set(seat.row, [...(grouped.get(seat.row) ?? []), seat]); return [...grouped.entries()].sort((a, b) => a[0].length - b[0].length || a[0].localeCompare(b[0])).map(([row, items]) => [row, items.sort((a, b) => a.number - b.number)] as const); }, [seats]);
  const chosen = seats.filter((seat) => selected.includes(seat.id));
  const estimate = chosen.reduce((sum, seat) => sum + Math.round(seat.basePriceInr * multiplier), 0);
  const heldTotal = saved?.hold.seats.reduce((sum, seat) => sum + (seat.lockedPriceInr ?? 0), 0) ?? 0;
  function requireAuth() { if (user?.role === "ORGANIZER") { setError("Organizer accounts manage events. Sign in with an attendee account to book tickets."); return false; } if (token && user) return true; router.push(`/auth?next=${encodeURIComponent(`/events/${id}`)}`); return false; }
  async function holdSolo() {
    if (!requireAuth() || !token || !user || !selected.length) return;
    setBusy(true); setError("");
    try { const hold = await createHold(id, selected, token); const value = { hold, offset: Date.parse(hold.serverNow) - Date.now(), userId: user.id }; setSaved(value); sessionStorage.setItem(`ticketplus-hold:${id}`, JSON.stringify(value)); setSelected([]); await refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not hold seats."); void refresh().catch(() => {}); } finally { setBusy(false); }
  }
  async function splitWithFriends() {
    if (!requireAuth() || !token || !selected.length) return;
    setBusy(true); setError("");
    try { const room = await createSplit(id, selected, token); router.push(`/split/${encodeURIComponent(room.roomCode)}`); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not create a split room."); void refresh().catch(() => {}); } finally { setBusy(false); }
  }
  async function pay() {
    if (!token || !user || (!pendingPayment && (!saved || remaining <= 0))) return;
    setBusy(true); setError("");
    try { const payment = pendingPayment ?? await startPayment({ purpose: "SOLO_BOOKING", targetId: saved!.hold.holdId }, token); setPendingPayment(payment); sessionStorage.setItem(`ticketplus-payment:${id}`, JSON.stringify({ userId: user.id, result: payment })); const result = await verifyPayment(payment, token);
      sessionStorage.removeItem(`ticketplus-payment:${id}`); sessionStorage.removeItem(`ticketplus-hold:${id}`); setPendingPayment(null); setSaved(null);
      if (result.status === "CAPTURED") { setNotice("Your booking is confirmed. Your ticket is in My tickets."); void refresh().catch(() => {}); }
      else setNotice("The hold expired before confirmation. Your payment is pending refund.");
    } catch (err) { setError(err instanceof Error ? err.message : "Payment could not be completed."); } finally { setBusy(false); }
  }
  async function stressTest() { if (!token) return; setBusy(true); setError(""); try { const result = stressTestResponseSchema.parse(await apiRequest(`/api/events/${id}/stress-test`, { method: "POST", token, body: {} })); setStressResult(`${result.successes} succeeded · ${result.conflicts} conflicts · ${result.durationMs} ms`); await refresh(); } catch (err) { setError(err instanceof Error ? err.message : "Stress test failed."); } finally { setBusy(false); } }
  if (loading) return <main className="page-shell"><div className="empty-state"><span className="loader"/>Loading the seat map...</div></main>;
  if (!event) return <main className="page-shell"><div className="empty-state"><strong>Event unavailable</strong><p>{error || "We couldn’t find this event."}</p><Link className="button button-outline" href="/">Back to events</Link></div></main>;
  return <main className="page-shell seat-page"><Link href="/" className="back-link"><ArrowLeft size={16}/> Back to events</Link><div className="event-title-row"><div><span className="section-kicker">PICK YOUR PERFECT SPOT</span><h1>{event.title}<span className="heading-dot">.</span></h1><div className="event-info"><span><CalendarDays size={16}/>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.eventDate))}</span><span><MapPin size={16}/>{event.venue}, {event.city}</span></div></div><span className={`demand-badge ${multiplier > 1 ? "demand-surge" : ""}`}><Zap size={14}/>{multiplier > 1 ? "+15% surge active" : "Normal pricing"}</span></div>
    <div className="seat-layout"><section className="seat-panel"><div className="panel-head"><div><h2>Choose your seats</h2><p>Tap the seats you want to hold.</p></div><span>{seats.filter((seat) => seat.status === "AVAILABLE").length} available</span></div><div className="stage">STAGE / SCREEN</div><div className="seat-legend"><span><i className="legend-available"/>Available</span><span><i className="legend-selected"/>Selected</span><span><i className="legend-locked"/>Held</span><span><i className="legend-booked"/>Booked</span></div><div className="seat-scroll"><div className="seat-rows">{rows.map(([row, items]) => <div className="seat-row" key={row}><span className="row-label">{row}</span>{items.map((seat) => { const active = selected.includes(seat.id), status = seat.status === "AVAILABLE" ? "available" : seat.status === "LOCKED" ? "locked" : "booked"; return <button key={seat.id} type="button" className={`seat ${active ? "selected" : status}`} disabled={seat.status !== "AVAILABLE" || busy || (!!saved && remaining > 0)} aria-label={`${row}${seat.number}, ${status}${active ? ", selected" : ""}`} aria-pressed={active} onClick={() => setSelected((current) => current.includes(seat.id) ? current.filter((value) => value !== seat.id) : [...current, seat.id])}>{seat.number}</button>; })}</div>)}</div></div></section>
    <aside className="summary-panel">{user?.role === "ORGANIZER" ? <><h2>Organizer view</h2><p className="summary-note">Organizer accounts manage events. Sign out and use an attendee account to buy tickets.</p><Link href="/organizer" className="button button-outline full-width">Go to dashboard</Link></> : <><span className="section-kicker">YOUR PLAN</span><h2>{saved && remaining > 0 ? "Seats on hold" : "Booking summary"}</h2>{pendingPayment ? <><p className="summary-note">Your payment was received. Confirm its status before making another payment.</p><button className="button button-primary full-width" onClick={() => void pay()} disabled={busy}>{busy ? "Checking payment..." : "Retry payment confirmation"}</button></> : saved && remaining > 0 ? <><div className="countdown"><Timer size={17}/> Hold expires in <strong>{timeText(remaining)}</strong></div><p className="summary-note">Your price is frozen while these seats are held.</p><div className="summary-line"><span>Seats</span><strong>{saved.hold.seats.map((seat) => `${seat.row}${seat.number}`).join(", ")}</strong></div><div className="summary-total"><span>Total</span><strong>₹{heldTotal.toLocaleString("en-IN")}</strong></div><button className="button button-primary full-width" onClick={() => void pay()} disabled={busy}>{busy ? "Opening checkout..." : `Pay ₹${heldTotal.toLocaleString("en-IN")}`}</button></> : <><p className="summary-note">{chosen.length ? "Looking good. Choose how you’d like to pay." : "Select seats from the map to get started."}</p><div className="summary-line"><span>Selected seats</span><strong>{chosen.length ? chosen.map((seat) => `${seat.row}${seat.number}`).join(", ") : "None yet"}</strong></div><div className="summary-total"><span>Estimated total</span><strong>₹{estimate.toLocaleString("en-IN")}</strong></div><button className="button button-primary full-width" onClick={() => void holdSolo()} disabled={!selected.length || busy}>{busy ? "Holding seats..." : "Solo hold · 5 min"}</button><button className="button button-outline full-width" onClick={() => void splitWithFriends()} disabled={!selected.length || busy}>Split with friends · 7 min</button><p className="summary-footnote">Prices are confirmed when your seats are held.</p></>}{saved && remaining <= 0 && !pendingPayment && <p className="form-error">Your hold has expired. Please select seats again.</p>}{error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="success-note" role="status"><CheckCircle2 size={17}/>{notice}</p>}</>}</aside></div>
    {user?.id === event.organizerId && <details className="stress-test"><summary>⚡ Stress test · 50 concurrent requests</summary><p>Tests one available seat and releases the test hold afterward.</p><button className="button button-outline" disabled={busy} onClick={() => void stressTest()}>Run stress test</button>{stressResult && <p role="status">{stressResult}</p>}</details>}
  </main>;
}
