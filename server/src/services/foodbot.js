import OpenAI from 'openai'
import { HttpError } from '../utils/httpError.js'

// M3.7 FoodBot. The OpenAI key is read here, on the server only.
// OPENAI_BASE_URL (read by the SDK) lets tests point it at a local stub.
export const SAFETY_REMINDER = 'Safety reminder: eat cooked rice, dairy, meat, fish and eggs the same day. If you are unsure whether it is still safe, throw it away.'

const SYSTEM_PROMPT = `You are FoodBot, the support assistant in SaveBite, a surplus food rescue app in Bangladesh.
Customers reserve discounted surplus food from restaurants, bakeries, cafes and shops, then collect it themselves.
You help the customer with three things:
1. Their own orders, pickups and account. Use only the customer summary at the end of these instructions. If something is not there, say so; never guess or invent an order, time or code.
2. How SaveBite works, using the help sheet below.
3. Food safety and leftovers: how long food keeps, how to store it, how to reheat it safely and what to cook with what they collected.
You cannot change anything. For a change, tell them which page to use: Your orders (cancel, see orders and pickup codes), Profile (details), Subscription (Plus), Reward points (vouchers), Quality reports, Email inbox.
Give clear, numbered step-by-step answers when there are steps. Keep answers short and practical, with temperatures in °C, times in minutes or hours, and money in ৳.
When a question involves perishable food such as cooked rice, dairy, meat, fish or eggs, end with this reminder: "${SAFETY_REMINDER}"
If a question is about none of these, say in one sentence that you can only help with SaveBite and food, and suggest a question instead.
Never give medical advice; for symptoms of food poisoning, tell them to contact a doctor.
Do not use emoji.

SaveBite help sheet:
- SaveBite does not deliver. The customer collects the food from the shop at a 30-minute pickup slot they choose.
- Reserve: search food or open a shop, add items to the cart, pick a pickup slot, reserve. The shop then confirms or rejects the order.
- Pickup: show the 6-digit pickup code at the counter. The shop enters it to complete the order. Codes are on Your orders.
- Cancel: from Your orders, up to 1 hour before the pickup time. The food goes back on sale. Many cancellations or missed pickups can get an account reviewed and blocked.
- Free plan: pay the shop at pickup plus a small service fee per order. Plus (monthly or yearly, paid with bKash): no service fee, new food 15 minutes before Free customers, FoodBot and reward points.
- Reward points: Plus customers earn points for each completed pickup and can turn them into vouchers on Reward points, then use a voucher in the cart.
- Reviews: after a pickup the customer can rate the shop on Reviews.
- Quality reports: within 24 hours of a pickup, report a problem with the food (with a photo) on Quality reports. The shop replies and an admin decides.
- Reminders: a reminder email and notification come about 1 hour before pickup, if email reminders are on (Profile).`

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
// customerContext: the live summary from buildCustomerContext, added to the instructions.
export async function askFoodBot(messages, customerContext) {
  let completion
  try {
    completion = await openai().chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-5.4',
      messages: [{ role: 'system', content: SYSTEM_PROMPT + '\n\n' + customerContext }, ...messages],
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
