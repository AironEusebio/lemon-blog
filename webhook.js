// webhook.js
// Handles incoming POST requests from Lemon Squeezy at /webhook/lemonsqueezy
//
// IMPORTANT: signature verification needs the EXACT raw request body bytes,
// not a re-serialized JSON.parse(...) object — that's why server.js mounts
// a raw-body capturing middleware specifically on this route, before the
// normal express.json() body parser touches it.

const crypto = require('crypto');
const db = require('./db');

function verifySignature(rawBody, signatureHeader, secret) {
  if (!signatureHeader || !rawBody) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, 'utf8'),
      Buffer.from(signatureHeader, 'utf8')
    );
  } catch {
    // Buffers were different lengths -> definitely not a match
    return false;
  }
}

// Maps a Lemon Squeezy subscription "status" to a simple boolean
// we use for gating content. LS statuses include:
// on_trial, active, paused, past_due, unpaid, cancelled, expired
function isActiveStatus(status) {
  return status === 'on_trial' || status === 'active';
}

async function handleLemonSqueezyWebhook(req, res) {
  const secret = process.env.LS_WEBHOOK_SECRET;
  const signature = req.headers['x-signature'];
  const rawBody = req.rawBody; // set by the raw-body middleware in server.js

  if (!secret) {
    console.error('LS_WEBHOOK_SECRET is not set in .env');
    return res.status(500).send('Webhook secret not configured');
  }

  if (!verifySignature(rawBody, signature, secret)) {
    console.warn('Webhook rejected: invalid signature');
    return res.status(401).send('Invalid signature');
  }

  let payload;
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch (e) {
    return res.status(400).send('Invalid JSON');
  }

  const eventName = payload?.meta?.event_name;
  const customData = payload?.meta?.custom_data || {};
  const attrs = payload?.data?.attributes || {};
  const lsSubscriptionId = payload?.data?.id;

  // We linked the checkout to a user via checkout[custom][user_email],
  // which Lemon Squeezy echoes back here. Fall back to the email LS
  // itself recorded on the order/subscription if custom data is missing.
  const email = customData.user_email || attrs.user_email;

  console.log(`[webhook] received ${eventName} for ${email || 'unknown email'}`);

  if (!email) {
    // Nothing we can link this to — acknowledge so LS doesn't retry,
    // but log it since it likely means a checkout link was missing the
    // custom email param.
    console.warn('[webhook] no email found on payload, skipping update');
    return res.status(200).send('OK (no linkable email)');
  }

  const subscriptionEvents = [
    'subscription_created',
    'subscription_updated',
    'subscription_cancelled',
    'subscription_resumed',
    'subscription_expired',
    'subscription_paused',
    'subscription_unpaused',
    'subscription_payment_success',
    'subscription_payment_failed',
  ];

  if (subscriptionEvents.includes(eventName)) {
    try {
      await db.upsertSubscription(email, {
        status: attrs.status, // active, on_trial, cancelled, expired, paused, past_due, unpaid
        active: isActiveStatus(attrs.status),
        planName: attrs.product_name || attrs.variant_name || null,
        variantId: attrs.variant_id || null,
        renewsAt: attrs.renews_at || null,
        endsAt: attrs.ends_at || null,
        cardLastFour: attrs.card_last_four || null,
        lsSubscriptionId,
        lsCustomerId: attrs.customer_id || null,
        updatePaymentMethodUrl: attrs.urls?.update_payment_method || null,
        customerPortalUrl: attrs.urls?.customer_portal || null,
        lastEvent: eventName,
      });
      console.log(`[webhook] updated ${email}: status=${attrs.status}`);
    } catch (err) {
      // Return 500 so Lemon Squeezy retries (up to 3 times with backoff)
      // instead of silently losing this event if the DB was momentarily down.
      console.error('[webhook] failed to save subscription:', err);
      return res.status(500).send('Failed to persist subscription');
    }
  } else {
    // order_created etc. — not strictly needed for subscription gating,
    // but logged here so you can see everything arriving while testing.
    console.log(`[webhook] event ${eventName} not a subscription lifecycle event, ignoring`);
  }

  return res.status(200).send('OK');
}

module.exports = { handleLemonSqueezyWebhook, verifySignature, isActiveStatus };
