import { Partner, APPROVAL_STATUSES } from '../models/Partner.js'
import { HttpError } from '../utils/httpError.js'

const OWNER_FIELDS = 'name email phone status createdAt'

function toApplication(partner) {
  const p = partner.toObject()
  return {
    id: p._id,
    businessName: p.businessName,
    businessType: p.businessType,
    address: p.address,
    area: p.area,
    tradeLicenseNumber: p.tradeLicenseNumber,
    approvalStatus: p.approvalStatus,
    rejectionReason: p.rejectionReason,
    submittedAt: p.submittedAt,
    reviewedAt: p.reviewedAt,
    reviewedBy: p.reviewedBy ? { id: p.reviewedBy._id, name: p.reviewedBy.name } : null,
    owner: p.user ? { id: p.user._id, name: p.user.name, email: p.user.email, phone: p.user.phone, status: p.user.status } : null,
  }
}

export async function listApplications(req, res) {
  const status = req.query.status || 'pending'
  if (!APPROVAL_STATUSES.includes(status)) throw new HttpError(400, 'Unknown status filter')

  const [partners, counts] = await Promise.all([
    Partner.find({ approvalStatus: status })
      .sort({ submittedAt: status === 'pending' ? 1 : -1 })
      .populate('user', OWNER_FIELDS)
      .populate('reviewedBy', 'name'),
    Partner.aggregate([{ $group: { _id: '$approvalStatus', n: { $sum: 1 } } }]),
  ])

  const totals = Object.fromEntries(APPROVAL_STATUSES.map((s) => [s, 0]))
  for (const c of counts) totals[c._id] = c.n

  res.json({ applications: partners.map(toApplication), counts: totals })
}

async function findApplication(id) {
  const partner = await Partner.findById(id).populate('user', OWNER_FIELDS).populate('reviewedBy', 'name')
  if (!partner) throw new HttpError(404, 'Application not found')
  return partner
}

export async function getApplication(req, res) {
  res.json({ application: toApplication(await findApplication(req.params.id)) })
}

async function decide(req, res, approvalStatus, rejectionReason = '') {
  const partner = await findApplication(req.params.id)
  if (partner.approvalStatus !== 'pending') {
    throw new HttpError(409, `This application was already ${partner.approvalStatus}`)
  }
  partner.approvalStatus = approvalStatus
  partner.rejectionReason = rejectionReason
  partner.reviewedBy = req.user._id
  partner.reviewedAt = new Date()
  await partner.save()
  await partner.populate('reviewedBy', 'name')
  // TODO(M3.5): email the partner the result
  res.json({ application: toApplication(partner) })
}

export function approveApplication(req, res) {
  return decide(req, res, 'approved')
}

export function rejectApplication(req, res) {
  return decide(req, res, 'rejected', req.body.reason)
}
