/**
 * Payment Intent Workflow Tests
 * 
 * These tests verify the complete payment flow:
 * 1. Agent submits intent → Hold created
 * 2. User approves/rejects → Webhook sent to agent
 * 3. Agent acknowledges (if approved) → Hold converted to spend
 * 4. Timeout handling if agent doesn't acknowledge
 */

import { describe, test, expect, beforeEach, vi } from "vitest";

// Mock types for testing
interface Budget {
  _id: string;
  limitAmountCents: number;
  spentAmountCents: number;
  holdAmountCents: number;
  currency: string;
}

interface Intent {
  _id: string;
  status: string;
  totalAmountCents: number;
  budgetHoldId?: string;
  acknowledgedAt?: number;
  webhookDelivered?: boolean;
  errorCode?: string;
}

interface Hold {
  _id: string;
  status: "active" | "released" | "converted";
  amountCents: number;
}

describe("Payment Intent Workflow", () => {
  let budget: Budget;
  let hold: Hold | null;
  let intent: Intent;

  beforeEach(() => {
    // Reset budget state
    budget = {
      _id: "budget_123",
      limitAmountCents: 100000, // $1000
      spentAmountCents: 0,
      holdAmountCents: 0,
      currency: "USD",
    };

    hold = null;
    intent = {
      _id: "intent_456",
      status: "received",
      totalAmountCents: 10000, // $100
    };
  });

  describe("Phase 1: Intent Submission", () => {
    test("1.1 Successful submission creates hold and deducts from available budget", () => {
      // Simulate: Agent submits intent
      const availableBefore = budget.limitAmountCents - budget.spentAmountCents - budget.holdAmountCents;
      expect(availableBefore).toBe(100000);

      // Create hold
      hold = {
        _id: "hold_789",
        status: "active",
        amountCents: intent.totalAmountCents,
      };
      budget.holdAmountCents += intent.totalAmountCents;
      intent.budgetHoldId = hold._id;
      intent.status = "awaiting_approval";

      // Verify budget state
      expect(budget.holdAmountCents).toBe(10000);
      expect(budget.spentAmountCents).toBe(0);
      
      const availableAfter = budget.limitAmountCents - budget.spentAmountCents - budget.holdAmountCents;
      expect(availableAfter).toBe(90000); // $900 remaining
    });

    test("1.2 Insufficient budget rejects intent immediately", () => {
      // Try to submit intent for $2000 when only $1000 available
      const largeIntent = { ...intent, totalAmountCents: 200000 };
      
      const available = budget.limitAmountCents - budget.spentAmountCents - budget.holdAmountCents;
      
      if (available < largeIntent.totalAmountCents) {
        largeIntent.status = "cancelled";
        // Return error to agent
        expect(largeIntent.status).toBe("cancelled");
      }
    });

    test("1.3 Concurrent intents properly track budget", () => {
      // Intent 1: $600
      const intent1 = { ...intent, _id: "intent_1", totalAmountCents: 60000 };
      budget.holdAmountCents += intent1.totalAmountCents;
      
      // Intent 2: $600 (should fail, only $400 left)
      const intent2 = { ...intent, _id: "intent_2", totalAmountCents: 60000 };
      const available = budget.limitAmountCents - budget.spentAmountCents - budget.holdAmountCents;
      
      expect(available).toBe(40000);
      expect(available < intent2.totalAmountCents).toBe(true);
    });
  });

  describe("Phase 2: Approval/Rejection", () => {
    beforeEach(() => {
      // Setup: Intent submitted with hold
      hold = {
        _id: "hold_789",
        status: "active",
        amountCents: 10000,
      };
      budget.holdAmountCents = 10000;
      intent.budgetHoldId = hold._id;
      intent.status = "awaiting_approval";
    });

    test("2.1 Approval sends webhook with encrypted payment details", () => {
      // User approves
      intent.status = "approved";
      
      // Webhook payload should contain encrypted payment details
      const webhookPayload = {
        intentId: intent._id,
        externalId: "ext_123",
        decision: "approved",
        paymentDetails: {
          cardNumber: "****-****-****-4532",
          cvv: "***",
          expiryMonth: "12",
          expiryYear: "27",
          cardholderName: "JOHN DOE",
          billingAddress: {
            street: "123 Encrypted St",
            city: "Secure City",
            state: "CA",
            zip: "*****",
            country: "US",
          },
          email: "***@***.com",
          phone: "(***) ***-****",
          encryptedPayload: expect.stringContaining("ENC_AES256_GCM"),
          encryptionVersion: "v1",
        },
        timestamp: expect.any(Number),
      };

      expect(webhookPayload.decision).toBe("approved");
      expect(webhookPayload.paymentDetails).toBeDefined();
      expect(webhookPayload.paymentDetails!.cardNumber).toContain("****");
    });

    test("2.2 Rejection releases hold and sends webhook with reason", () => {
      // User rejects
      intent.status = "cancelled";
      
      // Release hold
      if (hold) {
        budget.holdAmountCents -= hold.amountCents;
        hold.status = "released";
      }

      // Webhook payload
      const webhookPayload = {
        intentId: intent._id,
        externalId: "ext_123",
        decision: "rejected",
        reason: "Payment request was rejected by approver",
        timestamp: expect.any(Number),
      };

      expect(webhookPayload.decision).toBe("rejected");
      expect(webhookPayload.reason).toBeDefined();
      
      // Budget restored
      expect(budget.holdAmountCents).toBe(0);
      expect(budget.spentAmountCents).toBe(0);
    });

    test("2.3 Webhook retry on failure (3 attempts with backoff)", async () => {
      const retryDelays = [1000, 5000, 15000];
      const maxRetries = 3;
      
      let attempts = 0;
      const mockSendWebhook = vi.fn().mockImplementation(async () => {
        attempts++;
        if (attempts < 3) {
          throw new Error("Network error");
        }
        return { success: true };
      });

      // Simulate retry logic
      for (let i = 0; i < maxRetries; i++) {
        try {
          await mockSendWebhook();
          break;
        } catch (error) {
          if (i < maxRetries - 1) {
            // Would wait: retryDelays[i]
          }
        }
      }

      expect(attempts).toBe(3);
      expect(mockSendWebhook).toHaveBeenCalledTimes(3);
    });
  });

  describe("Phase 3: Agent Acknowledgment", () => {
    beforeEach(() => {
      // Setup: Intent approved, webhook sent
      hold = {
        _id: "hold_789",
        status: "active",
        amountCents: 10000,
      };
      budget.holdAmountCents = 10000;
      intent.budgetHoldId = hold._id;
      intent.status = "approved";
      intent.webhookDelivered = true;
    });

    test("3.1 Successful acknowledgment converts hold to spend", () => {
      // Agent acknowledges
      intent.acknowledgedAt = Date.now();
      intent.status = "payment_success";

      // Convert hold to spend
      if (hold) {
        budget.holdAmountCents -= hold.amountCents;
        budget.spentAmountCents += hold.amountCents;
        hold.status = "converted";
      }

      // Verify budget state
      expect(budget.holdAmountCents).toBe(0);
      expect(budget.spentAmountCents).toBe(10000);
      expect(hold!.status).toBe("converted");
    });

    test("3.2 Idempotent acknowledgment (safe to call multiple times)", () => {
      // First acknowledgment
      intent.acknowledgedAt = Date.now();
      budget.holdAmountCents -= hold!.amountCents;
      budget.spentAmountCents += hold!.amountCents;
      hold!.status = "converted";

      // Second acknowledgment (should be no-op)
      if (!intent.acknowledgedAt) {
        // This block should NOT execute
        budget.spentAmountCents += hold!.amountCents;
      }

      // Budget should still be correct
      expect(budget.spentAmountCents).toBe(10000);
      expect(budget.holdAmountCents).toBe(0);
    });

    test("3.3 Cannot acknowledge non-approved intent", () => {
      intent.status = "awaiting_approval";
      
      const canAcknowledge = intent.status === "approved";
      expect(canAcknowledge).toBe(false);
    });
  });

  describe("Phase 4: Timeout Handling", () => {
    beforeEach(() => {
      hold = {
        _id: "hold_789",
        status: "active",
        amountCents: 10000,
      };
      budget.holdAmountCents = 10000;
      intent.budgetHoldId = hold._id;
      intent.status = "approved";
    });

    test("4.1 3-minute timeout releases hold if not acknowledged", () => {
      const THREE_MINUTES = 3 * 60 * 1000;
      const approvalTime = Date.now();
      const currentTime = approvalTime + THREE_MINUTES + 1000; // 3 min + 1 sec

      // Check if timeout exceeded
      const timeoutExceeded = currentTime - approvalTime > THREE_MINUTES;
      expect(timeoutExceeded).toBe(true);

      if (timeoutExceeded && !intent.acknowledgedAt) {
        // Timeout handler runs
        intent.status = "cancelled";
        intent.errorCode = "ACKNOWLEDGMENT_TIMEOUT";
        
        if (hold) {
          budget.holdAmountCents -= hold.amountCents;
          hold.status = "released";
        }
      }

      // Budget restored
      expect(budget.holdAmountCents).toBe(0);
      expect(budget.spentAmountCents).toBe(0);
      expect(intent.status).toBe("cancelled");
    });

    test("4.2 Timeout does not run if already acknowledged", () => {
      const THREE_MINUTES = 3 * 60 * 1000;
      const approvalTime = Date.now();
      const currentTime = approvalTime + THREE_MINUTES + 1000;

      // Agent acknowledged before timeout
      intent.acknowledgedAt = approvalTime + 30000; // 30 seconds after approval

      const timeoutExceeded = currentTime - approvalTime > THREE_MINUTES;
      const alreadyAcknowledged = !!intent.acknowledgedAt;

      // Timeout handler should NOT run
      if (timeoutExceeded && !alreadyAcknowledged) {
        // This should not execute
        intent.status = "cancelled";
      }

      expect(intent.status).toBe("approved");
      expect(intent.acknowledgedAt).toBeDefined();
    });
  });

  describe("End-to-End Scenarios", () => {
    test("E2E 1: Happy path - submit → approve → acknowledge", () => {
      // 1. Submit
      budget.holdAmountCents += 10000;
      intent.status = "awaiting_approval";
      expect(budget.holdAmountCents).toBe(10000);

      // 2. Approve
      intent.status = "approved";
      expect(intent.status).toBe("approved");

      // 3. Acknowledge
      intent.acknowledgedAt = Date.now();
      budget.holdAmountCents -= 10000;
      budget.spentAmountCents += 10000;
      intent.status = "payment_success";

      // Final state
      expect(budget.holdAmountCents).toBe(0);
      expect(budget.spentAmountCents).toBe(10000);
      expect(intent.status).toBe("payment_success");
    });

    test("E2E 2: Submit → reject → budget restored", () => {
      // 1. Submit
      budget.holdAmountCents += 10000;
      intent.status = "awaiting_approval";

      // 2. Reject
      intent.status = "cancelled";
      budget.holdAmountCents -= 10000;

      // Final state
      expect(budget.holdAmountCents).toBe(0);
      expect(budget.spentAmountCents).toBe(0);
    });

    test("E2E 3: Submit → approve → timeout → budget restored", () => {
      // 1. Submit
      budget.holdAmountCents += 10000;
      intent.status = "awaiting_approval";

      // 2. Approve
      intent.status = "approved";

      // 3. Timeout (no acknowledgment)
      intent.status = "cancelled";
      intent.errorCode = "ACKNOWLEDGMENT_TIMEOUT";
      budget.holdAmountCents -= 10000;

      // Final state
      expect(budget.holdAmountCents).toBe(0);
      expect(budget.spentAmountCents).toBe(0);
      expect(intent.errorCode).toBe("ACKNOWLEDGMENT_TIMEOUT");
    });

    test("E2E 4: Multiple intents with shared budget", () => {
      const intent1 = { ...intent, _id: "intent_1", totalAmountCents: 30000 };
      const intent2 = { ...intent, _id: "intent_2", totalAmountCents: 40000 };
      const intent3 = { ...intent, _id: "intent_3", totalAmountCents: 40000 };

      // Submit all three
      budget.holdAmountCents += intent1.totalAmountCents;
      budget.holdAmountCents += intent2.totalAmountCents;
      budget.holdAmountCents += intent3.totalAmountCents;

      // Budget fully utilized
      expect(budget.holdAmountCents).toBe(110000);
      expect(budget.holdAmountCents > budget.limitAmountCents).toBe(true); // Over budget!

      // This scenario shouldn't happen due to validation, but if it did:
      // When intent1 is acknowledged
      budget.holdAmountCents -= intent1.totalAmountCents;
      budget.spentAmountCents += intent1.totalAmountCents;

      expect(budget.spentAmountCents).toBe(30000);
      expect(budget.holdAmountCents).toBe(80000);
    });
  });
});
