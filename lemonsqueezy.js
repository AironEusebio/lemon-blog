// lemonsqueezy.js
// Small helper module for building Lemon Squeezy hosted checkout URLs.
//
// We use the *hosted checkout link* approach (not the Checkouts API) because
// it requires zero API key for the simplest path: you just need your store
// subdomain + variant IDs, which you copy from the dashboard's "Share" panel.
//
// URL shape:
//   https://{store}.lemonsqueezy.com/checkout/buy/{variantId}
//     ?checkout[email]=user@example.com
//     &checkout[custom][user_email]=user@example.com   <-- comes back in webhook meta.custom_data
//     &embed=1                                          <-- tells lemon.js to open as an overlay

function buildCheckoutUrl({ variantId, email, redirectUrl }) {
  const subdomain = process.env.LS_STORE_SUBDOMAIN;
  if (!subdomain || !variantId) {
    throw new Error('Missing LS_STORE_SUBDOMAIN or variant id — check your .env file');
  }

  const base = `https://${subdomain}.lemonsqueezy.com/checkout/buy/${variantId}`;
  const params = new URLSearchParams();

  // embed=1 makes lemon.js treat this as an overlay-friendly link
  params.set('embed', '1');

  if (email) {
    params.set('checkout[email]', email);
    // Passthrough: this is how we link the Lemon Squeezy subscription
    // back to "who" in OUR system once the webhook arrives.
    params.set('checkout[custom][user_email]', email);
  }

  if (redirectUrl) {
    params.set('checkout[redirect_url]', redirectUrl);
  }

  return `${base}?${params.toString()}`;
}

module.exports = { buildCheckoutUrl };
