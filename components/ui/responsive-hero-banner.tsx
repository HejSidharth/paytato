"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Menu, Play, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface NavLink {
  label: string;
  href: string;
  isActive?: boolean;
}

export interface Partner {
  logoUrl: string;
  href: string;
}

export interface ResponsiveHeroBannerProps {
  logoUrl?: string;
  backgroundImageUrl?: string;
  navLinks?: NavLink[];
  ctaButtonText?: string;
  ctaButtonHref?: string;
  badgeText?: string;
  badgeLabel?: string;
  title?: string;
  titleLine2?: string;
  description?: string;
  primaryButtonText?: string;
  primaryButtonHref?: string;
  secondaryButtonText?: string;
  secondaryButtonHref?: string;
  partnersTitle?: string;
  partners?: Partner[];
  /** Slot for custom nav CTA (e.g. SignInButton) instead of ctaButtonHref */
  ctaSlot?: React.ReactNode;
  /** Slot for primary hero button (e.g. SignInButton or Link based on auth) */
  primarySlot?: React.ReactNode;
}

const DEFAULT_LOGO_URL =
  "https://hoirqrkdgbmvpwutwuwj.supabase.co/storage/v1/object/public/assets/assets/febf2421-4a9a-42d6-871d-ff4f9518021c_1600w.png";
const DEFAULT_BACKGROUND_URL =
  "https://hoirqrkdgbmvpwutwuwj.supabase.co/storage/v1/object/public/assets/assets/0e2dbea0-c0a9-413f-a57b-af279633c0df_3840w.jpg";

const DEFAULT_PARTNERS: Partner[] = [
  {
    logoUrl:
      "https://hoirqrkdgbmvpwutwuwj.supabase.co/storage/v1/object/public/assets/assets/f7466370-2832-4fdd-84c2-0932bb0dd850_800w.png",
    href: "#",
  },
  {
    logoUrl:
      "https://hoirqrkdgbmvpwutwuwj.supabase.co/storage/v1/object/public/assets/assets/0a9a71ec-268b-4689-a510-56f57e9d4f13_1600w.png",
    href: "#",
  },
  {
    logoUrl:
      "https://hoirqrkdgbmvpwutwuwj.supabase.co/storage/v1/object/public/assets/assets/a9ed4369-748a-49f8-9995-55d6c876bbff_1600w.png",
    href: "#",
  },
  {
    logoUrl:
      "https://hoirqrkdgbmvpwutwuwj.supabase.co/storage/v1/object/public/assets/assets/0d8966a4-8525-4e11-9d5d-2d7390b2c798_1600w.png",
    href: "#",
  },
  {
    logoUrl:
      "https://hoirqrkdgbmvpwutwuwj.supabase.co/storage/v1/object/public/assets/assets/2ed33c8b-b8b2-4176-967f-3d785fed07d8_1600w.png",
    href: "#",
  },
];

const ResponsiveHeroBanner: React.FC<ResponsiveHeroBannerProps> = ({
  logoUrl = DEFAULT_LOGO_URL,
  backgroundImageUrl = DEFAULT_BACKGROUND_URL,
  navLinks = [
    { label: "Home", href: "#", isActive: true },
    { label: "Missions", href: "#" },
    { label: "Destinations", href: "#" },
    { label: "Technology", href: "#" },
    { label: "Book Flight", href: "#" },
  ],
  ctaButtonText = "Reserve Seat",
  ctaButtonHref = "#",
  badgeLabel = "New",
  badgeText = "First Commercial Flight to Mars 2026",
  title = "Journey Beyond Earth",
  titleLine2 = "Into the Cosmos",
  description =
    "Experience the cosmos like never before. Our advanced spacecraft and cutting-edge technology make interplanetary travel accessible, safe, and unforgettable.",
  primaryButtonText = "Book Your Journey",
  primaryButtonHref = "#",
  secondaryButtonText = "Watch Launch",
  secondaryButtonHref = "#",
  partnersTitle = "Partnering with leading space agencies worldwide",
  partners = DEFAULT_PARTNERS,
  ctaSlot,
  primarySlot,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <section className="relative isolate min-h-screen w-full overflow-hidden">
      <img
        src={backgroundImageUrl}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-0 ring-1 ring-black/30" />

      <header className="relative z-10 xl:top-4">
        <div className="mx-6">
          <div className="flex items-center justify-between pt-4">
            <Link
              href="/"
              className="inline-flex h-10 w-[100px] items-center justify-center rounded bg-cover bg-center"
              style={{ backgroundImage: `url(${logoUrl})` }}
            />

            <nav className="hidden items-center gap-2 md:flex">
              <div className="flex items-center gap-1 rounded-full bg-white/5 px-1 py-1 ring-1 ring-white/10 backdrop-blur">
                {navLinks.map((link, index) => (
                  <Link
                    key={index}
                    href={link.href}
                    className={cn(
                      "px-3 py-2 text-sm font-medium transition-colors hover:text-white font-sans",
                      link.isActive ? "text-white/90" : "text-white/80"
                    )}
                  >
                    {link.label}
                  </Link>
                ))}
                {ctaSlot ? (
                  <span className="ml-1">{ctaSlot}</span>
                ) : (
                  <Link
                    href={ctaButtonHref}
                    className="ml-1 inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-sm font-medium text-neutral-900 transition-colors hover:bg-white/90 font-sans"
                  >
                    {ctaButtonText}
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </nav>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15 backdrop-blur md:hidden"
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle menu"
            >
              <Menu className="h-5 w-5 text-white/90" />
            </button>
          </div>

          {mobileMenuOpen && (
            <div className="mt-4 rounded-xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur md:hidden">
              <div className="flex flex-col gap-1">
                {navLinks.map((link, index) => (
                  <Link
                    key={index}
                    href={link.href}
                    className={cn(
                      "rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:text-white",
                      link.isActive ? "text-white/90" : "text-white/80"
                    )}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    {link.label}
                  </Link>
                ))}
                {ctaSlot ? (
                  <div className="mt-2 border-t border-white/20 pt-2">
                    {ctaSlot}
                  </div>
                ) : (
                  <Link
                    href={ctaButtonHref}
                    className="mt-2 inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-sm font-medium text-neutral-900"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    {ctaButtonText}
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      <div className="relative z-10">
        <div className="mx-auto max-w-7xl px-6 pb-16 pt-28 sm:pt-28 md:pt-32 lg:pt-40">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex animate-fade-slide-in-1 items-center gap-3 rounded-full bg-white/10 px-2.5 py-2 ring-1 ring-white/15 backdrop-blur">
              <span className="inline-flex items-center rounded-full bg-white/90 px-2 py-0.5 text-xs font-medium text-neutral-900 font-sans">
                {badgeLabel}
              </span>
              <span className="text-sm font-medium text-white/90 font-sans">
                {badgeText}
              </span>
            </div>

            <h1 className="font-instrument-serif text-4xl font-normal leading-tight tracking-tight text-white animate-fade-slide-in-2 sm:text-5xl md:text-6xl lg:text-7xl">
              {title}
              <br className="hidden sm:block" />
              {titleLine2}
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base text-white/80 animate-fade-slide-in-3 sm:text-lg">
              {description}
            </p>

            <div className="mt-10 flex flex-col items-center justify-center gap-3 animate-fade-slide-in-4 sm:flex-row sm:gap-4">
              {primarySlot ?? (
                <Link
                  href={primaryButtonHref}
                  className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-3 text-sm font-medium text-white ring-1 ring-white/15 transition-colors hover:bg-white/15 font-sans"
                >
                  {primaryButtonText}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
              <Link
                href={secondaryButtonHref}
                className="inline-flex items-center gap-2 rounded-full bg-transparent px-5 py-3 text-sm font-medium text-white/90 transition-colors hover:text-white font-sans"
                target={secondaryButtonHref.startsWith("http") ? "_blank" : undefined}
                rel={secondaryButtonHref.startsWith("http") ? "noreferrer" : undefined}
              >
                {secondaryButtonText}
                <Play className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="mx-auto mt-20 max-w-5xl">
            <p className="animate-fade-slide-in-1 text-center text-sm text-white/70">
              {partnersTitle}
            </p>
            <div className="mt-6 grid grid-cols-2 items-center justify-items-center gap-4 text-white/70 animate-fade-slide-in-2 sm:grid-cols-3 md:grid-cols-5">
              {partners.map((partner, index) => (
                <Link
                  key={index}
                  href={partner.href}
                  className="inline-flex h-9 w-[120px] items-center justify-center rounded-full bg-cover bg-center opacity-80 transition-opacity hover:opacity-100"
                  style={{ backgroundImage: `url(${partner.logoUrl})` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ResponsiveHeroBanner;
