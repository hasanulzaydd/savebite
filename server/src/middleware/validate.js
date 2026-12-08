import { HttpError } from '../utils/httpError.js'

// Validates req.body against a zod schema and replaces it with the parsed value.
export function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body ?? {})
    if (!result.success) {
      const fields = {}
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || '_'
        if (!fields[key]) fields[key] = issue.message
      }
      return next(new HttpError(400, 'Please check the highlighted fields', fields))
    }
    req.body = result.data
    next()
  }
}

export function validateQuery(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.query)
    if (!result.success) {
      const fields = {}
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || '_'
        if (!fields[key]) fields[key] = issue.message
      }
      return next(new HttpError(400, 'Please check the requested filters', fields))
    }
    req.validatedQuery = result.data
    next()
  }
}
