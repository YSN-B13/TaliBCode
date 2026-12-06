import type { ReactNode } from "react";

const VIBE_POINTS = [
  "Scattered context",
  "Repeated prompting",
  "Fragmented workflows",
  "Trial-and-error development",
];

const STRUCTURE_POINTS = [
  "Organized project context",
  "Structured instructions",
  "Consistent workflows",
  "More focused development",
];

const HEAD_PATH =
  "M82 284V252C60 233 48 205 48 168C48 105 91 62 150 62C206 62 244 100 244 151C244 165 241 176 248 185C255 194 269 200 272 209C275 217 268 221 256 224L241 228C244 238 245 249 238 257C231 265 220 265 212 258C205 252 198 251 192 252V282C192 288 188 292 181 292H93C87 292 82 289 82 284Z";

const CHAOS_LINES = [
  "M58 132C86 94 136 74 166 98C194 121 162 151 132 136C102 121 98 88 131 76C164 64 204 88 222 119",
  "M76 171C61 141 97 121 123 144C148 167 111 191 87 174C62 157 82 127 111 122C140 117 162 143 147 164C132 185 101 189 88 166",
  "M178 130C205 106 236 127 227 153C218 179 183 169 180 147C177 124 208 112 232 130",
  "M68 209C104 184 132 222 160 204C188 186 209 211 241 195",
  "M71 100C52 124 77 149 100 136C123 122 107 97 84 106C61 115 57 156 83 175",
  "M91 235C129 214 155 246 185 228C214 210 232 234 251 219",
  "M110 114C150 95 171 126 150 144C129 162 95 149 100 125C105 101 145 97 172 113",
  "M197 184C217 172 239 185 234 201C229 217 207 219 197 206C187 193 199 179 215 178",
  "M62 188C89 168 111 196 123 217C135 238 157 229 170 215",
  "M164 87C187 74 214 84 224 103",
];

const CHAOS_NODES = [
  [131, 76],
  [147, 164],
  [227, 153],
  [84, 106],
  [100, 136],
  [172, 113],
  [197, 206],
  [251, 219],
  [123, 217],
  [222, 119],
];

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      className="h-3 w-3"
      aria-hidden="true"
    >
      <path
        d="m5 10 3.2 3.2L15 6.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CrossIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      className="h-3 w-3"
      aria-hidden="true"
    >
      <path
        d="M6.5 6.5l7 7m0-7-7 7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Point({
  children,
  positive = false,
}: {
  children: ReactNode;
  positive?: boolean;
}) {
  return (
    <li className="flex items-start gap-2.5 text-sm leading-snug text-muted">
      <span
        className={`mt-px grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
          positive
            ? "border-brand/35 bg-brand/10 text-brand-soft"
            : "border-white/10 bg-white/[0.03] text-subtle"
        }`}
      >
        {positive ? <CheckIcon /> : <CrossIcon />}
      </span>
      <span>{children}</span>
    </li>
  );
}

function ChaoticHead() {
  return (
    <svg
      viewBox="20 42 280 260"
      className="h-full w-auto"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="vibe-aura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.16" />
          <stop offset="65%" stopColor="#8b5cf6" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="vibe-head-fill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#100a1c" />
          <stop offset="55%" stopColor="#0b0714" />
          <stop offset="100%" stopColor="#080510" />
        </linearGradient>
        <linearGradient id="vibe-scrawl" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8d84a0" />
          <stop offset="48%" stopColor="#e9e2f8" />
          <stop offset="100%" stopColor="#a78bfa" />
        </linearGradient>
        <clipPath id="vibe-head-clip">
          <path d={HEAD_PATH} />
        </clipPath>
      </defs>

      <ellipse cx="158" cy="178" rx="132" ry="112" fill="url(#vibe-aura)" />

      <path
        d={HEAD_PATH}
        fill="url(#vibe-head-fill)"
        stroke="rgba(182,172,200,0.2)"
        strokeWidth="1.4"
      />

      <g
        clipPath="url(#vibe-head-clip)"
        fill="none"
        stroke="url(#vibe-scrawl)"
        strokeLinecap="round"
      >
        {CHAOS_LINES.map((line, index) => (
          <path
            key={line}
            d={line}
            strokeWidth={index % 3 === 0 ? 1.5 : 1}
            opacity={index % 2 === 0 ? 0.46 : 0.28}
          />
        ))}

        <path
          d="M84 141c20-20 48 5 32 22-16 17-45 0-31-19 13-17 48-18 67 0"
          strokeWidth="2"
          opacity="0.58"
        />
        <path
          d="M106 193c20-12 39 14 24 27-15 13-40-1-30-18 9-15 40-14 54 3"
          strokeWidth="1.7"
          opacity="0.5"
        />
      </g>

      <g clipPath="url(#vibe-head-clip)">
        {CHAOS_NODES.map(([cx, cy]) => (
          <circle
            key={`${cx}-${cy}`}
            cx={cx}
            cy={cy}
            r="1.8"
            fill="#ddd3f5"
            opacity="0.6"
          />
        ))}
      </g>

      <path
        d="M134 163c-13-5-22 8-17 22 5 13 18 20 27 13 6-5 5-14 0-19"
        fill="none"
        stroke="rgba(182,172,200,0.22)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function StructuredHead() {
  return (
    <svg
      viewBox="20 42 280 260"
      className="h-full w-auto -scale-x-100"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="structure-aura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.24" />
          <stop offset="62%" stopColor="#8b5cf6" stopOpacity="0.07" />
          <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="structure-head-fill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#170e2b" />
          <stop offset="55%" stopColor="#0e081a" />
          <stop offset="100%" stopColor="#090512" />
        </linearGradient>
        <linearGradient id="structure-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f5f3ff" />
          <stop offset="48%" stopColor="#c4b5fd" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
        <radialGradient id="structure-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f5f3ff" />
          <stop offset="40%" stopColor="#c4b5fd" />
          <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.2" />
        </radialGradient>
        <clipPath id="structure-head-clip">
          <path d={HEAD_PATH} />
        </clipPath>
      </defs>

      <ellipse cx="158" cy="176" rx="138" ry="118" fill="url(#structure-aura)" />

      <path
        d={HEAD_PATH}
        fill="url(#structure-head-fill)"
        stroke="rgba(167,139,250,0.38)"
        strokeWidth="1.5"
      />

      <g
        clipPath="url(#structure-head-clip)"
        fill="none"
        stroke="url(#structure-ring)"
      >
        <circle cx="146" cy="153" r="29" strokeWidth="1.2" opacity="0.85" />
        <circle cx="146" cy="153" r="51" strokeWidth="1" opacity="0.58" />
        <circle cx="146" cy="153" r="73" strokeWidth="0.9" opacity="0.4" />
        <circle
          cx="146"
          cy="153"
          r="94"
          strokeWidth="1"
          strokeDasharray="1.5 8"
          opacity="0.5"
        />
        <g strokeWidth="0.8" opacity="0.2">
          <path d="M146 58v190M52 153h188M80 87l132 132M212 87 80 219" />
        </g>
      </g>

      <g clipPath="url(#structure-head-clip)">
        <g className="comparison-orbit">
          <circle
            cx="146"
            cy="153"
            r="88"
            fill="none"
            stroke="rgba(196,181,253,0.45)"
            strokeWidth="1"
            strokeDasharray="2 10"
          />
          <circle cx="146" cy="65" r="2.6" fill="#ddd6fe" />
          <circle cx="231" cy="163" r="1.8" fill="#a78bfa" />
          <circle cx="61" cy="141" r="1.5" fill="#c4b5fd" opacity="0.8" />
        </g>

        <g fill="#c4b5fd">
          <circle cx="146" cy="124" r="1.7" opacity="0.85" />
          <circle cx="175" cy="153" r="1.4" opacity="0.65" />
          <circle cx="146" cy="182" r="1.4" opacity="0.65" />
          <circle cx="117" cy="153" r="1.7" opacity="0.85" />
          <circle cx="189" cy="106" r="1.3" opacity="0.5" />
          <circle cx="103" cy="200" r="1.3" opacity="0.45" />
        </g>
      </g>

      <circle
        cx="146"
        cy="153"
        r="17"
        fill="none"
        stroke="rgba(196,181,253,0.22)"
        strokeWidth="1"
      />
      <circle cx="146" cy="153" r="8" fill="url(#structure-core)" />
      <circle cx="146" cy="153" r="3" fill="#f5f3ff" />

      <path
        d="M134 163c-13-5-22 8-17 22 5 13 18 20 27 13 6-5 5-14 0-19"
        fill="none"
        stroke="rgba(167,139,250,0.28)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ChaoticVisual() {
  return (
    <div className="relative mx-auto flex h-[15.5rem] w-full max-w-[22rem] items-center justify-center sm:h-[18rem] lg:h-[17rem] xl:h-[19rem]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
      >
        <span className="absolute left-0 top-[13%] -rotate-6 rounded-full border border-white/10 bg-canvas/70 px-2.5 py-1 text-[9px] font-medium tracking-wide text-subtle/80 backdrop-blur-sm">
          fix this
        </span>
        <span className="absolute right-0 top-[23%] rotate-3 rounded-full border border-white/10 bg-canvas/70 px-2.5 py-1 text-[9px] font-medium tracking-wide text-subtle/80 backdrop-blur-sm">
          try again
        </span>
        <span className="absolute left-[7%] top-[1%] -rotate-3 rounded-full border border-white/10 bg-canvas/70 px-2.5 py-1 text-[9px] font-medium tracking-wide text-subtle/70 backdrop-blur-sm">
          more context
        </span>
        <span className="absolute bottom-[19%] right-[3%] -rotate-2 rounded-full border border-white/10 bg-canvas/70 px-2.5 py-1 text-[9px] font-medium tracking-wide text-subtle/70 backdrop-blur-sm">
          where is…?
        </span>
        <span className="absolute bottom-[30%] left-0 rotate-2 rounded-full border border-white/10 bg-canvas/70 px-2.5 py-1 text-[9px] font-medium tracking-wide text-subtle/60 backdrop-blur-sm">
          new chat
        </span>
      </div>
      <ChaoticHead />
    </div>
  );
}

function StructuredVisual() {
  return (
    <div className="relative mx-auto flex h-[15.5rem] w-full max-w-[22rem] items-center justify-center sm:h-[18rem] lg:h-[17rem] xl:h-[19rem]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 hidden flex-col justify-center gap-2 xl:flex"
      >
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-brand/20 bg-canvas/75 px-2 py-1 text-[9px] font-medium text-brand-soft/90 backdrop-blur-sm">
          <CheckIcon />
          project context
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-brand/20 bg-canvas/75 px-2 py-1 text-[9px] font-medium text-brand-soft/80 backdrop-blur-sm">
          <CheckIcon />
          guardrails
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-brand/20 bg-canvas/75 px-2 py-1 text-[9px] font-medium text-brand-soft/70 backdrop-blur-sm">
          <CheckIcon />
          workflow
        </span>
      </div>
      <StructuredHead />
    </div>
  );
}

export default function VibeCodingComparison() {
  return (
    <section
      aria-labelledby="comparison-heading"
      className="relative px-4 py-20 sm:px-6 sm:py-24 lg:px-8"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute left-1/2 top-1/2 h-[30rem] w-[70rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-strong/[0.055] blur-[130px]" />
        <div className="absolute left-[8%] top-1/3 h-52 w-52 rounded-full bg-white/[0.025] blur-[90px]" />
        <div className="absolute right-[7%] top-1/2 h-60 w-60 rounded-full bg-accent/[0.045] blur-[100px]" />
      </div>

      <div className="relative mx-auto max-w-7xl">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand/5 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-brand">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-brand shadow-[0_0_8px_rgba(167,139,250,0.9)]"
            />
            The TaliBCode difference
          </span>
          <h2
            id="comparison-heading"
            className="mt-6 text-balance text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl lg:text-5xl"
          >
            Stop Vibe Coding.{" "}
            <span className="block text-gradient-brand">
              Start Building with Structure.
            </span>
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-relaxed text-muted sm:text-lg">
            Less chaos. More context. Better control over how you build with AI.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:mt-14 lg:grid-cols-[minmax(0,1fr)_8rem_minmax(0,1fr)] lg:items-stretch lg:gap-4">
          <article className="relative flex h-full flex-col overflow-hidden rounded-[1.65rem] border border-white/[0.08] bg-gradient-to-br from-panel/75 via-panel/40 to-canvas/50 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] sm:p-7 lg:p-6 xl:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-16 top-24 h-56 w-56 rounded-full bg-white/[0.025] blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
            />

            <div className="relative flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-subtle">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-subtle/60"
                />
                Vibe coding
              </span>
              <span className="text-[9px] font-medium uppercase tracking-[0.22em] text-subtle/80">
                Scattered
              </span>
            </div>

            <div className="relative flex flex-1 items-center py-3 sm:py-4">
              <ChaoticVisual />
            </div>

            <div className="relative">
              <h3 className="text-pretty text-xl font-semibold leading-snug text-ink sm:text-[1.35rem]">
                More prompts. More context switching.{" "}
                <span className="text-subtle">More chaos.</span>
              </h3>
              <ul
                className="mt-5 grid gap-x-5 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2"
                role="list"
              >
                {VIBE_POINTS.map((point) => (
                  <Point key={point}>{point}</Point>
                ))}
              </ul>
            </div>
          </article>

          <div
            aria-hidden="true"
            className="relative flex items-center justify-center py-1 lg:py-0"
          >
            <div className="absolute inset-x-10 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-brand/40 to-transparent lg:inset-x-0" />
            <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center">
              <span className="comparison-flow-dot" />
              <span className="comparison-flow-dot [animation-delay:1.2s]" />
              <span className="comparison-flow-dot [animation-delay:2.4s]" />
            </div>
            <div className="relative z-10 flex flex-col items-center gap-2">
              <span className="text-[9px] font-semibold uppercase tracking-[0.28em] text-subtle/80">
                the shift
              </span>
              <span className="relative grid h-14 w-14 place-items-center rounded-2xl border border-brand/40 bg-gradient-to-br from-brand-strong to-violet-700 text-lg font-extrabold text-white shadow-glow ring-4 ring-canvas/70">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-2xl bg-brand/25 blur-xl"
                />
                <span className="relative">T</span>
              </span>
            </div>
          </div>

          <article className="relative flex h-full flex-col overflow-hidden rounded-[1.65rem] border border-brand/25 bg-gradient-to-br from-brand-strong/[0.11] via-panel/60 to-canvas/50 p-5 shadow-glow-sm ring-1 ring-inset ring-white/[0.025] sm:p-7 lg:p-6 xl:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 top-16 h-64 w-64 rounded-full bg-brand-strong/10 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-brand/55 to-transparent"
            />

            <div className="relative flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-soft">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-brand shadow-[0_0_8px_rgba(167,139,250,0.9)]"
                />
                With TaliBCode
              </span>
              <span className="text-[9px] font-medium uppercase tracking-[0.22em] text-brand/85">
                Structured
              </span>
            </div>

            <div className="relative flex flex-1 items-center py-3 sm:py-4">
              <StructuredVisual />
            </div>

            <div className="relative">
              <h3 className="text-pretty text-xl font-semibold leading-snug text-ink sm:text-[1.35rem]">
                Structured context. Clear workflows.{" "}
                <span className="text-gradient-brand">
                  Better development.
                </span>
              </h3>
              <ul
                className="mt-5 grid gap-x-5 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2"
                role="list"
              >
                {STRUCTURE_POINTS.map((point) => (
                  <Point key={point} positive>
                    {point}
                  </Point>
                ))}
              </ul>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
