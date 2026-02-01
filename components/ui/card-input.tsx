"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Input } from "./input";
import { Label } from "./label";
import { CreditCard, Lock } from "lucide-react";
import {
  formatCardNumber,
  detectCardBrand,
  isValidCardNumber,
  isValidExpiry,
  isValidCVV,
} from "@/lib/payfill-crypto";

export interface CardInputData {
  cardNumber: string;
  expiryMonth: string;
  expiryYear: string;
  cvv: string;
  cardholderName: string;
}

export interface CardInputProps {
  value: CardInputData;
  onChange: (value: CardInputData) => void;
  errors?: Partial<Record<keyof CardInputData, string>>;
  disabled?: boolean;
  className?: string;
}

/**
 * Credit card input component with formatting and validation.
 * Card data is encrypted client-side before being sent to the server.
 */
export function CardInput({
  value,
  onChange,
  errors = {},
  disabled = false,
  className,
}: CardInputProps) {
  const cardBrand = detectCardBrand(value.cardNumber);

  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 19);
    onChange({ ...value, cardNumber: raw });
  };

  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 4);
    const month = raw.slice(0, 2);
    const year = raw.slice(2, 4);
    onChange({ ...value, expiryMonth: month, expiryYear: year });
  };

  const handleCvvChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const maxLength = cardBrand === "amex" ? 4 : 3;
    const raw = e.target.value.replace(/\D/g, "").slice(0, maxLength);
    onChange({ ...value, cvv: raw });
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange({ ...value, cardholderName: e.target.value.toUpperCase() });
  };

  // Format expiry for display
  const expiryDisplay =
    value.expiryMonth +
    (value.expiryMonth.length === 2 && value.expiryYear ? "/" : "") +
    value.expiryYear;

  return (
    <div className={cn("space-y-4", className)}>
      {/* Security notice */}
      <div className="flex items-center gap-2 text-xs text-[var(--foreground-muted)] bg-[var(--bg-surface)] px-3 py-2 rounded-md border border-[var(--border-overlay)]">
        <Lock className="h-3 w-3" />
        <span>Card data is encrypted in your browser. We never see your card details.</span>
      </div>

      {/* Card Number */}
      <div className="space-y-2">
        <Label htmlFor="cardNumber">Card Number</Label>
        <div className="relative">
          <Input
            id="cardNumber"
            type="text"
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="1234 5678 9012 3456"
            value={formatCardNumber(value.cardNumber)}
            onChange={handleCardNumberChange}
            disabled={disabled}
            aria-invalid={!!errors.cardNumber}
            className="pr-12"
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <CardBrandIcon brand={cardBrand} />
          </div>
        </div>
        {errors.cardNumber && (
          <p className="text-xs text-destructive">{errors.cardNumber}</p>
        )}
      </div>

      {/* Expiry and CVV row */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="expiry">Expiry Date</Label>
          <Input
            id="expiry"
            type="text"
            inputMode="numeric"
            autoComplete="cc-exp"
            placeholder="MM/YY"
            value={expiryDisplay}
            onChange={handleExpiryChange}
            disabled={disabled}
            aria-invalid={!!errors.expiryMonth || !!errors.expiryYear}
            maxLength={5}
          />
          {(errors.expiryMonth || errors.expiryYear) && (
            <p className="text-xs text-destructive">
              {errors.expiryMonth || errors.expiryYear}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="cvv">CVV</Label>
          <Input
            id="cvv"
            type="text"
            inputMode="numeric"
            autoComplete="cc-csc"
            placeholder={cardBrand === "amex" ? "1234" : "123"}
            value={value.cvv}
            onChange={handleCvvChange}
            disabled={disabled}
            aria-invalid={!!errors.cvv}
            maxLength={cardBrand === "amex" ? 4 : 3}
          />
          {errors.cvv && (
            <p className="text-xs text-destructive">{errors.cvv}</p>
          )}
        </div>
      </div>

      {/* Cardholder Name */}
      <div className="space-y-2">
        <Label htmlFor="cardholderName">Cardholder Name</Label>
        <Input
          id="cardholderName"
          type="text"
          autoComplete="cc-name"
          placeholder="JOHN DOE"
          value={value.cardholderName}
          onChange={handleNameChange}
          disabled={disabled}
          aria-invalid={!!errors.cardholderName}
        />
        {errors.cardholderName && (
          <p className="text-xs text-destructive">{errors.cardholderName}</p>
        )}
      </div>
    </div>
  );
}

/**
 * Validate card input data.
 * Returns an object with error messages for invalid fields.
 */
export function validateCardInput(
  data: CardInputData
): Partial<Record<keyof CardInputData, string>> {
  const errors: Partial<Record<keyof CardInputData, string>> = {};

  if (!data.cardNumber) {
    errors.cardNumber = "Card number is required";
  } else if (!isValidCardNumber(data.cardNumber)) {
    errors.cardNumber = "Invalid card number";
  }

  if (!data.expiryMonth || !data.expiryYear) {
    errors.expiryMonth = "Expiry date is required";
  } else if (!isValidExpiry(data.expiryMonth, data.expiryYear)) {
    errors.expiryMonth = "Card has expired or invalid date";
  }

  const brand = detectCardBrand(data.cardNumber);
  if (!data.cvv) {
    errors.cvv = "CVV is required";
  } else if (!isValidCVV(data.cvv, brand)) {
    errors.cvv = brand === "amex" ? "CVV must be 4 digits" : "CVV must be 3 digits";
  }

  if (!data.cardholderName.trim()) {
    errors.cardholderName = "Cardholder name is required";
  }

  return errors;
}

/**
 * Card brand icon component.
 */
function CardBrandIcon({ brand }: { brand: string }) {
  // For MVP, use generic icons. In production, use actual card brand SVGs.
  const brandColors: Record<string, string> = {
    visa: "text-blue-600",
    mastercard: "text-orange-500",
    amex: "text-blue-500",
    discover: "text-orange-600",
    unknown: "text-[var(--foreground-muted)]",
  };

  const brandLabels: Record<string, string> = {
    visa: "Visa",
    mastercard: "MC",
    amex: "Amex",
    discover: "Disc",
    jcb: "JCB",
    dinersclub: "DC",
    unknown: "",
  };

  if (brand === "unknown") {
    return <CreditCard className="h-5 w-5 text-[var(--foreground-muted)]" />;
  }

  return (
    <span
      className={cn(
        "text-xs font-semibold uppercase",
        brandColors[brand] || brandColors.unknown
      )}
    >
      {brandLabels[brand] || brand}
    </span>
  );
}

/**
 * Display component for saved card (shows masked number and brand).
 */
export function CardDisplay({
  last4,
  brand,
  className,
}: {
  last4: string;
  brand: string;
  className?: string;
}) {
  const brandLabels: Record<string, string> = {
    visa: "Visa",
    mastercard: "Mastercard",
    amex: "American Express",
    discover: "Discover",
    jcb: "JCB",
    dinersclub: "Diners Club",
    unknown: "Card",
  };

  return (
    <div
      className={cn(
        "flex items-center gap-2 text-sm",
        className
      )}
    >
      <CreditCard className="h-4 w-4 text-[var(--foreground-muted)]" />
      <span>{brandLabels[brand] || "Card"}</span>
      <span className="text-[var(--foreground-muted)]">ending in</span>
      <span className="font-mono font-medium">{last4}</span>
    </div>
  );
}
