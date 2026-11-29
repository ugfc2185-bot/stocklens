// Sends email through SMTP when SMTP_URL is set (e.g. smtps://user:pass@smtp.gmail.com:465).
// Without SMTP (local use) the message is printed in the server window instead.
import nodemailer from "nodemailer";

let transport;

// Either a full SMTP_URL, or a Gmail address + app password (simplest for small volumes)
const gmail = () => process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD;
export const mailConfigured = () => Boolean(process.env.SMTP_URL || gmail());
/** True when running on a host (e.g. Vercel) rather than someone's own computer. */
export const isHosted = () => Boolean(process.env.VERCEL || process.env.HOSTED);

export function appUrl(req) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = req.headers;
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function sendMail({ to, subject, text }) {
  if (!mailConfigured()) {
    console.log(
      `\n──────── EMAIL (SMTP not configured, printed here instead) ────────\n` +
        `To: ${to}\nSubject: ${subject}\n\n${text}\n` +
        `────────────────────────────────────────────────────────────────────\n`
    );
    return { delivered: false };
  }
  transport ??= process.env.SMTP_URL
    ? nodemailer.createTransport(process.env.SMTP_URL)
    : nodemailer.createTransport({ service: "gmail", auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD.replace(/\s+/g, "") } });
  const from = process.env.MAIL_FROM || (process.env.GMAIL_USER ? `StockLens <${process.env.GMAIL_USER}>` : "StockLens <no-reply@stocklens.app>");
  await transport.sendMail({ from, to, subject, text });
  return { delivered: true };
}

export async function sendVerification(user, link) {
  return sendMail({
    to: user.email,
    subject: "Verify your StockLens email",
    text: `Hi ${user.name},\n\nConfirm your email address by opening this link (valid for 48 hours):\n${link}\n\nIf you didn't create a StockLens account, ignore this email.`,
  });
}

export async function sendReset(user, link) {
  return sendMail({
    to: user.email,
    subject: "Reset your StockLens password",
    text: `Hi ${user.name},\n\nSomeone asked to reset your StockLens password. Open this link to choose a new one (valid for 1 hour):\n${link}\n\nIf this wasn't you, ignore this email — your password won't change.`,
  });
}

export async function sendInvite(email, firmName, inviter, role, link) {
  return sendMail({
    to: email,
    subject: `${inviter} invited you to ${firmName} on StockLens`,
    text: `${inviter} has invited you to join ${firmName} on StockLens as ${role === "partner" ? "a partner" : "an assistant"}.\n\nCreate your account here (link valid for 7 days):\n${link}`,
  });
}
