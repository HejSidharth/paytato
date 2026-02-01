/**
 * Paytato Agent SDK - Playwright Payment Handler
 *
 * Handles the browser automation for filling payment forms
 * after decrypting payment data from Paytato webhooks.
 */

import { Page, Browser, chromium, BrowserContext } from "playwright";
import {
  PaymentData,
  WebhookPayload,
  loadKeys,
  processWebhook,
} from "./vault";

// ============================================================================
// Types
// ============================================================================

export interface PaymentFormSelectors {
  cardNumber?: string;
  cvv?: string;
  expiryMonth?: string;
  expiryYear?: string;
  expiry?: string; // Combined MM/YY field
  cardholderName?: string;
  street?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  email?: string;
  phone?: string;
  submitButton?: string;
}

export interface PaymentHandlerOptions {
  keysPath: string;
  keysPassword?: string;
  headless?: boolean;
  timeout?: number;
  selectors?: PaymentFormSelectors;
  onBeforeSubmit?: (page: Page, data: PaymentData) => Promise<void>;
  onAfterSubmit?: (page: Page) => Promise<void>;
}

export interface PaymentResult {
  success: boolean;
  intentId: string;
  externalId: string;
  error?: string;
  screenshotPath?: string;
}

// ============================================================================
// Default Selectors (common patterns)
// ============================================================================

const DEFAULT_SELECTORS: PaymentFormSelectors = {
  cardNumber:
    '[name="cardNumber"], [name="card-number"], [name="cc-number"], [data-testid="card-number"], #cardNumber, #card-number',
  cvv: '[name="cvv"], [name="cvc"], [name="securityCode"], [data-testid="cvv"], #cvv, #cvc',
  expiryMonth:
    '[name="expiryMonth"], [name="exp-month"], [data-testid="exp-month"], #expiryMonth',
  expiryYear:
    '[name="expiryYear"], [name="exp-year"], [data-testid="exp-year"], #expiryYear',
  expiry:
    '[name="expiry"], [name="exp"], [data-testid="expiry"], #expiry',
  cardholderName:
    '[name="cardholderName"], [name="name"], [name="ccname"], [data-testid="cardholder"], #cardholderName',
  street:
    '[name="street"], [name="address"], [name="address1"], [data-testid="street"], #street',
  city: '[name="city"], [data-testid="city"], #city',
  state:
    '[name="state"], [name="region"], [data-testid="state"], #state',
  zip: '[name="zip"], [name="postalCode"], [name="postal"], [data-testid="zip"], #zip',
  country:
    '[name="country"], [data-testid="country"], #country',
  email: '[name="email"], [type="email"], [data-testid="email"], #email',
  phone: '[name="phone"], [type="tel"], [data-testid="phone"], #phone',
  submitButton:
    '[type="submit"], button[data-testid="submit"], button:has-text("Pay"), button:has-text("Submit")',
};

// ============================================================================
// Payment Handler Class
// ============================================================================

export class PaymentHandler {
  private options: Required<PaymentHandlerOptions>;
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;

  constructor(options: PaymentHandlerOptions) {
    this.options = {
      keysPath: options.keysPath,
      keysPassword: options.keysPassword || "",
      headless: options.headless ?? false, // Default to visible browser
      timeout: options.timeout ?? 30000,
      selectors: { ...DEFAULT_SELECTORS, ...options.selectors },
      onBeforeSubmit: options.onBeforeSubmit || (async () => {}),
      onAfterSubmit: options.onAfterSubmit || (async () => {}),
    };
  }

  /**
   * Initialize the browser.
   */
  async init(): Promise<void> {
    this.browser = await chromium.launch({
      headless: this.options.headless,
    });
    this.context = await this.browser.newContext({
      viewport: { width: 1280, height: 720 },
    });
  }

  /**
   * Close the browser.
   */
  async close(): Promise<void> {
    if (this.context) {
      await this.context.close();
      this.context = null;
    }
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  /**
   * Process a webhook and fill the payment form.
   */
  async handleWebhook(
    webhook: WebhookPayload,
    paymentLink: string
  ): Promise<PaymentResult> {
    if (!this.browser || !this.context) {
      await this.init();
    }

    const result: PaymentResult = {
      success: false,
      intentId: webhook.intentId,
      externalId: webhook.externalId,
    };

    // Load private key and decrypt payment data
    let paymentData: PaymentData | null;
    try {
      const keys = loadKeys(
        this.options.keysPath,
        this.options.keysPassword || undefined
      );
      paymentData = processWebhook(webhook, keys.privateKey);

      if (!paymentData) {
        result.error =
          webhook.decision === "rejected"
            ? `Payment rejected: ${webhook.reason}`
            : "No encrypted payment data received";
        return result;
      }
    } catch (error) {
      result.error = `Decryption failed: ${error instanceof Error ? error.message : "Unknown error"}`;
      return result;
    }

    // Open browser and fill form
    const page = await this.context!.newPage();
    page.setDefaultTimeout(this.options.timeout);

    try {
      console.log(`Navigating to: ${paymentLink}`);
      await page.goto(paymentLink, { waitUntil: "networkidle" });

      // Fill payment form
      await this.fillPaymentForm(page, paymentData);

      // Call before submit hook
      await this.options.onBeforeSubmit(page, paymentData);

      // Take screenshot before submit
      const screenshotPath = `./payment-${webhook.intentId}.png`;
      await page.screenshot({ path: screenshotPath });
      result.screenshotPath = screenshotPath;

      // Find and click submit button
      const submitSelector = this.options.selectors.submitButton!;
      const submitButton = await page.$(submitSelector);
      if (submitButton) {
        console.log("Clicking submit button...");
        await submitButton.click();

        // Wait for navigation or confirmation
        await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
      }

      // Call after submit hook
      await this.options.onAfterSubmit(page);

      result.success = true;
      console.log(`Payment form filled successfully for intent: ${webhook.intentId}`);
    } catch (error) {
      result.error = `Browser automation failed: ${error instanceof Error ? error.message : "Unknown error"}`;
      console.error(result.error);

      // Take error screenshot
      try {
        await page.screenshot({ path: `./error-${webhook.intentId}.png` });
      } catch {
        // Ignore screenshot errors
      }
    } finally {
      await page.close();

      // Wipe payment data from memory
      if (paymentData) {
        Object.keys(paymentData).forEach((key) => {
          const k = key as keyof PaymentData;
          if (typeof paymentData![k] === "string") {
            (paymentData as any)[k] = "";
          }
        });
      }
    }

    return result;
  }

  /**
   * Fill payment form fields.
   */
  private async fillPaymentForm(
    page: Page,
    data: PaymentData
  ): Promise<void> {
    const selectors = this.options.selectors;

    // Helper to fill a field if it exists
    const fillField = async (
      selector: string | undefined,
      value: string | undefined
    ) => {
      if (!selector || !value) return;

      try {
        const element = await page.$(selector);
        if (element) {
          await element.fill(value);
          console.log(`Filled: ${selector.split(",")[0]}...`);
        }
      } catch (error) {
        // Field not found, continue
      }
    };

    // Card details
    await fillField(selectors.cardNumber, data.cardNumber);
    await fillField(selectors.cvv, data.cvv);

    // Expiry - try combined field first, then separate
    const combinedExpiry = `${data.expiryMonth}/${data.expiryYear.slice(-2)}`;
    const expElement = await page.$(selectors.expiry!);
    if (expElement) {
      await expElement.fill(combinedExpiry);
    } else {
      await fillField(selectors.expiryMonth, data.expiryMonth);
      await fillField(selectors.expiryYear, data.expiryYear);
    }

    await fillField(selectors.cardholderName, data.cardholderName);

    // Billing address
    await fillField(selectors.street, data.billingAddress.street);
    await fillField(selectors.city, data.billingAddress.city);
    await fillField(selectors.state, data.billingAddress.state);
    await fillField(selectors.zip, data.billingAddress.zip);
    await fillField(selectors.country, data.billingAddress.country);

    // Contact info
    await fillField(selectors.email, data.email);
    await fillField(selectors.phone, data.phone);
  }
}

// ============================================================================
// Simple Handler Function
// ============================================================================

/**
 * One-shot payment handler for simple use cases.
 *
 * @example
 * ```typescript
 * import { handlePayment } from '@paytato/agent-sdk';
 *
 * const result = await handlePayment(webhookPayload, {
 *   keysPath: './agent.keys',
 *   keysPassword: 'secret',
 *   paymentLink: 'https://checkout.stripe.com/...',
 * });
 * ```
 */
export async function handlePayment(
  webhook: WebhookPayload,
  options: PaymentHandlerOptions & { paymentLink: string }
): Promise<PaymentResult> {
  const handler = new PaymentHandler(options);

  try {
    await handler.init();
    return await handler.handleWebhook(webhook, options.paymentLink);
  } finally {
    await handler.close();
  }
}

// ============================================================================
// Exports
// ============================================================================

export default {
  PaymentHandler,
  handlePayment,
  DEFAULT_SELECTORS,
};
