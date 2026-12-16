import { z } from 'zod'
import {
  MAX_REPORT_PHOTO_BYTES, REPORT_CATEGORIES, REPORT_DECISIONS, REPORT_PHOTO_TYPES,
} from '../models/QualityReport.js'

const note = z.string().trim().min(1).max(500)

// Accept raw base64 from the JSON client. Only store the decoded bytes.
const photo = z.string().min(1).max(4 * Math.ceil(MAX_REPORT_PHOTO_BYTES / 3))
  .pipe(z.base64())
  .transform(value => Buffer.from(value, 'base64'))
  .refine(bytes => bytes.length > 0 && bytes.length <= MAX_REPORT_PHOTO_BYTES, 'Photo must be at most 2 MB')

function matchesImageType(bytes, type) {
  if (type === 'image/jpeg') {
    return bytes.subarray(0, 3).toString('hex') === 'ffd8ff' && bytes.subarray(-2).toString('hex') === 'ffd9'
  }
  if (type === 'image/png') {
    return bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
      bytes.subarray(12, 16).toString() === 'IHDR' && bytes.subarray(-8, -4).toString() === 'IEND'
  }
  return bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 15).toString() === 'WEBPVP8'
}

export const createQualityReportSchema = z.object({
  category: z.enum(REPORT_CATEGORIES),
  description: z.string().trim().min(10).max(500),
  photo,
  photoContentType: z.enum(REPORT_PHOTO_TYPES),
}).strict().refine(data => Buffer.isBuffer(data.photo) && matchesImageType(data.photo, data.photoContentType), {
  path: ['photo'],
  message: 'Choose a matching JPEG, PNG or WebP photo',
})

export const partnerReplySchema = z.object({ partnerReply: note }).strict()
export const reportDecisionSchema = z.object({
  decision: z.enum(REPORT_DECISIONS),
  adminNote: note,
}).strict()
export const confirmRefundSchema = z.object({ confirmed: z.literal(true) }).strict()
export const liftSuspensionSchema = z.object({ suspensionReviewNote: note }).strict()
