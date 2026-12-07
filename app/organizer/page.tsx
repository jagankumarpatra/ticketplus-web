"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { IScannerControls } from "@zxing/browser";
import { checkInResponseSchema, createEventResponseSchema } from "@ticketplus/contracts";
import { Camera, CircleCheck, LayoutDashboard, ScanLine } from "lucide-react";
import { apiRequest, getEvents, getSeatMap, type TicketEvent } from "@/src/api";
import { useAuthStore } from "@/src/auth-store";
import { earliestEventDate } from "@/src/event-date";

type Analytics = { event: TicketEvent; available: number; locked: number; sold: number; revenueInr: number };
function bookingIdFromToken(token: string) {
  try { const encoded = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"); const payload = JSON.parse(atob(encoded)) as { bookingId?: unknown }; if (typeof payload.bookingId !== "string" || !/^[a-f0-9]{24}$/i.test(payload.bookingId)) throw new Error(); return payload.bookingId; }
  catch { throw new Error("This is not a valid TicketPlus QR token."); }
}
export default function OrganizerPage() {
  const token = useAuthStore((state) => state.token), user = useAuthStore((state) => state.user);
  const [title, setTitle] = useState(""), [venue, setVenue] = useState(""), [city, setCity] = useState(""), [date, setDate] = useState(""), [price, setPrice] = useState("500"), [rows, setRows] = useState("10"), [columns, setColumns] = useState("10");
  const [events, setEvents] = useState<Analytics[]>([]), [qr, setQr] = useState(""), [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false), [camera, setCamera] = useState(false);
  const [minimumDate, setMinimumDate] = useState("");
  const video = useRef<HTMLVideoElement>(null), controls = useRef<IScannerControls | null>(null);
  const scanSession = useRef(0);
  useEffect(() => { const min = earliestEventDate(new Date()); setMinimumDate(min); setDate(`${min.slice(0, 10)}T18:00`); }, []);
  const refresh = useCallback(async () => { if (!user) return; const list = await getEvents(); const mine = list.events.filter((event) => event.organizerId === user.id); const values = await Promise.all(mine.map(async (event) => { const map = await getSeatMap(event.id); return { event: { ...event, currentMultiplier: map.multiplier }, available: map.seats.filter((seat) => seat.status === "AVAILABLE").length, locked: map.seats.filter((seat) => seat.status === "LOCKED").length, sold: map.seats.filter((seat) => seat.status === "BOOKED").length, revenueInr: map.seats.filter((seat) => seat.status === "BOOKED").reduce((sum, seat) => sum + (seat.lockedPriceInr ?? 0), 0) }; })); setEvents(values); }, [user]);
  useEffect(() => { if (token && user?.role === "ORGANIZER") void refresh().catch((err) => setError(err instanceof Error ? err.message : "Could not load events.")); }, [token, user, refresh]);
  useEffect(() => () => { scanSession.current++; controls.current?.stop(); }, []);
  async function createEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!token) return; setBusy(true); setError(""); setNotice("");
    try { const eventDate = new Date(date); if (!Number.isFinite(eventDate.getTime()) || date < earliestEventDate(new Date())) throw new Error("Choose a date from tomorrow onwards.");
      const rowsCount = Number(rows), seatsPerRow = Number(columns), basePriceInr = Number(price);
      if (!Number.isSafeInteger(rowsCount) || !Number.isSafeInteger(seatsPerRow) || rowsCount < 1 || seatsPerRow < 1 || rowsCount * seatsPerRow > 2000 || !Number.isSafeInteger(basePriceInr) || basePriceInr < 1) throw new Error("Use a positive whole-rupee price and between 1 and 2,000 seats.");
      createEventResponseSchema.parse(await apiRequest("/api/events", { method: "POST", token, body: { title, venue, city, eventDate: eventDate.toISOString(), rowsCount, seatsPerRow, basePriceInr } }));
      setTitle(""); setVenue(""); setCity(""); setDate(""); setNotice("Event created. Your seat map is ready."); await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create event."); } finally { setBusy(false); }
  }
  async function startCamera() {
    if (camera) { scanSession.current++; controls.current?.stop(); controls.current = null; setCamera(false); return; }
    setError(""); setCamera(true);
    const session = ++scanSession.current;
    try { const { BrowserQRCodeReader } = await import("@zxing/browser"); const reader = new BrowserQRCodeReader();
      const element = video.current; if (!element) throw new Error("Camera preview unavailable.");
      const scanner = await reader.decodeFromConstraints({ video: { facingMode: { ideal: "environment" } }, audio: false }, element, (result, _error, activeScanner) => {
        if (result && scanSession.current === session) { scanSession.current++; activeScanner.stop(); controls.current = null; setCamera(false); setQr(result.getText()); void checkInToken(result.getText()); }
      });
      if (scanSession.current !== session) scanner.stop(); else controls.current = scanner;
    } catch { if (scanSession.current === session) { setCamera(false); setError("Camera could not start. Allow camera access or choose a QR image below."); } }
  }
  async function readQrImage(file: File | undefined) {
    if (!file) return;
    setError(""); setNotice("");
    const url = URL.createObjectURL(file);
    try { const { BrowserQRCodeReader } = await import("@zxing/browser"); const result = await new BrowserQRCodeReader().decodeFromImageUrl(url); setQr(result.getText()); setNotice("QR loaded. Select Check in guest to confirm."); }
    catch { setError("Could not read a QR code from that image. Try a clearer image."); }
    finally { URL.revokeObjectURL(url); }
  }
  async function checkInToken(value: string) {
    if (!token) return; setBusy(true); setError(""); setNotice("");
    try { const qrToken = value.trim(), id = bookingIdFromToken(qrToken); checkInResponseSchema.parse(await apiRequest(`/api/bookings/${id}/checkin`, { method: "POST", token, body: { qrToken } })); setNotice("Ticket checked in successfully."); setQr(""); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not check in this ticket."); } finally { setBusy(false); }
  }
  function checkIn(event: FormEvent<HTMLFormElement>) { event.preventDefault(); void checkInToken(qr); }
  if (!token) return <main className="page-shell"><div className="empty-state"><span className="empty-icon"><LayoutDashboard size={24}/></span><strong>Host something special</strong><p>Sign in with an organizer account to create events and check in guests.</p><Link href="/auth?next=%2Forganizer" className="button button-primary">Sign in</Link></div></main>;
  if (user?.role !== "ORGANIZER") return <main className="page-shell"><div className="empty-state"><strong>Organizer access needed</strong><p>Register with the organizer option to create events and scan tickets.</p><Link href="/auth?next=%2Forganizer" className="button button-outline">Switch account</Link></div></main>;
  return <main className="page-shell"><div className="section-head"><div><span className="section-kicker">FOR THE PEOPLE WHO MAKE IT HAPPEN</span><h1 className="page-title">Organizer dashboard<span className="heading-dot">.</span></h1><p>Bring people together, from first ticket to final check-in.</p></div></div>{error && <p className="form-error dashboard-message" role="alert">{error}</p>}{notice && <p className="success-note dashboard-message" role="status"><CircleCheck size={17}/>{notice}</p>}
    <div className="dashboard-grid"><section className="seat-panel"><div className="panel-head"><div><h2>Create an event</h2><p>Set the details and we’ll create your seat map.</p></div></div><form className="auth-form dashboard-form" onSubmit={createEvent}><label>Event title<input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} placeholder="Give your event a name"/></label><div className="form-columns"><label>Venue<input value={venue} onChange={(e) => setVenue(e.target.value)} required maxLength={200} placeholder="Venue name"/></label><label>City<input value={city} onChange={(e) => setCity(e.target.value)} required maxLength={100} placeholder="City"/></label></div><label>Date and time <small>Shown in your local time</small><input type="datetime-local" min={minimumDate || undefined} value={date} onChange={(e) => setDate(e.target.value)} required/></label><div className="form-columns"><label>Base price (₹)<input type="number" min="1" step="1" value={price} onChange={(e) => setPrice(e.target.value)} required/></label><label>Rows<input type="number" min="1" step="1" value={rows} onChange={(e) => setRows(e.target.value)} required/></label><label>Seats per row<input type="number" min="1" step="1" value={columns} onChange={(e) => setColumns(e.target.value)} required/></label></div><p className="summary-footnote">{Number(rows) * Number(columns) || 0} seats · maximum 2,000</p><button className="button button-primary" disabled={busy}>{busy ? "Creating..." : "Create event"}</button></form></section>
    <section className="seat-panel"><div className="panel-head"><div><h2>Door check-in</h2><p>Camera scans check in automatically. For an uploaded image or pasted token, select Check in guest.</p></div><ScanLine size={20} color="#c5a8ff"/></div><video ref={video} className={`camera-preview ${camera ? "active" : ""}`} muted playsInline/><button type="button" className="button button-outline full-width camera-button" onClick={() => void startCamera()}><Camera size={16}/>{camera ? "Stop camera" : "Scan with camera"}</button><form onSubmit={checkIn} className="auth-form dashboard-form"><label>Upload QR image<input type="file" accept="image/*" onChange={(e) => { void readQrImage(e.target.files?.[0]); e.target.value = ""; }}/></label><label>QR token<input value={qr} onChange={(e) => setQr(e.target.value)} placeholder="Scan, upload, or paste the ticket QR token" required/></label><button className="button button-primary" disabled={busy || !qr}>{busy ? "Checking..." : "Check in guest"}</button></form></section></div>
    <section className="organizer-events"><div className="panel-head"><div><h2>Your events</h2><p>A live view of seats and ticket revenue.</p></div><button className="button button-outline button-small" onClick={() => void refresh().catch((err) => setError(err instanceof Error ? err.message : "Could not refresh."))}>Refresh</button></div>{events.length === 0 ? <div className="empty-state compact-empty"><strong>No upcoming events yet.</strong><p>When you create one, its numbers will appear here.</p></div> : <div className="analytics-grid">{events.map(({ event, available, locked, sold, revenueInr }) => <article className="analytics-card" key={event.id}><div className="card-heading"><h3>{event.title}</h3><span className="demand-badge">{event.currentMultiplier > 1 ? "+15% surge" : "Normal pricing"}</span></div><p className="card-meta">{event.venue}, {event.city}</p><div className="metric-grid"><div><span>Revenue</span><strong>₹{revenueInr.toLocaleString("en-IN")}</strong></div><div><span>Sold</span><strong>{sold}</strong></div><div><span>Held</span><strong>{locked}</strong></div><div><span>Available</span><strong>{available}</strong></div></div><Link href={`/events/${event.id}`} className="text-link">Open seat map</Link></article>)}</div>}</section>
  </main>;
}
