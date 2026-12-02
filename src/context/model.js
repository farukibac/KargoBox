import { migrateFinance } from '../data/financeSeed.js'
import { refreshFinanceAlerts } from './financeModel.js'
import { refreshAlerts } from './operationsModel.js'
import { migrateOperations } from '../data/operationsSeed.js'
import { migrateCommerce } from '../data/commerceSeed.js'
import { createSeed, today } from '../data/seed.js'
import { finalizeData } from '../data/finalMigration.js'

export const storageKey = 'kargobox.business.v1'

export const refreshBusinessAlerts = (data, date = today()) => refreshFinanceAlerts(refreshAlerts(data, date), date)

const migrate = data => refreshBusinessAlerts(finalizeData(migrateFinance(migrateOperations(migrateCommerce(data)))))
export const createDemoWorkspace = () => migrate(createSeed())

export function loadData(storage) {
  try {
    const saved = storage.getItem(storageKey)
    if (saved) return migrate(JSON.parse(saved))
  } catch {
    return createDemoWorkspace()
  }
  return createDemoWorkspace()
}

export function reduceData(data, action) {
  const { collection, record, id, event } = action
  if (action.type === 'read') {
    return { ...data, notifications: data.notifications.map(row => action.filter && row.type !== action.filter ? row : { ...row, read: true }) }
  }
  let result = { ...data }
  if (action.type === 'save') {
    const existing = data[collection].some(row => row.id === record.id)
    result[collection] = existing
      ? data[collection].map(row => row.id === record.id ? { ...row, ...record } : row)
      : [...data[collection], record]
  }
  if (action.type === 'delete') {
    result[collection] = data[collection].filter(row => row.id !== id)
    if (collection === 'employees') {
      result.tasks = data.tasks.map(row => row.employeeId === id ? { ...row, employeeId: null } : row)
      result.leaves = data.leaves.filter(row => row.employeeId !== id)
    }
  }
  if (event) result.notifications = [{ ...event, date: today(), read: false }, ...data.notifications]
  return result
}
