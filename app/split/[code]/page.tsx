"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CheckCircle2, Clock3, Copy, MessageCircle, Users } from "lucide-react";
import { objectIdSchema, splitRoomResponseSchema } from "@ticketplus/contracts";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { z } from "zod";
import { apiRequest, realtimeBase } from "@/src/api";
import { useAuthStore } from "@/src/auth-store";
import { startPayment, verifyPayment, type CheckoutResult } from "@/src/payments";
import { createRealtimeSync } from "@/src/realtime-sync";

const roomSchema = splitRoomResponseSchema.extend({ id: objectIdSchema });
type Room = z.infer<typeof roomSchema>;
function countdown(ms: number) { const seconds = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`; }

export default function SplitPage() {
  const { code } = useParams<{ code: string }>(), router = useRouter();
  const token = useAuthStore((state) => state.token), user = useAuthStore((state) => state.user);
  const [room, setRoom] = useState<Room | null>(null), [offset, setOffset] = useState(0), [now, setNow] = useState(0);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [shares, setShares] = useState(1), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [pending, setPending] = useState<CheckoutResult | null>(null);
  const expiryChecked = useRef(false);
  const refresh = useCallback(async () => { if (!token) { setLoading(false); return; } const data = roomSchema.parse(await apiRequest(`/api/splits/${encodeURIComponent(code)}`, { token })); setRoom(data); setOffset(Date.parse(data.serverNow) - Date.now()); setError(""); }, [code, token]);
  useEffect(() => { let active = true; void refresh().catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not load this room."); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [refresh]);
  useEffect(() => { const tick = () => setNow(Date.now()); tick(); const timer = setInterval(tick, 1000); return () => clearInterval(timer); }, []);
  useEffect(() => { if (!token) return; const socket = createRealtimeSync({ url: realtimeBase, token, roomCode: code, resync: refresh, onError: () => {} }); for (const event of ["split:updated", "split:completed", "split:expired"]) socket.on(event, () => { void refresh().catch(() => {}); }); return () => { socket.disconnect(); }; }, [code, token, refresh]);
  useEffect(() => { if (!user) return; try { const raw = sessionStorage.getItem(`ticketplus-split-payment:${code}`); if (!raw) return; const saved = JSON.parse(raw) as { userId: string; result: CheckoutResult }; if (saved.userId === user.id && typeof saved.result?.razorpay_payment_id === "string" && typeof saved.result.razorpay_order_id === "string" && typeof saved.result.razorpay_signature === "string") setPending(saved.result); } catch { /* Ignore malformed local payment state. */ } }, [code, user]);
  const remaining = room ? Date.parse(room.expiresAt) - (now + offset) : 0;
  useEffect(() => { if (room?.status === "PENDING" && now && remaining <= 0 && !expiryChecked.current) { expiryChecked.current = true; void refresh().catch(() => {}); } }, [now, remaining, room?.status, refresh]);
  const isLeader = !!room && user?.id === room.leaderId;
  const alreadyPaid = !!room && !!user && room.participants.some((participant) => participant.userId === user.id);
  const eligible = useMemo(() => room?.slots.filter((slot) => !slot.paidBy && (isLeader || !slot.isLeaderSlot)).sort((a, b) => a.index - b.index) ?? [], [room, isLeader]);
  const chosen = eligible.slice(0, isLeader ? Math.min(shares, eligible.length) : 1), amount = chosen.reduce((sum, slot) => sum + slot.amountInr, 0);
  async function pay() {
    if (!token || !user || !room || (!pending && (!chosen.length || remaining <= 0))) return;
    setBusy(true); setError("");
    try { const result = pending ?? await startPayment({ purpose: "SPLIT_SHARE", targetId: room.id, slotIndexes: chosen.map((slot) => slot.index) }, token);
      setPending(result); sessionStorage.setItem(`ticketplus-split-payment:${code}`, JSON.stringify({ userId: user.id, result }));
      const outcome = await verifyPayment(result, token);
      sessionStorage.removeItem(`ticketplus-split-payment:${code}`); setPending(null);
      setNotice(outcome.status === "CAPTURED" ? "Your share is confirmed." : "This payment is pending refund because the room or slot was no longer available.");
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Payment could not be completed."); } finally { setBusy(false); }
  }
  if (!token) return <main className="page-shell"><div className="empty-state"><span className="empty-icon"><Users size={24}/></span><strong>Join your friends</strong><p>Sign in or continue as a guest to open this split-pay room.</p><button className="button button-primary" onClick={() => router.push(`/auth?next=${encodeURIComponent(`/split/${code}`)}`)}>Sign in to continue</button></div></main>;
  if (user?.role === "ORGANIZER") return <main className="page-shell"><div className="empty-state"><strong>Attendee account needed</strong><p>Organizer accounts manage events. Sign out and use an attendee account to join a split booking.</p><Link className="button button-outline" href="/organizer">Organizer dashboard</Link></div></main>;
  if (loading) return <main className="page-shell"><div className="empty-state"><span className="loader"/>Opening your room...</div></main>;
  if (!room) return <main className="page-shell"><div className="empty-state"><strong>Room unavailable</strong><p>{error || "We couldn’t find this split room."}</p><Link className="button button-outline" href="/">Back to events</Link></div></main>;
  return <main className="page-shell split-page"><div className="split-top"><div><span className="section-kicker">BETTER TOGETHER</span><h1>Split the moment<span className="heading-dot">.</span></h1><p>Everyone pays their share. Your seats are secured together.</p></div><span className="room-code">{room.roomCode}</span></div><div className="split-layout"><section className="seat-panel"><div className="split-status"><span className="benefit-icon"><Users size={20}/></span><div><h2>{room.status === "COMPLETED" ? "You’re all set!" : room.status === "EXPIRED" ? "This room has expired" : "Your group booking"}</h2><p>{room.status === "COMPLETED" ? "All shares are paid and tickets are ready." : room.status === "EXPIRED" ? "Seats have been released. Paid shares are being refunded." : "Share this room so everyone can pay their part."}</p></div></div>
    {room.status === "PENDING" && <div className="master-timer"><Clock3 size={18}/><span>TIME LEFT TO PAY</span><strong>{countdown(remaining)}</strong></div>}
    <div className="split-details"><div><span>Locked seats</span><strong>{room.seatLabels.join(", ")}</strong></div><div><span>Total amount</span><strong>₹{room.totalAmountInr.toLocaleString("en-IN")}</strong></div><div><span>Shares paid</span><strong>{room.slots.filter((slot) => slot.paidBy).length} / {room.totalShares}</strong></div></div>
    <h3 className="participants-title">Your group</h3><div className="participant-list">{room.slots.map((slot) => { const participant = room.participants.find((entry) => entry.slotIndexes.includes(slot.index)); return <div className="participant" key={slot.index}><span className="participant-icon">{slot.isLeaderSlot ? "L" : slot.index + 1}</span><span className="participant-name"><strong>{slot.isLeaderSlot ? "Leader’s share" : `Share ${slot.index + 1}`}</strong><small>{participant?.userName ?? (slot.isLeaderSlot ? "Reserved for the leader" : "Waiting for a friend")}</small></span><span className="participant-amount">₹{slot.amountInr.toLocaleString("en-IN")}<small className={participant?.status === "PAID" ? "paid" : ""}>{participant ? participant.status.replaceAll("_", " ") : "Pending"}</small></span></div>; })}</div>
    {room.status === "PENDING" && <div className="share-actions"><button className="button button-outline" onClick={() => { void navigator.clipboard.writeText(window.location.href).then(() => setNotice("Link copied."), () => setError("Could not copy the link.")); }}><Copy size={16}/> Copy link</button><button className="button button-outline" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Join my TicketPlus split-pay room: ${window.location.href}`)}`, "_blank", "noopener,noreferrer")}><MessageCircle size={16}/> Share on WhatsApp</button></div>}</section>
    <aside className="summary-panel"><span className="section-kicker">YOUR SHARE</span><h2>{pending ? "Confirm payment" : room.status === "COMPLETED" ? "Ready for the show" : "Let’s make it happen"}</h2>{pending ? <><p className="summary-note">Your payment was received. Confirm its status before making another payment.</p><button className="button button-primary full-width" disabled={busy} onClick={() => void pay()}>{busy ? "Checking payment..." : "Retry payment confirmation"}</button></> : room.status === "COMPLETED" ? <><p className="summary-note">Your tickets are available in your wallet.</p><Link href="/my-tickets" className="button button-primary full-width">View my tickets</Link></> : room.status === "EXPIRED" || remaining <= 0 ? <p className="summary-note">This hold has ended. Any captured shares will be refunded automatically.</p> : !isLeader && alreadyPaid ? <p className="summary-note">You’ve paid your share. We’ll confirm the tickets when everyone has paid.</p> : eligible.length === 0 ? <p className="summary-note">No unpaid shares are available for you.</p> : <>{isLeader && <label className="share-selector">Shares to pay<select value={Math.min(shares, eligible.length)} onChange={(event) => setShares(Number(event.target.value))}>{eligible.map((_, index) => <option key={index + 1} value={index + 1}>{index + 1} {index ? "shares" : "share"}</option>)}</select></label>}<p className="summary-note">{isLeader ? "You can cover your share and additional available shares." : "Pay one available share to join the booking."}</p><div className="summary-total"><span>Your total</span><strong>₹{amount.toLocaleString("en-IN")}</strong></div><button className="button button-primary full-width" disabled={busy} onClick={() => void pay()}>{busy ? "Opening checkout..." : `Pay ₹${amount.toLocaleString("en-IN")}`}</button></>}{error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="success-note" role="status"><CheckCircle2 size={17}/>{notice}</p>}</aside></div></main>;
}
