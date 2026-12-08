const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'; // CRA: process.env.REACT_APP_API_URL

async function request(path, options = {}) {
  const token = localStorage.getItem('token'); // use whatever key your login stores
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

export const fetchMyOrders = (status, page = 1) =>
  request(`/orders/my?status=${status}&page=${page}&limit=10`);

export const cancelOrder = (id, reason) =>
  request(`/orders/${id}/cancel`, { method: 'PATCH', body: JSON.stringify({ reason }) });

export const fetchReorderOptions = (id) => request(`/orders/${id}/reorder-options`);
