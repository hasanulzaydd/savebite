import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import OrderCard from '../components/OrderCard';
import CancelOrderModal from '../components/CancelOrderModal';
import { fetchMyOrders, cancelOrder, fetchReorderOptions } from '../api/orders';

const TABS = [
  { key: 'active', label: 'Active' },
  { key: 'completed', label: 'Completed' },
  { key: 'missed', label: 'Missed' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default function OrderHistory() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('active');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ orders: [], pages: 1, tabCounts: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [toCancel, setToCancel] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchMyOrders(tab, page));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [tab, page]);

  useEffect(() => {
    load();
  }, [load]);

  const switchTab = (key) => {
    setTab(key);
    setPage(1);
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleCancel = async (id, reason) => {
    await cancelOrder(id, reason); // throws on failure -> modal shows the message
    showToast('Reservation cancelled. The food was returned to the listing.');
    load();
  };

  const handleReorder = async (order) => {
    try {
      const opts = await fetchReorderOptions(order._id);
      if (opts.sameListing) {
        navigate(`/listings/${opts.sameListing._id}?qty=${opts.quantity}`);
      } else if (opts.alternatives.length) {
        navigate(`/partners/${opts.partnerId}`); // partner page shows their live listings
      } else {
        showToast('This partner has no available listings right now.');
      }
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="mx-auto max-w-3xl p-4">
      <h1 className="mb-4 text-2xl font-bold text-gray-900">My Orders</h1>

      {toast && <div className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">{toast}</div>}

      <div className="mb-4 flex gap-2 overflow-x-auto border-b">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => switchTab(t.key)}
            className={`whitespace-nowrap px-4 py-2 text-sm font-medium ${
              tab === t.key ? 'border-b-2 border-green-600 text-green-700' : 'text-gray-500'
            }`}
          >
            {t.label} ({data.tabCounts?.[t.key] ?? 0})
          </button>
        ))}
      </div>

      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

      {loading ? (
        <p className="py-10 text-center text-gray-400">Loading...</p>
      ) : data.orders.length === 0 ? (
        <p className="py-10 text-center text-gray-400">No {tab} orders yet.</p>
      ) : (
        <div className="space-y-3">
          {data.orders.map((o) => (
            <OrderCard key={o._id} order={o} onCancel={setToCancel} onReorder={handleReorder} />
          ))}
        </div>
      )}

      {data.pages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-4 text-sm">
          <button disabled={page === 1} onClick={() => setPage((p) => p - 1)} className="disabled:opacity-40">
            ← Prev
          </button>
          <span>
            Page {page} of {data.pages}
          </span>
          <button disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)} className="disabled:opacity-40">
            Next →
          </button>
        </div>
      )}

      {toCancel && (
        <CancelOrderModal order={toCancel} onClose={() => setToCancel(null)} onConfirm={handleCancel} />
      )}
    </div>
  );
}
