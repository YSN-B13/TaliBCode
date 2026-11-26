import Link from "next/link";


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
        <div className="hero-content text-center py-20">
          <div className="max-w-3xl">
            <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-purple-500/25 bg-purple-500/10 px-4 py-1.5 text-sm font-medium text-purple-300 shadow-[0_0_20px_rgba(139,92,246,0.15)]">
              <span className="h-1.5 w-1.5 rounded-full bg-purple-400 shadow-[0_0_8px_rgba(167,139,250,0.9)]" />
              Learn by building real projects
            </span>
            <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Learn &amp; Build With{" "}
              <span className="bg-gradient-to-r from-purple-300 via-violet-300 to-fuchsia-300 bg-clip-text text-transparent drop-shadow-[0_0_25px_rgba(167,139,250,0.35)]">
                YSNCode
              </span>
            </h1>
            <p className="mx-auto max-w-xl py-6 text-lg leading-relaxed text-gray-400">
              Build powerful projects. Learn from them, and be the leader of
              your agent. Build your confidence — don&apos;t just vibe code it.
            </p>
            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                href="/chat"
                className="btn btn-lg w-full rounded-xl border-none px-8 text-white bg-gradient-to-r from-purple-600 to-violet-600 shadow-[0_0_25px_rgba(139,92,246,0.4)] transition-all duration-200 hover:from-purple-500 hover:to-violet-500 hover:shadow-[0_0_35px_rgba(139,92,246,0.6)] hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-purple-400 sm:w-auto"
              >
                Let&apos;s Build
                <span aria-hidden="true">→</span>
              </Link>
              <Link
                href="/signin"
                className="btn btn-lg w-full rounded-xl border-purple-500/40 bg-transparent text-purple-200 transition-all duration-200 hover:border-purple-400 hover:bg-purple-500/10 hover:text-purple-100 focus-visible:ring-2 focus-visible:ring-purple-400 sm:w-auto"
              >
                Get Started
              </Link>
            </div>
          </div>
        </div>
      </section>
      <div className="mx-auto mt-6 h-px w-24 bg-gradient-to-r from-transparent via-purple-500/60 to-transparent" />
      <section className="relative px-4 py-20">
        <div className="container mx-auto">
          <div className="mb-14 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Your{" "}
              <span className="bg-gradient-to-r from-purple-300 to-violet-400 bg-clip-text text-transparent">
                Agent 
              </span>
              {" "}deserve
            </h2>
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              better than a{" "}
              <span className="bg-gradient-to-r from-purple-300 to-violet-400 bg-clip-text text-transparent">
                Terminal 
              </span>
            </h2>
            <p className="mx-auto max-w-xl py-6 text-lg leading-relaxed text-gray-400">
              YSN Code is free, open source and fast. Install it, plug in the
              harness you already pay for, and let your agents get to work.
            </p>
            <div className="mx-auto mt-6 h-px w-24 bg-gradient-to-r from-transparent via-purple-500/60 to-transparent" />
          </div>
          <div className="group/marquee relative overflow-hidden py-2">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-[#0a0612] to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-[#0a0612] to-transparent"
            />
            <div className="animate-marquee flex w-max gap-6 group-hover/marquee:[animation-play-state:paused]">
              {[...PLUGIN, ...PLUGIN].map(({ icon, title, login }: PlugIn, index: number) => (
                <article
                  key={`${title}-${index}`}
                  aria-hidden={index >= PLUGIN.length ? true : undefined}
                  className="group card w-72 shrink-0 rounded-2xl border border-purple-500/15 bg-[#120b1f]/70 backdrop-blur-sm shadow-[0_4px_24px_rgba(0,0,0,0.4)] transition-all duration-300 hover:-translate-y-1 hover:border-purple-500/40 hover:shadow-[0_8px_40px_rgba(139,92,246,0.2)]"
                >
                  <div className="card-body gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-purple-600/25 to-violet-800/25 text-xl ring-1 ring-purple-500/25 transition-shadow group-hover:shadow-[0_0_18px_rgba(139,92,246,0.35)]">
                      <img src={icon} alt={title} className="h-8" />
                    </span>
                    <h3 className="card-title text-lg text-purple-300">{title}</h3>
                    <div className="badge mt-auto w-fit rounded-lg border-purple-500/30 bg-purple-500/10 px-3 py-2.5 font-mono text-xs text-purple-300">
                      {login}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
