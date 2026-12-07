"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

type User = { id: string; name: string; role: "USER" | "ORGANIZER"; isGuest: boolean };
type AuthStore = { token: string | null; user: User | null; hydrated: boolean; setSession: (token: string, user: User) => void; signOut: () => void; markHydrated: () => void };
export const useAuthStore = create<AuthStore>()(persist((set) => ({
  token: null, user: null, hydrated: false, setSession: (token, user) => set({ token, user }), signOut: () => set({ token: null, user: null }), markHydrated: () => set({ hydrated: true }),
}), { name: "ticketplus-session", skipHydration: true, partialize: (state) => ({ token: state.token, user: state.user }),
  onRehydrateStorage: () => (state) => { if (state?.token) { try { const payload = JSON.parse(atob(state.token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { exp?: number }; if (!payload.exp || payload.exp * 1000 <= Date.now()) state.signOut(); } catch { state.signOut(); } } state?.markHydrated(); } }));
