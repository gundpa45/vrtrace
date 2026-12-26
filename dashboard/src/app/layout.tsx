import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { auth } from "@/lib/auth/server";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

export const dynamic = "force-dynamic";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "VRTrace — AI Agent Black Box",
  description: "Inspect LLM runs, spans, fallbacks, latencies, and costs stored in Neon Postgres.",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { data: session } = await auth.getSession().catch(() => ({ data: null }));
  const user = session?.user
    ? { name: session.user.name, email: session.user.email }
    : null;

  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-white font-sans text-[#0b0b0f]">
        <AppShell user={user}>{children}</AppShell>
      </body>
    </html>
  );
}
