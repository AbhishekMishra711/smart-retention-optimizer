const API_ROOT = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
const API_BASE = `${API_ROOT}/api`;

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || err.detail || "Request failed");
  }
  return res.json();
}

export const api = {
  getHealth: () => request("/health"),
  getOverview: () => request("/overview"),
  simulateBudget: (body) =>
    request("/simulate", { method: "POST", body: JSON.stringify(body) }),
  getSimulations: () => request("/simulations"),
  saveSimulation: (body) =>
    request("/simulations", { method: "POST", body: JSON.stringify(body) }),
  getCustomers: (quadrant = "All", selectedOnly = false) =>
    request(
      `/customers?quadrant=${encodeURIComponent(quadrant)}&selected_only=${selectedOnly}&limit=60`
    ),
  inspectCustomer: (id) => request(`/customers/${id}`),
  predictCustomer: (body) =>
    request("/predict", { method: "POST", body: JSON.stringify(body) }),
  getChatHistory: (sessionId = "default") => request(`/chat/${sessionId}`),
  sendChat: (message, sessionId = "default") =>
    request("/chat", { method: "POST", body: JSON.stringify({ sessionId, message }) }),
  exportTargetsCsv: async (body) => {
    const res = await fetch(`${API_BASE}/export-targets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error("Export failed");
    return res.blob();
  },
};
