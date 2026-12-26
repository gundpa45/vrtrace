import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ExternalLink, Sparkles } from "lucide-react";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "Pulse — AI Demo App powered by VRTrace",
  description: "Live end-user AI assistant instrumented with VRTrace, Groq, Gemini, and Neon Postgres.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-white font-sans text-[#0b0b0f]">
        <header className="sticky top-0 z-20 border-b border-zinc-200/80 bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0b0b0f] text-white">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <span className="text-[15px] font-semibold tracking-tight text-[#0b0b0f]">
                Pulse AI
              </span>
              <span className="rounded-full bg-[#f4f4f5] px-2 py-0.5 text-[11px] font-medium text-zinc-500">
                VRTrace demo app
              </span>
            </div>

            <a
              href="http://localhost:3001"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
            >
              <span>Open VRTrace Dashboard</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </header>

        <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">{children}</main>
      </body>
    </html>
  );
}
