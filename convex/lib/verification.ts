const SHORTENER_HOSTS = new Set([
  "bit.ly",
  "t.co",
  "tinyurl.com",
  "tiny.cc",
  "goo.gl",
  "is.gd",
  "ow.ly",
  "buff.ly",
  "rebrand.ly",
]);

type VerificationResult = {
  originalUrl: string;
  finalUrl: string;
  redirectCount: number;
  domain: string;
  flags: string[];
  verified: boolean;
  riskScore: number;
};

export function verifyPaymentLink(params: {
  paymentLink: string;
  merchantDomain?: string;
}) {
  const { paymentLink, merchantDomain } = params;
  const url = new URL(paymentLink);
  const domain = normalizeHostname(url.hostname);
  const flags: string[] = [];

  if (url.protocol !== "https:") {
    flags.push("non_https");
  }

  if (SHORTENER_HOSTS.has(domain)) {
    flags.push("url_shortener");
  }

  if (isIpAddress(domain)) {
    flags.push("ip_address_host");
  }

  if (merchantDomain) {
    const normalizedMerchant = normalizeHostname(merchantDomain);
    if (normalizedMerchant && normalizedMerchant !== domain) {
      flags.push("merchant_domain_mismatch");
    }
  }

  const riskScore = computeRiskScore(flags);
  const verified = flags.length === 0;

  return {
    originalUrl: paymentLink,
    finalUrl: paymentLink,
    redirectCount: 0,
    domain,
    flags,
    verified,
    riskScore,
  } satisfies VerificationResult;
}

function normalizeHostname(hostname: string) {
  return hostname.replace(/^www\./, "").toLowerCase();
}

function isIpAddress(hostname: string) {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
}

function computeRiskScore(flags: string[]) {
  let score = 0;

  if (flags.includes("url_shortener")) {
    score += 40;
  }
  if (flags.includes("merchant_domain_mismatch")) {
    score += 30;
  }
  if (flags.includes("non_https")) {
    score += 15;
  }
  if (flags.includes("ip_address_host")) {
    score += 20;
  }

  return Math.min(100, score);
}
