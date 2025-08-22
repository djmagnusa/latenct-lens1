import React, { useEffect, useState } from "react";
import { fetchLogs, fetchSummary, addLog } from "./api";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import moment from "moment";

function App() {
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState({});
  const [serviceName, setServiceName] = useState("");
  const [latency, setLatency] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const logsData = await fetchLogs();
    const summaryData = await fetchSummary();
    setLogs(logsData);
    setSummary(summaryData);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!serviceName || !latency) return;
    await addLog(serviceName.trim(), parseInt(latency));
    setServiceName("");
    setLatency("");
    loadData();
  };

  // Transform logs into pivoted structure for Recharts
  const transformLogs = (logs) => {
    const grouped = {};
    const allServices = new Set();

    logs.forEach((log) => {
      const ts = moment(log.ts).startOf("second").toISOString();
      const service = log.service.trim();
      allServices.add(service);

      if (!grouped[ts]) grouped[ts] = { ts };
      grouped[ts][service] = log.duration_ms ?? null;
    });

    Object.values(grouped).forEach((entry) => {
      allServices.forEach((service) => {
        if (!(service in entry)) entry[service] = null;
      });
    });

    return Object.values(grouped).sort((a, b) => new Date(a.ts) - new Date(b.ts));
  };

  const pivotedData = transformLogs(logs);
  const services = Array.from(new Set(logs.map((d) => d.service.trim())));

  const colors = [
    "#8884d8",
    "#82ca9d",
    "#ff7300",
    "#ff4d4f",
    "#0088FE",
    "#00C49F",
    "#FFBB28",
    "#FF8042",
  ];

  // CSV Export function
  const exportCSV = () => {
    if (!logs.length) return;

    const headers = Object.keys(logs[0]);
    const csvRows = [
      headers.join(","), // header row
      ...logs.map((log) =>
        headers
          .map((h) => {
            const val = log[h];
            if (typeof val === "object") return `"${JSON.stringify(val)}"`;
            return `"${val ?? ""}"`;
          })
          .join(",")
      ),
    ];

    const csvContent = "data:text/csv;charset=utf-8," + csvRows.join("\n");
    const encodedUri = encodeURI(csvContent);

    const link = document.createElement("a");
    link.setAttribute(
      "href",
      encodedUri
    );
    link.setAttribute(
      "download",
      `latency_logs_${moment().format("YYYYMMDD_HHmmss")}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      style={{
        padding: "30px",
        fontFamily: "Inter, sans-serif",
        background: "#f7f9fc",
        minHeight: "100vh",
      }}
    >
      {/* Header */}
      <header style={{ marginBottom: "30px" }}>
        <h1
          style={{
            fontSize: "2.2rem",
            fontWeight: "700",
            color: "#222",
            marginBottom: "5px",
          }}
        >
          ⚡ LatencyLens Dashboard
        </h1>
        <p style={{ color: "#555" }}>
          Showing stats for last {summary.windowMinutes} minutes
        </p>
      </header>

      {/* Summary Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: "20px",
          marginBottom: "30px",
        }}
      >
        {Object.entries(summary).map(([key, value]) => (
          <div
            key={key}
            style={{
              padding: "15px",
              borderRadius: "12px",
              boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
              background: "#fff",
              transition: "transform 0.2s",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.05)")}
            onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
          >
            <h4 style={{ marginBottom: "10px", fontWeight: "600", color: "#555" }}>
              {key}
            </h4>
            <p
              style={{
                fontSize: "1.5rem",
                fontWeight: "700",
                color:
                  key.toLowerCase().includes("error") ||
                  key.toLowerCase().includes("rate")
                    ? "#ff4d4f"
                    : "#0088FE",
              }}
            >
              {value}
            </p>
          </div>
        ))}
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        style={{
          marginBottom: "20px",
          display: "flex",
          gap: "10px",
          flexWrap: "wrap",
        }}
      >
        <input
          placeholder="Service Name"
          value={serviceName}
          onChange={(e) => setServiceName(e.target.value)}
          required
          style={{
            padding: "10px 15px",
            borderRadius: "8px",
            border: "1px solid #ddd",
            flex: "1 1 200px",
            boxShadow: "inset 0 1px 3px rgba(0,0,0,0.1)",
          }}
        />
        <input
          type="number"
          placeholder="Latency (ms)"
          value={latency}
          onChange={(e) => setLatency(e.target.value)}
          required
          style={{
            padding: "10px 15px",
            borderRadius: "8px",
            border: "1px solid #ddd",
            flex: "1 1 120px",
            boxShadow: "inset 0 1px 3px rgba(0,0,0,0.1)",
          }}
        />
        <button
          type="submit"
          style={{
            padding: "10px 20px",
            borderRadius: "8px",
            background: "#0088FE",
            color: "#fff",
            fontWeight: "600",
            cursor: "pointer",
            transition: "background 0.2s",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "#006bbd")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "#0088FE")}
        >
          Add Log
        </button>
      </form>

      {/* CSV Export Button */}
      <button
        onClick={exportCSV}
        style={{
          padding: "10px 20px",
          borderRadius: "8px",
          background: "#00C49F",
          color: "#fff",
          fontWeight: "600",
          cursor: "pointer",
          marginBottom: "20px",
          transition: "background 0.2s",
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = "#009c80")}
        onMouseLeave={(e) => (e.currentTarget.style.background = "#00C49F")}
      >
        Export Logs CSV
      </button>

      {/* Chart */}
      <h2 style={{ marginBottom: "20px", color: "#222" }}>Latency Over Time</h2>
      <ResponsiveContainer width="100%" height={450}>
        <LineChart data={pivotedData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
          <XAxis
            dataKey="ts"
            tickFormatter={(ts) => moment(ts).format("HH:mm:ss")}
          />
          <YAxis />
          <Tooltip
            contentStyle={{
              backgroundColor: "#fff",
              borderRadius: "8px",
              border: "1px solid #ddd",
              boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
            }}
            labelFormatter={(label) => moment(label).format("YYYY-MM-DD HH:mm:ss")}
          />
          <Legend />
          {services.map((service, idx) => (
            <Line
              key={service}
              type="monotone"
              dataKey={service}
              name={service}
              stroke={colors[idx % colors.length]}
              dot={{ r: 3 }}
              strokeWidth={3}
              isAnimationActive={false}
              connectNulls={true}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default App;
