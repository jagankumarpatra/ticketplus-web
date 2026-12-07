"use client";
import Link from "next/link";
import { CalendarDays, MapPin, Music2, Sparkles, Ticket, Users, Zap } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import { getEvents, realtimeBase, type TicketEvent } from "@/src/api";
import { useAuthStore } from "@/src/auth-store";
import { discoverEvents, type DateFilter } from "@/src/discovery";

const posters = ["poster-violet", "poster-pink", "poster-blue", "poster-orange", "poster-green", "poster-red"];
function formatDate(value: string) { return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(value)); }
function EventCard({ event, index }: { event: TicketEvent; index: number }) {
  const sold = Math.max(0, event.totalSeats - event.availableSeats);
  const percentage = Math.min(100, Math.round((sold / event.totalSeats) * 100));
  return <Link href={`/events/${event.id}`} className="event-card"><div className={`poster ${posters[index % posters.length]}`}>
    <div className="poster-glow"/><div className="poster-orbit orbit-one"/><div className="poster-orbit orbit-two"/>
    <div className="poster-top"><span className="poster-tag">LIVE EXPERIENCE</span><span className="poster-mark"><Music2 size={15}/></span></div>
    <div className="poster-content"><span className="poster-eyebrow">MAKE IT A NIGHT</span><strong>{event.title}</strong><span>{event.city}</span></div>
  </div><div className="card-body"><div className="card-heading"><h3>{event.title}</h3>{event.currentMultiplier > 1 && <span className="surge-pill"><Zap size={12}/> +15%</span>}</div>
    <p className="card-meta"><CalendarDays size={15}/>{formatDate(event.eventDate)}</p><p className="card-meta"><MapPin size={15}/>{event.venue}, {event.city}</p>
    <div className="card-bottom"><div><span className="price-label">Starting at</span><div className="price">₹{event.basePriceInr.toLocaleString("en-IN")} <span>onwards</span></div></div><span className="availability">{event.availableSeats} left</span></div>
    <div className="progress-track" role="progressbar" aria-label="Seats booked" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage}><span style={{ width: `${percentage}%` }}/></div>
  </div></Link>;
}
export function Lobby() {
  const token = useAuthStore((state) => state.token);
  const [events, setEvents] = useState<TicketEvent[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [query, setQuery] = useState(""), [city, setCity] = useState(""), [date, setDate] = useState<DateFilter>("all"), [now, setNow] = useState(0);
  const refresh = useCallback(async () => { try { const data = await getEvents(); setEvents(data.events); setError(""); } catch (err) { setError(err instanceof Error ? err.message : "Unable to load events."); } finally { setLoading(false); } }, []);
  useEffect(() => { setNow(Date.now()); void refresh(); }, [refresh]);
  const cities = useMemo(() => [...new Set(events.map((event) => event.city))].sort((a, b) => a.localeCompare(b)), [events]);
  const visible = useMemo(() => now ? discoverEvents(events, { query, city, date, now: new Date(now) }) : [], [events, query, city, date, now]);
  const eventIds = useMemo(() => events.map((event) => event.id).sort().join(","), [events]);
  useEffect(() => {
    if (!token || !eventIds) return;
    const socket = io(realtimeBase, { auth: { token }, autoConnect: false });
    socket.on("connect", () => { for (const eventId of eventIds.split(",")) socket.emit("join:event", { eventId }); void refresh(); });
    socket.on("seats:updated", () => { void refresh(); });
    socket.on("event:surge", (payload: { eventId: string; multiplier: number }) => setEvents((current) => current.map((event) => event.id === payload.eventId ? { ...event, currentMultiplier: payload.multiplier } : event)));
    socket.connect(); return () => { socket.disconnect(); };
  }, [token, eventIds, refresh]);
  const surge = events.some((event) => event.currentMultiplier > 1);
  return <main><section className="hero-wrap"><div className="hero"><div className="hero-copy"><div className="hero-kicker"><span className="live-dot"/> YOUR NEXT GREAT STORY STARTS HERE</div>
    <h1>Good times are<br/><span>better together.</span></h1><p>Find your next favorite event, grab your seats, and split the bill with your people. More memories, less chasing payments.</p>
    <div className="hero-buttons"><a className="button button-primary" href="#events">Explore events</a><Link className="button button-ghost" href="/organizer">Host an event</Link></div>
    <div className="hero-proof"><div className="avatar-stack"><span>J</span><span>M</span><span>A</span></div><span>Make plans. <strong>Make memories.</strong></span></div></div>
    <div className="hero-art" aria-hidden="true"><div className="art-ring ring-one"/><div className="art-ring ring-two"/><div className="art-ticket"><div className="art-ticket-top"><span>TICKETPLUS PRESENTS</span><Sparkles size={17}/></div><div className="art-ticket-content"><span>YOUR NEXT</span><b>GREAT<br/>NIGHT<span>.</span></b><p>THE BEST SEAT IS TOGETHER</p></div><div className="ticket-perf"/><div className="art-ticket-bottom"><span>ADMIT YOUR PEOPLE</span><Ticket size={20}/></div></div><div className="floating-note"><span className="floating-icon"><Users size={16}/></span><span>Better together<br/><b>Split with friends</b></span></div><div className="art-spark spark-one">✳</div><div className="art-spark spark-two">✦</div></div>
  </div></section><section className="benefits"><div><span className="benefit-icon"><Ticket size={18}/></span><span><strong>Seats you can count on</strong><small>Real-time seat locking</small></span></div><div><span className="benefit-icon"><Users size={18}/></span><span><strong>Split without the hassle</strong><small>Everyone pays their share</small></span></div><div><span className="benefit-icon"><Zap size={18}/></span><span><strong>Fair prices, always</strong><small>Your hold locks in the price</small></span></div></section>
  <section id="events" className="events-section"><div className="section-head"><div><span className="section-kicker">FIND YOUR NEXT PLAN</span><h2>Out there, together<span className="heading-dot">.</span></h2><p>Great experiences are waiting. Find one worth sharing.</p></div><span className={`demand-badge ${surge ? "demand-surge" : ""}`}><span className="live-dot"/>{surge ? "+15% surge active" : "Normal pricing"}</span></div>
    <div className="discovery-filters"><label>Search events<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Event, venue or city"/></label><label>City<select value={city} onChange={(event) => setCity(event.target.value)}><option value="">All cities</option>{cities.map((item) => <option key={item} value={item}>{item}</option>)}</select></label><label>When<select value={date} onChange={(event) => setDate(event.target.value as DateFilter)}><option value="all">Any upcoming date</option><option value="tomorrow">Tomorrow</option><option value="week">Next 7 days</option><option value="month">Next 30 days</option></select></label></div>{loading ? <div className="empty-state"><span className="loader"/>Finding events for you...</div> : error ? <div className="empty-state"><strong>We’re getting things ready.</strong><p>{error}</p><button className="button button-outline" onClick={() => { setLoading(true); void refresh(); }}>Try again</button></div> : events.length === 0 ? <div className="empty-state"><span className="empty-icon"><CalendarDays size={24}/></span><strong>No events just yet.</strong><p>Check back soon, or create an event and bring everyone together.</p><Link href="/organizer" className="button button-outline">Create an event</Link></div> : visible.length === 0 ? <div className="empty-state"><strong>No matching events.</strong><p>Try a different search, city, or date.</p><button className="button button-outline" onClick={() => { setQuery(""); setCity(""); setDate("all"); }}>Clear filters</button></div> : <div className="event-grid">{visible.map((event, index) => <EventCard key={event.id} event={event} index={index}/>)}</div>}
  </section><footer className="footer"><span>ticket<span>plus</span><b>.</b></span><p>Made for the moments you share.</p><small>© {new Date().getFullYear()} TicketPlus</small></footer></main>;
}
