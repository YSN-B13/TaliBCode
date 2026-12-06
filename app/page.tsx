import Image from "next/image";
import Link from "next/link";
import VibeCodingComparison from "@/components/VibeCodingComparison";

interface PlugIn {
  icon: string;
  title: string;
  login: string;
}

const PLUGIN: PlugIn[] = [
  {
    icon: "/claude.svg",
    title: "Claude Code",
    login: "claude auth login",
  },
  {
    icon: "/codex.svg",
    title: "Codex CLI",
    login: "codex login",
  },
  {
    icon: "/opencode.svg",
    title: "OpenCode",
    login: "opencode auth",
  },
  {
    icon: "/grok.svg",
    title: "Grok CLI",
    login: "grok login",
  },
  {
    icon: "/antigravity.svg",
    title: "Antigravity",
    login: "Google sign-in",
  },
];

export default function LandingPage() {
  return (
    <div>
      <section className="hero relative min-h-[70vh]">
        <div className="hero-content px-4 py-16 text-center sm:py-20 lg:py-24">
          <div className="max-w-3xl">
            <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand/10 px-4 py-1.5 text-sm font-medium text-brand shadow-glow-sm">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-brand shadow-[0_0_8px_rgba(167,139,250,0.9)]"
              />
              Learn by building real projects
            </span>
            <h1 className="text-balance text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Learn &amp; Build With{" "}
              <span className="text-gradient-brand">TaliBCode</span>
            </h1>
            <p className="mx-auto max-w-xl py-6 text-lg leading-relaxed text-muted text-pretty">
              Build powerful projects. Learn from them, and be the leader of
              your agent. Build your confidence — don&apos;t just vibe code it.
            </p>
            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                href="/chat"
                className="group btn btn-lg w-full rounded-xl border-none bg-gradient-to-r from-brand-strong to-violet-600 px-8 text-white shadow-glow transition-all duration-200 hover:-translate-y-0.5 hover:from-brand hover:to-violet-500 hover:shadow-glow-lg focus-visible:ring-2 focus-visible:ring-brand sm:w-auto"
              >
                Let&apos;s Build
                <span
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                >
                  →
                </span>
              </Link>
              <Link
                href="/signin"
                className="btn btn-lg w-full rounded-xl border-brand/40 bg-transparent text-brand-soft transition-all duration-200 hover:border-brand hover:bg-brand/10 hover:text-ink focus-visible:ring-2 focus-visible:ring-brand sm:w-auto"
              >
                Get Started
              </Link>
            </div>
          </div>
        </div>
      </section>
      <div
        aria-hidden="true"
        className="divider-glow mx-auto mt-6 h-px w-24"
      />
      <VibeCodingComparison />
      <section
        aria-labelledby="integrations-heading"
        className="relative px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
      >
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 text-center sm:mb-14">
            <h2
              id="integrations-heading"
              className="text-balance text-3xl font-bold tracking-tight text-ink sm:text-4xl"
            >
              Your <span className="text-gradient-brand">agents</span> deserve
              <span className="block">
                better than a{" "}
                <span className="text-gradient-brand">terminal</span>
              </span>
            </h2>
            <p className="mx-auto max-w-xl py-6 text-lg leading-relaxed text-muted text-pretty">
              TaliBCode is free, open source, and fast. Install it, plug in the
              harness you already pay for, and let your agents get to work.
            </p>
            <div
              aria-hidden="true"
              className="divider-glow mx-auto mt-2 h-px w-24"
            />
          </div>
          <div className="group/marquee relative overflow-hidden py-2">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-canvas to-transparent sm:w-24"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-canvas to-transparent sm:w-24"
            />
            <div className="animate-marquee flex w-max gap-6 group-hover/marquee:[animation-play-state:paused] group-focus-within/marquee:[animation-play-state:paused]">
              {[...PLUGIN, ...PLUGIN].map(
                ({ icon, title, login }, index) => (
                  <article
                    key={`${title}-${index}`}
                    aria-hidden={index >= PLUGIN.length || undefined}
                    className="group card w-64 shrink-0 rounded-2xl border border-brand/15 bg-panel/70 shadow-glow-sm backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-brand/40 hover:shadow-glow sm:w-72"
                  >
                    <div className="card-body gap-3">
                      <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-brand-strong/25 to-violet-800/25 ring-1 ring-brand/25 transition-shadow group-hover:shadow-glow-sm">
                        <Image
                          src={icon}
                          alt=""
                          width={32}
                          height={32}
                          unoptimized
                          className="h-8 w-8"
                        />
                      </span>
                      <h3 className="card-title text-lg text-brand">
                        {title}
                      </h3>
                      <div className="badge mt-auto w-fit rounded-lg border-brand/30 bg-brand/10 px-3 py-2.5 font-mono text-xs text-brand">
                        {login}
                      </div>
                    </div>
                  </article>
                ),
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
