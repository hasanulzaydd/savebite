import { z } from 'zod'

export const chatContactsQuerySchema = z.object({
  q: z.string().trim().max(80).optional().default(''),
})

export const sendChatMessageSchema = z.object({
  body: z.string().trim().min(1, 'Write a message').max(2000, 'Messages must be 2000 characters or fewer'),
})
