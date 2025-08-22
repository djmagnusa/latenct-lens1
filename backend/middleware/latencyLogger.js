// backend/middleware/latencyLogger.js
const { v4: uuidv4 } = require("uuid");
const { insertTrace } = require("../db");

const ignorePaths = new Set(["/health", "/traces", "/trace", "/stats"]);

function latencyLogger(serviceName = "LatencyLens-Backend") {
  return function (req, res, next) {
    if (ignorePaths.has(req.path)) return next();

    const start = process.hrtime.bigint();
    const traceId = req.headers["x-trace-id"] || uuidv4();
    res.setHeader("x-trace-id", traceId);

    res.on("finish", () => {
      const end = process.hrtime.bigint();
      const durationMs = Number(end - start) / 1e6;

      insertTrace({
        traceId,
        service: serviceName,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: durationMs,
        timestamp: new Date().toISOString(),
        attrs: { ip: req.ip, ua: req.headers["user-agent"] },
      });
    });

    next();
  };
}

module.exports = { latencyLogger };
