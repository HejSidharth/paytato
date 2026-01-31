type PolicyInput = {
  totalAmountCents: number;
  currency: string;
  domain: string;
  verified: boolean;
  flags: string[];
};

type OrganizationPolicy = {
  defaultCurrency?: string | null;
  maxAmountCents?: number | null;
  autoApproveThresholdCents?: number | null;
  allowedMerchantDomains?: string[] | null;
  blockedMerchantDomains?: string[] | null;
};

export type PolicyDecision = {
  decision: "approved" | "needs_approval" | "rejected";
  reasons: string[];
};

export function evaluatePolicy(
  policy: OrganizationPolicy,
  input: PolicyInput,
): PolicyDecision {
  const reasons: string[] = [];

  if (policy.maxAmountCents && input.totalAmountCents > policy.maxAmountCents) {
    return {
      decision: "rejected",
      reasons: ["amount_exceeds_policy_max"],
    };
  }

  if (
    policy.defaultCurrency &&
    policy.defaultCurrency.toUpperCase() !== input.currency
  ) {
    return {
      decision: "rejected",
      reasons: ["currency_mismatch"],
    };
  }

  if (policy.blockedMerchantDomains?.length) {
    const blocked = policy.blockedMerchantDomains.map((domain) =>
      domain.toLowerCase(),
    );
    if (blocked.includes(input.domain)) {
      return {
        decision: "rejected",
        reasons: ["domain_blocked"],
      };
    }
  }

  if (policy.allowedMerchantDomains?.length) {
    const allowed = policy.allowedMerchantDomains.map((domain) =>
      domain.toLowerCase(),
    );
    if (!allowed.includes(input.domain)) {
      reasons.push("domain_not_allowlisted");
    }
  }

  if (!input.verified) {
    reasons.push("verification_flags_present");
  }

  if (reasons.length > 0) {
    return {
      decision: "needs_approval",
      reasons,
    };
  }

  if (
    policy.autoApproveThresholdCents &&
    input.totalAmountCents <= policy.autoApproveThresholdCents
  ) {
    return {
      decision: "approved",
      reasons: ["auto_approved"],
    };
  }

  return {
    decision: "needs_approval",
    reasons: ["approval_required"],
  };
}
