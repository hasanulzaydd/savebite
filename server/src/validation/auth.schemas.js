import { z } from 'zod'
import { BUSINESS_TYPES } from '../models/Partner.js'

// Bangladeshi mobile number: 01XXXXXXXXX, optionally written with +880 / 880 and spaces or dashes.
const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, '').replace(/^\+?880/, '0'))
  .pipe(z.string().regex(/^01[3-9]\d{8}$/, 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX)'))

export const account = {
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.email('Enter a valid email').trim().toLowerCase(),
  phone,
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
}

export const business = {
  businessName: z.string().trim().min(2, 'Business name is required').max(120),
  businessType: z.enum(BUSINESS_TYPES, 'Choose a business type'),
  address: z.string().trim().min(5, 'Address is required').max(250),
  area: z.string().trim().min(2, 'Area is required').max(80),
  tradeLicenseNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9/-]{5,30}$/, 'Trade licence number should be 5–30 letters, digits, / or -'),
}

export const registerCustomerSchema = z.object(account)

export const registerPartnerSchema = z.object({
  ...account,
  ...business,
  location: z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
})

export const resubmitPartnerSchema = z.object(business)

export const loginSchema = z.object({
  email: z.email('Enter a valid email').trim().toLowerCase(),
  password: z.string().min(1, 'Password is required'),
})

export const rejectSchema = z.object({
  reason: z.string().trim().min(5, 'Give a reason of at least 5 characters').max(500),
})
