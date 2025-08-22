import axios from "axios";

const API_BASE = "http://localhost:4000"; // backend

export const fetchLogs = async () => {
  const res = await axios.get(`${API_BASE}/traces`);
  return res.data;
};

export const addLog = async (service, durationMs) => {
  const res = await axios.post(`${API_BASE}/trace`, { service, durationMs });
  return res.data;
};

export const fetchSummary = async () => {
  const res = await axios.get(`${API_BASE}/stats`);
  return res.data;
};
