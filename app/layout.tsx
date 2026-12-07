import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "./navbar";
import { Assistant } from "./assistant";

export const metadata: Metadata = { title: "TicketPlus — make memories together", description: "Discover events, pick your seats, and split the moment with friends." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><Navbar />{children}<Assistant /></body></html>;
}
