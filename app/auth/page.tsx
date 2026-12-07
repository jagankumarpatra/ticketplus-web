"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, Sparkles, Users } from "lucide-react";
import { authenticate } from "@/src/api";
import { useAuthStore } from "@/src/auth-store";

export default function AuthPage() {
  const router = useRouter(), setSession = useAuthStore((state) => state.setSession);
  const user = useAuthStore((state) => state.user), hydrated = useAuthStore((state) => state.hydrated);
  const [mode, setMode] = useState<"login" | "register">("login"), [name, setName] = useState(""), [email, setEmail] = useState(""), [password, setPassword] = useState(""), [organizer, setOrganizer] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function submit(kind: "login" | "register" | "guest") {
    setBusy(true); setError("");
    try { const data = await authenticate(kind, kind === "guest" ? {} : kind === "register" ? { name, email, password, role: organizer ? "ORGANIZER" : "USER" } : { email, password }); setSession(data.token, data.user); const next = new URLSearchParams(window.location.search).get("next"); router.replace(data.user.role === "ORGANIZER" ? "/organizer" : next?.startsWith("/") && !next.startsWith("//") && !next.startsWith("/organizer") ? next : "/"); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not sign in."); } finally { setBusy(false); }
  }
  useEffect(() => { if (hydrated && user) { const next = new URLSearchParams(window.location.search).get("next"); router.replace(user.role === "ORGANIZER" ? "/organizer" : next?.startsWith("/") && !next.startsWith("//") && !next.startsWith("/organizer") ? next : "/"); } }, [hydrated, user, router]);
  if (!hydrated || user) return <main className="page-shell"><div className="empty-state">Opening your account...</div></main>;
  function handleSubmit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); void submit(mode); }
  return <main className="auth-shell"><div className="auth-card"><Link href="/" className="back-link"><ArrowLeft size={16}/> Back to events</Link><div className="auth-icon"><Sparkles size={21}/></div><span className="section-kicker">YOUR NEXT GREAT NIGHT</span><h1>{mode === "login" ? "Welcome back." : "Let’s get you in."}</h1><p className="auth-intro">{mode === "login" ? "Sign in to pick up where you left off." : "Create an account and make plans worth sharing."}</p>
    <div className="auth-tabs" role="tablist" aria-label="Account access"><button role="tab" aria-selected={mode === "login"} className={mode === "login" ? "selected" : ""} onClick={() => { setMode("login"); setError(""); }}>Sign in</button><button role="tab" aria-selected={mode === "register"} className={mode === "register" ? "selected" : ""} onClick={() => { setMode("register"); setError(""); }}>Create account</button></div>
    <form onSubmit={handleSubmit} className="auth-form">{mode === "register" && <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" autoComplete="name" required maxLength={100}/></label>}
      <label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required/></label>
      <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === "register" ? "At least 8 characters" : "Your password"} autoComplete={mode === "register" ? "new-password" : "current-password"} required minLength={mode === "register" ? 8 : 1} maxLength={128}/></label>
      {mode === "register" && <label className="checkbox-label"><input type="checkbox" checked={organizer} onChange={(event) => setOrganizer(event.target.checked)}/> I’m an event organizer</label>}
      {error && <p className="form-error" role="alert">{error}</p>}<button className="button button-primary auth-submit" disabled={busy}>{busy ? "Just a moment..." : mode === "login" ? "Sign in" : "Create account"}</button></form>
    <div className="divider"><span/>or<span/></div><button className="button button-guest" disabled={busy} onClick={() => void submit("guest")}><Users size={18}/> Continue as a demo guest</button><p className="guest-note">Guest accounts expire after 24 hours and use test payments.</p>
  </div></main>;
}
