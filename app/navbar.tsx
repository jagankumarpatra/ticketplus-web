"use client";
import Link from "next/link";
import { Ticket, LayoutDashboard, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuthStore } from "@/src/auth-store";

export function Navbar() {
  const [mounted, setMounted] = useState(false);
  const user = useAuthStore((state) => state.user), signOut = useAuthStore((state) => state.signOut);
  useEffect(() => { void useAuthStore.persist.rehydrate(); setMounted(true); }, []);
  return <header className="topbar"><div className="nav-inner">
    <Link href="/" className="brand" aria-label="TicketPlus home"><span className="brand-mark"><Ticket size={19} strokeWidth={2.5}/></span><span>ticket<span className="brand-plus">plus</span><span className="brand-dot">.</span></span></Link>
    <nav className="nav-links" aria-label="Main navigation"><Link href="/" className="nav-active">Discover</Link><Link href="/my-tickets">My tickets</Link><Link href="/organizer">For organizers</Link></nav>
    <div className="nav-actions">{mounted && user ? <><span className="user-badge"><span className="avatar">{user.name.charAt(0).toUpperCase()}</span><span className="user-label">{user.isGuest ? "Guest" : user.name}</span></span><button className="icon-button" onClick={signOut} title="Sign out" aria-label="Sign out"><LogOut size={17}/></button></> : <Link href="/auth" className="button button-small button-outline">Sign in</Link>}<Link href="/organizer" className="mobile-organizer" aria-label="Organizer dashboard"><LayoutDashboard size={19}/></Link></div>
  </div></header>;
}
