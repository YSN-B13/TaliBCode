import { cacheLife } from "next/cache";
import Link from "next/link";

interface FooterSection {
  title: string;
  links: string[];
}

interface SocialLink {
  label: string;
  path: string;
}

const SECTIONS: FooterSection[] = [
  {
    title: "Product",
    links: ["Features", "Pricing", "Docs"],
  },
  {
    title: "Company",
    links: ["About", "Blog", "Careers"],
  },
  {
    title: "Resources",
    links: ["Community", "Help Center", "Guides"],
  },
  {
    title: "Legal",
    links: ["Privacy", "Terms"],
  },
];

const SOCIAL_LINKS: SocialLink[] = [
  {
    label: "Twitter",
    path: "M22 5.8a8.5 8.5 0 0 1-2.4.7 4.2 4.2 0 0 0 1.8-2.3 8.4 8.4 0 0 1-2.6 1A4.1 4.1 0 0 0 11.7 9a11.7 11.7 0 0 1-8.5-4.3 4.1 4.1 0 0 0 1.3 5.5 4 4 0 0 1-1.9-.5v.1a4.1 4.1 0 0 0 3.3 4 4.2 4.2 0 0 1-1.8.1 4.1 4.1 0 0 0 3.8 2.9A8.3 8.3 0 0 1 2 18.6a11.7 11.7 0 0 0 6.3 1.8c7.6 0 11.7-6.3 11.7-11.7v-.5A8.3 8.3 0 0 0 22 5.8z",
  },
  {
    label: "GitHub",
    path: "M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.8v2.6c0 .3.2.6.7.5A10 10 0 0 0 12 2z",
  },
  {
    label: "LinkedIn",
    path: "M20 3H4a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1zM8.3 18.3H5.7V9.7h2.6v8.6zM7 8.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm11.3 9.8h-2.6v-4.2c0-1 0-2.3-1.4-2.3s-1.6 1.1-1.6 2.2v4.3h-2.6V9.7h2.5v1.2h.1a2.8 2.8 0 0 1 2.5-1.4c2.7 0 3.2 1.8 3.2 4v4.8z",
  },
];

async function getCurrentYear() {
  "use cache";
  cacheLife("days");

  return new Date().getFullYear();
}

export default async function Footer() {
  const currentYear = await getCurrentYear();

  return (
    <footer
      className="relative z-10 mt-20 overflow-hidden border-t border-brand/15 bg-canvas-deep sm:mt-24"
      aria-label="Site footer"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-32 left-1/2 h-64 w-[600px] -translate-x-1/2 rounded-full bg-brand-strong/20 blur-[120px]" />
        <div className="absolute bottom-0 left-10 h-40 w-40 rounded-full bg-brand/10 blur-[80px]" />
        <div className="absolute bottom-10 right-10 h-48 w-48 rounded-full bg-accent/10 blur-[100px]" />
      </div>
      <div
        aria-hidden="true"
        className="dot-grid pointer-events-none absolute inset-0 opacity-40"
      />
      <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:grid-cols-6 lg:gap-12">
          <div className="col-span-2 sm:col-span-4 lg:col-span-2">
            <Link
              href="/"
              aria-label="TaliBCode home"
              className="inline-flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-brand/5 focus-visible:ring-2 focus-visible:ring-brand"
            >
              <span
                aria-hidden="true"
                className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-strong to-violet-700 text-sm font-extrabold text-white shadow-glow-sm"
              >
                T
              </span>
              <span className="text-gradient-brand text-2xl font-bold tracking-tight">
                TaliBCode
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-pretty text-sm leading-relaxed text-muted">
              Learn, build, and lead your coding agents from one elegant
              workspace.
            </p>
            <div className="mt-6 flex items-center gap-3">
              {SOCIAL_LINKS.map(({ label, path }) => (
                <a
                  key={label}
                  href="#"
                  aria-label={label}
                  className="group flex h-9 w-9 items-center justify-center rounded-full border border-brand/20 bg-brand/5 text-brand/70 transition-all duration-300 hover:border-brand/50 hover:bg-brand/10 hover:text-white hover:shadow-glow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas-deep"
                >
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d={path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>
          {SECTIONS.map(({ title, links }) => (
            <div key={title} className="flex flex-col gap-3">
              <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
                {title}
              </h3>
              <ul className="flex flex-col gap-2.5" role="list">
                {links.map((link) => (
                  <li key={link}>
                    <Link
                      href={`/${link.toLowerCase().replace(/\s+/g, "-")}`}
                      className="group relative inline-flex items-center rounded-sm text-sm text-muted transition-colors duration-200 hover:text-ink focus:outline-none focus-visible:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas-deep"
                    >
                      <span className="absolute -left-3 top-1/2 h-1 w-1 -translate-y-1/2 rounded-full bg-brand opacity-0 blur-[1px] transition-all duration-300 group-hover:opacity-100 group-hover:blur-none group-hover:shadow-[0_0_8px_rgba(168,85,247,0.8)]" />
                      {link}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div aria-hidden="true" className="divider-glow mt-12 h-px w-full" />
        <div className="mt-8 flex flex-col items-center justify-between gap-4 text-xs text-subtle sm:flex-row">
          <p>© {currentYear} TaliBCode. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <a
              href="#"
              className="transition-colors hover:text-brand-soft focus:outline-none focus-visible:text-brand-soft focus-visible:underline"
            >
              Cookie Preferences
            </a>
            <a
              href="#"
              className="transition-colors hover:text-brand-soft focus:outline-none focus-visible:text-brand-soft focus-visible:underline"
            >
              Sitemap
            </a>
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-strong" />
              </span>
              All systems operational
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
