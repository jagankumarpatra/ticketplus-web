"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { bookingListResponseSchema, bookingSchema } from "@ticketplus/contracts";
import { z } from "zod";
import { QRCodeSVG } from "qrcode.react";
import { Ticket, ReceiptText } from "lucide-react";
import { apiRequest, getEvents, type TicketEvent } from "@/src/api";
import { useAuthStore } from "@/src/auth-store";

const walletSchema = bookingListResponseSchema.extend({
  bookings: z.array(bookingSchema.extend({ status: z.enum(["CONFIRMED", "CANCELLED"]).default("CONFIRMED"), refundAmountPaise: z.number().int().nonnegative().nullable().optional() })),
  refunds: z.array(bookingListResponseSchema.shape.refunds.element.extend({ refundAmountPaise: z.number().int().nonnegative().optional() })),
});
type Wallet = z.infer<typeof walletSchema>;
const rupees = (paise: number) => (paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 });
export default function TicketsPage() {
  const token = useAuthStore((state) => state.token), hydrated = useAuthStore((state) => state.hydrated), user = useAuthStore((state) => state.user);
  const [wallet, setWallet] = useState<Wallet | null>(null), [events, setEvents] = useState<TicketEvent[]>([]), [tab, setTab] = useState<"upcoming" | "past">("upcoming"), [error, setError] = useState(""), [notice, setNotice] = useState(""), [loading, setLoading] = useState(true), [cancelling, setCancelling] = useState("");
  const refresh = useCallback(async () => { if (!token) return; const [bookings, list] = await Promise.all([apiRequest("/api/bookings/me", { token }), getEvents()]); setWallet(walletSchema.parse(bookings)); setEvents(list.events); }, [token]);
  useEffect(() => { if (!hydrated) return; if (!token) { setLoading(false); return; } let active = true; void refresh().catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not load tickets."); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [token, hydrated, refresh]);
  async function cancelTicket(id: string) {
    if (!token || !window.confirm("Cancel this booking? Before the event date the refund is 100%; on the event date it is 10%. Dates use India time. The refund is processed separately.")) return;
    setCancelling(id); setError(""); setNotice("");
    try { const data = z.object({ refundAmountPaise: z.number().int().nonnegative() }).parse(await apiRequest(`/api/bookings/${id}/cancel`, { method: "POST", token, body: {} })); setNotice(`Booking cancelled. Refund of ₹${rupees(data.refundAmountPaise)} is pending.`); await refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not cancel this booking."); } finally { setCancelling(""); }
  }
  const upcoming = wallet?.bookings.filter((booking) => booking.status !== "CANCELLED" && events.some((event) => event.id === booking.eventId)) ?? [];
  const past = wallet?.bookings.filter((booking) => booking.status === "CANCELLED" || !events.some((event) => event.id === booking.eventId)) ?? [];
  if (!hydrated) return <main className="page-shell"><div className="empty-state">Opening your tickets...</div></main>;
  if (!token) return <main className="page-shell"><div className="empty-state"><span className="empty-icon"><Ticket size={24}/></span><strong>Your tickets live here</strong><p>Sign in to see your tickets and refund history.</p><Link href="/auth?next=%2Fmy-tickets" className="button button-primary">Sign in</Link></div></main>;
  if (user?.role === "ORGANIZER") return <main className="page-shell"><div className="empty-state"><strong>Organizer account</strong><p>Organizer accounts manage events. Use an attendee account to buy tickets.</p><Link href="/organizer" className="button button-outline">Go to dashboard</Link></div></main>;
  return <main className="page-shell"><div className="section-head"><div><span className="section-kicker">YOUR NEXT GREAT NIGHT</span><h1 className="page-title">My tickets<span className="heading-dot">.</span></h1><p>All the moments you’ve got lined up.</p></div></div><div className="wallet-tabs"><button className={tab === "upcoming" ? "selected" : ""} onClick={() => setTab("upcoming")}>Upcoming</button><button className={tab === "past" ? "selected" : ""} onClick={() => setTab("past")}>Past & refunds</button></div>
    {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="success-note" role="status">{notice}</p>}
    {loading ? <div className="empty-state"><span className="loader"/>Loading tickets...</div> : <><div className="ticket-grid">{(tab === "upcoming" ? upcoming : past).map((booking) => { const event = events.find((item) => item.id === booking.eventId); return <article className="wallet-card" key={booking.id}><div className="wallet-card-head"><div><span className="section-kicker">TICKET</span><h2>{event?.title ?? "Event ticket"}</h2><p>{event ? `${event.venue}, ${event.city}` : "Event no longer listed"}</p></div><span className="ticket-status">{booking.status === "CANCELLED" ? "Cancelled" : booking.checkedIn ? "Checked in" : "Confirmed"}</span></div><div className="wallet-detail"><div><span>Seats</span><strong>{booking.seatLabels.join(", ")}</strong></div><div><span>Total paid</span><strong>₹{booking.totalAmountInr.toLocaleString("en-IN")}</strong></div></div>{booking.status !== "CANCELLED" && <div className="qr-wrap"><QRCodeSVG value={booking.qrToken} size={220} bgColor="#ffffff" fgColor="#111111" marginSize={4}/><p>Present this code at the venue</p></div>}{booking.status === "CANCELLED" && booking.refundAmountPaise != null && <p className="summary-note">Refund requested: ₹{rupees(booking.refundAmountPaise)}. Check refund history for status.</p>}{booking.status !== "CANCELLED" && !booking.checkedIn && <button className="button button-outline full-width" disabled={!!cancelling} onClick={() => void cancelTicket(booking.id)}>{cancelling === booking.id ? "Cancelling..." : "Cancel booking"}</button>}<div className="ticket-receipt">Receipt <span>{booking.id}</span></div></article>; })}</div>
    {tab === "past" && wallet && wallet.refunds.length > 0 && <div className="refund-list"><h2>Refund history</h2>{wallet.refunds.map((refund) => <div className="participant" key={refund.paymentId}><span className="participant-icon"><ReceiptText size={17}/></span><span className="participant-name"><strong>₹{rupees(refund.refundAmountPaise ?? refund.amountInr * 100)}</strong><small>{refund.paymentId}</small></span><span className="participant-amount">{refund.status.replaceAll("_", " ")}</span></div>)}</div>}
    {((tab === "upcoming" && upcoming.length === 0) || (tab === "past" && past.length === 0 && !wallet?.refunds.length)) && <div className="empty-state"><span className="empty-icon"><Ticket size={24}/></span><strong>{tab === "upcoming" ? "No upcoming tickets yet." : "Nothing here yet."}</strong><p>{tab === "upcoming" ? "Find an event and make a plan with your people." : "Past tickets and refunds will show up here."}</p>{tab === "upcoming" && <Link href="/" className="button button-outline">Explore events</Link>}</div>}</>}
  </main>;
}
