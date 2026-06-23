// db.js
// Picks the right storage backend automatically:
//   - DATABASE_URL set (e.g. on Render with Postgres attached) -> Postgres
//   - DATABASE_URL not set (plain local testing)                -> JSON file
//
// Both backends expose the same four functions with the same shapes:
//   getUser(email), ensureUser(email), upsertSubscription(email, data), listUsers()
// Postgres versions are async; local versions are sync but work fine
// under `await` since awaiting a non-promise just resolves immediately.

if (process.env.DATABASE_URL) {
  console.log('[db] Using Postgres (DATABASE_URL is set)');
  module.exports = require('./db.postgres');
} else {
  console.log('[db] Using local JSON file storage (no DATABASE_URL set) — fine for local testing, data will NOT persist on most hosting free tiers');
  module.exports = require('./db.local');
}
