import { lost, won } from '../data/commerce.js'
import { money, total } from './business.js'

export const amount2 = value => Math.round((value + Number.EPSILON) * 100) / 100
export const ratio = (numerator, denominator) => denominator > 0 ? numerator / denominator : null
export const percent = value => value == null ? '—' : new Intl.NumberFormat('tr-TR', { style: 'percent', maximumFractionDigits: 1 }).format(value)
export const metricMoney = value => value == null ? '—' : money(value)
export const quoteNumber = number => 'KB-T-' + String(number).padStart(5, '0')
export const customerLabel = row => row?.company || row?.name || 'Müşteri bulunamadı'
export const isOpen = row => row.stage !== won && row.stage !== lost

export function quoteTotals(lines) {
  let grossCents = 0
  let netCents = 0
  for (const line of lines) {
    const gross = Math.round(Number(line.unitPrice) * 100) * Number(line.quantity)
    grossCents += gross
    netCents += Math.round(gross * (10000 - Math.round(Number(line.discount) * 100)) / 10000)
  }
  const subtotal = grossCents / 100
  const totalAmount = netCents / 100
  return { subtotal, discount: amount2(subtotal - totalAmount), total: totalAmount }
}

export function campaignMetrics(data, campaignId) {
  const campaigns = campaignId ? data.campaigns.filter(row => row.id === campaignId) : data.campaigns
  const ids = new Set(campaigns.map(row => row.id))
  const leads = data.customers.filter(row => ids.has(row.originCampaignId ?? row.campaignId))
  const sales = data.sales.filter(row => ids.has(row.campaignId))
  const buyers = new Set(sales.map(row => row.customerId))
  const converted = leads.filter(row => buyers.has(row.id)).length
  const spend = total(campaigns, 'spend')
  const revenue = total(sales, 'amount')
  const cost = total(sales, 'cost')
  const costKnown = sales.every(row => Number.isFinite(row.cost))
  return {
    spend, revenue, leads: leads.length, buyers: buyers.size, converted, sales: sales.length,
    cpl: ratio(spend, leads.length), cac: ratio(spend, buyers.size),
    ctr: ratio(total(campaigns, 'clicks'), total(campaigns, 'impressions')),
    conversion: ratio(converted, leads.length), roi: costKnown ? ratio(revenue - cost - spend, spend) : null,
  }
}

export function repMetrics(data, employeeId) {
  const opportunities = employeeId ? data.opportunities.filter(row => row.employeeId === employeeId) : data.opportunities
  const sales = employeeId ? data.sales.filter(row => row.employeeId === employeeId) : data.sales
  const open = opportunities.filter(isOpen)
  const wins = opportunities.filter(row => row.stage === won).length
  const losses = opportunities.filter(row => row.stage === lost).length
  const revenue = total(sales, 'amount')
  return { revenue, open: open.length, potential: total(open, 'estimate'), wins, losses,
    rate: ratio(wins, wins + losses), average: ratio(revenue, sales.length) }
}

