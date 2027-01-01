// ----------------------------------------------------------------------
// FILE : src/db/database.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Opens the SQLite file, applies schema.sql, queues writes (SQLite has one writer at a time) and gives transaction() to the controllers.
// USED BY : server.js, controllers, scripts/seed.js
// CALLS   : config/env.js, db/schema.sql, sqlite3, sqlite
// ----------------------------------------------------------------------

const fs = require('node:fs/promises');
const path = require('node:path');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const env = require('../config/env');

let db;

async function connect() {
  const connection = await open({ filename: env.dbFile, driver: sqlite3.Database });
  await connection.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  return connection;
}

async function initDb() {
  await fs.mkdir(path.dirname(env.dbFile), { recursive: true });
  db = await connect();
  await db.exec(await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8'));
}

function getDb() {
  if (!db) throw new Error('Database is not initialised');
  return db;
}

// SQLite allows only one writer at a time. Writes wait for their turn here,
// instead of piling up on the file lock and failing with SQLITE_BUSY.
let queue = Promise.resolve();
function inTurn(task) {
  const result = queue.then(task);
  queue = result.catch(() => {}); // one failed write must not block the next
  return result;
}

// A single write statement
const write = (sql, params) => inTurn(() => getDb().run(sql, params));

// Runs `work` inside a transaction on its own connection,
// so queries from other requests can never slip into it.
const transaction = (work) => inTurn(() => runTransaction(work));

async function runTransaction(work) {
  const connection = await connect();
  try {
    await connection.exec('BEGIN IMMEDIATE');
    const result = await work(connection);
    await connection.exec('COMMIT');
    return result;
  } catch (err) {
    await connection.exec('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await connection.close();
  }
}

async function closeDb() {
  if (db) await db.close();
  db = undefined;
}

module.exports = { initDb, getDb, write, transaction, closeDb };
