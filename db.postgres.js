// db.js
// Postgres-backed storage for users and their subscription status.
// Same function names/shapes as the old JSON-file version (db.local.js),
// but every function is now async — callers must `await` them.
//
// Render's free Postgres add-on (or any Postgres instance) works here.
// Connection comes from the DATABASE_URL environment variable, which
// Render sets automatically when you attach a Postgres database to
// your web service.

const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Render's managed Postgres requires SSL; rejectUnauthorized:false is
  // the standard setting for Render specifically (their cert chain isn't
  // in most default trust stores). If you point this at a different
  // Postgres provider, check whether they need the same setting.
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false,
});

let initialized = false;

async function init() {
  if (initialized) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      email TEXT PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      subscription JSONB
    )
  `);
  initialized = true;
}

function rowToUser(row) {
  if (!row) return null;
  return {
    email: row.email,
    createdAt: row.created_at,
    subscription: row.subscription || null,
  };
}

async function getUser(email) {
  await init();
  const key = email.toLowerCase();
  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [key]);
  return rowToUser(rows[0]);
}

async function ensureUser(email) {
  await init();
  const key = email.toLowerCase();
  const { rows } = await pool.query(
    `INSERT INTO users (email, subscription)
     VALUES ($1, NULL)
     ON CONFLICT (email) DO NOTHING
     RETURNING *`,
    [key]
  );
  if (rows[0]) return rowToUser(rows[0]);
  // Already existed — fetch it
  return getUser(key);
}

// Called from the webhook handler when Lemon Squeezy tells us
// a subscription was created/updated/cancelled/expired/resumed/etc.
async function upsertSubscription(email, subData) {
  await init();
  const key = email.toLowerCase();

  const existing = await getUser(key);
  const merged = {
    ...(existing && existing.subscription ? existing.subscription : {}),
    ...subData,
    updatedAt: new Date().toISOString(),
  };

  const { rows } = await pool.query(
    `INSERT INTO users (email, subscription)
     VALUES ($1, $2)
     ON CONFLICT (email) DO UPDATE SET subscription = $2
     RETURNING *`,
    [key, JSON.stringify(merged)]
  );
  return rowToUser(rows[0]);
}

async function listUsers() {
  await init();
  const { rows } = await pool.query('SELECT * FROM users ORDER BY created_at DESC');
  return rows.map(rowToUser);
}

module.exports = { getUser, ensureUser, upsertSubscription, listUsers };
