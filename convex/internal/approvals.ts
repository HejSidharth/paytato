"use node";

import { internalAction } from "../_generated/server";
import { v } from "convex/values";
import { Resend } from "resend";

export const sendApprovalEmail = internalAction({
  args: {
    to: v.string(),
    approvalToken: v.string(),
    intentId: v.id("paymentIntents"),
    amountCents: v.number(),
    currency: v.string(),
    merchantName: v.optional(v.string()),
  },
  handler: async (
    _ctx: any,
    args: {
      to: string;
      approvalToken: string;
      intentId: string;
      amountCents: number;
      currency: string;
      merchantName?: string;
    },
  ) => {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.warn("RESEND_API_KEY not set, skipping email send");
      return { sent: false };
    }

    const appUrl =
      process.env.APP_URL ??
      process.env.NEXT_PUBLIC_APP_URL ??
      "http://localhost:3000";
    const approveUrl = `${appUrl}/approve?token=${args.approvalToken}&decision=approved`;
    const rejectUrl = `${appUrl}/approve?token=${args.approvalToken}&decision=rejected`;
    const amount = (args.amountCents / 100).toLocaleString();
    const merchant = args.merchantName ?? "Unknown merchant";

    const resend = new Resend(apiKey);
    const from = process.env.RESEND_FROM ?? "Paytato <approvals@paytato.io>";
    await resend.emails.send({
      from,
      to: args.to,
      subject: `Payment approval: ${amount} ${args.currency} to ${merchant}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Payment approval requested</h2>
          <p><strong>Merchant:</strong> ${merchant}</p>
          <p><strong>Amount:</strong> ${amount} ${args.currency}</p>
          <p><strong>Intent:</strong> ${args.intentId}</p>
          <div style="margin: 24px 0;">
            <a href="${approveUrl}" style="padding: 10px 18px; background: #0b7a75; color: #fff; text-decoration: none; border-radius: 999px;">Approve</a>
            <a href="${rejectUrl}" style="padding: 10px 18px; background: #f3f1ea; color: #111; text-decoration: none; border-radius: 999px; margin-left: 10px;">Reject</a>
          </div>
          <p style="font-size: 12px; color: #666;">This link expires in 30 minutes.</p>
        </div>
      `,
    });

    return { sent: true };
  },
});
