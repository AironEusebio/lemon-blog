# The Marginalia — Lemon Squeezy subscription test

A small blog with a paywall, wired up to Lemon Squeezy for real recurring
billing (monthly + annual). Built to answer one question: **can I run a
working subscription paywall on Lemon Squeezy?** Yes — this is the proof.

What's real here: the checkout, the webhook signature verification, and the
unlock-on-payment logic. What's simplified because this is a test: login is
just "type your email," there's no password, and the "database" is a JSON
file (`db/data.json`) instead of a real one.

## How it works

1. Someone clicks **Subscribe monthly** or **Subscribe annually**.
2. That opens a Lemon Squeezy checkout (hosted, as an overlay) for the
   matching variant, with their email attached as `checkout[custom][user_email]`.
3. They pay with a real card (or, in test mode, Lemon Squeezy's test card).
4. Lemon Squeezy sends a `subscription_created` webhook to
   `/webhook/lemonsqueezy`. The server verifies the signature, reads
   `meta.custom_data.user_email` to know *whose* subscription this is, and
   marks them active in `db/data.json`.
5. Locked posts check that record. Active subscription → full post.
   No subscription → blurred preview + a prompt to subscribe.

## 1. Set up Lemon Squeezy (test mode)

1. Create a free account at lemonsqueezy.com, or use an existing store.
2. Make sure **Test mode** is on (toggle in the dashboard) so you're not
   touching real money while trying this out.
3. Create one **Subscription** product called something like "The
   Marginalia" with two **variants**: Monthly and Annual, each with its
   own price.
4. Open the product, click **Share**, and copy each variant's checkout
   link. The number at the end of the URL
   (`.../checkout/buy/4f8c2a91-...`) is the variant ID you need below.
   (Lemon Squeezy variant IDs are sometimes numeric, sometimes a UUID
   depending on store settings — just copy whatever's in that URL slot.)
5. Go to **Settings → Webhooks → Add webhook**. You'll need a public
   URL for this (see step 3 below first if you're running locally).
   - **URL**: `https://YOUR_TUNNEL_URL/webhook/lemonsqueezy`
   - **Signing secret**: make up any random string, 6–40 characters.
   - **Events**: select all the `subscription_*` events (created, updated,
     cancelled, resumed, expired, paused, unpaused, payment_success,
     payment_failed).

## 2. Configure the app

```bash
cp .env.example .env
```

Fill in `.env`:

```
LS_STORE_SUBDOMAIN=your-store        # the part before .lemonsqueezy.com
LS_MONTHLY_VARIANT_ID=...            # from the Monthly checkout link
LS_ANNUAL_VARIANT_ID=...             # from the Annual checkout link
LS_WEBHOOK_SECRET=...                # the exact string you typed into the LS dashboard
SESSION_SECRET=any-random-string
```

## 3. Run it

```bash
npm install
npm start
```

The app runs at `http://localhost:3000`. To let Lemon Squeezy's webhook
reach your machine, expose it with a tunnel — `ngrok http 3000` is the
usual choice, or `cloudflared tunnel --url http://localhost:3000`. Take
the `https://...` URL it gives you and use it as the webhook URL in step 1.

If you change the tunnel URL later, update the webhook URL in the Lemon
Squeezy dashboard to match.

## 4. Try the flow

1. Visit the homepage, open a locked post — you'll see a blurred preview
   and a paywall card.
2. Scroll to pricing, type an email, click **Subscribe monthly**.
3. In the Lemon Squeezy checkout, use the test card `4242 4242 4242 4242`,
   any future expiry date, any 3-digit CVC.
4. After paying, you'll land back on the site. Give it a few seconds for
   the webhook to arrive, then visit `/webhook-log` (debug page) — you
   should see your email with `status: active`.
5. Open the locked post again. It should now show the full text.
6. Visit `/account` — you'll see your plan, renewal date, and links to
   Lemon Squeezy's hosted **customer portal** (cancel/manage) and
   **update payment method** page.

## 5. Deploying to Render (so it has a real public URL)

Render runs a real persistent Node server — unlike Netlify/Vercel, which only run short-lived serverless functions and can't host this kind of app. The repo includes `render.yaml`, which sets up both the web service and a free Postgres database in one go.

**A. Push this to GitHub.** Render deploys from a Git repo, not a zip upload.
```bash
git init
git add .
git commit -m "Lemon Squeezy subscription test app"
```
Create a new repo on GitHub, then follow GitHub's instructions to push (something like `git remote add origin <your-repo-url>` then `git push -u origin main`).

**B. Create the Render services.**
1. Go to render.com, sign up/log in, click **New → Blueprint**.
2. Connect the GitHub repo you just pushed.
3. Render reads `render.yaml` and proposes a **web service** + a **free Postgres database**. Click **Apply**.

**C. Fill in the Lemon Squeezy values.** Render will prompt you for the env vars marked `sync: false` in `render.yaml` — these aren't auto-generated because they're specific to your Lemon Squeezy store:
- `LS_STORE_SUBDOMAIN`
- `LS_MONTHLY_VARIANT_ID`
- `LS_ANNUAL_VARIANT_ID`
- `LS_WEBHOOK_SECRET` (the same string you'll type into the Lemon Squeezy dashboard)

`SESSION_SECRET` is auto-generated, and `DATABASE_URL` is wired automatically from the Postgres database Render just created for you.

**D. Get your live URL.** Once deployed, Render gives you something like `https://the-marginalia.onrender.com`. That's a real public URL — open it in a browser, it's the same site you tested locally.

**E. Point Lemon Squeezy's webhook at it.** Back in the Lemon Squeezy dashboard (Settings → Webhooks), set the webhook URL to:
```
https://the-marginalia.onrender.com/webhook/lemonsqueezy
```
No more tunneling needed — Render's URL is reachable from the internet on its own.

**One caveat:** Render's free web service spins down after periods of inactivity and takes 30–60 seconds to wake back up on the next request. That's fine for testing; if a real webhook arrives while the service is asleep, Render wakes it and Lemon Squeezy's automatic retries (it tries up to 3 more times) will catch it.



**Production-real:**
- Webhook signature verification (HMAC-SHA256, raw body, timing-safe compare)
- Checkout → webhook → unlock flow
- Subscription status handling (active, on_trial, past_due, cancelled, expired, paused)
- Customer portal / update-payment-method links pulled straight from the webhook payload
- **Database**: Postgres when `DATABASE_URL` is set (e.g. on Render) — this actually persists across restarts and redeploys. Falls back to a local JSON file (`db/data.json`) automatically when no `DATABASE_URL` is present, purely for convenience when poking around on your own machine.
- Paywall truncation happens server-side — the locked portion of a post never reaches the browser for someone without an active subscription. (Earlier versions of this app generated the full post HTML and hid the rest with CSS, which meant the "locked" text was actually sitting in the page source the whole time. Fixed.)

**Simplified for testing — swap these out before going live:**
- **Auth**: email-only, no password, no verification email. Fine for testing
  the payment flow; not fine for a real paid product. Add proper auth
  (magic links, OAuth, or a real password flow) before launch.
- **Webhook idempotency**: the handler doesn't yet dedupe repeated webhook
  deliveries (Lemon Squeezy retries on failure). For production, store the
  event ID and skip ones you've already processed.

## File map

```
server.js          Routes, session handling, wiring everything together
webhook.js         Signature verification + subscription state updates
lemonsqueezy.js     Builds the checkout URLs
db.js              Picks Postgres or local JSON automatically (see below)
db.postgres.js     Postgres-backed storage (used when DATABASE_URL is set)
db.local.js        JSON-file storage (used for local testing without a DB)
posts.js           Sample blog content (some free, some locked)
render.yaml        Render deployment config (web service + free Postgres)
views/             EJS templates
public/css/        Stylesheet
```
