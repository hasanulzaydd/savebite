import jwt from 'jsonwebtoken'

const EXPIRES_IN = '7d'

function secret() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set')
  return process.env.JWT_SECRET
}

export function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, secret(), { expiresIn: EXPIRES_IN })
}

export function verifyToken(token) {
  return jwt.verify(token, secret())
}
