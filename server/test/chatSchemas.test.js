import assert from 'node:assert/strict'
import test from 'node:test'
import { chatContactsQuerySchema, sendChatMessageSchema } from '../src/validation/chat.schemas.js'

test('chat contact search trims and limits query text', () => {
  assert.deepEqual(chatContactsQuerySchema.parse({ q: '  bakery  ' }), { q: 'bakery' })
  assert.equal(chatContactsQuerySchema.safeParse({ q: 'x'.repeat(81) }).success, false)
})

test('chat messages must contain non-empty trimmed text within the size limit', () => {
  assert.deepEqual(sendChatMessageSchema.parse({ body: '  Hello  ' }), { body: 'Hello' })
  assert.equal(sendChatMessageSchema.safeParse({ body: '   ' }).success, false)
  assert.equal(sendChatMessageSchema.safeParse({ body: 'x'.repeat(2001) }).success, false)
})
