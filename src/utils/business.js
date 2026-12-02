import { financeTotals } from './finance.js'
import { departments, today } from '../data/seed.js'

const currency = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 2, minimumFractionDigits: 0 })
export const money = value => currency.format(value)
const dateFormatter = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeZone: 'UTC' })
let numericDates = false
export function configureDateFormat(format) { numericDates = format === 'numeric' }
export function dateLabel(value) {
  if (!value) return '—'
  if (numericDates) return value.split('-').reverse().join('.')
  return dateFormatter.format(new Date(value + 'T00:00:00Z'))
}
export const nameOf = employee => employee ? employee.firstName + ' ' + employee.lastName : 'Atanmamış'
export const fold = value => value.toLocaleLowerCase('tr-TR')
export const total = (rows, field) => rows.reduce((sum, row) => sum + row[field], 0)
export const byDue = (a, b) => a.dueDate.localeCompare(b.dueDate)

export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value && !value.startsWith('0000')
}

export function validate(values, rules) {
  for (const [key, label, kind, min, max] of rules) {
    const value = values[key]
    if (value === undefined || String(value).trim() === '') return label + ' zorunludur.'
    if (kind === 'date' && !validDate(value)) return label + ' geçerli bir tarih olmalıdır.'
    if (kind === 'number' && (!Number.isFinite(Number(value)) || Number(value) < min || Number(value) > max)) return label + ' geçerli aralıkta olmalıdır.'
  }
  return ''
}

export function employeeStatus(employee, leaves, date = today()) {
  if (employee.status === 'Aktif' && leaves.some(leave => leave.employeeId === employee.id && leave.status === 'Onaylandı' && leave.startDate <= date && leave.endDate >= date)) return 'İzinli'
  return employee.status
}

export function summarize(data) {
  const expenses = data.transactions.filter(row => row.type === 'expense' && row.category !== 'inventory-purchase')
  return {
    ...financeTotals(data.transactions, data.openingCash),
    customers: data.customers.filter(row => row.status === 'Aktif').length,
    orders: data.orders.filter(row => !['Teslim Edildi', 'İptal'].includes(row.status)).length,
    payroll: total(data.employees.filter(row => row.status !== 'Pasif'), 'salary'),
    deliveries: data.orders.filter(row => row.status === 'Teslim Edildi').length,
    departments: departments.map((name, index) => {
      const people = data.employees.filter(row => row.department === index && row.status !== 'Pasif')
      const scored = people.filter(row => Number.isFinite(row.performance))
      return { name, index, people, manager: people.find(row => row.position.includes('Müdür')),
        performance: scored.length ? Math.round(total(scored, 'performance') / scored.length) : null,
        expense: total(expenses.filter(row => row.department === index), 'amount') }
    }),
  }
}

export function monthly(data) {
  const monthKeys = new Set([...data.sales, ...data.transactions].map(row => row.date.slice(0, 7)))
  return [...monthKeys].sort().slice(-6).map(key => ({
    month: new Intl.DateTimeFormat('tr-TR', { month: 'short', timeZone: 'UTC' }).format(new Date(key + '-01T00:00:00Z')),
    sales: data.sales.filter(row => row.date.startsWith(key)).length,
    ...financeTotals(data.transactions.filter(row => row.date.startsWith(key))),
  }))
}

export const optionsOf = list => list.map(label => ({ value: label, label }))

