import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ensureGuestSession, useAuth } from "@/lib/auth";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Loader2, X, Bell, BellRing, Sparkles } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { usePushSubscription } from "@/lib/usePushSubscription";

export const Route = createFileRoute("/match")({
  component: MatchPage,
  head: () => ({
    meta: [
      { title: "Finding your match — 1Chance" },
      { name: "description", content: "Looking for someone new to chat with on 1Chance." },
      { property: "og:title", content: "Finding your match — 1Chance" },
      { property: "og:description", content: "Matching you with someone online right now." },
      { name: "robots", content: "noindex" },
    ],
  }),
});

type LookingFor = "male" | "female" | "any";

const LS_LOOKING_FOR = "1chance_looking_for";
const LS_PENDING_START = "1chance_pending_start";

const TIPS = [
  "Say hi with a question — it's the easiest icebreaker.",
  "Not feeling a chat? Tap Next anytime, no hard feelings.",
  "Keep it kind. A little respect goes a long way.",
  "Share a fun fact about yourself to get things going.",
  "You can report or block anyone in one tap.",
];

function readStoredLookingFor(): LookingFor | null {
  const v = localStorage.getItem(LS_LOOKING_FOR);
  return v === "male" || v === "female" || v === "any" ? v : null;
}

function MatchPage() {
  const { user, profile, loading: authLoading, isGuest } = useAuth();
  const { subscribe, subscribing, subscribed } = usePushSubscription(user?.id);
  const navigate = useNavigate();
  const [searching, setSearching] = useState(false);
  const [lookingFor, setLookingFor] = useState<LookingFor>(() => readStoredLookingFor() ?? "female");
  const [searchingCount, setSearchingCount] = useState(0);
  const [slowLoad, setSlowLoad] = useState(false);
  const [showWiden, setShowWiden] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);
  const cancelledRef = useRef(false);
  const startedRef = useRef(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const presenceRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  // Mirrors of state/props for use inside unmount-only cleanup and window listeners,
  // so those effects never need reactive deps (re-running them used to cancel the search).
  const userRef = useRef(user);
  const searchingRef = useRef(searching);
  userRef.current = user;
  searchingRef.current = searching;

  // Make sure a real (anonymous) session exists — no forced sign-up redirect.
  useEffect(() => {
    if (!authLoading && !user) ensureGuestSession();
  }, [authLoading, user]);

  useEffect(() => {
    if (!authLoading && user && !profile) {
      const t = setTimeout(() => setSlowLoad(true), 4000);
      return () => clearTimeout(t);
    }
  }, [authLoading, user, profile]);

  const stopSearch = async () => {
    cancelledRef.current = true;
    setSearching(false);
    setShowWiden(false);
    if (pollRef.current) clearInterval(pollRef.current);
    if (user) await supabase.from("waiting_pool").delete().eq("user_id", user.id);
    if (presenceRef.current) {
      presenceRef.current?.untrack();
      supabase.removeChannel(presenceRef.current);
      presenceRef.current = null;
      setSearchingCount(0);
    }
  };

  const startSearch = async (override?: LookingFor) => {
    if (!user || !profile) return;
    const value = override ?? lookingFor;
    if (override) setLookingFor(override);
    localStorage.setItem(LS_LOOKING_FOR, value);
    setSearching(true);
    setShowWiden(false);
    cancelledRef.current = false;
    // Clear any in-flight poll (e.g. when widening the search mid-wait) so we
    // never run two matchers with different looking-for values at once.
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }

    const navigateToChat = (chatId: string) => {
      if (cancelledRef.current) return;
      cancelledRef.current = true;
      if (pollRef.current) clearInterval(pollRef.current);
      navigate({ to: "/chat/$chatId", params: { chatId } });
    };

    const tryMatch = async () => {
      if (cancelledRef.current) return;

      try {
        const { data: existingChats, error: qErr } = await supabase
          .from("chats")
          .select("id")
          .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
          .is("ended_at", null)
          .limit(1);

        if (qErr) {
          console.error("[match] fallback query error", qErr);
          return;
        }

        if (existingChats && existingChats.length > 0) {
          navigateToChat(existingChats[0].id);
          return;
        }
      } catch (err) {
        console.error("[match] fallback query unexpected error", err);
        return;
      }

      try {
        const { data, error } = await supabase.rpc("find_or_wait_match", { _looking_for: value });
        if (error) {
          toast.error(error.message);
          await stopSearch();
          return;
        }
        const row = Array.isArray(data) ? data[0] : data;
        if (row?.chat_id) {
          navigateToChat(row.chat_id);
        }
      } catch (err) {
        console.error("[match] RPC find_or_wait_match failed", err);
        toast.error("Failed to find match. Please try again.");
        await stopSearch();
        return;
      }
    };

    await tryMatch();
    pollRef.current = setInterval(tryMatch, 800);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }

  // Keep a ref to the latest startSearch so mount-only effects can kick it off.
  const startSearchRef = useRef(startSearch);
  startSearchRef.current = startSearch;

  // Autostart when arriving from the entry card (nickname/preferences just set).
  useEffect(() => {
    if (authLoading || !user || !profile) return;
    if (startedRef.current) return;
    if (!localStorage.getItem(LS_PENDING_START)) return;
    localStorage.removeItem(LS_PENDING_START);
    startedRef.current = true;
    const stored = readStoredLookingFor();
    const v: LookingFor = stored ?? lookingFor;
    setLookingFor(v);
    startSearchRef.current(v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, profile]);

  // Clear any ghost waiting-pool row left behind by a crash/hard refresh, so the
  // user can never be matched into a chat they aren't watching.
  useEffect(() => {
    if (user && !searchingRef.current) {
      supabase.from("waiting_pool").delete().eq("user_id", user.id).then(() => {});
    }
  }, [user]);

  // Window listeners + true unmount cleanup. Deliberately has NO reactive deps:
  // when this effect re-ran (on `searching`/`lookingFor` changes) its cleanup cancelled
  // the in-flight search and deleted the user from the waiting pool, so no match could complete.
  useEffect(() => {
    const leavePool = () => {
      const u = userRef.current;
      if (u) supabase.from("waiting_pool").delete().eq("user_id", u.id);
      if (presenceRef.current) {
        presenceRef.current.untrack();
        supabase.removeChannel(presenceRef.current);
        presenceRef.current = null;
      }
    };

    const handleVisibility = async () => {
      const u = userRef.current;
      if (document.visibilityState !== "visible" || !searchingRef.current || !u) return;
      const { data: existingChats } = await supabase
        .from("chats")
        .select("id")
        .or(`user1_id.eq.${u.id},user2_id.eq.${u.id}`)
        .is("ended_at", null)
        .limit(1);
      if (existingChats && existingChats.length > 0 && !cancelledRef.current) {
        cancelledRef.current = true;
        if (pollRef.current) clearInterval(pollRef.current);
        navigate({ to: "/chat/$chatId", params: { chatId: existingChats[0].id } });
      }
    };

    window.addEventListener("beforeunload", leavePool);
    window.addEventListener("pagehide", leavePool);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelledRef.current = true;
      if (pollRef.current) clearInterval(pollRef.current);
      leavePool();
      window.removeEventListener("beforeunload", leavePool);
      window.removeEventListener("pagehide", leavePool);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Presence channel: only tracks how many people are searching. Its cleanup must
  // never touch the search state itself.
  useEffect(() => {
    if (!searching || !user) {
      if (presenceRef.current) {
        presenceRef.current.untrack();
        supabase.removeChannel(presenceRef.current);
        presenceRef.current = null;
        setSearchingCount(0);
      }
      return;
    }

    const presenceChannel = supabase.channel("presence:online-users");
    const sync = () => {
      const state = presenceChannel.presenceState();
      setSearchingCount(state ? Object.keys(state).length : 0);
    };

    presenceChannel
      .on("presence", { event: "sync" }, sync)
      .on("presence", { event: "join" }, sync)
      .on("presence", { event: "leave" }, sync)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          presenceChannel.track({ searching: true, lookingFor });
        }
      });

    presenceRef.current = presenceChannel;

    return () => {
      presenceChannel.untrack();
      supabase.removeChannel(presenceChannel);
      if (presenceRef.current === presenceChannel) presenceRef.current = null;
    };
  }, [searching, user, lookingFor]);

  // After ~20s with no match, offer to widen the search to anyone.
  useEffect(() => {
    if (!searching) {
      setShowWiden(false);
      return;
    }
    const t = setTimeout(() => setShowWiden(true), 20000);
    return () => clearTimeout(t);
  }, [searching]);

  // Rotating friendly tip while waiting.
  useEffect(() => {
    if (!searching) return;
    const id = setInterval(() => setTipIndex((i) => (i + 1) % TIPS.length), 5000);
    return () => clearInterval(id);
  }, [searching]);

  if (authLoading || !profile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="w-full max-w-sm space-y-4">
          <Skeleton className="mx-auto h-40 w-40 rounded-full" />
          <Skeleton className="mx-auto h-5 w-48" />
          <Skeleton className="mx-auto h-4 w-64" />
          <Skeleton className="h-12 w-full rounded-full" />
        </div>
        {slowLoad && (
          <div className="max-w-sm space-y-3">
            <p className="text-sm text-muted-foreground">
              This is taking longer than expected. Pick a nickname to get started.
            </p>
            <div className="flex justify-center gap-2">
              <Button onClick={() => navigate({ to: "/" })}>Start chatting</Button>
              <Button variant="ghost" onClick={() => window.location.reload()}>
                Try again
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-lg flex-col items-center justify-center px-4 py-12">
        {!searching ? (
          <div className="w-full rounded-3xl border border-border bg-card p-8 shadow-xl">
            <h1 className="text-2xl font-bold">Ready when you are, {profile.name}.</h1>
            <p className="mt-1 text-sm text-muted-foreground">Who would you like to meet?</p>
            <RadioGroup value={lookingFor} onValueChange={(v) => setLookingFor(v as LookingFor)} className="mt-5 grid grid-cols-3 gap-2">
              {(["male", "female", "any"] as const).map((g) => (
                <Label
                  key={g}
                  className={"cursor-pointer rounded-xl border px-3 py-3 text-center text-sm font-medium transition " +
                    (lookingFor === g ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]" : "border-border hover:bg-muted")}
                >
                  <RadioGroupItem value={g} className="sr-only" />
                  {g === "any" ? "Anyone" : g.charAt(0).toUpperCase() + g.slice(1)}
                </Label>
              ))}
            </RadioGroup>
            <Button
              onClick={() => startSearch()}
              className="brand-gradient brand-glow btn-pop mt-6 h-12 w-full rounded-full text-base font-semibold text-white hover:opacity-95"
            >
              Find my match
            </Button>
            {!isGuest && !subscribed && (
              <Button
                onClick={subscribe}
                disabled={subscribing}
                variant="ghost"
                className="mt-3 h-10 w-full rounded-full text-sm text-muted-foreground"
              >
                {subscribing ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Bell className="mr-1.5 h-4 w-4" />
                )}
                Notify me when someone's online
              </Button>
            )}
            {!isGuest && subscribed && (
              <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <BellRing className="h-3.5 w-3.5" /> Notifications enabled
              </div>
            )}
          </div>
        ) : (
          <div className="flex w-full flex-col items-center text-center">
            <div className="relative flex h-44 w-44 items-center justify-center">
              <div className="animate-ring-out absolute inset-0 rounded-full border border-[var(--brand)]/30" />
              <div className="animate-ring-out absolute inset-0 rounded-full border border-[var(--brand)]/30" style={{ animationDelay: "-0.95s" }} />
              <div className="animate-ring-out absolute inset-0 rounded-full border border-[var(--brand)]/30" style={{ animationDelay: "-1.9s" }} />
              <div className="animate-breathe absolute inset-8 rounded-full bg-[var(--brand)]/15 blur-xl" />
              <div className="animate-breathe relative flex h-24 w-24 items-center justify-center rounded-full brand-gradient brand-glow">
                <div className="flex items-end gap-1.5">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="animate-dot block h-2 w-2 rounded-full bg-card" style={{ animationDelay: `${i * 0.18}s` }} />
                  ))}
                </div>
              </div>
            </div>
            <h2 className="mt-8 text-2xl font-bold">Finding your match...</h2>
            <p className="mt-2 max-w-xs text-sm text-muted-foreground">
              {searchingCount > 0 ? (
                <>
                  <span className="font-medium">{searchingCount}</span> {searchingCount === 1 ? "person" : "people"} online now
                </>
              ) : (
                "Hang tight — we're looking for someone online right now."
              )}
            </p>

            <div className="mt-4 flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)]/60 px-3 py-1.5 text-xs text-[var(--brand)]">
              <Sparkles className="h-3.5 w-3.5" />
              <span key={tipIndex} className="animate-fade-in">{TIPS[tipIndex]}</span>
            </div>

            {showWiden && lookingFor !== "any" && (
              <div className="mt-6 w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-sm">
                <p className="text-sm font-semibold">Quiet right now.</p>
                <p className="mt-1 text-sm text-muted-foreground">Widen your search to anyone?</p>
                <Button
                  onClick={() => startSearch("any")}
                  className="brand-gradient mt-3 h-10 w-full rounded-full text-white hover:opacity-95"
                >
                  Widen to anyone
                </Button>
              </div>
            )}

            <Button onClick={stopSearch} variant="outline" className="mt-8 rounded-full">
              <X className="mr-1 h-4 w-4" /> Cancel
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}