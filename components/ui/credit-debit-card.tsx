"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

// --- PROPS INTERFACE ---
// Defines the types for the props that the component accepts.
// This ensures type safety and provides clear documentation.
interface FlippableCreditCardProps extends React.HTMLAttributes<HTMLDivElement> {
  cardholderName: string;
  cardNumber: string;
  expiryDate: string;
  cvv: string;
}

const FlippableCreditCard = React.forwardRef<HTMLDivElement, FlippableCreditCardProps>(
  ({ className, cardholderName, cardNumber, expiryDate, cvv, ...props }, ref) => {
    return (
      // The main container uses `group` to control the flip effect on hover.
      // `perspective` is used to create the 3D effect.
      <div
        className={cn("group h-40 w-64 [perspective:1000px]", className)}
        ref={ref}
        {...props}
      >
        {/* The inner container handles the transform animation. */}
        <div className="relative h-full w-full rounded-xl shadow-xl transition-transform duration-700 [transform-style:preserve-3d] group-hover:[transform:rotateY(180deg)]">
          {/* --- CARD FRONT --- */}
          <div className="absolute h-full w-full rounded-xl bg-card text-card-foreground [backface-visibility:hidden]">
            <div className="relative flex h-full flex-col justify-between p-4">
              {/* Card Header */}
              <div className="flex items-start justify-between">
                <svg
                  className="h-9 w-9"
                  xmlns="http://www.w3.org/2000/svg"
                  x="0px"
                  y="0px"
                  viewBox="0 0 50 50"
                >
                  {/* Chip icon: rounded rect with lines (replaces base64 image) */}
                  <rect x="8" y="12" width="34" height="26" rx="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M8 22h34" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M14 12v26" stroke="currentColor" strokeWidth="1" opacity="0.6" />
                  <path d="M22 12v26" stroke="currentColor" strokeWidth="1" opacity="0.6" />
                  <path d="M28 12v26" stroke="currentColor" strokeWidth="1" opacity="0.6" />
                  <path d="M36 12v26" stroke="currentColor" strokeWidth="1" opacity="0.6" />
                </svg>
                <p className="font-bold tracking-widest text-sm">MASTERCARD</p>
              </div>

              {/* Card Number */}
              <div className="text-center font-mono text-lg tracking-wider">
                {cardNumber}
              </div>

              {/* Card Footer */}
              <div className="flex items-end justify-between">
                <div className="text-left">
                  <p className="text-xs font-semibold uppercase opacity-70">Card Holder</p>
                  <p className="font-mono text-sm font-medium">{cardholderName}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold uppercase opacity-70">Expires</p>
                  <p className="font-mono text-sm font-medium">{expiryDate}</p>
                </div>
              </div>
            </div>
          </div>

          {/* --- CARD BACK --- */}
          <div className="absolute h-full w-full rounded-xl bg-card text-card-foreground [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <div className="flex h-full flex-col">
              {/* Magnetic Strip */}
              <div className="mt-6 h-10 w-full bg-neutral-900" />
              {/* CVV Section */}
              <div className="mx-4 mt-4 flex justify-end">
                <div className="flex h-8 w-full items-center justify-end rounded-md bg-neutral-200 pr-4 dark:bg-neutral-700">
                  <p className="font-mono text-sm text-black dark:text-white">{cvv}</p>
                </div>
              </div>
              <p className="self-end pr-4 text-xs font-semibold uppercase opacity-70">CVV</p>

              {/* Signature Logo */}
              <div className="mt-auto p-4 text-right">
                <svg
                  className="ml-auto h-8 w-8"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                >
                  <path fill="#ff9800" d="M32 10A14 14 0 1 0 32 38A14 14 0 1 0 32 10Z" />
                  <path fill="#d50000" d="M16 10A14 14 0 1 0 16 38A14 14 0 1 0 16 10Z" />
                  <path
                    fill="#ff3d00"
                    d="M18,24c0,4.755,2.376,8.95,6,11.48c3.624-2.53,6-6.725,6-11.48s-2.376-8.95-6-11.48 C20.376,15.05,18,19.245,18,24z"
                  />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
FlippableCreditCard.displayName = "FlippableCreditCard";

export { FlippableCreditCard };
