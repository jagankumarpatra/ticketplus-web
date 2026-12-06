"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

type User = { id: string; name: string; role: "USER" | "ORGANIZER"; isGuest: boolean };
type AuthStore = { token: string | null; user: User | null; setSession: (token: string, user: User) => void; signOut: () => void };
export const useAuthStore = create<AuthStore>()(persist((set) => ({
  token: null, user: null, setSession: (token, user) => set({ token, user }), signOut: () => set({ token: null, user: null }),
}), { name: "ticketplus-session", skipHydration: true }));
