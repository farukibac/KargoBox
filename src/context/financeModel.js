import { expenseCategories, incomeCategories, paymentMethods } from '../data/finance.js'
import { departments } from '../data/seed.js'
import { money, nameOf, validDate } from '../utils/business.js'
import { balances, budgetRows, cents } from '../utils/finance.js'
import { reference } from '../utils/operations.js'

const fail = message => { throw new Error(message) }
const properMoney = value => value != null && value !== '' && Number.isFinite(Number(value)) && Number(value) > 0 && Number(value) <= 1000000000 && cents(value) / 100 === Number(value)
const text = value => typeof value === 'string' && value.trim().length > 0
const validDepartment = value => value !== '' && value != null && departments[Number(value)] != null && Number.isInteger(Number(value))
const replace = (rows, row) => rows.some(item => item.id === row.id) ? rows.map(item => item.id === row.id ? row : item) : [...rows, row]

function saveManualFinance(data, input, id, date) {
  const old = data.transactions.find(row => row.id === input.id)
  if (input.id && !old?.manual) fail('Otomatik finans kaydı değiştirilemez.')
  const categories = input.type === 'income' ? incomeCategories : input.type === 'expense' ? expenseCategories : []
  if (!categories.includes(input.category) || !properMoney(input.amount) || !validDate(input.date) || input.date > date ||
    !validDepartment(input.department) || !text(input.description) || !['open', 'paid'].includes(input.settlement) ||
    (input.settlement === 'paid' && !paymentMethods.includes(input.method))) fail('Finans işleminin tarihini, tutarını ve zorunlu alanlarını kontrol edin.')
  const row = {
    id: old?.id ?? id, type: input.category === 'inventory-purchase' ? 'inventory' : input.type, category: input.category,
    date: input.date, amount: Number(input.amount), department: Number(input.department), description: input.description,
    manual: true, method: input.settlement === 'paid' ? input.method : null,
  }
  const transactions = replace(data.transactions.filter(item => item.manualParentId !== row.id), row)
  if (input.settlement === 'paid') transactions.push({
    ...row, id: 'cash-' + row.id, type: row.type === 'income' ? 'cash-in' : 'cash-out', manual: false, manualParentId: row.id,
  })
  return { ...data, transactions }
}

function deleteManualFinance(data, input) {
  if (!data.transactions.some(row => row.id === input.id && row.manual)) fail('Yalnızca manuel finans kayıtları silinebilir.')
  return { ...data, transactions: data.transactions.filter(row => row.id !== input.id && row.manualParentId !== input.id) }
}

function settleBalance(data, input, id, date) {
  const balance = balances(data, date).find(row => row.id === input.id && row.kind === input.kind)
  if (!balance || !properMoney(input.amount) || !paymentMethods.includes(input.method) || !validDate(input.date) ||
    input.date > date || input.date < balance.date || cents(input.amount) > cents(balance.remaining)) fail('Geçerli tarih ve yöntem seçin. Tutar kalan bakiyeyi aşamaz.')
  if (input.expectedPaid != null && cents(input.expectedPaid) !== cents(balance.paid)) fail('Bu kaydın bakiyesi değişti. Güncel tutarı görmek için işlemi yeniden açın.')
  const sale = input.kind === 'sale'
  return { ...data, transactions: [...data.transactions, {
    id, ...(sale ? { saleId: input.id } : { purchaseId: input.id }), type: sale ? 'cash-in' : 'cash-out', category: sale ? 'collection' : 'supplier-payment',
    department: sale ? 2 : 3, date: input.date, amount: Number(input.amount), method: input.method, description: input.description || (sale ? 'Satış tahsilatı' : 'Tedarikçi ödemesi'),
  }] }
}

function paySalary(data, input, id, date) {
  const employee = data.employees.find(row => row.id === input.employeeId && row.status !== 'Pasif')
  if (!employee || !validDate(input.period + '-01') || input.period < employee.startDate.slice(0, 7) || !validDate(input.date) ||
    input.date > date || input.date < input.period + '-01' || !paymentMethods.includes(input.method) ||
    !properMoney(employee.salary)) fail('Çalışanı, maaş dönemini, ödeme tarihini ve yöntemi kontrol edin.')
  if (data.transactions.some(row => row.type === 'expense' && row.payrollKey === employee.id + '|' + input.period)) fail('Bu çalışanın dönem maaşı zaten kaydedildi.')
  const payrollKey = employee.id + '|' + input.period
  const lastDay = new Date(Date.UTC(Number(input.period.slice(0, 4)), Number(input.period.slice(5)), 0)).toISOString().slice(0, 10)
  const record = { payrollKey, employeeId: employee.id, employeeName: nameOf(employee), period: input.period,
    category: 'payroll', department: employee.department, amount: employee.salary, description: 'Dönem maaşı · ' + nameOf(employee) + ' · ' + input.period }
  return { ...data, transactions: [...data.transactions, { ...record, id, type: 'expense', date: input.date < lastDay ? input.date : lastDay }, {
    ...record, id: id + '-cash', type: 'cash-out', date: input.date, method: input.method,
  }] }
}

function saveBudget(data, input) {
  if (!validDepartment(input.department) || !validDate(input.month + '-01') || !properMoney(input.amount)) fail('Geçerli dönem, departman ve pozitif bütçe tutarı girin.')
  const department = Number(input.department)
  const row = { id: department + '|' + input.month, department, month: input.month, amount: Number(input.amount) }
  return { ...data, budgets: replace(data.budgets, row) }
}

const commands = { saveManualFinance, deleteManualFinance, settleBalance, paySalary, saveBudget }

export function applyFinance(data, type, input, id, date) {
  return Object.hasOwn(commands, type) ? commands[type](data, input, id, date) : undefined
}

export function refreshFinanceAlerts(data, date) {
  if (!data.financeVersion) return data
  const alerts = [
    ...budgetRows(data).filter(row => row.excess > 0).map(row => ({ key: 'budget-' + row.id, title: 'Bütçe aşıldı', detail: row.name + ' · ' + row.month + ' · ' + money(row.excess) })),
    ...balances(data, date).filter(row => row.kind === 'sale' && row.status === 'Vadesi geçti').map(row => ({
      key: 'receivable-' + row.id, title: 'Satış alacağının vadesi geçti', detail: reference('SAT', row.id) + ' · ' + money(row.remaining),
    })),
  ]
  const old = data.financeAlertKeys ?? []
  if (old.length === alerts.length && alerts.every(row => old.includes(row.key))) return data
  return { ...data, financeAlertKeys: alerts.map(row => row.key), notifications: [
    ...alerts.filter(row => !old.includes(row.key)).reverse().map((row, index) => ({
      id: 'finance-' + row.key + '-' + (data.notifications.length + index), title: row.title, detail: row.detail, type: 'management', read: false, date,
    })), ...data.notifications,
  ] }
}

