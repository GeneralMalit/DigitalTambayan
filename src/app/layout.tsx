import { Caveat, Kalam } from "next/font/google";
import React from "react";
import "./globals.css";
import { APP_VERSION } from "@/lib/appMeta";

const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
});

const kalam = Kalam({
  variable: "--font-kalam",
  subsets: ["latin"],
  weight: ["300", "400", "700"],
  display: "swap",
});

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Digital Tambayan",
  description: "A community chat platform built with Next.js and Supabase",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${caveat.variable} ${kalam.variable} font-sans antialiased`}
        suppressHydrationWarning={true}
      >
        <div className="h-screen flex flex-col overflow-hidden text-pencil">
          <main className="flex-1 relative overflow-hidden">
            {children}
          </main>
          <footer className="shrink-0 w-full py-1 text-center font-hand text-sm text-graphite paper border-t-2 border-dashed border-pencil/20">
            (c) 2026 Digital Tambayan by General Malit - v{APP_VERSION}
          </footer>
        </div>
      </body>
    </html>
  );
}
