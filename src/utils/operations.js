import { orderStages } from '../data/operations.js'
import { today } from '../data/seed.js'
import { total } from './business.js'

export function reference(prefix, id) {
  if (!id) return '—'
  const uuid = id.match(/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}([a-f0-9]{12})(.*)$/i)
  return prefix + '-' + (uuid ? uuid[1] + uuid[2] : id).toUpperCase()
}
export const critical = product => product.status !== 'Pasif' && product.stock <= product.reorderAt
export const overdue = (order, date = today()) => Boolean(order.plannedDate && order.plannedDate < date && !['Teslim Edildi', 'İptal'].includes(order.status))
export const activeProducts = products => products.filter(row => row.status !== 'Pasif')
const days = (start, end) => (Date.parse(end) - Date.parse(start)) / 86400000

export function inventoryStats(data) {
  const sold = new Map()
  for (const sale of data.sales) for (const line of sale.lines ?? []) {
    sold.set(line.productId, (sold.get(line.productId) ?? 0) + line.quantity)
  }
  const top = [...sold].map(([id, quantity]) => ({ id, quantity, name: data.products.find(row => row.id === id)?.name ?? id })).sort((a, b) => b.quantity - a.quantity)
  return {
    quantity: total(data.products, 'stock'), valuation: data.products.reduce((sum, row) => sum + row.stock * row.unitCost, 0),
    critical: data.products.filter(critical), empty: data.products.filter(row => row.stock === 0),
    active: activeProducts(data.products).length, top,
  }
}

export function logisticsStats(data, date = today()) {
  const delivered = data.orders.filter(row => row.status === orderStages[5])
  const measured = delivered.filter(row => row.deliveredAt && row.plannedDate)
  const onTime = measured.filter(row => row.deliveredAt <= row.plannedDate).length
  const durations = delivered.filter(row => row.deliveredAt && row.date && row.deliveredAt >= row.date).map(row => days(row.date, row.deliveredAt))
  const costs = data.transactions.filter(row => row.category === 'logistics' && row.type === 'expense')
  const months = [...new Set([...delivered.map(row => row.deliveredAt), ...costs.map(row => row.date)].filter(Boolean).map(date => date.slice(0, 7)))].sort().slice(-6)
  return {
    delayed: data.orders.filter(row => overdue(row, date)), delivered: delivered.length, measured: measured.length, onTime, late: measured.length - onTime,
    average: durations.length ? durations.reduce((sum, value) => sum + value, 0) / durations.length : null, cost: total(costs, 'amount'),
    months: months.map(key => ({ name: key, short: new Intl.DateTimeFormat('tr-TR', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(key + '-01T00:00:00Z')),
      delivered: delivered.filter(row => row.deliveredAt?.startsWith(key)).length, cost: total(costs.filter(row => row.date.startsWith(key)), 'amount') })),
    distribution: orderStages.map((name, index) => ({ name, short: ['Alındı', 'Hazırlanıyor', 'Paketlendi', 'Hazır', 'Yolda', 'Teslim'][index], count: data.orders.filter(row => row.status === name).length })),
  }
}

