import { hasActivePlus } from '../services/subscription.js'
import { askFoodBot } from '../services/foodbot.js'
import { buildCustomerContext } from '../services/foodbotContext.js'
import { HttpError } from '../utils/httpError.js'

// POST /api/customer/foodbot  { messages } — Plus members only (M3.7)
export async function askFoodBotHandler(req, res) {
  if (!hasActivePlus(req.user)) throw new HttpError(403, 'FoodBot is included with SaveBite Plus. Upgrade to ask it questions.')
  res.json(await askFoodBot(req.body.messages, await buildCustomerContext(req.user._id)))
}
