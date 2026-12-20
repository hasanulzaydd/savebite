import assert from 'node:assert/strict'
import test from 'node:test'
import { canMessageRoles, makeConversationKey } from '../src/utils/chatRules.js'

test('conversation key is the same regardless of which participant starts the chat', () => {
  assert.equal(makeConversationKey('user-b', 'user-a'), makeConversationKey('user-a', 'user-b'))
})

test('customers and approved partners can message each other in either direction', () => {
  assert.equal(canMessageRoles('customer', 'partner', false, true), true)
  assert.equal(canMessageRoles('partner', 'customer', true, false), true)
  assert.equal(canMessageRoles('customer', 'admin', false, false), true)
  assert.equal(canMessageRoles('partner', 'admin', false, false), true)
  assert.equal(canMessageRoles('customer', 'partner', false, false), false)
  assert.equal(canMessageRoles('partner', 'customer', false, false), false)
})

test('admins can message customers and partners, and recipients can reply', () => {
  assert.equal(canMessageRoles('admin', 'customer', false, false), true)
  assert.equal(canMessageRoles('admin', 'partner', false, false), true)
  assert.equal(canMessageRoles('customer', 'admin', false, false), true)
  assert.equal(canMessageRoles('partner', 'admin', true, false), true)
  assert.equal(canMessageRoles('customer', 'partner', false, false), false)
})
