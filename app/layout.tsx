import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/shared/Navbar";
import ConditionalMain from "@/components/shared/ConditionalMain";
import { Toaster } from "react-hot-toast";
import { Barlow_Condensed, Share_Tech_Mono } from "next/font/google";
import DemoPill from "@/components/shared/DemoPill";

const headerFont = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-header",
});

const monoFont = Share_Tech_Mono({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "DispatchAI",
  description: "Real-time emergency response orchestration for India (112).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${headerFont.variable} ${monoFont.variable} min-h-screen bg-[color:var(--bg)] text-slate-100 antialiased`}
      >
        <div className="relative flex min-h-screen flex-col">
          <Navbar />
          <ConditionalMain>{children}</ConditionalMain>
          <Toaster position="top-right" />
          <DemoPill />
        </div>
      </body>
    </html>
  );
}

