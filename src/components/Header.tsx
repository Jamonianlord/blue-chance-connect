import { Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Logo } from "./Logo";
import { useAuth } from "@/lib/auth";
import { useStartChat } from "@/lib/start-chat";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { LogOut, User as UserIcon, MessageCircle, Home, LifeBuoy, Menu, X } from "lucide-react";
import { toast } from "sonner";

export function Header() {
  const { user, isGuest, signOut } = useAuth();
  const { openStartChat } = useStartChat();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [pendingCount, setPendingCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  const currentChatId = pathname.startsWith("/chat/") ? pathname.replace("/chat/", "") : null;

  useEffect(() => {
    if (!user) {
      setPendingCount(0);
      setUnreadCount(0);
      document.title = "1Chance — Meet someone new, right now";
      return;
    }

    const updateTitle = () => {
      if (document.hidden && unreadCount > 0) {
        document.title = `(${unreadCount}) 1Chance`;
      } else {
        document.title = "1Chance — Meet someone new, right now";
      }
    };

    updateTitle();
    document.addEventListener("visibilitychange", updateTitle);
    return () => document.removeEventListener("visibilitychange", updateTitle);
  }, [user, unreadCount]);

  useEffect(() => {
    if (!user || isGuest) return;
    let cancelled = false;
    const load = async () => {
      const { count } = await supabase
        .from("friendships")
        .select("id", { count: "exact", head: true })
        .eq("addressee_id", user.id)
        .eq("status", "pending");
      if (!cancelled) setPendingCount(count ?? 0);

      const { data: friends, error: friendsError } = await supabase.rpc("get_my_friends");
      if (!friendsError && !cancelled && friends) {
        const totalUnread = friends.reduce((sum, f) => sum + (f.unread_count ?? 0), 0);
        setUnreadCount(totalUnread);
      }
    };
    load();

    const channel = supabase
      .channel(`header:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "friendships",
          filter: `addressee_id=eq.${user.id}`,
        },
        () => load(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "friendships",
          filter: `requester_id=eq.${user.id}`,
        },
        () => load(),
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        async (payload: any) => {
          const msg = payload.new as any;
          if (msg.sender_id === user.id) return;
          if (currentChatId && msg.chat_id === currentChatId) return;
          const { data: profile } = await supabase
            .from("profiles")
            .select("name")
            .eq("id", msg.sender_id)
            .maybeSingle();
          const senderName = (profile as any)?.name ?? "Someone";
          const preview = msg.content?.slice(0, 60) ?? "";
          toast.info(`${senderName}: ${preview}`, {
            description: preview ? "" : "New message",
            action: {
              label: "View",
              onClick: (event) => {
                event.stopPropagation();
                navigate({ to: `/chat/$chatId`, params: { chatId: msg.chat_id } });
              },
            },
          });
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [user, isGuest, currentChatId, navigate]);

  const badgeCount = pendingCount + unreadCount;
  const upgraded = !!user && !isGuest;

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const navItems = [
    { to: "/", label: "Home", icon: Home, badge: false },
    { to: "/chats", label: "Friends", icon: MessageCircle, badge: true },
    { to: "/support", label: "Support", icon: LifeBuoy, badge: false },
  ] as const;

  const isActive = (to: string) =>
    to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-blue-500/10 bg-background/60 shadow-[0_1px_0_0_rgba(59,130,246,0.08)] backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
        <Link to="/" className="shrink-0">
          <Logo />
        </Link>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            size="sm"
            onClick={() => openStartChat()}
            className="brand-gradient brand-glow h-9 rounded-full px-4 text-sm font-semibold text-white hover:opacity-95"
          >
            Start chatting
          </Button>

          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-full text-foreground hover:bg-muted"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Menu"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-11 z-50 w-56 overflow-hidden rounded-2xl border border-border bg-card p-1.5 shadow-xl">
                  {navItems.map(({ to, label, icon: Icon, badge }) => (
                    <Link
                      key={to}
                      to={to}
                      className={
                        "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors " +
                        (isActive(to)
                          ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                          : "text-foreground hover:bg-muted")
                      }
                    >
                      <Icon className="h-4 w-4" width={16} height={16} />
                      <span className="flex-1">{label}</span>
                      {badge && badgeCount > 0 && (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--brand)] px-1 text-[10px] font-bold text-white">
                          {badgeCount > 9 ? "9+" : badgeCount}
                        </span>
                      )}
                    </Link>
                  ))}

                  <div className="my-1 h-px bg-border" />

                  {upgraded ? (
                    <>
                      <Link
                        to="/profile"
                        className={
                          "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors " +
                          (isActive("/profile")
                            ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                            : "text-foreground hover:bg-muted")
                        }
                      >
                        <UserIcon className="h-4 w-4" width={16} height={16} />
                        Account
                      </Link>
                      <button
                        type="button"
                        onClick={async () => {
                          await signOut();
                          navigate({ to: "/" });
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                      >
                        <LogOut className="h-4 w-4" width={16} height={16} />
                        Sign out
                      </button>
                    </>
                  ) : (
                    <Link
                      to="/auth"
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                    >
                      <UserIcon className="h-4 w-4" width={16} height={16} />
                      Sign in
                    </Link>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}