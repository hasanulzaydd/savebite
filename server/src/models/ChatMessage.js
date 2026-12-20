import mongoose from 'mongoose'

const chatMessageSchema = new mongoose.Schema(
  {
    conversationKey: { type: String, required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true },
)

chatMessageSchema.index({ conversationKey: 1, createdAt: -1 })
chatMessageSchema.index({ sender: 1, recipient: 1, createdAt: -1 })

export const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema)
