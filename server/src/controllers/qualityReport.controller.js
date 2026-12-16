import { Partner } from '../models/Partner.js'
import { QualityReport, REPORT_STATUSES } from '../models/QualityReport.js'
import * as reports from '../services/qualityReports.js'
import { HttpError } from '../utils/httpError.js'

// Use the authenticated account for every read, including direct photo requests.
async function reportScope(user) {
  if (user.role === 'admin') return {}
  if (user.role === 'customer') return { customer: user._id }
  if (user.role === 'partner') {
    const partner = await Partner.findOne({ user: user._id }).select('_id')
    if (partner) return { partner: partner._id }
  }
  throw new HttpError(403, 'You cannot access these reports')
}

function reportQuery(filter, role) {
  const query = QualityReport.find(filter)
    .select('-photo -__v')
    .populate('partner', 'businessName')
    .populate('order', 'completedAt totalPrice subtotalPrice serviceFee voucherDiscount packagingFee quantity')
  if (role === 'admin') query.populate('customer', 'name')
  else query.select('-customer -reviewedBy')
  return query.lean()
}

export async function listQualityReports(req, res) {
  const filter = await reportScope(req.user)
  const { status, partner } = req.query
  if (status !== undefined) {
    if (!REPORT_STATUSES.includes(status)) throw new HttpError(400, 'Invalid report status')
    filter.status = status
  }
  if (partner !== undefined && req.user.role === 'admin') {
    if (typeof partner !== 'string' || !/^[a-f0-9]{24}$/i.test(partner)) {
      throw new HttpError(400, 'Invalid business ID')
    }
    filter.partner = partner
  }
  const rows = await reportQuery(filter, req.user.role).sort({ createdAt: -1 })
  res.json({ reports: rows })
}

export async function getQualityReport(req, res) {
  const filter = { ...await reportScope(req.user), _id: req.params.id }
  const [report] = await reportQuery(filter, req.user.role).limit(1)
  if (!report) throw new HttpError(404, 'Report not found')
  res.json({ report })
}

export async function getReportPhoto(req, res) {
  const filter = { ...await reportScope(req.user), _id: req.params.id }
  const report = await QualityReport.findOne(filter).select('photoContentType +photo')
  if (!report?.photo) throw new HttpError(404, 'Evidence not found')
  res.set({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  })
  res.type(report.photoContentType).send(Buffer.from(report.photo))
}

export async function createQualityReport(req, res) {
  const report = await reports.submitQualityReport(req.user, req.params.id, req.body)
  res.status(201).json({ report })
}

export async function replyToReport(req, res) {
  const report = await reports.replyToQualityReport(req.user, req.params.id, req.body)
  res.json({ report: { id: report._id, status: report.status, partnerReply: report.partnerReply } })
}

export async function reviewReport(req, res) {
  const report = await reports.decideQualityReport(req.user, req.params.id, req.body)
  res.json({ report })
}

export async function completeRefund(req, res) {
  const report = await reports.confirmManualRefund(req.user, req.params.id, req.body)
  res.json({ report })
}

export async function listSuspendedPartners(req, res) {
  const partners = await Partner.find({ listingSuspended: true })
    .select('businessName area listingSuspendedAt listingSuspensionReason suspensionLiftedAt')
    .sort({ listingSuspendedAt: -1 }).lean()
  res.json({ partners })
}

export async function liftSuspension(req, res) {
  const partner = await reports.liftListingSuspension(req.user, req.params.id, req.body)
  res.json({ partner })
}
