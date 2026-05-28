import twilio from 'twilio';
import nodemailer from 'nodemailer';
import { supabase } from '../config/supabase.js';
import { logger } from '../config/logger.js';

const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

const mailer = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

export async function sendRebookingNotifications({ userId, userEmail, phone, oldSlot, newSlot }) {
  const daysImproved = oldSlot
    ? Math.round((new Date(oldSlot.date) - new Date(newSlot.date)) / (1000 * 60 * 60 * 24))
    : null;

  const shortDate = new Date(newSlot.date).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });

  const [smsResult, emailResult] = await Promise.allSettled([
    sendSMS({ phone, newSlot, shortDate, daysImproved }),
    sendEmail({ to: userEmail, newSlot, oldSlot, shortDate, daysImproved }),
  ]);

  await logNotification(userId, 'SMS', smsResult);
  await logNotification(userId, 'EMAIL', emailResult);

  return {
    sms: smsResult.status === 'fulfilled',
    email: emailResult.status === 'fulfilled',
  };
}

async function sendSMS({ phone, newSlot, shortDate, daysImproved }) {
  if (!phone || !process.env.TWILIO_ACCOUNT_SID) {
    logger.warn('SMS skipped: no phone or Twilio not configured');
    return;
  }

  const improvementNote = daysImproved ? ` (${daysImproved} days earlier!)` : '';
  const body =
    `✅ SlotHawk rebooked your PennDOT appointment!\n\n` +
    `📅 ${shortDate}${improvementNote}\n` +
    `🕐 ${formatTime(newSlot.time)}\n` +
    `📍 ${newSlot.location}\n\n` +
    `Log in at slothawk.app to view details.`;

  await twilioClient.messages.create({
    body,
    from: process.env.TWILIO_PHONE_NUMBER,
    to: phone,
  });

  logger.info('SMS sent', { phone });
}

async function sendEmail({ to, newSlot, oldSlot, shortDate, daysImproved }) {
  if (!to || !process.env.SMTP_USER) {
    logger.warn('Email skipped: no recipient or SMTP not configured');
    return;
  }

  const oldBlock = oldSlot
    ? `<p style="color:#6b7280;">Previously booked: ${new Date(oldSlot.date).toLocaleDateString()} at ${formatTime(oldSlot.time)} — ${oldSlot.location}</p>`
    : '';

  const improvementBadge = daysImproved
    ? `<span style="background:#dcfce7;color:#166534;padding:4px 10px;border-radius:20px;font-size:13px;font-weight:600;">${daysImproved} days earlier</span>`
    : '';

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:system-ui,sans-serif;background:#f9fafb;margin:0;padding:20px;">
  <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,0.08);">
    <div style="background:linear-gradient(135deg,#1d4ed8,#4f46e5);padding:32px;text-align:center;">
      <h1 style="color:#fff;margin:0;font-size:24px;">🎯 SlotHawk</h1>
      <p style="color:#bfdbfe;margin:8px 0 0;">Your appointment was automatically rebooked</p>
    </div>
    <div style="padding:32px;">
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:20px;margin-bottom:20px;">
        <p style="margin:0 0 8px;font-size:13px;color:#166534;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">New Appointment ${improvementBadge}</p>
        <p style="margin:0;font-size:22px;font-weight:700;color:#111827;">${shortDate}</p>
        <p style="margin:4px 0 0;font-size:16px;color:#374151;">${formatTime(newSlot.time)} &nbsp;·&nbsp; ${newSlot.location}</p>
      </div>
      ${oldBlock}
      <p style="color:#374151;line-height:1.6;">SlotHawk found a better slot and booked it instantly. Your monitoring continues — we'll rebook again if an even better time opens up.</p>
      <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard"
         style="display:block;background:#1d4ed8;color:#fff;text-decoration:none;text-align:center;padding:14px;border-radius:8px;font-weight:600;margin-top:20px;">
        View Dashboard →
      </a>
    </div>
    <div style="padding:16px 32px;border-top:1px solid #f3f4f6;text-align:center;">
      <p style="color:#9ca3af;font-size:12px;margin:0;">SlotHawk · PennDOT Appointment Optimizer</p>
    </div>
  </div>
</body>
</html>`;

  await mailer.sendMail({
    from: process.env.EMAIL_FROM,
    to,
    subject: `✅ Rebooked: PennDOT appointment moved to ${shortDate}`,
    html,
  });

  logger.info('Email sent', { to });
}

async function logNotification(userId, type, result) {
  const status = result.status === 'fulfilled' ? 'SENT' : 'FAILED';
  const error = result.status === 'rejected' ? result.reason?.message : null;
  await supabase.from('notification_log').insert({ user_id: userId, type, status, error });
}

function formatTime(time24) {
  if (!time24) return '';
  const [h, m] = time24.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${m.toString().padStart(2, '0')} ${period}`;
}
