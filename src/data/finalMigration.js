import { defaultSettings } from './settings.js'
import { cents, sumMoney } from '../utils/finance.js'

const validCost = value => typeof value === 'number' && Number.isFinite(value) && value >= 0

function verifiedDemo(sale) {
  const id = /^sale-([0-5])-([0-4])$/.exec(sale.id)
  if (!id || sale.lines?.length || sale.opportunityId || sale.quoteId) return false
  const month = Number(id[1])
  const index = Number(id[2])
  const expected = 179000 + month * 22200 + index * 7400 + (month % 3 === 1 ? 33000 : 0)
  return sale.customerId === 'customer-' + index && sale.productId === 'product-' + (index % 3 + 1) &&
    sale.amount === expected && sale.department === 2 && sale.date.endsWith('-01')
}

function recordedLineCost(sale, movements) {
  if (!sale.lines?.length) return null
  const quantities = new Map()
  const lines = sale.lines.map(line => {
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 ||
      (!validCost(line.cost) && !validCost(line.unitCost))) return null
    if (validCost(line.cost) && validCost(line.unitCost) && cents(line.cost) !== cents(line.unitCost) * line.quantity) return null
    quantities.set(line.productId, (quantities.get(line.productId) ?? 0) + line.quantity)
    return { ...line, cost: validCost(line.cost) ? line.cost : cents(line.unitCost) * line.quantity / 100 }
  })
  if (lines.includes(null)) return null
  const linked = movements.filter(row => row.saleId === sale.id && row.type === 'sale')
  if (linked.length && ([...quantities].some(([id, quantity]) => linked.filter(row => row.productId === id)
    .reduce((sum, row) => sum + row.quantity, 0) !== -quantity) || linked.some(row => !quantities.has(row.productId)))) return null
  return { lines, amount: sumMoney(lines, 'cost') }
}

function recordedMovementCost(sale, movements) {
  const linked = movements.filter(row => row.saleId === sale.id && row.type === 'sale')
  // A stock movement proves cost only when it contains its own historical price.
  if (sale.lines?.length || !sale.productId || !linked.length || linked.some(row => row.productId !== sale.productId ||
    !Number.isSafeInteger(row.quantity) || row.quantity >= 0 || (!validCost(row.cost) && !validCost(row.unitCost)) ||
    (validCost(row.cost) && validCost(row.unitCost) && cents(row.cost) !== cents(row.unitCost) * -row.quantity))) return null
  const quantity = linked.reduce((sum, row) => sum - row.quantity, 0)
  if (sale.quantity != null && sale.quantity !== quantity) return null
  return linked.reduce((sum, row) => sum + (validCost(row.cost) ? cents(row.cost) : cents(row.unitCost) * -row.quantity), 0) / 100
}

export function finalizeData(base) {
  if (base.finalVersion >= 5) return base
  const additions = []
  const sales = base.sales.map(sale => {
    const ledger = base.transactions.filter(row => row.saleId === sale.id && row.category === 'cogs' && row.type === 'expense')
    const recorded = recordedLineCost(sale, base.stockMovements)
    const movementCost = recordedMovementCost(sale, base.stockMovements)
    const snapshot = recorded?.amount ?? movementCost ?? (validCost(sale.cost) ? sale.cost : null)
    if (snapshot != null && validCost(sale.cost) && cents(sale.cost) !== cents(snapshot)) return { ...sale, costBasis: 'conflict' }
    if (ledger.length) {
      const amount = sumMoney(ledger)
      if (snapshot != null && cents(snapshot) !== cents(amount)) return { ...sale, costBasis: 'conflict' }
      return { ...sale, cost: amount, ...(recorded ? { lines: recorded.lines } : {}), costBasis: recorded ? 'snapshot' : 'ledger' }
    }
    const demo = snapshot == null && verifiedDemo(sale)
    if (snapshot == null && !demo) return { ...sale, costBasis: 'missing' }
    // Historical demo revenue is an aggregate. The amount models a 58% cost share without inventing units or stock movement.
    const amount = demo ? Math.round(cents(sale.amount) * .58) / 100 : snapshot
    additions.push({ id: 'historical-cogs-' + sale.id, saleId: sale.id, date: sale.date, department: sale.department,
      type: 'expense', category: 'cogs', amount, demo,
      description: demo ? 'Başlangıç demosu · Satış gelirinin %58’i örnek ürün maliyeti' : 'Geçmiş satış kaydından doğrulanan ürün maliyeti' })
    return { ...sale, cost: amount, ...(recorded ? { lines: recorded.lines } : {}), costBasis: demo ? 'demo' : 'snapshot' }
  })
  return { ...base, finalVersion: 5, sales, transactions: [...base.transactions, ...additions], settings: structuredClone(defaultSettings) }
}

export function costCoverage(sales) {
  return {
    demo: sales.filter(row => row.costBasis === 'demo'),
    unresolved: sales.filter(row => !validCost(row.cost) || ['conflict', 'missing'].includes(row.costBasis)),
  }
}

