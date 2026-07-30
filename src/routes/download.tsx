import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Apple, Smartphone, Share, Plus, Download, Check, Copy, Wifi } from "lucide-react";
import { SiteHeader, SiteFooter } from "@/components/site-header";

const APP_URL = "https://loom-fashion-ai.lovable.app";

export const Route = createFileRoute("/download")({
  head: () => ({
    meta: [
      { title: "Get the Loome App — Install on iPhone & Android" },
      {
        name: "description",
        content:
          "Install Loome on your phone in seconds. Scan the QR code or add Loome to your home screen for a full-screen app with offline browsing.",
      },
      { property: "og:title", content: "Get the Loome App — Install on iPhone & Android" },
      {
        property: "og:description",
        content: "Scan, tap, install. Loome runs as a real app on iPhone and Android — no app store required.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: `${APP_URL}/download` }],
  }),
  component: DownloadPage,
});

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function DownloadPage() {
  const [qr, setQr] = useState<string>("");
  const [deferred, setDeferred] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [copied, setCopied] = useState(false);
  const [platform, setPlatform] = useState<"ios" | "android" | "desktop">("desktop");

  useEffect(() => {
    QRCode.toDataURL(`${APP_URL}/download`, {
      width: 512,
      margin: 1,
      color: { dark: "#1a1714", light: "#0000" },
    })
      .then(setQr)
      .catch(() => setQr(""));

    const ua = navigator.userAgent;
    if (/iPhone|iPad|iPod/i.test(ua)) setPlatform("ios");
    else if (/Android/i.test(ua)) setPlatform("android");

    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as InstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
  }

  async function copyLink() {
    await navigator.clipboard.writeText(`${APP_URL}/download`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden bg-ink text-cream">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-70"
            style={{
              backgroundImage:
                "radial-gradient(60rem 30rem at 15% -10%, oklch(0.60 0.14 40 / 0.28), transparent 60%), radial-gradient(40rem 24rem at 95% 110%, oklch(0.60 0.14 40 / 0.18), transparent 60%)",
            }}
          />
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 md:py-28 lg:grid-cols-2 lg:px-8">
            <div>
              <p className="eyebrow text-accent">Loome on your phone</p>
              <h1 className="mt-4 font-serif text-4xl leading-[1.05] sm:text-5xl md:text-6xl">
                Carry the atelier<br />in your pocket.
              </h1>
              <p className="mt-5 max-w-lg text-sm leading-relaxed text-cream/70">
                Install Loome directly from your browser — no app store, no waiting for downloads. It opens
                full-screen with its own icon, remembers your session, and keeps browsing pages you've already
                visited even when you lose signal.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {installed ? (
                  <span className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm text-accent-foreground">
                    <Check className="h-4 w-4" /> Loome is installed
                  </span>
                ) : deferred ? (
                  <button
                    onClick={install}
                    className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-accent-foreground transition hover:opacity-90"
                  >
                    <Download className="h-4 w-4" /> Install Loome
                  </button>
                ) : (
                  <a
                    href="#how"
                    className="inline-flex items-center gap-2 rounded-full bg-cream px-6 py-3 text-sm font-medium text-ink transition hover:bg-cream/90"
                  >
                    <Smartphone className="h-4 w-4" /> How to install
                  </a>
                )}
                <button
                  onClick={copyLink}
                  className="inline-flex items-center gap-2 rounded-full border border-cream/25 px-6 py-3 text-sm text-cream/80 transition hover:border-accent hover:text-cream"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Link copied" : "Copy app link"}
                </button>
              </div>

              <p className="mt-4 text-xs text-cream/45">
                Works on iOS 16.4+, Android 8 through Android 16, and desktop Chrome or Edge.
              </p>

            </div>

            {/* QR card */}
            <div className="justify-self-center">
              <div className="w-[19rem] rounded-3xl border border-cream/15 bg-cream/[0.06] p-8 text-center backdrop-blur">
                <p className="eyebrow text-accent">Scan to install</p>
                <div className="mt-6 rounded-2xl bg-cream p-5">
                  {qr ? (
                    <img src={qr} alt="QR code linking to the Loome app install page" className="h-full w-full" />
                  ) : (
                    <div className="aspect-square animate-pulse rounded-xl bg-ink/10" />
                  )}
                </div>
                <p className="mt-5 text-xs leading-relaxed text-cream/60">
                  Point your phone camera here, open the link, then follow the two-tap install below.
                </p>
                <p className="mt-3 break-all font-mono text-[10px] text-cream/35">{APP_URL}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Install instructions */}
        <section id="how" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <p className="eyebrow text-accent">Two taps</p>
          <h2 className="mt-3 font-serif text-3xl sm:text-4xl">Install on your device</h2>
          <p className="mt-3 max-w-xl text-sm text-muted-foreground">
            Loome installs straight from the browser. Pick your device below.
          </p>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <InstallCard
              highlight={platform === "ios"}
              icon={<Apple className="h-5 w-5" />}
              title="iPhone & iPad"
              note="Safari required"
              steps={[
                { icon: <Share className="h-4 w-4" />, text: "Open this page in Safari and tap the Share button." },
                { icon: <Plus className="h-4 w-4" />, text: "Scroll down and choose “Add to Home Screen”." },
                { icon: <Check className="h-4 w-4" />, text: "Tap Add — Loome appears on your home screen." },
              ]}
            />
            <InstallCard
              highlight={platform === "android"}
              icon={<Smartphone className="h-5 w-5" />}
              title="Android"
              note="Chrome, Samsung Internet, Edge"
              steps={[
                { icon: <Download className="h-4 w-4" />, text: "Tap “Install Loome” above, or open the browser menu." },
                { icon: <Plus className="h-4 w-4" />, text: "Choose “Install app” or “Add to Home screen”." },
                { icon: <Check className="h-4 w-4" />, text: "Confirm — Loome installs like any other app." },
              ]}
            />
          </div>
        </section>

        {/* What you get */}
        <section className="border-t border-border/60 bg-secondary/40">
          <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
            <h2 className="font-serif text-3xl sm:text-4xl">What the app adds</h2>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <Perk icon={<Smartphone className="h-5 w-5" />} title="Full screen" body="No browser chrome. Its own icon, splash screen and app switcher card." />
              <Perk icon={<Wifi className="h-5 w-5" />} title="Works offline" body="Pages you've already opened stay readable when your signal drops." />
              <Perk icon={<Download className="h-5 w-5" />} title="Instant updates" body="Always the latest Loome — nothing to re-download from a store." />
              <Perk icon={<Check className="h-5 w-5" />} title="Stays signed in" body="Your account, cart, orders and measurements travel with you." />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function InstallCard({
  icon,
  title,
  note,
  steps,
  highlight,
}: {
  icon: React.ReactNode;
  title: string;
  note: string;
  steps: { icon: React.ReactNode; text: string }[];
  highlight: boolean;
}) {
  return (
    <div
      className={`rounded-3xl border bg-card p-8 transition ${
        highlight ? "border-accent shadow-lg" : "border-border"
      }`}
    >
      <div className="flex items-center gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-ink text-cream">{icon}</span>
        <div>
          <h3 className="font-serif text-xl">{title}</h3>
          <p className="text-xs text-muted-foreground">{note}</p>
        </div>
        {highlight && (
          <span className="ml-auto rounded-full bg-accent px-3 py-1 text-[10px] uppercase tracking-widest text-accent-foreground">
            Your device
          </span>
        )}
      </div>
      <ol className="mt-6 space-y-4">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3 text-sm">
            <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground">
              {s.icon}
            </span>
            <span className="text-foreground/80">
              <span className="mr-1 text-muted-foreground">{i + 1}.</span>
              {s.text}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Perk({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6">
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-accent/10 text-accent">{icon}</span>
      <h3 className="mt-4 font-serif text-lg">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
