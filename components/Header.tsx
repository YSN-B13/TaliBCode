"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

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
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const isActive = (href: string) => pathname.startsWith(href);

  useEffect(() => {
    if (!isMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-brand/15 bg-canvas/80 shadow-glow-sm backdrop-blur-xl">
      <div className="navbar mx-auto min-h-16 max-w-7xl gap-2 px-4 sm:px-6 lg:px-8">
        <div className="navbar-start gap-1">
          <div
            ref={menuRef}
            className={`dropdown md:hidden ${
              isMenuOpen ? "dropdown-open" : "dropdown-close"
            }`}
          >
            <button
              type="button"
              aria-label={
                isMenuOpen ? "Close navigation menu" : "Open navigation menu"
              }
              aria-expanded={isMenuOpen}
              aria-controls="mobile-menu"
              onClick={() => setIsMenuOpen((open) => !open)}
              className="btn btn-ghost btn-square btn-sm h-10 w-10 text-brand hover:bg-brand/10 hover:text-brand-soft focus-visible:ring-2 focus-visible:ring-brand"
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
            </button>
            <ul
              id="mobile-menu"
              className="menu menu-sm dropdown-content z-[60] mt-3 w-56 rounded-2xl border border-brand/20 bg-panel/95 p-2 shadow-glow-lg backdrop-blur-xl"
            >
              {NAV_LINKS.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={isActive(href) ? "page" : undefined}
                    onClick={() => setIsMenuOpen(false)}
                    className={`rounded-lg py-2.5 transition-colors ${
                      isActive(href)
                        ? "bg-brand/15 font-medium text-brand"
                        : "text-muted hover:bg-brand/10 hover:text-ink"
                    }`}
                  >
                    {label}
                  </Link>
                </li>
              ))}
              <li aria-hidden="true">
                <div className="my-1 h-px bg-brand/15" />
              </li>
              <li>
                <Link
                  href="/login"
                  onClick={() => setIsMenuOpen(false)}
                  className="rounded-lg py-2.5 text-muted transition-colors hover:bg-brand/10 hover:text-ink"
                >
                  Login
                </Link>
              </li>
              <li>
                <Link
                  href="/signin"
                  onClick={() => setIsMenuOpen(false)}
                  className="rounded-lg bg-gradient-to-r from-brand-strong to-violet-600 py-2.5 font-medium text-white transition-all hover:from-brand hover:to-violet-500"
                >
                  Sign in
                </Link>
              </li>
            </ul>
          </div>
          <Link
            href="/"
            aria-label="TaliBCode home"
            className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-brand/5 focus-visible:ring-2 focus-visible:ring-brand"
          >
            <span
              aria-hidden="true"
              className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-strong to-violet-700 text-sm font-extrabold text-white shadow-glow-sm"
            >
              T
            </span>
            <span className="text-gradient-brand text-xl font-bold tracking-tight sm:text-2xl">
              TaliBCode
            </span>
          </Link>
        </div>
        <nav
          className="navbar-center hidden md:flex"
          aria-label="Main navigation"
        >
          <ul className="flex items-center gap-1">
            {NAV_LINKS.map(({ href, label }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={isActive(href) ? "page" : undefined}
                  className={`relative rounded-xl px-4 py-2 text-sm font-medium transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-brand lg:text-base ${
                    isActive(href)
                      ? "bg-brand/10 text-brand shadow-[inset_0_0_12px_rgba(139,92,246,0.15)]"
                      : "text-muted hover:bg-brand/10 hover:text-ink"
                  }`}
                >
                  {label}
                  {isActive(href) && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 -bottom-0.5 h-px bg-gradient-to-r from-transparent via-brand to-transparent shadow-[0_0_8px_rgba(167,139,250,0.8)]"
                    />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="navbar-end gap-2">
          <Link
            href="/login"
            className="btn btn-ghost btn-sm hidden rounded-xl text-muted hover:bg-brand/10 hover:text-ink focus-visible:ring-2 focus-visible:ring-brand sm:inline-flex"
          >
            Login
          </Link>
          <Link
            href="/signin"
            className="btn btn-sm rounded-xl border-none bg-gradient-to-r from-brand-strong to-violet-600 px-4 text-white shadow-glow-sm transition-all duration-200 hover:-translate-y-px hover:from-brand hover:to-violet-500 hover:shadow-glow focus-visible:ring-2 focus-visible:ring-brand"
          >
            Sign in
          </Link>
        </div>
      </div>
    </header>
  );
}
