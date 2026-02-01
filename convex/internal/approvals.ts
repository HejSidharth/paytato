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
    
    console.log("[sendApprovalEmail] Sending to:", args.to);
    console.log("[sendApprovalEmail] From:", from);
    console.log("[sendApprovalEmail] Approve URL:", approveUrl);
    
    const result = await resend.emails.send({
      from,
      to: args.to,
      subject: `Approve payment: ${amount} ${args.currency} to ${merchant}`,
      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Payment approval</title>
</head>
<body style="margin:0; padding:0; background-color:#f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 480px; margin: 0 auto;">
          <!-- Brand header -->
          <tr>
            <td style="padding: 0 0 24px 0; text-align: center;">
              <span style="font-size: 22px; font-weight: 700; letter-spacing: -0.02em; color: #0f172a;">Paytato</span>
            </td>
          </tr>
          <!-- Card -->
          <tr>
            <td style="background-color: #ffffff; border-radius: 16px; box-shadow: 0 1px 3px rgba(0,0,0,0.08); overflow: hidden;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <!-- Accent bar -->
                <tr>
                  <td style="height: 4px; background-color: #0f172a;"></td>
                </tr>
                <tr>
                  <td style="padding: 32px 32px 28px 32px;">
                    <p style="margin: 0 0 8px 0; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b;">Payment approval</p>
                    <h1 style="margin: 0 0 24px 0; font-size: 24px; font-weight: 600; letter-spacing: -0.02em; color: #0f172a; line-height: 1.3;">Approve this payment?</h1>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0;">
                      <tr>
                        <td style="padding: 20px 20px 16px 20px;">
                          <p style="margin: 0 0 4px 0; font-size: 12px; font-weight: 500; color: #64748b;">Merchant</p>
                          <p style="margin: 0; font-size: 17px; font-weight: 600; color: #0f172a;">${merchant}</p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 0 20px 20px 20px;">
                          <p style="margin: 0 0 4px 0; font-size: 12px; font-weight: 500; color: #64748b;">Amount</p>
                          <p style="margin: 0; font-size: 24px; font-weight: 700; letter-spacing: -0.02em; color: #0f172a;">${amount} ${args.currency}</p>
                        </td>
                      </tr>
                    </table>
                    <p style="margin: 24px 0 0 0; font-size: 14px; color: #64748b;">Choose an action below. This link expires in 30 minutes.</p>
                  </td>
                </tr>
                <!-- Buttons -->
                <tr>
                  <td style="padding: 0 32px 32px 32px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td width="50%" style="padding-right: 8px;">
                          <a href="${approveUrl}" style="display: block; padding: 14px 20px; background-color: #0f172a; color: #ffffff; text-decoration: none; font-size: 15px; font-weight: 600; text-align: center; border-radius: 10px;">Approve</a>
                        </td>
                        <td width="50%" style="padding-left: 8px;">
                          <a href="${rejectUrl}" style="display: block; padding: 14px 20px; background-color: #f1f5f9; color: #475569; text-decoration: none; font-size: 15px; font-weight: 600; text-align: center; border-radius: 10px; border: 1px solid #e2e8f0;">Reject</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding: 24px 20px 0 20px; text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #94a3b8;">Sent by Paytato · Payment orchestration for AI agents</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `,
    });

    console.log("[sendApprovalEmail] Resend result:", JSON.stringify(result));

    return { sent: true };
  },
});
