"use client";
import Link from "next/link";
import { Ticket, LayoutDashboard, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/src/auth-store";

export function Navbar() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const user = useAuthStore((state) => state.user), signOut = useAuthStore((state) => state.signOut);
  useEffect(() => { void Promise.resolve(useAuthStore.persist.rehydrate()).finally(() => useAuthStore.getState().markHydrated()); setMounted(true); const sync = (event: StorageEvent) => { if (event.key === "ticketplus-session") void useAuthStore.persist.rehydrate(); }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, []);
  return <header className="topbar"><div className="nav-inner">
    <Link href="/" className="brand" aria-label="TicketPlus home"><span className="brand-mark"><Ticket size={19} strokeWidth={2.5}/></span><span>ticket<span className="brand-plus">plus</span><span className="brand-dot">.</span></span></Link>
    <nav className="nav-links" aria-label="Main navigation"><Link href="/" className="nav-active">Discover</Link>{user?.role !== "ORGANIZER" && <Link href="/my-tickets">My tickets</Link>}{(!user || user.role === "ORGANIZER") && <Link href="/organizer">For organizers</Link>}<Link href="/support">Support</Link></nav>
    <div className="nav-actions">{mounted && user ? <><span className="user-badge"><span className="avatar">{user.name.charAt(0).toUpperCase()}</span><span className="user-label">{user.isGuest ? "Guest" : user.name} · {user.role === "ORGANIZER" ? "Organizer" : "Attendee"}</span></span><button className="icon-button" onClick={() => { signOut(); router.replace("/"); router.refresh(); }} title="Sign out" aria-label="Sign out"><LogOut size={17}/></button></> : <Link href="/auth" className="button button-small button-outline">Sign in</Link>}{(!user || user.role === "ORGANIZER") && <Link href="/organizer" className="mobile-organizer" aria-label="Organizer dashboard"><LayoutDashboard size={19}/></Link>}</div>
  </div></header>;
}
