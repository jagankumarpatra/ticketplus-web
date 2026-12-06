"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { bookingListResponseSchema } from "@ticketplus/contracts";
import type { z } from "zod";
import { QRCodeSVG } from "qrcode.react";
import { Ticket, ReceiptText } from "lucide-react";
import { apiRequest, getEvents, type TicketEvent } from "@/src/api";
import { useAuthStore } from "@/src/auth-store";

type Wallet = z.infer<typeof bookingListResponseSchema>;
export default function TicketsPage() {
  const token = useAuthStore((state) => state.token);
  const [wallet, setWallet] = useState<Wallet | null>(null), [events, setEvents] = useState<TicketEvent[]>([]), [tab, setTab] = useState<"upcoming" | "past">("upcoming"), [error, setError] = useState(""), [loading, setLoading] = useState(true);
  useEffect(() => { if (!token) { setLoading(false); return; } let active = true; void Promise.all([apiRequest("/api/bookings/me", { token }), getEvents()]).then(([bookings, list]) => { if (active) { setWallet(bookingListResponseSchema.parse(bookings)); setEvents(list.events); } }).catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not load tickets."); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [token]);
  const upcoming = wallet?.bookings.filter((booking) => events.some((event) => event.id === booking.eventId)) ?? [];
  const past = wallet?.bookings.filter((booking) => !events.some((event) => event.id === booking.eventId)) ?? [];
  if (!token) return <main className="page-shell"><div className="empty-state"><span className="empty-icon"><Ticket size={24}/></span><strong>Your tickets live here</strong><p>Sign in to see your tickets and refund history.</p><Link href="/auth?next=%2Fmy-tickets" className="button button-primary">Sign in</Link></div></main>;
  return <main className="page-shell"><div className="section-head"><div><span className="section-kicker">YOUR NEXT GREAT NIGHT</span><h1 className="page-title">My tickets<span className="heading-dot">.</span></h1><p>All the moments you’ve got lined up.</p></div></div><div className="wallet-tabs"><button className={tab === "upcoming" ? "selected" : ""} onClick={() => setTab("upcoming")}>Upcoming</button><button className={tab === "past" ? "selected" : ""} onClick={() => setTab("past")}>Past & refunds</button></div>
    {loading ? <div className="empty-state"><span className="loader"/>Loading tickets...</div> : error ? <div className="empty-state"><strong>Couldn’t load your tickets</strong><p>{error}</p></div> : <><div className="ticket-grid">{(tab === "upcoming" ? upcoming : past).map((booking) => { const event = events.find((item) => item.id === booking.eventId); return <article className="wallet-card" key={booking.id}><div className="wallet-card-head"><div><span className="section-kicker">CONFIRMED TICKET</span><h2>{event?.title ?? "Event ticket"}</h2><p>{event ? `${event.venue}, ${event.city}` : "Past event"}</p></div><span className="ticket-status">{booking.checkedIn ? "Checked in" : "Confirmed"}</span></div><div className="wallet-detail"><div><span>Seats</span><strong>{booking.seatLabels.join(", ")}</strong></div><div><span>Total paid</span><strong>₹{booking.totalAmountInr.toLocaleString("en-IN")}</strong></div></div><div className="qr-wrap"><QRCodeSVG value={booking.qrToken} size={166} bgColor="#ffffff" fgColor="#111111" marginSize={2}/><p>Present this code at the venue</p></div><div className="ticket-receipt">Receipt <span>{booking.id}</span></div></article>; })}</div>
    {tab === "past" && wallet && wallet.refunds.length > 0 && <div className="refund-list"><h2>Refund history</h2>{wallet.refunds.map((refund) => <div className="participant" key={refund.paymentId}><span className="participant-icon"><ReceiptText size={17}/></span><span className="participant-name"><strong>₹{refund.amountInr.toLocaleString("en-IN")}</strong><small>{refund.paymentId}</small></span><span className="participant-amount">{refund.status.replaceAll("_", " ")}</span></div>)}</div>}
    {((tab === "upcoming" && upcoming.length === 0) || (tab === "past" && past.length === 0 && !wallet?.refunds.length)) && <div className="empty-state"><span className="empty-icon"><Ticket size={24}/></span><strong>{tab === "upcoming" ? "No upcoming tickets yet." : "Nothing here yet."}</strong><p>{tab === "upcoming" ? "Find an event and make a plan with your people." : "Past tickets and refunds will show up here."}</p>{tab === "upcoming" && <Link href="/" className="button button-outline">Explore events</Link>}</div>}</>}
  </main>;
}
