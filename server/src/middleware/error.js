import { HttpError } from '../utils/httpError.js'

export function notFound(req, res, next) {
  next(new HttpError(404, `Not found: ${req.method} ${req.originalUrl}`))
}

// Express recognises error handlers by their four arguments, so `next` must stay.
export function errorHandler(err, req, res, next) {
  const transactionUnsupported = [err, err.originalError].some((cause) =>
    cause?.code === 20 &&
    cause.codeName === 'IllegalOperation' &&
    /Transaction numbers are only allowed on a replica set member or mongos/i.test(cause.message || cause.errmsg || ''),
  )
  if (transactionUnsupported) {
    console.error('This MongoDB deployment does not support transactions')
    return res.status(503).json({
      message: 'This feature requires MongoDB transactions. Use MongoDB Atlas or configure your local MongoDB as a replica set.',
    })
  }

  // Duplicate key from a unique index (email, trade licence)
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field'
    const labels = { email: 'This email is already registered', tradeLicenseNumber: 'This trade licence number is already registered' }
    return res.status(409).json({ message: labels[field] || 'Duplicate value', fields: { [field]: labels[field] || 'Already in use' } })
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid id' })
  }

  const status = err instanceof HttpError ? err.status : 500
  if (status === 500) console.error(err)
  res.status(status).json({
    message: status === 500 ? 'Something went wrong' : err.message,
    ...(err.details && { fields: err.details }),
  })
}
