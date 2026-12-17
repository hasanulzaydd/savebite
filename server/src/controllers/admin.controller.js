import { User, ROLES } from '../models/User.js'
import { Partner, APPROVAL_STATUSES } from '../models/Partner.js'
import { Listing } from '../models/Listing.js'
import { Order, ORDER_STATUSES } from '../models/Order.js'
import { getSettings } from '../models/Settings.js'
import { HttpError } from '../utils/httpError.js'
import { normalizePartnerLocation } from '../utils/partnerLocation.js'
import { closeUnavailableListings } from '../services/listingLifecycle.js'
import { emailPartnerApplicationResult } from '../services/email.js'

const OWNER_FIELDS = 'name email phone status createdAt blockReason'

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
    owner: p.user ? { id: p.user._id, name: p.user.name, email: p.user.email, phone: p.user.phone, status: p.user.status, blockReason: p.user.blockReason ?? null } : null,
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

export async function listPartnerLocations(req, res) {
  const partners = await Partner.find()
    .select('businessName businessType address area approvalStatus location')
    .sort({ businessName: 1 })
    .lean()

  res.json({
    partners: partners.map((partner) => ({
      id: String(partner._id),
      businessName: partner.businessName,
      businessType: partner.businessType,
      address: partner.address,
      area: partner.area,
      approvalStatus: partner.approvalStatus,
      location: normalizePartnerLocation(partner.location),
    })),
  })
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
  emailPartnerApplicationResult(partner)
  res.json({ application: toApplication(partner) })
}

export function approveApplication(req, res) {
  return decide(req, res, 'approved')
}

export function rejectApplication(req, res) {
  return decide(req, res, 'rejected', req.body.reason)
}

// { a: 2, b: 1 } from [{ _id: 'a', n: 2 }, …], with every key in `keys` present.
function countBy(keys, groups) {
  const counts = Object.fromEntries(keys.map((k) => [k, 0]))
  for (const g of groups) counts[g._id] = g.n
  return counts
}

const groupCount = (field) => [{ $group: { _id: `$${field}`, n: { $sum: 1 } } }]

export async function getStats(req, res) {
  await closeUnavailableListings()
  const approvedPartners = await Partner.find({ approvalStatus: 'approved' }).select('_id').lean()
  const [roles, blocked, partners, activeListings, orderGroups] = await Promise.all([
    User.aggregate(groupCount('role')),
    User.countDocuments({ status: 'blocked' }),
    Partner.aggregate(groupCount('approvalStatus')),
    Listing.countDocuments({
      partner: { $in: approvedPartners.map((partner) => partner._id) },
      status: 'active',
      pickupEnd: { $gt: new Date() },
      quantity: { $gt: 0 },
    }),
    Order.aggregate(groupCount('status')),
  ])
  const byRole = countBy(ROLES, roles)
  const byStatus = countBy(APPROVAL_STATUSES, partners)
  const orders = countBy(ORDER_STATUSES, orderGroups)
  const sum = (counts) => Object.values(counts).reduce((a, b) => a + b, 0)

  res.json({
    users: { total: sum(byRole), byRole, blocked },
    partners: { total: sum(byStatus), byStatus },
    activeListings,
    orders: { total: sum(orders), byStatus: orders },
  })
}

function toSettings(settings) {
  const s = settings.toObject()
  return {
    minDiscountPercent: s.minDiscountPercent,
    maxQuantityPerOrder: s.maxQuantityPerOrder,
    serviceFeeFree: s.serviceFeeFree,
    plusPriceMonthly: s.plusPriceMonthly,
    plusPriceYearly: s.plusPriceYearly,
    co2PerMealKg: s.co2PerMealKg,
    rewardTakaPer100Points: s.rewardTakaPer100Points,
    fraudNoShowLimit: s.fraudNoShowLimit,
    fraudCancellationLimit: s.fraudCancellationLimit,
    updatedBy: s.updatedBy ? { id: s.updatedBy._id, name: s.updatedBy.name } : null,
    updatedAt: s.updatedAt ?? null,
  }
}

export async function getSettingsHandler(req, res) {
  res.json({ settings: toSettings(await getSettings()) })
}

// Applies to new listings, orders and payments only: those copy the values when created.
export async function updateSettings(req, res) {
  const settings = await getSettings()
  settings.set(req.body)
  settings.updatedBy = req.user._id
  await settings.save()
  await settings.populate('updatedBy', 'name')
  res.json({ settings: toSettings(settings) })
}
