const STATUS_STYLES = {
  Active: 'bg-green-100 text-green-700',
  Completed: 'bg-blue-100 text-blue-700',
  'No-Show': 'bg-orange-100 text-orange-700',
  Cancelled: 'bg-gray-200 text-gray-600',
};

const fmt = (d) =>
  new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

export default function OrderCard({ order, onCancel, onReorder }) {
  return (
    <div className="rounded-xl border bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-semibold text-gray-900">{order.itemName}</h3>
          <p className="text-sm text-gray-500">
            {order.partner?.businessName || order.partner?.name}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_STYLES[order.status]}`}>
          {order.status}
        </span>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm text-gray-700">
        <div>
          <dt className="text-gray-400">Quantity</dt>
          <dd>{order.quantity}</dd>
        </div>
        <div>
          <dt className="text-gray-400">Total</dt>
          <dd>৳{order.totalPrice}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-gray-400">Pickup window</dt>
          <dd>
            {fmt(order.pickupStart)} – {new Date(order.pickupEnd).toLocaleTimeString([], { timeStyle: 'short' })}
          </dd>
        </div>
        {order.status === 'Active' && (
          <div className="col-span-2">
            <dt className="text-gray-400">Pickup code</dt>
            <dd className="font-mono text-lg tracking-widest">{order.pickupCode}</dd>
          </div>
        )}
        {order.status === 'Cancelled' && order.cancelledAt && (
          <div className="col-span-2 text-gray-500">Cancelled on {fmt(order.cancelledAt)}</div>
        )}
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {order.status === 'Active' &&
          (order.canCancel ? (
            <>
              <button
                onClick={() => onCancel(order)}
                className="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
              >
                Cancel reservation
              </button>
              <span className="text-xs text-gray-400">
                Free cancellation until {fmt(order.cancelDeadline)}
              </span>
            </>
          ) : (
            <span className="text-xs text-gray-500">
              Cancellation closed (less than 1 hour before pickup)
            </span>
          ))}

        {order.status !== 'Active' && (
          <button
            onClick={() => onReorder(order)}
            className="rounded-lg bg-green-600 px-3 py-1.5 text-sm text-white hover:bg-green-700"
          >
            Reorder
          </button>
        )}
      </div>
    </div>
  );
}
