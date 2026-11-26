import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "YSNCode",
  description: "A Coding Agent",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <Header />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -top-32 left-1/2 h-[500px] w-[700px] -translate-x-1/2 rounded-full bg-purple-600/20 blur-[120px]" />
          <div className="absolute top-[45%] -left-40 h-96 w-96 rounded-full bg-violet-800/15 blur-[100px]" />
          <div
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "radial-gradient(1px 1px at 20% 30%, rgba(255,255,255,0.5) 0, transparent 100%), radial-gradient(1px 1px at 70% 15%, rgba(216,180,254,0.6) 0, transparent 100%), radial-gradient(1.5px 1.5px at 40% 70%, rgba(255,255,255,0.35) 0, transparent 100%), radial-gradient(1px 1px at 85% 55%, rgba(196,181,253,0.5) 0, transparent 100%), radial-gradient(1px 1px at 10% 85%, rgba(255,255,255,0.4) 0, transparent 100%), radial-gradient(1.5px 1.5px at 55% 45%, rgba(233,213,255,0.4) 0, transparent 100%)",
              backgroundSize: "550px 550px",
            }}
          />
        </div>
          <main className="flex-1">{children}</main>
            <Footer />
      </body>
    </html>
  );
}
