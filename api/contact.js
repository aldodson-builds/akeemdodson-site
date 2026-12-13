// Vercel serverless function: POST /api/contact
//   { name, email, message, topic, org?, interest?, website }
// Emails each message to Akeem through Resend, with Reply-To set to the sender, so his own
// address never appears on the site. Used by the contact page and the academy proposal form.
// Settings come from environment variables (see .env.example). No dependencies.

const crypto = require('crypto');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TOPICS = {
  coaching: 'Coaching',
  mentorship: 'Career mentorship',
  academy: 'Academy or club',
  partnership: 'Sponsorship & partners',
  media: 'Media & press',
  other: 'Something else',
};
const INTERESTS = {
  masterclass: 'Progressive Training Masterclass',
  retainer: 'High-Performance Retainer',
  curriculum: 'Curriculum Design',
  workshop: 'Workshop',
  unsure: 'Not sure yet',
};

const line = (v, max) => String(v || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);
const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const to = process.env.CONTACT_TO || process.env.NOTIFY_EMAIL;
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM || !to) {
    console.error('contact: RESEND_API_KEY, RESEND_FROM or CONTACT_TO is not set');
    return res.status(500).json({ error: 'The contact form is not set up yet. Please try again later.' });
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};

  // Honeypot: real visitors never see or fill this field; bots usually do.
  if (body.website) return res.status(200).json({ ok: true });

  const name = line(body.name, 100);
  const email = line(body.email, 320).toLowerCase();
  const org = line(body.org, 150);
  const topic = TOPICS[body.topic] ? body.topic : 'other';
  const interest = INTERESTS[body.interest] || '';
  const message = String(body.message || '').trim().slice(0, 5000);

  if (!name) return res.status(400).json({ error: 'Please enter your name.' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (topic === 'academy' && !org) return res.status(400).json({ error: 'Please enter your academy, club or program.' });
  if (message.length < 10) return res.status(400).json({ error: 'Please write a little more in your message.' });

  const rows = [['From', `${name} <${email}>`], ['Topic', TOPICS[topic]]];
  if (org) rows.push(['Organization', org]);
  if (interest) rows.push(['Interested in', interest]);

  const text = rows.map(([k, v]) => `${k}: ${v}`).join('\n') + '\n\n' + message +
    '\n\n---\nSent from the contact form on akeemdodson.com. Reply to this email to answer.';
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#111">
  <table cellpadding="0" cellspacing="0" style="margin-bottom:18px">${rows.map(([k, v]) =>
    `<tr><td style="padding:2px 16px 2px 0;color:#777">${k}</td><td style="padding:2px 0"><b>${esc(v)}</b></td></tr>`).join('')}</table>
  <div style="white-space:pre-wrap;border-left:3px solid #ff3d2e;padding-left:14px">${esc(message)}</div>
  <p style="margin-top:22px;color:#777;font-size:13px">Sent from the contact form on akeemdodson.com. Reply to this email to answer.</p></div>`;

  const subject = `New message (${TOPICS[topic]}): ${org ? `${name}, ${org}` : name}`.slice(0, 150);
  // The idempotency key stops a double-click from sending the same message twice.
  const key = 'contact-' + crypto.createHash('sha256').update(email + '\n' + message).digest('hex');

  let r;
  try {
    r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: JSON.stringify({ from: process.env.RESEND_FROM, to, reply_to: email, subject, text, html }),
    });
  } catch (e) {
    console.error('contact: network error', e.message);
    return res.status(502).json({ error: "Your message couldn't be sent. Please try again." });
  }
  if (!r.ok) {
    let msg = '';
    try { msg = (await r.json()).message || ''; } catch { /* empty body */ }
    console.error('contact: send failed', r.status, msg);
    return res.status(502).json({ error: "Your message couldn't be sent. Please try again." });
  }
  return res.status(200).json({ ok: true });
};
