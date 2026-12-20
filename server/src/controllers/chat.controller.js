import mongoose from 'mongoose'
import { ChatMessage } from '../models/ChatMessage.js'
import { Partner } from '../models/Partner.js'
import { User } from '../models/User.js'
import { HttpError } from '../utils/httpError.js'
import { canMessageRoles, makeConversationKey } from '../utils/chatRules.js'

const PARTNER_FIELDS = 'businessName businessType area approvalStatus user'

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function presentMessage(message, sender) {
  return {
    id: String(message._id),
    body: message.body,
    createdAt: message.createdAt,
    sender: {
      id: String(message.sender),
      name: sender?.role === 'admin' ? 'SaveBite' : sender?.name || 'User',
      role: sender?.role || 'user',
    },
  }
}

function contactSummary(user, partner) {
  return {
    id: String(user._id),
    name: user.role === 'admin' ? 'SaveBite' : partner?.businessName || user.name,
    role: user.role,
    detail: partner ? `${partner.businessType} · ${partner.area}` : user.role === 'admin' ? 'Platform support' : '',
  }
}

async function requireApprovedChatPartner(userId) {
  const partner = await Partner.findOne({ user: userId, approvalStatus: 'approved' }).select('_id')
  if (!partner) throw new HttpError(403, 'Only approved partners can use chat')
}

export async function listChatContacts(req, res) {
  if (req.user.role === 'partner') await requireApprovedChatPartner(req.user._id)
  const { q } = req.validatedQuery
  const pattern = q ? new RegExp(escapeRegex(q), 'i') : null
  const contacts = []

  if (req.user.role === 'customer' || req.user.role === 'admin') {
    const partners = await Partner.find({
      ...(req.user.role === 'customer' ? { approvalStatus: 'approved' } : {}),
    })
      .select(PARTNER_FIELDS)
      .populate({ path: 'user', match: { status: 'active' }, select: 'name role status' })
      .sort({ businessName: 1 })
      .lean()

    partners.forEach((partner) => {
      if (!partner.user) return
      if (pattern && !pattern.test(partner.businessName) && !pattern.test(partner.user.name) && !pattern.test(partner.area)) return
      contacts.push(contactSummary(partner.user, partner))
    })
  }

  if (req.user.role === 'partner' || req.user.role === 'admin') {
    const customers = await User.find({ role: 'customer', status: 'active' })
      .select('name role email')
      .sort({ name: 1 })
      .lean()

    customers.forEach((customer) => {
      if (pattern && !pattern.test(customer.name) && !pattern.test(customer.email)) return
      contacts.push(contactSummary(customer, null))
    })
  }

  res.json({ contacts })
}

export async function listChatConversations(req, res) {
  if (req.user.role === 'partner') await requireApprovedChatPartner(req.user._id)
  const userId = req.user._id
  const recentMessages = await ChatMessage.find({
    $or: [{ sender: userId }, { recipient: userId }],
  })
    .sort({ createdAt: -1 })
    .limit(1000)
    .lean()

  const latestByConversation = new Map()
  recentMessages.forEach((message) => {
    if (!latestByConversation.has(message.conversationKey)) {
      latestByConversation.set(message.conversationKey, message)
    }
  })

  const latestMessages = [...latestByConversation.values()]
  const counterpartIds = latestMessages.map((message) => (
    String(message.sender) === String(userId) ? message.recipient : message.sender
  ))
  const [users, partners] = await Promise.all([
    User.find({ _id: { $in: counterpartIds }, status: 'active' }).select('name role').lean(),
    Partner.find({ user: { $in: counterpartIds } }).select(PARTNER_FIELDS).lean(),
  ])
  const usersById = new Map(users.map((user) => [String(user._id), user]))
  const partnersByUserId = new Map(partners.map((partner) => [String(partner.user), partner]))

  const conversations = latestMessages.flatMap((message) => {
    const otherId = String(message.sender) === String(userId) ? message.recipient : message.sender
    const user = usersById.get(String(otherId))
    if (!user) return []
    return [{
      ...contactSummary(user, partnersByUserId.get(String(otherId))),
      lastMessage: message.body,
      updatedAt: message.createdAt,
    }]
  }).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))

  res.json({ conversations })
}

async function findChatRecipient(req, recipientId) {
  if (req.user.role === 'partner') await requireApprovedChatPartner(req.user._id)
  if (!mongoose.isValidObjectId(recipientId)) throw new HttpError(400, 'Invalid recipient')
  if (String(req.user._id) === String(recipientId)) throw new HttpError(400, 'You cannot message yourself')

  const recipient = await User.findOne({ _id: recipientId, status: 'active' }).select('name role status')
  if (!recipient) throw new HttpError(404, 'Chat recipient not found')

  let partner = null
  if (recipient.role === 'partner') {
    partner = await Partner.findOne({ user: recipient._id })
    if (!partner) throw new HttpError(404, 'Partner profile not found')
  }

  const roleAllowed = canMessageRoles(
    req.user.role,
    recipient.role,
    req.user.role === 'partner',
    partner?.approvalStatus === 'approved',
  )
  if (!roleAllowed) throw new HttpError(403, 'You cannot message this account')

  return recipient
}

function messageResponse(message, sender, recipient) {
  return {
    ...presentMessage(message, sender),
    recipient: {
      id: String(recipient._id),
      name: recipient.role === 'admin' ? 'SaveBite' : recipient.name,
      role: recipient.role,
    },
  }
}

export async function listChatMessages(req, res) {
  const recipient = await findChatRecipient(req, req.params.userId)
  const key = makeConversationKey(req.user._id, recipient._id)
  const messages = await ChatMessage.find({ conversationKey: key })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean()
  const senderIds = [...new Set(messages.map((message) => String(message.sender)))]
  const senders = await User.find({ _id: { $in: senderIds } }).select('name role').lean()
  const sendersById = new Map(senders.map((sender) => [String(sender._id), sender]))

  res.json({
    messages: messages.reverse().map((message) => presentMessage(message, sendersById.get(String(message.sender)))),
  })
}

export async function sendChatMessage(req, res) {
  const recipient = await findChatRecipient(req, req.params.userId)
  const message = await ChatMessage.create({
    conversationKey: makeConversationKey(req.user._id, recipient._id),
    sender: req.user._id,
    recipient: recipient._id,
    body: req.body.body,
  })

  res.status(201).json({ message: messageResponse(message, req.user, recipient) })
}
