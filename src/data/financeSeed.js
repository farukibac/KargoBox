import { applyFinance, refreshFinanceAlerts } from '../context/financeModel.js'
import { addDays, isOperating, sumMoney } from '../utils/finance.js'
import { offsetDate, today } from './seed.js'

export function migrateFinance(base) {
  if (base.financeVersion >= 4) return base
  const date = today()
  const month = date.slice(0, 7)
  const priorMonth = addDays(month + '-01', -1).slice(0, 7)
  const historical = base.sales.filter(row => /^sale-[0-5]-[0-4]$/.test(row.id))
  let data = {
    ...base, financeVersion: 4, openingCash: 380000, budgets: [], financeAlertKeys: [],
    transactions: [
      ...base.transactions,
      ...historical.filter(row => row.id !== 'sale-4-0' && row.id !== 'sale-5-4').map(row => ({
        id: 'finance-demo-cash-' + row.id, saleId: row.id, type: 'cash-in', category: 'collection', department: 2,
        date: row.date, amount: row.id === 'sale-5-0' ? row.amount / 2 : row.amount, method: 'Banka havalesi', description: 'Örnek satış tahsilatı',
      })),
    ],
  }
  const manual = [
    { id: 'finance-demo-rent', type: 'expense', category: 'rent', amount: 36400, department: 6, description: 'Merkez ofis kirası' },
    { id: 'finance-demo-tech', type: 'expense', category: 'technology', amount: 18750, department: 5, description: 'Yazılım lisans gideri' },
  ]
  for (const { id, ...row } of manual) data = applyFinance(data, 'saveManualFinance', {
    ...row, date: month + '-01', method: 'Banka havalesi', settlement: 'paid',
  }, id, date)
  const employee = data.employees.find(row => row.id === 'employee-1' && row.status !== 'Pasif' && row.salary > 0 && row.salary <= 1e9 &&
    Math.round(row.salary * 100) / 100 === row.salary && row.startDate <= priorMonth + '-01')
  if (employee) data = applyFinance(data, 'paySalary', {
    employeeId: employee.id, period: priorMonth, date: addDays(month + '-01', -1), method: 'Banka havalesi',
  }, 'finance-demo-payroll', date)
  for (const department of [0, 1, 2, 4, 5, 6]) {
    const spend = sumMoney(data.transactions.filter(row => row.department === department && row.date.startsWith(month) && isOperating(row)))
    const amount = Math.max(10000, Math.round(spend * (department === 1 ? .85 : 1.2)))
    data = applyFinance(data, 'saveBudget', { month, department, amount }, '', date)
  }
  const sale = data.sales.find(row => row.id === 'commerce-sale-0' && row.date <= offsetDate(0))
  if (sale) data = applyFinance(data, 'settleBalance', { id: sale.id, kind: 'sale', date, amount: Math.floor(sale.amount / 2), method: 'Banka havalesi' }, 'finance-demo-partial', date)
  return refreshFinanceAlerts(data, date)
}

