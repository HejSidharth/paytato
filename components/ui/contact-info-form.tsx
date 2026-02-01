"use client";

import * as React from "react";
import { Input } from "./input";
import { Label } from "./label";
import { cn } from "@/lib/utils";

export interface ContactInfoData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  zipCode: string;
}

export interface ContactInfoFormProps {
  value: ContactInfoData;
  onChange: (value: ContactInfoData) => void;
  errors?: Partial<Record<keyof ContactInfoData, string>>;
  disabled?: boolean;
  className?: string;
}

export function ContactInfoForm({
  value,
  onChange,
  errors = {},
  disabled = false,
  className,
}: ContactInfoFormProps) {
  const handleChange = (field: keyof ContactInfoData, newValue: string) => {
    onChange({ ...value, [field]: newValue });
  };

  return (
    <div className={cn("space-y-4", className)}>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="firstName">First Name</Label>
          <Input
            id="firstName"
            value={value.firstName}
            onChange={(e) => handleChange("firstName", e.target.value)}
            disabled={disabled}
            placeholder="John"
            aria-invalid={!!errors.firstName}
          />
          {errors.firstName && (
            <p className="text-xs text-destructive">{errors.firstName}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="lastName">Last Name</Label>
          <Input
            id="lastName"
            value={value.lastName}
            onChange={(e) => handleChange("lastName", e.target.value)}
            disabled={disabled}
            placeholder="Doe"
            aria-invalid={!!errors.lastName}
          />
          {errors.lastName && (
            <p className="text-xs text-destructive">{errors.lastName}</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">Email Address</Label>
        <Input
          id="email"
          type="email"
          value={value.email}
          onChange={(e) => handleChange("email", e.target.value)}
          disabled={disabled}
          placeholder="john.doe@example.com"
          aria-invalid={!!errors.email}
        />
        {errors.email && (
          <p className="text-xs text-destructive">{errors.email}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="phone">Phone Number</Label>
        <Input
          id="phone"
          type="tel"
          value={value.phone}
          onChange={(e) => handleChange("phone", e.target.value)}
          disabled={disabled}
          placeholder="+1 (555) 123-4567"
          aria-invalid={!!errors.phone}
        />
        {errors.phone && (
          <p className="text-xs text-destructive">{errors.phone}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="address">Street Address</Label>
        <Input
          id="address"
          value={value.address}
          onChange={(e) => handleChange("address", e.target.value)}
          disabled={disabled}
          placeholder="123 Main Street"
          aria-invalid={!!errors.address}
        />
        {errors.address && (
          <p className="text-xs text-destructive">{errors.address}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="city">City</Label>
          <Input
            id="city"
            value={value.city}
            onChange={(e) => handleChange("city", e.target.value)}
            disabled={disabled}
            placeholder="San Francisco"
            aria-invalid={!!errors.city}
          />
          {errors.city && (
            <p className="text-xs text-destructive">{errors.city}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="zipCode">ZIP Code</Label>
          <Input
            id="zipCode"
            value={value.zipCode}
            onChange={(e) => handleChange("zipCode", e.target.value)}
            disabled={disabled}
            placeholder="94102"
            aria-invalid={!!errors.zipCode}
          />
          {errors.zipCode && (
            <p className="text-xs text-destructive">{errors.zipCode}</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function validateContactInfo(data: ContactInfoData): Partial<Record<keyof ContactInfoData, string>> {
  const errors: Partial<Record<keyof ContactInfoData, string>> = {};

  if (!data.firstName.trim()) {
    errors.firstName = "First name is required";
  }

  if (!data.lastName.trim()) {
    errors.lastName = "Last name is required";
  }

  if (!data.email.trim()) {
    errors.email = "Email is required";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.email = "Invalid email format";
  }

  if (!data.phone.trim()) {
    errors.phone = "Phone number is required";
  }

  if (!data.address.trim()) {
    errors.address = "Address is required";
  }

  if (!data.city.trim()) {
    errors.city = "City is required";
  }

  if (!data.zipCode.trim()) {
    errors.zipCode = "ZIP code is required";
  }

  return errors;
}
