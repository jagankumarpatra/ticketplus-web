"use client";
import { useState, type FormEvent } from "react";
import { Mail, MessageCircle } from "lucide-react";

export default function SupportPage() {
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [subject, setSubject] = useState(""), [message, setMessage] = useState("");
  function openEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = `Name: ${name}\nReply email: ${email}\n\n${message}`;
    window.location.href = `mailto:patrajagankumarpatra2002@gmail.com?subject=${encodeURIComponent(`[TicketPlus support] ${subject}`)}&body=${encodeURIComponent(body)}`;
  }
  return <main className="page-shell"><div className="section-head"><div><span className="section-kicker">WE'RE HERE TO HELP</span><h1 className="page-title">Contact support<span className="heading-dot">.</span></h1><p>Questions about an event, booking, or ticket? Tell us what happened.</p></div></div><div className="dashboard-grid"><section className="seat-panel"><div className="panel-head"><div><h2>Send us a message</h2><p>This opens your email app. Please send the prepared email to reach us.</p></div><MessageCircle size={20}/></div><form className="auth-form dashboard-form" onSubmit={openEmail}><label>Your name<input value={name} onChange={(event) => setName(event.target.value)} required maxLength={100}/></label><label>Reply email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254}/></label><label>Subject<input value={subject} onChange={(event) => setSubject(event.target.value)} required maxLength={150}/></label><label>How can we help?<textarea value={message} onChange={(event) => setMessage(event.target.value)} required maxLength={4000} rows={6}/></label><button className="button button-primary"><Mail size={17}/> Open email to support</button></form></section><aside className="summary-panel"><h2>Email support</h2><p className="summary-note">You can also write to us directly:</p><a className="text-link" href="mailto:patrajagankumarpatra2002@gmail.com">patrajagankumarpatra2002@gmail.com</a><p className="summary-note">Never include passwords, payment card details, or one-time codes in your message.</p></aside></div></main>;
}
