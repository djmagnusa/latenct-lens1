const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const dbFile = path.join(dataDir, 'tracing.db');

let dbPromise = open({
  filename: dbFile,
  driver: sqlite3.Database
});

async function init() {
  const db = await dbPromise;
  await db.exec(`
    CREATE TABLE IF NOT EXISTS traces (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trace_id TEXT,
      service TEXT,
      method TEXT,
      path TEXT,
      status INTEGER,
      duration_ms INTEGER,
      ts TEXT,
      attrs TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_traces_ts ON traces(ts);
    CREATE INDEX IF NOT EXISTS idx_traces_trace ON traces(trace_id);
  `);
}
init();

// Insert trace
async function insertTrace(t) {
  const db = await dbPromise;
  await db.run(
    `INSERT INTO traces (trace_id, service, method, path, status, duration_ms, ts, attrs)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      t.traceId,
      t.service,
      t.method,
      t.path,
      t.status,
      Math.round(t.durationMs || 0),
      t.timestamp || new Date().toISOString(),
      JSON.stringify(t.attrs || {})
    ]
  );
}

// Query traces
async function queryTraces({ limit = 200, since, method, statusMin, statusMax } = {}) {
  const db = await dbPromise;
  let q = `SELECT * FROM traces WHERE 1=1`;
  const params = [];
  if (since) { q += ` AND ts >= ?`; params.push(since); }
  if (method) { q += ` AND method = ?`; params.push(method); }
  if (statusMin != null) { q += ` AND status >= ?`; params.push(statusMin); }
  if (statusMax != null) { q += ` AND status <= ?`; params.push(statusMax); }
  q += ` ORDER BY ts DESC LIMIT ?`; params.push(limit);

  const rows = await db.all(q, params);
  return rows.map(r => ({ ...r, attrs: JSON.parse(r.attrs || '{}') }));
}

// Get stats (last N minutes)
async function getStats(windowMinutes = 60) {
  const db = await dbPromise;
  const sinceIso = new Date(Date.now() - windowMinutes*60*1000).toISOString();

  const total = (await db.get(`SELECT COUNT(*) AS c FROM traces WHERE ts >= ?`, [sinceIso])).c;
  const errors = (await db.get(`SELECT COUNT(*) AS c FROM traces WHERE ts >= ? AND status >= 500`, [sinceIso])).c;
  const avg = (await db.get(`SELECT AVG(duration_ms) AS a FROM traces WHERE ts >= ?`, [sinceIso])).a || 0;

  // Approximate p95
  const rows = await db.all(`SELECT duration_ms FROM traces WHERE ts >= ? ORDER BY duration_ms DESC`, [sinceIso]);
  let p95 = avg;
  if (rows.length > 0) {
    const idx = Math.floor(0.05 * rows.length);
    p95 = rows[idx]?.duration_ms || avg;
  }

  return {
    windowMinutes,
    total,
    errors,
    errorRate: total ? errors / total : 0,
    avgLatency: Math.round(avg),
    p95: Math.round(p95)
  };
}

module.exports = { insertTrace, queryTraces, getStats };
