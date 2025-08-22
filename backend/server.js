const express = require("express");
const cors = require("cors");
const { v4: uuidv4 } = require("uuid");
const { latencyLogger } = require("./middleware/latencyLogger");
const { insertTrace, queryTraces, getStats } = require("./db");

const app = express();
app.use(cors());
app.use(express.json());

// health
app.get("/health", (_req, res) => {
  res.json({ ok: true, ts: new Date().toISOString() });
});

// attach auto-logger for all non-ignored routes
app.use(latencyLogger("LatencyLens-Backend"));

// demo endpoint to generate traffic
app.get("/demo/slow", async (_req, res) => {
  await new Promise((r) => setTimeout(r, 100 + Math.random() * 500));
  res.json({ ok: true });
});

// manual trace injection (optional)
app.post("/trace", async (req, res) => {
  const trace = {
    traceId: req.body.traceId || uuidv4(),
    service: req.body.service || "manual",
    method: req.body.method || "GET",
    path: req.body.path || req.originalUrl,
    status: req.body.status || 200,
    durationMs: req.body.latency || req.body.durationMs || 0,
    timestamp: new Date().toISOString(),
    attrs: req.body.attrs || {},
  };
  await insertTrace(trace);
  res.json({ success: true });
});

// fetch traces (supports filters)
app.get("/traces", async (req, res) => {
  const { limit, since, method, statusMin, statusMax } = req.query;
  const rows = await queryTraces({
    limit: Number(limit) || 200,
    since,
    method,
    statusMin: statusMin !== undefined ? Number(statusMin) : undefined,
    statusMax: statusMax !== undefined ? Number(statusMax) : undefined,
  });
  res.json(rows);
});

// simple stats window (defaults to 60 minutes)
app.get("/stats", async (req, res) => {
  const window = Number(req.query.window) || 60;
  const stats = await getStats(window);
  res.json(stats);
});

const PORT = 4000;
app.listen(PORT, () => {
  console.log(`LatencyLens backend running on http://localhost:${PORT}`);
});
