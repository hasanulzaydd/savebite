export function homePathFor(user) {
  if (!user) return '/login'
  return { admin: '/admin', partner: '/partner', customer: '/customer' }[user.role] || '/'
}
