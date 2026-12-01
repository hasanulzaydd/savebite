import { Partner } from '../models/Partner.js'
import { HttpError } from '../utils/httpError.js'
import { partnerSummary } from './auth.controller.js'

async function ownApplication(userId) {
  const partner = await Partner.findOne({ user: userId })
  if (!partner) throw new HttpError(404, 'No partner application found')
  return partner
}

export async function getApplication(req, res) {
  res.json({ partner: partnerSummary(await ownApplication(req.user._id)) })
}

// A rejected partner fixes their details and sends the application back for review.
export async function resubmitApplication(req, res) {
  const partner = await ownApplication(req.user._id)
  if (partner.approvalStatus !== 'rejected') {
    throw new HttpError(409, 'Only a rejected application can be resubmitted')
  }

  const { tradeLicenseNumber } = req.body
  if (await Partner.exists({ tradeLicenseNumber, _id: { $ne: partner._id } })) {
    throw new HttpError(409, 'This trade licence number is already registered', {
      tradeLicenseNumber: 'This trade licence number is already registered',
    })
  }

  Object.assign(partner, req.body, {
    approvalStatus: 'pending',
    rejectionReason: '',
    reviewedBy: undefined,
    reviewedAt: undefined,
    submittedAt: new Date(),
  })
  await partner.save()
  res.json({ partner: partnerSummary(partner) })
}
