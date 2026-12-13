# akeemdodson.com

A static site plus three Vercel serverless functions: `api/subscribe.js` for two signup lists (the book waitlist and the *Chasing the Dream* movie updates), `api/unsubscribe.js` for the unsubscribe link in those emails, and `api/contact.js` for the contact form. There is no build step and no dependencies.

Pages: the homepage (`index.html`), `book/`, `chasingthedream/`, `coaching/`, `academies/` and `contact/`. The inner pages share `css/pages.css` and `js/pages.js`. Old WordPress addresses redirect to the new pages through `vercel.json`.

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
Coaching bookings stay on Calendly and aren't part of either list. Each session has its own Calendly link on the coaching page and the homepage.

## How the contact form works

The contact page and the academy proposal form post to `/api/contact`, which emails the message to `CONTACT_TO` (or `NOTIFY_EMAIL` if that's empty) with Reply-To set to the sender, so you can answer straight from your inbox. Your own email address never appears on the site. The same honeypot field filters out most bots.

## Unsubscribing

Every welcome email has an unsubscribe link in its footer, plus the one-click unsubscribe button Gmail and Apple Mail show next to the sender. Both go to `/api/unsubscribe`, which marks the Resend contact as unsubscribed, so it gets no more emails from either list. Signing up again switches it back on. The link is signed, so nobody can unsubscribe someone else's address.

Set `MAILING_ADDRESS` before launch: US law (CAN-SPAM) requires a postal address in marketing emails. A PO box or virtual mailbox is fine, and it appears only in emails, never on the site.

## Visitor stats

The pages load Vercel Web Analytics (cookie-free). Turn it on in Vercel under Project > Analytics, and stats start with the next deploy.

## Instagram grid

The Instagram tab shows a "Follow" card until it has a feed. Create a free feed at behold.so, connect the Instagram account, and paste the feed ID into `instagram.beholdFeedId` near the bottom of `index.html` (search for `beholdFeedId`).

## Search engines

`robots.txt` and `sitemap.xml` point Google at the live pages on akeemdodson.com, and every page has a canonical tag naming its akeemdodson.com address. After launch, add the site to Google Search Console and submit `https://akeemdodson.com/sitemap.xml`.

## Local preview

- The static pages work with any local server, but a static server can't run `/api/subscribe`, so the forms show an error there.
- To test the forms end to end, run `vercel dev` with your keys in `.env.local`.
