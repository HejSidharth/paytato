export type PaymentLinkType =
  | "invoice"
  | "checkout"
  | "cart"
  | "subscription"
  | "unknown";

export type PaymentIntentItem = {
  name: string;
  qty: number;
  unit_price_cents: number;
  currency: string;
  sku?: string;
  category?: string;
};

export type PaymentIntentPayload = {
  intent_id: string;
  items: PaymentIntentItem[];
  total_amount_cents: number;
  currency: string;
  payment_link: string;
  payment_link_type?: PaymentLinkType;
  merchant?: {
    name?: string;
    domain?: string;
  };
  constraints?: {
    max_amount_cents?: number;
    must_match_currency?: boolean;
    must_be_one_time?: boolean;
    deadline?: number;
  };
  callback_url?: string;
};

export type PaymentIntentResponse = {
  intentId: string;
  status: string;
  isDuplicate: boolean;
};

export type PaymentIntentStatusResponse = {
  intentId: string;
  status: string;
  totalAmountCents: number;
  currency: string;
  paymentLink: string;
  createdAt: number;
  updatedAt: number;
};
