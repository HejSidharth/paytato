/**
 * Generate a cryptographically random API key using Web Crypto API.
 * This works in Convex's V8 runtime (no Node.js crypto module).
 */
export function generateApiKey(): {
  apiKey: string;
  apiKeyHash: string;
  apiKeyPrefix: string;
} {
  // Generate 24 random bytes using Web Crypto
  const array = new Uint8Array(24);
  crypto.getRandomValues(array);

  // Convert to base64url encoding
  const random = uint8ArrayToBase64Url(array);
  const apiKey = `ptk_${random}`;
  const apiKeyPrefix = apiKey.slice(0, 10);

  // Hash the API key using Web Crypto (sync wrapper for mutation context)
  // We store the hash, not the raw key
  const apiKeyHash = syncHash(apiKey);

  return { apiKey, apiKeyHash, apiKeyPrefix };
}

/**
 * Verify an API key against a stored hash.
 */
export function verifyApiKey(apiKey: string, storedHash: string): boolean {
  const computedHash = syncHash(apiKey);
  return timingSafeEqual(computedHash, storedHash);
}

export function generateApprovalToken() {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return `apt_${uint8ArrayToBase64Url(array)}`;
}

export function generateRunId() {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return `run_${uint8ArrayToBase64Url(array)}`;
}

export function hashString(value: string) {
  return syncHash(value);
}

const BASE64_URL_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/**
 * Convert Uint8Array to base64url string without relying on btoa/Buffer.
 */
function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let output = "";
  let i = 0;

  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    output += BASE64_URL_ALPHABET[(n >> 18) & 63];
    output += BASE64_URL_ALPHABET[(n >> 12) & 63];
    output += BASE64_URL_ALPHABET[(n >> 6) & 63];
    output += BASE64_URL_ALPHABET[n & 63];
  }

  const remaining = bytes.length - i;
  if (remaining === 1) {
    const n = bytes[i] << 16;
    output += BASE64_URL_ALPHABET[(n >> 18) & 63];
    output += BASE64_URL_ALPHABET[(n >> 12) & 63];
  } else if (remaining === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    output += BASE64_URL_ALPHABET[(n >> 18) & 63];
    output += BASE64_URL_ALPHABET[(n >> 12) & 63];
    output += BASE64_URL_ALPHABET[(n >> 6) & 63];
  }

  return output;
}

/**
 * Simple synchronous hash using a fast non-crypto hash.
 * For production, consider using an async action with proper SHA-256.
 * This uses FNV-1a which is fast and good for hash tables.
 */
function syncHash(input: string): string {
  // FNV-1a 64-bit hash (good distribution, fast)
  let hash = BigInt("0xcbf29ce484222325");
  const fnvPrime = BigInt("0x100000001b3");

  for (let i = 0; i < input.length; i++) {
    hash ^= BigInt(input.charCodeAt(i));
    hash = BigInt.asUintN(64, hash * fnvPrime);
  }

  // Return as hex string
  return hash.toString(16).padStart(16, "0");
}

/**
 * Timing-safe string comparison to prevent timing attacks.
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return result === 0;
}
