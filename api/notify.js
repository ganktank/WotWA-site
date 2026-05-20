// /api/notify — self-hosted email signup endpoint
// Validates email (syntax + disposable check + MX record lookup)
// Sends notification to ac@8bitsharks.com via Resend
// Works on Vercel and Netlify (with the netlify adapter — see README)

import { Resend } from 'resend';
import dns from 'node:dns/promises';

// Domains that obviously aren't real
const DISPOSABLE = new Set([
  'mailinator.com', 'mailinator.net', 'tempmail.com', 'temp-mail.org', 'temp-mail.io',
  '10minutemail.com', '10minutemail.net', '20minutemail.com',
  'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org', 'sharklasers.com',
  'throwaway.email', 'throwawaymail.com', 'getairmail.com',
  'yopmail.com', 'yopmail.net', 'cool.fr.nf', 'jetable.fr.nf', 'nospam.ze.tc',
  'trashmail.com', 'trashmail.net', 'trashmail.io', 'mt2014.com',
  'getnada.com', 'nada.email', 'inboxbear.com',
  'maildrop.cc', 'dispostable.com', 'fakemailgenerator.com', 'fakeinbox.com',
  'tempinbox.com', 'mintemail.com', 'mohmal.com', 'spam4.me',
  'fakemail.net', 'tempmail.email', 'emailondeck.com', 'mailnesia.com',
  'discard.email', 'dropmail.me', 'tmail.io', 'tempr.email',
  'mailcatch.com', 'mailnull.com', 'spamgourmet.com', 'spambox.us',
  'getmaileri.com', 'tmailweb.com', 'instamail.email', 'instantemailaddress.com',
  'mvrht.net', 'a-bc.net', 'binkmail.com', 'mailtemp.info'
]);

// RFC 5321 max length on local-part is 64, domain 255, full 254
function isValidSyntax(email) {
  if (typeof email !== 'string') return false;
  if (email.length < 6 || email.length > 254) return false;
  // permissive but practical
  const re = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
  if (!re.test(email)) return false;
  const [local, domain] = email.split('@');
  if (local.length > 64) return false;
  if (domain.includes('..')) return false;
  return true;
}

async function hasMX(domain) {
  try {
    const mx = await dns.resolveMx(domain);
    if (mx && mx.length > 0) return true;
    // some domains accept mail at the A record fallback
    const a = await dns.resolve4(domain).catch(() => null);
    return !!(a && a.length > 0);
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  // CORS (allows the site to call this even if served from a different origin)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Body may arrive parsed (Vercel) or as a string — handle both
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const email = String(body.email || '').trim().toLowerCase();
    const honey = String(body._honey || '');

    // Honeypot — bots fill this, humans don't. Silently accept and discard.
    if (honey) {
      return res.status(200).json({ success: true });
    }

    // 1. Syntax
    if (!isValidSyntax(email)) {
      return res.status(400).json({ error: "That doesn't look like a valid email address." });
    }

    const domain = email.split('@')[1];

    // 2. Disposable email blocklist
    if (DISPOSABLE.has(domain)) {
      return res.status(400).json({ error: "Please use a real, non-disposable email address." });
    }

    // 3. MX record lookup (real domain that can receive mail)
    const mxOk = await hasMX(domain);
    if (!mxOk) {
      return res.status(400).json({ error: "That email's domain doesn't appear to receive mail." });
    }

    // 4. Send the notification via Resend
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.error('RESEND_API_KEY is not configured');
      return res.status(500).json({ error: 'Server not configured. Try again later.' });
    }

    const resend = new Resend(apiKey);
    const fromAddress = process.env.NOTIFY_FROM || 'WotWA Signups <onboarding@resend.dev>';
    const toAddress = process.env.NOTIFY_TO || 'ac@8bitsharks.com';

    const submittedAt = new Date().toISOString();
    const ip = (req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '').toString().split(',')[0].trim() || 'unknown';
    const ua = (req.headers['user-agent'] || '').toString().slice(0, 200);

    const result = await resend.emails.send({
      from: fromAddress,
      to: toAddress,
      subject: 'WotWA - Signups',
      text: [
        'New Book 2 notification signup',
        '',
        'Email: ' + email,
        'Time:  ' + submittedAt,
        'IP:    ' + ip,
        'UA:    ' + ua
      ].join('\n'),
      html: `
        <div style="font-family: -apple-system, Segoe UI, Roboto, sans-serif; color:#1a1c20;">
          <h2 style="margin:0 0 16px;color:#1d2f25;font-family:Georgia,serif;">New Book 2 Signup</h2>
          <table style="border-collapse:collapse;font-size:14px;">
            <tr><td style="padding:6px 14px 6px 0;color:#6b6e75;">Email</td><td style="padding:6px 0;font-weight:600;">${email}</td></tr>
            <tr><td style="padding:6px 14px 6px 0;color:#6b6e75;">Time</td><td style="padding:6px 0;">${submittedAt}</td></tr>
            <tr><td style="padding:6px 14px 6px 0;color:#6b6e75;">IP</td><td style="padding:6px 0;">${ip}</td></tr>
            <tr><td style="padding:6px 14px 6px 0;color:#6b6e75;vertical-align:top;">UA</td><td style="padding:6px 0;font-size:11px;color:#6b6e75;">${ua}</td></tr>
          </table>
          <p style="margin-top:24px;font-size:12px;color:#6b6e75;font-style:italic;">— Witches of the Wild Academy site</p>
        </div>
      `
    });

    if (result.error) {
      console.error('Resend error:', result.error);
      return res.status(500).json({ error: 'Could not deliver. Please try again in a moment.' });
    }

    return res.status(200).json({ success: true });

  } catch (err) {
    console.error('Notify handler error:', err);
    return res.status(500).json({ error: 'Server error. Please try again in a moment.' });
  }
}
