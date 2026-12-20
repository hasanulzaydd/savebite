export function makeConversationKey(firstId, secondId) {
  return [String(firstId), String(secondId)].sort().join(':')
}

export function canMessageRoles(senderRole, recipientRole, senderPartnerApproved, recipientPartnerApproved) {
  if (senderRole === 'admin') return ['customer', 'partner'].includes(recipientRole)
  if (senderRole === 'customer') {
    return recipientRole === 'admin' || (recipientRole === 'partner' && recipientPartnerApproved)
  }
  if (senderRole === 'partner') {
    return recipientRole === 'admin' || (recipientRole === 'customer' && senderPartnerApproved)
  }
  return false
}
