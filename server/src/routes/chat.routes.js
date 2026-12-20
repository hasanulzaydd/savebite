import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { validate, validateQuery } from '../middleware/validate.js'
import {
  listChatContacts,
  listChatConversations,
  listChatMessages,
  sendChatMessage,
} from '../controllers/chat.controller.js'
import { chatContactsQuerySchema, sendChatMessageSchema } from '../validation/chat.schemas.js'

const router = Router()

router.use(requireAuth)
router.get('/contacts', validateQuery(chatContactsQuerySchema), listChatContacts)
router.get('/conversations', listChatConversations)
router.get('/messages/:userId', listChatMessages)
router.post('/messages/:userId', validate(sendChatMessageSchema), sendChatMessage)

export default router
