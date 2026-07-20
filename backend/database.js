const path = require('path');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');

const DB_PATH = path.join(__dirname, 'tracker.db');

let dbInstance = null;

async function getDb() {
  if (!dbInstance) {
    dbInstance = await open({
      filename: DB_PATH,
      driver: sqlite3.Database,
    });
    await dbInstance.exec('PRAGMA foreign_keys = ON;');
  }
  return dbInstance;
}

// Run an INSERT/UPDATE/DELETE. Returns { lastID, changes }.
async function run(sql, params = []) {
  const db = await getDb();
  return db.run(sql, params);
}

// Fetch a single row.
async function get(sql, params = []) {
  const db = await getDb();
  return db.get(sql, params);
}

// Fetch all matching rows.
async function all(sql, params = []) {
  const db = await getDb();
  return db.all(sql, params);
}

// Execute raw SQL statements (schema setup, no untrusted input allowed).
async function exec(sql) {
  const db = await getDb();
  return db.exec(sql);
}

async function close() {
  if (dbInstance) {
    await dbInstance.close();
    dbInstance = null;
  }
}

module.exports = {
  getDb,
  run,
  get,
  all,
  exec,
  close,
};
