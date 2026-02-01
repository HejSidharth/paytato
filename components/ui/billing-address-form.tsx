"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Input } from "./input";
import { Label } from "./label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";

export interface BillingAddressData {
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

export interface BillingAddressFormProps {
  value: BillingAddressData;
  onChange: (value: BillingAddressData) => void;
  errors?: Partial<Record<keyof BillingAddressData, string>>;
  disabled?: boolean;
  className?: string;
}

// Common countries for the dropdown
const COUNTRIES = [
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "GB", name: "United Kingdom" },
  { code: "AU", name: "Australia" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "JP", name: "Japan" },
  { code: "IN", name: "India" },
  { code: "BR", name: "Brazil" },
  { code: "MX", name: "Mexico" },
];

// US states for the dropdown
const US_STATES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
];

/**
 * Billing address form component.
 */
export function BillingAddressForm({
  value,
  onChange,
  errors = {},
  disabled = false,
  className,
}: BillingAddressFormProps) {
  const handleChange = (field: keyof BillingAddressData, newValue: string) => {
    onChange({ ...value, [field]: newValue });
  };

  const showStateDropdown = value.country === "US";

  return (
    <div className={cn("space-y-4", className)}>
      {/* Street Address */}
      <div className="space-y-2">
        <Label htmlFor="street">Street Address</Label>
        <Input
          id="street"
          type="text"
          autoComplete="street-address"
          placeholder="123 Main Street"
          value={value.street}
          onChange={(e) => handleChange("street", e.target.value)}
          disabled={disabled}
          aria-invalid={!!errors.street}
        />
        {errors.street && (
          <p className="text-xs text-destructive">{errors.street}</p>
        )}
      </div>

      {/* City and State row */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="city">City</Label>
          <Input
            id="city"
            type="text"
            autoComplete="address-level2"
            placeholder="San Francisco"
            value={value.city}
            onChange={(e) => handleChange("city", e.target.value)}
            disabled={disabled}
            aria-invalid={!!errors.city}
          />
          {errors.city && (
            <p className="text-xs text-destructive">{errors.city}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="state">State / Province</Label>
          {showStateDropdown ? (
            <Select
              value={value.state}
              onValueChange={(v) => handleChange("state", v)}
              disabled={disabled}
            >
              <SelectTrigger id="state" aria-invalid={!!errors.state}>
                <SelectValue placeholder="Select state" />
              </SelectTrigger>
              <SelectContent>
                {US_STATES.map((state) => (
                  <SelectItem key={state} value={state}>
                    {state}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              id="state"
              type="text"
              autoComplete="address-level1"
              placeholder="State"
              value={value.state}
              onChange={(e) => handleChange("state", e.target.value)}
              disabled={disabled}
              aria-invalid={!!errors.state}
            />
          )}
          {errors.state && (
            <p className="text-xs text-destructive">{errors.state}</p>
          )}
        </div>
      </div>

      {/* Zip and Country row */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="zip">ZIP / Postal Code</Label>
          <Input
            id="zip"
            type="text"
            autoComplete="postal-code"
            placeholder="94102"
            value={value.zip}
            onChange={(e) => handleChange("zip", e.target.value)}
            disabled={disabled}
            aria-invalid={!!errors.zip}
          />
          {errors.zip && (
            <p className="text-xs text-destructive">{errors.zip}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="country">Country</Label>
          <Select
            value={value.country}
            onValueChange={(v) => handleChange("country", v)}
            disabled={disabled}
          >
            <SelectTrigger id="country" aria-invalid={!!errors.country}>
              <SelectValue placeholder="Select country" />
            </SelectTrigger>
            <SelectContent>
              {COUNTRIES.map((country) => (
                <SelectItem key={country.code} value={country.code}>
                  {country.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.country && (
            <p className="text-xs text-destructive">{errors.country}</p>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Validate billing address data.
 * Returns an object with error messages for invalid fields.
 */
export function validateBillingAddress(
  data: BillingAddressData
): Partial<Record<keyof BillingAddressData, string>> {
  const errors: Partial<Record<keyof BillingAddressData, string>> = {};

  if (!data.street.trim()) {
    errors.street = "Street address is required";
  }

  if (!data.city.trim()) {
    errors.city = "City is required";
  }

  if (!data.state.trim()) {
    errors.state = "State is required";
  }

  if (!data.zip.trim()) {
    errors.zip = "ZIP code is required";
  }

  if (!data.country) {
    errors.country = "Country is required";
  }

  return errors;
}
