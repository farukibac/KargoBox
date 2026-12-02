import { salesCategories, paymentStatuses } from '../data/finance.js'
import { departments, today } from '../data/seed.js'

export const cents = value => Math.round(Number(value) * 100)
export const sumMoney = (rows, field = 'amount') => rows.reduce((sum, row) => sum + cents(row[field]), 0) / 100
export const asMonth = value => new Intl.DateTimeFormat('tr-TR', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(value + '-01T00:00:00Z'))
export const monthNow = () => today().slice(0, 7)
export const isSaleRevenue = row => row.type === 'income' && (!row.category || salesCategories.includes(row.category))
export const isOperating = row => row.type === 'expense' && row.category !== 'cogs' && row.category !== 'inventory-purchase'
export const categoryOf = row => row.category ?? (row.type === 'income' ? 'sale' : 'operating')
export const fraction = (part, whole) => whole ? part / whole : null
export const fits = (date, from, to) => Boolean(date && (!from || date >= from) && (!to || date <= to))

export function addDays(date, days) {
  const result = new Date(date + 'T00:00:00Z')
  result.setUTCDate(result.getUTCDate() + days)
  return result.toISOString().slice(0, 10)
}

export function financeTotals(rows, opening = 0) {
  const select = fn => cents(sumMoney(rows.filter(fn)))
  const revenue = select(isSaleRevenue)
  const cogs = select(row => row.type === 'expense' && row.category === 'cogs')
  const operating = select(isOperating)
  const cashIn = select(row => row.type === 'cash-in')
  const cashOut = select(row => row.type === 'cash-out')
  const gross = revenue - cogs
  const profit = gross - operating
  return { revenue: revenue / 100, cogs: cogs / 100, gross: gross / 100, grossMargin: fraction(gross, revenue),
    operating: operating / 100, expense: (operating + cogs) / 100, profit: profit / 100, operatingMargin: fraction(profit, revenue),
    cashIn: cashIn / 100, cashOut: cashOut / 100, cashBalance: (cents(opening) + cashIn - cashOut) / 100 }
}

export function balances(data, date = today()) {
  const cash = new Map()
  for (const row of data.transactions) {
    if (row.date > date) continue
    const key = row.type === 'cash-in' && row.saleId ? 'sale:' + row.saleId : row.type === 'cash-out' && row.purchaseId ? 'purchase:' + row.purchaseId : null
    if (key) cash.set(key, (cash.get(key) ?? 0) + cents(row.amount))
  }
  const purchases = data.purchases.filter(row => row.receivedAt && row.receivedAt <= date)
  const entries = [
    ...data.sales.filter(row => row.date <= date).map(row => ({ kind: 'sale', record: row, date: row.date, counterpartyId: row.customerId })),
    ...purchases.map(row => ({ kind: 'purchase', record: row, date: row.receivedAt, counterpartyId: row.supplierId })),
  ]
  return entries.map(({ kind, record, date: issuedAt, counterpartyId }) => {
    const paid = cash.get(kind + ':' + record.id) ?? 0
    const total = cents(kind === 'sale' ? record.amount : record.total)
    const remaining = Math.max(0, total - paid)
    const dueDate = record.dueDate ?? addDays(issuedAt, 30)
    const status = !remaining ? paymentStatuses[2] : dueDate < date ? paymentStatuses[3] : paid ? paymentStatuses[1] : paymentStatuses[0]
    return { id: record.id, kind, counterpartyId, date: issuedAt, dueDate, total: total / 100, paid: paid / 100, remaining: remaining / 100, status }
  })
}

export function budgetRows(data) {
  const sums = new Map()
  for (const row of data.transactions) {
    if (!isOperating(row)) continue
    const key = row.department + '|' + row.date.slice(0, 7)
    sums.set(key, (sums.get(key) ?? 0) + cents(row.amount))
  }
  return data.budgets.map(row => {
    const budget = cents(row.amount)
    const spent = sums.get(row.department + '|' + row.month) ?? 0
    return { ...row, name: departments[row.department], spent: spent / 100, remaining: (budget - spent) / 100,
      excess: Math.max(0, spent - budget) / 100, usage: fraction(spent, budget) }
  }).sort((a, b) => b.month.localeCompare(a.month) || a.department - b.department)
}

export function payrollRows(data) {
  const staff = data.employees.filter(row => row.status !== 'Pasif')
  return departments.map((name, department) => {
    const people = staff.filter(row => row.department === department)
    const salary = sumMoney(people, 'salary')
    return { name, department, people: people.length, salary, average: fraction(salary, people.length) }
  })
}

export function financeMonths(transactions) {
  const keys = [...new Set(transactions.map(row => row.date.slice(0, 7)))].sort()
  return keys.map(month => ({ month, name: asMonth(month), short: asMonth(month), ...financeTotals(transactions.filter(row => row.date.startsWith(month))) }))
}

export function productReturns(sales, products) {
  const rows = new Map()
  for (const sale of sales) {
    const lines = sale.lines?.length ? sale.lines : sale.productId ? [{ productId: sale.productId, revenue: sale.amount, cost: sale.cost }] : []
    for (const line of lines) {
      const row = rows.get(line.productId) ?? { id: line.productId, revenue: 0, matchedRevenue: 0, cost: 0, quantity: 0, measured: 0 }
      const revenue = line.revenue == null
        ? Math.round(cents(line.unitPrice) * line.quantity * (10000 - cents(line.discount)) / 10000)
        : cents(line.revenue)
      row.revenue += revenue
      if (sale.costBasis !== 'conflict' && Number.isFinite(line.cost)) {
        row.matchedRevenue += revenue
        row.cost += cents(line.cost)
        row.measured++
      }
      row.quantity += line.quantity ?? 0
      rows.set(line.productId, row)
    }
  }
  return [...rows.values()].map(row => ({
    ...row, name: products.find(item => item.id === row.id)?.name ?? row.id, revenue: row.revenue / 100,
    matchedRevenue: row.matchedRevenue / 100, cost: row.cost / 100,
    gross: row.measured ? (row.matchedRevenue - row.cost) / 100 : null, margin: row.measured ? fraction(row.matchedRevenue - row.cost, row.matchedRevenue) : null,
  })).sort((a, b) => b.revenue - a.revenue)
}

