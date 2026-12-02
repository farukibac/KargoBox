import { checkSettings } from '../context/settingsModel.js'
import { stages, campaignStatuses, customerStatuses, customerTypes, quoteStatuses } from '../data/commerce.js'
import { financeTypes } from '../data/finance.js'
import { orderStages, productCategories, purchaseStages, shipmentStages, movementTypes } from '../data/operations.js'
import { departments, employeeStatuses, priorities, taskStatuses } from '../data/seed.js'
import { validDate } from './business.js'

const object = value => value && typeof value === 'object' && !Array.isArray(value)
const text = value => typeof value === 'string' && Boolean(value.trim())
const string = value => typeof value === 'string'
const money = value => typeof value === 'number' && Number.isFinite(value) && value >= 0
const count = value => Number.isSafeInteger(value) && value >= 0
const signed = Number.isSafeInteger
const department = value => count(value) && value < departments.length
const month = value => text(value) && validDate(value + '-01')
const date = value => text(value) && validDate(value)
const optional = check => value => value == null || value === '' || check(value)
const choice = values => value => values.includes(value)
const keysOf = values => value => Object.hasOwn(values, value)
const fields = rules => row => object(row) && Object.entries(rules).every(([key, check]) => check(row[key]))
const list = check => value => Array.isArray(value) && value.every(check)
const line = fields({ productId: text, productName: optional(text), quantity: optional(count), cost: optional(money), unitCost: optional(money),
  unitPrice: optional(money), discount: optional(value => money(value) && value <= 100) })
const history = list(fields({ id: text, date: optional(date), message: optional(string), body: optional(string),
  status: optional(string), note: optional(string), employeeName: optional(string) }))
const productRef = { productId: text }

const schema = {
  employees: { firstName: text, lastName: text, position: text, startDate: date, department, salary: money,
    status: choice(employeeStatuses), performance: value => count(value) && value <= 100 },
  customers: { name: text, company: optional(string), type: choice(customerTypes), status: choice(customerStatuses), email: text, phone: text,
    createdAt: date, source: text, history, notes: history, estimate: optional(money), description: optional(string) },
  products: { sku: text, name: text, unitPrice: money, unitCost: money, stock: count, reorderAt: count, category: choice(productCategories),
    status: choice(['Aktif', 'Pasif']), supplierId: text, location: text, description: optional(string), createdAt: optional(date) },
  suppliers: { name: text, contact: text, email: text, phone: text, status: choice(['Aktif', 'Pasif']) },
  campaigns: { name: text, channel: text, startDate: date, endDate: date, status: choice(campaignStatuses), budget: money, spend: money, impressions: count,
    clicks: count, description: optional(string), audience: optional(string) },
  sales: { customerId: text, date, department, amount: money, cost: optional(money), productId: optional(text), lines: optional(list(line)) },
  orders: { saleId: text, customerId: text, date, status: choice([...orderStages, 'İptal']), amount: money, plannedDate: optional(date), deliveredAt: optional(date),
    lines: list(line), history, address: optional(string), logisticsCost: optional(money), employeeName: optional(string) },
  purchases: { ...productRef, supplierId: text, status: choice(purchaseStages), quantity: value => count(value) && value > 0,
    unitCost: money, total: money, date, expectedDate: date, receivedAt: optional(date) },
  shipments: { orderId: text, tracking: text, status: choice(shipmentStages), cost: money, dispatchDate: date, plannedDate: date,
    deliveredAt: optional(date), dispatchedAt: optional(date), history, address: text, carrier: text, method: text, employeeName: optional(string) },
  stockMovements: { ...productRef, quantity: signed, before: count, after: count, date, type: keysOf(movementTypes), description: optional(string),
    employeeName: optional(string), unitCost: optional(money), cost: optional(money) },
  transactions: { date, amount: money, department, type: keysOf(financeTypes), saleId: optional(text), purchaseId: optional(text), orderId: optional(text),
    campaignId: optional(text), manualParentId: optional(text), description: optional(string), category: optional(string), method: optional(string),
    employeeName: optional(string), period: optional(month) },
  opportunities: { ...productRef, customerId: text, estimate: money, priority: choice(priorities), stage: choice(stages), updatedAt: date,
    source: optional(string), description: optional(string), lossReason: optional(string) },
  quotes: { opportunityId: text, customerId: text, status: choice(quoteStatuses), date, validUntil: date, number: value => count(value) && value > 0, total: money,
    subtotal: money, discount: money, description: optional(string), customerName: text, employeeName: optional(string),
    lines: value => Array.isArray(value) && value.length > 0 && value.every(item => line(item) && count(item.quantity) && item.quantity > 0 && money(item.unitPrice) && money(item.discount)) },
  budgets: { month, department, amount: money },
  tasks: { title: text, department, dueDate: date, status: choice(taskStatuses), priority: choice(priorities) },
  leaves: { employeeId: text, startDate: date, endDate: date, reason: text, status: choice(['Bekliyor', 'Onaylandı', 'Reddedildi']) },
  approvals: { title: text, department, amount: money, status: text },
  goals: { title: text, target: value => money(value) && value > 0, metric: choice(['sales', 'customers', 'deliveries']) },
  notifications: { title: text, detail: string, date, type: text, read: value => typeof value === 'boolean' },
}

function requireValid(condition, message) {
  if (!condition) throw new Error('Geçersiz yedek. ' + message)
}

export function validateBackup(source) {
  requireValid(object(source) && source.application === 'KargoBox' && source.version === 1 && typeof source.exportedAt === 'string' &&
    Number.isFinite(Date.parse(source.exportedAt)), 'KargoBox JSON yedek biçimi bekleniyor.')
  const data = source.data
  requireValid(object(data) && data.finalVersion === 5 && data.commerceVersion === 2 && data.operationsVersion === 3 && data.financeVersion === 4 &&
    money(data.openingCash) && count(data.nextQuoteNumber) && data.nextQuoteNumber > 0 &&
    list(text)(data.activeAlerts) && list(text)(data.financeAlertKeys), 'Veri sürümü veya sistem bilgileri geçersiz.')
  for (const section of ['company', 'profile', 'preferences']) requireValid(!checkSettings(section, data.settings?.[section]), 'Ayarlar eksik veya hatalı.')
  const ids = {}
  for (const [name, rules] of Object.entries(schema)) {
    const rows = data[name]
    requireValid(list(fields({ id: text, ...rules }))(rows), name + ' kayıtları eksik veya hatalı.')
    ids[name] = new Set(rows.map(row => row.id))
    requireValid(ids[name].size === rows.length, name + ' kayıtlarında yinelenen kimlik var.')
  }
  const references = {
    products: { supplierId: 'suppliers' }, customers: { productId: 'products', campaignId: 'campaigns', originCampaignId: 'campaigns' },
    opportunities: { customerId: 'customers', productId: 'products', saleId: 'sales', campaignId: 'campaigns' },
    quotes: { opportunityId: 'opportunities', customerId: 'customers', saleId: 'sales' },
    sales: { customerId: 'customers', productId: 'products', quoteId: 'quotes', opportunityId: 'opportunities', campaignId: 'campaigns' },
    orders: { saleId: 'sales', customerId: 'customers' }, purchases: { productId: 'products', supplierId: 'suppliers' },
    shipments: { orderId: 'orders' }, stockMovements: { productId: 'products', saleId: 'sales', orderId: 'orders', purchaseId: 'purchases' },
    transactions: { saleId: 'sales', purchaseId: 'purchases', orderId: 'orders', shipmentId: 'shipments', campaignId: 'campaigns', manualParentId: 'transactions' },
    leaves: { employeeId: 'employees' }, tasks: { customerId: 'customers' },
  }
  for (const [name, rules] of Object.entries(references)) for (const row of data[name]) {
    requireValid(Object.entries(rules).every(([key, target]) => row[key] == null || row[key] === '' || ids[target].has(row[key])), name + ' kayıtlarında bozuk bağlantı var.')
    requireValid(!row.lines || row.lines.every(item => ids.products.has(item.productId)), name + ' ürün bağlantısı geçersiz.')
  }
  const unique = (rows, key, label) => requireValid(new Set(rows.map(key)).size === rows.length, label)
  unique(data.products, row => row.sku.toLocaleUpperCase('tr-TR'), 'Ürün kodları benzersiz olmalıdır.')
  unique(data.orders, row => row.saleId, 'Bir satışın birden fazla siparişi var.')
  unique(data.shipments, row => row.orderId, 'Bir siparişin birden fazla sevkiyatı var.')
  unique(data.quotes, row => row.number, 'Teklif numarası yineleniyor.')
  requireValid(data.quotes.every(row => row.number < data.nextQuoteNumber), 'Teklif sayacı eski.')
  const latest = new Map()
  for (const row of data.stockMovements) {
    requireValid((latest.get(row.productId) ?? 0) === row.before && row.after === row.before + row.quantity, 'Stok hareketi bakiyeleri tutarsız.')
    latest.set(row.productId, row.after)
  }
  requireValid(data.products.every(row => (latest.get(row.id) ?? 0) === row.stock), 'Stok ve hareket geçmişi eşleşmiyor.')
  return data
}

export function parseBackup(content) {
  let source
  try { source = JSON.parse(content) } catch { throw new Error('Dosya geçerli JSON içermiyor.') }
  return validateBackup(source)
}

export function backupJson(data) {
  return JSON.stringify({ application: 'KargoBox', version: 1, exportedAt: new Date().toISOString(), data }, null, 2)
}

export function downloadFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

