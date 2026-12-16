import mongoose from 'mongoose'
import { Order } from '../models/Order.js'
import { Partner } from '../models/Partner.js'
import { QualityReport } from '../models/QualityReport.js'
import { HttpError } from '../utils/httpError.js'
import {
  canReportOrder, fullRefundAmount, upheldReportFilter, SUSPENSION_THRESHOLD,
} from '../utils/qualityReportRules.js'

function requireActor(user, role, id) {
  if (!user?._id || user.role !== role) throw new HttpError(403, 'Access denied')
  if (!mongoose.isObjectIdOrHexString(id)) throw new HttpError(400, 'Invalid record ID')
}

export async function submitQualityReport(user, orderId, { category, description, photo, photoContentType }) {
  requireActor(user, 'customer', orderId)
  const order = await Order.findOne({ _id: orderId, customer: user._id })
  if (!order) throw new HttpError(404, 'Order not found')
  if (!canReportOrder(order)) {
    throw new HttpError(409, 'Reports are allowed only within 24 hours of completed pickup')
  }

  try {
    const report = await QualityReport.create({
      order: order._id, customer: user._id, partner: order.partner,
      category, description, photo, photoContentType,
    })
    return { id: report._id, status: report.status, createdAt: report.createdAt }
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, 'This order has already been reported')
    throw error
  }
}

export async function replyToQualityReport(user, reportId, { partnerReply }) {
  requireActor(user, 'partner', reportId)
  const partner = await Partner.findOne({ user: user._id }).select('_id')
  if (!partner) throw new HttpError(404, 'Business not found')
  const report = await QualityReport.findOneAndUpdate(
    { _id: reportId, partner: partner._id, status: 'pending' },
    { $set: { status: 'replied', partnerReply, partnerRepliedAt: new Date() } },
    { returnDocument: 'after', runValidators: true },
  )
  if (!report) throw new HttpError(409, 'Report is unavailable for a reply')
  return report
}

// Share a write on the same partner so concurrent decisions retry with a fresh count.
// Listing creation will use this guard inside its own transaction.
async function lockPartner(partnerId, session, filter = {}) {
  return Partner.findOneAndUpdate(
    { _id: partnerId, ...filter },
    { $inc: { __v: 1 } },
    { session, returnDocument: 'after' },
  )
}

export async function guardListingCreation(partnerId, session) {
  if (!session?.inTransaction()) throw new Error('Listing guard requires a transaction')
  const partner = await lockPartner(partnerId, session, { listingSuspended: { $ne: true } })
  if (!partner) throw new HttpError(403, 'New listings are suspended pending admin review')
}

export async function decideQualityReport(user, reportId, { decision, adminNote }) {
  requireActor(user, 'admin', reportId)
  return mongoose.connection.transaction(async session => {
    const report = await QualityReport.findById(reportId).session(session)
    if (!report) throw new HttpError(404, 'Report not found')
    if (!['pending', 'replied'].includes(report.status)) {
      throw new HttpError(409, 'This report has already been reviewed')
    }

    const upheld = decision !== 'reject'
    const partner = upheld ? await lockPartner(report.partner, session) : null
    if (upheld && !partner) throw new HttpError(404, 'Business not found')

    if (decision === 'refund') {
      const order = await Order.findOne({
        _id: report.order, customer: report.customer, partner: report.partner, status: 'completed',
      }).session(session)
      const amount = fullRefundAmount(order)
      if (amount === null) throw new HttpError(409, 'Verify the original order total before approving a refund')
      report.refundAmount = amount
      report.refundStatus = 'approved'
    }

    const now = new Date()
    report.status = upheld ? 'upheld' : 'rejected'
    report.decision = decision
    report.adminNote = adminNote
    report.reviewedBy = user._id
    report.reviewedAt = now
    await report.save({ session })

    if (upheld && !partner.listingSuspended) {
      const count = await QualityReport.countDocuments(upheldReportFilter(partner, now)).session(session)
      if (count >= SUSPENSION_THRESHOLD) {
        partner.listingSuspended = true
        partner.listingSuspendedAt = now
        partner.listingSuspensionReason = 'Three upheld quality reports within 30 days'
        await partner.save({ session })
      }
    }
    return report
  })
}

export async function confirmManualRefund(user, reportId, { confirmed }) {
  requireActor(user, 'admin', reportId)
  if (confirmed !== true) throw new HttpError(400, 'Confirm that repayment has taken place')
  const report = await QualityReport.findOneAndUpdate(
    { _id: reportId, status: 'upheld', decision: 'refund', refundStatus: 'approved' },
    { $set: { refundStatus: 'completed', refundedAt: new Date() } },
    { returnDocument: 'after', runValidators: true },
  )
  if (!report) throw new HttpError(409, 'No outstanding approved refund for this report')
  return report
}

export async function liftListingSuspension(user, partnerId, { suspensionReviewNote }) {
  requireActor(user, 'admin', partnerId)
  const partner = await Partner.findOneAndUpdate(
    { _id: partnerId, listingSuspended: true },
    { $set: {
      listingSuspended: false, suspensionLiftedAt: new Date(),
      suspensionLiftedBy: user._id, suspensionReviewNote,
    } },
    { returnDocument: 'after', runValidators: true },
  ).select('businessName listingSuspended suspensionLiftedAt suspensionLiftedBy suspensionReviewNote')
  if (!partner) throw new HttpError(409, 'No active listing suspension for this business')
  return partner
}
