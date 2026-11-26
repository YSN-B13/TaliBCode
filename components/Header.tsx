"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";


interface NavLink {
    href: string;
    label: string;
}

const NAV_LINKS: NavLink[] = [
    { href: "/provider", label: "Provider" },
    { href: "/dashboard", label: "Dashboard" },
    { href: "/chat", label: "Chats" },
];


export default function Header() {
    const pathname: string = usePathname();
    const isActive = (href: string): boolean =>pathname.startsWith(href);

    return (
        <header className="sticky top-0 z-50">
            <div className="navbar border-b border-purple-500/15 bg-[#0a0612]/80 backdrop-blur-xl shadow-[0_4px_30px_rgba(139,92,246,0.12)] px-4 lg:px-8 min-h-16">
                <div className="navbar-start gap-1">
                    <div className="dropdown">
                        <div
                            tabIndex={0}
                            role="button"
                            aria-label="Open navigation menu"
                            className="btn btn-ghost btn-square lg:hidden text-purple-200 hover:bg-purple-500/10 hover:text-purple-300 focus-visible:ring-2 focus-visible:ring-purple-500"
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="h-5 w-5"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                aria-hidden="true"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="2"
                                    d="M4 6h16M4 12h8m-8 6h16"
                                />
                            </svg>
                        </div>
                        <ul
                            tabIndex={0}
                            className="menu menu-sm dropdown-content z-[60] mt-3 w-56 rounded-2xl border border-purple-500/20 bg-[#120b1f]/95 backdrop-blur-xl p-2 shadow-[0_8px_40px_rgba(139,92,246,0.25)]"
                        >
                            {NAV_LINKS.map(({ href, label }: NavLink) => (
                                <li key={label}>
                                    <Link
                                        href={href}
                                        className={`rounded-lg py-2.5 transition-colors ${
                                            isActive(href)
                                                ? "bg-purple-500/15 text-purple-300 font-medium"
                                                : "text-gray-300 hover:bg-purple-500/10 hover:text-purple-200"
                                        }`}
                                    >
                                        {label}
                                    </Link>
                                </li>
                            ))}
                            <div className="my-1 h-px bg-purple-500/15" />
                            <li>
                                <Link
                                    href="/login"
                                    className="rounded-lg py-2.5 text-gray-300 hover:bg-purple-500/10 hover:text-purple-200"
                                >
                                    Login
                                </Link>
                            </li>
                            <li>
                                <Link
                                    href="/signin"
                                    className="rounded-lg py-2.5 font-medium text-white bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-500 hover:to-violet-500"
                                >
                                    Sign in
                                </Link>
                            </li>
                        </ul>
                    </div>
                    <Link
                        href="/"
                        className="group flex items-center gap-2 rounded-xl px-3 py-2 text-2xl font-bold tracking-tight transition-all hover:bg-purple-500/5 focus-visible:ring-2 focus-visible:ring-purple-500"
                    >
                        <span className="bg-gradient-to-r from-purple-300 via-violet-200 to-purple-400 bg-clip-text text-transparent">
                            YSNCode
                        </span>
                    </Link>
                </div>
                <nav className="navbar-center hidden lg:flex" aria-label="Main navigation">
                    <ul className="flex items-center gap-1 px-1">
                        {NAV_LINKS.map(({ href, label }: NavLink) => (
                            <li key={label}>
                                <Link
                                    href={href}
                                    aria-current={isActive(href) ? "page" : undefined}
                                    className={`relative rounded-xl px-4 py-2 text-base font-medium transition-all duration-200 focus-visible:ring-2 focus-visible:ring-purple-500 ${
                                        isActive(href)
                                            ? "text-purple-300 bg-purple-500/10 shadow-[inset_0_0_12px_rgba(139,92,246,0.15)]"
                                            : "text-gray-400 hover:text-purple-200 hover:bg-purple-500/10"
                                    }`}
                                >
                                    {label}
                                    {isActive(href) && (
                                        <span className="absolute inset-x-3 -bottom-0.5 h-px bg-gradient-to-r from-transparent via-purple-400 to-transparent shadow-[0_0_8px_rgba(167,139,250,0.8)]" />
                                    )}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>
                <div className="navbar-end gap-2">
                    <Link
                        href="/login"
                        className="hidden sm:inline-flex btn btn-ghost btn-base rounded-xl text-gray-300 hover:bg-purple-500/10 hover:text-purple-200 focus-visible:ring-2 focus-visible:ring-purple-500"
                    >
                        Login
                    </Link>
                    <Link
                        href="/signin"
                        className="btn btn-base rounded-xl border-none px-5 text-white bg-gradient-to-r from-purple-600 to-violet-600 shadow-[0_0_20px_rgba(139,92,246,0.35)] transition-all duration-200 hover:from-purple-500 hover:to-violet-500 hover:shadow-[0_0_28px_rgba(139,92,246,0.55)] hover:-translate-y-px focus-visible:ring-2 focus-visible:ring-purple-400"
                    >
                        Sign in
                    </Link>
                </div>
            </div>
            <div className="h-px w-full bg-gradient-to-r from-transparent via-purple-500/40 to-transparent" />
        </header>
    );
}
