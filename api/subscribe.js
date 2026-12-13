// Vercel serverless function: POST /api/subscribe  { email, list: "book" | "movie" }
// Two separate signup lists, each kept in its own Resend segment:
//   book  = book waitlist (welcome email carries the free Starter Kit)
//   movie = "Chasing the Dream" documentary updates
// Saves the contact, adds it to that list's segment, and sends that list's welcome email.
// Settings come from environment variables (see .env.example). Uses the Resend REST API
// directly, so there are no dependencies.

const crypto = require('crypto');
const unsub = require('./_unsub');

const API = 'https://api.resend.com';
const SITE = process.env.SITE_URL || 'https://akeemdodson.com';
const KIT_URL = process.env.STARTER_KIT_URL || 'https://morethanacricketer.gumroad.com/l/Free_pro_kit';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// US anti-spam law (CAN-SPAM) requires a postal address in marketing emails. A PO box or virtual mailbox is fine.
const ADDRESS = (process.env.MAILING_ADDRESS || '').trim();

const LISTS = {
  book: {
    label: 'Book waitlist',
    segment: () => process.env.RESEND_SEGMENT_ID,
    eyebrow: 'The book · waitlist',
    subject: "You're on the list (plus your free Starter Kit)",
    heading: "You're on the list.",
    paras: [
      'Thanks for joining the waitlist for <b>How to Be a Professional Cricketer in America</b>. You\'ll hear from me first when it launches, with early access and 20% off the launch price.',
      "While you wait, grab the free Aspiring Pro's Starter Kit: the email script, the 6-second pro resume and the daily habits tracker.",
    ],
    cta: { text: 'Get the free Starter Kit →', url: KIT_URL },
  },
  movie: {
    label: 'Movie updates',
    segment: () => process.env.RESEND_MOVIE_SEGMENT_ID,
    eyebrow: 'Chasing the Dream · the squad',
    subject: "Welcome to the squad: Chasing the Dream",
    heading: "You're in the squad.",
    paras: [
      'Thanks for following <b>Chasing the Dream: An American Cricket Story</b>, the documentary series on the first home-grown generation of American cricketers.',
      "We're filming now. You'll be first to see the teaser, behind-the-scenes updates and screening news.",
    ],
    cta: { text: 'Follow the project →', url: SITE + '/#movie' },
  },
};

async function resend(method, path, body, extraHeaders = {}) {
  let r;
  try {
    r = await fetch(API + path, {
      method,
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        ...extraHeaders,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch (e) {
    return { ok: false, status: 0, data: { message: 'Network error: ' + e.message } };
  }
  let data = {};
  try { data = await r.json(); } catch { /* empty body */ }
  return { ok: r.ok, status: r.status, data };
}

const strip = s => s.replace(/<[^>]+>/g, '');

const escHtml = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function welcomeEmail(L, unsubUrl) {
  const why = `You're getting this because you joined the ${L.label.toLowerCase()} list on akeemdodson.com.`;
  const text = [L.heading, '', ...L.paras.map(strip).flatMap(p => [p, '']), `${L.cta.text.replace(' →', '')}: ${L.cta.url}`, '',
    'Train smarter. Play better.', 'Akeem Dodson', 'More Than A Cricketer', '', '---', why,
    `Unsubscribe: ${unsubUrl}`, ...(ADDRESS ? [ADDRESS] : [])].join('\n');

  const html = `<!doctype html><html><body style="margin:0;background:#0b0c0e;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#f3eee4">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#121418;border:1px solid #2a2e36;border-radius:16px">
    <tr><td style="padding:36px 32px 8px">
      <p style="margin:0 0 6px;color:#ff3d2e;font:700 12px/1 'Courier New',monospace;letter-spacing:2px;text-transform:uppercase">${L.eyebrow}</p>
      <h1 style="margin:0 0 18px;font-size:30px;line-height:1.05;text-transform:uppercase">${L.heading}</h1>
      ${L.paras.map(p => `<p style="margin:0 0 16px;color:#b9b4aa;font-size:16px;line-height:1.6">${p.replace(/<b>/g, '<b style="color:#f3eee4">')}</p>`).join('\n      ')}
      <a href="${L.cta.url}" style="display:inline-block;margin-top:8px;background:#ff3d2e;color:#0b0c0e;font-weight:700;font-size:15px;text-decoration:none;padding:14px 24px;border-radius:999px">${L.cta.text}</a>
    </td></tr>
    <tr><td style="padding:28px 32px 32px;color:#b9b4aa;font-size:14px;line-height:1.6">Train smarter. Play better.<br><b style="color:#f3eee4">Akeem Dodson</b> · More Than A Cricketer</td></tr>
  </table>
  <p style="max-width:560px;margin:18px auto 0;color:#7d828c;font-size:12px;line-height:1.6;text-align:center">${why}<br><a href="${unsubUrl}" style="color:#b9b4aa">Unsubscribe</a>${ADDRESS ? `<br>${escHtml(ADDRESS)}` : ''}</p>
  </td></tr></table></body></html>`;

  return { subject: L.subject, html, text };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM) {
    console.error('subscribe: RESEND_API_KEY or RESEND_FROM is not set');
    return res.status(500).json({ error: 'Signup is not set up yet. Please try again later.' });
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};

  // Honeypot: real visitors never see or fill this field; bots usually do.
  if (body.website) return res.status(200).json({ ok: true });

  const listKey = body.list || 'book';
  const L = LISTS[listKey];
  if (!L) return res.status(400).json({ error: 'Unknown list.' });

  const email = String(body.email || '').trim().toLowerCase();
  if (email.length > 320 || !EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  const seg = L.segment();
  const who = encodeURIComponent(email);

  // 1. Create the contact, placed straight into this list's segment.
  const contact = { email, unsubscribed: false };
  if (seg) contact.segments = [{ id: seg }];
  const created = await resend('POST', '/contacts', contact);

  if (!created.ok) {
    // Creation failed. If the contact already exists (e.g. on the other list), we can still
    // read its segments; otherwise this is a real error.
    const segs = await resend('GET', `/contacts/${who}/segments?limit=100`);
    if (!segs.ok) {
      console.error('subscribe: create contact failed', created.status, created.data.message || '');
      return res.status(502).json({ error: 'Something went wrong. Please try again.' });
    }
    // They just asked to join, so clear any earlier unsubscribe.
    await resend('PATCH', `/contacts/${who}`, { unsubscribed: false });
    const inList = seg && (segs.data.data || []).some(s => s.id === seg);
    if (!seg || inList) return res.status(200).json({ ok: true, already: true });

    // Existing contact joining this list for the first time.
    const added = await resend('POST', `/contacts/${who}/segments/${encodeURIComponent(seg)}`);
    if (!added.ok) {
      console.error('subscribe: add to segment failed', added.status, added.data.message || '');
      return res.status(502).json({ error: 'Something went wrong. Please try again.' });
    }
  }

  // 2. Welcome email for this list. The idempotency key stops a double-click from sending it twice.
  const unsubUrl = unsub.link(SITE, email);
  const mail = welcomeEmail(L, unsubUrl);
  const key = `welcome-${listKey}-` + crypto.createHash('sha256').update(email).digest('hex');
  const sent = await resend('POST', '/emails', {
    from: process.env.RESEND_FROM,
    to: email,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    headers: { 'List-Unsubscribe': `<${unsubUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    ...(process.env.RESEND_REPLY_TO ? { reply_to: process.env.RESEND_REPLY_TO } : {}),
  }, { 'Idempotency-Key': key });
  if (!sent.ok) console.error('subscribe: welcome email failed', sent.status, sent.data.message || '');

  // 3. Optional heads-up to Akeem. Failures here never affect the visitor.
  if (process.env.NOTIFY_EMAIL) {
    await resend('POST', '/emails', {
      from: process.env.RESEND_FROM,
      to: process.env.NOTIFY_EMAIL,
      subject: `New signup (${L.label}): ${email}`,
      text: `${email} just joined the ${L.label.toLowerCase()} list on akeemdodson.com.`,
    });
  }

  return res.status(200).json({ ok: true, list: listKey });
};
