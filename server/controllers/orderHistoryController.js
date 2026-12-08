const mongoose = require('mongoose');
const Order = require('../models/Order');
const Listing = require('../models/Listing');

const CANCEL_CUTOFF_MS = 60 * 60 * 1000; // 1 hour before pickup window starts

// Tab name (frontend) -> order status (database)
const TAB_TO_STATUS = {
  active: 'Active',
  completed: 'Completed',
  missed: 'No-Show',
  cancelled: 'Cancelled',
};

const httpError = (status, message) => Object.assign(new Error(message), { status });

// Adds cancelDeadline + canCancel so the UI never has to calculate the rule itself
const decorate = (orderDoc) => {
  const o = orderDoc.toObject ? orderDoc.toObject() : orderDoc;
  const deadline = new Date(new Date(o.pickupStart).getTime() - CANCEL_CUTOFF_MS);
  o.cancelDeadline = deadline;
  o.canCancel = o.status === 'Active' && Date.now() < deadline.getTime();
  return o;
};

// GET /api/orders/my?status=active|completed|missed|cancelled&page=1&limit=10
exports.getMyOrders = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const filter = { customer: req.user.id };

    if (status) {
      if (!TAB_TO_STATUS[status]) return res.status(400).json({ message: 'Invalid status filter' });
      filter.status = TAB_TO_STATUS[status];
    }

    const p = Math.max(parseInt(page, 10) || 1, 1);
    const l = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 50);

    const [orders, total, counts] = await Promise.all([
      Order.find(filter)
        .populate('partner', 'businessName name address')
        .sort(status === 'active' ? { pickupStart: 1 } : { createdAt: -1 })
        .skip((p - 1) * l)
        .limit(l),
      Order.countDocuments(filter),
      Order.aggregate([
        { $match: { customer: new mongoose.Types.ObjectId(req.user.id) } },
        { $group: { _id: '$status', n: { $sum: 1 } } },
      ]),
    ]);

    const tabCounts = { active: 0, completed: 0, missed: 0, cancelled: 0 };
    counts.forEach((c) => {
      const key = Object.keys(TAB_TO_STATUS).find((k) => TAB_TO_STATUS[k] === c._id);
      if (key) tabCounts[key] = c.n;
    });

    res.json({
      orders: orders.map(decorate),
      total,
      page: p,
      pages: Math.ceil(total / l),
      tabCounts,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load orders' });
  }
};

// GET /api/orders/:id
exports.getOrder = async (req, res) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, customer: req.user.id }).populate(
      'partner',
      'businessName name address'
    );
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.json(decorate(order));
  } catch (err) {
    res.status(400).json({ message: 'Invalid order id' });
  }
};

// PATCH /api/orders/:id/cancel   body: { reason? }
exports.cancelOrder = async (req, res) => {
  const session = await mongoose.startSession();
  let cancelled;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({ _id: req.params.id, customer: req.user.id }).session(session);

      if (!order) throw httpError(404, 'Order not found');
      if (order.status !== 'Active')
        throw httpError(400, `Only active reservations can be cancelled (this order is ${order.status})`);

      const deadline = order.pickupStart.getTime() - CANCEL_CUTOFF_MS;
      if (Date.now() >= deadline)
        throw httpError(400, 'Cancellation is only allowed up to 1 hour before the pickup window starts');

      order.status = 'Cancelled';
      order.cancelledAt = new Date();
      order.cancelReason = (req.body.reason || '').toString().slice(0, 200);
      await order.save({ session });

      // Return the quantity to the listing (atomic $inc)
      await Listing.updateOne({ _id: order.listing }, { $inc: { quantity: order.quantity } }, { session });

      // Re-open the listing if it was auto-closed only because it sold out
      await Listing.updateOne(
        { _id: order.listing, status: 'Closed', pickupEnd: { $gt: new Date() }, quantity: { $gt: 0 } },
        { $set: { status: 'Active' } },
        { session }
      );

      cancelled = order;
    });
  } catch (err) {
    return res.status(err.status || 500).json({ message: err.status ? err.message : 'Cancellation failed' });
  } finally {
    session.endSession();
  }

  // ---- Side effects AFTER commit (never fail the cancellation because of these) ----
  try {
    // 1. Free the pickup slot (Module 2, Feature 1) – adapt to your slot logic, e.g.:
    // await slotService.release(cancelled.listing, cancelled.pickupStart);

    // 2. Cancellation e-mails (Module 3, Feature 3) – adapt to your Gmail API service, e.g.:
    // await notificationService.sendCancellation(cancelled);

    // 3. Fraud check (Module 2, Feature 5) – flag frequent cancellations, e.g.:
    // const recent = await Order.countDocuments({ customer: cancelled.customer, status: 'Cancelled',
    //   cancelledAt: { $gte: new Date(Date.now() - 7 * 864e5) } });
    // if (recent >= 3) await fraudService.flag(cancelled.customer, 'Frequent cancellations');
  } catch (e) {
    console.error('Post-cancel hooks failed:', e.message);
  }

  res.json({ message: 'Reservation cancelled', order: decorate(cancelled) });
};

// GET /api/orders/:id/reorder-options
// Tells the UI where to send the customer to re-order from the same partner.
exports.getReorderOptions = async (req, res) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, customer: req.user.id });
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const now = new Date();
    const available = { status: 'Active', quantity: { $gt: 0 }, pickupEnd: { $gt: now } };

    // 1) same listing still available?
    const sameListing = await Listing.findOne({ _id: order.listing, ...available });

    // 2) otherwise, other live listings from the same partner
    const alternatives = sameListing
      ? []
      : await Listing.find({ partner: order.partner, ...available }).sort({ pickupEnd: 1 }).limit(5);

    res.json({
      partnerId: order.partner,
      quantity: order.quantity,
      sameListing: sameListing || null,
      alternatives,
    });
  } catch (err) {
    res.status(400).json({ message: 'Invalid order id' });
  }
};
