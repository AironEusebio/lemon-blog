// server.js
require('dotenv').config();
const express = require('express');
const cookieSession = require('cookie-session');
const cookieParser = require('cookie-parser');
const path = require('path');

const db = require('./db');
const { getAllPosts, getPostBySlug } = require('./posts');
const { buildCheckoutUrl } = require('./lemonsqueezy');
const { handleLemonSqueezyWebhook } = require('./webhook');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use('/css', express.static(path.join(__dirname, 'public/css')));
app.use('/js', express.static(path.join(__dirname, 'public/js')));

app.use(cookieParser());
app.use(
  cookieSession({
    name: 'session',
    keys: [process.env.SESSION_SECRET || 'dev-secret-change-me'],
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
  })
);

// ---------------------------------------------------------------------------
// IMPORTANT: the Lemon Squeezy webhook route needs the RAW request body
// (exact bytes) to verify the HMAC signature. We capture it here, on this
// route only, BEFORE express.json() would parse+re-serialize it (which
// would change byte-for-byte content and break verification).
// ---------------------------------------------------------------------------
app.post(
  '/webhook/lemonsqueezy',
  express.raw({ type: '*/*', limit: '2mb' }),
  (req, res, next) => {
    req.rawBody = req.body; // Buffer
    next();
  },
  handleLemonSqueezyWebhook
);

// Normal body parsing for everything else, AFTER the webhook route above.
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getCurrentUserEmail(req) {
  return req.session && req.session.email ? req.session.email : null;
}

function getCheckoutUrls(email) {
  return {
    monthly: buildCheckoutUrl({
      variantId: process.env.LS_MONTHLY_VARIANT_ID,
      email,
    }),
    annual: buildCheckoutUrl({
      variantId: process.env.LS_ANNUAL_VARIANT_ID,
      email,
    }),
  };
}

// Makes currentUser/isSubscriber available without repeating lookups.
// Also promotes a `pendingEmail` cookie (set client-side right before a
// checkout redirect) into a real session, so /account "just works" when
// someone comes back from Lemon Squeezy without retyping their email —
// purely a test-app convenience, not meant as real auth.
app.use(async (req, res, next) => {
  try {
    let email = getCurrentUserEmail(req);

    if (!email && req.cookies && req.cookies.pendingEmail) {
      email = req.cookies.pendingEmail.toLowerCase();
      await db.ensureUser(email);
      req.session.email = email;
    }

    res.locals.currentUser = email;
    if (email) {
      const user = await db.getUser(email);
      res.locals.isSubscriber = !!(user && user.subscription && user.subscription.active);
    } else {
      res.locals.isSubscriber = false;
    }
    next();
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

app.get('/', (req, res) => {
  let checkoutUrls;
  try {
    checkoutUrls = getCheckoutUrls(res.locals.currentUser);
  } catch (e) {
    checkoutUrls = { monthly: '#', annual: '#' };
  }
  res.render('index', {
    posts: getAllPosts(),
    checkoutUrls,
  });
});

app.get('/posts/:slug', (req, res) => {
  const post = getPostBySlug(req.params.slug);
  if (!post) return res.status(404).send('Post not found');

  let canRead = true;
  let previewHtml = '';

  if (post.locked) {
    canRead = res.locals.isSubscriber;
    if (!canRead) {
      // Only the first paragraph is sent to the browser — this is the
      // actual security boundary. The CSS fade in the template is just
      // a visual nicety on top of content that's genuinely truncated here.
      const firstParagraphMatch = post.body.match(/<p>[\s\S]*?<\/p>/);
      previewHtml = firstParagraphMatch ? firstParagraphMatch[0] : '';
    }
  }

  res.render('post', { post, canRead, previewHtml });
});

app.get('/login', (req, res) => {
  res.render('login', { error: null });
});

app.post('/login', async (req, res, next) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return res.render('login', { error: 'Enter a valid email address.' });
    }
    await db.ensureUser(email);
    req.session.email = email;
    res.redirect('/account');
  } catch (err) {
    next(err);
  }
});

app.post('/logout', (req, res) => {
  req.session = null;
  res.redirect('/');
});

app.get('/account', async (req, res, next) => {
  try {
    const email = res.locals.currentUser;
    if (!email) return res.redirect('/login');
    let user = await db.getUser(email);
    if (!user) user = await db.ensureUser(email);
    res.render('account', {
      subscription: user.subscription,
      justCheckedOut: req.query.from === 'checkout',
    });
  } catch (err) {
    next(err);
  }
});

app.get('/webhook-log', async (req, res, next) => {
  try {
    const users = await db.listUsers();
    res.render('webhook-log', { users });
  } catch (err) {
    next(err);
  }
});

// Catch-all error handler — surfaces DB/connection issues as a 500
// instead of a hung request or an unhandled rejection crash.
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).send('Something went wrong on the server. Check the logs.');
});

app.listen(PORT, () => {
  console.log(`\n  The Marginalia (test app) running at http://localhost:${PORT}`);
  console.log(`  Webhook endpoint: http://localhost:${PORT}/webhook/lemonsqueezy`);
  console.log(`  (Expose this with a tunnel for Lemon Squeezy to reach it — see README)\n`);
});
