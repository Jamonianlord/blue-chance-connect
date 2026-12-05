import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";

/**
 * Shown to guests who try to add friends. Upgrades the SAME anonymous user in
 * place via updateUser({ email, password }) so the user id, chats and friends
 * are all preserved.
 */
export function UpgradeCard({ compact = false }: { compact?: boolean }) {
  const { refreshProfile } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [needsConfirm, setNeedsConfirm] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      toast.error("Enter a valid email and a password (min 6 characters).");
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.updateUser({
        email: email.trim(),
        password,
      });
      if (error) {
        console.error("[upgrade] updateUser error", error);
        toast.error(error.message);
        return;
      }
      // When Supabase requires email confirmation, no new session is returned
      // until the user clicks the confirmation link.
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session || !data.user) {
        setNeedsConfirm(true);
        toast.success("Check your email to confirm your account.");
        return;
      }
      await refreshProfile();
      toast.success("Account created — your chats and friends are saved.");
    } catch (err) {
      console.error("[upgrade] unexpected error", err);
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  if (needsConfirm) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
        <span className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--brand-soft)]">
          <UserPlus className="h-6 w-6 text-[var(--brand)]" />
        </span>
        <p className="text-sm font-semibold text-foreground">Confirm your email</p>
        <p className="mt-1 text-sm text-muted-foreground">
          We sent a confirmation link to <span className="font-medium">{email}</span>. Click it to
          finish creating your account — your chats and friends will be waiting.
        </p>
        <Button asChild variant="outline" className="mt-4 rounded-full">
          <Link to="/auth">Already have an account? Sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <div
      className={
        "rounded-2xl border border-border bg-card shadow-sm " + (compact ? "p-5" : "p-6")
      }
    >
      <div className="flex flex-col items-center text-center">
        <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--brand-soft)]">
          <UserPlus className="h-6 w-6 text-[var(--brand)]" />
        </span>
        <p className="text-sm font-semibold text-foreground">Create a free account to save your friends</p>
        <p className="mt-1 max-w-xs text-sm text-muted-foreground">
          Your chats and matches stay right here — an account just lets you keep your friends when
          you come back.
        </p>
      </div>

      <form onSubmit={submit} className="mt-4 space-y-3">
        <div>
          <Label htmlFor="upgrade-email">Email</Label>
          <Input
            id="upgrade-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            className="mt-1 h-11 rounded-xl"
          />
        </div>
        <div>
          <Label htmlFor="upgrade-password">Password</Label>
          <Input
            id="upgrade-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            required
            className="mt-1 h-11 rounded-xl"
          />
        </div>
        <Button
          type="submit"
          disabled={loading}
          className="brand-gradient h-11 w-full rounded-full text-white hover:opacity-95"
        >
          {loading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
          Create free account
        </Button>
      </form>

      <p className="mt-3 text-center text-xs text-muted-foreground">
        Already have an account?{" "}
        <Link to="/auth" className="text-[var(--brand)] underline hover:no-underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}