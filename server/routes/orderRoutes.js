const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth'); // your existing JWT middleware (sets req.user.id)
const ctrl = require('../controllers/orderHistoryController');

// If you already have an orderRoutes.js, copy these lines into it.
// IMPORTANT: '/my' must be declared BEFORE '/:id'
router.get('/my', protect, ctrl.getMyOrders);
router.get('/:id', protect, ctrl.getOrder);
router.patch('/:id/cancel', protect, ctrl.cancelOrder);
router.get('/:id/reorder-options', protect, ctrl.getReorderOptions);

module.exports = router;
