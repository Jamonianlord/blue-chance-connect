import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { usePresenceHeartbeat } from "@/lib/usePresenceHeartbeat";

export type Profile = {
  id: string;
  name: string;
  age: number;
  gender: "male" | "female" | "other";
  avatar_url: string | null;
  interests: string[];
  bio: string | null;
};

type Ctx = {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  isGuest: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<Ctx | undefined>(undefined);

/**
 * Make sure there is a real (anonymous) session. Guests are real Supabase
 * sessions, so RLS, profiles, chats, messages, waiting_pool and the presence
 * heartbeat all keep working without a sign-up. Returns the user id or null.
 */
export async function ensureGuestSession(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getUser();
    if (data.user) return data.user.id;
  } catch {
    // fall through to anonymous sign-in
  }
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) {
    console.error("[auth] signInAnonymously error", error);
    return null;
  }
  return data.user?.id ?? null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  usePresenceHeartbeat(user?.id);

  // A freshly-signed-up user's profile row is inserted right after the auth state
  // change fires, so a single read can legitimately come back empty. Retry briefly
  // instead of leaving the app stuck on "profile not set up yet".
  const loadProfile = async (uid: string, retries = 6) => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const { data, error } = await supabase.from("profiles").select("*").eq("id", uid).maybeSingle();
        if (error) {
          console.error("[auth] loadProfile error", error);
        } else if (data) {
          setProfile(data as Profile);
          return;
        }
      } catch (err) {
        console.error("[auth] loadProfile unexpected error", err);
      }
      if (attempt < retries) await new Promise((r) => setTimeout(r, 500));
    }
    setProfile(null);
  };

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        setTimeout(() => loadProfile(s.user.id), 0);
      } else {
        setProfile(null);
      }
    });

    // Validate the stored session against the Auth server. Old browsers can hold
    // dead sessions (users were deleted); getUser() errors in that case, so we
    // sign out locally and treat the visitor as new instead of spinning forever.
    supabase.auth
      .getUser()
      .then(({ data: { user: u }, error }) => {
        if (error || !u) {
          supabase.auth.signOut().finally(() => {
            setSession(null);
            setUser(null);
            setProfile(null);
            setLoading(false);
          });
          return;
        }
        setSession({ user: u } as Session);
        setUser(u);
        loadProfile(u.id).finally(() => setLoading(false));
      })
      .catch((err) => {
        console.error("[auth] getUser error", err);
        setSession(null);
        setUser(null);
        setProfile(null);
        setLoading(false);
      });

    return () => sub.subscription.unsubscribe();
  }, []);

  const value: Ctx = {
    user,
    session,
    profile,
    loading,
    isGuest: !!user?.is_anonymous,
    refreshProfile: async () => {
      try {
        // `user` state can still be null right after sign-up, so fall back to the
        // live session rather than silently doing nothing.
        const uid = user?.id ?? (await supabase.auth.getUser()).data.user?.id;
        if (uid) await loadProfile(uid, 4);
      } catch (err) {
        console.error("[auth] refreshProfile error", err);
      }
    },
    signOut: async () => {
      await supabase.auth.signOut();
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const c = useContext(AuthContext);
  if (!c) throw new Error("useAuth must be used within AuthProvider");
  return c;
}