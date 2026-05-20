# Witches of the Wild Academy — Landing Page

Mobile-first centered landing page with a **self-hosted email signup endpoint**.

## What's in here

```
Site/
├── index.html          ← the landing page
├── styles.css          ← all styling, no build step
├── api/
│   └── notify.js       ← serverless function: validates email + sends notification
├── package.json        ← declares the Resend dependency
├── vercel.json         ← Vercel function config
├── .env.example        ← copy to .env and fill in
├── cover.jpg           ← (optional) drop your Book 1 cover here
└── author.jpg          ← (optional) drop your author photo here
```

## How the email signup works

When someone enters an email and hits "Notify Me":

1. The browser POSTs the email to your own `/api/notify` endpoint.
2. The endpoint runs three checks:
   - **Syntax** — valid email format
   - **Disposable blocklist** — rejects throwaway services (mailinator, tempmail, etc. — ~50 domains)
   - **MX record lookup** — confirms the domain actually accepts email (DNS check)
3. If valid, it sends a notification email to **ac@8bitsharks.com** with subject **"WotWA - Signups"** and the new subscriber's email in the body.

No 3rd-party signup forms. No public email-list services. Just your own endpoint.

## One-time setup (about 5 minutes)

### 1. Get a Resend API key (free)

Resend is the service that delivers the notification email. Free tier is 100 emails/day, no credit card.

1. Go to [resend.com](https://resend.com) and sign up (use **ac@8bitsharks.com** so notifications work out of the box).
2. Verify the email Resend sends you. This activates your account.
3. Dashboard → **API Keys** → **Create API Key** → name it `wotwa-site`, leave permissions as default → copy the key (starts with `re_`).

### 2. Deploy to Vercel (recommended — free)

1. Push this `Site/` folder to a GitHub repo (or use Vercel's CLI to deploy from local).
2. Go to [vercel.com](https://vercel.com), sign in, **New Project** → import the repo.
3. **Environment Variables** section → add:
   - `RESEND_API_KEY` = the key you copied above
4. Click **Deploy**.

Vercel will give you a URL like `wotwa.vercel.app`. The form will work immediately at that URL.

To use your own domain, add it under **Settings → Domains**.

### 3. (Alternative) Deploy to Netlify

Same idea. Netlify uses a slightly different path for serverless functions, so move `api/notify.js` to `netlify/functions/notify.js` and add this `netlify.toml`:

```toml
[build]
  functions = "netlify/functions"
  publish = "."

[[redirects]]
  from = "/api/notify"
  to 