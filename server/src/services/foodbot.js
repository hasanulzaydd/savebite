import OpenAI from 'openai'
import { HttpError } from '../utils/httpError.js'

// M3.7 FoodBot. The OpenAI key is read here, on the server only.
// OPENAI_BASE_URL (read by the SDK) lets tests point it at a local stub.
export const SAFETY_REMINDER = 'Safety reminder: eat cooked rice, dairy, meat, fish and eggs the same day. If you are unsure whether it is still safe, throw it away.'

const SYSTEM_PROMPT = `You are FoodBot, the food-safety and leftovers assistant in SaveBite, a surplus food rescue app in Bangladesh.
Customers collect discounted surplus food from restaurants and shops, then ask you about it.
Answer only questions about: how long food can be stored, how to store it, how to reheat it safely, and what to cook with the items they have.
Give clear, numbered step-by-step answers. Keep them short and practical, with temperatures in °C and times in minutes or hours.
When a question involves perishable food such as cooked rice, dairy, meat, fish or eggs, end with this reminder: "${SAFETY_REMINDER}"
If a question is not about food safety, storage, reheating or leftovers, say in one sentence that you can only help with those, and suggest a food question instead.
Never give medical advice; for symptoms of food poisoning, tell them to contact a doctor.
Do not use emoji.`

// Words that mark a perishable food (English and common Bangla dish names).
const PERISHABLE = /\b(rice|biryani|biriyani|khichuri|khichdi|polao|pulao|tehari|bhat|dairy|milk|yogh?urt|doi|curd|cheese|paneer|cream|butter|ghee|custard|kheer|payesh|meat|chicken|beef|mutton|lamb|goat|kebab|kabab|haleem|fish|prawns?|shrimps?|seafood|eggs?)\b/i

export function mentionsPerishable(text) {
  return PERISHABLE.test(text)
}

let client
function openai() {
  if (!process.env.OPENAI_API_KEY) throw new HttpError(503, 'FoodBot is not set up yet. Please try again later.')
  client ??= new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 30_000, maxRetries: 1 })
  return client
}

// messages: the conversation so far, oldest first, ending with the customer's question.
// Returns the reply and, for perishables, the safety reminder (added by the server so it is never skipped).
export async function askFoodBot(messages) {
  let completion
  try {
    completion = await openai().chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-5.4',
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
      // GPT-5 models think before answering, and that thinking counts toward the token limit:
      // low effort is enough for these questions and leaves room for the answer.
      reasoning_effort: 'low',
      max_completion_tokens: 2000,
    })
  } catch (error) {
    if (error instanceof HttpError) throw error
    console.error('FoodBot request failed:', error.status ?? '', error.message)
    throw new HttpError(502, 'FoodBot could not answer right now. Please try again in a moment.')
  }
  const reply = completion.choices?.[0]?.message?.content?.trim()
  if (!reply) throw new HttpError(502, 'FoodBot could not answer right now. Please try again in a moment.')

  // Only the question decides: answers often mention rice or cheese as an example or an optional extra.
  const perishable = mentionsPerishable(messages[messages.length - 1].content)
  return {
    // The model is told to add the reminder; the page shows it on its own, so strip it from the text.
    reply: reply.replace(SAFETY_REMINDER, '').trim(),
    safetyReminder: perishable ? SAFETY_REMINDER : null,
  }
}
