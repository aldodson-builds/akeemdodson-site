// Vercel serverless function: /api/unsubscribe?e=<email>&t=<token>
// GET shows a confirm page with one button (so email scanners that open links don't unsubscribe anyone).
// POST unsubscribes: from that button, or from the one-click unsubscribe Gmail and Apple Mail show.
// Marks the Resend contact as unsubscribed, which stops all future emails to it (both lists).

const { valid } = require('./_unsub');

const SITE = process.env.SITE_URL || 'https://akeemdodson.com';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function page(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${title} | Akeem Dodson</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0c0e;color:#f3eee4;font:16px/1.6 Arial,Helvetica,sans-serif;padding:24px}
.card{max-width:460px;width:100%;background:#121418;border:1px solid #2a2e36;border-radius:18px;padding:36px 30px;text-align:center}
.eb{color:#ff3d2e;font:700 12px/1 'Courier New',monospace;letter-spacing:2px;text-transform:uppercase}
h1{font-size:28px;line-height:1.1;text-transform:uppercase;margin:12px 0 14px}p{color:#b9b4aa;margin:0 0 20px}
button,a.b{display:inline-block;background:#ff3d2e;color:#0b0c0e;border:0;font:700 15px Arial,sans-serif;padding:14px 26px;border-radius:999px;cursor:pointer;text-decoration:none}
a.l{color:#f3eee4}</style></head><body><div class="card"><div class="eb">More Than A Cricketer</div>${body}</div></body></html>`;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const q = req.query || {};
  const email = String(q.e || '').trim().toLowerCase();
  const t = String(q.t || '');

  if (!valid(email, t)) {
    return res.status(400).send(page('Link not valid', `<h1>Link not valid</h1><p>This unsubscribe link is incomplete or has expired. Use the link in your most recent email, or <a class="l" href="${SITE}/contact/">contact me</a> and I'll remove you.</p>`));
  }

  if (req.method === 'GET') {
    return res.status(200).send(page('Unsubscribe', `<h1>Unsubscribe?</h1><p>Stop all emails from Akeem Dodson to <b>${esc(email)}</b>, including book and movie updates.</p>
<form method="post" action="/api/unsubscribe?e=${encodeURIComponent(email)}&t=${t}"><button type="submit">Unsubscribe</button></form>`));
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).send(page('Not allowed', '<h1>Not allowed</h1>'));
  }

  let ok = false;
  try {
    const r = await fetch(`https://api.resend.com/contacts/${encodeURIComponent(email)}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ unsubscribed: true }),
    });
    ok = r.ok || r.status === 404; // 404: not on any list, so there is nothing to stop
    if (!ok) console.error('unsubscribe: update failed', r.status);
  } catch (e) {
    console.error('unsubscribe: network error', e.message);
  }

  if (!ok) {
    return res.status(502).send(page('Try again', `<h1>Something went wrong</h1><p>You weren't unsubscribed. Please try again in a minute, or <a class="l" href="${SITE}/contact/">contact me</a> and I'll remove you.</p>`));
  }
  return res.status(200).send(page('Unsubscribed', `<h1>You're unsubscribed.</h1><p>You won't get any more emails from me. Changed your mind? You can sign up again on the site anytime.</p><a class="b" href="${SITE}/">Back to the site</a>`));
};
