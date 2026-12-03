const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('tickets.db');


db.exec('PRAGMA journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('general', 'vip')),
    price REAL NOT NULL CHECK(price >= 0),
    remaining INTEGER NOT NULL CHECK(remaining >= 0)
  ) STRICT;
`);

module.exports = db;