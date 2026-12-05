import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { ensureGuestSession, useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/Logo";
import { ArrowRight, Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";

const LS_NICKNAME = "1chance_nickname";
const LS_GENDER = "1chance_gender";
const LS_LOOKING_FOR = "1chance_looking_for";
const LS_PENDING_START = "1chance_pending_start";

type Gender = "male" | "female";
type LookingFor = "male" | "female" | "any";

type StartChatCtx = {
  openStartChat: (edit?: boolean) => void;
};

const Ctx = createContext<StartChatCtx | undefined>(undefined);

export function StartChatProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(false);
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const openStartChat = useCallback(
    (asEdit = false) => {
      // One-tap when we already have a profile (guest or upgraded).
      if (!asEdit && user && profile) {
        navigate({ to: "/match" });
        return;
      }
      setEdit(asEdit);
      setOpen(true);
    },
    [user, profile, navigate],
  );

  return (
    <Ctx.Provider value={{ openStartChat }}>
      {children}
      {open && (
        <StartChatModal
          edit={edit}
          onClose={() => setOpen(false)}
          onDone={() => {
            setOpen(false);
            navigate({ to: "/match" });
          }}
        />
      )}
    </Ctx.Provider>
  );
}

export function useStartChat() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useStartChat must be used within StartChatProvider");
  return c;
}

function StartChatModal({
  edit,
  onClose,
  onDone,
}: {
  edit: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const { user, profile, refreshProfile } = useAuth();
  const [nickname, setNickname] = useState("");
  const [gender, setGender] = useState<Gender>("male");
  const [lookingFor, setLookingFor] = useState<LookingFor>("female");
  const [terms, setTerms] = useState(false);
  const [loading, setLoading] = useState(false);

  // Prefill from localStorage / existing profile.
  useEffect(() => {
    const storedName = localStorage.getItem(LS_NICKNAME);
    const storedGender = localStorage.getItem(LS_GENDER);
    const storedLooking = localStorage.getItem(LS_LOOKING_FOR);
    if (profile?.name) setNickname(profile.name);
    else if (storedName) setNickname(storedName);
    if (profile && profile.gender !== "other") setGender(profile.gender);
    else if (storedGender === "male" || storedGender === "female") setGender(storedGender);
    if (storedLooking === "male" || storedLooking === "female" || storedLooking === "any") {
      setLookingFor(storedLooking);
    }
    // Editing an existing profile implies the terms were already accepted.
    if (profile) setTerms(true);
  }, [profile]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const trimmed = nickname.trim();
  const nameValid = trimmed.length >= 2 && trimmed.length <= 20;

  const submit = async () => {
    if (!nameValid) {
      toast.error("Nickname must be 2–20 characters.");
      return;
    }
    if (!terms) return;
    setLoading(true);
    try {
      let uid = user?.id ?? null;
      if (!uid) uid = await ensureGuestSession();
      if (!uid) {
        toast.error("Could not start a session. Please try again.");
        return;
      }
      const payload: Record<string, unknown> = { id: uid, name: trimmed, gender };
      if (!profile) {
        payload.age = 18;
        payload.interests = [];
      }
      const { error } = await supabase.from("profiles").upsert(payload as never);
      if (error) {
        console.error("[start-chat] profile upsert error", error);
        toast.error(`Couldn't save your profile: ${error.message}`);
        return;
      }
      localStorage.setItem(LS_NICKNAME, trimmed);
      localStorage.setItem(LS_GENDER, gender);
      localStorage.setItem(LS_LOOKING_FOR, lookingFor);
      localStorage.setItem(LS_PENDING_START, "1");
      await refreshProfile();
      onDone();
    } catch (err) {
      console.error("[start-chat] unexpected error", err);
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-auth-card w-full max-w-md rounded-t-3xl border border-border/70 bg-card p-5 shadow-2xl sm:rounded-3xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <Logo />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <h2 className="text-xl font-bold tracking-tight">
          {edit ? "Edit your preferences" : "Start chatting"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          No sign-up needed. Pick a nickname and you're in.
        </p>

        <div className="mt-5 space-y-5">
          <div>
            <Label htmlFor="sc-nickname">Nickname</Label>
            <Input
              id="sc-nickname"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="e.g. Alex"
              maxLength={20}
              autoFocus
              className="mt-1.5 h-11 rounded-xl"
            />
            {nickname.length > 0 && !nameValid && (
              <p className="mt-1 text-xs text-destructive">2–20 characters.</p>
            )}
          </div>

          <div>
            <Label>I am</Label>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(["male", "female"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGender(g)}
                  className={
                    "flex h-14 items-center justify-center gap-2 rounded-2xl border text-base font-semibold capitalize transition " +
                    (gender === g
                      ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                      : "border-border bg-card text-foreground hover:bg-muted")
                  }
                >
                  {gender === g && <Check className="h-4 w-4" />}
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label>I want to meet</Label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {(["male", "female", "any"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setLookingFor(g)}
                  className={
                    "flex h-14 items-center justify-center gap-1.5 rounded-2xl border text-base font-semibold transition " +
                    (lookingFor === g
                      ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                      : "border-border bg-card text-foreground hover:bg-muted")
                  }
                >
                  {lookingFor === g && <Check className="h-4 w-4" />}
                  {g === "any" ? "Anyone" : g.charAt(0).toUpperCase() + g.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <input
              type="checkbox"
              id="sc-terms"
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 text-[var(--brand)] focus:ring-[var(--brand)]"
            />
            <label htmlFor="sc-terms" className="text-sm leading-snug text-muted-foreground">
              I'm 18 or older and agree to the{" "}
              <a href="/terms" className="text-[var(--brand)] underline hover:no-underline">
                Terms
              </a>{" "}
              and{" "}
              <a href="/privacy" className="text-[var(--brand)] underline hover:no-underline">
                Privacy Policy
              </a>
              .
            </label>
          </div>

          <Button
            onClick={submit}
            disabled={loading || !nameValid || !terms}
            className="brand-gradient brand-glow btn-pop h-12 w-full rounded-full text-base font-semibold text-white hover:opacity-95"
          >
            {loading ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <ArrowRight className="mr-1.5 h-4 w-4" />
            )}
            {edit ? "Save & find a match" : "Find my match"}
          </Button>
        </div>
      </div>
    </div>
  );
}