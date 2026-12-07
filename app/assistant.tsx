"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type FormEvent } from "react";
import { conciergeResponseSchema } from "@ticketplus/contracts";
import { MessageCircle, Sparkles, X } from "lucide-react";
import { apiRequest } from "@/src/api";
import { useAuthStore } from "@/src/auth-store";

export function Assistant() {
  const pathname = usePathname(), token = useAuthStore((state) => state.token);
  const [open, setOpen] = useState(false), [message, setMessage] = useState(""), [answer, setAnswer] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!token || !message.trim()) return; setBusy(true); setError(""); setAnswer("");
    const eventId = pathname.match(/^\/events\/([a-f\d]{24})$/i)?.[1];
    try { const result = conciergeResponseSchema.parse(await apiRequest("/api/ai/concierge", { method: "POST", token, body: { message: eventId ? `Event ID: ${eventId}\nRequest: ${message}` : message } })); setAnswer(result.message); }
    catch (err) { setError(err instanceof Error ? err.message : "The assistant is unavailable. Please contact support."); } finally { setBusy(false); }
  }
  const roomCode = answer.match(/SPLIT-[A-Z0-9]{4,}/)?.[0];
  return <div className="concierge-wrap">{open && <section className="concierge-panel" aria-label="TicketPlus assistant"><div className="concierge-head"><span className="benefit-icon"><Sparkles size={18}/></span><div><strong>TicketPlus assistant</strong><small>Ask about events, tickets, or using the app</small></div><button className="icon-button" onClick={() => setOpen(false)} aria-label="Close assistant"><X size={18}/></button></div><div className="concierge-content"><p>Ask a question about TicketPlus. For help with a specific event, open its seat map first.</p>{!token && <p>Sign in or continue as a guest to ask a question. <Link href="/auth" className="text-link">Sign in</Link></p>}{answer && <div className="ai-answer"><p>{answer}</p>{roomCode && <Link className="text-link" href={`/split/${roomCode}`}>Open split-pay room</Link>}</div>}{error && <p className="form-error" role="alert">{error}</p>}<p><Link href="/support" className="text-link">Contact support</Link></p></div><form onSubmit={ask} className="concierge-form"><input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Ask about TicketPlus..." maxLength={3800} aria-label="Ask about TicketPlus"/><button className="button button-primary" disabled={!token || !message.trim() || busy}>{busy ? "Thinking..." : "Ask"}</button></form></section>}<button className="concierge-trigger" onClick={() => setOpen(!open)} aria-expanded={open}><MessageCircle size={18}/> Ask TicketPlus</button></div>;
}
