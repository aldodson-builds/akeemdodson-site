# akeemdodson.com

A static site (`index.html` and `images/`) plus one Vercel serverless function (`api/subscribe.js`) for two signup lists: the book waitlist and the *Chasing the Dream* movie updates. There is no build step and no dependencies.

## Deploy (GitHub + Vercel)

1. Push this folder to a GitHub repo. `.gitignore` already leaves out `source-photos/` and secrets.
2. In Vercel, import the repo. Framework preset: **Other**. Leave the build and output settings empty.
3. Add the environment variables from `.env.example` (Project > Settings > Environment Variables), then redeploy.
4. Add `akeemdodson.com` under Project > Settings > Domains and set the DNS records Vercel shows you at your domain registrar.

## Resend setup

1. **Domains > Add domain:** verify `akeemdodson.com` by adding the DNS records Resend lists (SPF, DKIM, optional DMARC).
   If you have email at this domain, keep your existing MX records when you change DNS.
2. **API Keys:** create a key and put it in `RESEND_API_KEY`.
3. Create two segments, "Book waitlist" and "Movie updates". Put their IDs in `RESEND_SEGMENT_ID` and `RESEND_MOVIE_SEGMENT_ID`.
   Each segment is its own list: send a Broadcast to one segment and only that list gets it.

## How the signup lists work

Both forms post `{ email, list }` to `/api/subscribe`, where `list` is `book` (The Book section) or `movie` (The Movie section). The function:

1. Creates the contact in Resend, inside that list's segment.
   If the person is already a contact from the other list, it adds them to this list's segment instead.
2. Sends that list's welcome email: the book one has the Starter Kit link, the movie one has the project updates. An idempotency key stops double-clicks from sending it twice.
3. Optionally emails `NOTIFY_EMAIL` that someone joined, naming the list.

If someone joins a list they're already on, they see "already on the list" and get no second email. A hidden honeypot field filters out most bots.
Coaching bookings stay on Calendly and aren't part of either list.

## Local preview

- The static pages work with any local server, but a static server can't run `/api/subscribe`, so the form shows an error there.
- To test the form end to end, run `vercel dev` with your keys in `.env.local`.
