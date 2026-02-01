/**
 * Paytato Agent SDK
 *
 * Secure payment data handling for AI agents.
 */

export * from "./vault";
export * from "./playwright";

// Re-export main functions at top level
export {
  generateKeyPair,
  saveKeys,
  loadKeys,
  getPublicKey,
  decryptPaymentData,
  processWebhook,
  setupAgent,
} from "./vault";

export { PaymentHandler, handlePayment } from "./playwright";
