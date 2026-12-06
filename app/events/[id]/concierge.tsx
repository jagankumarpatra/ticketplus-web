"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { conciergeResponseSchema } from "@ticketplus/contracts";
import { MessageCircle, Sparkles, X } from "lucide-react";
import { apiRequest } from "@/src/api";

export function Concierge({ eventId, token }: { eventId: string; token: string | null }) {
  const [open, setOpen] = useState(false), [message, setMessage] = useState(""), [answer, setAnswer] = useState(""), [tools, setTools] = useState<string[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!token) return; setBusy(true); setError("");
    try { const result = conciergeResponseSchema.parse(await apiRequest("/api/ai/concierge", { method: "POST", token, body: { message: `Event ID: ${eventId}\nRequest: ${message}` } })); setAnswer(result.message); setTools(result.toolsUsed); }
    catch (err) { setError(err instanceof Error ? err.message : "Assistant unavailable. Try selecting seats manually."); } finally { setBusy(false); }
  }
  const roomCode = answer.match(/SPLIT-[A-Z0-9]{4,}/)?.[0];
  return <div className="concierge-wrap">{open && <section className="concierge-panel" aria-label="AI concierge"><div className="concierge-head"><span className="benefit-icon"><Sparkles size={18}/></span><div><strong>Ask TicketPlus AI</strong><small>Find seats that fit your plan</small></div><button className="icon-button" onClick={() => setOpen(false)} aria-label="Close assistant"><X size={18}/></button></div><div className="concierge-content"><p>Try “Find three adjacent seats under ₹1,500” or ask to create a split-pay hold.</p>{!token && <p className="form-error">Sign in to use the assistant.</p>}{answer && <div className="ai-answer"><p>{answer}</p>{roomCode && <Link className="text-link" href={`/split/${roomCode}`}>Open split-pay room</Link>}{tools.length > 0 && <div className="tool-tags">{tools.map((tool, index) => <span key={`${tool}-${index}`}>{tool.replaceAll("_", " ")}</span>)}</div>}</div>}{error && <p className="form-error" role="alert">{error}</p>}</div><form onSubmit={ask} className="concierge-form"><input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Ask about seats..." maxLength={3800} aria-label="Ask about seats"/><button className="button button-primary" disabled={!token || !message.trim() || busy}>{busy ? "Thinking..." : "Ask"}</button></form></section>}<button className="concierge-trigger" onClick={() => setOpen(!open)} aria-expanded={open}><MessageCircle size={18}/> Ask AI to pick & hold</button></div>;
}
