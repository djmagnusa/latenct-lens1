const traces = [];

function addTrace(trace) {
  traces.push(trace);
  // keep memory bounded
  if (traces.length > 10000) traces.shift();
}

function getTraces() {
  // newest first for convenience
  return traces.slice().reverse();
}

function clearTraces() {
  traces.length = 0;
}

module.exports = { addTrace, getTraces, clearTraces };
