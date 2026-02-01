#!/usr/bin/env node
/**
 * Paytato Agent Example
 *
 * Complete example showing how to:
 * 1. Generate encryption keys
 * 2. Set up a webhook server
 * 3. Process approved payments with Playwright
 *
 * Usage:
 *   npx ts-node examples/agent.ts setup     # Generate keys
 *   npx ts-node examples/agent.ts server    # Start webhook server
 */

import * as http from "http";
import * as fs from "fs";
import {
  generateKeyPair,
  saveKeys,
  loadKeys,
  processWebhook,
  PaymentHandler,
  WebhookPayload,
} from "../src";

// Configuration
const KEYS_PATH = "./agent.keys";
const KEYS_PASSWORD = process.env.AGENT_KEY_PASSWORD || "changeme";
const WEBHOOK_PORT = 3001;
const API_KEY = process.env.PAYTATO_API_KEY || "";
const API_BASE = process.env.PAYTATO_API_BASE || "https://fortunate-tern-109.convex.site/api/v1";

// ============================================================================
// Setup Command
// ============================================================================

async function setup() {
  console.log("=".repeat(60));
  console.log("PAYTATO AGENT SETUP");
  console.log("=".repeat(60));

  if (fs.existsSync(KEYS_PATH)) {
    console.log(`\nKeys file already exists at ${KEYS_PATH}`);
    console.log("Delete it first if you want to regenerate.\n");

    const publicKey = loadKeys(KEYS_PATH, KEYS_PASSWORD).publicKey;
    console.log("Current public key:");
    console.log(publicKey);
    return;
  }

  console.log("\nGenerating X25519 keypair...");
  const keys = generateKeyPair();

  console.log(`Saving keys to ${KEYS_PATH}...`);
  saveKeys(keys, KEYS_PATH, KEYS_PASSWORD);

  console.log("\n" + "=".repeat(60));
  console.log("SETUP COMPLETE");
  console.log("=".repeat(60));
  console.log(`\nKeys saved to: ${KEYS_PATH}`);
  console.log(`\nPublic key (register this with Paytato):\n`);
  console.log(keys.publicKey);
  console.log("\n" + "=".repeat(60));
  console.log("\nNext steps:");
  console.log("1. Copy the public key above");
  console.log("2. Go to your Paytato dashboard > Agents");
  console.log("3. Click on your agent > Register Encryption Key");
  console.log("4. Paste the public key and save");
  console.log("\nThen run: npx ts-node examples/agent.ts server");
}

// ============================================================================
// Webhook Server
// ============================================================================

async function startServer() {
  console.log("=".repeat(60));
  console.log("PAYTATO AGENT WEBHOOK SERVER");
  console.log("=".repeat(60));

  if (!fs.existsSync(KEYS_PATH)) {
    console.error(`\nError: Keys file not found at ${KEYS_PATH}`);
    console.error("Run setup first: npx ts-node examples/agent.ts setup");
    process.exit(1);
  }

  // Load keys
  const keys = loadKeys(KEYS_PATH, KEYS_PASSWORD);
  console.log(`\nLoaded keys from ${KEYS_PATH}`);
  console.log(`Public key: ${keys.publicKey.slice(0, 20)}...`);

  // Initialize payment handler
  const paymentHandler = new PaymentHandler({
    keysPath: KEYS_PATH,
    keysPassword: KEYS_PASSWORD,
    headless: false, // Show browser for debugging
    timeout: 30000,
    onBeforeSubmit: async (page, data) => {
      console.log(`\nPayment form filled for: ${data.cardholderName}`);
      console.log("Card: ****" + data.cardNumber.slice(-4));
      console.log("\nWaiting 5 seconds before submit (for review)...");
      await new Promise((r) => setTimeout(r, 5000));
    },
    onAfterSubmit: async (page) => {
      console.log("Form submitted, waiting for confirmation...");
      await new Promise((r) => setTimeout(r, 3000));
    },
  });

  await paymentHandler.init();
  console.log("Browser initialized");

  // Create HTTP server
  const server = http.createServer(async (req, res) => {
    // CORS headers
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      res.writeHead(200);
      res.end();
      return;
    }

    if (req.method !== "POST") {
      res.writeHead(405);
      res.end(JSON.stringify({ error: "Method not allowed" }));
      return;
    }

    // Parse request body
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });

    req.on("end", async () => {
      try {
        const webhook: WebhookPayload = JSON.parse(body);

        console.log("\n" + "=".repeat(60));
        console.log("WEBHOOK RECEIVED");
        console.log("=".repeat(60));
        console.log(`Intent ID: ${webhook.intentId}`);
        console.log(`External ID: ${webhook.externalId}`);
        console.log(`Decision: ${webhook.decision}`);
        console.log(
          `Vault: ${webhook.vault ? "Encrypted (v1)" : "Not encrypted"}`
        );
        console.log(`Timestamp: ${new Date(webhook.timestamp).toISOString()}`);

        if (webhook.decision !== "approved") {
          console.log(`\nPayment rejected: ${webhook.reason}`);
          res.writeHead(200);
          res.end(JSON.stringify({ status: "rejected", received: true }));
          return;
        }

        if (!webhook.vault) {
          console.log("\nWarning: No encrypted vault payload");
          console.log("Make sure the agent has registered an encryption key");
          res.writeHead(200);
          res.end(
            JSON.stringify({ status: "no_vault", received: true })
          );
          return;
        }

        // Decrypt and process payment
        console.log("\nDecrypting payment data...");
        const paymentData = processWebhook(webhook, keys.privateKey);

        if (!paymentData) {
          console.log("Failed to decrypt payment data");
          res.writeHead(500);
          res.end(JSON.stringify({ error: "Decryption failed" }));
          return;
        }

        console.log("Decryption successful!");
        console.log(`Card: ****${paymentData.cardNumber.slice(-4)}`);
        console.log(`Cardholder: ${paymentData.cardholderName}`);
        console.log(`Expires: ${paymentData.expiryMonth}/${paymentData.expiryYear}`);

        // For demo, we'll use a test payment link
        // In production, this would come from the intent data
        const paymentLink = "https://checkout.stripe.com/c/pay/demo";

        // Handle payment with Playwright
        console.log("\nLaunching browser to fill payment form...");
        const result = await paymentHandler.handleWebhook(
          webhook,
          paymentLink
        );

        if (result.success) {
          console.log("\nPayment form filled successfully!");

          // Acknowledge the payment
          await acknowledgePayment(webhook.intentId);
        } else {
          console.log(`\nPayment failed: ${result.error}`);
        }

        res.writeHead(200);
        res.end(JSON.stringify(result));
      } catch (error) {
        console.error("Error processing webhook:", error);
        res.writeHead(500);
        res.end(
          JSON.stringify({
            error: error instanceof Error ? error.message : "Unknown error",
          })
        );
      }
    });
  });

  server.listen(WEBHOOK_PORT, () => {
    console.log(`\nWebhook server listening on port ${WEBHOOK_PORT}`);
    console.log(`\nRegister this callback URL with your agent:`);
    console.log(`  http://localhost:${WEBHOOK_PORT}/webhook`);
    console.log(`\nOr use ngrok for public URL:`);
    console.log(`  ngrok http ${WEBHOOK_PORT}`);
    console.log("\nWaiting for webhooks...\n");
  });

  // Cleanup on exit
  process.on("SIGINT", async () => {
    console.log("\nShutting down...");
    await paymentHandler.close();
    server.close();
    process.exit(0);
  });
}

// ============================================================================
// Acknowledge Payment
// ============================================================================

async function acknowledgePayment(intentId: string): Promise<void> {
  if (!API_KEY) {
    console.log("No API_KEY set, skipping acknowledgment");
    return;
  }

  try {
    const response = await fetch(
      `${API_BASE}/intents/${intentId}/acknowledge`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${API_KEY}`,
        },
        body: JSON.stringify({
          metadata: {
            processedAt: new Date().toISOString(),
            agent: "paytato-sdk-example",
          },
        }),
      }
    );

    if (response.ok) {
      const result = await response.json();
      console.log(`\nAcknowledged: ${result.status}`);
      console.log(`Spent: $${(result.spentAmountCents / 100).toFixed(2)}`);
    } else {
      console.log(`Acknowledgment failed: HTTP ${response.status}`);
    }
  } catch (error) {
    console.error("Acknowledgment error:", error);
  }
}

// ============================================================================
// Main
// ============================================================================

const command = process.argv[2];

switch (command) {
  case "setup":
    setup();
    break;
  case "server":
    startServer();
    break;
  default:
    console.log("Paytato Agent Example");
    console.log("");
    console.log("Usage:");
    console.log("  npx ts-node examples/agent.ts setup   # Generate keys");
    console.log("  npx ts-node examples/agent.ts server  # Start webhook server");
    console.log("");
    console.log("Environment variables:");
    console.log("  AGENT_KEY_PASSWORD  - Password for key encryption");
    console.log("  PAYTATO_API_KEY     - Agent API key for acknowledgments");
    console.log("  PAYTATO_API_BASE    - API base URL");
}
