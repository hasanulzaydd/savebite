import {
  businessDirectory,
  customerAnalytics,
  customerDirectory,
  partnerAnalytics,
  platformAnalytics,
} from '../services/analytics.js'

export async function getMyAnalytics(req, res) {
  res.json({ analytics: await customerAnalytics(req.user) })
}

export async function getPlatformAnalytics(req, res) {
  res.json({ analytics: await platformAnalytics(req.user, req.validatedQuery) })
}

export async function listAnalyticsCustomers(req, res) {
  res.json({ customers: await customerDirectory(req.user) })
}

export async function getCustomerAnalytics(req, res) {
  res.json({ analytics: await customerAnalytics(req.user, req.params.id) })
}

export async function listAnalyticsPartners(req, res) {
  res.json({ partners: await businessDirectory(req.user) })
}

export async function getBusinessAnalytics(req, res) {
  res.json({ analytics: await partnerAnalytics(req.user, req.validatedQuery, req.params.id) })
}
