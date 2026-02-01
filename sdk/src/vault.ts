/**
 * Paytato Agent SDK - Vault Protocol v1
 *
 * Secure payment data encryption/decryption for AI agents.
 */

import nacl from "tweetnacl";
import { encodeBase64, decodeBase64 } from "tweetnacl-util";
import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";

// ============================================================================
// Types
// ============================================================================

export interface PaymentData {
  cardNumber: string;
  cvv: string;
  expiryMonth: string;
  expiryYear: string;
  cardholderName: string;
  billingAddress: {
    street: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  };
  email?: string;
  phone?: string;
}

export interface EncryptedVaultPayload {
  version: "v1";
  algorithm: "X25519-XSalsa20-Poly1305";
  ephemeralPublicKey: string;
  nonce: string;
  ciphertext: string;
  expiresAt: number;
  intentId: string;
}

export interface AgentKeyPair {
  publicKey: string;
  privateKey: string;
  createdAt: number;
}

export interface StoredKeys {
  version: "v1";
  keys: AgentKeyPair;
  encrypted: boolean;
  salt?: string;
  iv?: string;
}

export interface WebhookPayload {
  intentId: string;
  externalId: string;
  decision: "approved" | "rejected";
  vault?: EncryptedVaultPayload;
  paymentDetails?: Record<string, unknown>;
  reason?: string;
  timestamp: number;
}

// ============================================================================
// Base64URL Utilities
// ============================================================================

function toBase64Url(base64: string): string {
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(base64url: string): string {
  let base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) {
    base64 += "=";
  }
  return base64;
}

// ============================================================================
// Key Generation
// ============================================================================

/**
 * Generate a new X25519 keypair for an agent.
 */
export function generateKeyPair(): AgentKeyPair {
  const keyPair = nacl.box.keyPair();

  return {
    publicKey: toBase64Url(encodeBase64(keyPair.publicKey)),
    privateKey: toBase64Url(encodeBase64(keyPair.secretKey)),
    createdAt: Date.now(),
  };
}

// ============================================================================
// Key Storage (Simple Encrypted File)
// ============================================================================

/**
 * Derive an encryption key from a password using PBKDF2.
 */
function deriveKey(password: string, salt: Buffer): Buffer {
  return crypto.pbkdf2Sync(password, salt, 100000, 32, "sha256");
}

/**
 * Save agent keys to an encrypted file.
 *
 * @param keys - The keypair to save
 * @param filePath - Path to save the keys
 * @param password - Optional password to encrypt the keys (recommended)
 */
export function saveKeys(
  keys: AgentKeyPair,
  filePath: string,
  password?: string
): void {
  let stored: StoredKeys;

  if (password) {
    // Encrypt the keys
    const salt = crypto.randomBytes(16);
    const iv = crypto.randomBytes(16);
    const key = deriveKey(password, salt);

    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([
      cipher.update(JSON.stringify(keys), "utf8"),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    stored = {
      version: "v1",
      keys: {
        publicKey: keys.publicKey,
        // Store encrypted private key with auth tag appended
        privateKey: toBase64Url(
          Buffer.concat([encrypted, authTag]).toString("base64")
        ),
        createdAt: keys.createdAt,
      },
      encrypted: true,
      salt: toBase64Url(salt.toString("base64")),
      iv: toBase64Url(iv.toString("base64")),
    };
  } else {
    // Store plaintext (not recommended for production)
    stored = {
      version: "v1",
      keys,
      encrypted: false,
    };
  }

  // Ensure directory exists
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  fs.writeFileSync(filePath, JSON.stringify(stored, null, 2), {
    mode: 0o600, // Owner read/write only
  });
}

/**
 * Load agent keys from an encrypted file.
 *
 * @param filePath - Path to the keys file
 * @param password - Password if the file is encrypted
 * @returns The agent keypair
 */
export function loadKeys(filePath: string, password?: string): AgentKeyPair {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Keys file not found: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, "utf8");
  const stored: StoredKeys = JSON.parse(content);

  if (stored.version !== "v1") {
    throw new Error(`Unsupported keys file version: ${stored.version}`);
  }

  if (stored.encrypted) {
    if (!password) {
      throw new Error("Password required to decrypt keys");
    }

    if (!stored.salt || !stored.iv) {
      throw new Error("Invalid encrypted keys file");
    }

    const salt = Buffer.from(fromBase64Url(stored.salt), "base64");
    const iv = Buffer.from(fromBase64Url(stored.iv), "base64");
    const key = deriveKey(password, salt);

    const encryptedWithTag = Buffer.from(
      fromBase64Url(stored.keys.privateKey),
      "base64"
    );
    const authTag = encryptedWithTag.slice(-16);
    const encrypted = encryptedWithTag.slice(0, -16);

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);

    return JSON.parse(decrypted.toString("utf8"));
  }

  return stored.keys;
}

/**
 * Get the public key from a keys file (doesn't require password).
 */
export function getPublicKey(filePath: string): string {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Keys file not found: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, "utf8");
  const stored: StoredKeys = JSON.parse(content);

  return stored.keys.publicKey;
}

// ============================================================================
// Decryption
// ============================================================================

/**
 * Decrypt payment data from a webhook payload.
 *
 * @param vault - The encrypted vault payload from the webhook
 * @param privateKey - Agent's private key (Base64URL)
 * @returns Decrypted payment data
 */
export function decryptPaymentData(
  vault: EncryptedVaultPayload,
  privateKey: string
): PaymentData {
  // Check expiration
  if (Date.now() > vault.expiresAt) {
    throw new Error(
      `Payment payload expired at ${new Date(vault.expiresAt).toISOString()}`
    );
  }

  // Check version
  if (vault.version !== "v1") {
    throw new Error(`Unsupported vault version: ${vault.version}`);
  }

  // Decode from Base64URL
  const ephemeralPublicKey = decodeBase64(fromBase64Url(vault.ephemeralPublicKey));
  const nonce = decodeBase64(fromBase64Url(vault.nonce));
  const ciphertext = decodeBase64(fromBase64Url(vault.ciphertext));
  const agentPrivateKey = decodeBase64(fromBase64Url(privateKey));

  // NaCl box.open: X25519 ECDH + XSalsa20-Poly1305 decrypt
  const plaintext = nacl.box.open(
    ciphertext,
    nonce,
    ephemeralPublicKey,
    agentPrivateKey
  );

  if (!plaintext) {
    throw new Error("Decryption failed - invalid ciphertext or wrong key");
  }

  // Wipe private key from this scope
  agentPrivateKey.fill(0);

  // Parse JSON
  const decoded = new TextDecoder().decode(plaintext);
  return JSON.parse(decoded) as PaymentData;
}

/**
 * Process a webhook payload, decrypting if vault data is present.
 *
 * @param payload - The webhook payload
 * @param privateKey - Agent's private key
 * @returns Decrypted payment data or null if rejected/no vault
 */
export function processWebhook(
  payload: WebhookPayload,
  privateKey: string
): PaymentData | null {
  if (payload.decision !== "approved") {
    return null;
  }

  if (!payload.vault) {
    console.warn(
      "No vault payload - agent may not have registered encryption key"
    );
    return null;
  }

  return decryptPaymentData(payload.vault, privateKey);
}

// ============================================================================
// Agent Setup
// ============================================================================

export interface SetupOptions {
  keysPath?: string;
  password?: string;
  apiKey: string;
  apiBase?: string;
}

/**
 * Set up a new agent with encryption keys.
 *
 * 1. Generates a new X25519 keypair
 * 2. Saves keys locally (optionally encrypted)
 * 3. Registers public key with Paytato
 *
 * @param options - Setup options
 * @returns The public key that was registered
 */
export async function setupAgent(options: SetupOptions): Promise<string> {
  const keysPath = options.keysPath || "./agent.keys";
  const apiBase =
    options.apiBase || "https://your-deployment.convex.site/api/v1";

  // Check if keys already exist
  if (fs.existsSync(keysPath)) {
    throw new Error(
      `Keys file already exists at ${keysPath}. Delete it first if you want to regenerate.`
    );
  }

  // Generate new keypair
  console.log("Generating X25519 keypair...");
  const keys = generateKeyPair();

  // Save keys locally
  console.log(`Saving keys to ${keysPath}...`);
  saveKeys(keys, keysPath, options.password);

  // Register public key with Paytato
  console.log("Registering public key with Paytato...");

  // Note: This would need to be done via the dashboard or a separate API
  // For now, we just output the key for manual registration
  console.log("\n=== SETUP COMPLETE ===");
  console.log(`Keys saved to: ${keysPath}`);
  console.log(`Public key: ${keys.publicKey}`);
  console.log(
    "\nRegister this public key via the Paytato dashboard or API."
  );

  return keys.publicKey;
}

// ============================================================================
// Exports
// ============================================================================

export default {
  generateKeyPair,
  saveKeys,
  loadKeys,
  getPublicKey,
  decryptPaymentData,
  processWebhook,
  setupAgent,
};
