import { applyOperations, refreshAlerts } from '../context/operationsModel.js'
import { deliveryMethods, orderStages, productCategories, purchaseStages, shipmentStages } from './operations.js'
import { offsetDate, today } from './seed.js'
import { reference } from '../utils/operations.js'

export function migrateOperations(base) {
  if (base.operationsVersion >= 3) return base
  const suppliers = ['Kuzey Modül', 'Kare Otomasyon', 'İzlek Yazılım', 'Kraft Hat', 'Yörünge Elektronik'].map((name, index) => ({
    id: 'supplier-demo-' + index, name, contact: ['Ekin Uçanel', 'Bora Koralı', 'Aylin Geçer', 'Tuna Ergenel', 'Pelin Irmaklı'][index],
    email: 'tedarik' + (index + 1) + '@kargobox.example', phone: '+1 202 555 018' + index, status: 'Aktif',
  }))
  const products = base.products.map((row, index) => {
    const category = index < 3 ? 3 : index < 6 ? 0 : index < 9 ? 1 : 2
    return { category: productCategories[category], supplierId: suppliers[index === 7 ? 4 : category].id,
      description: row.name + ' · KargoBox teslimat ve lojistik kataloğu.', location: ['A', 'B', 'C', 'D'][category] + '-' + String(index + 1).padStart(2, '0'),
      status: 'Aktif', ...row }
  })
  const stockMovements = []
  for (const product of products) {
    const rows = base.stockMovements.filter(row => row.productId === product.id)
    let balance = product.stock - rows.reduce((sum, row) => sum + row.quantity, 0)
    const openingDate = [offsetDate(-15), ...rows.map(row => row.date)].sort()[0]
    if (balance) stockMovements.push({ id: 'opening-' + product.id, productId: product.id, quantity: balance, before: 0, after: balance,
      date: openingDate, type: 'opening', employeeName: 'Sistem', description: 'Devreden stok bakiyesi' })
    for (const row of rows) {
      const sale = base.sales.find(item => item.id === row.saleId)
      const order = base.orders.find(item => item.saleId === sale?.id)
      const employee = base.employees.find(item => item.id === sale?.employeeId)
      stockMovements.push({ ...row, before: balance, after: balance + row.quantity,
        orderId: row.orderId ?? order?.id ?? null, employeeId: row.employeeId ?? employee?.id ?? null,
        employeeName: row.employeeName ?? (employee ? employee.firstName + ' ' + employee.lastName : 'Sistem'), description: row.description ?? 'CRM satış onayı' })
      balance += row.quantity
    }
  }
  const orders = base.orders.map(row => {
    const sale = base.sales.find(item => item.id === row.saleId)
    // Legacy sales carry a product and a total, but may not have a recorded unit quantity.
    const lines = row.lines ?? sale?.lines ?? (sale?.productId ? [{
      productId: sale.productId, productName: products.find(item => item.id === sale.productId)?.name ?? 'Ürün', quantity: null,
    }] : [])
    return { amount: sale?.amount ?? 0, ...row, lines,
      history: row.history ?? [{ id: 'initial-' + row.id, date: row.status === orderStages[5] ? row.deliveredAt ?? null : row.date,
        status: row.status, note: 'Devreden sipariş durumu' }] }
  })
  let data = { ...base, operationsVersion: 3, products, suppliers, purchases: [], shipments: [], orders, stockMovements, activeAlerts: [] }
  const stockEmployee = base.employees.find(row => row.department === 3 && row.status !== 'Pasif') ?? base.employees.find(row => row.status !== 'Pasif')
  const opsEmployee = base.employees.find(row => row.department === 4 && row.status !== 'Pasif') ?? stockEmployee
  for (let index = 0; index < 4; index++) {
    const product = products[index + 3]
    if (!product) continue
    const id = 'purchase-demo-' + index
    const date = offsetDate(-14 + index)
    data = applyOperations(data, 'createPurchase', { supplierId: product.supplierId, productId: product.id, quantity: 5 + index * 2,
      unitCost: product.unitCost, expectedDate: offsetDate(index * 4 - 10) }, id, date)
    if (index === 0 && stockEmployee) data = applyOperations(data, 'movePurchase', { id, status: purchaseStages[2], employeeId: stockEmployee.id }, id + '-received', offsetDate(-9))
    if (index === 1) data = applyOperations(data, 'movePurchase', { id, status: purchaseStages[1] }, id + '-process', offsetDate(-5))
    if (index === 3) data = applyOperations(data, 'movePurchase', { id, status: purchaseStages[3] }, id + '-cancelled', offsetDate(-4))
  }
  if (opsEmployee) for (const [index, initial] of orders.filter(row => /^order-commerce-sale-[0-2]$/.test(row.id) && row.status === orderStages[1]).entries()) {
    const id = initial.id
    const address = ['Örnek Kent, Simülasyon Sk. 21', 'Deneme Mah., Kargo Cad. 14', 'Örnek Bölge, Lojistik Sk. 32'][index]
    const plannedDate = offsetDate(index === 2 ? 3 : -1)
    const dispatchDate = initial.date
    const employeeId = opsEmployee.id
    const input = { id, employeeId }
    data = applyOperations(data, 'planOrder', { ...input, address, plannedDate }, 'plan-' + id, dispatchDate)
    data = applyOperations(data, 'moveOrder', { ...input, status: orderStages[2] }, 'pack-' + id, dispatchDate)
    data = applyOperations(data, 'moveOrder', { ...input, status: orderStages[3] }, 'ready-' + id, dispatchDate)
    const shipmentId = 'shipment-demo-' + index
    data = applyOperations(data, 'saveShipment', { orderId: id, employeeId, plannedDate, address, dispatchDate,
      tracking: reference('DEMO', shipmentId), method: deliveryMethods[index % 2], carrier: 'KargoBox Demo Taşıma', cost: 430 + index * 140 }, shipmentId, dispatchDate)
    if (index < 2) data = applyOperations(data, 'moveShipment', { id: shipmentId, status: shipmentStages[1], actualDate: dispatchDate }, 'dispatch-' + id, dispatchDate)
    if (index === 0) data = applyOperations(data, 'moveShipment', { id: shipmentId, status: shipmentStages[2], actualDate: offsetDate(-2) }, 'delivered-' + id, offsetDate(-2))
  }
  return refreshAlerts(data, today())
}
