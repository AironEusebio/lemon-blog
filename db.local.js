// db.js
// Minimal flat-file "database" for this test app.
// Stores: users (by email) and their subscription status.
// In a real deployment you'd swap this for Postgres/MySQL/etc,
// but the shape (getUser, upsertSubscription) is what matters —
// the rest of the app only talks to these functions.

const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, 'db', 'data.json');

function load() {
  if (!fs.existsSync(DB_FILE)) {
    return { users: {} };
  }
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (e) {
    console.error('Failed to read db file, starting fresh:', e.message);
    return { users: {} };
  }
}

function save(data) {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

function getUser(email) {
  const data = load();
  return data.users[email.toLowerCase()] || null;
}

function ensureUser(email) {
  const data = load();
  const key = email.toLowerCase();
  if (!data.users[key]) {
    data.users[key] = {
      email: key,
      createdAt: new Date().toISOString(),
      subscription: null, // { status, variantId, planName, renewsAt, endsAt, lsSubscriptionId, lsCustomerId }
    };
    save(data);
  }
  return data.users[key];
}

// Called from the webhook handler when Lemon Squeezy tells us
// a subscription was created/updated/cancelled/expired/resumed/etc.
function upsertSubscription(email, subData) {
  const data = load();
  const key = email.toLowerCase();
  if (!data.users[key]) {
    data.users[key] = {
      email: key,
      createdAt: new Date().toISOString(),
      subscription: null,
    };
  }
  data.users[key].subscription = {
    ...data.users[key].subscription,
    ...subData,
    updatedAt: new Date().toISOString(),
  };
  save(data);
  return data.users[key];
}

function listUsers() {
  const data = load();
  return Object.values(data.users);
}

module.exports = { getUser, ensureUser, upsertSubscription, listUsers };
