import { z } from 'zod'
import { account } from './auth.schemas.js'
import { allergenList } from './listing.schemas.js'

// M2.4: the customer's own details and dietary needs. Email is not editable here.
export const customerProfileSchema = z.object({
  name: account.name,
  phone: account.phone,
  area: z.string().trim().max(80),
  dietaryPreferences: z.object({
    vegetarian: z.boolean(),
    halal: z.boolean(),
    allergens: allergenList,
  }),
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: account.password,
})
