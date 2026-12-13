const API_BASE = import.meta.env.VITE_API_URL || "/api";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = data.details || null;
    throw err;
  }

  return data;
}

export const api = {
  createRoom: (payload) =>
    request("/rooms", { method: "POST", body: JSON.stringify(payload) }),

  getRoom: (code) => request(`/rooms/${encodeURIComponent(code)}`),

  submitBallot: (code, payload) =>
    request(`/rooms/${encodeURIComponent(code)}/ballots`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  lockRoom: (code, hostToken) =>
    request(`/rooms/${encodeURIComponent(code)}/lock`, {
      method: "POST",
      headers: { "x-host-token": hostToken }
    }),

  getResults: (code) => request(`/rooms/${encodeURIComponent(code)}/results`)
};
