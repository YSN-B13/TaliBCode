import Link from "next/link";

interface FooterSection {
    title: string;
    links: string[];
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

export default function Footer() {
    const currentYear = new Date().getFullYear();

    return (
        <footer
            className="relative mt-24 overflow-hidden border-t border-purple-500/20 bg-black"
            aria-label="Site footer"
        >
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
            >
                <div className="absolute -top-32 left-1/2 h-64 w-[600px] -translate-x-1/2 rounded-full bg-purple-600/20 blur-[120px]" />
                <div className="absolute bottom-0 left-10 h-40 w-40 rounded-full bg-violet-500/10 blur-[80px]" />
                <div className="absolute bottom-10 right-10 h-48 w-48 rounded-full bg-fuchsia-500/10 blur-[100px]" />
            </div>
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(circle_at_1px_1px,rgba(168,85,247,0.25)_1px,transparent_0)] [background-size:32px_32px]"
            />
            <div className="relative mx-auto max-w-7xl px-6 py-16 sm:px-8 lg:px-10">
                <div className="grid grid-cols-2 gap-10 md:grid-cols-6 lg:gap-12">
                <div className="col-span-2">
                    <Link
                        href="/"
                        className="group flex items-center gap-2 rounded-xl px-3 py-2 text-2xl font-bold tracking-tight transition-all hover:bg-purple-500/5 focus-visible:ring-2 focus-visible:ring-purple-500"
                    >
                        <span className="bg-gradient-to-r from-purple-300 via-violet-200 to-purple-400 bg-clip-text text-transparent">
                            YSNCode
                        </span>
                    </Link>
                    <p className="mt-4 max-w-xs text-sm leading-relaxed text-purple-100/60">
                        Crafting elegant digital experiences at the intersection of design
                        and technology — powered by the cosmos.
                    </p>
                    <div className="mt-6 flex items-center gap-3">
                    {[
                        { label: "Twitter", path: "M22 5.8a8.5 8.5 0 0 1-2.4.7 4.2 4.2 0 0 0 1.8-2.3 8.4 8.4 0 0 1-2.6 1A4.1 4.1 0 0 0 11.7 9a11.7 11.7 0 0 1-8.5-4.3 4.1 4.1 0 0 0 1.3 5.5 4 4 0 0 1-1.9-.5v.1a4.1 4.1 0 0 0 3.3 4 4.2 4.2 0 0 1-1.8.1 4.1 4.1 0 0 0 3.8 2.9A8.3 8.3 0 0 1 2 18.6a11.7 11.7 0 0 0 6.3 1.8c7.6 0 11.7-6.3 11.7-11.7v-.5A8.3 8.3 0 0 0 22 5.8z" },
                        { label: "GitHub", path: "M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.8v2.6c0 .3.2.6.7.5A10 10 0 0 0 12 2z" },
                        { label: "LinkedIn", path: "M20 3H4a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1zM8.3 18.3H5.7V9.7h2.6v8.6zM7 8.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm11.3 9.8h-2.6v-4.2c0-1 0-2.3-1.4-2.3s-1.6 1.1-1.6 2.2v4.3h-2.6V9.7h2.5v1.2h.1a2.8 2.8 0 0 1 2.5-1.4c2.7 0 3.2 1.8 3.2 4v4.8z" },
                    ].map(({ label, path }) => (
                        <a
                        key={label}
                        href="#"
                        aria-label={label}
                        className="group relative flex h-9 w-9 items-center justify-center rounded-full border border-purple-500/20 bg-purple-500/5 text-purple-200/70 transition-all duration-300 hover:border-purple-400/50 hover:bg-purple-500/10 hover:text-white hover:shadow-[0_0_15px_rgba(168,85,247,0.4)] focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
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
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-purple-300">
                        {title}
                    </h3>
                    <ul className="flex flex-col gap-2.5" role="list">
                        {links.map((link) => (
                        <li key={link}>
                            <Link
                            href={`/${link.toLowerCase().replace(/\s+/g, "-")}`}
                            className="group relative inline-flex items-center text-sm text-purple-100/60 transition-colors duration-200 hover:text-white focus:outline-none focus-visible:text-white focus-visible:ring-2 focus-visible:ring-purple-500 focus-visible:ring-offset-2 focus-visible:ring-offset-black rounded-sm"
                            >
                            <span className="absolute -left-3 top-1/2 h-1 w-1 -translate-y-1/2 rounded-full bg-purple-400 opacity-0 blur-[1px] transition-all duration-300 group-hover:opacity-100 group-hover:blur-none group-hover:shadow-[0_0_8px_rgba(168,85,247,0.8)]" />
                            {link}
                            </Link>
                        </li>
                        ))}
                    </ul>
                    </div>
                ))}
                </div>
                <div
                aria-hidden="true"
                className="mt-14 h-px w-full bg-gradient-to-r from-transparent via-purple-500/40 to-transparent"
                />
                <div className="mt-8 flex flex-col items-center justify-between gap-4 sm:flex-row">
                <p className="text-xs text-purple-100/50">
                    © {currentYear} Nebula. All rights reserved.
                </p>
                <div className="flex items-center gap-6 text-xs text-purple-100/50">
                    <a
                    href="#"
                    className="transition-colors hover:text-purple-200 focus:outline-none focus-visible:text-purple-200 focus-visible:underline"
                    >
                    Cookie Preferences
                    </a>
                    <a
                    href="#"
                    className="transition-colors hover:text-purple-200 focus:outline-none focus-visible:text-purple-200 focus-visible:underline"
                    >
                    Sitemap
                    </a>
                    <span className="flex items-center gap-1.5">
                    <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-purple-400 opacity-60" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-purple-500" />
                    </span>
                    All systems operational
                    </span>
                </div>
                </div>
            </div>
        </footer>
    );
}
