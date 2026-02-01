import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Newsreader, Instrument_Serif } from "next/font/google";
import { ConditionalFooter } from "@/components/conditional-footer";
import {
  ConditionalNavbar,
  MainContent,
} from "@/components/conditional-navbar";
import { Providers } from "./providers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Paytato - Payment Orchestration",
  description: "Modern payment orchestration for AI agents",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} ${newsreader.variable} ${instrumentSerif.variable} font-sans`}
        suppressHydrationWarning
      >
        <Providers>
          <div className="min-h-screen bg-background text-foreground">
            <ConditionalNavbar />
            <MainContent>{children}</MainContent>
            <ConditionalFooter />
          </div>
        </Providers>
      </body>
    </html>
  );
}
