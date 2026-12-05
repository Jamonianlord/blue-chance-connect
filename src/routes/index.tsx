import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { useStartChat } from "@/lib/start-chat";
import { ArrowRight, Heart, MessageCircle, ShieldCheck, Shuffle, Sparkles, UserPlus, Zap } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "1Chance — Meet someone new, right now" },
      { name: "description", content: "Random 1-on-1 chat with people online right now. Pick a nickname and get matched in seconds — no sign-up needed." },
      { property: "og:title", content: "1Chance — Meet someone new, right now" },
      { property: "og:description", content: "Random 1-on-1 chat with people online right now. No sign-up needed." },
      { property: "og:type", content: "website" },
    ],
  }),
});

function useReveal<T extends HTMLElement = HTMLDivElement>(): RefObject<T | null> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.classList.add("is-revealed");
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

function ChatMockup() {
  return (
    <div className="relative mx-auto w-full max-w-sm animate-fade-in-up lg:max-w-md" style={{ animationDelay: "0.4s" }}>
      <div
        aria-hidden
        className="animate-pulse-soft pointer-events-none absolute -inset-6 -z-10 rounded-[2.5rem] blur-2xl"
        style={{ background: "color-mix(in oklab, var(--brand) 22%, transparent)" }}
      />
      <div className="rotate-1 transition-transform duration-500 hover:-rotate-1">
        <div className="rounded-[2.5rem] border border-border bg-card/90 p-4 shadow-xl backdrop-blur">
          <div className="mb-3 flex items-center justify-between px-1">
            <div className="h-1 w-8 rounded-full bg-muted/60" />
            <div className="h-2.5 w-2.5 rounded-full bg-muted/40" />
          </div>
          <div className="flex items-center gap-3 border-b border-border pb-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]">
              <Heart className="h-4 w-4" />
              <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card bg-green-500" />
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight">Someone new</p>
              <p className="text-xs text-muted-foreground">online now</p>
            </div>
          </div>
          <div className="space-y-3 py-4">
            <div className="flex justify-start">
              <div className="max-w-[75%] rounded-2xl rounded-bl-md border border-border bg-muted px-4 py-2.5 text-sm">
                Hey! First time here 👋
              </div>
            </div>
            <div className="flex justify-end">
              <div className="brand-gradient max-w-[75%] rounded-2xl rounded-br-md px-4 py-2.5 text-sm text-white shadow-sm">
                Same! What are you into?
              </div>
            </div>
            <div className="flex justify-start">
              <div className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-border bg-muted px-4 py-3">
                <span className="animate-dot h-1.5 w-1.5 rounded-full bg-muted-foreground" />
                <span className="animate-dot h-1.5 w-1.5 rounded-full bg-muted-foreground" style={{ animationDelay: "0.15s" }} />
                <span className="animate-dot h-1.5 w-1.5 rounded-full bg-muted-foreground" style={{ animationDelay: "0.3s" }} />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2">
            <span className="text-sm text-muted-foreground">Say something…</span>
            <span className="brand-gradient ml-auto flex h-7 w-7 items-center justify-center rounded-full text-white">
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

const PULSE_NODES = [
  { x: 12, y: 22 }, { x: 34, y: 8 }, { x: 58, y: 30 },
  { x: 82, y: 14 }, { x: 20, y: 62 }, { x: 46, y: 78 },
  { x: 70, y: 60 }, { x: 90, y: 74 },
];
const PULSE_PAIRS = [[0, 2], [1, 3], [4, 6], [5, 7], [2, 5], [0, 4]];

function ConnectionPulse() {
  return (
    <svg
      aria-hidden
      className="connection-pulse pointer-events-none absolute inset-0 -z-10 h-full w-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      {PULSE_PAIRS.map(([a, b], i) => {
        const nodeA = PULSE_NODES[a];
        const nodeB = PULSE_NODES[b];
        const midX = (nodeA.x + nodeB.x) / 2;
        const midY = (nodeA.y + nodeB.y) / 2;
        return (
          <g key={i} className="pulse-pair" style={{ animationDelay: `${i * 1.9}s` }}>
            <line x1={nodeA.x} y1={nodeA.y} x2={nodeB.x} y2={nodeB.y} className="pulse-line" vectorEffect="non-scaling-stroke" />
            <circle cx={nodeA.x} cy={nodeA.y} r="0.6" className="pulse-dot" />
            <circle cx={nodeB.x} cy={nodeB.y} r="0.6" className="pulse-dot" />
            <circle cx={midX} cy={midY} r="1.4" className="pulse-spark" />
          </g>
        );
      })}
    </svg>
  );
}

function Landing() {
  const { user, profile } = useAuth();
  const { openStartChat } = useStartChat();
  const [onlineCount, setOnlineCount] = useState(1284);
  const returning = !!(user && profile);

  useEffect(() => {
    const id = setInterval(() => {
      setOnlineCount((n) => Math.max(1200, n + Math.floor(Math.random() * 7) - 3));
    }, 4000);
    return () => clearInterval(id);
  }, []);

  const heroRef = useReveal<HTMLDivElement>();
  const stepsRef = useReveal<HTMLDivElement>();
  const safetyRef = useReveal<HTMLDivElement>();

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10"
            style={{
              background:
                "radial-gradient(60% 50% at 50% 0%, color-mix(in oklab, var(--brand) 22%, transparent) 0%, transparent 70%)",
            }}
          />
          <ConnectionPulse />

          <div
            className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-10 sm:pt-16 lg:grid-cols-2 lg:gap-8"
            ref={heroRef}
          >
            <div className="text-center lg:text-left">
              <div className="mb-5 inline-flex animate-fade-in-up items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
                <Sparkles className="h-3.5 w-3.5 text-[var(--brand)]" />
                Meet a stranger in seconds
              </div>

              <h1 className="text-balance text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">
                <span className="animate-line-reveal inline-block" style={{ animationDelay: "0.05s" }}>
                  One click.
                </span>
                <br />
                <span className="animate-line-reveal inline-block" style={{ animationDelay: "0.2s" }}>
                  One match.
                </span>
                <br />
                <span
                  className="animate-line-reveal inline-block bg-clip-text pb-1 text-[1.08em] text-transparent brand-gradient"
                  style={{ animationDelay: "0.35s" }}
                >
                  One chance.
                </span>
              </h1>
              <p
                className="mx-auto mt-5 max-w-xl animate-fade-in-up text-base text-muted-foreground sm:text-lg lg:mx-0"
                style={{ animationDelay: "0.5s" }}
              >
                1Chance connects you at random with someone new for a 1-on-1 chat. No feeds, no
                sign-up — just a real conversation, right now.
              </p>

              <div
                className="mt-6 flex animate-fade-in-up flex-col items-center justify-center gap-3 sm:flex-row lg:justify-start"
                style={{ animationDelay: "0.6s" }}
              >
                <Button
                  size="lg"
                  onClick={() => openStartChat()}
                  className="brand-gradient brand-glow btn-pop h-12 w-full rounded-full px-8 text-base font-semibold text-white transition-all duration-200 ease-out hover:opacity-95 hover:shadow-[0_0_24px_rgba(59,130,246,0.4)] sm:w-auto"
                >
                  {returning ? "Find my match" : "Start chatting"} <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
                {returning && (
                  <Button
                    size="lg"
                    variant="ghost"
                    onClick={() => openStartChat(true)}
                    className="h-12 w-full rounded-full px-6 text-base text-muted-foreground sm:w-auto"
                  >
                    Edit
                  </Button>
                )}
              </div>

              <div
                className="mt-5 flex animate-fade-in-up justify-center lg:justify-start"
                style={{ animationDelay: "0.66s" }}
              >
                <span className="inline-flex items-center gap-2 rounded-full border border-green-500/30 bg-green-500/10 px-3 py-1.5 text-sm text-green-400">
                  <span className="relative flex h-2.5 w-2.5" aria-hidden>
                    <span className="motion-safe:animate-pulse-soft absolute inline-flex h-full w-full rounded-full bg-green-500" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-500" />
                  </span>
                  <span>
                    <span className="font-semibold">{onlineCount.toLocaleString()}</span> people online right now
                  </span>
                </span>
              </div>
            </div>

            <ChatMockup />
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-5xl px-4 pb-4 pt-12 reveal" ref={stepsRef}>
          <h2 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">How it works</h2>
          <p className="mt-2 text-center text-sm text-muted-foreground">Three steps, about thirty seconds.</p>
          <ol className="relative mt-10 grid gap-8 sm:grid-cols-3 sm:gap-4">
            <div
              aria-hidden
              className="pointer-events-none absolute left-[16.6%] right-[16.6%] top-8 hidden border-t-2 border-dashed border-border sm:block"
            />
            {[
              { icon: UserPlus, step: "1", title: "Pick a nickname", body: "No sign-up. Just a name and who you want to meet." },
              { icon: Shuffle, step: "2", title: "Get matched", body: "We pair you with someone online right now." },
              { icon: MessageCircle, step: "3", title: "Chat", body: "Say hi. Not clicking? Tap Next for a new match." },
            ].map(({ icon: Icon, step, title, body }) => (
              <li key={step} className="relative flex flex-col items-center text-center">
                <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)] ring-2 ring-[var(--brand)]/30 shadow-[0_0_20px_rgba(59,130,246,0.15)]">
                  <Icon className="h-6 w-6" width={24} height={24} />
                </div>
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <p className="mt-1 max-w-xs text-sm text-muted-foreground">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Safety strip */}
        <section className="mx-auto max-w-5xl px-4 pt-8 pb-16 reveal" ref={safetyRef}>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { icon: ShieldCheck, title: "Report & Block anytime", body: "See something you don't like? Block or report in one tap." },
              { icon: MessageCircle, title: "Anonymous by default", body: "No public profile, no feed, no history. Just this chat." },
              { icon: Zap, title: "You're in control", body: "End the chat whenever you want. No questions asked." },
            ].map(({ icon: Icon, title, body }) => (
              <div key={title} className="card-hover-glow rounded-2xl border border-border bg-card p-6 text-center shadow-sm transition-all duration-300 hover:border-[var(--brand)]/40 hover:shadow-[0_0_20px_rgba(59,130,246,0.12)]">
                <div className="mx-auto mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--brand-soft)] to-[var(--brand)]/5 text-[var(--brand)]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}