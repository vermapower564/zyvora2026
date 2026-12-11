import nodemailer from 'nodemailer';

export interface EmailSendResult {
  sent: boolean;
  configured: boolean;
  messageId?: string;
  error?: string;
}

function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASSWORD?.trim();
  const from = process.env.SMTP_FROM?.trim() || user || 'noreply@zyvora.com';
  const fromName = process.env.SMTP_FROM_NAME?.trim() || 'ZYVORA';

  const isPlaceholder =
    !host ||
    host === 'smtp.provider.com' ||
    !user ||
    user === 'your-smtp-user' ||
    !pass ||
    pass === 'your-smtp-password';

  return {
    configured: !isPlaceholder,
    host,
    port: Number.isNaN(port) ? 587 : port,
    user,
    pass,
    from: `"${fromName}" <${from}>`,
  };
}

export function isSmtpConfigured(): boolean {
  return getSmtpConfig().configured;
}

export function getSmtpPublicStatus(): { configured: boolean; host: string | null; port: number | null } {
  const cfg = getSmtpConfig();
  return {
    configured: cfg.configured,
    host: cfg.configured ? cfg.host || null : null,
    port: cfg.configured ? cfg.port : null,
  };
}

function wrapZyvoraEmailTemplate(title: string, bodyHtml: string): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://zyvora.vercel.app';
  return `
  <div style="background:#09090b;color:#f4f4f5;font-family:Inter,system-ui,-apple-system,sans-serif;padding:32px 16px;">
    <div style="max-width:560px;margin:0 auto;background:#18181b;border:1px solid #27272a;border-radius:20px;overflow:hidden;">
      <div style="padding:24px 28px;border-bottom:1px solid #27272a;text-align:center;">
        <div style="font-size:24px;font-weight:900;letter-spacing:0.18em;color:#ffffff;">
          Z<span style="color:#f59e0b;">Y</span>VORA
        </div>
        <div style="font-size:11px;color:#a1a1aa;letter-spacing:0.12em;text-transform:uppercase;margin-top:4px;">
          India-First Luxury Multi-Vendor Marketplace
        </div>
      </div>
      <div style="padding:28px;">
        <h2 style="margin:0 0 16px 0;font-size:20px;color:#ffffff;">${title}</h2>
        ${bodyHtml}
      </div>
      <div style="padding:18px 28px;background:#09090b;border-top:1px solid #27272a;text-align:center;font-size:12px;color:#717171;">
        <p style="margin:0;">&copy; ${new Date().getFullYear()} ZYVORA India. All rights reserved.</p>
        <p style="margin:6px 0 0 0;"><a href="${appUrl}" style="color:#f59e0b;text-decoration:none;">Visit ZYVORA Store</a></p>
      </div>
    </div>
  </div>`;
}

export async function sendEmail(to: string, subject: string, html: string): Promise<EmailSendResult> {
  const cfg = getSmtpConfig();
  if (!cfg.configured || !cfg.host) {
    return { sent: false, configured: false };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
      tls: {
        rejectUnauthorized: process.env.NODE_ENV === 'production',
      },
    });

    const info = await transporter.sendMail({
      from: cfg.from,
      to,
      subject,
      html,
    });

    return { sent: true, configured: true, messageId: info.messageId };
  } catch (err: unknown) {
    return {
      sent: false,
      configured: true,
      error: err instanceof Error ? err.message : 'SMTP delivery failed',
    };
  }
}

export async function sendOtpEmail(params: {
  to: string;
  name: string;
  otp: string;
  purpose: 'EMAIL_VERIFICATION' | 'PASSWORD_RESET' | 'SECURITY_VERIFICATION';
  expiryMinutes?: number;
}): Promise<EmailSendResult> {
  const minutes = params.expiryMinutes || parseInt(process.env.OTP_EXPIRY_MINUTES || '5', 10);
  const heading =
    params.purpose === 'PASSWORD_RESET'
      ? 'ZYVORA Password Reset Code'
      : 'ZYVORA Verification Code';

  const html = wrapZyvoraEmailTemplate(
    heading,
    `
    <p style="font-size:14px;color:#d4d4d8;line-height:1.6;">Hello ${params.name},</p>
    <p style="font-size:14px;color:#d4d4d8;line-height:1.6;">Your ZYVORA verification code is:</p>
    <div style="margin:24px 0;padding:18px;background:#09090b;border:1px dashed #f59e0b;border-radius:14px;text-align:center;">
      <span style="font-size:32px;font-weight:900;letter-spacing:0.3em;color:#f59e0b;font-family:monospace;">${params.otp}</span>
    </div>
    <p style="font-size:13px;color:#a1a1aa;line-height:1.6;">
      This code expires in <strong>${minutes} minutes</strong> and can only be used once.
      If you did not request this code, you can safely ignore this email.
    </p>`
  );

  return sendEmail(params.to, heading, html);
}

export async function sendWelcomeEmail(params: {
  to: string;
  name: string;
  couponCode?: string;
}): Promise<EmailSendResult> {
  const html = wrapZyvoraEmailTemplate(
    `Welcome to ZYVORA, ${params.name}!`,
    `
    <p style="font-size:14px;color:#d4d4d8;line-height:1.6;">
      Thank you for joining ZYVORA India — your curated destination for luxury electronics, designer fashion, and verified multi-vendor craftsmanship.
    </p>
    ${
      params.couponCode
        ? `<div style="margin:20px 0;padding:16px;background:#09090b;border:1px solid #f59e0b;border-radius:14px;text-align:center;">
            <div style="font-size:11px;color:#a1a1aa;text-transform:uppercase;letter-spacing:0.1em;">Your Welcome Offer</div>
            <div style="font-size:22px;font-weight:900;color:#f59e0b;letter-spacing:0.15em;margin:6px 0;">${params.couponCode}</div>
            <div style="font-size:12px;color:#d4d4d8;">₹200 OFF on your first order above ₹999 (Valid 7 days)</div>
           </div>`
        : ''
    }`
  );

  return sendEmail(params.to, 'Welcome to ZYVORA India', html);
}

export async function sendSecurityAlertEmail(params: {
  to: string;
  name: string;
  eventTitle: string;
  eventDetail: string;
}): Promise<EmailSendResult> {
  const html = wrapZyvoraEmailTemplate(
    params.eventTitle,
    `
    <p style="font-size:14px;color:#d4d4d8;line-height:1.6;">Hello ${params.name},</p>
    <p style="font-size:14px;color:#d4d4d8;line-height:1.6;">${params.eventDetail}</p>
    <p style="font-size:12px;color:#f87171;line-height:1.6;margin-top:16px;">
      If you did not perform this action, please reset your password and contact ZYVORA support immediately.
    </p>`
  );

  return sendEmail(params.to, `ZYVORA Security Alert: ${params.eventTitle}`, html);
}
