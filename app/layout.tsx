import type { Metadata, Viewport } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: {
    default: "TaliBCode",
    template: "%s | TaliBCode",
  },
  description:
    "TaliBCode is an open-source platform for building with coding agents — learn, build, and lead your agent.",
  applicationName: "TaliBCode",
};

export const viewport: Viewport = {
  themeColor: "#0a0612",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="flex min-h-screen flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-panel focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-ink focus:shadow-glow focus:ring-2 focus:ring-brand"
        >
          Skip to content
        </a>
        <div
          aria-hidden="true"
          className="cosmic-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden"
        />
        <Header />
        <main id="main-content" className="relative z-10 flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
