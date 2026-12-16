import { z } from 'zod'

const message = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1, 'Type a question').max(1000, 'Keep each message under 1,000 characters'),
})

// The page keeps the conversation and sends it with each question (nothing is stored).
export const foodbotSchema = z.object({
  messages: z.array(message).min(1, 'Type a question').max(20, 'This conversation is too long. Start a new one.')
    .refine((messages) => messages[messages.length - 1].role === 'user', 'The last message must be your question'),
})
