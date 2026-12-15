import { User } from '../models/User.js'
import { Partner } from '../models/Partner.js'
import { signToken } from '../utils/token.js'
import { HttpError } from '../utils/httpError.js'
import { normalizePartnerLocation } from '../utils/partnerLocation.js'

async function assertEmailFree(email) {
  if (await User.exists({ email })) {
    throw new HttpError(409, 'This email is already registered', { email: 'This email is already registered' })
  }
}

async function createUser({ name, email, phone, password }, role) {
  const user = new User({ name, email, phone, role })
  await user.setPassword(password)
  await user.save()
  return user
}

export function partnerSummary(partner) {
  if (!partner) return null
  const { _id, businessName, businessType, photoUrl, address, area, openingHours, openingSchedule, pickupInstructions, bagFee, foodBoxFee, tradeLicenseNumber, approvalStatus, rejectionReason, submittedAt, reviewedAt } = partner
  const location = normalizePartnerLocation(partner.location)
  return { id: _id, businessName, businessType, photoUrl, address, area, location, openingHours, openingSchedule, pickupInstructions, bagFee, foodBoxFee, tradeLicenseNumber, approvalStatus, rejectionReason, submittedAt, reviewedAt }
}

export async function registerCustomer(req, res) {
  await assertEmailFree(req.body.email)
  const user = await createUser(req.body, 'customer')
  res.status(201).json({ token: signToken(user), user, partner: null })
}

export async function registerPartner(req, res) {
  const { businessName, businessType, address, area, location, tradeLicenseNumber } = req.body
  await assertEmailFree(req.body.email)
  if (await Partner.exists({ tradeLicenseNumber })) {
    throw new HttpError(409, 'This trade licence number is already registered', {
      tradeLicenseNumber: 'This trade licence number is already registered',
    })
  }

  const user = await createUser(req.body, 'partner')
  let partner
  try {
    partner = await Partner.create({ user: user._id, businessName, businessType, address, area, location, tradeLicenseNumber })
  } catch (err) {
    // Don't leave a partner account without its application
    await User.deleteOne({ _id: user._id })
    throw err
  }
  res.status(201).json({ token: signToken(user), user, partner: partnerSummary(partner) })
}

export async function login(req, res) {
  const user = await User.findOne({ email: req.body.email }).select('+passwordHash')
  if (!user || !(await user.checkPassword(req.body.password))) {
    throw new HttpError(401, 'Incorrect email or password')
  }
  if (user.status === 'blocked') throw new HttpError(403, 'This account has been blocked')

  const partner = user.role === 'partner' ? await Partner.findOne({ user: user._id }) : null
  res.json({ token: signToken(user), user, partner: partnerSummary(partner) })
}

export async function me(req, res) {
  const partner = req.user.role === 'partner' ? await Partner.findOne({ user: req.user._id }) : null
  res.json({ user: req.user, partner: partnerSummary(partner) })
}
