import assert from 'node:assert/strict'
import test from 'node:test'
import { registerPartnerSchema } from '../src/validation/auth.schemas.js'

const validPartner = {
  name: 'Test Partner',
  email: 'partner@example.test',
  phone: '01712345678',
  password: 'valid-password',
  businessName: 'Test Restaurant',
  businessType: 'restaurant',
  address: '12 Market Road',
  area: 'Dhanmondi',
  tradeLicenseNumber: 'TEST-12345',
  location: { lat: 23.8103, lng: 90.4125 },
}

test('requires a business address and valid map point when registering a partner', () => {
  assert.equal(registerPartnerSchema.safeParse(validPartner).success, true)
  assert.equal(registerPartnerSchema.safeParse({ ...validPartner, address: '' }).success, false)
  assert.equal(registerPartnerSchema.safeParse({ ...validPartner, location: undefined }).success, false)
  assert.equal(
    registerPartnerSchema.safeParse({ ...validPartner, location: { lat: 91, lng: 90 } }).success,
    false,
  )
})
